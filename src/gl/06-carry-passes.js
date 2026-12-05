  // ---------------- the carried landscape's grid passes (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // A carried grid's pass of na x n points (na columns, n rows: gridCols) into tex, na x n RGBA32F, with the program P
  // current and its uniforms set (gridUniforms among them): its
  // heights (landCarryTF, LAND_CARRY_TF_VS: each point's place and height, the chain evaluated there), then its normals
  // (landCarryNrm, LAND_CARRY_NRM: of those places, in unit 2). Where floats can be drawn into (rtOK) each is a fragment
  // pass (P.rt; LAND_CARRY_TF_FS, LAND_CARRY_NRM_FS), one pixel a point; else it is the vertex stage with transform
  // feedback, one point a vertex. Both stages run the same arithmetic, so give the same values to rounding (bit for bit on
  // llvmpipe). llvmpipe shades vertices on one thread, a transform-feedback point costing it about 0.19 µs whatever its
  // shader does, and fragments on every core; a GPU shades the fragments with no vertex work (#2963)
  function carryGridPass(P, tex, na, n) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_land_nrm_frag_cmd.js, test/steps_land_h_frag_cmd.js) api._gridRt[name]: whether program name's last
    // pass was the fragment pass
    (api._gridRt || (api._gridRt = {}))[P.name] = !!P.rt;
    // TEST-HOOK
    if (P.rt) runFrag(tex, na, n);
    else runTF(P, empty(), gl.POINTS, na * n, 0, na * n * 16, tex, na, n, gl.RGBA32F, gl.RGBA);
  }
  // A carried grid's columns for n rows: a pole patch's angles once round (polar.angles where its plan sets them), else
  // n, the box's square grid and every patch's that sets none. A patch with columns other than its rows is not refined:
  // the refinement (carryRefine, REFINE) indexes a square grid. The sheets' patches (All sheets) stay square whatever
  // angles a patch sets: their programs never set uNA. gridUniforms sets a carried program's uN (rows) and uNA
  // (columns, CARRY_ZIN, LAND_CARRY_NRM) together, so neither is left from the grid drawn before
  const gridCols = (polar, n) => (polar && polar.angles) || n;
  const gridUniforms = (P, na, n) => { u1i(P, 'uN', n); u1i(P, 'uNA', na); };
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_nrm_frag_cmd.js, test/steps_land_h_frag_cmd.js) landCarryNrmTF, landCarryTFTF: the normals and the
  // heights passes by transform feedback whatever rtOK, which carryNrmProg and carryHProg give while api._lw.nrmTF and
  // api._lw.hTF are set: the passes to compare the fragment passes with
  DEFS.landCarryNrmTF = { chain: false, vs: () => LAND_CARRY_NRM_VS, fs: () => TF_FS, tf: true };
  DEFS.landCarryTFTF = { chain: true, vs: () => UTIL_V + HEIGHT + LAND_CARRY_TF_VS(false), fs: () => TF_FS, tf: true };
  // TEST-HOOK
  // the normals pass's program (landCarryNrm), null until it has linked
  function carryNrmProg() {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.nrmTF) return program('landCarryNrmTF');
    // TEST-HOOK
    return program('landCarryNrm');
  }
  // the heights pass's program for the glide's map (landCarryTF), null until it has linked
  function carryHProg(map) {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.hTF) return program('landCarryTFTF', map);
    // TEST-HOOK
    return program('landCarryTF', map);
  }
