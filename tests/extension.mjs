import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { createServer } from "node:http";
const dir = resolve(process.env.EXT || "extension");
const browser = await chromium.launchPersistentContext("", {
  executablePath: process.env.BROWSER || "/usr/bin/chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
const server = createServer((req, res) => {
  if (req.url === "/cache.js") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(
      'self.addEventListener("fetch",e=>e.respondWith(new Response("cached")))',
    );
  } else res.end("fixture");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const fixture = "http://127.0.0.1:" + server.address().port;
const home = "https://focusgrove-aditox.vercel.app/";
try {
  const page = await browser.newPage();
  await page.route(home, (r) =>
    r.fulfill({ body: "<html>test</html>", contentType: "text/html" }),
  );
  await page.goto(home);
  const worker =
    browser.serviceWorkers()[0] ||
    (await browser.waitForEvent("serviceworker", { timeout: 5000 }));
  function signal(until) {
    return page.evaluate(
      (t) =>
        new Promise((resolve) => {
          window.addEventListener("message", (e) => {
            if (e.data.type === "fg-status") resolve(e.data);
          });
          window.postMessage({ type: "fg-session", until: t }, location.origin);
          setTimeout(() => resolve(null), 3000);
        }),
      until,
    );
  }
  console.log("ready", await signal(0));
  const existing = await browser.newPage();
  await existing.goto(fixture);
  await existing.evaluate(async () => {
    await navigator.serviceWorker.register("/cache.js");
    await navigator.serviceWorker.ready;
  });
  const end = Date.now() + 30000;
  const status = await signal(end);
  console.log(status);
  assert(status?.active);
  async function assertTimerSelected() {
    await page.waitForFunction(
      () => document.visibilityState === "visible",
      null,
      { timeout: 3000 },
    );
    assert.equal(
      await worker.evaluate(
        async () => (await chrome.tabs.query({ active: true }))[0].url,
      ),
      home,
    );
  }
  await assertTimerSelected();
  const cached = await browser.newPage();
  await cached.goto(fixture + "/page");
  await assertTimerSelected();
  console.log("switched away from existing and cached tabs");
  await worker.evaluate(() =>
    chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: [1, 2] }),
  );
  assert.equal((await signal(end)).active, true);
  assert.equal(
    await worker.evaluate(
      async () => (await chrome.declarativeNetRequest.getDynamicRules()).length,
    ),
    2,
  );
  console.log("missing rules restored");
  const other = await browser.newPage();
  await assert.rejects(other.goto("https://example.com"), /BLOCKED_BY_CLIENT/);
  console.log("unapproved site blocked");
  const result = await worker.evaluate(async () =>
    chrome.declarativeNetRequest.getDynamicRules(),
  );
  assert(
    result.some((r) => r.condition.requestDomains?.includes("instagram.com")),
  );
  assert.equal((await signal(0)).active, false);
  assert.equal(
    await worker.evaluate(
      async () => (await chrome.declarativeNetRequest.getDynamicRules()).length,
    ),
    0,
  );
  await cached.bringToFront();
  await cached.goto(fixture + "/free");
  assert.equal(
    await cached.evaluate(() => document.visibilityState),
    "visible",
  );
  console.log("rules removed on stop");
} finally {
  server.close();
  await browser.close();
}
