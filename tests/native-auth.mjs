// Run with the same local emulators and Vite server as auth.mjs.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
const local = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(
    readFileSync("dist-desktop/login.html", "utf8").replace(
      /<script>[\s\S]*<\/script>/,
      '<script type="module" src="http://localhost:4381/src/login-browser.js"></script>',
    ),
  );
});
await new Promise((resolve) => local.listen(4386, "127.0.0.1", resolve));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const ctx = await browser.newContext();
  ctx.setDefaultTimeout(10000);
  const app = await ctx.newPage();
  const tab = await ctx.newPage();
  let nonce;
  await app.exposeFunction("capture", (n) => (nonce = n));
  await app.addInitScript(() => {
    window.FocusGroveAndroid = { googleBrowser: window.capture };
  });
  await ctx.route("**/*", async (r) => {
    const url = new URL(r.request().url());
    if (url.hostname === "apis.google.com") return r.continue();
    if (!["localhost", "127.0.0.1"].includes(url.hostname)) return r.abort();
    if (url.pathname === "/login.html") {
      if (r.request().method() === "POST") {
        await app.evaluate(
          (detail) =>
            window.dispatchEvent(new CustomEvent("google-result", { detail })),
          { nonce, body: r.request().postData() },
        );
        return r.fulfill({ status: 204 });
      }
      return r.continue();
    }
    if (!["/src/cloud.js", "/src/login-browser.js"].includes(url.pathname))
      return r.continue();
    let s = await (await r.fetch()).text();
    s = s
      .replace(
        "initializeApp(config)",
        'initializeApp({...config,projectId:"demo-focusgrove",apiKey:"fake-key"})',
      )
      .replace("  initializeAuth,", "  connectAuthEmulator,initializeAuth,");
    if (url.pathname === "/src/cloud.js")
      s = s
        .replace(
          "  initializeFirestore,",
          "  connectFirestoreEmulator,initializeFirestore,",
        )
        .replace(
          "export const observe",
          `connectAuthEmulator(auth,"http://localhost:9099");
 connectFirestoreEmulator(db,"127.0.0.1",8080);
 window.testAuth=auth;
 export const observe`,
        )
        .replace(
          /export const nativeLogin =[\s\S]*?;/,
          "export const nativeLogin=true;",
        );
    else
      s = s.replace(
        "const provider =",
        'connectAuthEmulator(auth,"http://localhost:9099");const provider =',
      );
    assert.ok(
      s.includes("demo-focusgrove") && s.includes("http://localhost:9099"),
    );
    return r.fulfill({
      headers: { "Access-Control-Allow-Origin": "http://localhost:4386" },
      contentType: "text/javascript",
      body: s,
    });
  });
  await app.goto("http://127.0.0.1:4381/");
  await app.getByRole("button", { name: "Log in", exact: true }).click();
  await app.getByText("Continue with Google").click();
  await app.waitForTimeout(400);
  assert.equal(nonce?.length, 64);
  await tab.goto("http://localhost:4386/login.html");
  await tab.waitForTimeout(1200);
  const pending = tab.waitForEvent("popup");
  await tab.locator("#login").click();
  const pop = await pending;
  await pop.getByText("Add new account", { exact: false }).click();
  const email = "native" + Date.now() + "@gmail.com";
  await pop.locator("#email-input").fill(email);
  await pop.getByText("Sign in with Google.com", { exact: true }).click();
  await app.waitForFunction(() => window.testAuth.currentUser?.emailVerified);
  assert.equal(
    await app.evaluate(() => window.testAuth.currentUser.email),
    email,
  );
  console.log("Emulated Google credential accepted by installed app");
} finally {
  local.close();
  await browser.close();
}
