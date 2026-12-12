// The second glide after a root, Everywhere (#3192, #3232): the whole plane through z^(1/n)'s branches tiles the plane in n
// sectors, one copy of the chain each; every copy walks the second step's whole member line (InvPatterns.sectorRange),
// which the power prefix's stop ends, and keeps its own sector's share of each layer (sectorShare), so the copies add up
// to the picture over all of them; the inverse pass draws the glide.
// Each chain of CHAINS (its root's cut 180°, branch 0; ∛z then sin: two copies' sectors have a side along sin's real
// step; √z then tan: tan's poles are the key's singular points), colour on the image (T 2), opacity 1, paths off,
// srcView s 60:
// - held at each x of HELD_X on the second glide (u = x - 1): the frame is the inverse pass's, and it is the exact picture
//   over every copy (copyJudge, every step px of the chain's): against w1's parked frame (at rest on w1 every copy is
//   drawn and a pixel y shows its colour whatever the branch), each pixel's points y the second step's homotopy members
//   over it (its ops' pre, families over +-COPY_M members, no branch), the front one by the glide's sheet key of
//   z = y^n, its colour P's at y (bilinear): at least JUDGE_N compared (a front off P's canvas is none; a pixel next to a
//   colour line of either frame is left out) and at most the share JUDGE_OVER over JUDGE_TOL;
// - ∛z then exp at x 1.5 (u 0.5): within DISC px of the glide's log pole w = u - 1/u (where e^(u z) - 1 is -1), where a
//   walk may reach its budget and keep the best member found so far, no pixel is the paper;
// - the copies meet as at rest (each chain at srcView s of COPY_SCALES, its rows by COPY_ROWS): the first frame off w1
//   (x 1 + U0) against w1's frame at rest, half by half (left and right of the pane's centre): at most the share
//   JUMP_MAX of each half more than JUMP levels apart in a channel (near u = 0 the glide's map is near the identity, so
//   the root's other copies keep their place); and mid-glide (x 1.5), along the image of the root's cut on both of its
//   sides (H_u at z = -rho ± i 0, the seam where the principal copy meets the next), at most the share BREAK_MAX of the
//   rows (a pixel OFF px either side along the normal, none within FAR px of H_u(0)) whose two sides are more than BREAK
//   levels apart in a channel (the colour is continuous across the seam; the pattern's own lines across it break a few);
// - √z then tan near arrival (srcView s 15 and 30, where the far field is every member beside a pole of tan's lattice):
//   at x 1.99, 1.995 and 1.999 the frame (the inverse pass's) is off w2's rest frame (w2's own colour, no walk) by at most
//   the carried meshes' share plus a margin, and by no more than at the x before; the copies' prepared keys hold no
//   singular point (__cmwGlideSing); at x 1.99 and 1.995 the frame is the exact picture over every copy (copyJudge,
//   each front's colour w2's rest frame's at the step's value there, which shows each value in its own colour; info:
//   the exact picture's own share off w2's rest, the homotopy's residual);
// - kept: z^(2/3) then exp (a power not 1/n, which sectorSpec refuses) still draws the carried meshes, with inverse.js's
//   reason.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75], DISC = 3;
const COPY_SCALES = [60, 240], U0 = 0.015, JUMP = 24, JUMP_MAX = 0.15, BREAK = 40, BREAK_MAX = 0.1;
const OFF = 3, FAR = 12, RHO = [1e-3, 1e4], N_RHO = 3000, COPY_M = 60, JUDGE_N = 1000, JUDGE_OVER = 0.002, JUDGE_TOL = 6;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n, k = 0) => S('root', { n, cut: 180, k });
const CHAINS = [['∛z then exp', [ROOT(3), S('exp')], 4], ['√z then sin', [ROOT(2), S('sin')], 6],
  ['∛z then sin', [ROOT(3), S('sin')], 6], ['√z then tan', [ROOT(2), S('tan')], 4]];
// (the copies' rows of each chain: the scales of its jump row, and whether it has the seam row. ∛z then exp: the jump at
// s 240 alone (at s 60 the frame off w1 differs from w1's rest by half its pixels with the carried meshes too); its seams
// break no more with one copy over another than at rest, so no seam row. √z then sin: both)
const COPY_ROWS = { '∛z then exp': { jump: [240], seam: false }, '√z then sin': { jump: [60, 240], seam: true },
  '∛z then sin': { jump: [60, 240], seam: true }, '√z then tan': { jump: [60, 240], seam: true } };
