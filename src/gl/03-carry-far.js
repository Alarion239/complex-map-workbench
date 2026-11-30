  // the carry's pole patches, at most (drawLandscape's pp, st.carry.polar): the far rings' second pass leaves their discs
  // to them (CARRY_ALONE)
  const CARRY_POLES = 12;
  // what the box and the pole patches draw, for a far ring's second pass (uAlone 1, a carry with no period: drawFarRings):
  // drawnIn, a point z of plane s in the box's rectangle uSrc (region 0) or in one of the uPoleN discs uPole (a pole
  // patch's [x, y, r0, r1], to r1: region k + 1), else none (-1); drawnD, how far z lies inside them in plane s's units
  // (outside: below 0; -1 out of the pass), which the vertex stage hands the fragment stage as vDrawn, interpolated
  // like vZ, so that LAND_FS discards the pass's fragments inside with no uniform of its own (GLChain.OTHER_UNIFORM_VECS
  // counts the fragment stage's). The program declares uSrc. So the ring shows only where nothing else draws its points
  const CARRY_DRAWN = `
uniform int uAlone; uniform int uPoleN; uniform vec4 uPole[${CARRY_POLES}];
int drawnIn(vec2 z) {
  if (all(greaterThanEqual(z, uSrc.xy)) && all(lessThanEqual(z, uSrc.xy + uSrc.zw))) return 0;
  for (int k = 0; k < ${CARRY_POLES}; k++) if (k < uPoleN && length(z - uPole[k].xy) < uPole[k].w) return k + 1;
  return -1;
}
float drawnD(vec2 z) {
  if (uAlone != 1) return -1.0;
  vec2 lo = z - uSrc.xy, hi = uSrc.xy + uSrc.zw - z;
  float d = min(min(lo.x, lo.y), min(hi.x, hi.y));
  for (int k = 0; k < ${CARRY_POLES}; k++) if (k < uPoleN) d = max(d, uPole[k].w - length(z - uPole[k].xy));
  return d;
}
`;
  // the keep rule's leave-out in that pass (keptTri and the refined draw, carryKeep; LAND_SHEET_VS): a triangle whose
  // corners (V0, V1, V2, at carryZ's points of plane s) all lie in one region is drawn there already and left out; one
  // across a region's edge is kept, and its fragments inside are discarded
  const CARRY_ALONE = CARRY_DRAWN + `
bool aloneDrawn(ivec2 V0, ivec2 V1, ivec2 V2) {
  if (uAlone != 1) return false;
  int a = drawnIn(carryZ(vec2(V0)));
  return a >= 0 && drawnIn(carryZ(vec2(V1))) == a && drawnIn(carryZ(vec2(V2))) == a;
}
`;
