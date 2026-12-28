export const DAY = 86400000,
  START = Date.parse("2026-12-27T00:00:00+05:30");
export const dayOf = (t) => Math.floor((t - START) / DAY);
export const weekOf = (d) => d - (((d % 7) + 7) % 7);
export const date = (d, opts = { day: "numeric", month: "short" }) =>
  new Date(START + d * DAY).toLocaleDateString("en-US", {
    ...opts,
    timeZone: "Asia/Kolkata",
  });
export const defaults = { pomodoro: 25, short: 5, long: 15, focus: 50 };
export function duration(s) {
  const m = Math.floor(s / 60);
  return m >= 60
    ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "")
    : m
      ? m + "m"
      : s
        ? Math.floor(s) + "s"
        : "0m";
}
export function clock(seconds, length = seconds) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60];
  if (length >= 3600) parts.unshift(Math.floor(seconds / 3600));
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}
// Keep stored preferences and Firebase goals in whole minutes.
export const hoursForGoal = (minutes) => Number((minutes / 60).toFixed(2));
export const goalMinutes = (hours) => Math.round(hours * 60);
export function sessionMinutes(hours, minutes, label) {
  const value = hours * 60 + minutes;
  if (!Number.isInteger(value) || value < 1 || value > 240)
    throw Error(label + " must be between 1 minute and 4 hours.");
  return value;
}
export const total = (sessions, d, n = 1) =>
  sessions
    .filter((s) => s.day >= d && s.day < d + n)
    .reduce((a, b) => a + b.seconds, 0);
export function fresh(
  prefs = defaults,
  mode = "pomodoro",
  round = 1,
  rest = false,
) {
  const length =
    prefs[rest ? (round >= (prefs.rounds ?? 4) ? "long" : "short") : mode] * 60;
  return { mode, round, rest, length, left: length, started: 0, parts: [] };
}
export function elapsed(timer, now) {
  return timer.started
    ? Math.min(
        timer.left,
        Math.max(0, Math.floor((now - timer.started) / 1000)),
      )
    : 0;
}
export function pause(timer, now) {
  const seconds = elapsed(timer, now);
  if (!timer.started) return timer;
  return {
    ...timer,
    left: timer.left - seconds,
    started: 0,
    parts: seconds
      ? [...timer.parts, { start: timer.started, seconds }]
      : timer.parts,
  };
}
// Split each active interval at midnight IST, even if the tab was asleep.
export function entries(timer, now) {
  if (timer.rest) return [];
  const days = {};
  for (const part of pause(timer, now).parts) {
    let t = part.start,
      left = part.seconds;
    while (left > 0) {
      const day = dayOf(t);
      const seconds = Math.min(
        left,
        Math.ceil((START + (day + 1) * DAY - t) / 1000),
      );
      days[day] = (days[day] || 0) + seconds;
      left -= seconds;
      t += seconds * 1000;
    }
  }
  return Object.entries(days).map(([d, seconds]) => ({
    id: timer.id + "-" + d,
    at: Math.min(now, START + (+d + 1) * DAY - 1),
    day: +d,
    seconds,
    mode: timer.mode,
  }));
}
export function next(timer, prefs) {
  if (timer.mode === "focus") return fresh(prefs, "focus");
  return timer.rest
    ? fresh(
        prefs,
        "pomodoro",
        timer.round >= (timer.rounds ?? prefs.rounds ?? 4)
          ? 1
          : timer.round + 1,
      )
    : fresh(
        { ...prefs, rounds: timer.rounds ?? prefs.rounds },
        "pomodoro",
        timer.round,
        true,
      );
}
