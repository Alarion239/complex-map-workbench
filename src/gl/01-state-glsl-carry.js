  // ---------------- the carried colour's fragment stages and the cut fill's mask -------------------------------------
  // The colour carried by the points, the fragment stage of the region meshes' carry (REGION_VS's carry option), of the
  // pre-mapped meshes' (PRE_VS) and of the globe's (CARRY_GLOBE_VS): the colour plane's colour at the image of the point
  // p of plane s there, G = chainRange(p, uGs, uGt) (the plot's style, dcolor), exact at every fragment; id: plane s is
  // the colour plane (G the identity), a stage without the chain. Where the map from plane s folds (several points on
  // one pixel past the colour plane), the inverse path's sheet key of the point (PRE_KEY, its depth) picks the one the
  // exact image shows, not the mesh's order
  // (key false: no key here, the vertex stage's depth orders the sheets: REGION_VS's carry option)
  // (pre: a pre-mapped mesh's vP, PAT_PRE's (ln |z|, arg z) * 16 / tau, or z itself where uPreZ is 1 (graph paper's
  // mesh) or vCart is 1 (a triangle about z = 0), or u = 1/z where vCart is 2 (about z = infinity), turned back into the
  // source point; clip: REGION_VS's sheet option's vSide, a fragment past a cut its triangle's branch was continued
  // across left out)
  // (centroid: vP read at the centroid of the pixel's covered samples, as REGION_VS's carry option writes it unless its
  // centre option is set, and the colour read where 03-carry-centre.js says (CARRY_CENTRE_DECL, CARRY_CENTRE_FS); the
  // key reads vPk, the pixel centre's, in every pass of the resolve alike. Otherwise at the pixel centre, as PRE_VS and
  // CARRY_GLOBE_VS write it (the two stages' qualifiers must match for the program to link): exact where the places are
  // linear across a triangle's edge, the grid's identity)
  // The carried colour of a point sa of plane s: dcolor of the stages (uGs, uGt] at sa. cz: the Cauchy style's variant (the
  // flat plane's carried colour while the style is Cauchy, CARRY_CAUCHY): with uCT >= 0 it is the Cauchy integral's colour at
  // sa instead, F the stages (0, uCT] (the whole chain, uCT its length): the one chain call serves both, the range chosen
  // by uCT, and the curve's edges and poles are those of the plot on plane z. Without cz the program has none of it
  // (w, with pre: the colour plane's point comes with the mesh, vW in the form vWm gives (PRE_VS's w option), mapped on
  // the CPU: a stage without the chain, the stand-in while its programs link)
  // (tri: the lip of the meshes' yield to the strips from the triangle's side, vLipS, REGION_VS's carry option's, where it is
  // not from sa's side: LIP_YIELD_AT, LIP_SIDE_DECL)
  const CARRY_FS = (id, key = true, pre = false, clip = false, centroid = false, cz = false, w = false, tri = false) => `
uniform int uGs; uniform int uGt;${cz ? ' uniform int uCT; uniform vec2 uEdgeO;' : ''}${LIP_YIELD_DECL}${tri ? LIP_SIDE_DECL : ''}
${key ? PRE_KEY_DECL + PRE_KEY_RES : ''}${centroid ? 'centroid in vec2 vP; in vec2 vPk;' + CARRY_CENTRE_DECL : 'in vec2 vP;'}${w ? ' in vec2 vW; flat in float vWm;' : ''}
${cz ? CAUCHY_CORE('sw', 'uCEdges') + CARRY_W : ''}${pre ? 'uniform int uPreZ; flat in float vCart;' + (key ? ' ' + PRE_FAR_DECL : '') + '\n' + PRE_SRC : ''}${w ? CINV : ''}${clip ? 'in float vSide;\nflat in float vSideTol;\n' : ''}out vec4 o;
void main() {
${clip ? '  if (vSide < -vSideTol) discard;\n' : ''}  vec2 sa = ${pre ? 'uPreZ == 1 || (vCart > 0.5 && vCart < 1.5) ? vP : vCart > 1.5 ? preInv(vP) : preSrc(vP)' : 'vP'};${centroid ? CARRY_CENTRE_FS : ''}${tri ? LIP_YIELD_AT(centroid ? 'vPk' : 'sa', 'vLipS') : LIP_YIELD_AT(centroid ? 'vPk' : 'sa')}
${key ? (pre ? PRE_FAR_EARLY(FAR_CARRY_O) : '') + (centroid ? '  {\n  vec2 sa = vPk;\n' : '') + PRE_KEY + (pre ? PRE_FAR(FAR_CARRY_O) : '') + '  if (uKRes.x == 1) { o = vec4(sa - 0.5 * (uKWin.xy + uKWin.zw), vKErr, abs(vKDz)); return; }\n' + (centroid ? '  }\n' : '') : ''}${cz ? `  bool cz = uCT >= 0;
  vec2 sw = carryW(sa);
  o = vec4(cz ? cauchyCol(sa, sa - uEdgeO, sw) : dcolor(sw), 1.0);` : `  o = vec4(${centroid ? `dcolorK(${id ? 'sa' : 'chainRange(sa, uGs, uGt)'}, sa, ext)` : `dcolor(${w ? 'vWm > 1.5 ? cinv(vW) : vWm > 0.5 ? vW : preSrc(vW)' : id ? 'sa' : 'chainRange(sa, uGs, uGt)'})`}, 1.0);`}
}
`;
  // TEST-HOOK (dropped from the published page by build.py)
  // (05-frames-2d-draws.js' source readback, srcVariant) a $src variant of a CARRY_FS program: CARRY_SRC_DECL after its
  // output's declaration, CARRY_SRC_OUT the last line of its main: the fragment's source point sa (plane s), its depth and
  // the draw's index (uSrcI, from 1) in place of the colour
  const CARRY_SRC_DECL = 'uniform float uSrcI;', CARRY_SRC_OUT = '  o = vec4(sa, gl_FragCoord.z, uSrcI);\n';
  // TEST-HOOK
  // the carried colour on the globe: the whole sphere of plane s as a grid of uN cells in (phi, theta), z =
  // tan(theta / 2) e^(i phi) from z = 0 (theta 0) to |z| = 1 / uPole (theta near pi; infinity itself has no finite
  // point), each cell two triangles, drawn without buffers. A vertex places its triangle's three corners by mapPoint
  // (the glide's map from plane s) lifted to the sphere, so the triangle is the same in all three; one torn across a
  // cut or a pole (a non-finite corner, or a chord over uLim on the sphere) is collapsed out of the picture. vP: the
  // point of plane s, where the fragment stage evaluates the map into the colour plane; vNor, vPos: the lifted point
  // (the globe's light, and which side faces the camera).
  // the radius the carried globe is drawn at, a hair over the unit sphere so it lies over the globe's own line work
  const GLOBE_SHELL = '1.002';
  // A sheet copy's triangle that lies wholly under the principal sheet's cover (copyCover, 06-carry-globe-mask.js) is
  // left out before it is rasterised, as a triangle over uLim is (coverCull). Its three vertices compute its three corners
  // alike and so decide alike, and a left-out triangle is the degenerate one, all three vertices at the one clip point
  // (2, 2, 2, 1) outside the view volume, which the clipper drops whole. Only a whole triangle is left out: the box of
  // the pixels it can touch (its corners' pixels, the corners moved out by 1/16 px, the rasteriser's snapping of a
  // vertex at GL ES 3.0's least SUBPIXEL_BITS of 4, and the cover's erosion uCoverAt.z more on every side) must be
  // covered at every texel of the cover, which the cover's min-pyramid uCover
  // answers with four texels at the level where the box spans at most two, fetched at that level given explicitly
  // (texelFetch, HLSL's Load: a vertex stage has no derivatives for an implicit level; textureLod at the same level and
  // texel centres read other texels on ANGLE's Vulkan back end over llvmpipe, and left out triangles the cover does not
  // cover). uCoverAt: the viewport's size (px), the erosion, the pyramid's top level (0: no cover, nothing left out)
  const COVER_CULL_VS = `uniform highp sampler2D uCover; uniform vec4 uCoverAt;
bool coverCull(vec3 a, vec3 b, vec3 c) {
  if (uCoverAt.w < 0.5) return false;
  vec4 p0 = uMVP * vec4(a * ${GLOBE_SHELL}, 1.0), p1 = uMVP * vec4(b * ${GLOBE_SHELL}, 1.0), p2 = uMVP * vec4(c * ${GLOBE_SHELL}, 1.0);
  if (p0.w <= 0.0 || p1.w <= 0.0 || p2.w <= 0.0) return false;
  vec2 s0 = (p0.xy / p0.w * 0.5 + 0.5) * uCoverAt.xy, s1 = (p1.xy / p1.w * 0.5 + 0.5) * uCoverAt.xy, s2 = (p2.xy / p2.w * 0.5 + 0.5) * uCoverAt.xy;
  vec2 lo = floor(min(s0, min(s1, s2)) - 0.0625) - uCoverAt.z, hi = floor(max(s0, max(s1, s2)) + 0.0625) + uCoverAt.z;
  if (lo.x < 0.0 || lo.y < 0.0 || hi.x >= uCoverAt.x || hi.y >= uCoverAt.y) return false;
  ivec2 l = ivec2(lo), h = ivec2(hi);
  int lv = -1;
  for (int k = 0; k <= 8; k++) if (lv < 0 && (h.x >> k) - (l.x >> k) <= 1 && (h.y >> k) - (l.y >> k) <= 1) lv = k;
  if (lv < 0 || float(lv) > uCoverAt.w) return false;
  ivec2 a0 = l >> lv, a1 = h >> lv;
  for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++)
    if (texelFetch(uCover, ivec2(i == 0 ? a0.x : a1.x, j == 0 ? a0.y : a1.y), lv).r < 0.5) return false;
  return true;
}
`;
  const CARRY_GLOBE_VS = LIFT + `
uniform mat4 uMVP; uniform ivec2 uN; uniform float uLim; uniform float uPole;
out vec2 vP; out vec3 vNor; out vec3 vPos; flat out float vKErr; flat out float vKDz;
${COVER_CULL_VS}void main() {
  vKErr = 0.0; vKDz = 0.0;
  int tri = gl_VertexID / 3, cn = gl_VertexID - 3 * tri, cell = tri / 2, hf = tri - 2 * cell;
  ivec2 c = ivec2(cell % uN.x, cell / uN.x);
  vec3 q0 = vec3(0.0), q1 = q0, q2 = q0;
  vec2 p = vec2(0.0);
  bool ok = true;
  for (int k = 0; k < max(3, uNoUnroll); k++) {
    if (k >= 3) break;
    ivec2 o = k == 0 ? ivec2(0) : k == 1 ? (hf == 0 ? ivec2(1, 0) : ivec2(1, 1)) : (hf == 0 ? ivec2(1, 1) : ivec2(0, 1));
    ivec2 g = c + o;
    float ph = 6.28318531 * float(g.x) / float(uN.x), th = min(float(g.y) / float(uN.y), 1.0) * (3.14159265 - 2.0 * atan(uPole));
    vec2 pk = tan(0.5 * th) * vec2(cos(ph), sin(ph)), w = mapPoint(pk);
    if (!cfin(w)) ok = false;
    vec3 qk = lift(cfin(w) ? w : vec2(0.0));
    if (k == 0) q0 = qk; else if (k == 1) q1 = qk; else q2 = qk;
    if (k == cn) p = pk;
  }
  ok = ok && length(q0 - q1) <= uLim && length(q1 - q2) <= uLim && length(q2 - q0) <= uLim && !coverCull(q0, q1, q2);
  vec3 q = cn == 0 ? q0 : cn == 1 ? q1 : q2;
  vP = p; vNor = q; vPos = q * ${GLOBE_SHELL};
  gl_Position = ok ? uMVP * vec4(q * ${GLOBE_SHELL}, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
  // its fragment stage: CARRY_FS on the globe (needs SHADE_GLOBE, TIERS and SPHERE_LINES): the side away from the camera left out, so the sheet
  // key (PRE_KEY's depth) orders only the sheets that land on the visible side, and the colour under the globe's graticule
  // (at the lifted point) and light, as the globe's phase portrait draws it; uGraticule 0 leaves the graticule out
  const CARRY_GLOBE_FS = (id) => {
    let t = CARRY_FS(id);
    for (const [a, b] of [
      ['in vec2 vP;\n', 'in vec2 vP; in vec3 vNor; in vec3 vPos;\nuniform vec3 uEye; uniform float uGraticule;\n'],
      ['void main() {\n', 'void main() {\n  vec3 vv = normalize(uEye - vPos);\n  if (dot(vNor, vv) < 0.0) discard;\n'],
      [`  o = vec4(dcolor(${id ? 'sa' : 'chainRange(sa, uGs, uGt)'}), 1.0);`, `  vec3 nn = normalize(vNor);
  float net, re, eq;
  sphereLines(nn, net, re, eq);
  net *= uGraticule; re *= uGraticule; eq *= uGraticule;
  o = vec4(toSrgb(shade(toLin(phaseLines(dcolor(${id ? 'sa' : 'chainRange(sa, uGs, uGt)'}), net, re, eq)), nn, vv, 1.0)), 1.0);`],
    ]) {
      if (!t.includes(a)) throw new Error('CARRY_GLOBE_FS: ' + a.slice(0, 40));
      t = t.split(a).join(b);
    }
    return t;
  };
  // the principal sheet's cover (copyCover's pass): CARRY_GLOBE_VS's triangles, a fragment where the principal sheet's
  // own fragment stage keeps one (the side away from the camera left out, as CARRY_GLOBE_FS leaves it out), 1 in red
  const COVER_MARK_FS = `in vec3 vNor; in vec3 vPos;
