// @ts-check
'use strict';
// GLSL text of the inverse pass's REV op (InvOps.opRev, #1937): f⁻¹ by a series-reversion table (Reversion.build's),
// read from two textures, and the packing of a table into them.
// The table's cells: uRevCells (RGBA32F, REV_W texels a row), CELL_TEXELS texels a cell:
//   0: (v_c.re, v_c.im, rho, kind), kind 0 a Taylor cell (its disc |v − v_c| <= rho), 1 a Puiseux one (the same disc,
//      the series in s = √(v − v_c), both signs), 2 a pole's (its disc |v| >= 1/rho, the series in 1/v);
//   1: (the box's centre x, y, its half-size, the cell's tolerance e);
//   2 + i: the coefficients a_{2i}, a_{2i+1} (re, im, re, im), i < REV_K / 2.
// Its index: uRevIdx (RGBA32F, REV_W texels a row), the BUCKETS² buckets over V (row by row) as (start, count) two to a
// texel, then from texel refBase the cells' numbers the buckets list, four to a texel.
// An op's uInv cells (IX_SLOTS.REV of GLChain): (V.x0, V.y0, BUCKETS / (V.x1 − V.x0), BUCKETS / (V.y1 − V.y0)),
// (S.x0, S.y0, S.x1, S.y1), (BUCKETS, refBase, 0, 0).
// GLSLRoots' closedFns and closedValues take these for a REV op; the GL part binds the textures (SAMPLER_UNITS' uRevCells,
// uRevIdx).
const GLSLRev = (() => {
  const REV_W = 1024;          // texels a row of both textures
  const REV_K = 10;            // the series' order a table must have (Reversion.build's K)
  const CELL_TEXELS = 2 + REV_K / 2;
  const REV_SCAN = 1024;       // the most cells a bucket may list (a table with more is not drawn by REV: revFits)
  const KIND = { taylor: 0, puiseux: 1, pole: 2 };
  // whether table tab can be drawn by the REV op: its order is REV_K, and no bucket lists more than REV_SCAN cells
  const revFits = (tab) => !!tab && tab.K === REV_K && tab.maxBucket <= REV_SCAN;
  // table tab as the two textures' data: {cells, cellRows, idx, idxRows, refBase} (Float32Arrays of REV_W × rows RGBA
  // texels)
  function pack(tab) {
    const n = tab.cells.length, B = tab.BUCKETS, rows = (texels) => Math.max(1, Math.ceil(texels / REV_W));
    const cellRows = rows(n * CELL_TEXELS), cells = new Float32Array(4 * REV_W * cellRows);
    tab.cells.forEach((c, i) => {
      const o = 4 * i * CELL_TEXELS, b = c.box;
      cells.set([c.vc.re, c.vc.im, c.rho, c.pole ? KIND.pole : c.crit ? KIND.puiseux : KIND.taylor], o);
      cells.set([(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.x1 - b.x0) / 2, c.e], o + 4);
      for (let k = 0; k < REV_K; k++) { cells[o + 8 + 2 * k] = c.a[k].re; cells[o + 9 + 2 * k] = c.a[k].im; }
    });
    const refBase = Math.ceil((B * B) / 2), refs = tab.index.reduce((s, b) => s + b.length, 0);
    const idxRows = rows(refBase + Math.ceil(refs / 4)), idx = new Float32Array(4 * REV_W * idxRows);
    let r = 0;
    tab.index.forEach((list, bi) => {
      idx[2 * bi] = r; idx[2 * bi + 1] = list.length;
      for (const cn of list) { idx[4 * refBase + r] = cn; r++; }
    });
    return { cells, cellRows, idx, idxRows, refBase };
  }
  // the uInv values of a REV op for table tab (refBase: pack's)
  function values(tab, put, c) {
    const { S, V } = tab, B = tab.BUCKETS;
    put(c, V.x0, V.y0, B / (V.x1 - V.x0), B / (V.y1 - V.y0));
    put(c + 1, S.x0, S.y0, S.x1, S.y1);
    put(c + 2, B, Math.ceil((B * B) / 2), 0, 0);
  }
  const SLOTS = 3;
  // the GLSL of a REV op (P: its prefix, U(i): its i-th uInv cell, NOR: ixApply's arguments of a member with no range):
  // _roots(v) lists the table's preimages of v in S (at most NB, InvOps.REV_MEMBERS) with their derivatives dz/dv, as
  // Reversion's solveD: the cells of v's bucket whose disc holds v, each series evaluated at v (a Puiseux cell's at both
  // signs of s), a point kept where it lies in its cell's box widened by the cell's tolerance e, and in S, and not
  // within 2e of one kept; _nb and _one_b, the finite family's members in that order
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
  int bi = int(q.y) * B + int(q.x);
  vec4 hb = ixRevT(uRevIdx, bi / 2);
  vec2 sc = bi % 2 == 0 ? hb.xy : hb.zw;
  int st = int(sc.x), cnt = int(sc.y);
  for (int i = 0; i < ${REV_SCAN}; i++) {
    if (i >= cnt) break;
    int r = st + i, ri = r % 4;
    vec4 rv = ixRevT(uRevIdx, base + r / 4);
    int c0 = ${CELL_TEXELS} * int(ri == 0 ? rv.x : ri == 1 ? rv.y : ri == 2 ? rv.z : rv.w);
    vec4 h0 = ixRevT(uRevCells, c0), h1 = ixRevT(uRevCells, c0 + 1);
    int kind = int(h0.w);
    vec2 x;
    if (kind == ${KIND.pole}) { if (cx_abs(v) * h0.z < 1.0) continue; x = cinv(v); }
    else { x = v - h0.xy; if (cx_abs(x) > h0.z) continue; if (kind == ${KIND.puiseux}) x = csqrtp(x); }
    for (int sg = 0; sg < 2; sg++) {
      if (sg == 1 && kind != ${KIND.puiseux}) break;
      vec2 xs = sg == 0 ? x : -x, s = vec2(0.0), ds = vec2(0.0);
      for (int k = ${REV_K / 2 - 1}; k >= 0; k--) {
        vec4 a = ixRevT(uRevCells, c0 + 2 + k);
        ds = cmul(ds, xs) + s; s = cmul(s, xs) + a.zw;
        ds = cmul(ds, xs) + s; s = cmul(s, xs) + a.xy;
      }
      vec2 d = kind == ${KIND.pole} ? -cmul(ds, cmul(x, x)) : kind == ${KIND.puiseux} ? cdiv(ds, 2.0 * xs) : ds;
      ${P}_add(s, d, h1, S);
    }
  }
}
int ${P}_nb(Lf L) { return ixFin(L.u) ? ${NB} : 0; }
bool ${P}_one_b(inout Lf L, int b) {
  ${P}_roots(L.u);
  if (b >= ${P}_n) return false;
  return ixApply(L, ${P}_r[b], ${P}_d[b], ${NOR});
}
`;
  }
  return { REV_W, REV_K, CELL_TEXELS, REV_SCAN, KIND, SLOTS, revFits, pack, values, fns };
})();
export { GLSLRev };
