  // ---- the union's outline: a region of a later plane is the union of its members (#3733) ----
  // The staged program's rule for which candidate's band a pixel draws (02-glsl-inverse.js's invLeaf and its composite,
  // uEdgeOnly 1): IX_UNION_GLSL, in the program's text before ixShapePx.
  const IX_UNION_GLSL = `float ixEdge, ixEdgeC, ixFill, ixDMin, ixDMax, ixDMinR;
// (the region's boundary is its union's, of its candidates (members): a candidate's band is drawn where no candidate
// holds the pixel deeper than the band reaches, ixDeep (the deepest finite level over the candidates, ixDMax, past the
// wider of the band and its casing, IX_DEEP more): a rim that lies inside another member takes none, and where two rims
// cross, the union's boundary turns its true corner. A member that ixStSkip leaves out lies more than its margin outside
// the shape, so it holds no pixel. A walk that stops at its budget of members, its cap, unions the members it reached:
// a rim that a member past the cap covers is still drawn. A candidate whose chain bends over its
// footprint and keeps its band because a boundary crosses that footprint, ixBendX, adds its level to ixDMax no deeper
// than the band's reach, ixReach: its boundary is within a px, while its level, linear in a footprint that bends, may
// read tens of px, as at two near-coincident copies of a rim. It is capped, not left out: a kept walk's use (uCoarse 3,
// 4) reads the fill from ixDMax, so without its level that pixel's fill would be a hole. A pixel with a rough candidate,
// ixRoughAny, takes no part in the rule: a kept walk stores no deepest level there (its own look, marked), and a walk
// drawn without the target leaves it out alike, so that both draw the same band. The coarse draw (uCoarse 1) applies no
// rule: its mask marks the blocks a band may reach, and a block it marks band-free is drawn at full size from its fill
// alone, so a rule there, at the coarse samples, would drop bands the full-size walk keeps, the union's own boundary
// among them. A candidate inside whose chain bends over its footprint with no boundary across it, its level the bend
// test's sign alone (invLeaf), adds IX_BEND_IN to ixDMax: deep, its depth unknown, so a rim inside it takes no band.
// Where it lies just inside, as two near-coincident copies of a rim, the union's rim keeps only its outer part, the
// cost of the union's outline (#3733). A level at +-1e38 from any other source, a gradient that is not finite or a
// critical value at the pixel, is no depth and suppresses nothing (a band through such a pixel is unjudged))
const float IX_DEEP = 0.5, IX_BEND_IN = 1e30;
float ixReach() { return max(uEdgeW, uEdgeCW) + IX_DEEP; }
bool ixDeep(float dmax) { return dmax < 1e37 && dmax > ixReach(); }
`;
