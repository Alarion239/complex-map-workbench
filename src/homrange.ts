'use strict';
// homrange.ts: the deformation's arithmetic (notes/deform-range/SPEC.md 3.1), pure (no DOM), so the node tests run the
// shipped code. The chain is f_1 … f_n with f_1 acting first; a bracket a…b (S.sv.range) deforms the steps a…b while
// the pre P = f_{a−1} ∘ … ∘ f_1 acts first and the post Q = f_n ∘ … ∘ f_{b+1} last, both in full:
// H_t = Q ∘ G_t ∘ P, from H_0 = Q ∘ P to H_end = F, both exact (every homotopy is the identity at t <= 0 and f at t >= 1).
// HomRange.make(env): env = { n, stepFn(k), isDeriv(k), stepActive(k), stageF(k), rangeF(a, b), built, C, uidOf?(k) }
// (n and built may be values or functions: the app passes getters, so one instance follows the live chain)
// -> { resolve(S), range(S), state(S, T, rel, base), cpuMap(map), homF(k, t), H0(S, rel), lastDeriv(), allowed(S) }
const HomRange = (function <T>(factory: () => T): T {
  const M = factory(); if (typeof window !== 'undefined') (window as unknown as { HomRange: T }).HomRange = M;
  return M;
  // (ES module: the factory's value is the module's export, HomRange)
})(function () {
  // a complex number, and a map of the plane
  type Cx = { re: number; im: number };
  type Fn = (z: Cx) => Cx;
  // the chain as the app gives it (make's env above); a built step's own homotopy, hom(t), where it has one
  type Env = {
    n: number | (() => number);
    built: { hom?: (t: number) => Fn }[] | (() => { hom?: (t: number) => Fn }[]);
    stepFn(k: number): Fn | null | undefined;
    isDeriv(k: number): boolean;
    stepActive(k: number): boolean;
    stageF?(k: number): Fn;
    rangeF(a: number, b: number): Fn;
    C(re: number, im: number): Cx;
    uidOf?(k: number): string | undefined;
    sig?(): unknown;
  };
  // the bracket as the state saves it: its ends a and b, and the steps' uids ua and ub (null at the chain's ends)
  type HomRangeSetting = { a: number; b: number; ua?: string | null; ub?: string | null };
  // what the deformation reads of the app's state
  // (the deformation's settings are in S.sv: its bracket, range, and all, true when the steps deform all at once)
  type State = { sv?: { range?: HomRangeSetting; all?: boolean }; focus: number; steps?: { uid?: string }[] };
  // a GPU map spec (SPEC 4.1): its mode, stages, step and time, the source stage (base) and the post's last stage
  type MapSpec = { mode?: number; a?: number; b?: number; hi?: number; t?: number; base?: number; post?: number; stepT?: number[][] };
  type Range = { lo: number; b: number; p1: number; steps: number[]; r: { a: number; b: number } | null };
  function make(env: Env) {
    const C = env.C;
    const N = () => (typeof env.n === 'function' ? env.n() : env.n);
    const B = () => (typeof env.built === 'function' ? env.built() : env.built) || [];
    const uidOf = (S: State | null, k: number): string | undefined => (env.uidOf ? env.uidOf(k) : S && S.steps && S.steps[k - 1] ? S.steps[k - 1].uid : undefined);
    const lerpF = (F0: Fn, F1: Fn, t: number): Fn => (z) => { const a = F0(z), b = F1(z); return C((1 - t) * a.re + t * b.re, (1 - t) * a.im + t * b.im); };
    // a d/dz segment's straight line with exact ends: G_{k−1} itself at t <= 0 and G_k at t >= 1,
    // so an infinite end does not make the other one NaN and a signed zero keeps its side of a cut (gl.js MAP_STAGE too)
    const lerpE = (F0: Fn, F1: Fn, t: number): Fn => (t <= 0 ? F0 : t >= 1 ? F1 : lerpF(F0, F1, t));
    // the time of step k in an All-at-once map at time t (map.stepT): t, or clamp(a t - b, 0, 1) for stepT[k] = [a, b]. A
    // formula's own homotopy runs its n steps in turn, step j on [j/n, (j+1)/n] (funcs.js r.hom): [n, j] for a formula a
    // Split made into n steps during an All-at-once glide, and [a n, b n + j] for one whose own time was [a, b]
    const stepTime = (stepT: number[][] | undefined, k: number, t: number): number => { const m = stepT && stepT[k]; return m ? Math.max(0, Math.min(1, t * m[0] - m[1])) : t; };
    // the natural homotopy of step k at t, a map of its input plane; exact ends (D3): the identity at t <= 0, f at t >= 1
    function homF(k: number, t: number): Fn {
      const f = env.stepFn(k);
      if (t <= 0) return (z: Cx) => z;
      if (t >= 1 && f) return f;
      const b = B()[k - 1];
      if (b && b.hom) return b.hom(t);
      const g = f || ((z: Cx) => z);
      return (z: Cx) => { const w = g(z); return C((1 - t) * z.re + t * w.re, (1 - t) * z.im + t * w.im); };
    }
    // the last active d/dz step (0 without one): nothing after the bracket may differentiate (the d/dz rule, D8)
    function lastDeriv(): number { let d = 0; const n = N(); for (let k = 1; k <= n; k++) if (env.isDeriv(k)) d = k; return d; }
    // the normal form of a candidate bracket {a, b} (1-based, inclusive) on the current chain: null when it holds no
    // active step or every active step (that is "every step"); b moves up to the last active d/dz
    function normal(a: number, b: number): { a: number; b: number } | null {
      const n = N();
      if (!(n > 0)) return null;
      a = Math.max(1, Math.min(n, a | 0)); b = Math.max(1, Math.min(n, b | 0));
      if (a > b) { const x = a; a = b; b = x; }
      b = Math.max(b, lastDeriv());
      let inside = 0, outside = 0;
      for (let k = 1; k <= n; k++) if (env.stepActive(k)) { if (k >= a && k <= b) inside++; else outside++; }
      if (!inside || !outside) return null;
      return { a, b };
    }
    // S.sv.range -> {a, b} or null (SPEC 2.2), written back in its normal form: a and b, ua and ub (null at the
    // chain's ends). Absent at focus > 0 is not touched (kept, ignored). A setting with no active step inside, or with
    // every active step inside, is dropped.
    // (anyFocus: resolved and written back at focus k too: a save, an undo entry)
    function resolve(S: State | null, anyFocus?: boolean): { a: number; b: number } | null {
      const hr = S && S.sv && S.sv.range;
      if (!hr || typeof hr !== 'object') return null;
      if (S.focus > 0 && !anyFocus) return null;
      const n = N();
      // (the chain not built yet: no step is known to be active, so nothing is decided and the setting is kept)
      if (!(n > 0) || !B().length) return null;
      const find = (u: string | null | undefined, idx: number, end: number): number => {
        if (u === null) return end;
        if (typeof u === 'string') { for (let k = 1; k <= n; k++) if (uidOf(S, k) === u) return k; }
        return Math.max(1, Math.min(n, idx | 0));
      };
      // (read many times a frame: the last answer is kept while the setting, the steps and the chain's signature
      // env.sig() are the same)
      const sig = env.sig ? env.sig() : null;
      if (sig != null && memo && memo.hr === hr && memo.steps === S.steps && memo.sig === sig && memo.n === n && memo.a === hr.a && memo.b === hr.b && memo.ua === hr.ua && memo.ub === hr.ub) return memo.r && { a: memo.r.a, b: memo.r.b };
      const a0 = find(hr.ua, hr.a, 1), b0 = find(hr.ub, hr.b, n);
      const r = normal(a0, b0);
      if (!r) { drop(S); memo = null; return null; }
      const h2 = write(S, r);
      memo = { hr: h2, steps: S.steps, sig, n, a: h2.a, b: h2.b, ua: h2.ua, ub: h2.ub, r };
      return { a: r.a, b: r.b };
    }
    let memo: { hr: HomRangeSetting; steps: State['steps']; sig: unknown; n: number; a: number; b: number; ua?: string | null; ub?: string | null; r: { a: number; b: number } } | null = null;
    // (write: the bracket a…b into S.sv.range, and the setting it wrote; drop: none, and an S.sv left empty goes)
    function write(S: State, r: { a: number; b: number }): HomRangeSetting {
      const n = N(), ua = r.a === 1 ? null : uidOf(S, r.a), ub = r.b === n ? null : uidOf(S, r.b), h = S.sv && S.sv.range;
      // (the same setting keeps its object: no garbage on every read)
      if (h && typeof h === 'object' && h.a === r.a && h.b === r.b && h.ua === ua && h.ub === ub && Object.keys(h).length === 2 + Number(ua !== undefined) + Number(ub !== undefined)) return h;
      const o: HomRangeSetting = { a: r.a, b: r.b };
      if (ua !== undefined) o.ua = ua;
      if (ub !== undefined) o.ub = ub;
      (S.sv || (S.sv = {})).range = o;
      return o;
    }
    function drop(S: State): void {
      if (!S.sv) return;
      delete S.sv.range;
      if (!Object.keys(S.sv).length) delete S.sv;
    }
    // what the transport deforms: lo (the stage the bracket starts from), b (its last step), p1 (the stage the post
    // ends at) and the active bracketed steps
    function range(S: State): Range {
      const n = N();
      if (S.focus > 0) { const k = S.focus; return { lo: k - 1, b: k, p1: k, steps: env.stepActive(k) ? [k] : [], r: null }; }
      const r = resolve(S);
      const lo = r ? r.a - 1 : 0, b = r ? r.b : n, steps = [];
      for (let k = lo + 1; k <= b; k++) if (env.stepActive(k)) steps.push(k);
      return { lo, b, p1: n, steps, r };
    }
    const leftStage = (S: State): number => (S.focus === 0 || env.isDeriv(S.focus) ? 0 : S.focus - 1);
    const allAtOnce = (S: State, R: Range): boolean => !!(S.sv && S.sv.all) && R.steps.length > 1 && !R.steps.some((k) => env.isDeriv(k));
    // design-math 3's morphState: the GPU map spec, the CPU function, a key and the label's parts at time T; rel: the
    // source points live in the left plane (map.base = its stage); base: an explicit source stage (the merged probe)
    function state(S: State, T: number, rel?: boolean, base?: number | null) {
      const R = range(S), { lo, b, p1, steps } = R, m = steps.length;
      const pb = base != null ? base : rel ? leftStage(S) : 0;
      let live = false;
      for (let k = b + 1; k <= p1; k++) if (env.stepFn(k)) live = true;
      const Q = live ? env.rangeF(b, p1) : null;
      const wrap = (F: Fn): Fn => (Q ? (z) => Q(F(z)) : F);
      const tag = (map: MapSpec): MapSpec => { if (pb) map.base = pb; if (Q) { map.post = p1; map.b = b; } return map; };
      const sfx = `|${lo}|${b}|${p1}`;
      const H0F = wrap(env.rangeF(pb, lo));
      if (m === 0) {
        // (no active step inside: G_t is the identity, so H_t = Q ∘ P is the plain stage map pb → p1 when the post is
        // live; a mode-0 map takes no post, so it is never tagged with one)
        const top = Q ? p1 : lo, F = env.rangeF(pb, top);
        const map: MapSpec = { mode: 0, a: pb, b: top };
        if (pb) map.base = pb;
        return { map, F, key: `none|${pb}|${top}` + sfx, label: { kind: 'none' }, H0F: F, H0Map: Object.assign({}, map), m, R };
      }
      const H0Map = tag({ mode: 1, hi: steps[0], t: 0 });
      if (allAtOnce(S, R)) {
        const t = Math.max(0, Math.min(1, T));
        const F0 = env.rangeF(pb, lo), Hs = steps.map((k) => homF(k, t));
        const F = wrap((z) => { let w = F0(z); for (const H of Hs) w = H(w); return w; });
        return { map: tag({ mode: 3, a: lo, b, t }), F, key: `all|${pb}|${lo}|${b}|${t}` + sfx, label: { kind: 'all', t, part: !!R.r, steps }, H0F, H0Map, m, R };
      }
      const TT = Math.max(0, Math.min(m, T)), j = Math.min(m - 1, Math.floor(TT)), t = TT - j, k = steps[j];
      const Fprev = env.rangeF(pb, k - 1);
      let inner: Fn;
      if (env.isDeriv(k)) inner = lerpE(Fprev, env.rangeF(pb, k), t);
      else { const Ht = homF(k, t); inner = (z) => Ht(Fprev(z)); }
      return { map: tag({ mode: 1, hi: k, t }), F: wrap(inner), key: `nat|${pb}|${k}|${t}` + sfx, label: { kind: 'nat', k, t }, H0F, H0Map, m, R };
    }
    // the CPU twin of a GPU map spec (SPEC 4.1): {mode 1, hi, t, base?, b?, post?} = G_{b→post} ∘ h_{hi,t} ∘ G_{base→hi−1};
    // {mode 3, a, b, t, base?, post?} = G_{b→post} ∘ h_{b,t} ∘ … ∘ h_{a+1,t} ∘ G_{base→a}; modes 0 and 2 as before
    function cpuMap(map: MapSpec): Fn {
      const mode = map.mode || 0, pb = map.base || 0;
      let inner: Fn, top: number;
      if (mode === 1) {
        const k = map.hi || 0, Fp = env.rangeF(pb, k - 1), t = map.t || 0;
        top = map.b || k;
        if (env.isDeriv(k)) inner = lerpE(Fp, env.rangeF(pb, k), t);
        else if (!env.stepFn(k)) inner = Fp;
        else { const Ht = homF(k, t); inner = (z) => Ht(Fp(z)); }
      } else if (mode === 2) return lerpF(env.rangeF(pb, map.a || 0), env.rangeF(pb, map.b || 0), map.t || 0);
      else if (mode === 3) {
        const F0 = env.rangeF(pb, map.a || 0), t = map.t || 0, Hs: Fn[] = [];
        top = map.b || 0;
        for (let k = (map.a || 0) + 1; k <= top; k++) if (env.stepActive(k)) Hs.push(env.isDeriv(k) ? () => C(NaN, NaN) : homF(k, stepTime(map.stepT, k, t)));
        inner = (z) => { let w = F0(z); for (const H of Hs) w = H(w); return w; };
      } else return env.rangeF(map.a || 0, map.b || 0);
      const post = (map.post || 0) > top ? env.rangeF(top, map.post) : null;
      return post ? (z) => post(inner(z)) : inner;
    }
    // H_0 as a function of the source plane and its GPU map spec
    function H0(S: State, rel?: boolean): { F: Fn; map: MapSpec } { const s = state(S, 0, rel); return { F: s.H0F, map: s.H0Map }; }
    // the stops of the bracket's ends (the drag, the sliders, the phone's selects): the steps each end may take with the
    // other end held, and the d/dz stop of the right end
    function stops(S: State) {
      const n = N(), d = lastDeriv(), r = resolve(S) || { a: 1, b: n };
      const okA: number[] = [], okB: number[] = [];
      for (let a = 1; a <= r.b; a++) if (a <= n) okA.push(a);
      for (let b = Math.max(r.a, d, 1); b <= n; b++) okB.push(b);
      return { a: r.a, b: r.b, okA, okB, deriv: d };
    }
    return { resolve, normal, write, range, state, cpuMap, homF, stepTime, H0, lastDeriv, stops, leftStage, allAtOnce };
  }
  // ---- the step glide: the chain position x (the deformation's T, x = k the plane after k steps) follows an
  // integer target, which ‹ › move one step each. Not a tween: a critically damped spring, so a press never waits for
  // the last one to end, several quick presses go faster (the speed grows with the steps still to go), and a press the
  // other way turns x round from where it is, with no jump in x or in its speed. x never passes its target (it stops
  // there), never leaves 0…max, and settles on it exactly. omega (1/s) sets the pace: at the default 6.5 one step takes
  // about 1.4 s to settle, most of it in the first 0.6 s, and 20 steps still settle within 2 s.
  // glider({ omega }) -> { set(x), to(target, max), nudge(d, max), step(dt) -> moving, x, v, target, moving(), since }
  // (since: the glide's own time from the last press to the current time, or to its settling: the frames' dt, each at most 100 ms)
  type Glider = {
    x: number; v: number; target: number; max: number; since: number;
    // (the caller's own: the time of its last frame, ms, which the app keeps on the glider to take the frames' dt)
    last?: number;
    set(x: number): Glider; to(target: number, max?: number): Glider; nudge(d: number, max?: number): Glider; moving(): boolean; step(dt: number): boolean;
  };
  function glider(opt: { omega?: number } = {}): Glider {
    const W = opt.omega || 6.5, EPS = 1e-3;
    const g = { x: 0, v: 0, target: 0, max: 0, since: 0 } as Glider;
    // x at once, at rest (the scrubber, a new range, the deformation opened at its end)
    g.set = (x) => { g.x = x; g.v = 0; g.target = x; return g; };
    g.to = (target, max) => { if (max != null) g.max = max; g.target = Math.max(0, Math.min(g.max, target)); g.since = 0; return g; };
    // one step on from the target (or, at rest between two steps, to the next whole step that way: from 1.4, › is 2 and
    // ‹ is 1)
    g.nudge = (d, max) => {
      if (max != null) g.max = max;
      const base = g.moving() ? g.target : d > 0 ? Math.floor(g.x + 1e-6) : Math.ceil(g.x - 1e-6);
      return g.to(base + (d > 0 ? 1 : -1), g.max);
    };
    g.moving = () => g.x !== g.target || g.v !== 0;
    g.step = (dt) => {
      if (!g.moving()) return false;
      dt = Math.max(0, Math.min(0.1, dt));
      g.since += dt;
      // (two half steps: the spring is stiff for a 100 ms frame)
      for (let i = 0; i < 2; i++) {
        const h = dt / 2, d = g.target - g.x, before = Math.sign(d);
        g.v += (W * W * d - 2 * W * g.v) * h;
        g.x += g.v * h;
        const after = Math.sign(g.target - g.x);
        // (it stops at its target, never past it: no swing back over a plane the user already left)
        if (before !== 0 && after !== before) { g.x = g.target; g.v = 0; }
        if (g.x < 0 || g.x > g.max) { g.x = Math.max(0, Math.min(g.max, g.x)); g.v = 0; }
      }
      if (Math.abs(g.target - g.x) < EPS && Math.abs(g.v) < 0.05) { g.x = g.target; g.v = 0; }
      return g.moving();
    };
    return g;
  }
  // ---- the arrows' glide: the place goes from its start to its end by the cubic ease in and out of v, the share of the
  // glide's time gone (svFrame)
  const ease3 = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
  // ease3inv(e): the share of the glide's time at which the ease reaches e in [0, 1] (ease3's inverse), so a frame's
  // place read back as the glide's clock
  const ease3inv = (e) => (e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 - 2 * e) / 2);
  // ---- the render-ahead frames' schedule (#1339): the places a motion shows, fixed when it starts, one every dt ms of its
  // ms (the display's frame time): x_k = from + (to - from) e(v_k), v_k = min(1, k dt / ms), k = 0 … N, N = ceil(ms / dt),
  // e the arrows' ease (eased) or v itself (Play's linear motion), so x_0 = from and x_N = to. aheadIndex(el, dt, N): the
  // place a frame el ms into the motion shows, k = floor(el / dt) and at most N: a late frame shows a later place, never one
  // between two
  function aheadPlaces(from, to, ms, eased, dt, warp) {
    const N = Math.max(1, Math.ceil(ms / dt)), xs = [];
    for (let k = 0; k <= N; k++) { const v = Math.min(1, (k * dt) / ms); xs.push(from + (to - from) * (eased ? ease3(warp ? warp(v) : v) : v)); }
    return xs;
  }
  // ---- a glide's pace warp (#2820): the glide's place is x = from + (to - from) ease3(h(v)), h: [0, 1] -> [0, 1] increasing, with h = v
  // when no warp is asked for. tau(x): the front's time, nondecreasing in the place x in [0, 1] past from, 0 where nothing is held back;
  // a glide of `frames` frames moves it by at most cap a frame: h' = min(c, cap frames / (d tau / d h)) over n cells of h, the same c
  // everywhere, chosen so that h(1) = 1 (the time held back in the window is made up by the rest of the glide, at c times its pace).
  // That speed steps where the front starts and ends: it is smoothed, its minimum over 2 r cells either side and then two box
  // blurs of r cells, so no cell's speed is above its own limit (a blurred cell reaches 2 r cells away, whose minimum over 2 r
  // cells includes the cell) and the steps between cells are small. -> {h, c, speeds, L} (speeds: each cell's, L: its limit) or null
  // where the glide cannot be paced so (c would be under 1)
  function paceWarp(tau, frames, cap, n = 320) {
    const ts = [];
    for (let i = 0; i <= n; i++) ts.push(tau(ease3(i / n)));
    const L = [];
    for (let i = 0; i < n; i++) L.push((cap * frames) / Math.max(n * Math.abs(ts[i + 1] - ts[i]), 1e-12));
    const r = Math.max(1, Math.round(n / 30));
    const blur = (a) => a.map((_, i) => { const lo = Math.max(0, i - r), hi = Math.min(n - 1, i + r); let t = 0; for (let j = lo; j <= hi; j++) t += a[j]; return t / (hi - lo + 1); });
    const speeds = (c) => {
      const m = L.map((l) => Math.min(c, l)), e = m.map((_, i) => { let v = Infinity; for (let j = Math.max(0, i - 2 * r); j <= Math.min(n - 1, i + 2 * r); j++) v = Math.min(v, m[j]); return v; });
      return blur(blur(e));
    };
    const total = (c) => { const sp = speeds(c); let t = 0; for (let i = 0; i < n; i++) t += 1 / (n * sp[i]); return t; };
    if (!(total(1e6) <= 1)) return null;
    let lo = 1e-6, hi = 1e6;
    if (total(1) <= 1 + 1e-9) return { h: (v) => v, c: 1, speeds: L.map(() => 1), L };
    for (let k = 0; k < 40; k++) { const mid = Math.sqrt(lo * hi); if (total(mid) > 1) lo = mid; else hi = mid; }
    const c = hi, sp = speeds(c), tv = [0];
    for (let i = 0; i < n; i++) tv.push(tv[i] + 1 / (n * sp[i]));
    const h = (v) => {
      if (!(v > 0)) return 0;
      if (!(v < 1)) return 1;
      let a = 0, b = n;
      while (b - a > 1) { const m = (a + b) >> 1; if (tv[m] <= v) a = m; else b = m; }
      return Math.min(1, (a + (v - tv[a]) / (tv[a + 1] - tv[a])) / n);
    };
    return { h, c, speeds: sp, L };
  }
  const aheadIndex = (el, dt, N) => Math.max(0, Math.min(N, Math.floor(el / dt)));
  return { make, glider, ease3, ease3inv, aheadPlaces, aheadIndex, paceWarp };
});
export { HomRange, HomRange as 'module.exports' };
