import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  browserPopupRedirectResolver,
  inMemoryPersistence,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import config from "./firebase.json";

const login = document.querySelector("#login");
const cancel = document.querySelector("#cancel");
const message = document.querySelector('[role="status"]');
const auth = initializeAuth(initializeApp(config), {
  persistence: inMemoryPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
const deadline = Date.now() + 175000;
function finish(text) {
  login.hidden = cancel.hidden = true;
  message.textContent = text;
}
async function send(payload) {
  if (Date.now() >= deadline || location.hostname !== "localhost")
    throw Error();
  const response = await fetch(location.pathname, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
    body: payload,
  });
  if (!response.ok) throw Error();
}
cancel.onclick = async () => {
  try {
    await send("cancel");
  } catch {}
  finish("Sign-in cancelled. Return to FocusGrove.");
};
login.onclick = async () => {
  login.disabled = cancel.disabled = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.idToken && !credential?.accessToken) throw Error();
    await send(
      JSON.stringify({
        idToken: credential.idToken,
        accessToken: credential.idToken ? undefined : credential.accessToken,
      }),
    );
    finish(
      "Return to FocusGrove to finish signing in. You can close this tab.",
    );
  } catch (e) {
    if (
      e.code === "auth/popup-closed-by-user" ||
      e.code === "auth/popup-blocked"
    ) {
      message.textContent =
        "Allow pop-ups and try again, or cancel to return to FocusGrove.";
    } else {
      await send("cancel").catch(() => {});
      finish("Sign-in could not finish. Return to FocusGrove and try again.");
    }
  } finally {
    await signOut(auth);
    login.disabled = cancel.disabled = false;
  }
};
