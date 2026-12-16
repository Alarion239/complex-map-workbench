  // ---------------- the lines' template ----------------
  // each piece's two triangles by their corners, (0, -1) (1, -1) (1, 1) and (0, -1) (1, 1) (0, 1): its 4 distinct
  // corners are the vertices 0, 1, 2 and 5 of its 6, the fourth being the first and the fifth the third
  const LINE_IX = [0, 1, 2, 0, 2, 5];
  // the template of M pieces as data: pts, the points t = k / M (k = 0..M) then the midpoints (k + 1/2) / M; data, each
  // piece's 6 vertices of 8 floats (t0, t1, end, side, the indices of t0's, t1's and the midpoint's points, 0); ix, the
  // indices that draw the same triangles in the same order from each piece's 4 distinct corners, so a GPU that keeps a
  // shaded vertex for its next use shades each corner once
  function lineTemplateData(M) {
    const data = [], pts = [], ix = new Uint32Array(6 * M);
    for (let k = 0; k <= M; k++) pts.push(k / M, 0);
    for (let k = 0; k < M; k++) pts.push((k + 0.5) / M, 0);
    for (let k = 0; k < M; k++) {
      const t0 = k / M, t1 = (k + 1) / M;
      const v = (e, s) => data.push(t0, t1, e, s, k, k + 1, M + 1 + k, 0);
      v(0, -1); v(1, -1); v(1, 1); v(0, -1); v(1, 1); v(0, 1);
      LINE_IX.forEach((j, i) => { ix[6 * k + i] = 6 * k + j; });
    }
    return { data, pts, ix };
  }
  // the template of M pieces in GPU buffers: buf (data), count (its vertices), pts (P points; ptsData, the same as
  // floats, for tplTexOf), ix (its index, put in a buffer by lineEbo)
  function lineTemplate(M) {
    const key = 'l' + M;
    if (tplCache.has(key)) return tplCache.get(key);
    const { data, pts, ix } = lineTemplateData(M);
    const t = { buf: makeBuf(new Float32Array(data)), count: data.length / 8, P: pts.length / 2, ix, ebo: null };
    t.ptsData = new Float32Array(pts);
    t.pts = makeBuf(t.ptsData);
    tplCache.set(key, t);
    return t;
  }
  // template tpl's index buffer, made and filled by the first lines VAO that binds it (an element buffer is bound into
  // the VAO bound at the time, which is then the asking VAO)
  function lineEbo(tpl) {
    if (!tpl.ebo) {
      tpl.ebo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tpl.ebo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, tpl.ix, gl.STATIC_DRAW);
    }
    return tpl.ebo;
  }
