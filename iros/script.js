const root = document.documentElement;
const themeToggle = document.querySelector(".theme-toggle");
const themeKey = "iros-theme";

function setTheme(theme) {
  root.dataset.theme = theme;
  themeToggle.setAttribute("aria-checked", String(theme === "dark"));
}

try {
  setTheme(localStorage.getItem(themeKey) === "dark" ? "dark" : "light");
} catch {
  setTheme("light");
}

themeToggle.hidden = false;
themeToggle.addEventListener("click", () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  setTheme(theme);
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // The switch still works when browser storage is unavailable.
  }
});

const railLinks = Array.from(document.querySelectorAll(".side-rail a"));
const railSections = railLinks.map((link) => document.querySelector(link.hash));

function updateRail() {
  const headerBottom = document.querySelector(".site-header").getBoundingClientRect().bottom;
  const activeSection = railSections.findLastIndex(
    (section) => section.getBoundingClientRect().top <= headerBottom + 40,
  );
  railLinks.forEach((link, index) => {
    if (index === activeSection) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

updateRail();
addEventListener("scroll", updateRail, { passive: true });
addEventListener("resize", updateRail);
