import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 380, height: 810 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => console.error(e));
  await page.addInitScript(() => {
    const options = {
      "com.example.messaging": "Messages",
      "com.example.photo": "Photos",
    };
    const state = {
      selected: [],
      usage: false,
      overlay: false,
      active: false,
      alerts: false,
    };
    window.sessions = [];
    window.updates = [];
    window.FocusGroveAndroid = {
      version: () => "1.0.3",
      updateNotice: (version) => {
        window.updates.push(version);
        return true;
      },
      downloads: () => {
        window.openedDownloads = true;
      },
      status: () => JSON.stringify(state),
      session: (end) => {
        window.sessions.push(end);
        state.active = !!(
          state.selected.length &&
          end &&
          state.usage &&
          state.overlay
        );
      },
      apps: () => JSON.stringify(options),
      save: (s) => {
        state.selected = JSON.parse(s);
        window.dispatchEvent(new Event("grovechange"));
      },
      permission: (key) => {
        state[key] = true;
        window.dispatchEvent(new Event("grovechange"));
      },
    };
  });
  let release = "1.0.4";
  await page.route("**/android-release.json", (route) =>
    route.fulfill({
      json: { version: release },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  await page.goto(process.env.URL || "http://localhost:4187/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await button("Choose apps").waitFor({ timeout: 5000 });
  await button("Download update").click();
  assert.ok(await page.evaluate(() => window.openedDownloads));
  assert.deepEqual(await page.evaluate(() => window.updates), ["1.0.4"]);
  await page.reload();
  await button("Download update").waitFor();
  assert.deepEqual(await page.evaluate(() => window.updates), []);
  await button("Dismiss update").click();
  release = "1.0.3";
  await page.reload();
  await button("Choose apps").waitFor();
  assert.equal(await button("Download update").count(), 0);
  assert.equal(await page.getByText("Focus shield").count(), 0);
  await button("Choose apps").click();
  await page.getByRole("searchbox").fill("mess");
  await page.getByRole("checkbox").click();
  await button("Save selection").click();
  await button("Usage access").click();
  await button("Display over other apps").click();
  await button("Start focus").click();
  await page.getByText("Active", { exact: true }).waitFor({ timeout: 2000 });
  assert.ok(await page.evaluate(() => window.sessions.at(-1) > Date.now()));
  await page.waitForTimeout(1200);
  await button("Pause").click();
  assert.equal(await page.evaluate(() => window.sessions.at(-1)), 0);
  await button("Resume").click();
  await button("End session").click();
  await button("Discard session").click();
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.sessions.at(-1)), 0);
  await button("Focus timer").click();
  await button("Start focus").click();
  await page.waitForFunction(() => window.sessions.at(-1) > Date.now());
  await button("End session").click();
  await button("Discard session").click();
  await button("1 app selected").click();
  await button("Clear all").click();
  await button("Save selection").click();
  await button("Choose apps").waitFor();
  // Restore an in-progress Pomodoro break and verify the bridge stays off.
  await page.evaluate(() =>
    localStorage.setItem(
      "fg:timer:guest",
      JSON.stringify({
        mode: "pomodoro",
        round: 1,
        rest: true,
        length: 300,
        left: 300,
        started: Date.now(),
        parts: [],
      }),
    ),
  );
  await page.reload();
  await button("Skip break").waitFor();
  assert.deepEqual(await page.evaluate(() => window.sessions), [0]);
  console.log("Android UI smoke passed");
} finally {
  await browser.close();
}
