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
    const mechanism = toggle.querySelector('.theme-mechanism');
    const choices = [...toggle.querySelectorAll('[data-theme-choice]')];
    const arm = toggle.querySelector('.theme-arm');
    const elbow = toggle.querySelector('.theme-elbow');
    const carrier = toggle.querySelector('.theme-carrier');
    const bulb = toggle.querySelector('.theme-bulb');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const shoulder = { x: 75, y: 43 };
    const upperLength = 29;
    const forearmLength = 16;
    const seatedAt = .94;

    // Use the upper elbow solution so both rigid links stay above the base.
    function raisedPose(at, x, y, angle) {
      const dx = x - shoulder.x;
      const dy = y - shoulder.y;
      const distance = Math.hypot(dx, dy);
      const along = (upperLength ** 2 - forearmLength ** 2 + distance ** 2) / (2 * distance);
      const bend = Math.sqrt(upperLength ** 2 - along ** 2);
      const elbowX = shoulder.x + (dx * along + Math.sign(dx) * dy * bend) / distance;
      const elbowY = shoulder.y + (dy * along - Math.abs(dx) * bend) / distance;
      return {
        at,
        upper: Math.atan2(elbowY - shoulder.y, elbowX - shoulder.x),
        forearm: Math.atan2(y - elbowY, x - elbowX),
        angle,
      };
    }

    const seatedPose = raisedPose(seatedAt, 105, 28, 0);
    const poses = [
      raisedPose(0, 45, 28, -16),
      raisedPose(.18, 49, 21, -12),
      { at: .48, upper: -Math.PI / 2, forearm: Math.PI / 2, angle: 0 },
      raisedPose(.76, 105, 21, -23),
      seatedPose,
      { ...seatedPose, at: 1 },
    ];
    let progress = prefersDark() ? 0 : 1;
    let animationFrame;

    function drawArm() {
      const nextIndex = poses.findIndex((pose, index) => index > 0 && progress <= pose.at);
      const from = poses[nextIndex - 1];
      const to = poses[nextIndex];
      const t = (progress - from.at) / (to.at - from.at);
      const ease = t * t * (3 - 2 * t);
      const upper = from.upper + (to.upper - from.upper) * ease;
      const forearm = from.forearm + (to.forearm - from.forearm) * ease;
      const angle = from.angle + (to.angle - from.angle) * ease;
      const elbowX = shoulder.x + upperLength * Math.cos(upper);
      const elbowY = shoulder.y + upperLength * Math.sin(upper);
      const x = elbowX + forearmLength * Math.cos(forearm);
      const y = elbowY + forearmLength * Math.sin(forearm);
      arm.setAttribute('points', `${shoulder.x},${shoulder.y} ${elbowX},${elbowY} ${x},${y}`);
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
      mechanism.setAttribute('aria-checked', String(dark));
      const selected = dark ? 'dark' : 'light';
      for (const choice of choices) {
        choice.setAttribute('aria-pressed', String(choice.dataset.themeChoice === selected));
      }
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
    function selectTheme(theme) {
      preference = theme;
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // The selected theme still applies for the current page.
      }
      updateToggle();
    }

    mechanism.addEventListener('click', () => selectTheme(prefersDark() ? 'light' : 'dark'));
    for (const choice of choices) {
      choice.addEventListener('click', () => selectTheme(choice.dataset.themeChoice));
    }
  });
})();
