import Link from "next/link";
import { notFound } from "next/navigation";
import { loadHousehold } from "@/lib/data";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { viewerToday } from "@/lib/today";
import { computeBalances, settleUp } from "@/lib/balances";
import { deletePayment } from "@/app/actions";
import { ConfirmButton } from "../client-bits";
import PaymentForm from "./PaymentForm";

export default async function PaymentsPage({ params, searchParams }) {
  const { code } = await params;
  const query = await searchParams;
  const data = await loadHousehold(code);
  if (!data) notFound();
  const { household, roommates, expenses, payments } = data;
  const joinCode = household.join_code;
  const nameOf = Object.fromEntries(roommates.map((r) => [r.id, r.name]));
  const editing = query.edit ? payments.find((p) => p.id === query.edit) ?? null : null;
  const transfers = settleUp(computeBalances(roommates, expenses, payments));

  // "Record this" links on the settle-up list prefill the form.
  const prefill = !editing && query.from ? {
    from_roommate: query.from, to_roommate: query.to, amount: query.amount,
  } : null;

  return (
    <div className="grid two">
      <div>
        <section className="card">
          <h2>Who owes whom</h2>
          {transfers.length === 0 ? (
            <p className="empty">Everyone is settled up. 🎉</p>
          ) : (
            <ul className="list">
              {transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} className="item">
                  <span><strong>{nameOf[t.from]}</strong> owes <strong>{nameOf[t.to]}</strong></span>
                  <span className="actions">
                    <span className="amount">{money(t.cents)}</span>
                    <Link className="button-link small"
                      href={`/h/${joinCode}/payments?from=${t.from}&to=${t.to}&amount=${(t.cents / 100).toFixed(2)}`}>
                      Record payment
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Payment history</h2>
            <span className="muted small-text">{payments.length} recorded</span>
          </div>
          {payments.length === 0 ? (
            <p className="empty">No payments recorded yet. When a roommate pays someone back (cash, Venmo, Zelle…), record it here.</p>
          ) : (
            <ul className="list">
              {payments.map((p) => (
                <li key={p.id}>
                  <div className="item">
                    <div className="item-main">
                      <div className="item-title">{nameOf[p.from_roommate] ?? "?"} → {nameOf[p.to_roommate] ?? "?"}</div>
                      <div className="item-meta">{formatDate(p.paid_on)}{p.note ? ` · ${p.note}` : ""}</div>
                    </div>
                    <div className="item-side">
                      <div className="amount">{money(p.amount_cents)}</div>
                      <div className="item-actions">
                        <Link href={`/h/${joinCode}/payments?edit=${p.id}`} className="button-link small">Edit</Link>
                        <ConfirmButton action={deletePayment} fields={{ code: joinCode, id: p.id }} label="Delete"
                          confirmText="Delete this payment? Balances will be recalculated." />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={`card${editing ? " editing" : ""}`}>
        <h2>{editing ? "Edit payment" : "Record a payment"}</h2>
        {query.edit && !editing && <p className="notice">That payment was deleted.</p>}
        <p className="muted small-text" style={{ marginTop: 0 }}>
          RoomSync only keeps a record. No real money is sent through the app.
        </p>
        <PaymentForm key={editing?.id ?? `new-${query.from ?? ""}-${query.to ?? ""}-${query.amount ?? ""}`}
          code={joinCode} roommates={roommates} payment={editing} prefill={prefill} today={await viewerToday()} />
      </section>
    </div>
  );
}
