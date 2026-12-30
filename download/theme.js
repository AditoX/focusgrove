const button = document.querySelector("#theme");
const key = "fg:downloadTheme";
function setTheme(dark) {
  document.documentElement.classList.toggle("light", !dark);
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#000000"
    : "#faf8f6";
  button.setAttribute("aria-pressed", String(dark));
  button.title = dark ? "Switch to light theme" : "Switch to dark theme";
}
try {
  setTheme(localStorage.getItem(key) !== "light");
} catch {
  setTheme(true);
}
button.onclick = () => {
  const dark = document.documentElement.classList.contains("light");
  setTheme(dark);
  try {
    localStorage.setItem(key, dark ? "dark" : "light");
  } catch {
    // The switch also works with browser storage disabled.
  }
};
