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
  // F is evaluated at one place, in main's sample loop: the centre alone for the plain plot; for uNoValue, the corners
  // too, and the pixel's points where the corners and the centre do not all agree. The loop's count is set from the
  // uniform, so no compiler unrolls it: the program holds one copy of F, the chain's whole map, which unrolled loops
  // would copy 21 times (test/t_color_plot_one_f.js). nvOffset(s): sample s's offset from the pixel's centre p, in
  // pixels: 0 the centre, 1 to 4 the corners, then the NV_N x NV_N points of the pixel, row i by column j at
  // s = NV_CORNERS + 1 + i NV_N + j
  // COLORPLOT_ONE_F: main's one sample loop, COLORPLOT_LOOP; false (off): F at the centre, COLORPLOT_CENTRE, then in
  // the no-value branch at the corners, COLORPLOT_CORNERS, and the pixel's points, COLORPLOT_GRID, in loops of constant
  // count, which a compiler unrolls into 21 copies of F (the same samples, in the same order, with the same arithmetic)
  const COLORPLOT_ONE_F = true;
  const COLORPLOT_LOOP = `const int NV_CORNERS = 4;
vec2 nvOffset(int s) {
  if (s <= NV_CORNERS) return 0.5 * vec2(s == 2 || s == 4 ? 1.0 : -1.0, s >= 3 ? 1.0 : -1.0);
  int k = s - NV_CORNERS - 1;
  return (vec2(float(k / NV_N), float(k % NV_N)) + 0.5) / float(NV_N) - 0.5;
}
void main() {
  vec2 p = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw, w = vec2(0.0), wn = vec2(0.0);
  bool c = false, edge = false;
  float n = 0.0;
  int last = uNoValue == 1 ? NV_CORNERS : 0;
  for (int s = 0; s <= last; s++) {
    vec2 q = s == 0 ? p : p + nvOffset(s), wq = mapF(uCenter + q * uInvScale);
    if (s == 0) { w = wq; wn = wq; c = noFin(wq); }
    else if (s <= NV_CORNERS) {
      if (noFin(wq) != c) edge = true;
      if (s == NV_CORNERS && edge) last = NV_CORNERS + NV_N * NV_N;
    } else if (noFin(wq)) { n += 1.0; wn = wq; }
  }
`;
  const COLORPLOT_CENTRE = `void main() {
  vec2 p = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw, z = uCenter + p * uInvScale, w = mapF(z);
`;
  const COLORPLOT_CORNERS = `    bool c = noFin(w), edge = false;
    for (int k = 0; k < 4; k++) {
      vec2 q = p + 0.5 * vec2(k == 1 || k == 3 ? 1.0 : -1.0, k >= 2 ? 1.0 : -1.0);
      if (noFin(mapF(uCenter + q * uInvScale)) != c) edge = true;
    }
`;
  const COLORPLOT_GRID = `    float n = 0.0;
    vec2 wn = w;
    for (int i = 0; i < NV_N; i++) for (int j = 0; j < NV_N; j++) {
      vec2 wq = mapF(uCenter + (p + (vec2(float(i), float(j)) + 0.5) / float(NV_N) - 0.5) * uInvScale);
      if (noFin(wq)) { n += 1.0; wn = wq; }
    }
`;
  const COLORPLOT_FS = NO_FIN + `
uniform vec2 uCenter; uniform vec2 uInvScale; uniform vec4 uVp; uniform int uNoValue;
out vec4 o;
const int NV_N = 4;
vec3 noValueCol(vec2 w) { return abs(w.x) > 3e38 || abs(w.y) > 3e38 ? vec3(0.96078) : nanHatch(gl_FragCoord.xy, uDpr); }
${COLORPLOT_ONE_F ? COLORPLOT_LOOP : COLORPLOT_CENTRE}  if (uNoValue == 1) {
${COLORPLOT_ONE_F ? '' : COLORPLOT_CORNERS}    if (!edge) {
      if (!c) discard;
      o = vec4(noValueCol(w), 1.0);
      return;
    }
${COLORPLOT_ONE_F ? '' : COLORPLOT_GRID}    float a = n / float(NV_N * NV_N);
    if (!(a > 0.0)) discard;
    o = vec4(noValueCol(wn) * a, a);
    return;
  }
  o = vec4(dcolor(w), 1.0);
}
`;
