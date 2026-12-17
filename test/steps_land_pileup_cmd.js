// The carried Landscape's box with its edges trimmed where their image lies under a pixel (#3482, svLandTrim): the box
// keeps its N x N grid and its extent, a trimmed side's first column (row) a skirt over the band, so the cells that piled
// up on one spot draw the visible box. The trim off (__cmwLandTrim(true)) is the box as it was, the control.
// - A: the default page (exp, then Möbius 1, -1, 1, 1, with its shapes), Landscape, Everywhere, 1440 x 900, s 13, the glide
//   z -> w₁ parked at x 0.99997 without the carried refinement (GLR._lw.noCarryRf), #3458's scene:
//   (i) red first: with the trim off, the box's cells under a pixel's area (__cmwLandSubPx) in the pane's column
//       x 429-435 (exp's seam on w₁'s negative real axis, where the columns with Re z << 0 land) are over PILE_OFF (30,856
//       on c2133de4f); with it on, the left side is trimmed and the column holds at most SUB_ON such cells and SPOT_ON
//       whose corners all lie within half a pixel. These two are ratchets, the measured counts rounded up (7,011 and
//       4,016): the trim stops where the band's heights spread past TRIM_PX, so the cells left there are each under a
//       pixel while their band is not. The target is no spot cells but one skirt column's (at most 255);
//   (ii) the frame against w₁ at rest is no further than with the trim off (its pixels more than DIFF_TOL apart), parked
//        unrefined and refined; and w₁ at rest is the same with the trim on and off (a frame at rest carries nothing);
//   (iii) the carried surface covers no less of the block (__cmwLandCover: its bare points);
//   (iv) an orbit of ORBIT frames keeps the trim and the box's places and heights (GLR.landCarryBits) bit for bit: the
//        trim's scale is the camera's fitted distance, not its turn;
// - B: Γ at s 15 and s 60 (its poles at 0, -1, -2, ... in the box), parked at x 0.9: no trimmed band holds a pole of Γ or
//   reaches a patch of the carry, and with the trim off the patches are the same and the cover no larger;
// - C: z³ parked at x 0.5, and the log of an annulus at x 0.9: no trim, the frame byte-identical to the trim off.
// The trim's ms a frame is in info. A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { UNHELD, grab, compare, DIFF_TOL } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 120000, ORBIT = 30;
const RF_WAIT = 700;   // (ms: past the still wait, CARRY_STILL_MS's 350, so a still frame's refinement has begun)
const PILE_OFF = 25000, SUB_ON = 8000, SPOT_ON = 4500;   // (A (i): SUB_ON and SPOT_ON are ratchets, the target 0 and 255)
const COL = { x0: 429, x1: 435 };
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const DEFAULT = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const GAMMA = [{ type: 'gamma', params: {}, on: true }];
// the chain opened in the steps view on the Landscape, Everywhere, at rest on plane z
const open = async (tag, steps, s, shapes = []) => {
  await loadView('steps', tag + Date.now(), { v5: true, v6: true, alpha: 0.85, shapes, steps, srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwLandTrim(false), __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${UNHELD} && ${DRAWN}` });
};
// the thread parked at x without the carried refinement, the trim off, drawn
const park = async (x) => {
  await ev(`GLR._lw = { noCarryRf: true }, __cmwLandTrim(true), __cmwSteps({ x: ${x} }), 1`);
  return settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && ${DRAWN}` });
};
// the same place drawn again with the trim on (or off): the carry's patches follow their poles from themselves, so the
// two frames differ by the trim alone
const trimSet = async (off) => {
  await ev(`__cmwLandTrim(${off}), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))`);
  return settled({ max: WAIT, until: `${UNHELD} && ${DRAWN} && __cmwLandTrim().off === ${off}` });
};
const carried = () => ev('(() => { const c = __cmwLandCarry(); return c ? { s: c.s, u: c.u, src: c.src, cells: c.cells, trim: c.trim || null, polar: (c.polar || []).map((p) => p.slice(0, 4)) } : null; })()');
const bare = async () => { const r = await ev('__cmwLandCover()'); return r ? r.bare : null; };
// a hash of the box's places and heights, the carried heights pass's output (GLR.landCarryBits)
const boxHash = () => ev(`(() => { const b = GLR.landCarryBits(0, 0), h = b && b.box && b.box.h; if (!h) return null; const u = new Uint32Array(h.buffer, h.byteOffset, h.length); let x = 2166136261; for (let i = 0; i < u.length; i++) x = Math.imul(x ^ u[i], 16777619); return (x >>> 0).toString(16); })()`);
// the lattice place's point of plane z: x (or y) of the trimmed box's column (row) i, as CARRY_ZIN's carryLat places it
const latOf = (i, lo, hi, M) => { const a = Math.max(lo, 1), b = M - Math.max(hi, 1); return i <= 1 ? i * a : i >= M - 1 ? b + (i - M + 1) * (M - b) : a + (i - 1) * (b - a) / (M - 2); };
// each trimmed band as a rectangle of plane z: [x0, x1, y0, y1]
const bands = (c) => {
  const s = c.src, k = c.trim || [0, 0, 0, 0], M = c.cells - 1, dx = (s.x1 - s.x0) / M, dy = (s.y1 - s.y0) / M, out = [];
  if (k[0]) out.push([s.x0, s.x0 + k[0] * dx, s.y0, s.y1]);
  if (k[1]) out.push([s.x1 - k[1] * dx, s.x1, s.y0, s.y1]);
  if (k[2]) out.push([s.x0, s.x1, s.y0, s.y0 + k[2] * dy]);
  if (k[3]) out.push([s.x0, s.x1, s.y1 - k[3] * dy, s.y1]);
  return out;
};
await view(1440, 900, false, false);
info.drawnBy = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);

