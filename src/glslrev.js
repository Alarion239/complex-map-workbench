// @ts-check
'use strict';
// GLSL text of the inverse pass's REV op (InvOps.opRev, #1937): f⁻¹ by a series-reversion table (Reversion.build's),
// read from two textures, and the packing of a table into them; and the forward path it inverts (gzoomPlan).
// The table's cells: uRevCells (RGBA32F, REV_W texels a row), CELL_TEXELS texels a cell:
//   0: (v_c.re, v_c.im, rho, kind), kind 0 a Taylor cell (its disc |v − v_c| <= rho), 1 a Puiseux one (the same disc,
//      the series in s = √(v − v_c), both signs), 2 a pole's (its disc |v| >= 1/rho, the series in 1/v);
//   1: (the box's centre x, y, its half-size, the cell's tolerance e);
//   2 + i: the coefficients a_{2i}, a_{2i+1} (re, im, re, im), i < REV_K / 2.
// Its index: uRevIdx (RGBA32F, REV_W texels a row), its nodes two to a texel (Reversion.pack's: the BUCKETS² buckets over V
// row by row, then the parts of those split SUB × SUB; a leaf's (start, count), a split node's (first part, −1)), then
// from texel refBase the cells' numbers the leaves list, four to a texel.
// An op's uInv cells (IX_SLOTS.REV of GLChain): (V.x0, V.y0, BUCKETS / (V.x1 − V.x0), BUCKETS / (V.y1 − V.y0)),
// (S.x0, S.y0, S.x1, S.y1), (BUCKETS, refBase, 0, 0).
// GLSLRoots' closedFns and closedValues take these for a REV op; the GL part binds the textures (SAMPLER_UNITS' uRevCells,
// uRevIdx).
const GLSLRev = (() => {
  const REV_W = 1024;          // texels a row of both textures
  const REV_K = 10;            // the series' order a table must have (Reversion.build's K)
  const CELL_TEXELS = 2 + REV_K / 2;
  const REV_SCAN = 4096;       // the most cells an index leaf may list (a table with more is not drawn by REV: revFits)
  const KIND = { taylor: 0, puiseux: 1, pole: 2 };
  // the index's splits (Reversion's: a bucket split SUB × SUB, at most SPLIT_DEPTH times)
  const SUB = 4, SPLIT_DEPTH = 5;
  // whether table tab can be drawn by the REV op: its order is REV_K, no bucket lists more than REV_SCAN cells, and each
  // cell's tolerance is at least REV_ULPS float32 units in the last place of its box's largest coordinate (the GPU's
  // points carry that rounding)
  const REV_ULPS = 4;
  const ulp32 = (x) => (x > 0 ? Math.pow(2, Math.floor(Math.log2(x)) - 23) : 0);
  function revFits(tab) {
    if (!tab || tab.K !== REV_K || !(tab.maxBucket <= REV_SCAN)) return false;
    const { f64 } = tab.packed, W = 9 + 2 * REV_K;
    for (let o = 0; o < f64.length; o += W) {
      const m = Math.max(Math.abs(f64[o + 4]), Math.abs(f64[o + 5]), Math.abs(f64[o + 6]), Math.abs(f64[o + 7]));
      if (!(f64[o + 8] >= REV_ULPS * ulp32(m))) return false;
    }
    return true;
  }
  // table tab as the two textures' data: {cells, cellRows, idx, idxRows, refBase} (Float32Arrays of REV_W × rows RGBA
  // texels), from its packed arrays (tab.packed, Reversion.pack's: a worker's table as well as build's)
  function pack(tab) {
    const { f64, starts, counts, refs, K } = tab.packed, W = 9 + 2 * K, n = f64.length / W;
    const rows = (texels) => Math.max(1, Math.ceil(texels / REV_W));
    const cellRows = rows(n * CELL_TEXELS), cells = new Float32Array(4 * REV_W * cellRows);
    for (let i = 0; i < n; i++) {
      const o = 4 * i * CELL_TEXELS, q = i * W;
      cells.set([f64[q], f64[q + 1], f64[q + 2], f64[q + 3]], o);
      cells.set([(f64[q + 4] + f64[q + 6]) / 2, (f64[q + 5] + f64[q + 7]) / 2, (f64[q + 6] - f64[q + 4]) / 2, f64[q + 8]], o + 4);
      for (let k = 0; k < 2 * REV_K; k++) cells[o + 8 + k] = f64[q + 9 + k];
    }
    const N = counts.length, refBase = Math.ceil(N / 2), idxRows = rows(refBase + Math.ceil(refs.length / 4)), idx = new Float32Array(4 * REV_W * idxRows);
    for (let k = 0; k < N; k++) { idx[2 * k] = starts[k]; idx[2 * k + 1] = counts[k]; }
    idx.set(refs, 4 * refBase);
    return { cells, cellRows, idx, idxRows, refBase };
  }
  // the uInv values of a REV op for table tab (refBase: pack's)
  function values(tab, put, c) {
    const { S, V } = tab, B = tab.BUCKETS;
    put(c, V.x0, V.y0, B / (V.x1 - V.x0), B / (V.y1 - V.y0));
    put(c + 1, S.x0, S.y0, S.x1, S.y1);
    put(c + 2, B, Math.ceil(tab.packed.counts.length / 2), 0, 0);
  }
  const SLOTS = 3;
  // the GLSL of a REV op (P: its prefix, U(i): its i-th uInv cell, NOR: ixApply's arguments of a member with no range):
  // _roots(v) lists the table's preimages of v in S (at most NB, InvOps.REV_MEMBERS) with their derivatives dz/dv, as
  // Reversion's solveD: the cells of v's bucket whose disc holds v, each series evaluated at v (a Puiseux cell's at both
  // signs of s), a point kept where it lies in its cell's box widened by the cell's tolerance e, and in S, and not
  // within 2e of one kept; _nb (the members _roots found) and _one_b, the finite family's members in that order. Its reads
  // of a pixel are few (#2901: a software renderer's texel read costs more than the arithmetic): a texel of the leaf's list
  // holds four cells' numbers, read once for them; a cell's box texel only once v is in its disc; a Puiseux cell's two
  // signs of s share one read of its coefficients, each sign's Horner as the other's
  function fns(P, U, NOR, NB) {
    return `#ifndef IX_REV_LIB
#define IX_REV_LIB 1
uniform highp sampler2D uRevCells;
uniform highp sampler2D uRevIdx;
vec4 ixRevT(highp sampler2D s, int i) { return texelFetch(s, ivec2(i % ${REV_W}, i / ${REV_W}), 0); }
#endif
vec2 ${P}_r[${NB}];
vec2 ${P}_d[${NB}];
int ${P}_n = 0;
bool ${P}_has = false;
vec2 ${P}_w = vec2(0.0);
void ${P}_add(vec2 z, vec2 d, vec4 h1, vec4 S) {
  float e = h1.w;
  if (!(abs(z.x - h1.x) <= h1.z + e && abs(z.y - h1.y) <= h1.z + e)) return;
  if (!(z.x >= S.x && z.x <= S.z && z.y >= S.y && z.y <= S.w)) return;
  for (int j = 0; j < ${NB}; j++) { if (j >= ${P}_n) break; if (cx_abs(z - ${P}_r[j]) <= 2.0 * e) return; }
  if (${P}_n < ${NB}) { ${P}_r[${P}_n] = z; ${P}_d[${P}_n] = d; ${P}_n++; }
}
void ${P}_roots(vec2 v) {
  if (${P}_has && ${P}_w == v) return;
  ${P}_has = true; ${P}_w = v; ${P}_n = 0;
  if (!ixFin(v)) return;
  vec4 A = ${U(0)}, S = ${U(1)};
  int B = int(${U(2)}.x), base = int(${U(2)}.y);
  vec2 q = (v - A.xy) * A.zw;
  if (!(q.x >= 0.0 && q.y >= 0.0 && q.x < float(B) && q.y < float(B))) return;
  ivec2 g = ivec2(q);
  int bi = g.y * B + g.x;
  vec2 wh = 1.0 / A.zw, o = A.xy + vec2(g) * wh, sc = vec2(0.0);
  for (int dep = 0; dep <= ${SPLIT_DEPTH}; dep++) {
    vec4 hb = ixRevT(uRevIdx, bi / 2);
    sc = bi % 2 == 0 ? hb.xy : hb.zw;
    if (sc.y >= 0.0) break;
    wh /= ${SUB}.0;
    ivec2 c = clamp(ivec2(floor((v - o) / wh)), ivec2(0), ivec2(${SUB - 1}));
    o += vec2(c) * wh;
    bi = int(sc.x) + c.y * ${SUB} + c.x;
  }
  int st = int(sc.x), cnt = int(sc.y), rq = -1;
  vec4 rv = vec4(0.0);
  for (int i = 0; i < ${REV_SCAN}; i++) {
    if (i >= cnt) break;
    int r = st + i, ri = r % 4;
    if (r / 4 != rq) { rq = r / 4; rv = ixRevT(uRevIdx, base + rq); }
    int c0 = ${CELL_TEXELS} * int(ri == 0 ? rv.x : ri == 1 ? rv.y : ri == 2 ? rv.z : rv.w);
    vec4 h0 = ixRevT(uRevCells, c0);
    int kind = int(h0.w);
    vec2 x;
    if (kind == ${KIND.pole}) { if (cx_abs(v) * h0.z < 1.0) continue; x = cinv(v); }
    else { x = v - h0.xy; if (cx_abs(x) > h0.z) continue; if (kind == ${KIND.puiseux}) x = csqrtp(x); }
    vec4 h1 = ixRevT(uRevCells, c0 + 1);
    bool two = kind == ${KIND.puiseux};
    vec2 y = -x, s = vec2(0.0), ds = vec2(0.0), s2 = vec2(0.0), ds2 = vec2(0.0);
    for (int k = ${REV_K / 2 - 1}; k >= 0; k--) {
      vec4 a = ixRevT(uRevCells, c0 + 2 + k);
      ds = cmul(ds, x) + s; s = cmul(s, x) + a.zw;
      ds = cmul(ds, x) + s; s = cmul(s, x) + a.xy;
      if (two) {
        ds2 = cmul(ds2, y) + s2; s2 = cmul(s2, y) + a.zw;
        ds2 = cmul(ds2, y) + s2; s2 = cmul(s2, y) + a.xy;
      }
    }
    vec2 d = kind == ${KIND.pole} ? -cmul(ds, cmul(x, x)) : two ? cdiv(ds, 2.0 * x) : ds;
    ${P}_add(s, d, h1, S);
    if (two) ${P}_add(s2, cdiv(ds2, 2.0 * y), h1, S);
  }
}
int ${P}_nb(Lf L) { if (!ixFin(L.u)) return 0; ${P}_roots(L.u); return ${P}_n; }
bool ${P}_one_b(inout Lf L, int b) {
  ${P}_roots(L.u);
  if (b >= ${P}_n) return false;
  return ixApply(L, ${P}_r[b], ${P}_d[b], ${NOR});
}
`;
  }
  // a BLEND op's (InvOps.opBlend): _one(L, w), of the member y of the ops walked before it (L) and the walk's w, (1 − s) w +
  // s y with its J (1 − s) + s J; with s < 1 only a member in the box is kept. Its cells (blendValues): (s), the box
  // (x0, y0, x1, y1)
  function blendFns(P, U) {
    return `bool ${P}_one(inout Lf L, vec2 w) {
  float s = ${U(0)}.x;
  if (!ixFin(L.u)) return false;
  if (s >= 1.0) return true;
  vec4 B = ${U(1)};
  if (!(L.u.x >= B.x && L.u.y >= B.y && L.u.x <= B.z && L.u.y <= B.w)) return false;
  L.u = mix(w, L.u, s);
  L.J = (1.0 - s) * vec4(1.0, 0.0, 0.0, 1.0) + s * L.J;
  return true;
}
`;
  }
  function blendValues(p, put, c) {
    const b = p.box;
    put(c, p.s, 0, 0, 0);
    put(c + 1, b ? b.x0 : -1e30, b ? b.y0 : -1e30, b ? b.x1 : 1e30, b ? b.y1 : 1e30);
  }
  // The forward path the REV op inverts, Funcs' generic zoom (NatPaths.genericZoomNat), as GLChain's natPlan of it:
  // {own1, h (the body of h(z, t)), write (the cells' values)}. Its cells (A.cell()): p, f(p), log λ (λ = f′(p)), (t₀, rN),
  // then the K coefficients N of f's series at p (highest first, NatPaths.gzNear; rN 0 without them). Within
  // |e| < rN, e = t(z − p), the path is (1 − t) p + t f(p) + λ^t (z − p) Σ N_j e^j, with no f(x) − f(p) to cancel in
  // float32; elsewhere (1 − t) p + t f(p) + λ^{t−1} (f(p + e) − f(p)) / t, f called once (FXC inlines every call, and a
  // formula's f can be tens of KB), at the point, and at t = 1, where the path is f(z) itself. Below t₀ the values are
  // H(t₀)'s, blended to z. K 0: no series, the quotient everywhere (GLChain's build over its cap). natData(b): built step
  // b's data
  function gzoomPlan(P, A, T0, K, natData, nat) {
    // TEST-HOOK (dropped from the published page by build.py)
    // Spike #4192's candidate paths (NatPaths.genericZoomNat's ?spike4192 hook), f called once
    if (nat && nat.kind === 'gzs') {
      const q = A.cell(), one = `if (t <= 0.0) return z;\n  vec2 w = ${P}_f(z);\n  if (t >= 1.0) return w;\n  `;
      const h = nat.spk === 'damp' ? `${one}float a = length(vec2(1.0, cx_abs(z) / ${q.x}));\n  return z + (w - z) * (t / ((1.0 - t) / a + t));`
        : `${one}return ${q.v} + cinv(cinv(z - ${q.v}) * (1.0 - t) + cinv(w - ${q.v}) * t);`;
      return { own1: true, h, write(put, b) { const d = natData(b) || {}; if (nat.spk === 'damp') put(q.c, d.rho || 1, 0); else put(q.c, d.q.re, d.q.im); } };
    }
    // TEST-HOOK
    const p = A.cell(), fp = A.cell(), ll = A.cell(), g = A.cell(), N = Array.from({ length: K }, () => A.cell());
    const near = N.map((c, j) => `${j ? '    n = cmul(n, e) + ' : '    vec2 n = '}${c.v};`).join('\n');
    return {
      own1: true,
      h: `${T0}float t0 = ${g.x}, tt = t == 1.0 ? 1.0 : max(t, t0);
  vec2 u = z - ${p.v}, e = u * tt, h;
  ${K ? `if (t < 1.0 && cx_abs(e) < ${g.y}) {
${near}
    h = ${p.v} * (1.0 - tt) + ${fp.v} * tt + cmul(cexp(${ll.v} * tt), cmul(u, n));
  } else ` : ''}{
    vec2 fa = ${P}_f(t == 1.0 ? z : ${p.v} + e);
    if (t == 1.0) return fa;
    h = ${p.v} * (1.0 - tt) + ${fp.v} * tt + cmul(cexp(${ll.v} * (tt - 1.0)), fa - ${fp.v}) / tt;
  }
  return t < t0 ? z + (h - z) * (t / t0) : h;`,
      write(put, b) {
        const d = natData(b), o = { re: 0, im: 0 }, has = !!(d && d.N);
        for (const [cell, k] of [[p, 'p'], [fp, 'fp'], [ll, 'll']]) { const v = d ? d[k] : o; put(cell.c, v.re, v.im); }
        put(g.c, d && d.t0 ? d.t0 : 1e-3, has ? d.rN : 0);
        N.forEach((c, j) => { const v = has ? d.N[j] : o; put(c.c, v.re, v.im); });
      },
    };
  }
  return { REV_W, REV_K, CELL_TEXELS, REV_SCAN, KIND, SUB, SPLIT_DEPTH, SLOTS, revFits, pack, values, fns, blendFns, blendValues, gzoomPlan };
})();
export { GLSLRev };
