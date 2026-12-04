const playerTemplate = document.querySelector('#audio-controls-template');
const audioSamples = [...document.querySelectorAll('.audio-sample')];
const sampleTracks = audioSamples.map(sample => sample.querySelector('audio'));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function pauseOtherSamples(current) {
  for (const track of sampleTracks) {
    if (track !== current && !track.paused) track.pause();
  }
}

function formatAudioTime(seconds) {
  const wholeSeconds = Math.floor(seconds);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
}

for (const sample of audioSamples) {
  const audio = sample.querySelector('audio');
  audio.addEventListener('play', () => {
    if (!audio.paused) pauseOtherSamples(audio);
  });

  const controls = playerTemplate.content.firstElementChild.cloneNode(true);
  const canvas = controls.querySelector('canvas');
  const context = canvas.getContext('2d');
  if (!context) continue;

  const button = controls.querySelector('button');
  const seek = controls.querySelector('input');
  const time = sample.querySelector('.audio-time');
  const name = audio.getAttribute('aria-label');
  const peaks = sample.dataset.waveform.split(',').map(Number);
  const barStep = canvas.width / peaks.length;
  const barWidth = barStep * .66;
  let playedColor;
  let trackColor;
  let duration = Number(sample.dataset.duration);
  let animation = 0;

  function readWaveformColors() {
    const colors = getComputedStyle(sample);
    playedColor = colors.getPropertyValue('--accent').trim();
    trackColor = colors.getPropertyValue('--waveform-track').trim();
  }

  function drawProgress(timestamp = 0) {
    const current = Math.min(audio.currentTime, duration);
    const progress = current / duration;
    const currentLabel = formatAudioTime(current);
    const durationLabel = formatAudioTime(duration);
    const timeLabel = `${currentLabel} / ${durationLabel}`;
    seek.value = current;
    if (time.textContent !== timeLabel) {
      time.textContent = timeLabel;
      seek.setAttribute('aria-valuetext', `${currentLabel} of ${durationLabel}`);
    }

    context.clearRect(0, 0, canvas.width, canvas.height);
    const animateWave = timestamp > 0 && !reducedMotion.matches;
    peaks.forEach((peak, index) => {
      const position = index + .5;
      const distance = Math.abs(position - progress * peaks.length);
      const pulse = animateWave ? Math.max(0, 1 - distance / 3) * Math.sin(timestamp / 120 + index) * .13 : 0;
      const height = Math.min(canvas.height - 2, 4 + peak * .54 * (1 + pulse));
      context.fillStyle = position <= progress * peaks.length ? playedColor : trackColor;
      context.fillRect(position * barStep - barWidth / 2, (canvas.height - height) / 2, barWidth, height);
    });

    if (progress > 0 && progress < 1) {
      context.fillStyle = playedColor;
      context.fillRect(progress * canvas.width - 1, 3, 2, canvas.height - 6);
    }
  }

  function animate(timestamp) {
    if (audio.paused || audio.ended) return;
    drawProgress(timestamp);
    animation = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    const playing = !audio.paused && !audio.ended;
    button.toggleAttribute('data-playing', playing);
    button.setAttribute('aria-label', `${playing ? 'Pause' : 'Play'} ${name}`);
    cancelAnimationFrame(animation);
    drawProgress();
    if (playing && !controls.hidden) animation = requestAnimationFrame(animate);
  }

  function updateDuration() {
    if (Number.isFinite(audio.duration) && audio.duration > 0) duration = audio.duration;
    seek.max = duration;
    drawProgress();
  }

  function showNativeControls() {
    cancelAnimationFrame(animation);
    controls.hidden = true;
    time.hidden = true;
    audio.hidden = false;
  }

  button.addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }

    pauseOtherSamples(audio);
    try {
      await audio.play();
    } catch (error) {
      if (error.name !== 'AbortError') showNativeControls();
    }
  });

  seek.setAttribute('aria-label', `Seek ${name}`);
  seek.addEventListener('input', () => {
    audio.currentTime = Number(seek.value);
    drawProgress();
  });
  audio.addEventListener('loadedmetadata', updateDuration);
  audio.addEventListener('seeked', () => drawProgress());
  audio.addEventListener('play', updatePlayback);
  audio.addEventListener('pause', updatePlayback);
  audio.addEventListener('ended', updatePlayback);
  audio.addEventListener('error', showNativeControls);
  document.addEventListener('portfolio-theme-change', () => {
    readWaveformColors();
    drawProgress();
  });

  audio.after(controls);
  readWaveformColors();
  updateDuration();
  updatePlayback();
  if (audio.error) showNativeControls();
  else {
    audio.hidden = true;
    time.hidden = false;
  }
}
