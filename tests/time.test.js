import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clock,
  hoursForGoal,
  goalMinutes,
  sessionMinutes,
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

test("long timers keep their hour digits across the hour boundary", () => {
  assert.equal(clock(1500), "25:00");
  assert.equal(clock(3600), "01:00:00");
  assert.equal(clock(3599, 3600), "00:59:59");
  assert.equal(clock(0, 3600), "00:00:00");
  assert.equal(clock(sessionMinutes(2, 15) * 60), "02:15:00");
  assert.equal(sessionMinutes(4, 0), 240);
  assert.throws(() => sessionMinutes(4, 1, "Focus timer"));
  assert.throws(() => sessionMinutes(0, 0, "Pomodoro"));
});
test("daily targets in decimal hours preserve all existing minute values", () => {
  assert.equal(goalMinutes(1.5), 90);
  for (let m = 1; m <= 1440; m++) assert.equal(goalMinutes(hoursForGoal(m)), m);
});