uniform vec3 uEye;
out vec4 o;
void main() {
  vec3 vv = normalize(uEye - vPos);
  if (dot(vNor, vv) < 0.0) discard;
  o = vec4(1.0);
}
`;
  // a level of the cover's min-pyramid (copyCover's): each texel the least of the 2 x 2 texels of the level below, the
  // texture's base level (uPyr's TEXTURE_BASE_LEVEL, set to the level below while this one is drawn)
  const COVER_MIN_FS = `uniform highp sampler2D uPyr;
out vec4 o;
void main() {
  ivec2 p = 2 * ivec2(gl_FragCoord.xy);
  o = vec4(min(min(texelFetch(uPyr, p, 0).r, texelFetch(uPyr, p + ivec2(1, 0), 0).r), min(texelFetch(uPyr, p + ivec2(0, 1), 0).r, texelFetch(uPyr, p + ivec2(1, 1), 0).r)));
}
`;
  // the cut fill's mask: REGION_VS's own option's fragments, drawn into the depth alone (no colour) before the fill's
  // colour program draws the same triangles with the depth test EQUAL. A fragment of a torn triangle (vTorn) is kept
  // only where the map sends its own source point vP, or one of the four diagonal points (+-1/4, +-1/4) of a pixel off
  // it (by the rates across the pixel of vPk, vP at the pixel centre, and of vW), within vWTol of the place vW drawn
  // there: the seam where a triangle torn across a cut meets the other side is the cut's image, and a pixel the cut's
  // image crosses is drawn when any of the five lands on this side, as the exact frame covers it in part (the image's
  // boundary against paper); the depth, the sheet key of the fragment's source point, then lets the colour program draw
  // only the fragment kept in front. One chain (mapPoint), none of the colour's: a fragment stage with two inlined
  // chains links many times slower
  // (key: the depth is the sheet key of the fragment's source point, as CARRY_FS's with a key, for the carried colour's
  // layers: GLR.carryLayers)
  const CARRY_MASK_FS = (key) => `
