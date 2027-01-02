import "./theme.css";

const key = "fg:downloadTheme";
const root = document.documentElement;
function applyTheme(dark) {
  root.classList.toggle("light", !dark);
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#000000"
    : "#f6f8f3";
}

function restoreTheme() {
  try {
    const saved = localStorage.getItem(key);
    applyTheme(saved ? saved === "dark" : ["desktop", "android"].includes(import.meta.env.MODE));
  } catch {
    applyTheme(true);
  }
}
restoreTheme();

export function bindTheme(button) {
  function sync() {
    const dark = !root.classList.contains("light");
    button.setAttribute("aria-pressed", String(dark));
    button.title = dark ? "Switch to light theme" : "Switch to dark theme";
  }
  function toggle() {
    const dark = root.classList.contains("light");
    applyTheme(dark);
    sync();
    try {
      localStorage.setItem(key, dark ? "dark" : "light");
    } catch {
      // Storage can be disabled in the browser.
    }
  }
  function refresh() {
    restoreTheme();
    sync();
  }
  sync();
  button.addEventListener("click", toggle);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", refresh);
  return () => {
    button.removeEventListener("click", toggle);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("storage", refresh);
  };
}
