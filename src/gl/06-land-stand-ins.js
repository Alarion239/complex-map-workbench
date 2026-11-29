  // ---------------- the Landscape's stand-in surfaces while its programs link ----------------
  // What drawLandscape draws while the chain programs of a Landscape link, from the CPU's grid (the app's standIn, 05-colour-standin.js)
  // in textures and the static passes: the plain Landscape's surface (landStandSurface, drawn by landS) and the carried frame's
  // (carryStandSurface, drawn by landCarryS). Each keeps one set of textures, rebuilt when its grid or the frame's geometry changes,
  // and gives them up (landStandRelease, carryStandRelease) when a real surface draws.
  // a stand-in's texture: the N x N RGBA32F data t, on texture unit unit
  function standTexture(unit, tex, N, t) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, t);
  }
  // The Landscape's stand-in surface while landTF and land link (st.standIn, {nx, ny, w}: F at the nx x ny nodes over the block's box; the grid is square and only nx is read,
  // node (i, j) at w[2 (j nx + i)], the app's standIn grid): the heights texture the program landTF makes (F's value, the
  // height of heightOf, 1 where F has a value), made on the CPU, and the normals the static pass landNrm makes of it. Drawn by
  // landS, the base cells' program of the steep walls with F from the corners. null until landNrm has linked
  let landStand = null;
  // the value of a node (re, im) the height of mode is taken of: |w| (modes 0, 1), Re w (even modes from 2) or Im w (odd), the stand-ins' (landStandSurface, carryStandSurface)
  const standHeight = (re, im, mode) => (mode < 2 ? Math.hypot(re, im) : mode % 2 ? im : re);
  function landStandSurface(st, mode, H, mu, aspect, heightOf) {
    const g = st.standIn, P2 = program('landNrm');
    if (!g || !P2) return null;
    const N = g.nx, key = [mode, H, mu, aspect[0], aspect[1]].join('|');
    if (!landStand) landStand = { tex1: floatTex(), tex2: floatTex(), edges: [floatTex(), floatTex(), floatTex()], grid: null };
    const land = landStand;
    if (land.grid !== g.w || land.key !== key) {
      const t = new Float32Array(4 * N * N);
      for (let i = 0; i < N * N; i++) {
        const re = g.w[2 * i], im = g.w[2 * i + 1];
        t[4 * i] = re; t[4 * i + 1] = im; t[4 * i + 2] = heightOf(standHeight(re, im, mode)); t[4 * i + 3] = Number.isNaN(re) || Number.isNaN(im) ? 0 : 1;
      }
      standTexture(2, land.tex1, N, t);
      use(P2);
      u1i(P2, 'uN', N);
      u2f(P2, 'uAspect', aspect[0], aspect[1]);
      u1f(P2, 'uH', H);
      u1i(P2, 'uCuts', -1);
      for (let d = 0; d < 2; d++) { gl.activeTexture(gl.TEXTURE5 + d); gl.bindTexture(gl.TEXTURE_2D, land.edges[d]); }
      gl.activeTexture(gl.TEXTURE15);
      runTF(P2, empty(), gl.POINTS, N * N, 0, N * N * 16, land.tex2, N, N, gl.RGBA32F, gl.RGBA);
      land.grid = g.w; land.key = key;
    }
    return Object.assign(land, { N, standIn: true, cuts: -1, rf: null });
  }
  function landStandRelease() {
    if (!landStand) return;
    for (const t of [landStand.tex1, landStand.tex2, ...landStand.edges]) gl.deleteTexture(t);
    landStand = null;
  }
  // The carried frame's stand-in surface while landCarryTF and landCarry link (c = st.carry, c.standIn {nx, ny, w, q}: plane s's
  // grid over its box src, node (a, b) at 2 (b nx + a): its place q, the glide's map of the point, and its value w in the height
  // plane; NaN where the map has no value): the places and heights texture landCarryTF makes (place, height of heightOf, 1 where
  // the node has a place and a value), made on the CPU, the normals landCarryNrm makes of it with the frame's jump rule (jump),
  // and the values texture the stand-in's colours come from. Drawn by landCarryS over the box's grid only (no pole patches, no far
  // rings, no copies). null until landCarryNrm and landCarryS have linked
  let carryStand = null;
  function carryStandSurface(st, c, mode, H, aspect, heightOf, jump) {
    const g = c.standIn, P2 = program('landCarryNrm');
    if (!g || !P2 || !program('landCarryS')) return null;
    const N = g.nx, b = st.box, key = [mode, H, aspect[0], aspect[1], b.x0, b.x1, b.y0, b.y1, c.lim, jump.J, jump.w].join('|');
    if (!carryStand) carryStand = { tex1: floatTex(), tex2: floatTex(), tex3: floatTex(), grid: null };
    const cs = carryStand;
    if (cs.grid !== g || cs.key !== key) {
      const t1 = new Float32Array(4 * N * N), t3 = new Float32Array(4 * N * N);
      for (let i = 0; i < N * N; i++) {
        const qx = g.q[2 * i], qy = g.q[2 * i + 1], re = g.w[2 * i], im = g.w[2 * i + 1];
        if (!(Number.isFinite(qx) && Number.isFinite(qy) && Number.isFinite(re) && Number.isFinite(im))) continue;
        t1[4 * i] = qx; t1[4 * i + 1] = qy; t1[4 * i + 2] = heightOf(standHeight(re, im, mode)); t1[4 * i + 3] = 1;
        t3[4 * i] = re; t3[4 * i + 1] = im;
      }
      standTexture(4, cs.tex3, N, t3);
      standTexture(2, cs.tex1, N, t1);
      use(P2);
      u1i(P2, 'uN', N);
      u4f(P2, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      u2f(P2, 'uAspect', aspect[0], aspect[1]);
      u1f(P2, 'uStep', carryStep(mode, H, cur && cur.info, c)); u1f(P2, 'uLim', c.lim); u1f(P2, 'uPatch', 0); u1i(P2, 'uGap', gapOf(null, N));
      u1f(P2, 'uJump', jump.J); u1f(P2, 'uJumpW', jump.w);
      gl.activeTexture(gl.TEXTURE15);
      runTF(P2, empty(), gl.POINTS, N * N, 0, N * N * 16, cs.tex2, N, N, gl.RGBA32F, gl.RGBA);
      cs.grid = g; cs.key = key;
    }
    return Object.assign(cs, { N, standIn: true, carried: true, cuts: -1, rf: null });
  }
  function carryStandRelease() {
    if (!carryStand) return;
    for (const t of [carryStand.tex1, carryStand.tex2, carryStand.tex3]) gl.deleteTexture(t);
    carryStand = null;
  }
