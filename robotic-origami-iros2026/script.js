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
    (section) => section.getClientRects().length > 0 && section.getBoundingClientRect().top <= headerBottom + 40,
  );
  railLinks.forEach((link, index) => {
    if (index === activeSection) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  });
}

const readingChoice = document.getElementById("reading-paths");
const readingButtons = Array.from(readingChoice.querySelectorAll("button[data-reading-choice]"));

function setReadingPath(path) {
  root.dataset.readingPath = path;
  for (const button of readingButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.readingChoice === path));
  }
  updateRail();
}

function syncReadingPath() {
  const target = document.getElementById(location.hash.slice(1));
  const routes = target?.closest("[data-reading-content]")?.dataset.readingContent.split(" ") ?? [];
  const current = root.dataset.readingPath;
  if (!routes.length) {
    setReadingPath(location.hash ? current ?? "choose" : "choose");
    return;
  }

  const next = routes.includes(current) ? current : routes[0];
  setReadingPath(next);
  if (next !== current) {
    requestAnimationFrame(() => target.scrollIntoView());
  }
}

for (const button of readingButtons) {
  button.addEventListener("click", () => {
    const [startId] = button.getAttribute("aria-controls").split(" ");
    const start = document.getElementById(startId);
    setReadingPath(button.dataset.readingChoice);
    start.focus({ preventScroll: true });
    if (location.hash === "#" + startId) {
      start.scrollIntoView();
    } else {
      location.hash = startId;
    }
  });
}

readingChoice.hidden = false;
document.querySelector(".reading-paths-link").hidden = false;
syncReadingPath();
addEventListener("hashchange", syncReadingPath);
addEventListener("scroll", updateRail, { passive: true });
addEventListener("resize", updateRail);
