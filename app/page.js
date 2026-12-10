"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createHousehold } from "./actions";
import { normalizeCode, isValidCode } from "@/lib/code";
import ThemeToggle from "./ui/ThemeToggle";

export default function Home() {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(createHousehold, null);
  const [name, setName] = useState("");
  const [roommates, setRoommates] = useState(["", ""]);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [recent, setRecent] = useState([]);

  useEffect(() => {
    try { setRecent(JSON.parse(localStorage.getItem("recentHouseholds") || "[]")); } catch {}
  }, []);

  function setRoommate(i, value) {
    setRoommates((prev) => prev.map((n, idx) => (idx === i ? value : n)));
  }

  function join(e) {
    e.preventDefault();
    const code = normalizeCode(joinCode);
    if (!isValidCode(code)) {
      setJoinError("Join codes are 6 letters and numbers, like K7PQ2M.");
      return;
    }
    router.push(`/h/${code}`);
  }

  return (
    <main className="narrow">
      <div className="topbar">
        <div>
          <h1>RoomSync</h1>
          <p className="subtitle">Split bills and chores fairly with your roommates, all in one place.</p>
        </div>
        <ThemeToggle />
      </div>

      {recent.length > 0 && (
        <section className="card recent">
          <h2>Your households</h2>
          {recent.map((h) => (
            <a key={h.code} href={`/h/${h.code}`} className="button-link small">{h.name} · {h.code}</a>
          ))}
        </section>
      )}

      <section className="card">
        <h2>Create a household</h2>
        <form action={formAction}>
          {state?.error && <div className="error" role="alert">{state.error}</div>}
          <div className="field">
            <label htmlFor="name">Household name</label>
            <input id="name" name="name" placeholder="e.g. Riverside Apt 4B" maxLength={80}
              value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div className="field">
            <span className="label">Roommates</span>
            {roommates.map((r, i) => (
              <div key={i} className="actions" style={{ marginBottom: 8 }}>
                <input name="roommate" placeholder={`Roommate ${i + 1}${i === 0 ? " (you)" : ""}`} maxLength={40}
                  aria-label={`Roommate ${i + 1} name`}
                  value={r} onChange={(e) => setRoommate(i, e.target.value)} style={{ flex: 1, width: "auto" }} />
                {roommates.length > 1 && (
                  <button type="button" className="ghost small" aria-label={`Remove roommate ${i + 1}`}
                    onClick={() => setRoommates((prev) => prev.filter((_, idx) => idx !== i))}>✕</button>
                )}
              </div>
            ))}
            {roommates.length < 12 && (
              <button type="button" className="link" onClick={() => setRoommates((prev) => [...prev, ""])}>
                + Add roommate
              </button>
            )}
          </div>

          <button type="submit" disabled={pending}>{pending ? "Creating…" : "Create household"}</button>
        </form>
      </section>

      <div className="divider">or</div>

      <section className="card">
        <h2>Join with a code</h2>
        <form onSubmit={join} className="actions">
          <input aria-label="Join code" placeholder="6-character code" value={joinCode} maxLength={10}
            onChange={(e) => { setJoinCode(e.target.value); setJoinError(""); }}
            style={{ flex: 1, width: "auto", textTransform: "uppercase", letterSpacing: "0.1em" }} />
          <button type="submit">Open</button>
        </form>
        {joinError && <p className="error" style={{ marginTop: 12 }}>{joinError}</p>}
        <p className="muted small-text" style={{ marginBottom: 0 }}>
          Trying it out? Open the demo household with code <a href="/h/DEMO42">DEMO42</a>.
        </p>
      </section>

      <p className="footer-note">
        No accounts: anyone with a household&apos;s join code can view and edit it, so share it only with your roommates.
      </p>
    </main>
  );
}
