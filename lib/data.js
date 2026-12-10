import "server-only";
import { cache } from "react";
import { db, must } from "./supabase.js";
import { normalizeCode, isValidCode } from "./code.js";

export const getHouseholdByCode = cache(async (rawCode) => {
  const code = normalizeCode(rawCode);
  if (!isValidCode(code)) return null;
  const rows = must(await db().from("households").select("id, name, join_code").eq("join_code", code).limit(1));
  return rows[0] ?? null;
});

// Everything for one household. Households are small, so each page loads it all
// and works out totals in JavaScript (see lib/balances.js and lib/recommend.js).
// cache() means the layout and the page share one load per request.
export const loadHousehold = cache(async (rawCode) => {
  const household = await getHouseholdByCode(rawCode);
  if (!household) return null;
  const id = household.id;

  const [roommates, expenses, payments, chores] = await Promise.all([
    db().from("roommates").select("id, name").eq("household_id", id).order("created_at"),
    db().from("expenses")
      .select("id, name, amount_cents, category, expense_date, paid_by, created_at, shares:expense_shares(roommate_id, share_cents)")
      .eq("household_id", id)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false }),
    db().from("payments")
      .select("id, from_roommate, to_roommate, amount_cents, paid_on, note, created_at")
      .eq("household_id", id)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false }),
    db().from("chores")
      .select("id, name, due_date, est_minutes, difficulty, assigned_to, status, completed_at, completed_by, points, created_at")
      .eq("household_id", id)
      .order("due_date"),
  ]).then((results) => results.map(must));

  const ids = roommates.map((r) => r.id);
  const availability = ids.length
    ? must(await db().from("availability").select("roommate_id, day_of_week, hours").in("roommate_id", ids))
      .map((a) => ({ ...a, hours: Number(a.hours) }))
    : [];

  return { household, roommates, expenses, payments, chores, availability };
});