${key ? PRE_KEY_DECL + PRE_KEY_RES : ''}centroid in vec2 vP; in vec2 vPk; in vec2 vW;
flat in float vWTol; flat in float vTorn;
out vec4 o;
void main() {
  vec2 px = dFdx(vPk), py = dFdy(vPk), wx = dFdx(vW), wy = dFdy(vW);
  bool on = vTorn < 0.5;
  for (int i = 0; i < 5 && !on; i++) {
    vec2 f = i == 0 ? vec2(0.0) : 0.5 * vec2(float((i - 1) & 1), float((i - 1) >> 1)) - 0.25;
    vec2 d = mapPoint(vP + px * f.x + py * f.y) - vW - wx * f.x - wy * f.y;
    on = abs(d.x) <= vWTol && abs(d.y) <= vWTol;
  }
  if (!on) discard;
${key ? '  vec2 sa = vPk;\n' + PRE_KEY : ''}  o = vec4(0.0);
}
`;
  // The map cache's pass as a fragment pass (tfRegion where floats can be drawn into; runPts, 04-tex-pass.js): pixel i
  // of the W x H RG32F target, row by row, is the point TF_REGION_VS's point pass writes there (TF_EMIT: template point
  // i % uP of instance i / uP), its triangle's corners (aAB, aC) from the mesh's texture (two RGBA32F texels an instance,
  // uRtW wide, as the target: meshTexOf) and its template point from the template's (uTpl), mapped by the same arithmetic: the same
  // places as the point pass (bit for bit on llvmpipe). A pixel past the mesh's points is never read, as a point pass's
  // texel past its count; one whose instance the mesh's texture does not hold writes 0
  const TF_REGION_FS = `
