(function () {
  var root = document.documentElement;
  var query = window.matchMedia("(prefers-color-scheme: dark)");

  function readStored() {
    try {
      var value = localStorage.getItem("theme");
      return value === "light" || value === "dark" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function writeStored(value) {
    try {
      localStorage.setItem("theme", value);
    } catch (error) {
      return;
    }
  }

  function current() {
    return readStored() || (query.matches ? "dark" : "light");
  }

  function apply(theme) {
    root.dataset.theme = theme;
    var button = document.getElementById("themeToggle");
    if (button) {
      button.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }
  }

  apply(current());

  query.addEventListener("change", function () {
    if (readStored() === null) {
      apply(current());
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    var button = document.getElementById("themeToggle");
    apply(root.dataset.theme || current());
    if (!button) {
      return;
    }
    button.addEventListener("click", function () {
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      writeStored(next);
      apply(next);
    });
  });
})();
