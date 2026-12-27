import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const p = await b.newPage();
p.on("pageerror", console.error);
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
await p.goto(process.env.URL || "http://localhost:5173/");
await p.waitForSelector("main");
for (const [width, height] of [
  [1366, 960],
  [390, 870],
]) {
  await p.setViewportSize({ width, height });
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/fg" + width + ".png" });
}
await b.close();
