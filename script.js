const demoDialog = document.querySelector('#demo-dialog');

if (typeof demoDialog.showModal === 'function') {
  const title = demoDialog.querySelector('#demo-title');
  const player = demoDialog.querySelector('video');
  const directLink = demoDialog.querySelector('.demo-direct');
  let activePreview;

  document.querySelectorAll('[data-video]').forEach((preview) => {
    preview.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      event.preventDefault();
      activePreview = preview;
      title.textContent = preview.dataset.title;
      demoDialog.classList.toggle('is-portrait', preview.hasAttribute('data-portrait'));
      player.src = preview.href;
      player.poster = preview.querySelector('img').src;
      directLink.href = preview.href;
      demoDialog.showModal();
    });
  });

  demoDialog.addEventListener('close', () => {
    if (demoDialog.open) return;

    player.pause();
    player.removeAttribute('src');
    player.removeAttribute('poster');
    player.load();
    activePreview?.focus({ preventScroll: true });
    activePreview = undefined;
  });

  demoDialog.addEventListener('click', (event) => {
    if (event.target === demoDialog) demoDialog.close();
  });
}
