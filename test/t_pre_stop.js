// Two periodic families on the whole plane (#3187: InvPatterns.prePrefix, prefixStopLB's kinds 1 and 2, preCert;
// Inverse.prepare's stopPre, leafCap and grant): the plan of chain [P, Q] at t, P one of sin, cos, exp, sinh, cosh and Q
// exp or sin, prepared on the whole plane (the steps view's Everywhere), the window centred at c:
// - the gate: granted for every such pair, at rest and at t = 0.5; refused (no stopPre) for tan (not entire), three
//   periodic families and a user's shape, and refused at K = Infinity (no early stop at that opacity);
// - the bound: on each base's outer member line, at every member on its rising side, prefixStopLB is at most the least
//   key of every point over every later member (truth mode: +-M members at each family, paths naming the outer member);
// - the front: at K 1 and 3 the walk's K front keys are truth mode's (+-M), over a grid of pixels;
// - the grant (preCert, at most PRE_CERT_MAX = 64 leaves in a per-pixel total of 128, over the pane: the window's box,
//   the steps view's one camera): over the pane's pixels (G x G of them, 600 px wide) and rings of 1 to 32 px about Q's
//   omitted value, outside 4 px of it, with the window centred 0 to 3 off the axis along which P grows,
//   - every granted plan truncates no pixel at rest (the guard),
//   - the worst walk is at most twice preCert's (the margin);
//   granted on the default centred window for every pair at K 1 and 3, and sin -> sin at K 6; refused for sin -> sin
//   with Im c = 3 at K 3 and exp -> exp with Re c = 3.5;
// - a glide's frame (o.grant, its plane at rest's): granted or refused as given, preCert not run, at every t of the glide;
// - the pane moves under the key's window (a pan or zoom under the clip window's retake; on a later plane clipWin, the key's
//   window, does not follow the view): granted over the view grown by CERT_GROW (03-exact-images' invCertPane), no pixel
//   of the view panned by 0.25 of its width, or zoomed out by 1.3, is truncated; a view panned 2 widths off is prepared
//   again (the view lies outside its box) and then truncates none either, or is refused.
// Run: node test/t_pre_stop.js   (exit code 1 on any failure)
global.CX = require('../src/cx.js');
global.Expr = require('../src/parse.js');
global.Funcs = require('../src/funcs.js');
global.Region = require('../src/region.js');
const Inverse = require('../src/inverse.js');
const { InvPatterns } = require('../src/invpatterns.js');
const { C } = CX;
let bad = 0, n = 0;
const check = (name, ok, info) => {
  n++;
  if (!ok) { bad++; console.log('FAIL', name, info === undefined ? '' : JSON.stringify(info)); }
  return ok;
};
const M = 30, G = 14, PX = 600, DISC = 4;
const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
const WHOLE = { id: 'all', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true, whole: true };
const PAIRS = [['sin', 'exp'], ['exp', 'exp'], ['sin', 'sin'], ['exp', 'sin'], ['cos', 'exp'], ['sinh', 'exp'], ['cosh', 'sin']];
// (the plan of [P, Q] with Q's homotopy at t; the window of half-width hw about c)
const planOf = (steps, t) => {
  const st = steps.map((x) => St(x)), b = st.map((x) => Funcs.build(x)), k = b.length - 1;
  b[k] = Inverse.homBuilt(b[k], Inverse.homOps(b[k], t));
  return Inverse.planChain(st, b);
};
const winAt = (c, hw) => ({ x0: c.re - hw, x1: c.re + hw, y0: c.im - hw, y1: c.im + hw });
// (the window centre off the axis along which P grows: Im for sin and cos, Re for exp, sinh and cosh)
const centre = (P, off) => (P === 'sin' || P === 'cos' ? C(0.3, off) : C(off, 0.3));
const prepOf = (plan, c, hw, K) => Inverse.prepare(plan, { win: winAt(c, hw), shape: WHOLE, K });
const fwd = (plan, z) => plan.ops.reduce((u, o) => o.fwd(u), z);

