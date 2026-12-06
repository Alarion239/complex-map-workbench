// The pulled-back regions' band at rest, where the map grows by a factor across a pixel (#2822): the pull scene (shapes on
// planes 1-3 of z^2 -> +1 -> exp pulled back to z, the perf suite's stages3) with plane 3's annulus alone (s4: 2 <= |w| <= 5,
// whose pullback is the strip about the diagonals between the hyperbolas x^2 - y^2 = ln 2 - 1 and ln 5 - 1), Everywhere,
// zoomed out to x1/4 (srcView scale 27.5), strokes shown. Far out along the diagonals |w| = e^(x^2 - y^2 + 1) grows by a
// factor of about e^(2 |z| / s) a pixel, and the level's first-order distance there reads about a pixel at any distance:
// the rest drew a pale band 20-40 px wide beside the strip (a wash) that the glide's band pass (ixShapePx's ixNonLin) does
// not, so the glide's first frame changed look (PRE_FS takes the region's sign alone where the map bends over a pixel, as
// the glide's band pass does):
// - at rest, the band's pixels outside the strip (more than LEVELS levels from the frame with the strokes hidden) lie near
//   the boundary: at most FAR_MAX of them more than FAR_PX px from both hyperbolas (distance |x^2 - y^2 - c| s / (2 |z|));
//   control: at least NEAR_MIN within NEAR_PX px of them (the band is drawn);
// - the glide's first frame (x about 1e-5, fixed clock 1/60 s) against the rest: at most STEP_MAX px more than LEVELS levels
//   apart among those the strokes make (those that are also more than LEVELS apart with the strokes hidden, the carried
//   colour's own, are another layer's).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 240000, SC = 0.25, LEVELS = 60;
const FAR_PX = 4, FAR_MAX = 300, NEAR_PX = 1, NEAR_MIN = 2000, STEP_MAX = 1500;
await view(1440, 900, false, false);
const st = sceneState('stages3');
st.shapes = st.shapes.filter((x) => x.id === 's4');
const ns = 'pullwash' + Date.now();
await seed(ns, st);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, half: false }), 1");
await settled({ only: true, max: 90000, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
await ev(`(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * ${SC} }); return 1; })()`);
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await settled({ max: LOAD_MAX_MS, until: '__cmwSteps().invWarm' }); await settled({ max: LOAD_MAX_MS }); };
await quiet();
const keep = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); (window.__wash = window.__wash || {})[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
await keep('rest');
await ev('__cmwHideStrokes(true), 1'); await quiet(); await keep('restBare');
// ---- at rest: where the band's pixels lie ----
info.rest = await ev(`(() => { const A = __wash.rest, B = __wash.restBare, c = document.getElementById('canvasL'), W = c.width, H = c.height;
  const v = __cmwFigureState().srcView, s = v.s * (W / c.clientWidth), C = [Math.log(2) - 1, Math.log(5) - 1];
  let band = 0, far = 0, near = 0;
  const hist = { 4: 0, 6: 0, 8: 0, 12: 0, 20: 0 };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = 4 * (py * W + px), d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (d <= ${LEVELS}) continue;
    const x = v.cx + (px + 0.5 - W / 2) / s, y = v.cy - (py + 0.5 - H / 2) / s, g = 2 * Math.hypot(x, y), q = x * x - y * y;
    if (q >= C[0] && q <= C[1]) continue;   // (inside the strip: its fill)
    band++;
    const dist = Math.min(...C.map((k) => Math.abs(q - k) * s / Math.max(g, 1e-9)));
    if (dist > ${FAR_PX}) far++; else if (dist <= ${NEAR_PX}) near++;
    for (const k of Object.keys(hist)) if (dist > +k) hist[k]++;
  }
  return { band, far, near, hist, s, W, H }; })()`);
ok(`at rest, the band's pixels lie by the boundary: at most ${FAR_MAX} more than ${FAR_PX} px from it`, info.rest.far <= FAR_MAX, info.rest);
ok(`control: at rest, at least ${NEAR_MIN} of the band's pixels within ${NEAR_PX} px of the boundary (the band is drawn)`, info.rest.near >= NEAR_MIN, info.rest);
// ---- the glide's first frame against the rest, strokes shown and hidden ----
const first = async (tag) => {
  await ev(`(() => { const c = document.getElementById('canvasL'); window.__ff = null; __cmwSteps({ clock: 1000 / 60, go: __cmwSteps().planes.length - 1 });
    const tick = () => { if (window.__ff) return; const g = __cmwSteps(); if (g.x > 0) { window.__ff = { x: g.x }; __wash[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; } else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: GLIDE_MAX_MS, until: '!!window.__ff' });
  const x = await ev('window.__ff.x');
  await settled({ only: true, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
  await ev("__cmwSteps({ clock: 0, go: 0, now: true }), 1");
  await settled({ max: LOAD_MAX_MS, until: '!__cmwSteps().moving' });
  await quiet();
  return x;
};
const xBare = await first('firstBare');
await ev('__cmwHideStrokes(false), 1'); await quiet();
const xShown = await first('first');
info.step = await ev(`(() => { const R = __wash.rest, F = __wash.first, RB = __wash.restBare, FB = __wash.firstBare, L = ${LEVELS};
  const far = (A, B, i) => Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > L;
  let all = 0, colour = 0, strokes = 0;
  for (let i = 0; i < R.length; i += 4) { if (!far(R, F, i)) continue; all++; if (far(RB, FB, i)) colour++; else strokes++; }
  return { all, colour, strokes }; })()`);
info.step.x = [xBare, xShown];
ok('control: both first frames are the glide\'s first (0 < x < 0.001)', xBare > 0 && xBare < 1e-3 && xShown > 0 && xShown < 1e-3, info.step);
ok(`the glide's first frame is the rest's: at most ${STEP_MAX} px the strokes make more than ${LEVELS} levels apart`, info.step.strokes <= STEP_MAX, info.step);
return { pass: fails.length === 0, fails, info };
