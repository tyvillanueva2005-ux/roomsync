"use server";

// Every change to the database goes through these server actions. They run only on
// the server, check the input, and make sure every record belongs to the household
// whose join code was sent, since anyone can POST to a server action directly.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, must } from "@/lib/supabase";
import { getHouseholdByCode } from "@/lib/data";
import { generateCode } from "@/lib/code";
import { toCents, splitEvenly } from "@/lib/money";
import { chorePoints } from "@/lib/points";
import { isValidISODate } from "@/lib/dates";
import { viewerToday } from "@/lib/today";
import { CATEGORIES } from "@/lib/categories";

class InputError extends Error {}

function text(formData, field, { label, max, required = true }) {
  const value = String(formData.get(field) ?? "").trim();
  if (required && !value) throw new InputError(`${label} is required.`);
  if (value.length > max) throw new InputError(`${label} must be ${max} characters or fewer.`);
  return value;
}

function date(formData, field, label) {
  const value = String(formData.get(field) ?? "");
  if (!isValidISODate(value)) throw new InputError(`${label} must be a valid date.`);
  return value;
}

function cents(formData, field, label) {
  const value = toCents(formData.get(field));
  if (value === null) throw new InputError(`${label} must be a dollar amount greater than $0.00.`);
  if (value > 10_000_000_00) throw new InputError(`${label} is too large.`);
  return value;
}

async function household(formData) {
  const h = await getHouseholdByCode(String(formData.get("code") ?? ""));
  if (!h) throw new InputError("This household no longer exists.");
  return h;
}

async function roommateIds(householdId) {
  const rows = must(await db().from("roommates").select("id").eq("household_id", householdId).order("created_at"));
  return rows.map((r) => r.id);
}

function checkMember(ids, id, label) {
  if (!ids.includes(id)) throw new InputError(`Choose ${label}.`);
  return id;
}

function refresh() {
  revalidatePath("/h/[code]", "layout");
}

// Runs an action and turns input problems into a message the form can show.
async function attempt(fn) {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof InputError) return { error: e.message };
    // redirect() works by throwing; let it through.
    if (e?.digest?.startsWith?.("NEXT_REDIRECT")) throw e;
    console.error(e);
    return { error: "Something went wrong saving that. Please try again." };
  }
}

// ---------------------------------------------------------------- households

export async function createHousehold(_prev, formData) {
  let code;
  const result = await attempt(async () => {
    const name = text(formData, "name", { label: "Household name", max: 80 });
    const names = formData.getAll("roommate").map((n) => String(n).trim()).filter(Boolean);
    if (names.length === 0) throw new InputError("Add at least one roommate.");
    if (names.length > 12) throw new InputError("A household can have up to 12 roommates.");
    if (names.some((n) => n.length > 40)) throw new InputError("Roommate names must be 40 characters or fewer.");
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) {
      throw new InputError("Each roommate needs a different name.");
    }

    let created = null;
    for (let tries = 0; !created && tries < 5; tries++) {
      const { data, error } = await db().from("households")
        .insert({ name, join_code: generateCode() }).select("id, join_code").single();
      if (error && error.code !== "23505") throw new Error(error.message); // 23505 = code already taken
      created = data;
    }
    if (!created) throw new Error("Could not create a unique join code");

    must(await db().from("roommates").insert(names.map((n) => ({ household_id: created.id, name: n }))));
    code = created.join_code;
  });
  if (result?.error) return result;
  redirect(`/h/${code}`);
}

// ---------------------------------------------------------------- roommates

export async function addRoommate(_prev, formData) {
  return attempt(async () => {
    const h = await household(formData);
    const name = text(formData, "name", { label: "Name", max: 40 });
    const existing = must(await db().from("roommates").select("name").eq("household_id", h.id));
    if (existing.length >= 12) throw new InputError("A household can have up to 12 roommates.");
    if (existing.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      throw new InputError(`There is already a roommate named ${name}.`);
    }
    must(await db().from("roommates").insert({ household_id: h.id, name }));
    refresh();
    return { ok: true, at: Date.now() };
  });
}

export async function renameRoommate(_prev, formData) {
  return attempt(async () => {
    const h = await household(formData);
    const id = checkMember(await roommateIds(h.id), String(formData.get("id")), "a roommate");
    const name = text(formData, "name", { label: "Name", max: 40 });
    must(await db().from("roommates").update({ name }).eq("id", id).eq("household_id", h.id));
    refresh();
    return { ok: true, at: Date.now() };
  });
}

