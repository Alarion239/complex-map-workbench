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
  // The end key's front ramp (#3897; the consultant's decisions on #3695, 7872093872, and #4102, 8096437335): where the
  // composite's first two entries' keys cross, its front switches from one preimage to the other; the composite takes
  // the two in both orders, weighted by the first's key share, so the switch is blended over about a pixel, a coverage
  // ramp across the crossing line. FRONT_RAMP is its one switch: false compiles none of it, and every IX_RAMP_* is
  // empty or the composite's own text (the exact switch). INV_RAMP is its GLSL in the inverse pass's head, each IX_RAMP_*
  // a macro at one place of the pass:
  //  - IX_RAMP_DECL, IX_RAMP_F0, IX_RAMP_GET(k), IX_RAMP_XCH(k), IX_RAMP_PUT(k), IX_RAMP_MV(i, j) and IX_RAMP_NEW(i)
  //    (the buffer's declaration, ixSwap, ixAdmit's IX_SMV and IX_SNEW): an eager entry's footprint |dX| + |dY| (bF,
  //    ixAdmit's fp) kept beside it; a lazy entry reads it from its shading's arguments (bS);
  //  - IX_RAMP_W (main, after ixTieOrder; none under IX_REPT, whose front is its walk's first covering member): the
  //    first entry's weight ixRw, as IX_FADE_MIX weighs the start front (InvPatterns.frontWeight, without the coverage
  //    factor, which the entries' alphas carry): d the first entry's key less the second's, ordered front first where
  //    the front is the same preimage over the quad (InvPatterns.frontSteady), else by ixTieWins, so that d keeps its
  //    orientation over the quad and fwidth(d) reads the keys' slope; the first takes clamp(0.5 - d / fwidth(d)) of
  //    the pair, the rest goes to the second. The band, |d| < fwidth(d) / 2, is in key units scaled by the key's
  //    gradient: across a straight crossing 1 to 1.42 px wide (fwidth's |x| + |y| over the gradient's length), and
  //    the front keeps at least half. Where fwidth(d) is within IX_RAMP_FLAT tie bands (keys flat to each other over
  //    the quad: a tangential or exact tie, which the tie rule orders), or the runner-up changes across the quad with
  //    the front the same (InvPatterns.frontJump: d then jumps with no crossing), the front takes all, so the band
  //    never widens into a patch. uIxRamp 0 (GLR.setFrontRamp, tests) gives the switch. ixRa0 and ixRa1: the two
  //    entries' alphas (ixCompA), read only where the pair is blended. fwidth is taken for every pixel past the
  //    per-pixel exits before it, as IX_FADE_MIX's is, with the same bound: a quad neighbour that has left mixes no
  //    colour but the pixel's own first two;
  //  - IX_RAMP_SHADE(n) (main, IX_LAZY's shaded count): the second entry shaded where the pair is blended, and only
  //    there;
  //  - IX_RAMP_READ(i) and IX_RAMP_K(i, T, a) (the composite's loop): the second entry read where the pair is blended,
  //    though the first covers the pixel, and the first two entries' weights in place of T a: the first's
  //    a0 (w + (1 - w)(1 - a1)), the second's a1 (1 - w a0), the composite of the order (0, 1) at w and (1, 0) at
  //    1 - w; the transmittance past both is (1 - a0)(1 - a1) in either order
  const FRONT_RAMP = true;
  let frontRampOff = false;   // (GLR.setFrontRamp(false), tests: every draw at uIxRamp 0, the switch)
  const INV_RAMP = FRONT_RAMP ? glsl`uniform int uIxRamp; float ixRw = 1.0, ixRa0 = 1.0, ixRa1 = 1.0; const float IX_RAMP_FLAT = 1.0;
#ifdef IX_LAZY
#define IX_RAMP_DECL
#define IX_RAMP_FP(i) (cx_abs(bS[i].dx) + cx_abs(bS[i].dy))
#define IX_RAMP_F0
#define IX_RAMP_GET(k)
#define IX_RAMP_XCH(k)
#define IX_RAMP_PUT(k)
#define IX_RAMP_MV(i, j)
#define IX_RAMP_NEW(i)
#else
#define IX_RAMP_DECL float bF[IX_B];
#define IX_RAMP_FP(i) bF[i]
#define IX_RAMP_F0 float f_ = 0.0;
#define IX_RAMP_GET(k) f_ = bF[k];
#define IX_RAMP_XCH(k) { float f2_ = bF[k]; bF[k] = f_; f_ = f2_; }
#define IX_RAMP_PUT(k) bF[k] = f_;
#define IX_RAMP_MV(i, j) bF[i] = bF[j];
#define IX_RAMP_NEW(i) bF[i] = fp;
#endif
#define IX_RAMP_W { bool r_ = uIxRamp == 1 && nb > 1 && abs(bD[0] - bD[1]) < 1e30, p_ = ixTieWins(bZ[0], bZ[1]); float d_ = r_ ? (p_ ? bD[0] - bD[1] : bD[1] - bD[0]) : 0.0, fw_ = fwidth(d_), fF_ = fwidth(r_ ? bD[0] - bD[1] : 0.0); vec2 jS_ = fwidth(nb > 0 ? bZ[0] : vec2(0.0)), jR_ = fwidth(r_ ? bZ[1] : vec2(0.0)); if (r_) { bool t_ = jS_.x + jS_.y <= IX_FRONT_JUMP * IX_RAMP_FP(0), c_ = !t_ || jR_.x + jR_.y <= IX_FRONT_JUMP * IX_RAMP_FP(1); if (t_) { p_ = true; d_ = bD[0] - bD[1]; fw_ = fF_; } if (c_ && fw_ > IX_RAMP_FLAT * ixTieBand(min(bD[0], bD[1]))) { float q_ = clamp(0.5 - d_ / fw_, 0.0, 1.0); ixRw = p_ ? q_ : 1.0 - q_; } if (ixRw < 1.0) { ixRa0 = ixCompA(0); ixRa1 = ixCompA(1); } } }
#define IX_RAMP_SHADE(n) max(n, ixRw < 1.0 ? 2 : 0)
#define IX_RAMP_READ(i) && (i != 1 || !(ixRw < 1.0))
#define IX_RAMP_K(i, T, a) (i < 2 && ixRw < 1.0 ? (i == 0 ? a * (ixRw + (1.0 - ixRw) * (1.0 - ixRa1)) : a * (1.0 - ixRw * ixRa0)) : T * a)
` : glsl`#define IX_RAMP_DECL
#define IX_RAMP_F0
#define IX_RAMP_GET(k)
#define IX_RAMP_XCH(k)
#define IX_RAMP_PUT(k)
#define IX_RAMP_MV(i, j)
#define IX_RAMP_NEW(i)
#define IX_RAMP_W
#define IX_RAMP_SHADE(n) n
#define IX_RAMP_READ(i)
#define IX_RAMP_K(i, T, a) T * a
`;
  const INV_FADE = `const float IX_FRONT_JUMP = 4.0;
${INV_RAMP}#ifdef IX_CARRY
uniform int uSingF; uniform float uFadeS;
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
