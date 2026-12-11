// The carried Landscape surface's outline is drawn by cover, as the surface at rest is (#3459): the carried relief ends
// at the box's sides where it is clipped (carryDepth's clipCov), and the surface at rest ends there as its grid's own
// edge, which the canvas's multisampling draws by each pixel's cover. A clip that only keeps or drops a fragment
// (_lw.noClipCov, a test hook's) draws that outline as a staircase on every moving frame, and the arrival on the plane
// turns it into the smooth one at once. The default page (z, exp, Möbius, with its shapes; lines, paths and strokes off,
// canvasL's words off) on the Landscape, Everywhere, 1440 x 900, at each of the Landscape's OPACITIES and the VIEWS'
// scales: the carried frame of the glide z -> w₁ held at X (the place of a played glide's last moving frame, on the fixed
// clock 1000/60), unrefined as a moving frame is (_lw.noCarryRf; it is that frame to the byte), drawn by cover and
// without, against the frame at rest on w₁. Read on the outline: a pixel shows surface where its channels spread over
// SAT, and the outline is the pixels within BAND px of a pixel of the other kind (in the frame at rest, or in the carried
// frame without cover for the interior). Rows, at each opacity and scale:
// - control: the outline holds at least BAND_MIN pixels, the frames are carried ones (__cmwLandCarry()), and without
//   cover more than EDGE_MIN of the outline's pixels are over EDGE_T levels from rest (the staircase this guards);
// - by cover, at most EDGE_FRAC of that count are (the outline's pixels more than EDGE_T levels apart, a channel);
// - no halo: on the outline's side the frame at rest shows no surface, by cover no more pixels are over EDGE_T from
//   rest than without;
// - the interior is the same picture: away from the outline (more than BAND px from it), the frame by cover and the
//   frame without are equal to the byte.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const { grab, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const X = 0.9999745973682873;       // the place of the played glide's last moving frame (fixed clock 1000/60, 54 frames)
const SAT = 30;                     // levels: a pixel shows surface when its channels spread over this (as steps_land_glide_copies)
const BAND = 2;                     // px either side of the outline
const BAND_MIN = 1000;              // px on the outline, at the least (the control)
const EDGE_T = 32;                  // levels (a channel) two frames' pixels may differ by on the outline
const EDGE_MIN = 500, EDGE_FRAC = 0.4;   // the staircase's count at the least (the control), and the share left by cover
const OPACITIES = [1, 0.5];         // the Landscape's own opacity (the page state's landAlpha; 1 its default)
const VIEWS = [['x4', 208], ['x1', 52], ['xq', 13]];
const WAIT = 120000;                // ms
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const open = async (alpha, s) => {
  await loadView('steps', 'svce' + Date.now(), { v5: true, v6: true, alpha: 0.85, landAlpha: alpha, shapes: SHAPES, steps: STEPS, srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
};
// the carried frame held at x, by cover or without (noClipCov), unrefined, kept as tag; whether it was a carried one
const heldAt = async (x, noClipCov, tag) => {
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true, noClipCov: ${noClipCov} }), __cmwSteps({ x: ${x} }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${x}) < 1e-12 && ${UNHELD} && ${DRAWN}` });
  return (await grab(tag)) && !!(await ev('__cmwLandCarry()'));
};
// (in the page: sat(t), the pixels of the kept frame t that show surface; near(S, p), whether pixel p lies within BAND px
// of a pixel of the other kind; far(A, B, p), whether the kept frames A and B are over EDGE_T apart at p)
const MASK = `const sat = (t) => { const B = window.__heldPx[t], S = new Uint8Array(W * H); for (let p = 0, i = 0; p < W * H; p++, i += 4) S[p] = Math.max(B[i], B[i + 1], B[i + 2]) - Math.min(B[i], B[i + 1], B[i + 2]) > ${SAT} ? 1 : 0; return S; };
  const near = (S, p) => { const x = p % W, y = (p / W) | 0; if (x < ${BAND} || y < ${BAND} || x >= W - ${BAND} || y >= H - ${BAND}) return true; for (let dy = -${BAND}; dy <= ${BAND}; dy++) for (let dx = -${BAND}; dx <= ${BAND}; dx++) if (S[p + dy * W + dx] !== S[p]) return true; return false; };
  const far = (A, B, p) => { const i = 4 * p; return Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${EDGE_T}; };`;
// on the frame at rest's outline: its pixels, those over EDGE_T from rest by cover and without, and of those the ones on
// the side the frame at rest shows no surface; away from the carried frame's outline: the pixels the two carried frames
// differ in at all
const READ = `(() => { const K = window.__heldPx, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height; ${MASK}
  const R = K.rest, C = K.cov, N = K.nocov, SR = sat('rest'), SN = sat('nocov');
  let band = 0, cov = 0, nocov = 0, covOut = 0, nocovOut = 0, inner = 0, innerDiff = 0;
  for (let p = 0; p < W * H; p++) {
    if (near(SR, p)) { band++; const c = far(C, R, p), n = far(N, R, p); if (c) cov++; if (n) nocov++; if (!SR[p]) { if (c) covOut++; if (n) nocovOut++; } }
    if (!near(SN, p)) { inner++; const i = 4 * p; if (C[i] !== N[i] || C[i + 1] !== N[i + 1] || C[i + 2] !== N[i + 2] || C[i + 3] !== N[i + 3]) innerDiff++; }
  }
  return { band, cov, nocov, covOut, nocovOut, inner, innerDiff }; })()`;
await view(1440, 900, false, false);
for (const alpha of OPACITIES) for (const [tag, s] of VIEWS) {
  const key = `${tag} opacity ${alpha}`;
  await open(alpha, s);
  const carried = [await heldAt(X, false, 'cov'), await heldAt(X + 1e-9, true, 'nocov')];
  await ev('GLR._lw.noCarryRf = false, GLR._lw.noClipCov = false, __cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  const still = await grab('rest');
  const r = info[key] = Object.assign({ carried, still }, await ev(READ));
  ok(`${key}: control: the outline holds at least ${BAND_MIN} px, the frames are carried ones, and without cover more than ${EDGE_MIN} of its px are over ${EDGE_T} levels from rest`, still && carried.every(Boolean) && r.band >= BAND_MIN && r.nocov > EDGE_MIN, r);
  ok(`${key}: by cover, at most ${EDGE_FRAC} of those px are over ${EDGE_T} levels from rest`, r.cov <= EDGE_FRAC * r.nocov, r);
  ok(`${key}: no halo: where rest shows no surface, by cover no more px are over ${EDGE_T} from rest than without`, r.covOut <= r.nocovOut, r);
  ok(`${key}: away from the outline the frame by cover is the frame without, to the byte`, r.inner > 0 && r.innerDiff === 0, r);
}
return { pass: fails.length === 0, fails, info };
