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

function setReadingPath(path) {
  root.dataset.readingPath = path;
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

for (const checkpointExample of document.querySelectorAll(".checkpoint-example")) {
  const checkpointVideo = checkpointExample.querySelector("video");
  const checkpointControls = checkpointExample.querySelector(".checkpoint-controls");
  const checkpointPlay = checkpointExample.querySelector(".checkpoint-play");
  const checkpointScrub = checkpointExample.querySelector(".checkpoint-scrub");
  const checkpointClock = checkpointExample.querySelector(".checkpoint-clock");
  const checkpointTooltip = checkpointExample.querySelector(".checkpoint-tooltip");
  const checkpointCurrent = checkpointExample.querySelector(".checkpoint-current");
  const checkpointPhase = checkpointExample.querySelector(".checkpoint-phase");
  const checkpointLabel = checkpointExample.querySelector(".checkpoint-label");
  const checkpointWindow = checkpointExample.querySelector(".checkpoint-window");
  const checkpointPercent = checkpointExample.querySelector(".checkpoint-percent");
  const checkpointProgress = checkpointExample.querySelector("progress");
  const checkpointSegments = Array.from(checkpointExample.querySelectorAll(".checkpoint-segments span"));
  const { fps: checkpointFps, frames: checkpointFrames, segments: annotatedSegments } = JSON.parse(
    checkpointExample.querySelector(".checkpoint-data").textContent,
  );
  let activeCheckpointSegment = -1;

  function locateCheckpoint(frame) {
    const index = annotatedSegments.findIndex(([, , end]) => frame < end);
    return index === -1 ? annotatedSegments.length - 1 : index;
  }

  function checkpointPhaseName(index) {
    if (index === annotatedSegments.length - 1) return "Reset";
    return index % 2 === 0 ? "Progress" : "Transition";
  }

  function checkpointTime(seconds) {
    const whole = Math.floor(seconds);
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  }

  function refreshCheckpointTimeline() {
    const frame = Math.min(checkpointFrames, Math.floor(checkpointVideo.currentTime * checkpointFps + 0.0001));
    const index = locateCheckpoint(frame);
    const [label, start, end] = annotatedSegments[index];
    const phase = checkpointPhaseName(index);
    const progress = Math.min(1, (frame - start) / Math.max(1, end - start - 1));
    checkpointScrub.value = frame;
    checkpointClock.textContent = checkpointTime(frame / checkpointFps) + " / " + checkpointTime(Math.ceil(checkpointFrames / checkpointFps));
    checkpointProgress.value = progress;
    checkpointPercent.textContent = Math.round(progress * 100) + "%";

    if (activeCheckpointSegment !== index) {
      checkpointSegments[activeCheckpointSegment]?.removeAttribute("data-active");
      checkpointSegments[index].setAttribute("data-active", "");
      activeCheckpointSegment = index;
      checkpointPhase.textContent = phase === "Reset" ? phase : "Checkpoint " + (Math.floor(index / 2) + 1) + " · " + phase;
      checkpointLabel.textContent = label;
      checkpointWindow.textContent = (start / checkpointFps).toFixed(1) + "–" + (end / checkpointFps).toFixed(1) + " s";
      checkpointScrub.setAttribute("aria-valuetext", phase + ": " + label);
    }
  }

  function seekCheckpoint(frame) {
    checkpointVideo.currentTime = frame / checkpointFps;
    refreshCheckpointTimeline();
  }

  checkpointPlay.addEventListener("click", () => {
    if (checkpointVideo.paused) {
      checkpointVideo.play().catch(() => {
        checkpointVideo.controls = true;
        checkpointPlay.hidden = true;
      });
    } else {
      checkpointVideo.pause();
    }
  });
  for (const event of ["play", "pause", "ended"]) {
    checkpointVideo.addEventListener(event, () => {
      const playing = !checkpointVideo.paused && !checkpointVideo.ended;
      checkpointPlay.toggleAttribute("data-playing", playing);
      checkpointPlay.setAttribute("aria-label", playing ? "Pause checkpoint demonstration" : "Play checkpoint demonstration");
    });
  }
  checkpointVideo.addEventListener("timeupdate", refreshCheckpointTimeline);
  checkpointVideo.addEventListener("seeked", refreshCheckpointTimeline);
  checkpointScrub.addEventListener("input", () => seekCheckpoint(Number(checkpointScrub.value)));
  checkpointScrub.addEventListener("pointermove", (event) => {
    const bounds = checkpointScrub.getBoundingClientRect();
    const frame = Math.max(0, Math.floor((event.clientX - bounds.left) / bounds.width * checkpointFrames));
    const index = locateCheckpoint(frame);
    checkpointTooltip.textContent = checkpointPhaseName(index) + ": " + annotatedSegments[index][0];
    checkpointTooltip.hidden = false;
    checkpointTooltip.style.left = Math.max(0, Math.min(bounds.width - checkpointTooltip.offsetWidth, event.clientX - bounds.left - checkpointTooltip.offsetWidth / 2)) + "px";
  });
  checkpointScrub.addEventListener("pointerleave", () => { checkpointTooltip.hidden = true; });
  for (const tile of checkpointExample.querySelectorAll("[data-checkpoint-start]")) {
    tile.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      seekCheckpoint(Number(tile.dataset.checkpointStart));
      checkpointVideo.scrollIntoView({ block: "center" });
    });
  }
  checkpointVideo.controls = false;
  checkpointControls.hidden = false;
  checkpointCurrent.hidden = false;
  refreshCheckpointTimeline();
}


