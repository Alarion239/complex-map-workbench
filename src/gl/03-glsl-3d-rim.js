  // The Landscape's rim against the overflow region (#3913): past the level curve where |F| leaves float32, w is not
  // finite and the surface takes the overflow colour (albedo's: dcolorAt's #F5F5F5, in Tiles and Plain). Two things draw that curve
  // in the base cells' program, land (LAND_VS, LAND_FS's base form):
  // - its modulus: rimAbs reads a w with an infinite part as |w| = 3e38, as heightW does (wabs answers NaN there, which the
  //   clamp before the log took to its floor, 1e-37), so ln |w| and its footprint stay finite and continuous across the
  //   curve, and the sea-level line (|ln |w|| under about one footprint) does not fire in the 2 x 2 quads it crosses;
  // - its colour: the curve crosses the base cells' triangles, so with F taken once at each pixel's centre the switch
  //   inside a triangle is a staircase, which MSAA (coverage edges only) does not reach. LAND_RIM_VS marks a triangle
  //   whose corners are some at the height pass's clamp (+-3e38, F's overflow) and some finite (vRim 1); in those alone
  //   rimAlbedo takes F at four points around the pixel's centre, and the share of them past the curve mixes the overflow
  //   colour with the finite one, so the curve is drawn by its cover of a footprint, as a coverage edge is. The points are
  //   a rotated grid at twice the spacing of a pixel's own four samples: across every direction they spread over more
  //   than a pixel (1.12 px at the narrowest), so wherever the curve passes between two pixel centres, one of the two
  //   takes a mix. (At the pixel's own spacing the narrowest spread is 0.56 px, and a curve in the gap between two
  //   footprints steps from the finite colour to the overflow colour with no mixed pixel: with every finite wall one
  //   grey, 82 of the 205 columns of steps_land_rim's window at dpr 1.) The mix is only between a finite and an overflowed
  //   value, so a jump of F between two finite values (a cut) keeps its edge.
  // The refined sub-cells (landR) take F from their corners, interpolated (clamped, never infinite), and draw no overflow
  // colour inside a triangle
  const LAND_RIM_VS = `
flat out float vRim;
bool rimOver(vec4 t) { return max(abs(t.x), abs(t.y)) >= 3e38; }
float rimTri(vec4 a, vec4 b, vec4 c) {
  int n = int(rimOver(a)) + int(rimOver(b)) + int(rimOver(c));
  return n > 0 && n < 3 ? 1.0 : 0.0;
}
`;
  // (RIM_O: the four points, in pixels from the centre; noFin as the colour plot's, from LAND_COMMON; in
  // rimAlbedo, wf is a finite value and wo an overflowed one among the centre's and the four points')
  const LAND_RIM_FS = `
flat in float vRim;
const vec2 RIM_O[4] = vec2[4](vec2(-0.25, -0.75), vec2(0.75, -0.25), vec2(0.25, 0.75), vec2(-0.75, 0.25));
float rimAbs(vec2 w) { return abs(w.x) > 3e38 || abs(w.y) > 3e38 ? 3e38 : wabs(w); }
vec3 rimAlbedo(vec2 w) {
  vec2 dx = dFdx(vZ), dy = dFdy(vZ);
  if (vRim < 0.5) return albedo(w);
  float n = 0.0;
  vec2 wf = w, wo = w;
  for (int k = 0; k < 4; k++) {
    vec2 wk = landW(vZ + RIM_O[k].x * dx + RIM_O[k].y * dy);
    if (noFin(wk)) { n += 1.0; if (!noFin(wo)) wo = wk; } else if (noFin(wf)) wf = wk;
  }
  float s = 0.25 * n;
  if (s <= 0.0) return albedo(wf);
  if (s >= 1.0) return albedo(wo);
  return mix(albedo(wf), albedo(wo), s);
}
`;
