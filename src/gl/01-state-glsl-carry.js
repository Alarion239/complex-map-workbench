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
  // CARRY_NEWTON (CARRY_FS's nc: the region meshes' carry without sheets, REGION_VS's vWc and vCell): the source point read
  // for the sheet key, corrected to the pixel's own place. The fragment's source point p is interpolated linearly across
  // its triangle, which is off by up to |f''| h^2 / (8 |f'|) (h the triangle's source edge); where two sheets' keys nearly
  // tie (two points at nearly the same distance from the key's centre, #3250), that error orders them wrongly along the
  // triangles' edges. vWc, the triangle's places interpolated, is the pixel's own place w exactly (the position is
  // linear in it), so p is moved by at most NEWTON_N Newton steps on the map, p += J^-1 (w - f(p)), J f's own Jacobian by
  // forward differences nh long, half a pixel's source size (shorter ones lose to float32's cancellation; the triangle's
  // own linear map, a chord, converges too slowly in the stretched cells far from the window). nh and npx, a pixel's size
  // in w, are taken at the top of main, before any discard: a quad's derivatives are undefined once one of its fragments
  // is discarded. A triangle whose key the interpolation moves by under NEWTON_KERR steps (vKErr, REGION_VS's bound) is
  // read as it is, with no evaluation of the map. The steps stop once the residual is under NEWTON_TOL px. A step is taken only where it lowers the
  // residual, else its half once. p is kept in the triangle's source cell dilated by one cell (vCell), so a step does not
  // run off to a far sheet's points; at a fold, where two sheets meet within the cell, it may land on the other's, whose key
  // there is the same (the keys are continuous). uKRes.z 1: no correction, a test hook's. The residual left is under half
  // a pixel on #3250's scene, [z^5 + z, Cayley], at x1/4, x1 and x4
  const CARRY_NEWTON = `in vec2 vWc; flat in vec4 vCell; in vec2 vU2; flat in vec4 vQa; flat in vec4 vQb;
const int NEWTON_N = 2; const float NEWTON_TOL = 0.05;
vec2 kMul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 carryNewton(vec2 p, float nh, float npx) {
  if (uKRes.z != 0) return p;
  vec2 u = kMul(vWc - vQa.xy, vQa.zw);
  p += kMul(vQb.xy, kMul(u, u) - vU2);
  if (vQb.z == 0.0) return p;
  vec2 d = vCell.zw - vCell.xy, lo = vCell.xy - d, hi = vCell.zw + d, r = vWc - mapPoint(p);
  for (int i = 0; i < NEWTON_N; i++) {
    if (length(r) < NEWTON_TOL * npx) break;
    vec2 f = vWc - r, jx = (mapPoint(p + vec2(nh, 0.0)) - f) / nh, jy = (mapPoint(p + vec2(0.0, nh)) - f) / nh;
    vec2 ab = vec2(r.x * jy.y - r.y * jy.x, jx.x * r.y - jx.y * r.x) / (jx.x * jy.y - jx.y * jy.x);
    if (!cfin(ab)) break;
    vec2 q = clamp(p + ab, lo, hi), rq = vWc - mapPoint(q);
    if (!(cfin(rq) && length(rq) < length(r))) { q = clamp(p + 0.5 * ab, lo, hi); rq = vWc - mapPoint(q); }
    if (!(cfin(rq) && length(rq) < length(r))) break;
    p = q; r = rq;
  }
  return p;
}
`;
  // (cont: the key's depth unstepped, as REGION_VS writes it at the vertices, preKeyDepth's stepped false: two nearly tied
  // keys then keep their order while the frame moves on, where the stepped key's rounding turns it back and forth as
  // both cross its half steps; the layered and resolved programs keep the stepped key their passes compare)
  const PRE_KEY_CONT = PRE_KEY.replace('preKeyDepth(sa, true)', 'preKeyDepth(sa, false)');
  const CARRY_FS = (id, key = true, pre = false, clip = false, centroid = false, cz = false, w = false, nc = false, cont = false) => `
uniform int uGs; uniform int uGt;${cz ? ' uniform int uCT; uniform vec2 uEdgeO;' : ''}${LIP_YIELD_DECL}
${key ? PRE_KEY_DECL + PRE_KEY_RES : ''}${centroid ? 'centroid in vec2 vP; in vec2 vPk;' + CARRY_CENTRE_DECL : 'in vec2 vP;'}${w ? ' in vec2 vW; flat in float vWm;' : ''}
${cz ? CAUCHY_CORE('sw', 'uCEdges') + CARRY_W : ''}${pre ? 'uniform int uPreZ; flat in float vCart;\n' + PRE_SRC : ''}${w ? CINV : ''}${clip ? 'in float vSide;\nflat in float vSideTol;\n' : ''}out vec4 o;
${nc ? CARRY_NEWTON : ''}void main() {
${nc ? `  float nh = 0.5 * max(length(dFdx(${centroid ? 'vPk' : 'vP'})) + length(dFdy(${centroid ? 'vPk' : 'vP'})), 1e-20), npx = max(length(dFdx(vWc)), length(dFdy(vWc)));\n` : ''}${clip ? '  if (vSide < -vSideTol) discard;\n' : ''}  vec2 sa = ${pre ? 'uPreZ == 1 || (vCart > 0.5 && vCart < 1.5) ? vP : vCart > 1.5 ? preInv(vP) : preSrc(vP)' : 'vP'};${centroid ? CARRY_CENTRE_FS : ''}${LIP_YIELD_AT(centroid ? 'vPk' : 'sa')}
${key ? (centroid || nc ? '  {\n  vec2 sa = ' + (nc ? `carryNewton(${centroid ? 'vPk' : 'vP'}, nh, npx)` : 'vPk') + ';\n' : '') + (cont ? PRE_KEY_CONT : PRE_KEY) + '  if (uKRes.x == 1) { o = vec4(sa - 0.5 * (uKWin.xy + uKWin.zw), 0.0, 0.0); return; }\n' + (centroid || nc ? '  }\n' : '') : ''}${cz ? `  bool cz = uCT >= 0;
  vec2 sw = carryW(sa);
  o = vec4(cz ? cauchyCol(sa, sa - uEdgeO, sw) : dcolor(sw), 1.0);` : `  o = vec4(${centroid ? `dcolorK(${id ? 'sa' : 'chainRange(sa, uGs, uGt)'}, sa, ext)` : `dcolor(${w ? 'vWm > 1.5 ? cinv(vW) : vWm > 0.5 ? vW : preSrc(vW)' : id ? 'sa' : 'chainRange(sa, uGs, uGt)'})`}, 1.0);`}
}
`;
  // the carried colour on the globe: the whole sphere of plane s as a grid of uN cells in (phi, theta), z =
  // tan(theta / 2) e^(i phi) from z = 0 (theta 0) to |z| = 1 / uPole (theta near pi; infinity itself has no finite
  // point), each cell two triangles, drawn without buffers. A vertex places its triangle's three corners by mapPoint
  // (the glide's map from plane s) lifted to the sphere, so the triangle is the same in all three; one torn across a
  // cut or a pole (a non-finite corner, or a chord over uLim on the sphere) is collapsed out of the picture. vP: the
  // point of plane s, where the fragment stage evaluates the map into the colour plane; vNor, vPos: the lifted point
  // (the globe's light, and which side faces the camera).
  // the radius the carried globe is drawn at, a hair over the unit sphere so it lies over the globe's own line work
  const GLOBE_SHELL = '1.002';
  const CARRY_GLOBE_VS = LIFT + `
uniform mat4 uMVP; uniform ivec2 uN; uniform float uLim; uniform float uPole;
out vec2 vP; out vec3 vNor; out vec3 vPos; flat out float vKErr; flat out float vKDz;
void main() {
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
  ok = ok && length(q0 - q1) <= uLim && length(q1 - q2) <= uLim && length(q2 - q0) <= uLim;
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
