  // the colour plot's fragment stage (drawColorPlot), F's colour at the pixel's point z
  // (uNoValue = 1: only where F has no finite value, its no-value colour, the NaN hatch or infinity's white, premultiplied
  // by the share of the pixel where F has none; nothing elsewhere. The share: F at the pixel's centre and its four
  // corners, and where they do not all agree, at NV_N x NV_N points of the pixel, so the edge of a set with no value (the
  // Mandelbrot set under the Douady-Hubbard map) is drawn by its cover of each pixel, not by its centre alone)
  // (w has no finite value: NaN or past float32's top; also the Landscape's rim, LAND_RIM_FS, and its colour: LAND_COMMON's
  // albedo gives such a w the colour plot's colour, dcolorAt's, in Plain as in Tiles: #F5F5F5 or the no-value hatch, #4142)
  const NO_FIN = `
bool noFin(vec2 w) { return !(abs(w.x) < 3e38 && abs(w.y) < 3e38); }
`;
  const COLORPLOT_FS = NO_FIN + `
uniform vec2 uCenter; uniform vec2 uInvScale; uniform vec4 uVp; uniform int uNoValue;
out vec4 o;
const int NV_N = 4;
vec3 noValueCol(vec2 w) { return abs(w.x) > 3e38 || abs(w.y) > 3e38 ? vec3(0.96078) : nanHatch(gl_FragCoord.xy, uDpr); }
void main() {
  vec2 p = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw, z = uCenter + p * uInvScale, w = mapF(z);
  if (uNoValue == 1) {
    bool c = noFin(w), edge = false;
    for (int k = 0; k < 4; k++) {
      vec2 q = p + 0.5 * vec2(k == 1 || k == 3 ? 1.0 : -1.0, k >= 2 ? 1.0 : -1.0);
      if (noFin(mapF(uCenter + q * uInvScale)) != c) edge = true;
    }
    if (!edge) {
      if (!c) discard;
      o = vec4(noValueCol(w), 1.0);
      return;
    }
    float n = 0.0;
    vec2 wn = w;
    for (int i = 0; i < NV_N; i++) for (int j = 0; j < NV_N; j++) {
      vec2 wq = mapF(uCenter + (p + (vec2(float(i), float(j)) + 0.5) / float(NV_N) - 0.5) * uInvScale);
      if (noFin(wq)) { n += 1.0; wn = wq; }
    }
    float a = n / float(NV_N * NV_N);
    if (!(a > 0.0)) discard;
    o = vec4(noValueCol(wn) * a, a);
    return;
  }
  o = vec4(dcolor(w), 1.0);
}
`;
