  // ---------------- the carried meshes' template levels (#3481) ----------------
  // A glide frame of the carried meshes evaluates the chain at each of regionTemplate(2)'s 10 points of each triangle
  // (tmpEntry): its corners, its edges' midpoints and its 4 sub-triangles' centroids. Where the image hardly bends, a
  // midpoint lies within a hair of its edge's ends' mean and a centroid of its sub-triangle's corners' mean, and need not
  // be evaluated. A mesh's levels, for a glide (its map spec without t, and the chain version), are each triangle's
  // worst deviations from flat over the glide's sampled u (LV_U of them, 0 to 1), in the image's units: its edges AB, AC
  // and BC (a midpoint from its ends' mean) and its centre (the 4 centroids from their sub-triangles' corners' means).
  // An edge's deviation reads only the edge's own points, which every triangle that holds it evaluates alike (BARY), so
  // both triangles find it flat or neither does: the template's topology stays L 2's and no edge cracks. A point that
  // is not finite, or a sub-triangle midOk drops, at any sampled u makes its edge, or the triangle's centre, bent.
  // A glide frame reads the levels against uLvEps, ε = LV_EPS_PX device px in the image's units (the view's scale
  // when the glide set out): the cache pass (TF_REGION_VS's lvSkip) skips a flat edge's midpoint and a flat triangle's
  // centroids, and the draw (FETCH's W, REGION_VS) takes them as those means. The levels are made in the idle job
  // (levelsWork, sliced to LV_SLICE_MS of GPU time), never in a frame; a frame only asks for them (levelsFor), and uses
  // them only when they were made before its glide set out (lv.since, levelsSeq()), so no glide changes its template
  // part of the way. A chain whose cuts the fill draws keeps L 2 (carryPrep). GLR.setLevels({ on, n }): the tests'
  // switch and the sampled u's count.
  const LV_EPS_PX = 0.125, LV_SLICE_MS = 6, LV_KEEP = 4;
  let lvWin = null;
  let lvOn = true, lvN = 21, lvSeq = 0, lvBytes = 0, lvMade = 0, lvMs = 0, lvSliceMax = 0, lvRate = 50, lvSlices = 0, lvUsed = 0;
  const lvJobs = [];
  // the reduction (lvReduce): one point a triangle, from its 10 places in uLvS (regionTemplate(2)'s order: A 0, the
  // midpoint of AC 1, C 2, of AB 3, of BC 4, B 5; the sub-triangles (0, 3, 1), (3, 4, 1), (1, 4, 2), (3, 5, 4) and their
  // centroids 6..9) to its texel of an RGBA32F target: its deviations [AB, AC, BC, centre], the worst of them and uLvPrev's
  const LV_REDUCE_VS = glsl`
uniform highp sampler2D uLvS; uniform int uLvSW;
uniform highp sampler2D uLvPrev; uniform int uLvPrevW; uniform int uFirst;
uniform int uRtW; uniform vec2 uRtSz; uniform int uInst0; uniform vec4 uLvWin; uniform int uLvWinOn;
flat out vec4 tfOut4;
vec2 S(int i, int k) { int j = i * 10 + k; return texelFetch(uLvS, ivec2(j % uLvSW, j / uLvSW), 0).xy; }
// (an edge from its own three points alone, so the triangles that hold it agree; a point with no finite value: bent)
float edge(vec2 m, vec2 a, vec2 b) { return cfin(m) && cfin(a) && cfin(b) ? len2(m - 0.5 * (a + b)) : 3.0e38; }
float cent(vec2 c, vec2 a, vec2 b, vec2 d) { return midOk(a, b, d, c) && cfin(c) ? len2(c - (a + b + d) / 3.0) : 3.0e38; }
void main() {
  int i = gl_InstanceID + uInst0;
  vec2 p0 = S(i, 0), p1 = S(i, 1), p2 = S(i, 2), p3 = S(i, 3), p4 = S(i, 4), p5 = S(i, 5);
  vec4 d = vec4(edge(p3, p0, p5), edge(p1, p0, p2), edge(p4, p5, p2),
    max(max(cent(S(i, 6), p0, p3, p1), cent(S(i, 7), p3, p4, p1)), max(cent(S(i, 8), p1, p4, p2), cent(S(i, 9), p3, p5, p4))));
  if (!(cfin(p0) && cfin(p1) && cfin(p2) && cfin(p3) && cfin(p4) && cfin(p5))) d.w = 3.0e38;
  if (uLvWinOn == 1 && cfin(p0) && cfin(p1) && cfin(p2) && cfin(p3) && cfin(p4) && cfin(p5)) {
    vec2 lo = min(min(min(p0, p1), min(p2, p3)), min(p4, p5)), hi = max(max(max(p0, p1), max(p2, p3)), max(p4, p5));
    if (hi.x < uLvWin.x || hi.y < uLvWin.y || lo.x > uLvWin.z || lo.y > uLvWin.w) d = vec4(0.0);
  }
  if (uFirst == 0) d = max(d, texelFetch(uLvPrev, ivec2(i % uLvPrevW, i / uLvPrevW), 0));
  tfOut4 = d;
  gl_Position = vec4((vec2(float(i % uRtW), float(i / uRtW)) + 0.5) / uRtSz * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}
`;
  // the glide's key: its map spec at t 0 and the chain version that evaluates it
  const lvFamOf = (map, P) => `${mapKeyOf(Object.assign({}, map, { t: 0 }))}|${P.ch.key}|${P.ch.hash}`;
  // mesh res's levels for the glide of map, made before glide lv set out ({ since, eps }), or null; a glide without
  // them is queued for the idle job
  function levelsFor(res, map, lv) {
    const E = lv ? levelsWant(res, map) || null : null;
    if (!E) return null;
    E.t = performance.now();
    if (E.ready && E.seq <= lv.since) { lvUsed++; return E; }
    return null;
  }
  // mesh res's levels for the glide of map, queued for the idle job when not made (the app's idle job asks for the
  // glides beside the plane before they play, svLevelsWant) -> its entry; undefined while the chain's own program for
  // the glide links (asked for here); null where none can be made (off, no float target, a failed program)
  function levelsWant(res, map) {
    if (!lvOn || !rtOK || !res || res.kind !== 'mesh' || !res.n) return null;
    const P = program('tfRegion', map, true);
    if (!P) { const pe = progs.get(progId('tfRegion', cur, map)); return pe && pe.state === 'error' ? null : undefined; }
    const fk = lvFamOf(map, P);
    if (!res.lv) res.lv = new Map();
    let E = res.lv.get(fk);
    if (!E) {
      for (const [k, o] of res.lv) { if (res.lv.size < LV_KEEP) break; lvFree(o); res.lv.delete(k); }
      E = { res, map: Object.assign({}, map), fk, n: res.n, i: 0, inst: 0, ready: false, seq: 0, t: 0 };
      E.dev = E.prev = E.S = E.vao = null;
      res.lv.set(fk, E); lvJobs.push(E);
    }
    return E;
  }
  function lvFree(E) {
    for (const k of ['dev', 'prev', 'S']) if (E[k]) { gl.deleteTexture(E[k].tex); lvBytes -= E[k].bytes; E[k] = null; }
    if (E.vao) { gl.deleteVertexArray(E.vao); E.vao = null; }
    const j = lvJobs.indexOf(E);
    if (j >= 0) lvJobs.splice(j, 1);
  }
  // the GL objects of res's levels
  function levelsDrop(res) {
    if (!res.lv) return;
    for (const E of res.lv.values()) lvFree(E);
    res.lv = null;
  }
  // a float texture of count texels (rgba: 4 channels, else 2) on a 4096-wide grid
  function lvTex(count, rgba) {
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(count / W)), tex = floatTex();
    gl.texImage2D(gl.TEXTURE_2D, 0, rgba ? gl.RGBA32F : gl.RG32F, W, H, 0, rgba ? gl.RGBA : gl.RG, gl.FLOAT, null);
    const t = { tex, W, H, bytes: W * H * (rgba ? 16 : 8) };
    lvBytes += t.bytes;
    return t;
  }
  // the levels' work for at most ms: the queued glides' passes, one slice of instances at a time (each about
  // LV_SLICE_MS of GPU time, timed by a 1-px read); -> whether it ran any (none while every queued glide's programs link)
  function levelsWork(ms) {
    if (!lvOn || !rtOK) return false;
    const t0 = performance.now();
    let did = 0, idle = 0;
    while (lvJobs.length && performance.now() - t0 < ms && idle < lvJobs.length) {
      const E = lvJobs[0];
      if (!E.res.n || E.res.n !== E.n || !live.has(E.res)) { lvFree(E); if (E.res.lv) E.res.lv.delete(E.fk); continue; }
      if (lvSlice(E)) { did++; idle = 0; } else { lvJobs.push(lvJobs.shift()); idle++; }
    }
    return did > 0;
  }
  const levelsLeft = () => lvOn && lvJobs.length > 0;
  // one slice of glide E's passes: the map at E's u over the next instances into E.S (tfRegion, its 10 points a
  // triangle), and once every instance is in, the reduction into E.dev (lvReduce: the worst so far); -> false while a
  // program links
  function lvSlice(E) {
    const u = E.i / (lvN - 1), map = Object.assign({}, E.map, { t: u });
    const P = program('tfRegion', map, true), R = program('lvReduce', null);
    if (!P || !R || lvFamOf(map, P) !== E.fk) return false;
    const tpl = regionTemplate(2), t0 = performance.now();
    if (!E.S) E.S = lvTex(tpl.P * E.n, false);
    if (!E.vao) {
      E.vao = gl.createVertexArray();
      gl.bindVertexArray(E.vao); gl.bindBuffer(gl.ARRAY_BUFFER, tpl.pts); attrib(0, 2, 8, 0, 0);
      gl.bindVertexArray(null);
    }
    const k = Math.max(64, Math.min(E.n - E.inst, Math.floor(lvRate * LV_SLICE_MS)));
    if (E.red) return lvReduceSlice(E, R, k, t0);
    gl.bindVertexArray(E.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, E.res.buf);
    attrib(2, 4, 24, 24 * E.inst, 1); attrib(3, 2, 24, 24 * E.inst + 16, 1);
    gl.bindVertexArray(null);
    use(P, map);
    originUniforms(P, E.res.org);
    u1i(P, 'uInst0', E.inst); u1i(P, 'uLvOn', 0);
    // (the target bound on a unit neither pass samples)
    gl.activeTexture(gl.TEXTURE12);
    runRT(P, E.vao, tpl.P, k, E.S.tex, E.S.W, E.S.H, false);
    u1i(P, 'uInst0', 0);
    gl.activeTexture(gl.TEXTURE1);
    E.inst += k;
    if (E.inst >= E.n) {
      if (!E.dev) E.dev = lvTex(E.n, true);
      if (E.i > 0 && !E.prev) E.prev = lvTex(E.n, true);
      if (E.i > 0) { const t = E.prev; E.prev = E.dev; E.dev = t; }
      E.red = true; E.inst = 0;
    }
    return lvTimed(k, t0);
  }
  // one slice of glide E's reduction at its u: instances E.inst.. (k of them, a tenth of the evaluation's cost each)
  function lvReduceSlice(E, R, k, t0) {
    const kr = Math.min(E.n - E.inst, 10 * k);
    use(R, null);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uLvS); gl.bindTexture(gl.TEXTURE_2D, E.S.tex); u1i(R, 'uLvSW', E.S.W);
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uLvPrev); gl.bindTexture(gl.TEXTURE_2D, E.prev ? E.prev.tex : null);
    u1i(R, 'uLvPrevW', E.prev ? E.prev.W : 1); u1i(R, 'uFirst', E.i === 0 ? 1 : 0); u1i(R, 'uInst0', E.inst);
    u1i(R, 'uLvWinOn', lvWin ? 1 : 0); if (lvWin) u4f(R, 'uLvWin', lvWin[0], lvWin[1], lvWin[2], lvWin[3]);
    gl.activeTexture(gl.TEXTURE12);
    runRT(R, emptyVao(), 1, kr, E.dev.tex, E.dev.W, E.dev.H, false, true);
    gl.activeTexture(gl.TEXTURE1);
    E.inst += kr;
    if (E.inst >= E.n) {
      E.red = false; E.i++; E.inst = 0;
      if (E.i >= lvN) {
        E.ready = true; E.seq = ++lvSeq; lvMade++;
        for (const x of ['prev', 'S']) if (E[x]) { gl.deleteTexture(E[x].tex); lvBytes -= E[x].bytes; E[x] = null; }
        lvJobs.splice(lvJobs.indexOf(E), 1);
      }
    }
    return lvTimed(kr / 10, t0);
  }
  // a slice's GPU time, by a 1-px read (the idle job may wait for it, a frame never does), and the rate it gives
  function lvTimed(k, t0) {
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, lvPx);
    const dt = performance.now() - t0;
    lvMs += dt; lvSliceMax = Math.max(lvSliceMax, dt); lvSlices++;
    lvRate = Math.max(8, 0.5 * lvRate + 0.5 * k / Math.max(dt, 0.1));
    return true;
  }
  const lvPx = new Uint8Array(4);
  let lvEmpty = null;
  const emptyVao = () => lvEmpty || (lvEmpty = gl.createVertexArray());
  // levels E's texture and the glide's ε (eps: device px in the image's units) for program P's reads (unit
  // SAMPLER_UNITS.uLv; uLvOn 0 without E)
  function bindLevels(P, E, eps) {
    gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uLv);
    gl.bindTexture(gl.TEXTURE_2D, E && E.dev ? E.dev.tex : null);
    u1i(P, 'uLvOn', E && E.dev ? 1 : 0); u1i(P, 'uLvW', E && E.dev ? E.dev.W : 1); u1f(P, 'uLvEps', E ? eps : 0);
    gl.activeTexture(gl.TEXTURE1);
  }
  // the glide's ε in the image's units: LV_EPS_PX device px of a view of scale s (css px a unit) at dpr
  const levelsEps = (s, dpr) => LV_EPS_PX / ((s || 1) * (dpr || 1));
  // the tests' reads: GLR.setLevels({ on, n }) (n sampled u's, from the next glide queued), GLR.levelsStats(reset)
  function setLevels(o = {}) {
    if ('on' in o) lvOn = !!o.on;
    if (o.n) lvN = Math.max(2, o.n | 0);
    if ('win' in o) lvWin = o.win;
    if (o.drop) for (const r of live) levelsDrop(r);
    return { on: lvOn, n: lvN };
  }
  function levelsStats(reset) {
    const r = { on: lvOn, n: lvN, seq: lvSeq, made: lvMade, queued: lvJobs.length, bytes: lvBytes };
    Object.assign(r, { ms: +lvMs.toFixed(1), sliceMax: +lvSliceMax.toFixed(2), slices: lvSlices, used: lvUsed });
    if (reset) { lvMs = 0; lvSliceMax = 0; lvSlices = 0; lvUsed = 0; }
    return r;
  }
  // the meshes' levels read back (tests): for each mesh and glide made, its triangles' deviations [AB, AC, BC, centre]
  function levelsRead() {
    const out = [];
    for (const E of [...live].flatMap((r) => (r.lv ? [...r.lv.values()] : []))) {
      if (!E.ready || !E.dev) continue;
      const d = new Float32Array(E.dev.W * E.dev.H * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtFbo || (rtFbo = gl.createFramebuffer()));
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, E.dev.tex, 0);
      gl.readPixels(0, 0, E.dev.W, E.dev.H, gl.RGBA, gl.FLOAT, d);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      out.push({ fk: E.fk, n: E.n, dev: Array.from(d.subarray(0, 4 * E.n)) });
    }
    return out;
  }
