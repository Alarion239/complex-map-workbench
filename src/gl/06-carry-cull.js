  // ---------------- the other sheets' copies past the block, culled (#3303; a part of the Landscape's draw) ----------------
  // A carried frame's copies (st.carry.copies) are drawn in pieces (03-carry-cull.js): each piece's places are made first,
  // for every copy, then two fragment passes read them (landCullTiles, landCullFlags; fragments, which llvmpipe shades on
  // every core, #2963) and leave one flag a piece in landCull.flags, read in the same frame, never a frame's before (a copy
  // that reaches the block in this frame is drawn in it). landCull.mode says how the flag is read:
  //  - 'flag': the draw reads it (LAND_CARRY_VS's uCullAt), with no readback: a piece past the block places no triangle;
  //    its vertices still run, and so does its normals pass;
  //  - 'read': the flags are read back (one readPixels a frame, which waits for the copies' places), and a piece past the
  //    block is not drawn and its normals pass is not run; while the frame has a seam every normals pass runs (a seam may
  //    read its pair's textures, #3298);
  //  - 'off': every piece drawn, the cull's passes not run.
  // A refined piece (o.rfOn: only the principal surface's grids refine, carryRefineFrame) is never culled: its refined
  // cells are not tested by pastBlock. The flag and the draw take blockAt in different stages (a fragment and a vertex
  // shader), which may round it an ULP apart: that can turn only a piece whose innermost place lies within an ULP of a
  // side, and its triangles there meet the block along a sliver of no width, every fragment of which LAND_FS discards
  DEFS.landCullTiles = { chain: false, vs: () => QUAD_VS, fs: () => CULL_TILES_FS() };
  DEFS.landCullFlags = { chain: false, vs: () => QUAD_VS, fs: () => CULL_FLAGS_FS };
  // (the cull's textures, their sizes and its block as none: landCull's start, and what cullLost leaves)
  const CULL_EMPTY = Object.freeze({ tiles: null, tw: 0, th: 0, flags: null, fw: 0, ub: null, aspect: null });
  const landCull = { mode: 'flag', pieces: [], past: null, ...CULL_EMPTY };
  // (an RGBA8 texture of w x h, made again when larger than the one held, keeping its larger size)
  function cullTex(t, w, h, cw, ch) {
    if (t && w <= cw && h <= ch) return [t, cw, ch];
    if (t) gl.deleteTexture(t);
    const W = Math.max(w, cw), H = Math.max(h, ch), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return [tex, W, H];
  }
  // cullDrop(): the cull holds no pieces, and those it held are untested (o.cullAt 0, o.culled false), so a frame that
  // reuses one and runs no passes reads no flag of theirs
  function cullDrop() {
    for (const o of landCull.pieces) { o.cullAt = 0; o.culled = false; }
    Object.assign(landCull, { pieces: [], past: null });
  }
  // cullLost(): the context's objects are gone (05-frames-2d-draws.js's webglcontextrestored handler): the cull holds no
  // pieces and no textures, so the next carried frame makes its textures again instead of drawing into the lost ones
  function cullLost() {
    cullDrop();
    Object.assign(landCull, CULL_EMPTY);
  }
  // the flags of pieces (grids {tex1, N}, the copies' pieces in order) over the block ub ([x0, y0, width, height]) with half
  // extents aspect, the uBox and uAspect their draw reads (drawLandscape's common): each piece's o.cullAt its flag's index + 1, 0 for one
  // not tested (a refined piece, or every piece while the passes' programs link or past CULL_PIECES pieces); in 'read'
  // mode o.culled for the pieces found past the block; every piece, the last call's and these, starts untested, so a piece
  // a frame reuses keeps no flag of an earlier one when the passes do not run. The passes' programs are taken once linked
  // (getProg), never through program(), whose pending program would hold the frame as a stand-in: a frame whose cull
  // still links draws its copies whole. Both are asked for at each call, so their links run side by side. Returns how many
  // were tested
  function cullCopies(pieces, ub, aspect) {
    cullDrop();
    for (const o of pieces) { o.cullAt = 0; o.culled = false; }
    Object.assign(landCull, { pieces, ub, aspect });
    const on = landCull.mode !== 'off', PT = on && getProg('landCullTiles', cur, true), PF = on && getProg('landCullFlags', cur, true);
    const sides = pieces.map((o) => Math.ceil(o.N / CULL_TILE));
    if (!PT || !PF || !pieces.length || pieces.length > CULL_PIECES || sides.some((s) => s > CULL_SIDE)) return 0;
    const tw = sides.reduce((a, s) => a + s, 0), th = Math.max(...sides);
    [landCull.tiles, landCull.tw, landCull.th] = cullTex(landCull.tiles, tw, th, landCull.tw, landCull.th);
    [landCull.flags, landCull.fw] = cullTex(landCull.flags, pieces.length, 1, landCull.fw, 1);
    const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), at = new Int32Array(2 * CULL_PIECES);
    use(PT);
    u4f(PT, 'uBox', ...ub); u2f(PT, 'uAspect', aspect[0], aspect[1]);
    intoTex(landCull.tiles, landCull.tw, landCull.th, fb, () => {
      let x = 0;
      pieces.forEach((o, k) => {
        gl.viewport(x, 0, sides[k], sides[k]);
        u1i(PT, 'uN', o.N); u1i(PT, 'uX0', x);
        gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uT1); gl.bindTexture(gl.TEXTURE_2D, o.tex1);
        gl.bindVertexArray(empty()); gl.drawArrays(gl.TRIANGLES, 0, 3);
        at[2 * k] = x; at[2 * k + 1] = sides[k];
        x += sides[k];
      });
      gl.bindVertexArray(null);
    });
    use(PF);
    gl.uniform2iv(L_(PF, 'uTiles'), at);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCullT); gl.bindTexture(gl.TEXTURE_2D, landCull.tiles);
    intoTex(landCull.flags, landCull.fw, 1, fb, () => {
      gl.viewport(0, 0, pieces.length, 1);
      gl.bindVertexArray(empty()); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
    });
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uCull); gl.bindTexture(gl.TEXTURE_2D, landCull.flags);
    if (landCull.mode === 'read') {
      landCull.past = cullRead(pieces.length);
      pieces.forEach((o, k) => { o.culled = !o.rfOn && !!landCull.past && landCull.past[k]; });
    } else pieces.forEach((o, k) => { o.cullAt = o.rfOn ? 0 : k + 1; });
    return pieces.length;
  }
  // the first n flags read back: true where the piece lies past one side of the block (cullPast's test), or null
  function cullRead(n) {
    const fb = gl.createFramebuffer(), px = new Uint8Array(4 * n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, landCull.flags, 0);
    const done = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (done) gl.readPixels(0, 0, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    return done ? Array.from({ length: n }, (_, k) => Math.min(px[4 * k], px[4 * k + 1], px[4 * k + 2], px[4 * k + 3]) < 128) : null;
  }
  // a carried frame's cull, before its first copy draws: every copy's grids that the frame draws (alphaOf above 0) made
  // with its combo's chain (grids(cp, i, part), drawLandscape's copyGrids: the heights alone in 'read' mode), their flags
  // (cullCopies), then in 'read' mode the normals pass of each piece drawn (every piece's while a copy is a seam).
  // Returns {mode, pieces: the pieces tested, culled: those found past the block ('read' mode; null in 'flag' mode, where the
  // CPU does not know them)}
  function cullFrame(copies, alphaOf, grids, ub, aspect) {
    const read = landCull.mode === 'read', pieces = [];
    copies.forEach((cp, i) => {
      if (!(alphaOf(cp) > 0)) return;
      cp.draw(() => { const g = grids(cp, i, read ? 1 : 3); if (g) pieces.push(g.h.o, ...g.h.pp.map((p) => p.o), ...g.h.far.map((p) => p.o)); });
    });
    const n = cullCopies(pieces, ub, aspect), seam = copies.some((cp) => cp.seam);
    if (read) for (const o of pieces) if (seam || !o.culled) o.nrm();
    return { mode: landCull.mode, pieces: n, culled: read ? pieces.filter((o) => o.culled).length : null };
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_copy_cull_cmd.js) GLR.landCull(): the last carried frame's cull: {mode, pieces: [{N, past: its flag read
  // back, cpu: the same test recomputed here from its places read back (tex1, keptTri's finite test and pastBlock's sides in
  // float64), inner: per side the finite places not past it}]}, or null before one ran
  function lwCull() {
    const P = landCull.pieces;
    if (!ok || !P.length || !landCull.flags) return null;
    const past = cullRead(P.length);
    return {
      mode: landCull.mode,
      pieces: P.map((o, k) => {
        const t = lwRead(o.tex1, o.N, o.N), inner = [0, 0, 0, 0];
        if (t) for (let v = 0; v < o.N * o.N; v++) {
          if (t[4 * v + 3] < 0.5) continue;
          const [bx, by, bw, bh] = landCull.ub, [ax, ay] = landCull.aspect;
          const x = ((t[4 * v] - bx) / bw - 0.5) * 2 * ax, y = ((t[4 * v + 1] - by) / bh - 0.5) * 2 * ay;
          if (!(x > ax)) inner[0]++;
          if (!(x < -ax)) inner[1]++;
          if (!(y > ay)) inner[2]++;
          if (!(y < -ay)) inner[3]++;
        }
        return { N: o.N, past: past ? past[k] : null, cpu: t ? inner.some((c) => c === 0) : null, inner, culled: !!o.culled, cullAt: o.cullAt || 0 };
      }),
    };
  }
  // GLR.landCullProbe(N, places, ub, aspect): the cull's flag of one piece built for a test, N x N places (x, y, w: w < 0.5
  // not finite, keptTri's test) over the block ub ([x0, y0, width, height]) with half extents aspect: true where the passes
  // find it past one side of the block, null when they cannot run; the next carried frame tests its own pieces again
  function lwCullProbe(N, places, ub, aspect) {
    if (!ok) return null;
    const mode = landCull.mode, tex = floatTex(), data = new Float32Array(4 * N * N);
    places.forEach(([x, y, w], v) => { data.set([x, y, 0, w], 4 * v); });
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, data);
    landCull.mode = 'flag';
    const n = cullCopies([{ tex1: tex, N }], ub, aspect), past = n ? cullRead(1) : null;
    landCull.mode = mode; cullDrop();
    gl.deleteTexture(tex);
    return past ? past[0] : null;
  }
  // TEST-HOOK
