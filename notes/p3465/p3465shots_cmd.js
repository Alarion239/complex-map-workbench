// probe (#3465, not for merge): edge zoom pictures, rest / without cover / by cover, at ×1 and ×¼ and ×1 grazing
const OUT = '/tmp/claude-0/-home-user-complex-map-workbench/d6bcf6dd-6d2b-5e43-874a-e29c62e2dd64/scratchpad/shots3465';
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
// still
const heldAt = async (x, noClipCov, tag, clipShow = false) => {
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true, noClipCov: ${noClipCov}, clipShow: ${clipShow} }), __cmwSteps({ x: ${x} }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${x}) < 1e-12 && ${UNHELD} && ${DRAWN}` });
  const still = await grab(tag);
  return still ? await ev('(() => { const c = __cmwLandCarry(); return c && { stencil: c.stencil, clipCover: c.clipCover, copies: c.copies, copyAlpha: c.copyAlpha, copyDepth: c.copyDepth }; })()') : null;
};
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
const PICK = (tag) => `(() => { const K = window.__heldPx, cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, E = K.edge;
  let best = null, bn = -1; const B = 48;
  for (let y = B; y < H - B; y += 8) for (let x = B; x < W - B; x += 8) { let n = 0; for (let dy = -B; dy < B; dy += 4) for (let dx = -B; dx < B; dx += 4) { const i = 4 * ((y + dy) * W + x + dx); if (E[i] - E[i + 1] > 24 && E[i + 2] - E[i + 1] > 24) n++; } if (n > bn) { bn = n; best = [x, y]; } }
  const [cx, cy] = best, w = 96, h = 64, Z = 5, pad = 8, lab = 22;
  const out = document.createElement('canvas'); out.width = 3 * w * Z + 4 * pad; out.height = h * Z + 2 * pad + lab; const g = out.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, out.width, out.height); g.imageSmoothingEnabled = false;
  const tags = [['rest', 'at rest'], ['nocov', 'moving, today (discard)'], ['cov', 'moving, by cover (this PR)']];
  tags.forEach(([t, name], k) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const d = c.getContext('2d'); const im = d.createImageData(w, h); const S = K[t];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = 4 * ((cy - h / 2 + y) * W + cx - w / 2 + x), j = 4 * (y * w + x); for (let q = 0; q < 4; q++) im.data[j + q] = S[i + q]; }
    d.putImageData(im, 0, 0); const ox = pad + k * (w * Z + pad); g.drawImage(c, 0, 0, w, h, ox, pad + lab, w * Z, h * Z);
    g.fillStyle = '#000'; g.font = '16px sans-serif'; g.fillText(name, ox, pad + 15); });
  return { at: [cx, cy], url: out.toDataURL('image/png') }; })()`;
const res = {};
for (const [tag, s, pitch] of [['x1', 52, null], ['xq', 13, null], ['x1 grazing', 52, -8 * DEG]]) {
  await open(1, s, pitch);
  await heldAt(X, false, 'cov'); await heldAt(X + 1e-9, true, 'nocov'); await heldAt(X + 2e-9, false, 'edge', true);
  await ev('GLR._lw.noCarryRf = false, GLR._lw.noClipCov = false, GLR._lw.clipShow = false, __cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await grab('rest');
  const r = await ev(PICK(tag));
  fs.writeFileSync(path.join(OUT, 'edge_' + tag.replace(' ', '_') + '.png'), Buffer.from(r.url.split(',')[1], 'base64'));
  res[tag] = r.at;
}
return { pass: true, fails: [], info: res };
