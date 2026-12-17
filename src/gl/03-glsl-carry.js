  // The steps view's carried landscape: plane s's grid over the box uSrc (uN x uN), each vertex at its image
  // under the glide's map from plane s (mapPoint: uBase = s) and at the height of the stages (uGs, uGt] there (s to
  // the colour plane, hT), so every point keeps its height while the plane moves.
  // tfOut: (place x, y, height, finite). One point a vertex, by transform feedback (LAND_CARRY_TF_VS), or with frag one a
  // pixel of an N x N float texture, a fragment pass (LAND_CARRY_TF_FS, carryGridPass), where floats can be drawn into
  // (rtOK): the same arithmetic, so the same heights to rounding (bit for bit on llvmpipe). The refinement's (ref) is the
  // vertex stage.
  // The carried grid's point of plane s at grid place ij (0 to uN - 1 each way): over the box uSrc, or, with uPolar
  // (pole x, y, r0, r1; r1 > 0), a patch about a pole of the glide's map: the angle once round clockwise with i (so its
  // triangles wind as the box's do, and face the same way), the radius from r0 to r1 geometrically with j. It covers,
  // with small cells, the far plane the pole's neighbourhood is carried to, where the box's cells stretch past uLim and
  // are left out. uSeamOn 1: the glide's map has a cut out of the pole (the branch of a power or a log that ends there,
  // svPatchSeam): each ring starts at the cut, uSeam[k] on the ring k / (SEAM_RINGS - 1) of the way out (linear between them), SEAM_EPS
  // inside it on each side out to the cut's end (uSeamEnd, a fraction of the way out), so the ring's first and last cells
  // end at the cut and no cell straddles it; past its end the ring closes round. uDup (n.x, n.y, half-width, 1: an outer
  // far ring with its copies' strip, svLandFar) puts its columns on the two arcs outside the strip, the gap column
  // uGap (dupGap) between them (svDupTheta). uDup.w is the switch: a program that never sets uGap reads 0 (the sheets'
  // programs), and with uDup unset (w 0) that path is off. uTrim (kL, kR, kB, kT; svLandTrim) trims the box's edges: with kL
  // > 0 lattice column 0 stays on the box's edge and column 1 is kL cells of the even lattice in (a skirt cell over the
  // band whose image is under a pixel), the columns between spread evenly to column N - 2, kR cells (or 1) from the far
  // edge; likewise kB and kT for the rows. With no trim each place is the even lattice's, as without it (carryLat)
  const SEAM_EPS = 1e-4;   // (radians: a seam's columns this far inside the cut, so each is evaluated on its own side)
  const CARRY_DISCS = 4;   // (the seamed patches' discs the box's draw leaves to them, LAND_CARRY_VS)
  // (a carried grid edge crosses a jump of the carry's map when its step on the plane is over CARRY_JUMP_J times the larger
  // of its neighbours' along the same line, and over CARRY_JUMP_PX css px at the fitted scale: LAND_CARRY_NRM_VS)
  const CARRY_JUMP_J = 4, CARRY_JUMP_PX = 2;
  const SEAM_RINGS = 9;    // (the rings a patch's seam is measured on, svPatchSeam, and given to CARRY_ZIN as uSeam)
  const WALL_SLOTS = 4;    // (the walls an outer far ring's layout holds: CARRY_ZIN's vec4 uniforms uWallS, uWallD, uWallL, uWallK)
  const CARRY_ZIN = `
uniform vec4 uPolar; uniform vec4 uTrim; uniform int uSeamOn; uniform float uSeam[${SEAM_RINGS}]; uniform float uSeamEnd; uniform vec4 uDup; uniform int uGap;
uniform int uWallN; uniform vec4 uWallS; uniform vec4 uWallD; uniform vec4 uWallL; uniform vec4 uWallK; uniform float uWallB; uniform float uWallE;
float carryLat(float i, float lo, float hi, float M) {
  float a = max(lo, 1.0), b = M - max(hi, 1.0);
  return i <= 1.0 ? i * a : i >= M - 1.0 ? b + (i - M + 1.0) * (M - b) : a + (i - 1.0) * (b - a) / (M - 2.0);
}
vec2 carryZIn(vec4 src, vec2 ij) {
  float f = 1.0 / float(uN - 1);
  if (uPolar.w <= 0.0) {
    if (uTrim == vec4(0.0)) return src.xy + ij * f * src.zw;
    float M = float(uN - 1);
    return src.xy + vec2(carryLat(ij.x, uTrim.x, uTrim.y, M), carryLat(ij.y, uTrim.z, uTrim.w, M)) * f * src.zw;
  }
  float th = -6.283185307179586 * ij.x * f, r = uPolar.z * pow(uPolar.w / uPolar.z, ij.y * f);
  if (uSeamOn == 1) {
    float t = clamp(ij.y * f, 0.0, 1.0) * ${SEAM_RINGS - 1}.0;
    int k = min(int(t), ${SEAM_RINGS - 2});
    float e = ij.y * f <= uSeamEnd ? ${SEAM_EPS} : 0.0;
    th = mix(uSeam[k], uSeam[k + 1], t - float(k)) - e - (6.283185307179586 - 2.0 * e) * ij.x * f;
  } else if (uDup.w > 0.0) {
    int h = uGap;
    float b = acos(min(1.0, uDup.z / r)), tn = atan(uDup.y, uDup.x);
    th = ij.x <= float(h) ? tn + b - 2.0 * b * ij.x / float(h) : tn + 3.141592653589793 + b - 2.0 * b * (ij.x - float(h + 1)) / float(uN - 2 - h);
  } else if (uWallN > 0) {
    int k = 0;
    for (int q = 1; q < ${WALL_SLOTS}; q++) if (q < uWallN && ij.x >= uWallS[q]) k = q;
    float s = uWallS[k], d = uWallD[k], t = (ij.x - s - 1.0) / uWallK[k];
    th = ij.x < s + 1.0 ? d + uWallE - 2.0 * uWallE * (ij.x - s) : d - uWallE - uWallL[k] * ((1.0 - uWallB) * t + uWallB * 0.5 * (1.0 - cos(3.141592653589793 * t)));
  }
  return uPolar.xy + r * vec2(cos(th), sin(th));
}
`;
  const CARRY_Z = CARRY_ZIN + `
vec2 carryZ(vec2 ij) { return carryZIn(uSrc, ij); }
`;
  const LAND_CARRY_TF_VS = (ref, frag = false) => (ref ? REFINE + REFINE_BUILD : '') + `
uniform int uN; uniform vec4 uSrc; uniform int uGs; uniform int uGt;
out vec4 tfOut;
` + CARRY_Z + (ref ? carryKeep() + carryRf() : '') + `
void main() {
${frag ? '' : '  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);\n  gl_PointSize = 1.0;\n'}${ref ? '  carryRefine();' : `  vec2 z = carryZ(${frag
    ? 'vec2(ivec2(gl_FragCoord.xy))' : 'vec2(float(gl_VertexID % uN), float(gl_VertexID / uN))'});
  vec2 q = mapPoint(z), hv = heightW(chainRange(z, uGs, uGt));
  tfOut = cfin(q) && hv.y > 0.5 ? vec4(q, hv.x, 1.0) : vec4(0.0);`}
}
`;
  const LAND_CARRY_TF_FS = LAND_CARRY_TF_VS(false, true);
  // the carried All sheets' places: plane s's grid over the box uSrc (uN x uN) moved by the glide's map (mapPoint, uBase =
  // s), without a height: (place x, y, 0, finite). The sheets keep their heights at plane s, of the stages (s, hT]
  // (LAND_SHEET_VS, uCarry 1 reads these places). With uPolar (CARRY_Z) the grid is a pole's patch
  const LAND_CARRY_PLACE_TF_VS = `
uniform int uN; uniform vec4 uSrc;
out vec4 tfOut;
` + CARRY_Z + `
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  vec2 z = carryZ(vec2(float(gl_VertexID % uN), float(gl_VertexID / uN)));
  vec2 q = mapPoint(z);
  tfOut = cfin(q) ? vec4(q, 0.0, 1.0) : vec4(0.0);
}
`;
  // the carried All sheets' places sheet by sheet: each sheet's cells' corners (LAND_SHEET_TF_VS's tiles: 2M x 2M
  // texels a combo, uTileC tiles a row, M = uN - 1 cells a side, over the box uBox or a pole's patch, CARRY_ZIN) moved
  // by the glide's map on that sheet (mapSheet, the map's uniforms: its steps applied from the stage uBase, with the
  // digits of the sheets' heights, (uSheetA, uSheetB]), so each sheet stands over its own image: (place x, y, 0,
  // finite). LAND_SHEET_VS reads them with uCPS 1
  const LAND_CARRY_PLACE_S_TF_VS = () => SHEET_MAP + `
uniform int uN; uniform vec4 uBox; uniform int uSheetK; uniform int uTileC; uniform int uTexW;
out vec4 tfOut;
` + CARRY_ZIN + `
void main() {
  int T = 2 * (uN - 1);
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  tfOut = vec4(0.0);
  ivec2 p = ivec2(gl_VertexID % uTexW, gl_VertexID / uTexW);
  ivec2 tile = p / T, qq = p - tile * T;
  int combo = tile.y * uTileC + tile.x;
  if (combo >= uSheetK) return;
  ivec2 cell = qq / 2, cor = qq - cell * 2;
  vec2 q = mapSheet(carryZIn(uBox, vec2(cell) + 0.5), carryZIn(uBox, vec2(cell + cor)), combo);
  tfOut = cfin(q) ? vec4(q, 0.0, 1.0) : vec4(0.0);
}
`;
  // its normals: central differences of the moved points in the block (one-sided where a neighbour is not finite, is
  // across a tear (a step over uLim on the plane), a height step over uStep or a jump, or is across the gap of an outer
  // ring's copies' strip, between columns uGap and uGap + 1 (-1: none)), and the occlusion of the heights over the grid
  // (LAND_AO, as at rest, its points reached by edges within uLim and uStep: near, aoLink). Its jumps: the
  // grid edge a -> b, between the edges p -> a and b -> q along the same line, crosses a jump of the carry's map when its
  // place step on the plane (stepOf: -1 where a point is not finite or off the grid, Tin) is over uJumpW and over uJump
  // times the larger of theirs (of those that are finite; none: no jump; one across the copies' gap only when the edge has
  // none on its own side, as its step may span the strip), uJump 0: none. tfOut: (the normal, the
  // occlusion (0 to 1) + 2 x the jump bits of the edges out of the point: 1 along +x, 2 along +y, 4 along the diagonal
  // +(1, 1)), which LAND_CARRY_VS reads both of. One point a vertex, by transform feedback (LAND_CARRY_NRM_VS), or one a
  // pixel of an N x N float texture, a fragment pass (LAND_CARRY_NRM_FS, runFrag), where floats can be drawn into (rtOK):
  // the same arithmetic, so the same normals to rounding (a GPU may contract or reorder each stage's arithmetic its own
  // way; bit for bit on llvmpipe)
  const LAND_CARRY_NRM = (frag) => `
uniform highp sampler2D uT1; uniform int uN; uniform vec4 uBox; uniform vec2 uAspect; uniform float uStep; uniform float uLim;
uniform float uPatch; uniform int uGap; uniform float uJump; uniform float uJumpW;
out vec4 tfOut;
` + glsl`
vec4 T(ivec2 p) { return texelFetch(uT1, clamp(p, ivec2(0), ivec2(uN - 1)), 0); }
vec4 Tin(ivec2 p) { return all(greaterThanEqual(p, ivec2(0))) && all(lessThan(p, ivec2(uN))) ? texelFetch(uT1, p, 0) : vec4(0.0); }
vec3 placeOf(vec4 t) { return vec3(((t.xy - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect, t.z); }
float stepOf(vec4 a, vec4 b) { return a.w > 0.5 && b.w > 0.5 ? length(b.xy - a.xy) : -1.0; }
bool across(ivec2 u, ivec2 v) { return uGap >= 0 && ((u.x > uGap) != (v.x > uGap)); }
bool jumpOf(ivec2 p, ivec2 a, ivec2 b, ivec2 q) {
  float s = stepOf(Tin(a), Tin(b)), sp = stepOf(Tin(p), Tin(a)), sq = stepOf(Tin(b), Tin(q)), own = max(across(p, a) ? -1.0 : sp, across(b, q) ? -1.0 : sq);
  float m = own >= 0.0 ? own : max(across(p, a) ? sp : -1.0, across(b, q) ? sq : -1.0);
  return uJump > 0.0 && m >= 0.0 && s > uJumpW && s > uJump * m;
}
bool near(vec4 a, vec4 b) { return b.w > 0.5 && length(b.xy - a.xy) <= uLim && abs(b.z - a.z) <= uStep; }
bool aoLink(ivec2 a, vec4 ta, ivec2 b, vec4 tb) { return near(ta, tb); }
` + LAND_AO + glsl`
void main() {
` + (frag ? '  ivec2 p = ivec2(gl_FragCoord.xy);\n'
    : '  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);\n  gl_PointSize = 1.0;\n  ivec2 p = ivec2(gl_VertexID % uN, gl_VertexID / uN);\n') + glsl`  vec4 c = T(p);
  if (c.w < 0.5) { tfOut = vec4(0.0, 0.0, 1.0, 1.0); return; }
  vec4 L = T(p - ivec2(1, 0)), R = T(p + ivec2(1, 0)), D = T(p - ivec2(0, 1)), U = T(p + ivec2(0, 1));
  ivec2 ex = ivec2(1, 0), ey = ivec2(0, 1), ed = ivec2(1, 1);
  bool jX = jumpOf(p - ex, p, p + ex, p + 2 * ex), jY = jumpOf(p - ey, p, p + ey, p + 2 * ey), jD = jumpOf(p - ed, p, p + ed, p + 2 * ed);
  bool jL = jumpOf(p - 2 * ex, p - ex, p, p + ex), jDn = jumpOf(p - 2 * ey, p - ey, p, p + ey);
  bool oL = p.x > 0 && p.x != uGap + 1 && !jL && near(c, L), oR = p.x < uN - 1 && p.x != uGap && !jX && near(c, R), oD = p.y > 0 && !jDn && near(c, D), oU = p.y < uN - 1 && !jY && near(c, U);
  vec3 P0 = placeOf(c);
  vec3 dx = (oR ? placeOf(R) : P0) - (oL ? placeOf(L) : P0), dy = (oU ? placeOf(U) : P0) - (oD ? placeOf(D) : P0);
  vec3 n = cross(dx, dy);
  n = length(n) > 1e-20 ? normalize(n) : vec3(0.0, 0.0, 1.0);
  // (no occlusion on a patch (CARRY_Z): its 9 x 9 neighbours span radii many times apart, not a neighbourhood)
  float ao = uPatch > 0.5 ? 1.0 : landAO(p, c);
  tfOut = vec4(n, ao + 2.0 * float((jX ? 1 : 0) + (jY ? 2 : 0) + (jD ? 4 : 0)));
}
`;
  const LAND_CARRY_NRM_VS = LAND_CARRY_NRM(false), LAND_CARRY_NRM_FS = LAND_CARRY_NRM(true);
  // its draw: two triangles a cell (gl_VertexID), each corner at its moved place in the block over uBox; a triangle
  // with a corner not finite, an edge over uLim on the plane (torn across a cut or a pole of the glide's map) or a
  // height step over uStep (a cut of G, which the edge passes split at rest) is left out. uStep is 0.3 H for the
  // heights Re F and Im F when the height's stages can cut (carryStep), where they step; ln |F| and |F| do not (a branch
  // changes F's phase, not its size), nor does a height without a cut, and there a steep wall is drawn as at rest (uStep
  // infinite). vZ is the point of plane s, where the fragment stage
  // evaluates G exactly (LAND_FS's carry form). The box's grid (uPolar 0) leaves out a triangle whose corners all lie in
  // one of the uDiscN discs uDisc (x, y, r: a seamed patch's, svPatchSeam): that patch draws them, ended along the map's
  // cut, where a box cell would straddle the cut and its corner's shading would show the box's edge. A patch with uDup
  // (n.x, n.y, half-width, 1: the outer far ring of a periodic carry, svLandFar) has its columns on the two arcs outside
  // the strip within the half-width of its centre across the period (CARRY_ZIN, svPatchZ), and leaves out the cells
  // between its gap column uGap (dupGap) and the next, which span that strip: copies of points the box and the inner ring
  // draw finer. A far ring's second pass leaves out what the box and the pole patches draw (CARRY_ALONE, 03-carry-far.js).
  // A triangle with an edge across a jump of the carry's map (LAND_CARRY_NRM_VS's bits in uT2's w: an edge whose step on
  // the plane is over CARRY_JUMP_J times its neighbours' along the same line, and over CARRY_JUMP_PX at the fitted scale)
  // is left out: the slit along a cut whose banks land within uLim, which a kept triangle would bridge. (jumpsAt: a grid
  // point's bits; a triangle's edges are V0 -> V1, +x of V0 (hf 0) or its diagonal, V1 -> V2, +y of V1 (hf 0) or +x of V2,
  // and V0 -> V2, the diagonal of V0 (hf 0) or its +y). These rules are keptTri's (carryKeep), which the refinement's
  // levels pass reads too, and a still frame's refined cells are drawn by carryRefinedVS (carryRf, carryRefine). stand: the stand-in's
  // draw (the CPU's grid in the textures, no chain): vW is the node's value in the height plane (uStandW), which LAND_FS's stand form
  // colours from
  // (vZq: vZ at the centroid of the pixel's covered samples, which LAND_FS's carry colour reads across a branch's jump)
  // uCullAt above 0: the draw is another sheet's copy's piece, flag uCullAt - 1 of uCull (CULL_PAST, 03-carry-cull.js); where
  // the flag finds the piece's places all past one side of the block, every triangle is one pastBlock or keptTri leaves out,
  // and no vertex of it is placed (the triangles' work, not the vertices', is saved)
  // (its position invariant, and the outputs the depth reads (vZ, vPos, vDrawn: carryDepth): the carried surface's
  // program and its depth-only one, landCarryZ, which the fading copies' depth pass draws, are separate programs that
  // must draw the same depth)
  const LAND_CARRY_VS = (stand = false) => REFINE + `
uniform int uN; uniform vec4 uSrc; uniform float uH; uniform mat4 uMVP;${stand ? ' uniform highp sampler2D uStandW;' : ''}
uniform highp sampler2D uCull; uniform int uCullAt;
invariant gl_Position;
out vec2 vZ; out vec2 vW; out vec3 vPos; out vec3 vNor; out float vAO; out vec3 vBary; out float vDrawn; centroid out vec2 vZq;
flat out vec3 vEdge; flat out vec3 vBoxE;
invariant vZ; invariant vPos; invariant vDrawn;
` + CARRY_Z + carryKeep() + carryRefinedVS() + CULL_PAST + glsl`
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vEdge = vec3(0.0); vBoxE = vec3(0.0); vW = vec2(0.0);
  if (uRef == 1) { refined(); return; }
  if (uCullAt > 0 && cullPast(uCull, uCullAt - 1)) return;
  int M = uN - 1;
  int tri = gl_VertexID / 3, k = gl_VertexID - 3 * tri, cell = tri / 2, hf = tri - 2 * cell;
  ivec2 c = ivec2(cell % M, cell / M);
  if (uRefOn == 1 && lvRaw(c) != 0) return;
  vec4 t0, t1, t2;
  if (!keptTri(c, hf, t0, t1, t2) || pastBlock(t0, t1, t2)) return;
  ivec2 V0 = c, V1 = hf == 0 ? c + ivec2(1, 0) : c + ivec2(1, 1), V2 = hf == 0 ? c + ivec2(1, 1) : c + ivec2(0, 1);
  ivec2 V = k == 0 ? V0 : (k == 1 ? V1 : V2);
  vec4 t = k == 0 ? t0 : (k == 1 ? t1 : t2), nv = texelFetch(uT2, V, 0);
  vZ = carryZ(vec2(V)); vZq = vZ; vDrawn = drawnD(vZ);${stand ? '\n  vW = texelFetch(uStandW, V, 0).xy;' : ''}
  vPos = carryWorld(t.xy, t.z);
  vNor = nv.xyz; vAO = nv.w - 2.0 * floor(0.5 * nv.w);
  vBary = k == 0 ? vec3(1.0, 0.0, 0.0) : (k == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0));
  gl_Position = uMVP * vec4(vPos, 1.0);
}
`;
