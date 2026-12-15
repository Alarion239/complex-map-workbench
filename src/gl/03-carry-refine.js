  // The Landscape carry's grids: the keep rule its draw and its refinement share, the refinement's levels and vertex
  // records, and the refined draw. Each is a function, so the carry's programs in 03-glsl-carry.js read it where
  // they are built (LAND_CARRY_TF_VS, LAND_CARRY_VS) whichever part comes first
  // Which triangles of a carried grid the draw keeps (LAND_CARRY_VS), and the refinement's levels pass reads the same rule
  // (carryRf): triangle hf of cell c (0: c, c + (1, 0), c + (1, 1); 1: c, c + (1, 1), c + (0, 1)) is kept when its
  // corners in uT1 (LAND_CARRY_TF_VS) are finite, its edges at most uLim on the plane, its heights within uStep (a cut of
  // G, which the edge passes split at rest), and none of its edges crosses a jump of the carry's map (uT2's bits,
  // LAND_CARRY_NRM_VS: jumpsAt). The box's grid (uPolar 0) leaves out a triangle whose corners all lie in one of the uDiscN
  // discs uDisc (x, y, r: a seamed patch's, svPatchSeam), which that patch draws; a patch with uDup (n.x, n.y,
  // half-width, 1: the outer far ring of a periodic carry, svLandFar) the cells between its gap column uGap (dupGap)
  // and the next, which span its copies' strip (CARRY_ZIN); a far ring's second pass (uAlone 1, CARRY_ALONE) one whose
  // corners all lie in what the box or one pole patch draws. t0, t1, t2: its corners' texels. carryWorld: a place on the plane and a
  // height, in the block's world units, as the draw places them. uColOn 1 keeps only the cells of columns uCol0 to uCol1
  // (a seam's far patch about the cut's ray, seamCols; uCol0 > uCol1 wraps round through column 0). pastBlock: a
  // triangle wholly past one of the block's sides (its half extent uAspect), every fragment of which LAND_FS would
  // discard: the draw leaves it out (LAND_CARRY_VS), the refinement keeps it, as its normals and levels read it.
  // blockAt (BLOCK_AT): a place on the plane in the block's world units, the one expression pastBlock, carryWorld and the
  // copies' cull (CULL_TILES_FS) read, so the cull compares the very values the draw does
  const BLOCK_AT = 'vec2 blockAt(vec2 q) { return ((q - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect; }\n';
  function carryKeep() {
    return glsl`
uniform highp sampler2D uT1; uniform highp sampler2D uT2;
uniform vec4 uBox; uniform vec2 uAspect; uniform float uLim; uniform float uStep;
uniform int uDiscN; uniform vec3 uDisc[${CARRY_DISCS}];
uniform int uColOn; uniform int uCol0; uniform int uCol1;
bool inDisc(vec2 a, vec2 b, vec2 c) {
  for (int k = 0; k < ${CARRY_DISCS}; k++) {
    if (k >= uDiscN) break;
    vec3 d = uDisc[k];
    if (length(a - d.xy) < d.z && length(b - d.xy) < d.z && length(c - d.xy) < d.z) return true;
  }
  return false;
}
int jumpsAt(ivec2 v) { return int(floor(0.5 * texelFetch(uT2, v, 0).w)); }
${CARRY_ALONE}bool keptTri(ivec2 c, int hf, out vec4 t0, out vec4 t1, out vec4 t2) {
  ivec2 V0 = c, V1 = hf == 0 ? c + ivec2(1, 0) : c + ivec2(1, 1), V2 = hf == 0 ? c + ivec2(1, 1) : c + ivec2(0, 1);
  if (uColOn == 1 && (uCol0 <= uCol1 ? (c.x < uCol0 || c.x > uCol1) : (c.x < uCol0 && c.x > uCol1))) return false;
  t0 = texelFetch(uT1, V0, 0); t1 = texelFetch(uT1, V1, 0); t2 = texelFetch(uT1, V2, 0);
  if (t0.w < 0.5 || t1.w < 0.5 || t2.w < 0.5) return false;
  if (length(t0.xy - t1.xy) > uLim || length(t1.xy - t2.xy) > uLim || length(t2.xy - t0.xy) > uLim) return false;
  if (max(max(t0.z, t1.z), t2.z) - min(min(t0.z, t1.z), t2.z) > uStep) return false;
  if ((uPolar.w <= 0.0 && uDiscN > 0 && inDisc(carryZ(vec2(V0)), carryZ(vec2(V1)), carryZ(vec2(V2)))) || aloneDrawn(V0, V1, V2)) return false;
  if (uPolar.w > 0.0 && uDup.w > 0.0 && c.x == uGap) return false;
  int j0 = jumpsAt(V0), jE = hf == 0 ? (j0 & 5) | (jumpsAt(V1) & 2) : (j0 & 6) | (jumpsAt(V2) & 1);
  return jE == 0;
}
${BLOCK_AT}bool pastBlock(vec4 t0, vec4 t1, vec4 t2) {
  vec2 p0 = blockAt(t0.xy), p1 = blockAt(t1.xy), p2 = blockAt(t2.xy), lo = min(min(p0, p1), p2), hi = max(max(p0, p1), p2);
  return any(greaterThan(lo, uAspect)) || any(lessThan(hi, -uAspect));
}
vec3 carryWorld(vec2 q, float h) { return vec3(blockAt(q), h); }`;
  }
  // A carried grid's refinement, for a still frame (carryRefine in 06-carry-refine.js), in the program of its places
  // (LAND_CARRY_TF_VS's ref variant, landCarryTFr), as the rest grid's (REFINE, REFINE_BUILD), with the carried point in
  // place of the height alone: a point of the grid moves on the plane as well as up, so the chord error is the
  // distance in the block's world units between the chord and the carried point (carryWorld), along x, y and the drawn
  // diagonal. uPass 1, the levels (Lx + 8 Ly), four cells (4q to 4q + 3 of row j) an invocation: the cell's 5 x 5 lattice
  // at quarter cells (the 4 corners from uT1, the other 21 evaluated), from its largest second differences (levelD), a
  // direction's level capped so its sub-cells stay over uMinPx px; level 0 for a cell either of whose base triangles the
  // draw leaves out (keptTri), or with a lattice point that is not finite: the base draw keeps its cells as they are, the
  // refined draw covers only cells it would draw whole, and the seams, the discs and the jump rule stand. uPass 2, the
  // vertex records of one group (levels uL, list entries from uGE, uTot vertices, (2^Lx + 1)(2^Ly + 1) an entry, snapV),
  // from its texel uV0 on (a row's first: the build writes a group's rows over several steps, 06-carry-build.js): two
  // texels a vertex, (place x, y, height, 1 + its x in 16ths of a cell, 0 when not finite) and (its normal, its y in
  // 16ths); the normal from central differences at its spacing (one-sided where a neighbour is not finite or off the
  // grid, as LAND_CARRY_NRM_VS: past a seamed patch's first or last column lies the cut's other bank), or a base
  // corner's next to a base cell (snapV's -1), from uT2, so the refined cells meet the base ones with the same shading.
  // A cell with either direction at the cap (4) takes the cap in both, as far as its sub-cells' size allows: it holds
  // curvature 16 sub-cells do not resolve, about a zero or a pole of F under log |F|, where the lattice's points miss its
  // peak along the other direction too. The chain is called from one site, in a loop whose trip count is not a constant
  // (a constant one is unrolled)
  function carryRf() {
    return glsl`
uniform int uPass; uniform ivec2 uL; uniform int uGE; uniform int uTot; uniform int uV0;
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
    int v = (gl_VertexID + uV0) >> 1;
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
  // A refined group's triangles, as the refined draw (carryRefinedVS) and the split's pass (CARRY_SPLIT_VS) both read them:
  // rfTri, triangle r of a cell whose (n.x + 1)(n.y + 1) vertex records start at texel vb (two triangles a sub-cell,
  // sub-cells along x first, 0: s0, s0 + (1, 0), s0 + (1, 1); 1: s0, s0 + (1, 1), s0 + (0, 1)), its corners' texels; rfCut, a
  // triangle the draw leaves out, as a base one is: a corner not finite, an edge over uLim or a height step over uStep, each
  // over m times the limit (1 in the draw; the split's pass takes less, so that a cell it finds clean is one whose every
  // triangle the draw keeps, however the two programs round)
  function carryRfTri() {
    return glsl`
vec4 rfAt(int t) { return texelFetch(uRf, ivec2(t & 2047, t >> 11), 0); }
void rfTri(int vb, ivec2 n, int r, out int iA, out int iB, out int iC) {
  int tri = r & 1, sub = r >> 1;
  ivec2 s0 = ivec2(sub % n.x, sub / n.x);
  ivec2 sB = tri == 0 ? s0 + ivec2(1, 0) : s0 + ivec2(1, 1), sC = tri == 0 ? s0 + ivec2(1, 1) : s0 + ivec2(0, 1);
  iA = vb + 2 * (s0.y * (n.x + 1) + s0.x); iB = vb + 2 * (sB.y * (n.x + 1) + sB.x); iC = vb + 2 * (sC.y * (n.x + 1) + sC.x);
}
bool rfCut(vec4 ta, vec4 tb, vec4 tc, float m) {
  if (ta.w < 0.5 || tb.w < 0.5 || tc.w < 0.5) return true;
  if (length(ta.xy - tb.xy) > m * uLim || length(tb.xy - tc.xy) > m * uLim || length(tc.xy - ta.xy) > m * uLim) return true;
  return max(max(ta.z, tb.z), tc.z) - min(min(ta.z, tb.z), tc.z) > m * uStep;
}`;
  }
  // the refined draw of LAND_CARRY_VS, a still frame's refined cells (carryRf, carryRefine): with uRefOn 1 the base draw
  // leaves a cell with levels, and uRef 1 draws one instance per triangle of the sub-cells of one group's cells (levels
  // uL, list entries from uRefE, vertex records from texel uRefT of uRf), 3 vertices each, a triangle rfCut finds left out.
  // With a split of the group's cells (carrySplit): uRef 2 draws the clean ones (none of whose triangles is cut), one
  // instance a cell, indexed over its shared vertex records, each vertex shaded once (gl_VertexID, the record's place in
  // the cell; vBary from its (i + j) mod 3, which differs at a sub-triangle's three corners as its diagonal runs (i, j) to
  // (i + 1, j + 1)); uRef 3 the others as uRef 1 does; the cell (its place in the group) from the split's list uSl, from
  // entry uSlB on, one an instance (uRef 2) or one a cell's triangles (uRef 3). Its occlusion the base corners', bilinear
  // across the cell, so two cells agree along their side
  function carryRefinedVS() {
    return glsl`
uniform int uRef; uniform int uRefOn; uniform highp sampler2D uRf; uniform ivec2 uL; uniform int uRefE; uniform int uRefT;
uniform highp sampler2D uSl; uniform int uSlB;
${carryRfTri()}
int slAt(int i) { return int(texelFetch(uSl, ivec2(i & 1023, i >> 10), 0).x + 0.5); }
float aoAt(ivec2 v) { float w = texelFetch(uT2, v, 0).w; return w - 2.0 * floor(0.5 * w); }
void rfVert(int iv, vec4 tv, int e, vec3 bary) {
  vec4 t2 = rfAt(iv + 1);
  vec2 G = vec2(tv.w - 1.0, t2.w) / 16.0;
  ivec2 c = lstCell(uRefE + e);
  vZ = carryZ(G); vZq = vZ; vDrawn = drawnD(vZ);
  vPos = carryWorld(tv.xy, tv.z);
  vNor = t2.xyz;
  vec2 f = G - vec2(c);
  vAO = mix(mix(aoAt(c), aoAt(c + ivec2(1, 0)), f.x), mix(aoAt(c + ivec2(0, 1)), aoAt(c + ivec2(1, 1)), f.x), f.y);
  vBary = bary;
  gl_Position = uMVP * vec4(vPos, 1.0);
}
void refined() {
  ivec2 n = ivec2(1 << uL.x, 1 << uL.y);
  int per = 2 * n.x * n.y, nv = (n.x + 1) * (n.y + 1), k = gl_VertexID, e, r;
  if (uRef == 2) {
    e = slAt(uSlB + gl_InstanceID);
    int iv = uRefT + 2 * (e * nv + k), j = k % (n.x + 1) + k / (n.x + 1), b = j - 3 * (j / 3);
    rfVert(iv, rfAt(iv), e, b == 0 ? vec3(1.0, 0.0, 0.0) : (b == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0)));
    return;
  }
  if (uRef == 3) { e = slAt(uSlB + gl_InstanceID / per); r = gl_InstanceID - per * (gl_InstanceID / per); }
  else { e = gl_InstanceID / per; r = gl_InstanceID - e * per; }
  int iA, iB, iC;
  rfTri(uRefT + 2 * e * nv, n, r, iA, iB, iC);
  vec4 ta = rfAt(iA), tb = rfAt(iB), tc = rfAt(iC);
  if (k > 2 || rfCut(ta, tb, tc, 1.0)) return;
  rfVert(k == 0 ? iA : (k == 1 ? iB : iC), k == 0 ? ta : (k == 1 ? tb : tc), e, k == 0 ? vec3(1.0, 0.0, 0.0) : (k == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0)));
}
`;
  }
  // (a grid's groups at most: one per pair of levels, each 0 to 4)
  const CARRY_SPLIT_GROUPS = 25;
  // The split's pass (carrySplit, landCarrySplit), one point a refined cell of a grid: 1 where one of its triangles is
  // cut (rfCut at 0.999 of the limits: a triangle within 0.1 % of one counts as cut), else 0. The grid's uGN groups in
  // order: group g's levels uGL[g], its records from texel uGT[g], its cells the points uGC[g] to uGC[g + 1] - 1
  const CARRY_SPLIT_VS = () => glsl`
uniform highp sampler2D uRf; uniform float uLim; uniform float uStep;
uniform int uGN; uniform ivec2 uGL[${CARRY_SPLIT_GROUPS}]; uniform int uGT[${CARRY_SPLIT_GROUPS}]; uniform int uGC[${CARRY_SPLIT_GROUPS + 1}];
out vec4 tfOut;
${carryRfTri()}
void main() {
  int i = gl_VertexID, g = -1;
  tfOut = vec4(0.0);
  for (int k = 0; k < ${CARRY_SPLIT_GROUPS}; k++) {
    if (k >= uGN) break;
    if (i < uGC[k + 1]) { g = k; break; }
  }
  if (g < 0) return;
  ivec2 n = ivec2(1 << uGL[g].x, 1 << uGL[g].y);
  int per = 2 * n.x * n.y, vb = uGT[g] + 2 * (i - uGC[g]) * (n.x + 1) * (n.y + 1), iA, iB, iC;
  for (int r = 0; r < per; r++) {
    rfTri(vb, n, r, iA, iB, iC);
    if (rfCut(rfAt(iA), rfAt(iB), rfAt(iC), 0.999)) { tfOut.x = 1.0; return; }
  }
}
`;
