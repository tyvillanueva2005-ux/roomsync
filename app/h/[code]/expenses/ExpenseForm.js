"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { saveExpense } from "@/app/actions";
import { money, toCents, splitEvenly } from "@/lib/money";
import { CATEGORIES } from "@/lib/categories";

function blank(roommates, today) {
  return {
    name: "",
    amount: "",
    category: "groceries",
    expense_date: today,
    paid_by: roommates[0]?.id ?? "",
    split: roommates.map((r) => r.id),
  };
}

export default function ExpenseForm({ code, roommates, expense, today }) {
  const [state, action, pending] = useActionState(saveExpense, null);
  const [touched, setTouched] = useState(false);
  const [form, setForm] = useState(() => expense ? {
    name: expense.name,
    amount: (expense.amount_cents / 100).toFixed(2),
    category: expense.category,
    expense_date: expense.expense_date,
    paid_by: expense.paid_by,
    split: expense.shares.map((s) => s.roommate_id),
  } : blank(roommates, today));

  // Clear the form after a new expense is saved.
  useEffect(() => {
    if (state?.ok && !expense) setForm(blank(roommates, today));
    setTouched(false);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (field) => (e) => { setTouched(true); setForm((f) => ({ ...f, [field]: e.target.value })); };
  const toggle = (id) => { setTouched(true); setForm((f) => ({
    ...f, split: f.split.includes(id) ? f.split.filter((s) => s !== id) : [...f.split, id],
  })); };

  const cents = toCents(form.amount);
  const splitIds = roommates.map((r) => r.id).filter((id) => form.split.includes(id));
  const preview = cents ? splitEvenly(cents, splitIds) : {};

  if (roommates.length === 0) return <p className="empty">Add roommates first.</p>;

  return (
    <form action={action}>
      {state?.error && !touched && <div className="error" role="alert">{state.error}</div>}
      <input type="hidden" name="code" value={code} />
      {expense && <input type="hidden" name="id" value={expense.id} />}

      <div className="field">
        <label htmlFor="exp-name">What was it for?</label>
        <input id="exp-name" name="name" placeholder="e.g. Electric bill" maxLength={80}
          value={form.name} onChange={set("name")} required />
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="exp-amount">Amount ($)</label>
          <input id="exp-amount" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01"
            placeholder="0.00" value={form.amount} onChange={set("amount")} required />
        </div>
        <div className="field">
          <label htmlFor="exp-date">Date</label>
          <input id="exp-date" name="expense_date" type="date" value={form.expense_date} onChange={set("expense_date")} required />
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="exp-cat">Category</label>
          <select id="exp-cat" name="category" value={form.category} onChange={set("category")}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.icon} {c.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="exp-paid">Paid by</label>
          <select id="exp-paid" name="paid_by" value={form.paid_by} onChange={set("paid_by")}>
            {roommates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>

      <div className="field">
        <span className="label">Split evenly between</span>
        <div className="checks">
          {roommates.map((r) => (
            <label key={r.id} className="check">
              <input type="checkbox" name="split" value={r.id} checked={form.split.includes(r.id)} onChange={() => toggle(r.id)} />
              {r.name}
            </label>
          ))}
        </div>
      </div>

      {cents && splitIds.length > 0 && (
        <div className="field small-text">
          {splitIds.map((id) => (
            <div className="summary-line" key={id} style={{ padding: "2px 0" }}>
              <span className="muted">{roommates.find((r) => r.id === id).name}&apos;s share</span>
              <span>{money(preview[id])}</span>
            </div>
          ))}
        </div>
      )}

      <div className="actions">
        <button type="submit" disabled={pending}>{pending ? "Saving…" : expense ? "Save changes" : "Add expense"}</button>
        {expense && <Link href={`/h/${code}/expenses`} className="button-link">Cancel</Link>}
        {state?.ok && !expense && !touched && <span className="success">Expense added.</span>}
      </div>
    </form>
  );
}
