window.addEventListener("message", async (e) => {
  if (
    e.source !== window ||
    e.origin !== location.origin ||
    e.data?.type !== "fg-session"
  )
    return;
  try {
    if (!chrome.runtime?.id) return;
    const result = await chrome.runtime.sendMessage({ until: e.data.until });
    if (result)
      window.postMessage(
        { ...result, type: "fg-status", request: e.data.request },
        location.origin,
      );
  } catch {
    // A permission change or reload invalidates the content script.
    window.postMessage(
      { type: "fg-status", error: "disconnected", request: e.data.request },
      location.origin,
    );
  }
});