uniform highp sampler2D uMesh; uniform highp sampler2D uTpl; uniform int uP; uniform int uRtW;
vec4 aAB; vec2 aC;
${SRC}
${BARY}
out vec4 o;
void main() {
  int i = int(gl_FragCoord.y) * uRtW + int(gl_FragCoord.x);
  int n = i / uP, j = i - n * uP, m = 2 * n;
  ivec2 sz = textureSize(uMesh, 0);
  if (m + 1 >= sz.x * sz.y) { o = vec4(0.0); return; }
  aAB = texelFetch(uMesh, ivec2(m % uRtW, m / uRtW), 0);
  aC = texelFetch(uMesh, ivec2((m + 1) % uRtW, (m + 1) / uRtW), 0).xy;
  o = vec4(mapPoint(srcOf(bary(texelFetch(uTpl, ivec2(j, 0), 0).xy))), 0.0, 1.0);
}
`;
  // The fill's point pass as a fragment pass (fillPts where floats can be drawn into; fillPoints): pixel i of the W x H
  // RGBA32F target, row by row, is the point FILL_PTS_VS writes there (point v = i % uP of instance n = i / uP: point
  // k = v % 4 of sub-triangle t = v / 4), by the same cull and arithmetic, its triangle's corners from the mesh's
  // texture (meshTexOf) and its skip flag from the skip's (uSkipT, skipTexOf), both uRtW wide as the target: the same values as
  // the point pass (bit for bit on llvmpipe). A point the cull drops, and a pixel past the uCount points, write 0
  const FILL_PTS_FS = glsl`
