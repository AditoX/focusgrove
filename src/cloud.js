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
  writeBatch,
  runTransaction,
  getDoc,
  deleteDoc,
  query,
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
export const observe = (fn) => onAuthStateChanged(auth, fn);
export const logout = () => signOut(auth);
export const nativeLogin = ["android", "desktop"].includes(
  import.meta.env.MODE,
);
export async function googleLogin(existingUser) {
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
    await refreshVerification(existingUser);
  } else {
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithPopup(auth, provider);
  }
  return true;
}
export const sendVerification = (user) => sendEmailVerification(user);
export async function refreshVerification(user) {
  await reload(user);
  await getIdToken(user, true);
  return user.emailVerified;
}
export async function login(mode, email, password, name) {
  if (mode === "reset") return sendPasswordResetEmail(auth, email);
  if (mode === "login")
    return signInWithEmailAndPassword(auth, email, password);
  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName: name });
  await setDoc(doc(db, "users", user.uid), { name }, { merge: true });
}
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
export function watchGroup(id, members, messages, fail) {
  const a = onSnapshot(
    collection(db, "groups", id, "members"),
    list(members),
    fail,
  );
  const b = onSnapshot(
    query(
      collection(db, "groups", id, "messages"),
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
export async function post(uid, gid, text) {
  const review = doc(collection(db, "chatReview"));
  const cooldown = doc(db, "chatCooldown", uid);
  await runTransaction(db, async (tx) => {
    const last = (await tx.get(cooldown)).data()?.at?.toMillis();
    const remaining = Math.ceil((last + 30000 - Date.now()) / 1000);
    if (remaining > 0)
      throw Error("Wait " + remaining + "s before sending again.");
    tx.set(review, { uid, gid, text, status: "pending" });
    tx.set(cooldown, { id: review.id, at: serverTimestamp() });
  });
  try {
    const origin = nativeLogin ? "https://focusgrove-aditox.vercel.app" : "";
    const result = await fetch(origin + "/api/moderate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + (await auth.currentUser.getIdToken()),
      },
      body: JSON.stringify({ id: review.id }),
    });
    return result.ok && (await result.json()).status === "approved"
      ? "Message sent."
      : "Message held for review.";
  } catch {
    return "Message held for review.";
  }
}
export const remove = (id, msg) =>
  deleteDoc(doc(db, "groups", id, "messages", msg));

export const importGoal = (uid, goal) =>
  runTransaction(db, async (tx) => {
    const path = doc(db, "users", uid);
    const docSnap = await tx.get(path);
    if (!docSnap.data()?.goal) tx.set(path, { goal }, { merge: true });
  });
