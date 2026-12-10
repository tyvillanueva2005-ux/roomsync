import { daysBetween, relativeDay } from "@/lib/dates";

export default function DueBadge({ due, today }) {
  const days = daysBetween(today, due);
  const cls = days < 0 ? "overdue" : days <= 1 ? "soon" : "plain";
  return <span className={`badge ${cls}`}>{days < 0 ? "Overdue · " : "Due "}{relativeDay(due, today)}</span>;
}
