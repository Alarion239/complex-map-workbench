// The glide's first frame has the rest picture's rim at the overflow edge of the pulled-back map (#3251): the pull scene (shapes on
// planes 1-3 of z^2 -> +1 -> exp pulled back to z, the perf suite's stages3) with plane 3's annulus alone (s4), Everywhere, zoomed
// out to x1/4 (srcView scale 27.5), strokes hidden, the glide held at x = 1e-5 (__cmwSteps({ x })) against the rest. Where the
// map's values pass float32's top (|w| = e^(z^2 + 1) of about 3.4e38, the strip's two arcs) the picture is flat paper. Just inside
// the arcs the carried colour's footprint down is the one across times dY / dX, finite with the one across near the top of float32:
// a footprint that is not finite filters the colour away whole, drawn 60% toward white, a rim 3 to 5 px wide at about a third of
// the colour that the rest does not have. Rows:
// - the rim: at most PALE_MAX pixels, in the arcs' rim zone (ln |w| from RIM_LN[0] to RIM_LN[1], the last e-folds under float32's
//   top, ln 3.4e38 = 88.7), that are more than APART levels from the rest's in some channel and paler than it: nearer paper
//   (grey PAPER) by more than PALER levels. Control: the rest has at least REST_MIN pixels of colour there (more than COLOUR levels
//   from paper), and some pixels differ between the frames at all (the stripes are aliased there: the frames are not equal).
//   Info: the pixels more than APART apart that are not paler (apartNotPale), which a different failure (a rim gone black, NaN)
//   would show;
// - the frame is the rest's picture to a shift of at most SHIFT_MAX px: the least-squares shift of the rest's colour field to the first
//   frame's, from the field's gradient (the inverse pass's precision), over the stripes' zone, ln |w| from STRIPE_LN[0] (|w| above
//   2e-9) to STRIPE_LN[1] (|w| under 5.5), 80 e-folds and more under the rim zone. The bounds only choose the pixels the fit reads:
//   the shift is 0.002 to 0.005 px for a lower bound from -40 to -8; STRIPE_MIN pixels is the least that makes it a fit of the
//   zone (at -8 the zone has 40,300, at -20 74,756).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { pullScene, quiet } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pull_scene.js'), 'utf8'));
const LOAD_MAX_MS = 60000, SC = 0.25, X0 = 1e-5, PALE_MAX = 50, REST_MIN = 3000, SHIFT_MAX = 0.25;
const PAPER = 245, COLOUR = 10, APART = 60, PALER = 30, RIM_LN = [85, 89.5], STRIPE_LN = [-20, 1.7], STRIPE_MIN = 50000;
await view(1440, 900, false, false);
await pullScene('pullrim', ['s4'], SC, (ns) => `http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
const grab = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); (window.__rim = window.__rim || {})[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
await ev('__cmwHideStrokes(true), 1'); await quiet();
await grab('rest');
await ev(`__cmwSteps({ x: ${X0} }), 1`);
await settled({ max: LOAD_MAX_MS, until: '__cmwSvFixed() && !__cmwSvIdle().busy' });
await quiet();
await grab('first');
info.x = await ev('__cmwSteps().x');
// (ln |w| = x^2 - y^2 + 1 of the pixel's z. The rim zone and the stripes' zone are RIM_LN and STRIPE_LN in it; dp: a pixel's distance from paper)
info.rim = await ev(`(() => { const A = __rim.rest, B = __rim.first, c = document.getElementById('canvasL'), W = c.width, H = c.height;
  const v = __cmwFigureState().srcView, s = v.s * (W / c.clientWidth);
  const dp = (D, i) => Math.max(Math.abs(D[i] - ${PAPER}), Math.abs(D[i + 1] - ${PAPER}), Math.abs(D[i + 2] - ${PAPER}));
  let pale = 0, apartNotPale = 0, differ = 0, restColour = 0, n = 0, sxx = 0, syy = 0, sxy = 0, bx = 0, by = 0;
  for (let py = 1; py < H - 1; py++) for (let px = 1; px < W - 1; px++) {
    const i = 4 * (py * W + px), x = v.cx + (px + 0.5 - W / 2) / s, y = v.cy - (py + 0.5 - H / 2) / s, ln = x * x - y * y + 1;
    if (ln > ${RIM_LN[0]} && ln < ${RIM_LN[1]}) {
      const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
      if (dp(A, i) > ${COLOUR}) restColour++;
      if (d > 0) differ++;
      if (d > ${APART}) { if (dp(B, i) < dp(A, i) - ${PALER}) pale++; else apartNotPale++; }
    }
    if (ln > ${STRIPE_LN[0]} && ln < ${STRIPE_LN[1]}) {
      for (let c = 0; c < 3; c++) {
        const gx = (A[i + 4 + c] - A[i - 4 + c]) / 2, gy = (A[i + 4 * W + c] - A[i - 4 * W + c]) / 2, dI = B[i + c] - A[i + c];
        sxx += gx * gx; syy += gy * gy; sxy += gx * gy; bx -= dI * gx; by -= dI * gy;
      }
      n++;
    }
  }
  const det = sxx * syy - sxy * sxy, sh = det > 0 ? [(bx * syy - by * sxy) / det, (by * sxx - bx * sxy) / det] : [NaN, NaN];
  return { pale, apartNotPale, differ, restColour, stripePx: n, shift: sh, shiftLen: Math.hypot(sh[0], sh[1]), W, H, s }; })()`);
ok('control: the glide is held at its first frame (0 < x < 1e-3)', info.x > 0 && info.x < 1e-3, info.x);
ok(`control: the rest has colour in the arcs' rim zone and the frames differ there (the stripes are aliased)`, info.rim.restColour >= REST_MIN && info.rim.differ > 0, info.rim);
ok(`the rim: at most ${PALE_MAX} pixels more than ${APART} levels apart from the rest's and paler by more than ${PALER} levels in the arcs' rim zone`, info.rim.pale <= PALE_MAX, info.rim);
ok(`the first frame is the rest's picture to a shift of at most ${SHIFT_MAX} px over the stripes' zone`, info.rim.stripePx > STRIPE_MIN && info.rim.shiftLen <= SHIFT_MAX, info.rim);
return { pass: fails.length === 0, fails, info };
