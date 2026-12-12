import Link from "next/link";
import { notFound } from "next/navigation";
import { loadHousehold } from "@/lib/data";
import { money } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { viewerToday } from "@/lib/today";
import { category } from "@/lib/categories";
import { deleteExpense } from "@/app/actions";
import { ConfirmButton } from "../client-bits";
import ExpenseForm from "./ExpenseForm";

export default async function ExpensesPage({ params, searchParams }) {
  const { code } = await params;
  const { edit } = await searchParams;
  const data = await loadHousehold(code);
  if (!data) notFound();
  const { household, roommates, expenses } = data;
  const joinCode = household.join_code;
  const nameOf = Object.fromEntries(roommates.map((r) => [r.id, r.name]));
  const editing = edit ? expenses.find((e) => e.id === edit) ?? null : null;

  const total = expenses.reduce((s, e) => s + e.amount_cents, 0);
  const byCategory = {};
  for (const e of expenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount_cents;

  return (
    <div className="grid two">
      <section className="card">
        <div className="card-head">
          <h2>Shared expenses</h2>
          <span className="muted small-text">{expenses.length} recorded · {money(total)} total</span>
        </div>
        {expenses.length === 0 ? (
          <p className="empty">No expenses yet. Add rent, utilities or groceries to start tracking who owes what.</p>
        ) : (
          <ul className="list">
            {expenses.map((e) => {
              const cat = category(e.category);
              return (
                <li key={e.id}>
                  <div className="item">
                    <div className="item-main">
                      <div className="item-title">{cat.icon} {e.name}</div>
                      <div className="item-meta">
                        {formatDate(e.expense_date)} · {cat.label} · paid by <strong>{nameOf[e.paid_by] ?? "?"}</strong>
                      </div>
                      <div className="item-meta">
                        Split: {e.shares
                          .slice()
                          .sort((a, b) => roommates.findIndex((r) => r.id === a.roommate_id) - roommates.findIndex((r) => r.id === b.roommate_id))
                          .map((s) => `${nameOf[s.roommate_id] ?? "?"} ${money(s.share_cents)}`).join(" · ")}
                      </div>
                    </div>
                    <div className="item-side">
                      <div className="amount">{money(e.amount_cents)}</div>
                      <div className="item-actions">
                        <Link href={`/h/${joinCode}/expenses?edit=${e.id}`} className="button-link small">Edit</Link>
                        <ConfirmButton action={deleteExpense} fields={{ code: joinCode, id: e.id }} label="Delete"
                          confirmText={`Delete "${e.name}"? Balances will be recalculated.`} />
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div>
        <section className={`card${editing ? " editing" : ""}`}>
          <h2>{editing ? `Edit "${editing.name}"` : "Add an expense"}</h2>
          {edit && !editing && <p className="notice">That expense was deleted.</p>}
          <ExpenseForm key={editing?.id ?? "new"} code={joinCode} roommates={roommates} expense={editing} today={await viewerToday()} />
        </section>

        {total > 0 && (
          <section className="card">
            <h2>Spending by category</h2>
            {Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([c, cents]) => (
              <div className="bar-row" key={c}>
                <div className="bar-label"><span>{category(c).icon} {category(c).label}</span><span>{money(cents)}</span></div>
                <div className="bar"><span style={{ width: `${(cents / total) * 100}%` }} /></div>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