uniform highp sampler2D uMesh; uniform highp sampler2D uSkipT; uniform int uCount;
vec4 aAB; vec2 aC;
uniform vec2 uSub[12];
uniform vec4 uSubI[4];
uniform float uKPx; uniform float uKLim; uniform vec4 uKWin;
uniform highp sampler2D uW; uniform int uCW; uniform int uCStride;
uniform int uP; uniform int uRtW;
uniform int uFPass; uniform highp sampler2D uFA;
${SRC}
${BARY}
${VALID}
int inst;
vec2 WC(float k) { int i = inst * uCStride + int(k + 0.5); return texelFetch(uW, ivec2(i % uCW, i / uCW), 0).xy; }
vec4 FA(int i) { return texelFetch(uFA, ivec2(i % uRtW, i / uRtW), 0); }
${ON_CENTRE}${IN_KWIN}${FILL_DRAWN}out vec4 o;
void main() {
  int i = int(gl_FragCoord.y) * uRtW + int(gl_FragCoord.x);
  o = vec4(0.0);
  if (i >= uCount) return;
  inst = i / uP;
  int v = i - inst * uP, t = v / 4, k = v - 4 * t, m = 2 * inst;
  aAB = texelFetch(uMesh, ivec2(m % uRtW, m / uRtW), 0);
  aC = texelFetch(uMesh, ivec2((m + 1) % uRtW, (m + 1) / uRtW), 0).xy;
  float aSkip = texelFetch(uSkipT, ivec2(inst % uRtW, inst / uRtW), 0).x;
  vec4 I = uSubI[t];
  vec2 s0 = bary(uSub[3 * t]), s1 = bary(uSub[3 * t + 1]), s2 = bary(uSub[3 * t + 2]);
  if (aSkip > 0.5 || fillDrawn(WC(I.x), WC(I.y), WC(I.z), WC(I.w), inKWin(srcOf(s0), srcOf(s1), srcOf(s2)))) return;
  vec2 zc = srcOf((s0 + s1 + s2) / 3.0);
  if (uFPass == 1) {
    int b = inst * uP + 4 * t;
    vec4 a0 = FA(b), a1 = FA(b + 1), a2 = FA(b + 2);
    float te = uKPx + 0.25 * longest(a0.xy, a1.xy, a2.xy);
    bool o0 = !(len2(a0.xy - WC(I.x)) <= te), o1 = !(len2(a1.xy - WC(I.y)) <= te), o2 = !(len2(a2.xy - WC(I.z)) <= te);
    if (a0.w < 0.5 || !(o0 || o1 || o2)) return;
    zc = srcOf(o0 ? s0 : (o1 ? s1 : s2));
  }
  float side;
  vec2 w = onCentreSheet(zc, k == 0 ? s0 : (k == 1 ? s1 : (k == 2 ? s2 : (s0 + s1 + s2) / 3.0)), side);
  o = vec4(w, side, 1.0);
}
`;
  // the carried colour's layers (GLR.carryLayers): uL's layers 0 .. uN-1 front to back, alpha a layer's cover of the pixel
  // (1 where it covers it, a strip's share across a cut's image, #2916), composited as the exact pass does: each layer at
  // uA, the farthest opaque, each by its cover (comp(n): the first n layers so). A frame mid-fade (a frame at rest after a
  // moving one, a moving frame at the press or before it arrives) is the mix of a base and all uN's composite by
  // uSettle (0: the base, colour and alpha): the composite of uM of them, or with uW0 in (0, 1) the mix of uM's and
  // uM + 1's by uW0 (a frame at rest after a moving frame that was itself mid-fade)
  const CARRY_LAYERS_FS = `
