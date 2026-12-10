"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { savePayment } from "@/app/actions";

function blank(roommates, today) {
  return {
    from_roommate: roommates[0]?.id ?? "",
    to_roommate: roommates[1]?.id ?? roommates[0]?.id ?? "",
    amount: "",
    paid_on: today,
    note: "",
  };
}

export default function PaymentForm({ code, roommates, payment, prefill, today }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(savePayment, null);
  const [touched, setTouched] = useState(false);
  const [form, setForm] = useState(() => {
    if (payment) {
      return {
        from_roommate: payment.from_roommate,
        to_roommate: payment.to_roommate,
        amount: (payment.amount_cents / 100).toFixed(2),
        paid_on: payment.paid_on,
        note: payment.note ?? "",
      };
    }
    const ids = roommates.map((r) => r.id);
    const base = blank(roommates, today);
    if (prefill && ids.includes(prefill.from_roommate) && ids.includes(prefill.to_roommate)) {
      return { ...base, ...prefill, amount: prefill.amount ?? "" };
    }
    return base;
  });

  // After a new payment is saved, clear the form and drop any prefill from the URL.
  useEffect(() => {
    setTouched(false);
    if (state?.ok && !payment) {
      setForm(blank(roommates, today));
      if (prefill) router.replace(`/h/${code}/payments`, { scroll: false });
    }
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (field) => (e) => { setTouched(true); setForm((f) => ({ ...f, [field]: e.target.value })); };

  if (roommates.length < 2) return <p className="empty">Payments need at least two roommates.</p>;

  return (
    <form action={action}>
      {state?.error && !touched && <div className="error" role="alert">{state.error}</div>}
      <input type="hidden" name="code" value={code} />
      {payment && <input type="hidden" name="id" value={payment.id} />}

      <div className="row">
        <div className="field">
          <label htmlFor="pay-from">Who paid</label>
          <select id="pay-from" name="from_roommate" value={form.from_roommate} onChange={set("from_roommate")}>
            {roommates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pay-to">Paid to</label>
          <select id="pay-to" name="to_roommate" value={form.to_roommate} onChange={set("to_roommate")}>
            {roommates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="pay-amount">Amount ($)</label>
          <input id="pay-amount" name="amount" type="number" inputMode="decimal" min="0.01" step="0.01"
            placeholder="0.00" value={form.amount} onChange={set("amount")} required />
        </div>
        <div className="field">
          <label htmlFor="pay-date">Date</label>
          <input id="pay-date" name="paid_on" type="date" value={form.paid_on} onChange={set("paid_on")} required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="pay-note">Note (optional)</label>
        <input id="pay-note" name="note" placeholder="e.g. Venmo for groceries" maxLength={120}
          value={form.note} onChange={set("note")} />
      </div>
      {form.from_roommate === form.to_roommate && (
        <p className="notice">Choose two different roommates.</p>
      )}
      <div className="actions">
        <button type="submit" disabled={pending}>{pending ? "Saving…" : payment ? "Save changes" : "Record payment"}</button>
        {payment && <Link href={`/h/${code}/payments`} className="button-link">Cancel</Link>}
        {state?.ok && !payment && !touched && <span className="success">Payment recorded.</span>}
      </div>
    </form>
  );
}
