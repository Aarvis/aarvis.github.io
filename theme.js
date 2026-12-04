(() => {
  const root = document.documentElement;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'portfolio-theme';
  let preference;
  let toggle;

  try {
    preference = localStorage.getItem(storageKey);
  } catch {
    // Use the system preference when browser storage is unavailable.
  }

  function applyTheme() {
    const dark = preference === 'dark' || (preference !== 'light' && systemDark.matches);
    const theme = dark ? 'dark' : 'light';
    toggle?.setAttribute('aria-checked', String(dark));
    if (root.dataset.theme === theme) return;

    root.dataset.theme = theme;
    themeColor.content = dark ? '#151221' : '#f7f7fb';
    document.dispatchEvent(new Event('portfolio-theme-change'));
  }

  applyTheme();
  systemDark.addEventListener('change', applyTheme);

  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('#theme-toggle');
    applyTheme();
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(storageKey, preference);
      } catch {
        // The selected theme still applies for the current page.
      }
      applyTheme();
    });
  });
})();
