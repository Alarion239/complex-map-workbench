  // ---------------- the carried box's cells drawn with shared vertices (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // carryCells(P, N): the box's base cells, two triangles a cell of the N x N grid. As written, drawArrays with six vertices a
  // cell (LAND_CARRY_VS's corner of gl_VertexID). With the test hook api._lw.idx (#2963, a measurement prototype): drawElements
  // over the grid's points, each shaded once (LAND_CARRY_VS's uIdx 1), the cells in column strips CARRY_IDX_W wide, row by
  // row within a strip, so a row's points recur while the GPU still holds them shaded; each triangle ends on its cell's
  // corner (1, 1), whose flat keep bits the fragment stage reads (LAND_FS: a triangle the arrays' draw leaves out is
  // discarded). The program reads no attribute; the draw binds its own vertex array, holding the index buffer
  const CARRY_IDX_W = 16;
  const carryIdx = { key: '', buf: null, vao: null, count: 0 };
  function carryCells(P, N) {
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._lw && api._lw.idx) {
      // (api._lw.idxBad: the second triangle ends on its corner (0, 1), not (1, 1), so its keep bits are another cell's:
      // the exact-match test's control)
      const M = N - 1, bad = !!api._lw.idxBad, W = api._lw.idxW || CARRY_IDX_W, key = `${N} ${W}${bad ? ' b' : ''}`;
      if (carryIdx.key !== key) {
        const o = new Uint32Array(6 * M * M);
        let k = 0;
        for (let x0 = 0; x0 < M; x0 += W) {
          for (let y = 0; y < M; y++) {
            for (let x = x0; x < Math.min(M, x0 + W); x++) {
              const a = y * N + x, b = a + 1, c = a + N + 1, d = a + N;
              o[k++] = a; o[k++] = b; o[k++] = c;
              if (bad) { o[k++] = a; o[k++] = c; o[k++] = d; } else { o[k++] = d; o[k++] = a; o[k++] = c; }
            }
          }
        }
        if (!carryIdx.vao) { carryIdx.vao = gl.createVertexArray(); carryIdx.buf = gl.createBuffer(); }
        const was = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
        gl.bindVertexArray(carryIdx.vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, carryIdx.buf);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, o, gl.STATIC_DRAW);
        gl.bindVertexArray(was);
        Object.assign(carryIdx, { key, count: o.length });
      }
      const was = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
      gl.bindVertexArray(carryIdx.vao);
      u1i(P, 'uIdx', 1); u1i(P, 'uIdxShow', api._lw.idxShow ? 1 : 0); u1i(P, 'uIdxCut', api._lw.idxNoCut ? 0 : 1);
      gl.drawElements(gl.TRIANGLES, carryIdx.count, gl.UNSIGNED_INT, 0);
      u1i(P, 'uIdx', 0);
      gl.bindVertexArray(was);
      return;
    }
    // TEST-HOOK
    gl.drawArrays(gl.TRIANGLES, 0, 6 * (N - 1) * (N - 1));
  }
