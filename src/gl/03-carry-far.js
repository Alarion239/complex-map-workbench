  // the carry's pole patches, at most (drawLandscape's pp, st.carry.polar): the far rings' second pass leaves their discs
  // to them (CARRY_ALONE)
  const CARRY_POLES = 12;
  // what the box and the pole patches draw, for a far ring's second pass (uAlone 1, a carry with no period: drawFarRings):
  // a point z of plane s in the box's rectangle uSrc (region 0) or in one of the uPoleN discs uPole (a pole patch's
  // [x, y, r0, r1], to r1: region k + 1), else none (-1). The program declares uSrc. The pass's fragments at such a point
  // are discarded (LAND_FS, at its point of plane s vZ), so the ring shows only where nothing else draws its points
  const CARRY_DRAWN = `
uniform int uAlone; uniform int uPoleN; uniform vec4 uPole[${CARRY_POLES}];
int drawnIn(vec2 z) {
  if (all(greaterThanEqual(z, uSrc.xy)) && all(lessThanEqual(z, uSrc.xy + uSrc.zw))) return 0;
  for (int k = 0; k < ${CARRY_POLES}; k++) if (k < uPoleN && length(z - uPole[k].xy) < uPole[k].w) return k + 1;
  return -1;
}
bool drawnBy(vec2 z) { return drawnIn(z) >= 0; }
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
