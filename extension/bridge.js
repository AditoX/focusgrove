window.addEventListener("message", async (e) => {
  if (
    e.source !== window ||
    e.origin !== location.origin ||
    e.data?.type !== "fg-session" ||
    !chrome.runtime?.id
  )
    return;
  try {
    const result = await chrome.runtime.sendMessage({ until: e.data.until });
    if (result)
      window.postMessage({ ...result, type: "fg-status" }, location.origin);
  } catch {
    /* Extension was reloaded. */
  }
});
