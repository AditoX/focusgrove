const home = "https://focusgrove-aditox.vercel.app";
const allowed = [
  new URL(home).hostname,
  "khanacademy.org",
  "wikipedia.org",
  "openstax.org",
  "desmos.com",
  "coursera.org",
  "edx.org",
  "ocw.mit.edu",
  "ncert.nic.in",
  "swayam.gov.in",
  "classroom.google.com",
  "docs.google.com",
  "drive.google.com",
  "scholar.google.com",
  "accounts.google.com",
];
const rules = [
  {
    id: 1,
    action: { type: "block" },
    condition: {
      resourceTypes: ["main_frame", "sub_frame"],
      excludedRequestDomains: allowed,
    },
  },
  {
    id: 2,
    action: { type: "block" },
    condition: {
      requestDomains: [
        "instagram.com",
        "cdninstagram.com",
        "instagr.am",
        "ig.me",
      ],
    },
  },
];
const dnr = chrome.declarativeNetRequest;
const readEnd = async () =>
  (await chrome.storage.local.get("until")).until || 0;
const active = async () => (await readEnd()) > Date.now();
const matches = (installed, enabled) =>
  enabled
    ? rules.every((rule) =>
        installed.some(
          (current) =>
            current.id === rule.id &&
            current.action.type === "block" &&
            Object.entries(rule.condition).every(
              ([key, values]) =>
                values.length === current.condition[key]?.length &&
                values.every((value) => current.condition[key].includes(value)),
            ),
        ),
      )
    : installed.length === 0;

// Check the actual browser rules even if storage already has this end time.
async function sync(until) {
  const enabled = until > Date.now();
  const target = enabled ? until : 0;
  if (enabled) await chrome.alarms.create("end", { when: target });
  if (!matches(await dnr.getDynamicRules(), enabled)) {
    await dnr.updateDynamicRules({
      removeRuleIds: rules.map((rule) => rule.id),
      addRules: enabled ? rules : [],
    });
    if (!matches(await dnr.getDynamicRules(), enabled))
      throw Error("Rules not applied");
  }
  if ((await readEnd()) !== target)
    await chrome.storage.local.set({ until: target });
  if (!enabled) await chrome.alarms.clear("end");
  if (enabled) await checkActiveTabs();
  return enabled;
}
let queue = Promise.resolve();
function schedule(fn) {
  const result = queue.then(fn);
  queue = result.catch(console.error);
  return result;
}
chrome.runtime.onMessage.addListener(({ until }, sender, reply) => {
  if (
    sender.origin !== home ||
    !Number.isSafeInteger(until) ||
    until < 0 ||
    until > Date.now() + 14400000
  )
    return;
  schedule(async () => {
    // Private windows have separate website storage. An idle private tab
    // must never turn off the regular profile's session.
    const enabled = await sync(sender.tab?.incognito ? await readEnd() : until);
    reply({
      active: enabled,
      private: await chrome.extension.isAllowedIncognitoAccess(),
      version: chrome.runtime.getManifest().version,
      privateTab: !!sender.tab?.incognito,
    });
  }).catch(() => reply({ error: "rules" }));
  return true;
});
function reconcile() {
  schedule(async () => sync(await readEnd()));
}
chrome.alarms.onAlarm.addListener(reconcile);
chrome.runtime.onStartup.addListener(reconcile);
chrome.runtime.onInstalled.addListener(reconcile);
chrome.windows.onCreated.addListener(async (win) => {
  if (win.incognito && (await active()))
    chrome.windows.remove(win.id).catch(() => {});
});

// Cached pages (including service worker responses) may never hit a network
// rule. Move focus off them without discarding the student's existing work.
const checking = new Set();
async function checkWindow(windowId) {
  if (windowId < 0 || checking.has(windowId)) return;
  checking.add(windowId);
  try {
    if (!(await active())) return;
    const [tab] = await chrome.tabs.query({ active: true, windowId });
    if (!tab?.url?.match(/^https?:\/\//)) return;
    const host = new URL(tab.url).hostname.replace(/\.$/, "");
    if (allowed.some((d) => host === d || host.endsWith("." + d))) return;
    const [timer] = await chrome.tabs.query({ url: home + "/*", windowId });
    if (timer) await chrome.tabs.update(timer.id, { active: true });
    else await chrome.tabs.create({ windowId, url: home });
  } catch (error) {
    // A window can disappear while its tabs are being queried.
    if (!/No window|No tab|closed/i.test(error.message)) console.warn(error);
  } finally {
    checking.delete(windowId);
  }
}
async function checkActiveTabs() {
  const tabs = await chrome.tabs.query({ active: true });
  await Promise.all(tabs.map((tab) => checkWindow(tab.windowId)));
}
chrome.tabs.onActivated.addListener(({ windowId }) => checkWindow(windowId));
chrome.windows.onFocusChanged.addListener(checkWindow);
chrome.tabs.onUpdated.addListener((_id, change, tab) => {
  if (tab.active && (change.url || change.status === "complete"))
    checkWindow(tab.windowId);
});
