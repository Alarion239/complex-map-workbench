  // ---------- exact images: the per-pixel inverse pass (SPEC 4.2-4.3) ----------
  // Program text: HEAD + GLChain.LIB + inverse.lib + UTIL (+ SHADE_GLOBE on the globe) + INV_HEAD + inverse.walker +
  // INV_MAIN. INV_HEAD defines what the generated walker calls: the member ranges (ixRangeAdd / ixRangeLog, with the
  // shape's clip primitive), the early stop (ixStopAdd / ixStopLog), the sheet key and invLeaf (coverage of one
  // candidate: the region's signed distance in px, the range level, the facing rule, then admission into the
  // compile-time B-entry buffer with shading on admission and the twin merge). The CPU twin is Inverse.enumerate.
  // Shape: per-pass uniforms uShape (kind, complement, polygon or polyline vertex count, offset of the vertices in the
  // record), uShA, uShB (drawPreimage's record), uShC (inside at z = 0, boundary through 0, -, -), uFormSlot; the record
  // in the points texture (unit 4) at uShOff holds the clip primitive (header, 2 texels per piece) and the polygon's
  // vertices, or the polylines' group boxes and vertices.
  // IX_RECORD(L, D, cov) is a hook for the parity test (test/glsl_inverse_test.js), empty here.
  // The buffer's final order (the CPU twin is Inverse.order): ixTieOrder puts the walk's buffer front to back. Needs IX_B, IX_TIE_BAND's text, nb and the buffer arrays bD, bZ, bC, bCol; a standalone shader of the
  // test (test/glsl_tie_order_cmd.js) declares them and includes both texts.
  // The tie bands, which the order, the admission and the early stops use; the tie-order test compiles them too. ixTieBand:
  // the order's band (Inverse.tieBand), IX_ORDER_D (Inverse.ORDER_D, 2^-17 = 0.00000762939453125 octave, the key's float
  // error ten times over and more) and the same part of D. ixKeepBand's floor, IX_TIE_D (Inverse.TIE_D, 2^-14 =
  // 0.00006103515625), is the admission's and the early stops' margin. On a frame of a glide toward a plane whose map has a rotation the glide's map lacks (the steps
  // view's svGlideTie): ixKeepBand, the band uIxTieW wide (Inverse.keepBand; TIE_D's elsewhere), keeps the walk going and
  // admits the rotation's partners, and ixOrbit tells partners apart: z2 about the rotation's centre uIxRot.xy at an angle
  // from z1 within uIxRot.w of a multiple of 2 pi / uIxRot.z (the rotation's order; below 2 none; a point at the centre
  // is no other's partner) and at a distance from it within the factor e^uIxRot.w of z1's, as a rotation keeps it (the
  // next layer's preimages, at the same angles further out, are no partners; Inverse.orbit). In the order, ixTied: two entries tie when their keys do or, on such a frame,
  // when they are the rotation's partners within the keep band (Inverse.order's); of equal smallest keys the tie rule's
  // winner is the one whose partners count.
  const IX_TIE_BAND = `const float IX_TIE_D = 0.00006103515625, IX_ORDER_D = 0.00000762939453125;
uniform float uIxTieW; uniform vec4 uIxRot;
float ixTieBand(float D) { return IX_ORDER_D * (1.0 + D); }
float ixKeepBand(float D) { return max(IX_TIE_D, uIxTieW) * (1.0 + D); }
bool ixOrbit(vec2 z1, vec2 z2) {
  if (uIxRot.z < 2.0) return false;
  vec2 a = z1 - uIxRot.xy, b = z2 - uIxRot.xy;
  if (a == vec2(0.0) || b == vec2(0.0)) return false;
  float f = atan(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y) * uIxRot.z / 6.283185307179586;
  return abs(f - floor(f + 0.5)) * 6.283185307179586 / uIxRot.z <= uIxRot.w && abs(log(length(b) / length(a))) <= uIxRot.w;
}
`;
  const IX_TIE_ORDER = `
// the tie rule: a before b when its tie point has the larger Im z, then the larger Re z
bool ixTieWins(vec2 t1, vec2 t2) {
  if (t1.y != t2.y) return t1.y > t2.y;
  return t1.x > t2.x;
}
// two keys tie when equal or within the tie band of each other (Inverse.dTie)
bool ixKeyTie(float D1, float D2) { return D1 == D2 || abs(D1 - D2) <= ixTieBand(min(D1, D2)); }
bool ixTied(float D1, vec2 z1, float D2, vec2 z2) { return ixKeyTie(D1, D2) || (uIxTieW > IX_TIE_D && abs(D1 - D2) <= ixKeepBand(min(D1, D2)) && ixOrbit(z1, z2)); }
// buffer entries i and j swap
void ixSwap(int i, int j) {
  float d = 0.0, q = 0.0, c = 0.0, g = 0.0; vec2 z = vec2(0.0); highp uint col = 0u;
  for (int k = 0; k < IX_B; k++) if (k == i) { d = bD[k]; q = bQ[k]; z = bZ[k]; c = bC[k]; g = bG[k]; col = bCol[k]; }
  for (int k = 0; k < IX_B; k++) if (k == j) {
    float d2 = bD[k], q2 = bQ[k], c2 = bC[k], g2 = bG[k]; vec2 z2 = bZ[k]; highp uint col2 = bCol[k];
    bD[k] = d; bQ[k] = q; bZ[k] = z; bC[k] = c; bG[k] = g; bCol[k] = col; d = d2; q = q2; z = z2; c = c2; g = g2; col = col2;
  }
  for (int k = 0; k < IX_B; k++) if (k == i) { bD[k] = d; bQ[k] = q; bZ[k] = z; bC[k] = c; bG[k] = g; bCol[k] = col; }
#ifdef IX_LAZY
  IxS s = bS[0];
  for (int k = 0; k < IX_B; k++) if (k == i) s = bS[k];
  for (int k = 0; k < IX_B; k++) if (k == j) { IxS s2 = bS[k]; bS[k] = s; s = s2; }
  for (int k = 0; k < IX_B; k++) if (k == i) bS[k] = s;
#endif
}
// The buffer front to back (Inverse.order), after the walk, which keeps it in key steps: the front of the entries still
// to place is the tie rule's winner among those whose key is within the tie band of the smallest of them, so no entry's
// place depends on where the walk put it. Most pixels have no two keys within a tie of each other: one comparison per
// slot, and the buffer stands.
void ixTieOrder() {
  bool tie = false;
  for (int i = 0; i < IX_B - 1; i++) if (i + 1 < nb && bD[i + 1] - bD[i] <= ixTieBand(bD[i])) tie = true;
  if (!tie && !(uIxTieW > IX_TIE_D)) return;
  for (int r = 0; r < IX_B - 1; r++) {
    if (r + 1 >= nb) break;
    float dmin = bD[r];
    int best = r;
    for (int j = 1; j < IX_B; j++) {
      if (j <= r || j >= nb) continue;
      if (bD[j] < dmin || (bD[j] == dmin && ixTieWins(bZ[j], bZ[best]))) { dmin = bD[j]; best = j; }
    }
    vec2 bz = bZ[best], zmin = bz;
    float bd = bD[best];
    for (int j = 0; j < IX_B; j++) {
      if (j < r || j >= nb || j == best) continue;
      if (ixTied(dmin, zmin, bD[j], bZ[j]) && (ixTieWins(bZ[j], bz) || (bz == bZ[j] && bD[j] < bd))) { bz = bZ[j]; bd = bD[j]; best = j; }
    }
    if (best != r) ixSwap(r, best);
  }
}
`;
  // A curve of a later plane stroked by its polylines (kind 16 in the staged program: a freehand curve, a formula
  // curve, an external ray, an equipotential): at most INV_CURVE_MAX vertices in all, in groups of CURVE_GROUP
  // segments with each group's box first, so the pass skips a group farther than the nearest point found so far
  const INV_CURVE_MAX = 1024, CURVE_GROUP = 16;
  // A copy of a root's sector (InvPatterns.sectorSpec; Inverse.prepare's secRoot, uIxSecOp its op): invSources joins INV_SEC
  // between the library and the chain's code of a program whose ops can hold one (Inverse.opFeatures' sec), else
  // INV_SEC_NONE. The root's member (glsl.js's ROOTPOW) calls IX_SEC_AT, which for that op is InvPatterns.sectorMember:
  // its point u = exp(u0), u0 = beta Log w the branch's member 0 (every copy rounds it alike, so that every copy's walk
  // has the same points; not w^n by products, which puts a point exactly on a cut, as (a + ai)^2 = 2a^2 i), its share of
  // its layer, ixOwn (ixSecShare, InvPatterns.sectorShare's twin: a its place in the branch's window of width W, k px per
  // unit of a; past a critical value by the sign of its level lo), and its level lo kept at -1/2 px at least, so that
  // ixApply keeps a member of every sector (its share 0 below -1/2 px; the leaf reads no more of its level). ixFin and
  // ixFoot are the chain's library's (INV_LIB), declared here before it. IX_SEC_IS(j): op j is the root's (its copy keeps
  // every member, so ixRangeLog's mode 1 takes the member past each end of the window; false in any other program).
  // A function: SEC_N_MAX is read when a program is put together, not when this part loads
  const INV_SEC = () => glsl`#define IX_SEC 1
uniform int uIxSecOp;
// uIxSecAlone = 1: the pass is a copy drawn alone (drawInverse's st.secAll false: the frame does not draw every copy of
// the root's sectors), whose leaf covers by its share, ixOwn, so that another sector's leaf is no layer of it; the edge
// passes draw a member where that share is more than half (invLeaf's sh). ixOwnHi: the member lies in the upper half of
// the copy's window (a past W / 2), so that of the two copies that each hold half of a member on their common side, the
// one below it takes it
uniform int uIxSecAlone;
float ixOwn = 1.0;
bool ixOwnHi = false;
bool ixFin(vec2 u);
float ixFoot(vec4 J, vec2 lg);
float ixSecShare(float a, float W, float sa, float k) {
  float n = floor(1.0 / sa + 0.5), own = 0.0, sum = 0.0;
  for (int d = 0; d < ${GLChain.SEC_N_MAX}; d++) {
    if (float(d) >= n) break;
    float c = a - 0.5 * W - float(d) * W;
    c -= n * W * floor(c / (n * W) + 0.5);
    float cv = clamp((0.5 * W - abs(c)) * k + 0.5, 0.0, 1.0);
    if (d == 0) { own = cv; ixOwnHi = c > 0.0; }
    sum += cv;
  }
  return own / sum;
}
void ixSecAt(vec2 w, vec4 J, vec2 g, vec2 u0, float a, float W, float sa, inout float lo, out vec2 u) {
  u = cexp(u0);
  if (!(ixFin(J.xy) && ixFin(J.zw))) { ixOwn = lo > 0.0 ? 1.0 : 0.0; ixOwnHi = false; lo = 1e38; return; }
  float k = sa * cx_abs(w) / ixFoot(J, g);
  ixOwn = ixSecShare(a, W, sa, k);
  lo = max(lo, -0.5 * sa * cx_abs(w) / k);
}
#define IX_SEC_AT(j, L, u0, a, W, sa, g, lo, u) if (uIxSecOp == j) ixSecAt(L.u, L.J, g, u0, a, W, sa, lo, u)
#define IX_SEC_IS(j) (uIxSecOp == j)
// uIxKOp, uIxK: a copy drawn alone's member range of the sector's family in its colour pass (drawInverse's, from
// InvPatterns.secRange: op uIxKOp, members uIxK.x to uIxK.y), outside which no member has a share of a pixel of the
// draw. uIxKOp -1: none
uniform int uIxKOp;
uniform vec2 uIxK;
// IX_K_END: the walk of op j's family (invWalkerSrc's outermost family loop, member t of the budget nmax, its cursors up
// and dn, each side still running aU and aD, their counts of covering members cU and cD) ends once every side still
// running is past the range: the members left cover nothing, so the full walk would reset each side's count on its next
// member, which each side reaches with two members of the budget left, and end with no tail; it ends there with both
// counts 0
// IX_KOP_IS(j): op j's family has the draw's member range (uIxKOp; false without a sector)
#define IX_KOP_IS(j) (uIxKOp == j)
#define IX_K_END(j, t, nmax, aU, aD, up, dn, cU, cD) if (uIxKOp == j && t + 2 <= nmax && (!aU || up > uIxK.y) && (!aD || dn < uIxK.x)) { cU = 0; cD = 0; break; }
`;
  const INV_SEC_NONE = '#define IX_SEC_AT(j, L, u0, a, W, sa, g, lo, u)\n#define IX_SEC_IS(j) false\n#define IX_K_END(j, t, nmax, aU, aD, up, dn, cU, cD)\n#define IX_KOP_IS(j) false\n';
  // ixRangeLog's mode 1 (a finite branch window) walks the members past the window that ixApply could keep. A
  // member's level is min(a, b) Q.x |L.u|, a and b its distances inside the window's ends in Im L (the op's at
  // function), and ixApply keeps it while level / ixFoot(L.J, lg) >= -IX_RAMP. A flat view's ixFoot, ixScale(L.J)
  // ixPix, is the same for every member of the line and every lg, so a member is kept only within delta = IX_RAMP
  // ixFoot / (Q.x |L.u|) of the window in Im L: dl = delta / |S.y| members. The slack: 1 % of dl for the rounding of
  // delta's factors (a few ulp, about 1e-6 of it), and 1e-3 members for xa and xb against the at function's a and b
  // (a few ulp of M, the largest of |L0.y|, |m S.y| and the window's ends: about 2.4e-7 M / |S.y| members, under 1e-3
  // while M < 4000 |S.y|). near holds the window's ends and |L0.y| under 2000 |S.y|; a member walked lies within one
  // member of the window, so |m S.y| is at most the far end, |L0.y| and |S.y| together, and M stays under 2001 |S.y|.
  // A window farther out takes the member past each end, as do a globe (its footprint depends on lg), a root's sector
  // copy (IX_SEC_IS: ixSecAt holds its levels at -1/2 px or more, so ixApply keeps members past delta), a pixel past
  // a critical value (the level's sign alone decides) and a dl of 1 or more or NaN: ceil(min) - 1 to floor(max) + 1
  const INV_HEAD = (B, forms) => glsl`
#ifndef IX_RECORD
#define IX_RECORD(L, D, cov)
#endif
uniform int uIxStopOp; uniform vec4 uIxStopMob; uniform vec4 uIxStopT[2];
uniform bool uIxStopMobOn; uniform float uIxPAccInP;
#if IX_PRE
// two periodic families (Inverse.prepare's stopPre): the outer family's op and its prefix stop's data
// (InvPatterns.prefixStopLB), the per-pixel total of leaves (leafCap) and the leaves walked (invLeaf counts them)
uniform int uIxPreOp; uniform vec4 uIxPreT[2]; uniform int uIxLeafCap;
int ixLeafN = 0;
#endif
const float IX_LN2 = 0.6931471805599453;
const float IX_BIG = 1e9;
${IX_TIE_BAND}// (the early stops' margin: the keep band and 2^-8 octave for the lower bounds' error: Inverse's stopBand)
const float IX_STOP_D = 0.00390625;
float ixStopBand(float D) { return IX_STOP_D + ixKeepBand(D); }
#if IX_LAM
#define IX_HASLAM(L) (L).hasLam
#else
#define IX_HASLAM(L) false
#endif
uniform vec4 uVp; uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uInvScale;
uniform vec4 uWin; uniform float uWinR; uniform float uWinRs; uniform vec3 uSing[4]; uniform int uSingN; uniform vec2 uSingT;
#ifdef IX_CARRY
uniform int uSingF; uniform float uFadeS;
#endif
// uKsat: the front count K of the drawn alpha (uncapped); uKall = 1: every covering candidate counts (the shape's own
// alpha: when K > IX_B the early stop is off, and the candidates the buffer does not keep enter the composite through
// their transmittance ixTr); uKall = 0 (hover-dimmed draws): K capped at IX_B, the stop at the IX_B-th key
uniform int uKsat; uniform int uKall;
// uLastOpaque = 1: the farthest layer of the composite is opaque (alpha 1) and only the layers in front of it show
// through, so a point covered once keeps its colour at any uAlpha
uniform int uLastOpaque;
// uCutIn = 1 (a flat pass blended by saturate, drawInverse's): a bound leaf within a pixel of its cut (L.lvl < 1), or a
// leaf of a copy of a root's sector with a share of its layer (L.lvl over -0.5), takes its colour a pixel inside the
// cut (invLeaf), not at the pixel's centre. A centre past the cut reads a colour that is not its branch's picture
// there, where the pass across the cut covers the rest of the pixel; every leaf within the pixel reads on that one
// line, so the colour has no step where the coverage turns partial. Its coverage is unchanged, and the twin merge
// (ixAdmit) compares the leaf's own point, not the shifted one
uniform int uCutIn;
// uIxTail = 1: the shape's coverage is monotone along the stop op's member lines (Inverse.prepare's tail flag): with
// uKall and K > IX_B, a side whose members provably all cover and all lie behind the buffer ends in the tail closure.
// Not in a staged program: the shapes it draws, of later planes, never have the flag (drawInverse)
#ifndef IX_STAGED
uniform int uIxTail;
#endif
uniform highp sampler2D uPts; uniform int uShOff; uniform ivec4 uShape; uniform vec4 uShA; uniform vec4 uShB; uniform vec4 uShC;
#ifdef IX_STAGED
// uShStage > 0 (programs with IX_STAGED: the carried one for the shapes of later planes): the shape lies on plane uShStage and holds the walk's points z of plane uGs (the carry's s: 0, or a glide's first plane for its bands, svDrawInverse) whose F_{uGs->uShStage}(z) it holds
uniform int uShStage;
// uEdgeOnly = 1: the pass draws the shape's boundary alone, not its fill: a line of colour uEdgeC at alpha uEdgeA within
// uEdgeW device px of the boundary of any candidate, over a casing of colour uEdgeCC at alpha uEdgeCA within uEdgeCW (none
// at 0). With the colours zero it is a band of alpha alone, for a mask. uTint: under them the shape's fill in colour
// uTint.rgb at alpha uTint.a (none at 0), the steps view's layer of a later plane's region over the colour.
// uEdgeOnly = 2: the same walk, its colour left for later: the pixel's nearest boundary (the least |s| of its
// candidates) and its deepest fill (the largest s), (ixDMin, ixDMax, 0, 0), into a float target that a pass with uCoarse
// 3 composites in any band's look (with no dash: each of the band's terms is a candidate's s through a monotone
// function, so its largest over the candidates is the same function of that least or largest s). A pixel with a rough
// candidate (ixShapePx's ixRough: its band and fill go to their own bucket, and a fill past its reach depends on the
// band's width) holds this pass's own look instead, marked negative: (-d, fill), d of 0 as IX_D0, d the least |s| of the
// bucket its band is drawn from (the smooth one where it has a candidate, else the rough candidates' not widened), fill
// its fill
uniform int uEdgeOnly; uniform float uEdgeW; uniform float uEdgeA; uniform vec3 uEdgeC; uniform float uEdgeCW; uniform float uEdgeCA; uniform vec3 uEdgeCC;
// uEdgeDash (on, off, px): an open region's dashed boundary, stroked as a kind-16 curve whose vertices carry their arc at
// rest (.w): the line is on along [0, on) of each period of the arc at the nearest point (ixArcQ) times px, in device px,
// anti-aliased over 1 px at both ends as GLR.drawLines' dash is; the casing stays whole. on = 0: solid
uniform vec3 uEdgeDash;
// uCoarse = 1 (an edge-only pass into a smaller target, with the band widened and the colours red and green): its red is the
// band's reach, a pixel with a non-linear candidate included, its green the fill. uCoarse = 2: the pass reads that draw and walks only
// the pixels it reaches; the others, where the draw's fill is flat (the 4 x 4 texels about it all inside or all outside), are the fill alone, from the draw
// uCoarse = 3, 4: no walk where uCoarseM, an earlier uEdgeOnly 2 pass of this shape, has this pixel's nearest boundary
// and deepest fill, which this pass draws in its band's look. A pixel that pass marked (a rough candidate) holds its own
// look: 3 (that pass's own band) draws it, 4 (another look of the same walk) walks the pixel
uniform int uCoarse; uniform highp sampler2D uCoarseM; uniform vec2 uCoarseSz;
bool ixNearAll;   // (a candidate whose band is left out as non-linear, ixNonLin: a coarse draw marks its pixel as reached)
float ixArcQ;
uniform vec4 uTint;
// uStageGrow: device px a later plane's shape is grown by where it is drawn (its colour reaches as far as its band does)
uniform float uStageGrow;
float ixEdge, ixEdgeC, ixFill, ixDMin, ixDMax, ixDMinR;
const float IX_D0 = -3e38;   // (a marked pixel's d of 0: no d reaches it, |s| <= 1e38)
bool ixRoughAny;   // (a rough candidate at this pixel, ixShapePx's: a uEdgeOnly 2 pass writes its own look there, marked)
// (ixShapePx: the band pass's candidate is where the chain to the shape's plane is not linear over the footprints, its
// forward and backward differences more than IX_BEND of the larger apart)
bool ixNonLin;
const float IX_BEND = ${MAP_BEND.toExponential()};
// (ixShapePx: a rough candidate of the band pass is one whose own float32 rounding, ixErrPx, is over IX_ROUGH_PX and over
// IX_ROUGH_K times the frame's own, ixWErr (two ulps of the pixel's point w, in px). ixErrPx is the larger of the rounding
// of its point at the walk's plane and of its image at the shape's plane, each two ulps in px of the footprint there; a
// step between the two that rounds more than either is not bounded by it. Such are the far members of an exp step's
// zoom path, v + 2 pi i k / t at a small t, whose points at plane 0 are some 1 / t away and whose chain to the shape's
// plane places their boundary tens of px off where the front member's does. A rough candidate whose point at the walk's
// plane rounds by IX_WIDEN_PX or more (its footprint two ulps or less, over which its differences are 0 or one ulp's
// step), ixWide, takes them over its footprint widened to IX_DIFF_REL of its point, for its fill's level alone: it draws
// no band, as with differences of 0 it drew none, since a footprint so widened bends with the chain (a band some px
// wide, with ticks beside it). Below IX_WIDEN_PX they are over the footprint itself. Its band and
// fill go to their own bucket (ixEdgeR, ixEdgeCR, ixFillR), drawn only at a pixel where no smooth candidate is found
// (ixSmooth): a deep zoom at a point whose candidates are all rough draws as without the rule. Where a smooth candidate
// is found, the boundary is the one it draws, as the front member's for an exp step's far members, and the rough
// candidate adds its fill alone, farther than its rounding and the band's reach from its boundary. The magnitudes are
// cx_abs's: length() overflows past 1.8e19 and loses a footprint under 1e-18)
bool ixRough, ixWide, ixSmooth;
float ixErrPx, ixWErr, ixEdgeR, ixEdgeCR, ixFillR;
const float IX_ULP2 = 2.384e-7, IX_ROUGH_PX = 0.25, IX_ROUGH_K = 16.0, IX_DIFF_REL = 1.526e-5, IX_WIDEN_PX = 1.0;
#endif
uniform vec4 uClipH; uniform vec4 uClipP[16]; uniform vec4 uShBox; uniform int uIxOne;   // the clip primitive: (nIn, nHole), 2 texels per piece (the first 8 here)
${PAT_UNIFORMS}layout(location = 0) out vec4 o;
${PAT_FNS}${forms ? '#define IX_FORMS 1\n' + forms : ''}
vec2 ixDwX, ixDwY;
const int IX_B = ${B};
float bD[IX_B]; float bQ[IX_B]; vec2 bZ[IX_B]; float bC[IX_B]; float bG[IX_B]; highp uint bCol[IX_B];   // colour: 8 bits per channel
// IX_LAZY (a carried colour pass, GLR.setLazyShade): an entry keeps its shading's arguments (bS: the point, its finiteness
// and footprints, as ixShadeAdm takes them, highp) in place of a colour, and main shades only the entries its composite
// reads. IX_SMV(i, j): entry j's arguments into entry i; IX_SNEW(i): the admitted candidate's (ixSNew) into entry i
#ifdef IX_LAZY
struct IxS { highp vec2 z; highp vec2 dx; highp vec2 dy; bool f; };
IxS bS[IX_B]; IxS ixSNew;
#define IX_SMV(i, j) bS[i] = bS[j];
#define IX_SNEW(i) bS[i] = ixSNew;
#else
#define IX_SMV(i, j)
#define IX_SNEW(i)
#endif
highp uint ixPack(vec3 c) { uvec3 u = uvec3(clamp(c, 0.0, 1.0) * 255.0 + 0.5); return u.r | (u.g << 8) | (u.b << 16); }
vec3 ixUnpack(highp uint u) { return vec3(float(u & 255u), float((u >> 8) & 255u), float((u >> 16) & 255u)) / 255.0; }
int nb; int nCov; float U; bool ixTailInf; float ixTr; float ixRestC; float ixRestG; int ixRestN;
#ifdef IX_CARRY
// the start key's front with fading poles (uSingF): its key, and its point, finiteness and footprints for its colour
float ixSD; vec2 ixSZ; bool ixSF; vec2 ixSdX; vec2 ixSdY;
#endif
bool ixLastOk; bool ixLastFin; float ixLastD; vec2 ixLastZ;
vec4 ixRec(int i) { i += uShOff; return texelFetch(uPts, ivec2(i & 1023, i >> 10), 0); }
float ixBoxDistTo(vec2 z, vec4 b) { return cx_abs(max(max(b.xy - z, z - b.zw), vec2(0.0))); }
// ---- the shape's clip primitive along a line (Region.shapeClip): pieces 1 disc (c, r), 2 box (x0, x1 | y0, y1),
// 3 half-plane cross(d, z - a) > 0 (a | d); grown by m (in-pieces) or shrunk (hole pieces, m < 0)
vec2 ixClipPiece(vec4 P0, vec4 P1, vec2 z0, vec2 q, float m) {
  const vec2 E = vec2(IX_INF, -IX_INF);
  float qq = dot(q, q);
  int t = int(P0.x + 0.5);
  if (t == 1) {
    float r = P0.w + m;
    if (!(r > 0.0) || !(qq > 0.0)) return E;
    vec2 dd = P0.yz - z0;
    float ql = sqrt(qq), tc = dot(dd, q) / qq, h = abs(q.x * dd.y - q.y * dd.x) / ql;
    if (!(h <= r)) return E;
    float hc = sqrt((r - h) * (r + h)) / ql;
    return vec2(tc - hc, tc + hc);
  }
  if (t == 3) {
    vec2 d = P1.xy;
    float L0 = d.x * (z0.y - P0.z) - d.y * (z0.x - P0.y) + m * length(d), cq = d.x * q.y - d.y * q.x;
    if (!(abs(cq) > 1e-30)) return L0 > 0.0 ? vec2(-IX_INF, IX_INF) : E;
    float tt = -L0 / cq;
    return cq > 0.0 ? vec2(tt, IX_INF) : vec2(-IX_INF, tt);
  }
  if (t == 4) {               // 'g': {f(z0 + t q) < 2m} relative to the anchor P0.yz; A = P0.w >= 0, B = P1.xy, C = P1.z
    vec2 u0 = z0 - P0.yz;
    float a = P0.w * qq, b = 2.0 * (P0.w * dot(u0, q) + dot(P1.xy, q));
    float c = P0.w * dot(u0, u0) + 2.0 * dot(P1.xy, u0) + P1.z - 2.0 * m;
    if (!(a > 0.0)) {
      if (!(abs(b) > 1e-30)) return c < 0.0 ? vec2(-IX_INF, IX_INF) : E;
      float tt = -c / b;
      return b > 0.0 ? vec2(-IX_INF, tt) : vec2(tt, IX_INF);
    }
    float D = b * b - 4.0 * a * c;
    if (!(D > 0.0)) return E;
    float qr = -0.5 * (b + (b >= 0.0 ? 1.0 : -1.0) * sqrt(D)), t1 = qr / a, t2 = c / qr;
    return vec2(min(t1, t2), max(t1, t2));
  }
  if (t == 2) {
    float x0 = P0.y - m, x1 = P0.z + m, y0 = P1.x - m, y1 = P1.y + m;
    if (!(x0 <= x1 && y0 <= y1)) return E;
    vec2 r = vec2(-IX_INF, IX_INF);
    if (!(abs(q.x) > 1e-30)) { if (!(z0.x >= x0 && z0.x <= x1)) return E; }
    else { float t1 = (x0 - z0.x) / q.x, t2 = (x1 - z0.x) / q.x; r = vec2(max(r.x, min(t1, t2)), min(r.y, max(t1, t2))); }
    if (!(abs(q.y) > 1e-30)) { if (!(z0.y >= y0 && z0.y <= y1)) return E; }
    else { float t1 = (y0 - z0.y) / q.y, t2 = (y1 - z0.y) / q.y; r = vec2(max(r.x, min(t1, t2)), min(r.y, max(t1, t2))); }
    return r;
  }
  return vec2(-IX_INF, IX_INF);
}
// one loop over the in-pieces and the hole pieces (one clip call site: the compiled program stays small); the
// first 8 pieces come from uniforms, the rest (complements of convex polygons) from the record. uIxOne = 1: loop
// bounds the compiler cannot unroll (unrolling only multiplies the code here)
bool ixShapeClip(vec2 z0, vec2 q, float m, out float lo, out float hi, out float hlo, out float hhi) {
  int nIn = int(uClipH.x + 0.5), nAll = nIn + int(uClipH.y + 0.5);
  lo = -IX_INF; hi = IX_INF; hlo = IX_INF; hhi = -IX_INF;
  float l2 = -IX_INF, h2 = IX_INF;
  for (int i = 0; i < 68 * uIxOne; i++) {
    if (i >= nAll) break;
    vec4 P0 = i < 8 ? uClipP[2 * i] : ixRec(1 + 2 * i), P1 = i < 8 ? uClipP[2 * i + 1] : ixRec(2 + 2 * i);
    bool hole = i >= nIn;
    vec2 r = ixClipPiece(P0, P1, z0, q, hole ? -m : m);
    if (hole) { l2 = max(l2, r.x); h2 = min(h2, r.y); }
    else { lo = max(lo, r.x); hi = min(hi, r.y); }
  }
  if (nAll > nIn && l2 < h2) { hlo = l2; hhi = h2; }
  return lo <= hi;
}
#ifdef IX_STAGED
${CURVE_GEOM}#endif
// ---- the shape's level (positive inside) and gradient: Region.levelOf, Inverse's kindLevel ----
// (a curve of a later plane, kinds 11-18 and 20, in the staged program: minus its distance, so it holds no point and
// the pass's boundary draw strokes the curve itself. Kind 16, polylines: n vertices (x, y, 1 where a polyline starts)
// after the boxes of their groups of ${CURVE_GROUP} segments; a group whose box is no nearer than the point found is skipped)
vec3 ixKindLevel(vec2 z) {
#ifdef IX_LEAN
  return vec3(-1.0, 0.0, 0.0);
#else
  int kind = uShape.x;
#ifdef IX_STAGED
  if (kind >= 11 && kind <= 18) {
    vec2 q;
    if (kind != 16) q = curveNearAB(kind, uShA, uShB, z);
    else {
      int n = uShape.z, s = uShape.w, ng = (n + ${CURVE_GROUP - 2}) / ${CURVE_GROUP}, v = s + ng;
      vec4 q0 = ixRec(v);
      q = q0.xy;
      float best = dot(z - q, z - q), arcQ = q0.w;
      for (int g = 0; g < ${INV_CURVE_MAX / CURVE_GROUP} * uIxOne; g++) {
        if (g >= ng) break;
        vec4 bx = ixRec(s + g);
        vec2 e = max(max(bx.xy - z, z - bx.zw), vec2(0.0));
        if (dot(e, e) >= best) continue;
        for (int k = 1; k <= ${CURVE_GROUP} * uIxOne; k++) {
          int i = ${CURVE_GROUP} * g + k;
          if (i >= n) break;
          vec4 b = ixRec(v + i);
          if (b.z > 0.5) continue;
          vec4 va = ixRec(v + i - 1);
          vec2 c = segNear(z, va.xy, b.xy);
          float d = dot(z - c, z - c);
          if (d < best) {
            best = d; q = c;
            vec2 ab = b.xy - va.xy;
            float L2 = dot(ab, ab);
            arcQ = mix(va.w, b.w, L2 > 0.0 ? clamp(dot(c - va.xy, ab) / L2, 0.0, 1.0) : 0.0);
          }
        }
      }
      ixArcQ = arcQ;
    }
    float d = cx_abs(z - q);
    return d > 0.0 ? vec3(-d, (q - z) / d) : vec3(0.0, 1.0, 0.0);
  }
  if (kind == 20) {           // a constructed circle (gcurve): minus |f/2|, f/2 relative to the anchor uShA.xy (A uShA.z, C uShA.w, B uShB.xy)
    vec2 u = z - uShA.xy, g = uShA.z * u + uShB.xy;
    float f = 0.5 * (uShA.z * dot(u, u) + 2.0 * dot(uShB.xy, u) + uShA.w);
    return f >= 0.0 ? vec3(-f, -g) : vec3(f, g);
  }
#endif
  if (kind == 1) {
    vec2 v = z - uShA.xy;
    float d = cx_abs(v);
    return d > 0.0 ? vec3(uShA.z - d, -v / d) : vec3(uShA.z, 0.0, 0.0);
  }
  if (kind == 2) {
    float L = z.x - uShA.x;
    vec2 g = vec2(1.0, 0.0);
    if (uShA.z - z.x < L) { L = uShA.z - z.x; g = vec2(-1.0, 0.0); }
    if (z.y - uShA.y < L) { L = z.y - uShA.y; g = vec2(0.0, 1.0); }
    if (uShA.w - z.y < L) { L = uShA.w - z.y; g = vec2(0.0, -1.0); }
    return vec3(L, g);
  }
  if (kind == 3) {
    int n = uShape.z, s = uShape.w;
    bool inside = false;
    float dm = 1e38;
    vec2 qn = z;
    vec2 b = ixRec(s + n - 1).xy;
    for (int i = 0; i < 64 * uIxOne; i++) {
      if (i >= n) break;
      vec2 a = ixRec(s + i).xy;
      if ((a.y > z.y) != (b.y > z.y) && z.x < (b.x - a.x) * (z.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      vec2 dd = b - a;
      float LL = dot(dd, dd);
      float t = LL > 0.0 ? clamp(dot(z - a, dd) / LL, 0.0, 1.0) : 0.0;
      vec2 p = a + t * dd;
      float d = cx_abs(z - p);
      if (d < dm) { dm = d; qn = p; }
      b = a;
    }
    float sg = inside ? 1.0 : -1.0;
    return dm > 0.0 ? vec3(sg * dm, sg * (z - qn) / dm) : vec3(0.0);
  }
  if (kind == 4) return vec3(uShA.z * (z.y - uShA.y) - uShA.w * (z.x - uShA.x), -uShA.w, uShA.z);
  if (kind == 8) {            // gdisc: -f/2 and its gradient, relative to the anchor uShA.xy (A uShA.z, C uShA.w, B uShB.xy)
    vec2 u = z - uShA.xy;
    return vec3(-0.5 * (uShA.z * dot(u, u) + 2.0 * dot(uShB.xy, u) + uShA.w), -(uShA.z * u + uShB.xy));
  }
  if (kind == 5) {
    vec2 v = z - uShA.xy;
    float d = cx_abs(v);
    vec2 u = d > 0.0 ? v / d : vec2(0.0);
    return d - uShA.z < uShA.w - d ? vec3(d - uShA.z, u) : vec3(uShA.w - d, -u);
  }
  if (kind == 6) {
    vec2 v = z - uShA.xy, u1 = uShB.xy, u2 = uShB.zw;
    float d = cx_abs(v);
    vec2 u = d > 0.0 ? v / d : vec2(0.0);
    float a = u1.x * v.y - u1.y * v.x, b = -(u2.x * v.y - u2.y * v.x);
    vec3 res;
    if (uShA.w >= 360.0) res = vec3(d, u);
    else if (uShA.w <= 180.0) res = a < b ? vec3(a, -u1.y, u1.x) : vec3(b, u2.y, -u2.x);
    else res = a > b ? vec3(a, -u1.y, u1.x) : vec3(b, u2.y, -u2.x);
    if (uShA.z > 0.0 && uShA.z - d < res.x) res = vec3(uShA.z - d, -u);
    return res;
  }
  return vec3(-1.0, 0.0, 0.0);
#endif
}
// IX_FORMS (a program whose formula bundle is not empty: programs are built per bundle, and a formula shape, kind 7,
// is drawn only by one whose bundle holds its level): the formula shapes' path, ixFormLevel and ixCentral
#ifdef IX_FORMS
uniform int uFormSlot;
// a formula shape's level with its complement (formulas only: their gradient is taken by central differences)
float ixFormLevel(vec2 z) { float L = formulaLevel(uFormSlot, z); return uShape.y == 1 ? -L : L; }
#endif
#ifdef IX_STAGED
// (the shape's level at w on its plane, whose sign is the side of the boundary; a curve's is minus its distance)
float ixLevelAt(vec2 w) {
#ifdef IX_FORMS
  if (uShape.x == 7) return ixFormLevel(w);
#endif
  return ixKindLevel(w).x;
}
#endif
void ixFromGrad(float L, float gx, float gy, out float s, out vec2 n) {
  vec2 g = vec2(gx, gy);
  float m = max(abs(gx), abs(gy));
  n = vec2(0.0);
  if (!(m > 0.0) || !(m < 3.4e38)) { s = L > 0.0 ? 1e38 : -1e38; return; }
  float gl = length(g / m) * m;
  s = L / gl; n = g / gl;
}
#ifdef IX_FORMS
// formulas: central differences of the full level along the footprints. The level at z, z + dX, z - dX, z + dY and
// z - dY comes from one ixFormLevel call site, in a loop whose trip count is a uniform: a shader compiler inlines
// every call, so five calls would hold five copies of every formula's level
void ixCentral(vec2 z, vec2 dX, vec2 dY, out float s, out vec2 n) {
  float L0 = 0.0, lxp = 0.0, lxm = 0.0, lyp = 0.0;
  vec2 dl = vec2(0.0);
  n = vec2(0.0);
  for (int k = 0; k < 5 * uIxOne; k++) {
    float l = ixFormLevel(k == 0 ? z : k == 1 ? z + dX : k == 2 ? z - dX : k == 3 ? z + dY : z - dY);
    if (k == 0) { L0 = l; if (!(L0 > -1e37)) { s = -1e38; return; } }
    else if (k == 1) lxp = l; else if (k == 2) lxm = l; else if (k == 3) lyp = l;
    else dl = vec2(lxp - lxm, lyp - l) * 0.5;
  }
  if (!ixFin(dl)) { s = L0 > 0.0 ? 1e38 : -1e38; return; }
  ixFromGrad(L0, dl.x, dl.y, s, n);
}
#endif
// direction tests in log space (the Lambda rule): level e^{Re L} cross(d, e^{i th}), gradient in (Re L, th)
void ixDirHalf(vec2 d, float th, vec2 dLX, vec2 dLY, float sg, out float s, out vec2 n) {
  vec2 e = vec2(cos(th), sin(th));
  float l = sg * (d.x * e.y - d.y * e.x), dt = sg * dot(d, e);
  ixFromGrad(l, l * dLX.x + dt * dLX.y, l * dLY.x + dt * dLY.y, s, n);
}
#ifdef IX_CARRY
// the chain's stages (a, b], G = chainRange(., a, b), at z, z + dX and, unless an, z + dY: g0 = G(z), gx = G(z + dX) - g0,
// gy = G(z + dY) - g0 (0 with an); with bk 1 also at z - dX and z - dY, the backward differences gbx = g0 - G(z - dX)
// and gby = g0 - G(z - dY) (gx and gy with bk 0: no bend); with bk 2 a backward difference only where the forward one
// is not finite, and taken for it (gx, gy and gbx, gby alike): a pixel whose footprint ends where the chain has no value,
// a point by the edge of a set with none (the Douady-Hubbard map's Mandelbrot set), keeps a footprint from its other
// side, at no cost to the other pixels. One chainRange call site, in a loop whose trip count is a uniform: a shader
// compiler inlines every call, so five calls would hold five copies of the chain (the carried colour's and a later
// plane's shape's points, ixCarryCol and ixShapePx). IX_CHAIN3_CALLS (SwiftShader, invSources): three calls, as
// SwiftShader's compiler (Subzero) links the loop some 20 times slower than the three copies; there no backward
// difference is taken (two more copies of the chain would add their link time)
// ixChainJ, in the staged program alone: in a chain with its derivative (CHAIN_J, GLChain's sourceJ, chainRangeJ),
// g0 = G(z) and its derivative d in one evaluation, the same steps in the same order as chainRange, and gx = d dX,
// gy = d dY in place of ixChain3's differences: true; false in a chain without, or with uIxChainJ 0 (a test's A / B,
// GLR.setChainJ(false))
#ifdef IX_STAGED
#ifdef CHAIN_J
uniform int uIxChainJ;
bool ixChainJ(vec2 z, vec2 dX, vec2 dY, int a, int b, out vec2 g0, out vec2 gx, out vec2 gy) {
  vec2 d;
  g0 = chainRangeJ(z, a, b, d);
  gx = cmul(d, dX);
  gy = cmul(d, dY);
  return uIxChainJ == 1;
}
#else
bool ixChainJ(vec2 z, vec2 dX, vec2 dY, int a, int b, out vec2 g0, out vec2 gx, out vec2 gy) {
  g0 = z;
  gx = dX;
  gy = dY;
  return false;
}
#endif
#endif
void ixChain3(vec2 z, vec2 dX, vec2 dY, int a, int b, bool an, int bk, out vec2 g0, out vec2 gx, out vec2 gy, out vec2 gbx, out vec2 gby) {
#ifdef IX_CHAIN3_CALLS
  g0 = chainRange(z, a, b); gx = chainRange(z + dX, a, b) - g0; gy = an ? vec2(0.0) : chainRange(z + dY, a, b) - g0;
  gbx = gx; gby = gy;
#else
  g0 = vec2(0.0); gx = g0; gy = g0; gbx = g0; gby = g0;
  for (int k = 0; k < 5 * uIxOne; k++) {
    if ((k == 2 && an) || (k >= 3 && (bk == 0 || (bk == 2 && (k == 3 ? ixFin(gx) : an || ixFin(gy)))))) continue;
    vec2 g = chainRange(k == 0 ? z : k == 1 ? z + dX : k == 2 ? z + dY : k == 3 ? z - dX : z - dY, a, b);
    if (k == 0) g0 = g; else if (k == 1) gx = g - g0; else if (k == 2) gy = g - g0; else if (k == 3) gbx = g0 - g; else gby = g0 - g;
  }
  if (bk == 2) { if (!ixFin(gx)) gx = gbx; if (!an && !ixFin(gy)) gy = gby; }
  if (bk != 1) { gbx = gx; gby = gy; }
#endif
}
#endif
// signed distance (image px, positive inside) of a candidate to the region boundary and its unit image-space normal
// (SPEC 4.3), with the Lambda rule for |Re Lambda| > 60. IX_WHOLE (the carried program of the whole plane, the steps
// view's Everywhere): every point is inside, IX_BIG px from any boundary, but a point at infinity or past 1e30, which
// is outside as for any shape; a point the Lambda rule takes (|Re Lambda| > 60) is inside. A later plane's shape in the
// colour pass takes its point's image and its footprints' from ixChainJ where it returns true, ixChain3 elsewhere
void ixShapePx(vec2 z, bool zf, vec2 dX, vec2 dY, Lf L, vec2 dLX, vec2 dLY, out float s, out vec2 n) {
#ifdef IX_WHOLE
  n = vec2(0.0);
  s = (IX_HASLAM(L) && abs(L.lam.x) > 60.0) || (zf && abs(z.x) <= 1e30 && abs(z.y) <= 1e30) ? IX_BIG : -1e38;
#else
  int kind = uShape.x;
  float cs = uShape.y == 1 ? -1.0 : 1.0;
  s = -1e38; n = vec2(0.0);
#ifdef IX_STAGED
  ixNonLin = false; ixRough = false; ixWide = false;
  if (uShStage > 0) {
    // (the shape's level at the point's image on its plane, along the image of the footprints)
    if (!zf) return;
    vec2 g0, gx, gy, gbx, gby;
    bool bk = uEdgeOnly >= 1;
    // (ga: the plane the chain is read from, the walk's; a member of the staged exclusion's family op in the copy's own
    // sector, its point reduced modulo f's period on plane uShStage - 1, 02-glsl-inverse-staged.js's IX_ST_RED)
    int ga = uGs;
    IX_ST_RED(z, dX, dY, ga, uShStage, ixDwX, ixDwY);
    // (a member the walk keeps past a side of the copy's sector: not the copy's, ixStPast)
    if (IX_ST_PAST) return;
    float fp = max(max(cx_abs(dX), cx_abs(dY)), 1e-37);
    float rt = max(IX_ROUGH_PX, IX_ROUGH_K * ixWErr);
    ixErrPx = IX_ULP2 * cx_abs(z) / fp;
    ixRough = bk && ixErrPx > rt;
    ixWide = ixRough && ixErrPx >= IX_WIDEN_PX;
    float m = ixWide ? max(1.0, IX_DIFF_REL * cx_abs(z) / fp) : 1.0;
    if (bk || !ixChainJ(z, m * dX, m * dY, ga, uShStage, g0, gx, gy)) ixChain3(z, m * dX, m * dY, ga, uShStage, false, bk ? 1 : 0, g0, gx, gy, gbx, gby);
    else {
      gbx = gx;
      gby = gy;
    }
    gx /= m; gy /= m; gbx /= m; gby /= m;
    if (!ixFin(g0) || !ixFin(gx) || !ixFin(gy)) return;
    ixErrPx = max(ixErrPx, IX_ULP2 * cx_abs(g0) / max(max(cx_abs(gx), cx_abs(gy)), 1e-37));
    ixRough = bk && ixErrPx > rt;
    // (the band's distance is linear in the footprints' images: where a footprint's forward and backward images differ
    // by more than IX_BEND of the larger, as about a critical value of the frame's map, whose inverse's footprint
    // grows without bound, that distance is not the pixel's: the region's sign alone, and no band, invLeaf)
    ixNonLin = bk && (!ixFin(gbx) || !ixFin(gby) || cx_abs(gx - gbx) > IX_BEND * max(cx_abs(gx), cx_abs(gbx)) || cx_abs(gy - gby) > IX_BEND * max(cx_abs(gy), cx_abs(gby)));
    if (ixNonLin) {
      // (unless a boundary crosses the footprint, as where a region's preimages meet at the critical value: its band
      // stays. The level at the footprint's five images changes sign among them, or for a curve one of them is within
      // the footprint's reach of it; a level that is not finite keeps the band too). One ixLevelAt call site, in a loop
      // whose trip count is a uniform, as ixChain3's: each call would hold its own copy of the shape's level code
      float aq = ixArcQ;   // (a curve's level sets the dash's arc: kept as it was)
      float lo = 1e38, hi = -1e38;
      bool fin = true;
      for (int k = 0; k < 5 * uIxOne; k++) {
        float l = ixLevelAt(k == 0 ? g0 : k == 1 ? g0 + gx : k == 2 ? g0 - gbx : k == 3 ? g0 + gy : g0 - gby);
        if (!(abs(l) < 1e37)) fin = false;
        lo = min(lo, l); hi = max(hi, l);
      }
      ixArcQ = aq;
      float reach = max(max(cx_abs(gx), cx_abs(gbx)), max(cx_abs(gy), cx_abs(gby)));
      bool curve = (uShape.x >= 11 && uShape.x <= 18) || uShape.x == 20;
      if (!fin || (curve ? hi >= -reach : lo <= 0.0 && hi >= 0.0)) ixNonLin = false;
    }
    if (ixNonLin) ixNearAll = true;
    z = g0; dX = gx; dY = gy;
  }
#elif IX_LAM
  // (the Lambda rule, at the shape's own plane: a staged program draws only the shapes of later planes, and without
  // IX_LAM no leaf has a Lambda, IX_HASLAM is false)
  if (IX_HASLAM(L) && abs(L.lam.x) > 60.0) {
    bool big = L.lam.x > 0.0, at0 = uShC.x > 0.5;
    float th = L.lam.y;
    if (kind == 4) { if (big || uShC.y > 0.5) ixDirHalf(uShA.zw, th, dLX, dLY, cs, s, n); else s = at0 ? IX_BIG : -IX_BIG; return; }
    if (kind == 8) { if (big) s = uShA.z < 0.0 ? IX_BIG : -IX_BIG; else if (uShC.y > 0.5) ixDirHalf(uShB.zw, th, dLX, dLY, 1.0, s, n); else s = at0 ? IX_BIG : -IX_BIG; return; }
    if (kind == 6 && !(uShA.z > 0.0)) {
      if (!(big || uShC.y > 0.5)) { s = at0 ? IX_BIG : -IX_BIG; return; }
      if (uShA.w >= 360.0) { s = cs > 0.0 ? IX_BIG : -IX_BIG; return; }
      float sA, sB; vec2 nA, nB;
      ixDirHalf(uShB.xy, th, dLX, dLY, 1.0, sA, nA);
      ixDirHalf(-uShB.zw, th, dLX, dLY, 1.0, sB, nB);
      bool pickA = uShA.w <= 180.0 ? sA < sB : sA > sB;
      s = pickA ? sA : sB; n = pickA ? nA : nB;
      if (cs < 0.0) { s = -s; n = -n; }
      return;
    }
    if (kind != 7) { s = big ? (cs < 0.0 ? IX_BIG : -IX_BIG) : (at0 ? IX_BIG : -IX_BIG); return; }      // bounded kinds
#ifdef IX_FORMS
    // formulas: evaluated at e^{+-60 + i Im Lambda} (below, with the plain ones)
    z = cexp(vec2(big ? 60.0 : -60.0, th)); dX = cmul(z, dLX); dY = cmul(z, dLY); zf = true;
#endif
  } else
#endif
  if (!zf || abs(z.x) > 1e30 || abs(z.y) > 1e30) return;
  if (uShBox.x <= uShBox.z) {
    // polygons and bounded formulas lie in the box uShBox: a point outside it by more than 2 footprints is outside
    // the shape by more than 2 px (|grad L| = 1 for polygons; formulas: their level is a distance in z units, too)
    float db = ixBoxDistTo(z, uShBox), fpx = cx_abs(dX) + cx_abs(dY);
    if (db > 2.0 * fpx) { s = uShape.y == 1 ? IX_BIG : -max(db / max(fpx, 1e-30), 2.0); return; }
  }
#ifdef IX_FORMS
  if (kind == 7) { ixCentral(z, dX, dY, s, n); return; }
#endif
  vec3 r = ixKindLevel(z);
  if (cx_isnan(r.x)) return;
  vec2 g = cs * r.yz;
  ixFromGrad(cs * r.x, dot(g, dX), dot(g, dY), s, n);
#endif
}
// ---- sheet order (SPEC 5): D = log2(1 + |z - c| / R) + sum over P of w_p s_h(log2(rs / |z - p|_T)), c W's centre;
// uSing[i]: the point p (xy) and its weight w_p (z), Inverse.keyW; in a carried colour's pass, with bit i of uSingF a
// glide's fading pole (Inverse.sheetKey's start, #3267): left out of D, the end key, its term (at its track's weight, z)
// summed in ixDSx, the start key's part past D. The bounds leave such points out: the start key's D is at least D ----
${KEY_RAMP}float ixBoxDist(vec2 z) { return ixBoxDistTo(z, uWin); }
// z - p reduced modulo the key's period uSingT (0: none), Inverse's perReduce
vec2 ixSingD(vec2 z, vec2 p) {
  vec2 d = z - p;
  float tt = dot(uSingT, uSingT);
  return tt > 0.0 ? d - uSingT * floor(dot(d, uSingT) / tt + 0.5) : d;
}
#ifdef IX_CARRY
float ixDSx;
#endif
float ixSheetKey(vec2 z, bool zf, Lf L) {
#ifdef IX_CARRY
  ixDSx = 0.0;
#endif
  if (IX_HASLAM(L) && L.lam.x > 60.0) return (L.lam.x - log(uWinR)) / IX_LN2;
  if (!zf) return 1e38;
  // (the distance to W's centre, Inverse.sheetKey; |z - c| >= the box distance, so the walk's bounds hold; each pole's
  // term through keyRamp, which is at least max(0, t), so the bounds' max(0, t) stays below it)
  float D = log2(1.0 + cx_abs(z - 0.5 * (uWin.xy + uWin.zw)) / uWinR);
  for (int i = 0; i < 4; i++) {
    if (i >= uSingN) break;
    vec2 p = uSing[i].xy;
    float t = IX_HASLAM(L) && L.lam.x < -60.0 && p.x == 0.0 && p.y == 0.0 ? log2(uWinRs) - L.lam.x / IX_LN2 : log2(uWinRs / cx_abs(ixSingD(z, p)));
#ifdef IX_CARRY
    if (((uSingF >> i) & 1) == 1) { ixDSx += uSing[i].z * keyRamp(t); continue; }
#endif
    D += uSing[i].z * keyRamp(t);
  }
  return D;
}
// ---- member ranges (SPEC 3.6) ----
void ixRangeFinish(inout float lo, inout float hi, inout float hlo, inout float hhi, inout float ms) {
  if (hlo <= hhi) {      // a hole reaching infinity: a one-sided range
    if (hlo <= -IX_INF) { lo = max(lo, hhi + 1.0); hlo = IX_INF; hhi = -IX_INF; }
    else if (hhi >= IX_INF) { hi = min(hi, hlo - 1.0); hlo = IX_INF; hhi = -IX_INF; }
  }
  if (lo > hi) return;
  ms = min(hi, max(lo, ms));
  if (ms >= hlo && ms <= hhi) ms = (ms - hlo <= hhi - ms) ? hlo - 1.0 : hhi + 1.0;
}
vec2 ixMobT(vec2 u) {
  vec2 num = cmul(uIxStopT[0].xy, u) + uIxStopT[0].zw, den = cmul(uIxStopT[1].xy, u) + uIxStopT[1].zw;
  return vec2(num.x * den.x + num.y * den.y, num.y * den.x - num.x * den.y) / dot(den, den);
}
// 2^D of a finite point (the same order as ixSheetKey: each point's factor 2^(w s_h(t)), its weight w at most 1)
float ixKeyExp(vec2 z) {
  float K = 1.0 + cx_abs(z - 0.5 * (uWin.xy + uWin.zw)) / uWinR;
  for (int i = 0; i < 4; i++) {
    if (i >= uSingN) break;
#ifdef IX_CARRY
    if (((uSingF >> i) & 1) == 1) continue;
#endif
    K *= exp2(min(uSing[i].z, 1.0) * keyRamp(log2(uWinRs / cx_abs(ixSingD(z, uSing[i].xy)))));
  }
  return K;
}
// the Mobius-prefix centre: the smallest key among the u-projection, the member nearest the reference in z and the
// member farthest from the accumulation point, each with its neighbours (Inverse's mobCentre; every distinct member
// is evaluated once, in the CPU's order, so the first minimum is the same)
float ixMobCentre(vec2 base, vec2 p, vec2 uc, float ms) {
  if (!ixFin(uc)) return ms;
  vec2 A = base - uc, Bq = base - uIxStopMob.xy;
  float a = dot(p, p), b1 = 2.0 * dot(A, p), c1 = dot(A, A), b2 = 2.0 * dot(Bq, p), c2 = dot(Bq, Bq);
  float qa = a * (b2 - b1), qb = 2.0 * a * (c2 - c1), qc = b1 * c2 - b2 * c1;
  float cand[6];
  cand[0] = ms; cand[1] = floor(-dot(Bq, p) / a + 0.5);
  cand[2] = cand[3] = cand[4] = cand[5] = IX_INF;
  if (abs(qa) > 1e-30) {
    float D = qb * qb - 4.0 * qa * qc;
    if (D >= 0.0) {
      float sq = sqrt(D), r1 = (-qb - sq) / (2.0 * qa), r2 = (-qb + sq) / (2.0 * qa);
      cand[2] = floor(r1); cand[3] = ceil(r1); cand[4] = floor(r2); cand[5] = ceil(r2);
    }
  } else if (abs(qb) > 1e-30) { float r = -qc / qb; cand[2] = floor(r); cand[3] = ceil(r); }
  float best = ms, bK = 3e38;
  for (int t = 0; t < 18 * uIxOne; t++) {
    int i = t / 3;
    float c = cand[i];
    if (!(abs(c) < 1e30)) continue;
    float m2 = c + float(t - 3 * i - 1);
    bool seen = false;
    for (int q = 0; q < 6; q++) { if (q >= i) break; if (abs(cand[q]) < 1e30 && abs(m2 - cand[q]) <= 1.0) seen = true; }
    if (seen) continue;
    vec2 zz = ixMobT(base + m2 * p);
    if (!ixFin(zz)) continue;
    float K = ixKeyExp(zz);
    if (K < bK) { bK = K; best = m2; }
  }
  return best;
}
${ST_SKIP_GLSL}// additive family: members u_m = base + m p; d0 = du/dw
void ixRangeAdd(int j, Lf L, vec2 base, vec2 p, vec2 d0, out float lo, out float hi, out float hlo, out float hhi, out float ms) {
  lo = -IX_INF; hi = IX_INF; hlo = IX_INF; hhi = -IX_INF;
  vec2 ref = uIxRef[j];
  ms = ixFin(ref) ? floor(cdiv(ref - base, p).x + 0.5) : 0.0;
  if (!(abs(ms) < 1e30)) ms = 0.0;
#if IX_MOB
  if (j == uIxStopOp && uIxStopMobOn && uIxPAccInP >= 0.0) ms = ixMobCentre(base, p, ref, ms);
#endif
  int rk = uIxRK[j];
  if (rk == 1) {
    // the member line z_m = z0 + m q clipped to the shape grown by the anti-aliasing margin (1.5 image px in z, at most
    // half a member spacing)
    vec2 A = uIxAB[j].xy, z0 = cdiv(base - uIxAB[j].zw, A), q = cdiv(p, A);
    float qa = cx_abs(q);
    float rho = cx_abs(d0) * ixScale(L.J) * ixPix / cx_abs(A);
    float mt = min(1.5 * rho / qa, 0.5);
    if (!(mt >= 0.0)) mt = 0.5;
    float tl, th, tl2, th2;
    if (!ixShapeClip(z0, q, mt * qa, tl, th, tl2, th2)) { lo = 1.0; hi = 0.0; return; }
    lo = max(lo, ceil(tl) - 1.0); hi = min(hi, floor(th) + 1.0);
    if (tl2 <= th2) { hlo = floor(tl2) + 2.0; hhi = ceil(th2) - 2.0; }
#ifdef IX_LEAN
  }
#else
  } else if (rk == 2) {
    vec4 bx = uIxBox[j];
    float pa = cx_abs(p), t0 = dot(base, p) / pa;
    if (bx.z > -IX_INF) lo = max(lo, ceil((bx.z - t0) / pa) - 1.0);
    if (bx.w < IX_INF) hi = min(hi, floor((bx.w - t0) / pa) + 1.0);
  }
#endif
#if IX_POW
  else if (rk == 4) {
    // a root's sector (InvPatterns.sectorRange; compiled with the power prefix's stop, IX_POW, whose ops hold every
    // prefix sectorSpec grants): the whole member line, from the member nearest the apex y = 0 of y = al u + be (uIxAB[j])
    vec2 y0 = cmul(uIxAB[j].xy, base) + uIxAB[j].zw, dy = cmul(uIxAB[j].xy, p);
    float ma = floor(-dot(y0, dy) / dot(dy, dy) + 0.5);
    if (abs(ma) < 1e30) ms = ma;
  }
#endif
  ixRangeFinish(lo, hi, hlo, hhi, ms);
#ifdef IX_STSKIP
  if (uStJ == j && ixStSkip(j, L, base, p, d0, lo, hi, hlo, hhi, ms, uIxN[j])) { lo = 1.0; hi = 0.0; }
#endif
}
// log family (ROOTPOW): L_m = L0 + m S; P = (beta, branch lo, hi), Q = (|s|, mode 0 int / 1 finite / 2 inf, S)
float ixToM(float t, vec2 L0, vec2 S) { return t >= IX_INF ? (S.x > 0.0 ? IX_INF : -IX_INF) : (log(t) - L0.x) / S.x; }
void ixRangeLog(int j, Lf L, vec2 L0, vec2 S, vec4 P, vec4 Q, out float lo, out float hi, out float hlo, out float hhi, out float ms) {
  lo = -IX_INF; hi = IX_INF; hlo = IX_INF; hhi = -IX_INF;
  int mode = int(Q.y + 0.5);
  if (mode == 0) { ms = floor(((P.z + P.w) * 0.5 - L0.y) / (CX_TAU * P.x) + 0.5); lo = ms; hi = ms; return; }
  ms = floor(dot(uIxRef[j] - L0, S) / dot(S, S) + 0.5);
  if (!(abs(ms) < 1e30)) ms = 0.0;
  if (mode == 1) {
    // (dl: how far past the window a member's level can reach one ixApply keeps; the note before INV_HEAD)
    float xa = (P.z - L0.y) / S.y, xb = (P.w - L0.y) / S.y, dl = 1.0;
#ifndef IX_ANISO
    bool near = max(abs(P.z), abs(P.w)) + abs(L0.y) < 2e3 * abs(S.y);
    if (near && ixFin(L.J.xy) && ixFin(L.J.zw) && !IX_SEC_IS(j)) dl = 1.01 * IX_RAMP * ixFoot(L.J, vec2(0.0)) / (Q.x * cx_abs(L.u) * abs(S.y)) + 1e-3;
#endif
    lo = dl < 1.0 ? ceil(min(xa, xb) - dl) : ceil(min(xa, xb)) - 1.0;
    hi = dl < 1.0 ? floor(max(xa, xb) + dl) : floor(max(xa, xb)) + 1.0;
  }
  int rk = uIxRK[j];
  if (rk == 1) {
    // the member ray z = za + t dz, t = |u_m|: the union of the clips of the rays turned by 0 and +-da (the margin as
    // an angle), the hole the intersection of their holes
    vec2 A = uIxAB[j].xy, za = -cdiv(uIxAB[j].zw, A);
    float da = min(1.5 * cx_abs(P.xy) * ixScale(L.J) * ixPix / cx_abs(L.u), 0.3);
    if (!(da >= 0.0)) da = 0.3;
    float rlo = IX_INF, rhi = -IX_INF, rhl = -IX_INF, rhh = IX_INF;
    for (int i = 0; i < 3 * uIxOne; i++) {
      if (i > 0 && !(da > 0.0)) break;
      float an = L0.y + (i == 0 ? 0.0 : (i == 1 ? -da : da));
      float tl, th, tl2, th2;
      ixShapeClip(za, cdiv(vec2(cos(an), sin(an)), A), 0.0, tl, th, tl2, th2);
      if (max(tl, 0.0) < th) { rlo = min(rlo, max(tl, 0.0)); rhi = max(rhi, th); }
      rhl = max(rhl, tl2); rhh = min(rhh, th2);
    }
    float tlo = max(rlo, 0.0), thi = rhi;
    if (!(tlo < thi)) { lo = 1.0; hi = 0.0; return; }
    float a = tlo > 0.0 ? ixToM(tlo, L0, S) : (S.x > 0.0 ? -IX_INF : IX_INF), b = ixToM(thi, L0, S);
    lo = max(lo, ceil(min(a, b)) - 1.0); hi = min(hi, floor(max(a, b)) + 1.0);
    if (rhl <= rhh && rhh > 0.0) {
      float ha = rhl > 0.0 ? ixToM(rhl, L0, S) : (S.x > 0.0 ? -IX_INF : IX_INF), hb = ixToM(rhh, L0, S);
      hlo = floor(min(ha, hb)) + 2.0; hhi = ceil(max(ha, hb)) - 2.0;
    }
#ifdef IX_LEAN
  }
#else
  } else if (rk == 2) {
    vec4 bx = uIxBox[j];
    float a = bx.z > -IX_INF ? (bx.z - L0.x) / S.x : (S.x > 0.0 ? -IX_INF : IX_INF);
    float b = bx.w < IX_INF ? (bx.w - L0.x) / S.x : (S.x > 0.0 ? IX_INF : -IX_INF);
    float mn = min(a, b), mx = max(a, b);
    if (mn > -IX_INF) lo = max(lo, ceil(mn) - 1.0);
    if (mx < IX_INF) hi = min(hi, floor(mx) + 1.0);
  }
#endif
  ixRangeFinish(lo, hi, hlo, hhi, ms);
}
// ---- compositing buffer (4.2): in key steps during the walk (ties larger Im z, then larger Re z); ixTieOrder puts it front to back ----
// the buffer is indexed by loop counters only (unrolled: entries stay in registers, no thread-memory spill)
int ixK() { return min(uKsat, IX_B); }
// The key the early stops compare their lower bounds with (InvPatterns.satKey, Inverse.enumerate's DK): the front's,
// the key of the first entry, the K-th or past it, at which the transmittance of the buffer's layers up to it,
// prod (1 - a cv) at the drawn alpha a, falls below IX_SAT_T, half a level (a member behind it shows less than that);
// none (1e38) while the front lets more through: a front that covers its pixel partly, at a region's anti-aliased edge,
// leaves the rest of the pixel to the members behind it (#3496). A hover-dimmed draw (uKall 0) whose K passes the buffer
// stops at the buffer's last key once full
const float IX_SAT_T = 1.0 / 510.0;   // (InvPatterns.SAT_T)
// Stacked members that cover the same part of a pixel: partial, at the same coverage and facing the same way (their
// edge's direction bG), as the members of one region level do on its anti-aliased edge when a map repeats them (a
// period that is a multiple of the members' step). Their union is that one part, not independent layers: entry i's
// alpha over the pixel is its own within that part, through the part's transmittance after the n entries in front of
// it there, t = (1 - a)^n: c a t / (1 - c + c t), the pixel's transmittance falling by the part's own (c a over the
// pixel when n is 0; 0 behind an opaque one).
// An entry's direction: a cut leaf's range gradient (bG under 50, which twins merge by), or a region's edge normal
// stored as 200 + its angle (no twin, as any bG of 50 or more); 100 for a full cover or none. A
// partial cover and its edge's direction fix the half-plane the edge cuts from the pixel: two half-planes whose covers
// differ by up to IX_SET_C (0.02) and whose directions by up to acos(IX_SET_COS) (0.032 rad, 1.8 degrees) differ on at
// most 0.02 + 0.032 / 2 of the pixel, so taking them as one part errs by under 0.04 of its cover (about 9 levels at
// most), where taking them as independent layers errs by up to 1 - (1 - a)^N - a. Stacked members' covers, reckoned at
// points far apart, differ by up to 1e-2 in float32 (the cube root of z then sin, steps_glide_root_stop: 5e-3 leaves 16 levels)
const float IX_SET_C = 2e-2, IX_SET_COS = 0.9995;
bool ixSameSet(float c1, float g1, float c2, float g2) {
  return c1 < 1.0 && c2 < 1.0 && g1 != 100.0 && g2 != 100.0 && (g1 < 50.0) == (g2 < 50.0) && abs(c1 - c2) <= IX_SET_C && cos(g1 - g2) > IX_SET_COS;
}
int ixSameBefore(int i) {
  float c = 1.0, g = 100.0;
  for (int k = 0; k < IX_B; k++) if (k == i) { c = bC[k]; g = bG[k]; }
  if (!(c < 1.0 && g != 100.0)) return 0;
  int n = 0;
  for (int j = 0; j < IX_B; j++) if (j < i && ixSameSet(bC[j], bG[j], c, g)) n++;
  return n;
}
// entry i's alpha over the pixel at alpha a and coverage c (of the union U), the entries in front of it at alpha af
float ixLayerA(int i, float a, float c, float af) {
  int n = ixSameBefore(i);
  if (n == 0) return a * c;
  float t = pow(max(1.0 - af, 0.0), float(n));
  return c * a * t / max(1.0 - c + c * t, 1e-6);
}
// entry i's alpha in the composite (its pre-pass under IX_LAZY, nComp, and the composite read the same): the farthest
// buffered layer opaque under uLastOpaque when nothing rests behind the buffer, the others at the drawn alpha, a run of one
// set as its union
float ixCompA(int i) {
  bool farthest = uLastOpaque == 1 && i == nb - 1 && ixTr >= 1.0 && !ixTailInf;
  return ixLayerA(i, farthest ? 1.0 : uAlpha, bC[i] / U, uAlpha);
}
float ixDK() {
  if (uKall > 0 && uKsat > IX_B) return 1e38;      // the K-th key is not kept: no early stop
  float T = 1.0, a = uAlpha >= 0.999 ? 1.0 : uAlpha, dk = 1e38;
  for (int i = 0; i < IX_B; i++) {
    if (dk == 1e38 && i < nb) { T *= 1.0 - ixLayerA(i, a, bC[i], a); if (T < IX_SAT_T && i >= ixK() - 1) dk = bD[i]; }
  }
  if (dk == 1e38 && uKall == 0 && uKsat > IX_B && nb == IX_B) dk = bD[IX_B - 1];
#ifdef IX_CARRY
  // (with fading poles, not before the start key's front, ixSD: its key is at least its end key's)
  if (uSingF != 0) dk = max(dk, ixSD);
#endif
  return dk;
}
// The tail rule (K > IX_B for the shape's own alpha, where ixDK() turns the early stop off). Every covering candidate the
// buffer does not keep enters the composite only through ixTr, and the walk sets ixTailInf when a side, still running
// at the end of its budget, ends with three covering members; the composite is then the buffer, plus the rest of the
// light in the buffer's mean colour: ixTr is discarded. So a side of the stop op may stop as soon as (the walker checks
// the side's part: still in range up to infinity, no hole, its last three members covering) its members provably
// (uIxTail, Inverse.prepare) all cover from here on, the union U is final (1), and their keys provably exceed the
// buffer's last key (the stop's lower bound against bD[IX_B - 1]): the full walk would admit none of them, would keep
// the side running to the end of its budget and would close the tail. The composite is the same; the members it
// skipped would only have scaled ixTr. (An unbounded side of a monotone family: exp(H), z^i(H) at alpha <= 0.5 walk
// B + 2 members instead of the whole window.) Not in a staged program (uIxTail), nor its check in the walker
#ifndef IX_STAGED
float ixDKTail() {
  if (uIxTail == 0 || !(uKall > 0 && uKsat > IX_B) || nb < IX_B || !(U >= 1.0)) return 1e38;
#ifdef IX_CARRY
  if (uSingF != 0) return max(bD[IX_B - 1], ixSD);
#endif
  return bD[IX_B - 1];
}
#endif
// a covering candidate the buffer does not keep (not admitted, or dropped off its end): its transmittance, with the
// drawn alpha and the coverage relative to the running union U, enters the composite behind the buffer. A run of such
// candidates that cover one part of the pixel (ixSameSet: the first partial one's, ixRestC and ixRestG) is counted
// (ixRestN) and enters the composite as their union, through that part (ixRestFold)
void ixRest(float cv, float ga) {
  if (cv < 1.0 && ga != 100.0 && (ixRestN == 0 || ixSameSet(ixRestC, ixRestG, cv, ga))) {
    if (ixRestN == 0) { ixRestC = cv; ixRestG = ga; }
    ixRestN++;
    return;
  }
  ixTr *= 1.0 - uAlpha * min(1.0, cv / max(U, 1e-6));
}
// ixRest's run into ixTr: behind the n0 kept entries that cover its part c of the pixel, the part's transmittance goes
// from t0 = (1 - a)^n0 to t0 (1 - a)^ixRestN, and the pixel's by (1 - c + c t0 (1 - a)^ixRestN) / (1 - c + c t0)
void ixRestFold() {
  if (ixRestN == 0) return;
  int n0 = 0;
  for (int j = 0; j < IX_B; j++) if (j < nb && ixSameSet(bC[j], bG[j], ixRestC, ixRestG)) n0++;
  float c = min(1.0, ixRestC / max(U, 1e-6)), q = max(1.0 - uAlpha, 0.0), t0 = pow(q, float(n0));
  ixTr *= (1.0 - c + c * t0 * pow(q, float(ixRestN))) / max(1.0 - c + c * t0, 1e-6);
}
${IX_TIE_ORDER}// the step of a key (Inverse's dStep): ln(1 + D) / IX_ORDER_D rounded (below 2^24 for every finite float D, so a whole
// float); bQ holds each buffer entry's, one log per key as it enters
float ixStep(float D) { return floor(log(1.0 + D) / IX_ORDER_D + 0.5); }
bool ixFront(float q1, vec2 t1, float q2, vec2 t2) {
  // (the walk's buffer order, Inverse's byStep: keys in the same step are ordered by the tie rule, so a buffer cut to its first entries keeps those of that total order; ixTieOrder then puts the entries front to back)
  if (q1 != q2) return q1 < q2;
  return ixTieWins(t1, t2);
}
// ---- early stop (3.6): a side stops when its members' keys provably exceed the front's by more than the stop band
// (a member within the tie band may still come in front by the tie rule) ----
float ixRayBoxDist(vec2 a, vec2 v, float smax) {
  float lo = 0.0, hi = smax;
  if (!(abs(v.x) > 1e-30)) { if (a.x < uWin.x || a.x > uWin.z) lo = IX_INF; }
  else { float t1 = (uWin.x - a.x) / v.x, t2 = (uWin.z - a.x) / v.x; lo = max(lo, min(t1, t2)); hi = min(hi, max(t1, t2)); }
  if (!(abs(v.y) > 1e-30)) { if (a.y < uWin.y || a.y > uWin.w) lo = IX_INF; }
  else { float t1 = (uWin.y - a.y) / v.y, t2 = (uWin.w - a.y) / v.y; lo = max(lo, min(t1, t2)); hi = min(hi, max(t1, t2)); }
  if (lo <= hi) return 0.0;
  float d = ixBoxDist(a);
  if (smax < IX_INF) d = min(d, ixBoxDist(a + smax * v));
  float vv = dot(v, v);
  if (vv > 0.0) {
    for (int i = 0; i < 4; i++) {
      vec2 c = vec2(i < 2 ? uWin.x : uWin.z, (i & 1) == 0 ? uWin.y : uWin.w);
      float s = clamp(dot(c - a, v) / vv, 0.0, smax);
      d = min(d, cx_abs(a + s * v - c));
    }
  }
  return d;
}
// The AFF rule's bound (its twin InvPatterns.addStopLB, which Inverse's affStopLB calls, has the argument): the keys of the members
// after zm on the side of step v are at least log2(1 + (the ray zm + v + s v's distance to W's centre, less e) / R), plus,
// where the step is a whole multiple of the key's period, the singular terms of zm with each distance |zm - P|_T grown by
// the drift and the rounding. uIxStopPer (Inverse's prep.stopPer): .x the drift d (-1: no singular terms, as with
// GLR.setPerStop(false); -2: no prep.stopPer, so no stop by this rule, the full walk), .y the members n, .z |B / A| + |W's
// centre|, .w PER_EPS
uniform vec4 uIxStopPer;
float ixAddStopLB(vec2 zm, vec2 v) {
  float vl = cx_abs(v), e = uIxStopPer.w * (cx_abs(zm) + uIxStopPer.y * vl + uIxStopPer.z);
  vec2 u = v / vl, ac = zm + v - 0.5 * (uWin.xy + uWin.zw);
  float lb = log2(1.0 + max(0.0, cx_abs(ac + max(0.0, -dot(ac, u)) * u) - e) / uWinR);
  for (int i = 0; i < 4; i++) {
    if (i >= uSingN || uIxStopPer.x < 0.0) break;
#ifdef IX_CARRY
    if (((uSingF >> i) & 1) == 1) continue;
#endif
    lb += uSing[i].z * max(0.0, log2(uWinRs / (cx_abs(ixSingD(zm, uSing[i].xy)) + uIxStopPer.x + e)));
  }
  return lb;
}
#if IX_POW || IX_PRE
// a prefix's stop (InvPatterns.prefixStopLB; the power prefix's at the stop op, uIxStopT, and the outer of two periodic
// families', uIxPreT): y = al u + be (t0); 1 / |A1'|, 1 / q (a power prefix's q, the IPOW's n or the ROOTPOW's s), F
// and the kind (t1): 0, a power prefix, r = |y|^(1/q) / |A1'|; 1, exp, r = ln|y| / |A1'|; 2, sin, cos, sinh, cosh,
// r = acosh(max(1, |y|)) / |A1'|, or ln|y| / |A1'| past |y| = 1e18, where float32's acosh overflows (ln stays below
// acosh); r - F less its float32 rounding, IX_POW_EPS (|r| + |F|), glsl.js's define of the CPU twin's POW_EPS. Not in a
// boundary pass: a band is every candidate's, not the K front ones'
bool ixPrefixStop(vec4 t0, vec4 t1, vec2 p, bool goUp, vec2 umem, float dk) {
#ifdef IX_STAGED
  if (uEdgeOnly >= 1) return false;
#endif
  vec2 y = cmul(t0.xy, umem) + t0.zw, ap = cmul(t0.xy, p) * (goUp ? 1.0 : -1.0);
  if (dot(y, ap) < 0.0) return false;
  float a = cx_abs(y + ap), F = t1.z;
  float r = (t1.w == 0.0 ? pow(a, t1.y) : t1.w == 1.0 || a > 1e18 ? log(a) : acosh(max(1.0, a))) * t1.x;
  return log2(1.0 + max(0.0, r - F - IX_POW_EPS * (abs(r) + abs(F))) / uWinR) > dk + ixStopBand(dk);
}
#endif
// whether the walker tries a stop at op j after a member: the stop op, once the member's walk ended on a leaf
// (ixLastOk), and with two periodic families the outer one's after every member (its prefix stop, ixStopAdd, reads the
// member alone, as Inverse.enumerate's does)
bool ixStopsAt(int j) {
#if IX_PRE
  if (j == uIxPreOp) return true;
#endif
  return j == uIxStopOp && ixLastOk;
}
// an active family loop ends at the per-pixel total of leaves (Inverse.enumerate's leafCap; the same count and place)
bool ixCapped(bool act) {
#if IX_PRE
  return act && uIxLeafCap > 0 && ixLeafN >= uIxLeafCap;
#else
  return false;
#endif
}
// additive family at a stop op: the outer of two periodic families' prefix stop, the Mobius rule (members on an arc
// converging to pAcc) or the AFF rule (a proven lower bound of the keys still to come on the ray z_m + s dir q)
bool ixStopAdd(int j, vec2 p, bool goUp, vec2 umem, float dk) {
#if IX_PRE
  if (j == uIxPreOp) return ixPrefixStop(uIxPreT[0], uIxPreT[1], p, goUp, umem, dk);
#endif
#if IX_POW
  // (a power prefix's stop, uIxPAccInP < 0: ixPrefixStop)
  if (uIxStopMobOn && uIxPAccInP < 0.0) return ixPrefixStop(uIxStopT[0], uIxStopT[1], p, goUp, umem, dk);
#endif
#if IX_MOB
  if (uIxStopMobOn) {
    if (!ixLastFin) return false;
    if (dot(umem - uIxStopMob.xy, p) * (goUp ? 1.0 : -1.0) < 0.0) return false;
    vec2 pa = uIxStopMob.zw;
    float r = cx_abs(ixLastZ - pa);
    float LB = log2(1.0 + max(0.0, ixBoxDist(pa) - r) / uWinR) + uIxPAccInP * max(0.0, log2(uWinRs / r));
    return LB > dk + ixStopBand(dk);
  }
#endif
  if (!(dk < 1e37) || uIxRK[j] != 1 || uIxStopPer.x < -1.5) return false;
  float lb = ixLastD;
  // (the members still to come start at the next one, z_m + q: a member past the front need not be walked to stop)
  if (ixLastFin) {
    vec2 q = cdiv(p, uIxAB[j].xy);
    lb = ixAddStopLB(ixLastZ, goUp ? q : -q);
  }
  return lb > dk + ixStopBand(dk);
}
bool ixStopLog(int j, vec2 S, bool goUp, float dk) {
  if (!(dk < 1e37) || uIxRK[j] != 1) return false;
  float dir = goUp ? 1.0 : -1.0, lb;
  if (!ixLastFin) lb = dir * S.x > 0.0 ? ixLastD : -1e38;
  else {
    vec2 za = -cdiv(uIxAB[j].zw, uIxAB[j].xy), z = za + (ixLastZ - za) * exp(dir * S.x);   // the next member
    if (!ixFin(z)) z = ixLastZ;
    if (dir * S.x > 0.0) lb = log2(1.0 + ixRayBoxDist(z, z - za, IX_INF) / uWinR);
    else {
      lb = log2(1.0 + ixRayBoxDist(z, za - z, 1.0) / uWinR);
      for (int i = 0; i < 4; i++) {
        if (i >= uSingN) break;
#ifdef IX_CARRY
        if (((uSingF >> i) & 1) == 1) continue;
#endif
        float far = max(cx_abs(z - uSing[i].xy), cx_abs(za - uSing[i].xy));
        if (far < uWinRs) lb += uSing[i].z * log2(uWinRs / far);
      }
    }
  }
  return lb > dk + ixStopBand(dk);
}
// ---- patterns with analytic footprints (6.1, 6.2) ----
vec2 ixDivL(vec2 a, vec2 b) { return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / max(dot(b, b), 1e-37); }
// UTIL's checker for the analytic footprints. For a filter narrower than a cell (w < 1) the box-filtered square wave is
// the ramp clamp(2 q / w, -1, 1) around the nearest cell edge n (q = p - n, exact in float32), signed (-1)^n: the same
// value as UTIL's difference of two fract() terms, without its cancellation (at deep zooms that difference was rounding
// noise: colours past c0 / c1, then the average). Interiors are exactly +-1; the ramp is at least 2 ulps of
// p wide. Wider filters (w >= 1, moire-faded anyway) keep UTIL's form.
float ixSq(float p, float w) {
  if (w >= 1.0) return clamp(2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w, -1.0, 1.0);
  float n = floor(p + 0.5), q = p - n;
  float sgn = n - 2.0 * floor(0.5 * n) > 0.5 ? -1.0 : 1.0;
  return sgn * clamp(2.0 * q / max(w, max(2.4e-7 * abs(p), 1e-30)), -1.0, 1.0);
}
float ixChecker(vec2 p, vec2 w) { return 0.5 - 0.5 * ixSq(p.x, w.x) * ixSq(p.y, w.y); }
// vSrc: the source point relative to vQ (0, or near a saturation anchor its pattern-aligned origin: SPEC 13.12)
// gpA: near a saturation anchor (p != 0), the log-polar cell coordinates relative to the corner nearest to log p (xy)
// and that corner's integer shift mod 2 (zw); gpA.z = -1 otherwise
#ifndef IX_CARRY
vec3 ixPattern(vec2 vSrc, vec2 vQ, vec2 gK, vec4 gpA, vec2 dX, vec2 dY, bool hasLam, vec2 lam, vec2 dLX, vec2 dLY, float vJac) {
${PATTERN_SRC('analytic')}  return col;
}
#endif
#if IX_ANC
// ---- saturation anchors (SPEC 13.12; Inverse.anchorModel / anchorPx): z = p + delta near p = (+-1 - B) / A (tan: +-i).
// Per anchor a, uAnc[4a..4a+3] = model (type 0 none / 1 sure / 2 cone / 3 circle, its radius m, flag, sgn), geometry
// (cone: u1, u2; circle: v0 = p - c, r, K), pattern (p - Q, Q), (p, log p; log p.x < -1e29: p = 0). uAncAB = (A, B)
// of the affine ops between the anchor op and z, uAncLA = log A.
uniform vec4 uAncAB; uniform vec2 uAncLA; uniform vec4 uAnc[8]; uniform vec4 uAncK; uniform vec4 uAncG[2];
bool ixAnchorPx(int a, vec2 dz, vec2 lz, vec2 dX, vec2 dY, vec2 dLX, vec2 dLY, out float s, out vec2 n) {
  vec4 M = uAnc[4 * a], G = uAnc[4 * a + 1];
  int type = int(M.x + 0.5);
  s = -1e38; n = vec2(0.0);
  if (type == 0 || !(exp(min(lz.x, 80.0)) < M.y)) return false;
  if (type == 1) { s = M.z * IX_BIG; return true; }
  if (type == 2) {
    float sA, sB; vec2 nA, nB;
    ixDirHalf(G.xy, lz.y, dLX, dLY, 1.0, sA, nA);
    ixDirHalf(-G.zw, lz.y, dLX, dLY, 1.0, sB, nB);
    bool pickA = M.z > 0.5 ? sA < sB : sA > sB;
    s = (pickA ? sA : sB) * M.w; n = (pickA ? nA : nB) * M.w;
    return true;
  }
  float sg = M.z * M.w;
  if (lz.x < -60.0) { ixDirHalf(ixUnit(vec2(-G.y, G.x)), lz.y, dLX, dLY, sg, s, n); return true; }   // the tangent at p
  vec2 v = G.xy + dz;
  float vv = cx_abs(v);
  float Lc = (G.w - 2.0 * dot(G.xy, dz) - dot(dz, dz)) / (G.z + vv);
  vec2 g = -v / max(vv, 1e-37);
  ixFromGrad(sg * Lc, sg * dot(g, dX), sg * dot(g, dY), s, n);
  return true;
}
#endif
float ixLog2Det(vec4 J) {
  float m = max(max(abs(J.x), abs(J.y)), max(abs(J.z), abs(J.w)));
  if (!(m > 0.0) || !(m < 3.4e38)) return 0.0;
  vec4 K = J / m;
  return log2(abs(K.x * K.w - K.y * K.z)) + 2.0 * log2(m);
}
// ---- one candidate (SPEC 4.2 Leaf): coverage with the facing rule, then admission (twin merge, shading on admission)
#ifdef IX_CARRY
// the carried colour, its chain evaluation alone keeping the arguments of powers and exponentials (cxKeepOn, CX_KEEP_DYN: the colour
// plot's kept functions; the walk evaluates the same functions with them off). The only place the flag is set, and it is cleared on
// the way out: ixCarryCol returns here whatever its branch
vec3 ixCarryColKept(vec2 z, bool zf, vec2 dX, vec2 dY) {
#ifdef CX_KEEP_DYN
  cxKeepOn = true;
#endif
  vec3 c = ixCarryCol(z, zf, dX, dY);
#ifdef CX_KEEP_DYN
  cxKeepOn = false;
#endif
  return c;
}
#endif
// shading on admission: the candidate's packed colour
highp uint ixShadeAdm(vec2 z, bool zf, vec2 dX, vec2 dY, Lf L, vec2 pv, vec2 pq, vec2 pk, vec4 pg, bool phl, vec2 plam, vec2 dLX, vec2 dLY) {
#ifdef IX_CARRY
  // the carried colour: the colour plane's colour of the sheet's point (the steps view's program variant). Every draw of
  // the variant sets uPattern 9 (drawInverse), so the variant holds no pattern code
  return ixPack(ixCarryColKept(z, zf, dX, dY));
#else
  // (the area-scale pattern's log2 |dw/dz| only for that pattern)
  float vJac = uPattern == 7 ? -0.5 * (IX_HASLAM(L) ? 2.0 * L.lam.x / IX_LN2 + ixLog2Det(L.JL) : ixLog2Det(L.J)) : 0.0;
  // an overflowed z (only with Lambda) shades as a far point in its direction: cells too small, the moire average
  // (a non-finite footprint: a critical value at the pixel centre, shaded with the moire average)
  bool fin = zf && ixFin(dX) && ixFin(dY);
  vec2 dXs = fin ? dX : vec2(1e30), dYs = fin ? dY : vec2(1e30);
  if (!zf) pv = 1e30 * vec2(cos(L.lam.y), sin(L.lam.y));
  return ixPack(ixPattern(pv, pq, pk, pg, dXs, dYs, phl, plam, dLX, dLY, vJac));
#endif
}
void ixAdmit(float D, vec2 tz, float cv, float ga, float fp, vec2 z, bool zf, vec2 dX, vec2 dY, Lf L, vec2 pv, vec2 pq, vec2 pk, vec4 pg, bool phl, vec2 plam, vec2 dLX, vec2 dLY) {
  float q = ixStep(D);
${B >= 8 ? glsl`  // (B = 8, alpha < 0.5: up to 17 covering candidates per pixel, admission was 60 % of the pass.) The common case, a
  // candidate that cannot merge with a twin (fully covering, or no range gradient) while the admission limit is the
  // buffer's end: behind the last entry of a full buffer it is not kept (one comparison); otherwise it is inserted
  // from the end, entries behind it moving back one slot, up to the first entry in front of it (one comparison for
  // the walk's usual, key-ordered arrivals). The same buffer as the scan and shift below, which candidates that may
  // merge with a twin (partial and bound) still take. exp(H) at alpha 0.3, dpr 2: 6.0 -> 4.5 ms per pass (for B 3
  // and 5 this path measured 4-10 % slower: the scan below stays there). Both paths decide first, then shade a kept
  // candidate at the one ixShadeAdm call site and insert it their own way: a shader compiler inlines every call, so two
  // call sites would hold two copies of the shading. (The scan keeps its indentation inside if (!fast): the text B 3 and
  // 5 compile stays the same.)
  bool fast = (cv >= 1.0 || ga >= 50.0) && ixK() + 2 >= IX_B;
  if (fast && nb == IX_B && !ixFront(q, tz, bQ[IX_B - 1], bZ[IX_B - 1])) { ixRest(cv, ga); return; }
