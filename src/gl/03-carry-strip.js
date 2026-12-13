  // ---------------- the carried colour's strips along a cut's lips (#1108; drawn by 06-carry-strip.js) ----------------
  // A glide frame of the carried meshes leaves a sliver along the image of each lip of the source cut: every mesh, the
  // chain as it is and each of its copies, ends at its lip's chord, and the lip's image is curved, so no fragment falls
  // there and the plots under the meshes show through, a line a pixel wide or, where the meshes' cells are large, wedges
  // of several pixels. A strip of quads about that image, STRIP_HALF_PX device px to each side, draws there (wider than
  // the wedges: a fragment is kept only over its sheet's own point, so the width adds no other pixel).
  // A joint of the polyline is set off by one normal for the two quads that meet there: the bisector of the two segments'
  // normals scaled by 1 / cos(theta / 2), theta the turn (a miter: the quads share their edge to the bit and leave no
  // hairline or wedge on the outside of the turn), up to STRIP_MITER_MAX; a joint turning by more than
  // 2 acos(1 / STRIP_MITER_MAX), 151 degrees, keeps each quad's own normal (a wedge there). On the inside of a turn two
  // quads fold over one another where a segment is shorter than 32 tan(theta / 2) device px, and a pixel there is drawn by
  // both: a strip that blends its cover (aa) blends it twice. Its vertices are
  // points of the lip: the ray from 0 at uStripTh, STRIP_OFF radians to the uStripSide side, |z| log-spaced over uStripR
  // in uStripN segments, each placed by mapPoint; a segment with a place that is not finite, or longer than uStripLim
  // device px, is collapsed. vP is the lip point, interpolated along the segment.
  // Each fragment (CARRY_STRIP_FS) solves mapPoint(z) = w, w its pixel's point, by Newton's method from vP (the derivative
  // a forward difference along the cut's ray, so that it never straddles the cut, of a step relative to |z|, the distance
  // to the ray's branch point at 0; Newton's step held to half that distance, and an iterate past the ray put back on the
  // lip's side, uStripSide's, STRIP_OFF times |z| off it, where the sheet's map is continuous: where w is just past the lip's
  // image the iterates stay on the lip and converge by how far z moves), STRIP_ITERS steps at most (a bound no compiler can
  // know: the unrolled chain calls fail to link), and is kept only where it converges within half a pixel: there z is the
  // sheet's own point over the pixel, and the fragment takes its colour as CARRY_FS does, its depth the sheet key (PRE_KEY).
  // (STRIP_HALF_PX is written into the shader as a float literal: an integer there does not compile. STRIP_OFF: a point
  // nearer the ray than about 1e-6 of |z| is on either lip by rounding in the map's float32 trigonometry wherever the cut is
  // not along an axis, so a lip's points there are on the other lip's sheet. Its floor: the points within STRIP_OFF |z| of
  // the ray are out of the strips' reach, an image |f'| STRIP_OFF |z| wide: past half a pixel in a view zoomed about 500
  // times, for |z| and |f'| near 1, a seam that wide comes back)
  const STRIP_HALF_PX = 16, STRIP_MITER_MAX = 4, STRIP_ITERS = 8, STRIP_OFF = 1e-5;
  const CARRY_STRIP_VS = () => glsl`
uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uPx;
uniform float uStripTh; uniform float uStripSide; uniform vec2 uStripR; uniform int uStripN; uniform float uStripLim;
const float STRIP_OFF = ${STRIP_OFF.toExponential()}, STRIP_MITER_MAX = ${STRIP_MITER_MAX.toFixed(1)};
out vec2 vP;
flat out float vKErr; flat out float vKDz;
vec2 lipAt(int i) {
  float r = uStripR.x * pow(uStripR.y / uStripR.x, float(i) / float(uStripN)), a = uStripTh + sign(uStripSide) * STRIP_OFF;
  return r * vec2(cos(a), sin(a));
}
// a place in device px from the framebuffer's centre
vec2 devPx(vec2 p) { return ((p - uCenter) - uCenterLo) * uScale * 0.5 * uPx; }
void main() {
  vKErr = -1.0; vKDz = 0.0;
  // (corners of segment i, two triangles: (i, -), (i + 1, -), (i + 1, +); (i, -), (i + 1, +), (i, +). A corner is a joint j, i
  // or i + 1, of the lip's polyline, set off by the joint's own normal, the same for the two quads that meet there)
  int seg = gl_VertexID / 6, c = gl_VertexID - 6 * seg;
  bool atEnd = c == 1 || c == 2 || c == 4;
  float sd = c == 2 || c == 4 || c == 5 ? 1.0 : -1.0;
  int j = atEnd ? seg + 1 : seg;
  vec2 zj = lipAt(j), pj = mapPoint(zj), pa = mapPoint(lipAt(j - 1)), pb = mapPoint(lipAt(j + 1));
  vec2 qj = devPx(pj), da = qj - devPx(pa), db = devPx(pb) - qj;
  float La = length(da), Lb = length(db);
  vP = zj;
  // (the segments on either side of the joint, kept when their places are finite and not longer than uStripLim: the quad's
  // own is one of them)
  bool okA = j > 0 && cfin(pa) && cfin(pj) && La > 0.0 && La <= uStripLim, okB = j < uStripN && cfin(pj) && cfin(pb) && Lb > 0.0 && Lb <= uStripLim;
  if (!(atEnd ? okA : okB)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 ua = okA ? da / La : vec2(0.0), ub = okB ? db / Lb : vec2(0.0), u = atEnd ? ua : ub, n = vec2(-u.y, u.x);
  float miter = 1.0;
  if (okA && okB) {
    vec2 t = ua + ub;
    float lt = length(t);
    // (|ua + ub| = 2 cos(theta / 2): the joint's own values, the same bits in the two quads)
    if (lt >= 2.0 / STRIP_MITER_MAX) { n = vec2(-t.y, t.x) / lt; miter = 2.0 / lt; }
  }
  vec2 q = qj + sd * ${STRIP_HALF_PX.toFixed(2)} * miter * n;
  gl_Position = vec4(q / (0.5 * uPx), 0.0, 1.0);
}
`;
  // CARRY_FS (the key's, at the pixel centre) with the source point solved for at the pixel instead of read from vP
  const CARRY_STRIP_FS = () => {
    const fs = CARRY_FS(false, true, false, false, false);
    const solve = glsl`vec2 sa = vP; float stripCov = 1.0;
  {
    vec2 w = uCenter + uCenterLo + (gl_FragCoord.xy - 0.5 * uPx) * (2.0 / (uScale * uPx));
    float pxw = 2.0 / (uScale.x * uPx.x);
    vec2 ray = vec2(cos(uStripTh), sin(uStripTh));
    float side = sign(uStripSide);
    const float STRIP_OFF = ${STRIP_OFF.toExponential()};
    vec2 z = sa;
    bool ok = false;
    float dd = 0.0;
    for (int i = 0; i < max(${STRIP_ITERS}, uNoUnroll); i++) {
      vec2 fz = mapPoint(z) - w;
      vec2 e = 1e-3 * max(length(z), 1e-20) * ray;
      vec2 df = mapPoint(z + e) - w - fz;
      vec2 dq = vec2(dot(df, e), df.y * e.x - df.x * e.y) / dot(e, e);
      dd = dot(dq, dq);
      if (!(dd > 0.0)) break;
      vec2 st = vec2(dot(fz, dq), fz.y * dq.x - fz.x * dq.y) / dd;
      float sl = length(st), mx = 0.5 * length(z);
      if (sl > mx) st *= mx / sl;
      vec2 z0 = z;
      z -= st;
      // (an iterate past the cut's ray, or within STRIP_OFF of it, is put back on this lip's side of it)
      float along = dot(z, ray), across = ray.x * z.y - ray.y * z.x;
      if (along > 0.0 && across * side < STRIP_OFF * along) z = along * ray + side * STRIP_OFF * along * vec2(-ray.y, ray.x);
      if (length(z - z0) < 1e-5 * (1.0 + length(z))) { ok = true; break; }
    }
    float res = length(mapPoint(z) - w);
    if (!(ok && res <= 0.5 * pxw)) discard;
    // (d: the signed distance of the pixel's centre to the lip's image in px: inside, |f'(z)| times z's distance from the lip, the
    // ray put STRIP_OFF to this side; past it, where z stays on the lip, the residual. |uStripSide| 2: the fragment's cover of its
    // pixel is 0.5 + d)
    float al = dot(z, ray), ac = (ray.x * z.y - ray.y * z.x) * side;
    float d = ac > 1.5 * STRIP_OFF * al ? sqrt(dd) * (ac - STRIP_OFF * al) / pxw : -res / pxw;
    if (abs(uStripSide) > 1.5) stripCov = clamp(0.5 + d, 0.0, 1.0);
    // (uStripBand, device px: the fragment is kept only within this distance of the lip's image, on either side; 0 keeps the quad)
    if (uStripBand > 0.0 && abs(d) > uStripBand) discard;
    sa = z;
  }`;
    const col = 'chainRange(sa, uGs, uGt)), 1.0);';
    if (!fs.includes('vec2 sa = vP;') || fs.split(col).length !== 2) throw new Error('CARRY_STRIP_FS: CARRY_FS reads its source point or writes its colour otherwise');
    return 'uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uPx; uniform float uStripTh; uniform float uStripSide; uniform float uStripBand;\n' + fs.replace(LIP_YIELD_DECL, '').replace(LIP_YIELD_AT('sa'), '').replace('vec2 sa = vP;', solve).replace(col, 'chainRange(sa, uGs, uGt)), stripCov);');
  };
  // ---------------- the carried meshes' yield to their strips (#2916; CARRY_FS's hook) ----------------
  // Where a sheet's strips draw a lip (svStripLip), the sheet's meshes leave the strips the pixels within uLipYield.w device
  // px of the lip's image they are drawn on: a mesh's fragment there reads its source point past the lip's chord, and would
  // be the strip's peel layer or the one in front of it (a wrong colour), and where the strips blend the seam by cover
  // (|uStripSide| 2: its sign the lip, its size 2 the cover) it would fill the part of the pixel the strip leaves to the
  // other side. uLipYield: the cut's ray from 0 (its cosine and sine), the lips (1: uStripSide 1's, 2: -1's, as bits; 0:
  // none) and the width; the distance in px is z's from the ray over z's own step a pixel (the map conformal).
  // LIP_YIELD_AT(p): the distance and the step read at the point p of the pixel's centre, where the strips read their
  // cover (vPk in CARRY_FS's centroid programs, whose sa is the covered samples' centroid; sa in the others); the lip the
  // fragment's own, the side of the ray of its triangle: the triangle's, vLipS, that the vertex stage sets (REGION_VS's
  // carry option: the side of the corners' mean source point), and of sa, which lies in its triangle, where the program has no
  // such stage (a pixel across the lip has its centre on the other side, and a fragment past its sheet's chord reads sa
  // on the far side of the ray, whose lip is the other one)
  const LIP_YIELD_DECL = ' uniform vec4 uLipYield;';
  const LIP_SIDE_DECL = ' flat in float vLipS;';
  const LIP_YIELD_AT = (p, side = 'uLipYield.x * sa.y - uLipYield.y * sa.x') => `
  { vec2 lzx = dFdx(${p}), lzy = dFdy(${p}); float lpz = max(length(lzx), length(lzy));
    int lm = int(uLipYield.z + 0.5);
    if (lm != 0) { float lal = dot(${p}, uLipYield.xy), lac = uLipYield.x * ${p}.y - uLipYield.y * ${p}.x, lsd = ${side};
      if (lal > 0.0 && (lm & (lsd > 0.0 ? 1 : 2)) != 0 && abs(lac) < uLipYield.w * lpz) discard; } }`;
