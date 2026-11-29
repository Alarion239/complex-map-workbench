  // ---------------- the Landscape carry's test hooks (the published page has none of this part) ----------------
  // TEST-HOOK (dropped from the published page by build.py)
  // (far ring tests, test/steps_land_far_cmd.js) gapWatch(on), the api's _gapWatch: while on, every draw of the
  // carry's places (landCarryTF), normals (landCarryNrm) or surface (landCarry) on a ring with its copies' strip logs,
  // into api._gapLog, the program's name, its uN and the uGap it draws with, as the GL holds them (gl.getUniform). The
  // ring's draws are the places' and the surface's with uPolar.w and uDup.w over 0, and the normals' with uPatch 1 and
  // uGap 0 or more (that program takes no uDup): what CARRY_ZIN puts across the strip, what LAND_CARRY_NRM_VS takes
  // one-sided and what LAND_CARRY_VS leaves out. Off: the GL's own drawArrays again
  function gapWatch(on) {
    delete gl.drawArrays;
    if (!on) return;
    api._gapLog = [];
    const own = WebGL2RenderingContext.prototype.drawArrays;
    const val = (p, n) => { const l = gl.getUniformLocation(p, n); return l ? gl.getUniform(p, l) : null; };
    gl.drawArrays = function (...a) {
      const p = gl.getParameter(gl.CURRENT_PROGRAM);
      const e = p && [...progs.values()].find((q) => q.p === p);
      if (e && (e.name === 'landCarryTF' || e.name === 'landCarryNrm' || e.name === 'landCarry')) {
        const gap = val(p, 'uGap'), polar = val(p, 'uPolar'), dup = val(p, 'uDup');
        const ring = e.name === 'landCarryNrm' ? val(p, 'uPatch') > 0.5 && gap >= 0 : !!polar && polar[3] > 0 && !!dup && dup[3] > 0;
        if (ring) api._gapLog.push({ name: e.name, N: val(p, 'uN'), gap });
      }
      return own.apply(gl, a);
    };
  }
  // TEST-HOOK
