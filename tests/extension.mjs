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
  assert.equal((await signal(0)).active, false);
  const existing = await browser.newPage();
  await existing.goto(fixture);
  await existing.evaluate(async () => {
    await navigator.serviceWorker.register("/cache.js");
    await navigator.serviceWorker.ready;
  });
  // Simulate the old extension's persisted restriction.
  await worker.evaluate(() =>
    chrome.declarativeNetRequest.updateDynamicRules({
      addRules: [
        {
          id: 1,
          action: { type: "block" },
          condition: {
            resourceTypes: ["main_frame"],
            excludedRequestDomains: ["focusgrove-aditox.vercel.app"],
          },
        },
      ],
    }),
  );
  const end = Date.now() + 60000;
  assert.equal((await signal(end)).active, true);
  const checkRules = async (enabled) => {
    const matches = await worker.evaluate(async () => {
      const dnr = chrome.declarativeNetRequest;
      const shorts = await dnr.testMatchOutcome({
        url: "https://www.youtube.com/shorts/test",
        type: "main_frame",
      });
      const rows = await (
        await fetch(chrome.runtime.getURL("adult-rules.json"))
      ).json();
      const hosts = [
        "web.whatsapp.com",
        "whatsapp.com",
        "www.youtube.com",
        "youtu.be",
        "example.com",
        "www.instagram.com",
        ...[rows[0], rows.at(-1)].map((row) =>
          row.condition.requestDomains.find(
            (d) => d.includes(".") && !d.startsWith("-"),
          ),
        ),
      ];
      const results = [];
      for (const host of hosts) {
        const { matchedRules } = await dnr.testMatchOutcome({
          url: "https://" + host + "/",
          type: "main_frame",
        });
        results.push(matchedRules.length > 0);
      }
      return { hosts: results, shorts: shorts.matchedRules.length > 0 };
    });
    assert.deepEqual(matches.hosts, [
      false,
      false,
      false,
      false,
      false,
      enabled,
      enabled,
      enabled,
    ]);
    assert.equal(matches.shorts, enabled);
  };
  await checkRules(true);
  assert.equal(
    await existing.evaluate(() => document.visibilityState),
    "visible",
  );
  const cached = await browser.newPage();
  await cached.goto(fixture + "/page");
  assert.equal(
    await cached.evaluate(() => document.visibilityState),
    "visible",
  );
  for (const hostname of [
    "web.whatsapp.com",
    "www.youtube.com",
    "example.com",
  ]) {
    const tab = await browser.newPage();
    const url = "https://" + hostname + "/";
    await tab.route(url, (r) =>
      r.fulfill({ body: "fixture", contentType: "text/html" }),
    );
    await tab.goto(url);
    await tab.waitForTimeout(200);
    assert.equal(await tab.evaluate(() => document.visibilityState), "visible");
  }
  console.log(
    "WhatsApp, YouTube, ordinary and cached pages stay available; targeted rules match",
  );
  await worker.evaluate(async () => {
    const dnr = chrome.declarativeNetRequest;
    await dnr.updateDynamicRules({ removeRuleIds: [3] });
    await dnr.updateEnabledRulesets({ disableRulesetIds: ["adult"] });
  });
  assert.equal((await signal(end)).active, true);
  await checkRules(true);
  console.log("missing rules restored");
  assert.equal((await signal(0)).active, false);
  await checkRules(false);
  console.log("rules removed on stop");
} finally {
  server.close();
  await browser.close();
}