const REASON = 'unbounded shape through a non-affine prefix';
// (√z then tan near arrival at each srcView s of ARRIVE_SCALES: its frames at ARRIVE_X against w2's at rest, each gated
// at the share the carried meshes leave there, ARRIVE_BASE (#3209's head, lavapipe), plus ARRIVE_MARGIN; x 1.95 and the
// change from frame to frame over SWAP_X are info)
const ARRIVE_SCALES = [15, 30], ARRIVE_X = [1.99, 1.995, 1.999], SWAP_X = [1.8, 1.85, 1.9, 1.95], ARRIVE = 40;
const ARRIVE_MARGIN = 0.05, JUDGE_ARRIVE_X = [1.99, 1.995];
const ARRIVE_BASE = { 15: { 1.99: 0.35, 1.995: 0.27, 1.999: 0.07 }, 30: { 1.99: 0.28, 1.995: 0.21, 1.999: 0.07 } };
await view(1200, 800, false, false);
// (a fresh page of the chain steps, then the steps view Everywhere on the plane, colour on the image)
const open = async (steps) => {
  const extra = { lines: true, unit: true, snap: true, outline: true, sheets: false, targets: [] };
  Object.assign(extra, { srcView: { cx: 0, cy: 0, s: 60 } });
  await openSteps(PORT, steps, extra);
  const up = await settled({ max: 60000, until: 'typeof __cmwSvX === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  const go0 = `__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: ${steps.length} })`;
  need(await ev(`(__cmwSet('paths', false), ${go0}, 1)`), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
};
const rec = `(() => { const g = __cmwSteps().glide;
  return g && { b: g.b, u: g.u, path: g.path, reason: g.reason, sheets: g.sheets }; })()`;
// (the pixels of the kept frame tag within DISC px of w, read through the record the frame was kept with, and how many of
// them are the paper, the plane's own colour)
const paperNear = (tag, w) => ev(`(() => {
  const g = window.__heldAt[${JSON.stringify(tag)}].g, d = window.__heldPx[${JSON.stringify(tag)}], v = g.view;
  const c = document.getElementById('canvasL'), W = c.width, k = W / g.w;
  const ph = (__cmwLook('__svAll', 'L') || {}).plane || '#fcfdfd', pp = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
  const x = ((${w.re} - v.cx) * v.s + g.w / 2) * k, y = (g.h / 2 - (${w.im} - v.cy) * v.s) * k, r = ${DISC} * k;
  let n = 0, paper = 0;
  for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
    if (Math.hypot(i - x, j - y) > r) continue;
    const q = 4 * (j * W + i);
    n++;
    if (Math.max(Math.abs(d[q] - pp[0]), Math.abs(d[q + 1] - pp[1]), Math.abs(d[q + 2] - pp[2])) <= 3) paper++;
  }
  return { n, paper, paperColour: ph };
})()`);

// (the frame tag against every copy, the header's copyJudge: P the kept frame base at rest on w1, the chain's root of
// degree n, step px apart)
const copyJudge = (base, tag, n, step, st2, rest = null) => ev(`(() => {
  const K = window.__heldPx, P = K[${JSON.stringify(base)}], F = K[${JSON.stringify(tag)}], A = window.__heldAt;
  // (rest: w2's kept frame at rest, which shows each value v in v's own colour; the exact colour of a front y is then
  // that frame's at v = the step's value at y, not w1's at y, whose tiles crowd into colour lines beside a pole of it)
  const R = ${rest ? `K[${JSON.stringify(rest)}]` : 'null'}, rv = R ? A[${JSON.stringify(rest)}].v : null;
  const g = A[${JSON.stringify(tag)}].g, v = g.view, pv = A[${JSON.stringify(base)}].v, c = document.getElementById('canvasL');
  if (!g || !g.key) return { n: 0, nokey: true, pass: false };
  const W = c.width, Ht = c.height, dpr = W / g.w, C = (re, im) => ({ re, im });
  const st2 = ${JSON.stringify(st2)};
  const full = Object.assign({}, st2, { params: Object.assign(Funcs.defaults(st2.type), st2.params) });
  const b2 = Funcs.build(full), ops = Inverse.homOps(b2, g.u).ops;
  // (the spread of a 4 x 4 neighbourhood of frame D about (x, y), the largest of its channels': a colour line's test)
  const range = (D, x, y) => {
    let r = 0;
    for (let ch = 0; ch < 3; ch++) {
      let lo = 255, hi = 0;
      for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) {
        const q = D[4 * ((y + b) * W + x + a) + ch];
        lo = Math.min(lo, q); hi = Math.max(hi, q);
      }
      r = Math.max(r, hi - lo);
    }
    return r;
  };
  // (the step's homotopy members over w: each op's pre, an additive family's bases with +-COPY_M members each)
  const members = (w) => ops.reduceRight((us, o) => us.flatMap((u) => {
    if (!(o.fam && o.fam.type === 'add')) return o.pre(u).map((q) => q.u).filter((q) => q && isFinite(q.re) && isFinite(q.im));
    const out = [];
    for (const b of o.fam.bases(u)) {
      if (!b || !isFinite(b.re)) continue;
      for (let m = -${COPY_M}; m <= ${COPY_M}; m++) out.push(C(b.re + m * o.fam.p.re, b.im + m * o.fam.p.im));
    }
    return out;
  }), [w]);
  let n = 0, over = 0, none = 0, max = 0, off = 0;
  for (let py = 4; py < Ht - 4; py += ${step}) for (let px = 4; px < W - 4; px += ${step}) {
    const w = C(v.cx + (px + 0.5 - W / 2) / dpr / v.s, v.cy - (py + 0.5 - Ht / 2) / dpr / v.s);
    const L = members(w).map((y) => {
      let z = y;
      for (let k = 1; k < ${n}; k++) z = C(z.re * y.re - z.im * y.im, z.re * y.im + z.im * y.re);
      const D = g.key(z);
      return { z, y, k: D, D, lam: null, cv: true };
    }).filter((q) => isFinite(q.D));
    if (!L.length) { none++; continue; }
    const y0 = Inverse.order(L)[0].y, y = R ? b2.f(y0) : y0, sv = R ? rv : pv;
    if (!y || !isFinite(y.re) || !isFinite(y.im)) { none++; continue; }
    const fx = ((y.re - sv.cx) * sv.s + g.w / 2) * dpr - 0.5, fy = (g.h / 2 - (y.im - sv.cy) * sv.s) * dpr - 0.5;
    const qx = Math.floor(fx), qy = Math.floor(fy), ax = fx - qx, ay = fy - qy;
    if (qx < 2 || qy < 2 || qx >= W - 3 || qy >= Ht - 3) { none++; continue; }
    const Ref = R || P;
    if (range(Ref, qx, qy) > 12 || range(F, px, py) > 12) continue;
    const at = (x, yy, ch) => Ref[4 * (yy * W + x) + ch];
    let m = 0, mr = 0;
    for (let ch = 0; ch < 3; ch++) {
      const top = (1 - ax) * at(qx, qy, ch) + ax * at(qx + 1, qy, ch);
      const bot = (1 - ax) * at(qx, qy + 1, ch) + ax * at(qx + 1, qy + 1, ch);
      const col = (1 - ay) * top + ay * bot;
      m = Math.max(m, Math.abs(F[4 * (py * W + px) + ch] - col));
      if (R) mr = Math.max(mr, Math.abs(R[4 * (py * W + px) + ch] - col));
    }
    n++; max = Math.max(max, m); if (m > ${JUDGE_TOL}) over++; if (mr > ${ARRIVE}) off++;
  }
  const share = over / Math.max(1, n);
  const res = { n, none, max: Math.round(max), over: +share.toFixed(5), pass: n >= ${JUDGE_N} && share <= ${JUDGE_OVER} };
  // (rest: the share of the judged pixels whose exact colour is more than ARRIVE levels off w2's rest at the pixel)
  return R ? Object.assign(res, { truthOffRest: +(off / Math.max(1, n)).toFixed(4) }) : res;
})()`);

for (const [name, steps, step] of CHAINS) {
  await open(steps);
  // (w1's parked frame at the glide's own view, for the judge against every copy: a front y lies near the pixel at small u,
  // and the w1 plane's tiles crowd a wider frame's pixels into colour lines)
  need(await ev("(__cmwSteps({ go: 1, now: true }), 1)"), 'w1 at rest');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 1' });
  ok(`${name}: w1's parked frame settles`, await grab('Q' + name), null);
  need(await ev("(__cmwSteps({ go: 0, now: true }), 1)"), 'back to z');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
  for (const x of HELD_X) {
    const u = Math.round((x - 1) * 100) / 100, at = `${name}, u ${u}`;
    { const h = await hold(x); ok(`${at}: the thread is held`, h.ok, h); }
    ok(`${at}: the moving frame settles`, await grab('M' + at), null);
    const g = await ev(rec);
    info[at] = { rec: g };
    ok(`${at}: the frame is the inverse pass's`, !!g && g.b === 2 && g.path === 'inverse', g);
    const cj = info[at].copies = await copyJudge('Q' + name, 'M' + at, steps[0].params.n, step, steps[1]);
    ok(`${at}: the colour is the exact picture's over every copy (against w1's rest)`, cj.pass, cj);
    if (name === '∛z then exp' && x === 1.5) {
      const p = info[at].disc = await paperNear('M' + at, { re: u - 1 / u, im: 0 });
      const what = `no paper within ${DISC} px of the log pole (the best member found so far where a walk runs out)`;
      ok(`${at}: ${what}`, !!p && p.n > 0 && p.paper === 0, p);
    }
    await ev('window.__svScrubUp(), 1');
  }
}

// ---- the copies meet as at rest ----
// (the share of each half of the pane whose pixels differ by more than JUMP levels in a channel between kept frames a and b)
const jump = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  const W = document.getElementById('canvasL').width;
  const n = [0, 0], d = [0, 0];
  for (let i = 0; i < A.length; i += 4) {
    const h = (i / 4) % W < W / 2 ? 0 : 1;
    const m = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    n[h]++;
    if (m > ${JUMP}) d[h]++;
  }
  return { left: d[0] / n[0], right: d[1] / n[1] };
})()`);
// (the rows along the root's cut's image in kept frame tag, through its record's map, and those whose sides break apart)
const breaks = (tag) => ev(`(() => {
  const g = window.__heldAt[${JSON.stringify(tag)}].g, d = window.__heldPx[${JSON.stringify(tag)}], v = g.view;
  const c = document.getElementById('canvasL'), W = c.width, Ht = c.height, k = W / g.w;
  const px = (w) => [((w.re - v.cx) * v.s + g.w / 2) * k, (g.h / 2 - (w.im - v.cy) * v.s) * k];
  const inside = (p) => p[0] >= 1 && p[1] >= 1 && p[0] < W - 1 && p[1] < Ht - 1;
  const at = (p) => 4 * (Math.round(p[1]) * W + Math.round(p[0]));
  const o = g.H({ re: 0, im: 0 }), po = o && isFinite(o.re) ? px(o) : null, seen = new Set();
  let rows = 0, n = 0;
  for (const side of [1, -1]) {
    const pts = [];
    for (let i = 0; i <= ${N_RHO}; i++) {
      const rho = ${RHO[0]} * Math.pow(${RHO[1] / RHO[0]}, i / ${N_RHO}), w = g.H({ re: -rho, im: side * 1e-9 * rho });
      if (w && isFinite(w.re) && isFinite(w.im)) pts.push(px(w));
    }
    for (let i = 1; i + 1 < pts.length; i++) {
      const p = pts[i], tx = pts[i + 1][0] - pts[i - 1][0], ty = pts[i + 1][1] - pts[i - 1][1], tl = Math.hypot(tx, ty);
      if (!(tl > 0)) continue;
      const a = [p[0] - ty / tl * ${OFF}, p[1] + tx / tl * ${OFF}], b = [p[0] + ty / tl * ${OFF}, p[1] - tx / tl * ${OFF}];
      const key = Math.round(p[0]) + ',' + Math.round(p[1]);
      if (!inside(a) || !inside(b) || seen.has(key) || (po && Math.hypot(p[0] - po[0], p[1] - po[1]) < ${FAR})) continue;
      seen.add(key);
      rows++;
      const ia = at(a), ib = at(b);
      if (Math.max(Math.abs(d[ia] - d[ib]), Math.abs(d[ia + 1] - d[ib + 1]), Math.abs(d[ia + 2] - d[ib + 2])) > ${BREAK}) n++;
    }
  }
  return { rows, breaks: n, share: n / Math.max(1, rows), path: g.path };
})()`);
for (const [name, steps] of CHAINS) for (const s of COPY_SCALES) {
  const at = `${name}, s ${s}`, cr = COPY_ROWS[name];
  await open(steps);
  need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), __cmwSteps({ go: 1, now: true }), 1)`), 'the rest at w1');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 1' });
  ok(`${at}: w1's frame at rest settles`, await grab('W' + at), null);
  { const h = await hold(1 + U0); ok(`${at}: the thread is held at x ${1 + U0}`, h.ok, h); }
  ok(`${at}: the first frame off w1 settles`, await grab('F' + at), null);
  const jp = info[at + ' jump'] = await jump('W' + at, 'F' + at);
  const cf = info[at + ' copies x ' + (1 + U0)] = await copyJudge('W' + at, 'F' + at, steps[0].params.n, 4, steps[1]);
  ok(`${at}: x ${1 + U0} is the exact picture's over every copy (against w1's rest)`, cf.pass, cf);
  const what = `at most ${JUMP_MAX * 100} % of each half changes by more than ${JUMP} levels from w1's rest to x ${1 + U0}`;
  if (cr.jump.includes(s)) ok(`${at}: ${what}`, !!jp && jp.left <= JUMP_MAX && jp.right <= JUMP_MAX, jp);
  await ev('window.__svScrubUp(), 1');
  { const h = await hold(1.5); ok(`${at}: the thread is held at x 1.5`, h.ok, h); }
  ok(`${at}: the frame at x 1.5 settles`, await grab('H' + at), null);
  const ch = info[at + ' copies x 1.5'] = await copyJudge('W' + at, 'H' + at, steps[0].params.n, 4, steps[1]);
  ok(`${at}: x 1.5 is the exact picture's over every copy (against w1's rest)`, ch.pass, ch);
  if (!cr.seam) { await ev('window.__svScrubUp(), 1'); continue; }
  const br = info[at + ' seam'] = await breaks('H' + at);
  const seam = `at most ${BREAK_MAX * 100} % of the rows along the copies' seam break by more than ${BREAK} levels`;
  ok(`${at}: ${seam}`, !!br && br.rows >= 20 && br.share <= BREAK_MAX, br);
  await ev('window.__svScrubUp(), 1');
}

