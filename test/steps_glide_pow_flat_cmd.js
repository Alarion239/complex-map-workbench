// A power whose float32 result underflows to 0 or overflows to infinity from a finite, nonzero base (#3341). In a
// colour evaluation (CX_KEEP defined: the fragment stage of a program that draws dcolor of the chain, colourFs), the
// GLSL integer power (cx_ipow32: cipow, a power step's map), a custom formula's integer power (its cmul rounds written
// out) and the real power (cpowr) give the base's own argument at the stand-in's floor, |w| 1e-35 (KEEP_FNS, #3367),
// under it, and 2.9e38 over it, so the colour has the value's own hue, not arg 0 (a flat hue) or infinity's white.
// Everywhere else (places, heights, fills, inverse passes) the power keeps 0 and infinity, which non-finite tests drop.
// - GPU values, in programs of GLChain.LIB on the test page's own WebGL2 context, at bases r e^(i th) for r in
//   {1e-9, 1e9} and th in TH: z^n for n = +-5 and +-12 by cipow, by a power step (pown) and by the custom formulas
//   z^{5} and z^{-5}, and z^s for s = +-4.5 by cpowr. With CX_KEEP: where |z^n| lies below 1e-37 the value is not 0
//   and is FLOOR e^(i n th) within ARG_TOL |n| FLOOR a component (one under float32's least normal may be 0: a GPU that
//   flushes subnormals holds a genuine value of that modulus so too); where it lies above 3e38 it is under 3e38 in each
//   component, at least 1e38, with argument n th, and cfin calls it not finite; at r = 0.5 every value is CX's within
//   VAL_TOL, and z = 0 gives 0 for n > 0 and no finite value for n < 0. Control: without CX_KEEP the same powers are 0
//   below float32's least subnormal and not finite above 3e38;
// - CX_KEEP's programs: over every chain program in every map mode, no vertex stage defines it, and a fragment stage
//   does exactly when GLR.colourProgs names its program (the list is in info.keepProgs);
// - places: the chain z^5 through the app's place program (GLR.evalMap, transform feedback), plane 1 parked: 0 at
//   r = 1e-9 and not finite at r = 1e9, as without the change;
// - the steps view's glide of Γ(z)^5 coloured from w₁ (#3341's scene: srcView cx -1, cy 0, s 90, 1200 x 800), held at
//   u = 0.06 and 0.15: at most FLAT_MAX pixels of the left pane within FLAT_D levels of dcolor's colour of 0, FLAT_RGB
//   (the flat disc was 18,043 and 16,824 there); Γ(z)^{-5}: at most FLAT_MAX within FLAT_D of infinity's white (14,771
//   and 9,960); control: at u = 0.06 and 0.15 the glides coloured from z (T 0) have none of either.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const TH = [0.3, 1.1, 2.0, -2.5];
const ARG_TOL = 2e-3;              // rad, per unit of |n|: n th against the GPU's argument
const VAL_TOL = 2e-3;              // relative, the control's values against CX's
const F32_MIN = 1.1754944e-38;     // float32's least normal
const FLOOR = 1e-35;               // the stand-in's floor (KEEP_FNS' CX_KEEP_LN_FLOOR)
const FLAT_RGB = [173, 76, 65];    // dcolor of w = 0 (arg 0, ln |w| at its clamp) in the Tiles style, light theme
const WHITE_RGB = [245, 245, 245]; // infinity's white, #F5F5F5
const FLAT_D = 6;                  // levels a channel
const FLAT_MAX = 2000;             // pixels: the scene's own colours near these (Γ(z)^2's frame: 458, 361 for Γ(z)^3)
const US = [0.06, 0.15];
await view(1200, 800, false, false);
const sceneOf = (expr, T) => ({ v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: { cx: -1, cy: 0, s: 90 },
  steps: [{ type: 'custom', params: { expr }, on: true }], sv: { at: 0, T } });
await loadView('steps', 'powflat' + Date.now(), sceneOf('z^{5}', 1));
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });

