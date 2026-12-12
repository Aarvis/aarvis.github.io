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
  const preferred = (location.hash && current) || "journey";
  const next = routes.length && !routes.includes(preferred) ? routes[0] : preferred;

  setReadingPath(next);
  if (routes.length && next !== current) {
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

function setupEpisodePlayer(viewer) {
  const tracks = Array.from(viewer.querySelectorAll("video"));
  const [clock, ...followers] = tracks;
  const controls = viewer.querySelector(".episode-controls");
  const play = viewer.querySelector(".episode-play");
  const seek = viewer.querySelector(".episode-seek");
  const time = viewer.querySelector(".episode-time");
  const error = viewer.querySelector(".episode-error");
  let playbackRequest = 0;
  let playing = false;

  function formatTime(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return Math.floor(wholeSeconds / 60) + ":" + String(wholeSeconds % 60).padStart(2, "0");
  }

  function updateProgress() {
    seek.value = clock.currentTime;
    time.textContent = formatTime(clock.currentTime) + " / " + formatTime(Number(seek.max));
    seek.setAttribute("aria-valuetext", time.textContent);
  }

  function pause() {
    playbackRequest++;
    playing = false;
    tracks.forEach((track) => track.pause());
    play.removeAttribute("data-playing");
    play.setAttribute("aria-label", "Play episode");
  }

  function seekTo(seconds) {
    tracks.forEach((track) => {
      track.currentTime = seconds;
    });
    updateProgress();
  }

  async function startPlayback() {
    if (clock.ended) seekTo(0);
    error.hidden = true;
    playing = true;
    play.setAttribute("data-playing", "");
    play.setAttribute("aria-label", "Pause episode");
    const request = ++playbackRequest;
    try {
      await Promise.all(tracks.map((track) => track.play()));
    } catch {
      if (request !== playbackRequest) return;
      pause();
      error.hidden = false;
    }
  }

  play.addEventListener("click", () => {
    if (playing) pause();
    else startPlayback();
  });

  seek.addEventListener("input", () => seekTo(Number(seek.value)));
  clock.addEventListener("loadedmetadata", () => {
    seek.max = clock.duration;
    updateProgress();
  });
  clock.addEventListener("timeupdate", () => {
    updateProgress();
    if (!playing || clock.seeking) return;

    for (const track of followers) {
      if (track.readyState >= 2 && !track.seeking && Math.abs(track.currentTime - clock.currentTime) > 0.12) {
        track.currentTime = clock.currentTime;
      }
    }
  });
  clock.addEventListener("ended", pause);
  for (const track of tracks) {
    track.addEventListener("error", () => {
      pause();
      error.hidden = false;
    });
  }
  const zoom = document.querySelector(".episode-zoom");
  const zoomVideo = zoom.querySelector("video");
  const zoomTitle = zoom.querySelector("h2");
  viewer.querySelectorAll(".episode-expand").forEach((button, index) => {
    const track = tracks[index];
    button.hidden = false;
    button.addEventListener("click", () => {
      const startTime = clock.currentTime;
      const wasPlaying = playing;
      pause();

      zoomTitle.textContent = viewer.querySelector("h3").textContent + " · " + track.getAttribute("aria-label");
      zoom.style.setProperty("--episode-zoom-width", track.width + "px");
      zoomVideo.poster = track.poster;
      zoomVideo.src = track.src;
      zoomVideo.currentTime = startTime;
      zoom.showModal();
      if (wasPlaying) zoomVideo.play().catch(() => {});

      zoom.addEventListener("close", () => {
        const resume = zoomVideo.readyState ? !zoomVideo.paused && !zoomVideo.ended : wasPlaying;
        const time = zoomVideo.readyState ? zoomVideo.currentTime : startTime;
        zoomVideo.pause();
        zoomVideo.removeAttribute("src");
        zoomVideo.load();
        seekTo(time);
        if (resume) startPlayback();
      }, { once: true });
    });
  });

  controls.hidden = false;
  updateProgress();
}

document.querySelectorAll(".dataset-episode").forEach(setupEpisodePlayer);

const figurePreview = document.querySelector(".figure-preview");
const previewImage = figurePreview.querySelector("img");
const previewArea = figurePreview.querySelector(".figure-preview-image");
const previewScale = figurePreview.querySelector(".figure-preview-scale");
let previewTrigger;

for (const link of document.querySelectorAll(".still-figure > a")) {
  const image = link.querySelector("img");
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    previewTrigger = link;
    previewImage.alt = image.alt;
    previewImage.src = link.href;
    figurePreview.style.setProperty("--preview-image-width", (image.naturalWidth || image.width) + "px");
    figurePreview.showModal();
    previewArea.scrollTo(0, 0);
  });
}

previewScale.addEventListener("click", () => {
  const actualSize = figurePreview.classList.toggle("actual-size");
  previewScale.textContent = actualSize ? "Fit to screen" : "Actual size";
  previewArea.scrollTo(0, 0);
});

figurePreview.addEventListener("click", (event) => {
  if (event.target !== figurePreview) return;
  const { left, right, top, bottom } = figurePreview.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    figurePreview.close();
  }
});

figurePreview.addEventListener("close", () => {
  figurePreview.classList.remove("actual-size");
  previewScale.textContent = "Actual size";
  previewImage.removeAttribute("src");
  previewTrigger.focus({ preventScroll: true });
});