// ---- A: the default page at s 13
{
  await open('pileA', DEFAULT, 13, SHAPES);
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${UNHELD} && ${DRAWN}` });
  await grab('rest');
  const r = info.A = {};
  await park(0.99997);
  r.off = { carry: await carried(), col: await ev(`__cmwLandSubPx(${JSON.stringify(COL)})`), bare: await bare() };
  await grab('off');
  await trimSet(false);
  r.on = { carry: await carried(), col: await ev(`__cmwLandSubPx(${JSON.stringify(COL)})`), bare: await bare(), trim: await ev('__cmwLandTrim()') };
  await grab('on');
  const offC = r.off.col && r.off.col.col, onC = r.on.col && r.on.col.col;
  ok(`A (i): with the trim off, the column x ${COL.x0}-${COL.x1} holds over ${PILE_OFF} of the box's cells under a pixel (the pile-up)`, !!offC && !r.off.carry.trim && offC.sub > PILE_OFF, r.off);
  ok(`A (i): with it on, the left side is trimmed and the column holds at most ${SUB_ON} cells under a pixel and ${SPOT_ON} on one spot`,
    !!onC && !!r.on.carry.trim && r.on.carry.trim[0] > 0 && onC.sub <= SUB_ON && onC.spot <= SPOT_ON, r.on);
  r.vsRest = { off: await compare('off', 'rest'), on: await compare('on', 'rest') };
  ok(`A (ii): the frame against w₁ at rest no further than with the trim off (pixels over ${DIFF_TOL} apart)`, !!r.vsRest.on && !!r.vsRest.off && r.vsRest.on.frac <= r.vsRest.off.frac, r.vsRest);
  // (ii) refined: the same place, its still frame refined (no noCarryRf), the trim on and off
  await ev(`GLR._lw = {}, __cmwSteps({ x: 0.99997 + 1e-9 }), 1`);
  await ev(`new Promise((r) => setTimeout(() => r(1), ${RF_WAIT}))`);
  await settled({ max: WAIT, until: `${UNHELD} && ${DRAWN} && !__cmwLandRf().pending` });
  await grab('rfOn');
  await trimSet(true);
  await ev(`new Promise((r) => setTimeout(() => r(1), ${RF_WAIT}))`);
  await settled({ max: WAIT, until: `${UNHELD} && ${DRAWN} && !__cmwLandRf().pending` });
  await grab('rfOff');
  r.vsRestRf = { off: await compare('rfOff', 'rest'), on: await compare('rfOn', 'rest') };
  ok('A (ii): refined, the frame against w₁ at rest no further than with the trim off', !!r.vsRestRf.on && !!r.vsRestRf.off && r.vsRestRf.on.frac <= r.vsRestRf.off.frac, r.vsRestRf);
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${UNHELD} && ${DRAWN}` });
  await grab('restOff');
  r.restSame = await compare('restOff', 'rest');
  ok('A (ii): w₁ at rest is the same with the trim on and off', !!r.restSame && r.restSame.frac === 0 && r.restSame.max === 0, r.restSame);
  await trimSet(false);
  await ev(`GLR._lw = { noCarryRf: true }, __cmwSteps({ x: 0.99997 }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - 0.99997) < 1e-9 && ${UNHELD} && ${DRAWN}` });
  ok('A (iii): the carried surface covers no less of the block', r.on.bare != null && r.off.bare != null && r.on.bare <= r.off.bare, { on: r.on.bare, off: r.off.bare });
  // (iv) the orbit: the camera turned a step a frame, each frame drawn
  const cam0 = await ev("__cmwCam('L')"), seen = [];
  for (let i = 1; i <= ORBIT; i++) {
    await ev(`__cmwCam('L', { yaw: ${cam0.yaw} + ${i} * 0.01 }), 1`);
    await settled({ max: WAIT, until: `${UNHELD} && ${DRAWN}` });
    seen.push({ k: JSON.stringify((await ev('__cmwLandTrim()')).k), h: await boxHash() });
  }
  await ev(`__cmwCam('L', { yaw: ${cam0.yaw} }), 1`);
  r.orbit = { frames: seen.length, ks: [...new Set(seen.map((q) => q.k))], hashes: [...new Set(seen.map((q) => q.h))] };
  ok(`A (iv): an orbit of ${ORBIT} frames keeps the trim and the box's places and heights bit for bit`, seen.length === ORBIT && r.orbit.ks.length === 1 && r.orbit.hashes.length === 1 && !!seen[0].h, r.orbit);
}

