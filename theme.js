(() => {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'portfolio-theme';
  let preference;

  try {
    preference = localStorage.getItem(storageKey);
  } catch {
    // Use the system preference when browser storage is unavailable.
  }

  function prefersDark() {
    return preference === 'dark' || (preference !== 'light' && systemDark.matches);
  }

  function applyTheme(dark) {
    const theme = dark ? 'dark' : 'light';
    if (root.dataset.theme === theme) return;

    root.dataset.theme = theme;
    themeColor.content = dark ? '#151221' : '#f7f7fb';
    document.dispatchEvent(new Event('portfolio-theme-change'));
  }

  applyTheme(prefersDark());

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('#theme-toggle');
    const arm = toggle.querySelector('.theme-arm');
    const elbow = toggle.querySelector('.theme-elbow');
    const carrier = toggle.querySelector('.theme-carrier');
    const bulb = toggle.querySelector('.theme-bulb');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const shoulder = { x: 75, y: 43 };
    const linkLength = 20.5;
    const seatedAt = .94;
    const poses = [
      { at: 0, x: 45, y: 28, angle: -16 },
      { at: .22, x: 55, y: 17, angle: -12 },
      { at: .56, x: 84, y: 12, angle: 8 },
      { at: .76, x: 105, y: 21, angle: -23 },
      { at: seatedAt, x: 105, y: 28, angle: 0 },
      { at: 1, x: 105, y: 28, angle: 0 },
    ];
    let progress = prefersDark() ? 0 : 1;
    let animationFrame;

    function drawArm() {
      const nextIndex = poses.findIndex((pose, index) => index > 0 && progress <= pose.at);
      const from = poses[nextIndex - 1];
      const to = poses[nextIndex];
      const t = (progress - from.at) / (to.at - from.at);
      const ease = t * t * (3 - 2 * t);
      const x = from.x + (to.x - from.x) * ease;
      const y = from.y + (to.y - from.y) * ease;
      const angle = from.angle + (to.angle - from.angle) * ease;
      const handX = x - 6;
      const dx = handX - shoulder.x;
      const dy = y - shoulder.y;
      const distance = Math.hypot(dx, dy);

      // The elbow is the intersection of two equal-length links.
      const bend = Math.sqrt(Math.max(0, linkLength ** 2 - (distance / 2) ** 2)) / distance;
      const elbowX = shoulder.x + dx / 2 - dy * bend;
      const elbowY = shoulder.y + dy / 2 + dx * bend;
      arm.setAttribute('points', `${shoulder.x},${shoulder.y} ${elbowX},${elbowY} ${handX},${y}`);
      elbow.setAttribute('cx', elbowX);
      elbow.setAttribute('cy', elbowY);
      carrier.setAttribute('transform', `translate(${x} ${y})`);
      bulb.setAttribute('transform', `rotate(${angle})`);

      const lit = progress >= seatedAt;
      toggle.toggleAttribute('data-bulb-lit', lit);
      applyTheme(!lit);
    }

    function updateToggle() {
      const dark = prefersDark();
      toggle.setAttribute('aria-checked', String(dark));
      cancelAnimationFrame(animationFrame);
      const target = dark ? 0 : 1;
      if (reducedMotion.matches || progress === target) {
        progress = target;
        drawArm();
        return;
      }

      const start = progress;
      const duration = 850 * Math.abs(target - start);
      const startedAt = performance.now();
      function step(time) {
        const elapsed = Math.min(1, Math.max(0, (time - startedAt) / duration));
        progress = elapsed === 1 ? target : start + (target - start) * elapsed;
        drawArm();
        if (elapsed < 1) animationFrame = requestAnimationFrame(step);
      }
      animationFrame = requestAnimationFrame(step);
    }

    updateToggle();
    toggle.hidden = false;
    systemDark.addEventListener('change', updateToggle);
    reducedMotion.addEventListener('change', updateToggle);
    toggle.addEventListener('click', () => {
      preference = prefersDark() ? 'light' : 'dark';
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // The selected theme still applies for the current page.
      }
      updateToggle();
    });
  });
})();
