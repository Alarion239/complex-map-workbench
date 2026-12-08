  // ---------------- the carried path's point passes as fragment passes (the map cache's, the fill's) ----------------
  // The map cache of a mesh (tfRegion: the map at each template point of each instance) and the fill's point pass
  // (fillPts: the four places of each torn sub-triangle) write a float texture one texel a point. As point draws (runRT)
  // each point is a vertex: llvmpipe shades vertices on one thread and fragments on every core, and a GPU's vertex stage
  // is the one a mesh's draws also use. As fragment passes (one full-pane triangle into the same texture, one pixel a
  // texel, QUAD_VS) the same arithmetic runs on the fragment stage. A fragment has no attributes: the mesh's source
  // triangles (res.buf, six floats an instance: a, b, c, the three RG texels) are copied once into a float texture on
  // the GPU (uInst), the template's points are a texture (uTplT, the buffer's own bits: BARY branches on t.y == 0.0 and
  // t.x + t.y == 1.0, which a point computed from its index could land on the other side of) and the skip flags another
  // (uSkipT), copied at each pass (a skip changes with every refinement). The texels, and their order, are the
  // point passes': a texel i is instance i / uP, point i % uP; the fill's point pass leaves a texel of a sub-triangle it
  // does not evaluate at the clear, 0.
  // Each stage runs the same text (SRC, BARY, VALID, ON_CENTRE, FILL_DRAWN and the chain) and the same bits in, so the
  // values are bit for bit on llvmpipe and to rounding on a GPU. Every consumer reads these textures, never a recomputation
  // in another stage; the cache's pass and the fill's are fragment passes together or neither is (carryPassesFrag)
  // the programs the passes use: the fragment passes' (a test's hook, epLegacy, sets the point passes' instead)
  let tfRegionName = 'tfRegion', fillPtsName = 'fillPts', fragRuns = 0;
  const FRAG_INST = `
uniform highp sampler2D uInst; uniform int uInstW; uniform int uInstN;
uniform int uP; uniform int uRtW;
vec4 aAB; vec2 aC;
void loadInst(int k) {
  int i = 3 * k;
  vec2 a = texelFetch(uInst, ivec2(i % uInstW, i / uInstW), 0).xy;
  vec2 b = texelFetch(uInst, ivec2((i + 1) % uInstW, (i + 1) / uInstW), 0).xy;
  aAB = vec4(a, b);
  aC = texelFetch(uInst, ivec2((i + 2) % uInstW, (i + 2) / uInstW), 0).xy;
}
out vec4 o;
`;
  const TF_REGION_FS = `${FRAG_INST}
uniform highp sampler2D uTplT;
${SRC}
${BARY}
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int i = px.y * uRtW + px.x;
  int k = i / uP, j = i - k * uP;
  o = vec4(0.0);
  if (k >= uInstN) return;
  loadInst(k);
  vec2 aT = texelFetch(uTplT, ivec2(j, 0), 0).xy;
  o = vec4(mapPoint(srcOf(bary(aT))), 0.0, 1.0);
}
`;
  const FILL_PTS_FS = `${FRAG_INST}
uniform highp sampler2D uSkipT; uniform int uSkipW;
uniform vec2 uSub[12];
uniform vec4 uSubI[4];
uniform float uKPx; uniform float uKLim; uniform vec4 uKWin;
uniform highp sampler2D uW; uniform int uCW; uniform int uCStride;
uniform int uFPass; uniform highp sampler2D uFA;
int gInst;
${SRC}
${BARY}
${VALID}
vec2 WC(float k) { int i = gInst * uCStride + int(k + 0.5); return texelFetch(uW, ivec2(i % uCW, i / uCW), 0).xy; }
vec4 FA(int i) { return texelFetch(uFA, ivec2(i % uRtW, i / uRtW), 0); }
${ON_CENTRE}${IN_KWIN}${FILL_DRAWN}void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int n = px.y * uRtW + px.x;
  gInst = n / uP;
  int v = n - gInst * uP, t = v / 4, k = v - 4 * t;
  o = vec4(0.0);
  if (gInst >= uInstN) return;
  loadInst(gInst);
  float aSkip = texelFetch(uSkipT, ivec2(gInst % uSkipW, gInst / uSkipW), 0).x;
  vec4 I = uSubI[t];
  vec2 s0 = bary(uSub[3 * t]), s1 = bary(uSub[3 * t + 1]), s2 = bary(uSub[3 * t + 2]);
  if (aSkip > 0.5 || fillDrawn(WC(I.x), WC(I.y), WC(I.z), WC(I.w), inKWin(srcOf(s0), srcOf(s1), srcOf(s2)))) return;
  vec2 zc = srcOf((s0 + s1 + s2) / 3.0);
  if (uFPass == 1) {
    // (the second run: a torn sub-triangle's places continued from its first vertex past the cut, for the fill's
    // pass 1; torn as REGION_VS's own option tests it, on the first run's places (uFA))
    int b = gInst * uP + 4 * t;
    vec4 a0 = FA(b), a1 = FA(b + 1), a2 = FA(b + 2);
    float te = uKPx + 0.25 * longest(a0.xy, a1.xy, a2.xy);
    bool o0 = !(len2(a0.xy - WC(I.x)) <= te), o1 = !(len2(a1.xy - WC(I.y)) <= te), o2 = !(len2(a2.xy - WC(I.z)) <= te);
    if (a0.w < 0.5 || !(o0 || o1 || o2)) return;
    zc = srcOf(o0 ? s0 : (o1 ? s1 : s2));
  }
  float side;
  vec2 w = onCentreSheet(zc, k == 0 ? s0 : (k == 1 ? s1 : (k == 2 ? s2 : (s0 + s1 + s2) / 3.0)), side);
  o = vec4(w, side, 1.0);
}
`;
  // a float texture of tex's format filled from the first texels of buffer buf, on the GPU (PIXEL_UNPACK_BUFFER): the
  // full rows, then the last partial row. comps floats a texel (1: R32F, 2: RG32F). W wide, H rows of storage
  function bufToTex(buf, tex, W, H, texels, comps) {
    const fmt = comps === 1 ? gl.RED : gl.RG, internal = comps === 1 ? gl.R32F : gl.RG32F;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, W, H, 0, fmt, gl.FLOAT, null);
    bufIntoTex(buf, tex, W, texels, comps, fmt);
  }
  // (the same, into tex's existing storage)
  function bufIntoTex(buf, tex, W, texels, comps, fmt) {
    const full = Math.floor(texels / W), rem = texels - full * W;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    // (a copy from a buffer reads the bytes as they are only with these unpack states at their defaults: set here, so that no
    // other upload's state, a flip or a premultiply, a row length or a skip, changes what this one reads)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); gl.pixelStorei(gl.UNPACK_SKIP_IMAGES, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buf);
    if (full) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, full, fmt, gl.FLOAT, 0);
    if (rem) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, full, rem, 1, fmt, gl.FLOAT, full * W * 4 * comps);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  // mesh res's source triangles as an RG32F texture, three texels an instance, made once (freed with the mesh, fragFree)
  function instTex(res) {
    if (res.instTex) return res.instTex;
    const T = 3 * res.n, W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(T / W));
    if (H > maxTex) return null;
    const tex = floatTex();
    bufToTex(res.buf, tex, W, H, T, 2);
    const bytes = W * H * 8;
    cacheBytes += bytes;
    return (res.instTex = { tex, W, H, bytes });
  }
  // skip buffer skip of mesh res as an R32F texture, one texel an instance, copied again at each pass
  function skipTex(res, skip) {
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(res.n / W));
    if (H > maxTex) return null;
    let s = skip.tex;
    if (!s || s.W !== W || s.H !== H) {
      if (s) { gl.deleteTexture(s.tex); cacheBytes -= s.bytes; }
      s = skip.tex = { tex: floatTex(), W, H, bytes: W * H * 4 };
      cacheBytes += s.bytes;
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, W, H, 0, gl.RED, gl.FLOAT, null);
    }
    bufIntoTex(skip.buf, s.tex, W, res.n, 1, gl.RED);
    return s;
  }
  // the points of the region template at size L as an RG32F texture, P texels in a row (the buffer's own bits)
  function tplTex(tpl) {
    if (tpl.ptsTex) return tpl.ptsTex;
    const tex = floatTex();
    bufToTex(tpl.pts, tex, tpl.P, 1, tpl.P, 2);
    return (tpl.ptsTex = tex);
  }
  // mesh res's textures of the fragment passes, deleted with it (destroy)
  function fragFree(res) {
    if (res.instTex) { gl.deleteTexture(res.instTex.tex); cacheBytes -= res.instTex.bytes; res.instTex = null; }
    for (const sk of res.skips || []) if (sk.tex) { gl.deleteTexture(sk.tex.tex); cacheBytes -= sk.tex.bytes; sk.tex = null; }
  }
  // The fragment pass of program P (a P.frag program, its uniforms set) over mesh res into tex (W x H, RG32F, or RGBA32F
  // with rgba), count points an instance (uP): one full-pane triangle, the clear first where a point may write nothing.
  // aux() makes the texture the pass reads besides the instances and says how to set it: { tex, set }; the textures are made
  // and written on unit 7, before the pass's own are bound, so that no other unit's binding is touched. runFrag draws it;
  // the pane's framebuffer is bound after it
  function fragPass(P, res, count, tex, W, H, alloc, rgba, clear, aux) {
    fragRuns++;
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE7);
    const it = instTex(res), ax = it && aux();
    if (it && ax) {
      gl.bindTexture(gl.TEXTURE_2D, it.tex);
      u1i(P, 'uInstW', it.W); u1i(P, 'uInstN', res.n); u1i(P, 'uP', count); u1i(P, 'uRtW', W);
      gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, ax.tex); ax.set();
      // (runFrag binds the target on the active unit: one nothing samples, not the pass's own)
      gl.activeTexture(gl.TEXTURE0 + SAMPLER_UNITS.uFragScratch);
      runFrag(tex, W, H, { alloc, rg: !rgba, clear, fb: null });
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(unit);
    return !!(it && ax);
  }
  // The map cache's pass over mesh res at template tpl into tex: the fragment pass with the P.frag program, else the
  // points draw of vao (runRT)
  function cachePass(P, res, vao, tpl, tex, W, H, alloc) {
    if (!P.frag) { runRT(P, vao, tpl.P, res.n, tex, W, H, alloc); return; }
    fragPass(P, res, tpl.P, tex, W, H, alloc, false, false, () => ({ tex: tplTex(tpl), set() {} }));
  }
  // The fill's point pass over mesh res with skip flags skip into tex (RGBA32F, cleared first): the fragment pass with
  // the P.frag program, else the points draw of vao (runRT). The caller set the pass's other uniforms and textures
  function fillPass(P, res, vao, skip, per, tex, W, H, alloc) {
    if (!P.frag) { runRT(P, vao, per, res.n, tex, W, H, alloc, true, true); return; }
    fragPass(P, res, per, tex, W, H, alloc, true, true, () => {
      const s = skipTex(res, skip);
      return s && { tex: s.tex, set() { u1i(P, 'uSkipW', s.W); } };
    });
  }
  // A frame's meshes counted where a measurement sets __svPathStats (svCarryRegions calls it with the frame's states, their preps
  // made): fpFrames, the frames that draw a mesh with its fill, and fpMixed, those that draw one beside a mesh drawn whole, its
  // chain in the vertex stage (regionKS): at a shared edge the places of the two are then two stages', not the one cache's
  function carryFrameStats(sts) {
    const ps = globalThis.__svPathStats;
    if (!ps) return;
    const pr = sts.map((q) => q.prep).filter((q) => q && typeof q === 'object'), fl = pr.some((q) => q.fp), fu = pr.some((q) => q.full);
    if (fl) ps.fpFrames = (ps.fpFrames || 0) + 1;
    if (fl && fu) ps.fpMixed = (ps.fpMixed || 0) + 1;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_carry_frag_cmd.js) the passes' point-draw twins (runRT, FILL_PTS_VS, RT4_FS), to compare the fragment passes
  // with: epLegacy(true) makes the map cache and the fill's point pass the point draws and drops every mesh's caches (the next
  // frame makes them again); epRuns() the fragment passes run so far; epDump() per live mesh with a map cache or a fill
  // texture: its instance count and a hash of the bits of each texture {n, tf: the cached entries', cache, fill0, fill1: [texels, hash]}
  DEFS.tfRegionPt = { chain: true, vs: () => TF_REGION_VS(rtOK), fs: () => (rtOK ? RT_FS : TF_FS), tf: 'rt' };
  DEFS.fillPtsPt = { chain: true, sheet: true, vs: () => FILL_PTS_VS, fs: () => RT4_FS, tf: 'rt' };
  function epLegacy(on) {
    tfRegionName = on ? 'tfRegionPt' : 'tfRegion'; fillPtsName = on ? 'fillPtsPt' : 'fillPts';
    for (const res of live) {
      freeCache(res);
      if (res.fillPts) { gl.deleteTexture(res.fillPts.tex); if (res.fillPts.tex1) gl.deleteTexture(res.fillPts.tex1); res.fillPts = null; }
    }
  }
  const epRuns = () => fragRuns;
  function epHash(tex, W, H) {
    const fb = gl.createFramebuffer(), out = new Float32Array(4 * W * H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const done = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (done) gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    if (!done) return null;
    const u = new Uint32Array(out.buffer);
    let h = 2166136261, marked = 0;
    for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 16777619) >>> 0; if (i % 4 === 3 && out[i] > 0.5) marked++; }
    return [W * H, h, marked];
  }
  function epDump() {
    const out = [];
    for (const res of live) {
      const e = res.tmp && [...res.tmp.values()].find((t) => t.carry), f = res.fillPts, tf = res.tf ? [...res.tf.values()] : [];
      if (!e && !f && !tf.length) continue;
      out.push({ n: res.n, tf: tf.map((t) => epHash(t.tex, t.W, t.H)), cache: e ? epHash(e.tex, e.W, e.H) : null, fill0: f && f.W ? epHash(f.tex, f.W, f.H) : null, fill1: f && f.tex1 ? epHash(f.tex1, f.W, f.H) : null });
    }
    return out;
  }
  // epTf(res, L, map) the map cache a plain 2D region draw uses (tfEntry, keyed 'ep') of mesh res at template size L under map,
  // [texels, hash, marked] of its texture, waiting for its program to link; null while there is none
  function epTf(res, L, map) {
    if (!ok || lost || !cur.info) return null;
    syncDepth++;
    try {
      const e = tfEntry(res, true, L, map, 'ep', null);
      return e ? epHash(e.tex, e.W, e.H) : null;
    } finally { syncDepth--; }
  }
  // The cache's draw and the fill's point pass decide in two stages what one stage decided before (a sub-triangle's cached
  // places draw it, or the fill takes it; the fill's torn test and the sheet program's), and a GPU that rounds the two stages
  // differently could leave a hole or draw a sub-triangle twice. epAgree(true) makes the next carried draws count it, with the real
  // stages: the map cache's program (regionKC) and the sheet program (regionKSCpt) are linked again as variants that capture
  // gl_Position and vTorn by transform feedback (the first draws link them: epAgreeRows().calls counts the draws that
  // counted), and are drawn over the same instances with the draw's own uniforms and textures. Per sub-triangle of a mesh
  // with a fill (L 2, none skipped): good (the cache's program draws it) against marked (the fill's point pass evaluates it):
  // doubled when both, holes when neither; and, of the marked ones, vTorn against the fill's second run's mark: tornDis
  let agreeOn = false, agreeTF = null, agreeAgg = null;
  const AG_FS = 'out vec4 agO;\nvoid main() { agO = vec4(0.0); }\n';
  const agreeProg = (name, vary, map) => {
    const an = name + 'Ag';
    if (!DEFS[an]) DEFS[an] = Object.assign({}, DEFS[name], { tf: vary, fs: () => AG_FS });
    return program(an, map);
  };
  const agreeNew = () => ({ calls: 0, pending: 0, noTex1: 0, subs: 0, skipped: 0, good: 0, marked: 0, doubled: 0, holes: 0, torn: 0, tornDis: 0 });
  function epAgree(on) { agreeOn = !!on; if (on) agreeAgg = agreeNew(); return 1; }
  const epAgreeRows = () => agreeAgg;
  function agreeRead(tex, W, H) {
    const fb = gl.createFramebuffer(), out = new Float32Array(4 * W * H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    return out;
  }
  // (called by drawRegionCarry for a mesh with a fill, set its uniform setter: the vertex array of the draw is bound)
  function carryAgree(res, st, prep, set) {
    const { L, P, fill, fp } = prep, a = agreeAgg;
    const PA = agreeProg(P.name, ['gl_Position'], st.map), QA = agreeProg(fill.name, ['vTorn'], st.map);
    if (!PA || !QA) { a.pending++; return; }
    const n = regionTemplate(L).count, tf = agreeTF || (agreeTF = gl.createTransformFeedback());
    const run = (Q, comps) => {
      const buf = gl.createBuffer(), out = new Float32Array(n * res.n * comps);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, buf); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, out.byteLength, gl.STREAM_READ);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
      gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.TRIANGLES);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, n, res.n);
      gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindBuffer(gl.COPY_READ_BUFFER, buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, out);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null); gl.deleteBuffer(buf);
      return out;
    };
    set(PA); const pos = run(PA, 4);
    set(QA); u1i(QA, 'uKPass', 0); const tor = run(QA, 1);
    const F0 = agreeRead(fp.tex, fp.W, fp.H), F1 = fp.tex1 ? agreeRead(fp.tex1, fp.W, fp.H) : null;
    const sk = new Float32Array(res.n), skip = st.skip || res.skip0;
    gl.bindBuffer(gl.COPY_READ_BUFFER, skip.buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, sk); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
    const subs = n / 3, per = fp.P;
    a.calls++; if (!F1) a.noTex1++;
    for (let i = 0; i < res.n; i++) {
      if (sk[i] > 0.5) { a.skipped++; continue; }
      for (let t = 0; t < subs; t++) {
        const g = pos[(i * n + 3 * t) * 4 + 2] !== 2, m = F0[(i * per + 4 * t) * 4 + 3] > 0.5;
        a.subs++; if (g) a.good++; if (m) a.marked++;
        if (g && m) a.doubled++;
        if (!g && !m) a.holes++;
        if (m && F1) { const vt = tor[i * n + 3 * t] > 0.5; if (vt) a.torn++; if (vt !== F1[(i * per + 4 * t) * 4 + 3] > 0.5) a.tornDis++; }
      }
    }
  }
  // TEST-HOOK