// ---- GPU values ----
// (the page's GPU runner, test/lib/gpu_eval.js; rows: cipow at n = 5, -5, 12, -12; cpowr at s = 4.5, -4.5; the chain's
// step 1, a power step or a custom formula)
const GE = (() => { const module = { exports: {} }; eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'gpu_eval.js'), 'utf8')); return module.exports; })();
const gpu = await (async () => {
  const pts = [];
  for (const r of [1e-9, 1e9, 0.5]) for (const th of TH) pts.push([r * Math.cos(th), r * Math.sin(th)]);
  pts.push([0, 0]);
  const ROWS = [['i', 5], ['i', -5], ['i', 12], ['i', -12], ['r', 4.5], ['r', -4.5], ['c', 0]];
  const rows = ROWS.map(([k, v]) => (k === 'i' ? `cipow(z, ${v})` : k === 'r' ? `cpowr(z, ${v.toFixed(1)}, CX_PI, 0.0)` : 'chainStep(1, z)'));
  await ev(GE.GPU_EVAL);
  const run = (steps, keep) => ev(`(() => { try { return JSON.stringify(__gpuEval(${JSON.stringify(steps)}, ${JSON.stringify(pts)}, { keep: ${keep}, rows: ${JSON.stringify(rows)} })); } catch (e) { return JSON.stringify({ err: String(e && e.message).slice(0, 2000) }); } })()`).then(JSON.parse);
  const all = async (keep) => ({ pown5: await run([['pown', { n: 5 }]], keep), pownm5: await run([['pown', { n: -5 }]], keep), cust5: await run([['custom', { expr: 'z^{5}' }]], keep), custm5: await run([['custom', { expr: 'z^{-5}' }]], keep) });
  const keep = await all(true), plain = await all(false);
  const err = [keep, plain].flatMap((set) => Object.values(set)).find((v) => v && v.err);
  return err ? { err: err.err } : { pts, rows: ROWS, keep, plain };
})();
if (ok('the GPU values were read', gpu && !gpu.err, gpu && gpu.err)) {
  // each value against z^e at its base z: under, over or (r = 0.5) in range, CX's double value the reference; set: one
  // program's rows (keep: CX_KEEP defined, a colour evaluation's; plain: not)
  const casesOf = (set) => {
    const cases = [];
    for (const [k, e] of gpu.rows) if (k !== 'c') cases.push({ name: (k === 'i' ? 'cipow n = ' : 'cpowr s = ') + e, e, vals: set.pown5[gpu.rows.findIndex((r) => r[0] === k && r[1] === e)] });
    cases.push({ name: 'a power step n = 5', e: 5, vals: set.pown5[6] }, { name: 'a power step n = -5', e: -5, vals: set.pownm5[6] });
    cases.push({ name: 'the custom formula z^{5}', e: 5, vals: set.cust5[6] }, { name: 'the custom formula z^{-5}', e: -5, vals: set.custm5[6] });
    return cases;
  };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const tally = {}, plain = {};
  for (const c of casesOf(gpu.keep)) {
    const bad = [];
    gpu.pts.forEach(([x, y], i) => {
      const w = c.vals[i], r = Math.hypot(x, y), th = Math.atan2(y, x), lm = c.e * Math.log10(r);
      if (r === 0) {
        if (c.e > 0 ? !(w[0] === 0 && w[1] === 0) : w[2] > 0.5) bad.push({ z: [x, y], w, want: c.e > 0 ? 0 : 'not finite' });
        return;
      }
      const argOk = Math.abs(wrap(Math.atan2(w[1], w[0]) - c.e * th)) <= ARG_TOL * Math.max(1, Math.abs(c.e));
      if (lm < -37) {
        // (FLOOR e^(i n th) as float32 holds it: a component under its least normal is 0 on a GPU that flushes
        // subnormals)
        const want = [FLOOR * Math.cos(c.e * th), FLOOR * Math.sin(c.e * th)], tol = ARG_TOL * Math.max(1, Math.abs(c.e)) * FLOOR;
        const compOk = (k) => Math.abs(w[k] - want[k]) <= tol || (Math.abs(want[k]) < F32_MIN && Math.abs(w[k]) < F32_MIN);
        if (!((w[0] !== 0 || w[1] !== 0) && compOk(0) && compOk(1))) bad.push({ z: [x, y], w, want });
      } else if (lm > 38.5) {
        if (!(Math.abs(w[0]) < 3e38 && Math.abs(w[1]) < 3e38 && Math.hypot(w[0], w[1]) >= 1e38 && argOk && w[2] < 0.5)) bad.push({ z: [x, y], w, want: 'over: arg ' + wrap(c.e * th) });
      } else {
        const m = Math.pow(r, c.e), want = [m * Math.cos(c.e * th), m * Math.sin(c.e * th)];
        if (!(Math.hypot(w[0] - want[0], w[1] - want[1]) <= VAL_TOL * Math.max(m, 1e-30))) bad.push({ z: [x, y], w, want });
      }
    });
    tally[c.name] = bad.length;
    ok(`${c.name}, CX_KEEP defined: under 1e-37 the base's argument at |w| ${FLOOR}, over 3e38 at 2.9e38 (not finite to cfin); control: r = 0.5 is CX's value, z = 0 is 0 or no finite value`, bad.length === 0, bad.slice(0, 4));
  }
  // control: without CX_KEEP (a place's, a height's, a later step's value) the same powers keep 0 and no finite value
  for (const c of casesOf(gpu.plain)) {
    const bad = [];
    gpu.pts.forEach(([x, y], i) => {
      const w = c.vals[i], lm = c.e * Math.log10(Math.hypot(x, y));
      if (lm < -45.5 && !(w[0] === 0 && w[1] === 0)) bad.push({ z: [x, y], w, want: 0 });
      if (lm > 38.5 && w[2] > 0.5) bad.push({ z: [x, y], w, want: 'not finite' });
    });
    plain[c.name] = bad.length;
    ok(`control: ${c.name} without CX_KEEP is 0 under float32 and not finite over it`, bad.length === 0, bad.slice(0, 4));
  }
  info.gpu = { keep: tally, plain };
}

