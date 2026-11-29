  // the carry's pole patches, at most (drawLandscape's pp, st.carry.polar): the far rings' second pass leaves their discs
  // to them (CARRY_ALONE)
  const CARRY_POLES = 12;
  // the keep rule's leave-out in a far ring's second pass (uAlone 1, a carry with no period: drawFarRings; keptTri and
  // the refined draw, carryKeep): a triangle with a corner (V0, V1, V2, at carryZ's points of plane s) in the box's
  // rectangle uSrc or in one of the uPoleN discs uPole (a pole patch's [x, y, r0, r1], to r1) is left out, as those
  // draw its points
  const CARRY_ALONE = `
uniform int uAlone; uniform int uPoleN; uniform vec4 uPole[${CARRY_POLES}];
bool drawnBy(vec2 z) {
  bool d = all(greaterThanEqual(z, uSrc.xy)) && all(lessThanEqual(z, uSrc.xy + uSrc.zw));
  for (int k = 0; k < ${CARRY_POLES} && !d; k++) d = k < uPoleN && length(z - uPole[k].xy) < uPole[k].w;
  return d;
}
bool aloneDrawn(ivec2 V0, ivec2 V1, ivec2 V2) {
  return uAlone == 1 && (drawnBy(carryZ(vec2(V0))) || drawnBy(carryZ(vec2(V1))) || drawnBy(carryZ(vec2(V2))));
}
`;
