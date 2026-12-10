// Money is always handled as whole cents so totals never drift by a penny.

export function money(cents) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// "12.5" -> 1250. Returns null for anything that isn't a positive amount.
export function toCents(value) {
  const text = String(value ?? "").trim().replace(/[$,]/g, "");
  if (!/^\d*(\.\d{0,2})?$/.test(text) || text === "" || text === ".") return null;
  const cents = Math.round(parseFloat(text) * 100);
  return cents > 0 ? cents : null;
}

// Split a total evenly between people, in cents. Leftover cents go to the first
// people in the list, so the shares always add up to exactly the total.
export function splitEvenly(totalCents, ids) {
  const shares = {};
  if (ids.length === 0) return shares;
  const base = Math.floor(totalCents / ids.length);
  const remainder = totalCents - base * ids.length;
  ids.forEach((id, i) => {
    shares[id] = base + (i < remainder ? 1 : 0);
  });
  return shares;
}
