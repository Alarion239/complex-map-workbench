'use strict';
// GLSL parity of the inverse renderer (SPEC 12.2), page script of dist/glsl-inverse-test.html
// (test/make_glsl_inverse_test.py), driven by test/glsl_inverse_cmd.js through a CDP daemon.
//
//  walk   random eligible chains (every catalog type, random parameters, cuts and sheets, 1-3 steps, and the custom
//         formulas of SPEC 12.1 (a)) x random shapes x random view points: a recording program (the production
//         lib, INV_HEAD and walker, with the IX_RECORD hook) writes the first 8 visited leaves of each test point
//         (z, range level in px, sqrt|det dz/dw|), the visited / covering counts and the front keys; compared with
//         Inverse.enumerate in walk order: |dz| <= 2e-3 (1 + |z|), d lvl <= 0.05 px + LVL_REL |lvl| (+ lvlTol's float32 term for a
//         chain with a Complex power step of |alpha| < 1), coverage to 0.03,
//         the same visited count; |J| to 5e-3 and the keys D to 2e-3 where float32 resolves them (D <= 16 and
//         1e-15 < |J| < 1e15; the deeper leaves are counted in skipped.deepLeaves). A point is skipped when the CPU's leaf paths change within
//         2e-4 (1 + |w|) of it (a cut, a window or a range boundary: float32 decides those differently) or when a
//         member's range level lies within 0.02 px of the -1 px ramp.
//  clip   ixShapeClip against Region.shapeClip on random lines per shape kind (complements included; a line float32
//         cannot place, one whose crossings its inputs' float32 rounding moves past the tolerance, left out)
//  key    ixSheetKey's distance term log2(1 + x) against Inverse.sheetKey (float64) for x from 1e-6 to 50, within 4e-7 of D
//         (#3939: float32's rounding of 1 + x drew near-tied sheets' boundary as a sawtooth)
//  sector ixRangeAdd's range kind 4 (a root's sector, #3192) against InvPatterns.sectorRange: the whole plane through
//         z^(1/n) branch k into exp's or sin's glide family, the members' range (the whole line) and start member for the
//         bases of random pixels of the pane and of pixels by the family's log pole; equal, or one member apart where
//         float32 cannot place the apex member's half on its side of a whole number
//  fs     REGION_FS(false / true) byte-identical to the fixtures (SPEC 6.1; patterns 0-8 since P3)
//  rev    Γ's glide frame by its series-reversion table (#1937: Inverse.homOps with revOf, a REV op between two AFFs after a
//         BLEND; a plan of other ops fails) at u = 0.5, 0.75 and 0.999, and at u = 5e-4, below Γ's zoom's t0, where the
//         BLEND mixes the table's preimage at t0 with the pixel (#2901; the table's blend box its S), over a rectangle
//         that covers the table's box: the recording
//         program's leaves against Inverse.enumerate's at random points of the window, as the walk compares them (z
//         and |dz/dw| (ixScale's √|det J|) within 2e-3 (1 + |·|), the same visited count; a point whose CPU leaf paths
//         change within 2e-4 (1 + |w|) skipped)
//  flip   12.1 (l): poly 1,0,0,0,-1,0 <-> 1,0,0,0,0,5, rational q 1,0 <-> 0,1, a Mobius map through degeneracy, at a constant
//         forward key: the inverse key changes, the program drawn is the one of the current inverse key (its source
//         is the current info's lib + walker), the forward uChain layout is unchanged, every frame draws (inverse when
//         eligible and compiled, else the forward mesh)
window.__invTestRun = async (opts = {}) => {
  const R = window.__invTest = { done: false, cases: 0, eligibleCases: 0, programs: new Set(), waitMs: 0, points: 0, compared: 0, leaves: 0, skipped: { discontinuous: 0, ramp: 0, nonfinite: 0, ineligible: 0 },
    failCount: 0, fails: [], byChain: {}, lvlRel: {}, clip: null, fs: null, flip: null, ms: 0, errors: [], pending: [],
    rational: { chains: 0, cases: 0, eligibleCases: 0, compared: 0, leaves: 0, failCount: 0, kinds: {} } };   // the rational custom chains alone
  const t0 = performance.now();
  const C = CX.C;
  let seed = opts.seed || 20261019;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const rf = (a, b) => a + rnd() * (b - a);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const num = (x) => String(+x.toFixed(3));
  const cxs = (re, im) => (im === 0 ? num(re) : `${num(re)}${im < 0 ? '-' : '+'}${num(Math.abs(im))}i`);
  const rcx = (r = 2) => cxs(rf(-r, r), rf(-r, r));
  const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  const CUTS = [0, 90, -45, 180, 270, -180, 30];
  function randParams(type) {
    switch (type) {
      case 'mul': case 'add': return { c: rcx() };
      case 'affine': return { a: rcx(), b: rcx() };
      case 'mobius': return { a: rcx(), b: rcx(), c: rcx(), d: rcx() };
      case 'blaschke': { const r = rf(0, 0.95), a = rf(-Math.PI, Math.PI); return { a: cxs(r * Math.cos(a), r * Math.sin(a)), phi: ri(-180, 180) }; }
      case 'pown': return { n: pick([-7, -3, -2, -1, 2, 3, 4, 5, 9, 12, 16]) };
      case 'root': return { n: ri(2, 7), cut: pick(CUTS), k: ri(-3, 4) };
      case 'powa': return { alpha: rnd() < 0.4 ? num(rf(-3, 3)) : rnd() < 0.5 ? rcx(2) : pick(['i', '0.3+i', '-0.2+0.8i', '2i', '0.5i']), cut: pick(CUTS), k: ri(-2, 2) };
      case 'log': return { cut: pick(CUTS), k: ri(-2, 2) };
      case 'ijouk': return { branch: pick(['exterior', 'interior']) };
      case 'poly': { const d = ri(1, 2); return { co: Array.from({ length: d + 1 }, () => rcx(1.5)).join(', ') }; }
      case 'rational': { return rnd() < 0.5 ? { p: `${rcx(1.5)}, ${rcx(1.5)}, ${rcx(1.5)}`, q: `${rcx(1.5)}, 0, ${rcx(1.5)}` } : { p: `${rcx(1.5)}, ${rcx(1.5)}`, q: `${rcx(1.5)}, ${rcx(1.5)}` }; }
      default: return {};
    }
  }
  // the custom formulas of SPEC 12.1 (a)
  const CUSTOM = [['e^{1/z}', 180], ['z^{i}', 180], ['\\sqrt{z}+1', 180], ['2^{z}', 180], ['\\log(z-1)', 90], ['\\cot z', 180], ['\\frac{1}{z^2}', 180],
    ['\\sin(2z+1)', 180], ['\\overline{z}^2', 180], ['(z+1)^{1.5}', 60], ['\\sqrt[3]{z}', -90], ['\\arcsin(z)/2', 180], ['\\operatorname{artanh}(z)', 180],
    ['3-\\frac{2}{z+i}', 180], ['i^{z}', 180], ['\\sec(z)', 180], ['(1+i)z^{0.7}', 150], ['e^{z^2}', 180], ['\\log(\\log z)', 180], ['\\csc z', 180], ['\\coth(z)', 180],
    ['z^{17.5}', 180], ['-\\tanh(z)', 180], ['\\cosh(z/2)', 180], ['\\arctan z', 180], ['\\operatorname{arcosh} z', 180], ['\\arccos(z)', 180], ['\\operatorname{arsinh}(z)', 180],
    ['\\exp(z)-1', 180], ['\\sinh(z)', 180], ['\\sqrt[2.5]{z}', 180], ['z', 180], ['(2-z)^{-1}', 180]];
  // (the zeros-and-poles step, 2026-10-22, has its own chains below: the random catalog chains keep their sequence)
  // (and Γ and ζ, issue #4: no inverse enumerator, X → Y uses the sphere-mesh fallback)
  // (and the Series and Recurrence steps, issues #5 and #6, Φ_M and φ_c, issue #260: left out so the random chains keep
  // their sequence, as in glsl_test.js)
  const TYPES = Object.keys(Funcs.DEFS).filter((t) => t !== 'deriv' && t !== 'custom' && t !== 'zp' && t !== 'gamma' && t !== 'zeta' && t !== 'series' && t !== 'recurrence' && t !== 'dh' && t !== 'bottcher');
  const chains = [];
  for (const [e, cut] of CUSTOM) chains.push({ name: `custom ${e}`, steps: [St('custom', { expr: e, cut })] });
  for (const t of TYPES) chains.push({ name: `default ${t}`, steps: [St(t)] });
  const NCH = opts.chains ?? 300;
  for (let i = 0; chains.length < NCH + CUSTOM.length + TYPES.length && i < 20 * NCH; i++) {
    const len = rnd() < 0.5 ? 1 : rnd() < 0.7 ? 2 : 3;
    const steps = [];
    for (let j = 0; j < len; j++) { const t = pick(TYPES); steps.push(St(t, rnd() < 0.75 ? randParams(t) : {})); }
    const built = steps.map(Funcs.build);
    if (!Inverse.planChain(steps, built).ok) continue;
    chains.push({ name: `rand#${i} ${steps.map((s) => s.type).join('>')}`, steps });
  }
  // rational parts in which z occurs more than once (SPEC 3.3 rev 3: RAT2, QUAD, MOB, IPOW > R), example 9 first;
  // then random degree <= 2 rational formulas, alone and inside chains (opts.rational: false leaves them out)
  if (opts.rational !== false) {
    let rs = (opts.seed || 20261019) ^ 0x5eed;   // an own stream: the catalog chains and the shapes keep their random sequence
    const rr = () => { rs |= 0; rs = rs + 0x6D2B79F5 | 0; let t = Math.imul(rs ^ rs >>> 15, 1 | rs); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const rrf = (a, b) => a + rr() * (b - a), rpick = (arr) => arr[Math.floor(rr() * arr.length)];
    const RATIONAL = ['\\frac{z^2-1}{z^2+1}', '(z+1/z)/2', 'z^2+2z', '\\frac{(z-1)(z-2i)}{z-0.5}', '\\frac{z^2+z}{z^2+1}', '\\frac{1}{z}+\\frac{1}{z+1}',
      '\\frac{z}{z^2+1}', '\\frac{z+1/z}{z-1/z}', '\\frac{z^2-1}{z-1}', '\\log\\frac{z-1}{z+1}', '\\sqrt{z^2-1}', '\\left(\\frac{z-i}{z+i}\\right)^3',
      'e^{z+\\frac{1}{z}}', '\\sin(z+1/z)', 'z^3+\\frac{1}{z^3}', '\\frac{z^4-1}{z^4+1}', '\\frac{(1+i)z^2-3}{(2-i)z^2+z-0.5i}'];
    for (const e of RATIONAL) chains.push({ name: `rational ${e}`, steps: [St('custom', { expr: e, cut: 180 })] });
    const rcs = () => { const z = CX.C(rrf(-2, 2), rrf(-2, 2)); return `(${num(z.re)}${z.im < 0 ? '-' : '+'}${num(Math.abs(z.im))}i)`; };
    const forms = [() => `\\frac{${rcs()}z^2+${rcs()}z+${rcs()}}{${rcs()}z^2+${rcs()}z+${rcs()}}`, () => `\\frac{(z-${rcs()})(z-${rcs()})}{z-${rcs()}}`,
      () => `${rcs()}z+\\frac{${rcs()}}{z-${rcs()}}`, () => `\\frac{${rcs()}}{z-${rcs()}}+\\frac{${rcs()}}{z-${rcs()}}`, () => `${rcs()}z^2+${rcs()}z`];
    const NR = opts.rationalRandom ?? 24;
    for (let i = 0, made = 0; made < NR && i < 10 * NR; i++) {
      const steps = [St('custom', { expr: forms[i % forms.length](), cut: 180 })];
      if (i % 3 === 1) steps.unshift(St(rpick(['mobius', 'exp', 'sin', 'affine', 'log']), {}));
      if (i % 3 === 2) steps.push(St(rpick(['pown', 'exp', 'log', 'mobius', 'root']), {}));
      if (!Inverse.planChain(steps, steps.map(Funcs.build)).ok) continue;
      chains.push({ name: `rand-rational#${i} ${steps.map((x) => x.type === 'custom' ? x.params.expr : x.type).join(' > ')}`, steps });
      made++;
    }
  }
  // the zeros-and-poles step at degree <= 2 (MOB, AFF, QUAD, RAT2), alone and inside chains (no random draws)
  if (Funcs.DEFS.zp && opts.zp !== false) {
    const ZPS = [{}, { a: '2i', zeros: '1+i', poles: '-0.5' }, { a: '1', zeros: '', poles: '0.3-i' }, { a: '-1', zeros: '1, i', poles: '' },
      { a: '0.5', zeros: '1+i, -2', poles: '0.25i, 3' }, { a: '1', zeros: '0, 0', poles: '' }, { a: '1.5-0.5i', zeros: '-0.4+0.9i, 1.2', poles: '0.1' }];
    ZPS.forEach((p, i) => chains.push({ name: `zp#${i} ${JSON.stringify(p)}`, steps: [St('zp', p)] }));
    chains.push({ name: 'zp > exp', steps: [St('zp', ZPS[1]), St('exp')] });
    chains.push({ name: 'mobius > zp', steps: [St('mobius'), St('zp', ZPS[4])] });
    chains.push({ name: 'zp > zp', steps: [St('zp', ZPS[0]), St('zp', ZPS[3])] });
  }
  // a plane past a d/dz step, as the steps view plans it: the steps before the d/dz off and the derivative of their
  // composition in the d/dz's place (Funcs.derivativeStep for one step, Funcs.chainDerivativeStep for more); gallery
  // example 15, [z³ - 3z, d/dz], at plane w₂ (no derivative step throws: the chain is never left out, nor planned as
  // the identity)
  {
    const f = St('custom', { expr: 'z^3-3z', cut: 180 }), d = Funcs.derivativeStep(f);
    if (!d || !d.step) throw new Error('d/dz chain: ' + ((d && d.error) || 'no derivative'));
    chains.push({ name: 'd/dz of z^3-3z (the step off, its derivative after it)', steps: [Object.assign({}, f, { on: false }), Object.assign({ on: true }, d.step)] });
    // (a step after the d/dz, as a glide past it plans the chain: M(w) = (w - 1)/(w + 1), whose pole lies on the plane)
    chains.push({ name: 'd/dz of z^3-3z > mobius', steps: [Object.assign({}, f, { on: false }), Object.assign({ on: true }, d.step), St('mobius', { a: '1', b: '-1', c: '1', d: '1' })] });
    // (more than one step before the d/dz: the chain rule composed into one formula, Funcs.chainDerivativeStep;
    // [z + i/2, z³, 2z], D = 6 (z + i/2)²)
    const before = [St('add', { c: '0.5i' }), St('pown', { n: 3 }), St('mul', { c: '2' })], dc = Funcs.chainDerivativeStep(before);
    if (!dc || !dc.step) throw new Error('d/dz chain: ' + ((dc && dc.error) || 'no derivative'));
    chains.push({ name: 'd/dz of z+i/2 > z^3 > 2z (the steps off, the composed derivative after them)', steps: before.map((x) => Object.assign({}, x, { on: false })).concat([Object.assign({ on: true }, dc.step)]) });
  }
  // degree 3 in closed form (RAT3, Cardano's roots polished): a cubic polynomial, rational maps of degree 3 (the catalog's,
  // formulas, zeros and poles), and a cubic inside a chain
  chains.push({ name: 'cubic poly (1-i)z^3+2z^2+0.5iz-1', steps: [St('poly', { co: '1-i, 2, 0.5i, -1' })] });
  chains.push({ name: 'cubic rational (z^3+1)/z', steps: [St('rational', { p: '1, 0, 0, 1', q: '1, 0' })] });
  chains.push({ name: 'cubic rational (z^3+1)/(z^2-4)', steps: [St('custom', { expr: '\\frac{z^3+1}{z^2-4}', cut: 180 })] });
  chains.push({ name: 'cubic zp zeros 1, 2i poles 0, 3, -1', steps: [St('zp', { a: '1', zeros: '1, 2i', poles: '0, 3, -1' })] });
  chains.push({ name: 'cubic z^3-2z+1 > exp', steps: [St('poly', { co: '1, 0, -2, 1' }), St('exp')] });
  // (its value at infinity, 1, inside the views: about w = 1 the cubic's leading coefficient vanishes and one root runs off)
  chains.push({ name: 'cubic rational (z^3+1)/(z^3-2z+0.5)', steps: [St('custom', { expr: '\\frac{z^3+1}{z^3-2z+0.5}', cut: 180 })] });
  // degree 4 in closed form (RAT4, Ferrari's roots through the cubic, polished): a quartic polynomial, rational maps of
  // degree 4 (one with its value at infinity, 1, inside the views), zeros and poles, and a quartic inside a chain
  chains.push({ name: 'quartic poly z^4+z^3-2z+1', steps: [St('poly', { co: '1, 1, 0, -2, 1' })] });
  chains.push({ name: 'quartic rational z^3+1/z', steps: [St('custom', { expr: 'z^3+\\frac{1}{z}', cut: 180 })] });
  chains.push({ name: 'quartic rational (z^4+1)/(z^4-z^2+2z)', steps: [St('custom', { expr: '\\frac{z^4+1}{z^4-z^2+2z}', cut: 180 })] });
  chains.push({ name: 'quartic zp zeros 1, 2, i poles 0, 3, 4, -i', steps: [St('zp', { a: '1', zeros: '1, 2, i', poles: '0, 3, 4, -i' })] });
  chains.push({ name: 'quartic mobius > (1-i)z^4+2z^3+0.5iz-1', steps: [St('mobius'), St('poly', { co: '1-i, 2, 0, 0.5i, -1' })] });
  // degree 5 to 12 by Aberth's iteration (RAT<n>): rational maps of degree 5 (a formula, the catalog's, zeros and poles),
  // of degree 6 with its value at infinity inside the views, and of degree 12
  chains.push({ name: 'rat5 rational (z^5+z)/(2z^2-1)', steps: [St('custom', { expr: '\\frac{z^5+z}{2z^2-1}', cut: 180 })] });
  chains.push({ name: 'rat5 catalog rational (z^5+1)/(z^2+z)', steps: [St('rational', { p: '1, 0, 0, 0, 0, 1', q: '1, 1, 0' })] });
  chains.push({ name: 'rat5 zp zeros 1, 2, i, -i, 0.5 poles 0, 3', steps: [St('zp', { a: '1', zeros: '1, 2, i, -i, 0.5', poles: '0, 3' })] });
  chains.push({ name: 'rat6 rational (z^6+z)/(z^6-z^2+2)', steps: [St('custom', { expr: '\\frac{z^6+z}{z^6-z^2+2}', cut: 180 })] });
  chains.push({ name: 'rat12 rational (z^12+z)/(z^2-3)', steps: [St('custom', { expr: '\\frac{z^{12}+z}{z^2-3}', cut: 180 })] });
  // two periodic families on the whole plane (the steps view's Everywhere; Inverse.prepare's outer prefix stop and leaf
  // total, granted at K 3): every case's shape is the whole plane, and no exact-form disc follows
  for (const [a, b] of [['sin', 'exp'], ['exp', 'exp'], ['sin', 'sin'], ['cos', 'exp'], ['exp', 'sin']]) chains.push({ name: `whole ${a} > ${b}`, steps: [St(a), St(b)], whole: true });
  // ---- shapes ----
  const SH = [];
  const GDISC = typeof Constr !== 'undefined' && opts.gdisc !== false;   // (the exact-form discs, when constr.js is loaded)
  function randShape(id) {
    const c = [rf(-2.5, 2.5), rf(-2.5, 2.5)], k = pick(['disc', 'disc', 'rect', 'halfplane', 'halfplane', 'sector', 'sector', 'annulus', 'polygon', 'polygon', 'cdisc', 'chalf', 'cpoly', 'formula']);
    return shapeOfKind(id, k, c);
  }
  function shapeOfKind(id, k, c) {
    switch (k) {
      // a 3-point disc in its exact form (s._g: TKIND 8, the clip piece 'g'): near-collinear
      // points (radius up to 1e7), a far first point (the anchor 1e4 away from the window), and the complement
      case 'gdisc': case 'gfar': case 'gcomp': {
        const o = k === 'gfar' ? [rf(-1, 1) * 1e4, rf(-1, 1) * 1e4] : c, a = rf(0, 2 * Math.PI), L = rf(0.5, 2), h = k === 'gfar' ? 0 : L * 10 ** rf(-7, 0);
        const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]];
        let P = [o[0] - L * u[0], o[1] - L * u[1]], Q = [o[0] + h * n[0], o[1] + h * n[1]], R = [o[0] + L * u[0], o[1] + L * u[1]];
        if (k === 'gfar') { const d = [c[0] - o[0], c[1] - o[1]], D = Math.hypot(d[0], d[1]); Q = [o[0] + d[0] * (1 + 0.3 / D), o[1] + d[1] * (1 + 0.3 / D)]; P = [o[0] + n[0] * 0.5, o[1] + n[1] * 0.5]; R = [o[0] - n[0] * 0.5, o[1] - n[1] * 0.5]; }
        let G = Constr.circle3(P, Q, R);
        if (!G || G.A === 0) return { id, kind: 'disc', c, r: rf(0.2, 2) };
        if ((G.A < 0) !== (k === 'gcomp')) G = { A: -G.A, B: [-G.B[0], -G.B[1]], C: -G.C, o: G.o.slice() };
        const g = Constr.geomOf(G);
        return { id, kind: 'disc', c: g.c, r: g.r, complement: G.A < 0 ? true : undefined, _g: G, def: { op: 'circle3' } };
      }
      case 'disc': return { id, kind: 'disc', c, r: rf(0.2, 2) };
      case 'cdisc': return { id, kind: 'disc', c, r: rf(0.2, 1.5), complement: true };
      case 'rect': return { id, kind: 'rect', a: c, b: [c[0] + rf(-3, 3), c[1] + rf(-3, 3)] };
      case 'halfplane': case 'chalf': { const a = rf(0, 2 * Math.PI); return { id, kind: 'halfplane', a: c, b: [c[0] + Math.cos(a), c[1] + Math.sin(a)], complement: k === 'chalf' }; }
      case 'sector': return { id, kind: 'sector', c, r: rnd() < 0.5 ? 0 : rf(0.5, 2.5), t1: ri(-180, 180), t2: ri(-180, 180) };
      case 'annulus': { const r1 = rf(0.1, 1); return { id, kind: 'annulus', c, r1, r2: r1 + rf(0.2, 1.5) }; }
      case 'polygon': case 'cpoly': {
        const n = ri(3, 12), R = rf(0.4, 2), pts = [];
        const convex = k === 'cpoly' || rnd() < 0.5;
        for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, rr = convex ? R : R * rf(0.4, 1); pts.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]); }
        return { id, kind: 'polygon', pts, complement: k === 'cpoly' };
      }
      case 'formula': return { id, kind: 'formula', expr: pick(['|\\Im z|<1', '\\Re z>0, |\\Im z|<2', '|\\Re z|<\\frac{\\pi}{2}, \\Im z>0', '|z|<2']) };
    }
    return null;
  }
  // ---- GL ----
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  if (!GLR.ok && !GLR.init(cv)) { R.errors.push('no webgl2'); R.done = true; return R; }
  const gl = GLR.gl;
  GLR.begin(64, 64);
  const NP = 64, ROWS = 18;
  const mkTex = (w, h) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    return t;
  };
  const inTex = mkTex(1024, 2), outTex = mkTex(1024, 24);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, outTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const PRE = `uniform highp sampler2D uW;
int ixRecN; int ixRecRow; vec4 ixRecOut;
#define IX_RECORD(L, D, cov) { if (ixRecRow < 8 && ixRecN == ixRecRow) ixRecOut = vec4(L.u, L.lvl, ixScale(L.J)); if (ixRecRow >= 10 && ixRecN + 10 == ixRecRow) ixRecOut = vec4(s, cv, D, facing ? 1.0 : 0.0); ixRecN++; }
`;
  const MAIN_WALK = `
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uW, ivec2(c.x, 0), 0);
  ixRecRow = c.y; ixRecN = 0; ixRecOut = vec4(0.0, 0.0, -3e38, -1.0);
  ixDwX = vec2(t.z, 0.0); ixDwY = vec2(0.0, t.z); ixPix = t.z;
  nb = 0; nCov = 0; U = 0.0; ixTailInf = false; ixTr = 1.0; ixLastOk = false; ixLastFin = false; ixLastD = 0.0; ixLastZ = vec2(0.0);
  invWalk(t.xy);
  ixTieOrder();
  if (c.y == 8) o = vec4(float(ixRecN), float(nCov), U, float(nb));
  else if (c.y == 9) o = vec4(nb > 0 ? bD[0] : -1.0, nb > 1 ? bD[1] : -1.0, nb > 2 ? bD[2] : -1.0, ixTailInf ? 1.0 : 0.0);
  else o = ixRecOut;
}
`;
  const MAIN_CLIP = `
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uW, ivec2(c.x, 0), 0);
  float m = texelFetch(uW, ivec2(c.x, 1), 0).x;
  float lo, hi, hlo, hhi;
  ixShapeClip(t.xy, t.zw, m, lo, hi, hlo, hhi);
  o = vec4(lo, hi, hlo, hhi);
}
`;
  // the members of generic NEWT op 0 (NB members) for each pixel's w, as the NEWT roots pass writes them: member m at
  // target m >> 1, .xy for even m and .zw for odd m, IX_NR_NONE where it is not kept
  const MAIN_MEMBERS = (NB) => `
void main() {
  vec2 f = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw;
  vec2 w = uCenter + (f * uInvScale + uCenterLo);
  ixPixW = w; ixNrTexel = ivec2(gl_FragCoord.xy - uVp.xy);
  ix0_roots(w, uInv[0].x, -1);
  vec2 q[${NB + (NB & 1)}];
  for (int m = 0; m < ${NB + (NB & 1)}; m++) q[m] = m < ${NB} && ix0_k[m < ${NB} ? m : 0] ? ix0_r[m < ${NB} ? m : 0] : vec2(3.0e38);
  o = vec4(q[0], q[1]);
${Array.from({ length: Math.ceil(NB / 2) - 1 }, (_, k) => `#if IX_NR_N > ${k + 1}
  o${k + 1} = vec4(q[${2 * k + 2}], q[${2 * k + 3}]);
