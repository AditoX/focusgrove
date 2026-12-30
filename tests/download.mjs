import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
const host = process.env.URL || "http://localhost:4217/";
const ctx = await chromium.launchPersistentContext("", {
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
});
try {
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(12000);
  await page.goto(host);
  await page.getByText("Start focus").waitFor();
  const link = page.getByRole("link", { name: "Download FocusGrove" });
  for (const width of [1350, 1031, 930, 901, 750, 390, 320]) {
    await page.setViewportSize({ width, height: 920 });
    assert.ok(
      await page.evaluate(
        () => document.querySelector("header").scrollWidth <= innerWidth,
      ),
      "Header overflow at " + width,
    );
  }
  await link.click();
  await page.getByRole("heading", { name: "Download FocusGrove" }).waitFor();
  for (const width of [1350, 1024, 855, 750, 390, 320]) {
    await page.setViewportSize({ width, height: 920 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Download overflow at " + width,
    );
    if (width === 1350 || width === 390)
      await page.screenshot({
        path: "/tmp/grove-page-" + width + ".png",
        fullPage: true,
      });
  }
  const links = await page
    .locator("a[download]")
    .evaluateAll((links) => links.map((link) => link.href));
  assert.deepEqual(links.map((link) => link.split(".").pop()).sort(), [
    "apk",
    "dmg",
    "exe",
  ]);
  assert.equal(await page.getByText(/linux/i).count(), 0);
  const checksumURL = await page
    .getByText("SHA-256 checksums")
    .evaluate((a) => a.href);
  console.log("Layout passed");
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const manifest = await page.evaluate(async () =>
    (await fetch(document.querySelector("link[rel=manifest]").href)).json(),
  );
  assert.equal(manifest.display, "standalone");
  const devtools = await ctx.newCDPSession(page);
  await devtools.send("Page.enable");
  const { installabilityErrors } = await devtools.send(
    "Page.getInstallabilityErrors",
  );
  assert.deepEqual(installabilityErrors, []);
  console.log("Web app installability passed");
  await page.goto(host);
  await page.getByText("Start focus").click();
  await page.waitForTimeout(1100);
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText("Pause", { exact: true }).click();
  await page.getByText("Resume", { exact: true }).waitFor();
  await ctx.setOffline(false);
  assert.deepEqual(errors, []);
  console.log("Offline timer restored");
  if (!process.env.SKIP_PACKAGES) {
    const sums = await (await ctx.request.get(checksumURL)).text();
    for (const link of links) {
      const r = await ctx.request.get(link);
      assert.equal(r.status(), 200);
      const content = await r.body();
      if (link.endsWith(".apk")) {
        assert.equal(content.readUInt32LE(), 0x04034b50);
        for (const entry of [
          "AndroidManifest.xml",
          "classes.dex",
          "assets/index.html",
          "APK Sig Block 42",
        ])
          assert.ok(content.includes(entry), entry);
      } else assert.ok(content.length > 1000000, link);
      const hash = createHash("sha256").update(content).digest("hex");
      assert.ok(sums.includes(hash + "  " + link.split("/").pop()), link);
      console.log("Verified", link, content.length);
    }
  }
} finally {
  await ctx.close();
}
