(function () {
  if (window.DStatusTheme) return;
  var system = matchMedia("(prefers-color-scheme: dark)").matches;
  var dark = system;
  try {
    var saved = localStorage.getItem("winter-trio:theme");
    var mode = localStorage.getItem("winter-trio:mode");
    dark = saved ? saved === "dark" : mode === "dark" || (mode !== "light" && system);
  } catch (e) {
    // Storage is switched off for the site: the system's answer stands.
  }
  if (dark) document.documentElement.classList.add("dark");
})();
