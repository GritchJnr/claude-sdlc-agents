// Pipeline accordion (AC-10). Deferred, first-party, no dependencies. Single-open; phase 1 starts open.
(function () {
  var root = document.querySelector("[data-pipeline]");
  if (!root) return;
  var steps = Array.prototype.slice.call(root.querySelectorAll(".pipeline__step"));
  var buttons = [];

  function select(index) {
    steps.forEach(function (step, i) {
      var open = i === index;
      var panel = step.querySelector(".pipeline__panel");
      buttons[i].setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { step.setAttribute("data-open", ""); } else { step.removeAttribute("data-open"); }
      panel.hidden = !open;
    });
  }

  steps.forEach(function (step, i) {
    var title = step.querySelector(".pipeline__title");
    var panel = step.querySelector(".pipeline__panel");
    var button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-controls", panel.id);
    // Move the title's own nodes into the button: nothing is copied (AC-19).
    while (title.firstChild) button.appendChild(title.firstChild);
    title.appendChild(button);
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-labelledby", title.id);
    buttons.push(button);

    button.addEventListener("click", function () { select(i); });
    button.addEventListener("keydown", function (e) {
      var to = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 :
        e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : -1;
      if (to < 0 || to >= buttons.length) return;
      e.preventDefault();
      buttons[to].focus();
    });
  });

  root.setAttribute("data-enhanced", "");
  select(0);
})();
