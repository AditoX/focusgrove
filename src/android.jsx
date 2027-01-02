import React, { useEffect, useState } from "react";
import { Blocks, ChevronRight, Check, ListPlus, ChartNoAxesColumn } from "lucide-react";

export const mobile =
  import.meta.env.MODE === "android" ? window.FocusGroveAndroid : null;
const getStatus = () => JSON.parse(mobile.status());

// Keep the service in sync even when another dashboard tab is showing.
export function useAppBlocking(end, signedIn) {
  const [state, setState] = useState(() => mobile && getStatus());
  useEffect(() => {
    if (!mobile) return;
    function refresh() {
      if (mobile.syncSession) mobile.syncSession(end, signedIn);
      else mobile.session(end);
      setState(getStatus());
    }
    refresh();
    window.addEventListener("grovechange", refresh);
    const id = end && setInterval(() => setState(getStatus()), 1000);
    return () => {
      window.removeEventListener("grovechange", refresh);
      clearInterval(id);
    };
  }, [end, signedIn]);
  return state;
}

export function AppBlocking({ state, focusing, choose }) {
  const count = state.selected.length;
  const ready = state.usage && state.overlay && count > 0;
  const active = ready && focusing && state.active;
  return (
    <section className="card app-blocking">
      <div className="row">
        <h2>
          <Blocks /> App blocking
        </h2>
        <span className={ready && (!focusing || active) ? "badge ok" : "badge"}>
          {active
            ? "Active"
            : !count
              ? "Off"
              : !ready
                ? "Set up"
                : focusing
                  ? "Inactive"
                  : "Ready"}
        </span>
      </div>
      <p>
        {!count
          ? "Return to your timer when you open a selected app. Blocking stops on breaks."
          : ready
            ? "Selected apps bring you back to your timer. Pause or take a break to use them."
            : "Allow usage access to detect selected apps and display over other apps to show the return prompt. Choose FocusGrove in Android Settings. Your list stays on this phone."}
      </p>
      <button className="soft wide" onClick={choose}>
        <ListPlus />
        {count
          ? count + (count === 1 ? " app selected" : " apps selected")
          : "Choose apps"}
        <ChevronRight />
      </button>
      {count > 0 &&
        !ready &&
        ["usage", "overlay"].map((kind) => (
          <button
            key={kind}
            className="link wide"
            disabled={state[kind]}
            onClick={() => mobile.permission(kind)}
          >
            {kind === "usage" ? "Usage access" : "Display over other apps"}
            {state[kind] ? <Check /> : <ChevronRight />}
          </button>
        ))}
      {focusing && state.failed && (
        <p role="alert">
          Blocking could not start. Pause and resume the timer.
        </p>
      )}
    </section>
  );
}

export function AppPicker({ state, close }) {
  const [apps] = useState(() =>
    Object.entries(JSON.parse(mobile.apps())).sort(
      ([a, name], [b, other]) =>
        Number(state.selected.includes(b)) -
          Number(state.selected.includes(a)) || name.localeCompare(other),
    ),
  );
  const [selected, select] = useState(() =>
    apps.filter(([id]) => state.selected.includes(id)).map(([id]) => id),
  );
  const [query, search] = useState("");
  const results = apps.filter(([id, name]) =>
    (name + " " + id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div className="picker">
      <p>
        Only these apps will trigger a reminder. Your choices stay on this
        phone.
      </p>
      <input
        type="search"
        aria-label="Search apps"
        placeholder="Search apps"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="row">
        <strong>{selected.length} selected</strong>
        <button
          className="link"
          disabled={!selected.length}
          onClick={() => select([])}
        >
          Clear all
        </button>
      </div>
      <div className="app-list">
        {!results.length && (
          <p>
            {apps.length
              ? "No matching apps."
              : "No other apps available to select."}
          </p>
        )}
        {results.map(([id, name]) => (
          <label key={id}>
            <span>
              {name}
              <small>{id}</small>
            </span>
            <input
              type="checkbox"
              checked={selected.includes(id)}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...selected, id]
                    : selected.filter((item) => id !== item),
                )
              }
            />
          </label>
        ))}
      </div>
      <button
        className="primary wide"
        onClick={() => {
          mobile.save(JSON.stringify(selected));
          close();
        }}
      >
        Save selection
      </button>
    </div>
  );
}

export function ScreenTimeReport() {
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const load = () => {
    try { setReport(JSON.parse(mobile.screenTime())); setError(""); }
    catch { setError("Allow Usage access to view your screen-time report."); }
  };
  useEffect(() => { load(); }, []);
  const hours = seconds => {
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60);
    return h ? `${h}h ${m}m` : `${m}m`;
  };
  return <section className="card"><h2><ChartNoAxesColumn /> Weekly screen time</h2>
    <p>This week {hours(report?.thisWeek || 0)} · Last week {hours(report?.lastWeek || 0)}</p>
    {report && <p>{report.change <= 0 ? "Screen time decreased " + hours(-report.change) : "Screen time increased " + hours(report.change)} from last week.</p>}
    {error && <p role="status">{error}</p>}
    <button className="link" onClick={load}>Refresh report</button>
    <h3>App usage · This week</h3>
    {report?.apps.map(app => <p key={app.packageName}>{app.name} · {hours(app.seconds)} · {app.kind}</p>)}
    <p>App totals stay on this phone. Edit categories in Screen time settings.</p>
  </section>;
}
