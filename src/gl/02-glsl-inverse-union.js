  // ---- the union's outline: a region of a later plane is the union of its members (#3733) ----
  // The staged program's rule for which candidate's band a pixel draws (02-glsl-inverse.js's invLeaf and its composite,
  // uEdgeOnly 1): IX_UNION_GLSL, in the program's text before ixShapePx.
  const IX_UNION_GLSL = glsl`float ixEdge, ixEdgeC, ixFill, ixDMin, ixDMax, ixDMinR;
// (the region's boundary is its union's, of its candidates (members): a candidate's band is drawn where no candidate
// holds the pixel deeper than the band reaches, ixDeep (the deepest finite level over the candidates, ixDMax, past the
// wider of the band and its casing, IX_DEEP more): a rim that lies inside another member takes none, and where two rims
// cross, the union's boundary turns its true corner. A member that ixStSkip leaves out lies more than its margin
// outside the shape, so it holds no pixel. A walk that stops at its budget of members, its cap, unions the members it
// reached: a rim that a member past the cap covers is still drawn. A candidate whose chain bends over its footprint,
// its level the bend test's sign alone (ixNonLin, invLeaf) or its band kept because a boundary crosses that footprint
// (ixBendX), adds its linear level to ixDMax no deeper than the band's reach, ixReach: that level, linear in a
// footprint that bends, may read tens of px, as at two near-coincident copies of a rim or a far member drawn unreduced,
// so it drops no other member's rim. It is capped, not left out: a kept walk's use (uCoarse 3, 4) reads the fill from
// ixDMax, so without its level that pixel's fill would be a hole. A pixel with a rough candidate, ixRoughAll (a far one,
// IX_FAR_ROUGH, included), takes no part in the rule, and a walk drawn without the target leaves it out alike. A kept
// walk stores no deepest level where it marks the pixel (its own look, ixRoughAny); at a pixel it leaves unmarked, a far
// rough candidate's, it stores that level no deeper than IX_DEEP: the fill read from it, its level + 1/2 clamped to 1,
// is the same, and no band's reach (IX_DEEP or more) is short of it, so whatever look reads it, the rule keeps its band
// there as the walk does. The coarse draw (uCoarse 1) applies no rule: its mask
// marks the blocks a band may reach, and a block it marks band-free is drawn at full size from its fill alone, so a
// rule there, at the coarse samples, would drop bands the full-size walk keeps, the union's own boundary among them. A
// level at +-1e38, a gradient that is not finite or a critical value at the pixel, is no depth and suppresses nothing
// (a band through such a pixel is unjudged))
const float IX_DEEP = 0.5;
float ixReach() { return max(uEdgeW, uEdgeCW) + IX_DEEP; }
bool ixDeep(float dmax) { return dmax < 1e37 && dmax > ixReach(); }`;