// ---- the gate
for (const [P, Q] of PAIRS) for (const t of [1, 0.5]) {
  const pr = prepOf(planOf([P, Q], t), C(0, 0), 2, 1);
  check(`${P} -> ${Q} at t ${t}: the outer stop and granted`, !!pr.stopPre && pr.ok, pr.reason);
}
{
  const pr = prepOf(planOf(['tan', 'exp'], 1), C(0, 0), 2, 1);
  check('tan -> exp: no outer stop (tan is not entire)', !pr.stopPre && !pr.ok, pr.reason);
  const p3 = prepOf(planOf(['sin', 'exp', 'exp'], 1), C(0, 0), 2, 1);
  check('sin -> exp -> exp: no outer stop (three families)', !p3.stopPre && !p3.ok, p3.reason);
  const half = { id: 'h', kind: 'halfplane', a: [0, 0], b: [1, 0], visible: true };
  const ph = Inverse.prepare(planOf(['sin', 'exp'], 1), { win: winAt(C(0, 0), 2), shape: half, K: 1 });
  check('sin -> exp on a half-plane: no outer stop (a user\'s shape)', !ph.stopPre, ph.reason);
  const pk = prepOf(planOf(['sin', 'exp'], 1), C(0, 0), 2, Infinity);
  check('sin -> exp at K = Infinity: refused (no early stop)', !pk.ok && /no early stop/.test(pk.reason || ''), pk.reason);
}

// ---- the bound: prefixStopLB against truth mode's least key over every later outer member
for (const [P, Q] of PAIRS) {
  const plan = planOf([P, Q], 1), c = centre(P, 1), pr = prepOf(plan, c, 2, 1), sp = pr.stopPre;
  if (!check(`${P} -> ${Q}: prepared for the bound`, !!sp, pr.reason)) continue;
  const jq = sp.op, F = plan.ops[jq].fam;
  for (const z0 of [C(c.re + 0.4, c.im - 0.7), C(c.re - 1.3, c.im + 0.2)]) {
    const w = fwd(plan, z0);
    const tr = Inverse.enumerate(plan, pr, w, 1e-3, { full: M, paths: true });
    // (the least key of each outer member, per base: the path's token `${jq}:${bi}:${m}`)
    const least = new Map();
    for (const lf of tr.leaves) {
      const tok = lf.path.split(' ').find((x) => x.startsWith(`${jq}:`));
      if (!tok) continue;
      const [, bi, m] = tok.split(':').map(Number), key = `${bi}:${m}`;
      if (!(least.get(key) <= lf.D)) least.set(key, lf.D);
    }
    let u = w;
    for (const o of plan.ops.slice(jq + 1).reverse()) u = o.pre(u, w, [1, 0, 0, 1])[0].u;
    const bases = F.bases(u);
    let worst = -Infinity;
    bases.forEach((base, bi) => {
      if (!base) return;
      const ms = [...least.keys()].filter((k) => k.startsWith(`${bi}:`)).map((k) => +k.split(':')[1]);
      for (const m of ms) for (const up of [true, false]) {
        const mem = F.member(u, bi, m, base);
        const lb = InvPatterns.prefixStopLB(sp, pr.R, mem.u, F.p, up);
        if (!Number.isFinite(lb)) continue;
        const later = ms.filter((k) => (up ? k > m : k < m)).map((k) => least.get(`${bi}:${k}`));
        if (later.length) worst = Math.max(worst, lb - Math.min(...later));
      }
    });
    check(`${P} -> ${Q}: the bound at w = F(${z0.re.toFixed(1)} + ${z0.im.toFixed(1)}i) is below every later member's least key`, worst <= 1e-9, { worst });
  }
}

