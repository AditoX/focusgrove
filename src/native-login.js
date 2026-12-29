import { invoke } from "@tauri-apps/api/core";

const android = window.FocusGroveAndroid;
export function openAccount() {
  if (android) return android.accountBrowser();
  return invoke("account_browser");
}

function mobileLogin(nonce) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => done(""), 181000);
    function done(body) {
      clearTimeout(timeout);
      window.removeEventListener("google-result", receive);
      if (!body) reject(Error("Could not finish sign-in. Please try again."));
      else resolve(body);
    }
    function receive(event) {
      if (event.detail.nonce === nonce) done(event.detail.body);
    }
    window.addEventListener("google-result", receive);
    android.googleBrowser(nonce);
  });
}

let current;
export function cancelLogin() {
  current = null;
}
export async function googleTokens() {
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  current = nonce;
  let body;
  try {
    body = await (android
      ? mobileLogin(nonce)
      : invoke("google_browser", { nonce }));
  } catch {
    throw Error("Browser sign-in could not finish. Try again or use email.");
  }
  if (current !== nonce || body === "cancel") return null;
  current = null;
  const { idToken, accessToken } = JSON.parse(body);
  if (!idToken && !accessToken) throw Error("No Google credential received.");
  return { idToken, accessToken };
}
