import { notFound } from "next/navigation";
import { loadHousehold } from "@/lib/data";
import { RoommateRow, AddRoommateForm, AvailabilityForm } from "./forms";

export default async function RoommatesPage({ params }) {
  const { code } = await params;
  const data = await loadHousehold(code);
  if (!data) notFound();
  const { household, roommates, availability } = data;
  const joinCode = household.join_code;

  // { roommateId: { dayOfWeek: hours } }
  const hours = Object.fromEntries(roommates.map((r) => [r.id, {}]));
  for (const a of availability) if (hours[a.roommate_id]) hours[a.roommate_id][a.day_of_week] = a.hours;

  return (
    <div className="grid two">
      <section className="card">
        <div className="card-head">
          <h2>Weekly availability</h2>
        </div>
        <p className="muted small-text" style={{ marginTop: 0 }}>
          Roughly how many hours each roommate is free for chores on each day. RoomSync uses this to suggest
          who has time for a new chore before its due date.
        </p>
        <AvailabilityForm code={joinCode} roommates={roommates} initial={hours} />
      </section>

      <section className="card">
        <h2>Roommates</h2>
        <ul className="list">
          {roommates.map((r) => (
            <li key={r.id}><RoommateRow code={joinCode} roommate={r} /></li>
          ))}
        </ul>
        <h3>Add a roommate</h3>
        <AddRoommateForm code={joinCode} />
      </section>
    </div>
  );
}
