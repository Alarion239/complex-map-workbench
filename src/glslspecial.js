// @ts-check
'use strict';
// glsl`…`: a template of GLSL source (#2037). At run time it is the template as written, its strings joined with the
// values between them as an untagged template joins them; the tag marks its text as GLSL for the published build, whose
// strip (tools/strip_js.js) drops each line's `//` comment and indentation (GLSL has no strings: each `//` starts a
// comment), keeping each line, so a shader's compile errors keep their line numbers. This module loads before src/glsl.js,
// and src/glsl.js and src/gl/ take it from here
const glsl = (s, ...v) => {
  let t = s[0];
  for (let i = 0; i < v.length; i++) t += `${v[i]}${s[i + 1]}`;
  return t;
};
// GLSL's special functions (GLChain's specialLib, #4): Γ, ψ, ζ and ζ′, w^e of an integer e, n! and the binomial, each
// put in front of a program's source only when the source calls it (or a part that needs it).
//   specialLib(src) -> the parts src calls and those they need, in order (GLChain puts them in front of src)
//   ZETA_LN_K_COUNT -> the entries of ζ's table of ln k (uLogK; the host fills it, logK in src/gl/04-programs-resources.js)
const GLSLSpecial = (() => {
  // ---- [issue #4] Γ, ψ, ζ and ζ′ in float32, after CX.lgamma, CX.digamma, CX.zeta, CX.zetaDeriv: put in front of a
  // chain's (or a region formula's) source only when it calls them, so no other program compiles them (specialLib)
  // sin(πz) and sin(πs/2) with the real part reduced first (float32 keeps the phase). cx_pimod: π(z − n), n the integer
  // nearest Re z (z − n is exact near n, so a small offset from a pole of Γ or a zero of ζ keeps its bits); for sine, times
  // (−1)^n (cx_parity(n)), so that its sine is sin(πz) (without, its tangent is tan(πz)). cx_halfpimod: cx_pimod(s/2), (−1)^n in sg
  const GAMMA_LIB = glsl`
float cx_parity(float n) {
  return fract(0.5 * n) != 0.0 ? -1.0 : 1.0;
}
vec2 cx_pimod(vec2 z, bool sine) {
  float n = floor(z.x + 0.5);
  return CX_PI * vec2(z.x - n, z.y) * (sine ? cx_parity(n) : 1.0);
}
vec2 cx_halfpimod(vec2 s, out float sg) {
  sg = cx_parity(floor(0.5 * s.x + 0.5));
  return cx_pimod(0.5 * s, false);
}
// log sin w, some branch, without overflow for large |Im w|
vec2 cx_logsin(vec2 w) {
  if (abs(w.y) <= 10.0) return clog(csin(w), CX_PI, 0.0);
  float s = w.y > 0.0 ? 1.0 : -1.0;
  vec2 q = cexp(vec2(-2.0 * s * w.y, 2.0 * s * w.x));
  return vec2(s * w.y, -s * w.x) + clog(vec2(1.0, 0.0) - q, CX_PI, 0.0) + vec2(-0.6931471805599453, s * CX_HALF_PI);
}
// Γ(z) = S e^M for Re z >= 1/2 (Lanczos, n = 5, g = 2.828125: tools/lanczos_coeffs.py, test/fixtures/lanczos6.json; these
// float32 literals within 2.97e-8 of Γ on Re z = 1/2), S = √(2π) (c0 + Σ c_k / (z + k − 1)), M = (z − 1/2)(log t − 1) − g, t = z + g − 1/2
const float CX_LANCZOS[6] = float[6](1.0, 6.244606, -2.3044362, 0.016904807, 4.957065e-4, -9.1801485e-5);
vec2 cx_lanczos(vec2 z, out vec2 M) {
  vec2 t = z + vec2(2.328125, 0.0), S = vec2(CX_LANCZOS[0], 0.0);
  M = cmul(z - vec2(0.5, 0.0), clog(t, CX_PI, 0.0) - vec2(1.0, 0.0)) - vec2(2.828125, 0.0);
  for (int k = 1; k < 6; k++) {
    vec2 d = vec2(z.x + float(k - 1), -z.y);
    S += CX_LANCZOS[k] / dot(d, d) * d;
  }
  return S * 2.5066282746310002;
}
vec2 cx_lgamma1(vec2 z) {
  vec2 M, S = cx_lanczos(z, M);
  return M + clog(S, CX_PI, 0.0);
}
// log Γ(z), by log π − log sin(πz) − log Γ(1 − z) for Re z < 1/2 (a pole: Re = +inf). With prod, where |M.x| <= 64 and,
// for Re z < 1/2, |Im πz| <= 10 and |π(z − n)| >= 1e-15 (cx_pimod's n): Γ in G (S e^M, π e^−M / (sin(πz) S): 1.8e-32 to
// 2e28, so never a keep stand-in, subnormal or overflow), else NaN in G. cx_gamma: G, or exp(log Γ) (past float32:
// cx_isinf). (#72) One call of cx_lanczos, its argument chosen first: FXC (Direct3D 11) inlines every call, and the
// Lanczos body was there twice
vec2 cx_lgammap(vec2 z, bool prod, out vec2 G) {
  bool refl = z.x < 0.5;
  if (refl && z.y == 0.0 && z.x == floor(z.x)) return vec2(cx_inf(), 0.0);
  vec2 M, S = cx_lanczos(refl ? vec2(1.0, 0.0) - z : z, M), w = cx_pimod(z, true);
  if (prod && abs(M.x) <= 64.0 && (!refl || abs(w.y) <= 10.0 && dot(w, w) > 1e-30)) {
    G = refl ? CX_PI * cdiv(cexp(-M), cmul(csin(w), S)) : cmul(S, cexp(M));
    return M;
  }
  G = vec2(cx_nan());
  M += clog(S, CX_PI, 0.0);
  return refl ? vec2(1.1447298858494002, 0.0) - cx_logsin(w) - M : M;
}
vec2 cx_lgamma(vec2 z) {
  vec2 G;
  return cx_lgammap(z, false, G);
}
vec2 cx_gamma(vec2 z) {
  if (!cfin(z)) return vec2(cx_nan());
  vec2 G, L = cx_lgammap(z, true, G);
  return L.x > 88.7 ? vec2(cx_inf()) : !cx_isnan(G.x) ? G : cexp(L);
}
// ψ(z): the reflection ψ(1 − z) − π cot(πz), the recurrence up to |z| >= 10, the asymptotic series
vec2 cx_digamma(vec2 z) {
  if (!cfin(z)) return vec2(cx_nan());
  vec2 acc = vec2(0.0);
  if (z.x < 0.5) {
    if (z.y == 0.0 && z.x == floor(z.x)) return vec2(cx_inf());
    acc = -CX_PI * cinv(ctan(cx_pimod(z, false)));
    z = vec2(1.0, 0.0) - z;
  }
  for (int i = 0; i < max(12, uNoUnroll); i++) { if (cx_abs(z) >= 10.0) break; acc -= cinv(z); z += vec2(1.0, 0.0); }
  vec2 w2 = cinv(cmul(z, z));
  vec2 ser = cmul(w2, vec2(1.0 / 12.0, 0.0) + cmul(w2, vec2(-1.0 / 120.0, 0.0) + cmul(w2, vec2(1.0 / 252.0, 0.0) + cmul(w2, vec2(-1.0 / 240.0, 0.0)))));
  return acc + clog(z, CX_PI, 0.0) - 0.5 * cinv(z) - ser;
}
`;
  // The entries of ZETA_LIB's table of ln k (k < ZETA_LN_K_COUNT, four to a uniform row; the host fills it, logK in src/gl/04-programs-resources.js)
  const ZETA_LN_K_COUNT = 132;
  // ζ, ζ′ (they need Γ's part: log sin, Lanczos, ψ)
  const ZETA_LIB = glsl`
// ζ on the GPU up to |Im s| = CX_ZETA_TMAX (beyond: NaN, a blank, never a wrong value; the CPU goes further)
const float CX_ZETA_TMAX = 120.0;
// ln k for k < ${ZETA_LN_K_COUNT}, four to a row: the host fills it once with the GPU's own log (logK, src/gl/04-programs-resources.js), so a term
// reads what log(float(k)) gives, not a log of its own. Entry 0 (unused by the sums) is 1 once the host has filled it; a program
// whose host did not (a test page's) holds zeros there and takes the log itself
uniform highp vec4 uLogK[${ZETA_LN_K_COUNT / 4}];
float cx_lnk(int k, bool tab) {
  if (tab && k < ${ZETA_LN_K_COUNT}) return uLogK[k >> 2][k & 3];
  return log(float(k));
}
const float CX_EMC[6] = float[6](0.08333333333333333, -0.001388888888888889, 0.0000330687830687831, -8.267195767195768e-7, 2.08767569878681e-8, -5.284190138687493e-10);
// Euler–Maclaurin, N = |Im s| + 10, six Bernoulli terms; P_j N^{1-2j} kept as one factor Q (no overflow). Re s >= 0
vec2 cx_zetaEM(vec2 s) {
  if (s.x == 1.0 && s.y == 0.0) return vec2(cx_inf());
  int N = int(ceil(abs(s.y))) + 10;
  vec2 sum = vec2(0.0);
  bool tab = uLogK[0].x != 0.0;
  for (int k = 1; k < max(200, uNoUnroll); k++) { if (k >= N) break; sum += cx_exp0(-s * cx_lnk(k, tab)); }
  float fN = float(N), lnN = log(fN);
  vec2 Nms = cx_exp0(-s * lnN);
  sum += 0.5 * Nms + cdiv(Nms * fN, s - vec2(1.0, 0.0));
  vec2 Q = s / fN, bt = CX_EMC[0] * Q;
  for (int j = 1; j < 6; j++) {
    Q = cmul(Q, cmul(s + vec2(float(2 * j - 1), 0.0), s + vec2(float(2 * j), 0.0))) / (fN * fN);
    bt += CX_EMC[j] * Q;
  }
  return sum + cmul(bt, Nms);
}
// ζ′ by the same sum differentiated term by term (Q as above, R = P′_j N^{1-2j}), summed as 2^σ ζ′, σ ≥ 0 (KEEP_FNS)
vec2 cx_zetaEMd(vec2 s) {
  if (s.x == 1.0 && s.y == 0.0) return vec2(cx_inf());
  int N = int(ceil(abs(s.y))) + 10;
  vec2 sum = vec2(0.0);
  bool tab = uLogK[0].x != 0.0;
  for (int k = 2; k < max(200, uNoUnroll); k++) { if (k >= N) break; float lk = cx_lnk(k, tab); sum -= cx_exp0(vec2(-s.x * (lk - CX_LN2), -s.y * lk)) * lk; }
  float fN = float(N), lnN = log(fN);
  vec2 Nms = cx_exp0(vec2(-s.x * (lnN - CX_LN2), -s.y * lnN)), r = cinv(s - vec2(1.0, 0.0));
  sum -= 0.5 * lnN * Nms + cmul(Nms * fN, r * lnN + cmul(r, r));
  vec2 Q = s / fN, R = vec2(1.0 / fN, 0.0), bt = CX_EMC[0] * (R - lnN * Q);
  for (int j = 1; j < 6; j++) {
    vec2 q = cmul(s + vec2(float(2 * j - 1), 0.0), s + vec2(float(2 * j), 0.0)), qd = 2.0 * s + vec2(float(4 * j - 1), 0.0);
    R = (cmul(R, q) + cmul(Q, qd)) / (fN * fN);
    Q = cmul(Q, q) / (fN * fN);
    bt += CX_EMC[j] * (R - lnN * Q);
  }
  return cmul(sum + cmul(bt, Nms), cexp(vec2(-s.x * CX_LN2, 0.0)));
}
// ζ(s): Euler–Maclaurin for Re s >= 0; the functional equation 2^s π^{s-1} sin(πs/2) Γ(1 − s) ζ(1 − s), in log form.
// (issue #72) cx_zetaEM, its 200-term loop and all, is called once (at s or at 1 − s)
vec2 cx_zeta(vec2 s) {
  if (!cfin(s) || abs(s.y) > CX_ZETA_TMAX) return vec2(cx_nan());
  bool fe = s.x < 0.0;
  float sg;
  if (fe && s.y == 0.0 && s.x == 2.0 * floor(0.5 * s.x)) return vec2(0.0);
  vec2 one = vec2(1.0, 0.0) - s;
  vec2 Z = cx_zetaEM(fe ? one : s);
  if (!fe) return Z;
  vec2 L = s * 0.6931471805599453 + (s - vec2(1.0, 0.0)) * 1.1447298858494002 + cx_logsin(cx_halfpimod(s, sg)) + cx_lgamma1(one);
  if (L.x > 88.7) return vec2(cx_inf());
  return sg * cmul(cexp(L), Z);
}
// ζ′(s): for Re s < 0, from ζ = χ ζ(1 − s): χ (L′ ζ(1 − s) − ζ′(1 − s)), near the real axis without the log form
vec2 cx_zetad(vec2 s) {
  if (!cfin(s) || abs(s.y) > CX_ZETA_TMAX) return vec2(cx_nan());
  // (issue #72: cx_zetaEMd and cx_lgamma1 called once each)
  vec2 one = vec2(1.0, 0.0) - s, z1d = cx_zetaEMd(s.x >= 0.0 ? s : one);
  if (s.x >= 0.0) return z1d;
  vec2 z1 = cx_zetaEM(one), lg1 = cx_lgamma1(one);
  vec2 base = vec2(0.6931471805599453 + 1.1447298858494002, 0.0) - cx_digamma(one);
  float sg;
  vec2 hs = cx_halfpimod(s, sg);
  if (abs(s.y) < 1.0) {
    vec2 A = cexp(s * 0.6931471805599453 + (s - vec2(1.0, 0.0)) * 1.1447298858494002 + lg1);
    vec2 sn = csin(hs), cs = ccos(hs);
    return sg * cmul(A, cmul(cmul(sn, base), z1) + CX_HALF_PI * cmul(cs, z1) - cmul(sn, z1d));
  }
  vec2 L = s * 0.6931471805599453 + (s - vec2(1.0, 0.0)) * 1.1447298858494002 + cx_logsin(hs) + lg1;
  if (L.x > 88.7) return vec2(cx_inf());
  vec2 Ld = base + CX_HALF_PI * cinv(ctan(hs));
  return sg * cmul(cexp(L), cmul(Ld, z1) - z1d);
}
`;
  // [issue #5] the series' helpers: w^e for an integer e held as a float (binary powers, at most 31 squarings; |e| past
  // 2^31 only for |w| <= 1, where it is 0, or 1 on the circle)
  const IPOWI_LIB = `
vec2 cx_ipowi(vec2 w, float e) {
  if (e == 0.0) return vec2(1.0, 0.0);
  if (e == 1.0) return w;
  float n = abs(e);
  vec2 r = vec2(1.0, 0.0), b = w;
  if (n > 2147483647.0) { float a = cx_abs(w); r = a < 1.0 ? vec2(0.0) : a == 1.0 ? vec2(1.0, 0.0) : vec2(cx_inf()); return r; }
  for (int i = 0; i < max(31, uNoUnroll); i++) {
    if (mod(n, 2.0) == 1.0) r = cmul(r, b);
    n = floor(0.5 * n);
    if (n == 0.0) break;
    b = cmul(b, b);
  }
  return e < 0.0 ? cinv(r) : r;
}
`;
  // n! and the binomial coefficient (they need Γ's part)
  const FACT_LIB = glsl`
vec2 cx_fact(vec2 z) { return cx_gamma(z + vec2(1.0, 0.0)); }
// (issue #72: the three log Γ through one call site)
vec2 cx_binom(vec2 a, vec2 b) {
  vec2 acc = vec2(0.0);
  for (int i = 0; i < max(3, uNoUnroll); i++) {
    vec2 L = cx_lgamma((i == 0 ? a : i == 1 ? b : a - b) + vec2(1.0, 0.0));
    acc = i == 0 ? L : acc - L;
    if (i == 2) break;
  }
  return cexp(acc);
}
`;
  // the parts a source calls and those they need, in order: Γ does not bring ζ
  // along, nor w^e (a series) Γ and ζ
  const specialLib = (src) => {
    const zeta = /\bcx_zetad?\(/.test(src), fact = /\bcx_(fact|binom)\(/.test(src);
    const gamma = zeta || fact || /\bcx_(gamma|lgamma|digamma)\(/.test(src);
    return (gamma ? GAMMA_LIB : '') + (zeta ? ZETA_LIB : '') + (/\bcx_ipowi\(/.test(src) ? IPOWI_LIB : '') + (fact ? FACT_LIB : '');
  };
  return { specialLib, ZETA_LN_K_COUNT };
})();
export { GLSLSpecial, glsl };
