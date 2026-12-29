// Launch screen. The animation itself is splash.html, unchanged; build.mjs passes its
// script in here as `design`. This file only starts it and hands over to the app.
(() => {
  const root = document.getElementById('splash');
  if (!root) return;
  const HOLD = 600, FADE = 450;
  const END_MS = (12.4 / 2.2) * 1000; // the design's END / SPEED
  let gone = false, onResize = null;
  const chrome = (mode) => window.desktop?.setChrome?.(mode);
  const leave = () => {
    if (gone) return;
    gone = true;
    root.classList.add('leaving');
    if (onResize) removeEventListener('resize', onResize);
    chrome(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    // Keys stay swallowed until it is gone, so a skipping Ctrl+K does nothing else.
    setTimeout(() => { removeEventListener('keydown', key, true); root.remove(); }, FADE);
  };
  // Any click or key skips. Keys must not reach the app hidden underneath.
  const key = (e) => { e.preventDefault(); e.stopImmediatePropagation(); leave(); };
  addEventListener('keydown', key, true);
  root.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); leave(); }, true);
  const listen = (type, fn) => { if (type === 'resize') { onResize = fn; addEventListener(type, fn); } };
  // The app below is still starting up and can block the page for seconds. So: wait until
  // frames arrive steadily, and never let one slow frame skip part of the animation
  // (the design reads frame timestamps, so it is given a clock that advances 50 ms at most).
  let real = null, clock = 0, done = false;
  const frame = (fn) => requestAnimationFrame((ms) => {
    if (gone) return;
    if (real !== null) clock += Math.min(ms - real, 50);
    real = ms;
    if (!done && clock >= END_MS) { done = true; setTimeout(leave, HOLD); }
    fn(clock);
  });
  let started = false;
  const start = () => {
    if (started || gone) return;
    started = true;
    chrome('splash');
    design(listen, frame);
    setTimeout(leave, 15000); // if frames stop arriving, do not keep the app covered
  };
  const settle = () => {
    let last = null, steady = 0;
    const probe = (ms) => {
      steady = last !== null && ms - last < 100 ? steady + 1 : 0;
      last = ms;
      if (steady >= 4) start(); else if (!started) requestAnimationFrame(probe);
    };
    requestAnimationFrame(probe);
    setTimeout(start, 4000); // slow machines: start anyway
  };
  if (document.readyState === 'complete') settle(); else addEventListener('load', settle, { once: true });
})();
