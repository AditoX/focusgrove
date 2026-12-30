import { createClient } from "@supabase/supabase-js";
import { getApps, initializeApp } from "firebase/app";
import {
  initializeAuth,
  inMemoryPersistence,
  browserPopupRedirectResolver,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  signInWithCustomToken,
} from "firebase/auth";
import config from "./supabase.json";
import firebaseConfig from "./firebase.json";

const sb = createClient(config.url, config.key);
const webUrl = "https://focusgrove-aditox.vercel.app";
export const nativeLogin = ["desktop", "android"].includes(
  import.meta.env.MODE,
);

function model(user) {
  return {
    uid: user.app_metadata.firebase_uid || user.id,
    email: user.email,
    emailVerified: !!user.email_confirmed_at,
    displayName:
      user.user_metadata.display_name || user.user_metadata.full_name || "",
    providerData: (user.identities || []).map((i) => ({
      providerId: i.provider === "google" ? "google.com" : i.provider,
    })),
  };
}
function checked(result) {
  if (result.error) throw result.error;
  return result.data;
}
export function observe(auth, fn, fail) {
  let generation = 0,
    active = true,
    queue = Promise.resolve();
  const { data } = sb.auth.onAuthStateChange((event, session) => {
    const version = ++generation;
    // Finish auth callbacks before calling another Supabase API.
    queue = queue
      .then(async () => {
        if (!active || generation !== version) return;
        if (!session) {
          if (auth.currentUser) await signOut(auth);
          if (active && generation === version) fn(null);
          return;
        }
        const user = model(session.user);
        await auth.authStateReady();
        if (
          auth.currentUser?.uid !== user.uid ||
          auth.currentUser?.providerData.length ||
          event !== "TOKEN_REFRESHED"
        ) {
          const bridge = checked(
            await sb.functions.invoke("focus-data-token", {
              headers: { Authorization: "Bearer " + session.access_token },
            }),
          );
          if (!active || generation !== version) return;
          await signInWithCustomToken(auth, bridge.token);
        }
        if (active && generation === version) fn(user);
      })
      .catch(() => {
        if (active && generation === version) fail();
      });
  });
  return () => {
    active = false;
    data.subscription.unsubscribe();
  };
}
export async function logout() {
  checked(await sb.auth.signOut({ scope: "local" }));
}
export async function login(mode, email, password, name) {
  if (mode === "reset") {
    checked(
      await sb.auth.resetPasswordForEmail(email, {
        redirectTo: webUrl + "/?reset-password=1",
      }),
    );
    return;
  }
  if (mode === "signup") {
    const data = checked(
      await sb.auth.signUp({
        email,
        password,
        options: { data: { display_name: name }, emailRedirectTo: webUrl },
      }),
    );
    return data.session
      ? undefined
      : "Check your email to confirm your account before signing in.";
  }
  let result = await sb.auth.signInWithPassword({ email, password });
  if (result.error?.code === "invalid_credentials") {
    const adoption = await sb.functions.invoke("legacy-password", {
      body: { email, password },
    });
    if (adoption.data?.adopted)
      result = await sb.auth.signInWithPassword({ email, password });
  }
  checked(result);
}
export async function setPassword(password) {
  checked(await sb.auth.updateUser({ password }));
}
export async function resend(email) {
  checked(
    await sb.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: webUrl },
    }),
  );
}
export const sendVerification = (user) => resend(user.email);
export async function refreshVerification(user) {
  return !!checked(await sb.auth.getUser()).user.email_confirmed_at;
}
export async function googleLogin(existing) {
  let tokens;
  if (nativeLogin) {
    tokens = await (await import("./native-login")).googleTokens();
    if (!tokens) return false;
  } else {
    const app =
      getApps().find((a) => a.name === "google-picker") ||
      initializeApp(firebaseConfig, "google-picker");
    const picker = initializeAuth(app, {
      persistence: inMemoryPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters(
      existing ? { login_hint: existing.email } : { prompt: "select_account" },
    );
    try {
      const result = await signInWithPopup(picker, provider);
      if (
        existing &&
        result.user.email?.toLowerCase() !== existing.email.toLowerCase()
      )
        throw Error("Choose the Google account with the same email address.");
      tokens = GoogleAuthProvider.credentialFromResult(result);
    } finally {
      await signOut(picker);
    }
  }
  if (!tokens?.idToken)
    throw Error("Google did not return a sign-in token. Try again.");
  // Validate against Supabase before replacing the current client session.
  const transient = createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "fg-google-check",
    },
  });
  const { user, session } = checked(
    await transient.auth.signInWithIdToken({
      provider: "google",
      token: tokens.idToken,
      access_token: tokens.accessToken,
    }),
  );
  if (existing && model(user).uid !== existing.uid)
    throw Error("Choose the Google account linked to this profile.");
  checked(await sb.auth.setSession(session));
  return true;
}
