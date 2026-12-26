  // ---- the staged exclusion: a member walk that no member of can reach a later plane's shape (#3685) ----
  // A staged draw (IX_STAGED: the carried program for a shape of a later plane, uShStage > 0) tests each leaf z of the walk at
  // F(z) = F_{uGs -> uShStage}(z), the chain at rest from the walk's plane to the shape's. Its walks have no tail rule (ixDKTail is
  // compiled out: coverage at F(z) is not monotone along a member line), so a family whose members never cover walks its whole
  // budget, uIxN members, at every pixel: about 95 % of the pixels of z^(1/3) then sin's glide frames, each member through ixChain3.
  // ixStSkip proves, per pixel and branch, that no member of the family's line comes within reach of the shape, and the walker
  // then skips that branch's walk: the frame is the walk's, byte for byte, as nothing the skipped members would add can show.
  //
  // When it applies (stSpec, per draw; otherwise uStJ is -1 and every walk runs): the draw's map is (uGs, uShStage],
  // the shape on the last plane b of the glide's step; the plan's ops are, in forward order, a prefix of steps before b
  // that is either affine ops alone (z -> y = A z + B) or affine ops then one ROOTPOW drawn as a sector copy alone, or
  // walked on its own branch with no copy (Inside regions' principal sheet; #3192, #3816: y = (A1 z + B1)^s on the
  // copy's own branch, s = 1/n), then step b's ops: one affine op u = a1 y + b1, the additive family op (members u_m =
  // u0 + m p) and any ops after it; step b at rest is f(y) with f sin or cos and the members' line in y real (p / a1
  // real), or f exp and the line imaginary (p / a1 imaginary); the shape is a disc or an annulus (their levels are
  // signed distances, gradient 1), with a box.
  //
  // The curves. A member's point at plane b - 1 is y_m = (u_m - b1) / a1 = y0 + m dy, dy = p / a1. A member in the copy's own
  // sector (or any member, with no root) has F(z_m) = f(y_m), since the prefix at rest maps z_m back to y_m.
  //  - f = sin, dy real: y_m = x_m + i c with c = Im y0 fixed, and sin(x + i c) = sin x cosh c + i cos x sinh c, so every
  //    F lies on the ellipse X^2 / cosh^2 c + Y^2 / sinh^2 c = 1; cos(x + i c) = sin(x + pi/2 + i c) lies on the same one.
  //    |f'| = |cos y| <= cosh c, |f''| <= cosh c, and |cos y|^2 = cos^2 x + sinh^2 c >= sinh^2 c.
  //  - f = exp, dy imaginary: y_m = r + i t_m with r = Re y0 fixed, and exp(y_m) lies on the circle |F| = e^r; |f'| = |f''| = e^r.
  // Floats move c (or r) a little along the walked members: the curve is taken over that range, the union of the nested ellipses
  // (or circles) between its ends, and the test asks the box to lie wholly outside the largest or wholly inside the smallest.
  // Where the curve meets the box, the walked members' points are taken one by one (f(y_m) for each of the copy's own sector):
  // the line's step is often a whole number of f's periods (2 pi / t for sin at t = 1 / k), and then every member lands on one
  // point of the curve, or on a few.
  //
  // The reach. A leaf's level in px is s = L / g, L the shape's signed distance at F (negative outside) and g = |J^T grad L| <=
  // sqrt(|gx|^2 + |gy|^2) <= sqrt 2 max(|gx|, |gy|), gx and gy the differences of F over the pixel's footprints (ixChain3). A
  // leaf adds nothing to a pass when s < -T, T the band that pass reads: half the wider of the line and casing on an edge
  // draw (uEdgeOnly 1: uEdgeW, uEdgeCW), half the widest of those and the reach of the stroke that reads the walk in a kept
  // walk (uEdgeOnly 2: uStT.x too), 0 on a fill draw; + 1/2 (the fill's ramp) + uStageGrow (+ uStT.y, 0 but under a test
  // switch). stSpec's T, the widest of a draw's passes, is each pass's or more. So a member is out of reach when its F
  // is farther than T sqrt 2 sup|f'| e' from the shape, e' bounding the footprint's image in y: dy/dw = d0 J / a1 (d0 = du/dv,
  // the same for every member, J the walk's dv/dw, conformal), e_y = |d0 / a1| |J| max(|dwX|, |dwY|), and through a root
  // e' <= e_y / (1 - n e_y / |y|) while n e_y <= |y| / 2. The box grows by that distance, the differences' rounding (2 ulps
  // of F in g) and a float margin.
  //
  // What must not change besides the fill and bands (a doubt walks):
  //  - in a band pass, a rough member (ixShapePx's ixRough, set only there: its own bucket): the rounding bound IX_ULP2 (|z| /
  //    fp_z + sup|F| / (inf|f'| e_y / 2)) stays below IX_ROUGH_PX over the walked members; in the coarse draw (uCoarse 1), a
  //    non-linear member (ixNonLin, whose ixNearAll marks its pixel reached): |gx - gbx| <= |f''| e'^2 + |f'(eta)| |y''| |dX|^2
  //    with |y''| |dX|^2 <= (n - 1) e'^2 / |y| through a root, against |gx| >= 0.9 |f'(y)| e_y, so the bend bound (sup|f''| /
  //    inf|f'| (1 + (n - 1) e' / |y|) + (n - 1) / |y|) e' (e' / e_y) / 0.9 stays below IX_BEND / 2. Elsewhere a far non-linear
  //    member adds nothing (its level goes to its sign) but its candidacy, below;
  //  - a member by the copy's sector edges: within a px of either edge ray its share is partial and its F is f of the point
  //    across the root's cut, and within a footprint its differences cross the cut: any walked member within 3 e' of an edge
  //    ray walks;
  //  - ixSmooth: a walked member in the copy's own sector is a smooth candidate of the band passes, so a skip in one sets it
  //    (the composite reads the rough bucket only at a pixel with no smooth candidate);
  //  - the walked members are known: the whole member line from ms, uIxN of them alternately up and down, or a finite range
  //    of at most uIxN members walked whole; holes, kRange (uIxKOp) and anything else walk.
  // The GLSL (no comments of its own: the published script's template strings hold few), under IX_STSKIP (stCompiled) inside
  // IX_STAGED; ixRangeAdd (02-glsl-inverse.js) calls ixStSkip last, under IX_STSKIP, and empties the range of a branch it
  // excludes, so the walker's own test of an empty range skips that branch; with every copy at once ixStSkip narrows the
  // branch's range in place instead (its lo, hi, hole and ms are inout: ixStAll, below). Its uniforms: uStJ, the plan's additive
  // family op whose walk ixStSkip may skip (-1: none); uStK, f: 1 sin, 3 cos (the ellipse), 2 exp (the circle); uStY, (1 / a1,
  // b1); uStPre, (n, |B| or |B1|, the root's draw: 0 none, 1 a sector copy alone (or its own branch walked alone), 2 a
  // copy whose members past a side are kept (a test switch's), 3 every copy at once (ixStAll), round(q)'s parity); uStSec, the
  // copy's edge rays, with every copy at once the principal sector's (cos, sin of s lo;
  // cos, sin of s hi); uStBox, the shape's box at plane b (x0, y0, x1, y1); uStT, T's terms beside uEdgeW and uEdgeCW (stTUni): x,
  // half the kept walk's reach px, set by a draw that keeps its walk and read in that walk alone, so the draws of other
  // bands keep it as it was; y, 0, or a test switch's change of T; z, q's fraction (ST_AT_GLSL's); w, 1 with the members
  // reduced, plus 2 for no exclusion; uStC (ST_AT_GLSL's: each ray's cross(e, dy)). ixStIv narrows [mlo, mhi] to the integers m with lo
  // < a + b m < hi (taken a little wide: a member at an end counts). ixStSkip(j, L, u0, p, d0, lo, hi, hl, hh, ms, nmax): whether
  // no member of op j's line u0 + m p (its range, hole, start and budget; L the walk state before the op, d0 = du/dv) can
  // reach the staged shape; in order: the walked window, the line in y and its footprint, the sector's edge rays, the curve's
  // parameter over the window (c = |Im y| or r = Re y, with the floats' margin), the band passes' rounding and the coarse
  // draw's bend, the grown box against the curve, else the walked members' points one by one (those of the copy's own sector).
  // Its magnitudes are length()'s, not cx_abs's (a copy each, inlined): one that overflows to infinity or underflows to 0 fails a
  // guard, and the branch walks.
  //
  // Every copy at once (#3954; uStPre.z 3: Everywhere draws a later plane's region's band and tint once for all of a root's
  // sector copies, stSpec's all, for sin and cos; exp walks). Each member is a candidate, tested at F = f(rho y), rho turning y
  // into the root's principal sector (chainRange's root at rest): ixStRed reduces the members of that sector alone and drops
  // none (ixStPast stays false). ixStSkip computes the window, the line and its footprint as above, then ixStAll(y0, dy, m0,
  // m1, ymax, ymin, n, ey, ep, lo, hi, hl, hh, ms), in order:
  //  - the edge guard at each of the n rays (the principal sector's two turned by 2 pi / n each): a window member within 3 e'
  //    of any of them, its differences across a cut, keeps the window whole (false);
  //  - the principal members' test (okP): the line's ellipse over the window and the grown box, with the rounding and bend
  //    bounds as above; where they fail, every principal member walks;
  //  - the other sectors' test (okR): rho y_m lies on the line turned by a multiple of 2 pi / n, and |sin y|, |cos y| >=
  //    sinh |Im y| while |f'| <= 1 + |F|, so a member whose level reaches T has |F| <= (R + A + K) / (1 - K): R the box's
  //    farthest corner, A the float margin, K = T (sqrt 2 e' e^e' + 4.8e-7) + 4e-6 e^e' (ymax + 1) the reach per unit of
  //    |f'| over its tube; while K < 1/2 none past |Im rho y| = Q = asinh of that (plus a float margin) can reach. An excluded
  //    one's rounding and bend bounds take |F| / |f'| and |f''| / |f'| <= coth(Q - e'); where they or K fail, every such
  //    member walks;
  //  - each window member, by its sector (its angle from the principal sector's first ray): a principal one is kept where
  //    its reduced point lies in the grown box (or okP fails), another where |Im rho y_m| <= Q (or okR fails);
  //  - the kept members' hull and its widest gap as the one hole, inside the walk's own window (never past it), ms clamped
  //    into it and out of the hole; any member cut sets ixSmooth (in a band pass: every member is a candidate); none kept,
  //    true (the branch skipped). stAllTwin is its float64 twin (test/t_st_skip.js).
  const ST_SKIP_GLSL = `#ifdef IX_STAGED
#ifdef IX_STSKIP
void ixStIv(float a, float b, float lo, float hi, inout float mlo, inout float mhi) {
  if (b == 0.0) { if (!(a > lo && a < hi)) { mlo = 1.0; mhi = 0.0; } return; }
  float t0 = (lo - a) / b, t1 = (hi - a) / b;
  mlo = max(mlo, ceil(min(t0, t1) - 1e-3)); mhi = min(mhi, floor(max(t0, t1) + 1e-3));
}
float ixStX(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
bool ixStAll(vec2 y0, vec2 dy, float m0, float m1, float ymax, float ymin, float n, float ey, float ep, inout float lo, inout float hi, inout float hl, inout float hh, inout float ms) {
  float D = 3.0 * ep + 1e-6 * (ymax + 1.0), w = CX_TAU / n;
  for (int k = 0; k < 16; k++) {
    if (float(k) >= n) break;
    vec2 e = cmul(uStSec.xy, vec2(cos(w * float(k)), sin(w * float(k))));
    float a0 = m0, a1 = m1;
    ixStIv(ixStX(e, y0), ixStX(e, dy), -D, D, a0, a1);
    ixStIv(dot(e, y0), dot(e, dy), -D, 1e38, a0, a1);
    if (a0 <= a1) return false;
  }
  bool edge = uEdgeOnly >= 1;
  vec4 bx = uStBox;
  float T = (edge ? max(max(uEdgeW, uEdgeCW), uEdgeOnly == 2 ? uStT.x : 0.0) : 0.0) + 0.5 + uStageGrow + uStT.y;
  float bm = max(max(abs(bx.x), abs(bx.z)), max(abs(bx.y), abs(bx.w))), A = 1e-5 * (1.0 + bm);
  float R = length(vec2(max(abs(bx.x), abs(bx.z)), max(abs(bx.y), abs(bx.w))));
  float nr = n > 1.5 ? (n - 1.0) / ymin : 0.0;
  float eA = IX_ULP2 * (ymax + uStPre.y / pow(max(ymin, 1e-30), n - 1.0)) / (n * ey);
  bool rA = !edge || eA < IX_ROUGH_PX;
  vec2 ya = y0 + m0 * dy, yb = y0 + m1 * dy;
  float fe = 1e-6 * (ymax + 1.0), pa = ya.y, pb = yb.y;
  float qlo = max(0.0, (pa * pb <= 0.0 ? 0.0 : min(abs(pa), abs(pb))) - fe), qhi = max(abs(pa), abs(pb)) + fe;
  float s1 = cosh(qhi + ep), i1 = qlo > ep ? sinh(qlo - ep) : 0.0, sF = cosh(qhi);
  bool okP = rA && s1 < 1e30 && (!edge || i1 > 0.0);
  if (okP && edge) {
    float eB = IX_ULP2 * sF / (0.5 * i1 * ey), bend = (s1 / i1 * (1.0 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
    okP = eB < IX_ROUGH_PX && (uCoarse != 1 || bend <= 0.5 * IX_BEND);
  }
  float dl = T * (1.4143 * s1 * ep + 4.8e-7 * sF) + A + 4e-6 * s1 * (ymax + 1.0);
  okP = okP && dl < 1e30;
  vec4 g = vec4(bx.xy - dl, bx.zw + dl);
  vec2 q = vec2(clamp(0.0, g.x, g.z), clamp(0.0, g.y, g.w));
  float cA = cosh(qhi), cB = sinh(qhi), ca = cosh(qlo), cb = sinh(qlo);
  float Eo = q.x * q.x / (cA * cA) + (q.y == 0.0 ? 0.0 : q.y * q.y / (cB * cB));
  float ax = max(g.x * g.x, g.z * g.z), ay = max(g.y * g.y, g.w * g.w);
  bool miss = Eo > 1.0001 || (cb > 0.0 && ax / (ca * ca) + ay / (cb * cb) < 0.9999);
  float ee = exp(ep), K = T * (1.4143 * ep * ee + 4.8e-7) + 4e-6 * ee * (ymax + 1.0);
  float Q = K < 0.5 ? asinh((R + A + K) / (1.0 - K)) : 0.0;
  bool okR = rA && K < 0.5 && Q > ep && Q < 80.0;
  if (okR && edge) {
    float ct = 1.0 / tanh(Q - ep), eB = IX_ULP2 * ct / (0.5 * ey), bend = (ct * (1.0 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
    okR = eB < IX_ROUGH_PX && (uCoarse != 1 || bend <= 0.5 * IX_BEND);
  }
  float Qm = Q + 4e-6 * (ymax + 1.0), a = 1e38, b = -1e38, gl = 1e38, gh = -1e38;
  bool cut = false;
  for (int i = 0; i < 64; i++) {
    float m = m0 + float(i);
    if (m > m1) break;
    vec2 y = y0 + m * dy;
    float an = atan(ixStX(uStSec.xy, y), dot(uStSec.xy, y));
    if (an < 0.0) an += CX_TAU;
    float k = floor(an / w);
    bool keep;
    if (k < 0.5) {
      if (!okP) keep = true;
      else if (miss) keep = false;
      else {
        vec2 yr = ixStRy(y0, dy, m), F = csin(uStK == 3 ? yr + vec2(CX_HALF_PI, 0.0) : yr);
        keep = !ixFin(F) || (F.x >= g.x && F.x <= g.z && F.y >= g.y && F.y <= g.w);
      }
    } else keep = !okR || !(abs(y.y * cos(w * k) - y.x * sin(w * k)) > Qm);
    if (!keep) { cut = true; continue; }
    if (a > 1e37) a = m;
    else if (m - b > 1.0 && m - b - 1.0 > gh - gl + 1.0) { gl = b + 1.0; gh = m - 1.0; }
    b = m;
  }
  if (edge && cut) ixSmooth = true;
  if (a > 1e37) return true;
  if (!cut) return false;
  lo = a; hi = b;
  if (gl <= gh) { hl = gl; hh = gh; }
  ms = clamp(ms, a, b);
  if (ms >= hl && ms <= hh) ms = (ms - hl <= hh - ms) ? hl - 1.0 : hh + 1.0;
  return false;
}
bool ixStSkip(int j, Lf L, vec2 u0, vec2 p, vec2 d0, inout float lo, inout float hi, inout float hl, inout float hh, inout float ms, int nmax) {
  if (uStT.w > 1.5) return false;
  if (IX_KOP_IS(j) || !(hl > hh)) return false;
  float nm = float(min(nmax, 64)), m0, m1;
  if (lo <= -IX_INF && hi >= IX_INF) { m0 = ms - floor(0.5 * nm); m1 = ms + ceil(0.5 * nm) - 1.0; }
  else if (hi - lo + 1.0 <= nm) { m0 = lo; m1 = hi; }
  else return false;
  vec2 y0 = cmul(u0 - uStY.zw, uStY.xy), dy = cmul(p, uStY.xy);
  if (!ixFin(y0) || !ixFin(dy) || !(length(dy) > 0.0)) return false;
  vec4 J = L.J;
  float jn = sqrt(abs(J.x * J.w - J.y * J.z)), ja = abs(J.x) + abs(J.y) + abs(J.z) + abs(J.w);
  if (!(abs(J.x - J.w) + abs(J.y + J.z) <= 1e-3 * ja || abs(J.x + J.w) + abs(J.y - J.z) <= 1e-3 * ja)) return false;
  float ey = length(cmul(d0, uStY.xy)) * jn * max(length(ixDwX), length(ixDwY));
  if (!(ey > 0.0 && ey < 1e30)) return false;
  vec2 ya = y0 + m0 * dy, yb = y0 + m1 * dy, yd = yb - ya;
  float ymax = max(length(ya), length(yb));
  float ymin = length(ya + clamp(-dot(ya, yd) / max(dot(yd, yd), 1e-37), 0.0, 1.0) * yd);
  float n = uStPre.x;
  float rr = n > 1.5 ? n * ey / ymin : 0.0;
  if (!(rr <= 0.5)) return false;
  float ep = ey / (1.0 - rr);
  if (uStPre.z > 2.5) return ixStAll(y0, dy, m0, m1, ymax, ymin, n, ey, ep, lo, hi, hl, hh, ms);
  bool cand = m0 <= m1;
  if (uStPre.z > 0.5) {
    float D = 3.0 * ep + 1e-6 * (ymax + 1.0);
    for (int k = 0; k < 2; k++) {
      vec2 e = k == 0 ? uStSec.xy : uStSec.zw;
      float a0 = m0, a1 = m1;
      ixStIv(ixStX(e, y0), ixStX(e, dy), -D, D, a0, a1);
      ixStIv(dot(e, y0), dot(e, dy), -D, 1e38, a0, a1);
      if (a0 <= a1) return false;
    }
    float c0 = m0, c1 = m1;
    ixStIv(ixStX(uStSec.xy, y0), ixStX(uStSec.xy, dy), 0.0, 1e38, c0, c1);
    ixStIv(ixStX(y0, uStSec.zw), ixStX(dy, uStSec.zw), 0.0, 1e38, c0, c1);
    cand = c0 <= c1;
  }
  float fe = 1e-6 * (ymax + 1.0), qlo, qhi;
  if (uStK != 2) { float pa = ya.y, pb = yb.y; qlo = max(0.0, (pa * pb <= 0.0 ? 0.0 : min(abs(pa), abs(pb))) - fe); qhi = max(abs(pa), abs(pb)) + fe; }
  else { qlo = min(ya.x, yb.x) - fe; qhi = max(ya.x, yb.x) + fe; }
  float s1, s2, i1, sF;
  if (uStK != 2) { s1 = cosh(qhi + ep); s2 = s1; i1 = qlo > ep ? sinh(qlo - ep) : 0.0; sF = cosh(qhi); }
  else { s1 = exp(qhi + ep); s2 = s1; i1 = exp(qlo - ep); sF = exp(qhi); }
  if (!(s1 < 1e30) || (uEdgeOnly >= 1 && !(i1 > 0.0))) return false;
  if (uEdgeOnly >= 1) {
    float eA = IX_ULP2 * (ymax + uStPre.y / pow(max(ymin, 1e-30), n - 1.0)) / (n * ey), eB = IX_ULP2 * sF / (0.5 * i1 * ey);
    float nr = n > 1.5 ? (n - 1.0) / ymin : 0.0, bend = (s2 / i1 * (1.0 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
    if (!(max(eA, eB) < IX_ROUGH_PX) || (uCoarse == 1 && !(bend <= 0.5 * IX_BEND))) return false;
  }
  vec4 bx = uStBox;
  float T = (uEdgeOnly >= 1 ? max(max(uEdgeW, uEdgeCW), uEdgeOnly == 2 ? uStT.x : 0.0) : 0.0) + 0.5 + uStageGrow + uStT.y;
  float dl = T * (1.4143 * s1 * ep + 4.8e-7 * sF) + 1e-5 * (1.0 + max(max(abs(bx.x), abs(bx.z)), max(abs(bx.y), abs(bx.w)))) + 4e-6 * s1 * (ymax + 1.0);
  if (!(dl < 1e30)) return false;
  vec4 g = vec4(bx.xy - dl, bx.zw + dl);
  vec2 q = vec2(clamp(0.0, g.x, g.z), clamp(0.0, g.y, g.w));
  vec2 k0 = g.xy, k1 = g.zw;
  bool miss;
  if (uStK != 2) {
    float A = cosh(qhi), B = sinh(qhi), a = cosh(qlo), b = sinh(qlo);
    float Eo = q.x * q.x / (A * A) + (q.y == 0.0 ? 0.0 : q.y * q.y / (B * B));
    float ax = max(k0.x * k0.x, k1.x * k1.x), ay = max(k0.y * k0.y, k1.y * k1.y);
    miss = Eo > 1.0001 || (b > 0.0 && ax / (a * a) + ay / (b * b) < 0.9999);
  } else {
    float dn = length(q), df = sqrt(max(k0.x * k0.x, k1.x * k1.x) + max(k0.y * k0.y, k1.y * k1.y));
    miss = dn > exp(qhi) * 1.00001 || df < exp(qlo) * 0.99999;
  }
  if (!miss) for (int i = 0; i < 64; i++) {
    float m = m0 + float(i);
    if (m > m1) break;
    vec2 y = y0 + m * dy;
    if (uStPre.z > 0.5 && !(ixStX(uStSec.xy, y) > 0.0 && ixStX(y, uStSec.zw) > 0.0)) continue;
    y = ixStRy(y0, dy, m);
    vec2 F = uStK == 2 ? cexp(y) : csin(uStK == 3 ? y + vec2(CX_HALF_PI, 0.0) : y);
    if (!ixFin(F) || (F.x >= g.x && F.x <= g.z && F.y >= g.y && F.y <= g.w)) return false;
  }
  if (uEdgeOnly >= 1 && cand) ixSmooth = true;
  return true;
}
#endif
#endif
`;
  // ---- the far members' rounding (#3745) ----
  // The line's members y_m = y0 + m dy reach far: dy = p / a1 is f's period over t on a zoom glide (H_t = A_t o f o
  // B_t, B_t of scale a1 = t), so the members a disc's range keeps at t 1/500 lie 10^5 to 10^6 from 0, where a float32
  // y_m is off by its ulp, 0.03 to 0.06, and f(y_m) by as much along the member's curve: into the shape for pixels
  // beside it, a fringe the fill draws. The line runs along f's period: the real axis for sin and cos (stSpec's k 1 and
  // 3), the imaginary for exp (k 2), and dy's part along it is 2 pi q (q real), so f(y_m) = f(y0 + 2 pi r + m dy'), r =
  // m q - round(m q) = m q' - round(m q'), q' = q - round(q) (stSpec's q, split in float64), dy' dy's part across the
  // axis (0 to ST_REAL of |dy|, kept): ixStRy. |m q'| <= |m| / 2, so r's float32 error is about |m| 2^-24, 2 pi |m|
  // 2^-24 in y (2e-4 at |m| 300); at t = 1 / N, q' is 0 and every member's point is y0 + m dy'. A member in the copy's
  // own sector (any, with no root) has F(z_m) = f(y_m) (the prefix at rest maps z_m back to y_m), so its level is the
  // shape's at f(ixStRy) along the images of the footprints in y, (d0 / a1) J dw (ixStRed: ixShapePx then reads the
  // chain from plane b - 1, b the shape's); the leaf's colour, key and record keep z_m. y0 goes in with its base's
  // constant k pi / a1 reduced too: u0 = k pi + rem along f's period, k pi / a1 = k pi (Q + q'), Q = round(q) of parity
  // uStPre.w, so it is pi ((k Q) mod 2) + k pi q' modulo 2 pi. A member past a side of the copy's sector is not the
  // copy's: the walk's own branch test, in float32 at |y_m| 10^5 to 10^6, keeps some a fraction of a pixel past it, and
  // drawn unreduced they slide into the shape along the side, so ixShapePx drops it (ixStPast, IX_ST_PAST), as a point
  // with no value; uStPre.z 2 (GLR.stSkipTest's noDrop) keeps it, unreduced. The side test is split (ixStIn): cross(e1,
  // y) and cross(y, e2) at y = y0 + m dy are each cross(e, y0) + m cross(e, dy), stSpec's c giving each ray's cross(e,
  // dy) in float64, so near a side, where m dy lies along the ray, each term is small and the test is as exact as y0's.
  // The sides are the root's alone (stSpec admits no other step before the family: a log's or a power's cut makes no
  // copy here). ixStSkip's member points are ixStRy's too, so the exclusion and the fill see one point. uStT.w even
  // (GLR.stSkipTest's noReduce) leaves the members unreduced; uStT.w 2 or more (its off) walks every branch with the
  // members still reduced, so its frames and the exclusion's compare. exp's far members, |Im y_m| about 2 pi |m| / t,
  // lie at arg y within 1e-3 of +-pi/2: outside a cube root's sector, and on a square root's sides, where ixStIn tells
  // the two apart
  // ST_AT_GLSL goes before the op library (invSources): IX_ADD_AT, an additive op's member point (glsl.js), records op uStJ's
  // member as it is made (m, its line's u0 and step, d0 and the walk state's J), so a leaf's level reads the member it
  // descends from (none recorded, ixStHave false: a pass that reads a kept walk, its member points as they are); IX_ST_RED,
  // ixShapePx's call of ixStRed. Without IX_STSKIP, IX_ADD_AT is the point alone and IX_ST_RED nothing
  // A far candidate of a band pass (every staged program; #3952). A glide's first frames walk members whose points lie far
  // out (sin's about 1 / t): each is rough or bends over its footprint, though none reaches the band or the fill.
  //  - IX_FAR_ROUGH(sLin): a rough candidate whose level, less its rounding (ixErrPx), is beyond the band's reach T (the
  //    pass's line and casing, and in a kept walk the reach of the stroke that reads it, uIxKeepT; + 1/2) marks no pixel of
  //    the kept walk (ixRoughAny): it adds nothing to any look of it, so the look reads that pixel from the walk. To the
  //    union rule it is still a rough candidate (ixRoughAll, 02-glsl-inverse-union.js): the pixels the rule judges are the
  //    same whether it is far or not.
  //  - IX_FAR_BEND(g0, r): a non-linear candidate (ixNonLin) whose image g0 on the shape's plane lies out of the shape's box
  //    uShBoxS (x0, y0, x1, y1; x0 > x1: none, an unbounded or complemented shape) by more than its five images' reach r
  //    (the largest of |gx|, |gbx|, |gy|, |gby|, the bend test's), g0's rounding (ixErrPx r) and the band's in z, sqrt 2 r
  //    (T + uStageGrow) (a pixel's level is L / g, g <= sqrt 2 r): no boundary is near, and its coarse draw leaves the
  //    pixel to the band (ixNearAll).
  // uIxKeepT < 0 (GLR.stSkipTest({ farOff: true })): neither, every far candidate as a near one.
  const ST_AT_GLSL = `#ifdef IX_STAGED
uniform vec4 uShBoxS; uniform float uIxKeepT;
#define IX_FAR_T (max(max(uEdgeW, uEdgeCW), uIxKeepT) + 0.5)
#define IX_FAR_ROUGH(sl) (uIxKeepT >= 0.0 && (sl) < -(ixErrPx + IX_FAR_T))
#define IX_FAR_BEND(p, r) (uIxKeepT >= 0.0 && uShBoxS.x <= uShBoxS.z && ixBoxDistTo(p, uShBoxS) > (r) * (1.0 + ixErrPx + 1.4143 * (IX_FAR_T + max(uStageGrow, 0.0))))
#endif
#if defined(IX_STAGED) && defined(IX_STSKIP)
uniform int uStJ; uniform int uStK; uniform vec4 uStY; uniform vec4 uStPre; uniform vec4 uStSec; uniform vec4 uStBox; uniform vec4 uStT;
uniform vec2 uStC;
float ixStM = 0.0;
bool ixStHave = false;
vec2 ixStY0 = vec2(0.0);
vec2 ixStU0 = vec2(0.0), ixStP = vec2(0.0), ixStD0 = vec2(0.0);
vec4 ixStLJ = vec4(0.0);
bool ixStPast = false;
vec2 ixStAt(int j, float m, vec2 u0, vec2 st, vec2 d0, vec4 J) {
  if (j == uStJ) { ixStM = m; ixStU0 = u0; ixStP = st; ixStD0 = d0; ixStLJ = J; ixStHave = true; }
  return u0 + m * st;
}
#define IX_ADD_AT(j, m, u0, st, d0, J) ixStAt(j, m, u0, st, d0, J)
vec2 ixStRy(vec2 y0, vec2 dy, float m) {
  if (mod(uStT.w, 2.0) < 0.5) return y0 + m * dy;
  float r = m * uStT.z;
  r -= floor(r + 0.5);
  return y0 + (uStK == 2 ? vec2(m * dy.x, r * CX_TAU) : vec2(r * CX_TAU, m * dy.y));
}
bool ixStIn() {
  vec2 q = ixStY0;
  return uStSec.x * q.y - uStSec.y * q.x + ixStM * uStC.x > 0.0 && q.x * uStSec.w - q.y * uStSec.z + ixStM * uStC.y > 0.0;
}
void ixStRed(inout vec2 z, inout vec2 dX, inout vec2 dY, inout int a, int b, vec2 dwX, vec2 dwY) {
  ixStPast = false;
  if (uStJ < 0 || mod(uStT.w, 2.0) < 0.5 || !ixStHave) return;
  vec2 dy = cmul(ixStP, uStY.xy);
  ixStY0 = cmul(ixStU0 - uStY.zw, uStY.xy);
  if (uStPre.z > 0.5 && !ixStIn()) { ixStPast = uStPre.z < 1.5; return; }
  vec2 e = cmul(ixStD0, uStY.xy);
  vec4 J = ixStLJ;
  float k = floor((uStK == 2 ? ixStU0.y : ixStU0.x) / CX_PI + 0.5), kr = CX_PI * (mod(k * uStPre.w, 2.0) + k * uStT.z);
  vec2 y0r = cmul(ixStU0 - (uStK == 2 ? vec2(0.0, k * CX_PI) : vec2(k * CX_PI, 0.0)) - uStY.zw, uStY.xy) + (uStK == 2 ? vec2(0.0, kr) : vec2(kr, 0.0));
  z = ixStRy(y0r, dy, ixStM);
  dX = cmul(e, vec2(J.x * dwX.x + J.y * dwX.y, J.z * dwX.x + J.w * dwX.y));
  dY = cmul(e, vec2(J.x * dwY.x + J.y * dwY.y, J.z * dwY.x + J.w * dwY.y));
  a = b - 1;
}
#define IX_ST_RED(z, dX, dY, a, b, dwX, dwY) ixStRed(z, dX, dY, a, b, dwX, dwY)
#define IX_ST_PAST ixStPast
#else
#define IX_ADD_AT(j, m, u0, st, d0, J) u0 + m * st
#define IX_ST_RED(z, dX, dY, a, b, dwX, dwY)
#define IX_ST_PAST false
#endif
`;
  // stCompiled(info) -> the define a staged program compiles ixStSkip under, or '': only for a chain whose inverse ops can
  // admit it (stSpec's static part: an additive SIN, EXP or EXPM1 family behind an AFF of its own step, that step at rest sin,
  // cos or exp), so the other staged programs carry none of its text (FXC inlines it whole). Either way the draws stay right:
  // a program without it walks every branch, one with it and no admitted draw has uStJ -1
  // stIds(info) -> each step's catalog id from the chain's key (GLChain's: each step's plan signature, its id first; an off
  // or failed step's a string), or null. A step under an exact d/dz has its signature wrapped ([sig, 'd', f]) and reads null:
  // no exclusion there, and its walk is the full one. The last key's ids are kept, as each staged draw asks.
  let stIdsKey = null, stIdsVal = null;
  function stIds(info) {
    if (info.key === stIdsKey) return stIdsVal;
    let v = null;
    try { v = JSON.parse(info.key)[1].map((sg) => (Array.isArray(sg) && typeof sg[0] === 'string' ? sg[0] : null)); } catch (e) { v = null; }
    stIdsKey = info.key; stIdsVal = v;
    return v;
  }
  function stCompiled(info) {
    const ops = info && info.inverse && info.inverse.ops, ids = info && stIds(info);
    if (!ops || !ids) return '';
    const can = ops.some((o, j) => j >= 1 && (o.kind === 'SIN' || o.kind === 'EXP' || o.kind === 'EXPM1') && ops[j - 1].kind === 'AFF' && ops[j - 1].step === o.step
      && ['sin', 'cos', 'exp'].includes(ids[o.step - 1]));
    return can ? '#define IX_STSKIP 1\n' : '';
  }
  // (the band of staged draw st: half the widest of its edge, casing and kept walk's reach, px; 0 on a fill draw)
  const stHalf = (st) => { const e = st.edge; return e ? Math.max(e.width || 0, e.casing ? e.casing.width : 0, e.reach || 0) / 2 : 0; };
  // T (stSpec's, or a test switch's) of staged draw st -> uStT's x and y: x, half the reach of the walk st keeps (st.dist
  // keep: svBandKeep's stroke width), else keep (the program's x as it was, which no pass of st reads); y, T less stSpec's
  // own, 0 but under a test switch
  const stTUni = (st, T, keep = 0) => {
    const e = st.edge, x = e && st.dist && st.dist.keep ? (e.reach || 0) / 2 : keep;
    return [x, T - (stHalf(st) + 0.5 + (st.grow || 0))];
  };
  // stSpec(st, rec, ids, secAlone) -> the uniforms of a staged draw's exclusion {j, k, y: [1/a1, b1], pre (its last, round(q)'s
  // parity: ixStRed's), sec, box, T, q, c (each ray's cross(e, dy): ixStIn's)}, or null
  // (uStJ -1) when it does not apply (the conditions above). ids: the chain's steps' catalog ids (stIds)
  const ST_REAL = 1e-9;
  function stSpec(st, rec, ids, secAlone) {
    const plan = st.plan, prep = st.prep, map = st.map || {}, sh = st.shape, b = map.b;
    if (!plan || !plan.ok || !prep || !sh || !ids || rec.stage !== b || !st.carry || st.carry.s !== (map.a || 0) || st.viewKind === 'globe') return null;
    if (sh.complement || (sh._g && sh._g.A !== 0) || !(sh.kind === 'disc' || sh.kind === 'annulus') || !Array.isArray(sh.c)) return null;
    const r = sh.kind === 'disc' ? sh.r : Math.max(sh.r1, sh.r2);
    if (!(r > 0) || !Number.isFinite(r)) return null;
    const ops = plan.ops, j = ops.findIndex((o) => o.fam && o.fam.type === 'add');
    if (j < 1 || ops.some((o, i) => i !== j && o.fam && o.fam.type !== 'fin') || ops[j].step !== b) return null;
    const aff = ops[j - 1];
    if (aff.kind !== 'AFF' || aff.step !== b) return null;
    const pre = ops.slice(0, j - 1), nr = pre.filter((o) => o.kind === 'ROOTPOW').length;
    if (pre.some((o) => o.step >= b || (o.kind !== 'AFF' && o.kind !== 'ROOTPOW')) || nr > 1 || (nr && pre[pre.length - 1].kind !== 'ROOTPOW')) return null;
    // (all: a sector copy's root drawn with every copy at once, secAlone false: each member is the root's own point, ixStAll)
    const all = !!nr && prep.secRoot === j - 2 && !secAlone;
    if (nr ? prep.secRoot >= 0 && prep.secRoot !== j - 2 : prep.secRoot >= 0) return null;
    // the prefix's affine part: y = A z + B (no root), or the root's argument A1 z + B1
    let A = CX.C(1, 0), B = CX.C(0, 0);
    for (const o of pre) if (o.kind === 'AFF') { A = CX.mul(o.p.a, A); B = CX.add(CX.mul(o.p.a, B), o.p.b); }
    let n = 1, sec = [0, 0, 0, 0];
    if (nr) {
      const P = pre[pre.length - 1].p, s = P.s && P.s.re;
      n = Math.round(1 / s);
      if (!P.s || P.s.im !== 0 || !(n >= 2 && n <= 16) || Math.abs(n * s - 1) > 1e-12 || !(P.hi > P.lo)) return null;
      sec = [Math.cos(s * P.lo), Math.sin(s * P.lo), Math.cos(s * P.hi), Math.sin(s * P.hi)];
    }
    const id = ids[b - 1], ia = CX.div(CX.C(1, 0), aff.p.a), dyp = CX.mul(ops[j].fam.p, ia), da = CX.abs(dyp);
    if (!(da > 0) || !CX.isFin(ia)) return null;
    const k = (id === 'sin' || id === 'cos') && Math.abs(dyp.im) <= ST_REAL * da ? (id === 'sin' ? 1 : 3) : id === 'exp' && Math.abs(dyp.re) <= ST_REAL * da ? 2 : 0;
    if (!k || (all && k === 2)) return null;
    // (q: dy's part along f's period over 2 pi (sin's and cos's real, exp's imaginary, by k's test), less its nearest whole
    // number: ixStRy's)
    const half = stHalf(st), q = (k === 2 ? dyp.im : dyp.re) / (2 * Math.PI);
    return { j, k, y: [ia.re, ia.im, aff.p.b.re, aff.p.b.im], pre: [n, CX.abs(B), nr ? (all ? 3 : 1) : 0, ((Math.round(q) % 2) + 2) % 2], sec, box: [sh.c[0] - r, sh.c[1] - r, sh.c[0] + r, sh.c[1] + r],
      T: half + 0.5 + (st.grow || 0), q: q - Math.round(q), c: [sec[0] * dyp.im - sec[1] * dyp.re, dyp.re * sec[3] - dyp.im * sec[2]] };
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // the exclusion's test switches (GLR.stSkipTest), read in drawInverse's test hook: off (with the members reduced,
  // uStT.w + 2 walks every branch; exp's draws, which reduce none, as no exclusion), noReduce (the members unreduced,
  // uStT.w even), wide (an edge draw's own pass at stSpec's T, through uStT.y), and the reach's terms left out for the
  // must-fail rows: noGrow (uStageGrow), noReach (the bands' widths), noEdge (no sector: its edge rays not walked),
  // noParity (the reduced point's base constant k pi taken without round(q)'s parity, uStPre.w 0), noDrop (a member
  // past the root's side kept, unreduced: uStPre.z 2), copyOnly (a root admitted only as a sector copy drawn alone:
  // no exclusion for its own branch's walk) and noFlat (a pass that reads the coarse mask takes a block the mask leaves
  // band-free from its fill alone, flat or not: uCoarseNoFlat, 06-inverse-coarse.js)
  let stTest = {};
  const stSkipTest = (o) => { stTest = Object.assign({}, o || {}); stFarSlot = { off: !!stTest.farOff }; };
  // (GLR.stSkipProbe(true): from then on, for each draw of GLR.drawInverse that reaches its program, the program (a number),
  // whether the exclusion is engaged, uStT.x as the program holds it once the draw's uniforms are set (gl.getUniform; null: a
  // program without it) and as uHeld keeps it, and the band's walk (keep, use) and reach: GLR.stSkipProbe() -> the list; false: off)
  let stProbe = null;
  const stProbeIds = new WeakMap();
  let stProbeN = 0;
  const stSkipProbe = (on) => { if (on === undefined) return stProbe; stProbe = on ? [] : null; return stProbe; };
  // (the staged draws made with the exclusion's uniforms set, without them, and the programs' other draws: GLR.stSkipStats)
  const stTally = { on: 0, off: 0, plain: 0 };
  // (drawInverse's: sp, stSpec's for staged draw st or null, under the switches, the draw counted in stTally -> sp)
  function stTestSpec(sp, st, staged) {
    if (sp && stTest.off && sp.q == null) sp = null;
    if (sp && (stTest.off || stTest.noReduce)) sp = Object.assign({}, sp, { off: !!stTest.off, q: stTest.noReduce ? null : sp.q });
    if (sp && stTest.copyOnly && sp.pre[2] && !(st.prep.secRoot >= 0)) sp = null;
    if (sp && (stTest.noReach || stTest.noGrow || stTest.noEdge || stTest.noParity || stTest.noDrop)) {
      const g = st.grow || 0, T = stTest.noReach ? 0.5 + g : sp.T, e = stTest.noEdge ? 0 : stTest.noDrop && sp.pre[2] ? 2 : sp.pre[2];
      sp = Object.assign({}, sp, { T: stTest.noGrow ? T - g : T, pre: [sp.pre[0], sp.pre[1], e, stTest.noParity ? 0 : sp.pre[3]] });
    }
    if (sp && stTest.wide && st.edge) sp = Object.assign({}, sp, { T: sp.T + stHalf(st) - Math.max(st.edge.width || 0, st.edge.casing ? st.edge.casing.width : 0) / 2 });
    stTally[sp && !sp.off ? 'on' : staged ? 'off' : 'plain']++;
    return sp;
  }
  // (drawInverse's, once draw st's uniforms are set on program P: its entry in GLR.stSkipProbe's list)
  function stProbeAdd(P, st, staged) {
    if (!stProbeIds.has(P.loc)) stProbeIds.set(P.loc, ++stProbeN);
    const held = UHELD.get(P.loc), e = staged ? st.edge : null;
    stProbe.push({ prog: stProbeIds.get(P.loc), sp: P.loc.uStJ ? gl.getUniform(P.p, P.loc.uStJ) >= 0 : false, x: P.loc.uStT ? gl.getUniform(P.p, P.loc.uStT)[0] : null,
      held: held && held.uStT ? held.uStT[0] : null, walk: e && st.dist ? (st.dist.keep ? 'keep' : 'use') : null, reach: e ? e.reach ?? null : null });
  }
  // the twin of ixStAll (every copy at once, spec.pre[2] 3): the same steps -> {skip: true, smooth} (no member kept), {skip:
  // false, why} (no narrowing) or {skip: false, range: {lo, hi, hl, hh, ms}, smooth} (the window narrowed, or as it was when
  // nothing is cut). a.mf, a must-fail row's change: 'dropRun' (the run of the sector after the principal one cut whole),
  // 'K0' (Q without the reach, K 0), 'redOther' (every member tested as a principal one, at f of its reduced point) or
  // 'guardPrin' (the edge guard at the principal sector's two rays alone)
  function stAllTwin(spec, a, o) {
    const { y0, dy, m0, m1, ymax, ymin, n, ey, ep, X, dot, iv, cm } = o, C = CX.C, mf = a.mf;
    const D = 3 * ep + 1e-6 * (ymax + 1), w = 2 * Math.PI / n, e0 = C(spec.sec[0], spec.sec[1]);
    for (let k = 0; k < n && k < 16; k++) {
      if (mf === 'guardPrin' && k > 1) break;
      const e = cm(e0, C(Math.cos(w * k), Math.sin(w * k))), win = [m0, m1];
      iv(X(e, y0), X(e, dy), -D, D, win); iv(dot(e, y0), dot(e, dy), -D, 1e38, win);
      if (win[0] <= win[1]) return { skip: false, why: 'edge' };
    }
    const edge = !!a.bk, bx = spec.box, T = spec.T, ULP = 2.384e-7, RP = 0.25;
    const bm = Math.max(Math.abs(bx[0]), Math.abs(bx[2]), Math.abs(bx[1]), Math.abs(bx[3])), A = 1e-5 * (1 + bm);
    const R = Math.hypot(Math.max(Math.abs(bx[0]), Math.abs(bx[2])), Math.max(Math.abs(bx[1]), Math.abs(bx[3])));
    const nr = n > 1.5 ? (n - 1) / ymin : 0, eA = ULP * (ymax + spec.pre[1] / Math.pow(Math.max(ymin, 1e-30), n - 1)) / (n * ey), rA = !edge || eA < RP;
    const ya = CX.add(y0, CX.scale(dy, m0)), yb = CX.add(y0, CX.scale(dy, m1)), fe = 1e-6 * (ymax + 1), pa = ya.im, pb = yb.im;
    const qlo = Math.max(0, (pa * pb <= 0 ? 0 : Math.min(Math.abs(pa), Math.abs(pb))) - fe), qhi = Math.max(Math.abs(pa), Math.abs(pb)) + fe;
    const s1 = Math.cosh(qhi + ep), i1 = qlo > ep ? Math.sinh(qlo - ep) : 0, sF = Math.cosh(qhi);
    let okP = rA && s1 < 1e30 && (!edge || i1 > 0);
    if (okP && edge) {
      const eB = ULP * sF / (0.5 * i1 * ey), bend = (s1 / i1 * (1 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
      okP = eB < RP && (!a.coarse || bend <= 0.5 * a.IX_BEND);
    }
    const dl = T * (1.4143 * s1 * ep + 4.8e-7 * sF) + A + 4e-6 * s1 * (ymax + 1);
    okP = okP && dl < 1e30;
    const g = [bx[0] - dl, bx[1] - dl, bx[2] + dl, bx[3] + dl], q = [Math.min(Math.max(0, g[0]), g[2]), Math.min(Math.max(0, g[1]), g[3])];
    const cA = Math.cosh(qhi), cB = Math.sinh(qhi), ca = Math.cosh(qlo), cb = Math.sinh(qlo);
    const Eo = q[0] * q[0] / (cA * cA) + (q[1] === 0 ? 0 : q[1] * q[1] / (cB * cB)), ax = Math.max(g[0] * g[0], g[2] * g[2]), ay = Math.max(g[1] * g[1], g[3] * g[3]);
    const miss = Eo > 1.0001 || (cb > 0 && ax / (ca * ca) + ay / (cb * cb) < 0.9999);
    const ee = Math.exp(ep), K = mf === 'K0' ? 0 : T * (1.4143 * ep * ee + 4.8e-7) + 4e-6 * ee * (ymax + 1);
    const Q = K < 0.5 ? Math.asinh((R + A + K) / (1 - K)) : 0;
    let okR = rA && K < 0.5 && Q > ep && Q < 80;
    if (okR && edge) {
      const ct = 1 / Math.tanh(Q - ep), eB = ULP * ct / (0.5 * ey), bend = (ct * (1 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
      okR = eB < RP && (!a.coarse || bend <= 0.5 * a.IX_BEND);
    }
    const Qm = Q + 4e-6 * (ymax + 1);
    let lo = Infinity, hi = -Infinity, ga = Infinity, gb = -Infinity, cut = false;
    for (let m = m0; m <= m1 && m < m0 + 64; m++) {
      const y = CX.add(y0, CX.scale(dy, m));
      let an = Math.atan2(X(e0, y), dot(e0, y));
      if (an < 0) an += 2 * Math.PI;
      const k = mf === 'redOther' ? 0 : Math.floor(an / w);
      let keep;
      if (k < 0.5) {
        if (!okP) keep = true;
        else if (miss) keep = false;
        else {
          const rq = spec.q == null ? null : m * spec.q - Math.round(m * spec.q), yr = rq == null ? y : CX.add(y0, C(2 * Math.PI * rq, m * dy.im));
          const F = spec.k === 3 ? CX.cos(yr) : CX.sin(yr);
          keep = !CX.isFin(F) || (F.re >= g[0] && F.re <= g[2] && F.im >= g[1] && F.im <= g[3]);
        }
      } else keep = mf === 'dropRun' && k === 1 ? false : !okR || !(Math.abs(y.im * Math.cos(w * k) - y.re * Math.sin(w * k)) > Qm);
      if (!keep) { cut = true; continue; }
      if (lo === Infinity) lo = m;
      else if (m - hi > 1 && m - hi - 1 > gb - ga + 1) { ga = hi + 1; gb = m - 1; }
      hi = m;
    }
    const cutS = edge && cut;
    if (lo === Infinity) return { skip: true, smooth: cutS };
    if (!cut) return { skip: false, why: 'none', smooth: false };
    let ms = Math.min(hi, Math.max(lo, a.ms)), hl = a.hl, hh = a.hh;
    if (ga <= gb) { hl = ga; hh = gb; }
    if (ms >= hl && ms <= hh) ms = (ms - hl <= hh - ms) ? hl - 1 : hh + 1;
    return { skip: false, range: { lo, hi, hl, hh, ms }, smooth: cutS };
  }
  // the JS twin of ixStSkip (float64; test/t_st_skip.js): spec as stSpec's (its members' points reduced by spec.q, ixStRy's; none
  // with q null), a: {u0, p, d0 ([re, im]), J ([4]), dwX, dwY, lo, hi,
  // hl, hh, ms, nmax, IX_BEND, bk (a band pass: uEdgeOnly >= 1), coarse (the coarse draw: uCoarse 1), mf (a must-fail row's change: 'lineFp' or
  // 'circM1')} -> {skip, cand} or {skip: false, why} (the same steps and constants)
  function stSkipTwin(spec, a) {
    const C = CX.C, cm = (x, y) => C(x.re * y.re - x.im * y.im, x.re * y.im + x.im * y.re), ab = CX.abs;
    const X = (u, v) => u.re * v.im - u.im * v.re, dot = (u, v) => u.re * v.re + u.im * v.im;
    const iv = (a0, b0, lo, hi, w) => {
      if (b0 === 0) { if (!(a0 > lo && a0 < hi)) { w[0] = 1; w[1] = 0; } return; }
      const t0 = (lo - a0) / b0, t1 = (hi - a0) / b0;
      w[0] = Math.max(w[0], Math.ceil(Math.min(t0, t1) - 1e-3)); w[1] = Math.min(w[1], Math.floor(Math.max(t0, t1) + 1e-3));
    };
    const INF = 1e30;
    if (!(a.hl > a.hh)) return { skip: false, why: 'hole' };
    const nm = Math.min(a.nmax, 64);
    let m0, m1;
    if (a.lo <= -INF && a.hi >= INF) { m0 = a.ms - Math.floor(0.5 * nm); m1 = a.ms + Math.ceil(0.5 * nm) - 1; } else if (a.hi - a.lo + 1 <= nm) { m0 = a.lo; m1 = a.hi; } else return { skip: false, why: 'window' };
    const ia = C(spec.y[0], spec.y[1]), b1 = C(spec.y[2], spec.y[3]), u0 = C(...a.u0), p = C(...a.p), d0 = C(...a.d0);
    const y0 = cm(CX.sub(u0, b1), ia), dy = cm(p, ia);
    if (!CX.isFin(y0) || !CX.isFin(dy) || !(ab(dy) > 0)) return { skip: false, why: 'line' };
    const J = a.J, jn = Math.sqrt(Math.abs(J[0] * J[3] - J[1] * J[2])), ja = Math.abs(J[0]) + Math.abs(J[1]) + Math.abs(J[2]) + Math.abs(J[3]);
    if (!(Math.abs(J[0] - J[3]) + Math.abs(J[1] + J[2]) <= 1e-3 * ja || Math.abs(J[0] + J[3]) + Math.abs(J[1] - J[2]) <= 1e-3 * ja)) return { skip: false, why: 'conformal' };
    const ey = ab(cm(d0, ia)) * jn * Math.max(ab(C(...a.dwX)), ab(C(...a.dwY)));
    if (!(ey > 0 && ey < 1e30)) return { skip: false, why: 'ey' };
    const ya = CX.add(y0, CX.scale(dy, m0)), yb = CX.add(y0, CX.scale(dy, m1)), yd = CX.sub(yb, ya);
    const ymax = Math.max(ab(ya), ab(yb)), tt = Math.min(1, Math.max(0, -dot(ya, yd) / Math.max(dot(yd, yd), 1e-37))), ymin = ab(CX.add(ya, CX.scale(yd, tt)));
    const n = spec.pre[0];
    const rr = n > 1.5 ? n * ey / ymin : 0;
    if (!(rr <= 0.5)) return { skip: false, why: 'root' };
    const ep = ey / (1 - rr);
    if (spec.pre[2] > 2.5) return stAllTwin(spec, a, { y0, dy, m0, m1, ymax, ymin, n, ey, ep, X, dot, iv, cm });
    let cand = m0 <= m1;
    if (spec.pre[2] > 0.5) {
      const D = 3 * ep + 1e-6 * (ymax + 1), s = spec.sec;
      for (const e of [C(s[0], s[1]), C(s[2], s[3])]) {
        const w = [m0, m1];
        iv(X(e, y0), X(e, dy), -D, D, w); iv(dot(e, y0), dot(e, dy), -D, 1e38, w);
        if (w[0] <= w[1]) return { skip: false, why: 'edge' };
      }
      const w = [m0, m1], e1 = C(s[0], s[1]), e2 = C(s[2], s[3]);
      iv(X(e1, y0), X(e1, dy), 0, 1e38, w); iv(X(y0, e2), X(dy, e2), 0, 1e38, w);
      cand = w[0] <= w[1];
    }
    const fe = 1e-6 * (ymax + 1);
    let qlo, qhi;
    if (spec.k !== 2) { const pa = ya.im, pb = yb.im; qlo = Math.max(0, (pa * pb <= 0 ? 0 : Math.min(Math.abs(pa), Math.abs(pb))) - fe); qhi = Math.max(Math.abs(pa), Math.abs(pb)) + fe; } else { qlo = Math.min(ya.re, yb.re) - fe; qhi = Math.max(ya.re, yb.re) + fe; }
    let s1, i1, sF;
    const tb = a.mf === 'lineFp' ? 0 : ep;   // (the must-fail row's |f'| on the line, not over its tube)
    if (spec.k !== 2) { s1 = Math.cosh(qhi + tb); i1 = qlo > ep ? Math.sinh(qlo - ep) : 0; sF = Math.cosh(qhi); } else { s1 = Math.exp(qhi + tb); i1 = Math.exp(qlo - ep); sF = Math.exp(qhi); }
    if (!(s1 < 1e30) || (a.bk && !(i1 > 0))) return { skip: false, why: 'i1' };
    if (a.bk) {
      const nr = n > 1.5 ? (n - 1) / ymin : 0, bend = (s1 / i1 * (1 + nr * ep) + nr) * ep * (ep / ey) / 0.9;
      if (a.coarse && !(bend <= 0.5 * a.IX_BEND)) return { skip: false, why: 'bend' };
      const eA = 2.384e-7 * (ymax + spec.pre[1] / Math.pow(Math.max(ymin, 1e-30), n - 1)) / (n * ey), eB = 2.384e-7 * sF / (0.5 * i1 * ey);
      if (!(Math.max(eA, eB) < 0.25)) return { skip: false, why: 'rough' };
    }
    const o1 = a.mf === 'circM1' && spec.k === 2 ? 1 : 0;   // (the must-fail row's circle about -1: the box moved by +1)
    const bx = [spec.box[0] + o1, spec.box[1], spec.box[2] + o1, spec.box[3]], dl = spec.T * (1.4143 * s1 * ep + 4.8e-7 * sF) + 1e-5 * (1 + Math.max(Math.abs(bx[0]), Math.abs(bx[2]), Math.abs(bx[1]), Math.abs(bx[3]))) + 4e-6 * s1 * (ymax + 1);
    if (!(dl < 1e30)) return { skip: false, why: 'dl' };
    const g = [bx[0] - dl, bx[1] - dl, bx[2] + dl, bx[3] + dl], q = [Math.min(Math.max(0, g[0]), g[2]), Math.min(Math.max(0, g[1]), g[3])];
    const ax = Math.max(g[0] * g[0], g[2] * g[2]), ay = Math.max(g[1] * g[1], g[3] * g[3]);
    let miss;
    if (spec.k !== 2) {
      const A = Math.cosh(qhi), B = Math.sinh(qhi), aa = Math.cosh(qlo), bb = Math.sinh(qlo);
      const Eo = q[0] * q[0] / (A * A) + (q[1] === 0 ? 0 : q[1] * q[1] / (B * B));
      miss = Eo > 1.0001 || (bb > 0 && ax / (aa * aa) + ay / (bb * bb) < 0.9999);
    } else miss = Math.hypot(q[0], q[1]) > Math.exp(qhi) * 1.00001 || Math.sqrt(ax + ay) < Math.exp(qlo) * 0.99999;
    if (!miss) {
      for (let m = m0; m <= m1 && m < m0 + 64; m++) {
        const y = CX.add(y0, CX.scale(dy, m)), rq = spec.q == null ? null : m * spec.q - Math.round(m * spec.q);
        const yr = rq == null ? y : CX.add(y0, spec.k === 2 ? C(m * dy.re, 2 * Math.PI * rq) : C(2 * Math.PI * rq, m * dy.im));
        if (spec.pre[2] > 0.5 && !(X(C(spec.sec[0], spec.sec[1]), y) > 0 && X(y, C(spec.sec[2], spec.sec[3])) > 0)) continue;
        const F = spec.k === 2 ? CX.exp(yr) : spec.k === 3 ? CX.cos(yr) : CX.sin(yr);
        if (!CX.isFin(F) || (F.re >= g[0] && F.re <= g[2] && F.im >= g[1] && F.im <= g[3])) return { skip: false, why: 'point' };
      }
    }
    return { skip: true, cand };
  }
  // TEST-HOOK
