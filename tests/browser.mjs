import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.URL || "http://localhost:5173/";
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const fill = (p, n, v) => p.locator("input[name=" + n + "]").fill(v);
async function page() {
  const p = await browser.newPage();
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => console.error(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  await p.goto(url);
  return p;
}
const run = crypto.randomUUID(),
  password = crypto.randomUUID();
async function signup(p, name) {
  await button(p, "Log in");
  await button(p, "Create account");
  await fill(p, "email", name + run + "@example.invalid");
  await fill(p, "name", name);
  await fill(p, "password", password);
  await button(p, "Sign up");
  await p.getByRole("button", { name, exact: true }).waitFor();
  console.log("registered", name);
}
const a = await page(),
  b = await page();
try {
  await button(a, "Edit daily target");
  await fill(a, "goal", "1.5");
  await button(a, "Save target");
  await button(a, "Start focus");
  await a.waitForTimeout(2300);
  await a.reload();
  await button(a, "Pause");
  await button(a, "End session");
  await button(a, "Save and finish");
  await signup(a, "Aspen");
  await button(a, "Create group");
  await fill(a, "value", "Test Grove");
  await a.locator("dialog .primary").click();
  await a.waitForSelector(".messages");
  const code = (await a.locator(".rooms .wide").innerText()).trim();
  assert.equal(code.length, 12);
  await signup(b, "Pine");
  await button(b, "Join group");
  await fill(b, "value", code);
  await b.locator("dialog .primary").click();
  await b.waitForSelector(".messages");
  await fill(a, "text", "Focus together");
  await button(a, "Send");
  await b.getByText("Focus together").waitFor();
  await button(b, "Leaderboard");
  await b.locator(".rank").nth(1).waitFor();
  console.log(
    "live chat OK, ranks",
    await b.locator(".rank").allTextContents(),
  );
  assert.match(await b.locator(".rank").first().innerText(), /Aspen/);
  await button(a, "Aspen");
  await button(a, "Log out");
  await button(a, "Log in");
  await fill(a, "email", "Aspen" + run + "@example.invalid");
  await fill(a, "password", password);
  await a.locator("dialog .primary").click();
  await a.getByText("/ 1h 30m").waitFor();
  console.log("login & goal sync OK");
  await button(a, "Groups");
  await button(a, "Delete message");
  await a.locator("article").waitFor({ state: "detached" });
  for (const p of [b, a]) {
    await button(p, "Groups");
    await button(p, "Leave group");
    await p.locator("dialog .primary").click();
    await p.locator(".empty").waitFor();
  }
  console.log("leave OK");
} catch (e) {
  for (const p of [a, b])
    console.error((await p.locator("body").innerText()).slice(-400));
  throw e;
} finally {
  await browser.close();
}
