"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { saveChore } from "@/app/actions";
import { recommendRoommate } from "@/lib/recommend";
import { chorePoints, DIFFICULTIES } from "@/lib/points";
import { addDays, isValidISODate } from "@/lib/dates";

function blank(today) {
  return { name: "", due_date: addDays(today, 2), est_minutes: "30", difficulty: "2", assigned_to: "" };
}

function hours(minutes) {
  if (minutes <= 0) return "none";
  const h = Math.round((minutes / 60) * 10) / 10;
  return `${h}h`;
}

export default function ChoreForm({ code, roommates, availability, chores, chore, today }) {
  const [state, action, pending] = useActionState(saveChore, null);
  const [form, setForm] = useState(() => chore ? {
    name: chore.name,
    due_date: chore.due_date,
    est_minutes: String(chore.est_minutes),
    difficulty: String(chore.difficulty),
    assigned_to: chore.assigned_to ?? "",
  } : blank(today));
  // Until someone picks an assignee by hand, the suggestion is used.
  const [picked, setPicked] = useState(Boolean(chore));
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (state?.ok && !chore) { setForm(blank(today)); setPicked(false); }
    setTouched(false);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (field) => (e) => { setTouched(true); setForm((f) => ({ ...f, [field]: e.target.value })); };

  const minutes = Number(form.est_minutes);
  const validMinutes = Number.isInteger(minutes) && minutes >= 1 && minutes <= 600;
  const points = validMinutes ? chorePoints(minutes, Number(form.difficulty)) : null;

  const rec = useMemo(() => {
    if (!validMinutes || !isValidISODate(form.due_date)) return null;
    return recommendRoommate({
      chore: { id: chore?.id, est_minutes: minutes, due_date: form.due_date },
      roommates, availability, chores, today,
    });
  }, [validMinutes, minutes, form.due_date, chore?.id, roommates, availability, chores, today]);

  const assignedTo = picked ? form.assigned_to : rec?.pickId ?? "";
  const nameOf = (id) => roommates.find((r) => r.id === id)?.name;

  if (roommates.length === 0) return <p className="empty">Add roommates first.</p>;

  return (
    <form action={action}>
      {state?.error && !touched && <div className="error" role="alert">{state.error}</div>}
      <input type="hidden" name="code" value={code} />
      {chore && <input type="hidden" name="id" value={chore.id} />}

      <div className="field">
        <label htmlFor="ch-name">Chore</label>
        <input id="ch-name" name="name" placeholder="e.g. Clean the kitchen" maxLength={80}
          value={form.name} onChange={set("name")} required />
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="ch-due">Due date</label>
          <input id="ch-due" name="due_date" type="date" value={form.due_date} onChange={set("due_date")} required />
        </div>
        <div className="field">
          <label htmlFor="ch-min">Estimated minutes</label>
          <input id="ch-min" name="est_minutes" type="number" min="1" max="600" step="1" inputMode="numeric"
            value={form.est_minutes} onChange={set("est_minutes")} required />
        </div>
      </div>
      <div className="field">
        <span className="label">Difficulty</span>
        <div className="checks" role="radiogroup" aria-label="Difficulty">
          {DIFFICULTIES.map((d) => (
            <label key={d.value} className="check">
              <input type="radio" name="difficulty" value={d.value}
                checked={form.difficulty === String(d.value)} onChange={set("difficulty")} />
              {d.label}
            </label>
          ))}
        </div>
        {points && <p className="muted small-text" style={{ marginBottom: 0 }}>Worth <strong>{points} {points === 1 ? "point" : "points"}</strong> when completed.</p>}
      </div>

      {rec && (
        <div className="suggestion" aria-live="polite">
          <div>💡 Suggested: <span className="who">{nameOf(rec.pickId)}</span></div>
          <p>{rec.reason}</p>
          <details>
            <summary>How everyone compares</summary>
            <div className="table-wrap">
              <table className="ranking">
                <thead>
                  <tr><th>Roommate</th><th title="Points from completed chores">Done</th><th title="Points from open chores assigned to them">To do</th><th title="Free time before the due date">Free</th></tr>
                </thead>
                <tbody>
                  {rec.ranking.map((r) => (
                    <tr key={r.id}>
                      <td>{r.name}</td>
                      <td>{r.completedPoints}</td>
                      <td>{r.assignedPoints}</td>
                      <td>
                        {!rec.hasAvailability ? "not set"
                          : r.hasTime ? <span className="owed">{hours(r.freeMinutes)} ✓</span>
                          : <span className="owes">{hours(r.freeMinutes)} ✗</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted">
              Done and To do are points. Free = availability from today to the due date, minus other chores they have due by then (✗ = not enough for this chore).
              Lowest done + assigned points wins; ties go to more free time.
            </p>
          </details>
        </div>
      )}

      <div className="field">
        <label htmlFor="ch-who">Assign to</label>
        <select id="ch-who" name="assigned_to" value={assignedTo}
          onChange={(e) => { setPicked(true); setForm((f) => ({ ...f, assigned_to: e.target.value })); }}>
          <option value="">Unassigned</option>
          {roommates.map((r) => (
            <option key={r.id} value={r.id}>{r.name}{rec?.pickId === r.id ? " (suggested)" : ""}</option>
          ))}
        </select>
        {picked && rec && assignedTo !== rec.pickId && (
          <button type="button" className="link small-text" style={{ marginTop: 6 }}
            onClick={() => setPicked(false)}>Use suggestion ({nameOf(rec.pickId)})</button>
        )}
      </div>

      <div className="actions">
        <button type="submit" disabled={pending}>
          {pending ? "Saving…" : chore ? "Save changes" : assignedTo ? `Assign to ${nameOf(assignedTo)}` : "Add chore"}
        </button>
        {chore && <Link href={`/h/${code}/chores`} className="button-link">Cancel</Link>}
        {state?.ok && !chore && !touched && <span className="success">Chore added.</span>}
      </div>
    </form>
  );
}
