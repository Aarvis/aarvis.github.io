const projectVideos = document.querySelectorAll('#work video');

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
