export const DIFFICULTIES = [
  { value: 1, label: "Easy" },
  { value: 2, label: "Medium" },
  { value: 3, label: "Hard" },
];

export function difficultyLabel(value) {
  return DIFFICULTIES.find((d) => d.value === Number(value))?.label ?? "?";
}

// Contribution points for a chore: 1 point per 10 minutes, multiplied by
// difficulty (easy x1, medium x2, hard x3), and always at least 1.
// Taking out the trash (5 min, easy) = 1 point; deep cleaning the kitchen (60 min, hard) = 18.
export function chorePoints(estMinutes, difficulty) {
  return Math.max(1, Math.round((Number(estMinutes) / 10) * Number(difficulty)));
}

// "1 pt", "18 pts"
export function pts(n) {
  return `${n} ${n === 1 ? "pt" : "pts"}`;
}
