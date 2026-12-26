'use strict';
// The colour plane's lines across a pre-mapped triangle of SphereMesh (src/sphere.js; its pane pass's line-aware bound,
// lineDev): the families Re g and Im g, g = log z / q (Contours, q = tau / sectors) or z / grid (Grid), whose lines lie
// where the family's value is an integer.
const SphereLines = (() => {
  const TAU = 2 * Math.PI;
  // whether a line of family f (0 Re, 1 Im) crosses the source points Z ([x, y] each): two of their values fall on
  // either side of an integer, arg continued from the first point
  function crosses(Z, grid, q, f) {
    let lo = Infinity, hi = -Infinity, a0 = 0;
    for (let j = 0; j < Z.length; j++) {
      const [x, y] = Z[j];
      let u = grid ? (f ? y : x) : f ? Math.atan2(y, x) : Math.log(Math.hypot(x, y));
      if (f && !grid && j) u += Math.round((a0 - u) / TAU) * TAU;
      else if (f && !grid) a0 = u;
      if (Number.isFinite(u)) {
        lo = Math.min(lo, u / q);
        hi = Math.max(hi, u / q);
      }
    }
    return Math.floor(lo) < Math.floor(hi);
  }
  // the largest offset of the families cross names (cross[f]) at points 3 to 5 of a triangle (its corners 0 to 2 and
  // its edge midpoints), in the image's units: the value's error over its gradient as the draw interpolates the
  // triangle's attribute a (A: kind 0, (ln |z|, arg z) at any scale; 1, z; 2, u = 1 / z) affinely from the corners'
  // images P: |c (M (P - P0) - (a - a0))| / |c M|, M the attribute's change per image unit and c the family's
  // gradient in the attribute, from g' (1 where a is the family's own, z for Grid on polar, 1 / a for Contours on z or
  // u, -1 / u^2 for Grid on u: as conjugates, up to scale). Z: the points' source points
  function offset(A, P, Z, kind, grid, cross) {
    const ex = A[1][0] - A[0][0], ey = A[1][1] - A[0][1], fx = A[2][0] - A[0][0], fy = A[2][1] - A[0][1];
    const qx = P[1][0] - P[0][0], qy = P[1][1] - P[0][1], rx = P[2][0] - P[0][0], ry = P[2][1] - P[0][1];
    const d = qx * ry - rx * qy;
    if (!d) return 0;
    const M = [(ex * ry - fx * qy) / d, (fx * qx - ex * rx) / d, (ey * ry - fy * qy) / d, (fy * qx - ey * rx) / d];
    const own = kind ? kind === 1 && grid : !grid;
    let off = 0;
    for (let j = 3; j < 6; j++) {
      const dx = P[j][0] - P[0][0], dy = P[j][1] - P[0][1], a = A[j];
      const da = M[0] * dx + M[1] * dy - (a[0] - A[0][0]), db = M[2] * dx + M[3] * dy - (a[1] - A[0][1]);
      let gr = own ? 1 : kind ? a[0] : Z[j][0], gi = own ? 0 : kind ? -a[1] : Z[j][1];
      if (kind === 2 && grid) [gr, gi] = [gr * gr - gi * gi, 2 * gr * gi];
      for (let f = 0; f < 2; f++) {
        const c0 = f ? gi : gr, c1 = f ? gr : -gi, n = Math.hypot(c0 * M[0] + c1 * M[2], c0 * M[1] + c1 * M[3]);
        if (cross[f] && n > 0) off = Math.max(off, Math.abs(c0 * da + c1 * db) / n);
      }
    }
    return off;
  }
  return { crosses, offset };
})();
export { SphereLines, SphereLines as 'module.exports' };
