import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/manrope";
import "./style.css";
import { bindTheme } from "./theme";
import Landscape from "./Landscape";
import "./studio.css";
import Usage from "./Usage";
import Workout from "./Workout";
import GroupList from "./GroupList";
import MatrixTime from "./MatrixTime";
import {
  Timer,
  Smartphone,
  ChartNoAxesColumn,
  Users,
  Trophy,
  Settings2,
  CalendarDays,
  Sun,
  Moon,
  Play,
  Pause,
  RotateCcw,
  Maximize,
  Minimize,
  Target,
  Pencil,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  Plus,
  X,
  LogOut,
  Send,
  Copy,
  Trash2,
  SkipForward,
  LogIn,
  Square,
  Shield,
  Download,
  Pin,
  PinOff,
  ExternalLink,
  UserRound,
  Bell,
  Dumbbell,
} from "lucide-react";
import { isTauri, invoke } from "@tauri-apps/api/core";
import * as cloud from "./cloud";
import {
  START,
  DAY,
  dayOf,
  weekOf,
  date,
  defaults,
  duration,
  clock,
  hoursForGoal,
  goalMinutes,
  sessionMinutes,
  total,
  fresh,
  elapsed,
  pause,
  entries,
  next,
} from "./time";
import { version as installedVersion } from "../package.json";
import { mobile, useAppBlocking, AppBlocking, AppPicker, blockingStatus } from "./android";
const desktop = isTauri();

if (mobile) document.documentElement.classList.add("android");
document.documentElement.classList.add("studio");
if (import.meta.env.MODE !== "android" && import.meta.env.MODE !== "desktop")
  import("./web-install");
const read = (key, fallback) =>
  JSON.parse(localStorage.getItem("fg:" + key) || "null") ?? fallback;
