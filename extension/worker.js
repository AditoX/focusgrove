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
const active = async () =>
  (await chrome.storage.local.get("until")).until > Date.now();
async function apply(until) {
  const enabled = until > Date.now();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [1, 2],
    addRules: enabled ? rules : [],
  });
  await chrome.storage.local.set({ until: enabled ? until : 0 });
  if (enabled) await chrome.alarms.create("end", { when: until });
  else await chrome.alarms.clear("end");
}
let queue = Promise.resolve();
function schedule(fn) {
  queue = queue.then(fn).catch(console.error);
  return queue;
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
    const old = (await chrome.storage.local.get("until")).until || 0;
    if (until !== old) await apply(until);
    reply({
      active: await active(),
      private: await chrome.extension.isAllowedIncognitoAccess(),
    });
  });
  return true;
});
function reconcile() {
  schedule(async () =>
    apply((await chrome.storage.local.get("until")).until || 0),
  );
}
chrome.alarms.onAlarm.addListener(reconcile);
chrome.runtime.onStartup.addListener(reconcile);
chrome.runtime.onInstalled.addListener(reconcile);
chrome.windows.onCreated.addListener(async (win) => {
  if (win.incognito && (await active()))
    chrome.windows.remove(win.id).catch(() => {});
});
// Preserve unsaved work on existing pages. Switch back to the timer instead.
async function checkTab(tab) {
  if (!tab?.url?.startsWith("http") || !(await active())) return;
  const host = new URL(tab.url).hostname;
  if (allowed.some((d) => host === d || host.endsWith("." + d))) return;
  const [timer] = await chrome.tabs.query({
    url: home + "/*",
    windowId: tab.windowId,
  });
  if (timer) await chrome.tabs.update(timer.id, { active: true });
  else await chrome.tabs.create({ windowId: tab.windowId, url: home });
}
chrome.tabs.onActivated.addListener(({ tabId }) =>
  chrome.tabs
    .get(tabId)
    .then(checkTab)
    .catch(() => {}),
);
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId >= 0)
    await chrome.tabs
      .query({ active: true, windowId })
      .then((t) => checkTab(t[0]))
      .catch(() => {});
});
