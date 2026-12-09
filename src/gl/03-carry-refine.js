  // The Landscape carry's grids: the keep rule its draw and its refinement share, the refinement's levels and vertex
  // records, and the refined draw. Each is a function, so the carry's programs in 03-glsl-carry.js read it where
  // they are built (LAND_CARRY_TF_VS, LAND_CARRY_VS) whichever part comes first
  // a grid point's jump bits on T2 (LAND_CARRY_NRM's), and those of triangle hf's edges (keptTri's), with its corners V0,
  // V1, V2
  const CARRY_JUMPS = `int jumpsOf(highp sampler2D T2, ivec2 v) { return int(floor(0.5 * texelFetch(T2, v, 0).w)); }
int edgeJumps(highp sampler2D T2, ivec2 V0, ivec2 V1, ivec2 V2, int hf) {
  int j0 = jumpsOf(T2, V0);
  return hf == 0 ? (j0 & 5) | (jumpsOf(T2, V1) & 2) : (j0 & 6) | (jumpsOf(T2, V2) & 1);
}
`;
  // Which triangles of a carried grid the draw keeps (LAND_CARRY_VS), and the refinement's levels pass reads the same rule
  // (carryRf): triangle hf of cell c (0: c, c + (1, 0), c + (1, 1); 1: c, c + (1, 1), c + (0, 1)) is kept when its
  // corners in uT1 (LAND_CARRY_TF_VS) are finite, its edges at most uLim on the plane, its heights within uStep (a cut of
  // G, which the edge passes split at rest), and none of its edges crosses a jump of the carry's map (uT2's bits,
  // LAND_CARRY_NRM_VS: edgeJumps). The box's grid (uPolar 0) leaves out a triangle whose corners all lie in one of the uDiscN
  // discs uDisc (x, y, r: a seamed patch's, svPatchSeam), which that patch draws; a patch with uDup (n.x, n.y,
  // half-width, 1: the outer far ring of a periodic carry, svLandFar) the cells between its gap column uGap (dupGap)
  // and the next, which span its copies' strip (CARRY_ZIN); a far ring's second pass (uAlone 1, CARRY_ALONE) one whose
  // corners all lie in what the box or one pole patch draws. t0, t1, t2: its corners' texels. carryWorld: a place on the plane and a
  // height, in the block's world units, as the draw places them. uColOn 1 keeps only the cells of columns uCol0 to uCol1
  // (a seam's far patch about the cut's ray, seamCols; uCol0 > uCol1 wraps round through column 0). pastBlock: a
  // triangle wholly past one of the block's sides (its half extent uAspect), every fragment of which LAND_FS would
  // discard: the draw leaves it out (LAND_CARRY_VS), the refinement keeps it, as its normals and levels read it.
  // uSeamPair 1, a seam with no band (#3234): the seam keeps only the triangles its pair, the surface it is the turned
  // twin of, tears at a cut (pairTears): the pair's corners there are finite and one of its edges crosses a jump of the
  // map (its own jump bits, uPT2's w; its corners on uPT1, a grid of the same box and size). That is the slit along the
  // cut's image, which the seam, continuous across the cut, fills. Where the pair leaves a triangle out for any other
  // reason (a steep wall past uStep, a stretched edge past uLim, a corner not finite) the seam past its own turned cut is
  // another sheet's surface, which no surface draws there, so it leaves it out too
  // blockAt (BLOCK_AT): a place on the plane in the block's world units, the one expression pastBlock, carryWorld and the
  // copies' cull (CULL_TILES_FS) read, so the cull compares the very values the draw does
  const BLOCK_AT = 'vec2 blockAt(vec2 q) { return ((q - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect; }\n';
  function carryKeep() {
    return glsl`
uniform highp sampler2D uT1; uniform highp sampler2D uT2;
uniform vec4 uBox; uniform vec2 uAspect; uniform float uLim; uniform float uStep;
uniform int uDiscN; uniform vec3 uDisc[${CARRY_DISCS}];
uniform int uColOn; uniform int uCol0; uniform int uCol1;
uniform int uSeamPair; uniform highp sampler2D uPT1; uniform highp sampler2D uPT2;
bool inDisc(vec2 a, vec2 b, vec2 c) {
  for (int k = 0; k < ${CARRY_DISCS}; k++) {
    if (k >= uDiscN) break;
    vec3 d = uDisc[k];
    if (length(a - d.xy) < d.z && length(b - d.xy) < d.z && length(c - d.xy) < d.z) return true;
  }
  return false;
}
${CARRY_JUMPS}bool pairTears(ivec2 V0, ivec2 V1, ivec2 V2, int hf) {
  if (texelFetch(uPT1, V0, 0).w < 0.5 || texelFetch(uPT1, V1, 0).w < 0.5 || texelFetch(uPT1, V2, 0).w < 0.5) return false;
  return edgeJumps(uPT2, V0, V1, V2, hf) != 0;
}
${CARRY_ALONE}bool keptTri(ivec2 c, int hf, out vec4 t0, out vec4 t1, out vec4 t2) {
  ivec2 V0 = c, V1 = hf == 0 ? c + ivec2(1, 0) : c + ivec2(1, 1), V2 = hf == 0 ? c + ivec2(1, 1) : c + ivec2(0, 1);
  if (uColOn == 1 && (uCol0 <= uCol1 ? (c.x < uCol0 || c.x > uCol1) : (c.x < uCol0 && c.x > uCol1))) return false;
  t0 = texelFetch(uT1, V0, 0); t1 = texelFetch(uT1, V1, 0); t2 = texelFetch(uT1, V2, 0);
  if (t0.w < 0.5 || t1.w < 0.5 || t2.w < 0.5) return false;
  if (length(t0.xy - t1.xy) > uLim || length(t1.xy - t2.xy) > uLim || length(t2.xy - t0.xy) > uLim) return false;
  if (max(max(t0.z, t1.z), t2.z) - min(min(t0.z, t1.z), t2.z) > uStep) return false;
  if ((uPolar.w <= 0.0 && uDiscN > 0 && inDisc(carryZ(vec2(V0)), carryZ(vec2(V1)), carryZ(vec2(V2)))) || aloneDrawn(V0, V1, V2)) return false;
  if (uPolar.w > 0.0 && uDup.w > 0.0 && c.x == uGap) return false;
  return edgeJumps(uT2, V0, V1, V2, hf) == 0 && (uSeamPair == 0 || pairTears(V0, V1, V2, hf));
}
${BLOCK_AT}bool pastBlock(vec4 t0, vec4 t1, vec4 t2) {
  vec2 p0 = blockAt(t0.xy), p1 = blockAt(t1.xy), p2 = blockAt(t2.xy), lo = min(min(p0, p1), p2), hi = max(max(p0, p1), p2);
  return any(greaterThan(lo, uAspect)) || any(lessThan(hi, -uAspect));
}
vec3 carryWorld(vec2 q, float h) { return vec3(blockAt(q), h); }`;
  }
  // A seam's tiles (#3264): a seam with no band keeps only the triangles where its pair tears at a cut (pairTears), so
  // its work is confined to the tiles of SEAM_TILE x SEAM_TILE cells that hold one. Two fragment passes over the pair's
  // grid, one pixel a tile: landSeamTiles (SEAM_TILES_FS) marks a tile (r) where a point of its cells or of the cells
  // one ring round it has a jump bit in the pair's uPT2, a superset of the cells pairTears keeps (a triangle's edges'
  // bits lie at its corners); landSeamNear (SEAM_NEAR_FS) keeps that mark (r) and adds whether one of the 3 x 3 tiles
  // about it is marked (g). With uTilesOn 1 the seam's draw leaves out a cell whose tile is unmarked before anything
  // else (cellLive, LAND_CARRY_VS), and its heights pass writes a point not finite at once unless its tile's g is set
  // (pointNear, LAND_CARRY_TF_VS), so every point a marked cell's normals, jump bits and occlusion read (at most 4 cells
  // away) is the same as with uTilesOn 0. uTilesWrap 1: a patch's grid, whose columns close round (its tiles too).
  // uTilesFault, a test's faults: 1 reads a point's own tile's mark alone (pointNear), 2 reads every tile one tile along
  // x (tileAt), so the seam loses the slit's tiles. uTileInst 1 (#3346): the draw is instanced, one instance a live tile
  // (a marked one), its tile's place on uTileList's texel gl_InstanceID, its vertices that tile's cells in rows (the
  // cells past the grid's last left out), so the seam's draw runs its vertex stage on its live tiles' cells alone
  const SEAM_TILE = 16;
  function carryTiles() {
    return glsl`
uniform int uTilesOn; uniform int uTilesWrap; uniform int uTilesFault; uniform highp sampler2D uSeamTiles;
uniform int uTileInst; uniform highp isampler2D uTileList;
vec4 tileAt(ivec2 t) {
  ivec2 n = textureSize(uSeamTiles, 0);
  if (uTilesFault == 2) t.x += 1;
  if (uTilesWrap == 1) t.x = (t.x % n.x + n.x) % n.x;
  return all(greaterThanEqual(t, ivec2(0))) && all(lessThan(t, n)) ? texelFetch(uSeamTiles, t, 0) : vec4(0.0);
}
bool cellLive(ivec2 c) { return uTilesOn == 0 || tileAt(c / ${SEAM_TILE}).r > 0.5; }
bool pointNear(ivec2 p) { return uTilesOn == 0 || (uTilesFault == 1 ? tileAt(p / ${SEAM_TILE}).r : tileAt(p / ${SEAM_TILE}).g) > 0.5; }
`;
  }
  const SEAM_TILES_FS = glsl`
uniform highp sampler2D uPT2; uniform int uN; uniform int uTilesWrap;
out vec4 tfOut;
${CARRY_JUMPS}
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy);
  int M = uN - 1;
  bool on = false;
  for (int dy = -1; dy <= ${SEAM_TILE + 1}; dy++) {
    for (int dx = -1; dx <= ${SEAM_TILE + 1}; dx++) {
      ivec2 p = t * ${SEAM_TILE} + ivec2(dx, dy);
      if (uTilesWrap == 1) p.x = (p.x % M + M) % M;
      if (!on && all(greaterThanEqual(p, ivec2(0))) && all(lessThan(p, ivec2(uN))) && jumpsOf(uPT2, p) != 0) on = true;
    }
  }
  tfOut = vec4(on ? 1.0 : 0.0);
}
`;
  const SEAM_NEAR_FS = glsl`
uniform highp sampler2D uSeamTiles; uniform int uTilesWrap;
out vec4 tfOut;
void main() {
  ivec2 t = ivec2(gl_FragCoord.xy), n = textureSize(uSeamTiles, 0);
  bool near = false;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      ivec2 q = t + ivec2(dx, dy);
      if (uTilesWrap == 1) q.x = (q.x % n.x + n.x) % n.x;
      if (all(greaterThanEqual(q, ivec2(0))) && all(lessThan(q, n)) && texelFetch(uSeamTiles, q, 0).r > 0.5) near = true;
    }
  }
  tfOut = vec4(texelFetch(uSeamTiles, t, 0).r, near ? 1.0 : 0.0, 0.0, 0.0);
}
`;
  // A carried grid's refinement, for a still frame (carryRefine in 06-carry-refine.js), in the program of its places
  // (LAND_CARRY_TF_VS's ref variant, landCarryTFr), as the rest grid's (REFINE, REFINE_BUILD), with the carried point in
  // place of the height alone: a point of the grid moves on the plane as well as up, so the chord error is the
  // distance in the block's world units between the chord and the carried point (carryWorld), along x, y and the drawn
  // diagonal. uPass 1, the levels (Lx + 8 Ly), four cells (4q to 4q + 3 of row j) an invocation: the cell's 5 x 5 lattice
  // at quarter cells (the 4 corners from uT1, the other 21 evaluated), from its largest second differences (levelD), a
  // direction's level capped so its sub-cells stay over uMinPx px; level 0 for a cell either of whose base triangles the
  // draw leaves out (keptTri), or with a lattice point that is not finite: the base draw keeps its cells as they are, the
  // refined draw covers only cells it would draw whole, and the seams, the discs and the jump rule stand. uPass 2, the
  // vertex records of one group (levels uL, list entries from uGE, uTot vertices, (2^Lx + 1)(2^Ly + 1) an entry, snapV):
  // two texels a vertex, (place x, y, height, 1 + its x in 16ths of a cell, 0 when not finite) and (its normal, its y in
  // 16ths); the normal from central differences at its spacing (one-sided where a neighbour is not finite or off the
  // grid, as LAND_CARRY_NRM_VS: past a seamed patch's first or last column lies the cut's other bank), or a base
  // corner's next to a base cell (snapV's -1), from uT2, so the refined cells meet the base ones with the same shading.
  // A cell with either direction at the cap (4) takes the cap in both, as far as its sub-cells' size allows: it holds
  // curvature 16 sub-cells do not resolve, about a zero or a pole of F under log |F|, where the lattice's points miss its
  // peak along the other direction too. The chain is called from one site, in a loop whose trip count is not a constant
  // (a constant one is unrolled)
  function carryRf() {
    return glsl`
uniform int uPass; uniform ivec2 uL; uniform int uGE; uniform int uTot;
float carryLevels(vec3 lat[25]) {
  float dx = 0.0, dy = 0.0, dd = 0.0;
  for (int b = 0; b < 5; b++) for (int a = 1; a < 4; a++) {
    dx = max(dx, length(lat[b * 5 + a - 1] - 2.0 * lat[b * 5 + a] + lat[b * 5 + a + 1]));
    dy = max(dy, length(lat[(a - 1) * 5 + b] - 2.0 * lat[a * 5 + b] + lat[(a + 1) * 5 + b]));
  }
  for (int b = 1; b < 4; b++) for (int a = 1; a < 4; a++) dd = max(dd, length(lat[(b - 1) * 5 + a - 1] - 2.0 * lat[b * 5 + a] + lat[(b + 1) * 5 + a + 1]));
  if (dx >= dy) dx = max(dx, dd); else dy = max(dy, dd);
  float fx = max(length(lat[4] - lat[0]), length(lat[24] - lat[20])) * uPxW, fy = max(length(lat[20] - lat[0]), length(lat[24] - lat[4])) * uPxW;
  int Lx = fx > uMinPx ? int(ceil(log2(fx / uMinPx))) : 0, Ly = fy > uMinPx ? int(ceil(log2(fy / uMinPx))) : 0;
  int ax = clamp(min(levelD(dx), Lx), 0, 4), ay = clamp(min(levelD(dy), Ly), 0, 4);
  if (max(ax, ay) == 4) { ax = clamp(Lx, ax, 4); ay = clamp(Ly, ay, 4); }
  return float(ax + 8 * ay);
}
void carryRefine() {
  int M = uN - 1, Mq = (M + 3) / 4;
  tfOut = vec4(0.0);
  int q = 0, j = 0, n = 0, part = 0;
  ivec4 sv = ivec4(0);
  vec2 e = vec2(0.0);
  vec4 lv = vec4(0.0), a, b, cc;
  vec3 lat[25];
  for (int i = 0; i < 25; i++) lat[i] = vec3(0.0);
  bool bad = false, skip = false;
  if (uPass == 1) {
    q = gl_VertexID % Mq; j = gl_VertexID / Mq; n = 4 * 21;
  } else {
    int v = gl_VertexID >> 1;
    part = gl_VertexID & 1;
    if (v >= uTot) return;
    ivec2 nn = ivec2(1 << uL.x, 1 << uL.y);
    int per = (nn.x + 1) * (nn.y + 1), en = v / per, l = v - en * per;
    sv = snapV(lstCell(uGE + en), uL, ivec2(l % (nn.x + 1), l / (nn.x + 1)));
    if (part == 1 && (sv.z < 0 || sv.w < 0)) { tfOut = vec4(texelFetch(uT2, sv.xy / 16, 0).xyz, float(sv.y)); return; }
    e = vec2(1.0 / float(1 << max(sv.z, 0)), 1.0 / float(1 << max(sv.w, 0)));
    n = part == 0 ? 1 : 5;
  }
  vec3 P[5]; bool okP[5];
  vec2 w0 = vec2(0.0);
  float h0 = 0.0;
  for (int k = 0; k < 5; k++) { P[k] = vec3(0.0); okP[k] = false; }
  for (int it = 0; it < n; it++) {
    int p = it, kc = 0, li = 0;
    vec2 g;
    if (uPass == 1) {
      kc = it / 21; p = it - 21 * kc;
      ivec2 c = ivec2(4 * q + kc, j);
      if (c.x >= M) continue;
      if (p == 0) {
        skip = !(keptTri(c, 0, a, b, cc) && keptTri(c, 1, a, b, cc));
        bad = false;
        vec4 t00 = texelFetch(uT1, c, 0), t10 = texelFetch(uT1, c + ivec2(1, 0), 0);
        vec4 t01 = texelFetch(uT1, c + ivec2(0, 1), 0), t11 = texelFetch(uT1, c + ivec2(1, 1), 0);
        lat[0] = carryWorld(t00.xy, t00.z); lat[4] = carryWorld(t10.xy, t10.z);
        lat[20] = carryWorld(t01.xy, t01.z); lat[24] = carryWorld(t11.xy, t11.z);
      }
      if (skip) continue;
      li = latIdx(p);
      g = vec2(c) + vec2(float(li % 5), float(li / 5)) * 0.25;
    } else {
      g = vec2(sv.xy) / 16.0 + (p == 0 ? vec2(0.0) : (p == 1 ? vec2(e.x, 0.0) : (p == 2 ? vec2(-e.x, 0.0) : (p == 3 ? vec2(0.0, e.y) : vec2(0.0, -e.y)))));
    }
    vec2 z = carryZ(g), w = mapPoint(z), hv = heightW(chainRange(z, uGs, uGt));
    bool fin = cfin(w) && hv.y > 0.5;
    if (uPass == 1) {
      if (fin) lat[li] = carryWorld(w, hv.x); else bad = true;
      if (p == 20) {
        float l2 = bad ? 0.0 : carryLevels(lat);
        if (kc == 0) lv.x = l2; else if (kc == 1) lv.y = l2; else if (kc == 2) lv.z = l2; else lv.w = l2;
      }
      continue;
    }
    P[p] = carryWorld(w, hv.x); okP[p] = fin && all(greaterThanEqual(g, vec2(0.0))) && all(lessThanEqual(g, vec2(float(uN - 1))));
    if (p == 0) { w0 = w; h0 = hv.x; }
  }
  if (uPass == 1) { tfOut = lv; return; }
  if (part == 0) { tfOut = okP[0] ? vec4(w0, h0, 1.0 + float(sv.x)) : vec4(0.0); return; }
  vec3 dx = (okP[1] ? P[1] : P[0]) - (okP[2] ? P[2] : P[0]), dy = (okP[3] ? P[3] : P[0]) - (okP[4] ? P[4] : P[0]);
  vec3 nr = cross(dx, dy);
  nr = length(nr) > 1e-20 ? normalize(nr) : vec3(0.0, 0.0, 1.0);
  tfOut = vec4(nr, float(sv.y));
}`;
  }
  // the refined draw of LAND_CARRY_VS, a still frame's refined cells (carryRf, carryRefine): with uRefOn 1 the base draw
  // leaves a cell with levels, and uRef 1 draws one instance per triangle of the sub-cells of one group's cells (levels
  // uL, list entries from uRefE, vertex records from texel uRefT of uRf), 3 vertices each, a sub-triangle with a corner
  // not finite, an edge over uLim or a height step over uStep left out as a base one is; its occlusion the base
  // corners', bilinear across the cell, so two cells agree along their side
  function carryRefinedVS() {
    return glsl`
uniform int uRef; uniform int uRefOn; uniform highp sampler2D uRf; uniform ivec2 uL; uniform int uRefE; uniform int uRefT;
vec4 rfAt(int t) { return texelFetch(uRf, ivec2(t & 2047, t >> 11), 0); }
float aoAt(ivec2 v) { float w = texelFetch(uT2, v, 0).w; return w - 2.0 * floor(0.5 * w); }
void refined() {
  ivec2 n = ivec2(1 << uL.x, 1 << uL.y);
  int per = 2 * n.x * n.y;
  int e = gl_InstanceID / per, r = gl_InstanceID - e * per;
  int tri = r & 1, sub = r >> 1, k = gl_VertexID;
  ivec2 s0 = ivec2(sub % n.x, sub / n.x);
  ivec2 sA = s0, sB = tri == 0 ? s0 + ivec2(1, 0) : s0 + ivec2(1, 1), sC = tri == 0 ? s0 + ivec2(1, 1) : s0 + ivec2(0, 1);
  int vb = uRefT + 2 * e * (n.x + 1) * (n.y + 1);
  int iA = vb + 2 * (sA.y * (n.x + 1) + sA.x), iB = vb + 2 * (sB.y * (n.x + 1) + sB.x), iC = vb + 2 * (sC.y * (n.x + 1) + sC.x);
  vec4 ta = rfAt(iA), tb = rfAt(iB), tc = rfAt(iC);
  if (k > 2 || ta.w < 0.5 || tb.w < 0.5 || tc.w < 0.5) return;
  if (length(ta.xy - tb.xy) > uLim || length(tb.xy - tc.xy) > uLim || length(tc.xy - ta.xy) > uLim) return;
  if (max(max(ta.z, tb.z), tc.z) - min(min(ta.z, tb.z), tc.z) > uStep) return;
  int iv = k == 0 ? iA : (k == 1 ? iB : iC);
  vec4 tv = k == 0 ? ta : (k == 1 ? tb : tc), t2 = rfAt(iv + 1);
  vec2 G = vec2(tv.w - 1.0, t2.w) / 16.0;
  ivec2 c = lstCell(uRefE + e);
  vZ = carryZ(G); vZq = vZ; vDrawn = drawnD(vZ);
  vPos = carryWorld(tv.xy, tv.z);
  vNor = t2.xyz;
  vec2 f = G - vec2(c);
  vAO = mix(mix(aoAt(c), aoAt(c + ivec2(1, 0)), f.x), mix(aoAt(c + ivec2(0, 1)), aoAt(c + ivec2(1, 1)), f.x), f.y);
  vBary = k == 0 ? vec3(1.0, 0.0, 0.0) : (k == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
  gl_Position = uMVP * vec4(vPos, 1.0);
}
`;
  }
