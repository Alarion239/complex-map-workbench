// The tone of a zoom glide's far copies (#3887). ∛z then sin at x = 1 + t (1 / t not a whole number: 1 / t = 2000, 1666.7, 1428.6 and
// 500 at the places below), a disc on plane 2, Inside, the colour alone, paths off, srcView s 240: each far member's copy is one tone (the
// Tiles' colour of z = y^3 at |z| about 1e12 changes by 6e-5 of the saw across a copy), but the Tiles' saw of ln |z| (DCOLOR's sawAA: xm
// about 56, its footprint 4.6e-6, at the width floor 1e-5) takes fract(x) first: unreduced it is a difference of two float32 numbers near 28,
// whose ulp is 1.9e-6, and draws stripes of steps of 0.19 of the saw, 7 to 11 levels of the lightness, a coarse grid several px wide at 1x. The far copies of the frame are
// found from the exact float64 members (the points of test/lib/glide_points.js's grade, |k| <= K_MAX, every COARSE px, a pixel taking
// the state of its four coarse corners where they agree): a sample's state is the list of the far members (copy k other than 0, branch)
// in the disc by more than MARGIN px, and it is not counted where a member of the near copy (k 0) or one with an edge within MARGIN px
// is, so two pixels with the same list lie in the same piece of the copies' overlaps, where the frame shows one tone. The pairs of
// horizontally adjacent pixels with the same list are counted (pairs), not the rows within JUMP_PX of Im w = 0 (the argument's own
// jump, half a pixel of which a row covers), and those whose luma (0.2126 R + 0.7152 G + 0.0722 B) differs by more than STEP_LEVELS
// (steps). The truth is flat to 0.01 level, and an 8-bit gradient steps by at most 1 level, so 2 levels is a step by construction.
// Each place (dpr, x) has its own bar, FAR_STEPS[dpr][x], the count on the fixed head, a ratchet: 0 at x 1.0005 and 1.002 and 108, 66
// at dpr 1 and 195, 132 at dpr 3 at x 1.0006 and 1.0007, which are #3893's isolated one-pixel specks along a diagonal below the near copy (about
// x 449 to 510, y 356 to 460 at dpr 1: a pixel of another colour in a flat one, the same with the unreduced sawAA; two pairs each). With the
// unreduced sawAA (the mutant) the places count 272, 9,121, 17,450 and 1,056 at dpr 1 and 672, 19,024, 38,354 and 3,872 at dpr 3 (each bar is under 3 % of it, far
// under half of it). llvmpipe (Vulkan 1.4.318, LLVM 20.1.2, 256 bits): the counts are the same every run; other renderers return
// noCheck with their name.
// - control: at least PAIRS_MIN pairs of far copies are counted (1,316 to 549,068 by place);
// - outside every member (by more than MARGIN px) every sample is the pane's background byte for byte (the frame's corner pixel, as
//   steps_glide_far_rounding_cmd.js's extra 0 holds it paper), judged on every renderer: the colour function runs only inside a copy, so
//   the pixels outside every copy are the background in any build, and this is that identity with the unreduced sawAA's frame.
// The page-side members (the complex helpers, the points and their disc rule) are test/lib/glide_points.js's grade, copied: that file and
// test/lib/band_truth.js each carry their own inside their page-side template, and no shared helper exists to take them from.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const FAR_X = [1.0005, 1.0006, 1.0007, 1.002], DPRS = [1, 3];
const JUMP_PX = 2, MARGIN = 3, COARSE = 4, K_MAX = 40, STEP_LEVELS = 2, PAIRS_MIN = 1000, WAIT = 120000;
const FAR_STEPS = { 1: { 1.0005: 0, 1.0006: 108, 1.0007: 66, 1.002: 0 }, 3: { 1.0005: 0, 1.0006: 195, 1.0007: 132, 1.002: 0 } };
const S = (type, params = {}) => ({ type, params, on: true });
const setDpr = (d) => send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 800, deviceScaleFactor: d, mobile: false });
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// (the far copies' pairs and steps of the kept frame tag, and the pixels outside every point that are not paper)
const measure = (tag) => ev(`(() => {
  const C = (re, im) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), ab = (z) => Math.hypot(z.re, z.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const sqrt = (z) => { const m = ab(z), r = Math.sqrt((m + z.re) / 2), i = Math.sqrt(Math.max(0, (m - z.re) / 2)); return C(r, z.im < 0 ? -i : i); };
  const log = (z) => C(Math.log(ab(z)), Math.atan2(z.im, z.re));
  const asin = (z) => { const l = log(add(mul(C(0, 1), z), sqrt(C(1 - z.re * z.re + z.im * z.im, -2 * z.re * z.im)))); return C(l.im, -l.re); };
  const sin = (z) => C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
  const cos = (z) => C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const n = 3, D = { c: [0.5, 0.3], r: 0.4 };
  const rec = __cmwSteps().glide, v = rec.view, t = rec.u, c = document.getElementById('canvasL'), W = c.width, H = c.height, dpr = W / rec.w;
  const d = window.__heldPx[${JSON.stringify(tag)}], mg = ${MARGIN} / v.s;
  const wOf = (X, Y) => C(v.cx + ((X + 0.5) / dpr - rec.w / 2) / v.s, v.cy - ((Y + 0.5) / dpr - rec.h / 2) / v.s);
  // (a sample's state: 'out' (no member within the margin of the disc), 'other' (one of the near copy, k 0, or one by an edge within the
  // margin), else the list of the members of the far copies (k:branch) in by more than the margin: two pixels with the same list lie
  // in the same piece of the copies' overlaps, where the frame shows one copy's tone)
  const state = (w) => {
    const a = asin(C(t * w.re, t * w.im)), ids = [];
    let near = false, edge = false;
    for (let k = -${K_MAX}; k <= ${K_MAX}; k++) for (const [bi, b] of [[0, a], [1, C(Math.PI - a.re, -a.im)]]) {
      const q = C((b.re + 2 * Math.PI * k) / t, b.im / t), tq = C(t * q.re, t * q.im), dw = ab(cos(tq));
      const m = Math.PI / n - Math.abs(Math.atan2(q.im, q.re));
      let e = ab(q) * Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, m))) * dw;
      const f = sin(q), df = ab(cos(q));
      e = Math.min(e, (D.r - Math.hypot(f.re - D.c[0], f.im - D.c[1])) * dw / Math.max(1e-300, df));
      if (e > mg) { if (k === 0) near = true; else ids.push(k + ':' + bi); } else if (e > -mg) edge = true;
    }
    return near || edge ? 'other' : ids.length ? ids.join(',') : 'out';
  };
  const CW = Math.ceil(W / ${COARSE}) + 1, CH = Math.ceil(H / ${COARSE}) + 1, st = new Array(CW * CH);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) st[j * CW + i] = state(wOf(Math.min(W - 1, i * ${COARSE}), Math.min(H - 1, j * ${COARSE})));
  const cls = (X, Y) => {
    const i = Math.floor(X / ${COARSE}), j = Math.floor(Y / ${COARSE}), s = [st[j * CW + i], st[j * CW + i + 1], st[(j + 1) * CW + i], st[(j + 1) * CW + i + 1]];
    return s.every((q) => q === s[0]) ? s[0] : 'other';
  };
  const lum = (X, Y) => { const k = 4 * (Y * W + X); return 0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]; };
  const yJ = (rec.h / 2 + v.cy * v.s) * dpr; let pairs = 0, steps = 0, notPaper = 0, outN = 0, jump = 0;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W - 1; X++) {
    const s = cls(X, Y);
    if (s === 'out') { outN++; const k = 4 * (Y * W + X); if (d[k] !== d[0] || d[k + 1] !== d[1] || d[k + 2] !== d[2]) notPaper++; }
    const far = s !== 'out' && s !== 'other' && cls(X + 1, Y) === s;
    if (far && Math.abs(Y + 0.5 - yJ) <= ${JUMP_PX}) jump++;
    else if (far) { pairs++; if (Math.abs(lum(X, Y) - lum(X + 1, Y)) > ${STEP_LEVELS}) steps++; }
  }
  return { path: rec.path, pairs, steps, outN, notPaper, jump };
})()`, 900000);
let judged = true;
await view(1200, 800, false, false);
try {
  for (const dpr of DPRS) {
    await setDpr(dpr);
    const shapes = [{ id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }];
    await openSteps(PORT, [S('root', { n: 3, cut: 180, k: 0 }), S('sin')], { shapes, srcView: { cx: 0, cy: 0, s: 240 } });
    await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'in', bare: true }); 1");
    if (dpr === DPRS[0]) {
      const renderer = String(await ev(`(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`));
      info.renderer = renderer; judged = !renderer || /llvmpipe/.test(renderer);
    }
    for (const x of FAR_X) {
      await hold(x); await grab('far');
      const name = `∛z then sin, Inside, dpr ${dpr}, x ${x}`, m = info[name] = await measure('far');
      ok(`${name}: the inverse pass`, m.path === 'inverse', m.path);
      ok(`${name}: every pixel outside every member is the background`, m.outN > 1000 && m.notPaper === 0, m);
      if (!judged) { noCheck.push(`${name}: not judged (${info.renderer})`); continue; }
      ok(`${name}: the far copies are in the frame (at least ${PAIRS_MIN} pairs)`, m.pairs >= PAIRS_MIN, m);
      ok(`${name}: at most ${FAR_STEPS[dpr][x]} of the ${m.pairs} pairs of far-copy pixels more than ${STEP_LEVELS} levels of luma apart`, m.steps <= FAR_STEPS[dpr][x], m);
    }
  }
} finally { await setDpr(1); }
return { pass: fails.length === 0, fails, noCheck, info };
