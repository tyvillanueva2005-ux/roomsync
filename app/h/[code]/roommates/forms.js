"use client";

import { useActionState, useEffect, useState } from "react";
import { addRoommate, renameRoommate, removeRoommate, saveAvailability } from "@/app/actions";
import { DAY_NAMES } from "@/lib/dates";

export function RoommateRow({ code, roommate }) {
  const [name, setName] = useState(roommate.name);
  const [renameState, renameAction, renaming] = useActionState(renameRoommate, null);
  const [removeState, removeAction, removing] = useActionState(removeRoommate, null);
  const error = renameState?.error || removeState?.error;

  useEffect(() => setName(roommate.name), [roommate.name]);

  return (
    <div>
      <div className="actions">
        <form action={renameAction} className="actions" style={{ flex: 1 }}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="id" value={roommate.id} />
          <input name="name" aria-label={`Name for ${roommate.name}`} value={name} maxLength={40}
            onChange={(e) => setName(e.target.value)} style={{ flex: 1, width: "auto" }} />
          {name.trim() !== roommate.name && (
            <button type="submit" className="small" disabled={renaming}>Save</button>
          )}
        </form>
        <form action={removeAction}
          onSubmit={(e) => { if (!window.confirm(`Remove ${roommate.name} from the household?`)) e.preventDefault(); }}>
          <input type="hidden" name="code" value={code} />
          <input type="hidden" name="id" value={roommate.id} />
          <button type="submit" className="danger small" disabled={removing}>Remove</button>
        </form>
      </div>
      {error && <div className="error" style={{ marginTop: 8, marginBottom: 0 }}>{error}</div>}
    </div>
  );
}

export function AddRoommateForm({ code }) {
  const [state, action, pending] = useActionState(addRoommate, null);
  const [name, setName] = useState("");

  useEffect(() => { if (state?.ok) setName(""); }, [state]);

  return (
    <form action={action}>
      {state?.error && <div className="error">{state.error}</div>}
      <input type="hidden" name="code" value={code} />
      <div className="actions">
        <input name="name" aria-label="New roommate name" placeholder="Name" maxLength={40} value={name}
          onChange={(e) => setName(e.target.value)} style={{ flex: 1, width: "auto" }} required />
        <button type="submit" disabled={pending}>Add</button>
      </div>
    </form>
  );
}

export function AvailabilityForm({ code, roommates, initial }) {
  const [state, action, pending] = useActionState(saveAvailability, null);
  const [hours, setHours] = useState(() => toStrings(initial));
  const [dirty, setDirty] = useState(false);

  useEffect(() => { if (state?.ok) setDirty(false); }, [state]);

  function set(id, day, value) {
    setHours((prev) => ({ ...prev, [id]: { ...prev[id], [day]: value } }));
    setDirty(true);
  }

  if (roommates.length === 0) return <p className="empty">Add a roommate first.</p>;

  return (
    <form action={action}>
      {state?.error && <div className="error">{state.error}</div>}
      <input type="hidden" name="code" value={code} />
      <div className="avail-wrap">
        <table className="avail">
          <thead>
            <tr>
              <th scope="col">Roommate</th>
              {DAY_NAMES.map((d) => <th key={d} scope="col">{d}</th>)}
              <th scope="col">Week</th>
            </tr>
          </thead>
          <tbody>
            {roommates.map((r) => {
              const total = DAY_NAMES.reduce((s, _, day) => s + (Number(hours[r.id]?.[day]) || 0), 0);
              return (
                <tr key={r.id}>
                  <th scope="row">{r.name}</th>
                  {DAY_NAMES.map((d, day) => (
                    <td key={d}>
                      <input type="number" min="0" max="24" step="0.5" inputMode="decimal"
                        name={`hours_${r.id}_${day}`} aria-label={`${r.name} hours free on ${d}`}
                        value={hours[r.id]?.[day] ?? ""} placeholder="0"
                        onChange={(e) => set(r.id, day, e.target.value)} />
                    </td>
                  ))}
                  <td className="muted">{Math.round(total * 10) / 10}h</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="actions" style={{ marginTop: 12 }}>
        <button type="submit" disabled={pending}>{pending ? "Saving…" : "Save availability"}</button>
        {state?.ok && !dirty && <span className="success">Saved.</span>}
      </div>
    </form>
  );
}

function toStrings(initial) {
  const out = {};
  for (const [id, days] of Object.entries(initial)) {
    out[id] = {};
    for (const [day, h] of Object.entries(days)) out[id][day] = h ? String(h) : "";
  }
  return out;
}
