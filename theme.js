// Light/dark toggle, shared by every page (scripts/check-pages.mjs enforces it).
// Load it in <head> without defer so a stored choice applies before first paint.
//
// With nothing stored, `mode` stays null: no data-theme is set, so the
// prefers-color-scheme media query governs and the page follows the OS,
// including a change made while the page is open. The first click pins a
// choice and the system stops governing from then on.
//
// The icon shows the theme currently showing, not the one it switches to.
(function () {
  var root = document.documentElement;
  var query = window.matchMedia("(prefers-color-scheme: dark)");
  var mode = null;

  try {
    var stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") mode = stored;
  } catch (e) {
    // Private windows and blocked site data throw on access.
  }

  if (mode) root.setAttribute("data-theme", mode);

  function isDark() {
    return mode ? mode === "dark" : query.matches;
  }

  function mount() {
    var button = document.createElement("button");
    button.className = "theme";
    button.type = "button";
    button.innerHTML =
      '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4" />' +
      '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />' +
      "</svg>" +
      '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />' +
      "</svg>";

    function apply() {
      if (mode) root.setAttribute("data-theme", mode);
      var dark = isDark();
      button.dataset.showing = dark ? "dark" : "light";
      button.setAttribute(
        "aria-label",
        dark ? "Dark theme. Switch to light." : "Light theme. Switch to dark."
      );
    }

    button.addEventListener("click", function () {
      mode = isDark() ? "light" : "dark";
      try {
        localStorage.setItem("theme", mode);
      } catch (e) {
        // Not persisting is fine; the toggle still works this visit.
      }
      apply();
    });

    // Only matters while no manual choice has been made.
    query.addEventListener("change", function () {
      if (!mode) apply();
    });

    apply();
    document.body.appendChild(button);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