function store(key, value) {
  localStorage.setItem("fg:" + key, JSON.stringify(value));
  return value;
}
const titles = ["Focus", "Statistics", "Groups", "Leaderboard", ...(mobile ? ["Screen time", "Workout"] : ["Workout"])];
const icons = [Timer, ChartNoAxesColumn, Users, Trophy, ...(mobile ? [Smartphone, Dumbbell] : [Dumbbell])];
const Icon = ({ title, icon: I, fn, cls = "" }) => (
  <button
    className={"icon " + cls}
    title={title}
    aria-label={title}
    onClick={fn}
  >
    <I size={19} />
  </button>
);
function DurationFields({ name, title, minutes }) {
  return (
    <fieldset className="duration-fields">
      <legend>{title}</legend>
      <label>
        Hours
        <input
          name={name + "Hours"}
          type="number"
          inputMode="numeric"
          min="0"
          max="4"
          required
          defaultValue={Math.floor(minutes / 60)}
        />
      </label>
      <label>
        Minutes
        <input
          name={name + "Minutes"}
          type="number"
          inputMode="numeric"
          min="0"
          max="59"
          required
          defaultValue={minutes % 60}
        />
      </label>
    </fieldset>
  );
}
function Modal({ title, close, children }) {
  const el = useRef();
  useEffect(() => {
    const d = el.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="dialog">
        <div className="row">
          <h2>{title}</h2>
          <Icon title="Close" icon={X} fn={close} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
function ThemeToggle() {
  const button = useRef(null);
  useEffect(() => bindTheme(button.current), []);
  return (
    <button ref={button} id="theme" type="button" aria-label="Dark theme">
      <Sun />
      <Moon />
    </button>
  );
}
function AppUpdate() {
  const [release, setRelease] = useState("");
  useEffect(() => {
    const installed = mobile ? mobile.version() : installedVersion;
    const platform = mobile ? "android" : "desktop";
    let pending = false;
    async function check() {
      if (!installed || pending || !navigator.onLine) return;
      pending = true;
      try {
        const response = await fetch(
          "https://kit-focus.vercel.app/" + platform + "-release.json",
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const { version } = await response.json();
        if (
          !/^\d+\.\d+\.\d+$/.test(version) ||
          version.localeCompare(installed, "en", { numeric: true }) <= 0 ||
          read("dismissedRelease", "") === version
        )
          return;
        setRelease(version);
        if (
          read("notifications", true) &&
          read("announcedRelease", "") !== version
        ) {
          if (mobile) {
            if (!mobile.updateNotice(version)) return;
          } else
            await invoke("notify_user", {
              title: "KIT update available",
              body: "Open KIT to download version " + version + ".",
            });
          store("announcedRelease", version);
        }
      } catch (error) {
        console.warn("Could not check app updates", error);
      } finally {
        pending = false;
      }
    }
    check();
    window.addEventListener("online", check);
    const interval = setInterval(check, 6 * 3600000);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", check);
    };
  }, []);
  return (
    release && (
      <div className="release-notice" role="status">
        KIT {release} is available
        <button
          className="link"
          onClick={() =>
            mobile ? mobile.downloads() : invoke("open_downloads")
          }
        >
          Download update
        </button>
        <Icon
          title="Dismiss update"
          icon={X}
          fn={() => {
            store("dismissedRelease", release);
            setRelease("");
          }}
        />
      </div>
    )
  );
}
function GoogleButton({ link, verify, busy, onClick }) {
  return (
    <button
      type="button"
      className="google-login wide"
      disabled={busy}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" stroke="none">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9z"
        />
        <path
          fill="#EA4335"
          d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84C6.71 7.29 9.14 5.36 12 5.36z"
        />
      </svg>
      {verify
        ? "Verify and link Google"
        : link
          ? "Link Google account"
          : "Continue with Google"}
    </button>
  );
}

function PasswordRecovery() {
  const [message, setMessage] = useState("");
  const [busy, lock] = useState(false);
  return (
    <div className="loading">
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          const password = new FormData(event.currentTarget).get("password");
          lock(true);
          try {
            await cloud.setPassword(password);
            location.replace(location.pathname);
          } catch (error) {
            setMessage(error.message);
            lock(false);
          }
        }}
      >
        <h1>Choose a new password</h1>
        <label>
          New password
          <input
            required
            minLength="6"
            name="password"
            type="password"
            autoComplete="new-password"
          />
        </label>
        <button className="primary" disabled={busy}>
          Save password
        </button>
        {message && <p role="alert">{message}</p>}
      </form>
    </div>
  );
}
function App() {
  const [pinned, setPinned] = useState(false);
  const [user, setUser] = useState(undefined);
  const [authError, setAuthError] = useState("");
  useEffect(
    () =>
      cloud.observe(setUser, () =>
        setAuthError("Could not connect to your study account."),
      ),
    [],
  );
  if (authError)
    return (
      <div className="loading">
        <p role="alert">{authError}</p>
        <button onClick={() => location.reload()}>Retry connection</button>
      </div>
    );
  if (
    user &&
    cloud.supabaseEnabled &&
    new URLSearchParams(location.search).has("reset-password")
  )
    return <PasswordRecovery />;
  if (user === undefined)
    return (
      <div className="loading">
        <img src="/kit.svg" width="54" alt="Loading KIT" />
      </div>
    );
  return (
    <Dashboard
      key={user?.uid || "guest"}
      user={user}
      pinned={pinned}
      setPinned={setPinned}
    />
  );
}
function Dashboard({ user, pinned, setPinned }) {
  const uid = user?.uid,
    key = "timer:" + (uid || "guest");
  const [prefs, setPrefs] = useState(() => read("prefs", defaults)),
    [notifications, setNotifications] = useState(() =>
      read("notifications", true),
    ),
    [timer, setTimer] = useState(() => read(key, fresh(prefs)));
  const [now, tick] = useState(Date.now()),
    [page, go] = useState(0),
    [modal, open] = useState(() =>
      location.hash === "#verify-email" ? (uid ? "account" : "login") : "",
    ),
    [large, expand] = useState(false);
  const [profile, setProfile] = useState(() => (uid ? {} : read("guest", {}))),
    [sessions, setSessions] = useState(() => (uid ? [] : read("sessions", [])));
  const [loaded, ready] = useState(false);
  const [rooms, setRooms] = useState([]),
    [selected, select] = useState(""),
    [members, setMembers] = useState([]),
    [messages, setMessages] = useState([]);
  const messagesRef = useRef([]),
    membersRef = useRef([]),
    knownMessages = useRef(false);
  membersRef.current = members;
  const [toast, say] = useState(""),
    [busy, lock] = useState(false),
    [error, err] = useState(""),
    [shield, connect] = useState(null);
  const today = dayOf(now),
    week = weekOf(today),
    goal = profile.goal || 120,
    name = profile.name || user?.displayName?.slice(0, 32) || "Student";
  const [showGroups, setShowGroups] = useState(true);
  const room = rooms.find((g) => g.id === selected) || rooms[0];
  const live = entries(timer, now),
    all = sessions.concat(live),
    dayTime = total(all, today),
    weekTime = total(sessions, week, 7);
  // Publish the baseline and interval once. Each viewer advances the clock locally.
  const focusStart = timer.rest ? 0 : timer.started;
  const focusEnd = focusStart ? focusStart + timer.left * 1000 : 0;
  const blocking = useAppBlocking(focusEnd, !!uid);
  const [tray,setTray] = useState(()=>read("trayAlerts",false));
  useEffect(()=>{
    if(desktop) invoke("background_alerts",{enabled:!!uid && notifications && tray}).catch(console.warn);
  },[uid,notifications,tray]);
  useEffect(()=>{
    if(!mobile && !desktop)return;
    const active=!!uid && notifications && (!mobile || blocking.alerts);
    if(mobile)mobile.pushAccount(active?uid:"");
    if(!active)return;
    const device=read("deviceId",null)||store("deviceId",crypto.randomUUID());
    const platform=mobile?"android":navigator.userAgent.includes("Macintosh")?"macos":"windows";
    const version=mobile?mobile.version():installedVersion;
    function register(){
      const token=mobile?mobile.pushToken():"";
      if(mobile&&!token)return;
      cloud.registerDevice(uid,device,{platform,version,token}).catch(console.warn);
    }
    register();
    if(mobile){
      window.addEventListener("kit-token",register);
      return ()=>window.removeEventListener("kit-token",register);
    }
    return cloud.watchDevice(uid,device,notice=>{
      if(!notice || typeof notice.id!=="string" || notice.expires<Date.now() ||
          read("notice:"+uid,"")===notice.id)return;
      store("notice:"+uid,notice.id);
      invoke("notify_user",{title:"KIT",body:notice.body}).catch(console.warn);
      say(notice.body);
    },console.warn);
  },[uid,notifications,blocking?.alerts]);
  const blockStatus = mobile && blockingStatus(blocking, !!focusEnd);
  const dailySeconds = Math.min(
    86400,
    total(sessions, today) + total(entries(timer, focusStart || now), today),
  );
  const member = {
    name,
    week,
    seconds: Math.min(604800, weekTime),
    day: today,
    dailySeconds,
    focusStart,
    focusEnd,
  };
  const dailyRanked = members
    .map((m) => {
      const score = m.id === uid ? member : m;
      const baseline = score.day === today ? (score.dailySeconds ?? 0) : 0;
      const start = Math.max(score.focusStart || 0, START + today * DAY);
      const end = Math.min(now, score.focusEnd || 0);
      const seconds = baseline + Math.max(0, Math.floor((end - start) / 1000));
      return { ...m, seconds: Math.min(86400, seconds) };
    })
    .sort(compareRanks);
  const ranked = members
    .map((m) => ({ ...m, seconds: m.week === week ? m.seconds : 0 }))
    .sort(compareRanks);
  const left = timer.left - elapsed(timer, now),
    running = !!timer.started,
    active = timer.left < timer.length || running;
  const remaining = Math.max(0, goal * 60 - dayTime);
  const automatic = prefs.autoRounds && timer.mode === "pomodoro";
  const rounds =
    (active || timer.rest) && timer.rounds
      ? timer.rounds
      : automatic
        ? timer.round -
          1 +
          Math.max(1, Math.ceil(remaining / (prefs.pomodoro * 60)))
        : (prefs.rounds ?? 4);
  const length =
    automatic && !active && !timer.rest && remaining
      ? Math.min(timer.length, remaining)
      : timer.length;
  const countdown = clock(active ? left : length, length);
  const [autoRounds, setAutoRounds] = useState(!!prefs.autoRounds);
  const revision = useRef(null);
  const writing = useRef(false);
  const [timerReady, setTimerReady] = useState(!uid);
  useEffect(() => {
    if (!uid) return;
    return cloud.watchTimer(uid, state => {
      revision.current = state?.revision || null;
      if (state) {
        setTimer(store(key, state.timer));
        if (state.prefs) setPrefs(store("prefs", state.prefs));
        tick(Date.now());
      }
      // Older dashboard tabs saved running sessions only on this device.
      // A null revision makes concurrent recovery safe across devices.
      if (!state && timer.id && timer.started && elapsed(timer, Date.now()) < timer.left) {
        cloud.writeTimer(uid, null, {
          revision: crypto.randomUUID(), timer, prefs
        }, []).catch(fail).finally(() => setTimerReady(true));
        return;
      }
      setTimerReady(true);
    }, fail);
  }, [uid]);
  function update(t, items = [], timerPrefs = prefs) {
    if (uid) {
      if (!timerReady || writing.current) return;
      writing.current = true;
      cloud.writeTimer(uid, revision.current, {
        revision: crypto.randomUUID(), timer: t, prefs: timerPrefs
      }, items).then(applied => {
        if (!applied) say("Your timer changed on another device.");
      }).catch(fail).finally(() => { writing.current = false; });
      return;
    }
    setTimer(store(key, t));
    tick(Date.now());
  }
  function change(data) {
    if (uid) cloud.profile(uid, data).catch(fail);
    else setProfile(store("guest", { ...profile, ...data }));
  }
  function fail(e) {
    console.error(e);
    say("Could not sync. Check your connection and try again.");
  }
  function notify(title, body, tag) {
    if (!notifications) return;
    if (mobile) return mobile.alert(title, body);
    if (desktop) {
      invoke("notify_user", { title, body }).catch(() => {});
      return;
    }
    if ("Notification" in window && Notification.permission === "granted") {
      const note = new Notification(title, {
        body,
        icon: "/icon-192.png",
        tag,
      });
      note.onclick = () => {
        window.focus();
        note.close();
      };
    }
  }
  function finish(complete) {
    if (complete)
      notify(
        timer.rest
          ? "Break complete"
          : timer.mode === "pomodoro"
            ? "Pomodoro complete"
            : "Focus period complete",
        timer.rest
          ? "Ready for another round."
          : "Your focus period has ended.",
        "timer-complete",
      );
    const items = entries(timer, Date.now());
    if (items.length) {
      if (!uid) setSessions(store("sessions", [...read("sessions", []), ...items]));
    }
    update(
      complete
        ? { ...next({ ...timer, rounds }, prefs), rounds }
        : fresh(prefs, timer.mode, timer.round),
      items,
    );
    say(
      timer.rest
        ? "Ready for another round."
        : items.length
          ? duration(items.reduce((a, b) => a + b.seconds, 0)) +
            " of focus saved."
          : "Timer reset.",
    );
    open("");
  }
  useEffect(() => {
    function returnToTimer() {
      go(0);
      open("");
      window.scrollTo(0, 0);
    }
    if (mobile) window.addEventListener("grovereturn", returnToTimer);
    function sync(e) {
      if (e.key === "fg:" + key) setTimer(read(key, fresh(prefs)));
      if (e.key === "fg:sessions" && !uid) setSessions(read("sessions", []));
    }
    function esc(e) {
      if (e.key === "Escape" && !document.querySelector("dialog"))
        expand(false);
    }
    const id = setInterval(() => tick(Date.now()), 500);
    window.addEventListener("storage", sync);
    window.addEventListener("keydown", esc);
    return () => {
      clearInterval(id);
      window.removeEventListener("storage", sync);
      if (mobile) window.removeEventListener("grovereturn", returnToTimer);
      window.removeEventListener("keydown", esc);
    };
  }, []);
  useEffect(() => {
    if (!uid) return;
    const guest = read("sessions", []),
      old = read("guest", {});
    if (guest.length)
      cloud
        .save(uid, guest)
        .then(() => localStorage.removeItem("fg:sessions"))
        .catch(fail);
    if (old.goal)
      cloud
        .importGoal(uid, old.goal)
        .then(() => localStorage.removeItem("fg:guest"))
        .catch(fail);
    return cloud.listen(
      uid,
      setProfile,
      (rows) => {
        setSessions(rows);
        ready(true);
      },
      setRooms,
      fail,
    );
  }, []);
  useEffect(() => {
    if (uid && loaded)
      rooms.forEach((r) => cloud.score(uid, r.id, member).catch(fail));
  }, [
    dailySeconds,
    focusStart,
    focusEnd,
    today,
    weekTime,
    week,
    name,
    rooms,
    loaded,
  ]);
  useEffect(() => {
    setMembers([]);
    setMessages([]);
    messagesRef.current = [];
    knownMessages.current = false;
    if (room)
      return cloud.watchGroup(
        room.id,
        new Date(START + today * DAY),
        setMembers,
        (rows) => {
          if (knownMessages.current) {
            const previous = new Set(
              messagesRef.current.map((message) => message.id),
            );
            const incoming = rows.filter(
              (message) => !previous.has(message.id) && message.uid !== uid,
            );
            for (const message of incoming) {
              const sender =
                membersRef.current.find((member) => member.id === message.uid)
                  ?.name || "A group member";
              const title = "New group message";
              const body = sender + ": " + message.text;
              if (mobile) notify(title, body);
              else if (desktop)
                invoke("notify_user", { title, body }).catch(() => {});
              else if (
                notifications &&
                "Notification" in window &&
                Notification.permission === "granted"
              ) {
                const note = new Notification(title, {
                  body,
                  icon: "/icon-192.png",
                  tag: "group-message-" + message.id,
                });
                note.onclick = () => {
                  window.focus();
                  note.close();
                };
              }
            }
          }
          knownMessages.current = true;
          messagesRef.current = rows;
          setMessages(rows);
        },
        fail,
      );
  }, [room?.id, today]);
  useEffect(() => {
    if (timerReady && running && !left) {
      finish(true);
      if (desktop) invoke("timer_done").catch(console.warn);
    }
  }, [left, running, timerReady]);
  useEffect(() => {
    if (toast) {
      let id = setTimeout(() => say(""), 3600);
      return () => clearTimeout(id);
    }
  }, [toast]);
  useEffect(() => {
    err("");
    if (modal === "prefs") setAutoRounds(!!prefs.autoRounds);
  }, [modal]);
  useEffect(() => {
    document.title =
      (running ? countdown + " · " : "") + "KIT · " + titles[page];
  }, [countdown, running, page]);
  useEffect(() => {
    if (mobile || desktop) return;
    const until =
      running && !timer.rest ? timer.started + timer.left * 1000 : 0;
    const request = crypto.randomUUID();
    let timeout;
    function signal() {
      window.postMessage(
        { type: "fg-session", until, request },
        location.origin,
      );
      clearTimeout(timeout);
      timeout = setTimeout(() => connect(null), 3000);
    }
    function receive(e) {
      if (
        e.source !== window ||
        e.origin !== location.origin ||
        e.data?.type !== "fg-status"
      )
        return;
      if (!e.data.request || e.data.version === "1.1") {
        clearTimeout(timeout);
        connect({ error: "update" });
        return;
      }
      if (e.data.request !== request) return;
      clearTimeout(timeout);
      connect(e.data);
    }
    connect(null);
    window.addEventListener("message", receive);
    window.addEventListener("focus", signal);
    signal();
    const id = setInterval(signal, 5000);
    return () => {
      clearTimeout(timeout);
      clearInterval(id);
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", signal);
    };
  }, [timer]);
  const needsShieldUpdate = shield?.error === "update" ||
    (typeof shield?.version === "string" &&
      shield.version.localeCompare("1.3.0", "en", { numeric: true }) < 0);
  useEffect(() => {
    if (!needsShieldUpdate || !notifications || !("Notification" in window) ||
        Notification.permission !== "granted") return;
    try {
      if (read("shieldNotice", "") === "1.3.0") return;
      const note = new Notification("Update KIT Focus Shield to 1.3.0", {
        body: "Block YouTube Shorts during focus while keeping regular videos available. Click for update steps.",
        tag: "kit-shield-1.3.0",
        icon: "/icon-192.png",
      });
      note.onclick = () => {
        window.focus();
        open("shield");
        note.close();
      };
      store("shieldNotice", "1.3.0");
    } catch {
      // The dashboard banner remains available without browser notifications.
    }
  }, [needsShieldUpdate, notifications]);
  const shieldError =
    needsShieldUpdate
      ? "Update KIT Focus Shield to 1.3.0 for YouTube Shorts blocking."
      : shield?.error === "rules"
        ? "The browser couldn’t apply the blocking rules. Reload the extension."
        : shield?.error
          ? "Shield disconnected. Reload the extension and refresh this page."
          : shield?.privateTab
            ? "Start focus in a regular window to activate blocking."
            : null;
  const shieldStatus = shieldError ? "Check setup" : shield?.active ? "Active" : shield ? "Ready" : "Off";
  const hour = new Date(now + 19800000).getUTCHours();
  const modals = {
    goal: "Daily target",
    grove: "My bonsai grove",
    prefs: "Timer settings",
    login: "Welcome back",
    signup: "Create an account",
    reset: "Reset password",
    account: "Your account",
    stop: "End this session?",
    create: "Create a group",
    join: "Join a group",
    leave: "Leave this group?",
    shield: "Focus shield",
    apps: "Choose apps",
    blocking: "App blocking",
  };
  const verificationKey = "verification:" + uid;
  const [verificationSent, markSent] = useState(() =>
    uid ? read(verificationKey, 0) : 0,
  );
  const waitSeconds = Math.max(
    0,
    Math.min(90, Math.ceil((verificationSent + 90000 - now) / 1000)),
  );
  const verifyWithGoogle = /@(gmail|googlemail)\.com$/i.test(user?.email || "");
  useEffect(() => {
    if (uid && location.hash === "#verify-email")
      history.replaceState(null, "", location.pathname + location.search);
  }, [uid]);
  useEffect(() => {
    if (
      !cloud.nativeLogin ||
      !user ||
      !["account", "create", "join"].includes(modal)
    )
      return;
    const sync = () => cloud.refreshVerification(user).catch(() => {});
    window.addEventListener("focus", sync);
    window.addEventListener("grovechange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("grovechange", sync);
    };
  }, [user, modal]);
  const googleLinked = user?.providerData?.some(
    (p) => p.providerId === "google.com",
  );
  async function accountAction(action) {
    lock(true);
    err("");
    try {
      if (action === "send") {
        if (waitSeconds) return;
        if (await cloud.refreshVerification(user)) {
          markSent(store(verificationKey, 0));
          return;
        }
        await cloud.sendVerification(user);
        markSent(store(verificationKey, Date.now()));
      } else if (action === "check") {
        if (!(await cloud.refreshVerification(user)))
          throw Error("Open the link in your email first, then check again.");
        markSent(store(verificationKey, 0));
      } else {
        if (!(await cloud.googleLogin(user))) return;
        if (user && action === "verifyGoogle") {
          if (!user.emailVerified)
            throw Error(
              "Google was linked, but Firebase still needs email verification. Check your inbox or request a new link.",
            );
          markSent(store(verificationKey, 0));
          if (modal !== "account") return;
        }
        if (user) say("Google linked to your account.");
        open("");
      }
    } catch (e) {
      if (
        !["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(
          e.code,
        )
      ) {
        err(
          {
            "auth/popup-blocked": "Allow pop-ups for KIT and try again.",
            "auth/account-exists-with-different-credential":
              "Log in with your original method, then link Google in Your account.",
            "auth/credential-already-in-use":
              "That Google account belongs to another profile. Your accounts have not been merged.",
            "auth/email-already-in-use":
              "That email already belongs to another profile.",
            "auth/requires-recent-login":
              "Log out and sign in again before linking Google.",
            "auth/too-many-requests":
              "Firebase temporarily limited requests. Wait before trying again or use Google if available.",
            "auth/quota-exceeded":
              "The email limit has been reached. Try again later.",
            "auth/user-token-expired":
              "Please sign out and log back in to request another link.",
            "auth/network-request-failed":
              "Check your connection and try again.",
            "auth/unauthorized-domain":
              "Open kit-focus.vercel.app to use Google.",
          }[e.code] ||
            (e.code
              ? "Could not complete this request. Please try again."
              : e.message),
        );
      }
    } finally {
      lock(false);
    }
  }
  const needsVerification =
    user &&
    !user.emailVerified &&
    ["account", "join", "create"].includes(modal);
  async function submit(e) {
    e.preventDefault();
    if (busy || (needsVerification && modal !== "account")) return;
    const f = Object.fromEntries(new FormData(e.currentTarget));
    lock(true);
    err("");
    try {
      if (modal === "prefs") {
        const p = {
          pomodoro: sessionMinutes(
            +f.pomodoroHours,
            +f.pomodoroMinutes,
            "Pomodoro",
          ),
          focus: sessionMinutes(+f.focusHours, +f.focusMinutes, "Focus timer"),
          short: +f.short,
          long: +f.long,
          rounds: +f.rounds,
          autoRounds,
        };
        setPrefs(store("prefs", p));
        const enabled = f.notifications === "on";
        setNotifications(store("notifications", enabled));
        if(desktop)setTray(store("trayAlerts",f.tray==="on"));
        update(fresh(p, timer.mode, 1, timer.rest), [], p);
      } else if (modal === "grove") {
        const label = f.habit.trim();
        if (uid) await cloud.profile(uid, { treeLabels: { [trees]: label } });
        else
          setGuestTrees(store("guestTrees", { ...guestTrees, [trees]: label }));
      } else if (modal === "goal") {
        change({ goal: goalMinutes(+f.goal) });
        say("Daily target updated.");
      } else if (["login", "signup", "reset"].includes(modal)) {
        if (modal === "signup" && !f.name.trim())
          throw Error("Choose a display name.");
        const notice = await cloud.login(
          modal,
          f.email.trim(),
          f.password,
          f.name?.trim(),
        );
        if (typeof notice === "string") say(notice);
        if (modal === "reset") say("Check your inbox for a reset link.");
      } else if (["create", "join"].includes(modal)) {
        if (!f.value.trim()) throw Error("Enter a group name or invite code.");
        select(
          await cloud.enter(
            uid,
            member,
            f.value.trim(),
            modal === "join" ? f.value.trim().toUpperCase() : null,
          ),
        );
        setShowGroups(false);
        go(2);
      } else if (modal === "leave") {
        await cloud.leave(uid, room.id);
        select("");
        setShowGroups(true);
      } else if (modal === "account") {
        if (!f.name.trim()) throw Error("Choose a display name.");
        change({ name: f.name.trim() });
      }
      open("");
    } catch (e) {
      err(
        {
          email_not_confirmed:
            "Confirm your email to sign in. You can request a fresh link below.",
          invalid_credentials: "Check your email and password.",
          "auth/invalid-credential": "Check your email and password.",
          "auth/email-already-in-use": "This email already has an account.",
          "auth/too-many-requests": "Please wait before trying again.",
          "auth/network-request-failed": "Check your connection.",
        }[e.code] ||
          (e.code ? "Could not complete this request. Try again." : e.message),
      );
    } finally {
      lock(false);
    }
  }
  const guard = (fn) =>
    active ? say("Finish or reset the current timer first.") : fn();
  const groupAction = (m) => (uid ? open(m) : guard(() => open("login")));
  const actionNames = {
    prefs: "Save settings",
    goal: "Save target",
    grove: "Save tree",
    login: "Log in",
    signup: "Sign up",
    reset: "Send reset link",
    account: "Save changes",
    create: "Create group",
    join: "Join group",
    leave: "Leave group",
  };
  const studyDays = new Set(
    sessions.filter((s) => s.seconds > 0 && s.day <= today).map((s) => s.day),
  ).size;
  const trees = Math.floor(studyDays / 7);
  const growth = studyDays % 7;
  const [guestTrees, setGuestTrees] = useState(() => read("guestTrees", {}));
  const labels = uid ? (profile.treeLabels ?? {}) : guestTrees;
  const timerCard = (
    <section className={"scene " + (large ? "large" : "")}>
      <Landscape />
      <div
        className="bonsai"
        aria-hidden="true"
        style={{ "--growth": 0.68 + growth * 0.05 }}
      >
        {Array.from({ length: Math.min(6, trees) }, (_, i) => (
          <i key={i} style={{ "--tree": i }} />
        ))}
      </div>
      <div className="timerbar">
        <Icon
          title="Timer settings"
          icon={Settings2}
          fn={() => guard(() => open("prefs"))}
        />
        <div className="modes">
          {["pomodoro", "focus"].map((m, i) => (
            <button
              key={m}
              className={timer.mode === m ? "on" : ""}
              onClick={() =>
                timer.mode !== m && guard(() => update(fresh(prefs, m)))
              }
            >
              {i ? "Focus timer" : "Pomodoro"}
            </button>
          ))}
        </div>
        <Icon
          title={large ? "Exit full screen" : "Full screen"}
          icon={large ? Minimize : Maximize}
          fn={() => expand(!large)}
        />
      </div>
      <MatrixTime value={countdown} />
      <div className="round">
        {timer.mode === "pomodoro" ? (
          <>
            {rounds <= 8 &&
              Array.from({ length: rounds }, (_, i) => i + 1).map((n) => (
                <i key={n} className={n <= timer.round ? "lit" : ""} />
              ))}
            <span>
              {timer.rest
                ? timer.round >= rounds
                  ? "Long break"
                  : "Short break"
                : "Session " + timer.round + " of " + rounds}
            </span>
          </>
        ) : (
          <span>
            {running ? "Focusing" : active ? "Paused" : "Single session"}
          </span>
        )}
      </div>
      <div className="controls">
        <button
          className="primary start" disabled={!timerReady}
          onClick={() =>
            update(
              running
                ? pause(timer, Date.now())
                : {
                    ...timer,
                    length,
                    left: active ? timer.left : length,
                    rounds,
                    id: timer.id || crypto.randomUUID(),
                    started: Date.now(),
                  },
            )
          }
        >
          {running ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
          {running
            ? "Pause"
            : active
              ? "Resume"
              : timer.rest
                ? "Start break"
                : "Start focus"}
        </button>
        <Icon
          title={
            timer.rest ? "Skip break" : active ? "End session" : "Reset timer"
          }
          icon={timer.rest ? SkipForward : active ? Square : RotateCcw}
          fn={() =>
            timer.rest
              ? finish(true)
              : active
                ? open("stop")
                : (update(fresh(prefs, timer.mode)), say("Timer reset."))
          }
        />
      </div>
      <button
        className="growth"
        onClick={() => open("grove")}
        aria-label="My bonsai grove"
      >
        {labels[trees] && <span>{labels[trees]}</span>}
        {growth}/7 study days · {trees} {trees === 1 ? "tree" : "trees"}{" "}
        <ChevronRight />
      </button>
    </section>
  );
  return (
    <>
      {(mobile || desktop) && <AppUpdate />}
      <header>
        <div className="wrap row">
          <button className="brand" onClick={() => go(0)}>
            <img src="/kit.svg" alt="" />
            <span>KIT</span>
          </button>
          <nav className={mobile ? "phone-nav" : undefined}>
            {titles.map((t, i) => {
              const I = icons[i];
              return (
                <button
                  className={page === i ? "chosen" : ""}
                  title={t} aria-label={t} aria-current={page === i ? "page" : undefined} key={t}
                  onClick={() => { if (i === 2) setShowGroups(true); go(i); }}
                >
                  <I />
                  <span>{t}</span>
                </button>
              );
            })}
          </nav>
          <div className="row account-actions">
            {mobile ? (
              <button className="shield-status" aria-haspopup="dialog"
                data-status={blockStatus} aria-label={"App blocking · " + blockStatus}
                onClick={() => open("blocking")}>
                <ShieldCheck />
                <span>App blocking</span>
                <strong>{blockStatus}</strong>
              </button>
            ) : desktop ? (
              <button className="shield-status" title="Open KIT in your browser for Focus Shield" aria-label="Open KIT in browser for Focus Shield" onClick={()=>invoke("open_browser").catch(()=>say("Could not open browser."))}><Shield/><span>Browser shield</span><ExternalLink/></button>
            ) : (
              <button
                className="shield-status"
                data-status={shieldStatus}
                title={shieldError || "Focus shield · " + shieldStatus}
                aria-label={"Focus shield · " + shieldStatus}
                aria-haspopup="dialog"
                onClick={() => open("shield")}
              >
                {shieldStatus === "Active" ? <ShieldCheck /> : <Shield />}
                <span>Focus shield</span>
                <strong aria-live="polite">{shieldStatus}</strong>
              </button>
            )}
            <ThemeToggle />
            {!mobile && !desktop && (
              <a
                className="icon get-app"
                href="/download/"
                title="Download KIT"
                aria-label="Download KIT"
              >
                <Download />
              </a>
            )}
            {desktop && (
              <Icon
                title={pinned ? "Unpin window" : "Keep window on top"}
                icon={pinned ? PinOff : Pin}
                cls={pinned ? "soft" : ""}
                fn={() =>
                  invoke("pin_timer", { enabled: !pinned })
                    .then(() => setPinned(!pinned))
                    .catch(() => say("Could not change the window position."))
                }
              />
            )}
            <button
              className="account"
              onClick={() => guard(() => open(uid ? "account" : "login"))}
            >
              {uid ? (
                <>
                  <UserRound />
                  <span>{name.slice(0, 14)}</span>
                </>
              ) : (
                <>
                  <LogIn />
                  Log in
                </>
              )}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {location.hostname === "focusgrove-aditox.vercel.app" && (
          <div className="release-notice" role="status">
            KIT has moved to <a href="https://kit-focus.vercel.app/">kit-focus.vercel.app</a>. Your account and saved data are ready there.
          </div>
        )}
        {needsShieldUpdate && (
          <div className="release-notice" role="status">
            <span>Update KIT Focus Shield to 1.3.0 to block YouTube Shorts during focus.</span>
            <button className="soft" onClick={() => open("shield")}>Update extension</button>
          </div>
        )}
        <div className="row heading" style={mobile && page === 4 ? {display:"none"} : undefined}>
          <h1>
            {page ? (
              titles[page]
            ) : (
              <>
                Good{" "}
                {hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}
                {profile.name ? ", " + name.split(" ")[0] : ""}!{" "}
                <Sun className="sun" />
              </>
            )}
          </h1>
          {running && page ? (
            <button className="soft" onClick={() => go(0)}>
              <Timer />
              {countdown}
            </button>
          ) : (
            <span className="date">
              <CalendarDays />
              {date(today, { weekday: "long", month: "long", day: "numeric" })}
            </span>
          )}
        </div>
        {page === 0 ? (
          <div className="grid">
            {timerCard}
            <StudyCalendar compact sessions={all} today={today} goal={goal} />
            <aside>
              <section className="card goal">
                <div className="row">
                  <h2>
                    <Target />
                    Daily target
                  </h2>
                  <Icon
                    icon={Pencil}
                    title="Edit daily target"
                    fn={() => open("goal")}
                  />
                </div>
                <Progress value={dayTime} goal={goal} />
              </section>
            </aside>
            <Week {...{ all, today, week, goal }} more={() => go(1)} />
          </div>
        ) : page === 1 ? (
          <>
            <Week {...{ all, today, week, goal }} />
            <StudyCalendar sessions={all} today={today} goal={goal} />
          </>
        ) : page === 4 && mobile ? (
          <Usage mobile={mobile} back={() => go(0)} />
        ) : page === (mobile ? 5 : 4) ? (
          <Workout today={today} key={uid || "guest"} uid={uid} />
        ) : page === 2 && rooms.length > 0 && showGroups ? (
          <GroupList
            rooms={rooms}
            now={now}
            uid={uid}
            action={groupAction}
            fail={fail}
            enter={(id) => { select(id); setShowGroups(false); }}
          />
        ) : !room ? (
          <section className="card empty">
            <Empty action={groupAction} />
          </section>
        ) : (
          <>
            {page === 2 && (
              <button className="link group-back" onClick={() => setShowGroups(true)}>
                <ChevronLeft /> All groups
              </button>
            )}
            <div className="row roombar">
              <select
                aria-label="Study group"
                value={room.id}
                onChange={(e) => select(e.target.value)}
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button className="soft" onClick={() => open("create")}>
                <Plus />
                Create group
              </button>
              <button className="soft" onClick={() => open("join")}>
                Join group
              </button>
            </div>
            {page === 2 ? (
              <>
                  <details className="card daily-group">
                    <summary><Trophy /> Daily rankings <ChevronRight /></summary>
                    <p>Live focus time · Resets at midnight IST</p>
                    <Ranks daily rows={dailyRanked} uid={uid} />
                  </details>
                <Chat
                  {...{ messages, members, uid, room, fail }}
                  key={room.id}
                />
                <div className="row group-actions">
                  <button
                    className="soft"
                    aria-label={"Copy invite code " + room.id}
                    onClick={() =>
                      navigator.clipboard
                        .writeText(room.id)
                        .then(() => say("Invite code copied."))
                        .catch(() => say(room.id))
                    }
                  >
                    Invite code · {room.id}
                    <Copy />
                  </button>
                  <button className="link" onClick={() => open("leave")}>
                    Leave group
                  </button>
                </div>
              </>
            ) : (
              <section className="card">
                <h2>
                  <Trophy />
                  Weekly rankings
                </h2>
                <p>
                  {room.name} · {date(week)} – {date(week + 6)}
                </p>
                <Ranks rows={ranked} uid={uid} />
                <p>
                  Ranked by saved focus time. Resets Sunday at midnight IST.
                </p>
                <button className="link" onClick={() => { setShowGroups(false); go(2); }}>
                  Open group chat <ArrowRight />
                </button>
              </section>
            )}
          </>
        )}
      </main>
      {modal && (
        <Modal
          title={modals[modal]}
          close={() => {
            if (cloud.nativeLogin && busy) {
              import("./native-login").then((m) => m.cancelLogin());
              lock(false);
            }
            open("");
          }}
          key={modal}
        >
          {modal === "stop" ? (
            <>
              <p>Save your focused time or discard this session.</p>
              <button className="primary wide" onClick={() => finish(false)}>
                Save and finish
              </button>
              <button
                className="link"
                onClick={() => {
                  update(fresh(prefs, timer.mode, timer.round));
                  open("");
                }}
              >
                Discard session
              </button>
            </>
          ) : modal === "blocking" ? (
            <AppBlocking state={blocking} focusing={!!focusEnd} choose={() => open("apps")} />
          ) : modal === "apps" ? (
            <AppPicker state={blocking} close={() => open("blocking")} />
          ) : modal === "shield" ? (
            <ShieldSetup shield={shield} error={shieldError} />
          ) : (
            <form onSubmit={submit}>
              {modal === "grove" && (
                <>
                  <p>
                    Every seven days with saved focus time adds a tree to your
                    grove. You can skip days without losing progress.
                  </p>
                  <label>
                    Task or habit for tree {trees + 1}
                    <input
                      name="habit"
                      maxLength={40}
                      defaultValue={labels[trees] || ""}
                      placeholder="Morning revision"
                    />
                  </label>
                  <p>
                    {growth} of 7 study days · {studyDays} days in total
                  </p>
                  {trees > 0 && (
                    <ul className="grove-list">
                      {Array.from({ length: trees }, (_, i) => (
                        <li key={i}>{labels[i] || "Tree " + (i + 1)}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              {modal === "goal" && (
                <>
                  <p>
                    Enter your target in hours. For example, 1.5 means 1 hour
                    and 30 minutes.
                  </p>
                  <label>
                    Hours per day
                    <input
                      name="goal"
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      max="24"
                      required
                      defaultValue={hoursForGoal(goal)}
                    />
                  </label>
                </>
              )}
              {modal === "prefs" && (
                <>
                  {desktop && uid && <label className="notification-setting">
                    Keep KIT in the tray for alerts after closing the window
                    <select name="tray" defaultValue={tray?"on":"off"}><option value="off">Off</option><option value="on">On</option></select>
                  </label>}
                  <label className="notification-setting">
                    <span>
                      <Bell size={18} /> Notifications
                    </span>
                    <select
                      name="notifications"
                      defaultValue={notifications ? "on" : "off"}
                    >
                      <option value="on">On</option>
                      <option value="off">Off</option>
                    </select>
                  </label>
                  {!mobile &&
                    "Notification" in window &&
                    Notification.permission === "default" && (
                      <button
                        type="button"
                        className="soft wide"
                        onClick={() =>
                          Notification.requestPermission().then(
                            (permission) => {
                              if (permission === "granted")
                                say("Notifications enabled.");
                              else
                                say(
                                  "Browser notification permission was not granted.",
                                );
                            },
                          )
                        }
                      >
                        Allow browser notifications
                      </button>
                    )}
                  {!mobile &&
                    "Notification" in window &&
                    Notification.permission === "denied" && (
                      <p>Notifications are blocked in your browser settings.</p>
                    )}
                  {mobile && !blocking.alerts && (
                    <button
                      type="button"
                      className="soft wide"
                      onClick={() => mobile.permission("alerts")}
                    >
                      Allow Android notifications
                    </button>
                  )}
                  <DurationFields
                    name="pomodoro"
                    title="Pomodoro"
                    minutes={prefs.pomodoro}
                  />
                  <DurationFields
                    name="focus"
                    title="Focus timer"
                    minutes={prefs.focus}
                  />
                  <p>Set each session from 1 minute to 4 hours.</p>
                  <label>
                    Short break (minutes)
                    <input
                      type="number"
                      name="short"
                      min="1"
                      max="240"
                      required
                      defaultValue={prefs.short}
                    />
                  </label>
                  <label>
                    Sessions before a long break
                    <input
                      name="rounds"
                      type="number"
                      min="1"
                      max="1440"
                      required
                      readOnly={autoRounds}
                      defaultValue={prefs.rounds ?? 4}
                    />
                  </label>
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <input
                      style={{ width: 18, height: 18 }}
                      type="checkbox"
                      checked={autoRounds}
                      onChange={(e) => setAutoRounds(e.target.checked)}
                    />
                    Match sessions to my remaining daily goal
                  </label>
                  {autoRounds && (
                    <p>
                      KIT calculates the number of sessions using your
                      Pomodoro duration and shortens the last session to fit.
                      Once you reach your goal, extra sessions use the full
                      duration.
                    </p>
                  )}
                  <label>
                    Long break (minutes)
                    <input
                      type="number"
                      name="long"
                      min="1"
                      max="240"
                      required
                      defaultValue={prefs.long}
                    />
                  </label>
                </>
              )}
              {["login", "signup", "reset"].includes(modal) && (
                <>
                  <p>
                    {modal === "reset"
                      ? "Enter your account email."
                      : modal === "login"
                        ? "Already use a password? Log in with it first, then link Google in Your account."
                        : "Save your focus time and study with friends."}
                  </p>
                  {modal !== "reset" && (
                    <>
                      <GoogleButton
                        busy={busy}
                        onClick={() => accountAction("google")}
                      />
                      {cloud.nativeLogin && (
                        <p role="status">
                          {busy
                            ? "Finish signing in in your browser, then return to KIT."
                            : "Google sign-in opens your device’s browser."}
                        </p>
                      )}
                      <p className="login-divider">or use email</p>
                    </>
                  )}
                  {modal === "signup" && (
                    <label>
                      Display name
                      <input
                        required
                        name="name"
                        maxLength="32"
                        placeholder="Choose a nickname"
                      />
                    </label>
                  )}
                  <label>
                    Email
                    <input
                      required
                      name="email"
                      type="email"
                      autoComplete="email"
                    />
                  </label>
                  {modal === "login" && cloud.supabaseEnabled && (
                    <button
                      type="button"
                      className="link"
                      disabled={busy}
                      onClick={async (event) => {
                        const input = event.currentTarget.form.elements.email;
                        if (!input.reportValidity()) return;
                        lock(true);
                        try {
                          await cloud.resend(input.value.trim());
                          say("Check your inbox for a confirmation link.");
                        } catch (error) {
                          err(error.message);
                        } finally {
                          lock(false);
                        }
                      }}
                    >
                      Resend confirmation email
                    </button>
                  )}
                  {modal !== "reset" && (
                    <label>
                      Password
                      <input
                        required
                        type="password"
                        name="password"
                        minLength="6"
                        autoComplete={
                          modal === "signup"
                            ? "new-password"
                            : "current-password"
                        }
                      />
                    </label>
                  )}
                </>
              )}
              {modal === "account" && (
                <>
                  <p>{user.email}</p>
                  {googleLinked ? (
                    <p>Google account linked</p>
                  ) : (
                    user.emailVerified && (
                      <>
                        <GoogleButton
                          link
                          busy={busy}
                          onClick={() => accountAction("google")}
                        />
                        <p>
                          {cloud.nativeLogin
                            ? "Sign in to the same profile on the website and link Google there. Then return to this app."
                            : "Choose your Google account to keep using this profile and its study history."}
                        </p>
                      </>
                    )
                  )}
                  <label>
                    Display name
                    <input
                      name="name"
                      defaultValue={name}
                      required
                      maxLength="32"
                    />
                  </label>
                </>
              )}
              {modal === "leave" && (
                <p>
                  Your ranking will be removed. Your messages will remain in the
                  chat.
                </p>
              )}
              {needsVerification && (
                <div className="verify-email">
                  <p>
                    Verify {user.email} to create or join groups. Your current
                    groups and study history stay available.
                  </p>
                  {verifyWithGoogle && !googleLinked && (
                    <>
                      <GoogleButton
                        verify
                        busy={busy}
                        onClick={() => accountAction("verifyGoogle")}
                      />
                      <p>
                        {cloud.nativeLogin ? (
                          "Sign in with your password on the website, verify with Google there, then return and tap I’ve verified my email."
                        ) : (
                          <>
                            Choose {user.email} in Google to verify without
                            waiting for email.
                          </>
                        )}
                      </p>
                    </>
                  )}
                  <button
                    className="soft wide"
                    type="button"
                    disabled={busy || waitSeconds > 0}
                    onClick={() => accountAction("send")}
                  >
                    {waitSeconds
                      ? "Resend in " + waitSeconds + "s"
                      : verificationSent
                        ? "Resend verification email"
                        : "Send verification email"}
                  </button>
                  {verificationSent > 0 && (
                    <p role="status">
                      Firebase accepted the request at{" "}
                      {new Date(verificationSent).toLocaleTimeString([], {
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                      . Search all mail, including spam, for
                      noreply@focusgrove-aditox.firebaseapp.com.
                    </p>
                  )}
                  <button
                    className="link"
                    type="button"
                    disabled={busy}
                    onClick={() => accountAction("check")}
                  >
                    I’ve verified my email
                  </button>
                </div>
              )}
              {!needsVerification && ["create", "join"].includes(modal) && (
                <>
                  <p>
                    Your group sees your display name, daily and weekly focus
                    time and chat messages. Only share the invite code with
                    friends.
                  </p>
                  <label>
                    {modal === "create" ? "Group name" : "Invite code"}
                    <input
                      required
                      name="value"
                      maxLength={modal === "create" ? 40 : 12}
                      pattern={modal === "join" ? "[A-Za-z0-9]{12}" : undefined}
                    />
                  </label>
                </>
              )}
              {error && <p role="alert">{error}</p>}
              {(!needsVerification || modal === "account") && (
                <button className="primary wide" disabled={busy}>
                  {busy ? "Please wait…" : actionNames[modal]}
                </button>
              )}
            </form>
          )}
          {modal === "login" && (
            <div className="row">
              <button className="link" onClick={() => open("signup")}>
                Create account
              </button>
              <button className="link" onClick={() => open("reset")}>
                Forgot password?
              </button>
            </div>
          )}
          {["signup", "reset"].includes(modal) && (
            <button className="link" onClick={() => open("login")}>
              Back to login
            </button>
          )}
          {modal === "account" && (
            <button className="link" onClick={cloud.logout}>
              <LogOut />
              Log out
            </button>
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
function Progress({ value, goal }) {
  const pct = Math.min(100, Math.floor((value / (goal * 60)) * 100));
  return (
    <div className="progress">
      <div className="ring">
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" />
          <circle
            className="fill"
            cx="50"
            cy="50"
            r="44"
            pathLength="100"
            strokeDasharray={pct + " 100"}
          />
        </svg>
        <strong>{pct}%</strong>
      </div>
      <div>
        <div className="amount">
          {duration(value)} <span>/ {duration(goal * 60)}</span>
        </div>
        <p>{pct === 100 ? "Daily target reached!" : "Focused today"}</p>
      </div>
    </div>
  );
}
function StudyCalendar({ sessions, today, goal, compact }) {
  const [selected, select] = useState(null);
  const current = selected ?? today;
  // Noon stays on the same calendar date in IST and UTC.
  const anchor = new Date(START + current * DAY + DAY / 2);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();
  const start = dayOf(Date.UTC(year, month, 1));
  const next = dayOf(Date.UTC(year, month + 1, 1));
  const days = Array.from({ length: next - start }, (_, i) => ({
    day: start + i,
    focus: 0,
    pomodoro: 0,
  }));
  for (const session of sessions) {
    const bucket = days[session.day - start];
    if (bucket)
      bucket[session.mode === "focus" ? "focus" : "pomodoro"] +=
        session.seconds;
  }
  const detail = days[current - start];
  const met = days.filter((d) => d.focus + d.pomodoro >= goal * 60).length;
  const title = date(start, { month: "long", year: "numeric" });
  return (
    <section className={"card study-calendar" + (compact ? " compact" : "")} aria-label="Study calendar">
      <div className="row">
        <h2>
          <CalendarDays />
          {title}
        </h2>
        <div className="row">
          {current !== today && (
            <button className="link" onClick={() => select(null)}>
              Today
            </button>
          )}
          <Icon
            title="Previous month"
            icon={ChevronLeft}
            fn={() => select(start - 1)}
          />
          <button
            className="icon"
            aria-label="Next month"
            disabled={next > today}
            onClick={() => select(next)}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <div className="summary">
        <strong>{duration(total(sessions, start, days.length))}</strong> total
        focus <i /> {met} {met === 1 ? "day" : "days"} on target
      </div>
      <div className="month-grid">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label) => (
          <span key={label}>{label}</span>
        ))}
        {days.map(({ day, focus, pomodoro }, i) => {
          const seconds = focus + pomodoro;
          return (
            <button
              key={day}
              style={
                i === 0
                  ? { gridColumnStart: start - weekOf(start) + 1 }
                  : undefined
              }
              disabled={day > today}
              aria-current={day === today ? "date" : undefined}
              aria-pressed={day === current}
              aria-label={date(day) + ", " + duration(seconds)}
              title={date(day) + " · " + duration(seconds)}
              data-used={seconds > 0}
              data-goal={seconds >= goal * 60}
              onClick={() => select(day === today ? null : day)}
            >
              {i + 1}
              {seconds > 0 && <strong>{duration(seconds)}</strong>}
            </button>
          );
        })}
      </div>
      <div className="day-detail" aria-live="polite">
        <b>{date(current)}</b>
        <span>
          {compact ? "Focus" : "Focus timer"} <strong>{duration(detail.focus)}</strong>
        </span>
        <span>
          Pomodoro <strong>{duration(detail.pomodoro)}</strong>
        </span>
      </div>
    </section>
  );
}
function Week({ all, today, week, goal, more }) {
  const [offset, set] = useState(0),
    start = week + offset * 7;
  const days = Array.from({ length: 7 }, (_, i) => total(all, start + i));
  const max = Math.max(...days, goal * 60),
    sum = total(all, start, 7);
  return (
    <section className="card week">
      <div className="row">
        <h2>
          <ChartNoAxesColumn />
          {offset ? "Past week" : "This week"}
        </h2>
        {more ? (
          <button className="link" onClick={more}>
            View stats <ArrowRight />
          </button>
        ) : (
          <div className="row">
            <Icon
              title="Previous week"
              icon={ChevronLeft}
              fn={() => set(offset - 1)}
            />
            <span>
              {date(start)} – {date(start + 6)}
            </span>
            {offset < 0 && (
              <Icon
                title="Next week"
                icon={ChevronRight}
                fn={() => set(offset + 1)}
              />
            )}
          </div>
        )}
      </div>
      <div className="summary">
        <strong>{duration(sum)}</strong> total focus <i />
        {days.filter((x) => x >= goal * 60).length} of 7 targets met
      </div>
      <div className="bars">
        {days.map((s, i) => (
          <div className={start + i === today ? "today" : ""} key={i}>
            <div
              className="track"
              data-state={
                start + i > today || !s
                  ? "empty"
                  : s >= goal * 60
                    ? "met"
                    : "partial"
              }
              title={duration(s)}
            >
              <div style={{ height: (100 * s) / max + "%" }} />
              {s > 0 && <small>{duration(s)}</small>}
            </div>
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][i]}
          </div>
        ))}
      </div>
    </section>
  );
}
function Empty({ mini, action }) {
  return (
    <div className="groupempty">
      <img src="/camp.svg" alt="" />
      {!mini && <h2>Study with friends</h2>}
      <p>
        {mini
          ? "Focus together and compete with friends."
          : "Create a private group or join one with an invite code to chat and compare weekly focus time."}
      </p>
      <div>
        <button className="soft" onClick={() => action("create")}>
          <Plus />
          Create group
        </button>
        <button className="link" onClick={() => action("join")}>
          Join group
        </button>
      </div>
    </div>
  );
}
function compareRanks(a, b) {
  return (
    b.seconds - a.seconds ||
    a.name.localeCompare(b.name, "en") ||
    a.id.localeCompare(b.id, "en")
  );
}
function Ranks({ rows, uid, daily }) {
  return rows.map((m, index) => {
    const rank = index + 1;
    const self = uid === m.id;
    return (
      <div className="rank line" data-rank={rank} key={m.id}>
        <b>#{rank}</b>
        <span>
          {m.name}
          {self && <em> (you)</em>}
        </span>
        <strong>{daily ? clock(m.seconds, 3600) : duration(m.seconds)}</strong>
      </div>
    );
  });
}
function Chat({ messages, members, uid, room, fail }) {
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    let timer;
    const unsubscribe = cloud.watchCooldown(
      uid,
      (until) => {
        clearTimeout(timer);
        function tick() {
          const left = Math.max(0, Math.ceil((until - Date.now()) / 1000));
          setSeconds(Math.min(left, 30));
          if (left) timer = setTimeout(tick, 1000);
        }
        tick();
      },
      () => setNotice("Could not sync the cooldown."),
    );
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [uid]);
  const list = useRef();
  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [messages]);
  return (
    <section className="card">
      <h2>
        <Users />
        {room.name}
      </h2>
      <p>
        {members.length} {members.length === 1 ? "member" : "members"} · Chat clears at midnight IST
      </p>
      <div className="messages" ref={list}>
        {!messages.length && <p>What are you working on today?</p>}
        {[...messages].reverse().map((m) => (
          <article key={m.id}>
            <div className="row">
              <b>
                {members.find((u) => u.id === m.uid)?.name || "Former member"}
              </b>
              <small>
                {m.at?.toDate().toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </small>
              {m.uid === uid && (
                <Icon
                  title="Delete message"
                  icon={Trash2}
                  fn={() => cloud.remove(room.id, m.id).catch(fail)}
                />
              )}
            </div>
            {m.text}
          </article>
        ))}
      </div>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          const input = e.target.elements.text;
          const text = input.value.trim();
          if (!text || sending || seconds) return;
          setSending(true);
          try {
            setNotice("");
            await cloud.post(uid, room.id, text);
            input.value = "";
          } catch {
            setNotice(
              "Could not send. Check your connection and wait 30 seconds between messages.",
            );
          } finally {
            setSending(false);
          }
        }}
      >
        <input
          readOnly={sending}
          name="text"
          required
          maxLength="500"
          aria-label="Message"
          placeholder="Send a message…"
        />
        <button
          className="primary"
          aria-label="Send"
          disabled={sending || seconds > 0}
        >
          {seconds ? seconds + "s" : <Send />}
        </button>
      </form>
      <small role="status">{notice}</small>
    </section>
  );
}
function ShieldSetup({ shield, error }) {
  return (
    <>
      <p>
        During focus, the desktop extension blocks Instagram and YouTube Shorts. With permission,
        it also closes new Incognito or Private windows. WhatsApp and regular YouTube videos
        stay available. Pausing or taking a break lifts the filter.
      </p>
      {error && <p role="alert">{error}</p>}
      {shield && !error ? (
        <p>
          Focus Shield {shield.version} connected. Private window access{" "}
          {shield.private ? "enabled" : "missing"}.
        </p>
      ) : (
        <>
          <a className="primary wide" href="/focus-shield.zip?v=1.3.0" download>
            <Download />
            Download extension
          </a>
          <p>
            Extract the ZIP. In Brave or Chrome, open Extensions and enable
            Developer mode. For a new install, choose Load unpacked and select
            the folder with manifest.json. To update, replace the files in the
            existing folder and click Reload on the Shield extension. Then refresh
            this page.
          </p>
        </>
      )}
      <p>
        Use the same desktop browser profile for the timer and your study tabs.
        If the shield stays Off after a permission change, restart the browser.
      </p>
      <details>
        <summary>How does the filter work?</summary>
        <p>
          The extension checks domains against a blocklist on your device. The
          list can miss sites or misclassify them. It does not filter individual
          videos or posts on other platforms. No browsing history is sent.
        </p>
      </details>
      <p>
        Enable “Allow in Incognito” or “Allow in Private” in extension details
        to close new private windows automatically. Save work and close existing
        private windows before studying.
      </p>
      <p>
        Brave Tor windows require a separate browser policy. See the{" "}
        <a href="/brave.html" target="_blank" rel="noreferrer">
          Brave setup guide
        </a>
        .
      </p>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