// ---- the front against truth mode
for (const [P, Q] of PAIRS) for (const t of [1, 0.5]) {
  const plan = planOf([P, Q], t), pr = prepOf(plan, C(0, 0), 2, 3);
  let miss = 0, first = null;
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) for (const K of [1, 3]) {
    const w = C(-2.7 + 1.3 * a + 0.011, -2.6 + 1.3 * b + 0.007);
    const r = Inverse.enumerate(plan, pr, w, 0.01, { K, leaves: false }), f = Inverse.enumerate(plan, pr, w, 0.01, { K, full: 20, leaves: false });
    const ok = f.entries.slice(0, K).every((e, i) => r.entries[i] && Math.abs(r.entries[i].D - e.D) <= 1e-9 * (1 + e.D));
    if (!ok) { miss++; if (!first) first = { w, K }; }
  }
  check(`${P} -> ${Q} at t ${t}: the walk's front keys are truth mode's`, miss === 0, { miss, first });
}

// ---- the grant: the guard, the margin, granted where clean and refused where not
// (Q's omitted value in w: exp's 0 at rest, -1/t on its zoom path; sin has none)
const omitted = (Q, t) => (Q === 'exp' ? C(t === 1 ? 0 : -1 / t, 0) : null);
function paneWorst(plan, pr, K, om, win) {
  let worst = 0, cut = 0;
  const pix = (win.x1 - win.x0) / PX, pts = [], inside = (w) => w.re >= win.x0 && w.re <= win.x1 && w.im >= win.y0 && w.im <= win.y1;
  for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) pts.push(C(win.x0 + (a + 0.5) * (win.x1 - win.x0) / G, win.y0 + (b + 0.5) * (win.y1 - win.y0) / G));
  if (om) for (const r of [1, 2, 4, 8, 16, 32]) for (let i = 0; i < 8; i++) pts.push(C(om.re + r * pix * Math.cos(i * 0.785 + 0.1), om.im + r * pix * Math.sin(i * 0.785 + 0.1)));
  for (const w of pts) {
    if (!inside(w) || (om && Math.hypot(w.re - om.re, w.im - om.im) <= DISC * pix)) continue;
    const r = Inverse.enumerate(plan, pr, w, pix, { K, leaves: false });
    worst = Math.max(worst, r.visited);
    if (r.capped) cut++;
  }
  return { worst, cut };
}
let margin = 0, granted = 0;
for (const [P, Q] of PAIRS) for (const off of [0, 1, 2, 3]) for (const K of [1, 3, 6]) {
  const plan = planOf([P, Q], 1), c = centre(P, off), pr = prepOf(plan, c, 2, K);
  if (!pr.ok) continue;
  granted++;
  const { worst, cut } = paneWorst(plan, pr, K, omitted(Q, 1), winAt(c, 2));
  check(`${P} -> ${Q}, offset ${off}, K ${K}: granted, and no pixel truncated at rest`, cut === 0, { cut, cert: pr.cert.max, worst });
  margin = Math.max(margin, worst / pr.cert.max);
}
check(`the margin: the panes' worst walk at most twice preCert's over ${granted} granted plans`, granted > 0 && margin <= 2, { margin, granted });
for (const [P, Q] of PAIRS) for (const K of [1, 3]) {
  const pr = prepOf(planOf([P, Q], 1), C(0, 0), 2, K);
  check(`${P} -> ${Q}, the default centred window, K ${K}: granted`, pr.ok, pr.reason);
}
{
  const pr = prepOf(planOf(['sin', 'sin'], 1), C(0, 0), 2, 6);
  check('sin -> sin, the default centred window, K 6: granted', pr.ok, pr.reason);
  const p1 = prepOf(planOf(['sin', 'sin'], 1), centre('sin', 3), 2, 3);
  check('sin -> sin, Im c = 3, K 3: refused', !p1.ok && /walk of/.test(p1.reason || ''), p1.reason);
  const p2 = prepOf(planOf(['exp', 'exp'], 1), centre('exp', 3.5), 2, 3);
  check('exp -> exp, Re c = 3.5, K 3: refused', !p2.ok && /walk of/.test(p2.reason || ''), p2.reason);
}
// ---- a glide's grant: its plane at rest's, at every frame (the per-frame certificate would grant the early frames)
{
  const c = centre('sin', 3), rest = prepOf(planOf(['sin', 'sin'], 1), c, 2, 3);
  check('sin -> sin, Im c = 3, K 3, at rest: refused', !rest.ok, rest.reason);
  const ts = [0.05, 0.25, 0.5, 0.75, 0.95];
  const own = ts.map((t) => prepOf(planOf(['sin', 'sin'], t), c, 2, 3).ok);
  check('sin -> sin, Im c = 3: a frame\'s own certificate would grant some frames of the glide and refuse others', own.some((x) => x) && own.some((x) => !x), own);
  for (const grant of [false, true]) {
    const got = ts.map((t) => Inverse.prepare(planOf(['sin', 'sin'], t), { win: winAt(c, 2), shape: WHOLE, K: 3, grant }));
    check(`sin -> sin, Im c = 3, the glide granted ${grant}: every frame the same, no certificate`, got.every((p) => p.ok === grant && !p.cert && (grant || /refused at rest/.test(p.reason || ''))), got.map((p) => p.reason));
  }
}
// ---- the pane under the key's window
{
  const CERT_GROW = (1.35 - 1) / 2 + 0.3, grown = (b) => { const w = b.x1 - b.x0, h = b.y1 - b.y0; return { x0: b.x0 - CERT_GROW * w, x1: b.x1 + CERT_GROW * w, y0: b.y0 - CERT_GROW * h, y1: b.y1 + CERT_GROW * h }; };
  const view = (cx, cy, hw) => ({ x0: cx - hw, x1: cx + hw, y0: cy - hw / 1.37, y1: cy + hw / 1.37 });
  const cutIn = (plan, pr, v, K) => {
    const pix = (v.x1 - v.x0) / PX;
    let cut = 0;
    for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
      const w = C(v.x0 + (a + 0.5) * (v.x1 - v.x0) / G, v.y0 + (b + 0.5) * (v.y1 - v.y0) / G);
      if (Math.hypot(w.re, w.im) <= DISC * pix) continue;
      if (Inverse.enumerate(plan, pr, w, pix, { K, leaves: false }).capped) cut++;
    }
    return cut;
  };
  for (const [P, Q, cr, ci] of [['exp', 'exp', 3, 0.3], ['sin', 'sin', 0.3, 2]]) for (const K of [1, 3]) {
    const plan = planOf([P, Q], 1), v0 = view(cr, ci, 2), win = v0;
    const pr = Inverse.prepare(plan, { win, shape: WHOLE, K, pane: grown(v0) });
    if (!pr.ok) continue;
    const w = v0.x1 - v0.x0, h = v0.y1 - v0.y0;
    const moved = [view(cr + 0.25 * w, ci, 2), view(cr, ci + 0.25 * h, 2), view(cr, ci, 2 * 1.3)];
    const cuts = moved.map((v) => cutIn(plan, pr, v, K));
    check(`${P} -> ${Q} about ${cr} + ${ci}i, K ${K}: granted over the grown view, no pixel truncated after a pan of 0.25 or a zoom out by 1.3`, cuts.every((c) => c === 0), cuts);
    const far = view(cr + 2 * w, ci, 2), pf = Inverse.prepare(plan, { win, shape: WHOLE, K, pane: grown(far) });
    check(`${P} -> ${Q} about ${cr} + ${ci}i, K ${K}: a view 2 widths off, prepared again, truncates none or is refused`, !pf.ok || cutIn(plan, pf, far, K) === 0, pf.reason);
  }
}
console.log(`t_pre_stop: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
