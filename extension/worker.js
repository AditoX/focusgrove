const home = "https://focusgrove-aditox.vercel.app";
const instagram = ["instagram.com", "cdninstagram.com", "instagr.am", "ig.me"];
const rules = [
  {
    id: 3,
    action: { type: "block" },
    condition: {
      requestDomains: instagram,
      resourceTypes: [
        "main_frame",
        "sub_frame",
        "xmlhttprequest",
        "websocket",
        "media",
        "script",
        "image",
        "other",
      ],
    },
  },
  {
    id: 4,
    action: { type: "block" },
    condition: {
      regexFilter: "^https?://([^/]+\\.)?youtube\\.com/shorts(/|\\?|$)",
      resourceTypes: ["main_frame", "sub_frame"],
    },
  },
];
// Use the same local rules for previously loaded and service-worker cached pages.
let blockedHosts;
async function blocked(host, url) {
  try {
    const parsed = new URL(url);
    if ((parsed.hostname === "youtube.com" || parsed.hostname.endsWith(".youtube.com")) && /^\/shorts(?:\/|$)/.test(parsed.pathname)) return true;
  } catch {}
  if (!blockedHosts)
    blockedHosts = fetch(chrome.runtime.getURL("adult-rules.json"))
      .then((r) => r.json())
      .then((rows) => {
        const hosts = new Set(instagram);
        for (const row of rows)
          for (const name of row.condition.requestDomains) hosts.add(name);
        return hosts;
      });
  const hosts = await blockedHosts;
  for (let d = host; d; d = d.substring(d.indexOf(".") + 1)) {
    if (hosts.has(d)) return true;
    if (!d.includes(".")) break;
  }
  return false;
}
const dnr = chrome.declarativeNetRequest;
const readEnd = async () =>
  (await chrome.storage.local.get("until")).until || 0;
const active = async () => (await readEnd()) > Date.now();
const matches = (installed, enabled) =>
  enabled
    ? installed.length === rules.length &&
      rules.every((rule) =>
        installed.some(
          (current) =>
            current.id === rule.id &&
            current.action.type === rule.action.type &&
            Object.entries(rule.condition).every(([key, values]) =>
              Array.isArray(values)
                ? values.length === current.condition[key]?.length &&
                  values.every((value) => current.condition[key].includes(value))
                : values === current.condition[key],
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
      // Also remove the blanket rule left by versions 1.0 and 1.1.
      removeRuleIds: [1, 2, 3, 4],
      addRules: enabled ? rules : [],
    });
    if (!matches(await dnr.getDynamicRules(), enabled))
      throw Error("Rules not applied");
  }
  if ((await dnr.getEnabledRulesets()).includes("adult") !== enabled) {
    await dnr.updateEnabledRulesets(
      enabled
        ? { enableRulesetIds: ["adult"] }
        : { disableRulesetIds: ["adult"] },
    );
    if ((await dnr.getEnabledRulesets()).includes("adult") !== enabled)
      throw Error("Could not toggle adult site rules");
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
    if (!(await blocked(host, tab.url))) return;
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
  if (tab.url?.startsWith(chrome.runtime.getURL("blocked.html"))) {
    chrome.tabs.update(tab.id, { url: home + "/?focus-blocked=shorts" });
    return;
  }
  if (tab.active && (change.url || change.status === "complete"))
    checkWindow(tab.windowId);
});
