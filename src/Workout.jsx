import React, { useMemo, useState } from "react";
import { Activity, Plus, Trash2, Trophy, Dumbbell } from "lucide-react";

const today = () => new Date().toLocaleDateString("en-CA");
const read = (key) => {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
};
const weekStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.toLocaleDateString("en-CA");
};

export default function Workout({ uid }) {
  const key = "kit:workouts:" + (uid || "guest");
  const [logs, setLogs] = useState(() => read(key));
  const [exercise, setExercise] = useState("");
  const [sets, setSets] = useState(3);
  const [reps, setReps] = useState(10);
  const save = (next) => { localStorage.setItem(key, JSON.stringify(next)); setLogs(next); };
  const weekly = useMemo(() => logs.filter((x) => x.date >= weekStart()), [logs]);
  const xp = weekly.reduce((n, x) => n + x.sets * x.reps * 2, 0);
  const allXp = logs.reduce((n, x) => n + x.sets * x.reps * 2, 0);
  const level = Math.floor(allXp / 500) + 1;
  const add = (event) => {
    event.preventDefault();
    if (!exercise.trim()) return;
    save([{ id: crypto.randomUUID(), name: exercise.trim(), sets: Number(sets), reps: Number(reps), date: today() }, ...logs]);
    setExercise("");
  };
  return <section className="workout-page">
    <div className="workout-hero card">
      <div><span className="workout-kicker"><Dumbbell size={16}/> KIT · MOVEMENT</span><h2>Build strength, one set at a time.</h2><p>Log your training and see your progress grow week by week.</p></div>
      <div className="workout-level"><Trophy/><strong>Level {level}</strong><span>{allXp % 500} / 500 XP</span><i><b style={{width: `${(allXp % 500) / 5}%`}}/></i></div>
    </div>
    <div className="workout-summary">
      <article className="card"><span>This week</span><strong>{weekly.length}</strong><small>exercise logs</small></article>
      <article className="card"><span>Training volume</span><strong>{weekly.reduce((n,x)=>n+x.sets*x.reps,0)}</strong><small>total reps</small></article>
      <article className="card"><span>Earned XP</span><strong>{xp}</strong><small>this week</small></article>
    </div>
    <div className="workout-columns">
      <form className="card workout-form" onSubmit={add}>
        <h2><Plus/> Log exercise</h2>
        <label>Exercise<input value={exercise} onChange={e=>setExercise(e.target.value)} placeholder="e.g. Squats" required maxLength={60}/></label>
        <div className="workout-numbers"><label>Sets<input required type="number" min="1" max="99" value={sets} onChange={e=>setSets(e.target.value)}/></label><label>Reps per set<input required type="number" min="1" max="999" value={reps} onChange={e=>setReps(e.target.value)}/></label></div>
        <button className="primary" type="submit"><Plus/> Add workout</button>
      </form>
      <section className="card workout-history"><h2><Activity/> Training log</h2>{logs.length ? logs.slice(0,30).map(x=><article key={x.id}><span className="workout-log-icon"><Dumbbell/></span><div><strong>{x.name}</strong><small>{x.sets} sets × {x.reps} reps · {x.date}</small></div><b>+{x.sets*x.reps*2} XP</b><button aria-label={`Delete ${x.name}`} onClick={()=>save(logs.filter(y=>y.id!==x.id))}><Trash2/></button></article>) : <p className="workout-empty">Your workout log will appear here. Add your first exercise to start building a weekly streak.</p>}</section>
    </div>
  </section>;
}