export async function removeRoommate(_prev, formData) {
  return attempt(async () => {
    const h = await household(formData);
    const ids = await roommateIds(h.id);
    const id = checkMember(ids, String(formData.get("id")), "a roommate");
    if (ids.length === 1) throw new InputError("A household needs at least one roommate.");

    const [paid, shares, sent, received] = await Promise.all([
      db().from("expenses").select("id", { count: "exact", head: true }).eq("paid_by", id),
      db().from("expense_shares").select("expense_id", { count: "exact", head: true }).eq("roommate_id", id),
      db().from("payments").select("id", { count: "exact", head: true }).eq("from_roommate", id),
      db().from("payments").select("id", { count: "exact", head: true }).eq("to_roommate", id),
    ]);
    for (const r of [paid, shares, sent, received]) if (r.error) throw new Error(r.error.message);
    if (paid.count + shares.count + sent.count + received.count > 0) {
      throw new InputError("This roommate is part of recorded expenses or payments. Delete or edit those first so balances stay correct.");
    }
    must(await db().from("roommates").delete().eq("id", id).eq("household_id", h.id));
    refresh();
    return { ok: true, at: Date.now() };
  });
}

export async function saveAvailability(_prev, formData) {
  return attempt(async () => {
    const h = await household(formData);
    const rows = [];
    for (const id of await roommateIds(h.id)) {
      for (let day = 0; day < 7; day++) {
        const raw = String(formData.get(`hours_${id}_${day}`) ?? "").trim();
        const hours = raw === "" ? 0 : Number(raw);
        if (!Number.isFinite(hours) || hours < 0 || hours > 24) {
          throw new InputError("Hours must be between 0 and 24.");
        }
        rows.push({ roommate_id: id, day_of_week: day, hours: Math.round(hours * 10) / 10 });
      }
    }
    if (rows.length) must(await db().from("availability").upsert(rows, { onConflict: "roommate_id,day_of_week" }));
    refresh();
    return { ok: true, at: Date.now() };
  });
}

// ---------------------------------------------------------------- expenses

export async function saveExpense(_prev, formData) {
  let editedCode = null;
  const result = await attempt(async () => {
    const h = await household(formData);
    const ids = await roommateIds(h.id);
    const id = String(formData.get("id") ?? "");
    const name = text(formData, "name", { label: "Expense name", max: 80 });
    const amount_cents = cents(formData, "amount", "Amount");
    const category = String(formData.get("category"));
    if (!CATEGORIES.some((c) => c.value === category)) throw new InputError("Choose a category.");
    const expense_date = date(formData, "expense_date", "Date");
    const paid_by = checkMember(ids, String(formData.get("paid_by")), "who paid");
    const split = formData.getAll("split").map(String);
    if (split.length === 0) throw new InputError("Choose at least one roommate to split this with.");
    split.forEach((s) => checkMember(ids, s, "roommates from this household"));

    // Keep household order so the extra cents always go to the same people.
    const shares = splitEvenly(amount_cents, ids.filter((r) => split.includes(r)));
    const fields = { name, amount_cents, category, expense_date, paid_by };

    let expenseId = id;
    if (id) {
      const updated = must(await db().from("expenses").update(fields).eq("id", id).eq("household_id", h.id).select("id"));
      if (updated.length === 0) throw new InputError("That expense no longer exists.");
      must(await db().from("expense_shares").delete().eq("expense_id", id));
    } else {
      expenseId = must(await db().from("expenses").insert({ ...fields, household_id: h.id }).select("id").single()).id;
    }
    must(await db().from("expense_shares").insert(
      Object.entries(shares).map(([roommate_id, share_cents]) => ({ expense_id: expenseId, roommate_id, share_cents })),
    ));
    refresh();
    if (id) editedCode = h.join_code;
    return { ok: true, at: Date.now() };
  });
  if (editedCode) redirect(`/h/${editedCode}/expenses`);
  return result;
}

export async function deleteExpense(formData) {
  const h = await getHouseholdByCode(String(formData.get("code") ?? ""));
  if (!h) return;
  must(await db().from("expenses").delete().eq("id", String(formData.get("id"))).eq("household_id", h.id));
  refresh();
}

