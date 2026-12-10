import Link from "next/link";

export default function NotFound() {
  return (
    <main className="narrow">
      <div className="card">
        <h1>Household not found</h1>
        <p className="muted">Check the join code with your roommates. Codes are 6 letters and numbers, like K7PQ2M.</p>
        <Link href="/" className="button-link">Back to RoomSync</Link>
      </div>
    </main>
  );
}