// ---- which programs define CX_KEEP ----
// every chain program in every map mode, for the current chain (a power step): the vertex stage never; the fragment
// stage exactly when the program is a colour evaluation (GLR.colourProgs), the list the information names
{
  const r = await ev(`(() => {
    if (typeof GLR.colourProgs !== 'function') return { err: 'no GLR.colourProgs' };
    const colour = new Set(GLR.colourProgs()), bad = [], seen = { keep: [], plain: 0 };
    for (const name of Object.keys(GLR._src.DEFS)) {
      if (!GLR._src.DEFS[name].chain) continue;
      for (let mode = 0; mode < 3; mode++) {
        let pair; try { pair = GLR.landSrc(name, mode); } catch (e) { continue; }
        if (!pair) continue;
        const has = pair.map((s) => /#define CX_KEEP\\b/.test(s));
        if (has[0] || has[1] !== colour.has(name)) bad.push({ name, mode, vs: has[0], fs: has[1] });
        if (has[1]) { if (!seen.keep.includes(name)) seen.keep.push(name); } else seen.plain++;
      }
    }
    return { bad, keep: seen.keep, plain: seen.plain, colour: [...colour] };
  })()`);
  info.keepProgs = r;
  ok('CX_KEEP: no vertex stage defines it, and a fragment stage does exactly when its program is a colour evaluation', !r.err && r.bad.length === 0 && r.keep.length > 0 && r.plain > 0, r);
}

// ---- places keep 0 and infinity ----
// the chain's map through the app's own place program (GLR.evalMap, transform feedback: no colour evaluation), plane 1
// parked: z^5 at r = 1e-9 is 0 and at r = 1e9 not finite, as without the change
{
  await ev('__cmwSteps({ park: 1 }), 1');
  await settled({ max: 60000, until: '__cmwSteps().x === 1' });
  const pts = [];
  for (const r of [1e-9, 1e9]) for (const th of TH) pts.push([r * Math.cos(th), r * Math.sin(th)]);
  const r = await ev(`(() => { const g = GLR.evalMap(__cmwSteps().between, ${JSON.stringify(pts)}); return g ? Array.from(g) : null; })()`);
  const bad = !r ? ['no values'] : pts.map((p, i) => [p, r[2 * i], r[2 * i + 1]]).filter(([p, x, y], i) => (i < TH.length ? !(x === 0 && y === 0) : x != null && y != null && Math.abs(x) < 1e30 && Math.abs(y) < 1e30));
  info.places = r;   // (no finite value: NaN, null in the JSON)
  ok('a place (GLR.evalMap) of z^5 is 0 at r = 1e-9 and not finite at r = 1e9: CX_KEEP is a colour evaluation\'s alone', bad.length === 0, bad);
}

// ---- the glide's frames ----
const near = (rgb) => `(d[i] - ${rgb[0]}) ** 2 <= ${FLAT_D ** 2} && (d[i + 1] - ${rgb[1]}) ** 2 <= ${FLAT_D ** 2} && (d[i + 2] - ${rgb[2]}) ** 2 <= ${FLAT_D ** 2}`;
const hold = async (u) => {
  await ev(`__cmwSteps({ x: ${u} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })()` });
  await settled({ max: 120000, until: '__cmwSteps().ready.ready' });
  return ev(`(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let flat = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) { if (${near(FLAT_RGB)}) flat++; if (${near(WHITE_RGB)}) white++; } return { flat, white }; })()`);
};
for (const [expr, T, key] of [['\\Gamma(z)^{5}', 1, 'flat'], ['\\Gamma(z)^{-5}', 1, 'white'], ['\\Gamma(z)^{5}', 0, null], ['\\Gamma(z)^{-5}', 0, null]]) {
  await loadView('steps', 'powflat' + Date.now(), sceneOf(expr, T));
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  for (const u of US) {
    const n = await hold(u), tag = `${expr} T ${T} u ${u}`;
    info[tag] = n;
    if (key) ok(`${tag}: at most ${FLAT_MAX} pixels of ${key === 'flat' ? "dcolor's colour of 0" : "infinity's white"}`, n[key] <= FLAT_MAX, n);
    else ok(`control: ${tag}, coloured from z: at most ${FLAT_MAX} pixels of either`, n.flat <= FLAT_MAX && n.white <= FLAT_MAX, n);
  }
}
return { pass: fails.length === 0, fails, info };