uniform highp sampler2DArray uL; uniform int uN, uM; uniform float uA, uSettle, uW0;
out vec4 o;
vec4 comp(ivec2 p, int n) {
  vec3 C = vec3(0.0);
  float T = 1.0;
  vec4 cur = texelFetch(uL, ivec3(p, 0), 0);
  for (int j = 0; j < 8; j++) {
    if (j >= n || !(cur.a > 0.0)) break;
    vec4 nxt = j + 1 < n ? texelFetch(uL, ivec3(p, j + 1), 0) : vec4(0.0);
    float a = (nxt.a > 0.0 ? uA : 1.0) * cur.a;
    C += T * a * cur.rgb;
    T *= 1.0 - a;
    cur = nxt;
  }
  return vec4(C, 1.0 - T);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 r = comp(p, uN);
  if (!(uM < uN && uSettle < 1.0)) { o = r; return; }
  vec4 b = comp(p, uM);
  o = mix(uW0 > 0.0 ? mix(b, comp(p, uM + 1), uW0) : b, r, uSettle);
}
`;
  // The globe's light, in place of SHADE in every program that draws on the sphere (the globe, its phase
  // portrait, the lifted and pre-mapped regions, the inverse pass), with the same shade() so their bodies are shared.
  // On the sphere the colour is the data (arg F and |F|, a shape's fill) and a sphere has no up, so turning it must not
  // change how readable a region is: the key light follows the camera (uKeyDir, a little above and to the left of the
  // eye: globeLight in 06-draws-3d.js), the ambient is even (no sky and ground), the highlight is small and weak, and
  // the limb darkens by at most 15 % for roundness. The face we look at shows its colour at about full strength, the
  // limb away from the key at about 0.68 of it (linear light), from every side. ao is unused (no occlusion on a ball).
  const SHADE_GLOBE = glsl`
uniform vec3 uKeyDir;
vec3 shade(vec3 alb, vec3 n, vec3 v, float ao) {
  float s = 1.0;
  if (dot(n, v) < 0.0) { n = -n; s = 0.6; }   // back faces: flipped normal at 0.6
  float ndl = max(dot(n, uKeyDir), 0.0);
  float e = 1.0 - max(dot(n, v), 0.0);
  vec3 c = alb * ((0.80 + 0.22 * ndl) * (1.0 - 0.15 * e * e));
  vec3 h = normalize(uKeyDir + v);
  c += 0.05 * pow(max(dot(n, h), 0.0), 96.0);
  return c * s;
}
`;