// ---------------------------------------------------------------- payments

export async function savePayment(_prev, formData) {
  let editedCode = null;
  const result = await attempt(async () => {
    const h = await household(formData);
    const ids = await roommateIds(h.id);
    const id = String(formData.get("id") ?? "");
    const from_roommate = checkMember(ids, String(formData.get("from_roommate")), "who paid");
    const to_roommate = checkMember(ids, String(formData.get("to_roommate")), "who was paid");
    if (from_roommate === to_roommate) throw new InputError("A roommate can't pay themselves.");
    const amount_cents = cents(formData, "amount", "Amount");
    const paid_on = date(formData, "paid_on", "Date");
    const note = text(formData, "note", { label: "Note", max: 120, required: false }) || null;
    const fields = { from_roommate, to_roommate, amount_cents, paid_on, note };

    if (id) {
      const updated = must(await db().from("payments").update(fields).eq("id", id).eq("household_id", h.id).select("id"));
      if (updated.length === 0) throw new InputError("That payment no longer exists.");
      editedCode = h.join_code;
    } else {
      must(await db().from("payments").insert({ ...fields, household_id: h.id }));
    }
    refresh();
    return { ok: true, at: Date.now() };
  });
  if (editedCode) redirect(`/h/${editedCode}/payments`);
  return result;
}

export async function deletePayment(formData) {
  const h = await getHouseholdByCode(String(formData.get("code") ?? ""));
  if (!h) return;
  must(await db().from("payments").delete().eq("id", String(formData.get("id"))).eq("household_id", h.id));
  refresh();
}

// ---------------------------------------------------------------- chores

export async function saveChore(_prev, formData) {
  let editedCode = null;
  const result = await attempt(async () => {
    const h = await household(formData);
    const ids = await roommateIds(h.id);
    const id = String(formData.get("id") ?? "");
    const name = text(formData, "name", { label: "Chore name", max: 80 });
    const due_date = date(formData, "due_date", "Due date");
    const est_minutes = Number(formData.get("est_minutes"));
    if (!Number.isInteger(est_minutes) || est_minutes < 1 || est_minutes > 600) {
      throw new InputError("Estimated time must be a whole number of minutes from 1 to 600.");
    }
    const difficulty = Number(formData.get("difficulty"));
    if (![1, 2, 3].includes(difficulty)) throw new InputError("Choose a difficulty.");
    const assignedRaw = String(formData.get("assigned_to") ?? "");
    const assigned_to = assignedRaw ? checkMember(ids, assignedRaw, "a roommate") : null;
    const fields = { name, due_date, est_minutes, difficulty, assigned_to, points: chorePoints(est_minutes, difficulty) };

    if (id) {
      const updated = must(await db().from("chores").update(fields).eq("id", id).eq("household_id", h.id).select("id"));
      if (updated.length === 0) throw new InputError("That chore no longer exists.");
      editedCode = h.join_code;
    } else {
      must(await db().from("chores").insert({ ...fields, household_id: h.id }));
    }
    refresh();
    return { ok: true, at: Date.now() };
  });
  if (editedCode) redirect(`/h/${editedCode}/chores`);
  return result;
}

export async function completeChore(_prev, formData) {
  return attempt(async () => {
    const h = await household(formData);
    const ids = await roommateIds(h.id);
    const completed_by = checkMember(ids, String(formData.get("completed_by") ?? ""), "who did it");
    must(await db().from("chores")
      .update({ status: "done", completed_at: await viewerToday(), completed_by })
      .eq("id", String(formData.get("id"))).eq("household_id", h.id));
    refresh();
    return { ok: true, at: Date.now() };
  });
}

export async function reopenChore(formData) {
  const h = await getHouseholdByCode(String(formData.get("code") ?? ""));
  if (!h) return;
  must(await db().from("chores")
    .update({ status: "open", completed_at: null, completed_by: null })
    .eq("id", String(formData.get("id"))).eq("household_id", h.id));
  refresh();
}

export async function deleteChore(formData) {
  const h = await getHouseholdByCode(String(formData.get("code") ?? ""));
  if (!h) return;
  must(await db().from("chores").delete().eq("id", String(formData.get("id"))).eq("household_id", h.id));
  refresh();
}
