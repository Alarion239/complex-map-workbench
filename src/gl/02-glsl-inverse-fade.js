  // A carried colour pass's start layer (#3267): a glide's fading poles of the map up to its source plane (bit i of uSingF
  // for uSing[i], Inverse.sheetKey's start) leave the frame's key D, the end key, and the frame mixes the start key's front
  // into the end key's composite by the start share uFadeS. INV_FADE is its GLSL in the inverse pass's head, each IX_FADE_*
  // a macro at one place of the pass and empty in every other program:
  //  - IX_FADE_KEY0 and IX_FADE_TERM(i, z, L, p) (ixSheetKey): such a point's term, at its track's weight, goes to ixDSx,
  //    the start key's part past D, in place of D;
  //  - IX_FADE_SKIP(i) (ixKeyExp and the stops' lower bounds): such a point is left out, as the start key's D is at least D;
  //  - IX_FADE_LEAF(DS, tz, z, zf, dX, dY, cv) (invLeaf): a covering candidate's start key DS into the start front, as
  //    ixTieOrder orders the buffer (Inverse.order; InvPatterns.frontTake): ixSDm the smallest start key, ixSD and its tie
  //    point ixST the candidate in front within its tie band (ixKeyTie, ixTieWins), and its point, finiteness,
  //    footprints for its colour and coverage ixSC; ixSR* the same of the runner-up, the candidate next in that order;
  //  - IX_FADE_DK(dk) (ixDK, ixDKTail): no early stop before the smallest start key;
  //  - IX_FADE_INIT and IX_FADE_MIX (main): the start front reset, and the composite C mixed by uFadeS with the start
  //    colour: the front's colour over the runner-up's at the front's weight (InvPatterns.frontWeight), each packed as
  //    an entry's by one ixCarryColKept call. That weight is the front's coverage over U times its key share: d the
  //    first's start key less the second's, the first takes clamp(0.5 - d / fwidth(d)), so where the two keys cross
  //    the front's switch from one preimage to the other is blended over about a pixel; where fwidth(d) is within the
  //    tie band (keys equal over the quad) the front takes all. d keeps its orientation over the quad, so that fwidth
  //    reads the keys' slope: the pair is ordered front first where the front is the same preimage over the quad (its
  //    tie point's fwidth, |x| + |y|, within IX_FRONT_JUMP of its footprints |dX| + |dY|, its move per pixel step;
  //    InvPatterns.frontSteady), as two preimages whose ixTieWins order turns over the quad would flip d's sign; else,
  //    the front switching within the quad, by ixTieWins. Where the front is the same preimage and the runner-up is
  //    not (InvPatterns.frontJump), the runner-up changed across the quad, and d with it, with no crossing: the front
  //    takes all, as a blend over that jump would leak a far colour in at the quad's corner. With no runner-up the
  //    front's colour is the start colour. fwidth is taken for every pixel of a frame with fading poles, so its control
  //    flow is uniform except past the per-pixel exits before it (IX_REPT's ixRepKeep discard, its continue mark and
  //    its no-value hatch, main in 02-glsl-inverse.js): there a quad neighbour has left and fwidth reads an undefined
  //    value. That costs no colour outside the pixel's own two: a NaN fails each comparison it enters (the front's
  //    steady test: the tie order, no jump; the runner-up's: a jump; the band test: the front takes all), and any
  //    other value moves a_ only within [0, 1] (clamp), a mix of the front's colour and the runner-up's
  const INV_FADE = `#ifdef IX_CARRY
uniform int uSingF; uniform float uFadeS; const float IX_FRONT_JUMP = 4.0;
float ixDSx; float ixSD; float ixSDm; vec2 ixST; vec2 ixSZ; bool ixSF; vec2 ixSdX; vec2 ixSdY; float ixSC;
float ixSRD; vec2 ixSRT; vec2 ixSRZ; bool ixSRF; vec2 ixSRdX; vec2 ixSRdY;
#define IX_FADE_KEY0 ixDSx = 0.0;
#define IX_FADE_TERM(i, z, L, p) if (((uSingF >> (i)) & 1) == 1) { ixDSx += uSing[i].z * keyRamp(IX_HASLAM(L) && L.lam.x < -60.0 && p.x == 0.0 && p.y == 0.0 ? log2(uWinRs) - L.lam.x / IX_LN2 : log2(uWinRs / cx_abs(ixSingD(z, p)))); continue; }
#define IX_FADE_SKIP(i) if (((uSingF >> (i)) & 1) == 1) continue;
#define IX_FADE_LEAF(DS, tz, z, zf, dX, dY, cv) if (uSingF != 0) { float ds_ = DS; bool w_ = ds_ < ixSDm ? !(ixSD < 1e38 && ixKeyTie(ds_, ixSD) && ixTieWins(ixST, tz)) : ixKeyTie(ixSDm, ds_) && ixTieWins(tz, ixST); ixSDm = min(ixSDm, ds_); if (w_) { if (ixSD < 1e38) { ixSRD = ixSD; ixSRT = ixST; ixSRZ = ixSZ; ixSRF = ixSF; ixSRdX = ixSdX; ixSRdY = ixSdY; } ixSD = ds_; ixST = tz; ixSZ = z; ixSF = zf; ixSdX = dX; ixSdY = dY; ixSC = cv; } else if (ds_ < ixSRD ? !(ixSRD < 1e38 && ixKeyTie(ds_, ixSRD) && ixTieWins(ixSRT, tz)) : ixKeyTie(ixSRD, ds_) && ixTieWins(tz, ixSRT)) { ixSRD = ds_; ixSRT = tz; ixSRZ = z; ixSRF = zf; ixSRdX = dX; ixSRdY = dY; } }
#define IX_FADE_DK(dk) (uSingF != 0 ? max(dk, ixSDm) : (dk))
#define IX_FADE_INIT ixSD = 1e38; ixSDm = 1e38; ixSRD = 1e38;
#define IX_FADE_MIX if (uSingF != 0) { bool r_ = ixSD < 1e38 && ixSRD < 1e38, p_ = ixTieWins(ixST, ixSRT); float d_ = r_ ? (p_ ? ixSD - ixSRD : ixSRD - ixSD) : 0.0; r_ = r_ && abs(d_) < 1e30; float fw_ = fwidth(r_ ? d_ : 0.0), fF_ = fwidth(r_ ? ixSD - ixSRD : 0.0); vec2 jS_ = fwidth(ixSD < 1e38 ? ixST : vec2(0.0)), jR_ = fwidth(r_ ? ixSRT : vec2(0.0)); if (ixSD < 1e38) { float a_ = 1.0; bool t_ = jS_.x + jS_.y <= IX_FRONT_JUMP * (cx_abs(ixSdX) + cx_abs(ixSdY)), c_ = !t_ || jR_.x + jR_.y <= IX_FRONT_JUMP * (cx_abs(ixSRdX) + cx_abs(ixSRdY)); if (t_) { p_ = true; d_ = ixSD - ixSRD; fw_ = fF_; } if (r_ && c_ && fw_ > ixTieBand(min(ixSD, ixSRD))) { float q_ = clamp(0.5 - d_ / fw_, 0.0, 1.0); a_ = p_ ? q_ : 1.0 - q_; } if (r_) a_ *= min(ixSC / U, 1.0); vec3 s_ = vec3(0.0); for (int k_ = 0; k_ < 2; k_++) { bool f_ = k_ == 0; if (!f_ && !(a_ < 1.0)) break; vec3 c_ = ixUnpack(ixPack(ixCarryColKept(f_ ? ixSZ : ixSRZ, f_ ? ixSF : ixSRF, f_ ? ixSdX : ixSRdX, f_ ? ixSdY : ixSRdY))); s_ = f_ ? c_ : mix(c_, s_, a_); } C = mix(C, cover * s_, uFadeS); } }
#else
#define IX_FADE_KEY0
#define IX_FADE_TERM(i, z, L, p)
#define IX_FADE_SKIP(i)
#define IX_FADE_LEAF(DS, tz, z, zf, dX, dY, cv)
#define IX_FADE_DK(dk) dk
#define IX_FADE_INIT
#define IX_FADE_MIX
#endif
`;
