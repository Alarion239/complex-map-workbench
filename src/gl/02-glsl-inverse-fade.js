  // A carried colour pass's start layer (#3267): a glide's fading poles of the map up to its source plane (bit i of uSingF
  // for uSing[i], Inverse.sheetKey's start) leave the frame's key D, the end key, and the frame mixes the start key's front
  // into the end key's composite by the start share uFadeS. INV_FADE is its GLSL in the inverse pass's head, each IX_FADE_*
  // a macro at one place of the pass and empty in every other program:
  //  - IX_FADE_KEY0 and IX_FADE_TERM(i, z, L, p) (ixSheetKey): such a point's term, at its track's weight, goes to ixDSx,
  //    the start key's part past D, in place of D;
  //  - IX_FADE_SKIP(i) (ixKeyExp and the stops' lower bounds): such a point is left out, as the start key's D is at least D;
  //  - IX_FADE_LEAF(DS, tz, z, zf, dX, dY) (invLeaf): a covering candidate's start key DS into the start front, as
  //    ixTieOrder orders the buffer (Inverse.order; InvPatterns.frontTake): ixSDm the smallest start key, ixSD and its tie
  //    point ixST the candidate in front within its tie band (ixKeyTie, ixTieWins), and its point, finiteness and
  //    footprints for its colour;
  //  - IX_FADE_DK(dk) (ixDK, ixDKTail): no early stop before the smallest start key;
  //  - IX_FADE_INIT and IX_FADE_MIX (main): the start front reset, and the composite C mixed with the front's colour,
  //    packed as an entry's, by uFadeS
  const INV_FADE = `#ifdef IX_CARRY
uniform int uSingF; uniform float uFadeS;
float ixDSx; float ixSD; float ixSDm; vec2 ixST; vec2 ixSZ; bool ixSF; vec2 ixSdX; vec2 ixSdY;
#define IX_FADE_KEY0 ixDSx = 0.0;
#define IX_FADE_TERM(i, z, L, p) if (((uSingF >> (i)) & 1) == 1) { ixDSx += uSing[i].z * keyRamp(IX_HASLAM(L) && L.lam.x < -60.0 && p.x == 0.0 && p.y == 0.0 ? log2(uWinRs) - L.lam.x / IX_LN2 : log2(uWinRs / cx_abs(ixSingD(z, p)))); continue; }
#define IX_FADE_SKIP(i) if (((uSingF >> (i)) & 1) == 1) continue;
#define IX_FADE_LEAF(DS, tz, z, zf, dX, dY) if (uSingF != 0) { float ds_ = DS; bool w_ = ds_ < ixSDm ? !(ixSD < 1e38 && ixKeyTie(ds_, ixSD) && ixTieWins(ixST, tz)) : ixKeyTie(ixSDm, ds_) && ixTieWins(tz, ixST); ixSDm = min(ixSDm, ds_); if (w_) { ixSD = ds_; ixST = tz; ixSZ = z; ixSF = zf; ixSdX = dX; ixSdY = dY; } }
#define IX_FADE_DK(dk) (uSingF != 0 ? max(dk, ixSDm) : (dk))
#define IX_FADE_INIT ixSD = 1e38; ixSDm = 1e38;
#define IX_FADE_MIX if (uSingF != 0 && ixSD < 1e38) C = mix(C, cover * ixUnpack(ixPack(ixCarryColKept(ixSZ, ixSF, ixSdX, ixSdY))), uFadeS);
#else
#define IX_FADE_KEY0
#define IX_FADE_TERM(i, z, L, p)
#define IX_FADE_SKIP(i)
#define IX_FADE_LEAF(DS, tz, z, zf, dX, dY)
#define IX_FADE_DK(dk) dk
#define IX_FADE_INIT
#define IX_FADE_MIX
#endif
`;