// Sections honor their initial reading state; titles and overview notes remain visible.
const collapsibleSections = [...document.querySelectorAll('section[data-collapsible]')];
function setSectionExpanded(section, expanded) {
  const body = section.querySelector(':scope > .section-body');
  const button = section.querySelector(':scope > .section-toggle-row > .section-toggle');
  if (!body || !button) return;
  body.hidden = !expanded;
  section.classList.toggle('is-collapsed', !expanded);
  button.setAttribute('aria-expanded', String(expanded));
  button.setAttribute('aria-label', (expanded ? 'Collapse ' : 'Expand ') + button.dataset.sectionTitle);
  button.title = button.getAttribute('aria-label');
  button.querySelector('.section-toggle-label').textContent = expanded ? 'Click to collapse' : 'Click to expand';
  if (!expanded) body.querySelectorAll('video').forEach(video => video.pause());
  updateRail();
}
for (const section of collapsibleSections) {
  const heading = section.querySelector(':scope > .section-heading');
  const title = heading?.querySelector('h2');
  if (!title) continue;
  const row = document.createElement('div');
  row.className = 'section-toggle-row';
  row.append(title);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'section-toggle';
  button.dataset.sectionTitle = title.textContent;
  button.setAttribute('aria-controls', section.id + '-content');
  button.innerHTML = '<span class="section-toggle-label"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  row.append(button);
  const body = document.createElement('div');
  body.className = 'section-body';
  body.id = section.id + '-content';
  while (section.firstChild) body.append(section.firstChild);
  if (!heading.children.length && !heading.textContent.trim()) heading.remove();
  const readingNote = body.querySelector(':scope > [data-section-note]');
  section.append(row);
  if (readingNote) section.append(readingNote);
  section.append(body);
  section.classList.add('collapsible-section');
  setSectionExpanded(section, section.dataset.defaultCollapsed !== 'true');
  button.addEventListener('click', () => setSectionExpanded(section, body.hidden));
}
document.querySelector('[data-section-action="expand"]')?.addEventListener('click', () => {
  collapsibleSections.forEach(section => setSectionExpanded(section, true));
});
document.querySelector('[data-section-action="collapse"]')?.addEventListener('click', () => {
  collapsibleSections.forEach(section => setSectionExpanded(section, false));
});
function revealLinkedSections(target) {
  if (!target) return;
  let changed = false;
  // Section links land on their reading note; deeper links reveal hidden ancestors.
  const first = target.matches('section.collapsible-section') ? target.parentElement : target;
  for (let node = first; node; node = node.parentElement) {
    if (node.matches('section.collapsible-section') && node.classList.contains('is-collapsed')) {
      setSectionExpanded(node, true);
      changed = true;
    }
  }
  if (changed) requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
}
function revealHashSection() {
  let id;
  try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  revealLinkedSections(document.getElementById(id));
}
revealHashSection();
addEventListener('hashchange', revealHashSection);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  let id;
  try { id = decodeURIComponent(link.hash.slice(1)); } catch { return; }
  const target = document.getElementById(id);
  if (link.hasAttribute('data-expand-section') && target?.matches('section.collapsible-section')) setSectionExpanded(target, true);
  revealLinkedSections(target);
});
