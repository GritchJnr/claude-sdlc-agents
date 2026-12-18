// Blocking head script (AC-25): sets the theme before first paint.
// Stored choice wins, then the OS preference, else dark.
(function () {
  var root = document.documentElement, theme;
  try { theme = localStorage.getItem("claude-sdlc-agents:theme"); } catch (e) { /* storage blocked */ }
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  root.setAttribute("data-theme", theme);
  root.className += " js";
})();
