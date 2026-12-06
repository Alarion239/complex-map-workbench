// The second glide after a root, Everywhere (#3192): the whole plane through one branch of z^(1/n) lands on a sector, and
// each pixel's members on the second step's member line meet it in an interval (InvPatterns.sectorRange), unbounded on
// one side for a branch whose sector holds the line's far end, which the power prefix's stop ends; the inverse pass draws
// the glide.
// Each chain of CHAINS (its root's cut 180°, branch 0), colour on the image (T 2), opacity 1, paths off, srcView s 60:
// - held at each x of HELD_X on the second glide (u = x - 1): the frame is the inverse pass's, and held_frames' judge
//   passes against plane z's parked frame, WIDE times wider (the colour of each pixel's front point by Newton's method on
//   H_u, the front one by the glide's own sheet key), every step px of the chain's (∛z's 4: at u 0.05 most of its fronts
//   lie past the wide frame), the root's branch point 0 one of the marks (window.__giMarks: plane z's frame draws its
//   cut's white dot there);
// - ∛z then exp at x 1.5 (u 0.5): within DISC px of the glide's log pole w = u - 1/u (where e^(u z) - 1 is -1), where a
//   walk may reach its budget and keep the best member found so far, no pixel is the paper;
// - the copies meet as at rest (each chain at srcView s of COPY_SCALES, its rows by COPY_ROWS): the first frame off w1
//   (x 1 + U0) against w1's frame at rest, half by half (left and right of the pane's centre): at most the share
//   JUMP_MAX of each half more than JUMP levels apart in a channel (near u = 0 the glide's map is near the identity, so
//   the root's other copies keep their place); and mid-glide (x 1.5), along the image of the root's cut on both of its
//   sides (H_u at z = -rho ± i 0, the seam where the principal copy meets the next), at most the share BREAK_MAX of the
//   rows (a pixel OFF px either side along the normal, none within FAR px of H_u(0)) whose two sides are more than BREAK
//   levels apart in a channel (the colour is continuous across the seam; the pattern's own lines across it break a few);
// - kept: ∛z on its branch 1 then sin (that branch's sector has a side along sin's real step, sectorSpec's refusal) still
//   draws the carried meshes, with inverse.js's reason.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab, judge } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75], WIDE = 4, DISC = 3;
const COPY_SCALES = [60, 240], U0 = 0.015, JUMP = 24, JUMP_MAX = 0.15, BREAK = 40, BREAK_MAX = 0.1;
const OFF = 3, FAR = 12, RHO = [1e-3, 1e4], N_RHO = 3000;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n, k = 0) => S('root', { n, cut: 180, k });
const CHAINS = [['∛z then exp', [ROOT(3), S('exp')], 4], ['√z then sin', [ROOT(2), S('sin')], 6]];
// (the copies' rows of each chain: the scales of its jump row, and whether it has the seam row. ∛z then exp: the jump at
// s 240 alone (at s 60 the frame off w1 differs from w1's rest by half its pixels with the carried meshes too); its seams
// break no more with one copy over another than at rest, so no seam row. √z then sin: both)
const COPY_ROWS = { '∛z then exp': { jump: [240], seam: false }, '√z then sin': { jump: [60, 240], seam: true } };
const REASON = 'unbounded shape through a non-affine prefix';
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

for (const [name, steps, step] of CHAINS) {
  await open(steps);
  // (plane z's parked frame WIDE times wider than the glide's view: at small u a pixel's front point lies far past the view)
  need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${60 / WIDE} }), 1)`), 'the wide view');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  ok(`${name}: plane z's parked frame settles`, await grab('R' + name), null);
  need(await ev("(__cmwSet('srcView', { cx: 0, cy: 0, s: 60 }), 1)"), 'the view');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  for (const x of HELD_X) {
    const u = Math.round((x - 1) * 100) / 100, at = `${name}, u ${u}`;
    { const h = await hold(x); ok(`${at}: the thread is held`, h.ok, h); }
    ok(`${at}: the moving frame settles`, await grab('M' + at), null);
    const g = await ev(rec);
    info[at] = { rec: g };
    ok(`${at}: the frame is the inverse pass's`, !!g && g.b === 2 && g.path === 'inverse', g);
    await ev('window.__giMarks = [{ re: 0, im: 0 }], 1');
    const j = info[at].judge = await judge('R' + name, 'M' + at, { step });
    await ev('delete window.__giMarks, 1');
    ok(`${at}: the colour is the exact picture's (judge passes)`, j.pass, j);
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
  const what = `at most ${JUMP_MAX * 100} % of each half changes by more than ${JUMP} levels from w1's rest to x ${1 + U0}`;
  if (cr.jump.includes(s)) ok(`${at}: ${what}`, !!jp && jp.left <= JUMP_MAX && jp.right <= JUMP_MAX, jp);
  await ev('window.__svScrubUp(), 1');
  if (!cr.seam) continue;
  { const h = await hold(1.5); ok(`${at}: the thread is held at x 1.5`, h.ok, h); }
  ok(`${at}: the frame at x 1.5 settles`, await grab('H' + at), null);
  const br = info[at + ' seam'] = await breaks('H' + at);
  const seam = `at most ${BREAK_MAX * 100} % of the rows along the copies' seam break by more than ${BREAK} levels`;
  ok(`${at}: ${seam}`, !!br && br.rows >= 20 && br.share <= BREAK_MAX, br);
  await ev('window.__svScrubUp(), 1');
}

// ---- kept: a side along the step ----
await open([ROOT(3, 1), S('sin')]);
{ const h = await hold(1.5); ok('∛z branch 1 then sin: the thread is held', h.ok, h); }
const gk = info['∛z branch 1 then sin'] = await ev(rec);
const kept = !!gk && gk.b === 2 && gk.path === 'mesh' && gk.reason === REASON;
ok('∛z branch 1 then sin: the second glide still draws the carried meshes', kept, gk);
await ev('window.__svScrubUp(), 1');
return { pass: fails.length === 0, fails, info };
