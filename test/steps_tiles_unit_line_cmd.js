// The colour's |w| = 1 line (the Tiles style's white line, ln |w| = 0) fades out where float32 cannot place it, instead of
// speckling (#2842). The default example (strip, exp, Möbius) on plane z at ×¼, Everywhere: past |Re z| ≈ 10 its colour
// w₂ = (e^z − 1)/(e^z + 1) lies within float32's rounding of ±1, so ln |w₂| is noise around 0, and the line came out as speckle
// over two bands at the strip's ends, different in every frame drawn. For the frame at rest on plane z and a glide frame held
// after its first animation frame (the glide clock at 1/60 s a frame, then FREEZE):
// - speckle: in each band (BANDS, fractions of the pane across) at most SPECKLE_MAX of the pixels differ by more than DIFF_TOL
//   in a channel from all four of their neighbours (a point apart from its surroundings; a line of one pixel is not);
// - rest against glide: in the bands the two frames differ at at most FRAC_MAX of their pixels (more than DIFF_TOL apart);
// - control: the middle of the pane (MID) differs at at most FRAC_MAX too, so the glide frame is the plane's picture there.
// And the line stays where float32 can still place it: cos z at ×200 about 0, a critical point of w on |w| = 1, whose line there is
// the diagonals Re z² = 0 with a footprint flr ≈ |z| px² that falls to 0 at the centre. At rest, along the diagonals from DIAG_FROM to
// DIAG_TO device pixels off the centre (flr about 1.5e-6 to 3e-6, a jitter under a third of a pixel), the line's pixels are LINE_MIN
// lighter on average than the pixels OFF px across from them.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const DIFF_TOL = 32, SPECKLE_MAX = 0.002, FRAC_MAX = 0.005, DIAG_FROM = 160, DIAG_TO = 330, OFF = 8, LINE_MIN = 15;
const BANDS = [['left', { x: [0.15, 0.3], y: [0, 1] }], ['right', { x: [0.7, 0.85], y: [0, 1] }]], MID = { x: [0.35, 0.65], y: [0, 1] };
const FRAME_MS = 1000 / 60, FREEZE = 1e-9;   // the glide's time a frame while it starts, and once held (ms)
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const DEF = { shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], srcView: { cx: 0, cy: 0, s: 13 }, sheets: false };
// the share of the window's pixels (win, fractions of the pane) more than DIFF_TOL from all four neighbours in a channel,
// read from the kept frame tag (held_frames.js's __heldPx)
const speckle = (tag, win) => ev(`(() => {
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, P = window.__heldPx[${JSON.stringify(tag)}];
  if (!P) return null;
  const x0 = Math.max(1, Math.floor(${win.x[0]} * W)), x1 = Math.min(W - 1, Math.ceil(${win.x[1]} * W)), y0 = Math.max(1, Math.floor(${win.y[0]} * H)), y1 = Math.min(H - 1, Math.ceil(${win.y[1]} * H));
  const far = (i, j) => Math.max(Math.abs(P[i] - P[j]), Math.abs(P[i + 1] - P[j + 1]), Math.abs(P[i + 2] - P[j + 2])) > ${DIFF_TOL};
  let n = 0, k = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * W + x); n++; if (far(i, i - 4) && far(i, i + 4) && far(i, i - 4 * W) && far(i, i + 4 * W)) k++; }
  return { n, frac: +(k / n).toFixed(4) };
})()`);
await view(1440, 900, false, false);
await loadView('steps', 'svunitline' + Date.now(), DEF);
await settled({ max: 30000, until: READY });
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
ok('the frame at rest is still', await grab('rest'), null);
// (started and held in one evaluation: the first animation frame of the glide draws, then the clock all but stops)
await ev(`(async () => { __cmwSteps({ clock: ${FRAME_MS}, go: 2 }); await new Promise((r) => requestAnimationFrame(() => r())); __cmwSteps({ clock: ${FREEZE} }); return 1; })()`);
await settled({ max: 60000 });
ok('the held glide frame is still', await grab('glide'), null);
info.glide = await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)');
for (const [side, win] of BANDS) {
  const r = info[side] = { rest: await speckle('rest', win), glide: await speckle('glide', win), cmp: await compare('glide', 'rest', win) };
  ok(`${side} band: the frame at rest has no speckle (at most ${SPECKLE_MAX} of its pixels)`, !!r.rest && r.rest.frac <= SPECKLE_MAX, r.rest);
  ok(`${side} band: the glide frame has no speckle (at most ${SPECKLE_MAX} of its pixels)`, !!r.glide && r.glide.frac <= SPECKLE_MAX, r.glide);
  ok(`${side} band: the glide frame is the frame at rest (at most ${FRAC_MAX} of its pixels apart)`, !!r.cmp && r.cmp.frac <= FRAC_MAX, r.cmp);
}
info.mid = await compare('glide', 'rest', MID);
ok(`control: the middle of the pane is the frame at rest's (at most ${FRAC_MAX} of its pixels apart)`, !!info.mid && info.mid.frac <= FRAC_MAX, info.mid);
await ev('__cmwSteps({ clock: 0, go: 0, now: true }); 1');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
// (cos z at ×200: the mean luminance on the diagonals' pixels less that OFF px across, over both diagonals' four arms)
const COS = { shapes: [], steps: [{ type: 'custom', params: { expr: '\\cos z', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 10400 }, sheets: false };
await loadView('steps', 'svunitcos' + Date.now(), COS);
await settled({ max: 30000, until: READY });
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
await settled({ max: 60000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
ok('cos z: the frame at rest is still', await grab('cos'), null);
info.cos = await ev(`(() => {
  const c = document.getElementById('canvasL'), W = c.width, H = c.height, P = window.__heldPx.cos;
  if (!P) return null;
  const L = (x, y) => { const i = 4 * (Math.round(y) * W + Math.round(x)); return 0.299 * P[i] + 0.587 * P[i + 1] + 0.114 * P[i + 2]; };
  const cx = W / 2, cy = H / 2;
  let on = 0, off = 0, n = 0;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (let t = ${DIAG_FROM}; t <= ${DIAG_TO}; t++) {
      const x = cx + sx * t, y = cy + sy * t;
      if (x < 0 || x >= W || y < ${OFF} || y >= H - ${OFF}) continue;
      on += L(x, y); off += (L(x, y - ${OFF}) + L(x, y + ${OFF})) / 2; n++;
    }
  }
  return { n, lift: n ? +((on - off) / n).toFixed(2) : null };
})()`);
ok(`cos z at ×200: the |w| = 1 line shows along the diagonals ${DIAG_FROM} to ${DIAG_TO} px off the centre (${LINE_MIN} lighter than ${OFF} px across)`, !!info.cos && info.cos.n > 0 && info.cos.lift >= LINE_MIN, info.cos);
return { pass: fails.length === 0, fails, info };
