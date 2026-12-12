import Link from "next/link";
import { notFound } from "next/navigation";
import { loadHousehold } from "@/lib/data";
import { money } from "@/lib/money";
import { computeBalances, settleUp } from "@/lib/balances";
import { addDays, formatDate } from "@/lib/dates";
import { viewerToday } from "@/lib/today";
import { category } from "@/lib/categories";
import { pts } from "@/lib/points";
import DueBadge from "./DueBadge";

export default async function Dashboard({ params }) {
  const { code } = await params;
  const data = await loadHousehold(code);
  if (!data) notFound();
  const { household, roommates, expenses, payments, chores, availability } = data;
  const base = `/h/${household.join_code}`;
  const today = await viewerToday();
  const nameOf = Object.fromEntries(roommates.map((r) => [r.id, r.name]));

  // Money
  const balances = computeBalances(roommates, expenses, payments);
  const transfers = settleUp(balances);
  const monthStart = today.slice(0, 8) + "01";
  const spentThisMonth = expenses.filter((e) => e.expense_date >= monthStart).reduce((s, e) => s + e.amount_cents, 0);
  const outstanding = transfers.reduce((s, t) => s + t.cents, 0);

  // Chores
  const open = chores.filter((c) => c.status === "open");
  const overdue = open.filter((c) => c.due_date < today);
  const upcoming = open.filter((c) => c.due_date <= addDays(today, 7)).sort((a, b) => a.due_date.localeCompare(b.due_date));
  const done = chores.filter((c) => c.status === "done");

  // Contribution
  const contribution = roommates.map((r) => {
    const mine = done.filter((c) => c.completed_by === r.id);
    return {
      ...r,
      points: mine.reduce((s, c) => s + c.points, 0),
      count: mine.length,
      assigned: open.filter((c) => c.assigned_to === r.id).length,
    };
  }).sort((a, b) => b.points - a.points);
  const totalPoints = contribution.reduce((s, r) => s + r.points, 0);
  const maxPoints = Math.max(1, ...contribution.map((r) => r.points));

  // Recent activity
  const activity = [
    ...expenses.map((e) => ({ key: `e${e.id}`, date: e.expense_date, at: e.created_at,
      text: <><strong>{nameOf[e.paid_by]}</strong> paid {money(e.amount_cents)} for {category(e.category).icon} {e.name}</> })),
    ...payments.map((p) => ({ key: `p${p.id}`, date: p.paid_on, at: p.created_at,
      text: <><strong>{nameOf[p.from_roommate]}</strong> paid back <strong>{nameOf[p.to_roommate]}</strong> {money(p.amount_cents)}</> })),
    ...done.map((c) => ({ key: `c${c.id}`, date: c.completed_at, at: c.created_at,
      text: <><strong>{nameOf[c.completed_by] ?? "Someone"}</strong> finished {c.name} <span className="badge">+{pts(c.points)}</span></> })),
  ].filter((a) => a.date).sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at)).slice(0, 8);

  const isNew = expenses.length === 0 && chores.length === 0 && payments.length === 0;
  const hasAvailability = availability.some((a) => a.hours > 0);

  return (
    <>
      {isNew && (
        <section className="card">
          <h2>Welcome to {household.name} 👋</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            Share the join code <strong>{household.join_code}</strong> with your roommates, then:
          </p>
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
            <li><Link href={`${base}/roommates`}>Add everyone&apos;s weekly availability</Link>{hasAvailability ? " ✓" : ""}</li>
            <li><Link href={`${base}/expenses`}>Record a shared expense</Link>, like rent or groceries</li>
            <li><Link href={`${base}/chores`}>Add a chore</Link> and see who RoomSync suggests</li>
          </ol>
        </section>
      )}

      <div className="stats">
        <div className="stat"><div className="label">Spent this month</div><div className="value">{money(spentThisMonth)}</div></div>
        <div className="stat"><div className="label">Still owed between roommates</div><div className="value">{money(outstanding)}</div></div>
        <div className="stat"><div className="label">Open chores</div><div className="value">{open.length}</div></div>
        <div className="stat">
          <div className="label">Overdue chores</div>
          <div className={`value${overdue.length ? " owes" : ""}`}>{overdue.length}</div>
        </div>
      </div>

      <div className="grid">
        <section className="card">
          <div className="card-head">
            <h2>Balances</h2>
            <Link href={`${base}/payments`} className="small-text">Record a payment →</Link>
          </div>
          {roommates.map((r) => {
            const b = balances[r.id] ?? 0;
            return (
              <div className="summary-line" key={r.id}>
                <span>{r.name}</span>
                <span className={`amount ${b > 0 ? "owed" : b < 0 ? "owes" : "muted"}`}>
                  {b > 0 ? `is owed ${money(b)}` : b < 0 ? `owes ${money(-b)}` : "settled"}
                </span>
              </div>
            );
          })}
          <h3>To settle up</h3>
          {transfers.length === 0 ? <p className="empty">Everyone is even. 🎉</p> : (
            <ul className="list">
              {transfers.map((t) => (
                <li key={`${t.from}-${t.to}`} className="item">
                  <span>{nameOf[t.from]} → {nameOf[t.to]}</span>
                  <span className="amount">{money(t.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Upcoming chores</h2>
            <Link href={`${base}/chores`} className="small-text">All chores →</Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="empty">Nothing due in the next week.</p>
          ) : (
            <ul className="list">
              {upcoming.slice(0, 6).map((c) => (
                <li key={c.id} className="item">
                  <div className="item-main">
                    <div className="item-title">{c.name}</div>
                    <div className="item-meta">{c.assigned_to ? nameOf[c.assigned_to] : "Unassigned"} · {pts(c.points)}</div>
                  </div>
                  <DueBadge due={c.due_date} today={today} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Contribution</h2>
            <span className="muted small-text">{totalPoints} points earned</span>
          </div>
          {totalPoints === 0 ? (
            <p className="empty">Finish chores to earn points. Longer, harder chores earn more.</p>
          ) : contribution.map((r) => (
            <div className="bar-row" key={r.id}>
              <div className="bar-label">
                <span>{r.name}</span>
                <span className="muted">
                  {pts(r.points)} · {Math.round((r.points / totalPoints) * 100)}% · {r.count} done{r.assigned ? ` · ${r.assigned} to do` : ""}
                </span>
              </div>
              <div className="bar"><span style={{ width: `${(r.points / maxPoints) * 100}%` }} /></div>
            </div>
          ))}
          {totalPoints > 0 && roommates.length > 1 && (
            <p className="muted small-text" style={{ marginBottom: 0 }}>
              An even split would be about {Math.round(100 / roommates.length)}% each.
            </p>
          )}
        </section>

        <section className="card">
          <h2>Recent activity</h2>
          {activity.length === 0 ? <p className="empty">Nothing yet.</p> : (
            <ul className="list">
              {activity.map((a) => (
                <li key={a.key}>
                  <div className="small-text">{a.text}</div>
                  <div className="item-meta">{formatDate(a.date)}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