` : ''}  // position: the entries in front of the candidate (a prefix of the sorted buffer)
  int pos = 0;
${B >= 8 ? '  if (!fast) {\n' : ''}  for (int i = 0; i < IX_B; i++) if (i < nb && !ixFront(q, tz, bQ[i], bZ[i])) pos = i + 1;
  // twin merge with the neighbour at pos - 1 (first) or pos
  if (cv < 1.0 && ga < 50.0) {
    int tw = -1;
    for (int i = 0; i < IX_B; i++) {
      if (tw < 0 && (i == pos - 1 || i == pos) && i < nb && bC[i] < 1.0 && bG[i] < 50.0 && cos(ga - bG[i]) < -0.5 && cx_abs(tz - bZ[i]) <= fp) tw = i;
    }
    if (tw >= 0) {
      for (int i = 0; i < IX_B; i++) if (i == tw) { bC[i] = min(1.0, bC[i] + cv); U = max(U, bC[i]); }
      return;
    }
  }
  // (past the admission limit only a candidate within the tie band above the K-th smallest kept key, which may still be
  // among the first K by ixTieOrder, and only while the buffer has room)
  if (pos >= min(IX_B, ixK() + 2)) {
    float dK = 1e38;
    for (int i = 0; i < IX_B; i++) {
      if (i >= nb) break;
      int below = 0;
      for (int j = 0; j < IX_B; j++) if (j < nb && bD[j] < bD[i]) below++;
      if (below < min(ixK(), nb)) dK = dK == 1e38 ? bD[i] : max(dK, bD[i]);
    }
    if (pos >= IX_B || !(D - dK <= ixKeepBand(dK))) { ixRest(cv, ga); return; }
  }
${B >= 8 ? '  }\n' : ''}  if (nb == IX_B) ixRest(bC[IX_B - 1], bG[IX_B - 1]);
#ifdef IX_LAZY
  highp uint col = 0u;
  ixSNew = IxS(z, dX, dY, zf);
#else
  highp uint col = ixShadeAdm(z, zf, dX, dY, L, pv, pq, pk, pg, phl, plam, dLX, dLY);
#endif
#ifdef IX_SEC
  col |= uint(ixOwn * 255.0 + 0.5) << 24u;   // (the copy's share, ixOwn, in the colour's free byte)
#endif
${B >= 8 ? `  if (fast) {
    int p = min(nb, IX_B - 1);
    bool done = false;
    for (int i = IX_B - 1; i > 0; i--) {
      if (done || i > p) continue;
      if (ixFront(q, tz, bQ[i - 1], bZ[i - 1])) { bD[i] = bD[i - 1]; bQ[i] = bQ[i - 1]; bZ[i] = bZ[i - 1]; bC[i] = bC[i - 1]; bG[i] = bG[i - 1]; bCol[i] = bCol[i - 1]; IX_SMV(i, i - 1) }
      else { bD[i] = D; bQ[i] = q; bZ[i] = tz; bC[i] = cv; bG[i] = ga; bCol[i] = col; IX_SNEW(i) done = true; }
    }
    if (!done) { bD[0] = D; bQ[0] = q; bZ[0] = tz; bC[0] = cv; bG[0] = ga; bCol[0] = col; IX_SNEW(0) }
    nb = min(nb + 1, IX_B);
    return;
  }
