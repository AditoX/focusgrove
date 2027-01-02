import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Search,
  Check,
} from "lucide-react";
import "./usage.css";
const categories = ["Distracting", "Productive", "Others"];
const colors = ["var(--usage-distracting)", "var(--usage-productive)", "var(--usage-other)"];
function duration(ms) {
  const mins = Math.floor(ms / 60000);
  if (!mins) return ms ? "<1m" : "0m";
  return mins < 60
    ? mins + "m"
    : Math.floor(mins / 60) + "h " + (mins % 60) + "m";
}
const sum = (values) => values.reduce((a, b) => a + b, 0);
function AppIcon({ mobile, app }) {
  const [icon] = useState(() => mobile.usageIcon(app.id));
  return icon ? <img src={icon} alt="" /> : <b>{app.name.slice(0, 1)}</b>;
}
export default function Usage({ mobile, back }) {
  const [report, setReport] = useState(null),
    [weekly, setWeekly] = useState(false),
    [offset, setOffset] = useState(0),
    [filter, setFilter] = useState("All apps"),
    [query, search] = useState(""),
    [help, toggle] = useState(false);
  useEffect(() => {
    function load() {
      try {
        setReport(JSON.parse(mobile.screenTime()));
      } catch {
        setReport(null);
      }
    }
    load();
    window.addEventListener("grovechange", load);
    const timer = setInterval(load, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("grovechange", load);
    };
  }, [mobile]);
  const header = (
    <div className="usage-head">
      <button onClick={back} aria-label="Back to focus">
        <ArrowLeft />
      </button>
      <h1>Usage stats</h1>
      <button aria-expanded={help} onClick={() => toggle(!help)}>
        <CircleHelp /> Help
      </button>
    </div>
  );
  const guidance = help && (
    <p>
      Android estimates foreground app time on this phone. Tap a bar to see that
      day. Change an app’s category using its label. Weekly comparisons cover
      the same weekdays, including today’s partial day. Missing history can
      affect totals.
    </p>
  );
  if (!report)
    return (
      <section className="usage">
        {header}
        {guidance}
        <p>
          Allow Usage access to see your daily and weekly app activity. Your
          report stays on this phone.
        </p>
        <button className="primary" onClick={() => mobile.permission("usage")}>
          Allow usage access
        </button>
      </section>
    );
  const day = report.today - offset,
    monday = day - (day % 7);
  const start = weekly ? monday : day,
    end = weekly ? Math.min(monday + 6, report.today) : day;
  const label = (i) =>
    new Date(report.first + "T12:00:00").getTime() + i * 86400000;
  const date = (i) =>
    new Date(label(i)).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      ...(!weekly && { weekday: "short" }),
    });
  const apps = report.apps.map((app) => ({
    ...app,
    kind: categories.includes(app.kind) ? app.kind : "Others",
    time: sum(app.days.slice(start, end + 1)),
  }));
  const totals = (i) =>
    categories.map((kind) =>
      sum(
        apps
          .filter((a) => a.kind === kind)
          .map((a) => (i === undefined ? a.time : a.days[i])),
      ),
    );
  const shown = (values) =>
    values.map((v, i) =>
      filter === "All apps" || categories[i] === filter ? v : 0,
    );
  const bars = Array.from({ length: 7 }, (_, i) => shown(totals(monday + i)));
  const scale = Math.max(1, Math.ceil(Math.max(...bars.map(sum)) / 3600000));
  const matches = apps.filter(
    (a) => filter === "All apps" || a.kind === filter,
  );
  const total = sum(shown(totals()));
  const prior =
    start >= 7
      ? sum(matches.map((a) => sum(a.days.slice(start - 7, end - 6))))
      : 0;
  const rows = matches
    .filter((a) => a.time && a.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => b.time - a.time);
  function change(app, kind) {
    mobile.categorize(app.id, kind);
    setReport({
      ...report,
      apps: report.apps.map((a) => (a.id === app.id ? { ...a, kind } : a)),
    });
  }
  return (
    <section className="usage">
      {header}
      {guidance}
      <div className="usage-tabs">
        {["Daily", "Weekly"].map((item, i) => (
          <button
            key={item}
            aria-pressed={weekly === !!i}
            onClick={() => setWeekly(!!i)}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="usage-filters">
        {["All apps", ...categories].map((item) => (
          <button
            key={item}
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
          >
            {item}
            {filter === item && <Check />}
          </button>
        ))}
      </div>
      <div className="usage-period">
        <button
          aria-label="Previous period"
          disabled={!start}
          onClick={() =>
            setOffset(weekly ? report.today - monday + 1 : offset + 1)
          }
        >
          <ChevronLeft />
        </button>
        <div aria-live="polite">
          <strong>{duration(total)}</strong>
          <span>
            {weekly
              ? date(start) + " – " + date(end)
              : (offset ? "" : "Today · ") + date(day)}
          </span>
        </div>
        <button
          aria-label="Next period"
          disabled={end === report.today}
          onClick={() =>
            setOffset(
              weekly ? Math.max(0, report.today - monday - 13) : offset - 1,
            )
          }
        >
          <ChevronRight />
        </button>
      </div>
      {weekly && (
        <p className="usage-change">
          {prior
            ? duration(Math.abs(total - prior)) +
              (total === prior
                ? " change"
                : total < prior
                  ? " less"
                  : " more") +
              " than last week"
            : "No previous week data for comparison"}
        </p>
      )}
      <div className="usage-chart">
        <div className="usage-axis">
          <span>{scale}h</span>
          <span>{duration(scale * 1800000)}</span>
          <span>0h</span>
        </div>
        {bars.map((values, i) => (
          <button
            key={i}
            disabled={monday + i > report.today}
            aria-label={date(monday + i) + " " + duration(sum(values))}
            aria-pressed={weekly || day === monday + i}
            onClick={() => {
              setOffset(report.today - monday - i);
              setWeekly(false);
            }}
          >
            {values.map((v, k) => (
              <i
                key={k}
                style={{
                  height: v / (scale * 36000) + "%",
                  backgroundColor: colors[k],
                  bottom: values.slice(0, k).reduce((n, x) => n + x, 0) / (scale * 36000) + "%",
                }}
              />
            ))}
            <span>{"MTWTFSS"[i]}</span>
          </button>
        ))}
      </div>
      <div className="usage-legend">
        {totals().map((v, i) => (
          <button
            key={i}
            onClick={() =>
              setFilter(filter === categories[i] ? "All apps" : categories[i])
            }
          >
            <i style={{ background: colors[i] }} />
            <strong>{duration(v)}</strong>
            <span>{categories[i]}</span>
          </button>
        ))}
      </div>
      <div className="usage-search">
        <Search />
        <input
          aria-label="Search apps"
          type="search"
          placeholder="Search apps"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="usage-apps">
        {rows.length ? (
          rows.map((app) => (
            <div className="usage-item" key={app.id}>
              <AppIcon mobile={mobile} app={app} />
              <div>
                <strong>{app.name}</strong>
                <select
                  aria-label={"Category for " + app.name}
                  style={{ color: colors[categories.indexOf(app.kind)] }}
                  value={app.kind}
                  onChange={(e) => change(app, e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <span>{duration(app.time)}</span>
            </div>
          ))
        ) : (
          <p>
            {query
              ? "No matching apps."
              : "No recorded usage for this selection."}
          </p>
        )}
      </div>
    </section>
  );
}
