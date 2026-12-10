"use client";

export default function Error({ error, reset }) {
  return (
    <main className="narrow">
      <div className="card">
        <h1>Something went wrong</h1>
        <p className="muted">{error?.message || "RoomSync couldn't load this page."}</p>
        <div className="actions">
          <button type="button" onClick={() => reset()}>Try again</button>
          <a href="/" className="button-link">Home</a>
        </div>
      </div>
    </main>
  );
}
