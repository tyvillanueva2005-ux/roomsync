"use client";

import { useActionState, useState } from "react";
import { completeChore } from "@/app/actions";

// "Mark done" for an open chore. Asks who did it when nobody was assigned
// (or when someone else covered it), so the points go to the right person.
export default function CompleteChore({ code, chore, roommates }) {
  const [state, action, pending] = useActionState(completeChore, null);
  const [who, setWho] = useState(chore.assigned_to ?? "");

  return (
    <form action={action} className="actions" style={{ justifyContent: "flex-end" }}>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="id" value={chore.id} />
      <select name="completed_by" aria-label={`Who did ${chore.name}`} value={who} onChange={(e) => setWho(e.target.value)}
        style={{ width: "auto", padding: "4px 8px", fontSize: "0.85rem" }}>
        <option value="" disabled>Done by…</option>
        {roommates.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <button type="submit" className="small" disabled={pending || !who}>✓ Done</button>
      {state?.error && <div className="error" style={{ width: "100%", margin: 0 }}>{state.error}</div>}
    </form>
  );
}
