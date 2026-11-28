  // LAND_CARRY_VS's cull of a carried grid's triangle (cell c of a grid of M cells a side, its corners V0, V1, V2 at the
  // moved places t0, t1, t2): uColOn 1 draws only the cells of columns uCol0 to uCol1 (of a patch: angles; uCol0 > uCol1
  // wraps round through column 0); the box's grid (uPolar 0) leaves out a triangle whose corners all lie in one of the
  // seamed patches' discs (inDisc; its corners by the box's own formula, not carryZ, whose patch branch costs every
  // vertex); and a triangle wholly past one of the block's sides (its half extent uAspect) is left out: LAND_FS would
  // discard every fragment of it
  const CARRY_CULL = `
uniform int uColOn; uniform int uCol0; uniform int uCol1;
bool carryCulled(ivec2 c, int M, ivec2 V0, ivec2 V1, ivec2 V2, vec4 t0, vec4 t1, vec4 t2) {
  if (uColOn == 1 && (uCol0 <= uCol1 ? (c.x < uCol0 || c.x > uCol1) : (c.x < uCol0 && c.x > uCol1))) return true;
  float bf = 1.0 / float(M);
  if (uPolar.w <= 0.0 && uDiscN > 0 && inDisc(uSrc.xy + vec2(V0) * bf * uSrc.zw, uSrc.xy + vec2(V1) * bf * uSrc.zw, uSrc.xy + vec2(V2) * bf * uSrc.zw)) return true;
  vec2 p0 = ((t0.xy - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect, p1 = ((t1.xy - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect;
  vec2 p2 = ((t2.xy - uBox.xy) / uBox.zw - 0.5) * 2.0 * uAspect, lo = min(min(p0, p1), p2), hi = max(max(p0, p1), p2);
  return any(greaterThan(lo, uAspect)) || any(lessThan(hi, -uAspect));
}
`;
