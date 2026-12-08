// The glide's first frame has the rest picture's rim at the overflow edge of the pulled-back map (#3251): the pull scene (shapes on
// planes 1-3 of z^2 -> +1 -> exp pulled back to z, the perf suite's stages3) with plane 3's annulus alone (s4), Everywhere, zoomed
// out to x1/4 (srcView scale 27.5), strokes hidden, the glide held at x = 1e-5 (__cmwSteps({ x })) against the rest. Where the
// map's values pass float32's top (|w| = e^(z^2 + 1) of about 3.4e38, the strip's two arcs) the picture is flat paper. Just inside
// the arcs the carried colour's footprint down, gx * (dY / dX), overflowed with gx near the top of float32: not finite, so the colour
// was filtered away whole and drawn 60% toward white, a rim 3 to 5 px wide at about a third of the colour that the rest does
// not have (4,347 pixels more than 60 levels paler than the rest at 795513385). Rows:
// - the rim: at most PALE_MAX pixels that are more than 60 levels apart and paler (nearer paper by more than 30 levels) than the rest;
//   control: the rest has at least 3000 pixels of colour within the arcs' rim zone (ln |w| from 85 to 89.5), and some differ
//   between the frames at all (the stripes are aliased there: the frames are not equal);
// - the frame is the rest's picture to a shift of at most SHIFT_MAX px, the least-squares shift of the rest's colour field over the
//   stripes' zone (|w| < 5, away from the arcs), from its gradient (the inverse pass's precision there).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, SC = 0.25, X0 = 1e-5, PALE_MAX = 50, REST_MIN = 3000, SHIFT_MAX = 0.25;
await view(1440, 900, false, false);
const st = sceneState('stages3');
st.shapes = st.shapes.filter((x) => x.id === 's4');
const ns = 'pullrim' + Date.now();
await seed(ns, st);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, half: false }), 1");
await settled({ only: true, max: 90000, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
await ev(`(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * ${SC} }); return 1; })()`);
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await settled({ max: LOAD_MAX_MS, until: '__cmwSteps().invWarm' }); await settled({ max: LOAD_MAX_MS }); };
await quiet();
const grab = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); (window.__rim = window.__rim || {})[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
await ev('__cmwHideStrokes(true), 1'); await quiet();
await grab('rest');
await ev(`__cmwSteps({ x: ${X0} }), 1`);
await settled({ max: LOAD_MAX_MS, until: '__cmwSvFixed() && !__cmwSvIdle().busy' });
await quiet();
await grab('first');
info.x = await ev('__cmwSteps().x');
// (ln |w| = x^2 - y^2 + 1 of the pixel's z: the rim zone is the last few e-folds under float32's top, ln 3.4e38 = 88.7; the stripes' zone |w| < 5)
info.rim = await ev(`(() => { const A = __rim.rest, B = __rim.first, c = document.getElementById('canvasL'), W = c.width, H = c.height;
  const v = __cmwFigureState().srcView, s = v.s * (W / c.clientWidth);
  const dp = (D, i) => Math.max(Math.abs(D[i] - 245), Math.abs(D[i + 1] - 245), Math.abs(D[i + 2] - 245));
  let pale = 0, differ = 0, restColour = 0, n = 0, sxx = 0, syy = 0, sxy = 0, bx = 0, by = 0;
  for (let py = 1; py < H - 1; py++) for (let px = 1; px < W - 1; px++) {
    const i = 4 * (py * W + px), x = v.cx + (px + 0.5 - W / 2) / s, y = v.cy - (py + 0.5 - H / 2) / s, ln = x * x - y * y + 1;
    if (ln > 85 && ln < 89.5) {
      const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
      if (dp(A, i) > 10) restColour++;
      if (d > 0) differ++;
      if (d > 60 && dp(B, i) < dp(A, i) - 30) pale++;
    }
    if (ln > -20 && ln < 1.7) {
      for (let c = 0; c < 3; c++) {
        const gx = (A[i + 4 + c] - A[i - 4 + c]) / 2, gy = (A[i + 4 * W + c] - A[i - 4 * W + c]) / 2, dI = B[i + c] - A[i + c];
        sxx += gx * gx; syy += gy * gy; sxy += gx * gy; bx -= dI * gx; by -= dI * gy;
      }
      n++;
    }
  }
  const det = sxx * syy - sxy * sxy, sh = det > 0 ? [(bx * syy - by * sxy) / det, (by * sxx - bx * sxy) / det] : [NaN, NaN];
  return { pale, differ, restColour, stripePx: n, shift: sh, shiftLen: Math.hypot(sh[0], sh[1]), W, H, s }; })()`);
ok('control: the glide is held at its first frame (0 < x < 1e-3)', info.x > 0 && info.x < 1e-3, info.x);
ok(`control: the rest has colour in the arcs' rim zone and the frames differ there (the stripes are aliased)`, info.rim.restColour >= REST_MIN && info.rim.differ > 0, info.rim);
ok(`the rim: at most ${PALE_MAX} pixels more than 60 levels paler than the rest in the arcs' rim zone`, info.rim.pale <= PALE_MAX, info.rim);
ok(`the first frame is the rest's picture to a shift of at most ${SHIFT_MAX} px over the stripes' zone`, info.rim.stripePx > 50000 && info.rim.shiftLen <= SHIFT_MAX, info.rim);
return { pass: fails.length === 0, fails, info };
