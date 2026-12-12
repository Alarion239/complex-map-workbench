// A glide's arrival read frame by frame (steps_land_arrive_cmd.js): the left pane's pixels after every animation frame,
// each frame against the one before, from the glide's last stretch until AFTER frames on its plane. An expression for
// eval in a suite, which supplies ev:
// `const AF = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'arrival_frames.js'), 'utf8'))`.
// - start(to, after, tol): begins reading (pixel_diff.js's SCRIPT is loaded into the page first); to: the plane the glide
//   goes to, after: the frames read on it, tol: pixelDiff's tol (a pixel counts as apart when its largest channel
//   difference is over tol);
// - DONE: an expression for settled's until, true once the reading is over;
// - read(): { fr, arrive, whole, err }: fr, each frame's { x, core (__cmwSteps().core), path (the glide record's), frac,
//   max, mean } against the frame before (none on the first); arrive, the index of the first frame on the plane; whole,
//   the last frame off the plane against the last one read.
(() => {
  const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8'));
  const CAP = (to, after, tol) => `(() => {
    const H = window.__af = { fr: [], prev: null, off: null, arrive: -1, on: true };
    const diff = (a, b, c) => { const r = __pxDiff(a, b, { W: c.width, H: c.height, tol: ${tol} }); return { frac: +r.frac.toFixed(4), max: r.max, mean: +r.mean.toFixed(2) }; };
    const grab = () => {
      const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = __cmwSteps(), g = s.glide;
      H.fr.push(Object.assign({ x: s.x, core: s.core, path: g ? g.path : null }, H.prev && H.prev.length === d.length ? diff(d, H.prev, c) : null));
      H.prev = d;
      if (s.x !== ${to}) { H.off = d; return; }
      if (H.arrive < 0) H.arrive = H.fr.length - 1;
      if (H.fr.length - 1 - H.arrive < ${after}) return;
      H.whole = H.off && H.off.length === d.length ? diff(d, H.off, c) : null; H.on = false;
    };
    // (read after the frame's callbacks, the app's draw among them)
    const tick = () => { if (!H.on) return; requestAnimationFrame(tick); setTimeout(() => { if (!H.on) return; try { grab(); } catch (e) { H.err = String(e); H.on = false; } }, 0); };
    requestAnimationFrame(tick);
    return 1;
  })()`;
  const start = async (to, after, tol) => { await ev(SCRIPT); return ev(CAP(to, after, tol)); };
  const DONE = '!window.__af.on';
  const read = () => ev('(() => { const H = window.__af; return { fr: H.fr, arrive: H.arrive, whole: H.whole || null, err: H.err || null }; })()');
  return { start, DONE, read };
})()
