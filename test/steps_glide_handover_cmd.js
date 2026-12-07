// The steps view's hand-over at a glide's end (#3273): a glide drawn by the carried meshes (svRenderMoving) stops on a
// plane whose frame at rest the classic core draws (the exact pass), and no frame of the hand-over may change the picture
// at once. Each scene glides onto its plane with the glide's clock fixed (__cmwSteps({ clock }): the same frames on any
// machine), the left pane read after every frame from the glide's last stretch to the frames at rest. Two consecutive
// frames from the last moving one on differ by STEP_LEVELS or more (of 255, the largest of r, g and b) on at most
// STEP_SHARE of the pane's pixels. Scenes:
// - Γ alone, Everywhere, opacity 85 %, the glide forced onto the carried meshes (__cmwForceForward(['__svGlide'])),
//   plane 0 -> 1, at a desk's 1200 x 800 and a phone's 390 x 844;
// - z + 0.3 -> 1/z -> e^z -> ζ, Everywhere, opacity 85 % (ζ has no inverse plan: its glide draws the carried meshes),
//   plane 3 -> 4, at both sizes.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const STEP_LEVELS = 8, STEP_SHARE = 0.01;
// the least largest change between the carried picture and the plane's at rest for a scene to test the hand-over
const WHOLE_MAX = 32;
// ms of glide time a frame (60 frames a second)
const CLOCK = 1000 / 60;
// the moving frames read before the glide's end, and the frames read at rest after it
const BEFORE = 10, AFTER = 40;
// the last frames read on the plane, which change no pixel
const STILL_END = 10;
const GAMMA = [{ type: 'gamma', params: {}, on: true }];
const ZETA = [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }];
const SCENES = [
  { tag: 'gamma desk', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 1200, h: 800, mobile: false },
  { tag: 'gamma phone', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 390, h: 844, mobile: true },
  { tag: 'zeta desk', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 1200, h: 800, mobile: false },
  { tag: 'zeta phone', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 390, h: 844, mobile: true },
];
// the page side, window.__ho: after each animation frame, the left pane's pixels against the frame before (pixel_diff.js's
// pixelDiff with tol STEP_LEVELS - 1: frac, the share STEP_LEVELS or more apart; max; mean) with the place x and the
// glide's record (path, u). arrive: the first frame on plane \`to\`; it reads AFTER frames more, and then the last frame off
// the plane against the last one read (whole: the hand-over's whole change)
const { SCRIPT } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8'));
const CAP = (to) => `(() => {
  const H = window.__ho = { fr: [], prev: null, off: null, arrive: -1, on: true };
  const diff = (a, b, c) => { const r = __pxDiff(a, b, { W: c.width, H: c.height, tol: ${STEP_LEVELS - 1} }); return { frac: +r.frac.toFixed(4), max: r.max, mean: +r.mean.toFixed(2) }; };
  const grab = () => {
    const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = __cmwSteps(), g = s.glide;
    const f = Object.assign({ x: s.x, core: s.core, path: g ? g.path : null, u: g ? g.u : null }, H.prev && H.prev.length === d.length ? diff(d, H.prev, c) : null);
    H.fr.push(f); H.prev = d;
    if (s.x !== ${to}) { H.off = d; return; }
    if (H.arrive < 0) H.arrive = H.fr.length - 1;
    if (H.fr.length - 1 - H.arrive < ${AFTER}) return;
    H.whole = H.off && H.off.length === d.length ? diff(d, H.off, c) : null; H.on = false;
  };
  // (read after the frame's callbacks, the app's draw among them)
  const tick = () => { if (!H.on) return; requestAnimationFrame(tick); setTimeout(() => { if (!H.on) return; try { grab(); } catch (e) { H.err = String(e); H.on = false; } }, 0); };
  requestAnimationFrame(tick);
  return 1;
})()`;
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
for (const sc of SCENES) {
  await K.openChain({ ns: 'svho' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h, mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 120000, until: READY });
  // (a first glide there and back, so the frames read are drawn with the programs linked and the meshes built)
  await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 120000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.from} }); 1`); await settled({ max: 120000, until: READY });
  await ev(SCRIPT);
  await ev(`__cmwSteps({ clock: ${CLOCK}, go: ${sc.to} }); ${CAP(sc.to)}`);
  await settled({ max: 120000, until: '!window.__ho.on' });
  const H = await ev('(() => { const H = window.__ho; return { fr: H.fr, arrive: H.arrive, whole: H.whole || null, err: H.err || null }; })()');
  await ev(`__cmwSteps({ clock: 0 }); 1`);
  const k = H.arrive, last = H.fr[k - 1];
  // (the pairs from the last frame off the plane on: each frame on it against the one before)
  const on = H.fr.slice(k, k + AFTER + 1).filter((f) => f.frac != null);
  const worst = on.reduce((m, f) => (m && m.frac >= f.frac ? m : f), null);
  info[sc.tag] = { arrive: k, err: H.err, whole: H.whole, worst, frames: H.fr.slice(Math.max(1, k - BEFORE), k + AFTER + 1).map((f) => Object.assign({}, f, { x: +f.x.toFixed(6), u: f.u == null ? null : +f.u.toFixed(6) })) };
  ok(`${sc.tag}: the glide's last frame off the plane is drawn by the carried meshes`, k > 0 && !!last && last.path === 'mesh' && last.x < sc.to, last);
  ok(`${sc.tag}: the carried picture differs from the plane's at rest by ${WHOLE_MAX} levels or more somewhere (the hand-over has a change to spread)`, !!H.whole && H.whole.max >= WHOLE_MAX, H.whole);
  ok(`${sc.tag}: the picture on the plane is still by its last ${STILL_END} frames read (the hand-over is over)`, on.length >= STILL_END && on.slice(-STILL_END).every((f) => f.max === 0), on.slice(-STILL_END));
  ok(`${sc.tag}: from the last frame off the plane on, no frame changes more than ${STEP_SHARE * 100} % of the pixels by ${STEP_LEVELS} levels or more`, !!worst && worst.frac <= STEP_SHARE, worst);
}
return { pass: fails.length === 0, fails, info };
