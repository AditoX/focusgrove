import { test } from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  fresh,
  pause,
  next,
  elapsed,
  entries,
  weekOf,
  dayOf,
  total,
  START,
  DAY,
} from "../src/time.js";
const sunday = START + 7 * DAY;
test("weekly boundary in India and year rollover", () => {
  assert.equal(weekOf(dayOf(sunday - 1)), 0);
  assert.equal(weekOf(dayOf(Date.parse("2027-01-03T00:00:00+05:30"))), 7);
});
test("pause, resume, overnight split and late wake-up", () => {
  let t = { ...fresh(), started: sunday - 120000, id: "study" };
  t = pause(t, sunday - 90000);
  assert.equal(t.left, 1470);
  t = { ...t, started: sunday - 15000 };
  const rows = entries(t, sunday + DAY);
  assert.equal(total(rows, 0, 7), 45);
  assert.equal(total(rows, 7, 7), 1455);
  assert.equal(elapsed(t, sunday + DAY), 1470);
});
test("short and long breaks do not score", () => {
  let t = fresh();
  for (let i = 1; i <= 4; i++) {
    assert.equal(t.round, i);
    t = next(t, defaults);
    assert.equal(t.left, i === 4 ? 900 : 300);
    assert.equal(entries({ ...t, started: sunday }, sunday + DAY).length, 0);
    t = next(t, defaults);
  }
  assert.equal(t.round, 1);
  assert.deepEqual(
    next(fresh(defaults, "focus"), defaults),
    fresh(defaults, "focus"),
  );
});
