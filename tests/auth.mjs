// Start Vite on 127.0.0.1:4381 and the Auth/Firestore emulators with project demo-focusgrove.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const p = await ctx.newPage();
  ctx.setDefaultTimeout(7500);
  p.on("pageerror", (error) => console.log(error.message));
  await ctx.route("**/*", async (r) => {
    const url = new URL(r.request().url());
    if (url.hostname === "apis.google.com") return r.continue();
    if (url.hostname !== "127.0.0.1") return r.abort();
    if (url.pathname !== "/src/cloud.js") return r.continue();
    const source = await (await r.fetch()).text();
    const body = source
      .replace(
        "initializeApp(config)",
        'initializeApp({...config,projectId:"demo-focusgrove",apiKey:"fake-key"})',
      )
      .replace("  getAuth,", "  connectAuthEmulator, getAuth,")
      .replace(
        "  initializeFirestore,",
        "  connectFirestoreEmulator, initializeFirestore,",
      )
      .replace(
        "export const observe",
        `connectAuthEmulator(auth,"http://127.0.0.1:9099");
 connectFirestoreEmulator(db,"127.0.0.1",8080);
 window.testAuth=auth;window.testData={getDoc,doc,db,save,enter};
 export const observe`,
      );
    assert.ok(
      body.includes("demo-focusgrove") && body.includes("window.testAuth"),
    );
    await r.fulfill({ contentType: "text/javascript", body });
  });
  await p.goto("http://127.0.0.1:4381");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const email = "study" + Date.now() + "@gmail.com";
  const userId = () => p.evaluate(() => window.testAuth.currentUser.uid);
  await click("Log in");
  await click("Create account");
  await p.locator("input[name=name]").fill("Existing student");
  await p.locator("input[name=email]").fill(email);
  await p.locator("input[name=password]").fill("test-only123");
  await click("Sign up");
  await p.waitForFunction(() => window.testAuth.currentUser?.uid);
  const uid = await userId();
  await p.waitForTimeout(500);
  const seed = await p.evaluate(async (uid) => {
    const { save, enter } = window.testData;
    await save(uid, [{ id: "example", seconds: 1200, day: 0, mode: "focus" }]);
    try {
      await enter(
        uid,
        { name: "Existing student", week: 0, seconds: 1200 },
        "My group",
      );
      return "allowed";
    } catch (e) {
      return e.code;
    }
  }, uid);
  assert.equal(seed, "permission-denied");
  await p.locator(".account").click();
  const directGoogle = process.env.VERIFY_GOOGLE === "1";
  if (!directGoogle) {
    await click("Send verification email");
    await p.getByText(/Firebase accepted the request/).waitFor();
    assert.ok(await p.getByRole("button", { name: /Resend in/ }).isDisabled());
    const codes = await (
      await ctx.request.get(
        "http://127.0.0.1:9099/emulator/v1/projects/demo-focusgrove/oobCodes",
      )
    ).json();
    const code = codes.oobCodes.find((c) => c.email === email);
    assert.ok(code);
    const apply = await ctx.request.post(
      "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=fake-key",
      { data: { oobCode: code.oobCode } },
    );
    assert.ok(apply.ok());
    await click("I’ve verified my email");
    await p.getByText("Link Google account", { exact: true }).waitFor();
  }
  async function google(name) {
    const pending = ctx.waitForEvent("page");
    await click(name);
    const popup = await pending;
    await popup.waitForLoadState();
    return popup;
  }
  const popup = await google(
    directGoogle ? "Verify and link Google" : "Link Google account",
  );
  await popup.getByText("Add new account", { exact: false }).click();
  await popup.locator("#email-input").fill(email);
  await popup.locator("#display-name-input").fill("Other name");
  await popup.getByText("Sign in with Google.com", { exact: true }).click();
  await p.locator("dialog").waitFor({ state: "detached" });
  assert.equal(await userId(), uid);
  await p.locator(".account").click();
  await p.getByText("Google account linked").waitFor();
  assert.equal(
    await p.evaluate(() => window.testAuth.currentUser.emailVerified),
    true,
  );
  const group = await p.evaluate(
    (uid) =>
      window.testData.enter(
        uid,
        { name: "Existing student", week: 0, seconds: 1200 },
        "My group",
      ),
    uid,
  );

  await click("Log out");
  await click("Log in");
  const again = await google("Continue with Google");
  await again.getByText(email, { exact: true }).click();
  await p.waitForFunction(() => window.testAuth.currentUser?.uid);
  assert.equal(await userId(), uid);
  const data = await p.evaluate(
    async ({ uid, group }) => {
      const { db, getDoc, doc } = window.testData;
      const read = async (...keys) =>
        (await getDoc(doc(db, "users", uid, ...keys))).data();
      return [
        (await read()).name,
        (await read("sessions", "example")).seconds,
        (await read("rooms", group)).name,
      ];
    },
    { uid, group },
  );
  assert.deepEqual(data, ["Existing student", 1200, "My group"]);
  await p.locator(".account").click();
  await click("Log out");
  await click("Log in");
  await p.locator("input[name=email]").fill(email);
  await p.locator("input[name=password]").fill("test-only123");
  await p.locator("dialog .primary").click();
  await p.waitForFunction(() => window.testAuth.currentUser?.uid);
  assert.equal(await userId(), uid);
  await p.locator(".account").click();
  await click("Log out");
  await click("Log in");
  await click("Create account");
  const signup = await google("Continue with Google");
  await signup.getByText("Add new account", { exact: false }).click();
  await signup.locator("#email-input").fill("new" + email);
  await signup.getByText("Sign in with Google.com", { exact: true }).click();
  await p.waitForFunction(() => window.testAuth.currentUser?.uid);
  assert.notEqual(await userId(), uid);
  assert.equal(
    await p.evaluate(() => window.testAuth.currentUser.emailVerified),
    true,
  );
  console.log(
    "Google linking, password login, verified group creation and data retention passed",
  );
} finally {
  await browser.close();
}
