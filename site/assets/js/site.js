// Theme toggle (AC-5). Deferred, first-party, no dependencies.
(function () {
  var KEY = "claude-sdlc-agents:theme";
  var root = document.documentElement;
  var button = document.querySelector(".theme-toggle");
  var query = matchMedia("(prefers-color-scheme: light)");
  var stored = false;

  try { stored = /^(light|dark)$/.test(localStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    if (button) button.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
  }

  apply(root.getAttribute("data-theme") === "light" ? "light" : "dark");
  if (!button) return;

  button.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    apply(next);
    stored = true;
    try { localStorage.setItem(KEY, next); } catch (e) { /* works for this page only */ }
  });

  // While nothing is stored, follow the OS setting.
  query.addEventListener("change", function () {
    if (!stored) apply(query.matches ? "light" : "dark");
  });
})();
