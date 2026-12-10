export const CATEGORIES = [
  { value: "rent", label: "Rent", icon: "🏠" },
  { value: "utilities", label: "Utilities", icon: "💡" },
  { value: "groceries", label: "Groceries", icon: "🛒" },
  { value: "supplies", label: "Household supplies", icon: "🧻" },
  { value: "other", label: "Other", icon: "📦" },
];

export function category(value) {
  return CATEGORIES.find((c) => c.value === value) ?? CATEGORIES[CATEGORIES.length - 1];
}
