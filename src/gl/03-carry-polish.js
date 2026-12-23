  // ---------------- the carried colour's source point polished per pixel (CARRY_FS, #3989) ---------------------------
  // A carried triangle interpolates its source point linearly across its places, so where the glide's map bends inside a
  // cell, the image of a colour's own step (a ring or a sector edge of plane s's colouring, a front switch of the sheet
  // key) runs straight across each cell and turns at its edges. With CARRY_POLISH_N > 0, in a cell that bends (vBend,
  // carryBendVS) the fragment stage moves the pixel's source point s towards the one the map sends to the pixel's own
  // place wp: chord steps of Newton's method, s += G (wp - mapPoint(s)), G the triangle's own inverse Jacobian (dFdx and
  // dFdy of the interpolated point per pixel), so no derivative of the map is evaluated (carryPolish). A program whose
  // fragments do not read the sheet key takes the key's depth of the polished point (carryPolished). The page's
  // ?polish=2 or 3 sets CARRY_POLISH_N, the map's evaluations a fragment (0 by default: no program has the step)
  const CARRY_POLISH_N = (() => {
    let n = 0;
    try { n = Math.floor(+new URLSearchParams(location.search).get('polish') || 0); } catch (err) { n = 0; }
    return n > 0 ? Math.min(3, Math.max(2, n)) : 0;
  })();
  const CARRY_POLISH_PX = 4;
  // (a cell bends when the map's place of its centroid, wm, lies more than CARRY_BEND_PX px off its corners' mean: REGION_VS's
  // carry option writes vBend, the cell's longest source edge there and 0 elsewhere, so a cell that does not bend draws as
  // without the polish)
  const CARRY_BEND_PX = 0.1;
  function carryBendVS(o, vs) {
    if (!(CARRY_POLISH_N > 0) || !o.carry) return vs;
    const at = '  vec2 w = c == 0 ? w0 : (c == 1 ? w1 : w2);\n', main = '\nvoid main() {\n';
    if (vs.split(at).length !== 2 || vs.split(main).length !== 2) throw new Error('carryBendVS: REGION_VS places its vertex otherwise');
    const bend = `  vBend = length(wm - (w0 + w1 + w2) / 3.0) > ${CARRY_BEND_PX} * 0.25 * uKPx ? sqrt(longest(srcOf(s0), srcOf(s1), srcOf(s2))) : 0.0;\n`;
    return vs.replace(main, '\nflat out float vBend;' + main).replace(at, at + bend);
  }
  // its declarations, in CARRY_FS: uPolW (x0, y0, kx, ky), the pane's place of window pixel (fx, fy): (x0 + kx fx, y0 + ky fy).
  // carryPolish(s, zx, zy, h): CARRY_POLISH_N evaluations of the map, a chord step after each but the last, whose residual
  // decides: s kept only where the first residual is within CARRY_POLISH_PX px, the last within CARRY_POLISH_TOL px (it
  // converged) and s moved no farther than h, the cell's scale (it stayed in the cell's basin, not another sheet's root);
  // else the interpolated point. The loop's count is fixed
  const CARRY_POLISH_TOL = 0.25;
  const CARRY_POLISH_DECL = () => (CARRY_POLISH_N > 0 ? `
uniform vec4 uPolW; flat in float vBend;
vec2 carryPolish(vec2 s, vec2 zx, vec2 zy, float h) {
  vec2 wp = uPolW.xy + gl_FragCoord.xy * uPolW.zw, s0 = s, d = vec2(0.0);
  float r = 0.0;
  for (int k = 0; k < ${CARRY_POLISH_N}; k++) {
    vec2 f = mapPoint(s);
    if (!cfin(f)) return s0;
    d = (wp - f) / uPolW.zw;
    r = length(d);
    if (k == 0 && !(r <= ${CARRY_POLISH_PX}.0)) return s0;
    if (k < ${CARRY_POLISH_N - 1}) s += zx * d.x + zy * d.y;
  }
  return r <= ${CARRY_POLISH_TOL} && length(s - s0) <= h ? s + zx * d.x + zy * d.y : s0;
}
` : '');
  // a region mesh's CARRY_FS text fs (REGION_K_FS's; read at the centroid where it holds CARRY_CENTRE_FS) with the step: its
  // declarations before main, the step after sa is read, from p the point at the pixel centre (vPk, or sa itself), its
  // move pd taken by sa and by the key's read of vPk. Unchanged with CARRY_POLISH_N 0
  function carryPolished(fs) {
    if (!(CARRY_POLISH_N > 0)) return fs;
    const centroid = fs.includes(CARRY_CENTRE_FS), p = centroid ? 'vPk' : 'sa', at = centroid ? CARRY_CENTRE_FS : '  vec2 sa = vP;', main = '\nvoid main() {\n';
    const step = `\n  vec2 pzx = dFdx(${p}), pzy = dFdy(${p});
  vec2 pd = vBend > 0.0 ? carryPolish(${p}, pzx, pzy, vBend) - ${p} : vec2(0.0);\n  sa += pd;`, kr = '  {\n  vec2 sa = vPk;\n';
    if (fs.split(main).length !== 2 || fs.split(at).length !== 2 || fs.split(kr).length > 2) {
      throw new Error('carryPolished: CARRY_FS reads its source point otherwise');
    }
    // (a program whose fragments do not read the key, its depth the vertex stage's, takes the key's depth of the polished
    // point in a cell that bends, and its own depth elsewhere)
    const own = !fs.includes('float preKeyDepth('), dep = own ? '\n  gl_FragDepth = uKeyOn > 0 && vBend > 0.0 ? preKeyDepth(sa, false) : gl_FragCoord.z;' : '';
    return fs.replace(main, (own ? PRE_KEY_DECL : '') + CARRY_POLISH_DECL() + main).replace(at, at + step + dep).replace(kr, '  {\n  vec2 sa = vPk + pd;\n');
  }
  // the uniform: the draw st's view at its dpr over the frame's viewport (fw x fh at vpX, vpY: view2D's)
  function carryPolishU(Q, st) {
    if (!(CARRY_POLISH_N > 0)) return;
    const v = st.view, k = 1 / ((v.s || 1) * (st.dpr || 1));
    u4f(Q, 'uPolW', v.cx - (0.5 * fw + vpX) * k, v.cy - (0.5 * fh + vpY) * k, k, k);
  }
