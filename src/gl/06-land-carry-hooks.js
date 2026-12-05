  // ---------------- the carried normals pass read back, test hooks (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // TEST-HOOK (dropped from the published page by build.py)
  // GLR.landCarryBits(poles, far): the last carried frame's normals pass, per grid as landKeptTris names them: {n, na
  // (its rows and columns, gridCols; a point v at column v % na, row floor(v / na)), P: the places it read (tex1's x,
  // y: float32; NaN where not finite), bits: the jump bits it set (its tfOut.w is the occlusion, 0 to 1, + 2 x the
  // bits), h: the heights pass's output (tex1's four floats a point), nrm: the normals pass's (tex2's)} for the box and
  // the first poles pole patches and far far rings, or null before a carried frame
  function lwCarryBits(poles, far) {
    if (!ok || !landC) return null;
    const of = (o) => {
      const na = o && (o.NA || o.N), t1 = o && o.tex1 && lwRead(o.tex1, na, o.N), t2 = t1 && o.tex2 && lwRead(o.tex2, na, o.N);
      if (!t2) return null;
      const P = new Float64Array(2 * na * o.N), bits = new Uint8Array(na * o.N);
      for (let v = 0; v < na * o.N; v++) {
        const fin = t1[4 * v + 3] > 0.5;
        P[2 * v] = fin ? t1[4 * v] : NaN; P[2 * v + 1] = fin ? t1[4 * v + 1] : NaN;
        bits[v] = Math.floor(t2[4 * v + 3] / 2);
      }
      return { n: o.N, na, P, bits, h: t1, nrm: t2 };
    };
    const out = { box: of(landC) };
    for (let k = 0; k < poles; k++) out['pole' + k] = of(landPP[k]);
    for (let k = 0; k < far; k++) out['far' + k] = of(landPP[CARRY_POLES + k]);
    return out;
  }
  // GLR.landNrmBits(P, n, gap, J, w): the jump bits the carried normals pass (LAND_CARRY_NRM_VS) sets on an n x n grid of places
  // P ([x, y] per vertex, row by row; null where not finite) at height 0, with the copies' gap after column gap (-1: none) and
  // the rule J, w, no tear and no height step: the pass on a grid built for a test, as an array; null before it can run
  function lwNrmBits(P, n, gap, J, w) {
    const P2 = carryNrmProg();
    if (!ok || !P2) return null;
    const t = new Float32Array(4 * n * n), t1 = floatTex(), t2 = floatTex();
    P.forEach((q, v) => { if (q) { t[4 * v] = q[0]; t[4 * v + 1] = q[1]; t[4 * v + 3] = 1; } });
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t1);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, n, 0, gl.RGBA, gl.FLOAT, t);
    use(P2);
    gridUniforms(P2, n, n); u4f(P2, 'uBox', 0, 0, 1, 1); u2f(P2, 'uAspect', 1, 1);
    u1f(P2, 'uStep', 3e38); u1f(P2, 'uLim', 3e38); u1f(P2, 'uPatch', 1);
    u1i(P2, 'uGap', gap); u1f(P2, 'uJump', J); u1f(P2, 'uJumpW', w);
    gl.activeTexture(gl.TEXTURE15);
    carryGridPass(P2, t2, n, n);
    const r = lwRead(t2, n, n);
    gl.deleteTexture(t1); gl.deleteTexture(t2);
    // (uPatch: no occlusion, so tfOut.w is 1 + 2 x the bits)
    return r && Array.from({ length: n * n }, (_, v) => Math.floor(r[4 * v + 3] / 2));
  }
  // TEST-HOOK
