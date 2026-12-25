// @ts-check
'use strict';
// GLSL text of the inverse pass's polynomial roots, in two families.
// The closed forms: the ops whose members over w are the roots of a polynomial of degree at most 4 in closed form, JOUK,
// QUAD, RAT2, RAT3 and RAT4 (InvOps' opJouk, opQuad, opRat2, opRatN by closedRoots): their functions (closedFns) and uInv
// values (closedValues), and the solvers they call: ixQuad, the stable quadratic of QUAD and RAT2 (put into a program that
// has an op of QUAD_N), and ixRoots, RAT3's and RAT4's (one that has an op of RAT_N).
// Aberth's iteration (InvOps.newtAberth's, in float32): the sweeps that the polynomial NEWT op (GLChain's newtPolyFns) and
// the rational ops RAT5 ... RAT<NEWT_RAT_MAX> (InvOps.opRatN by aberthRoots) share, and those ops' functions; the
// polynomial NEWT op's uInv values (newtPolyValues).
// And a series-reversion table's REV op (InvOps.opRev), whose GLSL and values are GLSLRev's, and revTables, the tables of a
// program's REV ops. GLChain takes these names in its inverse section, and KEEP_FNS, a power's or an exponential's
// argument kept where float32 loses it in a colour evaluation, in GLChain.LIB (#3341, #3367). Inverse is read only inside the functions, when
// GLChain builds a program: a page may load this module without inverse.js.
const GLSLRoots = (() => {
  // an Aberth sweep has converged when its step is within NEWT_STEP_TOL (1 + |z|) (also the Newton walks' stop)
  const NEWT_STEP_TOL = '1e-5';
  // Aberth's iteration in GLSL for an op whose polynomial's coefficients a_0 ... a_D (low first, w taken off) are
  // ${P}_a(k, w): _ev, a(u) and its derivative (Horner) at degree de; _start, de points on the circle of Fujiwara's
  // bound; _aberth, Aberth's sweeps over z, at most its, until every step is within NEWT_STEP_TOL (1 + |z_i|)
  // (InvOps.newtAberth's iteration in float32, whose rounding the tolerance allows). The polynomial NEWT op's and
  // RAT<n>'s for n >= 5: evFns is _ev and sweepFns _start and _aberth, apart so that the polynomial NEWT op puts its
  // Newton walks (GLChain's newtCoreFns, which call _ev) between them
  function aberthFns(P, D) {
    return evFns(P, D) + sweepFns(P, D);
  }
  function evFns(P, D) {
    return `void ${P}_ev(vec2 u, vec2 w, int de, out vec2 q, out vec2 dq) {
  q = vec2(0.0); dq = vec2(0.0);
  for (int k = ${D}; k >= 0; k--) {
    if (k > de) continue;
    dq = cmul(dq, u) + q;
    q = cmul(q, u) + ${P}_a(k, w);
  }
}
`;
  }
  function sweepFns(P, D) {
    return `void ${P}_start(vec2 w, int de, out vec2 z[${D}]) {
  vec2 ad = ${P}_a(de, w);
  float R = 0.0;
  for (int k = 1; k <= ${D}; k++) {
    if (k > de) break;
    R = max(R, pow(cx_abs(cdiv(${P}_a(de - k, w), ad)) / (k == de ? 2.0 : 1.0), 1.0 / float(k)));
  }
  R = R > 0.0 ? 2.0 * R : 1.0;
  for (int i = 0; i < ${D}; i++) {
    float th = 6.283185307179586 * float(i) / float(max(de, 1)) + ${Inverse.NEWT_ABERTH_ROT};
    z[i] = R * vec2(cos(th), sin(th));
  }
}
bool ${P}_aberth(vec2 w, int de, inout vec2 z[${D}], int its) {
  bool cv[${D}];
  for (int i = 0; i < ${D}; i++) cv[i] = i >= de;
  for (int it = 0; it < its; it++) {
    bool all = true;
    for (int i = 0; i < ${D}; i++) {
      if (cv[i]) continue;
      vec2 q, dq;
      ${P}_ev(z[i], w, de, q, dq);
      if (q.x == 0.0 && q.y == 0.0) { cv[i] = true; continue; }
      vec2 N = cdiv(q, dq), s = vec2(0.0);
      for (int k = 0; k < ${D}; k++) if (k != i && k < de) s += cinv(z[i] - z[k]);
      vec2 den = vec2(1.0, 0.0) - cmul(N, s);
      vec2 st = den.x == 0.0 && den.y == 0.0 ? N : cdiv(N, den);
      if (!ixFin(st)) { cv[i] = true; continue; }
      z[i] -= st;
      if (cx_abs(st) <= ${NEWT_STEP_TOL} * (1.0 + cx_abs(z[i]))) cv[i] = true;
      else all = false;
    }
    if (all) return true;
  }
  return false;
}
`;
  }
  // GLSL of an op's D roots in their order (InvOps' ROOT_ORDER): ${P}_r and ${P}_k, root i and whether it is kept, and
  // _order, which sorts them by increasing Re + ROOT_DIR Im (the kept ones first) and then keeps a root only when it is
  // apart from every earlier kept one (within dedupe (1 + |z|)). Which start point of Aberth's sweeps converges to which
  // root differs between float32 and float64 where two roots are near; this order is the CPU's. The polynomial NEWT
  // op's and RAT<n>'s for n >= 5
  function orderFns(P, D, dedupe) {
    return `vec2 ${P}_r[${D}];
bool ${P}_k[${D}];
void ${P}_order() {
  float o[${D}];
  for (int i = 0; i < ${D}; i++) {
    vec2 v = ${P}_r[i];
    bool ok = ${P}_k[i];
    float key = ok ? v.x + ${Inverse.ROOT_DIR} * v.y : 3e38;
    int m = i;
    for (int k = ${D - 1}; k > 0; k--) {
      if (k > m) continue;
      if (o[k - 1] <= key) break;
      o[k] = o[k - 1]; ${P}_r[k] = ${P}_r[k - 1]; ${P}_k[k] = ${P}_k[k - 1]; m = k - 1;
    }
    o[m] = key; ${P}_r[m] = v; ${P}_k[m] = ok;
  }
  for (int i = 1; i < ${D}; i++) {
    for (int m = 0; m < ${D}; m++) { if (m >= i) break; if (${P}_k[i] && ${P}_k[m] && cx_abs(${P}_r[i] - ${P}_r[m]) <= ${dedupe} * (1.0 + cx_abs(${P}_r[m]))) ${P}_k[i] = false; }
  }
}
`;
  }
  // GLSL of RAT<n> for n >= 5 (InvOps.opRatN by aberthRoots), op j with parameters at uInv[c ...]: P's coefficients
  // p_n ... p_0 two to a cell, then Q's from cell half. Once per w, _roots sets _A, the low-first coefficients
  // a_k = p_(n-k) - w q_(n-k) of p - w q (which _a reads, so Aberth's sweeps fetch no uniform), drops the degree where a
  // leading coefficient is what cancellation leaves, below RAT_DROP of |p_(n-k)| + |w| |q_(n-k)| (InvOps.ratPoly's drop,
  // as RAT3's and RAT4's _deg), and keeps Aberth's roots (aberthFns), each polished by up to ROOT_POLISH Newton steps on
  // p - w q, each step taken only when it lowers |p - w q| (GLChain's ixRoots polish, which says why: near a multiple
  // root a step is float32's rounding over a small derivative), the finite ones in their order (orderFns); root b's
  // derivative (p/q)' by Horner on P and Q
  function ratAberthFns(n, j, c, NOR, dedupe) {
    const P = `ix${j}`, half = Math.ceil((n + 1) / 2);
    const cell = (i, from) => `(${i} & 1) == 0 ? uInv[${c + from} + ${i} / 2].xy : uInv[${c + from} + ${i} / 2].zw`;
    return `vec2 ${P}_A[${n + 1}];
vec2 ${P}_a(int k, vec2 w) { return ${P}_A[k]; }
${aberthFns(P, n)}void ${P}_pq(vec2 u, out vec2 pu, out vec2 qu, out vec2 dp, out vec2 dq) {
  pu = vec2(0.0); qu = vec2(0.0); dp = vec2(0.0); dq = vec2(0.0);
  for (int i = 0; i <= ${n}; i++) {
    vec2 p = ${cell('i', 0)}, q = ${cell('i', half)};
    dp = cmul(dp, u) + pu; pu = cmul(pu, u) + p;
    dq = cmul(dq, u) + qu; qu = cmul(qu, u) + q;
  }
}
bool ${P}_has = false;
vec2 ${P}_w = vec2(0.0);
${orderFns(P, n, dedupe)}void ${P}_roots(vec2 w) {
  if (${P}_has && ${P}_w == w) return;
  ${P}_has = true; ${P}_w = w;
  float sz[${n + 1}];
  for (int k = 0; k <= ${n}; k++) { int i = ${n} - k; vec2 p = ${cell('i', 0)}, q = ${cell('i', half)}; ${P}_A[k] = p - cmul(w, q); sz[k] = cx_abs(p) + cx_abs(w) * cx_abs(q); }
  int de = ${n};
  for (int d = ${n}; d > 0; d--) {
    if (cx_abs(${P}_A[d]) > ${Inverse.RAT_DROP} * sz[d]) break;
    de = d - 1;
  }
  vec2 z[${n}];
  ${P}_start(w, de, z);
  ${P}_aberth(w, de, z, ${Inverse.NEWT_ABERTH_IT});
  for (int i = 0; i < ${n}; i++) {
    vec2 v = z[i];
    vec2 f, dq;
    ${P}_ev(v, w, de, f, dq);
    for (int it = 0; it < ${Inverse.ROOT_POLISH}; it++) {
      vec2 st = cdiv(f, dq), u = v - st, fv, du;
      ${P}_ev(u, w, de, fv, du);
      if (!ixFin(u) || !(cx_abs(fv) < cx_abs(f))) break;
      v = u; f = fv; dq = du;
    }
    ${P}_r[i] = v; ${P}_k[i] = i < de && ixFin(v);
  }
  ${P}_order();
}
int ${P}_nb(Lf L) { return ixFin(L.u) ? ${n} : 0; }
bool ${P}_one_b(inout Lf L, int b) {
  ${P}_roots(L.u);
  if (!${P}_k[b]) return false;
  vec2 u = ${P}_r[b], pu, qu, dp, dq;
  ${P}_pq(u, pu, qu, dp, dq);
  return ixApply(L, u, cinv(cdiv(cmul(dp, qu) - cmul(pu, dq), cmul(qu, qu))), ${NOR});
}
`;
  }
  // the roots of the RAT3 and RAT4 ops' polynomials (InvOps.cubicRoots, quarticRoots), in a program that has one: of the
  // degree n the op gives (its _deg, InvOps.ratPoly's drop), all n roots at once (ixCubic, ixQuartic): the linear
  // polynomial's, the stable quadratic's, Cardano's (one solve) or Ferrari's (its resolvent's root of largest modulus by
  // one Cardano, then a quadratic per root), each closed formula on
  // the reversed polynomial (roots 1/u) when its leading coefficient is the smaller end (InvOps.closedRoots), and every
  // root polished by up to two Newton steps on the polynomial itself (float32: the shifts and the cube root lose digits
  // that the steps win back). A step is taken only when it lowers |p(u)|: near a multiple root p'(u) is small and p(u)
  // is float32's rounding of its terms, so a step there is that rounding over p' and can throw an exact root far off,
  // where that rounding is not 0 (a GPU that fuses or reorders the products)
  const RAT_N = new Set(['RAT3', 'RAT4']), RAT_NEAR = '1e-2', F32_EPS = '5.96e-8';
  // the stable quadratic of QUAD and RAT2, in a program with an op of QUAD_N: ixQuadratic(a, b, c, r0, r1), the roots of
  // a u^2 + b u + c (a not 0), root for root InvOps' opQuad's and opRat2's: q = -(b + s) / 2, s the square root of the
  // discriminant on b's side, then r0 = q / a and r1 = c / q; false, with both 0, when q is 0, a double root at 0.
  // (ixRoots' ixQuadMonic, on the monic polynomial, is not it: dividing by a first changes the square root's branch, and
  // so which root comes first)
  const QUAD_N = new Set(['QUAD', 'RAT2']);
  const ixQuad = () => `
bool ixQuadratic(vec2 a, vec2 b, vec2 c, out vec2 r0, out vec2 r1) {
  vec2 disc = csqrtp(cmul(b, b) - 4.0 * cmul(a, c));
  if (dot(b, disc) < 0.0) disc = -disc;
  vec2 q = -0.5 * (b + disc);
  r0 = vec2(0.0); r1 = vec2(0.0);
  if (q.x == 0.0 && q.y == 0.0) return false;
  r0 = cdiv(q, a); r1 = cdiv(c, q);
  return true;
}
`;
  // ixRoots: ixQuadMonic(beta, gamma, k), root k of y^2 + beta y + gamma (stable: q, then gamma / q; 0 when q is 0);
  // ixCubic(a, b, c, d, n, r), the roots r[0 .. n - 1] of a u^3 + b u^2 + c u + d of degree n (1, 2 or 3; the rest 0):
  // the linear root, the stable quadratic's (unpolished), or Cardano's (one solve, on the reversed polynomial when
  // |a| < |d|), each polished; ixQuartic(a, b, c, d, e, n, r), those of a u^4 + ... + e of degree n (the rest 0): below
  // 4, ixCubic's of b u^3 + c u^2 + d u + e; at 4, Ferrari's on the polynomial, or on the reversed one (roots 1/u) when
  // |a| < |e|: with y = u + b4, y^4 + p y^2 + q y + r, its resolvent 8 m^3 + 8 p m^2 + (2 p^2 - 8 r) m - q^2 solved once
  // (ixFerrariM, by ixCubic) for its root m of largest modulus, then root by root (ixQuarticRoot, ixFerrari) y a root of
  // y^2 -+ s y + (p / 2 + m +- q / 2s), s = sqrt(2m), and u polished. Each quartic root keeps a function of its own, as
  // the per-root solve had it: the software renderer fuses products by the code's shape, and in this shape its frames
  // are those of the per-root solve bit for bit (ci/newt_ab.js, scenes rat3 and rat4)
  const ixRoots = () => `
// root k of y^2 + beta y + gamma (stable)
vec2 ixQuadMonic(vec2 beta, vec2 gamma, int k) {
  vec2 disc = csqrtp(cmul(beta, beta) - 4.0 * gamma);
  if (dot(beta, disc) < 0.0) disc = -disc;
  vec2 q = -0.5 * (beta + disc);
  return (q.x == 0.0 && q.y == 0.0) ? vec2(0.0) : (k == 0 ? q : cdiv(gamma, q));
}
// Cardano on a u^3 + b u^2 + c u + d (a not 0): root k = w^k S + w^-k T - b3
void ixCardano(vec2 a, vec2 b, vec2 c, vec2 d, out vec2 S, out vec2 T, out vec2 b3) {
  vec2 b1 = cdiv(b, a), c1 = cdiv(c, a);
  b3 = b1 / 3.0;
  vec2 p3 = (c1 - cmul(b1, b3)) / 3.0, hq = -0.5 * (2.0 * cmul(cmul(b3, b3), b3) - cmul(b3, c1) + cdiv(d, a));
  vec2 sq = csqrtp(cmul(hq, hq) + cmul(cmul(p3, p3), p3)), s1 = hq + sq, s2 = hq - sq, s = dot(s1, s1) >= dot(s2, s2) ? s1 : s2;
  S = vec2(0.0);
  T = vec2(0.0);
  if (s.x != 0.0 || s.y != 0.0) {
    S = cexp(clog(s, CX_PI, 0.0) / 3.0);
    T = cdiv(-p3, S);
  }
}
vec2 ixCardanoRoot(vec2 S, vec2 T, vec2 b3, int k) {
  vec2 om = k == 0 ? vec2(1.0, 0.0) : vec2(-0.5, k == 1 ? 0.8660254037844386 : -0.8660254037844386);
  return cmul(om, S) + cmul(vec2(om.x, -om.y), T) - b3;
}
vec2 ixPolish3(vec2 a, vec2 b, vec2 c, vec2 d, vec2 u) {
  vec2 f = cmul(cmul(cmul(a, u) + b, u) + c, u) + d;
  for (int it = 0; it < ${Inverse.ROOT_POLISH}; it++) {
    vec2 g = cmul(3.0 * cmul(a, u) + 2.0 * b, u) + c;
    if (g.x == 0.0 && g.y == 0.0) break;
    vec2 v = u - cdiv(f, g);
    vec2 fv = cmul(cmul(cmul(a, v) + b, v) + c, v) + d;
    if (!ixFin(v) || !(cx_abs(fv) < cx_abs(f))) break;
    u = v;
    f = fv;
  }
  return u;
}
void ixCubic(vec2 a, vec2 b, vec2 c, vec2 d, int n, out vec2 r[3]) {
  r[0] = vec2(0.0); r[1] = vec2(0.0); r[2] = vec2(0.0);
  if (n == 1) { r[0] = -cdiv(d, c); return; }
  if (n == 2) { r[0] = ixQuadMonic(cdiv(c, b), cdiv(d, b), 0); r[1] = ixQuadMonic(cdiv(c, b), cdiv(d, b), 1); return; }
  bool rev = cx_abs(a) < cx_abs(d);
  vec2 S, T, b3;
  ixCardano(rev ? d : a, rev ? c : b, rev ? b : c, rev ? a : d, S, T, b3);
  for (int k = 0; k < 3; k++) {
    vec2 u = ixCardanoRoot(S, T, b3, k);
    r[k] = ixPolish3(a, b, c, d, rev ? cinv(u) : u);
  }
}
// Ferrari's resolvent root m of largest modulus, for a u^4 + b u^3 + c u^2 + d u + e (a not 0)
vec2 ixFerrariM(vec2 a, vec2 b, vec2 c, vec2 d, vec2 e) {
  vec2 b4 = cdiv(b, a) / 4.0, c1 = cdiv(c, a), d1 = cdiv(d, a), e1 = cdiv(e, a), b42 = cmul(b4, b4);
  vec2 p = c1 - 6.0 * b42, q = d1 - 2.0 * cmul(b4, c1) + 8.0 * cmul(b42, b4), r = e1 - cmul(b4, d1) + cmul(b42, c1) - 3.0 * cmul(b42, b42);
  vec2 ra = vec2(8.0, 0.0), rb = 8.0 * p, rc = 2.0 * cmul(p, p) - 8.0 * r, rd = -cmul(q, q);
  vec2 m = vec2(0.0), x[3];
  ixCubic(ra, rb, rc, rd, 3, x);
  for (int j = 0; j < 3; j++) if (dot(x[j], x[j]) > dot(m, m)) m = x[j];
  return m;
}
// Ferrari on a u^4 + b u^3 + c u^2 + d u + e (a not 0), root k, given its resolvent root m (ixFerrariM)
vec2 ixFerrari(vec2 a, vec2 b, vec2 c, vec2 d, vec2 e, vec2 m, int k) {
  vec2 b4 = cdiv(b, a) / 4.0, c1 = cdiv(c, a), d1 = cdiv(d, a), e1 = cdiv(e, a), b42 = cmul(b4, b4);
  vec2 p = c1 - 6.0 * b42, q = d1 - 2.0 * cmul(b4, c1) + 8.0 * cmul(b42, b4);
  vec2 s = csqrtp(2.0 * m), h = 0.5 * p + m, qs = (s.x == 0.0 && s.y == 0.0) ? vec2(0.0) : cdiv(q, 2.0 * s);
  vec2 y = k < 2 ? ixQuadMonic(-s, h + qs, k) : ixQuadMonic(s, h - qs, k - 2);
  return y - b4;
}
// root k of a u^4 + ... + e (a not 0) by Ferrari, on the reversed polynomial when rev, given its resolvent root m, polished
vec2 ixQuarticRoot(vec2 a, vec2 b, vec2 c, vec2 d, vec2 e, bool rev, vec2 m, int k) {
  vec2 u = rev ? cinv(ixFerrari(e, d, c, b, a, m, k)) : ixFerrari(a, b, c, d, e, m, k);
  vec2 f = cmul(cmul(cmul(cmul(a, u) + b, u) + c, u) + d, u) + e;
  for (int it = 0; it < ${Inverse.ROOT_POLISH}; it++) {
    vec2 g = cmul(cmul(4.0 * cmul(a, u) + 3.0 * b, u) + 2.0 * c, u) + d;
    if (g.x == 0.0 && g.y == 0.0) break;
    vec2 v = u - cdiv(f, g);
    vec2 fv = cmul(cmul(cmul(cmul(a, v) + b, v) + c, v) + d, v) + e;
    if (!ixFin(v) || !(cx_abs(fv) < cx_abs(f))) break;
    u = v;
    f = fv;
  }
  return u;
}
void ixQuartic(vec2 a, vec2 b, vec2 c, vec2 d, vec2 e, int n, out vec2 r[4]) {
  r[3] = vec2(0.0);
  if (n < 4) { vec2 x[3]; ixCubic(b, c, d, e, n, x); r[0] = x[0]; r[1] = x[1]; r[2] = x[2]; return; }
  bool rev = cx_abs(a) < cx_abs(e);
  vec2 m = rev ? ixFerrariM(e, d, c, b, a) : ixFerrariM(a, b, c, d, e);
  for (int k = 0; k < 4; k++) r[k] = ixQuarticRoot(a, b, c, d, e, rev, m, k);
}
`;
  // a polynomial zoom glide's closed form (InvOps.zoomClosed: its op o.op holds zc) has two cells more after its own, from
  // cell k: (y0, Ry, rN), (p); inside |w − y0| < Ry its _one_b keeps only the root u with |u − p| < rN (Ry −1: none)
  const zcCells = (o) => (o.op && o.op.p && 'zc' in o.op.p ? 2 : 0);
  const zcTest = (o, U, k) => (zcCells(o) ? `  vec4 zc = ${U(k)};
  if (zc.z > 0.0 && length(L.u - zc.xy) < zc.z && !(length(u - ${U(k + 1)}.xy) < zc.w)) return false;
` : '');
  // their values (op p: an op's parameters) from cell c
  function zcValues(p, put, c) {
    if (!p || !('zc' in p)) return;
    const z = p.zc;
    if (z) { put(c, z.y0.re, z.y0.im, z.Ry, z.rN); put(c + 1, z.p.re, z.p.im, 0, 0); } else { put(c, 0, 0, -1, 0); put(c + 1, 0, 0, 0, 0); }
  }
  // GLSL of the functions of a closed-form op o (JOUK, QUAD, RAT2, RAT3 or RAT4), prefix P: ${P}_nb(L), the number of
  // members over L.u, and ${P}_one_b(L, b), which applies member b; U(i): the GLSL of the op's i-th uInv cell; NOR:
  // ixApply's arguments after the derivative for a member with no level (GLChain's invOpFns)
  function closedFns(o, P, U, NOR) {
    switch (o.kind) {
      // (f⁻¹ by a series-reversion table in two textures, InvOps.opRev: GLSLRev's)
      case 'REV': return GLSLRev.fns(P, U, NOR, Inverse.REV_MEMBERS);
      case 'BLEND': return GLSLRev.blendFns(P, U);
      case 'JOUK': return `int ${P}_nb(Lf L) { return ixFin(L.u) ? 2 : 0; }
bool ${P}_one_b(inout Lf L, int b) {
  vec2 w = L.u;
  vec2 e = w + cmul(csqrtp(w - vec2(1.0, 0.0)), csqrtp(w + vec2(1.0, 0.0)));
  vec2 u = b == 0 ? e : cinv(e), u2 = cmul(u, u);
  return ixApply(L, u, cdiv(2.0 * u2, u2 - vec2(1.0, 0.0)), ${NOR});
}
`;
      case 'QUAD': return `int ${P}_nb(Lf L) { return ixFin(L.u) ? 2 : 0; }
bool ${P}_one_b(inout Lf L, int b) {
  vec4 P0 = ${U(0)};
  vec2 a = P0.xy, bb = P0.zw, cc = ${U(1)}.xy - L.u;
  vec2 r0, r1;
  ixQuadratic(a, bb, cc, r0, r1);
  vec2 u = b == 0 ? r0 : r1;
${zcTest(o, U, 2)}  return ixApply(L, u, cinv(2.0 * cmul(a, u) + bb), ${NOR});
}
`;
      case 'RAT2': return `int ${P}_roots(vec2 w, out vec2 r0, out vec2 r1) {
  vec4 S0 = ${U(0)}, S1 = ${U(1)}, S2 = ${U(2)};
  vec2 A = S0.xy - cmul(w, S1.zw), B = S0.zw - cmul(w, S2.xy), Cc = S1.xy - cmul(w, S2.zw);
  r0 = vec2(0.0); r1 = vec2(0.0);
  if (cx_abs(A) <= ${Inverse.RAT_DROP} * (cx_abs(B) + cx_abs(Cc))) { if (cx_abs(B) > 0.0) { r0 = -cdiv(Cc, B); return 1; } return 0; }
  return ixQuadratic(A, B, Cc, r0, r1) ? 2 : 1;
}
int ${P}_nb(Lf L) { if (!ixFin(L.u)) return 0; vec2 a, b; return ${P}_roots(L.u, a, b); }
bool ${P}_one_b(inout Lf L, int b) {
  vec2 r0, r1;
  ${P}_roots(L.u, r0, r1);
  vec2 u = b == 0 ? r0 : r1;
  vec4 S0 = ${U(0)}, S1 = ${U(1)}, S2 = ${U(2)};
  vec2 pu = cmul(cmul(S0.xy, u) + S0.zw, u) + S1.xy, qu = cmul(cmul(S1.zw, u) + S2.xy, u) + S2.zw;
  vec2 dp = 2.0 * cmul(S0.xy, u) + S0.zw, dq = 2.0 * cmul(S1.zw, u) + S2.xy;
  return ixApply(L, u, cinv(cdiv(cmul(dp, qu) - cmul(pu, dq), cmul(qu, qu))), ${NOR});
}
`;
      // p(u) - w q(u) = 0 of degree n = 3 or 4 (InvOps.ratPoly, cubicRoots, quarticRoots): its degree _deg (a leading
      // coefficient dropped when it cancels, at most RAT_DROP of |p_k| + |w| |q_k|), its roots by ixRoots, solved once per w
      // into _r (_roots: the members over one w, and the check below, read them there). A root b > 0 near a
      // multiple root (|p'q - pq'| (1 + |u|) below RAT_NEAR of |q(u)| times the terms' size T of p - w q) is dropped when an
      // earlier root lies within _split's radius of it: the distance float32 rounding of the terms (F32_EPS T) can open
      // between the copies of a k-fold root, the least (F32_EPS T / |t_k|)^(1/k) over the Taylor coefficients t_k of p - w q
      // at u, k >= 2. So a multiple root is one member, as InvOps.rootMembers lists it, and roots further apart than float32
      // can resolve stay apart. Cells: P's coefficients, two to a cell, then Q's from the next
      case 'RAT3': case 'RAT4': {
        const n = o.kind === 'RAT3' ? 3 : 4, half = Math.ceil((n + 1) / 2), co = (k, from) => `${U(from + (k >> 1))}.${k & 1 ? 'zw' : 'xy'}`;
        const cf = (k) => `${co(k, 0)} - cmul(w, ${co(k, half)})`, A = [...Array(n + 1).keys()].map(cf).join(', ');
        const l1 = (v) => `dot(abs(${v}), vec2(1.0))`;
        const ab = (from) => [...Array(n + 1).keys()].reduce((acc, k) => (k ? `(${acc}) * au + ${l1(co(k, from))}` : l1(co(0, from))), '');
        const ev = (from) => [...Array(n + 1).keys()].reduce((acc, k) => (k ? `cmul(${acc}, u) + ${co(k, from)}` : co(0, from)), '');
        const dv = (from) => [...Array(n).keys()].reduce((acc, k) => (k ? `cmul(${acc}, u) + ${n - k}.0 * ${co(k, from)}` : `${n}.0 * ${co(0, from)}`), '');
        const binom = (m, k) => [...Array(k).keys()].reduce((acc, i) => (acc * (m - i)) / (i + 1), 1);
        const taylor = (k) => [...Array(n - k + 1).keys()].reduce((acc, j) => (j ? `cmul(${acc}, u) + ${binom(n - j, k)}.0 * a${j}` : `${binom(n, k)}.0 * a0`), '');
        const split = [...Array(n - 1).keys()].map((i) => `  r = min(r, pow(e / max(cx_abs(${taylor(i + 2)}), 1e-30), 1.0 / ${i + 2}.0));\n`).join('');
        const F = n === 3 ? 'ixCubic' : 'ixQuartic', deg = [...Array(n).keys()].map((k) => `  if (cx_abs(${cf(k)}) > ${Inverse.RAT_DROP} * (cx_abs(${co(k, 0)}) + aw * cx_abs(${co(k, half)}))) return ${n - k};\n`).join('');
        return `int ${P}_deg(vec2 w) {
  float aw = cx_abs(w);
${deg}  return 0;
}
int ${P}_nb(Lf L) { return ixFin(L.u) ? ${P}_deg(L.u) : 0; }
vec2 ${P}_r[${n}];
bool ${P}_has = false;
vec2 ${P}_w = vec2(0.0);
void ${P}_roots(vec2 w) {
  if (${P}_has && ${P}_w == w) return;
  ${P}_has = true; ${P}_w = w;
  ${F}(${A}, ${P}_deg(w), ${P}_r);
}
float ${P}_split(vec2 w, vec2 u, float T) {
  vec2 ${[...Array(n + 1).keys()].map((k) => `a${k} = ${cf(k)}`).join(', ')};
  float e = ${F32_EPS} * T, r = 1e30;
${split}  return r;
}
bool ${P}_one_b(inout Lf L, int b) {
  vec2 w = L.u;
  ${P}_roots(w);
  vec2 u = ${P}_r[b];
  vec2 pu = ${ev(0)}, qu = ${ev(half)};
  vec2 dp = ${dv(0)}, dq = ${dv(half)};
  vec2 g = cmul(dp, qu) - cmul(pu, dq);
  if (b > 0) {
    float au = ${l1('u')}, T = ${ab(0)} + ${l1('w')} * (${ab(half)});
    if (${l1('g')} * (1.0 + au) <= ${RAT_NEAR} * T * ${l1('qu')}) {
      float r = ${P}_split(w, u, T);
      for (int c = 0; c < ${n - 1}; c++) if (c < b && cx_abs(u - ${P}_r[c]) <= r) return false;
    }
  }
${zcTest(o, U, 2 * half)}  return ixApply(L, u, cinv(cdiv(g, cmul(qu, qu))), ${NOR});
}
`;
      }
    }
    throw new Error('GLSLRoots: no closed form for op ' + o.kind);
  }
  // the uInv values of a closed-form op o with cells (QUAD, RAT2; its parameters o.p) from cell c, put(cell, x, y, z, w) for
  // each: the layout closedFns reads (GLChain's IX_SLOTS holds each op's number of cells, and its invOpValues RAT3's and
  // RAT4's, which they share with RAT5 ... RAT<NEWT_RAT_MAX>)
  function closedValues(o, put, c) {
    const p = o.p || {};
    const z = (v) => v || CX.C(0, 0);
    switch (o.kind) {
      case 'REV': GLSLRev.values(p.tab, put, c); break;
      case 'BLEND': GLSLRev.blendValues(p, put, c); break;
      case 'QUAD': put(c, p.a.re, p.a.im, p.b.re, p.b.im); put(c + 1, p.c.re, p.c.im, 0, 0); break;
      case 'RAT2': {
        const [P0, P1, P2] = p.P.map(z), [Q0, Q1, Q2] = p.Q.map(z);
        put(c, P0.re, P0.im, P1.re, P1.im); put(c + 1, P2.re, P2.im, Q0.re, Q0.im); put(c + 2, Q1.re, Q1.im, Q2.re, Q2.im);
        break;
      }
    }
  }
  // the series-reversion tables of an inverse program's REV ops (GLChain.buildInverse's op records), each once
  const revTables = (ops) => [...new Set(ops.filter((o) => o.kind === 'REV').map((o) => o.op.p.tab))];
  // the uInv values of a polynomial NEWT op (InvOps.opNewt with deg; its parameters p): (t, de) at cell c, its
  // coefficients a_0 ... a_deg two to a cell from cell a, and its zoom certificate (p, Rw, Rz) at cell z, Rw -1 where it
  // has none: the layout glsl.js's newtPolyFns reads (its cells: GLChain's ixSlots and newtCertCell)
  function newtPolyValues(p, put, c, a, z) {
    put(c, p.t, p.de, 0, 0);
    for (let k = 0; k <= p.deg; k += 2) {
      const u = p.a[k], v = k + 1 <= p.deg ? p.a[k + 1] : CX.C(0, 0);
      put(a + k / 2, u.re, u.im, v.re, v.im);
    }
    if (p.cert) put(z, p.cert.p.re, p.cert.p.im, p.cert.Rw, p.cert.Rz);
    else put(z, 0, 0, -1, 0);
  }
  // A value kept in a colour evaluation (CX_KEEP defined: the fragment stage of a program that draws dcolor of the
  // chain, colourFs in src/gl): where a power or an exponential lies below CX_KEEP_BAND (1e-33), or has no finite
  // value, the value of its exact log-modulus L and argument t (cx_keepat), not the float32 product. A product's
  // argument is quantized well above where it underflows: its components flush at the least normal, 1.2e-38, so its
  // error is about 1.2e-38 / |w|, under 3e-7 rad above 1e-33 and 0.1 at 1e-37 (#3367). The stand-in's modulus is exp(L)
  // down to e^CX_KEEP_LN_FLOOR, 1e-35 (below it its own components would flush: there its argument is within 1.2e-38 /
  // 1e-35 = 1.2e-3 rad), and 2.9e38 past float32's top (cx_keepat takes L between CX_KEEP_LN_FLOOR and
  // CX_KEEP_LN_TOP, ln 2.9e38: a product that is not finite has an exact L past it), where 2.9e38 cos t never
  // flushes. So across the band the argument and ln |w| are continuous, and dcolor draws the exact value's colour down
  // to the floor, flat in modulus
  // below it. Elsewhere the value itself: a place, a height or a later step's value keeps 0 or infinity, which its
  // non-finite tests drop.
  // - cx_keepout(w, z): w below the band or not finite, from a finite, nonzero base z (written in the subset
  //   test/t_keeparg.js runs as JavaScript); tested on w before L and t are formed, so the common path forms neither;
  // - cx_keeparg(w, z, s, t): w = z^s, a real power, its argument t; cx_keepargn(w, z, n): w = z^n, n an integer
  //   (|n| <= 4096: n arg z within about 1e-3 rad of the exact argument). Their ln |z| and arg z are cx_keepln and
  //   cx_keepth, for the finite, nonzero z that cx_keepout has passed (cx_abs and carg also take the zeros, the
  //   infinities and the ranges it excludes, which a kept power site would carry in every copy of the chain);
  // - cx_keepexp(z): e^z where Re z < CX_EXP_LOW, ln 1e-33 (cexp; Γ and a complex power follow), modulus e^{Re z},
  //   argument Im z (0 at Re z = -infinity, e^z itself). cexp returns CX_EXP_UNDER there: cx_keepexp(z) under CX_KEEP;
  //   without it 0 below -104, where e^{Re z} is under float32's resolution, so that without CX_KEEP cexp
  //   preprocesses to the text of an exponential with no kept argument;
  // - cx_exp0(z): e^z as cexp without CX_KEEP, for a series' terms (ζ, ζ′, a Dirichlet series): a stand-in raises a
  //   term under the floor to 1e-35, by an unbounded factor, and a sum of stand-ins under the floor weighs them
  //   alike, where ζ′ past Re s 110 would be about N unit vectors. A sum the formula writes (e^z + e^{2z}) keeps that
  //   limit: its terms are cexp's (#3347). cx_exp0 repeats cexp's body rather than cexp calling it, so that cexp's
  //   text in every program without CX_KEEP stays as it is (no call added). ζ′ (cx_zetaEMd), whose leading term is
  //   ln 2 2^-s, sums 2^σ ζ′ at σ = Re s >= 0 only (cx_zetad takes Re s < 0 from 1 - s, by the functional equation),
  //   where every term (k / 2)^-σ ln k is at most ln k and the sum about ln 2, and takes it back by cexp(-σ ln 2)
  //   (CX_LN2): one exponential, which a colour program keeps, so that ζ′'s argument holds past where ln 2 2^-s
  //   flushes in float32, σ about 125 (#3403)
  // - CX_KEEP_DYN (defined with CX_KEEP, by the inverse program's carried-colour variants): the kept functions act
  //   only while cxKeepOn is set, which ixCarryColKept sets around the colour stage's chain evaluation (ixCarryCol),
  //   and nowhere else. The walk evaluates the chain through the same cexp and powers with it off: its Newton steps,
  //   preimages and stops keep 0 and infinity
  // KEEP_LN: ln of the floor, of the band, of the top of dcolor's fade of the modulus saw toward the floor (dcolorAt's
  // kf and Landscape's modulus line take FLOOR and FADE from here) and of the stand-in's ceiling, 2.9e38, as GLSL
  // literals
  const KEEP_LN = { FLOOR: '-80.590478', BAND: '-75.985308', FADE: '-71.380138', TOP: '88.562944' };
  // cx_sc(x) -> (sin x, cos x) for the stand-in of a kept value (cx_keepat): one call, where cx_sin and cx_cos would be
  // two, each a copy of GLChain's cx_sincos on its accurate trig in every copy of the chain. The x is finite there.
  // KEEP_SC_ACCURATE takes its place in GLChain.LIB_ACCURATE
  const KEEP_SC = 'vec2 cx_sc(float x) { return vec2(sin(x), cos(x)); }\n';
  const KEEP_SC_ACCURATE = 'vec2 cx_sc(float x) { return abs(x) <= 1e5 ? cx_sincos(x) : vec2(sin(x), cos(x)); }\n';
  const KEEP_FNS = `#ifdef CX_KEEP
#define CX_KEEP_BAND 1e-33
#define CX_KEEP_LN_FLOOR ${KEEP_LN.FLOOR}
#define CX_KEEP_LN_TOP ${KEEP_LN.TOP}
#define CX_EXP_LOW ${KEEP_LN.BAND}
#define CX_EXP_UNDER cx_keepexp(z)
#define CX_KEEP_IF
bool cx_keepout(vec2 w, vec2 z) {
  return !(z.x == 0.0 && z.y == 0.0) && abs(z.x) < 3.4e38 && abs(z.y) < 3.4e38
    && (max(abs(w.x), abs(w.y)) < CX_KEEP_BAND || !(abs(w.x) < 3e38 && abs(w.y) < 3e38));
}
${KEEP_SC}vec2 cx_keepat(vec2 w, float L, float t) {
  return exp(clamp(L, CX_KEEP_LN_FLOOR, CX_KEEP_LN_TOP)) * cx_sc(t).yx;
}
vec2 cx_keepexp(vec2 z) {
  if (z.x > -3.4e38 && abs(z.y) < 3.4e38) return cx_keepat(vec2(0.0), z.x, z.y);
  return vec2(0.0);
}
float cx_keepln(vec2 z) {
  float a = max(max(abs(z.x), abs(z.y)), 1e-37), x = z.x / a, y = z.y / a;
  return log(a) + 0.5 * log(x * x + y * y);
}
float cx_keepth(vec2 z) {
  return z.y == 0.0 ? (z.x < 0.0 ? CX_PI : 0.0) : z.x == 0.0 ? (z.y > 0.0 ? CX_HALF_PI : -CX_HALF_PI) : atan(z.y, z.x);
}
#else
#define CX_EXP_LOW -104.0
#define CX_EXP_UNDER vec2(0.0)
#endif
const float CX_LN2 = 0.6931471805599453;
#ifdef CX_KEEP_DYN
bool cxKeepOn = false;
#undef CX_EXP_LOW
#undef CX_EXP_UNDER
#undef CX_KEEP_IF
#define CX_EXP_LOW (cxKeepOn ? ${KEEP_LN.BAND} : -104.0)
#define CX_EXP_UNDER (cxKeepOn ? cx_keepexp(z) : vec2(0.0))
#define CX_KEEP_IF cxKeepOn &&
#endif
vec2 cx_exp0(vec2 z) {
  if (z.x < -104.0 && !cx_isnan(z.y)) return vec2(0.0);
  float e = exp(z.x);
  if (z.y == 0.0) return vec2(e, 0.0);
  return vec2(e * cx_cos(z.y), e * cx_sin(z.y));
}
vec2 cx_keeparg(vec2 w, vec2 z, float s, float t) {
#ifdef CX_KEEP
  if (CX_KEEP_IF cx_keepout(w, z)) return cx_keepat(w, s * cx_keepln(z), t);
#endif
  return w;
}
vec2 cx_keepargn(vec2 w, vec2 z, float n) {
#ifdef CX_KEEP
  if (CX_KEEP_IF cx_keepout(w, z)) return cx_keepat(w, n * cx_keepln(z), n * cx_keepth(z));
#endif
  return w;
}
`;
  return { NEWT_STEP_TOL, KEEP_LN, KEEP_FNS, KEEP_SC, KEEP_SC_ACCURATE, aberthFns, evFns, sweepFns, orderFns, ratAberthFns, RAT_N, QUAD_N, ixRoots, ixQuad, closedFns, closedValues, revTables, newtPolyValues, zcCells, zcValues };
})();
import { CX } from './cx.js';
import { Inverse } from './inverse.js';
import { GLSLRev } from './glslrev.js';
export { GLSLRoots };
