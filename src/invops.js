// @ts-check
'use strict';
// The inverse's primitive ops and the catalog's decomposition into them (notes/sphere-design/SPEC.md, sections 3.2
// and 3.3). Inverse takes these names at the top of
// its closure (const { ... } = InvOps), and glsl.js's walker reads them too. A closure of its own,
// as every module of src/ is, so that the test pages that inline the sources into one script see one name, InvOps.
const InvOps = (() => {
  const { C } = CX;
  const { add, sub, mul, div, neg, conj, abs, exp, log, scale, isFin, isZero } = CX;
  const PI = Math.PI, TAU = 2 * PI, DEG = PI / 180, LN2 = Math.LN2;
  const ONE = C(1, 0), ZERO = C(0, 0), I = C(0, 1);
  const IPOW_MAX = 16;       // the integer powers budget (SPEC 3.1; Inverse.IPOW_MAX)
  const sgn = (x) => (x < 0 ? -1 : 1);

  // =====================================================================================================
  // 1. Primitive ops (SPEC 3.2). The CPU and the GLSL share these semantics exactly.
  // =====================================================================================================
  // Op: {kind, p (parameters, for glsl.js), fwd(u) -> w, pre(w) -> Member[] (single-valued and finite ops),
  //      fam: null | {type: 'fin', count} | {type: 'add', p, nb, bases(w) -> (C|null)[], member(w, b, m, base)}
  //               | {type: 'log', beta, S, lo, hi, inf, radial, count, L0(w), member(w, m, L0)},
  //      undef, branch: (C|null)[] (null = infinity) input points; poles: C[] (input points mapped to infinity);
  //      lattice: {base, step} | null (a pole lattice); infPre: infinity is a preimage of infinity; infAt(w): infinity
  //      is a preimage of the finite point w; critical() -> Crit | null (not known)}
  // Crit: {crit: [{u, mult, w}] (the critical points u in the input plane, null = infinity, where fwd' vanishes to order
  //      mult, and their values w, null = infinity), lattice: {base, step, values} | null (critical points base + n step,
  //      each simple, their values among values), asym: (C|null)[] (asymptotic values: limits of fwd along a path to
  //      infinity, null = infinity)}
  // Member: {u, d: du/dw | anti: true, lvl (output units, +Infinity: no range), lg: unit gradient of lvl (output
  //      plane) | null, lam: log u | null, dlam: d(log u)/dw (with lam), m}
  // Parameters in p (read by glsl.js's uInv allocator): AFF {a, b}; MOB {m: [a, b, c, d]}; IPOW {n};
  //      ROOTPOW {s, beta, theta, k, lo, hi, mode: 'int' | 'finite' | 'inf'}; EXPC {L0}; LOG {theta, k, lo, hi};
  //      IJOUK {sg}; QUAD {a, b, c}; RAT2 {P: [p2, p1, p0], Q: [q2, q1, q0]}; RAT3 ... RAT16 {P: [p_n, ..., p0], Q: [q_n, ..., q0]}; NEWT {t, back?: the step's exact ops, anchor?: {re, y0, y1}}; REV {tab: a Reversion table};
//      the others {} (EXPM1 among them).
  function op(kind, p, fwd, o) {
    return Object.assign({ kind, p, fwd, fam: null, undef: [], branch: [], poles: [], lattice: null, infPre: true, infAt: null, critical: () => CRIT_NONE }, o);
  }
  // the Crit of an op with no critical points and no asymptotic values (a Möbius map, a branch of a root, log or an
  // inverse trigonometric function, conjugation)
  const CRIT_NONE = Object.freeze({ crit: [], lattice: null, asym: [] });
  const crit = (list, lattice = null, asym = []) => ({ crit: list, lattice, asym });
  const ONEM = (u, d, extra) => Object.assign({ u, d, lvl: Infinity, lg: null, lam: null, dlam: null }, extra);

  function opAff(a, b) {
    const ia = CX.inv(a);
    return op('AFF', { a, b }, (u) => add(mul(a, u), b), { pre: (w) => [ONEM(div(sub(w, b), a), ia)] });
  }
  function opMob(m) {
    const [a, b, c, d] = m, det = sub(mul(a, d), mul(b, c)), cz = isZero(c);
    return op('MOB', { m }, (u) => CX.mobApply(m, u), {
      poles: cz ? [] : [neg(div(d, c))], infPre: cz,
      infAt: (w) => { const den = add(mul(neg(c), w), a); return den.re === 0 && den.im === 0; },
      pre: (w) => {
        const den = add(mul(neg(c), w), a);
        if (den.re === 0 && den.im === 0) return [];                       // w = a/c: the image of infinity
        return [ONEM(div(sub(mul(d, w), b), den), div(det, mul(den, den)))];
      },
    });
  }
  function opIpow(n, fwd) {
    const an = Math.abs(n);
    return op('IPOW', { n }, fwd || ((u) => CX.ipow(u, n)), {
      fam: { type: 'fin', count: an }, poles: n < 0 ? [ZERO] : [], infPre: n > 0,
      infAt: (w) => n < 0 && isZero(w),
      critical: () => (an < 2 ? CRIT_NONE : crit([{ u: ZERO, mult: an - 1, w: n > 0 ? ZERO : null }, { u: null, mult: an - 1, w: n > 0 ? null : ZERO }])),
      pre: (w) => {
        if (w.re === 0 && w.im === 0) return n > 0 ? [ONEM(ZERO, C(Infinity, 0), { m: 0, mult: an })] : [];
        const q = n > 0 ? w : CX.inv(w);
        const r = Math.pow(abs(q), 1 / an), t = Math.atan2(q.im, q.re), out = [];
        for (let j = 0; j < an; j++) {
          const th = (t + TAU * j) / an, u = C(r * Math.cos(th), r * Math.sin(th));
          out.push(ONEM(u, div(u, scale(w, n)), { m: j }));
        }
        return out;
      },
    });
  }
  // w = u^s on the branch (theta, k): L = log_{theta,k} u, Im L in (lo, hi]; members L_m = beta (Log w + 2 pi i m)
  function opRootPow(s, theta, k, fwd) {
    const beta = CX.inv(s), lo = theta - TAU + TAU * k, hi = theta + TAU * k, sAbs = abs(s);
    const mode = beta.im === 0 && Math.abs(beta.re - Math.round(beta.re)) < 1e-12 && Math.round(beta.re) !== 0 ? 'int'
      : Math.abs(beta.re) <= 1e-12 * abs(beta) ? 'inf' : 'finite';
    const S = C(-TAU * beta.im, TAU * beta.re);                          // L_m = L_0 + m S
    const L0 = (w) => mul(beta, log(w));
    const member = (w, m, l0) => {
      const L = C(l0.re + m * S.re, l0.im + m * S.im);
      const a = L.im - lo, b = hi - L.im, u = exp(L);
      const g = mul(I, conj(div(beta, w))), gl = abs(g) || 1, sg_ = a < b ? 1 : -1;
      const dl = div(beta, w);
      return { u, d: mul(dl, u), lvl: Math.min(a, b) * sAbs * abs(w), lg: C(sg_ * g.re / gl, sg_ * g.im / gl), lam: L, dlam: dl, m };
    };
    const o = op('ROOTPOW', { s, beta, theta, k, lo, hi, mode }, fwd || ((u) => CX.pow(u, s, theta, k)), {
      undef: mode === 'inf' || s.im !== 0 ? [ZERO, null] : [], branch: [ZERO, null],
      poles: s.re < 0 ? [ZERO] : [], infPre: s.re > 0,
      infAt: (w) => s.re < 0 && isZero(w),
    });
    if (mode === 'int') {
      o.pre = (w) => {
        if (w.re === 0 && w.im === 0) return [];
        const l0 = L0(w);
        return [member(w, Math.round(((lo + hi) / 2 - l0.im) / (TAU * beta.re)), l0)];
      };
    } else {
      o.fam = { type: 'log', beta, S, lo, hi, inf: mode === 'inf', radial: mode === 'inf' || Math.abs(beta.re) <= Math.abs(beta.im) / 8,
        count: mode === 'inf' ? Infinity : Math.ceil(1 / Math.abs(beta.re)) + 3, L0, member };
      o.pre = () => [];
    }
    return o;
  }
  // additive families: bases(w) (member 0 of each base, null when undefined), member u = base + m p
  function famAdd(p, nb, bases, dudw) {
    return { type: 'add', p, nb, bases, member: (w, b, m, base) => { const u = add(base, scale(p, m)); return ONEM(u, dudw(u, w), { m }); } };
  }
  // (exp's asymptotic values: 0, as Re u tends to -infinity, and infinity, as Re u tends to +infinity)
  const EXP_ASYM = [ZERO, null];
  // e^u - 1, and its principal inverse log(1 + w), without the cancellation of e^u and 1 (of 1 + w and 1) near 0
  const expm1 = (u) => { const em = Math.expm1(u.re), h = Math.sin(u.im / 2); return C(em * Math.cos(u.im) - 2 * h * h, (em + 1) * Math.sin(u.im)); };
  const log1p = (w) => C(0.5 * Math.log1p(2 * w.re + w.re * w.re + w.im * w.im), Math.atan2(w.im, 1 + w.re));
  // u -> e^u - 1: the exponential's zoom path's op ((e^{tz} - 1)/t + t, Inverse.homOps), the exponential shifted by 1 so that
  // the path's first frames (t near 0, e^{tz} near 1) keep their digits in float32, where e^{tz} and an affine map's offset
  // 1/t do not. Its asymptotic values: -1 and infinity
  function opExpm1() {
    return op('EXPM1', {}, expm1, {
      undef: [null], fam: famAdd(C(0, TAU), 1, (w) => (w.re === -1 && w.im === 0 ? [] : [log1p(w)]), (u, w) => CX.inv(add(w, ONE))), pre: () => [],
      critical: () => crit([], null, [C(-1, 0), null]),
    });
  }
  function opExp(Lc) {
    if (!Lc) {
      return op('EXP', {}, CX.exp, {
        undef: [null], fam: famAdd(C(0, TAU), 1, (w) => (isZero(w) ? [] : [log(w)]), (u, w) => CX.inv(w)), pre: () => [],
        critical: () => crit([], null, EXP_ASYM),
      });
    }
    return op('EXPC', { L0: Lc }, (u) => CX.exp(mul(u, Lc)), {
      undef: [null], fam: famAdd(div(C(0, TAU), Lc), 1, (w) => (isZero(w) ? [] : [div(log(w), Lc)]), (u, w) => CX.inv(mul(Lc, w))), pre: () => [],
      critical: () => crit([], null, EXP_ASYM),
    });
  }
  function opLog(theta, k, fwd) {
    const lo = theta - TAU + TAU * k, hi = theta + TAU * k;
    return op('LOG', { theta, k, lo, hi }, fwd || ((u) => CX.log(u, theta, k)), {
      branch: [ZERO, null], poles: [ZERO],
      pre: (w) => {
        const u = exp(w), a = w.im - lo, b = hi - w.im;
        return [{ u, d: u, lvl: Math.min(a, b), lg: a < b ? C(0, 1) : C(0, -1), lam: w, dlam: ONE }];
      },
    });
  }
  // Family bases: cancellation-free principal inverse trig. CX.asin evaluates
  // -i log(iw + sqrt(1 - w^2)); in half the plane iw and sqrt(1 - w^2) nearly cancel and the base loses about
  // 2 log10|w| digits (float64: misses the 3.10 tolerance from |w| ~ 1e4; float32: wrong from |w| ~ 100). Here
  // t1 = iw + s and t2 = s - iw (s = sqrt(1 - w^2)) satisfy t1 t2 = 1, so log t1 = -log t2, and the factor of larger
  // modulus is the sum without cancellation. atan: (i/2)(log(1 - iw) - log(1 + iw)) only for |w| <= 1, else
  // sign(Re w) pi/2 - atan(1/w). The values are CX's principal values away from the cuts (any solution would do: the
  // family enumerates base + m p for every base). The GLSL bases (INV_LIB, SPEC 4.1) must use these same forms.
  // CX.acosh (log(w + sqrt(w - 1) sqrt(w + 1))) is already cancellation-free and is kept.
  function asinS(w) {
    const s = CX.sqrt(sub(ONE, mul(w, w))), iw = C(-w.im, w.re);
    const t1 = add(iw, s), t2 = sub(s, iw);
    const l = abs(t1) >= abs(t2) ? log(t1) : neg(log(t2));
    return C(l.im, -l.re);
  }
  const acosS = (w) => sub(C(PI / 2, 0), asinS(w));
  const asinhS = (w) => { const s = asinS(C(-w.im, w.re)); return C(s.im, -s.re); };        // -i asin(i w)
  function atanS(w) {
    const small = (v) => { const iv = C(-v.im, v.re), d = sub(log(sub(ONE, iv)), log(add(ONE, iv))); return C(-d.im / 2, d.re / 2); };
    if (!(abs(w) > 1)) return small(w);
    const t = small(CX.inv(w));
    return C((w.re < 0 ? -PI / 2 : PI / 2) - t.re, -t.im);
  }
  const atanhS = (w) => { const t = atanS(C(-w.im, w.re)); return C(t.im, -t.re); };        // -i atan(i w)
  const periodic = (kind, fwd, p, nb, bases, dudw, o) => op(kind, {}, fwd, Object.assign({ undef: [null], fam: famAdd(p, nb, bases, dudw), pre: () => [] }, o));
  // (sin and cos: critical points a lattice of step pi with the values +-1; sinh and cosh the same turned by i, with
  // the values +-i and +-1; each of the four the asymptotic value infinity, along the axis where it grows; tan and tanh:
  // no critical points, the asymptotic values +-i and +-1)
  const MINUS_ONE = C(-1, 0), PM1 = [ONE, MINUS_ONE], PMI = [I, C(0, -1)];
  const critLat = (base, step, values) => () => crit([], { base, step, values }, [null]);
  const opSin = () => periodic('SIN', CX.sin, C(TAU, 0), 2, (w) => { const a = asinS(w); return [a, sub(C(PI, 0), a)]; }, (u) => CX.inv(CX.cos(u)),
    { critical: critLat(C(PI / 2, 0), C(PI, 0), PM1) });
  const opCos = () => periodic('COS', CX.cos, C(TAU, 0), 2, (w) => { const a = acosS(w); return [a, neg(a)]; }, (u) => neg(CX.inv(CX.sin(u))),
    { critical: critLat(ZERO, C(PI, 0), PM1) });
  const opTan = () => periodic('TAN', CX.tan, C(PI, 0), 1, (w) => (w.re === 0 && Math.abs(w.im) === 1 ? [] : [atanS(w)]),
    (u, w) => CX.inv(add(ONE, mul(w, w))), { infPre: false, lattice: { base: C(PI / 2, 0), step: C(PI, 0) }, critical: () => crit([], null, PMI) });
  const opSinh = () => periodic('SINH', CX.sinh, C(0, TAU), 2, (w) => { const a = asinhS(w); return [a, sub(C(0, PI), a)]; }, (u) => CX.inv(CX.cosh(u)),
    { critical: critLat(C(0, PI / 2), C(0, PI), PMI) });
  const opCosh = () => periodic('COSH', CX.cosh, C(0, TAU), 2, (w) => { const a = CX.acosh(w); return [a, neg(a)]; }, (u) => CX.inv(CX.sinh(u)),
    { critical: critLat(ZERO, C(0, PI), PM1) });
  // u -> cosh(p + u) - √2, p = arsinh 1 (NatPaths.coshm): cosh's zoom path's op (Inverse.homOps), cosh shifted so that the
  // path's first frames (u near 0) keep their digits in float32, as EXPM1 does exp's. Its critical points -p + iπk, with
  // the values ±1 - √2, which are also ACOSHM's branch points
  const COSHM_CV = [C(1 - Math.SQRT2, 0), C(-1 - Math.SQRT2, 0)];
  const opCoshm = () => periodic('COSHM', NatPaths.coshm, C(0, TAU), 2, (w) => { const a = NatPaths.acoshm(w); return [a, sub(C(-2 * NatPaths.ASH1, 0), a)]; },
    (u) => CX.inv(CX.sinh(add(u, C(NatPaths.ASH1, 0)))), { critical: critLat(C(-NatPaths.ASH1, 0), C(0, PI), COSHM_CV) });
  const opTanh = () => periodic('TANH', CX.tanh, C(0, PI), 1, (w) => (w.im === 0 && Math.abs(w.re) === 1 ? [] : [atanhS(w)]),
    (u, w) => CX.inv(sub(ONE, mul(w, w))), { infPre: false, lattice: { base: C(0, PI / 2), step: C(0, PI) }, critical: () => crit([], null, PM1) });
  // Saturation points: u = tanh w tends to +-1 (tan w to +-i) far out in its strip, and float32 rounds u to the
  // point itself long before the strip ends (tanh 8 = 1 - 2.3e-7): a shape through +-1 then lost its image there. The
  // members of ATANH / ATAN carry the offset from their anchor, computed without cancellation, with its logarithm (no
  // underflow for any w) and d(log offset)/dw:
  //   tanh w = s - 2 s e / (1 + e), s = sgn Re w, e = exp(-2 s w) (|e| <= 1); log offset = ln 2 + i pi [s > 0] - 2 s w -
  //   log(1 + e); its derivative -2 s / (1 + e). tan w = -i tanh(i w). anc.a: anchor 0 (+1, or -i for tan) or 1.
  function tanhAnc(w) {
    const sg = w.re >= 0 ? 1 : -1;
    const e = exp(C(-2 * sg * w.re, -2 * sg * w.im)), ope = add(ONE, e);
    const d = scale(div(e, ope), -2 * sg), lo = log(ope);
    return { a: sg > 0 ? 0 : 1, pu: C(sg, 0), d, l: C(LN2 - 2 * sg * w.re - lo.re, (sg > 0 ? PI : 0) - 2 * sg * w.im - lo.im), dl: scale(CX.inv(ope), -2 * sg) };
  }
  function tanAnc(w) {
    const t = tanhAnc(C(-w.im, w.re));
    return { a: t.a, pu: C(0, -t.pu.re), d: C(t.d.im, -t.d.re), l: C(t.l.re, t.l.im - PI / 2), dl: C(-t.dl.im, t.dl.re) };
  }
  // principal inverse trig functions as forward steps: u = g(w), range level on w
  const opRange = (kind, fwd, g, dg, lvl, o) => op(kind, {}, fwd, Object.assign({
    pre: (w) => { const r = lvl(w); return [{ u: g(w), d: dg(w), lvl: r[0], lg: r[1], lam: null, dlam: null, anc: o && o.ancOf ? o.ancOf(w) : null }]; },
  }, o));
  const P1 = [C(1, 0), C(-1, 0)], PI_ = [C(0, 1), C(0, -1)];
  const opAsin = () => opRange('ASIN', CX.asin, CX.sin, CX.cos, (w) => [PI / 2 - Math.abs(w.re), C(-sgn(w.re), 0)], { branch: P1.concat([null]) });
  const opAcos = () => opRange('ACOS', CX.acos, CX.cos, (w) => neg(CX.sin(w)), (w) => (w.re < PI - w.re ? [w.re, C(1, 0)] : [PI - w.re, C(-1, 0)]), { branch: P1.concat([null]) });
  const opAtan = () => opRange('ATAN', CX.atan, CX.tan, (w) => { const c = CX.cos(w); return CX.inv(mul(c, c)); }, (w) => [PI / 2 - Math.abs(w.re), C(-sgn(w.re), 0)], { branch: PI_.slice(), poles: PI_.slice(), infPre: false, ancOf: tanAnc, anchors: [C(0, -1), C(0, 1)] });
  const opAsinh = () => opRange('ASINH', CX.asinh, CX.sinh, CX.cosh, (w) => [PI / 2 - Math.abs(w.im), C(0, -sgn(w.im))], { branch: PI_.concat([null]) });
  const acoshLvl = (w, a = w.re) => { const b = PI - Math.abs(w.im); return a < b ? [a, C(1, 0)] : [b, C(0, -sgn(w.im))]; };
  const opAcosh = () => opRange('ACOSH', CX.acosh, CX.cosh, CX.sinh, (w) => acoshLvl(w), { branch: P1.concat([null]) });
  // u -> arcosh(√2 + u) - arsinh 1 (NatPaths.acoshm): arcosh's zoom path's op, COSHM's inverse
  const opAcoshm = () => opRange('ACOSHM', NatPaths.acoshm, NatPaths.coshm, (w) => CX.sinh(add(w, C(NatPaths.ASH1, 0))), (w) => acoshLvl(w, w.re + NatPaths.ASH1),
    { branch: COSHM_CV.concat([null]) });
  const opAtanh = () => opRange('ATANH', CX.atanh, CX.tanh, (w) => { const c = CX.cosh(w); return CX.inv(mul(c, c)); }, (w) => [PI / 2 - Math.abs(w.im), C(0, -sgn(w.im))], { branch: P1.slice(), poles: P1.slice(), infPre: false, ancOf: tanhAnc, anchors: [C(1, 0), C(-1, 0)] });
  function opJouk(fwd) {
    return op('JOUK', {}, fwd || ((u) => scale(add(u, CX.inv(u)), 0.5)), {
      fam: { type: 'fin', count: 2 }, poles: [ZERO],
      critical: () => crit([{ u: ONE, mult: 1, w: ONE }, { u: MINUS_ONE, mult: 1, w: MINUS_ONE }]),
      pre: (w) => {
        const s = mul(CX.sqrt(sub(w, ONE)), CX.sqrt(add(w, ONE))), e = add(w, s);
        return [e, CX.inv(e)].map((u, m) => { const u2 = mul(u, u); return ONEM(u, div(scale(u2, 2), sub(u2, ONE)), { m }); });
      },
    });
  }
  function opIjouk(sg, fwd) {
    return op('IJOUK', { sg }, fwd, {
      branch: P1.slice(), infPre: sg > 0,
      pre: (w) => {
        const r = abs(w), u = scale(add(w, CX.inv(w)), 0.5);
        if (!isFin(u)) return [];
        return [{ u, d: scale(sub(ONE, CX.inv(mul(w, w))), 0.5), lvl: sg > 0 ? r - 1 : 1 - r, lg: scale(w, (sg > 0 ? 1 : -1) / (r || 1)), lam: null, dlam: null }];
      },
    });
  }
  // H(t)(u) = w by Newton: a homotopy's step with no exact ops. H(t): the map at time t; t in (0, 1). back: the step's
  // own exact ops (forward order, every one single-valued or a finite family, NEWT_SEEDS members in all at most) or null.
  // Members: m = 0, continued in t from u = w (H(0) is the identity): one Newton step at each stage k/K of the fixed grid
  // up to t (k = 1 ... newtGridK(t), K = NEWT_K), one at t, then NEWT_POL more at t. (The grid is fixed so that the
  // roots pass of a glide's next frame, which stores the root at its last grid stage, resumes the same walk: the
  // member it finds is the full walk's, bit for bit.) With back, m = 1 + i, continued back in t from the i-th of f = H(1)'s points
  // over w (back's members, mixed radix with the last op's member least significant): one step at each of
  // newtBackK(t) stages from 1 down to t, then NEWT_POL more; a member is kept when it differs from every one before it in the list.
  // Without back, m = 1, another root at t, by Newton deflated by the first (its seed 2w - u0, where a map near a 2:1
  // one about w puts it; NEWT_DEF steps); or, for pole {p, res, reg} (f's one simple pole), Newton from the root the pole
  // puts over w (poleSeed; NEWT_LAD steps), whether or not member 0 exists. A member is dropped when H_t(u) misses w.
  // The walks (member 0's grid and its step at t, the seeded walk back, member 1's deflated steps, the pole's and the
  // ladder's NEWT_LAD steps) take
  // the GPU kit's own derivative, a forward difference over NEWT_FD (1 + |u|) that reuses H(u) (glsl.js's _run takes
  // it: its first evaluation of a pass is H(u), which sets h, and its second, H(u + h), gives (H(u + h) - H(u)) / h):
  // where a stage's one step leaves |H - w| large, the walk leaps between basins and its derivative decides where it lands, so
  // the CPU's and the GPU's walks land alike and part only by float32's rounding (#1929). The polish, the hit test and a
  // member's own H' take a central difference over 1e-6 (1 + |u|), which float64 holds: the roots stay float64's.
  // glsl.js's NEWT runs the same walks with chainHom. (One step per stage, as every pixel of a glide frame walks: on a
  // 41 x 41 grid of w at five t, more steps per stage change the root found only where the walk passes near a critical
  // point: nowhere for Joukowski, under 0.6 % of the points for z^2 + 1/z, z + z^3/3, cos z, ζ. The walks from t = 0
  // and from f's points find every point of H_t over w on a 40 x 26 grid of Joukowski's, z^2 + 1/z's and ijouk's
  // windows at t = .25, .5, .75 but where it lies on the homotopy's cut: points born and lost between 0 and 1 are the
  // ones they cannot reach)
  // the ladder's seeds for w: NEWT_LADDER.length points on the vertical line Re u = anchor.re, evenly spread over
  // Im u in [anchor.y0, anchor.y1], the part of the shape's preimage the source window shows (only roots there are
  // drawn). Without an anchor they sit about w / (1 - t), where (1 - t) u + t f(u) = w puts a root when t f(u) is
  // small against w, over NEWT_SPAN either side
  const NEWT_SPAN = 2.5;
  const NEWT_LADDER = [0.5 / 6, 1.5 / 6, 2.5 / 6, 3.5 / 6, 4.5 / 6, 5.5 / 6];
  const ladderSeed = (w, t, anchor, f) => {
    if (anchor) return C(anchor.re, anchor.y0 + f * (anchor.y1 - anchor.y0));
    const c = w.im / (1 - t);
    return C(w.re / (1 - t), c - NEWT_SPAN + f * 2 * NEWT_SPAN);
  };
  // two members closer than this (relative to 1 + |u|) are one (the CPU's; glsl.js has the float32 one)
  const NEWT_SAME = 1e-6;
  const NEWT_K = 32, NEWT_POL = 4, NEWT_DEF = 24, NEWT_SEEDS = 4, NEWT_LAD = 10;
  // the walks' forward difference step, relative to 1 + |u| (glsl.js's _run has the same step: float32 cannot difference finer)
  const NEWT_FD = 1e-3;
  const { NEWT_RAY, newtRayStages, rimOf, rimLevel } = NewtRay;
  const newtBackK = (t) => Math.max(1, Math.ceil(NEWT_K * (1 - t)));
  // the last stage k of member 0's grid walk at t (k / NEWT_K <= t), of t as float32: the GPU's
  const newtGridK = (t) => Math.min(NEWT_K, Math.floor(NEWT_K * Math.fround(t)));
  // a NEWT op with neither seeds (back: a walk back from its step's own exact ops) nor every root (deg): it finds two
  // of H_t's points over w
  const newtUnseeded = (o) => o.kind === 'NEWT' && !(o.p && (o.p.back || o.p.deg));
  // the built step whose homotopy NEWT op o of built step st walks: a recognised formula's sub-step or a Repeat's block
  // step (o.sub, Inverse.homOps), else st
  function newtStepOf(st, o) {
    const parts = st && st.repeat ? st.repeat.block : st && st.rec ? st.rec.built : null;
    return o.sub != null && parts && parts[o.sub] ? parts[o.sub] : st;
  }
  // whether ops hold such an op, and every one of them walks a step whose id (idOf(o)) is in ids
  function newtFamily(ops, idOf, ids) {
    const ns = ops.filter(newtUnseeded);
    return ns.length > 0 && ns.every((o) => ids.has(idOf(o)));
  }
  // the member counts of exact ops ops when every one is single-valued (AFF, MOB, IJOUK) or a finite family (IPOW,
  // JOUK, QUAD, RAT2, RAT3, RAT4) with NEWT_SEEDS members in all at most, else null. (The others' points over w are infinitely many,
  // or a log family's, which prepare sets: a principal member alone would seed one sheet of many)
  const NEWT_SEED_KINDS = new Set(['AFF', 'MOB', 'IJOUK', 'IPOW', 'JOUK', 'QUAD', 'RAT2', 'RAT3', 'RAT4']);
  function newtSeedCounts(ops) {
    if (!ops || !ops.length || !ops.every((o) => NEWT_SEED_KINDS.has(o.kind))) return null;
    const n = ops.map((o) => (!o.fam ? 1 : o.fam.type === 'fin' && !o.lattice ? o.fam.count : 0));
    return n.every((k) => k > 0) && n.reduce((a, k) => a * k, 1) <= NEWT_SEEDS ? n : null;
  }
  // A polynomial homotopy's members (opNewt with deg): every root of H_t(u) = w, for a step that is a polynomial of
  // degree deg (2 to NEWT_POLY_MAX) whose homotopy is one in u at each t (the straight line from z to f(z), or an
  // affine conjugate of f: its zoom). H_t's coefficients a_0 ... a_d (low first) are read off its values at the d + 1
  // roots of unity (newtPolyCoeffs, to within NEWT_COEF_ERR (de + 1) times the sum of their sizes: to 0.4 times that at
  // most on 3000 seeded polynomials of degree 3 to 12 with coefficients up to 2); its degree at t, de, is the last
  // coefficient above NEWT_POLY_EPS of the largest (a homotopy pieced from several steps may have a lower one).
  // Aberth's simultaneous iteration (newtAberth) finds the de roots of a(u) - w from de points on the circle of
  // Fujiwara's bound, rotated by NEWT_ABERTH_ROT, and multipleRoots groups the points that stand for one multiple root.
  // A point is polished by Newton on H_t itself, as the other members are, and is a root where it hits w, or where H_t
  // is within the rounding bound of a(u) - w there and Newton's step has converged. A group's centre is polished on H_t
  // as a root of its multiplicity until it hits w, and kept, with that multiplicity, where it hits w; else, where every
  // point of the group is a root and the points stay apart, they are simple roots (two near roots stay two); else the
  // centre is kept where H_t is within the group's rounding bound; else the points that are roots. A kept centre gives
  // up the multiplicity of each of its points that hits w on its own away from it. For pointPre, each member has a
  // rounding radius, and members whose discs meet are one where H_t - w winds round their mean as many times as their
  // multiplicities sum to (out.exact, with out.spread its largest radius); the members stay as they are. glsl.js's NEWT
  // runs the same iteration in float32 from the same start, keeping the first of roots closer than its NEWT_DEDUPE.
  // The members come in increasing ROOT_ORDER, in the order GLSL's NEWT keeps its roots (GLSLRoots.orderFns); their indices
  // can differ where the GPU's dedupe leaves a slot open, which nothing compares.
  // That list is exact to NEWT_POLY_RES: every root lies within NEWT_POLY_RES (1 + |z|) of a member, whose multiplicity
  // is the sum over the roots it stands for (roots nearer each other than that may come as one, as a multiple root
  // does). Where rounding cannot promise it, there is no list (out.exact null, with out.reason): the multiplicities fall
  // short of the degree, members' discs meet and H_t - w does not show them to be one, or a member's disc reaches past
  // NEWT_POLY_RES (1 + |u|). 1e-2 is about 0.6 px at 60 px per unit.
  // Inside a zoom path's certificate (cert, InvOps.zoomCert: |w − cert.p| < cert.Rw) both lists hold only the root within
  // cert.Rz of cert.p, the one that continues from u = w at t = 0.
  const NEWT_POLY_RES = 1e-2;
  // (NEWT_POLY_MAX: the polynomial NEWT op's degree cap, whose Aberth sweep runs on every root at every pixel; NEWT_RAT_MAX:
  // the rational ops RAT5 ... RAT<NEWT_RAT_MAX>, whose frame grows far slower with the degree, #2558: rational 16 about
  // 1.5x rational 12 on lavapipe (tools/rat_bars.js), a polynomial of degree 16 about 8x a polynomial of degree 12)
  const NEWT_POLY_MAX = 12, NEWT_RAT_MAX = 16, NEWT_POLY_EPS = 1e-13, NEWT_ABERTH_IT = 64, NEWT_ABERTH_ROT = 0.4, NEWT_COEF_ERR = Number.EPSILON;
  // the order of a polynomial's roots, here and in GLSL: increasing Re u + ROOT_DIR Im u. Which of Aberth's start points
  // converges to which root differs between float64 and float32 where two roots are near; the order of the roots does
  // not (it changes only where two keys are equal; the direction ROOT_DIR keeps conjugate roots apart)
  const ROOT_DIR = 0.37;
  const ROOT_ORDER = (u) => u.re + ROOT_DIR * u.im;
  // n of a RAT<n> op's kind, 0 for any other kind
  const ratDeg = (kind) => { const m = /^RAT(\d+)$/.exec(kind); return m ? +m[1] : 0; };
  function newtPolyCoeffs(g, d) {
    const M = d + 1, v = [];
    for (let m = 0; m < M; m++) v.push(g(C(Math.cos(2 * Math.PI * m / M), Math.sin(2 * Math.PI * m / M))));
    const a = [];
    for (let k = 0; k <= d; k++) {
      let s = ZERO;
      for (let m = 0; m < M; m++) s = add(s, mul(v[m], C(Math.cos(-2 * Math.PI * m * k / M), Math.sin(-2 * Math.PI * m * k / M))));
      a.push(scale(s, 1 / M));
    }
    let top = 0;
    for (const c of a) top = Math.max(top, abs(c));
    let de = d;
    while (de > 0 && !(abs(a[de]) > NEWT_POLY_EPS * top)) de--;
    return { a, de };
  }
  // the start of Aberth's iteration for a_0 + ... + a_de u^de (a_de != 0): de points on the circle |u| = R, R Fujiwara's
  // bound of the roots (2 max |b_(de-k)|^(1/k), the last term |b_0 / 2|^(1/de), b = a / a_de), at angles
  // 2 pi k / de + NEWT_ABERTH_ROT
  function newtAberthStart(a, de) {
    let R = 0;
    for (let k = 1; k <= de; k++) R = Math.max(R, (abs(div(a[de - k], a[de])) / (k === de ? 2 : 1)) ** (1 / k));
    R = 2 * R || 1;
    return Array.from({ length: de }, (_, k) => C(R * Math.cos(2 * Math.PI * k / de + NEWT_ABERTH_ROT), R * Math.sin(2 * Math.PI * k / de + NEWT_ABERTH_ROT)));
  }
  // [a(u), a'(u)] for a_0 + ... + a_de u^de, by Horner's rule
  function polyValDer(a, de, u) { let q = a[de], dq = ZERO; for (let k = de - 1; k >= 0; k--) { dq = add(mul(dq, u), q); q = add(mul(q, u), a[k]); } return [q, dq]; }
  // the de roots of a_0 + ... + a_de u^de from z (Aberth: each root moves by N / (1 - N sum_j 1 / (z_i - z_j)), N its
  // Newton step, until every step is within 1e-12 (1 + |z_i|), NEWT_ABERTH_IT sweeps at most)
  function newtAberth(a, de, z) {
    const ev = (u) => polyValDer(a, de, u);
    const done = z.map(() => false);
    for (let it = 0; it < NEWT_ABERTH_IT && !done.every(Boolean); it++) {
      for (let i = 0; i < de; i++) {
        if (done[i]) continue;
        const [q, dq] = ev(z[i]);
        if (q.re === 0 && q.im === 0) { done[i] = true; continue; }
        const N = div(q, dq);
        let s = ZERO;
        for (let j = 0; j < de; j++) if (j !== i) s = add(s, CX.inv(sub(z[i], z[j])));
        const den = sub(ONE, mul(N, s)), c = den.re === 0 && den.im === 0 ? N : div(N, den);
        if (!isFin(c)) { done[i] = true; continue; }
        z[i] = sub(z[i], c);
        if (abs(c) <= 1e-12 * (1 + abs(z[i]))) done[i] = true;
      }
    }
    return z;
  }
  // f's derivative at u by the central difference (step 1e-6 (1 + |u|)), and one Newton step for f(u) = w with it:
  // opNewt's, and singleRoot's (inverse.js) checks
  const newtDH = (f, u) => { const h = 1e-6 * (1 + abs(u)); return scale(sub(f(add(u, C(h, 0))), f(sub(u, C(h, 0)))), 0.5 / h); };
  const newtStep = (u, w, f) => sub(u, div(sub(f(u), w), newtDH(f, u)));
  // (the region of a polynomial step's zoom path where the root that continues alone is kept, its certificate: ZoomPane.zoomCert)
  const { zoomCert, setCertOn } = ZoomPane;
  // a polynomial zoom glide of degree 2 to 4, ops [AFF(t, (1 − t) p), op, AFF(k, c0)] (Inverse.homOps' own ops, op a
  // closed form: QUAD, RAT3, RAT4): op with zoomCert's certificate in its own coordinates, p.zc. Its input is y = (w −
  // c0) / k and its output x = p + t (z − p), so |w − p| < Rw is |y − y0| < Ry = Rw / |k| with y0 = (p − c0) / k, and the
  // root kept |x − p| < rN; zc null where there is none (the program the same: zc's cells hold Ry −1). Inside it pre()
  // keeps that root alone, each member its place m. Any other ops are as they are
  function zoomClosed(ops, b, t, k, c0, pane) {
    const o = ops.length === 1 && b.nat && b.nat.kind === 'ratzoom' && b.nat.dq === 0 && ['QUAD', 'RAT3', 'RAT4'].includes(ops[0].kind) ? ops[0] : null;
    if (!o) return ops;
    const c = zoomCert(b, t, pane), zc = c && { y0: div(sub(c.p, c0), k), Ry: c.Rw / abs(k), p: c.p, rN: b.natData.rN };
    const kept = (y) => (m) => !zc || !(abs(sub(y, zc.y0)) < zc.Ry) || abs(sub(m.u, zc.p)) < zc.rN;
    return [Object.assign({}, o, { p: Object.assign({}, o.p, { zc }), pre: (y) => o.pre(y).filter(kept(y)) })];
  }
  function opNewt(t, H, back, deg, anchor, pole, cert) {
    const Ht = H(t);
    const counts = newtSeedCounts(back), seeds = counts ? counts.reduce((a, k) => a * k, 1) : 0;
    const ray = !!counts && back.some((q) => q.ray), single = !!counts && back.some((q) => q.single);
    const dH = newtDH, step = newtStep;
    const hits = (u, w) => isFin(u) && abs(sub(Ht(u), w)) <= 1e-9 * (1 + abs(w));
    // (the walks' H': the forward difference over NEWT_FD (1 + |u|) from fu = f(u), as glsl.js's _run takes
    // it; a walk's step, as glsl.js's _step takes it)
    const fdH = (f, u, fu) => { const h = NEWT_FD * (1 + abs(u)); return scale(sub(f(add(u, C(h, 0))), fu), 1 / h); };
    const walk = (u, w, f) => { const fu = f(u); return sub(u, div(sub(fu, w), fdH(f, u, fu))); };
    // (tr, when given: each iterate of the polish, as it is made)
    const polishAt = (u, w, tr) => { for (let it = 0; it < NEWT_POL && isFin(u); it++) { u = step(u, w, Ht); if (tr) tr(u); } return u; };
    // the seed v landed on a root of H_1 = w by the external ray (newtRayStages): v, or null when a stage fails
    const rayLand = (v, w) => {
      const n = newtRayStages(w), f1 = H(1), g0 = Math.log(NEWT_RAY.R), gw = Math.log(abs(w));
      if (n < 0) return null;
      if (n > 0) v = scale(w, NEWT_RAY.R / abs(w));
      for (let s = 0; s <= n; s++) {
        const g = s >= n ? gw : Math.max(g0 * Math.pow(2, -s / NEWT_RAY.SUB), gw), target = scale(w, Math.exp(g) / abs(w));
        let moved = Infinity;
        for (let it = 0; it < NEWT_RAY.NEWT && isFin(v); it++) { const nv = walk(v, target, f1); moved = abs(sub(nv, v)); v = nv; }
        if (!isFin(v) || !(moved <= NEWT_RAY.TOL * (1 + abs(v)))) return null;
      }
      return v;
    };
    // the seed v walked back from t = 1 to t in K stages, polished: v, or null (a null v stays null)
    const walkBack = (v, w, K) => {
      for (let s = 1; s <= K && v && isFin(v); s++) v = walk(v, w, H(1 - (1 - t) * s / K));
      return v && polishAt(v, w);
    };
    // f's i-th point over w (back's members in turn, the last op's first), or null
    const seedOf = (w, i) => {
      let u = w;
      for (let j = back.length - 1; j >= 0 && u; j--) {
        const k = i % counts[j];
        i = (i - k) / counts[j];
        const r = back[j].pre(u);
        u = r.length > k && isFin(r[k].u) ? r[k].u : null;
      }
      return u;
    };
    if (deg >= 2 && deg <= NEWT_POLY_MAX) {
      const { a, de } = newtPolyCoeffs(Ht, deg);
      // a group's centre polished on H_t itself as a root of multiplicity k (Newton's step k (H_t(u) - w) / H_t'(u), H_t'
      // from the coefficients a), until it hits w, while |H_t(u) - w| falls, NEWT_POL_MULT steps at most (in a k-fold
      // root's rounding cloud |H_t - w| is about as small everywhere, and the centre found from the coefficients is the
      // better one)
      // (ROOT_STEP: Newton's step at a root within rounding, as a share of 1 + |u|: a point of a multiple root's cloud,
      // where H_t' is about 0, takes a far longer one)
      // (POINTS_APART: the share of their distance two polished points of distinct roots keep)
      // (WIND_N: the steps round a circle on which the roots inside are counted; WIND_HALVE: the halvings of a kept
      // centre's radius tried)
      const NEWT_POL_MULT = 8, POINTS_APART = 0.5, ROOT_STEP = 5e-4, WIND_N = 96, WIND_HALVE = 16;
      const polishMultiple = (u, k, w) => {
        let best = abs(sub(Ht(u), w));
        for (let it = 0; it < NEWT_POL_MULT && !hits(u, w); it++) {
          const s = div(scale(sub(Ht(u), w), k), polyValDer(a, de, u)[1]), u2 = sub(u, s), e = isFin(s) ? abs(sub(Ht(u2), w)) : NaN;
          if (!(e < best)) break;
          u = u2; best = e;
        }
        return u;
      };
      return op('NEWT', { t, deg, a, de, cert: cert || null }, Ht, {
        fam: { type: 'fin', count: deg },
        critical: () => (de < 2 ? CRIT_NONE : ratCritical(a.slice(0, de + 1).reverse(), [ONE], Ht)),
        pre: (w) => {
          if (de < 1 || !isFin(w)) return [];
          const aw = a.slice(0, de + 1);
          aw[0] = sub(aw[0], w);
          const out = [], hi = aw.slice().reverse();
          // (H_t's own rounding at v, Horner's bound on a(u) - w: 2 (de + 1) EPSILON sum |a_j| |v|^j)
          const evalErr = (v) => { let s = 0, p = 1; for (let j = 0; j <= de; j++) { s += abs(aw[j]) * p; p *= abs(v); } return 2 * (de + 1) * NEWT_COEF_ERR * s; };
          // (the roots of H_t - w within rho of v: its winding round that circle in WIND_N steps, or -1 where |H_t - w|
          // comes within its rounding on the circle or a step turns a quarter turn or more)
          const wind = (v, rho) => {
            let turn = 0, prev = null;
            for (let i = 0; i <= WIND_N; i++) {
              const z = add(v, C(rho * Math.cos(TAU * i / WIND_N), rho * Math.sin(TAU * i / WIND_N))), h = sub(Ht(z), w);
              if (!(abs(h) > evalErr(z))) return -1;
              if (prev) {
                const q = div(h, prev), d = Math.atan2(q.im, q.re);
                if (!(Math.abs(d) < PI / 2)) return -1;
                turn += d;
              }
              prev = h;
            }
            return Math.round(turn / TAU);
          };
          // (each member's rounding radius. A simple root's: the larger of GROUP_SPREAD MULT_SAFETY evalErr and
          // de |H_t(v) - w|, over |a'(v)| (a point of a k-fold root's cloud is about k Newton steps from it). A kept
          // centre's of multiplicity m: centreRadius(v, m, r), or else r)
          const rad = [];
          const put = (mem, rr) => { out.push(mem); rad.push(rr); };
          const simpleAt = (e) => put(ONEM(e.v, CX.inv(dH(Ht, e.v)), { m: e.m }), Math.max(GROUP_SPREAD * MULT_SAFETY * evalErr(e.v), de * abs(sub(Ht(e.v), w))) / abs(polyValDer(a, de, e.v)[1]));
          // (the least of r / 2^j, j <= WIND_HALVE, round which H_t - w winds m times about v, or null)
          const centreRadius = (v, m, r) => {
            let rr = null;
            for (let j = 0, rho = r; j <= WIND_HALVE; j++, rho /= 2) {
              if (wind(v, rho) === m) rr = rho; else if (rr !== null) break;
            }
            return rr;
          };
          const zs = newtAberth(aw, de, newtAberthStart(aw, de));
          // (a point is a root where it hits w, or where H_t is within the rounding bound b of a(u) - w there, and
          // Newton's step on H_t has converged there: |H_t(v) - w| / |a'(v)| at most ROOT_STEP (1 + |v|))
          const converged = (v) => abs(sub(Ht(v), w)) <= ROOT_STEP * (1 + abs(v)) * abs(polyValDer(a, de, v)[1]);
          const isRoot = (v, b) => (hits(v, w) || abs(sub(Ht(v), w)) <= b) && converged(v);
          for (const { u, k, pts, b0, r } of multipleRoots(hi, zs, NEWT_COEF_ERR * (de + 1))) {
            const simple = pts.map(({ z, i, b }) => ({ v: polishAt(z, w), m: i, b }));
            if (k === 1) { if (isRoot(simple[0].v, b0)) simpleAt(simple[0]); continue; }
            const v = polishMultiple(u, k, w), hit = simple.filter((e) => hits(e.v, w) && converged(e.v));
            // (the points' least distance before and after their polish: Newton on H_t draws the points of one multiple
            // root together, and keeps those of distinct roots apart)
            const gap = (l) => Math.min(...l.flatMap((p, x) => l.slice(x + 1).map((q) => abs(sub(p, q)))));
            const apart = gap(simple.map((e) => e.v)) >= POINTS_APART * gap(pts.map((p) => p.z));
            // (the centre where it hits w; else, where every point is a root on its own and they stay apart, the points:
            // two near roots stay two; else the centre where H_t is within the rounding bound there; else the points that
            // are roots. A kept centre gives up the multiplicity of each point that hits w on its own away from it, with
            // Newton's step converged there, which is a root of its own)
            const roots = simple.filter((e) => isRoot(e.v, e.b));
            const centre = hits(v, w) || (!(roots.length === k && apart) && abs(sub(Ht(v), w)) <= b0);
            const own = centre ? hit.filter((e) => abs(sub(e.v, v)) > r) : roots, m = k - (centre ? own.length : k);
            for (const e of own) simpleAt(e);
            if (m < 1) continue;
            put(m > 1 ? ONEM(v, C(Infinity, 0), { m: pts[0].i, mult: m }) : ONEM(v, CX.inv(dH(Ht, v)), { m: pts[0].i }), centreRadius(v, m, r) ?? r);
          }
          // (the members in increasing ROOT_ORDER, each m its place, with their radii)
          const ord = out.map((mem, x) => x).sort((x, y) => ROOT_ORDER(out[x].u) - ROOT_ORDER(out[y].u));
          const mems = ord.map((x) => out[x]), rads = ord.map((x) => rad[x]);
          out.length = 0; rad.length = 0;
          mems.forEach((mem, x) => { mem.m = x; out.push(mem); rad.push(rads[x]); });
          // (pointPre's list, out.exact: members whose rounding discs meet, a chain of them, are one, at their mean by
          // multiplicity with the sum m of their multiplicities, where H_t - w winds m times about it (centreRadius from
          // the farthest reach of their discs), until no two discs meet. The members themselves stay as they are)
          const meet = (p, q) => !(p.r + q.r < abs(sub(p.u, q.u)));
          let list = out.map((mem, x) => ({ u: mem.u, k: mem.mult || 1, r: rad[x], mem }));
          for (let pass = 0; list && pass < out.length; pass++) {
            const top = list.map((p, x) => x), find = (x) => (top[x] === x ? x : (top[x] = find(top[x])));
            list.forEach((p, x) => list.forEach((q, y) => { if (y > x && meet(p, q)) top[find(x)] = find(y); }));
            const comps = new Map();
            list.forEach((p, x) => { if (!comps.has(find(x))) comps.set(find(x), []); comps.get(find(x)).push(p); });
            if (comps.size === list.length) break;
            const next = [];
            for (const g of comps.values()) {
              if (g.length === 1) { next.push(g[0]); continue; }
              const k = g.reduce((acc, p) => acc + p.k, 0), u = scale(g.reduce((acc, p) => add(acc, scale(p.u, p.k)), ZERO), 1 / k);
              const rr = centreRadius(u, k, Math.max(...g.map((p) => abs(sub(p.u, u)) + p.r)));
              if (rr === null) { list = null; break; }
              next.push({ u, k, r: rr, mem: ONEM(u, C(Infinity, 0), { m: g[0].mem.m, mult: k }) });
            }
            if (list) list = next;
          }
          if (list && list.some((p, x) => list.some((q, y) => y > x && meet(p, q)))) list = null;
          const total = out.reduce((acc, q) => acc + (q.mult || 1), 0);
          const reason = total !== de ? 'a polynomial step whose roots could not all be found to rounding'
            : !list || list.some((p) => p.r > NEWT_POLY_RES * (1 + abs(p.u))) ? 'a polynomial step with roots that rounding cannot tell apart' : null;
          // (inside a zoom's certificate, InvOps.zoomCert, the one root that continues from z = w: those born at
          // infinity are not members there, in either list; each member keeps its place m)
          const kept = (mem) => !cert || !(abs(sub(w, cert.p)) < cert.Rw) || abs(sub(mem.u, cert.p)) < cert.Rz;
          const exact = reason ? null : list.map((p) => p.mem).filter(kept);
          return Object.assign(out.filter(kept), { exact, reason });
        },
      });
    }
    // the start of the pole member: near a simple pole p of f, H_t(u) = (1 - t) u + t f(u) is (1 - t) p + t reg + t res / (u - p)
    // (f = res / (u - p) + reg + O(u - p)), so a w far from that value has its root at p + t res / (w - (1 - t) p - t reg)
    const poleSeed = (w) => (pole ? add(pole.p, div(scale(pole.res, t), sub(w, add(scale(pole.p, 1 - t), scale(pole.reg, t))))) : null);
    // (member 0's grid: H at k / NEWT_K, k = 1 ... k0)
    const k0 = newtGridK(t), grid = [null];
    for (let k = 1; k <= k0; k++) grid.push(H(k / NEWT_K));
    // (a ray-seeded step's members carry their level against its range's rim, NewtRay.rimLevel)
    const rim = rimOf(back), prm = counts ? { t, back, rim } : { t, anchor: anchor || null, pole: pole || null };
    const member = (u, w, m) => { const hd = dH(Ht, u); return ONEM(u, CX.inv(hd), Object.assign({ m }, rim ? rimLevel(t, rim, u, w, hd) : {})); };
    // pre(w, trace): the members over w; trace(m, u), when given, gets every iterate of member 0's walk, of member 1's
    // deflated steps and of the ladder's (a ladder member's seed first), as it is made, for a test that follows the walk
    // (newt_member0_cmd.js, t_inverse.js). polish(u, w):
    // u after NEWT_POL Newton steps on H_t for w, the polish every member ends with
    return op('NEWT', prm, Ht, {
      fam: { type: 'fin', count: counts ? 1 + seeds : 2 + NEWT_LADDER.length }, critical: () => null,
      polish: (u, w) => polishAt(u, w),
      pre: (w, trace) => {
        const tr = (m) => trace && ((v) => trace(m, v)), t0 = tr(0);
        let u = w;
        for (let s = 1; s <= k0 && isFin(u); s++) { u = walk(u, w, grid[s]); if (t0) t0(u); }
        if (isFin(u)) { u = walk(u, w, Ht); if (t0) t0(u); }
        u = polishAt(u, w, t0);
        const out = [];
        if (hits(u, w)) out.push(member(u, w, 0));
        if (counts) {
          const K = newtBackK(t);
          for (let i = 0; i < seeds && !(single && out.length); i++) {
            const v0 = seedOf(w, i);
            let v = v0 && walkBack(v0, w, K);
            if (ray && v0 && !(v && hits(v, w))) v = walkBack(rayLand(v0, w), w, K);
            if (v && hits(v, w) && out.every((e) => abs(sub(v, e.u)) > NEWT_SAME * (1 + abs(e.u)))) out.push(member(v, w, 1 + i));
          }
          return out;
        }
        if (pole) {
          let v = poleSeed(w);
          for (let it = 0; it < NEWT_LAD && isFin(v); it++) v = walk(v, w, Ht);
          v = polishAt(v, w);
          if (hits(v, w) && out.every((e) => abs(sub(v, e.u)) > NEWT_SAME * (1 + abs(e.u)))) out.push(ONEM(v, CX.inv(dH(Ht, v)), { m: 1 }));
        } else if (out.length) {
          let v = sub(scale(w, 2), u);
          const t1 = tr(1);
          for (let it = 0; it < NEWT_DEF && isFin(v); it++) { const hv = Ht(v); v = sub(v, CX.inv(sub(div(fdH(Ht, v, hv), sub(hv, w)), CX.inv(sub(v, u))))); if (t1) t1(v); }
          if (hits(v, w) && abs(sub(v, u)) > NEWT_SAME * (1 + abs(u))) out.push(ONEM(v, CX.inv(dH(Ht, v)), { m: 1 }));
        }
        // members 2 + i: Newton from the ladder's seed i, kept when it hits w and is new
        for (let i = 0; i < NEWT_LADDER.length; i++) {
          const ti = tr(2 + i);
          let v = ladderSeed(w, t, prm.anchor, NEWT_LADDER[i]);
          if (ti) ti(v);
          for (let it = 0; it < NEWT_LAD && isFin(v); it++) { v = walk(v, w, Ht); if (ti) ti(v); }
          v = polishAt(v, w, ti);
          if (hits(v, w) && out.every((e) => abs(sub(v, e.u)) > NEWT_SAME * (1 + abs(e.u)))) out.push(ONEM(v, CX.inv(dH(Ht, v)), { m: 2 + i }));
        }
        return out;
      },
    });
  }
  const opConj = () => op('CONJ', {}, CX.conj, { pre: (w) => [{ u: conj(w), anti: true, lvl: Infinity, lg: null, lam: null, dlam: null }] });
  // a u^2 + b u + c = w (stable quadratic)
  // f⁻¹ by a table of local inverses (Reversion.build's: tab, for the boxes S of preimages and V of values; #1937), f
  // forward: members are the table's preimages of w in S, at most REV_MEMBERS, in its order (bucket by bucket, a Puiseux
  // cell's two signs in turn), each with its own derivative dz/dw; none past S. Its critical points are not all known
  // (the table's are those in and about S), so critical() is null, as a NEWT op's
  const REV_MEMBERS = 12;
  function opRev(tab, f) {
    return op('REV', { tab }, f, {
      fam: { type: 'fin', count: REV_MEMBERS }, critical: () => null,
      pre: (w) => (isFin(w) ? tab.solveD(w).slice(0, REV_MEMBERS).map((q, m) => ONEM(q.z, q.d, { m })) : []),
    });
  }
  // H_t = (1 − s) id + s G (a generic zoom's path below its t0, s = t / t0, G its ops at t0; Inverse.homOps), as the first
  // op before G's, which the walk takes last: of G's preimage y of the walk's w (pre(y, w, J): J = dy/dw, a conformal one)
  // in blend.box (the table's S), the member (1 − s) w + s y, within s (1 − s) |G′ − 1| |G − id| of H_t's; G's others lie
  // on its other sheets and are not H_t's (#2901). s = 1 leaves y as it is. Its forward map is the identity, so a plan's
  // through it is G, within (1 − s) d of H_t (blend: {box, d, dp}, the table's bounds of |G − id| and |G′ − 1|): its disc
  // (Inverse's opDisc) grows by reach, (1 − s) d / (1 − dp), so that G's image of it holds H_t's. A pre(y) with no w (a
  // point pulled back through the plan, not a pixel's walk) has no member below t0
  function opBlend(s, blend) {
    const box = blend && blend.box, reach = s < 1 && blend && blend.dp < 1 ? ((1 - s) * blend.d) / (1 - blend.dp) : 0;
    const keep = (y, w) => s === 1 || (!!w && !!box && y.re >= box.x0 && y.re <= box.x1 && y.im >= box.y0 && y.im <= box.y1);
    const mem = (y, w, J) => (s === 1 ? ONEM(y, ONE) : ONEM(add(scale(w, 1 - s), scale(y, s)), add(C(s, 0), div(C(1 - s, 0), C(J[0], J[2])))));
    return op('BLEND', { s, box, reach }, (u) => u, { pre: (y, w, J) => (isFin(y) && keep(y, w) ? [mem(y, w, J)] : []) });
  }
  function opQuad(a, b, c, fwd) {
    const f = fwd || ((u) => add(mul(add(mul(a, u), b), u), c)), vx = div(b, scale(a, -2));
    return op('QUAD', { a, b, c }, f, {
      fam: { type: 'fin', count: 2 },
      critical: () => crit([{ u: vx, mult: 1, w: f(vx) }, { u: null, mult: 1, w: null }]),
      pre: (w) => {
        const cc = sub(c, w), disc = CX.sqrt(sub(mul(b, b), scale(mul(a, cc), 4)));
        const sd = (b.re * disc.re + b.im * disc.im) < 0 ? neg(disc) : disc;        // Re(conj(b) s) >= 0
        const q = scale(add(b, sd), -0.5);
        const roots = (q.re === 0 && q.im === 0) ? [ZERO, ZERO] : [div(q, a), div(cc, q)];
        return roots.map((u, m) => ONEM(u, CX.inv(add(scale(mul(a, u), 2), b)), { m }));
      },
    });
  }
  // p(u)/q(u) of degree 2 (coprime): p(u) - w q(u) = 0
  function opRat2(p, q, fwd) {
    const pad = (co) => [...Array(Math.max(0, 3 - co.length)).fill(ZERO), ...co];
    const P = pad(p), Q = pad(q);
    const dp = (u) => add(scale(mul(P[0], u), 2), P[1]), dq = (u) => add(scale(mul(Q[0], u), 2), Q[1]);
    // the value at infinity (p.length <= q.length): p2/q2 at equal degrees, 0 when the numerator is lower
    const wInf = p.length > q.length ? null : p.length === q.length ? div(p[0], q[0]) : ZERO;
    const f = fwd || ((u) => div(CX.polyEval(p, u), CX.polyEval(q, u)));
    return op('RAT2', { P, Q }, f, {
      fam: { type: 'fin', count: 2 }, poles: q.length > 1 ? CX.polyRoots(q) : [], infPre: p.length > q.length,
      critical: () => ratCritical(p, q, f),
      infAt: (w) => !!wInf && w.re === wInf.re && w.im === wInf.im,
      pre: (w) => {
        const A = sub(P[0], mul(w, Q[0])), B = sub(P[1], mul(w, Q[1])), Cc = sub(P[2], mul(w, Q[2]));
        let roots;
        if (abs(A) <= RAT_DROP * (abs(B) + abs(Cc))) roots = abs(B) > 0 ? [neg(div(Cc, B))] : [];
        else {
          const disc = CX.sqrt(sub(mul(B, B), scale(mul(A, Cc), 4)));
          const sd = (B.re * disc.re + B.im * disc.im) < 0 ? neg(disc) : disc;
          const qq = scale(add(B, sd), -0.5);
          roots = (qq.re === 0 && qq.im === 0) ? [ZERO] : [div(qq, A), div(Cc, qq)];
        }
        // (B = C = 0: the double root 0, listed once with its multiplicity; the one root of a w at infinity is simple)
        const dbl = roots.length === 1 && abs(A) > RAT_DROP * (abs(B) + abs(Cc));
        return roots.map((u, m) => {
          const pu = CX.polyEval(p, u), qu = CX.polyEval(q, u);
          const fp = div(sub(mul(dp(u), qu), mul(pu, dq(u))), mul(qu, qu));
          return ONEM(u, CX.inv(fp), dbl ? { m, mult: 2 } : { m });
        });
      },
    });
  }
  // a root u of the polynomial co (highest first) polished by ROOT_POLISH Newton steps on it (GLSL's RAT3 ... RAT<n> take
  // at most as many, each only where it lowers |p|)
  const ROOT_POLISH = 2;
  function polishRoot(co, u) {
    const dco = co.slice(0, -1).map((x, i) => scale(x, co.length - 1 - i));
    for (let it = 0; it < ROOT_POLISH; it++) {
      const g = CX.polyEval(dco, u);
      if (isZero(g)) break;
      const v = sub(u, div(CX.polyEval(co, u), g));
      if (isFin(v)) u = v;
    }
    return u;
  }
  // the roots of the polynomial co (highest first, its leading coefficient not negligible) by raw, a closed formula
  // ([{u, mult?}] of the polynomial it is given), each polished on co (polishRoot). raw is given the reverse of co,
  // whose roots are the reciprocals, when |co_0| < |co_n|: the formulas shift by co_1/(n co_0), which for a small leading
  // coefficient (one root far out) wipes out the digits of the small roots; the reverse has the smaller roots on the whole.
  // With n simple roots, the one of least modulus is then the product's (Vieta: (-1)^n c_n / c_0 over the others): the
  // formulas give it to the largest root's absolute rounding, which for roots 1e15 apart is no digit at all
  function closedRoots(co, raw) {
    const rev = abs(co[0]) < abs(co[co.length - 1]), c = rev ? co.slice().reverse() : co, n = c.length - 1, r = raw(c);
    if (r.length === n && r.every((x) => !x.mult)) {
      const k = r.reduce((m, x, i) => (abs(x.u) < abs(r[m].u) ? i : m), 0);
      const pr = r.reduce((m, x, i) => (i === k ? m : mul(m, x.u)), ONE), v = div(scale(c[n], n % 2 ? -1 : 1), mul(c[0], pr));
      if (isFin(v) && !isZero(pr)) r[k] = { u: v };
    }
    return r.map(({ u, mult }) => ({ u: rev ? CX.inv(u) : u, mult })).filter((x) => isFin(x.u))
      .map(({ u, mult }) => (mult ? { u: polishRoot(co, u), mult } : { u: polishRoot(co, u) }));
  }
  // the roots of a u^3 + b u^2 + c u + d = 0 by Cardano's formula: on the depressed cubic v^3 + p v + q (u = v - b/3a),
  // S the principal cube root of the larger-modulus of -q/2 +- sqrt(q^2/4 + p^3/27) and T = -p / (3S), the roots
  // ω^k S + ω^-k T - b/3a (ω = e^{2 pi i/3}, k = 0, 1, 2); a triple root (p = q = 0) once, [{u, mult: 3}]
  const CUBE_ROOTS_1 = [ONE, C(-0.5, Math.sqrt(3) / 2), C(-0.5, -Math.sqrt(3) / 2)];
  function cardano([a, bb, cc, dd]) {
    const b = div(bb, a), c = div(cc, a), d = div(dd, a), b3 = scale(b, 1 / 3), p3 = scale(sub(c, mul(b, b3)), 1 / 3);
    const hq = scale(add(sub(scale(mul(mul(b3, b3), b3), 2), mul(b3, c)), d), -0.5);
    const sq = CX.sqrt(add(mul(hq, hq), mul(mul(p3, p3), p3))), s1 = add(hq, sq), s2 = sub(hq, sq), s = abs(s1) >= abs(s2) ? s1 : s2;
    if (isZero(s)) return [{ u: neg(b3), mult: 3 }];
    const S = CX.exp(scale(log(s), 1 / 3)), T = div(neg(p3), S);
    return CUBE_ROOTS_1.map((om, k) => ({ u: sub(add(mul(om, S), mul(CUBE_ROOTS_1[(3 - k) % 3], T)), b3) }));
  }
  // the roots of the polynomial co (highest first) of degree 3 at most, its leading coefficient exact (a zero one aside:
  // ratPoly decides which leading coefficients are rounding): Cardano's (closedRoots, so polished; GLSL's RAT3 does the
  // same in float32), the stable quadratic's (RAT2's) or the linear one's. A triple root comes once: [{u, mult: 3}], a
  // double root of the quadratic [{u, mult: 2}]; else [{u}] per root
  function cubicRoots(co) {
    const i = co.findIndex((x) => !isZero(x)), c = i < 0 ? [] : co.slice(i);
    if (c.length === 4) return closedRoots(c, cardano);
    if (c.length === 2) return [{ u: neg(div(c[1], c[0])) }];
    if (c.length !== 3) return [];
    const [a, b, cc] = c, disc = CX.sqrt(sub(mul(b, b), scale(mul(a, cc), 4)));
    const q = scale(add(b, (b.re * disc.re + b.im * disc.im) < 0 ? neg(disc) : disc), -0.5);
    return isZero(q) ? [{ u: ZERO, mult: 2 }] : [{ u: div(q, a) }, { u: div(cc, q) }];
  }
  // a leading coefficient at most RAT_DROP of the terms it is made of is the rounding left of a zero, and is dropped (ratPoly;
  // RAT2's, and GLSL's RAT3 ... RAT<n>, by the same rule)
  const RAT_DROP = 1e-14;
  // the coefficients of p(u) - w q(u) (P, Q padded to one length, highest first), the leading ones that cancel dropped:
  // p_k - w q_k at most RAT_DROP of |p_k| + |w| |q_k| is the rounding left of a zero (w at the value at infinity, where the
  // degree drops). Judged against the terms it is made of, not against the other coefficients, whose sizes grow with the
  // roots: a cubic whose roots are all near 1e5 keeps its exact leading 1
  function ratPoly(P, Q, w) {
    const co = P.map((pk, k) => sub(pk, mul(w, Q[k]))), aw = abs(w);
    let i = 0;
    while (i < co.length - 1 && abs(co[i]) <= RAT_DROP * (abs(P[i]) + aw * abs(Q[i]))) i++;
    return co.slice(i);
  }
  // the roots of a u^4 + b u^3 + c u^2 + d u + e = 0 by Ferrari's method: on the depressed quartic y^4 + p y^2 + q y + r
  // (u = y - b/4a), m the root of largest modulus of the resolvent 8m^3 + 8p m^2 + (2p^2 - 8r) m - q^2 (cubicRoots: its
  // leading 8 is exact, so it is never dropped, however large p, q and r are), and with s = sqrt(2m) the quartic is
  // (y^2 - s y + p/2 + m + q/2s)(y^2 + s y + p/2 + m - q/2s): the stable quadratics' roots; a quadruple root
  // (p = q = r = 0) once, [{u, mult: 4}]
  function ferrari([a, bb, cc, dd, ee]) {
    const b4 = scale(div(bb, a), 1 / 4), c = div(cc, a), d = div(dd, a), e = div(ee, a), b42 = mul(b4, b4);
    const p = sub(c, scale(b42, 6)), q = add(sub(d, scale(mul(b4, c), 2)), scale(mul(b42, b4), 8));
    const r = sub(add(sub(e, mul(b4, d)), mul(b42, c)), scale(mul(b42, b42), 3));
    if (isZero(p) && isZero(q) && isZero(r)) return [{ u: neg(b4), mult: 4 }];
    const m = cubicRoots([C(8, 0), scale(p, 8), sub(scale(mul(p, p), 2), scale(r, 8)), neg(mul(q, q))]).reduce((x, y) => (abs(y.u) > abs(x.u) ? y : x)).u;
    const s = CX.sqrt(scale(m, 2)), h = add(scale(p, 0.5), m), qs = isZero(s) ? ZERO : div(q, scale(s, 2));
    // (y^2 + beta y + gamma = 0, stable)
    const quad = (beta, gamma) => {
      const disc = CX.sqrt(sub(mul(beta, beta), scale(gamma, 4))), k = scale(add(beta, (beta.re * disc.re + beta.im * disc.im) < 0 ? neg(disc) : disc), -0.5);
      return isZero(k) ? [ZERO, ZERO] : [k, div(gamma, k)];
    };
    return quad(neg(s), add(h, qs)).concat(quad(s, sub(h, qs))).map((y) => ({ u: sub(y, b4) }));
  }
  // the roots of the polynomial co (highest first) of degree 4 at most, its leading coefficient exact (a zero one aside):
  // Ferrari's (closedRoots, so polished; GLSL's RAT4 does the same in float32), else cubicRoots'. A quadruple root comes
  // once: [{u, mult: 4}]; else [{u}] per root
  function quarticRoots(co) {
    const i = co.findIndex((x) => !isZero(x));
    return i >= 0 && co.length - i === 5 ? closedRoots(co.slice(i), ferrari) : cubicRoots(i < 0 ? [] : co.slice(i));
  }
  // the roots of the polynomial co (highest first) of degree 5 to NEWT_RAT_MAX, its leading coefficient exact (a zero
  // one aside: ratPoly decides which leading coefficients are rounding), by Aberth's iteration (newtAberth from
  // newtAberthStart, the polynomial NEWT op's; its start scales with the roots, so it needs no reversal), each polished
  // on co (polishRoot), in increasing ROOT_ORDER(u), as GLSL's RAT<n> orders them (GLSLRoots.orderFns)
  function aberthRoots(co) {
    const i = co.findIndex((x) => !isZero(x)), c = i < 0 ? [] : co.slice(i), n = c.length - 1;
    if (n < 1) return [];
    const a = c.slice().reverse();
    return newtAberth(a, n, newtAberthStart(a, n)).filter(isFin).map((u) => polishRoot(c, u)).sort((u, v) => ROOT_ORDER(u) - ROOT_ORDER(v)).map((u) => ({ u }));
  }
  // the roots rs ([{u, mult?}], closedRoots') of co as members: points that rounding cannot tell from one k-fold root of
  // co (multipleRoots, NEWT's grouping: at a critical value the formulas give a double root as two points about
  // sqrt(EPS) apart) are one root of multiplicity k at their centre; roots apart stay apart, and a root that is already
  // a multiple one (Cardano's triple, Ferrari's quadruple) stays as it is
  function rootMembers(co, rs) {
    if (rs.length < 2 || rs.some((r) => r.mult)) return rs;
    return multipleRoots(co, rs.map((r) => r.u), NEWT_COEF_ERR * co.length).map((g) => (g.k > 1 ? { u: g.u, mult: g.k } : { u: g.u }));
  }
  // p(u)/q(u) of degree n = 3 to NEWT_RAT_MAX (coprime; q = 1 for a polynomial, of degree 3 or 4): p(u) - w q(u) = 0 (ratPoly, then
  // cubicRoots, quarticRoots or, from degree 5, aberthRoots, then rootMembers; from degree 5 the members again in
  // increasing ROOT_ORDER, as GLSL's RAT<n> orders them), the op RAT<n>
  function opRatN(p, q, fwd) {
    const n = Math.max(p.length, q.length) - 1, roots = n === 3 ? cubicRoots : n === 4 ? quarticRoots : aberthRoots;
    const pad = (co) => [...Array(Math.max(0, n + 1 - co.length)).fill(ZERO), ...co];
    const P = pad(p), Q = pad(q), der = (co, u) => CX.polyEval(co.slice(0, -1).map((x, i) => scale(x, n - i)), u);
    // the value at infinity (p.length <= q.length): the leading coefficients' ratio at equal degrees, 0 when the
    // numerator is lower
    const wInf = p.length > q.length ? null : p.length === q.length ? div(p[0], q[0]) : ZERO;
    const f = fwd || ((u) => div(CX.polyEval(p, u), CX.polyEval(q, u)));
    return op(`RAT${n}`, { P, Q }, f, {
      fam: { type: 'fin', count: n }, poles: q.length > 1 ? CX.polyRoots(q) : [], infPre: p.length > q.length,
      infAt: (w) => !!wInf && w.re === wInf.re && w.im === wInf.im, critical: () => ratCritical(p, q, f),
      pre: (w) => {
        const co = ratPoly(P, Q, w), ms = rootMembers(co, roots(co));
        if (n >= 5) ms.sort((a, b) => ROOT_ORDER(a.u) - ROOT_ORDER(b.u));
        return ms.map(({ u, mult }, m) => {
          const pu = CX.polyEval(P, u), qu = CX.polyEval(Q, u);
          return ONEM(u, CX.inv(div(sub(mul(der(P, u), qu), mul(pu, der(Q, u))), mul(qu, qu))), mult ? { m, mult } : { m });
        });
      },
    });
  }

  // =====================================================================================================
  // 1b. Repeat chains (REPT): n copies of one rational step R = P/Q, deg P = REPT_DEG > deg Q, as one op
  // =====================================================================================================
  // The members of w are the chains of backward roots: the REPT_DEG roots z of p_v(z) = P(z) - v Q(z) at v = w, then at
  // v = each of them, n levels deep; the leaves are the members. They are listed depth first, in the solver's root order
  // at every level, on a fixed stack of n <= REPEAT_COPIES_MAX levels, and a pixel solves at most REPEAT_NODES_MAX root
  // sets (a node is one solve). Every root set is certified in the GPU's arithmetic (float32, unit roundoff REPT_U), and
  // the CPU (Inverse.enumerate) applies the same rule in float64, so both certify the same nodes:
  // - each computed root z_i lies within rho_i = 3 (|p(z_i)| + e) / (|p'(z_i)| - e') of a root of the TRUE p_v (v the exact
  //   chain point, within dv of the computed one): p'/p = sum_k 1 / (z - r_k) puts a root within n |p / p'| of any z, and
  //   e, e' bound the error of forming p's coefficients (dv included) and of evaluating p and p' (reptCert);
  // - the three discs D(z_i, rho_i) are pairwise disjoint, so they hold three distinct roots: all of them;
  // - Vieta's sum and product hold within the discs' and the coefficients' slack;
  // - anything else (a non-finite root, |p'| <= e', overlapping discs) fails the node, and the pixel reads unresolved.
  // rho_i is then the next level's dv: a computed chain point is within dv of a true chain's, level by level, and a leaf
  // decides coverage only where the region's edge is more than dv away (Inverse.enumerate's leaf, GLSL invLeaf).
  // The colour rule of a Repeat chain: a pixel takes the colour of the first member that covers in full, in that depth-first
  // root order (the search ends there; Inverse.enumerate's reptRec and the GLSL walker's reptWalk both do). It is not the
  // front member (the smallest D) that a chain without Repeat shows: the front cannot be certified at 10 or 20 copies
  // (every pixel of the gallery square exceeds a 10^4-node budget, and tighter bounds on D do not help). Which pixels are
  // covered does not depend on the rule; where the root order switches the first covering member, the colour can jump there.
  // The root order (reptSolve): Cardano's root C0 = sg cbrt(sg A) (cbrt the principal cube root), then C0 om and C0 om^2
  // (om = e^(2 pi i / 3)), A the larger-modulus of -q/2 +- sqrt(q^2/4 + p^3/27) on the scaled depressed cubic. The order is
  // continuous in v except where A crosses the cube root's cut (arg A = pi for sg = 1, arg A = 0 for sg = -1) and where
  // |A1| = |A2| (the larger one switches). sg is the step's own (reptCutSign, from P and Q alone, the same for a glide
  // frame's head): -1 when A at the step's branch points (the finite critical values of P/Q) lies on average left of the
  // imaginary axis, so the cut lies away from them. Only a cut that starts at a branch point and runs outward is forced
  // (going round two branch points permutes the roots in a 3-cycle); with the region's edge it is the only place the
  // colour may jump. Newton's step for z^3 - 1 (the gallery) has A = -(1 + u)^2 / 8, u = sqrt(1 - v^3), Re u >= 0: with
  // sg = -1 its order jumps on the rays from om and om^2 outward alone (sg = 1 would add the six rays through 0 at
  // multiples of 60 deg, #4029); Newton's step for z^3 + 1 keeps sg = 1. Where A at the branch points lies near the
  // imaginary axis (Newton's step for z^3 - i, z^3 / (z + 2)) neither sign keeps every seam on a forced cut.
  // The forward image of a bounded region, enclosed rigorously level by level (reptEnclose), prunes a branch whose point
  // cannot be reached: a pixel outside the n-th enclosure is empty without a solve.
  const REPT_DEG = 3;                // the step's degree (the solver is the closed-form cubic)
  const REPEAT_COPIES_MAX = 20;      // copies, the GPU stack's depth
  const REPEAT_NODES_MAX = 1024;     // root solves per pixel before it reads unresolved: at least 50 x the most the suite's
                                     // scenes need (the CPU twin over every pixel at dpr 1 and 2: the gallery square 20,
                                     // the bite box at Repeat x 2 3, at x 20 1)
  // root solves in one GPU submission of a REPT draw at most (GLR's reptDraw tiles a pane by it, counting every pixel
  // at its whole budget): 5.0 s on llvmpipe (4 cores, about 2.7e7 solves a second, measured where every pixel spends
  // the whole budget: z^3 x 20 on a disc tangent to |z| = 1 from inside); within 100 ms on a GPU of 1.3e9 a second
  const REPT_TILE_SOLVES = 2 ** 27;
  // the node budget of a REPT draw's first pass over the whole pane (GLR's reptDraw): a pixel whose search ends within
  // it is final, one that does not goes on in the tiled second pass at REPEAT_NODES_MAX. 32 is at least 1.5 x the most
  // the suite's scenes and the gallery need (20, the CPU twin over every pixel at dpr 1 and 2), so they draw in one pass
  const REPT_FAST_NODES = 32;
  const REPT_U = 2 ** -24;           // float32's unit roundoff
  // REPT_GAMMA: |fl(p(z)) - p(z)| <= REPT_GAMMA REPT_U sum_k |a_k| |z|^k for Horner's rule of degree 3 in complex float32.
  // Each of the 3 steps is a complex product (relative error <= 2 sqrt 2 u for correctly rounded + and x, 4 sqrt 2 u
  // when the GPU's + and x are only within 1 ulp) and a complex sum (<= 2 u, 1-ulp ops); the bound is sum over steps
  // of (4 sqrt 2 + 2) u ~ 7.7 u times the partial sums' sizes, <= 3 x 7.7 u + O(u^2) = 23.1 u: 32 leaves headroom for
  // the second-order terms and for |z|^k computed in float
  const REPT_GAMMA = 32;
  // REPT_FORM: the roundings of forming a_k = P_k - v Q_k in float32: P_k and Q_k rounded to float32 (1 each), the
  // product v Q_k (2 sqrt 2 with 1-ulp ops, < 3) and the difference (1): |fl(a_k) - a_k| <= REPT_FORM u (|P_k| + |v| |Q_k|)
  const REPT_FORM = 6;
  const REPT_ROUND = 16;             // ulps of slack on the certificate's own float steps (rho, the distances, the sums)
  const REPT_FIN = 1e30;             // a certificate's value (coefficient, root, radius) is finite below this magnitude
  const REPT_VIETA = 64;             // ulps of the roots' sum and product beyond the discs' slack
  const REPT_POL = 2;                // Newton steps polishing each closed-form root
  // reptCutSign's: a critical point is a pole where |Q| <= REPT_CUT_POLE |P|, a triple root where s <= REPT_CUT_TRIPLE
  // (1 + |b/3|) (a double root of P'Q - PQ' splits by about sqrt(EPS)), and the mean's sign counts past REPT_CUT_TIE
  const REPT_CUT_POLE = 1e-9, REPT_CUT_TRIPLE = 1e-6, REPT_CUT_TIE = 1e-6;
  const REPT_AA_TOL = 0.25;          // px: a leaf whose chain error is wider than this, within it of the region's edge, is unresolved
  const REPT_AA_REACH = 1;           // px of the w plane, times |dv/dw|, added to a prune's margin: the anti-aliasing ramp's half
                                     // pixel with the same again for its second-order part (partial cover at the image's edge)
  const ENCL_EPS = 1e-12;            // relative outward padding of every disc operation (float64 rounds each by <= 2^-52)
  const ENCL_POLE_F = 2;             // a disc D(c, r) is inverted only when |c| > ENCL_POLE_F r (else it meets a pole)
  const ENCL_GRID = 8;               // cells per side of the region's box at the start
  const ENCL_CELLS_MAX = 4096;       // cells pushed through the steps, the cut ones included
  const REPT_ESC_GROW = 2;           // the escape set's growth per step: |R(z)| > REPT_ESC_GROW |z| on |z| >= REPT_ESC_R
  const REPT_ESC_BISECT = 60;        // bisection steps of the escape radius (float64 halves its bracket to the last bit)
  const ENCL_R_MAX = 1e15;           // an enclosure wider than this is the whole plane (float32 bounds stay finite)
  const RAD_UP = 1 + 2 ** -48;       // a radius bound's rounding up per float64 operation, a few ulps (reptEncloseNew's disc)
  const OMEGA = [ONE, C(-0.5, Math.sqrt(3) / 2), C(-0.5, -Math.sqrt(3) / 2)];
  // P, Q high-first, padded to REPT_DEG + 1 coefficients
  const padTo = (co, n) => [...Array(Math.max(0, n - co.length)).fill(ZERO), ...co];
  // Horner: p(z), p'(z) of high-first a (length 4)
  function reptEval(a, z) {
    let p = a[0], d = ZERO;
    for (let k = 1; k < a.length; k++) { d = add(mul(d, z), p); p = add(mul(p, z), a[k]); }
    return [p, d];
  }
  // the coefficients of p_v = P - v Q (high-first)
  const reptCoef = (P, Q, v) => P.map((pk, k) => sub(pk, mul(v, Q[k])));
  // Cardano's steps on the cubic a (high-first, a[0] != 0): the depressed cubic t^3 + p t + q, scaled by s = max(|p|^(1/2),
  // |q|^(1/3)) (no overflow of q^2, p^3), and A of the larger modulus: {b3, s, ps, A}, A absent where s is 0 or not finite
  function reptCard(a) {
    const b = div(a[1], a[0]), c = div(a[2], a[0]), d = div(a[3], a[0]), b3 = scale(b, 1 / 3);
    const p = sub(c, mul(b, b3)), q = add(sub(scale(mul(mul(b, b), b), 2 / 27), mul(b3, c)), d);
    const s = Math.max(Math.sqrt(abs(p)), Math.cbrt(abs(q)));
    if (!(s > 0) || !Number.isFinite(s)) return { b3, s };
    const ps = scale(p, 1 / (s * s)), h = scale(q, -0.5 / (s * s * s)), sq = CX.sqrt(add(mul(h, h), scale(mul(mul(ps, ps), ps), 1 / 27)));
    const A1 = add(h, sq), A2 = sub(h, sq);
    return { b3, s, ps, A: abs(A1) >= abs(A2) ? A1 : A2 };
  }
  // the roots of the cubic a in the solver's order (the section's head): Cardano's root sg cbrt(sg A), sg the step's cut
  // sign, its turns by the cube roots of unity, then REPT_POL Newton steps on a; glsl.js's REPT does the same steps
  function reptSolve(a, sg = 1) {
    const { b3, s, ps, A } = reptCard(a), m = sg * Math.cbrt(abs(A || ZERO)), th = A ? Math.atan2(sg * A.im, sg * A.re) / 3 : 0;
    return OMEGA.map((om) => {
      const Ck = mul(C(m * Math.cos(th), m * Math.sin(th)), om), t = !A || isZero(Ck) ? ZERO : sub(Ck, div(ps, scale(Ck, 3)));
      let z = A ? sub(scale(t, s), b3) : neg(b3);
      for (let it = 0; it < REPT_POL; it++) { const [pz, dz] = reptEval(a, z), n = isZero(dz) ? null : sub(z, div(pz, dz)); if (!n || !isFin(n)) break; z = n; }
      return z;
    });
  }
  // the step's cut sign (reptSolve's sg; see the section's head): the critical points of P/Q, the roots of P'Q - PQ'
  // (W, high-first: P_i Q_j adds (j - i) P_i Q_j at index i + j), each with its value v = P/Q and A at v, a pole (|Q| at
  // most REPT_CUT_POLE |P|) and a triple root (s at most REPT_CUT_TRIPLE (1 + |b/3|): A is only rounding there) left out
  function reptCutSign(P, Q) {
    const W = Array.from({ length: 6 }, () => ZERO);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) W[i + j] = add(W[i + j], scale(mul(P[i], Q[j]), j - i));
    let m = 0;
    for (const z of CX.polyRoots(W)) {
      const [pz] = reptEval(P, z), [qz] = reptEval(Q, z), k = isFin(z) && abs(qz) > REPT_CUT_POLE * abs(pz) ? reptCard(reptCoef(P, Q, div(pz, qz))) : {};
      if (k.A && k.s > REPT_CUT_TRIPLE * (1 + abs(k.b3))) m += k.A.re / abs(k.A);
    }
    return m < -REPT_CUT_TIE ? -1 : 1;
  }
  // the certificate of a root set z of p_v (a: its coefficients as computed from P, Q and v; dv: the chain error of v):
  // the radii rho (each z_i within rho_i of its own root of the true p_v), or null. See the section's head.
  function reptCert(P, Q, v, dv, a, z) {
    const U = REPT_U, n = REPT_DEG, av = abs(v), fin = (x) => isFin(x) && Math.max(Math.abs(x.re), Math.abs(x.im)) < REPT_FIN;
    if (z.length !== n || !z.every(fin) || !a.every(fin) || isZero(a[0])) return null;
    // w_k: the slack of coefficient a_k (high-first: a_k multiplies z^(n - k)), forming and evaluation
    const wk = a.map((x, k) => REPT_GAMMA * U * abs(x) + abs(Q[k]) * dv + REPT_FORM * U * (abs(P[k]) + av * abs(Q[k])));
    const rho = [], G = [];
    for (const x of z) {
      const m = abs(x);
      let e = 0, e1 = 0;
      for (let k = 0; k <= n; k++) { const pw = n - k; e += wk[k] * m ** pw; if (pw > 0) e1 += pw * wk[k] * m ** (pw - 1); }
      const [pz, dz] = reptEval(a, x);
      const den = abs(dz) - e1;
      if (!(den > 0 && den < REPT_FIN)) return null;
      const r = 3 * (abs(pz) + e) / den * (1 + REPT_ROUND * U), g = den / (abs(pz) + e) * (1 - REPT_ROUND * U);
      if (!(r >= 0 && r < REPT_FIN && g >= 0 && g < REPT_FIN)) return null;
      rho.push(r); G.push(g);
    }
    const dz = (i, j) => abs(sub(z[i], z[j])) * (1 - REPT_ROUND * U);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!(dz(i, j) > rho[i] + rho[j])) return null;
    // the radii refined, each disc holding exactly one root r_i (the discs are disjoint): 1 / (z_i - r_i) = p'/p(z_i) - sum_(k != i) 1 / (z_i - r_k),
    // where |p'/p(z_i)| >= G_i (the true p's |p'| >= |p'(z_i)| - e', |p| <= |p(z_i)| + e) and |z_i - r_k| >= |z_i - z_k| - rho_k > 0
    // (the discs are disjoint), so 1 / |z_i - r_i| >= G_i - sum_(k != i) 1 / (|z_i - z_k| - rho_k); when that is not positive
    // the crude radius stays. Without it the radius is n |p/p'| and the chain error would grow n-fold at every level
    const crude = rho.slice();
    const ref = z.map((_, i) => {
      let S = 0;
      for (let k = 0; k < n; k++) if (k !== i) S += 1 / (dz(i, k) - rho[k]);
      const g = G[i] - S * (1 + REPT_ROUND * U);
      return g > 0 && g < REPT_FIN ? Math.min(rho[i], 1 / g * (1 + REPT_ROUND * U)) : rho[i];
    });
    for (let i = 0; i < n; i++) rho[i] = ref[i];
    /** @type {any} */ (rho).crude = crude;
    // Vieta: z1 + z2 + z3 = -a1/a0, z1 z2 z3 = -a3/a0 (high-first), within the discs and the coefficients' slack
    const a0 = abs(a[0]), zm = z.map(abs), b = div(a[1], a[0]), d = div(a[3], a[0]);
    const sum = add(add(z[0], z[1]), z[2]), prod = mul(mul(z[0], z[1]), z[2]);
    const sumTol = rho[0] + rho[1] + rho[2] + (wk[1] + abs(b) * wk[0]) / a0 + REPT_VIETA * U * (zm[0] + zm[1] + zm[2] + abs(b));
    const pm = zm[0] * zm[1] * zm[2];
    const prodTol = (zm[0] + rho[0]) * (zm[1] + rho[1]) * (zm[2] + rho[2]) - pm + (wk[3] + abs(d) * wk[0]) / a0 + REPT_VIETA * U * (pm + abs(d));
    if (!(sumTol < REPT_FIN && prodTol < REPT_FIN) || !(abs(add(sum, b)) <= sumTol) || !(abs(add(prod, d)) <= prodTol)) return null;
    return rho;
  }
  // one node: the certified roots of p_v with their radii and du/dv = 1 / R'(u) = Q^2 / (P'Q - PQ'), or null
  function reptNode(P, Q, v, dv, sg) {
    const a = reptCoef(P, Q, v), z = reptSolve(a, sg), rho = reptCert(P, Q, v, dv, a, z);
    if (!rho) return null;
    return { z, rho, d: z.map((u) => { const [pu, dp] = reptEval(P, u), [qu, dq] = reptEval(Q, u); return div(mul(qu, qu), sub(mul(dp, qu), mul(pu, dq))); }) };
  }
  // ---- the forward enclosure E_r of N^r(B), B the region's box (r = 0 .. n), by disc arithmetic ----
  // A disc is [re, im, r] (centre, radius). Every operation pads its radius outward by ENCL_EPS times the size of the
  // numbers it rounds: one float64 operation errs by at most 2^-52 of its operands' sizes (a complex product by
  // 2 sqrt 2 of |a| |b|, a sum by |a| + |b|), so 1e-12 covers each with a factor over 1000 to spare, and the radius
  // itself is rounded up by (1 + ENCL_EPS).
  const ENCL_UP = 1 + ENCL_EPS;
  const mag = (x, y) => Math.sqrt(x * x + y * y);
  // o[i..i+2] = A B, A = (ar, ai, aR), B = (br, bi, bR)
  function dMul(o, i, ar, ai, aR, br, bi, bR) {
    const ma = mag(ar, ai), mb = mag(br, bi);
    o[i] = ar * br - ai * bi; o[i + 1] = ar * bi + ai * br; o[i + 2] = (ma * bR + mb * aR + aR * bR + ENCL_EPS * ma * mb) * ENCL_UP;
  }
  // o[i..i+2] = A + B (sg 1) or A - B (sg -1)
  function dAdd(o, i, ar, ai, aR, br, bi, bR, sg) {
    o[i] = ar + sg * br; o[i + 1] = ai + sg * bi; o[i + 2] = (aR + bR + ENCL_EPS * (mag(ar, ai) + mag(br, bi))) * ENCL_UP;
  }
  // o[i..i+2] = 1 / D(c, r), exact (a Moebius image of a disc avoiding 0): centre conj(c) / (|c|^2 - r^2), radius
  // r / (|c|^2 - r^2); false when |c| <= ENCL_POLE_F r (the disc meets 0, or comes too close for the subtraction to stay
  // accurate)
  function dInv(o, i, cr, ci, r) {
    const m = mag(cr, ci);
    if (!(m > ENCL_POLE_F * r) || !(m > 0)) return false;
    const den = m * m - r * r, xr = cr / den, xi = -ci / den;
    o[i] = xr; o[i + 1] = xi; o[i + 2] = (r / den + ENCL_EPS * mag(xr, xi)) * ENCL_UP;
    return true;
  }
  // Horner on the disc D(c, r): p(D) into o[i..i+2], p'(D) into o[i+3..i+5]; a: high-first (re, im) pairs
  function dHorner(o, i, a, cr, ci, r) {
    let pr = a[0], pi = a[1], pR = 0, dr = 0, di = 0, dR = 0;
    for (let k = 2; k < a.length; k += 2) {
      dMul(o, i, dr, di, dR, cr, ci, r);
      dAdd(o, i, o[i], o[i + 1], o[i + 2], pr, pi, pR, 1);
      dr = o[i]; di = o[i + 1]; dR = o[i + 2];
      dMul(o, i, pr, pi, pR, cr, ci, r);
      dAdd(o, i, o[i], o[i + 1], o[i + 2], a[k], a[k + 1], 0, 1);
      pr = o[i]; pi = o[i + 1]; pR = o[i + 2];
    }
    o[i] = pr; o[i + 1] = pi; o[i + 2] = pR; o[i + 3] = dr; o[i + 4] = di; o[i + 5] = dR;
  }
  // R(D) into o[0..2] by the mean-value form: R(D) is within D(R(c), r (|m| + s)) for R'(D) = (P'Q - PQ') / Q^2 within
  // D(m, s) (R' analytic on the convex D: R(z) - R(c) = (z - c) times an average of R' on the segment, which a disc
  // contains); false when D meets a pole. o: scratch of 24
  function dStep(o, Pa, Qa, cr, ci, r) {
    // R(c): P(c) at 6, Q(c) at 12, 1 / Q(c) at 18, R(c) at 21
    dHorner(o, 6, Pa, cr, ci, 0); dHorner(o, 12, Qa, cr, ci, 0);
    if (!dInv(o, 18, o[12], o[13], o[14])) return false;
    dMul(o, 21, o[6], o[7], o[8], o[18], o[19], o[20]);
    const Rr = o[21], Ri = o[22], RR = o[23];
    // R'(D): P(D), P'(D) at 6..11, Q(D), Q'(D) at 12..17
    dHorner(o, 6, Pa, cr, ci, r); dHorner(o, 12, Qa, cr, ci, r);
    if (!dInv(o, 18, o[12], o[13], o[14])) return false;
    dMul(o, 21, o[18], o[19], o[20], o[18], o[19], o[20]);                   // 1 / Q^2
    dMul(o, 0, o[9], o[10], o[11], o[12], o[13], o[14]);                     // P' Q
    dMul(o, 3, o[6], o[7], o[8], o[15], o[16], o[17]);                       // P Q'
    dAdd(o, 0, o[0], o[1], o[2], o[3], o[4], o[5], -1);
    dMul(o, 0, o[0], o[1], o[2], o[21], o[22], o[23]);
    const ms = mag(o[0], o[1]) + o[2];
    o[0] = Rr; o[1] = Ri; o[2] = (RR + r * ms + ENCL_EPS * mag(Rr, Ri)) * ENCL_UP;
    return true;
  }
  // D(c, rho) through the n steps -> {c, r} enclosing its image, or null (a pole in reach); Inverse.opDisc's REPT case.
  // head ({P, Q}, the op's head, or null): the last of the n steps is the head's map
  function reptDisc(P, Q, n, c, rho, head = null) {
    const flat = (co) => Float64Array.from(co.flatMap((x) => [x.re, x.im])), o = new Float64Array(24);
    const Pa = flat(P), Qa = flat(Q), Ha = head ? flat(head.P) : Pa, Hq = head ? flat(head.Q) : Qa;
    let cr = c.re, ci = c.im, cR = rho;
    for (let r = 0; r < n; r++) {
      const last = r === n - 1;
      if (!dStep(o, last ? Ha : Pa, last ? Hq : Qa, cr, ci, cR) || !(mag(o[0], o[1]) + o[2] < ENCL_R_MAX)) return null;
      cr = o[0]; ci = o[1]; cR = o[2];
    }
    return { c: C(cr, ci), r: cR };
  }
  // ---- the escape radius REPT_ESC_R of R = P/Q, deg P = n >= deg Q + 2 ----
  // f(r) = |p_n| r^n - sum_{k<n} |p_k| r^k - REPT_ESC_GROW r sum_k |q_k| r^k. |P(z)| >= |p_n| |z|^n - sum_{k<n} |p_k| |z|^k
  // and |Q(z)| <= sum_k |q_k| |z|^k, so f(|z|) > 0 gives |P(z)| > REPT_ESC_GROW |z| |Q(z)|: |R(z)| > REPT_ESC_GROW |z|
  // (a zero of Q there is a pole, no finite point). f's coefficients change sign once (the leading one is positive; the
  // others are <= 0, as deg Q + 1 < n), so by Descartes' rule f has exactly one positive root, and f(R) > 0 gives f > 0 on
  // [R, inf): {|z| >= s} maps into {|z| >= REPT_ESC_GROW s} for every s >= R. reptEscF evaluates f with every term
  // rounded against it (ENCL_EPS: the positive term rounded down, the negative ones up); R is found by doubling from 1,
  // then by REPT_ESC_BISECT bisections, and kept only where that evaluation is positive. null when deg P < deg Q + 2
  // (Newton's step: no escape set) or when no R below ENCL_R_MAX passes
  function reptEscF(P, Q, r) {
    const n = P.length - 1;
    let lead = 0, neg = 0;
    for (let k = 0; k <= n; k++) {
      const rk = r ** (n - k), pk = abs(P[k]) * rk, qk = abs(Q[k]) * rk * r;
      if (k === 0) lead = pk; else neg += pk;
      neg += REPT_ESC_GROW * qk;
    }
    return lead * (1 - ENCL_EPS) - neg * (1 + ENCL_EPS);
  }
  function reptEscR(P, Q) {
    const n = P.length - 1, dq = Q.length - 1 - Q.findIndex((q) => !isZero(q));
    if (isZero(P[0]) || (dq <= n && dq > n - 2)) return null;
    let hi = 1;
    while (!(reptEscF(P, Q, hi) > 0)) { hi *= 2; if (!(hi < ENCL_R_MAX)) return null; }
    let lo = hi === 1 ? 0 : hi / 2;
    for (let i = 0; i < REPT_ESC_BISECT; i++) { const m = (lo + hi) / 2; if (reptEscF(P, Q, m) > 0) hi = m; else lo = m; }
    return hi;
  }
  // Inverse's prepare: [E_0 .. E_n] for the region's box b {x0, x1, y0, y1}, each {x0, x1, y0, y1, esc, rad} or null
  // (the whole plane): the points of the box (empty when x0 > x1) and, when esc > 0, of {|z| >= esc}; when rad > 0, only
  // those of them within |z| <= rad (a disc region under a monomial step: disc). The box is cut into
  // ENCL_GRID x ENCL_GRID cells, each pushed through the n steps as its circumscribed disc; a cell whose disc meets a
  // pole (or outgrows ENCL_R_MAX) at some level is cut in four and pushed again, while the cells pushed stay within
  // ENCL_CELLS_MAX. A cell that cannot be cut makes every level from its failure on the whole plane. A cell whose disc
  // D(c, rho) lies in {|z| >= s}, s = (|c| - rho) rounded down and s >= escR (reptEscR), is pushed no further: at every
  // later level r' it lies in {|z| >= s REPT_ESC_GROW^(r' - r)} (each step rounded down, at most ENCL_R_MAX). E_r's box
  // holds every disc pushed to level r and its esc is the least escape bound at r (each cell's discs and escape sets
  // enclose its points' images, and the cells cover b).
  // (cached by P, Q, n, the box, escR and the disc, ENCL_CACHE of them: the enclosure does not depend on the view, and a pan or zoom
  // prepares the shape again)
  const ENCL_CACHE = 8, enclCache = new Map();
  function reptEnclose(P, Q, n, b, escR = null, disc = null) {
    const key = JSON.stringify([P, Q, n, b.x0, b.x1, b.y0, b.y1, escR, disc]);
    const hit = enclCache.get(key);
    if (hit) { enclCache.delete(key); enclCache.set(key, hit); return hit.map((e) => e && Object.assign({}, e)); }
    const E = reptEncloseNew(P, Q, n, b, escR, disc);
    enclCache.set(key, E.map((e) => e && Object.assign({}, e)));
    if (enclCache.size > ENCL_CACHE) enclCache.delete(enclCache.keys().next().value);
    return E;
  }
  // a monomial step k z^d (P's leading term alone over a constant Q): {k: |k| = |p_d / q_0|, d}, else null
  function reptMono(P, Q) {
    const qi0 = Q.findIndex((q) => !isZero(q));
    if (!(P.slice(1).every(isZero) && qi0 === Q.length - 1)) return null;
    return { k: abs(div(P[0], Q[qi0])), d: P.length - 1 };
  }
  function reptEncloseNew(P, Q, n, b, escR, disc) {
    const E = [Object.assign({ esc: 0 }, b)];
    for (let r = 1; r <= n; r++) E.push({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, esc: 0 });
    // the escape bounds of a cell in {|z| >= s} at level r0, at r0 and every later level
    const escape = (s, r0) => {
      for (let r = r0; r <= n; r++, s *= REPT_ESC_GROW * (1 - ENCL_EPS)) {
        if (r === 0) continue;
        const sr = Math.min(s, ENCL_R_MAX);
        E[r].esc = E[r].esc > 0 ? Math.min(E[r].esc, sr) : sr;
      }
    };
    if (![b.x0, b.x1, b.y0, b.y1].every(Number.isFinite)) return E.map(() => null);
    let open = n + 1;                         // levels from here on are the whole plane
    const Pa = Float64Array.from(P.flatMap((c) => [c.re, c.im])), Qa = Float64Array.from(Q.flatMap((c) => [c.re, c.im])), o = new Float64Array(24);
    const mn = reptMono(P, Q), mono = !!mn, monoD = mono ? mn.d : 0, monoK = mono ? mn.k * RAD_UP * RAD_UP : 0;
    const size = Math.abs(b.x0) + Math.abs(b.x1) + Math.abs(b.y0) + Math.abs(b.y1);
    const hx = (b.x1 - b.x0) / ENCL_GRID, hy = (b.y1 - b.y0) / ENCL_GRID, queue = [];
    for (let i = 0; i < ENCL_GRID; i++) for (let j = 0; j < ENCL_GRID; j++) queue.push([b.x0 + i * hx, b.y0 + j * hy, hx, hy]);
    let pushed = 0;
    for (let qi = 0; qi < queue.length; qi++) {
      const [x, y, w, h] = queue[qi];
      pushed++;
      let cr = x + w / 2, ci = y + h / 2, cR = (Math.hypot(w, h) / 2 + ENCL_EPS * size) * ENCL_UP, fail = 0;
      const discs = [];
      let esc = -1;
      for (let r = 0; r < open; r++) {
        const s = (mag(cr, ci) - cR) * (1 - ENCL_EPS);
        if (escR != null && s >= escR) { esc = r; escape(s, r); if (r > 0) discs.length -= 4; break; }
        if (r + 1 >= open) break;
        if (!dStep(o, Pa, Qa, cr, ci, cR) || !(mag(o[0], o[1]) + o[2] < ENCL_R_MAX)) { fail = r + 1; break; }
        cr = o[0]; ci = o[1]; cR = o[2];
        discs.push(cr - cR, cr + cR, ci - cR, ci + cR);
      }
      if (esc >= 0) fail = 0;
      if (fail && pushed + queue.length - qi - 1 + 4 <= ENCL_CELLS_MAX) {
        const w2 = w / 2, h2 = h / 2;
        queue.push([x, y, w2, h2], [x + w2, y, w2, h2], [x, y + h2, w2, h2], [x + w2, y + h2, w2, h2]);
        continue;
      }
      if (fail) open = Math.min(open, fail);
      for (let k = 0; 4 * k < discs.length; k++) {
        const e = E[k + 1];
        e.x0 = Math.min(e.x0, discs[4 * k]); e.x1 = Math.max(e.x1, discs[4 * k + 1]);
        e.y0 = Math.min(e.y0, discs[4 * k + 2]); e.y1 = Math.max(e.y1, discs[4 * k + 3]);
      }
    }
    // (a monomial step k z^d and a disc region D(c, rho): its image after r steps lies in |z| <= R_r, R_0 = |c| + rho
    // and R_{r+1} = |k| R_r^d, each rounded up: E_r's rad, its box clipped to [-R_r, R_r]^2, and a level the box's cells
    // could not reach is that square alone)
    if (mono && disc && disc.r >= 0) {
      // (each float64 product, sum and square root rounded up by RAD_UP, several ulps: R_r's error stays near d^r ulps,
      // where ENCL_UP's would reach 0.01 at 20 copies)
      let R = (mag(disc.c[0], disc.c[1]) * RAD_UP + disc.r) * RAD_UP, upto = 0;
      for (let r = 1; r <= n; r++) {
        let p = monoK;
        for (let k = 0; k < monoD; k++) p = p * R * RAD_UP;
        R = p;
        if (!(R < ENCL_R_MAX)) break;
        // (past the cells' failure the level is the disc's bound alone, with no escape bound)
        if (r >= open) E[r] = { x0: -R, x1: R, y0: -R, y1: R, esc: 0, rad: R };
        else { const e = E[r]; e.x0 = Math.max(e.x0, -R); e.x1 = Math.min(e.x1, R); e.y0 = Math.max(e.y0, -R); e.y1 = Math.min(e.y1, R); e.rad = R; }
        upto = r + 1;
      }
      if (upto > open) open = upto;
    }
    return E.map((e, r) => (r >= open ? null : e));
  }
  // a Repeat built step (Funcs.repeatBuilt) whose block is one step with a rational form P/Q of degree REPT_DEG,
  // deg P = REPT_DEG > deg Q -> {P, Q} (high-first, padded), or null; the step a formula (its rationalForm), a
  // polynomial, or a catalog step that is a rational map (Integer power, P/Q, zeros and poles)
  function reptForm(b) {
    const rp = b.repeat, blk = rp && rp.block;
    if (!rp || !blk || blk.length !== 1 || rp.n < 2 || rp.n > REPEAT_COPIES_MAX) return null;
    const s = blk[0];
    if (!s || s.error || !s.def || s.repeat || s.__homOps) return null;
    let P = null, Q = null;
    const id = s.def.id, v = s.vals || {};
    if (id === 'custom') {
      let ast = s.ast;
      if (!ast) { try { ast = Expr.parse(v.expr); } catch (e) { return null; } }
      for (const vv of Expr.usesVars(ast)) if (vv !== 'z') return null;
      if (Expr.hasBool(ast)) return null;
      const rf = rationalForm(ast);
      if (!rf.ok || rf.removed.length) return null;
      P = rf.P; Q = rf.Q;
    } else if (id === 'poly') { P = CX.polyTrim(v.co); Q = [ONE]; }
    // (the catalog steps that are rational maps: Integer power z^n, P/Q and zeros and poles, whose coprime P and Q are
    // their own; Integer power z^n with n = REPT_DEG is z^n over 1)
    else if (id === 'pown' && v.n === REPT_DEG) { P = [ONE].concat(Array.from({ length: REPT_DEG }, () => ZERO)); Q = [ONE]; }
    else if (id === 'rational' && s.props && s.props.rational && s.props.degExact) { P = CX.polyTrim(v.p); Q = CX.polyTrim(v.q); }
    else if (id === 'zp' && s.zp) { P = CX.polyTrim(s.zp.P); Q = CX.polyTrim(s.zp.Q); }
    else return null;
    if (P.length - 1 !== REPT_DEG || Q.length - 1 >= REPT_DEG || isZero(P[0]) || !P.concat(Q).every(isFin)) return null;
    // (a catalog step's coefficients scaled as rationalForm scales a formula's: by the power of 2 that brings the largest
    // near 1, which keeps the GPU's float32 in range)
    if (id !== 'custom') {
      const sc = Math.pow(2, -Math.round(Math.log2(Math.max(...P.concat(Q).map(abs)))));
      P = P.map((c) => scale(c, sc)); Q = Q.map((c) => scale(c, sc));
    }
    return { P: padTo(P, REPT_DEG + 1), Q: padTo(Q, REPT_DEG + 1) };
  }
  // The head of a glide frame's REPT op: a Repeat x N glides through its copies one at a time (Inverse.homOps), so its
  // frame at x = j + s is H_s o R^j, H_s the homotopy of the copy R = P/Q at s. Where H_s is R between two affine maps
  // (ops: AFF a1 z + b1, the copy's own op, AFF a2 u + b2, either AFF absent for the identity: the rational zoom's path,
  // NatPaths' ratzoom), it is the rational map P_h/Q_h of the same degree, P_h(z) = a2 P(a1 z + b1) + b2 Q(a1 z + b1) and
  // Q_h(z) = Q(a1 z + b1), both scaled by the power of 2 that brings the largest coefficient near 1 (reptForm's, for the
  // GPU's float32). -> {P, Q} (high-first, padded to REPT_DEG + 1), or null: another shape of ops, a middle op that is not
  // P/Q (checked at REPT_HEAD_AT, to REPT_HEAD_TOL relatively), a head whose degree is not REPT_DEG, or an a1 that is not
  // real and positive. The head's roots are R's at (v - b2) / a2 mapped by z = (y - b1) / a1, so its A is R's over a1^3:
  // with a1 > 0 (the zoom path's a1 = t) its arg is R's, and the step's own cut sign (reptCutSign) puts its cut at the
  // same place whatever the frame
  const REPT_HEAD_AT = [C(0.37, 0.21), C(-1.3, 0.8), C(0.9, -1.7)], REPT_HEAD_TOL = 1e-11;
  function reptHead(P, Q, ops) {
    if (!ops || !ops.length || ops.length > 3) return null;
    let i = 0, a1 = ONE, b1 = ZERO, a2 = ONE, b2 = ZERO;
    if (ops.length > 1 && ops[0].kind === 'AFF') { a1 = ops[0].p.a; b1 = ops[0].p.b; i = 1; }
    const mid = ops[i], rest = ops.slice(i + 1);
    if (!mid || mid.kind === 'AFF' || rest.length > 1 || (rest.length && rest[0].kind !== 'AFF')) return null;
    if (rest.length) { a2 = rest[0].p.a; b2 = rest[0].p.b; }
    if (!(a1.im === 0 && a1.re > 0)) return null;
    const R = (z) => { const [p] = reptEval(P, z), [q] = reptEval(Q, z); return div(p, q); };
    for (const z of REPT_HEAD_AT) {
      const v = R(z), u = mid.fwd(z);
      if (!isFin(v) || !isFin(u) || !(abs(sub(u, v)) <= REPT_HEAD_TOL * (1 + abs(v)))) return null;
    }
    // (c(a1 z + b1), c high-first, by Horner on polynomials)
    const comp = (co) => {
      let acc = [ZERO];
      for (const ck of co) {
        const nx = Array.from({ length: acc.length + 1 }, () => ZERO);
        acc.forEach((x, k) => { nx[k] = add(nx[k], mul(x, a1)); nx[k + 1] = add(nx[k + 1], mul(x, b1)); });
        nx[nx.length - 1] = add(nx[nx.length - 1], ck);
        acc = nx;
      }
      return acc.slice(acc.length - co.length);
    };
    const Pc = comp(P), Qc = comp(Q);
    let Ph = Pc.map((x, k) => add(mul(a2, x), mul(b2, Qc[k]))), Qh = Qc;
    if (!Ph.concat(Qh).every(isFin)) return null;
    const big = Math.max(...Ph.concat(Qh).map(abs));
    if (!(big > 0) || !Number.isFinite(big)) return null;
    const sc = Math.pow(2, -Math.round(Math.log2(big)));
    Ph = Ph.map((x) => scale(x, sc)); Qh = Qh.map((x) => scale(x, sc));
    const tP = CX.polyTrim(Ph), tQ = CX.polyTrim(Qh);
    if (tP.length - 1 !== REPT_DEG || tQ.length - 1 >= REPT_DEG || isZero(tP[0])) return null;
    return { P: padTo(tP, REPT_DEG + 1), Q: padTo(tQ, REPT_DEG + 1) };
  }
  // the op: p = {P, Q, n, escR (reptEscR), head, own, sg (reptCutSign)}; its members come from Inverse.enumerate's search
  // (rept), not from pre(); pre lists the leaves of a point's search, first certified ones in search order, at most
  // REPT_PRE_CAP (the singular points' pull-backs). head: null, or {P, Q} (reptHead's), the map of the last of the n copies, so the
  // search's first level solves P_h - v Q_h and the n - 1 after it P - v Q (a glide frame's). own: the op's map is its
  // step's own (the plane's REPT op, stepOps'), so a member maps to the pixel's own w through the step's stages; false
  // for a glide frame's (Inverse.homOps'), whose map is the copies' homotopy
  const REPT_PRE_CAP = 64;
  function opRept(P, Q, n, fwd, { head = null, own = false } = {}) {
    const sg = reptCutSign(P, Q), pre = (w) => {
      const out = [];
      const go = (v, dv, depth, J) => {
        const nd = depth === 0 && head ? reptNode(head.P, head.Q, v, dv, sg) : reptNode(P, Q, v, dv, sg);
        if (!nd) return;
        for (let i = 0; i < REPT_DEG && out.length < REPT_PRE_CAP; i++) {
          const J2 = mul(J, nd.d[i]);
          if (depth + 1 === n) out.push(ONEM(nd.z[i], J2, { m: out.length }));
          else go(nd.z[i], nd.rho[i], depth + 1, J2);
        }
      };
      if (isFin(w)) go(w, 0, 0, ONE);
      return out;
    };
    return op('REPT', { P, Q, n, escR: reptEscR(P, Q), head, own, sg }, fwd, { fam: { type: 'rept', count: REPT_DEG ** n }, pre });
  }

  // =====================================================================================================
  // 2. Catalog decomposition (SPEC 3.3)
  // =====================================================================================================
  const INEL = (reason) => ({ ok: false, reason });
  const OK = (ops) => ({ ok: true, ops });
  // Inverse.stepOps(b) -> {ok: true, ops} | {ok: false, reason}; b: a Funcs.build() result
  function stepOps(b, opts = {}) {
    if (!b || b.error || !b.def) return INEL(b && b.error ? b.error : 'no step');
    // a step standing for its homotopy at a time t (Inverse.homBuilt): its homotopy's ops
    if (b.__homOps) return b.__homOps();
    const id = b.def.id, v = b.vals, P = b.props || {};
    if (b.op === 'deriv' || id === 'deriv') return INEL('d/dz is not a map');
    if (P.constant) return INEL('constant map');
    switch (id) {
      case 'mul': return OK([opAff(v.c, ZERO)]);
      case 'add': return OK([opAff(ONE, v.c)]);
      case 'affine': return OK([opAff(v.a, v.b)]);
      case 'recip': return OK([opMob([ZERO, ONE, ONE, ZERO])]);
      case 'mobius': if (!P.mobius) return INEL('Möbius map too close to degenerate'); return OK([opMob([v.a, v.b, v.c, v.d])]);
      case 'blaschke': {
        if (!P.mobius) return INEL('degenerate disc automorphism');
        const e = C(Math.cos(v.phi * DEG), Math.sin(v.phi * DEG));
        return OK([opMob([e, neg(mul(e, v.a)), neg(conj(v.a)), ONE])]);
      }
      case 'pown':
        if (v.n === 0) return INEL('constant map');
        if (Math.abs(v.n) > IPOW_MAX) return INEL(`integer power |n| > ${IPOW_MAX}`);
        return OK([opIpow(v.n, b.f)]);
      case 'root': { const n = Math.max(2, v.n); return OK([opRootPow(C(1 / n, 0), v.cut * DEG, ((v.k % n) + n) % n, b.f)]); }
      case 'powa': if (isZero(v.alpha)) return INEL('constant map'); return OK([opRootPow(v.alpha, v.cut * DEG, v.k, b.f)]);
      case 'exp': return OK([opExp(null)]);
      case 'log': return OK([opLog(v.cut * DEG, v.k, b.f)]);
      case 'sin': return OK([opSin()]);
      case 'cos': return OK([opCos()]);
      case 'tan': return OK([opTan()]);
      case 'sinh': return OK([opSinh()]);
      case 'cosh': return OK([opCosh()]);
      case 'tanh': return OK([opTanh()]);
      case 'arcsin': return OK([opAsin()]);
      case 'arccos': return OK([opAcos()]);
      case 'arctan': return OK([opAtan()]);
      case 'arsinh': return OK([opAsinh()]);
      case 'arcosh': return OK([opAcosh()]);
      case 'artanh': return OK([opAtanh()]);
      case 'joukowski': return OK([opJouk(b.f)]);
      case 'ijouk': return OK([opIjouk(v.branch === 'interior' ? -1 : 1, b.f)]);
      case 'conj': return OK([opConj()]);
      case 'poly': return polyOps(CX.polyTrim(v.co), b.f);
      case 'rational': {
        const p = CX.polyTrim(v.p), q = CX.polyTrim(v.q);
        if (q.length === 1) return polyOps(p.map((c) => div(c, q[0])), b.f);
        if (P.mobius) {
          const two = (co) => (co.length === 1 ? [ZERO, co[0]] : co);
          const [a, bb] = two(p), [c, d] = two(q);
          return OK([opMob([a, bb, c, d])]);
        }
        if (P.degExact && P.deg === 2) return OK([opRat2(p, q, b.f)]);
        if (P.degExact && P.deg >= 3 && P.deg <= NEWT_RAT_MAX) return OK([opRatN(p, q, b.f)]);
        return INEL(`rational map of degree ${P.deg}${P.degExact ? '' : ' (not known exactly)'}`);
      }
      case 'zp': {
        // a zeros-and-poles step: coprime by construction (coincident pairs cancelled in Funcs), exact degree
        const { P: p, Q: q } = b.zp;
        if (q.length === 1) {
          const r = polyOps(p.map((c) => div(c, q[0])), b.f);
          return r.ok ? r : INEL(`${r.reason} (the exact renderer inverts degree ≤ 4)`);
        }
        if (P.mobius) {
          const two = (co) => (co.length === 1 ? [ZERO, co[0]] : co);
          const [a, bb] = two(p), [c, d] = two(q), m = [a, bb, c, d];
          if (CX.mobDetZero(m) || CX.mobRel(m) < CX.MOB_EPS) return INEL('Möbius map too close to degenerate');
          return OK([opMob(m)]);
        }
        if (P.degExact && P.deg === 2) return OK([opRat2(p, q, b.f)]);
        if (P.degExact && P.deg >= 3 && P.deg <= NEWT_RAT_MAX) return OK([opRatN(p, q, b.f)]);
        return INEL(`rational map of degree ${P.deg} (the exact renderer inverts degree ≤ ${NEWT_RAT_MAX})`);
      }
      case 'custom': {
        // a Repeat of one step of degree REPT_DEG: one REPT op for every copy, unless opts.rept is false (the copies' ops)
        const rf = b.repeat && opts.rept !== false ? reptForm(b) : null;
        if (rf) return OK([opRept(rf.P, rf.Q, b.repeat.n, b.f, { own: true })]);
        // a formula recognized as catalog steps (Funcs, src/recognize.js): their ops, when every one has them
        if (b.rec) {
          const ops = [];
          for (const sb of b.rec.built) { const r = stepOps(sb); if (!r.ok) { ops.length = 0; break; } ops.push(...r.ops); }
          if (ops.length) return OK(ops);
        }
        let ast = b.ast;
        if (!ast) { try { ast = Expr.parse(v.expr); } catch (e) { return INEL(e.message); } }
        return customOps(ast, v.cut * DEG);
      }
    }
    return INEL('no inverse enumerator for ' + id);
  }
  function polyOps(c, f) {
    const d = c.length - 1;
    if (d <= 0) return INEL('constant map');
    if (d === 1) return OK([opAff(c[0], c[1])]);
    if (d === 2) return OK([opQuad(c[0], c[1], c[2], f)]);
    if (c.slice(1, d).every(isZero)) {
      if (d > IPOW_MAX) return INEL(`integer power |n| > ${IPOW_MAX}`);
      return OK([opIpow(d), opAff(c[0], c[d])]);
    }
    // (a polynomial in z^g first: IPOW and a lower degree, the cheaper ops)
    const g = ratGcd(c, [ONE]);
    if (g > 1) {
      const r = polyOps(subPow(c, g), null);
      if (r.ok) return OK([opIpow(g)].concat(r.ops));
    }
    if (d === 3 || d === 4) return OK([opRatN(c, [ONE], f)]);
    return INEL(`polynomial of degree ${d}`);
  }
  // ---- rational custom formulas (SPEC 3.3, rev 3) ----
  // A subtree in which z occurs more than once (both operands of a + - × ÷ depend on z) is brought to a normal form
  // P/Q with P, Q coprime: polynomials with term bounds (the cancellation bookkeeping of Expr.polyExpand) and, in
  // parallel, EXACT coefficients (BigInt Gaussian rationals: a literal is its decimal, 0.1 = 1/10; any other constant
  // is its double's shortest decimal). Common powers of z and the exact gcd (primitive pseudo-remainder Euclid over
  // Z[i]) are divided out exactly, whatever the multiplicities; then a float stage removes only a simple, isolated
  // root that the two share to rounding (z^2 - 1/9 over z - 1/3... written with different constants) and refuses
  // ('nearly share a root') anything between RAT_COMMON and RAT_APART or inside a root cluster. The preimages of w are
  // then the roots of P(u) - w Q(u) = 0, and no root has Q(u) = 0. The removed common roots r (removable singularities,
  // where the formula itself is 0/0) ARE roots for w = lim R(z) at r: they are kept as the op's holes and left out of
  // pullFinite (point and singular-point pull-backs), matching the natural domain.
  // Degree 1: MOB; degree 2: RAT2 (QUAD when Q is constant), whose stable quadratic also covers the degree drop at the
  // value at infinity; P/Q = R(z^g) with g > 1: IPOW(g) then R; else degree 3 or 4: RAT3 or RAT4 (ratPoly drops the
  // degree there, then cubicRoots or quarticRoots); a rational map (Q not constant) of degree 5 to NEWT_RAT_MAX:
  // RAT<n> (ratPoly, then aberthRoots). Other degrees go forward with the reason.
  const RAT_EXP_MAX = 64;          // degree cap of the expansion (intermediate products)
  const RAT_DEG_MAX = 32;          // degree cap of the normal form (IPOW 16 under a degree-2 R)
  const RAT_SNAP = 1e-12;          // a coefficient below RAT_SNAP x the sum of its terms' sizes is rounding noise: 0
  const RAT_COMMON = 1e-11;        // |T(r)| <= RAT_COMMON sum_k |t_k| |r|^k: r is a common root
  const RAT_APART = 1e-6;          // above this relative size P and Q are certainly apart at r; in between: ambiguous
  const isGI = (v) => Number.isInteger(v.re) && Number.isInteger(v.im) && Math.abs(v.re) < 2 ** 53 && Math.abs(v.im) < 2 ** 53;
  class RatErr extends Error { constructor(m, nr) { super(m); this.nr = !!nr; } }   // nr: a part not rational in z
  // polynomials with term bounds: {c: C[] (lowest degree first), m: number[] (sum of the sizes of the terms summed into
  // each coefficient), ex: every coefficient exact (Gaussian integers, products below 2^53)}
  // exact parts x: {n: [re, im] BigInt pairs (lowest degree first), d: BigInt > 0} (value n / d), or null when too
  // large (RAT_XBITS); lit: every constant is a literal (no e, pi or function value)
  const RAT_XBITS = 6000;
  const babs = (a) => (a < 0n ? -a : a);
  const bgcd = (a, b) => { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; };
  const bbits = (a) => (a === 0n ? 0 : babs(a).toString(16).length * 4);
  function decRat(s) {                                                  // a decimal string -> [n, d]
    const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(String(s).trim());
    if (!m || !(m[2] || m[3])) return null;
    const fr = m[3] || '', e = (m[4] ? parseInt(m[4], 10) : 0) - fr.length;
    if (!(Math.abs(e) <= 400)) return null;
    let n = BigInt((m[2] || '0') + fr);
    if (m[1] === '-') n = -n;
    return e >= 0 ? [n * 10n ** BigInt(e), 1n] : [n, 10n ** BigInt(-e)];
  }
  function xK(v, lit) {
    if (!isFin(v)) return null;
    const re = (lit && decRat(lit)) || decRat(String(v.re)), im = decRat(String(v.im));
    if (!re || !im) return null;
    const d = (re[1] * im[1]) / bgcd(re[1], im[1]);
    return { n: [[re[0] * (d / re[1]), im[0] * (d / im[1])]], d };
  }
  /** @param {ExactPart | null} X @returns {ExactPart | null} */
  function xRed(X) {
    let g = X.d;
    for (const [a, b] of X.n) { if (g === 1n) break; g = bgcd(bgcd(g, a), b); }
    if (g > 1n) { X.n = X.n.map(([a, b]) => [a / g, b / g]); X.d /= g; }
    if (bbits(X.d) > RAT_XBITS || X.n.some(([a, b]) => bbits(a) > RAT_XBITS || bbits(b) > RAT_XBITS)) return null;
    return X;
  }
  /** @param {ExactPart | null} A @param {ExactPart | null} B @returns {ExactPart | null} */
  function xLin(A, B, sg) {
    if (!A || !B) return null;
    const n = [], len = Math.max(A.n.length, B.n.length), s = BigInt(sg);
    for (let i = 0; i < len; i++) {
      const a = A.n[i] || [0n, 0n], b = B.n[i] || [0n, 0n];
      n.push([a[0] * B.d + s * b[0] * A.d, a[1] * B.d + s * b[1] * A.d]);
    }
    return xRed({ n, d: A.d * B.d });
  }
  /** @param {ExactPart | null} A @param {ExactPart | null} B @returns {ExactPart | null} */
  function xMul(A, B) {
    if (!A || !B) return null;
    /** @type {GInt[]} */
    const n = Array.from({ length: A.n.length + B.n.length - 1 }, () => [0n, 0n]);
    for (let i = 0; i < A.n.length; i++) {
      const [a, b] = A.n[i];
      if (!a && !b) continue;
      for (let j = 0; j < B.n.length; j++) { const [c, d] = B.n[j], t = n[i + j]; t[0] += a * c - b * d; t[1] += a * d + b * c; }
    }
    return xRed({ n, d: A.d * B.d });
  }
  // Gaussian integers [re, im]: products, exact quotients, gcd (Euclid with the rounded quotient)
  /** @param {GInt} x @param {GInt} y @returns {GInt} */
  const gMul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
  /** @param {GInt} x @param {GInt} y @returns {GInt} */
  const gSub = (x, y) => [x[0] - y[0], x[1] - y[1]];
  /** @param {GInt} x */
  const gZ = (x) => x[0] === 0n && x[1] === 0n;
  /** @param {bigint} a @param {bigint} b */
  const fdiv = (a, b) => { const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };
  /** @param {bigint} a @param {bigint} b */
  const rdiv = (a, b) => fdiv(2n * a + b, 2n * b);                   // nearest integer to a / b (b > 0)
  /** @param {GInt} x @param {GInt} y @returns {GInt} */
  function gDivR(x, y) {                                                // x / y rounded (Gaussian), y != 0
    const N = y[0] * y[0] + y[1] * y[1], t0 = x[0] * y[0] + x[1] * y[1], t1 = x[1] * y[0] - x[0] * y[1];
    return [rdiv(t0, N), rdiv(t1, N)];
  }
  /** @param {GInt} x @param {GInt} y @returns {GInt | null} */
  function gDivX(x, y) {                                                // x / y exactly, or null
    const N = y[0] * y[0] + y[1] * y[1], t0 = x[0] * y[0] + x[1] * y[1], t1 = x[1] * y[0] - x[0] * y[1];
    return t0 % N === 0n && t1 % N === 0n ? [t0 / N, t1 / N] : null;
  }
  /** @param {GInt} x @param {GInt} y @returns {GInt} */
  function gGcd(x, y) { while (!gZ(y)) [x, y] = [y, gSub(x, gMul(gDivR(x, y), y))]; return x; }
  /** @param {GInt[]} A */
  const xTrim = (A) => { const a = A.slice(); while (a.length && gZ(a[a.length - 1])) a.pop(); return a; };
  /** @param {GInt[]} A */
  function xPrim(A) {                                                   // A / its content (Z[i] gcd of the coefficients)
    /** @type {GInt} */
    let g = [0n, 0n];
    for (const c of A) { g = gGcd(c, g); if (babs(g[0]) + babs(g[1]) === 1n) return A; }
    return gZ(g) ? A : A.map((c) => gDivX(c, g));
  }
  function xPrem(A, B) {                                                // lc(B)^k A mod B (low-first, trimmed)
    let R = A.slice();
    const db = B.length - 1, lb = B[db];
    while (R.length && R.length - 1 >= db) {
      const dr = R.length - 1, lr = R[dr], s = dr - db;
      R = R.map((c) => gMul(lb, c));
      for (let i = 0; i <= db; i++) R[i + s] = gSub(R[i + s], gMul(lr, B[i]));
      R = xTrim(R);
    }
    return R;
  }
  const xBig = (A) => A.some(([a, b]) => bbits(a) > 4 * RAT_XBITS || bbits(b) > 4 * RAT_XBITS);
  function xGcd(A, B) {                                                 // primitive gcd (low-first), or null (too large)
    A = xPrim(xTrim(A)); B = xPrim(xTrim(B));
    if (A.length < B.length) [A, B] = [B, A];
    for (let guard = 0; B.length && guard < 4 * RAT_DEG_MAX; guard++) {
      const R = xPrem(A, B);
      A = B; B = R.length ? xPrim(R) : [];
      if (xBig(A) || xBig(B)) return null;
    }
    return B.length ? null : A;
  }
  function xDiv(A, G) {                                                 // A / G exactly (G divides A), or null
    const dg = G.length - 1, dq = A.length - 1 - dg, R = A.slice(), q = new Array(Math.max(0, dq + 1));
    if (dq < 0) return null;
    for (let k = dq; k >= 0; k--) {
      const c = gDivX(R[k + dg], G[dg]);
      if (!c) return null;
      q[k] = c;
      for (let i = 0; i <= dg; i++) R[k + i] = gSub(R[k + i], gMul(c, G[i]));
    }
    return R.every(gZ) ? q : null;
  }
  // low-first exact integer polynomials -> high-first doubles, both scaled by one power of 2 (their ratio exact to
  // rounding); null when they cannot share a finite scale
  function xToF(A, B) {
    const bits = Math.max(...A.concat(B).map(([a, b]) => Math.max(bbits(a), bbits(b))));
    const sh = Math.max(0, bits - 900), bs = BigInt(sh);
    const f = (X) => X.map(([a, b]) => C(Number(a >> bs), Number(b >> bs))).reverse();
    const P = f(A), Q = f(B);
    return P.concat(Q).every(isFin) ? [P, Q] : null;
  }
  const pK = (v, ex, lit) => ({ c: [v], m: [abs(v)], ex: !!ex && isGI(v), x: xK(v, lit), lit: !!ex });
  const pFin = (A) => {
    if (!A.m.every(Number.isFinite) || !A.c.every(isFin)) throw new RatErr('a coefficient overflows');
    if (A.ex && !A.m.every((x) => x < 2 ** 53)) A.ex = false;
    return A;
  };
  function pLin(A, B, sg) {
    const n = Math.max(A.c.length, B.c.length), c = [], m = [];
    for (let i = 0; i < n; i++) {
      const a = A.c[i] || ZERO, b = B.c[i] || ZERO;
      c.push(C(a.re + sg * b.re, a.im + sg * b.im));
      m.push((A.m[i] || 0) + (B.m[i] || 0));
    }
    return pFin({ c, m, ex: A.ex && B.ex, x: xLin(A.x, B.x, sg), lit: A.lit && B.lit });
  }
  function pMul(A, B) {
    const n = A.c.length + B.c.length - 1;
    if (n - 1 > RAT_EXP_MAX) throw new RatErr(`degree above ${RAT_EXP_MAX}`);
    const c = Array.from({ length: n }, () => C(0, 0)), m = new Array(n).fill(0);
    for (let i = 0; i < A.c.length; i++) {
      if (A.m[i] === 0) continue;
      for (let j = 0; j < B.c.length; j++) {
        if (B.m[j] === 0) continue;
        const a = A.c[i], b = B.c[j], t = c[i + j];
        t.re += a.re * b.re - a.im * b.im; t.im += a.re * b.im + a.im * b.re;
        m[i + j] += A.m[i] * B.m[j];
      }
    }
    return pFin({ c, m, ex: A.ex && B.ex, x: xMul(A.x, B.x), lit: A.lit && B.lit });
  }
  const pNeg = (A) => ({ c: A.c.map(neg), m: A.m.slice(), ex: A.ex, x: A.x && { n: A.x.n.map(([a, b]) => [-a, -b]), d: A.x.d }, lit: A.lit });
  const pSame = (A, B) => A.c.length === B.c.length && A.c.every((x, i) => x.re === B.c[i].re && x.im === B.c[i].im && A.m[i] === B.m[i])
    && (!A.x === !B.x) && (!A.x || (A.x.d === B.x.d && A.x.n.every((p, i) => p[0] === B.x.n[i][0] && p[1] === B.x.n[i][1])));
  const ONE_K = () => pK(ONE, true);
  // a constant subtree that the polynomial arithmetic below evaluates exactly (literals, i, + - × ÷, integer powers)
  const constRat = (n) => (n.t === 'num' ? n.name !== 'e' && n.name !== 'pi'
    : ['neg', 'add', 'sub', 'mul', 'div'].includes(n.t) ? ['a', 'b'].every((k) => !n[k] || constRat(n[k]))
    : n.t === 'pow' ? constRat(n.a) && (() => { const e = Expr.compile(n.b)(ZERO); return e.im === 0 && Number.isInteger(e.re) && Math.abs(e.re) <= RAT_EXP_MAX; })() : false);
  // only constants written with Gaussian-integer literals, + - × and non-negative integer powers are exact
  const constExact = (n) => (n.t === 'num' ? n.name !== 'e' && n.name !== 'pi'
    : ['neg', 'add', 'sub', 'mul'].includes(n.t) ? ['a', 'b'].every((k) => !n[k] || constExact(n[k])) : false);
  // the rational form {P, Q} of a subtree; throws RatErr (with the reason) when it is not rational in z
  function ratGo(n) {
    if (!Expr.depends(n)) {
      const v = Expr.compile(n)(ZERO);
      if (!isFin(v)) throw new RatErr('a constant is not finite');
      if (n.t === 'num') return { P: pK(v, constExact(n), n.lit), Q: ONE_K() };
      if (!constRat(n)) { const K = pK(v, false); K.lit = false; return { P: K, Q: ONE_K() }; }
      if (n.t === 'div') {                                          // a constant quotient: exact, as P/Q
        const A = ratGo(n.a), B = ratGo(n.b);
        if (B.P.c.every(isZero)) throw new RatErr('a constant is not finite');
        return { P: pMul(A.P, B.Q), Q: pMul(A.Q, B.P) };
      }
    }
    switch (n.t) {
      case 'var': if (n.n !== 'z') break; return { P: { c: [ZERO, ONE], m: [0, 1], ex: true, x: { n: [[0n, 0n], [1n, 0n]], d: 1n }, lit: true }, Q: ONE_K() };
      case 'neg': { const A = ratGo(n.a); return { P: pNeg(A.P), Q: A.Q }; }
      case 'add': case 'sub': {
        const A = ratGo(n.a), B = ratGo(n.b), sg = n.t === 'add' ? 1 : -1;
        if (pSame(A.Q, B.Q)) return { P: pLin(A.P, B.P, sg), Q: A.Q };
        return { P: pLin(pMul(A.P, B.Q), pMul(B.P, A.Q), sg), Q: pMul(A.Q, B.Q) };
      }
      case 'mul': { const A = ratGo(n.a), B = ratGo(n.b); return { P: pMul(A.P, B.P), Q: pMul(A.Q, B.Q) }; }
      case 'div': {
        const A = ratGo(n.a), B = ratGo(n.b);
        if (B.P.c.every(isZero)) throw new RatErr('division by 0');
        return { P: pMul(A.P, B.Q), Q: pMul(A.Q, B.P) };
      }
      case 'pow': {
        if (Expr.depends(n.b)) throw new RatErr(Expr.depends(n.a) ? 'variable base and exponent' : 'a power with z in the exponent', true);
        const e = Expr.compile(n.b)(ZERO);
        if (!(e.im === 0 && Number.isInteger(e.re))) throw new RatErr('a non-integer power', true);
        if (Math.abs(e.re) > RAT_EXP_MAX) throw new RatErr(`degree above ${RAT_EXP_MAX}`);
        const A = ratGo(n.a);
        let [P, Q] = e.re < 0 ? [A.Q, A.P] : [A.P, A.Q];
        if (e.re < 0 && Q.c.every(isZero)) throw new RatErr('division by 0');
        let rp = ONE_K(), rq = ONE_K();
        for (let k = Math.abs(e.re); k > 0; k >>= 1) {
          if (k & 1) { rp = pMul(rp, P); rq = pMul(rq, Q); }
          if (k > 1) { P = pMul(P, P); Q = pMul(Q, Q); }
        }
        return { P: rp, Q: rq };
      }
      case 'root': throw new RatErr('a root', true);
      case 'call': throw new RatErr(n.f === 'conj' ? 'a conjugate' : n.f === 'abs' ? '|z|' : `\\${n.f}`, true);
    }
    throw new RatErr(`a ${n.t} node`, true);
  }
  // the noise mask of a polynomial: coefficient i is rounding noise (below RAT_SNAP x its terms' sizes) unless every
  // constant is a literal (then the exact value decides)
  const noise = (A, lit) => A.c.map((x, i) => !lit && !A.ex && !(abs(x) > RAT_SNAP * A.m[i]));
  // high-first coefficient arrays with rounding noise set to 0, trimmed at the top
  function ratCoeffs(A, lit) {
    const nz = noise(A, lit), c = A.c.map((x, i) => (nz[i] ? ZERO : x));
    while (c.length > 1 && isZero(c[c.length - 1])) c.pop();
    return c.reverse();
  }
  const polyBound = (co, r) => { const ar = abs(r); let s = 0; for (const x of co) s = s * ar + abs(x); return s; };
  function polish(co, r) {                                              // Newton on co, while it improves
    const d = co.slice(0, -1).map((x, i) => scale(x, co.length - 1 - i));
    let best = abs(CX.polyEval(co, r));
    for (let it = 0; it < 8 && best > 0; it++) {
      const s = div(CX.polyEval(co, r), CX.polyEval(d, r));
      if (!isFin(s)) break;
      const r2 = sub(r, s), v = abs(CX.polyEval(co, r2));
      if (!(v < best)) break;
      r = r2; best = v;
    }
    return r;
  }
  // co / (z - r) and the remainder's size relative to co's terms at r
  function deflate(co, r) {
    const out = [co[0]];
    for (let i = 1; i < co.length; i++) out.push(add(co[i], mul(r, out[i - 1])));
    const rem = out.pop();
    return { q: out, rel: abs(rem) / (polyBound(co, r) || 1) };
  }
  // the roots of co (high-first) with each cluster (roots within 1e-3 (1 + |r|) of each other: a multiple root that
  // polyRoots splits by about EPS^(1/m)) each replaced by its mean, m times: [{r, m}]
  function rootClusters(co) {
    const rs = CX.polyRoots(co).filter(isFin), used = new Uint8Array(rs.length), out = [];
    for (let i = 0; i < rs.length; i++) {
      if (used[i]) continue;
      const grp = [rs[i]];
      used[i] = 1;
      for (let grow = true; grow;) {
        grow = false;
        for (let j = 0; j < rs.length; j++) {
          if (used[j]) continue;
          if (grp.some((q) => abs(sub(q, rs[j])) <= 1e-3 * (1 + abs(q)))) { grp.push(rs[j]); used[j] = 1; grow = true; }
        }
      }
      out.push({ r: clusterCentre(co, grp), m: grp.length });
    }
    return out;
  }
  // InvOps.ratCritical(p, q, f) -> Crit: the critical points of f = p/q (high-first coefficients, coprime, degree d):
  // the zeros of p'q - pq', clustered (rootClusters), and infinity for the rest of the 2 d - 2 of them, where f takes
  // its value at infinity (null = infinity). A zero of p'q - pq' that is a zero of q (to RAT_POLE_REL of q's terms
  // there) is a pole of order 2 or more: its value is infinity. (rootClusters takes zeros within 1e-3 of each other for
  // one: two simple critical points that close, as next to a simple pole of residue below about 2.5e-7, read as one)
  const RAT_POLE_REL = 1e-8;
  function ratCritical(p, q, f) {
    p = CX.polyTrim(p); q = CX.polyTrim(q);
    const der = (c) => (c.length > 1 ? Derivs.polyDer(c) : [ZERO]);
    const co = CX.polyTrim(Derivs.polySub(Derivs.polyMul(der(p), q), Derivs.polyMul(p, der(q))));
    const d = Math.max(p.length, q.length) - 1, wInf = p.length > q.length ? null : p.length === q.length ? div(p[0], q[0]) : ZERO;
    const valueAt = (r) => { if (abs(CX.polyEval(q, r)) <= RAT_POLE_REL * polyBound(q, r)) return null; const w = f(r); return isFin(w) ? w : null; };
    const fin = co.length > 1 ? rootClusters(co).map(({ r, m }) => ({ u: r, mult: m, w: valueAt(r) })) : [];
    const atInf = 2 * d - 2 - fin.reduce((s, e) => s + e.mult, 0);
    return crit(atInf > 0 ? fin.concat([{ u: null, mult: atInf, w: wInf }]) : fin);
  }
  // the one root of co (high-first) that the points grp stand for, of multiplicity grp.length: their mean, polished as a
  // simple root of co's (grp.length - 1)-th derivative
  function clusterCentre(co, grp) {
    const m = scale(grp.reduce((acc, q) => add(acc, q), ZERO), 1 / grp.length);
    let dk = co;
    for (let k = 1; k < grp.length && dk.length > 1; k++) dk = dk.slice(0, -1).map((x, i) => scale(x, dk.length - 1 - i));
    return dk.length > 1 ? polish(dk, m) : m;
  }
  // The roots zs of co (high-first; zs as an iteration returns them, a root of multiplicity k as k points about
  // EPS^(1/k) apart) grouped into numerical multiple roots: [{u, k, pts, b0, r}], the root u, its multiplicity k, the
  // group's points pts: [{z, i, b}] (i: the index in zs, b: the rounding bound of co's value there), the first point's
  // first, the rounding bound b0 of co's value at u (at the point, for a simple root) and, for a group, r:
  // GROUP_SPREAD times the spread that rounding allows a k-fold root, (b_0 / |t_k|)^(1/k). At a point u, co's Taylor
  // coefficients t_j have the rounding bounds b_j: Derivs.taylorAt's, plus coErr times the sum of |co| for the
  // coefficients' own error, times MULT_SAFETY. A point is a simple root when |t_1| times its distance to the nearest
  // other point is above SIMPLE_MARGIN b_0 (k points of a k-fold root have it about k |t_k| r^k, r their spread, which
  // rounding sets to about b_0). A point z is apart from a centre u when rounding moves it, as a simple root
  // (b_0 / |t_1| at z), by less than APART_SHARE of |z - u|; a point of u's rounding cloud is moved farther than its
  // distance. Each other point, in order, takes the largest group of itself and the other points nearest it, not yet
  // taken, whose centre (clusterCentre) is a root of exactly that multiplicity to rounding (|t_j| <= b_j there for
  // j < k, |t_k| > b_k) and holds within r every point of the group, none of them apart from it, and no other point,
  // taken or not, but those apart from it. A non-finite point is left out.
  const MULT_SAFETY = 4, SIMPLE_MARGIN = 1e6, GROUP_SPREAD = 3, APART_SHARE = 0.5;
  function multipleRoots(co, zs, coErr) {
    const ones = co.map(() => ONE), coNoise = coErr * co.reduce((s, x) => s + abs(x), 0);
    const taylor = (u) => {
      const { t, e } = Derivs.taylorAt(co, u), T = Derivs.taylorAt(ones, C(abs(u), 0)).t;
      return { t: t.map(abs), b: e.map((x, j) => MULT_SAFETY * (x + coNoise * T[j].re)) };
    };
    const fin = zs.map(isFin), used = zs.map((z, i) => !fin[i]), out = [];
    const tay = zs.map((z, i) => (fin[i] ? taylor(z) : null));
    const simple = zs.map((z, i) => {
      if (!fin[i]) return false;
      let gap = Infinity;
      zs.forEach((q, j) => { if (j !== i && fin[j]) gap = Math.min(gap, abs(sub(q, z))); });
      const { t, b } = tay[i];
      return t.length < 2 || t[1] * gap > SIMPLE_MARGIN * b[0];
    });
    // the group of the points g about their centre u, as a k-fold root to rounding, or null
    const group = (g) => {
      const k = g.length, u = clusterCentre(co, g.map((j) => zs[j]));
      if (!isFin(u)) return null;
      const { t, b } = taylor(u);
      for (let j = 0; j < k; j++) if (!(t[j] <= b[j])) return null;
      if (!(t[k] > b[k])) return null;
      const r = GROUP_SPREAD * (b[0] / t[k]) ** (1 / k);
      // (a point apart from u: rounding moves it, as a simple root, less than APART_SHARE of its distance to u)
      const apart = (j) => tay[j].t.length > 1 && tay[j].b[0] < APART_SHARE * tay[j].t[1] * abs(sub(zs[j], u));
      // (every point of the group within r and not apart from u, and no other point within r but those apart from u)
      const inR = zs.filter((q, j) => fin[j] && abs(sub(q, u)) <= r && !apart(j)).length;
      return inR === k && g.every((j) => abs(sub(zs[j], u)) <= r && !apart(j)) ? { u, k, b0: b[0], r, pts: g.map((j) => ({ z: zs[j], i: j, b: tay[j].b[0] })) } : null;
    };
    zs.forEach((z, i) => {
      if (used[i]) return;
      used[i] = true;
      const one = { u: z, k: 1, b0: fin[i] ? tay[i].b[0] : 0, pts: [{ z, i, b: fin[i] ? tay[i].b[0] : 0 }] };
      if (simple[i]) { out.push(one); return; }
      const near = zs.map((q, j) => j).filter((j) => !used[j] && !simple[j]).sort((p, q) => abs(sub(zs[p], z)) - abs(sub(zs[q], z)));
      for (let k = near.length + 1; k > 1; k--) {
        const gr = group([i, ...near.slice(0, k - 1)]);
        if (!gr) continue;
        near.slice(0, k - 1).forEach((j) => { used[j] = true; });
        out.push(gr);
        return;
      }
      out.push(one);
    });
    return out;
  }
  // Inverse.rationalForm(ast) -> {ok, P, Q (high-first, coprime, scaled by a power of 2), deg, exact, removed: C[]
  // (common roots divided out, with multiplicity: removable singularities)} | {ok: false, reason}
  function rationalForm(ast) {
    let R;
    try { R = ratGo(ast); } catch (e) { if (e instanceof RatErr) return Object.assign(INEL(e.message), { notRational: e.nr }); throw e; }
    const lit = R.P.lit && R.Q.lit;
    let P = ratCoeffs(R.P, lit), Q = ratCoeffs(R.Q, lit);
    if (Q.every(isZero)) return INEL('division by 0');
    if (P.every(isZero)) return INEL('constant map');
    const removed = [];
    // the exact stage: P/Q = (Pn Qd) / (Qn Pd), noise coefficients zeroed as in the floats, common powers of z and the
    // exact gcd divided out
    let XP = null, XQ = null;
    if (R.P.x && R.Q.x) {
      const nP = noise(R.P, lit), nQ = noise(R.Q, lit);
      XP = xTrim(R.P.x.n.map(([a, b], i) => (nP[i] ? [0n, 0n] : [a * R.Q.x.d, b * R.Q.x.d])));
      XQ = xTrim(R.Q.x.n.map(([a, b], i) => (nQ[i] ? [0n, 0n] : [a * R.P.x.d, b * R.P.x.d])));
      if (!XQ.length) return INEL('division by 0');
      if (!XP.length) return INEL('constant map');
      while (XP.length > 1 && XQ.length > 1 && gZ(XP[0]) && gZ(XQ[0])) { XP = XP.slice(1); XQ = XQ.slice(1); }
      if (Math.max(XP.length, XQ.length) - 1 > RAT_DEG_MAX) return INEL(`rational formula of degree above ${RAT_DEG_MAX}`);
      const G = XP.length > 1 && XQ.length > 1 ? xGcd(XP, XQ) : [[1n, 0n]];
      const P2 = G && G.length > 1 ? xDiv(XP, G) : null, Q2 = G && G.length > 1 ? xDiv(XQ, G) : null;
      if (G && G.length > 1 && P2 && Q2) {
        const gf = xToF(G, [[1n, 0n]]);
        if (gf) for (const c of rootClusters(gf[0])) for (let k = 0; k < c.m; k++) removed.push(c.r);
        XP = P2; XQ = Q2;
      }
      const f = G ? xToF(XP, XQ) : null;
      if (f) [P, Q] = f;
      else { XP = XQ = null; }
    }
    if (!XP) {
      // floats only (exact parts too large): common powers of z
      while (P.length > 1 && Q.length > 1 && isZero(P[P.length - 1]) && isZero(Q[Q.length - 1])) { P = P.slice(0, -1); Q = Q.slice(0, -1); }
      if (Math.max(P.length, Q.length) - 1 > RAT_DEG_MAX) return INEL(`rational formula of degree above ${RAT_DEG_MAX}`);
    }
    // the float stage: a simple, isolated root of the lower-degree S that T shares to rounding is divided out (with a
    // remainder check); a shared root inside a cluster, a remainder above rounding, or a relative |T(r)| between
    // RAT_COMMON and RAT_APART refuses the formula. What is left is coprime by the scale-invariant test: every root
    // (cluster mean) r of S has |T(r)| > RAT_APART sum_k |t_k| |r|^k.
    for (let guard = 0; guard <= RAT_DEG_MAX && P.length > 1 && Q.length > 1; guard++) {
      const pLow = P.length <= Q.length, S = pLow ? P : Q, T = pLow ? Q : P;
      let common = null, ambiguous = false;
      for (const { r, m } of rootClusters(S)) {
        const rel = abs(CX.polyEval(T, r)) / (polyBound(T, r) || 1);
        if (rel <= RAT_COMMON && m === 1) { common = r; break; }
        if (!(rel > RAT_APART)) ambiguous = true;
      }
      if (common) {
        const dp = deflate(P, common), dq = deflate(Q, common);
        if (!(dp.rel <= 1e-9 && dq.rel <= 1e-9)) return INEL('numerator and denominator nearly share a root');
        P = dp.q; Q = dq.q; removed.push(common);
        continue;
      }
      if (ambiguous) return INEL('numerator and denominator nearly share a root');
      break;
    }
    if (P.every(isZero) || P.length === 1 && Q.length === 1) return INEL('constant map');
    // a power of 2 that brings the largest coefficient near 1 (exact; keeps float32 in range)
    const mx = Math.max(...P.concat(Q).map(abs)), sc = Math.pow(2, -Math.round(Math.log2(mx)));
    if (sc !== 1 && Number.isFinite(sc) && sc > 0) { P = P.map((x) => scale(x, sc)); Q = Q.map((x) => scale(x, sc)); }
    if (!P.concat(Q).every(isFin)) return INEL('a coefficient overflows');
    return { ok: true, P, Q, deg: Math.max(P.length, Q.length) - 1, exact: lit && !!XP && !removed.length, removed };
  }
  // the gcd of the exponents of the non-constant terms of P and Q (high-first arrays): P/Q = R(z^g)
  function ratGcd(P, Q) {
    let g = 0;
    const gcd = (a, b) => (b ? gcd(b, a % b) : a);
    for (const co of [P, Q]) co.forEach((x, i) => { const e = co.length - 1 - i; if (e > 0 && !isZero(x)) g = gcd(g, e); });
    return g;
  }
  const subPow = (co, g) => co.filter((x, i) => (co.length - 1 - i) % g === 0);
  // ops (forward order) of the coprime P/Q; f: its forward map (the formula's own code) or null
  function ratOps(P, Q, f) {
    const dp = P.length - 1, dq = Q.length - 1, d = Math.max(dp, dq);
    if (d <= 0) return INEL('constant map');
    if (dq === 0) {
      const c = P.map((x) => div(x, Q[0]));
      if (d === 1) return OK([opAff(c[0], c[1])]);
      if (d === 2) return OK([opQuad(c[0], c[1], c[2], f)]);
    } else {
      if (d === 1) {
        const two = (co) => (co.length === 1 ? [ZERO, co[0]] : co);
        const [a, b] = two(P), [c, dd] = two(Q), m = [a, b, c, dd];
        if (CX.mobDetZero(m) || CX.mobRel(m) < CX.MOB_EPS) return INEL('Möbius map too close to degenerate');
        return OK([opMob(m)]);
      }
      if (d === 2) return OK([opRat2(P, Q, f)]);
    }
    // (a function of z^g first: IPOW and a lower degree, the cheaper ops)
    const g = ratGcd(P, Q);
    if (g > 1 && g <= IPOW_MAX) {
      const r = ratOps(subPow(P, g), subPow(Q, g), null);
      if (r.ok) return OK([opIpow(g)].concat(r.ops));
    }
    if (d === 3 || d === 4) return OK([opRatN(dq === 0 ? P.map((x) => div(x, Q[0])) : P, dq === 0 ? [ONE] : Q, f)]);
    if (dq > 0 && d <= NEWT_RAT_MAX) return OK([opRatN(P, Q, f)]);
    const how = g > IPOW_MAX ? `; a function of z^${g}, |n| > ${IPOW_MAX}` : g > 1 ? `; degree ${d / g} in z^${g}` : '';
    return INEL(`${dq === 0 ? 'polynomial' : 'rational'} formula of degree ${d} (the exact renderer inverts polynomials of degree ≤ 4 and rational maps of degree ≤ ${NEWT_RAT_MAX}, also of a power z^k${how})`);
  }
  // a custom formula: its nodes, outermost first, become ops (returned in forward order); a node whose operands both
  // depend on z must be rational in z (its whole subtree becomes one rational op, or IPOW and one)
  function customOps(ast, th) {
    for (const vv of Expr.usesVars(ast)) if (vv !== 'z') return INEL('Re, Im, |z| and arg lose information');
    if (Expr.hasBool(ast)) return INEL('comparison in a map');
    const cval = (n) => Expr.compile(n)(ZERO);
    const dep = Expr.depends;
    const nz = (x) => isFin(x) && !isZero(x);
    const out = [];
    let n = ast;
    while (n.t !== 'var') {
      if (n.t === 'root' && dep(n.n)) return INEL('a root with z in the index');
      if (n.t === 'pow' && dep(n.a) && dep(n.b)) return INEL('variable base and exponent');
      if (n.a && n.b && dep(n.a) && dep(n.b)) {
        const rf = rationalForm(n);
        if (!rf.ok) return INEL(rf.notRational ? `z occurs more than once in a part that is not rational in z (${rf.reason})` : rf.reason);
        const fwd = Expr.compile(n, { theta: th });
        const r = ratOps(rf.P, rf.Q, fwd);
        if (!r.ok) return INEL(r.reason);
        // the removable singularities: input points of the subtree's first op (forward order), left out of pullFinite
        if (rf.removed.length) r.ops[0] = Object.assign({}, r.ops[0], { holes: rf.removed.slice() });
        // the subtree's ops in forward order: pushed outermost first
        for (let i = r.ops.length - 1; i >= 0; i--) out.push(r.ops[i]);
        break;
      }
      switch (n.t) {
        case 'neg': out.push(opAff(C(-1, 0), ZERO)); n = n.a; break;
        case 'add': if (dep(n.a)) { out.push(opAff(ONE, cval(n.b))); n = n.a; } else { out.push(opAff(ONE, cval(n.a))); n = n.b; } break;
        case 'sub': if (dep(n.a)) { out.push(opAff(ONE, neg(cval(n.b)))); n = n.a; } else { out.push(opAff(C(-1, 0), cval(n.a))); n = n.b; } break;
        case 'mul': { const c = dep(n.a) ? cval(n.b) : cval(n.a); if (!nz(c)) return INEL('constant factor 0'); out.push(opAff(c, ZERO)); n = dep(n.a) ? n.a : n.b; break; }
        case 'div':
          if (dep(n.a)) { const c = cval(n.b); if (!nz(c)) return INEL('division by 0'); out.push(opAff(CX.inv(c), ZERO)); n = n.a; }
          else { const c = cval(n.a); if (!nz(c)) return INEL('constant factor 0'); out.push(opMob([ZERO, c, ONE, ZERO])); n = n.b; }
          break;
        case 'pow':
          if (!dep(n.b)) {
            const v = cval(n.b);
            if (!isFin(v)) return INEL('non-finite exponent');
            if (v.im === 0 && Number.isInteger(v.re) && Math.abs(v.re) <= 4096) {
              if (v.re === 0) return INEL('constant map');
              if (Math.abs(v.re) > IPOW_MAX) return INEL(`integer power |n| > ${IPOW_MAX}`);
              out.push(opIpow(v.re));
            } else out.push(opRootPow(v, th, 0));
            n = n.a;
          } else if (!dep(n.a)) {
            const base = cval(n.a);
            if (!nz(base) || (base.re === 1 && base.im === 0)) return INEL('constant map');
            out.push(base.re === Math.E && base.im === 0 ? opExp(null) : opExp(log(base)));
            n = n.b;
          } else return INEL('variable base and exponent');
          break;
        case 'root': { const v = cval(n.n); if (!nz(v)) return INEL('root of index 0'); out.push(opRootPow(CX.div(ONE, v), th, 0)); n = n.a; break; }
        case 'call': {
          const f = n.f;
          const T = { log: () => opLog(th, 0), sqrt: () => opRootPow(C(0.5, 0), th, 0), exp: () => opExp(null), sin: opSin, cos: opCos, tan: opTan, sinh: opSinh, cosh: opCosh, tanh: opTanh,
            asin: opAsin, acos: opAcos, atan: opAtan, asinh: opAsinh, acosh: opAcosh, atanh: opAtanh, conj: opConj };
          const RECIP = { cot: opTan, sec: opCos, csc: opSin, coth: opTanh };
          if (T[f]) out.push(T[f]());
          else if (RECIP[f]) { out.push(opMob([ZERO, ONE, ONE, ZERO])); out.push(RECIP[f]()); }
          else if (f === 'gamma' || f === 'zeta' || f === 'digamma') return INEL(`${f} takes each value infinitely often`);
          else return INEL(`${f} loses information`);
          n = n.a;
          break;
        }
        default: return INEL('node ' + n.t);
      }
    }
    if (!out.length) return OK([opAff(ONE, ZERO)]);                       // f(z) = z
    return OK(out.reverse());
  }

  return {
    newtUnseeded, newtStepOf, newtFamily, IPOW_MAX, REV_MEMBERS, opRev, opBlend, op, opAff, opMob, opIpow, opRootPow, opExp, opExpm1, opLog, asinS, acosS, asinhS, atanS, atanhS, opSin, opCos,
    opTan, opSinh, opCosh, opCoshm, opTanh, tanhAnc, tanAnc, P1, PI_, opAsin, opAcos, opAtan, opAsinh, opAcosh, opAcoshm, opAtanh,
    opJouk, opIjouk, opConj, opQuad, opRat2, opRatN, cubicRoots, quarticRoots, ratPoly, RAT_DROP, ROOT_DIR, ROOT_POLISH, ratDeg, opNewt, zoomCert, paneReach: ZoomPane.reach, zoomClosed, setCertOn, newtDH, newtStep, NEWT_K, NEWT_RAY, newtRayStages, newtRimFns: NewtRay.rimFns, newtRimApply: NewtRay.rimApply, NEWT_POL, NEWT_FD, NEWT_DEF, NEWT_SEEDS, NEWT_LAD, NEWT_LADDER, NEWT_SAME, NEWT_SPAN, NEWT_POLY_MAX, NEWT_RAT_MAX, NEWT_ABERTH_IT, NEWT_ABERTH_ROT, newtBackK, newtGridK, newtSeedCounts, newtPolyCoeffs, newtAberthStart, newtAberth, stepOps, rationalForm, ratCritical,
    REPT_DEG, REPEAT_COPIES_MAX, REPEAT_NODES_MAX, REPT_TILE_SOLVES, REPT_FAST_NODES, REPT_U, REPT_GAMMA, REPT_FORM, REPT_ROUND, REPT_FIN, REPT_VIETA, REPT_POL, REPT_AA_TOL, REPT_AA_REACH,
    REPT_ESC_GROW, reptSolve, reptCutSign, reptCert, reptNode, reptEnclose, reptDisc, reptEscF, reptMono, reptForm, reptHead, opRept
  };
})();
import { CX } from './cx.js';
import { Expr } from './parse.js';
import { Derivs } from './derivs.js';
import { NewtRay } from './newtray.js';
import { ZoomPane } from './zoompane.js';
import { NatPaths } from './natpaths.js';
export { InvOps };