// ---- B: Γ at s 15 and s 60
for (const s of [15, 60]) {
  await open(`pileG${s}`, GAMMA, s);
  const r = info[`gamma s${s}`] = {};
  await park(0.9);
  r.off = { carry: await carried(), bare: await bare() };
  await trimSet(false);
  r.on = { carry: await carried(), bare: await bare(), trim: await ev('__cmwLandTrim()') };
  const c = r.on.carry, B = c ? bands(c) : [];
  const poles = [];
  for (let n = 0; c && -n >= c.src.x0; n++) poles.push(-n);
  const holds = B.filter((b) => poles.some((p) => p >= b[0] && p <= b[1] && b[2] <= 0 && b[3] >= 0) || c.polar.some((p) => p[0] + p[3] >= b[0] && p[0] - p[3] <= b[1] && p[1] + p[3] >= b[2] && p[1] - p[3] <= b[3]));
  r.bands = B;
  ok(`B, Γ at s ${s}: no trimmed band holds a pole of Γ or reaches a patch of the carry`, !!c && holds.length === 0, { bands: B, holds, trim: c && c.trim });
  // (the patches as the trim off's: the same place, its poles followed from themselves)
  const same = !!r.off.carry && r.off.carry.polar.length === c.polar.length && c.polar.every((p, i) => p.every((v, m) => Math.abs(v - r.off.carry.polar[i][m]) <= 1e-9 * Math.max(1, Math.abs(v))));
  ok(`B, Γ at s ${s}: the patches are the trim off's, and the cover no larger`, same && r.on.bare != null && r.on.bare <= r.off.bare, { on: r.on.bare, off: r.off.bare, polar: c && c.polar, offPolar: r.off.carry && r.off.carry.polar });
}

// ---- C: z³ and the log of an annulus: no trim, the frame as the trim off's
for (const [tag, steps, shapes, x] of [
  ['z³', [{ type: 'pown', params: { n: 3 }, on: true }], [], 0.5],
  ['log annulus', [{ type: 'log', params: { cut: 180, k: 0 }, on: true }], [{ id: 'a1', kind: 'annulus', c: [0, 0], r: 1, r2: 3, visible: true }], 0.9],
]) {
  await open(`pileC${tag.length}`, steps, 90, shapes);
  const r = info[tag] = {};
  await park(x);
  await grab(`${tag}off`);
  await trimSet(false);
  await grab(`${tag}on`);
  r.carry = await carried();
  r.cmp = await compare(`${tag}on`, `${tag}off`);
  ok(`C, ${tag}: no trim, and the frame is the trim off's`, !!r.carry && !r.carry.trim && !!r.cmp && r.cmp.frac === 0, r);
}
info.logs = (await logs()).filter((l) => /error|exception/i.test(l.t) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', info.logs.length === 0, info.logs);
return { pass: fails.length === 0, fails, info };
