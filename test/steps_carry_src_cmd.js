// The carried draws' source readback (GLR._srcRead, 05-frames-2d-draws.js) and the sheet key's switch curve (#3423):
// - #3423's scene: Γ(z)^6 coloured from w₁ (T 1), srcView cx -1 s 22.5, 1200 x 800, Everywhere; the glide from z to w₁
//   held at u = 0.12, 0.15 and 0.18 (path 'mesh', the fix-up done);
// - the readback: each covered pixel's source point sa, read back in float32 from the frame's own carried draws
//   (their $src variants), lands on the pixel: |H_u(sa) - w| <= 0.5 device px (H_u, the glide's CPU map) on at least
//   VAL_MIN of the band's covered pixels (the whole pane's share in info: past the band at u 0.18 the carried mesh's
//   own placement is coarser);
// - the switch curve: the pixels where the shown sheet changes (a neighbour's source more than SHEET_GAP away). On the
//   band (BAND, the stair of #3423 at u 0.15), at each such pixel the switch pixels ARM_R0 to ARM_R1 px away, split
//   into arms by direction (a gap over ARM_GAP deg); with two arms, the turning angle between them (the direction in,
//   to the pixel, against the direction out) is at most TURN_MAX deg. Pole terms cut off hard at 0 (max(0, t)) turn
//   the curve through corners at their rims and overlaps; the key's C¹ ramp (InvPatterns.keyRamp) keeps it smooth.
//   A pixel with three arms or more (a crossing: the real axis's tie line) is counted in info, not judged, and so is
//   one within ARM_R1 of the image of a branch point of H_u (a zero of H_u'), a genuine discontinuity: at u 0.12, on
//   the real axis, the source's own gradient there passes SHEET_GAP and the switch set is a patch.
// - the readback is the screen's last frame: before each read a frame no pane shows, the warm-up of the glide's step at
//   WARM_U (svMeshWarm, through __cmwMeshWarm), is drawn after it, and the rows above read the readback as it is then.
// ZSAVE=<dir>: each u's readback (sa, as float32 x, y per pixel; NaN uncovered) is written to <dir>/src_u<u>.bin, for a
// before/after comparison of the sheets chosen (the fix's off-band row).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const US = [0.12, 0.15, 0.18];
const VAL_MIN = 0.99;              // the share of covered pixels whose source lands within 0.5 px
const SHEET_GAP = 0.5;             // plane units: two neighbours' sources farther apart lie on two sheets
const BAND = [170, 180, 330, 340]; // x0, y0, x1, y1 (device px of the left pane)
const ARM_R0 = 5, ARM_R1 = 8, ARM_GAP = 60, TURN_MAX = 30;   // (arms 5 to 8 px: the turn between the curve's 8 px
// before a pixel and its 8 px after; at 3 to 5 px a smooth curve's own pixel steps read up to 36 deg)
// the branch points' search (the zeros of H_u'): Newton from a grid of BR_N[0] x BR_N[1] cells over the pane's source
// window widened by BR_PAD of its size on each side, at most BR_ITERS steps, central differences BR_DIFF (1 + |z|)
// wide, stopped once a step is under BR_TOL (1 + |z|)
const BR_N = [40, 30], BR_PAD = 0.125, BR_ITERS = 60, BR_DIFF = 1e-4, BR_TOL = 1e-10;
const WARM_U = 0.5;               // the place of the warm-up frame drawn after each readback
const V0 = { cx: -1, cy: 0, s: 22.5 };
await view(1200, 800, false, false);
await loadView('steps', 'csrc' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: V0,
  steps: [{ type: 'custom', params: { expr: '\\Gamma(z)^{6}' }, on: true }], sv: { at: 0, T: 1 } });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })()` });
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
  await ev('await new Promise((r) => setTimeout(r, 1500)), 1');
};
for (const u of US) {
  // (the readback of a frame at u: armed, the thread moved off and back so the frame is drawn again; until its $src
  // variants have linked, again)
  await hold(u);
  let st = null;
  for (let tries = 0; tries < 6; tries++) {
    await ev('GLR._srcRead = { on: true, clear: true, miss: 0 }; 1');
    await hold(u + 1e-4); await ev('GLR._srcRead.miss = 0; 1'); await hold(u);
    st = await ev('(() => { const s = GLR._srcRead; return { miss: s.miss, W: s.W, H: s.H, draws: (s.draws || []).length, has: !!s.f }; })()');
    if (st.has && !st.miss && st.draws) break;
  }
  const tag = `u ${u}`;
  if (!ok(`${tag}: the readback was taken`, st && st.has && !st.miss, st)) { await ev('GLR._srcRead.on = false; 1'); continue; }
  const warm = await ev(`__cmwMeshWarm(__cmwSteps().glide.b, ${WARM_U})`);
  ok(`${tag}: a warm-up frame no pane shows (u ${WARM_U}) was drawn after the readback`, warm === 'drawn', warm);
  const r = await ev(`(() => {
    const s = GLR._srcRead, g = __cmwSteps().glide, Hf = g.H, v = g.view, W = s.W, Ht = s.H, f = s.f, dpr = W / g.w;
    // (sa per pixel, row 0 the top; NaN where no carried draw covers it)
    const X = new Float32Array(W * Ht).fill(NaN), Y = new Float32Array(W * Ht).fill(NaN);
    const [x0, y0, x1, y1] = ${JSON.stringify(BAND)};
    let cov = 0, near = 0, bcov = 0, bnear = 0;
    for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
      const j = 4 * ((Ht - 1 - y) * W + x); if (!(f[j + 3] >= 1)) continue;
      const k = y * W + x; X[k] = f[j]; Y[k] = f[j + 1]; cov++;
      const h = Hf({ re: f[j], im: f[j + 1] }), w = { re: v.cx + ((x + 0.5) / dpr - g.w / 2) / v.s, im: v.cy - ((y + 0.5) / dpr - g.h / 2) / v.s };
      const on = !!h && Math.hypot(h.re - w.re, h.im - w.im) * v.s * dpr <= 0.5, inB = x >= x0 && x < x1 && y >= y0 && y < y1;
      if (on) near++;
      if (inB) { bcov++; if (on) bnear++; }
    }
    window.__csrc = { X, Y, W, Ht };
    // (the switch pixels: a pixel whose right or lower neighbour shows another sheet, both of them)
    const sw = new Uint8Array(W * Ht), two = (a, b) => Math.hypot(X[a] - X[b], Y[a] - Y[b]) > ${SHEET_GAP};
    for (let y = 0; y < Ht - 1; y++) for (let x = 0; x < W - 1; x++) {
      const k = y * W + x; if (X[k] !== X[k]) continue;
      for (const n of [k + 1, k + W]) if (X[n] === X[n] && two(k, n)) { sw[k] = 1; sw[n] = 1; }
    }
    // (the branch points' images: the zeros of H_u' (Newton on H_u's central differences from a grid over the source
    // plane), each carried by H_u to device px; a switch pixel within ARM_R1 of one is left out. Γ⁶'s inverse is a
    // NEWT op, which names no branch point to Inverse.singular, so they are found here)
    const C2 = (re, im) => ({ re, im }), sub = (p, q) => C2(p.re - q.re, p.im - q.im), ab = (p) => Math.hypot(p.re, p.im);
    const dH = (z, e) => { const p = Hf(C2(z.re + e, z.im)), m = Hf(C2(z.re - e, z.im)); return p && m ? C2((p.re - m.re) / (2 * e), (p.im - m.im) / (2 * e)) : null; };
    const bimg = [], [nx, ny] = ${JSON.stringify(BR_N)}, hw = g.w / 2 / v.s * (1 + 2 * ${BR_PAD}), hh = g.h / 2 / v.s * (1 + 2 * ${BR_PAD});
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      let z = C2(v.cx - hw + 2 * hw * i / nx, v.cy - hh + 2 * hh * j / ny), conv = false;
      for (let it = 0; it < ${BR_ITERS} && !conv; it++) {
        const e = ${BR_DIFF} * (1 + ab(z)), f = dH(z, e), fp = dH(C2(z.re + e, z.im), e), fm = dH(C2(z.re - e, z.im), e);
        if (!f || !fp || !fm) break;
        const f2 = C2((fp.re - fm.re) / (2 * e), (fp.im - fm.im) / (2 * e)), q = f2.re * f2.re + f2.im * f2.im;
        if (!q) break;
        let st = C2((f.re * f2.re + f.im * f2.im) / q, (f.im * f2.re - f.re * f2.im) / q);
        if (ab(st) > 2) st = C2(st.re * 2 / ab(st), st.im * 2 / ab(st));
        z = sub(z, st); conv = ab(st) < ${BR_TOL} * (1 + ab(z));
      }
      const w = conv && Hf(z);
      if (w && isFinite(w.re)) bimg.push([((w.re - v.cx) * v.s + g.w / 2) * dpr, ((v.cy - w.im) * v.s + g.h / 2) * dpr]);
    }
    const nearB = (x, y) => bimg.some(([bx, by]) => Math.hypot(x + 0.5 - bx, y + 0.5 - by) <= ${ARM_R1});
    let n = 0, judged = 0, cross = 0, branch = 0, max = 0, at = null, over = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      if (!sw[y * W + x]) continue;
      n++;
      if (nearB(x, y)) { branch++; continue; }
      const a = [];
      for (let dy = -${ARM_R1}; dy <= ${ARM_R1}; dy++) for (let dx = -${ARM_R1}; dx <= ${ARM_R1}; dx++) {
        const d = Math.hypot(dx, dy), xx = x + dx, yy = y + dy;
        if (d < ${ARM_R0} || d > ${ARM_R1} || xx < 0 || yy < 0 || xx >= W || yy >= Ht || !sw[yy * W + xx]) continue;
        a.push([Math.atan2(dy, dx), dx, dy]);
      }
      if (a.length < 2) continue;
      a.sort((p, q) => p[0] - q[0]);
      // (arms: runs of directions with no gap over ARM_GAP, the last run joined to the first across +-180)
      const arms = [[a[0]]];
      for (let i = 1; i < a.length; i++) { if ((a[i][0] - a[i - 1][0]) * 180 / Math.PI > ${ARM_GAP}) arms.push([]); arms[arms.length - 1].push(a[i]); }
      if (arms.length > 1 && (a[0][0] + 2 * Math.PI - a[a.length - 1][0]) * 180 / Math.PI <= ${ARM_GAP}) arms[0] = arms.pop().concat(arms[0]);
      if (arms.length !== 2) { if (arms.length > 2) cross++; continue; }
      judged++;
      const c = arms.map((m) => [m.reduce((s, p) => s + p[1], 0) / m.length, m.reduce((s, p) => s + p[2], 0) / m.length]);
      // (in: from arm 0 to the pixel, -c0; out: from the pixel to arm 1, c1)
      const t = Math.abs(Math.atan2(-c[0][0] * c[1][1] + c[0][1] * c[1][0], -c[0][0] * c[1][0] - c[0][1] * c[1][1])) * 180 / Math.PI;
      if (t > ${TURN_MAX}) over++;
      if (t > max) { max = t; at = [x, y]; }
    }
    return { cov, val: +(near / Math.max(1, cov)).toFixed(5), valBand: +(bnear / Math.max(1, bcov)).toFixed(5), sw: n, judged, cross, branch, bimg: bimg.length, bpx: [...new Set(bimg.filter(([bx, by]) => bx >= 0 && by >= 0 && bx < W && by < Ht).map(([bx, by]) => bx.toFixed(1) + ',' + by.toFixed(1)))], over, maxTurn: +max.toFixed(1), at };
  })()`, 600000);
  info[tag] = r;
  ok(`${tag}: on the band the readback's sources land on their pixels (|H_u(sa) - w| <= 0.5 px on >= ${VAL_MIN})`, r.cov > 100000 && r.valBand >= VAL_MIN, r);
  ok(`${tag}: the switch curve on the band turns at most ${TURN_MAX} deg between its ${ARM_R1} px before a pixel and after it`, r.judged > 50 && r.maxTurn <= TURN_MAX, r);
  if (process.env.ZSAVE) {
    const b64 = await ev(`(() => { const { X, Y, W, Ht } = window.__csrc, o = new Float32Array(2 * W * Ht); for (let k = 0; k < W * Ht; k++) { o[2 * k] = X[k]; o[2 * k + 1] = Y[k]; } const u8 = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); })()`, 120000);
    fs.writeFileSync(path.join(process.env.ZSAVE, `src_u${u}.bin`), Buffer.from(b64, 'base64'));
  }
  await ev('GLR._srcRead.on = false; 1');
}
return { pass: fails.length === 0, fails, info };
