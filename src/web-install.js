if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("/sw.js").catch(console.warn);
}

const install = document.querySelector("#install");
if (install) {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    install.hidden = false;
    install.onclick = async () => {
      install.hidden = true;
      await event.prompt();
    };
  });
  window.addEventListener("appinstalled", () => {
    install.hidden = true;
    document.querySelector("#instructions").textContent =
      "FocusGrove is installed. Open it from your apps.";
  });
}
