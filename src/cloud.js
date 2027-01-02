import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  linkWithPopup,
  sendEmailVerification,
  reload,
  getIdToken,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  runTransaction,
  getDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import config from "./firebase.json";
const app = initializeApp(config);
const auth =
  import.meta.env.MODE === "desktop" || import.meta.env.MODE === "android"
    ? initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence],
      })
    : getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
export const nativeLogin = ["android", "desktop"].includes(
  import.meta.env.MODE,
);
async function legacyGoogleLogin(existingUser) {
  if (nativeLogin) {
    const bridge = await import("./native-login");
    if (existingUser) {
      await bridge.openAccount();
      return false;
    }
    const tokens = await bridge.googleTokens();
    if (!tokens || auth.currentUser) return false;
    await signInWithCredential(
      auth,
      GoogleAuthProvider.credential(tokens.idToken, tokens.accessToken),
    );
    return true;
  }
  const provider = new GoogleAuthProvider();
  if (existingUser) {
    if (auth.currentUser?.uid !== existingUser.uid)
      throw Error("Please log in again.");
    provider.setCustomParameters({ login_hint: existingUser.email });
    await linkWithPopup(existingUser, provider);
    await legacyRefreshVerification(existingUser);
  } else {
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
  }
  return true;
}

async function legacyRefreshVerification(user) {
  await reload(user);
  await getIdToken(user, true);
  return user.emailVerified;
}
async function legacyLogin(mode, email, password, name) {
  if (mode === "reset") return sendPasswordResetEmail(auth, email);
  if (mode === "login")
    return signInWithEmailAndPassword(auth, email, password);
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), { name }, { merge: true });
}

export const supabaseEnabled = import.meta.env.VITE_FOCUS_AUTH === "supabase";
const nextAuth = () => import("./supabase-auth");
export const observe = (fn, fail) => {
  if (!supabaseEnabled) return onAuthStateChanged(auth, fn);
  let active = true,
    stop;
  nextAuth()
    .then((module) => {
      if (active) stop = module.observe(auth, fn, fail);
    })
    .catch(fail);
  return () => {
    active = false;
    stop?.();
  };
};
export const logout = () =>
  supabaseEnabled ? nextAuth().then((m) => m.logout()) : signOut(auth);
export const googleLogin = (user) =>
  supabaseEnabled
    ? nextAuth().then((m) => m.googleLogin(user))
    : legacyGoogleLogin(user);
export const sendVerification = (user) =>
  supabaseEnabled
    ? nextAuth().then((m) => m.sendVerification(user))
    : sendEmailVerification(user);
export const refreshVerification = (user) =>
  supabaseEnabled
    ? nextAuth().then((m) => m.refreshVerification(user))
    : legacyRefreshVerification(user);
export const login = (...args) =>
  supabaseEnabled
    ? nextAuth().then((m) => m.login(...args))
    : legacyLogin(...args);
export const setPassword = (pass) =>
  nextAuth().then((m) => m.setPassword(pass));
export const resend = (email) => nextAuth().then((m) => m.resend(email));
export const profile = (uid, data) =>
  setDoc(doc(db, "users", uid), data, { merge: true });
const list = (fn) => (snap) =>
  fn(snap.docs.map((d) => ({ ...d.data(), id: d.id })));
export function listen(uid, setProfile, setSessions, setRooms, fail) {
  const jobs = [
    onSnapshot(doc(db, "users", uid), (d) => setProfile(d.data() || {}), fail),
    onSnapshot(
      collection(db, "users", uid, "sessions"),
      list(setSessions),
      fail,
    ),
    onSnapshot(
      collection(db, "users", uid, "rooms"),
      { includeMetadataChanges: true },
      (snap) => {
        // Wait for the membership batch before opening protected listeners.
        setRooms(
          snap.docs
            .filter((d) => !d.metadata.hasPendingWrites)
            .map((d) => ({ ...d.data(), id: d.id })),
        );
      },
      fail,
    ),
  ];
  return () => jobs.forEach((stop) => stop());
}
export async function save(uid, items) {
  for (let i = 0; i < items.length; i += 400) {
    const batch = writeBatch(db);
    items
      .slice(i, i + 400)
      .forEach((s) => batch.set(doc(db, "users", uid, "sessions", s.id), s));
    await batch.commit();
  }
}
export async function enter(uid, member, name, invite) {
  const code =
    invite ||
    Array.from(
      crypto.getRandomValues(new Uint8Array(12)),
      (v) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[v % 32],
    ).join("");
  const group = doc(db, "groups", code);
  const batch = writeBatch(db);
  if (invite) {
    const snap = await getDoc(group);
    if (!snap.exists()) throw Error("Check your invite code.");
    name = snap.data().name;
  } else batch.set(group, { name, owner: uid });
  batch.set(doc(group, "members", uid), member);
  batch.set(doc(db, "users", uid, "rooms", code), { name });
  await batch.commit();
  return code;
}
export async function leave(uid, id) {
  const batch = writeBatch(db);
  batch.delete(doc(db, "groups", id, "members", uid));
  batch.delete(doc(db, "users", uid, "rooms", id));
  await batch.commit();
}
export const score = (uid, id, data) =>
  setDoc(doc(db, "groups", id, "members", uid), data);
