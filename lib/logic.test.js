import { test } from "node:test";
import assert from "node:assert/strict";

import { money, toCents, splitEvenly } from "./money.js";
import { computeBalances, settleUp } from "./balances.js";
import { chorePoints } from "./points.js";
import { recommendRoommate } from "./recommend.js";
import { addDays, dayOfWeek, daysBetween, isValidISODate, todayISO } from "./dates.js";
import { normalizeCode, generateCode } from "./code.js";

test("toCents parses dollar amounts and rejects bad ones", () => {
  assert.equal(toCents("12.5"), 1250);
  assert.equal(toCents("$1,200.99"), 120099);
  assert.equal(toCents("0.01"), 1);
  assert.equal(toCents("0"), null);
  assert.equal(toCents("-5"), null);
  assert.equal(toCents("abc"), null);
  assert.equal(toCents("1.234"), null);
  assert.equal(money(96445), "$964.45");
});

test("splitEvenly always adds up to the exact total", () => {
  assert.deepEqual(splitEvenly(10000, ["a", "b", "c"]), { a: 3334, b: 3333, c: 3333 });
  assert.deepEqual(splitEvenly(9645, ["a", "b", "c"]), { a: 3215, b: 3215, c: 3215 });
  const shares = splitEvenly(101, ["a", "b", "c", "d"]);
  assert.equal(Object.values(shares).reduce((s, v) => s + v, 0), 101);
  assert.deepEqual(splitEvenly(500, []), {});
});

const people = [{ id: "alex" }, { id: "sam" }, { id: "jo" }];

test("balances: payer is owed, sharers owe, payments move money back", () => {
  const expenses = [
    { paid_by: "alex", amount_cents: 9000, shares: [
      { roommate_id: "alex", share_cents: 3000 },
      { roommate_id: "sam", share_cents: 3000 },
      { roommate_id: "jo", share_cents: 3000 },
    ] },
  ];
  let net = computeBalances(people, expenses, []);
  assert.deepEqual(net, { alex: 6000, sam: -3000, jo: -3000 });

  net = computeBalances(people, expenses, [{ from_roommate: "sam", to_roommate: "alex", amount_cents: 3000 }]);
  assert.deepEqual(net, { alex: 3000, sam: 0, jo: -3000 });
  // Everyone's balance always sums to zero.
  assert.equal(Object.values(net).reduce((s, v) => s + v, 0), 0);
});

test("settleUp produces transfers that clear every balance", () => {
  const balances = { alex: 7000, sam: -2500, jo: -4500 };
  const transfers = settleUp(balances);
  assert.deepEqual(transfers, [
    { from: "jo", to: "alex", cents: 4500 },
    { from: "sam", to: "alex", cents: 2500 },
  ]);
  const after = { ...balances };
  for (const t of transfers) { after[t.from] += t.cents; after[t.to] -= t.cents; }
  assert.ok(Object.values(after).every((v) => v === 0));
  assert.deepEqual(settleUp({ alex: 0, sam: 0 }), []);
});

test("chorePoints rewards longer and harder chores", () => {
  assert.equal(chorePoints(5, 1), 1);   // take out trash
  assert.equal(chorePoints(60, 3), 18); // deep clean kitchen
  assert.equal(chorePoints(30, 2), 6);
  assert.equal(chorePoints(1, 1), 1);   // never zero
});

test("dates are handled as calendar days", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(daysBetween("2026-12-10", "2026-12-13"), 3);
  assert.equal(dayOfWeek("2026-12-10"), 4); // Thursday
  assert.ok(isValidISODate("2026-02-28"));
  assert.ok(!isValidISODate("2026-02-30"));
});

test("today follows the visitor's time zone, not the server's", () => {
  const evening = new Date("2026-12-13T04:30:00Z"); // 8:30 PM on Dec 12 in Los Angeles
  assert.equal(todayISO(evening, "America/Los_Angeles"), "2026-12-12");
  assert.equal(todayISO(evening, "UTC"), "2026-12-13");
  assert.match(todayISO(evening, "Not/AZone"), /^2026-12-1[23]$/);
});

