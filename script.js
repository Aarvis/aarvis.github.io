const siteHeader = document.querySelector('.site-header');

if (siteHeader && 'ResizeObserver' in window) {
  const updateHeaderHeight = () => {
    document.documentElement.style.setProperty('--site-header-height', `${siteHeader.offsetHeight}px`);
  };
  updateHeaderHeight();
  new ResizeObserver(updateHeaderHeight).observe(siteHeader);
}

for (const button of document.querySelectorAll('.project-expand')) {
  const description = document.getElementById(button.getAttribute('aria-controls'));

  const updateControl = () => {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    description.classList.add('is-clamped');
    button.hidden = description.scrollHeight <= description.clientHeight + 1;
    if (expanded && !button.hidden) description.classList.remove('is-clamped');
  };

  button.addEventListener('click', () => {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    button.textContent = expanded ? 'Show less' : 'Read more';
    description.classList.toggle('is-clamped', !expanded);
  });

  updateControl();
  document.fonts?.ready.then(updateControl);
  if ('ResizeObserver' in window) new ResizeObserver(updateControl).observe(description);
  else window.addEventListener('resize', updateControl);
}

const projectVideos = document.querySelectorAll('#work video, #other-robotics video');

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const started = new WeakSet();
  const pausedOffscreen = new WeakSet();
  const visibleFraction = .25;

  const observer = new IntersectionObserver(entries => {
    for (const { target: video, intersectionRatio } of entries) {
      if (intersectionRatio < visibleFraction) {
        if (!video.paused) {
          pausedOffscreen.add(video);
          video.pause();
        }
        continue;
      }

      if (started.has(video) && !pausedOffscreen.has(video)) continue;

      started.add(video);
      pausedOffscreen.delete(video);
      video.play().catch(() => {
        // Native controls are available when the browser requires a tap to play.
      });
    }
  }, { threshold: visibleFraction });

  projectVideos.forEach(video => observer.observe(video));
}

const workshopPreview = document.querySelector('.workshop-preview');

workshopPreview?.addEventListener('click', event => {
  if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const videoId = new URL(workshopPreview.href).searchParams.get('v');
  if (!videoId) return;
  event.preventDefault();

  const player = document.createElement('iframe');
  player.title = 'IROS 2026 workshop talk on robotic garment folding';
  player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  player.allowFullscreen = true;
  player.referrerPolicy = 'strict-origin-when-cross-origin';
  player.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&playsinline=1`;
  workshopPreview.querySelector('video').pause();
  workshopPreview.replaceWith(player);
  player.focus({ preventScroll: true });
});

const imageDialog = document.querySelector('#image-dialog');

if (typeof imageDialog?.showModal === 'function') {
  const preview = imageDialog.querySelector('.image-dialog-preview');
  const sizeButton = imageDialog.querySelector('[aria-pressed]');

  document.querySelectorAll('.image-zoom').forEach(link => {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const previewImage = new Image();
      previewImage.alt = link.querySelector('img').alt;
      previewImage.src = link.href;
      preview.replaceChildren(previewImage);
      preview.classList.remove('is-actual-size');
      sizeButton.setAttribute('aria-pressed', 'false');
      link.focus({ preventScroll: true });
      imageDialog.showModal();
    });
  });

  sizeButton.addEventListener('click', () => {
    const actualSize = preview.classList.toggle('is-actual-size');
    sizeButton.setAttribute('aria-pressed', String(actualSize));
  });

  imageDialog.addEventListener('click', event => {
    if (event.target === imageDialog) imageDialog.close();
  });

  imageDialog.addEventListener('close', () => {
    if (!imageDialog.open) preview.replaceChildren();
  });
}