` : ''}  for (int i = IX_B - 1; i > 0; i--) {
    if (i > pos) { bD[i] = bD[i - 1]; bQ[i] = bQ[i - 1]; bZ[i] = bZ[i - 1]; bC[i] = bC[i - 1]; bG[i] = bG[i - 1]; bCol[i] = bCol[i - 1]; IX_SMV(i, i - 1) }
    else if (i == pos) { bD[i] = D; bQ[i] = q; bZ[i] = tz; bC[i] = cv; bG[i] = ga; bCol[i] = col; IX_SNEW(i) }
  }
  if (pos == 0) { bD[0] = D; bQ[0] = q; bZ[0] = tz; bC[0] = cv; bG[0] = ga; bCol[0] = col; IX_SNEW(0) }
  nb = min(nb + 1, IX_B);
}
float invLeaf(Lf L, out bool cov) {
#if IX_PRE
  ixLeafN++;
#endif
  vec2 z = L.u;
  bool zf = ixFin(z);
  vec2 dX = vec2(L.J.x * ixDwX.x + L.J.y * ixDwX.y, L.J.z * ixDwX.x + L.J.w * ixDwX.y);
  vec2 dY = vec2(L.J.x * ixDwY.x + L.J.y * ixDwY.y, L.J.z * ixDwY.x + L.J.w * ixDwY.y);
  vec2 dLX = vec2(0.0), dLY = vec2(0.0);
  if (IX_HASLAM(L)) {
    dLX = vec2(L.JL.x * ixDwX.x + L.JL.y * ixDwX.y, L.JL.z * ixDwX.x + L.JL.w * ixDwX.y);
    dLY = vec2(L.JL.x * ixDwY.x + L.JL.y * ixDwY.y, L.JL.z * ixDwY.x + L.JL.w * ixDwY.y);
  }
  // (a critical value exactly at the pixel centre: dz/dw infinite or NaN, float32 having an exact 0 there; the
  // pixel's preimage is a small neighbourhood of the critical point: ixFromGrad answers +-1e38 for a non-finite
  // gradient, so the region's sign there decides, and ixAdmit shades with the moire average, never NaN (a black
  // pixel). The float64 twin also takes footprints past 1e12 (1 + |z|) as critical.)
  float s; vec2 n;
  bool done = false;
  // the pattern's inputs: the source point (relative to its pattern origin) and log z with its footprints
  vec2 pv = z, pq = vec2(0.0), pk = vec2(0.0), plam = L.lam, pdLX = dLX, pdLY = dLY;
  vec4 pg = vec4(0.0, 0.0, -1.0, 0.0);
  bool phl = IX_HASLAM(L);
#if IX_ANC
  // near a saturation anchor: the shape's local model there, on the stable offset delta = z - p (SPEC 13.12)
  if (ixAncA >= 0) {
    int a = ixAncA;
    vec2 adz = cdiv(ixAncD, uAncAB.xy), alz = ixAncL - uAncLA;
    vec2 adLX = cmul(ixAncDL, ixDwX), adLY = cmul(ixAncDL, ixDwY);
    done = ixAnchorPx(a, adz, alz, dX, dY, adLX, adLY, s, n);
    vec4 PQ = uAnc[4 * a + 2], PL = uAnc[4 * a + 3];
    pv = PQ.xy + adz; pq = PQ.zw; pk = a == 0 ? uAncK.xy : uAncK.zw; phl = true;
    if (PL.z < -1e29) { plam = alz; pdLX = adLX; pdLY = adLY; }
    else {
      vec2 eps = cdiv(adz, PL.xy), zz = PL.xy + adz;
      vec2 l1 = cx_abs(eps) < 1e-4 ? eps - 0.5 * cmul(eps, eps) : clog(vec2(1.0, 0.0) + eps, CX_PI, 0.0);
      plam = PL.zw + l1;
      pdLX = cdiv(dX, zz); pdLY = cdiv(dY, zz);
      vec4 GA = uAncG[a];
      pg = vec4(l1 * (16.0 / TAU) + GA.xy, GA.zw);
    }
  }
#endif
  // (a copy drawn alone where its share is none, ixOwn 0: its coverage, the shape's times ixOwn, is 0 whatever the shape
  // answers, and the edge passes leave it out (sh 0), so the shape and its chain are not evaluated, s the out answer and
  // ixShapePx's flags (ixNonLin, ixRough, ixWide) false; nor does it mark the coarse draw's ixNearAll. Its key and its
  // record (ixSheetKey, ixLast*) are the leaf's as before. A REPT leaf (ixRepDel >= 0) reads the shape's distance to its
  // edge for its unresolved mark, so it evaluates it)
  bool noShare = false;
#ifdef IX_SEC
  noShare = uIxSecOp >= 0 && uIxSecAlone == 1 && ixOwn == 0.0;
#ifdef IX_REPT
  noShare = noShare && ixRepDel < 0.0;
#endif
#endif
  if (noShare) {
    s = -1e38; n = vec2(0.0);
#ifdef IX_STAGED
    ixNonLin = false; ixRough = false; ixWide = false;
#endif
  } else if (!done) ixShapePx(z, zf, dX, dY, L, dLX, dLY, s, n);
  // (sh: the candidate's share of its layer, ixOwn in a copy drawn alone, else 1. A candidate is drawn where sh is more
  // than half, or half on the upper side of its window (ixOwnHi), and is no candidate elsewhere, so that the copies,
  // whose shares of a member add up to 1, draw each pixel of its band and fill once and as the walk over every copy
  // does, in either pass. The coarse draw (uCoarse 1) reaches with any share, so that it walks every pixel a band may
  // be drawn at, and fills as the cut does)
  float sh = 1.0;
  bool shHi = true;
#ifdef IX_SEC
  if (uIxSecOp >= 0 && uIxSecAlone == 1) { sh = ixOwn; shHi = ixOwnHi; }
#endif
#ifdef IX_STAGED
  // (|s| >= 1e37 is the in / out answer ixFromGrad gives at +-1e38: those stay as they are, only a finite level is grown)
  if (uShStage > 0 && s > -1e37 && s < 1e37) s += uStageGrow;
  // (a footprint over which the chain bends, ixShapePx: in or out by its sign, no band; an anchor's answer, done, is
  // its own)
  // (sLin: the level before the bend test takes its sign alone, from which a rough candidate's fill keeps away)
  float sLin = s;
  if (!done && ixNonLin && s > -1e37 && s < 1e37) s = s > 0.0 ? 1e38 : -1e38;
  bool cutIn = sh > 0.5 || (sh == 0.5 && shHi), bandIn = uCoarse == 1 ? sh > 0.0 : cutIn;
  if (uEdgeOnly >= 1 && s == s && bandIn) {
    if (cutIn) ixDMax = max(ixDMax, s);
    float on = 1.0;
    if (uEdgeDash.x > 0.0) {
      float dP = uEdgeDash.x + uEdgeDash.y, du = mod(ixArcQ * uEdgeDash.z, dP);
      on = clamp(max(min(du, uEdgeDash.x - du), du - dP) + 0.5, 0.0, 1.0);
    }
    float e = on * clamp(uEdgeW - abs(s) + 0.5, 0.0, 1.0), ec = clamp(uEdgeCW - abs(s) + 0.5, 0.0, 1.0), f = cutIn ? clamp(s + 0.5, 0.0, 1.0) : 0.0;
    // (a rough candidate, ixShapePx's: its own bucket (a widened one's fill alone), and its fill alone beyond its rounding
    // and the band's reach)
    if (!done && ixRough) {
      ixRoughAny = true;
      if (!ixWide) { ixEdgeR = max(ixEdgeR, e); ixEdgeCR = max(ixEdgeCR, ec); ixDMinR = min(ixDMinR, abs(s)); }
      ixFillR = max(ixFillR, f);
      if (cutIn && sLin > ixErrPx + max(uEdgeW, uEdgeCW) + 0.5) ixFill = 1.0;
    } else {
      ixSmooth = true;
      ixEdge = max(ixEdge, e); ixEdgeC = max(ixEdgeC, ec); ixFill = max(ixFill, f); ixDMin = min(ixDMin, abs(s));
    }
  }
#endif
#ifdef IX_SEC
  // (a copy of a root's sector: the layer covers by the shape alone, the copy's share of it ixOwn, set by the root's
  // member)
  // (cut: a leaf whose colour the cut-in reads inside its cut, uCutIn; a copy's leaf with a share of its layer)
  bool sec = uIxSecOp >= 0, bound = !sec && L.lvl < 1e30 && (L.lg.x != 0.0 || L.lg.y != 0.0);
  bool cut = bound || (sec && L.lvl > -0.5 && L.lvl < 1e30 && (L.lg.x != 0.0 || L.lg.y != 0.0));
#else
  bool sec = false, bound = L.lvl < 1e30 && (L.lg.x != 0.0 || L.lg.y != 0.0);
  bool cut = bound;
#endif
  vec2 lgi = cut ? ixUnit(vec2(dot(L.lg, ixDwX), dot(L.lg, ixDwY))) : vec2(0.0);
  bool facing = bound && dot(n, lgi) < -0.5;
  float cv = clamp(sec ? s + 0.5 : facing ? min(s, 0.5) + min(L.lvl, 0.5) : min(s, L.lvl) + 0.5, 0.0, 1.0);
#ifdef IX_SEC
  // (a copy drawn alone, uIxSecAlone: the layer's coverage is its share of it, which the admission, the stop's front key
  // (ixDK), the composite and the tail rule all read; its colour then takes no share again)
  if (sec && uIxSecAlone == 1) { cv *= ixOwn; ixOwn = 1.0; }
#endif
#ifdef IX_REPT
  // a REPT leaf (ixRepDel >= 0: its chain error, z within it of a true member; Inverse.enumerate's leaf): within
  // ixRepDel and half a pixel of the region's edge its coverage is known only when ixRepDel is at most REPT_AA_TOL px;
  // otherwise the leaf is unresolved and covers nothing. A full cover ends the search (the walker's REPT loop)
  if (ixRepDel >= 0.0) {
    float dpx = ixRepDel / (ixScale(L.J) * ixPix);
    if (!(abs(s) > dpx + 0.5) && !(dpx <= IX_REP_AA_TOL)) { ixRepUnres = true; cv = 0.0; }
    if (cv >= 1.0) ixRepFull++;
  }
#endif
  float D = ixSheetKey(z, zf, L);
  cov = cv > 0.0;
  ixLastOk = true; ixLastFin = zf; ixLastD = D; ixLastZ = z;
  if (cov) {
    nCov++;
    U = max(U, cv);
    vec2 tz = zf ? z : (IX_HASLAM(L) ? 1e30 * vec2(cos(L.lam.y), sin(L.lam.y)) : vec2(0.0));
    // carg, not atan(y, x): ANGLE's Metal translation returns +pi/2 for atan(-1, -0.0), and a range gradient along the
    // pixel y axis has x = -0.0, so the two sides of a healed cut through pixel centres never merged (a half-covered
    // line)
    // (only a partial candidate can merge with a twin, and only with a partial entry: a full one keeps no angle)
    // (a partial region edge's normal, as 200 + its angle, for the stacked members' union, ixSameSet)
    float ga = bound && zf && cv < 1.0 ? carg(lgi) : zf && cv < 1.0 ? 200.0 + carg(n) : 100.0;
    // (uCutIn: the colour read a pixel inside the cut, along the level's gradient in the pixel's axes, lgi; tz keeps the
    // leaf's own point)
    if (uCutIn == 1 && cut && zf && L.lvl < 1.0) {
      vec2 sh = (1.0 - L.lvl) * lgi, dz = sh.x * dX + sh.y * dY;
      z += dz; pv += dz; plam += sh.x * pdLX + sh.y * pdLY;
    }
#ifdef IX_CARRY
    if (uSingF != 0 && D + ixDSx < ixSD) { ixSD = D + ixDSx; ixSZ = z; ixSF = zf; ixSdX = dX; ixSdY = dY; }
#endif
    ixAdmit(D, tz, cv, ga, cx_abs(dX) + cx_abs(dY), z, zf, dX, dY, L, pv, pq, pk, pg, phl, plam, pdLX, pdLY);
  }
  IX_RECORD(L, D, cov)
  return D;
}
`;
  // a globe program's pixel is anisotropic: the walk's range levels are converted to pixels along the footprint vectors
  // (GLChain's ixFoot under IX_ANISO; set by INV_MAIN(globe))
  const INV_GLOBE_PRE = '#define IX_ANISO 1\nvec2 ixAwX, ixAwY;\n';
  // B: compile-time buffer size; globe: Sphere view geometry. A flat program's uStraight = 1 outputs straight colour
  // (the composite's colour over its alpha, and its alpha), for a draw blended by SRC_ALPHA_SATURATE (drawInverse's
  // saturate); 0, premultiplied
  const INV_MAIN = (globe) => glsl`
${globe ? 'in vec3 vP; uniform vec3 uEye;' : 'uniform int uStraight;'}
void main() {
${globe ? glsl`  vec3 P = normalize(vP);
  // S = 0, N = infinity, the conjugate lift's inverse w = (P.x - i P.y) / (1 - P.z); near the north pole w = 1 / u
  // with u = (P.x + i P.y) / (1 + P.z), no cancellation
  vec2 w = P.z <= 0.0 ? vec2(P.x, -P.y) / (1.0 - P.z) : cinv(P.xy / (1.0 + P.z));
  ixDwX = dFdx(w); ixDwY = dFdy(w);
  ixAwX = ixDwX; ixAwY = ixDwY;
  ixPix = sqrt(abs(ixDwX.x * ixDwY.y - ixDwX.y * ixDwY.x));` : `  vec2 f = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw;
  vec2 w = uCenter + (f * uInvScale + uCenterLo);