// ---- √z then tan near arrival ----
// (the share of the pane's pixels more than ARRIVE levels apart in a channel between kept frames a and b)
const apart = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  let n = 0, d = 0;
  for (let i = 0; i < A.length; i += 4) {
    n++;
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${ARRIVE}) d++;
  }
  return d / n;
})()`);
for (const s of ARRIVE_SCALES) {
  const at = `√z then tan, s ${s}`;
  await open([ROOT(2), S('tan')]);
  need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }), __cmwSteps({ go: 2, now: true }), 1)`), 'w2 at rest');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 2' });
  ok(`${at}: w2's frame at rest settles`, await grab('R' + at), null);
  const r = info[at + ' arrival'] = { rest: await ev('JSON.stringify(__cmwSteps().rest)') };
  for (const x of SWAP_X.concat(ARRIVE_X)) {
    { const h = await hold(x); ok(`${at}: the thread is held at x ${x}`, h.ok, h); }
    ok(`${at}: the frame at x ${x} settles`, await grab('A' + at + x), null);
    r[x] = { rest: await apart('R' + at, 'A' + at + x), path: (await ev(rec) || {}).path };
    // (the app's own keys: every copy's prepared key holds no singular point, whatever the glide's own sing)
    if (x === ARRIVE_X[0]) r[x].sing = await ev('__cmwGlideSing()');
    // (the frame against the exact picture at its u, over every copy, and that picture's own share off w2's rest)
    if (JUDGE_ARRIVE_X.includes(x)) {
      const cj = r[x].judge = await copyJudge('R' + at, 'A' + at + x, 2, 4, S('tan'), 'R' + at);
      ok(`${at}: x ${x} is the exact picture's over every copy (against w2's rest at the step's value)`, cj.pass, cj);
    }
    await ev('window.__svScrubUp(), 1');
  }
  for (let i = 1; i < SWAP_X.length; i++) r[SWAP_X[i]].prev = await apart('A' + at + SWAP_X[i - 1], 'A' + at + SWAP_X[i]);
  const sg = r[ARRIVE_X[0]].sing;
  const bare = Array.isArray(sg) && sg.length >= 2 && sg.every((n) => n === 0);
  ok(`${at}: every copy's prepared key has no singular points (the app's path)`, bare, sg);
  for (const [i, x] of ARRIVE_X.entries()) {
    const cap = ARRIVE_BASE[s][x] + ARRIVE_MARGIN, prev = i ? r[ARRIVE_X[i - 1]].rest : Infinity;
    const what = `x ${x} nears w2's rest: at most ${(cap * 100).toFixed(0)} % more than ${ARRIVE} levels off it, and no more than`
      + ' at the x before';
    ok(`${at}: ${what}`, r[x].path === 'inverse' && r[x].rest <= cap && r[x].rest <= prev + 0.01, r);
  }
}

// ---- kept: a power not 1/n ----
await open([S('powa', { alpha: '2/3', cut: 180, k: 0 }), S('exp')]);
{ const h = await hold(1.5); ok('z^(2/3) then exp: the thread is held', h.ok, h); }
const gk = info['z^(2/3) then exp'] = await ev(rec);
const kept = !!gk && gk.b === 2 && gk.path === 'mesh' && gk.reason === REASON;
ok('z^(2/3) then exp: the second glide still draws the carried meshes', kept, gk);
await ev('window.__svScrubUp(), 1');
return { pass: fails.length === 0, fails, info };