#endif`).join('\n')}
}
`;
  // the range of the op whose range kind is 4 (a root's sector) for each point's base (xy) and member step (zw): lo, hi
  // and the start member, as ixRangeAdd answers them (its Lf is not read for kind 4)
  const MAIN_SECTOR = `
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uW, ivec2(c.x, 0), 0);
  float lo = 1.0, hi = 0.0, hlo, hhi, ms = 0.0;
  Lf L;
  for (int j = 0; j < uIxRK.length(); j++) if (uIxRK[j] == 4) { ixRangeAdd(j, L, t.xy, t.zw, vec2(0.0), lo, hi, hlo, hhi, ms); break; }
  o = vec4(lo, hi, ms, 0.0);
}
`;
  // the sheet key D of each pixel's point (ixSheetKey, the walk's: a leaf at the start, finite)
  const MAIN_KEY = `
void main() {
  vec2 z = texelFetch(uW, ivec2(int(gl_FragCoord.x), 0), 0).xy;
  o = vec4(ixSheetKey(z, true, ixStart(z)), 0.0, 0.0, 0.0);
}
`;
  const EXTRA_WALK = { pre: PRE, main: MAIN_WALK }, EXTRA_CLIP = { pre: PRE, main: MAIN_CLIP }, EXTRA_SECTOR = { pre: PRE, main: MAIN_SECTOR }, EXTRA_KEY = { pre: PRE, main: MAIN_KEY };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // f() (a draw) until its program leaves 'pending', for up to WAIT_MS by the clock: Windows' software renderer
  // (WARP) can take longer for one program than 4000 tries 3 ms apart (12-16 s), which ended random cases 'gpu pending';
  // a case whose program is still 'pending' after WAIT_MS did not run: its name goes in R.pending, not R.errors (gpuFailed),
  // and ci/glsl.js decides what it means on the renderer the page ran on (settlePending). R.waitMs: the longest wait
  // (the flip test's programs wait up to FLIP_WAIT_MS: in the core tier the walk is short, so on Windows they are
  // still compiling, behind the walk's, when the flip test needs them, and one took over 120 s on WARP; its checks are
  // about program identity, not compile time). opts.waitMs: WAIT_MS for one run (a check of the pending record)
  const WAIT_MS = opts.waitMs ?? 120000, FLIP_WAIT_MS = 480000;
  async function untilCompiled(f, wait = WAIT_MS) {
    const t = performance.now();
    let r = f();
    while (r === 'pending' && performance.now() - t < wait) { await sleep(3); r = f(); }
    R.waitMs = Math.max(R.waitMs, Math.round(performance.now() - t));
    return r;
  }
  // a case's GPU run that did not draw (g.error): a program still pending after the wait is the case's name in R.pending, any
  // other state an error in R.errors, `what` then `text` (default ': gpu ') then the state
  const gpuFailed = (what, g, text = ': gpu ') => { if (g.error === 'pending') R.pending.push(what); else R.errors.push(what + text + g.error); };
  // runs the program with st.extra on n points; rows = output rows
  async function gpuRun(st, data, n, rows) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, inTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 2, gl.RGBA, gl.FLOAT, data);
    const draw = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.viewport(0, 0, n, rows);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, inTex);
      const r = GLR.drawInverse(st);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.enable(gl.BLEND);
      return r;
    };
    const r = await untilCompiled(draw);
    if (r !== 'drawn') return { error: r };
    const out = new Float32Array(n * rows * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.readPixels(0, 0, n, rows, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { out };
  }
  const isF = (z) => z && Number.isFinite(z.re) && Number.isFinite(z.im);
  const cabs = (z) => Math.hypot(z.re, z.im);
  // The level's tolerance in px: 0.05 + LVL_REL |lvl|, and for a chain whose inverse raises to a power 1/|alpha| > 1 (a Complex power
  // step with |alpha| < 1) the float32 resolution of the points that power amplifies: (cond - 1) ulps of |w| in the output
  // plane, in px (pix is the px in that plane's units). cond is the product of those 1/|alpha| over the chain; 1 for every other
  // chain, whose tolerance is the plain one. A step that is off (on: false) is no part of the chain. WARP (Direct3D 11's software renderer)
  // gave gaps of 0.43 and 0.44 px at levels of 811 and 954 on a chain with alpha 0.008 (cond 125, pix 2.3e-5, |w| 1.0): about 85 ulps of
  // w, where SwiftShader's gap is one ulp of the level (6e-5 px)
  // LVL_REL is 3e-4, one approximate reciprocal's relative error (2^-12 = 2.4e-4) with 23 % over it. WARP's level (Direct3D 11's software
  // renderer) is off by 2.1e-4 of the level on a chain with a Complex power step of alpha -0.2+0.8i and a sine, rand#293 (gaps of 0.123,
  // 0.122 and 0.119 px at levels of 594, 613 and 599; cond 1.2, whose float32 term is 8e-6 px there), by 5.9e-5 on rational \sqrt{z^2-1}
  // at a level of 66098 and by 3.1e-5 or less on every other chain at levels from LVL_REL_MIN (R.lvlRelTop); below that the gaps WARP
  // shows (up to 7e-4 of a level of 51 to 62) are inside the 0.05 px, or the conditioning term, of the rule. SwiftShader's gap is one
  // ulp of the level
  const LVL_REL = 3e-4;
  const F32_ULP = 2 ** -23;
  const condTol = (w, pix, cond) => (cond - 1) * F32_ULP * cabs(w) / pix;
  const lvlTol = (cl, w, pix, cond, rel = LVL_REL) => 0.05 + rel * Math.abs(cl) + condTol(w, pix, cond);
  // The coverage's tolerance: 0.03, and the same float32 term of the chain's conditioning: a coverage is 0.5 + s, s the signed distance
  // in px (clamped to a ramp of one px), so a point that power moves by that many px moves its coverage by as much. WARP gave a
  // coverage of 0.144 where the CPU's is 0 (s -0.356 and -0.626 px) on the chain with alpha 0.008 (cond 125, pix 3.8e-5, |w| 1.0):
  // 0.27 px, inside the 0.39 px that term allows there
  const cvTol = (w, pix, cond) => 0.03 + condTol(w, pix, cond);
  // (levels from LVL_REL_MIN px are listed by their relative gap, per chain: above the floor of 0.05 px the gaps are relative; the result keeps the twelve worst chains, R.lvlRelTop)
  const LVL_REL_MIN = 500;
  const condOf = (steps, built) => steps.reduce((c, st, i) => (st.type === 'powa' && st.on !== false && built[i] && built[i].vals && built[i].vals.alpha ? c * Math.max(1, 1 / cabs(built[i].vals.alpha)) : c), 1);
  // o.members: the kept members of the step's generic NEWT op 0 at the GRID x GRID points of the window (o.grid), as the GPU's
  // NEWT roots pass writes them (the pixel centres are the points), against Inverse's op.pre(w): z, index m, and for a GPU
  // member its residual |H_t(z) - w| / (1 + |w|)
  async function nrMembers(o, steps, built, planBuilt, plan, prep, st0) {
    const NB = 2 + Inverse.NEWT_LADDER.length, G = o.grid, inv = GLChain.buildInverse(steps, planBuilt);
    inv.nr = { j: 0, targets: Math.ceil(NB / 2), main: MAIN_MEMBERS(NB) };
    const view = { cx: (o.win.x0 + o.win.x1) / 2, cy: (o.win.y0 + o.win.y1) / 2, s: G / (o.win.x1 - o.win.x0) };
    const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape: o.shape, inv, view, dpr: 1, pw: G, ph: G, t: o.hom, look: { alpha: 1, alphaOwn: 1 } };
    const reads = [];
    const draw = gl.drawArrays;
    gl.drawArrays = function (...a) {
      draw.apply(this, a);
      if (!reads.length) for (let k = 0; k < inv.nr.targets; k++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); const buf = new Float32Array(4 * G * G); gl.readPixels(0, 0, G, G, gl.RGBA, gl.FLOAT, buf); reads.push(buf); }
    };
    let r;
    try { r = await untilCompiled(() => { const q = GLR.newtRoots(st); return q.state === 'drawn' ? 'drawn' : q.state === 'pending' ? 'pending' : q.state; }); } finally { gl.drawArrays = draw; }
    if (r !== 'drawn') return { error: r };
    // (the roots pass writes every root of H_t = w: the CPU's op with the zoom's certificate off, Inverse.setCertOn, which
    // otherwise keeps the continuing root alone where it holds; the certificate picks among the roots after the pass)
    Inverse.setCertOn(false);
    const op = Inverse.homOps(built[0], o.hom).ops.find((q) => q.kind === 'NEWT'), Hh = built[0].hom(o.hom);
    Inverse.setCertOn(true);
    const out = [];
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        const w = [o.win.x0 + (i + 0.5) * (o.win.x1 - o.win.x0) / G, o.win.y0 + (j + 0.5) * (o.win.y1 - o.win.y0) / G];
        const px = j * G + i, gpu = [];
        for (let m = 0; m < NB; m++) { const b = reads[m >> 1], q = 4 * px + 2 * (m & 1); if (Math.abs(b[q]) < 1e37) gpu.push([b[q], b[q + 1], m, CX.abs(CX.sub(Hh(C(b[q], b[q + 1])), C(w[0], w[1]))) / (1 + Math.hypot(w[0], w[1]))]); }
        out.push({ w, gpu, cpu: op.pre(C(w[0], w[1])).map((m) => [m.u.re, m.u.im, m.m]) });
      }
    }
    return out;
  }
  // ---- one case (debugging): opts.single = {steps: [[type, params]], shape, win, pts, pix, alpha} ----
  if (opts.single) {
    const o = opts.single, steps = o.steps.map(([t, p]) => St(t, p)), built = steps.map(Funcs.build);
    // (o.hom: the glide's frame at u = o.hom, the inverse of each step's homotopy, as the app builds it)
    const planBuilt = o.hom == null ? built : built.map((b) => Inverse.homBuilt(b, Inverse.homOps(b, o.hom)));
    const plan = Inverse.planChain(steps, planBuilt);
    GLR.setChain(GLChain.build(steps, built));
    const prep = Inverse.prepare(plan, { win: o.win, shape: o.shape });
    GLR.packShapes([o.shape], { debounce: false });
    const data = new Float32Array(1024 * 2 * 4);
    o.pts.forEach((w, i) => { data[4 * i] = w[0]; data[4 * i + 1] = w[1]; data[4 * i + 2] = Math.fround(o.pix); });
    const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape: o.shape, look: { alpha: o.alpha, alphaOwn: o.alpha }, extra: EXTRA_WALK };
    // (the homotopy's functions, chainHom, come with the carried colour's program; o.closed: a glide whose ops are closed
    // forms between affine maps (QUAD, RAT3, RAT4) needs none, and its walk is the plain one with the glide's program)
    if (o.hom != null && o.closed) st.inv = GLChain.buildInverse(steps, planBuilt);
    else if (o.hom != null) { st.inv = GLChain.buildInverse(steps, planBuilt); st.extra = Object.assign({ carry: true }, EXTRA_WALK); st.view = { cx: 0, cy: 0, s: 1 }; st.dpr = 1; st.carry = { s: 0, T: 1, an: false }; }
    if (o.members) return nrMembers(o, steps, built, planBuilt, plan, prep, st);
    const g = await gpuRun(st, data, NP, ROWS);
    if (g.error) return { error: g.error };
    const B = GLR.inverseB(o.alpha), K = Math.min(B, GLR.inverseK(o.alpha));
    return o.pts.map((w, i) => ({
      gpu: Array.from({ length: ROWS }, (_, r) => Array.from(g.out.subarray(4 * (r * NP + i), 4 * (r * NP + i) + 4))),
      cpu: Inverse.enumerate(plan, prep, C(w[0], w[1]), Math.fround(o.pix), { K, B, alpha: o.alpha, paths: true }).leaves.slice(0, 8).map((x) => ({ z: [x.z.re, x.z.im], lvl: x.lvl, s: x.s, cv: x.cv, D: x.D, path: x.path })),
      rec: GLR.packShapes([o.shape], { debounce: false }).recs.get(o.shape.id),
    }));
  }
  // ---- walk parity ----
  const SPC = opts.shapesPerChain ?? 2;
  // the first gChains eligible chains take one exact-form disc after their other shapes, on a
  // random stream of its own (the other cases stay the same cases); the GPU packs it at the window's centre, as the app does
  let gSaved = null, gLeft = GDISC ? (opts.gChains ?? 60) : 0;
  R.gWalk = { cases: 0 };
  const LEAN_CASES = opts.leanCases ?? 24;
  R.leanParity = GLR.leanProbe ? { cases: 0, equal: 0, diff: 0, errors: 0, sameProgram: 0 } : null;   // (a build without the lean variant: none)
  // (test/glsl_tiers.js: the whole page, tier all, walks every chain on one random stream, as it always did; a tier or a
  // part walks the chains it keeps, each on a stream seeded by its name, so a chain's cases do not depend on which
  // other chains run; the clip test after the walk starts from the page's seed either way, so its sample does not depend
  // on the chains or on which of them are eligible)
  const legacy = GLSLTiers.LEGACY || (GLSLTiers.TIER === 'all' && GLSLTiers.PARTS === 1), seed0 = opts.seed || 20261019;
  let prevCh = null, prevT = 0;
  Object.assign(R, { partition: GLSLTiers.LEGACY ? 'index' : 'hash', tier: GLSLTiers.TIER, chainMs: {} });
  for (const ch of chains.slice(0, opts.maxCases || Infinity)) {
    if (gSaved !== null) { seed = gSaved; gSaved = null; }
    if (!legacy) {
      if (!GLSLTiers.keep('inverse', ch.name, 0)) continue;
      seed = (seed0 ^ GLSLTiers.hashName(ch.name)) | 0;
    }
    // (a chain's time: from its start to the next one's, the walk having continue at every level)
    if (prevCh) R.chainMs[prevCh] = Math.round(performance.now() - prevT);
    prevCh = ch.name; prevT = performance.now();
    const steps = ch.steps, built = steps.map(Funcs.build);
    const cond = condOf(steps, built);
    const RA = /^(rational|rand-rational)/.test(ch.name) ? R.rational : null;
    const plan = Inverse.planChain(steps, built);
    if (!plan.ok) { R.skipped.ineligible++; continue; }
    if (RA) { RA.chains++; const k = plan.ops.map((o) => o.kind).join('>'); RA.kinds[k] = (RA.kinds[k] || 0) + 1; }
    GLR.setChain(GLChain.build(steps, built));
    const F = (z) => plan.ops.reduce((u, o) => o.fwd(u), z);
    const gx = !RA && !ch.whole && gLeft > 0 ? 1 : 0;
    for (let si = 0; si < SPC + gx; si++) {
      if (si === SPC) { gSaved = seed; seed = (seed ^ 0x5bd1e995) | 0; gLeft--; R.gWalk.cases++; }
      R.cases++; if (RA) RA.cases++;
      const shape = ch.whole ? { id: si + 1, kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true, whole: true }
        : si < SPC ? randShape(si + 1) : shapeOfKind(si + 1, pick(['gdisc', 'gdisc', 'gfar', 'gcomp']), [rf(-1, 1), rf(-1, 1)]);
      const ctr = [rf(-1, 1), rf(-1, 1)], s = rf(40, 120);
      const win = { x0: ctr[0] - 205 / s, x1: ctr[0] + 205 / s, y0: ctr[1] - 258 / s, y1: ctr[1] + 258 / s };
      if (si === SPC && GLR.setFormAnchor) GLR.setFormAnchor([ctr[0], ctr[1]]);
      let prep;
      try { prep = Inverse.prepare(plan, { win, shape, K: ch.whole ? 3 : undefined }); } catch (e) { R.errors.push(`${ch.name}: prepare ${e.message}`); continue; }
      if (!prep.ok) { R.skipped.ineligible++; continue; }
      R.eligibleCases++; if (RA) RA.eligibleCases++;
      const pk = GLR.packShapes([shape], { debounce: false });
      if (!pk.recs.get(shape.id) || !pk.recs.get(shape.id).ok) { R.skipped.ineligible++; continue; }
      // test points: images of random points of the shape, and points around the image of the window centre
      const L = Region.levelOf(shape);
      const imgs = [];
      for (let k = 0; k < 400 && imgs.length < 40; k++) {
        const z = C(rf(win.x0 - 2, win.x1 + 2), rf(win.y0 - 2, win.y1 + 2));
        if (!(L(z) > 0)) continue;
        const w = F(z);
        if (isF(w) && cabs(w) < 1e6) imgs.push(w);
      }
      if (!imgs.length) { const w = F(C(ctr[0], ctr[1])); if (isF(w)) imgs.push(w); }
      if (!imgs.length) continue;
      const xs = imgs.map((w) => w.re).sort((a, b) => a - b), ys = imgs.map((w) => w.im).sort((a, b) => a - b);
      const span = Math.max(1e-3, Math.min(1e4, Math.max(xs[Math.floor(xs.length * 0.9)] - xs[Math.floor(xs.length * 0.1)], ys[Math.floor(ys.length * 0.9)] - ys[Math.floor(ys.length * 0.1)])));
      const pix = span / 300;
      const pts = [];
      for (const w of imgs) pts.push(C(Math.fround(w.re + rf(-3, 3) * pix), Math.fround(w.im + rf(-3, 3) * pix)));
      const cm = C(xs[xs.length >> 1], ys[ys.length >> 1]);
      while (pts.length < NP) pts.push(C(Math.fround(cm.re + rf(-1, 1) * span), Math.fround(cm.im + rf(-1, 1) * span)));
      const alpha = rnd() < 0.5 ? 1 : 0.85;
      const B = GLR.inverseB(alpha), K = Math.min(B, GLR.inverseK(alpha));
      const data = new Float32Array(1024 * 2 * 4);
      pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = Math.fround(pix); });
      const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape, look: { alpha, alphaOwn: alpha, pattern: 'checker', cell: 0.5 }, extra: EXTRA_WALK };
      const g = await gpuRun(st, data, NP, ROWS);
      if (g.error) { gpuFailed(ch.name, g); continue; }
      R.programs.add(GLR.inverseInfo && GLR.inverseInfo.key);
      // the lean variant (IX_LEAN) of the same program on the same points, where the app would draw it (GLR.leanProbe.refusal: no
      // plan piece but clips, a formula shape): the output is equal to the full program's, bit for bit
      if (R.leanParity && R.leanParity.cases < LEAN_CASES && !GLR.leanProbe.refusal(st, pk.recs.get(shape.id))) {
        const leanExtra = Object.assign({}, EXTRA_WALK, { pre: PRE + '#define IX_LEAN 1\n' });
        const gl2 = await gpuRun(Object.assign({}, st, { extra: leanExtra }), data, NP, ROWS);
        const LP = R.leanParity;
        LP.cases++;
        if (gl2.error) { gpuFailed(ch.name + ' (lean)', gl2); LP.errors++; }
        else {
          const a32 = new Uint32Array(g.out.buffer), b32 = new Uint32Array(gl2.out.buffer);
          let diff = 0;
          for (let k = 0; k < a32.length; k++) if (a32[k] !== b32[k]) diff++;
          if (GLR.leanProbe.key(leanExtra) === GLR.leanProbe.key(EXTRA_WALK)) { LP.sameProgram++; R.errors.push(`${ch.name}: the lean twin is the full program`); }
          if (diff) { LP.diff++; R.failCount++; R.fails.unshift({ chain: ch.name + ' (lean)', bad: [`${diff} of ${a32.length} output values differ from the full program's`] }); }
          else LP.equal++;
        }
      }
      const px32 = Math.fround(pix);
      // (at the walk's alpha: the early stops' front is the entries whose transmittance falls below half a level, #3496)
      const cpuOf = (w) => Inverse.enumerate(plan, prep, w, px32, { K, B, alpha, paths: true });
      for (let i = 0; i < NP; i++) {
        R.points++;
        const w = pts[i];
        const cpu = cpuOf(w);
        const lv = cpu.leaves;
        // discontinuity / ramp screens
        const d = 2e-4 * (1 + cabs(w)), sig = (r) => r.leaves.slice(0, 8).map((x) => x.path).join('|') + '#' + Math.min(r.visited, 9);
        const s0 = sig(cpu);
        let disc = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (sig(cpuOf(C(w.re + d * dx, w.im + d * dy))) !== s0) { disc = true; break; }
        if (disc) { R.skipped.discontinuous++; continue; }
        if (lv.slice(0, 8).some((x) => Number.isFinite(x.lvl) && Math.abs(x.lvl + 1) < 0.02)) { R.skipped.ramp++; continue; }
        R.compared++; if (RA) RA.compared++;
        const o = g.out;
        const at = (row) => [o[4 * (row * NP + i)], o[4 * (row * NP + i) + 1], o[4 * (row * NP + i) + 2], o[4 * (row * NP + i) + 3]];
        const bad = [];
        const cnt = at(8);
        if (cnt[0] !== cpu.visited) bad.push(`visited gpu ${cnt[0]} cpu ${cpu.visited}`);
        for (let r = 0; r < Math.min(8, lv.length); r++) {
          const c = lv[r], q = at(r);
          R.leaves++; if (RA) RA.leaves++;
          if (!isF(c.z)) continue;
          const dz = Math.hypot(q[0] - c.z.re, q[1] - c.z.im);
          if (!(dz <= 2e-3 * (1 + cabs(c.z)))) bad.push(`leaf ${r} z gpu ${q[0]},${q[1]} cpu ${c.z.re},${c.z.im} (${c.path})`);
          const cl = Number.isFinite(c.lvl) ? c.lvl : 1e38;
          if (cl < 1e30 && Math.abs(cl) >= LVL_REL_MIN && Number.isFinite(q[2])) {
            const rel = Math.abs(q[2] - cl) / Math.abs(cl), t = R.lvlRel[ch.name] || (R.lvlRel[ch.name] = { n: 0, max: 0, cond });
            t.n++;
            if (rel > t.max) Object.assign(t, { max: rel, gap: Math.abs(q[2] - cl), cl, w: [w.re, w.im], pix });
          }
          if (!((cl >= 1e30 && q[2] >= 1e30) || Math.abs(q[2] - cl) <= lvlTol(cl, w, pix, cond))) bad.push(`leaf ${r} lvl gpu ${q[2]} cpu ${cl} (allowed ${lvlTol(cl, w, pix, cond).toFixed(3)}, cond ${cond.toFixed(1)})`);
          // |J| and D only where float32 resolves them: keys D <= 16 (deeper sheets lie 2^16 window radii away or within
          // ~1e-6 rs of an accumulation point, and are never visible) and 1e-15 < |dz/dw| < 1e15
          const cj = Math.sqrt(Math.abs(c.J[0] * c.J[3] - c.J[1] * c.J[2]));
          if (!(c.D <= 16 && cj > 1e-15 && cj < 1e15)) { R.skipped.deepLeaves = (R.skipped.deepLeaves || 0) + 1; continue; }
          if (!(Math.abs(q[3] - cj) <= 5e-3 * cj)) bad.push(`leaf ${r} |J| gpu ${q[3]} cpu ${cj}`);
        }
        // coverage of each leaf: signed distance (px, clamped), coverage, key
        for (let r = 0; r < Math.min(8, lv.length); r++) {
          const c = lv[r], q = at(10 + r);
          if (!isF(c.z) && !(c.lam)) continue;
          // (an exact-form disc of radius up to 1e7 passes through far sheets too. A leaf at key D lies about 2^D window
          // radii from the view, where float32 holds the leaf's own position only to 6e-8 * 2^D radii: from D = 12 on that
          // is 0.03 px and more, so those leaves are compared on the CPU's side only; GDEEP counts them)
          if (shape._g && !(c.D <= 12)) { R.skipped.gDeep = (R.skipped.gDeep || 0) + 1; continue; }
          if (Math.abs(q[1] - c.cv) > cvTol(w, pix, cond)) bad.push(`leaf ${r} cv gpu ${q[1].toFixed(3)} (s ${q[0].toFixed(3)}) cpu ${c.cv.toFixed(3)} (s ${Number.isFinite(c.s) ? c.s.toFixed(3) : c.s}, lvl ${c.lvl})`);
          if (c.cov && c.D <= 16 && !(Math.abs(q[2] - c.D) <= 2e-3 * (1 + Math.abs(c.D)))) bad.push(`leaf ${r} D gpu ${q[2]} cpu ${c.D}`);   // (g-shapes: D <= 12 here, above)
        }
        // front keys
        const fk = at(9), ent = cpu.entries;
        for (let r = 0; r < 3 && r < ent.length; r++) if (ent[r].D <= (shape._g ? 12 : 16) && !(Math.abs(fk[r] - ent[r].D) <= 2e-3 * (1 + Math.abs(ent[r].D)))) bad.push(`front ${r} D gpu ${fk[r]} cpu ${ent[r].D}`);
        if (bad.length) {
          R.failCount++; if (RA) RA.failCount++;
          R.byChain[ch.name] = (R.byChain[ch.name] || 0) + 1;
          if (R.fails.length < 40 || (R.byChain[ch.name] || 0) <= 2) R.fails.push({ chain: ch.name, steps: steps.map((x) => [x.type, x.params]), shape: JSON.stringify(shape), win, w: [w.re, w.im], pix, alpha, bad: bad.slice(0, 4) });
        }
      }
    }
  }
  if (prevCh) R.chainMs[prevCh] = Math.round(performance.now() - prevT);
  seed = seed0; gSaved = null;
  if (GLR.setFormAnchor) GLR.setFormAnchor(null);
  // ---- saturation anchors (SPEC 13.12, P2 review): artanh / arctan of shapes through +-1 / +-i, far out in the strip
  // (|Re w| up to 40: float32 tanh w is +-1 there): GPU leaf coverage = CPU (anchored, float64), and the coverage of
  // artanh(|z| < 1) and arctan(|z| < 1) is the exact strip |Im w| < pi/4 (|Re w| < pi/4) ----
  if (opts.anchors !== false) {
    const AN = R.anchors = { points: 0, compared: 0, failCount: 0, fails: [], truthBad: 0, truthN: 0, anchoredShapes: 0 };
    const tri = [[1, 0], [-0.3, 0.9], [-0.5, -0.6]];
    const SHAPES = [{ id: 'd', kind: 'disc', c: [0, 0], r: 1 }, { id: 'h', kind: 'halfplane', a: [0, 0], b: [1, 0] }, { id: 't', kind: 'polygon', pts: tri },
      { id: 'tc', kind: 'polygon', pts: tri, complement: true }, { id: 'r', kind: 'rect', a: [1, 0], b: [2.5, 1.5] }, { id: 's', kind: 'sector', c: [-1, 0], r: 0, t1: -30, t2: 60 },
      { id: 'a', kind: 'annulus', c: [0, 0], r1: 0.4, r2: 1 }, { id: 'dc', kind: 'disc', c: [1, 1], r: 1, complement: true }];
    const CH = [['artanh', [St('artanh')]], ['arctan', [St('arctan')]], ['2z then artanh', [St('mul', { c: '2' }), St('artanh')]], ['custom artanh', [St('custom', { expr: '\\operatorname{artanh}(z)', cut: 180 })]],
      ['artanh then joukowski', [St('artanh'), St('joukowski')]]];
    for (const [name, steps] of CH) {
      const built = steps.map(Funcs.build), plan = Inverse.planChain(steps, built);
      if (!plan.ok) { AN.fails.push({ chain: name, bad: ['plan ' + plan.reason] }); AN.failCount++; continue; }
      GLR.setChain(GLChain.build(steps, built));
      const F = (z) => plan.ops.reduce((u, o) => o.fwd(u), z);
      const scale = name.startsWith('2z') ? 0.5 : 1;
      const shapes = SHAPES.map((sh) => (scale === 1 ? sh : Object.assign({}, sh, sh.c ? { c: sh.c.map((x) => x * scale), r: sh.r && sh.r * scale, r1: sh.r1 && sh.r1 * scale, r2: sh.r2 && sh.r2 * scale } : {}, sh.pts ? { pts: sh.pts.map((q) => q.map((x) => x * scale)) } : {}, sh.a && sh.kind === 'rect' ? { a: sh.a.map((x) => x * scale), b: sh.b.map((x) => x * scale) } : {})));
      for (const shape of shapes) {
        const win = { x0: -3, x1: 3, y0: -3, y1: 3 };
        const prep = Inverse.prepare(plan, { win, shape });
        if (!prep.ok) continue;
        if (prep.anc) AN.anchoredShapes++;
        const pk = GLR.packShapes([shape], { debounce: false });
        if (!pk.recs.get(shape.id) || !pk.recs.get(shape.id).ok) continue;
        const tan = name.includes('arctan');
        for (const pix of [0.05, 0.25]) {
          const pts = [];
          for (let i = 0; i < NP; i++) {
            const far = rf(1.5, 40) * (rnd() < 0.5 ? -1 : 1), across = rf(-2, 2);
            let w = tan ? C(across, far) : C(far, across);
            if (name.endsWith('joukowski')) w = F(Inverse.enumerate(plan, prep, C(0, 0), pix).leaves.length ? C(Math.tanh(far / 8), across / 3) : C(0, 0));
            pts.push(C(Math.fround(w.re), Math.fround(w.im)));
          }
          const data = new Float32Array(1024 * 2 * 4);
          pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = Math.fround(pix); });
          const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape, look: { alpha: 1, alphaOwn: 1, pattern: 'checker', cell: 0.5 }, extra: EXTRA_WALK };
          const g = await gpuRun(st, data, NP, ROWS);
          if (g.error) { gpuFailed(`anchor ${name}`, g); continue; }
          for (let i = 0; i < NP; i++) {
            AN.points++;
            const w = pts[i], cpu = Inverse.enumerate(plan, prep, w, Math.fround(pix), { K: 1, B: 3, paths: true });
            const o = g.out, at = (row) => [o[4 * (row * NP + i)], o[4 * (row * NP + i) + 1], o[4 * (row * NP + i) + 2], o[4 * (row * NP + i) + 3]];
            const bad = [];
            for (let r = 0; r < Math.min(8, cpu.leaves.length); r++) {
              const c = cpu.leaves[r], q = at(10 + r);
              if (Math.abs(q[1] - c.cv) > 0.03) bad.push(`leaf ${r} cv gpu ${q[1].toFixed(3)} (s ${q[0].toFixed(3)}) cpu ${c.cv.toFixed(3)} (s ${Number.isFinite(c.s) ? c.s.toFixed(3) : c.s})`);
            }
            const U = at(8)[2];
            if (Math.abs(U - cpu.U) > 0.03) bad.push(`U gpu ${U.toFixed(3)} cpu ${cpu.U.toFixed(3)}`);
            // the exact strip for the unit disc (one leaf; |Im w| - pi/4 in px)
            if (shape.id === 'd' && (name === 'artanh' || name === 'arctan' || name === 'custom artanh')) {
              const e = (Math.abs(tan ? w.re : w.im) - Math.PI / 4) / pix;
              if (Math.abs(e) > 0.75) { AN.truthN++; if ((U > 0.5) !== (e < 0)) { AN.truthBad++; bad.push(`truth: U ${U.toFixed(3)} at ${(e).toFixed(2)} px from the strip edge`); } }
            }
            AN.compared++;
            if (bad.length) { AN.failCount++; if (AN.fails.length < 30) AN.fails.push({ chain: name, shape: shape.id, w: [w.re, w.im], pix, bad: bad.slice(0, 3) }); }
          }
        }
      }
    }
    if (AN.failCount) R.failCount += AN.failCount;
  }
  // ---- multiple roots (#2098): RAT3 and RAT4 at a critical value list a k-fold root once, as the CPU's ops do
  // (InvOps.rootMembers): (z - 1)^2 (z + 2) and (z - 1)^2 (z + 2)(z - 3) at w = 0 (the double root 1), and at points
  // off it, where every root is simple: down to w = 1e-6, whose pair about 1 (8e-4 apart for the quartic, 1e-3 for the
  // cubic) float32 still resolves. The GPU's leaves (visited count, and each leaf's z) against Inverse.enumerate's, a disc
  // of radius 4 about 0 holding every root. Closer in (the band rows, w = 1e-8 for the cubic and 1e-7 for the quartic)
  // the pair lies within float32's rounding of the double root: whether the GPU's arithmetic tells it apart depends on
  // the GPU (lavapipe and SwiftShader list it once), so there the GPU lists it once or twice: its leaves matched one to
  // one with CPU leaves (each CPU leaf used once), and a CPU leaf left over only where it merges with a GPU leaf (within
  // the tolerance of one). The match is checked first on GPU 1, 1, 1 and on GPU 1, 1 against CPU 1 - d, 1 + d, -2, both
  // of which must fail. A
  // failure is listed in the walk's fails and byChain too ----
  {
    const MR = R.multi = { compared: 0, failCount: 0, fails: [] };
    // the GPU leaves gl ([x, y] each) matched one to one with CPU leaves cl ({re, im} each), each to the nearest CPU
    // leaf not yet used within 1e-3 (1 + |z|) -> what does not hold: a GPU leaf left without one, a CPU leaf left over
    // that is within that tolerance of no GPU leaf (a root the GPU missed, not one merged with another)
    const near = (q, c) => Math.hypot(q[0] - c.re, q[1] - c.im) <= 1e-3 * (1 + cabs(c));
    const unmatched = (gl, cl) => {
      const used = new Set(), bad = [];
      gl.forEach((q, r) => {
        let best = -1, bd = Infinity;
        cl.forEach((c, i) => { const d = Math.hypot(q[0] - c.re, q[1] - c.im); if (!used.has(i) && near(q, c) && d < bd) { best = i; bd = d; } });
        if (best < 0) bad.push(`band leaf ${r} gpu ${q[0]}, ${q[1]} matches no CPU leaf left`); else used.add(best);
      });
      cl.forEach((c, i) => { if (!used.has(i) && !gl.some((q) => near(q, c))) bad.push(`cpu leaf ${c.re}, ${c.im} is left over, and near no GPU leaf`); });
      return bad;
    };
    const dd = [C(1 - 1e-4, 0), C(1 + 1e-4, 0), C(-2, 0)];
    for (const gl of [[[1, 0], [1, 0], [1, 0]], [[1, 0], [1, 0]]]) {
      MR.compared++;
      if (!unmatched(gl, dd).length) { MR.failCount++; MR.fails.push({ chain: 'the band match', bad: [`GPU ${gl.map((q) => q[0]).join(', ')} passed against CPU 1 - 1e-4, 1 + 1e-4, -2, which misses -2`] }); }
    }
    const shape = { id: 'mr', kind: 'disc', c: [0, 0], r: 4, ci: 0, visible: true }, win = { x0: -5, x1: 5, y0: -5, y1: 5 }, pix = 0.01;
    for (const [name, co, kind, band] of [['(z-1)^2 (z+2)', '1, 0, -3, 2', 'RAT3', 1e-8], ['(z-1)^2 (z+2)(z-3)', '1, -3, -3, 11, -6', 'RAT4', 1e-7]]) {
      const steps = [St('poly', { co })], built = steps.map(Funcs.build), plan = Inverse.planChain(steps, built);
      if (!plan.ok || plan.ops.map((o) => o.kind).join() !== kind) { MR.failCount++; MR.fails.push({ chain: name, bad: ['plan ' + (plan.ok ? plan.ops.map((o) => o.kind).join() : plan.reason)] }); continue; }
      GLR.setChain(GLChain.build(steps, built));
      const prep = Inverse.prepare(plan, { win, shape });
      GLR.packShapes([shape], { debounce: false });
      const pts = [C(0, 0), C(1e-6, 0), C(3e-6, 0), C(0, 1e-6), C(0.01, 0), C(-0.02, 0.01), C(0.5, 0.25), C(band, 0)];
      const data = new Float32Array(1024 * 2 * 4);
      pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = Math.fround(pix); });
      const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape, look: { alpha: 1, alphaOwn: 1, pattern: 'checker', cell: 0.5 }, extra: EXTRA_WALK };
      const g = await gpuRun(st, data, NP, ROWS);
      if (g.error) { gpuFailed(`multiple roots ${name}`, g); continue; }
      pts.forEach((w, i) => {
        const cpu = Inverse.enumerate(plan, prep, w, Math.fround(pix), { K: 1, B: 3, paths: true }), o = g.out;
        const at = (row) => [o[4 * (row * NP + i)], o[4 * (row * NP + i) + 1]], bad = [];
        const inBand = w.re === band, gv = at(8)[0];
        if (inBand ? gv !== cpu.visited && gv !== cpu.visited - 1 : gv !== cpu.visited) bad.push(`visited gpu ${gv} cpu ${cpu.visited}${inBand ? ' (band: the same or one fewer)' : ''}`);
        else if (inBand) {
          const gl = [...Array(Math.min(gv, 8)).keys()].map(at);
          bad.push(...unmatched(gl, cpu.leaves.map((c) => c.z)));
        } else cpu.leaves.slice(0, 8).forEach((c, r) => { const q = at(r); if (Math.hypot(q[0] - c.z.re, q[1] - c.z.im) > 1e-3 * (1 + cabs(c.z))) bad.push(`leaf ${r} gpu ${q[0]}, ${q[1]} cpu ${c.z.re}, ${c.z.im}`); });
        MR.compared++;
        if (bad.length) { MR.failCount++; MR.fails.push({ chain: name, w: [w.re, w.im], bad }); }
      });
    }
    if (MR.failCount) R.failCount += MR.failCount;
    for (const f of MR.fails) { const k = 'multiple roots ' + f.chain; R.byChain[k] = (R.byChain[k] || 0) + 1; R.fails.unshift(Object.assign({ multi: true }, f)); }
  }
  // ---- Repeat chains (#1472): the REPT walker's coverage against its CPU twin's (Inverse.enumerate) on the scenes of
  // test/steps_parked_repeat_cmd.js (Newton's step for z^3 - 1: the gallery square at Repeat x 20, the bite box at x 2 and,
  // pruned through its forward enclosures, at x 20) and of a repeated monomial on discs, on a grid over the plane and over the bite box: at every point the
  // verdict is the same (covered, empty, unresolved; a coverage below the leaves' 0.03 counts as either side of the edge)
  // and U is within the leaves' 0.03 ----
  if (opts.rept !== false) {
    const RP = R.rept = { points: 0, compared: 0, failCount: 0, byScene: {}, fails: [], verdicts: { covered: 0, empty: 0, unresolved: 0 }, rim: 0 };
    const MAIN_REPT = `
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uW, ivec2(c.x, 0), 0);
  ixDwX = vec2(t.z, 0.0); ixDwY = vec2(0.0, t.z); ixPix = t.z;
  nb = 0; nCov = 0; U = 0.0; ixTailInf = false; ixTr = 1.0; ixLastOk = false; ixLastFin = false; ixLastD = 0.0; ixLastZ = vec2(0.0);
  ixRepFail = false; ixRepCap = false; ixRepUnres = false; ixRepCont = false; ixRepRim = false; ixRepFull = 0; ixRepDel = -1.0; ixRepW = t.xy; ixRepOwn = false;
  if (ixRepKeep()) discard;
  invWalk(t.xy);
  if (ixRepCont) { o = vec4(0.0, 1.0, 0.0, 0.0); return; }
  o = vec4(U, nCov > 0 ? 1.0 : 0.0, ixRepFail || ixRepCap || ixRepUnres ? (ixRepRim ? 2.0 : 1.0) : 0.0, ixRepFull > 0 ? 1.0 : 0.0);
}
`;
    const EXTRA_REPT = { pre: 'uniform highp sampler2D uW;\n', main: MAIN_REPT };
    const PASS_B_FAST = 5;   // root solves of the first pass in the second run: the gallery's 20 go on in the second
    const EDGE_U = 0.03, PIX = 1 / 140, VIEW = { x0: -4.3, x1: 4.3, y0: -2.9, y1: 2.9 }, BOX = { x0: 0.5, x1: 1.7, y0: -0.6, y1: 0.6 };
    const NEWTON = 'z-(z^3-1)/(3*z^2)';
    const grid = (b, k) => { const out = []; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) out.push(C(Math.fround(b.x0 + (i + 0.5) * (b.x1 - b.x0) / k), Math.fround(b.y0 + (j + 0.5) * (b.y1 - b.y0) / k))); return out; };
    const SCENES = [['gallery square x 20', 20, { id: 'sq', kind: 'rect', a: [-2, -2], b: [2, 2] }, grid(VIEW, 32)],
      ['bite x 2', 2, { id: 'bt', kind: 'rect', a: [0.6, -0.5], b: [1.6, 0.5] }, grid(BOX, 22).concat(grid(VIEW, 23)).slice(0, 1024)],
      ['bite x 20', 20, { id: 'bt', kind: 'rect', a: [0.6, -0.5], b: [1.6, 0.5] }, grid(VIEW, 32)],
      // (z^3 x 20 on a disc tangent to |z| = 1 from inside: E_r's radius bound, the walker's radius test)
      ['tangent disc z^3 x 20', 20, { id: 'td', kind: 'disc', c: [0, 0.95], r: 0.05 }, grid(VIEW, 32), 'z^3'],
      // (the repeat's own plane in a longer chain, then x 2: plane 1's plan is REPT, drawn by the program of its own
      // options, GLChain.buildInverse(steps, built, plan.opts), beside the chain's)
      ['bite x 20, then x 2, on plane 1', 20, { id: 'bt', kind: 'rect', a: [0.6, -0.5], b: [1.6, 0.5] }, grid(VIEW, 32), NEWTON, { after: [St('mul', { c: '2' })] }],
      // (the repeat second: x 2, then the repeat, on the stages (1, 2], the walker's ops active from the second step)
      ['x 2, then bite x 20, on (1, 2]', 20, { id: 'bt', kind: 'rect', a: [0.6, -0.5], b: [1.6, 0.5] }, grid(VIEW, 32), NEWTON, { before: [St('mul', { c: '2' })] }],
      // (the closed form of a monomial step on a disc: tangent to 2 z^3's circle |z| = 2^-1/2, across |z| = 1, and
      // tangent at Repeat x 3, where the closed form decides most points and the search the rest)
      ['tangent disc 2 z^3 x 20', 20, { id: 'tk', kind: 'disc', c: [0, Math.SQRT1_2 - 0.05], r: 0.05 }, grid(VIEW, 32), '2*z^3'],
      ['across disc z^3 x 20', 20, { id: 'ac', kind: 'disc', c: [1, 0], r: 0.12 }, grid(VIEW, 32), 'z^3'],
      ['tangent disc z^3 x 3', 3, { id: 't3', kind: 'disc', c: [0, 0.95], r: 0.05 }, grid(VIEW, 32), 'z^3'],
      // (a glide frame of the repeat at x copies (#2510): the copies passed and the gliding one as one REPT op whose first
      // level solves the gliding copy's homotopy, its head; planned and drawn as the app's glide frames are, by
      // Inverse.homBuilt and the program of that chain)
      ['glide frame x 3 at 1.75, bite', 3, { id: 'bt', kind: 'rect', a: [0.6, -0.5], b: [1.6, 0.5] }, grid(VIEW, 32), NEWTON, { glideX: 1.75 }],
      ['glide frame x 20 at 10.5, gallery square', 20, { id: 'sq', kind: 'rect', a: [-2, -2], b: [2, 2] }, grid(VIEW, 32), NEWTON, { glideX: 10.5 }],
      ['glide frame x 20 at 10.0001, gallery square', 20, { id: 'sq', kind: 'rect', a: [-2, -2], b: [2, 2] }, grid(VIEW, 32), NEWTON, { glideX: 10.0001 }]];
    // (and again with the first pass's budget at PASS_B_FAST: the search goes on in the second pass, GLR's reptDraw)
    for (const fastN of [0, PASS_B_FAST]) {
      GLR.setReptFastNodes(fastN);
      for (const [name0, nRep, shape, pts, expr = NEWTON, { before = [], after = [], glideX = null } = {}] of SCENES) {
        const name = name0 + (fastN ? ` (first pass ${fastN} solves)` : '');
        const steps = [...before, Object.assign(St('custom', { expr, cut: 180 }), { repeat: { n: nRep, len: 1 } }), ...after];
        const a = before.length, b = a + 1;
        const built = Funcs.applyRepeats(steps, steps.map(Funcs.build));
        // (a glide frame: the repeat standing for its homotopy at glideX / nRep, with its own program, as invHomPath's)
        const bh = glideX == null ? built : built.map((bb, k) => (k === a ? Inverse.homBuilt(bb, Inverse.homOps(bb, glideX / nRep, { rept: true })) : bb));
        const plan = Inverse.planChain(steps, bh, a, b);
        // (a plan whose options are not the chain's draws by the program of its own, as the app's invPlan pairs them)
        const own = glideX != null ? GLChain.buildInverse(steps, bh) : plan.ok && plan.opts.rept && !Inverse.chainOpts(steps, built).rept ? GLChain.buildInverse(steps, built, plan.opts) : undefined;
        if (steps.length > 1 && !own) { RP.failCount++; RP.fails.push({ chain: name, bad: ['no program of the plan\'s own options'] }); continue; }
        if (!plan.ok || plan.ops[0].kind !== 'REPT') { RP.failCount++; RP.fails.push({ chain: name, bad: ['plan ' + (plan.reason || plan.ops.map((o) => o.kind).join('>'))] }); continue; }
        GLR.setChain(GLChain.build(steps, built));
        const prep = Inverse.prepare(plan, { win: VIEW, shape });
        GLR.packShapes([shape], { debounce: false });
        const px32 = Math.fround(PIX), alpha = 1, B = GLR.inverseB(alpha), K = Math.min(B, GLR.inverseK(alpha));
        const data = new Float32Array(1024 * 2 * 4);
        pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = px32; });
        const st = { map: { mode: 0, a, b }, plan, prep, shape, inv: own, look: { alpha, alphaOwn: alpha, pattern: 'checker', cell: 0.5 }, extra: EXTRA_REPT };
        const g = await gpuRun(st, data, pts.length, 1);
        if (g.error) { gpuFailed(`rept ${name}`, g); continue; }
        pts.forEach((w, i) => {
          RP.points++;
          const q = g.out.subarray(4 * i, 4 * i + 4), vg = q[1] > 0 ? 1 : q[2] > 0 ? -1 : 0;
          const cpu = Inverse.enumerate(plan, prep, w, px32, { K, B, leaves: false }), vc = cpu.rept.verdict;
          RP.verdicts[vc > 0 ? 'covered' : vc < 0 ? 'unresolved' : 'empty']++;
          RP.compared++;
          const bad = [];
          if (vg !== vc && !(vg >= 0 && vc >= 0 && Math.max(q[0], cpu.U) <= EDGE_U)) bad.push(`verdict gpu ${vg} cpu ${vc} (U gpu ${q[0].toFixed(3)} cpu ${cpu.U.toFixed(3)})`);
          if (Math.abs(q[0] - cpu.U) > EDGE_U) bad.push(`U gpu ${q[0].toFixed(3)} cpu ${cpu.U.toFixed(3)}`);
          // (an unresolved pixel on the image's rim, Inverse.REPT_RIM: the GPU's mark is the CPU twin's)
          if (vg === -1 && vc === -1) { RP.rim += cpu.rept.rim ? 1 : 0; if ((q[2] > 1.5) !== !!cpu.rept.rim) bad.push(`rim gpu ${q[2] > 1.5} cpu ${!!cpu.rept.rim}`); }
          if (bad.length) { RP.failCount++; RP.byScene[name] = (RP.byScene[name] || 0) + 1; if (RP.fails.length < 30) RP.fails.push({ chain: name, w: [w.re, w.im], bad }); }
        });
      }
    }
    GLR.setReptFastNodes(0);
    // (the rim's comparison saw some: the tangent scenes leave unresolved pixels on it)
    if (!RP.rim) R.errors.push('rept: no unresolved pixel on the image\'s rim was compared');
    // control: a non-finite root (NaN, then an infinity) forced into every first node (GLR.setReptPoison) reads
    // unresolved at every point of the gallery scene, never covered or empty
    {
      const [name, nRep, shape, pts] = SCENES[0];
      const steps = [Object.assign(St('custom', { expr: NEWTON, cut: 180 }), { repeat: { n: nRep, len: 1 } })];
      const built = Funcs.applyRepeats(steps, steps.map(Funcs.build)), plan = Inverse.planChain(steps, built);
      GLR.setChain(GLChain.build(steps, built));
      const prep = Inverse.prepare(plan, { win: VIEW, shape });
      GLR.packShapes([shape], { debounce: false });
      const data = new Float32Array(1024 * 2 * 4);
      pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = Math.fround(PIX); });
      RP.poison = {};
      for (const poison of ['nan', 'inf']) {
        GLR.setReptPoison(poison);
        const g = await gpuRun({ map: { mode: 0, a: 0, b: 1 }, plan, prep, shape, look: { alpha: 1, alphaOwn: 1 }, extra: EXTRA_REPT }, data, pts.length, 1);
        GLR.setReptPoison(null);
        if (g.error) { gpuFailed(`rept ${name} ${poison}`, g); continue; }
        let unres = 0;
        for (let i = 0; i < pts.length; i++) if (g.out[4 * i + 1] === 0 && g.out[4 * i + 2] > 0) unres++;
        RP.poison[poison] = `${unres}/${pts.length} unresolved`;
        if (unres !== pts.length) { RP.failCount++; RP.fails.push({ chain: name, bad: [`a ${poison} root: ${unres} of ${pts.length} points unresolved`] }); }
      }
    }
    // the certificate on the GPU itself: the GPU's roots z_i, refined radii rho_i and crude radii of one node at each
    // (v, dv), read back; every float64 Durand-Kerner root of the true P - v Q lies within the GPU's rho_i of its z_i.
    // The v: the CPU twin's nodes of the scenes' pixels, and adversarial ones (near the double roots at the cube roots of
    // unity, where |p'| meets its slack and the discs nearly touch; far out; near 0), with chain errors up to the
    // roots' separation. Control: rho scaled by CERT_CONTROL must show misses
    const CERT_CONTROL = 1e-3, DK_ITER = 400, DK_TOL = 1e-13, NODE_PIX = 40;
    const MAIN_NODE = `
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 t = texelFetch(uW, ivec2(c.x, 0), 0);
  ixPix = 1.0; ixRepCrude = vec3(-1.0);
  bool ok = ix0_node(t.xy, t.z, 0);
  if (c.y == 0) o = vec4(ixRZ[0], ixRZ[1]);
  else if (c.y == 1) o = vec4(ixRZ[2], ok ? 1.0 : 0.0, 0.0);
  else if (c.y == 2) o = vec4(ixRR[0], ixRR[1], ixRR[2], 0.0);
  else o = vec4(ixRepCrude, 0.0);
}
`;
    const dkRoots = (a) => {
      const m = a.map((x) => CX.div(x, a[0])), p = (z) => CX.add(CX.mul(CX.add(CX.mul(CX.add(z, m[1]), z), m[2]), z), m[3]);
      let z = [C(0.4, 0.9), C(-0.9, 0.3), C(0.7, -0.6)].map((s) => CX.scale(s, 1 + CX.abs(m[1]) + Math.cbrt(CX.abs(m[3]))));
      for (let it = 0; it < DK_ITER; it++) {
        const nz = z.map((zi, i) => { let d = C(1, 0); z.forEach((zj, j) => { if (j !== i) d = CX.mul(d, CX.sub(zi, zj)); }); return CX.sub(zi, CX.div(p(zi), d)); });
        const mv = Math.max(...nz.map((x, i) => CX.abs(CX.sub(x, z[i]))));
        z = nz;
        if (mv < DK_TOL * (1 + Math.max(...z.map(CX.abs)))) break;
      }
      return z;
    };
    const CERT = RP.cert = { nodes: 0, certified: 0, misses: 0, controlMisses: 0, refinedAboveCrude: 0, fails: [] };
    const steps = [Object.assign(St('custom', { expr: NEWTON, cut: 180 }), { repeat: { n: 20, len: 1 } })];
    const built = Funcs.applyRepeats(steps, steps.map(Funcs.build)), plan = Inverse.planChain(steps, built), op = plan.ops[0];
    // the nodes: the twin's search at NODE_PIX pixels of each scene (InvOps' reptNode, the v and chain error of each node)
    const nodes = [];
    const walk = (v, dv, depth) => {
      if (nodes.length >= 700) return;
      nodes.push([v, dv]);
      const nd = depth < 20 ? InvOps.reptNode(op.p.P, op.p.Q, v, dv) : null;
      if (nd) for (let i = 0; i < 3 && depth < 3; i++) walk(nd.z[i], nd.rho[i], depth + 1);
      if (nd && depth >= 3) walk(nd.z[0], nd.rho[0], depth + 1);
    };
    for (const w of grid(VIEW, 7).slice(0, NODE_PIX)) walk(w, 0, 0);
    const adv = [];
    for (const r0 of [C(1, 0), C(-0.5, Math.sqrt(3) / 2), C(-0.5, -Math.sqrt(3) / 2)]) for (let k = 1; k <= 8; k++) for (let a = 0; a < 8; a++) adv.push([CX.add(r0, C(10 ** -k * Math.cos(a * 0.785 + 0.1), 10 ** -k * Math.sin(a * 0.785 + 0.1))), 0]);
    for (const R0 of [1e-6, 1e-3, 30, 1e3, 1e5]) for (let a = 0; a < 8; a++) adv.push([C(R0 * Math.cos(a * 0.785 + 0.3), R0 * Math.sin(a * 0.785 + 0.3)), 0]);
    for (const dv of [1e-7, 1e-5, 1e-3, 1e-2, 0.1, 0.3]) for (let a = 0; a < 8; a++) adv.push([C(0.8 * Math.cos(a * 0.785), 0.8 * Math.sin(a * 0.785)), dv]);
    const all = nodes.concat(adv).slice(0, 1024).map(([v, dv]) => [C(Math.fround(v.re), Math.fround(v.im)), Math.fround(dv)]);
    GLR.setChain(GLChain.build(steps, built));
    const shape = { id: 'sq', kind: 'rect', a: [-2, -2], b: [2, 2] };
    const prep = Inverse.prepare(plan, { win: VIEW, shape });
    GLR.packShapes([shape], { debounce: false });
    const data = new Float32Array(1024 * 2 * 4);
    all.forEach(([v, dv], i) => { data[4 * i] = v.re; data[4 * i + 1] = v.im; data[4 * i + 2] = dv; });
    const g = await gpuRun({ map: { mode: 0, a: 0, b: 1 }, plan, prep, shape, look: { alpha: 1, alphaOwn: 1 }, direct: true, extra: { pre: 'uniform highp sampler2D uW;\n', main: MAIN_NODE } }, data, all.length, 4);
    if (g.error) gpuFailed('rept certificate', g);
    else {
      const n = all.length, at = (row, i) => g.out.subarray(4 * (row * n + i), 4 * (row * n + i) + 4);
      all.forEach(([v], i) => {
        CERT.nodes++;
        const r0 = at(0, i), r1 = at(1, i), rr = at(2, i), rc = at(3, i);
        if (r1[2] !== 1) return;
        CERT.certified++;
        const z = [C(r0[0], r0[1]), C(r0[2], r0[3]), C(r1[0], r1[1])], rho = [rr[0], rr[1], rr[2]];
        const ref = dkRoots(op.p.P.map((pk, k) => CX.sub(pk, CX.mul(v, op.p.Q[k]))));
        const within = (s) => z.every((zi, k) => ref.some((r) => CX.abs(CX.sub(zi, r)) <= s * rho[k]));
        if (!within(1)) { CERT.misses++; if (CERT.fails.length < 10) CERT.fails.push({ v: [v.re, v.im], z: z.map((q) => [q.re, q.im]), rho, ref: ref.map((q) => [q.re, q.im]) }); }
        if (!within(CERT_CONTROL)) CERT.controlMisses++;
        if (rho.some((r, k) => !(r <= rc[k]))) CERT.refinedAboveCrude++;
      });
      if (CERT.misses || CERT.refinedAboveCrude) RP.failCount++;
      if (!(CERT.controlMisses > 0)) { RP.failCount++; CERT.fails.push({ control: `rho x ${CERT_CONTROL} shows no miss` }); }
    }
    if (RP.failCount) R.failCount += RP.failCount;
  }
  // ---- shapeClip vs Region.shapeClip ----
  {
    const steps = [St('mul', { c: '1' })], built = steps.map(Funcs.build);
    GLR.setChain(GLChain.build(steps, built));
    const plan = Inverse.planChain(steps, built);
    const kinds = { disc: 0, rect: 0, halfplane: 0, sector: 0, annulus: 0, polygon: 0, cdisc: 0, chalf: 0, cpoly: 0, formula: 0, gform: 0 };
    // (ULP32: float32's rounding, relative; illCond: of skipped, the lines float32 cannot place, at most ILL_MAX of the lines:
    // 14 of the core tier's 102,400 on lavapipe, near-parallel half-plane and sector lines)
    const ULP32 = 2 ** -24, ILL_MAX = 1e-3;
    const CL = R.clip = { lines: 0, compared: 0, failCount: 0, fails: [], skipped: 0, illCond: 0 };
    const N = 1024;
    // after the nV15 shapes (their random stream unchanged), the exact-form discs: near
    // collinear, a far anchor (1e4 away; the GPU packs at the view's centre, as the app does), complements
    const nV15 = opts.clipShapes ?? 60, nG = GDISC ? (opts.gShapes ?? 40) : 0;
    if (GDISC && GLR.setFormAnchor) GLR.setFormAnchor([0, 0]);
    for (let rep = 0; rep < nV15 + nG; rep++) {
      let shape = rep < nV15 ? randShape(1) : shapeOfKind(1, pick(['gdisc', 'gdisc', 'gfar', 'gcomp']), [rf(-2.5, 2.5), rf(-2.5, 2.5)]);
      const prim = Region.clipPrimitive(shape);
      const win = { x0: -4, x1: 4, y0: -4, y1: 4 };
      const prep = Inverse.prepare(plan, { win, shape });
      if (!prep.ok) continue;
      GLR.packShapes([shape], { debounce: false });
      const data = new Float32Array(1024 * 2 * 4), lines = [];
      for (let i = 0; i < N; i++) {
        const z0 = C(Math.fround(rf(-5, 5)), Math.fround(rf(-5, 5))), a = rf(0, 2 * Math.PI), ql = Math.exp(rf(-3, 2));
        const q = C(Math.fround(ql * Math.cos(a)), Math.fround(ql * Math.sin(a))), m = Math.fround(rnd() < 0.5 ? 0 : rf(0, 0.3));
        lines.push({ z0, q, m });
        data.set([z0.re, z0.im, q.re, q.im], 4 * i); data[4 * (1024 + i)] = m;
      }
      const st = { map: { mode: 0, a: 0, b: 1 }, plan, prep, shape, look: { alpha: 1 }, extra: EXTRA_CLIP };
      const g = await gpuRun(st, data, N, 1);
      if (g.error) { gpuFailed('clip', g, ' gpu '); break; }
      for (let i = 0; i < N; i++) {
        CL.lines++;
        const { z0, q, m } = lines[i];
        const c = Region.shapeClip(prim, z0, q, m), o = g.out.subarray(4 * i, 4 * i + 4);
        const qa = cabs(q), tol = (t) => 1e-4 * (1 + cabs(z0) + Math.abs(t) * qa) / qa;
        const same = (a, b) => (Math.abs(a) >= 1e29 / Math.max(qa, 1e-9) && Math.abs(b) >= 1e29 / Math.max(qa, 1e-9) && Math.sign(a) === Math.sign(b))
          || (!Number.isFinite(a) && Math.abs(b) >= 1e29) || Math.abs(a - b) <= tol(a);
        const emptyC = !(c.lo <= c.hi), emptyG = !(o[0] <= o[1]);
        // near-tangent lines (interval shorter than the tolerance) decide emptiness by rounding
        if (emptyC !== emptyG) { if ((!emptyC && (c.hi - c.lo) <= 4 * tol(c.lo)) || emptyC) { CL.skipped++; continue; } }
        // lines float32 cannot place: their inputs moved by float32's rounding (q turned by ULP32 either way, z0 moved by
        // ULP32 (1 + |z0|) across q) move the CPU's own crossings by more than the tolerance (a line nearly parallel to a
        // boundary, whose crossing is that rounding over the sine of their angle), so the GPU's are rounding too
        if (!emptyC) {
          const n = C(-q.im / qa, q.re / qa), dz = ULP32 * (1 + cabs(z0));
          const moved = [C(q.re - ULP32 * q.im, q.im + ULP32 * q.re), C(q.re + ULP32 * q.im, q.im - ULP32 * q.re)].map((q2) => Region.shapeClip(prim, z0, q2, m))
            .concat([1, -1].map((sg) => Region.shapeClip(prim, C(z0.re + sg * dz * n.re, z0.im + sg * dz * n.im), q, m)));
          if (moved.some((c2) => !(c2.lo <= c2.hi) || !same(c.lo, c2.lo) || !same(c.hi, c2.hi))) { CL.skipped++; CL.illCond++; continue; }
        }
        CL.compared++;
        const bad = [];
        if (emptyC !== emptyG) bad.push(`empty cpu ${emptyC} gpu ${emptyG}`);
        else if (!emptyC && !(same(c.lo, o[0]) && same(c.hi, o[1]))) bad.push(`in cpu [${c.lo}, ${c.hi}] gpu [${o[0]}, ${o[1]}]`);
        const hC = c.hlo <= c.hhi, hG = o[2] <= o[3];
        if (hC !== hG) { if (!(hC && c.hhi - c.hlo <= 4 * tol(c.hlo))) bad.push(`hole cpu ${hC} gpu ${hG}`); }
        else if (hC && !(same(c.hlo, o[2]) && same(c.hhi, o[3]))) bad.push(`hole cpu [${c.hlo}, ${c.hhi}] gpu [${o[2]}, ${o[3]}]`);
        if (bad.length) { CL.failCount++; if (CL.fails.length < 20) CL.fails.push({ shape: JSON.stringify(shape).slice(0, 140), z0: [z0.re, z0.im], q: [q.re, q.im], m, bad }); }
      }
      kinds[shape._g ? 'gform' : shape.kind + (shape.complement ? '~' : '')] = (kinds[shape._g ? 'gform' : shape.kind + (shape.complement ? '~' : '')] || 0) + 1;
    }
    // (a mass skip cannot hide behind clip 0 failed: past ILL_MAX of the lines, the lines left out as float32 cannot place
    // them are a fail of their own)
    if (CL.illCond > ILL_MAX * CL.lines) { CL.failCount++; CL.fails.push({ illCond: CL.illCond, lines: CL.lines, bad: [`${CL.illCond} of ${CL.lines} lines left out as float32 cannot place them, more than ${ILL_MAX} of them`] }); }
    CL.kinds = kinds;
  }
  // ---- the sheet key's distance term (#3939) ----
  // ixSheetKey's D with no singular points, log2(1 + x) of x = |z - c| / R, at KEY_N points whose x runs from 1e-6 to 50
  // (log-spaced, z at a random angle about the window's centre c), against Inverse.sheetKey in float64 at the same
  // float32 z: within KEY_REL of D (and 1e-9). A key near a tie compares two such D: float32's rounding of 1 + x moved each
  // by up to 1.7e-7 whatever D, which at D of 0.025 is 7e-6, the tie band, and drew near-tied sheets' boundary as a sawtooth
  {
    const KEY_N = 1024, KEY_REL = 4e-7;
    const steps = [St('mul', { c: '1' })], built = steps.map(Funcs.build);
    GLR.setChain(GLChain.build(steps, built));
    const plan = Inverse.planChain(steps, built), win = { x0: -4, x1: 4, y0: -4, y1: 4 }, shape = shapeOfKind(1, 'disc', [0, 0]);
    const prep = Inverse.prepare(plan, { win, shape, sing: [] });
    const K = R.key = { n: 0, failCount: 0, fails: [], maxRel: 0 };
    GLR.packShapes([shape], { debounce: false });
    const data = new Float32Array(1024 * 2 * 4), zs = [];
    for (let i = 0; i < KEY_N; i++) {
      const x = 1e-6 * Math.pow(5e7, i / (KEY_N - 1)), a = rf(0, 2 * Math.PI);
      const z = C(Math.fround(x * prep.R * Math.cos(a)), Math.fround(x * prep.R * Math.sin(a)));
      zs.push(z);
      data.set([z.re, z.im, 0, 0], 4 * i);
    }
    const g = await gpuRun({ map: { mode: 0, a: 0, b: 1 }, plan, prep, shape, look: { alpha: 1 }, extra: EXTRA_KEY }, data, KEY_N, 1);
    if (g.error) gpuFailed('key', g, ' gpu ');
    else {
      for (let i = 0; i < KEY_N; i++) {
        const D = Inverse.sheetKey(prep, zs[i]), q = g.out[4 * i], rel = Math.abs(q - D) / D;
        K.n++;
        if (rel > K.maxRel) K.maxRel = rel;
        if (!(Math.abs(q - D) <= KEY_REL * D + 1e-9)) { K.failCount++; if (K.fails.length < 8) K.fails.push({ z: [zs[i].re, zs[i].im], gpu: q, cpu: D }); }
      }
    }
  }
  // ---- a root's sector (range kind 4) against InvPatterns.sectorRange ----
  if (opts.sector !== false) R.sector = await sectorTest();
  // ---- REGION_FS byte identity (SPEC 6.1) ----
  {
    const fx = window.__REGION_FS_FIXTURES || {};
    R.fs = { flat: GLR._src.REGION_FS(false) === fx.flat, sphere: GLR._src.REGION_FS(true) === fx.sphere };
  }
  // ---- 12.1 (l): program identity under eligibility flips ----
  if (opts.rev !== false && GLSLTiers.keep('inverse', 'rev', 0)) R.rev = await revTest();
  if (opts.flip !== false) R.flip = await flipTest();
  // ---- the level tolerance and the gaps WARP produced on rand#172 (GitHub job 137195994579: powa alpha 0.008, cut 90, k 2) ----
  // each gap is inside the rule for its chain (cond 125), the plain rule would have rejected it (control), and a chain with no
  // Complex power step keeps the plain rule
  {
    const WARP = [{ cl: 810.7226543436661, gpu: 811.1634521484375, w: C(1.0038121938705444, 0.09487950801849365) },
      { cl: 953.5565243774365, gpu: 953.9886474609375, w: C(1.0055485963821411, 0.09170592576265335) }];
    const WPIX = 0.000023453630650284904;
    const wst = [St('recip'), St('recip'), St('powa', { alpha: '0.008', cut: 90, k: 2 })], plainSt = [St('recip'), St('exp')];
    const T = R.tolCheck = { cond: condOf(wst, wst.map(Funcs.build)), plainCond: condOf(plainSt, plainSt.map(Funcs.build)), rows: [], bad: [] };
    if (!(Math.abs(T.cond - 125) < 1e-9)) T.bad.push(`cond of the powa chain ${T.cond}, not 125`);
    if (T.plainCond !== 1) T.bad.push(`cond of a chain without a Complex power step ${T.plainCond}, not 1`);
    const offSt = [St('recip'), Object.assign(St('powa', { alpha: '0.008', cut: 90, k: 2 }), { on: false })];
    if (condOf(offSt, offSt.map(Funcs.build)) !== 1) T.bad.push('a Complex power step that is off counts in cond');
    for (const x of WARP) {
      const gap = Math.abs(x.gpu - x.cl), tol = lvlTol(x.cl, x.w, WPIX, T.cond), plain = lvlTol(x.cl, x.w, WPIX, 1);
      T.rows.push({ gap, tol, plain });
      if (!(gap <= tol)) T.bad.push(`gap ${gap.toFixed(3)} px is over the allowed ${tol.toFixed(3)} (level ${x.cl.toFixed(1)})`);
      if (!(gap > plain)) T.bad.push(`gap ${gap.toFixed(3)} px is inside the plain ${plain.toFixed(3)}: the control is not one`);
      if (plain !== 0.05 + LVL_REL * x.cl) T.bad.push('the plain rule is not 0.05 px + LVL_REL |lvl|');
    }
    if (T.bad.length) { R.failCount++; R.fails.unshift({ chain: 'the level tolerance', bad: T.bad }); }
    // the relative term: WARP's gaps on rand#293 (powa alpha -0.2+0.8i, cut -180, k 2, then sin; cond 1.2) are inside the rule, a relative
    // term of 1e-4 would reject each (control), and the chain's cond is that of its one Complex power step
    {
      const RST = [St('powa', { alpha: '-0.2+0.8i', cut: -180, k: 2 }), St('sin')];
      const RW = [{ cl: 594.060087995721, gpu: 593.9370727539062, w: C(0.002301099942997098, 0.0002299902553204447) },
        { cl: 612.7878044702512, gpu: 612.6654663085938, w: C(0.002347341738641262, 0.00024375616339966655) },
        { cl: 599.6108177936732, gpu: 599.491455078125, w: C(0.0023365896195173264, -0.0004958044155500829) }];
      const RPIX = 0.000007426896998895231, rcond = condOf(RST, RST.map(Funcs.build));
      const Q = R.relCheck = { cond: rcond, rows: [], bad: [] };
      if (!(Math.abs(rcond - 1 / Math.hypot(-0.2, 0.8)) < 1e-9)) Q.bad.push(`cond of the powa and sin chain ${rcond}, not 1 / |alpha|`);
      for (const x of RW) {
        const gap = Math.abs(x.gpu - x.cl), tol = lvlTol(x.cl, x.w, RPIX, rcond), rel1e4 = lvlTol(x.cl, x.w, RPIX, rcond, 1e-4);
        Q.rows.push({ gap, tol, rel1e4 });
        if (!(gap <= tol)) Q.bad.push(`gap ${gap.toFixed(3)} px is over the allowed ${tol.toFixed(3)} (level ${x.cl.toFixed(1)})`);
        if (!(gap > rel1e4)) Q.bad.push(`gap ${gap.toFixed(3)} px is inside ${rel1e4.toFixed(3)}, the rule with 1e-4: the control is not one`);
      }
      if (Q.bad.length) { R.failCount++; R.fails.unshift({ chain: 'the level tolerance, relative term', bad: Q.bad }); }
    }
    // the coverage: WARP's gap of 0.144 (rand#172: powa alpha 0.008, cut 90, k 2, w 1.00916 + 0.104549i, pix 3.8105e-5) is inside its chain's
    // rule, the plain 0.03 would have rejected it (control), and a chain with no Complex power step keeps 0.03
    const CV = { w: C(1.0091607570648193, 0.10454882681369781), pix: 0.0000381050351823579, gpu: 0.144, cpu: 0 };
    const cvGap = Math.abs(CV.gpu - CV.cpu), cvRule = cvTol(CV.w, CV.pix, T.cond), cvPlain = cvTol(CV.w, CV.pix, 1);
    const C2 = R.cvCheck = { gap: cvGap, tol: cvRule, plain: cvPlain, bad: [] };
    if (!(cvGap <= cvRule)) C2.bad.push(`coverage gap ${cvGap} is over the allowed ${cvRule.toFixed(3)}`);
    if (!(cvGap > cvPlain)) C2.bad.push(`coverage gap ${cvGap} is inside the plain ${cvPlain}: the control is not one`);
    if (cvPlain !== 0.03) C2.bad.push('the plain coverage rule is not 0.03');
    if (C2.bad.length) { R.failCount++; R.fails.unshift({ chain: 'the coverage tolerance', bad: C2.bad }); }
  }
  R.lvlRelTop = Object.entries(R.lvlRel).sort((a, b) => b[1].max - a[1].max).slice(0, 12).map(([chain, t]) => Object.assign({ chain }, t));
  delete R.lvlRel;
  R.programs = R.programs.size;
  R.ms = Math.round(performance.now() - t0);
  R.done = true;
  return R;

  // ---- Γ's glide frame by its series-reversion table (the rev section of the header) ----
  // the sector section (the header's): for each case, a glide's plan (the chain's last step's homotopy at t) prepared on the
  // whole plane, which gives its family the sector range; N bases per case
  async function sectorTest() {
    const WHOLE = { id: '__sv', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true, whole: true };
    const SR = { cases: 0, compared: 0, rounding: 0, failCount: 0, fails: [] };
    const N = 1024, BIG = 1e29;
    const inf = (x) => (Math.abs(x) >= BIG ? Math.sign(x) * Infinity : x);
    const CASES = [[3, 0, 'exp', 0.5], [3, 1, 'exp', 0.5], [3, 2, 'exp', 0.5], [4, 1, 'exp', 1], [5, 2, 'exp', 0.25], [2, 0, 'sin', 0.5], [4, 3, 'exp', 1]];
    for (const [n, k, fn, t] of CASES) {
      const steps = [St('root', { n, cut: 180, k }), St(fn)], built = steps.map(Funcs.build), bh = built.slice();
      bh[1] = Inverse.homBuilt(built[1], Inverse.homOps(built[1], t));
      const plan = Inverse.planChain(steps, bh, 0, 2), win = { x0: -10, x1: 10, y0: -20 / 3, y1: 20 / 3 };
      const prep = plan.ok ? Inverse.prepare(plan, { win, shape: WHOLE }) : null, j = prep ? prep.inner : -1, sp = prep && prep.rspec[j];
      if (!sp || sp.kind !== 'sector') {
        SR.failCount++; SR.fails.push({ chain: steps.map((x) => x.type).join('>'), n, k, t, bad: ['no sector range'] });
        continue;
      }
      SR.cases++;
      const F = plan.ops[j].fam, after = plan.ops.slice(j + 1), toV = (w) => after.reduceRight((u, o) => (u ? (o.pre(u)[0] || {}).u : null), w);
      // (the bases of random pixels of the pane, and of pixels by the log pole: exp's family input -1 or 0)
      const pole = [C(-1, 0), C(0, 0)].find((v) => { const b = F.bases(v); return !b.length || !b.every(isF); });
      const wp = pole ? after.reduce((u, o) => o.fwd(u), pole) : null, bases = [];
      for (let i = 0; bases.length < N && i < 4 * N; i++) {
        const near = wp && i % 8 === 0, r = Math.exp(rf(-12, -2));
        const w = near ? C(wp.re + r * Math.cos(rf(0, 6.3)), wp.im + r * Math.sin(rf(0, 6.3))) : C(rf(win.x0, win.x1), rf(win.y0, win.y1));
        const v = toV(w);
        if (!isF(v)) continue;
        for (const b of F.bases(v)) if (isF(b) && bases.length < N) bases.push(C(Math.fround(b.re), Math.fround(b.im)));
      }
      const p = C(Math.fround(F.p.re), Math.fround(F.p.im)), data = new Float32Array(1024 * 2 * 4);
      bases.forEach((b, i) => data.set([b.re, b.im, p.re, p.im], 4 * i));
      // (the chain at rest, and the glide's own inverse program, as the single case builds a glide's)
      GLR.setChain(GLChain.build(steps, built));
      const st = { map: { mode: 0, a: 0, b: 2 }, plan, prep, shape: WHOLE, look: { alpha: 1 }, extra: EXTRA_SECTOR };
      if (t < 1) st.inv = GLChain.buildInverse(steps, bh);
      GLR.packShapes([WHOLE], { debounce: false });
      const g = await gpuRun(st, data, bases.length, 1);
      if (g.error) { gpuFailed('sector', g, ' gpu '); break; }
      // (the CPU's apex member's m, to tell float32's placement from a fault)
      const y0Of = (b) => CX.add(CX.mul(sp.al, b), sp.be), dy = CX.mul(sp.al, p), dya = cabs(dy);
      const near1 = (x) => Math.abs(x - Math.round(x)) <= 1e-4 * (1 + Math.abs(x));
      for (let i = 0; i < bases.length; i++) {
        const b = bases[i], c = InvPatterns.sectorRange(sp, b, p, 0), o = g.out.subarray(4 * i, 4 * i + 3);
        const y0 = y0Of(b), ma = -(y0.re * dy.re + y0.im * dy.im) / (dya * dya), round = near1(ma + 0.5);
        const emptyC = c.lo > c.hi, emptyG = o[0] > o[1];
        const msC = emptyC ? null : Math.min(c.hi, Math.max(c.lo, c.ms));
        const close = (a, x) => a === inf(x) || (round && Math.abs(a - inf(x)) <= 1);
        const ok = emptyC === emptyG ? emptyC || (close(c.lo, o[0]) && close(c.hi, o[1]) && close(msC, o[2])) : round;
        SR.compared++;
        if (round) SR.rounding++;
        if (!ok) { SR.failCount++; if (SR.fails.length < 12) SR.fails.push({ n, k, fn, t, base: [b.re, b.im], cpu: [c.lo, c.hi, msC], gpu: Array.from(o) }); }
      }
    }
    return SR;
  }
  async function revTest() {
    const RV = { points: 0, compared: 0, leaves: 0, skipped: 0, failCount: 0, fails: [], ops: [] };
    const steps = [St('gamma')], built = steps.map(Funcs.build), b = built[0];
    const S = { x0: -4, x1: 4, y0: -3, y1: 3 };
    const tab = Reversion.build({ f: b.f, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), fInto: CX.gammaInto, S, V: S, tol: 0.005, K: 10, poles: b.poles });
    tab.blend = { box: S };
    const shape = { id: 'rv', kind: 'rect', a: [-3.9, -2.9], b: [3.9, 2.9] }, win = { x0: -3, x1: 3, y0: -2, y1: 2 }, pix = 0.01, px32 = Math.fround(pix);
    GLR.setChain(GLChain.build(steps, built));
    GLR.packShapes([shape], { debounce: false });
    for (const t of [0.5, 0.75, 0.999, 5e-4]) {
      const planBuilt = [Inverse.homBuilt(b, Inverse.homOps(b, t, { revOf: (x) => (x === b ? tab : null) }))];
      const plan = Inverse.planChain(steps, planBuilt), prep = plan.ok && Inverse.prepare(plan, { win, shape });
      RV.ops.push(plan.ok ? plan.ops.map((o) => o.kind).join(',') : 'none: ' + plan.reason);
      if (!prep || !prep.ok || RV.ops[RV.ops.length - 1] !== 'BLEND,AFF,REV,AFF') { RV.failCount++; RV.fails.push({ t, bad: ['no REV plan: ' + RV.ops[RV.ops.length - 1]] }); continue; }
      const pts = Array.from({ length: NP }, () => C(Math.fround(rf(win.x0, win.x1)), Math.fround(rf(win.y0, win.y1))));
      const data = new Float32Array(1024 * 2 * 4);
      pts.forEach((w, i) => { data[4 * i] = w.re; data[4 * i + 1] = w.im; data[4 * i + 2] = px32; });
      // (the glide's own program, GLChain.buildInverse with Γ's homotopy at u; a REV op needs no chainHom, so the walk's
      // recording program draws it as it is)
      const st = { map: { mode: 0, a: 0, b: steps.length }, plan, prep, shape, look: { alpha: 1, alphaOwn: 1 }, inv: GLChain.buildInverse(steps, planBuilt), extra: EXTRA_WALK };
      const g = await gpuRun(st, data, NP, ROWS);
      if (g.error) { gpuFailed(`rev u = ${t}`, g); continue; }
      const B = GLR.inverseB(1), K = Math.min(B, GLR.inverseK(1)), cpuOf = (w) => Inverse.enumerate(plan, prep, w, px32, { K, B, paths: true });
      for (let i = 0; i < NP; i++) {
        RV.points++;
        const w = pts[i], cpu = cpuOf(w), d = 2e-4 * (1 + cabs(w)), sig = (r) => r.leaves.slice(0, 8).map((x) => x.path).join('|') + '#' + Math.min(r.visited, 9);
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => sig(cpuOf(C(w.re + d * dx, w.im + d * dy))) !== sig(cpu))) { RV.skipped++; continue; }
        RV.compared++;
        const o = g.out, at = (row) => [o[4 * (row * NP + i)], o[4 * (row * NP + i) + 1], o[4 * (row * NP + i) + 2], o[4 * (row * NP + i) + 3]];
        const bad = [];
        if (at(8)[0] !== cpu.visited) bad.push(`visited gpu ${at(8)[0]} cpu ${cpu.visited}`);
        cpu.leaves.slice(0, 8).forEach((c, r) => {
          RV.leaves++;
          const q = at(r);
          if (isF(c.z) && !(Math.hypot(q[0] - c.z.re, q[1] - c.z.im) <= 2e-3 * (1 + cabs(c.z)))) bad.push(`leaf ${r} z gpu ${q[0]},${q[1]} cpu ${c.z.re},${c.z.im} (${c.path})`);
          // (its |dz/dw|, ixScale's √|det J|: a BLEND's (1 − s) I + s J below t0)
          const sc = Math.sqrt(Math.abs(c.J[0] * c.J[3] - c.J[1] * c.J[2]));
          if (isF(c.z) && Number.isFinite(sc) && !(Math.abs(q[3] - sc) <= 2e-3 * (1 + sc))) bad.push(`leaf ${r} |dz/dw| gpu ${q[3]} cpu ${sc} (${c.path})`);
        });
        if (bad.length) { RV.failCount++; if (RV.fails.length < 12) RV.fails.push({ t, w: [w.re, w.im], bad: bad.slice(0, 4) }); }
      }
    }
    return RV;
  }
  async function flipTest() {
    const out = { cases: [], ok: true };
    const disc = { id: 7, kind: 'disc', c: [0.3, 0.2], r: 0.9 };
    const win = { x0: -3.4, x1: 3.4, y0: -4.3, y1: 4.3 };
    const seqs = [
      ['poly', [{ co: '1, 0, 0, 0, -1, 0' }, { co: '1, 0, 0, 0, 0, 5' }, { co: '1, 0, 0, 0, -1, 0' }]],
      ['rational', [{ p: '1, 2', q: '1, 0' }, { p: '1, 2', q: '0, 1' }, { p: '1, 2', q: '1, 0' }]],
      // through degeneracy: (z + 2) / (2z + 4) is the constant 1/2 (its image is a point: nothing to fill)
      ['mobius', [{ a: '1', b: '2', c: '1', d: '3' }, { a: '1', b: '2', c: '2', d: '4' }, { a: '1', b: '2', c: '2', d: '4.1' }, { a: '1', b: '2', c: '2', d: '4' }, { a: '1', b: '2', c: '1', d: '3' }]],
    ];
    const mesh = Region.buildMesh(disc, win, 60);
    const res = GLR.createMesh(Region.meshInstances(mesh));
    const W = 205, H = 258;
    for (const [type, list] of seqs) {
      let prevFwd = null, prevInv = null;
      for (const params of list) {
        const steps = [St(type, params)], built = steps.map(Funcs.build);
        const info = GLChain.build(steps, built);
        GLR.setChain(info);
        const plan = Inverse.planChain(steps, built);
        const rec = { type, params: JSON.stringify(params), fwdKey: info.key, slots: info.slots, invKey: info.inverse && info.inverse.key, eligible: plan.ok };
        if (prevFwd !== null) { rec.fwdKeySame = prevFwd === info.key; rec.invKeyChanged = prevInv !== rec.invKey; }
        // the frame: the inverse pass when eligible and compiled (waited for), else the forward mesh
        let drawn = 'forward';
        GLR.packShapes([disc], { debounce: false });
        const prep = plan.ok ? Inverse.prepare(plan, { win, shape: disc }) : null;
        // the view: fitted to the image of the disc (boundary samples through the step's own map)
        const f = built[0].f, bs = [];
        for (let k = 0; k < 64; k++) { const w = f(C(disc.c[0] + disc.r * Math.cos(k * Math.PI / 32), disc.c[1] + disc.r * Math.sin(k * Math.PI / 32))); if (isF(w) && cabs(w) < 1e3) bs.push(w); }
        const bx = bs.length ? [Math.min(...bs.map((w) => w.re)), Math.max(...bs.map((w) => w.re)), Math.min(...bs.map((w) => w.im)), Math.max(...bs.map((w) => w.im))] : [-1, 1, -1, 1];
        const view = { cx: (bx[0] + bx[1]) / 2, cy: (bx[2] + bx[3]) / 2, s: Math.min(1e4, 0.8 * Math.min(W / Math.max(1e-6, bx[1] - bx[0]), H / Math.max(1e-6, bx[3] - bx[2]))) };
        const look = { color: '#3B6FD4', color2: '#8CABE5', alpha: 1, alphaOwn: 1, pattern: 'solid', cell: 0.5 };
        const frame = () => {
          GLR.begin(W, H, [1, 1, 1, 1]);
          let r = 'error';
          if (plan.ok && prep && prep.ok) r = GLR.drawInverse({ map: { mode: 0, a: 0, b: 1 }, plan, prep, shape: disc, view, dpr: 1, look });
          if (r !== 'drawn') GLR.drawRegion(res, Object.assign({ map: { mode: 0, a: 0, b: 1 }, view, dpr: 1, L: 4, cacheKey: null, sync: true }, look));
          return r;
        };
        const r = await untilCompiled(frame, FLIP_WAIT_MS);
        drawn = r === 'drawn' ? 'inverse' : 'forward';
        rec.drawn = drawn;
        const px = new Uint8Array(W * H * 4);
        gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let filled = 0;
        for (let k = 0; k < W * H; k++) if (px[4 * k + 2] > 150 && px[4 * k] < 150) filled++;
        rec.filled = filled;
        // the program drawn is the current inverse key's, built from this info's lib + walker
        if (drawn === 'inverse') {
          const [, fs] = GLR._src.invSources(GLR.inverseB(1), false, []);
          rec.srcHasLib = fs.includes(info.inverse.lib) && fs.includes(info.inverse.walker);
          rec.status = GLR.inverseStatus(1);
        }
        // the forward key is constant across the poly and Mobius flips; rational q '1, 0' -> '0, 1' trims q to one
        // coefficient, which changes the forward key itself (GLChain's ['rational', 2, 2] -> ['rational', 2, 1])
        rec.constant = !!(built[0].props && built[0].props.constant) || (type === 'mobius' && !(built[0].props && built[0].props.mobius));
        rec.ok = (filled > 200 || rec.constant) && (type === 'rational' || rec.fwdKeySame !== false) && (prevFwd === null || rec.invKeyChanged) && (drawn !== 'inverse' || rec.srcHasLib) && (drawn === 'inverse') === plan.ok;
        if (!rec.ok) out.ok = false;
        out.cases.push(rec);
        prevFwd = info.key; prevInv = rec.invKey;
      }
    }
    GLR.destroy(res);
    return out;
  }
};
