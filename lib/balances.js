// Balances are always worked out from the saved records, so editing or deleting
// an expense or payment automatically changes everyone's totals.

// Returns { roommateId: cents }. Positive = the household owes them money.
// Negative = they owe money.
export function computeBalances(roommates, expenses, payments) {
  const net = Object.fromEntries(roommates.map((r) => [r.id, 0]));
  const add = (id, cents) => {
    if (id in net) net[id] += cents;
  };

  for (const e of expenses) {
    add(e.paid_by, e.amount_cents);
    for (const s of e.shares ?? []) add(s.roommate_id, -s.share_cents);
  }
  for (const p of payments) {
    add(p.from_roommate, p.amount_cents);
    add(p.to_roommate, -p.amount_cents);
  }
  return net;
}

// Turns balances into the fewest simple "X pays Y" transfers (largest debts first).
// Returns [{ from, to, cents }].
export function settleUp(balances) {
  const debtors = [];
  const creditors = [];
  for (const [id, cents] of Object.entries(balances)) {
    if (cents < 0) debtors.push({ id, cents: -cents });
    else if (cents > 0) creditors.push({ id, cents });
  }
  const bySize = (a, b) => b.cents - a.cents || a.id.localeCompare(b.id);
  debtors.sort(bySize);
  creditors.sort(bySize);

  const transfers = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].cents, creditors[c].cents);
    transfers.push({ from: debtors[d].id, to: creditors[c].id, cents: amount });
    debtors[d].cents -= amount;
    creditors[c].cents -= amount;
    if (debtors[d].cents === 0) d++;
    if (creditors[c].cents === 0) c++;
  }
  return transfers;
}
