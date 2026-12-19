async function setupPlannerValidation(viewer) {
  const video = viewer.querySelector('video');
  const status = viewer.querySelector('.validation-load-status');
  try {
    const response = await fetch(viewer.dataset.source);
    if (!response.ok) throw new Error('Prediction data could not be loaded.');
    const data = await response.json();
    const { rows, frames, fps, labels } = data;
    const scrub = viewer.querySelector('.validation-scrub');
    const play = viewer.querySelector('.validation-play');
    const clock = viewer.querySelector('.validation-clock');
    const output = Object.fromEntries([...viewer.querySelectorAll('[data-value]')].map(e => [e.dataset.value, e]));
    const tracks = [...viewer.querySelectorAll('.validation-timeline')];
    const hues = [195, 270, 155, 35, 210, 320, 80, 15, 240, 175, 345, 110, 55, 290];
    const color = state => state === 28 ? '#8a8a8a' : `hsl(${hues[Math.floor(state / 2)]} 64% ${state % 2 ? '80%' : '48%'})`;
    const phase = state => state === 28 ? 'DONE' : state % 2 ? 'Transition' : 'Progress';
    const name = state => state === 28 ? 'DONE / reset' : `${Math.floor(state / 2) + 1}. ${data.checkpoints[Math.floor(state / 2)]}`;
    const seconds = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
    const percent = value => `${(100 * value).toFixed(1)}%`;
    let lastFrame = -1;
    let callback = null;

    function update() {
      const frame = Math.max(0, Math.min(frames - 1, Math.floor(video.currentTime * fps + 0.0001)));
      if (frame === lastFrame) return;
      lastFrame = frame;
      const [gt, pred, g, u, pg, pu, entropy, pmax, margin] = rows[frame];
      output.frame.textContent = frame.toLocaleString('en-US');
      output.time.textContent = `${(frame / fps).toFixed(3)} s`;
      output['gt-checkpoint'].textContent = name(gt);
      output['pred-checkpoint'].textContent = name(pred);
      output['gt-phase'].textContent = phase(gt);
      output['pred-phase'].textContent = phase(pred);
      output['gt-progress'].textContent = gt === 28 ? 'N/A' : percent(g);
      output['pred-progress'].textContent = pred === 28 ? 'N/A' : percent(pg);
      output['gt-transition'].textContent = gt === 28 ? 'N/A' : percent(u);
      output['pred-transition'].textContent = pred === 28 ? 'N/A' : percent(pu);
      output.entropy.textContent = entropy.toFixed(3);
      output.pmax.textContent = pmax.toFixed(3);
      output.margin.textContent = margin.toFixed(3);
      output.agreement.textContent = gt === pred ? 'Checkpoint and phase agree at this frame.' : 'Checkpoint or phase differs at this frame.';
      scrub.value = frame;
      scrub.setAttribute('aria-valuetext', `Frame ${frame}, ${seconds(frame/fps)}. Ground truth: ${labels[gt]}. Prediction: ${labels[pred]}.`);
      clock.textContent = `${seconds(frame/fps)} / ${seconds(frames/fps)}`;
      tracks.forEach(track => {
        track.querySelector('.validation-playhead').style.left = `${100 * frame / (frames-1)}%`;
        track.setAttribute('aria-valuenow', String(frame));
        track.setAttribute('aria-valuetext', `Frame ${frame}, ${seconds(frame/fps)}. ${labels[track.dataset.track === 'groundTruthSegments' ? gt : pred]}.`);
      });
      viewer.dataset.frame = frame;
    }
    function seek(frame) { video.currentTime = Math.max(0, Math.min(frames-1, frame))/fps; update(); }
    function animate() {
      if (callback !== null) return;
      const draw = () => { callback = null; update(); if (!video.paused && !video.ended) animate(); };
      callback = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    }
    function drawTracks() {
      for (const track of tracks) {
        const canvas = track.querySelector('canvas');
        const width = track.clientWidth, height = track.clientHeight;
        if (!width) continue;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
        const ctx = canvas.getContext('2d'); ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        for (const [state, start, end] of data[track.dataset.track]) {
          ctx.fillStyle = color(state);
          ctx.fillRect(start / frames * width, 0, Math.max(.35, (end-start)/frames*width), height);
        }
      }
    }
    for (const track of tracks) {
      track.tabIndex = 0;
      track.setAttribute('role', 'slider');
      track.setAttribute('aria-label', (track.dataset.track === 'groundTruthSegments' ? 'Ground truth' : 'Estimator prediction') + ' timeline: seek validation video');
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(frames - 1));
      track.addEventListener('click', event => { const b=track.getBoundingClientRect(); seek(Math.floor((event.clientX-b.left)/b.width*frames)); });
      track.addEventListener('keydown', event => {
        const current = Math.floor(video.currentTime * fps);
        const target = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: frames - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        seek(target);
      });
      track.addEventListener('pointermove', event => {
        const b=track.getBoundingClientRect(), frame=Math.max(0, Math.min(frames-1, Math.floor((event.clientX-b.left)/b.width*frames)));
        const state=rows[frame][track.dataset.track === 'groundTruthSegments' ? 0 : 1];
        const tooltip=track.querySelector('.validation-tooltip');
        tooltip.textContent=`${seconds(frame/fps)} · ${name(state)} · ${phase(state)}`;
        tooltip.hidden=false;
        tooltip.style.left=Math.max(0, Math.min(b.width-tooltip.offsetWidth,event.clientX-b.left))+'px';
      });
      track.addEventListener('pointerleave', () => { track.querySelector('.validation-tooltip').hidden=true; });
    }
    data.checkpoints.forEach((label, i) => {
      const li=document.createElement('li'), swatch=document.createElement('span');
      swatch.className='validation-swatch'; swatch.style.background=color(i*2);
      li.append(swatch, document.createTextNode(`${i+1}. ${label}`));
      viewer.querySelector('.validation-legend ul').append(li);
    });
    scrub.max=frames-1;
    scrub.addEventListener('input', () => seek(Number(scrub.value)));
    play.addEventListener('click', () => { if (video.paused) { if(video.ended) seek(0); video.play().catch(() => { video.controls=true; }); } else video.pause(); });
    ['loadedmetadata','seeked','timeupdate','ended'].forEach(event => video.addEventListener(event,update));
    ['play','pause','ended'].forEach(event => video.addEventListener(event,() => { const playing=!video.paused&&!video.ended; play.toggleAttribute('data-playing',playing); play.setAttribute('aria-label',playing?'Pause validation episode':'Play validation episode'); if(playing) animate(); }));
    video.playbackRate=1;
    video.controls=false;
    viewer.querySelector('.validation-controls').hidden=false;
    viewer.querySelector('.validation-timelines').hidden=false;
    status.hidden=true;
    viewer.dataset.ready='true';
    new ResizeObserver(drawTracks).observe(viewer);
    drawTracks(); update();
  } catch(error) {
    status.textContent='Frame-by-frame predictions are unavailable. The recording can still be played using its video controls.';
    video.controls=true;
  }
}
document.querySelectorAll('.planner-validation').forEach(setupPlannerValidation);
