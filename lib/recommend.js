import { addDays, dayOfWeek, daysBetween, formatDate } from "./dates.js";

const MAX_DAYS_AHEAD = 60;

// Free hours a roommate has from today through the due date, from their weekly availability.
function availableMinutes(hoursByDay, today, dueDate) {
  const days = Math.min(Math.max(daysBetween(today, dueDate), 0), MAX_DAYS_AHEAD);
  let minutes = 0;
  for (let i = 0; i <= days; i++) {
    minutes += (hoursByDay[dayOfWeek(addDays(today, i))] ?? 0) * 60;
  }
  return Math.round(minutes);
}

function hoursText(minutes) {
  const h = Math.round((minutes / 60) * 10) / 10;
  return `${h} ${h === 1 ? "hour" : "hours"}`;
}

/**
 * Smart chore assignment: suggests who should take a new chore.
 *
 * For each roommate it looks at:
 *  - completed points: work already done (fairness over time)
 *  - assigned points: open chores already on their plate (current workload)
 *  - free time: weekly availability from today to the due date, minus the time
 *    their other open chores due by then will take
 *
 * Roommates with enough free time for this chore are preferred. Among them, the
 * one with the fewest completed + assigned points is suggested; ties go to whoever
 * has more free time.
 *
 * @param chore        { id?, est_minutes, due_date }
 * @param roommates    [{ id, name }]
 * @param availability [{ roommate_id, day_of_week, hours }]
 * @param chores       every chore in the household [{ id, status, points, est_minutes, due_date, assigned_to, completed_by }]
 * @param today        "YYYY-MM-DD"
 */
export function recommendRoommate({ chore, roommates, availability, chores, today }) {
  if (roommates.length === 0) return null;

  const estMinutes = Number(chore.est_minutes) || 0;
  const dueDate = chore.due_date && chore.due_date >= today ? chore.due_date : today;
  const hasAvailability = availability.some((a) => Number(a.hours) > 0);

  const ranking = roommates.map((r) => {
    const hoursByDay = {};
    for (const a of availability) {
      if (a.roommate_id === r.id) hoursByDay[a.day_of_week] = Number(a.hours);
    }

    let completedPoints = 0;
    let assignedPoints = 0;
    let committedMinutes = 0;
    for (const c of chores) {
      if (c.id && c.id === chore.id) continue; // ignore the chore being edited
      if (c.status === "done" && (c.completed_by ?? c.assigned_to) === r.id) {
        completedPoints += c.points;
      } else if (c.status === "open" && c.assigned_to === r.id) {
        assignedPoints += c.points;
        if (c.due_date <= dueDate) committedMinutes += c.est_minutes;
      }
    }

    const freeMinutes = availableMinutes(hoursByDay, today, dueDate) - committedMinutes;
    return {
      id: r.id,
      name: r.name,
      completedPoints,
      assignedPoints,
      score: completedPoints + assignedPoints,
      freeMinutes,
      hasTime: !hasAvailability || freeMinutes >= estMinutes,
    };
  });

  ranking.sort((a, b) =>
    Number(b.hasTime) - Number(a.hasTime)
    || a.score - b.score
    || b.freeMinutes - a.freeMinutes
    || a.name.localeCompare(b.name));

  const pick = ranking[0];
  const noneHaveTime = hasAvailability && !pick.hasTime;
  const workload = `${pick.score} points (${pick.completedPoints} done + ${pick.assignedPoints} assigned)`;
  const byWhen = formatDate(dueDate);

  let reason;
  if (!hasAvailability) {
    reason = `${pick.name} has the lightest workload: ${workload}. Add availability on the Roommates page to factor in free time.`;
  } else if (noneHaveTime) {
    reason = `Nobody has enough free time before ${byWhen}, so ${pick.name} is suggested for the lightest workload: ${workload}.`;
  } else {
    reason = `${pick.name} has the lightest workload among roommates with time for it: ${workload}, with ${hoursText(Math.max(pick.freeMinutes, 0))} free before ${byWhen}.`;
  }

  return { pickId: pick.id, reason, ranking, hasAvailability, noneHaveTime };
}
