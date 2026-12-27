import { chromium } from "playwright";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const dir = resolve("extension");
const browser = await chromium.launchPersistentContext("", {
  executablePath: "/usr/bin/chromium",
  headless: true,
  args: ["--disable-extensions-except=" + dir, "--load-extension=" + dir],
});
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
  const status = await signal(Date.now() + 20000);
  console.log(status);
  assert(status?.active);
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
  console.log("rules removed on stop");
} finally {
  await browser.close();
}
