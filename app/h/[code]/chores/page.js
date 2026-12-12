import Link from "next/link";
import { notFound } from "next/navigation";
import { loadHousehold } from "@/lib/data";
import { difficultyLabel, pts } from "@/lib/points";
import { formatDate } from "@/lib/dates";
import { viewerToday } from "@/lib/today";
import { deleteChore, reopenChore } from "@/app/actions";
import { ConfirmButton } from "../client-bits";
import ChoreForm from "./ChoreForm";
import CompleteChore from "./CompleteChore";
import DueBadge from "../DueBadge";

export default async function ChoresPage({ params, searchParams }) {
  const { code } = await params;
  const { edit } = await searchParams;
  const data = await loadHousehold(code);
  if (!data) notFound();
  const { household, roommates, chores, availability } = data;
  const joinCode = household.join_code;
  const today = await viewerToday();
  const nameOf = Object.fromEntries(roommates.map((r) => [r.id, r.name]));
  const editing = edit ? chores.find((c) => c.id === edit) ?? null : null;

  const open = chores.filter((c) => c.status === "open").sort((a, b) => a.due_date.localeCompare(b.due_date));
  const done = chores.filter((c) => c.status === "done")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));

  return (
    <div className="grid two">
      <div>
        <section className="card">
          <div className="card-head">
            <h2>To do</h2>
            <span className="muted small-text">{open.length} open</span>
          </div>
          {open.length === 0 ? (
            <p className="empty">No open chores. Add one and RoomSync will suggest who should take it.</p>
          ) : (
            <ul className="list">
              {open.map((c) => (
                <li key={c.id}>
                  <div className="item">
                    <div className="item-main">
                      <div className="item-title">{c.name}</div>
                      <div className="item-meta">
                        <DueBadge due={c.due_date} today={today} /> · {formatDate(c.due_date)}
                      </div>
                      <div className="item-meta">
                        {c.assigned_to ? <>Assigned to <strong>{nameOf[c.assigned_to]}</strong></> : <em>Unassigned</em>}
                        {" · "}{c.est_minutes} min · {difficultyLabel(c.difficulty)} · {pts(c.points)}
                      </div>
                    </div>
                    <div className="item-side">
                      <CompleteChore code={joinCode} chore={c} roommates={roommates} />
                      <div className="item-actions">
                        <Link href={`/h/${joinCode}/chores?edit=${c.id}`} className="button-link small">Edit</Link>
                        <ConfirmButton action={deleteChore} fields={{ code: joinCode, id: c.id }} label="Delete"
                          confirmText={`Delete "${c.name}"?`} />
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Completed</h2>
            <span className="muted small-text">{done.length} done</span>
          </div>
          {done.length === 0 ? (
            <p className="empty">Completed chores and the points they earned will show up here.</p>
          ) : (
            <ul className="list">
              {done.slice(0, 20).map((c) => (
                <li key={c.id}>
                  <div className="item">
                    <div className="item-main">
                      <div className="item-title">✓ {c.name}</div>
                      <div className="item-meta">
                        {nameOf[c.completed_by] ?? "Someone"} · {c.completed_at ? formatDate(c.completed_at) : ""}
                        {" · "}{c.est_minutes} min · {difficultyLabel(c.difficulty)}
                      </div>
                    </div>
                    <div className="item-side">
                      <span className="badge">+{pts(c.points)}</span>
                      <div className="item-actions">
                        <ConfirmButton action={reopenChore} fields={{ code: joinCode, id: c.id }} label="Undo"
                          className="ghost small" confirmText={`Move "${c.name}" back to To do? Its points will be removed.`} />
                        <ConfirmButton action={deleteChore} fields={{ code: joinCode, id: c.id }} label="Delete"
                          confirmText={`Delete "${c.name}"? Its points will be removed.`} />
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
        <h2>{editing ? `Edit "${editing.name}"` : "Add a chore"}</h2>
        {edit && !editing && <p className="notice">That chore was deleted.</p>}
        <ChoreForm key={editing?.id ?? "new"} code={joinCode} roommates={roommates} availability={availability}
          chores={chores} chore={editing} today={today} />
      </section>
    </div>
  );
}