#ifdef IX_NR_N
  ixPixW = w; ixNrTexel = ivec2(gl_FragCoord.xy - uVp.xy);
#endif
  ixDwX = vec2(uInvScale.x, 0.0); ixDwY = vec2(0.0, uInvScale.y);
  ixPix = uInvScale.x;`}
  nb = 0; nCov = 0; U = 0.0; ixTailInf = false; ixTr = 1.0; ixRestC = 1.0; ixRestG = 99.0; ixRestN = 0; ixLastOk = false; ixLastFin = false; ixLastD = 0.0; ixLastZ = vec2(0.0);
#ifdef IX_CARRY
  ixSD = 1e38;
#endif
#ifdef IX_STAGED
  ixEdge = 0.0; ixEdgeC = 0.0; ixFill = 0.0; ixNearAll = false; ixWErr = IX_ULP2 * cx_abs(w) / ixPix; ixSmooth = false; ixEdgeR = 0.0; ixEdgeCR = 0.0; ixFillR = 0.0;
  ixDMin = 1e38; ixDMax = -1e38; ixDMinR = 1e38; ixRoughAny = false;
#endif
#ifdef IX_REPT
  ixRepFail = false; ixRepCap = false; ixRepUnres = false; ixRepCont = false; ixRepRim = false; ixRepFull = 0; ixRepDel = -1.0; ixRepW = w; ixRepOwn = false;
  if (ixRepKeep()) discard;
#endif
${globe ? '' : '#ifdef IX_STAGED\n  if (uCoarse == 2) {\n    vec2 cu = (gl_FragCoord.xy - uVp.xy) / uVp.zw * uCoarseSz, ct = 1.0 / vec2(textureSize(uCoarseM, 0));\n    vec4 m0 = textureLod(uCoarseM, cu + ct * vec2(-1.0, -1.0), 0.0), m1 = textureLod(uCoarseM, cu + ct * vec2(1.0, -1.0), 0.0);\n    vec4 m2 = textureLod(uCoarseM, cu + ct * vec2(-1.0, 1.0), 0.0), m3 = textureLod(uCoarseM, cu + ct * vec2(1.0, 1.0), 0.0);\n    float gmin = min(min(m0.g, m1.g), min(m2.g, m3.g)), gmax = max(max(m0.g, m1.g), max(m2.g, m3.g)), rmax = max(max(m0.r, m1.r), max(m2.r, m3.r));\n    if (rmax <= 0.0 && (gmax <= 0.0 || gmin >= 1.0)) { float f = gmin * uTint.a; o = uEdgeOnly == 2 ? vec4(1e38, gmin >= 1.0 ? 1e38 : -1e38, 0.0, 0.0) : vec4(uTint.rgb * f, f); return; }\n  }\n  vec4 dd = uCoarse >= 3 ? texelFetch(uCoarseM, ivec2(gl_FragCoord.xy - uVp.xy), 0) : vec4(0.0);\n  bool mk = dd.x < 0.0;\n  if (uCoarse >= 3 && (!mk || uCoarse == 3)) { ixSmooth = true; float d = !mk ? dd.x : dd.x == IX_D0 ? 0.0 : -dd.x; ixEdge = clamp(uEdgeW - d + 0.5, 0.0, 1.0); ixEdgeC = clamp(uEdgeCW - d + 0.5, 0.0, 1.0); ixFill = mk ? dd.y : clamp(dd.y + 0.5, 0.0, 1.0); }\n  else\n#endif\n'}  invWalk(w);
${globe ? '' : '#ifdef IX_STAGED\n  if (uEdgeOnly == 2) { if (ixRoughAny) { if (!ixSmooth) ixFill = max(ixFill, ixFillR); float d = ixSmooth ? ixDMin : ixDMinR; o = vec4(d > 0.0 ? -d : IX_D0, ixFill, 0.0, 0.0); } else o = vec4(ixDMin, ixDMax, 0.0, 0.0); return; }\n  if (uEdgeOnly == 1) { if (!ixSmooth) { ixEdge = ixEdgeR; ixEdgeC = ixEdgeCR; ixFill = max(ixFill, ixFillR); } float cc = ixEdgeC * uEdgeCA, l = uCoarse == 1 && ixNearAll ? 1.0 : ixEdge * uEdgeA, f = ixFill * uTint.a; o = vec4(uEdgeC * l, l) + (vec4(uEdgeCC * cc, cc) + vec4(uTint.rgb * f, f) * (1.0 - cc)) * (1.0 - l); return; }\n#endif\n'}#ifdef IX_REPT
  // a pixel of a REPT search with no cover and no certified answer (a failed certificate, the node budget, a leaf
  // unresolved by its chain error): the grey no-value hatch of the plane's colouring (dcolorAt's NaN), opaque, in the
  // pane's own pixel phase (uIxRepFc: this target's origin in the pane's framebuffer); in a region mask's pass
  // (uIxRepHatch 1) the mark (1, 0, 0, 0), or (1, 0, 1, 0) on the image's rim (ixRepRim), which no premultiplied colour
  // is: drawInverse's composite turns it into the stencil mark for the hatch drawn over the masked picture
  // (GLR.reptHatchFill)
  // a pixel of a first pass whose search did not end: the continue mark (0, 1, 0, 0), no premultiplied colour either,
  // for the second pass
  if (ixRepCont) { o = vec4(0.0, 1.0, 0.0, 0.0); return; }
  if (nCov == 0 && (ixRepFail || ixRepCap || ixRepUnres)) {
    if (uIxRepHatch == 1) { o = vec4(1.0, 0.0, ixRepRim ? 1.0 : 0.0, 0.0); return; }
    o = vec4(nanHatch(gl_FragCoord.xy + uIxRepFc, uDpr), 1.0);
    return;
  }
#endif
  ixTieOrder();
  ixRestFold();
  float T = 1.0;
  vec3 C = vec3(0.0);
#ifdef IX_SEC
  // (a copy of a root's sector: each layer by its share, the colour's high byte, and that share's alpha A; the copies'
  // A sum to the composite's, so the saturate blend adds them up exactly, InvPatterns.sectorShare)
  float A = 0.0, mo = 0.0;
  for (int i = 0; i < IX_B; i++) { if (i >= nb) break; mo += float(bCol[i] >> 24u) / 255.0; }
  mo /= max(1.0, float(nb));
#endif
#ifdef IX_LAZY
  // (the entries the composite below reads, nComp: its transmittance is the entries' cover alone, never their colour;
  // all nb when the tail's mean is read, nShade. Each shaded once, through ixCarryColKept and packed to 8 bits as an
  // eager entry's colour is, ixShadeAdm)
  int nComp = 0;
  for (int i = 0; i < IX_B; i++) {
    if (i >= nb || T < 1.0 / 255.0) break;
    float a = ixCompA(i);
    T *= 1.0 - a;
    nComp = i + 1;
  }
  bool tail = nb > 0 && T >= 1.0 / 255.0 && (ixTr < 1.0 || ixTailInf);
  int nShade = tail ? nb : nComp;
  T = 1.0;
  vec3 cS[IX_B];
  for (int i = 0; i < IX_B; i++) {
    if (i >= nShade) break;
    cS[i] = ixUnpack(ixPack(ixCarryColKept(bS[i].z, bS[i].f, bS[i].dx, bS[i].dy)));
  }
// (IX_READ and IX_TAIL are used inside if's own parentheses and add none: the eager composite expands to the text of
// one written without them)
#define IX_COL(i) cS[i]
#define IX_READ(i) i >= nComp
#define IX_TAIL tail
#else
#define IX_COL(i) ixUnpack(bCol[i])
#define IX_READ(i) i >= nb || T < 1.0 / 255.0
#define IX_TAIL nb > 0 && T >= 1.0 / 255.0 && (ixTr < 1.0 || ixTailInf)
#endif
  for (int i = 0; i < IX_B; i++) {
    if (IX_READ(i)) break;
    float a = ixCompA(i);
#ifdef IX_SEC
    float own = float(bCol[i] >> 24u) / 255.0;
    C += T * a * own * IX_COL(i); A += T * a * own;
#else
    C += T * a * IX_COL(i);
#endif
    T *= 1.0 - a;
  }
  // behind the buffer: the covering candidates it did not keep (their exact transmittance ixTr, coloured with the
  // buffer's mean: they are not shaded), then the tail closure for infinitely many sheets beyond a truncated window
  if (IX_TAIL) {
    vec3 mc = vec3(0.0);
    for (int i = 0; i < IX_B; i++) { if (i >= nb) break; mc += IX_COL(i); }
    mc /= float(nb);
#ifdef IX_SEC
    mc *= mo; A += T * (1.0 - ixTr) * mo;
    if (ixTailInf || uLastOpaque == 1) A += T * ixTr * mo;
#endif
    C += T * (1.0 - ixTr) * mc; T *= ixTr;
    if (ixTailInf || uLastOpaque == 1) { C += T * mc; T = 0.0; }
  }
#ifdef IX_SEC
  float cover = uIxSecOp >= 0 ? A : 1.0 - T;
#else
  float cover = 1.0 - T;
#endif
#ifdef IX_CARRY
  // (with fading poles: the end key's composite mixed with the start key's front, its colour packed as an entry's, by the
  // glide's weight uFadeS, Inverse.sheetKey's start)
  if (uSingF != 0 && ixSD < 1e38) C = mix(C, cover * ixUnpack(ixPack(ixCarryColKept(ixSZ, ixSF, ixSdX, ixSdY))), uFadeS);
#endif
${globe ? `  float a = U * cover;
  if (!(a > 0.0)) { o = vec4(0.0); return; }
  vec3 v = normalize(uEye - vP);
  o = vec4(toSrgb(shade(toLin(U * C / a), P, v, 1.0)) * a, a);` : `  float a = U * cover;
  o = uStraight == 1 ? (a > 0.0 ? vec4(C / cover, a) : vec4(0.0)) : vec4(U * C, a);`}
}
`;
  // the carried colour's layers (GLR.carryLayers): uL's layers 0 .. uN-1 front to back, alpha a layer's cover of the pixel
  // (1 where it covers it, a strip's share across a cut's image, #2916), composited as the exact pass does: each layer at
  // uA, the farthest opaque, each by its cover (comp(n): the first n layers so). A frame mid-fade (a frame at rest after a
  // moving one, a moving frame at the press or before it arrives) is the mix of a base and all uN's composite by
  // uSettle (0: the base, colour and alpha): the composite of uM of them, or with uW0 in (0, 1) the mix of uM's and
  // uM + 1's by uW0 (a frame at rest after a moving frame that was itself mid-fade)
  const CARRY_LAYERS_FS = `
uniform highp sampler2DArray uL; uniform int uN, uM; uniform float uA, uSettle, uW0;
out vec4 o;
vec4 comp(ivec2 p, int n) {
  vec3 C = vec3(0.0);
  float T = 1.0;
  vec4 cur = texelFetch(uL, ivec3(p, 0), 0);
  for (int j = 0; j < 8; j++) {
    if (j >= n || !(cur.a > 0.0)) break;
    vec4 nxt = j + 1 < n ? texelFetch(uL, ivec3(p, j + 1), 0) : vec4(0.0);
    float a = (nxt.a > 0.0 ? uA : 1.0) * cur.a;
    C += T * a * cur.rgb;
    T *= 1.0 - a;
    cur = nxt;
  }
  return vec4(C, 1.0 - T);
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec4 r = comp(p, uN);
  if (!(uM < uN && uSettle < 1.0)) { o = r; return; }
  vec4 b = comp(p, uM);
  o = mix(uW0 > 0.0 ? mix(b, comp(p, uM + 1), uW0) : b, r, uSettle);
}
`;
  // half-resolution passes (cost guard, motion frames): the half-size target, upscaled bilinearly over the pane; and a
  // kept layer drawn back, with uMixW > 0 mixed texel for texel with a second layer (uMix): 1 - uMixW of one, uMixW of the other
  const INV_UP_FS = `
uniform sampler2D uHalf, uMix; uniform vec4 uVp; uniform vec2 uHalfSz; uniform float uMixW;
out vec4 o;
void main() {
  vec2 p = (gl_FragCoord.xy - uVp.xy) / uVp.zw * uHalfSz;
  o = textureLod(uHalf, p, 0.0);
  if (uMixW > 0.0) o = mix(o, textureLod(uMix, p, 0.0), uMixW);
}
`;

