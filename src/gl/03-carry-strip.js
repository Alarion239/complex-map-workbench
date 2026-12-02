  // ---------------- the carried colour's strips along a cut's lips (#1108; drawn by 06-carry-strip.js) ----------------
  // A glide frame of the carried meshes leaves a sliver along the image of each lip of the source cut: every mesh, the
  // chain as it is and each of its copies, ends at its lip's chord, and the lip's image is curved, so no fragment falls
  // there and the plots under the meshes show through, a line a pixel wide or, where the meshes' cells are large, wedges
  // of several pixels. A strip of quads about that image, STRIP_HALF_PX device px to each side, draws there (wider than
  // the wedges: a fragment is kept only over its sheet's own point, so the width adds no other pixel). Its vertices are
  // points of the lip: the ray from 0 at uStripTh, a hair to the uStripSide side, |z| log-spaced over uStripR in uStripN
  // segments, each placed by mapPoint; a segment with a place that is not finite, or longer than uStripLim device px, is
  // collapsed. vP is the lip point, interpolated along the segment.
  // Each fragment (CARRY_STRIP_FS) solves mapPoint(z) = w, w its pixel's point, by Newton's method from vP (the derivative
  // a forward difference along the cut's ray, so that it never straddles the cut, of a step relative to |z|, the distance
  // to the ray's branch point at 0; Newton's step held to half that distance, and an iterate past the ray put back on the
  // lip's side, uStripSide's, where the sheet's map is continuous), STRIP_ITERS steps at most (a bound no compiler can
  // know: the unrolled chain calls fail to link), and is kept only where it converges within half a pixel: there z is the
  // sheet's own point over the pixel, and the fragment takes its colour as CARRY_FS does, its depth the sheet key (PRE_KEY).
  // (STRIP_HALF_PX is written into the shader as a float literal: an integer there does not compile)
  const STRIP_HALF_PX = 16, STRIP_ITERS = 8;
  const CARRY_STRIP_VS = () => glsl`
uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uPx;
uniform float uStripTh; uniform float uStripSide; uniform vec2 uStripR; uniform int uStripN; uniform float uStripLim;
out vec2 vP;
flat out float vKErr; flat out float vKDz;
vec2 lipAt(int i) {
  float r = uStripR.x * pow(uStripR.y / uStripR.x, float(i) / float(uStripN)), a = uStripTh + uStripSide * 1e-6;
  return r * vec2(cos(a), sin(a));
}
// a place in device px from the framebuffer's centre
vec2 devPx(vec2 p) { return ((p - uCenter) - uCenterLo) * uScale * 0.5 * uPx; }
void main() {
  vKErr = -1.0; vKDz = 0.0;
  // (corners of segment i, two triangles: (i, -), (i + 1, -), (i + 1, +); (i, -), (i + 1, +), (i, +))
  int seg = gl_VertexID / 6, c = gl_VertexID - 6 * seg;
  bool atEnd = c == 1 || c == 2 || c == 4;
  float sd = c == 2 || c == 4 || c == 5 ? 1.0 : -1.0;
  vec2 z0 = lipAt(seg), z1 = lipAt(seg + 1), p0 = mapPoint(z0), p1 = mapPoint(z1);
  vec2 q0 = devPx(p0), q1 = devPx(p1), d = q1 - q0;
  float L = length(d);
  vP = atEnd ? z1 : z0;
  if (!(cfin(p0) && cfin(p1) && L > 0.0 && L <= uStripLim)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 q = (atEnd ? q1 : q0) + sd * ${STRIP_HALF_PX.toFixed(2)} * vec2(-d.y, d.x) / L;
  gl_Position = vec4(q / (0.5 * uPx), 0.0, 1.0);
}
`;
  // CARRY_FS (the key's, at the pixel centre) with the source point solved for at the pixel instead of read from vP
  const CARRY_STRIP_FS = () => {
    const fs = CARRY_FS(false, true, false, false, false);
    const solve = glsl`vec2 sa = vP;
  {
    vec2 w = uCenter + uCenterLo + (gl_FragCoord.xy - 0.5 * uPx) * (2.0 / (uScale * uPx));
    float pxw = 2.0 / (uScale.x * uPx.x);
    vec2 ray = vec2(cos(uStripTh), sin(uStripTh));
    vec2 z = sa;
    bool ok = false;
    for (int i = 0; i < max(${STRIP_ITERS}, uNoUnroll); i++) {
      vec2 fz = mapPoint(z) - w;
      vec2 e = 1e-3 * max(length(z), 1e-20) * ray;
      vec2 df = mapPoint(z + e) - w - fz;
      vec2 dq = vec2(dot(df, e), df.y * e.x - df.x * e.y) / dot(e, e);
      float dd = dot(dq, dq);
      if (!(dd > 0.0)) break;
      vec2 st = vec2(dot(fz, dq), fz.y * dq.x - fz.x * dq.y) / dd;
      float sl = length(st), mx = 0.5 * length(z);
      if (sl > mx) st *= mx / sl;
      z -= st;
      // (an iterate past the cut's ray, on the other lip, is put back on this lip's side of it)
      float along = dot(z, ray), across = ray.x * z.y - ray.y * z.x;
      if (along > 0.0 && across * uStripSide < 0.0) z = along * ray + uStripSide * 1e-6 * along * vec2(-ray.y, ray.x);
      if (sl < 1e-5 * (1.0 + length(z))) { ok = true; break; }
    }
    if (!(ok && length(mapPoint(z) - w) <= 0.5 * pxw)) discard;
    sa = z;
  }`;
    if (!fs.includes('vec2 sa = vP;')) throw new Error('CARRY_STRIP_FS: CARRY_FS reads its source point otherwise');
    return 'uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uPx; uniform float uStripTh; uniform float uStripSide;\n' + fs.replace('vec2 sa = vP;', solve);
  };