test("join codes are 6 unambiguous characters and typed codes are cleaned up", () => {
  for (let i = 0; i < 50; i++) assert.match(generateCode(), /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(normalizeCode(" dem042 "), "DEMO42");
  assert.equal(normalizeCode("ab-cd-ef"), "ABCDEF");
});

// --- Smart chore assignment -------------------------------------------------

const TODAY = "2026-12-10"; // a Thursday
const roommates = [{ id: "alex", name: "Alex" }, { id: "sam", name: "Sam" }, { id: "jo", name: "Jordan" }];
const done = (who, points) => ({ status: "done", completed_by: who, assigned_to: who, points, est_minutes: 10, due_date: "2026-12-01" });
const weekly = (id, hours) => [0, 1, 2, 3, 4, 5, 6].map((d) => ({ roommate_id: id, day_of_week: d, hours }));

test("recommend: with no availability, the lightest workload is suggested", () => {
  const rec = recommendRoommate({
    chore: { est_minutes: 30, due_date: "2026-12-12" },
    roommates, availability: [], today: TODAY,
    chores: [done("alex", 18), done("sam", 15), done("jo", 6)],
  });
  assert.equal(rec.pickId, "jo");
  assert.equal(rec.hasAvailability, false);
  assert.match(rec.reason, /Add availability/);
});

test("recommend: someone without free time is skipped even with fewer points", () => {
  const rec = recommendRoommate({
    chore: { est_minutes: 60, due_date: "2026-12-11" }, // today + tomorrow
    roommates, today: TODAY,
    availability: [...weekly("alex", 2), ...weekly("sam", 2), ...weekly("jo", 0)],
    chores: [done("alex", 18), done("sam", 15), done("jo", 0)],
  });
  assert.equal(rec.pickId, "sam");
  assert.equal(rec.ranking.find((r) => r.id === "jo").hasTime, false);
  assert.match(rec.reason, /Sam has the lightest workload/);
});

test("recommend: open assigned chores count as workload and use up free time", () => {
  const rec = recommendRoommate({
    chore: { est_minutes: 30, due_date: "2026-12-10" },
    roommates, today: TODAY,
    availability: [...weekly("alex", 1), ...weekly("sam", 1), ...weekly("jo", 1)],
    chores: [
      done("alex", 5), done("sam", 5), done("jo", 5),
      // Jordan already has a 45-minute chore due today: only 15 free minutes left.
      { status: "open", assigned_to: "jo", points: 1, est_minutes: 45, due_date: "2026-12-10" },
      // Alex has a bigger chore due later: counts as workload, not as time today.
      { status: "open", assigned_to: "alex", points: 8, est_minutes: 40, due_date: "2026-12-20" },
    ],
  });
  const jo = rec.ranking.find((r) => r.id === "jo");
  assert.equal(jo.freeMinutes, 15);
  assert.equal(jo.hasTime, false);
  assert.equal(rec.pickId, "sam");
});

test("recommend: ties go to whoever has more free time", () => {
  const rec = recommendRoommate({
    chore: { est_minutes: 20, due_date: "2026-12-12" },
    roommates, today: TODAY,
    availability: [...weekly("alex", 1), ...weekly("sam", 3), ...weekly("jo", 2)],
    chores: [],
  });
  assert.equal(rec.pickId, "sam");
});

test("recommend: when nobody has time, it still suggests the lightest workload", () => {
  const rec = recommendRoommate({
    chore: { est_minutes: 300, due_date: "2026-12-10" },
    roommates, today: TODAY,
    availability: weekly("alex", 1),
    chores: [done("alex", 10), done("sam", 2), done("jo", 4)],
  });
  assert.equal(rec.noneHaveTime, true);
  assert.equal(rec.pickId, "sam");
  assert.match(rec.reason, /Nobody has enough free time/);
});

test("recommend: the chore being edited does not count against its assignee", () => {
  const rec = recommendRoommate({
    chore: { id: "c1", est_minutes: 30, due_date: "2026-12-12" },
    roommates: roommates.slice(0, 2), availability: [], today: TODAY,
    chores: [{ id: "c1", status: "open", assigned_to: "alex", points: 50, est_minutes: 30, due_date: "2026-12-12" }, done("sam", 3)],
  });
  assert.equal(rec.pickId, "alex");
});