export const pinRoom = (uid, id, pinned) =>
  updateDoc(doc(db, "users", uid, "rooms", id), { pinned });

export function watchMembers(id, receive, fail) {
  return onSnapshot(collection(db, "groups", id, "members"), list(receive), fail);
}
export function watchGroup(id, dayStart, members, messages, fail) {
  const a = watchMembers(id, members, fail);
  const b = onSnapshot(
    query(
      collection(db, "groups", id, "messages"),
      where("at", ">=", dayStart),
      orderBy("at", "desc"),
      limit(80),
    ),
    list(messages),
    fail,
  );
  return () => {
    a();
    b();
  };
}
export function watchCooldown(uid, update, fail) {
  return onSnapshot(
    doc(db, "chatCooldown", uid),
    (snapshot) => {
      const at = snapshot.data({ serverTimestamps: "estimate" })?.at;
      update(at ? at.toMillis() + 30000 : 0);
    },
    fail,
  );
}

export function post(uid, gid, text) {
  const message = doc(collection(db, "groups", gid, "messages"));
  const batch = writeBatch(db);
  batch.set(message, { uid, text, at: serverTimestamp() });
  batch.set(doc(db, "chatCooldown", uid), {
    gid,
    id: message.id,
    at: serverTimestamp(),
  });
  return batch.commit();
}
export const remove = (id, msg) =>
  deleteDoc(doc(db, "groups", id, "messages", msg));

export const importGoal = (uid, goal) =>
  runTransaction(db, async (tx) => {
    const path = doc(db, "users", uid);
    const docSnap = await tx.get(path);
    if (!docSnap.data()?.goal) tx.set(path, { goal }, { merge: true });
  });

// One shared state per account. A stale device cannot finish or replace a newer interval.
const timerDoc = uid => doc(db, "users", uid, "state", "timer");
export function watchTimer(uid, receive, fail) {
  return onSnapshot(timerDoc(uid), { includeMetadataChanges: true }, snap => {
    if (snap.exists() || !snap.metadata.fromCache) receive(snap.data() || null);
  }, fail);
}
export function writeTimer(uid, expected, state, items) {
  return runTransaction(db, async tx => {
    const ref = timerDoc(uid);
    const current = (await tx.get(ref)).data();
    if ((current?.revision || null) !== expected) return false;
    for (const item of items)
      tx.set(doc(db, "users", uid, "sessions", item.id), item);
    tx.set(ref, state);
    return true;
  });
}

// One document per exercise lets devices add sets independently.
const workouts = uid => collection(db, "users", uid, "workouts");
export function watchWorkouts(uid, receive, fail) {
  return onSnapshot(workouts(uid), { includeMetadataChanges: true }, snapshot => {
    receive(snapshot.docs.map(d => ({...d.data(), id:d.id})), snapshot.metadata);
  }, fail);
}
export function saveWorkout(uid, entry) {
  return setDoc(doc(workouts(uid), entry.id), entry);
}
export function removeWorkout(uid, id) {
  // Keep only the ID so a delayed import cannot resurrect a deleted log.
  return setDoc(doc(workouts(uid), id), {deleted:true});
}
export async function importWorkouts(uid, rows) {
  for (let index = 0; index < rows.length; index += 100) {
    const entries = rows.slice(index, index + 100);
    await runTransaction(db, async tx => {
      const docs = await Promise.all(entries.map(row => tx.get(doc(workouts(uid), row.id))));
      docs.forEach((snapshot, i) => {
        if (!snapshot.exists()) tx.set(snapshot.ref, entries[i]);
      });
    });
  }
}

const deviceDoc = (uid,id) => doc(db,"users",uid,"kitDevices",id);
export function registerDevice(uid,id,registration) {
  return setDoc(deviceDoc(uid,id),{...registration,seen:serverTimestamp()},{merge:true});
}
export function watchDevice(uid,id,receive,fail) {
  return onSnapshot(deviceDoc(uid,id),snapshot=>{
    const message=snapshot.data()?.notice;
    if(typeof message?.body==="string" && Number.isFinite(message.expires)) receive(message);
  },fail);
}
