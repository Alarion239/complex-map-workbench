  // ---------------- the map cache's points, each evaluated once (#3475) ----------------
  // A region mesh is a soup of triangles, and its map cache holds the chain's value at each of regionTemplate(L)'s P
  // points of each triangle: the lattice points, which BARY makes from the triangle's corners (a corner exactly, an
  // edge's midpoint by edgePt from the edge's ends in a canonical order), and the sub-triangles' centroids. At L 1 and
  // L 2 (the carried meshes' SV_CARRY_L) every lattice point is a corner or an edge's midpoint, whose inputs are the
  // same in every triangle that holds it (a corner's bits; the edge's two ends, whichever way round), so it has the same
  // source point and the same value. A mesh's weld gives each corner an id by its bits and each midpoint the unordered
  // pair of its ends' ids, and the cache evaluates each such point once, as the first triangle that holds it does: the
  // same program (tfRegion) and the same bary, from that triangle's corners and template point. A centroid is its own.
  // The cache then holds one value per unique point, and the index (an R32F texture, each instance's P entries in a
  // row) gives each (instance, template point) its place: the cache's readers (FETCH's W, FILL_PTS_VS's WC) look it up
  // when uIdxOn is 1. A weld is made only by meshWeldMake (carryReserve: the steps view's idle job, before a mesh's
  // first draw), never inside a frame; a mesh without one keeps every template point of every triangle, read at
  // instance * uP + k. weldOn false (GLR.setWeld, the tests' switch): no weld is used or made.
  let weldOn = true, weldBytes = 0, weldMs = 0, weldMade = 0;
  const weldF32 = new Float32Array(1), weldU32 = new Uint32Array(weldF32.buffer);
  // template size L's lattice points as BARY makes them: per point, -1 (a centroid), 0..2 (corner A, B, C) or 3..5 (the
  // midpoint of AB, AC, BC); null for a size whose lattice has other points (L > 2)
  const weldKinds = new Map();
  function weldKindsOf(L) {
    if (weldKinds.has(L)) return weldKinds.get(L);
    const tpl = regionTemplate(L), out = new Int8Array(tpl.P).fill(-1);
    let ok = L <= 2;
    for (let k = 0; ok && k < tpl.V; k++) {
      const tx = tpl.pt[2 * k], ty = tpl.pt[2 * k + 1];
      if (tx === 0 && ty === 0) out[k] = 0;
      else if (ty === 0) out[k] = tx === 1 ? 1 : tx === 0.5 ? 3 : -2;
      else if (tx === 0) out[k] = ty === 1 ? 2 : ty === 0.5 ? 4 : -2;
      else if (Math.fround(tx + ty) === 1) out[k] = ty === 0.5 ? 5 : -2;
      if (out[k] === -2) ok = false;
    }
    const r = ok ? out : null;
    weldKinds.set(L, r);
    return r;
  }
  // mesh res's weld at template size L, if one was made: {n: unique points, refs: n * P, buf, vao: their vertices (aT,
  // aAB, aC of the triangle that first holds each: 8 floats a point), tex: the index, W, H, bytes}; else null
  const meshWeld = (res, L) => (weldOn && res.weld && res.weld.get(L)) || null;
  // makes res's weld at L (once; null where none can be made: weldOn false, no float target, no CPU copy of the
  // instances, a template size with other lattice points, or an index taller than a texture)
  function meshWeldMake(res, L) {
    if (!weldOn || !rtOK || !res.inst || !res.n) return null;
    if (!res.weld) res.weld = new Map();
    if (res.weld.has(L)) return res.weld.get(L);
    const kinds = weldKindsOf(L), tpl = regionTemplate(L), P = tpl.P, n = res.n, I = res.inst;
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(n * P / W));
    if (!kinds || H > maxTex) { res.weld.set(L, null); return null; }
    const t0 = performance.now();
    // (corners by their bits: an open-addressed table of (x, y) bits to a corner id)
    let cap = 1;
    while (cap < 6 * n) cap <<= 1;
    const ck = new Uint32Array(2 * cap), cid = new Int32Array(cap).fill(-1), mask = cap - 1;
    let corners = 0;
    const cornerOf = (x, y) => {
      weldF32[0] = x; const bx = weldU32[0]; weldF32[0] = y; const by = weldU32[0];
      let h = (Math.imul(bx, 0x9e3779b1) ^ Math.imul(by, 0x85ebca77)) >>> 0;
      for (;;) {
        const s = h & mask;
        if (cid[s] < 0) { ck[2 * s] = bx; ck[2 * s + 1] = by; cid[s] = corners++; return cid[s]; }
        if (ck[2 * s] === bx && ck[2 * s + 1] === by) return cid[s];
        h = s + 1;
      }
    };
    const pointOf = new Int32Array(3 * n).fill(-1), mids = new Map();
    const idx = new Float32Array(W * H), pt = tpl.pt;
    let vert = new Float32Array(8 * Math.max(64, 4 * n)), m = 0;
    const add = (t, k) => {
      if (8 * (m + 1) > vert.length) { const v2 = new Float32Array(2 * vert.length); v2.set(vert); vert = v2; }
      const o = 6 * t, q = 8 * m;
      vert[q] = pt[2 * k]; vert[q + 1] = pt[2 * k + 1];
      for (let j = 0; j < 6; j++) vert[q + 2 + j] = I[o + j];
      return m++;
    };
    const c = [0, 0, 0];
    for (let t = 0; t < n; t++) {
      const o = 6 * t;
      for (let j = 0; j < 3; j++) c[j] = cornerOf(I[o + 2 * j], I[o + 2 * j + 1]);
      for (let k = 0; k < P; k++) {
        const kd = kinds[k];
        let u;
        if (kd < 0) u = add(t, k);
        else if (kd < 3) {
          const id = c[kd];
          if (pointOf[id] < 0) pointOf[id] = add(t, k);
          u = pointOf[id];
        } else {
          const a = c[kd === 5 ? 1 : 0], b = c[kd === 3 ? 1 : 2], key = Math.min(a, b) * 67108864 + Math.max(a, b);
          u = mids.get(key);
          if (u === undefined) { u = add(t, k); mids.set(key, u); }
        }
        idx[t * P + k] = u;
      }
    }
    if (m >= 1 << 24) { res.weld.set(L, null); return null; }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, vert.subarray(0, 8 * m), gl.STATIC_DRAW);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    attrib(0, 2, 32, 0, 0); attrib(2, 4, 32, 8, 0); attrib(3, 2, 32, 24, 0);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const tex = floatTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, idx);
    const w = { n: m, refs: n * P, buf, vao, tex, W, H, bytes: 4 * W * H + 32 * m };
    weldBytes += w.bytes; weldMs += performance.now() - t0; weldMade++;
    res.weld.set(L, w);
    return w;
  }
  // the GL objects of res's welds
  function weldFree(res) {
    if (!res.weld) return;
    for (const w of res.weld.values()) {
      if (!w) continue;
      gl.deleteBuffer(w.buf); gl.deleteVertexArray(w.vao); gl.deleteTexture(w.tex); weldBytes -= w.bytes;
    }
    res.weld = null;
  }
  // cache entry e's index for program P's reads (unit SAMPLER_UNITS.uIdx; uIdxOn 0 for an entry without one)
  function bindWeld(P, e) {
    const w = e && e.weld;
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uIdx);
    gl.bindTexture(gl.TEXTURE_2D, w ? w.tex : null);
    u1i(P, 'uIdxOn', w ? 1 : 0); u1i(P, 'uIdxW', w ? w.W : 1);
  }
  // the map cache's evaluations since the last read with reset: the points evaluated for meshes with a weld and
  // without one, and for lines, and the passes
  const mapEvals = { welded: 0, mesh: 0, lines: 0, passes: 0 };
  function noteEvals(isMesh, pts, welded) { mapEvals[welded ? 'welded' : isMesh ? 'mesh' : 'lines'] += pts; mapEvals.passes++; }
  // the tests' reads: GLR.setWeld(on) (a cache entry already made keeps its own layout, e.weld); GLR.weldStats(reset) ->
  // {on, made, bytes, ms, evals}
  function setWeld(on) { weldOn = !!on; return weldOn; }
  function weldStats(reset) {
    const r = { on: weldOn, made: weldMade, bytes: weldBytes, ms: +weldMs.toFixed(2), evals: Object.assign({}, mapEvals) };
    if (reset) { mapEvals.welded = mapEvals.mesh = mapEvals.lines = mapEvals.passes = 0; }
    return r;
  }
