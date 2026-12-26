// The carried Landscape surface's outline is drawn by cover, as the surface at rest is (#3459): the carried relief ends
// at the box's sides where it is clipped (carryDepth's clipCov), and the surface at rest ends there as its grid's own
// edge, which the canvas's multisampling draws by each pixel's cover. A clip that only keeps or drops a fragment
// (_lw.noClipCov, a test hook's) draws that outline as a staircase on every moving frame, and the arrival on the plane
// turns it into the smooth one at once. At the Landscape's opacity 1 the cover is alpha to coverage, each sample kept
// or not by its own depth; below 1 the front surface is blended over the peeled layers and keeps the staircase. The
// default page (z, exp, Möbius, with its shapes; lines, paths and strokes off, canvasL's words off) on the Landscape,
// Everywhere, 1440 x 900, at each of the Landscape's OPACITIES and VIEWS (×4, ×1, ×1/4 at the view's own pitch; ×4 and
// ×1 at a grazing one, where the surface lies over itself near the box's sides): the carried frame of the glide z -> w₁
// held at X (the place of a played glide's last moving frame, on the fixed clock 1000/60), unrefined as a moving frame
// is (_lw.noCarryRf; it is that frame to the byte), drawn by cover, without, and as the fragments the box covers in
// part (_lw.clipShow: magenta, the edge frame), against the frame at rest on w₁. A pixel shows surface where a channel
// is over BG_T from the pane's background (its row's colour in the frame at rest at column BG_X); the outline is the
// pixels within BAND px of a pixel of the other kind in the frame at rest; the box's sides are the pixels within BAND
// px of the edge frame's magenta. Rows, at each opacity and view:
// - control: the outline holds at least BAND_MIN pixels, the frames are carried ones (__cmwLandCarry()), and without
//   cover more than EDGE_MIN of the outline's pixels are over EDGE_T levels (a channel) from rest;
// - at opacity 1, by cover the outline is nearer rest: its mean difference (each pixel's largest channel difference,
//   0..255) at most MEAN_FRAC of the frame's without, and fewer of its pixels over EDGE_T; below 1 the frame by cover
//   is the frame without, to the byte;
// - no halo: by the box's sides, no pixel the carried surface covers whole (black in the edge frame) and inside the
//   surface as rest and the frame without draw it (it and its eight neighbours) shows the background by cover more than
//   both by over EDGE_T levels (a partly drawn edge in front of a part drawn after it would leave such a gap);
// - away from the box's sides the frame by cover is the frame without, to the byte (no transparent speck: the alpha
//   pass finds every sample the relief covered);
// - the canvas has a stencil (the alpha pass finds the samples by it), and the relief draws by cover at opacity 1
//   alone.
// - the alpha pass's scissor is exact (x1, opacity 1): at each of SCISSOR_XS, the carried frame held there with the
//   alpha pass in the box's projection (info.opaqueRect, a rect inside the frame), drawn again with the pass over the
//   whole frame (_lw.opaqueFull), and again in the rect (the control: the same frame), differ in 0 pixels (every
//   channel, alpha included).
// And on the copies glide (√ then log, Im heights, 1 -> 2 at s 300, lines, paths and strokes off), the carried frame
// held at COPY_X, where its copies fade in, drawn blended over the relief after the alpha pass: a control (the copies
// fade, the relief draws by cover), and a translucent copy keeps its alpha: away from the box's sides the frame by
// cover is the frame without, to the byte.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const { grab, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const X = 0.9999745973682873;       // the place of the played glide's last moving frame (fixed clock 1000/60, 54 frames)
const BG_T = 24;                    // levels: a pixel shows surface when a channel is this far from the pane's background
const BG_X = 5;                     // px: the column the frame at rest shows the background in, row by row
const BAND = 2;                     // px either side of the outline
const BAND_MIN = 1000;              // px on the outline, at the least (the control)
const EDGE_T = 32;                  // levels (a channel) two frames' pixels may differ by on the outline
const EDGE_MIN = 500;               // the staircase's count at the least (the control)
const MEAN_FRAC = 0.9;              // the share of the outline's mean difference from rest left by cover
// the places the alpha pass's scissor is held to the whole frame's at: the glide's u 0 to 1, its ends as its first
// moving place (at 0 the frame is the plane's own, not a carried one) and X
const SCISSOR_XS = [0.001, 0.25, 0.5, 0.75, X];
const OPACITIES = [1, 0.5];         // the Landscape's own opacity (the page state's landAlpha; 1 its default)
const DEG = Math.PI / 180;
// [tag, srcView s, the camera's pitch (null: the view's own, -24 degrees)]
const VIEWS = [['x4', 208, null], ['x1', 52, null], ['xq', 13, null], ['x4 grazing', 208, -8 * DEG], ['x1 grazing', 52, -8 * DEG]];
const WAIT = 120000;                // ms
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
// the copies glide: √ then log, Im heights, 1 -> 2 at s 300, held at COPY_X, where its copies fade in at alpha 0.648
const COPY_STEPS = [{ type: 'root', params: { n: 2 }, on: true }, { type: 'log', params: {}, on: true }];
const COPY_X = 1.3;
const open = async (alpha, s, pitch) => {
  await loadView('steps', 'svce' + Date.now(), { v5: true, v6: true, alpha: 0.85, landAlpha: alpha, shapes: SHAPES, steps: STEPS, srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  if (pitch != null) { await ev(`__cmwCam('L', { pitch: ${pitch} }); 1`); await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` }); }
};
// the carried frame held at x, by cover or without (noClipCov), unrefined, kept as tag: its carry's record (the
// canvas's stencil, whether the relief drew by cover, and its copies'), or null when it was not a carried frame or not
// still. It is kept once the pole search has ended (__cmwLandPoleState().pending false), so that its patches are the
// whole search's: past the nearest four, a patch is drawn about each pole found where the mesh tears (svLandPick), and
// at x1/4 the box holds more poles than a frame's own search finds in its time, so the patches of a frame drawn before
// the idle slices end the search depend on the machine's speed
const heldAt = async (x, noClipCov, tag, clipShow = false) => {
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true, noClipCov: ${noClipCov}, clipShow: ${clipShow} }), __cmwSteps({ x: ${x} }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${x}) < 1e-12 && ${UNHELD} && !__cmwLandPoleState().pending && ${DRAWN}` });
  const still = await grab(tag);
  return still ? await ev('(() => { const c = __cmwLandCarry(); return c && { stencil: c.stencil, clipCover: c.clipCover, copies: c.copies, copyAlpha: c.copyAlpha, copyDepth: c.copyDepth, opaqueRect: c.opaqueRect || null }; })()') : null;
};
// the carried frame at the held place drawn again (the same place, a new frame), the alpha pass over the whole frame
// (_lw.opaqueFull) or not, kept as tag: its carry's record, as heldAt's; apart(a, b): the pixels of the kept frames a and
// b with any channel apart (alpha included), null when either is missing
const again = async (full, tag) => {
  await ev(`GLR._lw.opaqueFull = ${full}, window.__lcPrev = __cmwLandCarry(), __cmwHideStrokes(true), 1`);
  await settled({ max: WAIT, until: `__cmwLandCarry() !== window.__lcPrev && ${UNHELD} && !__cmwLandPoleState().pending && ${DRAWN}` });
  const still = await grab(tag);
  await ev('GLR._lw.opaqueFull = false, 1');
  return still ? await ev('(() => { const c = __cmwLandCarry(); return c && { opaqueRect: c.opaqueRect || null }; })()') : null;
};
const apart = (a, b) => ev(`(() => { const A = window.__heldPx['${a}'], B = window.__heldPx['${b}']; if (!A || !B || A.length !== B.length) return null; let n = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2] || A[i + 3] !== B[i + 3]) n++; return n; })()`);
// (in the page: sat(t), the pixels of the kept frame t that show surface; near(S, p), whether pixel p lies within BAND
// px of a pixel of the other kind; far(A, B, p), whether the kept frames A and B are over EDGE_T apart at p)
const MASK = `const sat = (t) => { const B = window.__heldPx[t], G = window.__heldPx.rest, S = new Uint8Array(W * H); for (let p = 0, i = 0; p < W * H; p++, i += 4) { const g = 4 * (p - (p % W) + ${BG_X}); S[p] = Math.max(Math.abs(B[i] - G[g]), Math.abs(B[i + 1] - G[g + 1]), Math.abs(B[i + 2] - G[g + 2])) > ${BG_T} ? 1 : 0; } return S; };
  const near = (S, p) => { const x = p % W, y = (p / W) | 0; if (x < ${BAND} || y < ${BAND} || x >= W - ${BAND} || y >= H - ${BAND}) return true; for (let dy = -${BAND}; dy <= ${BAND}; dy++) for (let dx = -${BAND}; dx <= ${BAND}; dx++) if (S[p + dy * W + dx] !== S[p]) return true; return false; };
  const far = (A, B, p) => { const i = 4 * p; return Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${EDGE_T}; };`;
// on the frame at rest's outline: its pixels, and those over EDGE_T from rest and their mean difference from it, by
// cover and without; by the box's sides: its pixels and the halo's; away from them: the pixels the two carried frames
// differ in at all; and whether the two are the same frame
const READ = `(() => { const K = window.__heldPx, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height; ${MASK}
  const R = K.rest, C = K.cov, N = K.nocov, E = K.edge, SR = sat('rest'), SN = sat('nocov');
  const inside = (S, p) => { if (!S[p]) return false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!S[p + dy * W + dx]) return false; return true; };
  const ED = new Uint8Array(W * H); for (let p = 0, i = 0; p < W * H; p++, i += 4) ED[p] = E[i] - E[i + 1] > 24 && E[i + 2] - E[i + 1] > 24 ? 1 : 0;
  let band = 0, cov = 0, nocov = 0, covSum = 0, nocovSum = 0, edge = 0, halo = 0, inner = 0, innerDiff = 0, same = 0;
  const dif = (A, B, i) => Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
  for (let p = 0; p < W * H; p++) {
    const i = 4 * p; if (C[i] === N[i] && C[i + 1] === N[i + 1] && C[i + 2] === N[i + 2] && C[i + 3] === N[i + 3]) same++;
    if (near(SR, p)) { band++; if (far(C, R, p)) cov++; if (far(N, R, p)) nocov++; covSum += dif(C, R, i); nocovSum += dif(N, R, i); }
    let byEdge = false; const x = p % W, y = (p / W) | 0;
    for (let dy = -${BAND}; dy <= ${BAND} && !byEdge; dy++) for (let dx = -${BAND}; dx <= ${BAND}; dx++) { const q = (y + dy) * W + x + dx; if (y + dy >= 0 && y + dy < H && x + dx >= 0 && x + dx < W && ED[q]) { byEdge = true; break; } }
    if (byEdge) { edge++; const g = 4 * (p - x + ${BG_X}), bg = (A) => Math.max(Math.abs(A[i] - R[g]), Math.abs(A[i + 1] - R[g + 1]), Math.abs(A[i + 2] - R[g + 2])); if (!ED[p] && Math.max(E[i], E[i + 1], E[i + 2]) < 24 && x > 0 && y > 0 && x < W - 1 && y < H - 1 && inside(SR, p) && inside(SN, p) && bg(C) + ${EDGE_T} < Math.min(bg(N), bg(R))) halo++; }
    else { inner++; if (C[i] !== N[i] || C[i + 1] !== N[i + 1] || C[i + 2] !== N[i + 2] || C[i + 3] !== N[i + 3]) innerDiff++; }
  }
  return { band, cov, nocov, covMean: +(covSum / band).toFixed(3), nocovMean: +(nocovSum / band).toFixed(3), edge, halo, inner, innerDiff, frameSame: same === W * H }; })()`;
await view(1440, 900, false, false);
for (const alpha of OPACITIES) for (const [tag, s, pitch] of VIEWS) {
  const key = `${tag} opacity ${alpha}`;
  await open(alpha, s, pitch);
  const carried = [await heldAt(X, false, 'cov'), await heldAt(X + 1e-9, true, 'nocov'), await heldAt(X + 2e-9, false, 'edge', true)];
  if (alpha === 1 && tag === 'x1') {
    const held = [];
    for (const [k, x] of SCISSOR_XS.entries()) {
      const sc = await heldAt(x, false, 'sc' + k), full = await again(true, 'full' + k), sc2 = await again(false, 'sc2' + k);
      held.push({ x, rect: sc && sc.opaqueRect, full: full && full.opaqueRect, again: sc2 && sc2.opaqueRect, diff: await apart('sc' + k, 'full' + k), control: await apart('sc' + k, 'sc2' + k) });
    }
    const [W, H] = await ev(`(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()`);
    info.scissor = held;
    ok(`x1 opacity 1: the alpha pass's scissor is exact: at each of ${SCISSOR_XS.length} places the carried frame with the alpha pass in the box's projection (a rect inside the frame), drawn again with it over the whole frame, and again in the rect (the control) differ in 0 px`,
      held.every((h) => h.diff === 0 && h.control === 0 && Array.isArray(h.rect) && Array.isArray(h.again) && h.rect[2] * h.rect[3] > 0 && h.rect[2] * h.rect[3] < W * H && h.full === null), held);
  }
  await ev('GLR._lw.noCarryRf = false, GLR._lw.noClipCov = false, GLR._lw.clipShow = false, __cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  const still = await grab('rest');
  const r = info[key] = Object.assign({ still, carry: carried[0] }, await ev(READ));
  ok(`${key}: control: the outline holds at least ${BAND_MIN} px, the frames are carried ones, and without cover more than ${EDGE_MIN} of its px are over ${EDGE_T} levels from rest`, still && carried.every(Boolean) && r.band >= BAND_MIN && r.nocov > EDGE_MIN, r);
  ok(`${key}: the canvas has a stencil, and the relief draws by cover at opacity 1 alone`, !!carried[0] && carried[0].stencil === true && carried[0].clipCover === (alpha === 1), carried);
  if (alpha === 1) {
    ok(`${key}: by cover, the outline is nearer rest: its mean difference at most ${MEAN_FRAC} of the frame's without`, r.covMean <= MEAN_FRAC * r.nocovMean, r);
    ok(`${key}: by cover, fewer of the outline's px are over ${EDGE_T} levels from rest than without`, r.cov < r.nocov, r);
  } else ok(`${key}: at opacity below 1 (the front surface blended over the layers) the frame is the frame without cover`, r.frameSame, r);
  ok(`${key}: no halo: by the box's sides, no px the carried surface covers whole (black in the edge frame) and inside the surface as rest and the frame without draw it shows the background by cover more than both (by over ${EDGE_T} levels)`, r.halo === 0, r);
  ok(`${key}: away from the box's sides (more than ${BAND} px from a fragment the box covers in part) the frame by cover is the frame without, to the byte`, r.edge > 0 && r.inner > 0 && r.innerDiff === 0, r);
}
// the copies glide: a frame whose carried copies fade in, blended over the relief after it; the frame at rest, on the
// plane at the glide's end, only gives READ its sizes (the outline's rows are not asked here)
{
  const key = 'copies';
  await loadView('steps', 'svcc' + Date.now(), { v5: true, v6: true, shapes: [], steps: COPY_STEPS, srcView: { cx: 0, cy: 0, s: 300 } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 1, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), __cmwSteps({ go: 1, now: true }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  const carried = [await heldAt(COPY_X, false, 'cov'), await heldAt(COPY_X + 1e-9, true, 'nocov'), await heldAt(COPY_X + 2e-9, false, 'edge', true)];
  await ev('GLR._lw.noCarryRf = false, GLR._lw.noClipCov = false, GLR._lw.clipShow = false, __cmwSteps({ go: 2, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  const still = await grab('rest'), c = carried[0] || {};
  const r = info[key] = Object.assign({ still, carry: c }, await ev(READ));
  ok(`${key}: control: the frames are carried ones, drawn by cover, with copies fading in (their depth pass drawn, the least alpha between 0 and 1)`, still && carried.every(Boolean) && c.clipCover === true && c.copyDepth === 'landCarryZ' && c.copyAlpha > 0 && c.copyAlpha < 1, carried);
  ok(`${key}: a translucent copy keeps its alpha: away from the box's sides the frame by cover is the frame without, to the byte`, r.edge > 0 && r.inner > 0 && r.innerDiff === 0, r);
}
return { pass: fails.length === 0, fails, info };
