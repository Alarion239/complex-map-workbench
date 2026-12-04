  // ---------------- the carried colour of a pixel a triangle partly covers (CARRY_FS's centroid programs) ------------
  // The centroid programs read vP at the centroid of the pixel's covered samples, so that a pixel a triangle partly
  // covers takes its colour inside the triangle: past a cut's lip a read at the centre lands on the other sheet. Beside
  // it REGION_VS's carry option writes vPk, vP at the pixel centre (the key's read); vB, the corners' weights there
  // (all at least 0: the centre inside the triangle); and vE, flat, the edges on their base triangle's edge
  // (baseEdgeBits), where a lip or a region's edge may be. The colour is read at vPk where the centre is inside; past
  // edges inside the base triangle alone (ext 1), at the centroid moved to the centre by the map's Jacobian (dcolorK);
  // past a base triangle's edge (ext 2), the same unless the quad's w jumps there, as across a lip, and then at the
  // centroid.
  // The base-edge bits of a template triangle t, its corners (i, j) (i + j <= L) in regionTemplate's order: bit k set
  // when the edge opposite corner k lies on the base triangle's edge, both its ends on j = 0, on i = 0 or on i + j = L.
  // regionTemplate writes them in each record's aTpl1.w: from the integers, so no compare of the places i / L is needed
  function baseEdgeBits(t, L) {
    const on = (a, b) => (a[1] === 0 && b[1] === 0) || (a[0] === 0 && b[0] === 0)
      || (a[0] + a[1] === L && b[0] + b[1] === L);
    return [0, 1, 2].reduce((m, k) => m | (on(t[(k + 1) % 3], t[(k + 2) % 3]) ? 1 << k : 0), 0);
  }
  // REGION_VS's part, after vPk = vP: vB one-hot at each corner (the corners' weights, interpolated), vE the three
  // edges' bits (opposite corners 0, 1 and 2)
  const CARRY_CENTRE_VS = `
  vB = vec3(c == 0 ? 1.0 : 0.0, c == 1 ? 1.0 : 0.0, c == 2 ? 1.0 : 0.0);
  int eb = int(aTpl1.w + 0.5);
  vE = vec3(eb & 1, (eb >> 1) & 1, (eb >> 2) & 1);`;
  // CARRY_FS's declarations, after vP's and vPk's. dcolorK(w, s, ext): the colour of w = the chain at s, read at the
  // centroid. The Jacobian comes from w's and s's differences over the same samples, so it holds whatever the centroids
  // are; A carries a difference over the quad's samples to vPk's pixel steps. The footprints are dcolor's own
  // differences (ln |w|, arg w on both branches, the grid) carried by A: a quad across a lip has w on two sheets (the
  // square root's w and -w), where dw / w is no footprint. With ext 1, and with ext 2 where w changes by less than
  // CARRY_JUMP of |w| over the quad's steps (w on two sheets differs by more: by 2 |w| for the square root's w and -w,
  // by 2 pi for a logarithm's sheets while |w| < 4 pi), w moves to the centre, w + J ad, ad the centre's offset from s
  // in the samples' steps. The jump test keeps the centroid read by the lips the strips do not draw, as the yield to
  // the strips does by theirs: with that yield left out, the square root's frame has 34 bright-line pixels against 36
  // without the test (steps_cut_read's BRIGHT_SUM). The quad's differences are a pixel's steps, so a lip that passes
  // through one corner of the quad may go unseen; where the strips are drawn the yield covers it. A degenerate Jacobian
  // (the steps within about 2e-6 rad of parallel, or not finite) gives dcolor's footprints at the centroid
  const CARRY_CENTRE_DECL = ` in vec3 vB; flat in vec3 vE;
const float CARRY_JUMP = 0.5;
vec3 dcolorK(vec2 w, vec2 s, int ext) {
  vec2 zx = dFdx(s), zy = dFdy(s), wx = dFdx(w), wy = dFdy(w), kx = dFdx(vPk), ky = dFdy(vPk), dk = vPk - s;
  float r = wabs(w), th = wang(w), lr = log(clamp(r, 1e-37, 3e38));
  vec2 g = w / max(uGrid, 1e-30);
  vec2 lrx = vec2(dFdx(lr), dFdy(lr)), gx = dFdx(g), gy = dFdy(g);
  vec2 a1 = vec2(dFdx(atan(w.y, w.x)), dFdy(atan(w.y, w.x))), a2 = vec2(dFdx(atan(-w.y, -w.x)), dFdy(atan(-w.y, -w.x)));
  float det = zx.x * zy.y - zx.y * zy.x;
  if (!(abs(det) > 1e-6 * (dot(zx, zx) + dot(zy, zy))))
    return dcolorAt(w, r, th, lr, abs(lrx.x) + abs(lrx.y), min(abs(a1.x) + abs(a1.y), abs(a2.x) + abs(a2.y)), g,
                    abs(gx) + abs(gy), abs(wx) + abs(wy));
  vec2 ax = vec2(kx.x * zy.y - kx.y * zy.x, zx.x * kx.y - zx.y * kx.x) / det;
  vec2 ay = vec2(ky.x * zy.y - ky.y * zy.x, zx.x * ky.y - zx.y * ky.x) / det;
  mat2 A = mat2(ax.x, ay.x, ax.y, ay.y);
  vec2 l2 = A * lrx, b1 = A * a1, b2 = A * a2;
  vec2 fwx = ax.x * wx + ax.y * wy, fwy = ay.x * wx + ay.y * wy;
  vec2 fgx = ax.x * gx + ax.y * gy, fgy = ay.x * gx + ay.y * gy;
  if (ext == 1 || (ext == 2 && length(wx) + length(wy) < CARRY_JUMP * r)) {
    vec2 ad = vec2(dk.x * zy.y - dk.y * zy.x, zx.x * dk.y - zx.y * dk.x) / det;
    w += ad.x * wx + ad.y * wy;
    r = wabs(w); th = wang(w); lr = log(clamp(r, 1e-37, 3e38)); g = w / max(uGrid, 1e-30);
  }
  return dcolorAt(w, r, th, lr, abs(l2.x) + abs(l2.y), min(abs(b1.x) + abs(b1.y), abs(b2.x) + abs(b2.y)), g,
                  abs(fgx) + abs(fgy), abs(fwx) + abs(fwy));
}`;
  // CARRY_FS's main, after sa = vP: bm the least corner weight at the centre (< 0: the centre outside the triangle);
  // ext 0 the centre inside, 1 past edges inside the base triangle alone, 2 past a base triangle's edge
  const CARRY_CENTRE_FS = `
  float bm = min(min(vB.x, vB.y), vB.z);
  bool inner = (vB.x >= 0.0 || vE.x < 0.5) && (vB.y >= 0.0 || vE.y < 0.5) && (vB.z >= 0.0 || vE.z < 0.5);
  int ext = bm >= 0.0 ? 0 : inner ? 1 : 2;
  if (bm >= 0.0) sa += vPk - vP;`;
