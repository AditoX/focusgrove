import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium" });
try {
  for (const width of [375, 1366]) {
    const p = await b.newPage({ viewport: { width, height: 820 } });
    p.setDefaultTimeout(6000);
    const input = (name) => p.locator("input[name=" + name + "]");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const timer = p.getByRole("timer");
    await p.goto(process.env.URL || "http://localhost:5173/");
    await click("Edit daily target");
    assert.equal(await input("goal").inputValue(), "2");
    await input("goal").fill("2.5");
    await click("Save target");
    await p.getByText("/ 2h 30m").waitFor();
    await click("Timer settings");
    await input("pomodoroHours").fill("1");
    await input("pomodoroMinutes").fill("0");
    await input("focusHours").fill("4");
    await input("focusMinutes").fill("15");
    await click("Save settings");
    await p.getByRole("alert").waitFor();
    await input("focusHours").fill("2");
    await click("Save settings");
    assert.equal(await timer.innerText(), "01:00:00");
    await click("Start focus");
    await p.waitForFunction(() =>
      document.querySelector("[role=timer]").innerText.startsWith("00:59:"),
    );
    await click("Pause");
    await click("End session");
    await click("Discard session");
    await click("Focus timer");
    await p.reload();
    assert.equal(await timer.innerText(), "02:15:00");
    assert(
      await timer.evaluate((t) => t.offsetWidth <= t.parentElement.offsetWidth),
    );
    await click("Edit daily target");
    assert.equal(await input("goal").inputValue(), "2.5");
    await click("Close");
    await click("Timer settings");
    assert.equal(await input("focusHours").inputValue(), "2");
    assert.equal(await input("focusMinutes").inputValue(), "15");
    assert(
      await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
    );
    console.log(
      width,
      "hours and minutes, validation, countdown rollover, layout and persistence passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
