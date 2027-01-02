import React, { useEffect, useState } from "react";
import { Activity, Plus, Trash2, Trophy, Dumbbell } from "lucide-react";

import {
  watchWorkouts,
  saveWorkout,
  removeWorkout,
  importWorkouts,
} from "./cloud";
import { START, DAY, date, dayOf } from "./time";
const iso = (day) =>
  new Date(START + (day + 0.5) * DAY).toISOString().slice(0, 10);
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "[]");
  } catch {
    return [];
  }
};
function valid(row) {
  return (
    row &&
    typeof row.name === "string" &&
    typeof row.id === "string" &&
    /^[a-f0-9-]{36}$/i.test(row.id) &&
    typeof row.date === "string" &&
    Number.isInteger(row.sets) &&
    row.sets > 0 &&
    row.sets <= 99 &&
    Number.isInteger(row.reps) &&
    row.reps > 0 &&
    row.reps <= 999
  );
}
function stats(rows) {
  const sets = rows.reduce((n, x) => n + x.sets, 0);
  const reps = rows.reduce((n, x) => n + x.reps * x.sets, 0);
  return [sets, reps, reps * 2];
}
export default function Workout({ uid, today }) {
  const key = "kit:workouts:" + (uid || "guest");
  const [original] = useState(() => {
    const data = read(key);
    return Array.isArray(data) ? data.filter(valid) : [];
  });
  const [logs, setLogs] = useState(original);
  const [sync, setSync] = useState(
    uid ? "Connecting…" : "Guest · Saved on this device",
  );
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(30);
  useEffect(() => {
    if (!uid) return;
    let closed = false;
    setError("");
    const fail = () => {
      if (!closed)
        setError("Sync interrupted. Check your connection and retry.");
    };
    const stop = watchWorkouts(
      uid,
      (rows, metadata) => {
        if (closed) return;
        const merged = new Map(original.map((x) => [x.id, x]));
        for (const row of rows) {
          if (row.deleted) merged.delete(row.id);
          else if (valid(row)) merged.set(row.id, row);
        }
        setLogs(
          [...merged.values()].sort(
            (a, b) =>
              b.date.localeCompare(a.date) ||
              (b.created || 0) - (a.created || 0) ||
              b.id.localeCompare(a.id),
          ),
        );
        setSync(
          metadata.hasPendingWrites
            ? "Saving…"
            : metadata.fromCache
              ? "Offline · Waiting to sync"
              : original.some((x) => !rows.some((y) => y.id === x.id))
                ? "Importing workouts…"
                : "Synced to your account",
        );
      },
      fail,
    );
    if (original.length && localStorage.getItem(key)) {
      const source = localStorage.getItem(key);
      importWorkouts(uid, original)
        .then(() => {
          if (
            localStorage.getItem(key) === source &&
            read(key).length === original.length
          )
            localStorage.removeItem(key);
        })
        .catch(fail);
    }
    return () => {
      closed = true;
      stop();
    };
  }, [uid, key, original, retry]);
  function save(entry, remove = false) {
    if (uid) {
      (remove ? removeWorkout(uid, entry.id) : saveWorkout(uid, entry)).catch(
        () => setError("Change could not be saved. Reconnect and try again."),
      );
    } else {
      const next = remove
        ? logs.filter((x) => x.id !== entry.id)
        : [entry, ...logs];
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setLogs(next);
      } catch {
        setError("Device storage is full. Free space and try again.");
      }
    }
  }
  const monday = today - ((((today + 6) % 7) + 7) % 7) - offset * 7;
  const week = (start) =>
    logs.filter((row) => row.date >= iso(start) && row.date < iso(start + 7));
  const weekly = week(monday);
  const current = stats(weekly),
    previous = stats(week(monday - 7));
  const allXp = stats(logs)[2];
  const [exercise, setExercise] = useState("");
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const level = Math.floor(allXp / 500) + 1;
  const add = (event) => {
    event.preventDefault();
    if (!exercise.trim()) return;
    setOffset(0);
    save({
      created: Date.now(),
      id: crypto.randomUUID(),
      name: exercise.trim(),
      sets: Number(sets),
      reps: Number(reps),
      date: iso(dayOf(Date.now())),
    });
    setExercise("");
  };
  return (
    <section className="workout-page">
      <div className="workout-hero card">
        <div>
          <span className="workout-kicker">
            <Dumbbell size={16} /> KIT · MOVEMENT
          </span>
          <h2>Build strength, one set at a time.</h2>
          <p>Earn 2 XP per rep and level up every 500 XP.</p>
          <small role="status">{sync}</small>
        </div>
        <div className="workout-level">
          <Trophy />
          <strong>Level {level}</strong>
          <span>{allXp % 500} / 500 XP</span>
          <i>
            <b style={{ width: `${(allXp % 500) / 5}%` }} />
          </i>
        </div>
      </div>
      {error && (
        <div role="alert">
          {error}{" "}
          <button
            className="soft"
            onClick={() => {
              setError("");
              setRetry(retry + 1);
            }}
          >
            Retry
          </button>
        </div>
      )}
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <h2>
          {offset ? "Weekly report" : "This week"} · {date(monday)} –{" "}
          {date(monday + 6)}
        </h2>
        <div className="row">
          <button className="soft" onClick={() => setOffset(offset + 1)}>
            Previous
          </button>
          <button
            className="soft"
            disabled={!offset}
            onClick={() => setOffset(offset - 1)}
          >
            Next
          </button>
        </div>
      </div>
      <div className="workout-summary">
        {["Sets", "Reps", "XP earned"].map((label, i) => {
          const delta = current[i] - previous[i];
          return (
            <article className="card" key={label}>
              <span>{label}</span>
              <strong>{current[i]}</strong>
              <small>
                {delta > 0 ? "+" : ""}
                {delta} vs prior week
              </small>
            </article>
          );
        })}
      </div>
      <div className="workout-columns">
        <form className="card workout-form" onSubmit={add}>
          <h2>
            <Plus /> Log exercise
          </h2>
          <label>
            Exercise
            <input
              value={exercise}
              onChange={(e) => setExercise(e.target.value)}
              placeholder="e.g. Squats"
              required
              maxLength={60}
            />
          </label>
          <div className="workout-numbers">
            <label>
              Sets
              <input
                required
                type="number"
                min="1"
                max="99"
                value={sets}
                onChange={(e) => setSets(e.target.value)}
              />
            </label>
            <label>
              Reps per set
              <input
                required
                type="number"
                min="1"
                max="999"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
              />
            </label>
          </div>
          <button className="primary" type="submit">
            <Plus /> Add workout
          </button>
        </form>
        <section className="card workout-history">
          <h2>
            <Activity /> Training log
          </h2>
          {logs.length ? (
            logs.slice(0, limit).map((x) => (
              <article key={x.id}>
                <span className="workout-log-icon">
                  <Dumbbell />
                </span>
                <div>
                  <strong>{x.name}</strong>
                  <small>
                    {x.sets} sets × {x.reps} reps · {x.date}
                  </small>
                </div>
                <b>+{x.sets * x.reps * 2} XP</b>
                <button
                  aria-label={`Delete ${x.name}`}
                  onClick={() => save(x, true)}
                >
                  <Trash2 />
                </button>
              </article>
            ))
          ) : (
            <p className="workout-empty">
              Your workout log will appear here. Add your first exercise to see
              your weekly progress.
            </p>
          )}
          {logs.length > limit && (
            <button className="soft" onClick={() => setLimit(limit + 30)}>
              Show more
            </button>
          )}
        </section>
      </div>
    </section>
  );
}
