  // ---------------- program management ----------------
  const SAMPLER_UNITS = { uMesh: 12, uTpl: 13, uSkipT: 14, uLut: 0, uW: 1, uT1: 2, uT2: 3, uNodes: 4, uEdges: 4, uPts: 4, uWNodes: 4, uStandW: 4, uCEdges: 13, uE0: 5, uE1: 6, uE2: 7, uLv: 8, uLst: 9, uRf: 10, uCP: 11, uLp: 11, uPq: 12, uPv: 13, uPalT: 14, uFT: 12, uMask: 15, uAcc: 15, uIxRepPrev: 15,
    // (the Landscape relief's layers, landLayers: the previous layer's depth and the colour layers; the plane's own layers
    // set uPeelD for each draw)
    uPeelD: 16, uBehind: 17,
    // (the NEWT roots pass, 07-inverse-api.js: the main inverse program reads uNrTex*, the roots program uNrPrev*; never both)
    uNrTex0: 6, uNrTex1: 7, uNrTex2: 8, uNrTex3: 9, uNrTex4: 10, uNrTex5: 11, uNrPrev0: 6, uNrPrev1: 7, uNrPrev2: 8, uNrPrev3: 9, uNrPrev4: 10, uNrPrev5: 11,
    // (a REV op's series-reversion table, GLSLRev: its cells and its index, 07-inverse-api.js's revBind)
    uRevCells: 18, uRevIdx: 19,
    // (the carried copies' cull, 06-carry-cull.js: its flags, which LAND_CARRY_VS reads, and the tiles the flags' pass reads)
    uCull: 20, uCullT: 21 };
  // ZETA_LIB's table uLogK of ln k (k = 0 .. 131, four to a uniform row; entry 0 is 1, the mark that it is filled). The GPU draws it once,
  // with the log the zeta loops call: a vertex shader's transform feedback, read back, so each entry is what log(float(k))
  // gives there. If that pass cannot run, the host's float32 logs stand in
  let logKData = null;
  // A GPU's log may differ from Math.log by a few float32 ulps; the table is kept only while every entry is within this relative distance of it
  const LOGK_GPU_REL_TOL = 1e-5;
  function logK() {
    if (logKData) return logKData;
    const n = GLChain.ZETA_LN_K_COUNT, out = new Float32Array(n);
    out[0] = 1;
    for (let k = 1; k < n; k++) out[k] = Math.fround(Math.log(k));
    const e = { name: 'logK' };
    startLink(e, '#version 300 es\nprecision highp float;\nout vec4 tfOut;\nvoid main() {\n  int i = gl_VertexID;\n  tfOut = vec4(log(max(float(4 * i), 1.0)), log(float(4 * i + 1)), log(float(4 * i + 2)), log(float(4 * i + 3)));\n  gl_Position = vec4(0.0);\n}\n', HEAD + TF_FS, true);
    finishLink(e);
    const p = e.p;
    if (e.state === 'ready') {
      const tf = gl.createTransformFeedback(), buf = gl.createBuffer(), vao = gl.getParameter(gl.VERTEX_ARRAY_BINDING), gpu = new Float32Array(n);
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, buf);
      gl.bufferData(gl.COPY_WRITE_BUFFER, gpu.byteLength, gl.DYNAMIC_READ);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      gl.useProgram(p);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, n / 4);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.bindBuffer(gl.COPY_READ_BUFFER, buf);
      gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, gpu);
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      gl.bindVertexArray(vao);
      gl.deleteBuffer(buf); gl.deleteTransformFeedback(tf);
      if (gpu.every((x, k) => k === 0 || (Number.isFinite(x) && Math.abs(x - out[k]) <= LOGK_GPU_REL_TOL * (1 + out[k])))) { gpu[0] = 1; out.set(gpu); }
    }
    if (p) gl.deleteProgram(p);
    logKData = out;
    return out;
  }
  // a freshly linked program's constant arrays, set once (a program's uniforms stay while it lives)
  function programConstants(loc, p) {
    if (loc.uLogK) { const d = logK(); gl.useProgram(p); gl.uniform4fv(loc.uLogK, d); }
  }
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  // ?glprof: every program's link timed, for slow shader compilers (ANGLE's Direct3D 11 runs FXC at link
  // time). A record per link: the program (name, its chain version's key, map mode, inverse or not, source sizes), when
  // it started, and when it was done: KHR_parallel_shader_compile's COMPLETION_STATUS seen by a 5 ms poll, or the
  // return of a link read that waited (no extension, tests, exports). GLR.profile() returns them; ci/glprof.js reads them.
  const PROF = (() => { try { return new URLSearchParams(location.search).has('glprof'); } catch (err) { return false; } })();
  const profRecs = [];
  let profT = 0;
  function profStart(e, vsSrc, fsSrc) {
    if (!PROF) return;
    e.prof = { name: e.name, key: String(e.key).slice(0, 40), mode: e.mode || 0, inv: !!e.inv, vs: vsSrc.length, fs: fsSrc.length,
      t0: performance.now(), ms: null, by: '' };
    profRecs.push(e.prof);
    if (pcExt && !profT) profT = setTimeout(profPoll, 5);
  }
  function profPoll() {
    profT = 0;
    let open = false;
    for (const r of profRecs) {
      if (r.ms !== null) continue;
      const e = r.e || [...progs.values()].find((q) => q.prof === r);
      if (!e || !e.p) { r.ms = -1; r.by = 'dropped'; continue; }
      r.e = e;
      if (gl.getProgramParameter(e.p, pcExt.COMPLETION_STATUS_KHR)) { r.ms = performance.now() - r.t0; r.by = 'parallel'; } else open = true;
    }
    if (open) profT = setTimeout(profPoll, 5);
  }
  // a link read that waited (finishLink, finishInv): the program was done when it returned
  function profWaited(e) {
    if (PROF && e.prof && e.prof.ms === null) { e.prof.ms = performance.now() - e.prof.t0; e.prof.by = 'waited'; }
  }
  const profile = () => profRecs.map(({ e, ...r }) => r);
  // Starts compiling and linking. Nothing here waits for the driver: with KHR_parallel_shader_compile the work
  // runs in the background until finishLink reads the result.
  function startLink(e, vsSrc, fsSrc, tf) {
    profStart(e, vsSrc, fsSrc);
    const p = gl.createProgram();
    e.vs = shader(gl.VERTEX_SHADER, vsSrc); e.fs = shader(gl.FRAGMENT_SHADER, fsSrc);
    gl.attachShader(p, e.vs); gl.attachShader(p, e.fs);
    if (tf) gl.transformFeedbackVaryings(p, ['tfOut'], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    e.p = p;
  }
  // Reads the link status (blocks until the driver is done) and the uniform locations.
  function finishLink(e) {
    const p = e.p;
    const linked = gl.getProgramParameter(p, gl.LINK_STATUS);
    profWaited(e);
    if (!linked) {
      const log = (!gl.getShaderParameter(e.vs, gl.COMPILE_STATUS) && gl.getShaderInfoLog(e.vs))
        || (!gl.getShaderParameter(e.fs, gl.COMPILE_STATUS) && gl.getShaderInfoLog(e.fs)) || gl.getProgramInfoLog(p) || 'link failed';
      gl.deleteShader(e.vs); gl.deleteShader(e.fs); gl.deleteProgram(p);
      e.p = e.vs = e.fs = null;
      e.state = 'error'; e.error = String(log).trim();
      lastError = e.error;
      console.warn('shader', e.name, e.error);   // shown in the pane in plain words (frameStatus)
      return;
    }
    gl.deleteShader(e.vs); gl.deleteShader(e.fs); e.vs = e.fs = null;
    const loc = {};
    const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    gl.useProgram(p);
    for (let i = 0; i < nu; i++) {
      const u = gl.getActiveUniform(p, i);
      const name = u.name.replace(/\[0\]$/, '');
      loc[name] = gl.getUniformLocation(p, u.name);
      if (name in SAMPLER_UNITS) gl.uniform1i(loc[name], SAMPLER_UNITS[name]);
    }
    programConstants(loc, p);
    e.loc = loc; e.state = 'ready';
  }
  const F_UTIL = UTIL + FADE;
  // the region program's carried colour (drawRegion with st.carry): each fragment of a region's tessellated
  // mesh, wherever the map takes it, is coloured with the colour plane's colour of its source point z,
  // dcolor(f_T ∘ … ∘ f_{s+1}(z)) (uGs, uGt; the same z the region's patterns read, made absolute: vSrc + uQ), so the
  // colour travels with the region's points as its patterns do
  // the steps view's carried colour on a region's tessellated mesh: the region tiling's vertex stage (its places,
  // from the chain, the map cache or each triangle's own sheet) with its carry option (REGION_VS), and the carried
  // colour's fragment stage without a key of its own (CARRY_FS): dcolor(chainRange(vP, uGs, uGt)), nothing of the
  // region's patterns (their whole chain per fragment would be most of a glide frame); the vertex stage's
  // depth orders the sheets, so a fragment behind the front sheet drawn already is dropped before its colour
  // (a sheet program without a clipped cut: REGION_VS's own option, whose mask (CARRY_MASK_FS, the same vertex stage)
  // the fill draws through: drawRegionCarry)
  const REGION_K_VS = (fetch, sheet, clip, centre) => REGION_VS(false, fetch, { carry: true, sheet: !!sheet, clip: !!clip, own: !!sheet && !clip, centre: !!centre });
  // (centre: vP read at the pixel centre, not at the centroid of the pixel's covered samples; the vertex stage's and the
  // fragment stage's qualifiers match)
  // (cz: the Cauchy style's variant, CARRY_CAUCHY below)
  // (the yield's lip is from the triangle's side, vLipS, that REGION_VS's carry option writes: CARRY_FS's tri)
  const REGION_K_FS = (clip, key, centre, cz) => () => UTIL + DCOLOR + CARRY_FS(false, !!key, false, !!clip, !centre, !!cz, false, true);
  const PEEL_PROGS = ['regionK', 'regionKC', 'regionKN', 'regionKCN', 'regionKS', 'regionKSclip', 'regionKSCpt', 'regionKSCclippt'];
  const REGION_KM_FS = (key) => () => UTIL + CARRY_MASK_FS(key);
  // chain: the program includes the chain (one per chain structure); the others compile once
  // SCRATCH (#3677 pole-seeded spike, not for merge): one triangle over the viewport; per pixel w the later steps' members
  // v (uZZMode 0: v = w; 1: exp's zoom homotopy at uZZT inverted, log(t (w - t) + 1) + 2 pi i k over t; 2: the Mobius
  // uZZMa/uZZMb inverted, then log + 2 pi i k), |k| <= uZZK, and for each pole p_i the start p + c / (v - c0) polished by
  // two Newton steps on f(z) = v (uZZF: 0 tan(z)/z, 1 e^z/z, 2 sin(z)/(z+1)); kept where it converged, within uZZR of p,
  // in W and in the strip |Im z| < pi/2; the kept one with the least sheet key is the fragment's source point
  const ZZ_POLE_VS = `flat out float vKErr; flat out float vKDz; out vec2 vP;
void main() { vec2 q = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vKErr = 0.0; vKDz = 0.0; vP = vec2(0.0); gl_Position = vec4(q, 0.0, 1.0); }
`;
  const ZZ_POLE_DECL = `uniform vec4 uZZVp; uniform vec3 uZZView; uniform int uZZMode; uniform float uZZT; uniform vec4 uZZMa; uniform vec4 uZZMb;
uniform int uZZK; uniform int uZZF; uniform int uZZDbg; uniform int uZZTie; uniform int uZZRotN;
// (the key's float32 error bound in its steps: s = KEY_STEPS ln(1 + D), D from about ten float ops, 10 2^-24 relative, and s's own
// ulp at KEY_SMAX: KEY_STEPS 10 2^-24 + KEY_SMAX 2^-24 = 0.078 + 0.032, doubled for the two members compared)
const float ZZ_EPS_S = 0.22; uniform vec2 uZZC[6]; uniform vec2 uZZC0[6];
vec2 zm(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
vec2 zd(vec2 a, vec2 b) { float d = dot(b, b); return vec2(a.x * b.x + a.y * b.y, a.y * b.x - a.x * b.y) / d; }
vec2 zexp(vec2 a) { return exp(a.x) * vec2(cos(a.y), sin(a.y)); }
vec2 zlog(vec2 a) { return vec2(log(length(a)), atan(a.y, a.x)); }
vec2 zsin(vec2 a) { return vec2(sin(a.x) * cosh(a.y), cos(a.x) * sinh(a.y)); }
vec2 zcos(vec2 a) { return vec2(cos(a.x) * cosh(a.y), -sin(a.x) * sinh(a.y)); }
vec2 ztan(vec2 a) { float d = cos(2.0 * a.x) + cosh(2.0 * a.y); return vec2(sin(2.0 * a.x), sinh(2.0 * a.y)) / d; }
void zf(vec2 z, out vec2 f, out vec2 df) {
  if (uZZF == 0) { vec2 t = ztan(z), s2 = vec2(1.0, 0.0) + zm(t, t); f = zd(t, z); df = zd(zm(s2, z) - t, zm(z, z)); }
  else if (uZZF == 1) { vec2 e = zexp(z); f = zd(e, z); df = zd(zm(e, z - vec2(1.0, 0.0)), zm(z, z)); }
  else { vec2 s = zsin(z), c = zcos(z), z1 = z + vec2(1.0, 0.0); f = zd(s, z1); df = zd(zm(c, z1) - s, zm(z1, z1)); }
}
float zzBK = 0.0, zzBI = 0.0, zzL0y = 0.0;
// (member (kk, i) of the pixel at w: the start p_i + c_i / (v_k - c0_i) polished by two Newton steps on f(z) = v_k, kept where it
// converged, within uZZR of p_i, in W and in the strip; its key's band eps: the key's rounding and |grad s| times the root's
// float32 error, smooth in the pixel)
bool zzMember(int kk, int i, vec2 w, vec2 L0, out vec2 z, out float eps) {
  vec2 v = uZZMode == 0 ? w : uZZMode == 1 ? (L0 + vec2(0.0, 6.283185307 * float(kk))) / uZZT : L0 + vec2(0.0, 6.283185307 * float(kk)), f, df;
  z = uZZP[i] + zd(uZZC[i], v - uZZC0[i]); eps = 0.0;
  for (int it = 0; it < 4; it++) { zf(z, f, df); z -= zd(f - v, df); }
  zf(z, f, df);
  if (!(length(f - v) <= 1e-3 * (1.0 + length(v)))) return false;
  if (length(z - uZZP[i]) >= uZZR || abs(z.y) >= 1.5707963 || z.x < uZZW.x || z.y < uZZW.y || z.x > uZZW.z || z.y > uZZW.w) return false;
  if (uKeyOn > 0) {
    float t0, t1, t2, h = max(1e-4, 1e-2 * length(z - uZZP[i])), s = preKeyS(z, t0);
    vec2 gs = vec2(preKeyS(z + vec2(h, 0.0), t1) - s, preKeyS(z + vec2(0.0, h), t2) - s) / h;
    eps = 131072.0 * 10.0 * 5.96e-8 + 4.0 * 1.19e-7 * abs(s) + length(gs) * 4.0 * 1.19e-7 * (length(z) + length(v) / max(length(df), 1e-30));
  }
  return true;
}
// (the front: the least key s, z0; tied with it its partners under the base's rotation ties (svCarryTies' order uZZRotN about
// the key's centre: z = c + e^(2 pi i j / n) (z0 - c) within KEY_ORBIT_TOL |z0 - c|, carryResolve's orbit test), structural,
// reading no s; among z0 and its partners the least tie order (the base's). uZZTie 1, the must-fail: the stepped depth alone;
// uZZTie 2, the other: the band rule (within eps of the least s, the least tie))
bool zzPole(out vec2 best) {
  vec2 w = uZZView.xy + (gl_FragCoord.xy - uZZVp.xy - 0.5 * uZZVp.zw) / uZZView.z, L0 = vec2(0.0), z, z0 = vec2(0.0), c = 0.5 * (uKWin.xy + uKWin.zw);
  if (uZZMode == 1) L0 = zlog(uZZT * (w - vec2(uZZT, 0.0)) + vec2(1.0, 0.0));
  else if (uZZMode == 2) L0 = zlog(zd(zm(uZZMb.zw, w) - uZZMa.zw, uZZMa.xy - zm(uZZMb.xy, w)));
  float bs = 1e30, bt = 2.0, bd = 2.0, eps, tie, t0; bool any = false; best = vec2(0.0);
  for (int kk = -16; kk <= 16; kk++) {
    if (abs(kk) > uZZK || (uZZMode == 0 && kk != 0)) continue;
    for (int i = 0; i < 6; i++) {
      if (i >= uZZN) break;
      if (!zzMember(kk, i, w, L0, z, eps)) continue;
      any = true;
      if (uZZTie == 1) { float d = uKeyOn > 0 ? preKeyDepth(z, true) : 0.5; if (d < bd) { bd = d; best = z; } continue; }
      float s = uKeyOn > 0 ? preKeyS(z, tie) : 0.0;
      if (s < bs) { bs = s; z0 = z; bt = tie; best = z; }
    }
  }
  if (!any) return false;
  if (uZZTie == 1 || uKeyOn == 0) return true;
  float r0 = length(z0 - c);
  for (int kk = -16; kk <= 16; kk++) {
    if (abs(kk) > uZZK || (uZZMode == 0 && kk != 0)) continue;
    for (int i = 0; i < 6; i++) {
      if (i >= uZZN) break;
      if (!zzMember(kk, i, w, L0, z, eps)) continue;
      float s = preKeyS(z, tie);
      bool tied = false;
      if (uZZTie == 2) tied = s - bs <= eps;
      else for (int j = 1; j < 8; j++) {
        if (j >= uZZRotN) break;
        float a = 6.283185307 * float(j) / float(uZZRotN);
        // (the partners agree to the float32 roots' error: 1e-4 (1 + |z0|), not KEY_ORBIT_TOL's mesh-sized 1 %, which near a
        // pole, where the roots crowd, takes in roots that are no partner)
        if (length(z - c - zm(vec2(cos(a), sin(a)), z0 - c)) <= 1e-4 * (1.0 + length(z0))) tied = true;
      }
      if (tied && tie < bt) { bt = tie; best = z; }
    }
  }
  return true;
}
`;
  const ZZ_POLE_FS = () => {
    const t = UTIL + DCOLOR + CARRY_FS(false, false, false, false, false, false, false, false);
    const a = 'vec2 sa = vP; if (zzCut(sa)) discard;';
    if (t.indexOf(a) < 0) throw new Error('zz pole: no sa line');
    return t.replace('void main() {', ZZ_POLE_DECL + 'void main() {').replace(a, 'vec2 sa; if (!zzPole(sa)) discard; if (uZZDbg == 3) { o = vec4(min(zzBK, 15.0) / 15.0, zzBI / 7.0, (zzL0y + 3.14159265) / 6.2831853, 1.0); gl_FragDepth = 0.0; return; } zzOld = uKeyOn > 0 ? preKeyDepth(sa, uZZTie == 1) : gl_FragCoord.z;');
  };
  const DEFS = {
    regionPole: { chain: true, vs: () => ZZ_POLE_VS, fs: ZZ_POLE_FS },
    regionPoleMask: { chain: false, vs: () => ZZ_POLE_VS, fs: () => UTIL + PRE_KEY_DECL + ZZ_CUT_DECL + ZZ_POLE_DECL + 'out vec4 o;\nvoid main() { vec2 sa; if (!zzPole(sa)) discard; o = vec4(0.0, 0.0, 0.0, 1.0); }\n' },
    region: { chain: true, vs: () => REGION_VS(false, 'chain'), fs: () => F_UTIL + REGION_FS(false) },
    regionC: { chain: false, vs: () => FIN + REGION_VS(false, 'tex'), fs: () => F_UTIL + REGION_FS(false) },
    region0: { chain: false, vs: () => FIN + REGION_VS(false, 'local'), fs: () => F_UTIL + REGION_FS(false) },
    // (the steps view's carried colour, REGION_K_VS / REGION_K_FS; regionKC from the map cache, regionKS on each
    // triangle's own sheet)
    regionK: { chain: true, vs: () => REGION_K_VS('chain'), fs: REGION_K_FS(false) },
    // (regionK and regionKC for a chain with no cut: the colour at the pixel centre, so the pixels along a triangle's edges read
    // the point the map's plot reads, not one up to half a pixel off)
    regionKN: { chain: true, vs: () => REGION_K_VS('chain', false, false, true), fs: REGION_K_FS(false, false, true) },
    regionKCN: { chain: true, vs: () => REGION_K_VS('tex', false, false, true), fs: REGION_K_FS(false, false, true) },
    // (and from the map cache: the places evaluated once per lattice point by the region tiling's transform feedback,
    // drawRegion's regionC; a chain program still, for the colour's chainRange per fragment)
    regionKC: { chain: true, vs: () => REGION_K_VS('tex'), fs: REGION_K_FS(false) },
    regionKS: { chain: true, sheet: true, vs: () => REGION_K_VS('chain', true), fs: REGION_K_FS(false) },
    // (regionKS for a chain whose path has a clipped cut: REGION_VS's clip, CARRY_FS's clip)
    regionKSclip: { chain: true, sheet: true, vs: () => REGION_K_VS('chain', true, true), fs: REGION_K_FS(true) },
    // (the fill after regionKC: only the triangles the cached places tear, on their centre's sheet, each place read from
    // the fill's point pass, fillPts: drawRegionCarry, fillPoints; regionKSCclippt for a clipped cut)
    regionKSCpt: { chain: true, sheet: true, vs: () => REGION_VS(false, 'tex', { carry: true, sheet: true, points: true, own: true }), fs: REGION_K_FS(false) },
    // (the masks of regionKS and regionKSCpt: their vertex stage, CARRY_MASK_FS's fragments, so a torn
    // triangle shows only where the map sends its points; started with them, prestartCarry, and drawn once linked:
    // carryPrep)
    regionKSm: { chain: true, sheet: true, vs: () => REGION_K_VS('chain', true), fs: REGION_KM_FS(false) },
    regionKSCptm: { chain: true, sheet: true, vs: () => REGION_VS(false, 'tex', { carry: true, sheet: true, points: true, own: true }), fs: REGION_KM_FS(false) },
    regionKSCclippt: { chain: true, sheet: true, vs: () => REGION_VS(false, 'tex', { carry: true, sheet: true, clip: true, points: true }), fs: REGION_K_FS(true) },
    fillPts: { chain: true, sheet: true, vs: () => (rtOK ? QUAD_VS : FILL_PTS_VS), fs: () => (rtOK ? FILL_PTS_FS : RT4_FS), tf: 'rt' },
    // (and on a pre-mapped mesh, drawPreMapped with st.carry: places mapped on the CPU, the carried colour per fragment,
    // its depth the sheet key)
    regionPK: { chain: true, vs: () => PRE_VS(false), fs: () => UTIL + DCOLOR + CARRY_FS(false, true, true) },
    // (and from plane z's own colour (T = 0): the colour of the source point itself, a program without the chain, so
    // the SphereMeshes' carried colour never waits for the chain's links, as the globe's carryGId is carryG's at T = 0)
    regionPKid: { chain: false, vs: () => PRE_VS(false), fs: () => UTIL + DCOLOR + CARRY_FS(true, true, true) },
    // (past another colour plane, its stand-in while it links: each vertex's colour-plane point mapped on the CPU,
    // setPreW, coloured the same way)
    regionPW: { chain: false, vs: () => PRE_VS(false, true), fs: () => UTIL + DCOLOR + CARRY_FS(true, true, true, false, false, false, true) },
    regionS: { chain: true, vs: () => REGION_VS(true, 'chain'), fs: () => F_UTIL + SHADE_GLOBE + REGION_FS(true) },
    regionSC: { chain: false, vs: () => FIN + REGION_VS(true, 'tex'), fs: () => F_UTIL + SHADE_GLOBE + REGION_FS(true) },
    regionP: { chain: false, vs: () => PRE_VS(false), fs: () => F_UTIL + REGION_PRE_FS(false) },
    regionSP: { chain: false, vs: () => PRE_VS(true), fs: () => F_UTIL + SHADE_GLOBE + REGION_PRE_FS(true) },
    line: { chain: true, vs: () => LINE_VS('', 'chain'), fs: () => FADE + LINE_FS },
    lineC: { chain: false, vs: () => FIN + LINE_VS('', 'tex'), fs: () => FADE + LINE_FS },
    line0: { chain: false, vs: () => FIN + LINE_VS('', 'local'), fs: () => FADE + LINE_FS },
    lineS: { chain: true, vs: () => LINE_VS('S', 'chain'), fs: () => FADE + LINE_FS },
    lineSC: { chain: false, vs: () => FIN + LINE_VS('S', 'tex'), fs: () => FADE + LINE_FS },
    lineF: { chain: false, vs: () => FIN + LINE_VS('F', 'abs'), fs: () => FADE + LINE_FS },
    lineFM: { chain: true, vs: () => LINE_VS('F', 'chain'), fs: () => FADE + LINE_FS },
    lineFC: { chain: false, vs: () => FIN + LINE_VS('F', 'tex'), fs: () => FADE + LINE_FS },
    // the map cache passes: a point draw into the cache texture (rt), else transform feedback
    tfRegion: { chain: true, vs: () => (rtOK ? QUAD_VS : TF_REGION_VS(false)), fs: () => (rtOK ? TF_REGION_FS : TF_FS), tf: 'rt' },
    tfLine: { chain: true, vs: () => TF_LINE_VS(rtOK), fs: () => (rtOK ? RT_FS : TF_FS), tf: 'rt' },
    // TEST-HOOK (dropped from the published page by build.py)
    evalPt: { chain: true, vs: () => EVAL_VS, fs: () => TF_FS, tf: true },
    // TEST-HOOK
    grid: { chain: false, vs: () => QUAD_VS, fs: () => GRID_FS },
    color: { chain: true, vs: () => QUAD_VS, fs: () => UTIL + DCOLOR + COLORPLOT_FS },
    // (its stand-in while it links: F's values on the app's grid, coloured the same way, COLOR_STANDIN_FS)
    colorStandIn: { chain: false, vs: () => QUAD_VS, fs: () => FIN + UTIL + DCOLOR + STANDIN_W + COLOR_STANDIN_FS },
    // (the same on the globe, CARRY_GLOBE_VS)
    carryG: { chain: true, vs: () => CARRY_GLOBE_VS, fs: () => UTIL + DCOLOR + SHADE_GLOBE + TIERS + SPHERE_LINES + CARRY_GLOBE_FS(false) },
    carryGId: { chain: true, vs: () => CARRY_GLOBE_VS, fs: () => UTIL + DCOLOR + SHADE_GLOBE + TIERS + SPHERE_LINES + CARRY_GLOBE_FS(true) },
    cauchy: { chain: false, vs: () => QUAD_VS, fs: () => UTIL + DCOLOR + CAUCHY_FS },
    // (the residue theorem's picture of the same style; its chain's F, compiled when the style first shows for a chain)
    cauchyF: { chain: true, vs: () => QUAD_VS, fs: () => UTIL + DCOLOR + CAUCHYF_FS },
    pre: { chain: true, vs: () => QUAD_VS, fs: () => PRE_FS('') },
    preS: { chain: true, vs: () => SPHERE_VS, fs: () => PRE_FS('', true) },
    // (the heights, uPass 0, and the refinement, 1 and 2: one program, one call site of the chain, LAND_TF_VS)
    // (and the edge pass, uPass 3, of the cut kind tfKind gives this chain version and map mode)
    landTF: { chain: true, vs: (ch, mode) => UTIL_V + HEIGHT + LAND_TF_VS(tfKind(ch, mode)), fs: () => TF_FS, tf: true, kind: (ch, mode) => tfKind(ch, mode) },
    // (the refinement's levels and vertices: no chain, compiled once per page, LAND_LV_VS / LAND_RP_VS / LAND_RA_VS)
    landLv: { chain: false, vs: () => LAND_LV_VS, fs: () => TF_FS, tf: true },
    landRP: { chain: false, vs: () => LAND_RP_VS, fs: () => TF_FS, tf: true },
    landRA: { chain: false, vs: () => LAND_RA_VS, fs: () => TF_FS, tf: true },
    landNrm: { chain: false, vs: () => LAND_NRM_VS, fs: () => TF_FS, tf: true },
    // (the edge pass, one program per kind: S the stages' sheets, 2 bisection; LAND_EDGE_VS)
    landEdgeS: { chain: true, vs: () => UTIL_V + HEIGHT + LAND_EDGE_VS('S'), fs: () => TF_FS, tf: true },
    landEdge2: { chain: true, vs: () => UTIL_V + HEIGHT + LAND_EDGE_VS('2'), fs: () => TF_FS, tf: true },
    // (the base cells: the base's fragment stage, F at the fragment and no fade, so a formula's first Landscape compiles
    // as a Landscape without walls does)
    land: { chain: true, vs: () => LAND_VS, fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + LAND_FS(false, false, true) },
    // (the steps view's carried landscape: places and heights, normals (fragment passes where rtOK), the draw; LAND_CARRY_TF_VS)
    landCarryTF: { chain: true, vs: () => (rtOK ? QUAD_VS : UTIL_V + HEIGHT + LAND_CARRY_TF_VS(false)), fs: () => (rtOK ? UTIL_V + HEIGHT + LAND_CARRY_TF_FS : TF_FS), tf: 'rt' },
    // (a still carried frame's refinement, its levels and its refined vertices: carryRf, carryRefine)
    landCarryTFr: { chain: true, vs: () => UTIL_V + HEIGHT + LAND_CARRY_TF_VS(true), fs: () => TF_FS, tf: true },
    landCarryPlace: { chain: true, vs: () => UTIL_V + LAND_CARRY_PLACE_TF_VS, fs: () => TF_FS, tf: true },
    landCarryPlaceS: { chain: true, sheet: true, vs: () => UTIL_V + LAND_CARRY_PLACE_S_TF_VS(), fs: () => TF_FS, tf: true },
    landCarryNrm: { chain: false, vs: () => (rtOK ? QUAD_VS : LAND_CARRY_NRM_VS), fs: () => (rtOK ? LAND_CARRY_NRM_FS : TF_FS), tf: 'rt' },
    landCarry: { chain: true, vs: () => LAND_CARRY_VS(false), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + LAND_FS(false, false, true, true) },
    // (the carried frame's stand-in surface while landCarryTF and landCarry link: the places, heights and values from the CPU's grid, no chain)
    landCarryS: { chain: false, vs: () => LAND_CARRY_VS(true), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + LAND_FS(false, true, true, 'stand') },
    // (the carried surface's depth alone, which the fading copies' depth pass draws: no chain, so one link serves every
    // map)
    landCarryZ: { chain: false, vs: () => LAND_CARRY_VS(false), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + LAND_CARRY_DEPTH_FS },
    landR: { chain: false, vs: () => LAND_R_VS, fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + HEIGHT + LAND_FS(false, true) },
    landB: { chain: false, vs: () => LAND_B_VS(false), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + HEIGHT + LAND_FS(false, true) },
    // (its all-triangles draw: the stand-in surface while landTF and land link)
    landS: { chain: false, vs: () => LAND_B_VS(true), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + HEIGHT + LAND_FS(false, true) },
    floor: { chain: true, vs: () => FLOOR_VS, fs: () => UTIL + DCOLOR + LAND_COMMON + TIERS + FLOOR_FS('map') },
    // the plate with F's print from the stand-in's grid (no chain: the Landscape's stand-in draws it while the map's programs link)
    floorS: { chain: false, vs: () => FLOOR_VS, fs: () => UTIL + DCOLOR + LAND_COMMON + TIERS + FLOOR_FS('grid') },
    ulevel: { chain: false, vs: () => ULEVEL_VS, fs: () => ULEVEL_FS },
    probe: { chain: true, vs: () => UTIL_V + HEIGHT + PROBE_VS(false), fs: () => MARK_FS },
    // All sheets (only for chains whose source has chainSheetRange: see sheetPlan)
    // (its base pass, as in the base; the refinement's passes, uPass 1 and 2, in landSheetRF: inside landSheetTF they
    // made a formula's first All-sheets surface link 2 to 3 times as long and its first draw held the GPU process for
    // 0.5 to 1 s, r3. landSheetRF compiles once the surface is drawn and is taken into use when it has settled, sheetRF)
    landSheetTF: { chain: true, sheet: true, vs: () => UTIL_V + HEIGHT + LAND_SHEET_TF_VS(false), fs: () => TF_FS, tf: true },
    landSheetRF: { chain: true, sheet: true, vs: () => UTIL_V + HEIGHT + LAND_SHEET_TF_VS(true), fs: () => TF_FS, tf: true },
    landSheet: { chain: true, sheet: true, vs: () => LAND_SHEET_VS(false), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + HEIGHT + LAND_FS(true) },
    landSheetC: { chain: true, sheet: true, vs: () => LAND_SHEET_VS(true), fs: () => UTIL + DCOLOR + SHADE + LAND_COMMON + HEIGHT + LAND_FS(true) },
    probeSheet: { chain: true, sheet: true, vs: () => UTIL_V + HEIGHT + PROBE_VS(true), fs: () => MARK_FS },
    mark: { chain: false, vs: () => MARK_VS, fs: () => MARK_FS },
    sphere: { chain: false, vs: () => SPHERE_VS, fs: () => UTIL + DCOLOR + SHADE_GLOBE + TIERS + SPHERE_LINES + SPHERE_FS(false) },
    sphereP: { chain: true, vs: () => SPHERE_VS, fs: () => UTIL + DCOLOR + SHADE_GLOBE + TIERS + SPHERE_LINES + SPHERE_FS(true) },
    // (its stand-in while it links: F's values on the app's longitude-latitude grid, coloured and lined the same way, SPHERE_STANDIN_FS)
    sphereStandIn: { chain: false, vs: () => SPHERE_VS, fs: () => FIN + UTIL + DCOLOR + SHADE_GLOBE + TIERS + SPHERE_LINES + STANDIN_W + SPHERE_STANDIN_FS },
    // (the globe's depth alone, drawSphere's depth again after the carried colour: SPHERE_VS's geometry, no colour)
    sphereDepth: { chain: false, vs: () => SPHERE_VS, fs: () => 'out vec4 o;\nvoid main() { o = vec4(0.0); }\n' },
    // (sphereHoles' mask: uHole, the principal sheet's pass in a pane-sized target whose pixel 0 is the pane's uHoleOff in
    // the framebuffer; a pixel is kept, for the stencil, where every texel within uHoleErode px is opaque, none the clear
    // colour (1, 0, 0, 0) that marks a pixel the pass did not rasterise)
    sphereHole: { chain: false, vs: () => SPHERE_VS, fs: () => `uniform highp sampler2D uHole;
uniform vec2 uHoleOff;
uniform int uHoleErode;
out vec4 o;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy - uHoleOff), n = textureSize(uHole, 0) - 1;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    if (max(abs(i), abs(j)) > uHoleErode) continue;
    vec4 t = texelFetch(uHole, clamp(p + ivec2(i, j), ivec2(0), n), 0);
    if ((t.r == 1.0 && t.a == 0.0) || t.a < 1.0 - 0.5 / 255.0) discard;
  }
  o = vec4(0.0);
}
` },
    disc: { chain: false, vs: () => DISC_VS, fs: () => UTIL + 'uniform float uDpr;\n' + TIERS + DISC_FS },
    invUp: { chain: false, vs: () => QUAD_VS, fs: () => INV_UP_FS },
    carryLayers: { chain: false, vs: () => QUAD_VS, fs: () => CARRY_LAYERS_FS },
    landLayers: { chain: false, vs: () => QUAD_VS, fs: () => LAND_LAYERS_FS },
    keepA: { chain: false, vs: () => QUAD_VS, fs: () => 'out vec4 o;\nvoid main() { o = vec4(0.0); }\n' },
    // a REPT draw's accumulation target (drawInverse's reptDraw) into the pane: its pixels (uAccMode 0); the same less
    // the unresolved marks (1, 0, 0, 0) and (1, 0, 1, 0) (on the image's rim) of a region mask's pass (1); the marks alone,
    // for the stencil (2); the continue marks (0, 1, 0, 0) alone, for the occlusion query of the second pass's tiles (3);
    // the rim's marks alone, for the stencil (4). uAccOff: the target's origin in the framebuffer, device px
    reptAcc: { chain: false, vs: () => QUAD_VS, fs: () => `uniform highp sampler2D uAcc;
uniform vec2 uAccOff;
uniform int uAccMode;
out vec4 o;
void main() {
  vec4 c = texelFetch(uAcc, ivec2(gl_FragCoord.xy - uAccOff), 0);
  bool m = c.a == 0.0 && c.r > 0.5;
  if (uAccMode == 3) { if (!(c.r == 0.0 && c.g > 0.5 && c.b == 0.0 && c.a == 0.0)) discard; o = vec4(0.0); return; }
  if (uAccMode == 2 || uAccMode == 4) { if (!m || (uAccMode == 4 && !(c.b > 0.5))) discard; o = vec4(0.0); return; }
  if (uAccMode == 1 && m) discard;
  o = c;
}
` },
    // the grey no-value hatch of dcolorAt's NaN, opaque (GLR.reptHatchFill: over a REPT plan's unresolved pixels)
    reptHatch: { chain: false, vs: () => QUAD_VS, fs: () => UTIL + `uniform float uDpr;
out vec4 o;
void main() {
  o = vec4(nanHatch(gl_FragCoord.xy, uDpr), 1.0);
}
` },
  };
  // The carried colour's layers (GLR.carryLayers) order the sheets by the key of each fragment's source point, as the exact
  // pass does (the vertex stage's depth is interpolated across a triangle, so two triangles of one sheet, or two sheets
  // whose keys are a tie order apart, would not compare): each tessellated-mesh program has a variant 'P' that writes it
  PEEL_PROGS.forEach((n) => { DEFS[n + 'P'] = Object.assign({}, DEFS[n], { fs: REGION_K_FS(/clip/i.test(n), true, /^regionKC?N$/.test(n)) }); });
  ['regionKSm', 'regionKSCptm'].forEach((n) => { DEFS[n.slice(0, -1) + 'Pm'] = Object.assign({}, DEFS[n], { fs: REGION_KM_FS(true) }); });
  // CARRY_CAUCHY: the carried colour's programs with the Cauchy integral compiled in (name + 'Z'; regionPKZ), drawn only while
  // the style is Cauchy with its residue data (carryCauchyOn): the others have none of CAUCHY_CORE, which FXC would inline
  // into every carried program (#1187)
  PEEL_PROGS.forEach((n) => ['', 'P'].forEach((p) => { DEFS[n + p + 'Z'] = Object.assign({}, DEFS[n + p], { fs: REGION_K_FS(/clip/i.test(n), p === 'P', /^regionKC?N$/.test(n), true) }); }));
  DEFS.regionPKZ = Object.assign({}, DEFS.regionPK, { fs: () => UTIL + DCOLOR + CARRY_FS(false, true, true, false, false, true) });
  // vertex-stage subset of UTIL (no derivatives)
  const UTIL_V = `
float wabs(vec2 w) {
  float m = max(abs(w.x), abs(w.y));
  if (!(m > 0.0)) return 0.0;
  if (m > 1e18 || m < 1e-18) return m * length(w / m);
  return length(w);
}
`;
  // A stage gets the chain library only when it calls into it (the fragment stages of the map-cache, region and line
  // programs do not), so each added step compiles about half the GLSL (spec 8.7); a stage whose only use
  // is cfin gets FIN.
  let libRe = null;
  function libUse(src) {
    if (!libRe) {
      const L = GLChain.LIB;
      const ids = new Set(['mapPoint', 'mapF', 'chainStep', 'chainRange', 'chainHom', 'chainHomAll', 'chainStage', 'chainIsDeriv', 'chainSheet', 'chainSheetRange', 'chainSheetHom', 'derivIn', 'uChain', 'uMode', 'uA', 'uB', 'uHi', 'uT', 'uBase', 'uPost', 'uStepT', 'stepT', 'postOf', 'uSheetW', 'uDeriv']);
      for (const m of L.matchAll(/\b(?:vec[234]|float|int|bool|void|mat[234])\s+(\w+)\s*\(/g)) ids.add(m[1]);
      for (const m of L.matchAll(/#define\s+(\w+)/g)) ids.add(m[1]);
      ids.delete('cfin');
      libRe = new RegExp('\\b(?:' + [...ids].join('|') + '|cxs\\d+_\\w+)\\b');
    }
    return libRe.test(src) ? 2 : /\bcfin\b/.test(src) ? 1 : 0;
  }
  // the cut kind landTF's own edge pass handles for chain version ch in map mode `mode`, so that the
  // surface's heights and its edge pass are one program: 'S' in map mode 0 when every cut a step of the chain can make
  // is one the stages' sheets continue (cutModeOf's mode 1, chainSheetRange), else 'N': the plain heights (mapF), no
  // edge pass compiled in, and the frames with cuts use the separate edge program (landEdgeS / landEdge2).
  // (D3D11 links the edge loop around the inlined chain slowly: the deformation's landTF of Mobius then z^3 took 18 to
  // 30 s of link time-share on an Intel Iris Xe, against under 1.7 s for the plain one; glprof runs 40964003719 and
  // 40998168010)
  function tfKind(ch, mode) {
    const info = ch && ch.info;
    if (!info || !Array.isArray(info.cutKinds) || (mode || 0) !== 0) return 'N';
    let sheet = false;
    for (const c of info.cutKinds) {
      const kd = c && c.f;
      if (kd === 'other' || kd === 'deriv') return 'N';
      if (kd && kd !== 'none') sheet = true;
    }
    return sheet && /\bchainSheetRange\b/.test(info.source || '') ? 'S' : 'N';
  }
  // a colour evaluation: the fragment stage of a chain program that evaluates the chain and draws dcolor of its value
  // (the colour plot, the carried colour, the Landscape's, the floor's and the globe's colours). It alone defines
  // CX_KEEP (GLChain.LIB's cx_keeparg: a power that underflows or overflows float32 keeps its argument, #3341); a vertex
  // stage, and every place, height, fill and inverse pass, computes without it, so their values keep 0 and infinity
  const colourFs = (d, fs) => !!d.chain && /\bdcolor\w*\s*\(/.test(fs) && libUse(fs) === 2;
  function sources(name, ch, mode = 0) {
    const d = DEFS[name];
    const vs = d.vs(ch, mode), fs = d.fs();
    if (!d.chain) return [HEAD + vs, HEAD + fs];
    // (the sheet programs also take the deformation's sheets, chainSheetHom: GLChain's sheetHom)
    const lib = GLChain.LIB + '\n' + ch.info.source + (d.sheet ? ch.info.sheetHom || '' : '') + MAP(ch.info, mode);
    const pre = (s) => ['', FIN, lib][libUse(s)];
    const keep = colourFs(d, fs) ? '#define CX_KEEP\n' : '';
    return [HEAD + pre(vs) + vs, HEAD + keep + pre(fs) + fs];
  }
  // shader limits are reported in plain words in the pane (spec 8.6)
  function friendly(err) {
    if (/uniform/i.test(err)) return $t('This chain needs more shader parameters than this GPU allows. Remove or shorten a step.');
    return $t('The GPU could not compile this chain ({err}).', { err: String(err).split('\n')[0].slice(0, 90) });
  }
  let useClock = 0, pollT = 0;
  let useTap = null;   // (tests) set only by GLR.tapUse in the test hooks; null in the published page
  const PROG_KEEP = 3;   // chain versions kept per program (undo, redo and bypass toggles reuse them)
  // the id of program `name` in progs: chain programs per chain version and map mode (the draw's map, as use() applies
  // it to version ch), the others once; landTF also per kind (tfKind): a log's or z^a's cut angle and branch are
  // uniforms, so the chain's key stays when its cuts change kind (sheet <-> other) and the kind flips S <-> N
  function progId(name, ch, map) {
    const d = DEFS[name];
    if (!(d && d.chain)) return name + '|static';
    const mode = modeOf(mapFor(map, ch));
    return `${name}|${ch.key}|m${mode}${d.kind ? '|' + d.kind(ch, mode) : ''}`;
  }
  // A program of a view no pane shows (e.offView): one the warm-up started ahead of a switch to the globe or the
  // Landscape (prestart with offView, prestartLand, and the members of its group, groupDone), or an inverse program the
  // steps view links ahead of a switch of scope (invProgram's offView), until a draw asks for it
  // (getProg). Nothing waits for it: its landing asks no pane to redraw (pollCompiles), progStatus does not count it,
  // it holds no inverse program back (invProgram), and prestartModes starts it in no other map mode.
  // The program `name` for chain version ch (null for programs without the chain) and the draw's map (its mode: one
  // program per mode, MAP); start: begin compiling if needed; offView: a program it starts is a view's no pane shows.
  // Returns the program once it is ready, else null.
  function getProg(name, ch, start, map, offView) {
    const d = DEFS[name];
    if (!d) throw new Error('unknown program ' + name);
    if (d.chain && !(ch && ch.info)) return null;
    const key = d.chain ? ch.key : 'static';
    const mode = d.chain ? modeOf(mapFor(map, ch)) : 0;
    const id = progId(name, ch, map);
    let e = progs.get(id);
    if (!e) {
      if (!start) return null;
      e = { id, name, key, mode, chain: !!d.chain, ch: d.chain ? ch : null, state: 'pending', used: ++useClock, side: !!(sideMode && d.chain), born: performance.now(), offView: !!offView };
      progs.set(id, e);
      e.rt = d.tf === 'rt' && rtOK;
      try { const [vs, fs] = sources(name, ch, mode); startLink(e, vs, failedOf(e) ? fs + '\n#error forced to fail' : fs, d.tf === 'rt' ? !rtOK : d.tf); } catch (err) { e.state = 'error'; e.error = String(err.message || err); lastError = e.error; }
      if (d.chain) evictProgs(name, mode);
    } else e.offView = false;
    e.used = ++useClock;
    if (d.chain) e.ch = ch;
    if (!sideMode) e.side = false;   // a side chain's program that the current chain uses as well (an example loaded)
    if (e.state === 'pending') {
      // programs without the chain compile once (the 2D view's at init, PRESTART_2D); their first use does not wait
      // either: a synchronous link held the main thread 0.3-1.8 s per program on Direct3D 11 (Iris Xe), ~4 s before
      // the first frame, while the background links run in parallel (1.3 s for all seven). syncDepth (tests) and
      // syncFwd (figure and video exports) wait.
      if (heldOf(e)) { /* (tests: holdLinks) */ }
      else if (!pcExt || syncDepth > 0 || syncFwd > 0) finishLink(e);
      else if (gl.getProgramParameter(e.p, pcExt.COMPLETION_STATUS_KHR) && (!d.chain || (groupDone(e) && canFinish(e)))) { finishLink(e); if (d.chain) finishGroup(e); }
      else schedulePoll();
    }
    if (useTap && e.state === 'ready') useTap(e.name);
    return e.state === 'ready' ? e : null;
  }
  // The static programs (the ones no chain owns, as the globes': sphere, regionSC, lineSC, disc, mark) that prestart was asked for a view
  // a pane shows, by name. progStatus counts them with the current chain's programs, so the gauge is not complete before each has
  // linked (or failed); nothing else reads the set. A static program belongs to no chain, so freeChain never drops it and the set
  // is not cleared with one; a context restore clears it with the programs (the prestarts on the restored context ask again,
  // and a context without KHR_parallel_shader_compile, where prestart starts nothing, counts none, as at a load)
  const staticWanted = new Set();
  // Static programs started ahead of their first use, in the background (KHR_parallel_shader_compile): getProg links
  // a static program synchronously at its first use, so the first frame of a view paid for all of its programs. The
  // globes' (sphere, regionSC, lineSC, disc, mark) held the first frame after a switch to Sphere for 35-45 ms of main
  // thread, over 50 with the stage-0 inverse pass's start. The app calls this when a switch to Sphere is
  // coming (the pointer over a Sphere control, or the switch itself, a frame ahead of its draw): the links run in
  // parallel, and the first use reads a finished one or waits for the slowest only. offView: they are a view's no pane
  // shows (e.offView). -> the number started
  function prestart(names, offView) {
    if (!ok || lost || !pcExt) return 0;
    let n = 0;
    for (const name of names) {
      const d = DEFS[name];
      if (d && !d.chain && !offView) staticWanted.add(name);
      if (!d || d.chain || progs.has(name + '|static')) continue;
      // (finished by the poll when its link lands, or at its first use, whichever comes first)
      getProg(name, null, true, null, offView);
      n++;
    }
    return n;
  }
  // A deformation is coming (the app: the pointer on its toggle): the current chain's programs that the views draw now
  // start compiling for these map modes too, in the background, so the homotopy's first frames find them (MAP compiles
  // a mode at its first draw). Never without KHR_parallel_shader_compile (that would link synchronously here).
  // -> the number started
  // (the Landscape's edge passes are started by landHeights alone, in the map mode it draws)
  const EDGE_PROGS = ['landEdgeS', 'landEdge2'];
  // The steps view draws these in map mode 0 only, at rest and under a glide, so they are planned in no other map mode
  // (modesPlan, prestartNames): the colour plot (color, and cauchyF in the Cauchy style) and the pull-backs on the plane
  // and on the globe (pre, preS, and their formula targets' pre:<hash> and preS:<hash>), each a plane's map into the
  // colour plane or into a later one; the Landscape's heights, surface and floor, its sheets' with All sheets
  // (landSheet*), which a glide moves by its carry (landCarry*), and its probe's needle (probe, probeSheet); and the
  // carried colour of a mesh pre-mapped at rest (regionPK; regionPKZ in the Cauchy style). What a glide draws in its own
  // map mode is the meshes', lines' and carried colour's (tfRegion, tfLine, regionK*, carryG*), and the colour globe's
  // (sphereP) where the carried mesh draws a glide past the colour plane
  const MODE0_ONLY = ['color', 'cauchyF', 'pre', 'preS', 'landTF', 'land', 'floor', 'landSheetTF', 'landSheet', 'landSheetRF', 'landSheetC', 'probe', 'probeSheet', 'regionPK', 'regionPKZ'];
  const mode0Only = (name) => MODE0_ONLY.includes(name.split(':')[0]);
  // (the programs prestartModes starts, started or not: each chain program the views draw for the current chain, in
  // each of these map modes; a view's no pane shows is none of them, e.offView)
  function modesPlan(modes) {
    const out = [];
    if (sideMode || !cur.info) return out;
    for (const e of [...progs.values()]) {
      if (!e.chain || e.inv || e.side || e.offView || e.key !== cur.key || e.mode !== 0 || EDGE_PROGS.includes(e.name)) continue;
      if (mode0Only(e.name)) continue;
      for (const m of modes) {
        const mm = modeOf({ mode: m });
        if (mm) out.push({ name: e.name, mode: mm, id: progId(e.name, cur, { mode: mm }) });
      }
    }
    return out;
  }
  function prestartModes(modes) {
    if (!ok || lost || !pcExt || sideMode || !cur.info) return 0;
    let n = 0;
    for (const q of modesPlan(modes)) {
      if (progs.has(q.id)) continue;
      getProg(q.name, cur, true, { mode: q.mode });
      n++;
    }
    return n;
  }
  // (the steps view's glide: the current chain's programs by name and map mode, started in the
  // background (KHR_parallel_shader_compile) so the first glide finds them linked: the region meshes, the lines, their
  // transform feedback in modes 0 (a plane) and 1 (a step's homotopy), the colour plot and the pull-backs in mode 0)
  // (without the extension a link blocks: they are linked one at a time in idle time
  // instead, so the block lands before the first glide rather than in it)
  // the [name, mode] programs prestartNames was asked for, per chain key (progStatus counts them: a caller's list
  // is the one place a name is written); the chains before the last few are forgotten
  const wanted = new Map();
  function noteWanted(pairs) {
    let w = wanted.get(cur.key);
    if (!w) { w = new Map(); wanted.set(cur.key, w); if (wanted.size > PROG_KEEP + 2) wanted.delete(wanted.keys().next().value); }
    for (const [n, m] of pairs) w.set(n + '|' + m, [n, m]);
  }
  // (each name in each of modes, but a MODE0_ONLY name in mode 0 alone: a pair never started is never waited on either)
  function prestartNames(names, modes) {
    if (!ok || lost || sideMode || !cur.info) return 0;
    const pairs = [];
    for (const name of names) for (const m of modes) if (!(modeOf({ mode: m }) && mode0Only(name))) pairs.push([name, m]);
    noteWanted(pairs);
    if (!pcExt) {
      const todo = pairs.filter(([name]) => DEFS[name]);
      const key = cur.key, idle = typeof requestIdleCallback === 'function' ? (f) => requestIdleCallback(f, { timeout: 2000 }) : (f) => setTimeout(f, 50);
      const next = () => {
        if (!ok || lost || sideMode || cur.key !== key || !todo.length) return;
        const [name, m] = todo.shift();
        if (!progs.has(progId(name, cur, { mode: m }))) { try { getProg(name, cur, true, { mode: m }); } catch (e) { /* (a program this build has not) */ } }
        idle(next);
      };
      idle(next);
      return todo.length;
    }
    let n = 0;
    for (const [name, m] of pairs) {
      if (!DEFS[name]) continue;
      const id = progId(name, cur, { mode: m });
      if (progs.has(id)) continue;
      try { getProg(name, cur, true, { mode: m }); n++; } catch (e) { /* (a program this build has not) */ }
    }
    if (n) schedulePoll();
    return n;
  }
  // How far the current chain's programs that prestartNames was asked for have come, with those prestartModes plans
  // for the map modes `modes` (the other map modes of the programs the views draw, which the warm-up starts once
  // nothing else links), and the static programs that prestart was asked for (staticWanted): {done, total, pending, failed}. done:
  // linked (or failed: nothing more will come of it); pending: linking; a program not started
  // counts in total only. The chain's other programs still compiling are counted in total as well, so the answer is
  // complete only when nothing of the chain is left linking: its programs that a draw starts at their first use (as the
  // carried colour's region fills; while one links, no inverse program of the chain is started, invProgram) and its
  // inverse programs (the exact images'; an inverse program's askKey: the key of the chain whose draw or state query
  // asked for it last). A view's no pane shows (e.offView) is not counted
  function progStatus(modes) {
    if (!ok || lost || sideMode || !cur.info) return { done: 0, total: 0, pending: 0, failed: 0 };
    const w = wanted.get(cur.key), ids = [];
    // (no prestartNames call for this chain yet: one program not started, so the answer is not complete)
    if (!w) return { done: 0, total: 1, pending: 0, failed: 0 };
    for (const [name, m] of w.values()) if (DEFS[name]) ids.push(progId(name, cur, { mode: m }));
    for (const name of staticWanted) ids.push(name + '|static');
    const extra = [];
    for (const e of progs.values()) if (e.state === 'pending' && !e.offView && (e.inv ? e.askKey === cur.key : e.chain && !e.side && e.key === cur.key)) extra.push(e.id);
    const r = warmCount([['chain', ids], ['modes', warmIds('modes', modes)]], (id) => { const e = progs.get(id); return e && e.state; }, extra);
    // (pending: of the total, those linking; the rest of it is not started yet)
    return { done: r.done, total: r.total, pending: r.pending, failed: r.failed };
  }
  // ---- what a chain owns ----
  // A chain's GPU and CPU state is its programs (forward, and the inverse ones, owned by the chain that asked for them last:
  // askKey), its cached transform-feedback evaluations (chk), its prestart list and its version record (hist). freeChain
  // deletes all of it; the current chain and the side chains are never freed.
  function dropProg(e) {
    if (e.p) gl.deleteProgram(e.p);
    if (e.vs) gl.deleteShader(e.vs);
    if (e.fs) gl.deleteShader(e.fs);
    progs.delete(e.id);
  }
  function freeChain(key) {
    if (!key || key === cur.key) return;
    for (const e of [...progs.values()]) {
      if (e.side || (e.chain ? e.key : e.askKey) !== key) continue;
      dropProg(e);
    }
    wanted.delete(key);
    const i = hist.findIndex((h) => h.key === key);
    if (i >= 0) hist.splice(i, 1);
    for (const e of [...cacheAll.keys()]) if (e.chk === key) freeEntry(e);
  }
  // Every chain but the current one is freed at the next setChain: the user discarded them (an example or a new scene
  // replaced the chain), so none of them can be drawn again
  let discardPending = false;
  const discardChains = () => { discardPending = true; };
  // the keys of every chain that owns a program, a cached evaluation, a prestart list or a version record
  function chainKeys() {
    const keys = new Set(hist.map((h) => h.key));
    for (const k of wanted.keys()) keys.add(k);
    for (const e of progs.values()) if (!e.side && (e.chain || e.inv)) keys.add(e.chain ? e.key : e.askKey);
    for (const e of cacheAll.keys()) if (e.chk) keys.add(e.chk);
    return keys;
  }
  function dropOtherChains() {
    discardPending = false;
    for (const k of chainKeys()) freeChain(k);
  }
  // What the chains own, for the tests: the chain keys that own anything, and the counts of what they own
  function chainStats() {
    const n = { hist: hist.length, wanted: wanted.size, programs: 0, inverse: 0, cache: 0 };
    for (const e of progs.values()) if (!e.side) { if (e.chain) n.programs++; else if (e.inv) n.inverse++; }
    for (const e of cacheAll.keys()) if (e.chk) n.cache++;
    const keys = chainKeys();
    if (cur.info) keys.add(cur.key);
    return Object.assign(n, { keys: [...keys].sort(), cacheBytes });
  }
  // the Landscape's programs for the current chain (its heights and surface, mode 0, and the normals'
  // static one), started in the background ahead of a switch to Landscape, as prestartModes does for a deformation:
  // a view's no pane shows until a draw asks for them (e.offView). -> the number started
  function prestartLand() {
    if (!ok || lost || !pcExt || sideMode || !cur.info || !landWarmOk()) return 0;
    let n = prestart(LAND_STATIC, true);
    for (const name of LAND_CHAIN) {
      if (progs.has(progId(name, cur, { mode: 0 }))) continue;
      getProg(name, cur, true, { mode: 0 }, true);
      n++;
    }
    return n;
  }
  // the static programs of the 2D views' first frame (the grid, cached fills and curves, identity fills and curves),
  // started at init and after a context restore: that frame needs them anyway, and their links overlap the app's
  // start-up instead of each other. And the colour plot's stand-in (colorStandIn), which a first chain's coloured plane
  // draws while that chain's own programs link: started first, it is linked well before them
  const PRESTART_2D = ['grid', 'regionC', 'region0', 'lineC', 'line0', 'mark', 'colorStandIn'];
  // the lists of the app's background warm-up (the globes' static programs, the Landscape's static ones and its chain
  // programs in mode 0): what prestart and prestartLand start, and what warmStatus counts
  const GLOBE_PROGS = ['sphere', 'sphereStandIn', 'regionSC', 'lineSC', 'disc', 'mark'];
  const LAND_STATIC = ['landNrm', 'landS', 'floorS', 'landCarryNrm', 'landCarryS', 'landCarryZ', 'landCullTiles', 'landCullFlags'];
  const LAND_CHAIN = ['landTF', 'land'];
  // The ids of the programs of one warm-up group ('2d', 'modes' for these map modes, 'globe', 'land'), whether or not
  // they have started: the lists above and the current chain's, so the total is known before the work is
  function warmIds(group, modes) {
    if (group === '2d') return PRESTART_2D.map((n) => n + '|static');
    if (group === 'globe') return GLOBE_PROGS.map((n) => n + '|static');
    // (the Landscape's warm-up waits for its first draw where links are slow, landWarmOk: until then none of it is to come)
    if (group === 'land' && !landWarmOk()) return [];
    if (!ok || lost || !pcExt || sideMode || !cur.info) return group === 'land' ? LAND_STATIC.map((n) => n + '|static') : [];
    if (group === 'modes') return modesPlan(modes || []).map((q) => q.id);
    if (group === 'land') return LAND_STATIC.map((n) => n + '|static').concat(LAND_CHAIN.map((n) => progId(n, cur, { mode: 0 })));
    return [];
  }
  // How far the programs have come: {done, total, pending, failed, groups}. The ids of each group count once each (a program in
  // two groups counts in the first); done: linked (or failed: nothing more will come of it); failed: of the done, those that
  // failed to compile. Programs outside the
  // lists that are compiling now (the exact images' inverse program, the chain's first-frame programs) are counted in
  // total and pending, not in done, so the bar is full only when nothing is left. stateOf(id) is 'pending', 'ready',
  // 'error' or undefined (not started); it reads the programs' own state, which the poll keeps current from
  // COMPLETION_STATUS_KHR: a pending program is never asked for its link status here
  function warmCount(groups, stateOf, extraPending) {
    const seen = new Set(), out = { done: 0, total: 0, pending: 0, failed: 0, groups: {} };
    for (const [g, ids] of groups) {
      const r = { done: 0, total: 0 };
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id); r.total++;
        const st = stateOf(id);
        if (st === 'ready' || st === 'error') r.done++; else if (st === 'pending') out.pending++;
        if (st === 'error') out.failed++;
      }
      out.groups[g] = r; out.done += r.done; out.total += r.total;
    }
    for (const id of extraPending || []) if (!seen.has(id)) { seen.add(id); out.total++; out.pending++; }
    return out;
  }
  // (known: the chain's own programs are listed: before its first frame only the static lists are, and the total is
  // still to grow)
  function warmStatus(modes) {
    if (!ok || lost || !pcExt) return { done: 0, total: 0, pending: 0, groups: {}, known: true };
    const groups = ['2d', 'modes', 'globe', 'land'].map((g) => [g, warmIds(g, modes)]);
    const extra = [];
    for (const e of progs.values()) if (e.state === 'pending' && !e.side) extra.push(e.id);
    const r = warmCount(groups, (id) => { const e = progs.get(id); return e && e.state; }, extra);
    r.known = groups[1][1].length > 0;
    return r;
  }
  // The bar's rule, one step (a pure function of the counts and the clock, so it can be tested without a page):
  // s: the state it returned last (null at the start), st: {done, total, unknown}, now: ms, o: {delay, hold}.
  // -> {t0, frac, visible, indet, doneAt, working}. The bar shows only when work is still pending `delay` ms after it began (a
  // warm program cache lands everything before that, and nothing flickers), never goes back (the total may grow as the
  // chain's programs are listed: the fraction holds until the work catches up), is indeterminate while the total is
  // unknown, and hides `hold` ms after the work is done. A later piece of work starts a new round.
  function warmBarStep(s, st, now, o) {
    const delay = o && o.delay != null ? o.delay : 300, hold = o && o.hold != null ? o.hold : 400;
    s = s ? Object.assign({}, s) : { t0: now, frac: 0, visible: false, indet: false, doneAt: -1, working: false };
    const work = st.total > st.done || !!st.unknown;
    if (st.total > 0) s.frac = Math.max(s.frac, Math.min(1, st.done / st.total));
    s.indet = !!st.unknown && work;
    if (work) {
      if (!s.working) { s.working = true; s.t0 = now; }   // (when this piece of work began)
      s.doneAt = -1;
      if (!s.visible && now - s.t0 >= delay) s.visible = true;
    } else {
      s.working = false;
      if (s.visible) {
        if (s.doneAt < 0) s.doneAt = now;
        s.frac = 1;
        if (now - s.doneAt >= hold) { s.visible = false; s.frac = 0; s.doneAt = -1; }
      } else s.frac = 0;
    }
    return s;
  }
  // A chain program whose background compile has landed is taken into use at most one per FRESH_MS while an earlier
  // version stands in (always for side chains): ANGLE completes a program's Metal side when it is first drawn, and
  // several of those in one frame held the GPU process, and so every frame on the page, for 100-250 ms (spec 8.7).
  const FRESH_MS = 48;
  let freshT = -1e9;
  // A surface's chain programs are taken into use together, in one frame: ANGLE completes each one's Metal side at its
  // first draw, and a formula's first Landscape drew its heights' program a frame or more before its surface's, which
  // held the GPU process twice (a second stall of 0.85 to 1.1 s under load; the base, one stall).
  // A member finishes only when every member of its group has compiled; the group counts as one for FRESH_MS
  // (a group is one chain version in one map mode: a draw takes all three with the same map). A member started for
  // e is a view's no pane shows when e is (e.offView)
  const GROUPS = [['landTF', 'land', 'floor'], ['landSheetTF', 'landSheet', 'floor']];
  // (the floor goes with the surface it is drawn under: All sheets' when their programs were asked for: through the
  // principal group it started the principal programs alongside the sheets', a second family compiling at a cold open)
  const groupOf = (e) => (e.name === 'floor' ? (progs.has(progId('landSheet', e.ch, { mode: e.mode })) ? GROUPS[1] : GROUPS[0]) : GROUPS.find((g) => g.includes(e.name)) || null);
  function groupDone(e) {
    const g = groupOf(e);
    if (!g || !pcExt) return true;
    for (const n of g) {
      if (n === e.name) continue;
      const q = progs.get(progId(n, e.ch, { mode: e.mode }));
      if (!q) { getProg(n, e.ch, true, { mode: e.mode }, e.offView); return false; }
      if (q.state === 'pending' && !gl.getProgramParameter(q.p, pcExt.COMPLETION_STATUS_KHR)) return false;
    }
    return true;
  }
  function finishGroup(e) {
    const g = groupOf(e);
    if (!g) return;
    for (const n of g) { const q = progs.get(progId(n, e.ch, { mode: e.mode })); if (q && q !== e && q.state === 'pending') finishLink(q); }
  }
  function canFinish(e) {
    const now = performance.now();
    if (now - freshT < FRESH_MS && (e.side || hist.some((h) => { const q = progs.get(progId(e.name, h, { mode: e.mode })); return q && q.state === 'ready'; }))) return false;
    freshT = now;
    return true;
  }
  // side chains keep their own programs (SIDE_KEEP per program name) and never evict the current chain's history
  const SIDE_KEEP = 12;
  function evictProgs(name, mode) {
    const list = [...progs.values()].filter((e) => e.name === name && e.mode === mode && e.chain && e.key !== cur.key && e.side === sideMode && !(sideMode && side && e.key === side.cur.key));
    list.sort((a, b) => a.used - b.used);
    for (let i = 0; i < list.length - ((sideMode ? SIDE_KEEP : PROG_KEEP) - 1); i++) {
      const e = list[i];
      dropProg(e);
    }
  }
  function schedulePoll() { if (!pollT) pollT = setTimeout(pollCompiles, 16); }
  function pollCompiles() {
    pollT = 0;
    if (!gl || lost) return;
    let main = false, sided = false, waiting = false;
    for (const e of progs.values()) {
      if (e.state !== 'pending' || heldOf(e)) continue;
      if (gl.getProgramParameter(e.p, pcExt.COMPLETION_STATUS_KHR) && (e.inv || !e.chain || (groupDone(e) && canFinish(e)))) { (e.inv ? finishInv : finishLink)(e); if (e.chain) finishGroup(e); if (e.side) sided = true; else if (!e.offView) main = true; } else if (e.state === 'pending') waiting = true;
    }
    if (waiting) schedulePoll();
    // which draws can now redraw: main (the current chain and its history), side (side chains); a view's no pane
    // shows (e.offView), none
    if ((main || sided) && api.onReady) api.onReady({ main, side: sided });
  }
  // How long the current chain's draws of programs `names` (by default its area draws: region, or tfRegion for the
  // cached path; the deformation's start for a mode still compiling) have had nothing to draw: their own programs still
  // linking and no earlier chain version ready to stand in. 0 as soon as a draw would find a program (one ready, or a
  // link complete, so the frame that leaves the app's stand-in draws the GPU picture: no blank frame between), when
  // none was asked for yet, or after a failed compile (reported, never covered up). The same program table as
  // pendingLinks and pending().
  const AREA_PROGS = ['region', 'tfRegion'];
  function drawable(e) {
    if (!e) return false;
    if (e.state === 'ready') return true;
    if (e.state !== 'pending' || heldOf(e)) return false;
    return !pcExt || syncDepth > 0 || syncFwd > 0 || (gl.getProgramParameter(e.p, pcExt.COMPLETION_STATUS_KHR) && (!e.chain || groupDone(e)));
  }
  function bareMs(map, names = AREA_PROGS) {
    if (!ok || lost || sideMode || !cur.info) return 0;
    const maps = modeOf(map) ? [map, startOf(map)] : [map];
    const own = maps.flatMap((m) => names.map((n) => progs.get(progId(n, cur, m)))).filter(Boolean);
    if (!own.length || own.some((e) => e.state === 'error' || drawable(e))) return 0;
    for (const h of hist) for (const n of names) { const q = progs.get(progId(n, h, map)); if (q && q.state === 'ready') return 0; }
    return performance.now() - Math.min(...own.map((e) => e.born || performance.now()));
  }
  // (tests) holdLinks(true): the current chain's forward programs stay linking (COMPLETION_STATUS held false, and no
  // synchronous link) until holdLinks(false), on any back end: SwiftShader and lavapipe link synchronously. ?glhold
  // starts with it on (a cold load: no earlier version of the chain). holdLinks(true, names): those programs alone
  let held = (() => { try { return new URLSearchParams(location.search).has('glhold'); } catch (err) { return false; } })();
  let heldNames = null;
  // (tests) holdInverse(true): the inverse programs (the exact images', the regions' mask's) started from now on stay linking
  // until holdInverse(false), on any back end; holdInverse(true, only): those whose id `only` (a function) accepts
  let invHeld = null;
  function heldOf(e) { return (held && e.chain && !e.side && !e.inv && (!heldNames || heldNames.has(e.name))) || (!!invHeld && !!e.inv && invHeld(e.id)); }
  function holdInverse(on, only) {
    invHeld = on ? (typeof only === 'function' ? only : () => true) : null;
    if (invHeld) return;
    // (released: the programs finish as they would have, linked at once where links are synchronous, polled where they run in the background)
    if (pcExt) schedulePoll();
    else for (const e of [...progs.values()]) if (e.state === 'pending' && e.inv) finishInv(e);
    if (api.onReady) api.onReady({ main: true, side: false });
  }
  // Links are slow on this renderer: ANGLE's Direct3D 11 back end runs FXC at link time (on WARP 0.2-0.5 s for a
  // program of 13-27 KB, on an Iris Xe 2.5-5x that), so a program linked for nothing holds back the ones the next frame
  // needs. There the app starts the programs it links ahead of their use (the steps view's prestart, the warm-up's
  // groups) once a typed edit is committed, not at each pause in the typing (typingHold, in the app), and the
  // Landscape's warm-up (prestartLand) only once a Landscape has been drawn (landWarmOk). Elsewhere nothing changes. (A
  // measured link time is not the test: links that land seconds late, as Metal's do, are no sign of FXC's cost per link.)
  // ?slowlinks forces it on and ?slowlinks=0 off from the page's start; forceSlowLinks(true | false | null) at any time
  // (null: the renderer decides again)
  let slowForce = (() => { try { const q = new URLSearchParams(location.search).get('slowlinks'); return q === null ? null : q !== '0'; } catch (err) { return null; } })();
  let slowRenderer = null, landDrawn = false;
  function slowLinks() {
    if (slowForce !== null) return slowForce;
    if (slowRenderer === null && gl && !lost) {
      let r = '';
      try {
        // (Chrome masks RENDERER as "WebKit WebGL" and gives ANGLE's string through the debug extension, asked only then:
        // Firefox's RENDERER is already unmasked, and Firefox warns that the extension is deprecated)
        r = String(gl.getParameter(gl.RENDERER) || '');
        if (/^WebKit WebGL$/i.test(r.trim())) { const x = gl.getExtension('WEBGL_debug_renderer_info'); if (x) r = String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL) || ''); }
      } catch (err) { r = ''; }
      slowRenderer = /Direct3D ?11|D3D11/i.test(r);
    }
    return !!slowRenderer;
  }
  function forceSlowLinks(on) { slowForce = on == null ? null : !!on; return slowLinks(); }
  // the Landscape's warm-up may start: links are not slow here, or a Landscape has been drawn (drawLandscape, not a
  // side chain's), so the user opens that view
  const landWarmOk = () => landDrawn || !slowLinks();
  // (tests) the names of the programs started for the current chain (of any map mode), each once
  function chainProgs() {
    const out = new Set();
    for (const e of progs.values()) if (e.chain && e.key === cur.key) out.add(e.name);
    return [...out];
  }
  // (tests) failLinks(true): the current chain's forward programs started from now on fail to compile, as a source with an
  // error does (the build's own path runs: the program's state 'error', its log, the pane's message), until failLinks(false).
  // ?glfail starts with it on. failLinks(true, names): those programs alone
  let failForced = (() => { try { return new URLSearchParams(location.search).has('glfail'); } catch (err) { return false; } })();
  let failNames = null;
  function failedOf(e) { return failForced && e.chain && !e.side && !e.inv && (!failNames || failNames.has(e.name)); }
  function failLinks(on, names) { failForced = !!on; failNames = failForced && names ? new Set(names) : null; }
  function holdLinks(on, names) {
    held = !!on;
    heldNames = held && names ? new Set(names) : null;
    if (held && !heldNames) return;
    // (released, or held to names alone: the programs no longer held finish as they would have, linked at once where
    // links are synchronous (no parallel compile), polled where they run in the background; a program no frame asks for
    // again would stay pending)
    if (pcExt) schedulePoll();
    else for (const e of [...progs.values()]) if (e.state === 'pending' && e.chain && !e.side && !e.inv && !heldOf(e)) finishLink(e);
    if (api.onReady) api.onReady({ main: true, side: false });
  }
  // The program `name` for the current chain. While it compiles in the background, the newest earlier chain version
  // whose program is ready draws instead (use() maps the map spec onto that version), so a frame never waits for a
  // compile; null when nothing can draw: frameErr says why for a failed compile, framePending for one in flight.
  // map: the draw's map (the one passed to use()), which picks the program of its mode
  // exact: the current chain's own program or null, never an earlier chain version's (a program of another chain reads
  // the map's indices as its own steps and paints another picture)
  function program(name, map, exact) {
    if (chainRefused && !sideMode) { frameErr = friendly(chainRefused); return null; }
    const P = getProg(name, cur, true, map);
    if (P) return P;
    const e = progs.get(progId(name, cur, map));
    if (e && e.state === 'error') { frameErr = friendly(e.error); return null; }
    if (!DEFS[name].chain) { if (e && e.state === 'pending') { framePending = true; standIn(e.id); } return null; }
    if (!cur.info) return null;
    framePending = true;
    if (e && e.state === 'pending') standIn(e.id);
    if (exact || sideMode) return null;   // a side chain draws only with its own programs
    for (const h of hist) { const Q = getProg(name, h, false, map); if (Q) return Q; }
    return modeOf(map) ? getProg(name, cur, false, startOf(map)) : null;
  }
  // program's stand-ins without its own compile: the program `name` for the current chain when it is linked, else the
  // newest earlier chain version's that is, as program() draws while its own compiles; null when none is (nothing is
  // started); exact: the current chain's own program or null, as program()'s
  function programLinked(name, map, exact) {
    const P = getProg(name, cur, false, map);
    if (P || exact || !DEFS[name].chain || !cur.info || sideMode) return P;
    for (const h of hist) { const Q = getProg(name, h, false, map); if (Q) return Q; }
    return modeOf(map) ? getProg(name, cur, false, startOf(map)) : null;
  }
  // the program `name` for the current chain is compiling (not failed, not linked)
  function programPending(name, map) {
    const e = progs.get(progId(name, cur, map));
    return !!e && e.state === 'pending';
  }
  // a deformation's start through the plain chain (mode 0), as mapFor shows a homotopy or morph through a changed step:
  // what draws while the program of the deformation's own mode compiles (its first frames: MAP compiles a mode only
  // when a draw needs it)
  function startOf(m) {
    const mode = modeOf(m);
    if (mode === 1) return { mode: 0, a: m.base || 0, b: (m.hi || 0) - 1 };
    if (mode === 2 || mode === 3) return { mode: 0, a: m.base || 0, b: m.a || 0 };
    return m;
  }
  // the map program P draws for the draw's map: mapFor's translation to P's chain version, and the deformation's start
  // when P is a plain program standing in for a mode still compiling
  function mapIn(P, map) {
    const m = mapFor(map, P.ch);
    return P.mode === modeOf(m) ? m : startOf(m);
  }
  // a map spec of the current chain, applied to an earlier version ch: steps before the first structural change are
  // shared; a homotopy or morph through a changed step shows its start
  function mapFor(map, ch) {
    if (!map || !ch || ch === cur) return map;
    const a = ch.sigs, b = cur.sigs;
    let p = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    const mode = map.mode || 0;
    // (a changed step inside the post: the start of the bracketed part, from the source plane)
    if ((mode === 1 || mode === 3) && (map.post || 0) >= p + 1) { const lo = mode === 1 ? (map.hi || 0) - 1 : (map.a || 0); return { mode: 0, a: map.base || 0, b: Math.min(lo, p) }; }
    if (mode === 1 && (map.hi || 0) > p) return { mode: 0, a: map.base || 0, b: (map.hi || 0) - 1 };
    if ((mode === 2 || mode === 3) && (map.b || 0) > p) return { mode: 0, a: map.base || 0, b: map.a || 0 };
    return map;
  }
  const LIVE = (sig) => sig !== 'off' && sig !== 'err' && sig !== 'unsupported';
  // the steps map m applies, [lo, hi] (1-based; none when lo > hi)
  function stepsOf(map) {
    const m = map || {}, mode = m.mode || 0;
    return [mode === 0 ? (m.a || 0) + 1 : (m.base || 0) + 1, Math.max(mode === 1 ? (m.hi || 0) : (m.b || 0), mode === 1 || mode === 3 ? (m.post || 0) : 0)];
  }
  // the most terms past the GPU's budget that a finite sum takes in the steps map m applies, in chain version ch (its
  // GLChain stepTerms; 0: none): what the draw adds to frameOver
  function overIn(ch, m) {
    const t = ch && ch.info && ch.info.stepTerms;
    if (!t) return 0;
    const [lo, hi] = stepsOf(m);
    let n = 0;
    for (let k = Math.max(1, lo); k <= Math.min(hi, t.length); k++) n = Math.max(n, t[k - 1]);
    return n;
  }
  // true when no step that the map applies acts on the GPU (the chain skips the others): drawn without the chain
  function isIdent(map) {
    if (!cur.info) return true;
    const [lo, hi] = stepsOf(map);
    for (let k = Math.max(1, lo); k <= Math.min(hi, cur.sigs.length); k++) if (LIVE(cur.sigs[k - 1])) return false;
    return true;
  }
  // uniform helpers (missing uniforms are optimised away: location null is a no-op)
  // A program keeps its uniforms, so a scalar set to the value it holds is skipped (each a call through the browser's
  // command buffer). The values held are kept per link, under the program's table of locations: a program linked again has
  // none. No other call sets a uniform that these helpers set.
  const UHELD = new WeakMap();
  // -> true: program P holds the k components a, b, c, d of its uniform n already; else they are kept as held, and false
  function uHeld(P, n, k, a, b, c, d) {
    let m = UHELD.get(P.loc);
    if (!m) UHELD.set(P.loc, m = Object.create(null));
    let h = m[n];
    if (h && Object.is(h[0], +a) && (k < 2 || Object.is(h[1], +b)) && (k < 3 || Object.is(h[2], +c)) && (k < 4 || Object.is(h[3], +d))) return true;
    if (!h) h = m[n] = new Float64Array(4);
    h[0] = a; h[1] = b; h[2] = c; h[3] = d;
    return false;
  }
  const L_ = (P, n) => P.loc[n] ?? null;
  const u1f = (P, n, v) => { const l = L_(P, n); if (l && !uHeld(P, n, 1, v)) gl.uniform1f(l, v); };
  const u1i = (P, n, v) => { const l = L_(P, n); if (l && !uHeld(P, n, 1, v)) gl.uniform1i(l, v); };
  const u1iv = (P, n, v) => { const l = L_(P, n); if (l) gl.uniform1iv(l, v); };
  const u1fv = (P, n, v) => { const l = L_(P, n); if (l) gl.uniform1fv(l, v); };
  const u2f = (P, n, a, b) => { const l = L_(P, n); if (l && !uHeld(P, n, 2, a, b)) gl.uniform2f(l, a, b); };
  const u3 = (P, n, v) => { const l = L_(P, n); if (l && !uHeld(P, n, 3, v[0], v[1], v[2])) gl.uniform3f(l, v[0], v[1], v[2]); };
  const u4f = (P, n, a, b, c, d) => { const l = L_(P, n); if (l && !uHeld(P, n, 4, a, b, c, d)) gl.uniform4f(l, a, b, c, d); };
  const u2i = (P, n, a, b) => { const l = L_(P, n); if (l && !uHeld(P, n, 2, a, b)) gl.uniform2i(l, a, b); };
  const uM4 = (P, n, m) => gl.uniformMatrix4fv(L_(P, n), false, m);
  function use(P, map) {
    gl.useProgram(P.p);
    // TEST-HOOK (dropped from the published page by build.py)
    // (walls tests) api._lwLog = []: [name, time] of each program's first use, for the cold-open timing
    try { if (api._lwLog && !P.used1) api._lwLog.push([P.name || '', performance.now()]); } catch (e) { /* api is not built yet */ }
    // TEST-HOOK
    P.used1 = true;
    if (P.chain) {
      if (P.loc.uChain) gl.uniform4fv(P.loc.uChain, P.ch.data);
      const m = mapIn(P, map) || {};
      frameOver = Math.max(frameOver, overIn(P.ch, m));
      u1i(P, 'uMode', m.mode || 0); u1i(P, 'uA', m.a || 0); u1i(P, 'uB', m.b || 0); u1i(P, 'uHi', m.hi || 0); u1f(P, 'uT', m.t || 0); u1i(P, 'uBase', m.base || 0); u1i(P, 'uPost', m.post || 0);
      if (P.loc.uStepT) gl.uniform2fv(P.loc.uStepT, stepTData(m.stepT, Math.max(1, P.ch.sigs.length)));
    }
    bindLut(P);
  }
  // mode 3's uStepT for steps 1..n (gl/01 STEP_T): stepT[k] = [a, b] where the map spec gives one, else (1, 0); one
  // buffer a size, filled for each draw (a frame allocates nothing)
  const stepTBufs = new Map();
  function stepTData(stepT, n) {
    let d = stepTBufs.get(n);
    if (!d) { d = new Float32Array(2 * (n + 1)); stepTBufs.set(n, d); }
    for (let k = 0; k <= n; k++) { const m = stepT && stepT[k]; d[2 * k] = m ? m[0] : 1; d[2 * k + 1] = m ? m[1] : 0; }
    return d;
  }
  // a float64 value as a float32 pair (hi + lo)
  const hi32 = Math.fround;
  // origin uniforms of a resource: O as hi/lo
  function originUniforms(P, org) {
    const ox = org ? org[0] : 0, oy = org ? org[1] : 0;
    u2f(P, 'uOrgHi', hi32(ox), hi32(oy)); u2f(P, 'uOrgLo', ox - hi32(ox), oy - hi32(oy));
  }
  const mapKeyOf = (m) => (m ? `${m.mode || 0},${m.a || 0},${m.b || 0},${m.hi || 0},${m.t || 0},${m.base || 0},${m.post || 0}` : '0');

  // ---------------- phase LUT: 256 x 32 RGBA8, oklch(L, min(0.13, 0.97 Cmax(L, h)), h), h = 29 deg + arg ----------------
  const LUT_W = 256, LUT_H = 32;
  let lutData = null, lutTex = null;
  function oklabLin(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  const enc1 = (x) => { x = clamp(x, 0, 1); return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; };
  const inGamut = (c) => c[0] >= -1e-7 && c[1] >= -1e-7 && c[2] >= -1e-7 && c[0] <= 1 + 1e-7 && c[1] <= 1 + 1e-7 && c[2] <= 1 + 1e-7;
  function cmax(L, h) {
    const ca = Math.cos(h), sa = Math.sin(h);
    let lo = 0, hi = 0.37;
    for (let i = 0; i < 24; i++) { const m = 0.5 * (lo + hi); if (inGamut(oklabLin(L, m * ca, m * sa))) lo = m; else hi = m; }
    return lo;
  }
  function lutBytes() {
    if (lutData) return lutData;
    const d = new Uint8Array(LUT_W * LUT_H * 4);
    const h0 = 29 * Math.PI / 180;
    for (let j = 0; j < LUT_H; j++) {
      const L = 0.05 + 0.93 * j / (LUT_H - 1);
      for (let i = 0; i < LUT_W; i++) {
        const h = h0 + 2 * Math.PI * (i + 0.5) / LUT_W;
        const C = Math.min(0.13, 0.97 * cmax(L, h));
        const c = oklabLin(L, C * Math.cos(h), C * Math.sin(h));
        const o = 4 * (j * LUT_W + i);
        d[o] = Math.round(enc1(c[0]) * 255); d[o + 1] = Math.round(enc1(c[1]) * 255); d[o + 2] = Math.round(enc1(c[2]) * 255); d[o + 3] = 255;
      }
    }
    return (lutData = d);
  }
  function lut() {
    if (lutTex) return lutTex;
    lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LUT_W, LUT_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutBytes());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return lutTex;
  }
  // the colour of a pre-mapped mesh's far leaves (PRE_VS's uFarRGB): a grey of colour c's Rec. 709 luma (of its
  // encoded channels; setFarRGB; readTheme gives the theme's well), no hue at all, so nothing reads it as a colour of the
  // plane
  let farRGB = [237 / 255, 237 / 255, 237 / 255];
  const setFarRGB = (c) => { const q = col3(c, farRGB), y = 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; farRGB = [y, y, y]; };
  // ---------------- Phase colors (issue 8): the chosen palette, an Arb one baked in its own texture (unit 14) ----------------
  let palId = 0, palData = null, palTex = null, palUp = false;
  // id: one of Palette.LIST's; true when the choice changed
  function setPalette(id) {
    const i = Palette.indexOf(id);
    if (i === palId) return false;
    // (the bake, about 0.1 s of the CPU and 5.2 MB of texture, is paid when an Arb palette is chosen: never for the wheel, never per frame)
    palId = i; palData = i ? Palette.bakeLevels(id) : null; palUp = false;
    return true;
  }
  const palette = () => Palette.LIST[palId][0];
  // bind the LUT (unit 0) and the palette's texels (unit 14), and set the program's uPal
  function bindLut(P) {
    if (P.loc.uLut) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lut()); }
    u1i(P, 'uPal', palId);
    if (P.loc.uPalT && palData) {
      gl.activeTexture(gl.TEXTURE14);
      if (!palTex) {
        palTex = gl.createTexture(); palUp = false;
        gl.bindTexture(gl.TEXTURE_3D, palTex);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
      } else gl.bindTexture(gl.TEXTURE_3D, palTex);
      if (!palUp) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        // TEST-HOOK (dropped from the published page by build.py)
        // (a test's reference: every level the texels themselves, a point-sampled palette: set GLR._palPoint, then choose the palette again)
        try { if (api._palPoint) { const n = Palette.W * Palette.H * 4; for (let l = 1; l < Palette.LEVELS; l++) palData.copyWithin(l * n, 0, n); } } catch (e) { /* api is not built yet */ }
        // TEST-HOOK
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, Palette.W, Palette.H, Palette.LEVELS, 0, gl.RGBA, gl.UNSIGNED_BYTE, palData);
        palUp = true;
      }
    }
  }
  // JS mirrors of the shaders' arbc and pwheel (the same texels, bilinear), for legends, keys and readouts: the
  // palette's color of w at a style's neutral lightness (lr = ln|w|; the wheel does not read it), and pwheel(arg, L,
  // ref): sRGB floats
  function paletteRGB(arg, lr) { return palId ? Palette.sample(palData, arg, lr) : phaseRGB(arg, 0.75); }
  function palRGB(arg, L, ref, lr) { return palId ? Palette.shade(Palette.sample(palData, arg, lr), L, ref) : phaseRGB(arg, L); }
  // JS mirror of wheel(arg, L) (same texels, bilinear), for legends and readout swatches: sRGB floats
  function phaseRGB(arg, L) {
    const d = lutBytes();
    const u = (((arg / (2 * Math.PI)) % 1) + 1) % 1 * LUT_W - 0.5;
    const v = clamp((L - 0.05) / 0.93, 0, 1) * (LUT_H - 1);
    const i0 = Math.floor(u), fu = u - i0, j0 = Math.min(LUT_H - 2, Math.floor(v)), fv = v - j0;
    const at = (i, j, k) => d[4 * (j * LUT_W + ((i % LUT_W) + LUT_W) % LUT_W) + k] / 255;
    const out = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const a = at(i0, j0, k) * (1 - fu) + at(i0 + 1, j0, k) * fu, b = at(i0, j0 + 1, k) * (1 - fu) + at(i0 + 1, j0 + 1, k) * fu;
      out[k] = a * (1 - fv) + b * fv;
    }
    return out;
  }

  // ---------------- geometry templates ----------------
  const tplCache = new Map();
  function makeBuf(data, usage) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW);
    return buf;
  }
  // Region template for L: lattice points (i, j), i + j <= L, then the L^2 sub-triangle centroids.
  // Draw records: 3 corners (bary), corner k, 0 (aTpl1.w, unread), then the template point indices of the corners and
  // centroid.
  function regionTemplate(L) {
    const key = 'r' + L;
    if (tplCache.has(key)) return tplCache.get(key);
    const idx = new Map();
    const pts = [];
    for (let i = 0; i <= L; i++) for (let j = 0; i + j <= L; j++) { idx.set(i * (L + 1) + j, pts.length / 2); pts.push(i / L, j / L); }
    const V = pts.length / 2;
    const tris = [];
    for (let i = 0; i < L; i++) for (let j = 0; i + j < L; j++) {
      tris.push([[i, j], [i + 1, j], [i, j + 1]]);
      if (i + j < L - 1) tris.push([[i + 1, j], [i + 1, j + 1], [i, j + 1]]);
    }
    const data = [];
    tris.forEach((t, ti) => {
      const id = t.map(([i, j]) => idx.get(i * (L + 1) + j));
      const b = t.map(([i, j]) => [i / L, j / L]);
      pts.push((b[0][0] + b[1][0] + b[2][0]) / 3, (b[0][1] + b[1][1] + b[2][1]) / 3);
      for (let k = 0; k < 3; k++) data.push(b[0][0], b[0][1], b[1][0], b[1][1], b[2][0], b[2][1], k, 0, id[0], id[1], id[2], V + ti);
    });
    const t = { buf: makeBuf(new Float32Array(data)), count: data.length / 12, P: pts.length / 2, ptsData: new Float32Array(pts), pts: makeBuf(new Float32Array(pts)) };
    // (for the fill's point pass, FILL_PTS_VS: each sub-triangle's three corners (uSub), and their places in the map
    // cache with its centroid's (uSubI))
    t.subs = new Float32Array(tris.flatMap((tr) => tr.flatMap(([i, j]) => [i / L, j / L])));
    t.subI = new Float32Array(tris.flatMap((tr, ti) => tr.map(([i, j]) => idx.get(i * (L + 1) + j)).concat([V + ti])));
    tplCache.set(key, t);
    return t;
  }

  // ---------------- resources ----------------
  // Region mesh: instances = Float32Array [ax,ay,bx,by,cx,cy] per triangle, relative to instances.origin (or
  // origin, float64 [x, y]; default 0)
  let skipIds = 0;
  function createMesh(instances, origin) {
    const buf = makeBuf(instances);
    const n = instances.length / 6;
    const org = origin || instances.origin || [0, 0];
    const res = { kind: 'mesh', buf, n, org: [org[0], org[1]], vaos: new Map(), skips: [], tf: null, inst: instances };
    res.skip0 = createSkip(res);
    live.add(res);
    return res;
  }
  // Per-triangle skip flags (1 = do not draw); a mesh can have several, one per view that refines it.
  function createSkip(res, flags) {
    const f = flags || new Float32Array(res.n), buf = makeBuf(f, gl.DYNAMIC_DRAW);
    const sk = { buf, id: ++skipIds, flags: f, ver: 0 };
    res.skips.push(sk);
    return sk;
  }
  function setSkip(skip, flags) {
    gl.bindBuffer(gl.ARRAY_BUFFER, skip.buf);
    gl.bufferData(gl.ARRAY_BUFFER, flags, gl.DYNAMIC_DRAW); skip.flags = flags; skip.ver++;
  }
  function attrib(loc, size, stride, off, div) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
    gl.vertexAttribDivisor(loc, div);
  }
  function meshVAO(res, L, skip) {
    skip = skip || res.skip0;
    const key = 'd' + L + '|' + skip.id;
    let v = res.vaos.get(key);
    if (v) return v;
    const tpl = regionTemplate(L);
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, tpl.buf);
    attrib(0, 4, 48, 0, 0); attrib(1, 4, 48, 16, 0); attrib(6, 4, 48, 32, 0);
    instanceAttribs(res, skip);
    gl.bindVertexArray(null);
    res.vaos.set(key, v);
    return v;
  }
  // a mesh's per-instance attributes in the bound VAO: its base triangle (aAB, aC) and skip flag (aSkip)
  function instanceAttribs(res, skip) {
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buf);
    attrib(2, 4, 24, 0, 1); attrib(3, 2, 24, 16, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, skip.buf);
    attrib(4, 1, 4, 0, 1);
  }
  function meshTFVAO(res, L) {
    const key = 't' + L;
    let v = res.vaos.get(key);
    if (v) return v;
    const tpl = regionTemplate(L);
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, tpl.pts);
    attrib(0, 2, 8, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buf);
    attrib(2, 4, 24, 0, 1); attrib(3, 2, 24, 16, 1);
    gl.bindVertexArray(null);
    res.vaos.set(key, v);
    return v;
  }
  // Lines: list of Float64Array/arrays of source points (x0,y0,x1,y1,...); consecutive points become segments.
  // Per segment: P0.xy, P1.xy, the instance offsets of the previous and next segment of the same polyline
  // (0 = none; a closed polyline wraps), then the previous segment's start and the next segment's end: the draw
  // uses them to mitre the joins between pieces. Points are stored relative to origin (float64 [x, y]; default:
  // the centre of the points' bounding box).
  const LSTRIDE = 10;
  function createLines(polys, origin) {
    let n = 0;
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    for (const p of polys) {
      n += Math.max(0, p.length / 2 - 1);
      if (!origin) for (let i = 0; i + 1 < p.length; i += 2) if (Number.isFinite(p[i]) && Number.isFinite(p[i + 1])) { bx0 = Math.min(bx0, p[i]); bx1 = Math.max(bx1, p[i]); by0 = Math.min(by0, p[i + 1]); by1 = Math.max(by1, p[i + 1]); }
    }
    const org = origin || (bx1 >= bx0 ? [(bx0 + bx1) / 2, (by0 + by1) / 2] : [0, 0]);
    const ox = org[0], oy = org[1];
    const data = new Float32Array(n * LSTRIDE);
    let o = 0;
    for (const p of polys) {
      const m = Math.max(0, p.length / 2 - 1);
      if (!m) continue;
      const L = p.length;
      const closed = m > 1 && Math.abs(p[0] - p[L - 2]) <= 1e-12 * (1 + Math.abs(p[0])) && Math.abs(p[1] - p[L - 1]) <= 1e-12 * (1 + Math.abs(p[1]));
      for (let j = 0, i = 0; j < m; j++, i += 2) {
        const hp = j > 0 || closed, hn = j < m - 1 || closed;
        const ip = j > 0 ? i - 2 : L - 4, in_ = j < m - 1 ? i + 4 : 2;     // previous start, next end
        data[o++] = p[i] - ox; data[o++] = p[i + 1] - oy; data[o++] = p[i + 2] - ox; data[o++] = p[i + 3] - oy;
        data[o++] = j > 0 ? -1 : (closed ? m - 1 : 0);
        data[o++] = j < m - 1 ? 1 : (closed ? -(m - 1) : 0);
        data[o++] = (hp ? p[ip] : p[i]) - ox; data[o++] = (hp ? p[ip + 1] : p[i + 1]) - oy;
        data[o++] = (hn ? p[in_] : p[i + 2]) - ox; data[o++] = (hn ? p[in_ + 1] : p[i + 3]) - oy;
      }
    }
    // (src: the segments as uploaded, which the CPU stand-in reads, cpuEntry, until the chain evaluates them itself)
    const res = { kind: 'lines', buf: makeBuf(data), src: data, n, org: [ox, oy], vaos: new Map(), tf: null, arcs: new Map() };
    live.add(res);
    return res;
  }
  function lineVAO(res, M) {
    const key = 'd' + M;
    let v = res.vaos.get(key);
    if (v) return v;
    const tpl = lineTemplate(M);
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, tpl.buf);
    attrib(0, 4, 32, 0, 0); attrib(6, 4, 32, 16, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lineEbo(tpl));
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buf);
    attrib(2, 4, 4 * LSTRIDE, 0, 1); attrib(10, 2, 4 * LSTRIDE, 16, 1); attrib(11, 4, 4 * LSTRIDE, 24, 1);
    gl.bindVertexArray(null);
    res.vaos.set(key, v);
    return v;
  }
  function lineTFVAO(res, M) {
    const key = 't' + M;
    let v = res.vaos.get(key);
    if (v) return v;
    const tpl = lineTemplate(M);
    v = gl.createVertexArray();
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, tpl.pts);
    attrib(0, 2, 8, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, res.buf);
    attrib(2, 4, 4 * LSTRIDE, 0, 1);
    gl.bindVertexArray(null);
    res.vaos.set(key, v);
    return v;
  }
  // frees the entries of res evaluated under the app key cacheKey, at every template size: the forward stand-in
  // a shape drew while its inverse program compiled, once the inverse pass draws it. Nothing looks that evaluation up
  // again unless the shape falls back to forward, which evaluates it anew (sphere.logUHP kept 1.2 MB)
  function dropCached(res, cacheKey) {
    if (!res || !res.tf || !cacheKey) return 0;
    let n = 0;
    for (const e of [...res.tf.values()]) if (e.ck === cacheKey) { freeEntry(e); n++; }
    return n;
  }
  function freeCache(res) {
    if (res.tf) for (const e of [...res.tf.values()]) freeEntry(e);
    res.tf = null;
    if (res.tmp && gl) for (const e of res.tmp.values()) freeTmp(e);
    res.tmp = null;
  }
  // ---- pre-mapped meshes (SPEC 8.7): their own GPU budget (32 MB, least recently drawn first; preBytes), apart from
  // the map cache's cacheBytes: they cannot be recreated from GPU state (the app re-uploads an evicted one from its
  // published CPU data, res.n === 0). The app keeps one mesh per slot (shape, role, view kind) at rest, so the budget
  // only bounds transients (a stand-in next to its rebuild, an export's mesh while the figure draws)
  const PRE_BYTES = 32 * 1024 * 1024;
  let preBytes = 0;
  const preAll = new Map();   // res -> true, least recently drawn first
  // a pre-mapped mesh's attributes besides its position, from the buffer bound now in its layout (createPreMesh's: pc
  // position floats, then the four attributes, the triangle and its cart flag): locations 1, 2 and 4
  function preAttribs(pc) {
    const stride = (pc + 6) * 4;
    attrib(1, 4, stride, pc * 4, 0); attrib(2, 1, stride, (pc + 4) * 4, 0); attrib(4, 1, stride, (pc + 5) * 4, 0);
  }
  // d: SphereMesh.publish() -> res {kind: 'pre', n (triangles), count (vertices), sph, org}
  function createPreMesh(d) {
    if (!ok || !d || !d.n) return null;
    const sph = !!d.pos3, pc = sph ? 3 : 2, stride = pc + 6, n = d.n;
    const data = new Float32Array(n * 3 * stride);
    for (let t = 0; t < n; t++) for (let j = 0; j < 3; j++) {
      const o = (t * 3 + j) * stride;
      if (sph) { data[o] = d.pos3[t * 9 + 3 * j]; data[o + 1] = d.pos3[t * 9 + 3 * j + 1]; data[o + 2] = d.pos3[t * 9 + 3 * j + 2]; }
      else { data[o] = d.pos[t * 6 + 2 * j]; data[o + 1] = d.pos[t * 6 + 2 * j + 1]; }
      const a = t * 12 + 4 * j;
      data[o + pc] = d.attr[a]; data[o + pc + 1] = d.attr[a + 1]; data[o + pc + 2] = d.attr[a + 2]; data[o + pc + 3] = d.attr[a + 3];
      data[o + pc + 4] = d.tri[t]; data[o + pc + 5] = d.cart ? d.cart[t] : 0;
    }
    const buf = makeBuf(data);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    attrib(0, pc, stride * 4, 0, 0); preAttribs(pc);
    gl.bindVertexArray(null);
    const res = { kind: 'pre', buf, vao, n, count: 3 * n, sph, org: (d.origin || [0, 0]).slice(), bytes: data.byteLength, vaos: new Map(), skips: [] };
    preAll.set(res, true); preBytes += res.bytes;
    for (const [r] of preAll) { if (preBytes <= PRE_BYTES) break; if (r !== res) destroy(r); }
    return res;
  }
  // the frame's part outside box [x0, x1, y0, y1] of the plane, the box shrunk a device pixel inward, as at most 4
  // rectangles [x0, y0, x1, y1] of the frame's device pixels (y up, the viewport's): none while the box covers the frame
  function farClipRects(box, v, dpr) {
    const S = v.s * dpr, X0 = fw / 2 + (box[0] - v.cx) * S, X1 = fw / 2 + (box[1] - v.cx) * S, Y0 = fh / 2 + (box[2] - v.cy) * S, Y1 = fh / 2 + (box[3] - v.cy) * S;
    if (X0 <= 0 && Y0 <= 0 && X1 >= fw && Y1 >= fh) return [];
    const cl = (x, m) => Math.min(m, Math.max(0, x));
    const a = cl(Math.ceil(X0 + 1), fw), b = cl(Math.floor(X1 - 1), fw), c = cl(Math.ceil(Y0 + 1), fh), d = cl(Math.floor(Y1 - 1), fh);
    if (a >= b || c >= d) return [[0, 0, fw, fh]];
    return [[0, 0, fw, c], [0, d, fw, fh], [0, c, a, d], [b, c, fw, d]].filter((r) => r[2] > r[0] && r[3] > r[1]);
  }
  // st: {view, dpr, color, color2, edge, ink, alpha, pattern, cell, lines, sphN, stretch, sphere: {MVP, eye},
  //      scissor [x, y, w, h] (device px of the pane, bottom-left origin),
  //      key: {win, R, rs, sing} (flat: the inverse path's sheet key, SPEC 5; null: the leaf order alone)}
  // With a key the front sheet is chosen per sample (PRE_KEY): one pass in the mesh's far-to-near order with the depth
  // test (LEQUAL, depth written), so the sample's nearest key is drawn last, over the layers drawn before it; a layer
  // the leaf order draws after a nearer one (only where the leaf order and the key disagree) is left out (alpha < 1).
  // (A depth-only pre-pass and separate passes for the layers behind and the front, which keep those layers, drew the
  // mesh three times: gl_FragDepth turns early depth tests off, and exp(exp z)(H)'s settle frames jank by 20 ms.)
  // st.carry (flat only, the steps view's carried colour): each fragment the colour plane's colour of its source point
  // (regionPK; regionPKZ while the style is Cauchy; else regionPKid when the colour plane is the mesh's own plane,
  // st.carry.s = T), its depth the sheet key, st.depth shared as drawRegionCarry's; st.preZ: the mesh's vP is the
  // source point itself (graph paper's mesh), not its polar coordinates; st.carry.w: each vertex's colour-plane point
  // comes with the mesh (setPreW), a program without the chain (regionPW), the stand-in while regionPK links, not in the
  // Cauchy style (it has the plot's colour, not the Cauchy integral's); st.posed (flat): the vertices at the positions
  // setPrePos gave the mesh, not the ones it was built with; -> true when drawn, false while its program compiles (and
  // with st.posed, before setPrePos)
  function drawPreMapped(res, st) {
    if (!ok || !res || !res.n) return false;
    const sph = !!st.sphere, carry = !!st.carry && !sph;
    if ((carry && st.carry.w && (!res.wBuf || carryCauchyOn(st.carry))) || (st.posed && (sph || !res.gvao))) return false;
    const P = carry ? (st.carry.w ? program('regionPW') : program(carryCauchyOn(st.carry) ? 'regionPKZ' : st.carry.s === st.carry.T ? 'regionPKid' : 'regionPK', st.map)) : program(sph ? 'regionSP' : 'regionP');
    if (!P) return false;
    // (moved to the end: preAll is kept least recently drawn first, the order its byte cap drops meshes in)
    preAll.delete(res); preAll.set(res, true);
    if (carry) use(P, st.map); else use(P);
    if (sph) {
      uM4(P, 'uMVP', st.sphere.MVP);
      u3(P, 'uEye', st.sphere.eye);
      globeLight(P, st.sphere);
    } else {
      const v = st.view, dpr = st.dpr || 1;
      u2f(P, 'uRel', v.cx - res.org[0], v.cy - res.org[1]);
      u2f(P, 'uScale', 2 * v.s * dpr / fw, 2 * v.s * dpr / fh);
      u3(P, 'uFarRGB', farRGB);
    }
    // (origin [0, 0]: uQ = 0, the attributes are already reduced; the pattern origin is 0)
    if (carry) { u1i(P, 'uGs', st.carry.s); u1i(P, 'uGt', st.carry.T); dcUniforms(P, st.carry, st.dpr || 1); carryCauchy(P, st.carry); u1i(P, 'uPreZ', st.preZ ? 1 : 0); }
    else regionUniforms(P, Object.assign({}, st, { fade: null }), [0, 0]);
    const sc = st.scissor;
    const scOn = sc ? gl.isEnabled(gl.SCISSOR_TEST) : false, prevSc = sc && scOn ? scissorBox() : null;
    if (sc) {
      let x0 = vpX + sc[0], y0 = vpY + sc[1], x1 = x0 + sc[2], y1 = y0 + sc[3];
      if (prevSc) { x0 = Math.max(x0, prevSc[0]); y0 = Math.max(y0, prevSc[1]); x1 = Math.min(x1, prevSc[0] + prevSc[2]); y1 = Math.min(y1, prevSc[1] + prevSc[3]); }
      if (x1 <= x0 || y1 <= y0) return true;
      gl.enable(gl.SCISSOR_TEST); setScissor(x0, y0, x1 - x0, y1 - y0);
    }
    // (the default framebuffer has a depth buffer; any other target draws in the leaf order)
    const k = !sph && st.key && st.key.win && (peelOn || resOn || gl.getParameter(gl.FRAMEBUFFER_BINDING) === null) ? st.key : null;
    keyUniforms(P, k, st.own);
    gl.bindVertexArray(st.posed ? res.gvao : res.vao);
    // (st.farClip, smFarClip's: its first n triangles, a finer linking mesh's far leaves, are drawn first and only
    // outside the box its view covered, the box shrunk a device pixel inward so they reach under its edge, where its
    // other leaves hide them; none while the box covers the frame, or with no box; the rest as ever)
    const fc = st.farClip, nf = fc ? Math.min(3 * fc.n, res.count) : 0, far = nf && fc.box ? farClipRects(fc.box, st.view, st.dpr || 1) : [];
    const tris = () => {
      if (far.length) {
        const on = gl.isEnabled(gl.SCISSOR_TEST), was = on ? scissorBox() : null;
        gl.enable(gl.SCISSOR_TEST);
        for (const r of far) {
          let x0 = vpX + r[0], y0 = vpY + r[1], x1 = vpX + r[2], y1 = vpY + r[3];
          if (was) { x0 = Math.max(x0, was[0]); y0 = Math.max(y0, was[1]); x1 = Math.min(x1, was[0] + was[2]); y1 = Math.min(y1, was[1] + was[3]); }
          if (x1 <= x0 || y1 <= y0) continue;
          setScissor(x0, y0, x1 - x0, y1 - y0);
          gl.drawArrays(gl.TRIANGLES, 0, nf);
        }
        if (was) setScissor(was[0], was[1], was[2], was[3]); else gl.disable(gl.SCISSOR_TEST);
      }
      gl.drawArrays(gl.TRIANGLES, nf, res.count - nf);
    };
    if (carry) carryDraw(k, st.depth, tris);
    else if (k) {
      const dt = gl.isEnabled(gl.DEPTH_TEST);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LEQUAL);
      tris();
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthFunc(gl.LESS);
      if (!dt) gl.disable(gl.DEPTH_TEST);
    } else tris();
    gl.bindVertexArray(null);
    if (sc) { if (scOn) setScissor(prevSc[0], prevSc[1], prevSc[2], prevSc[3]); else gl.disable(gl.SCISSOR_TEST); }
    return true;
  }
  // the carried colour's stand-in on pre-mapped mesh res: w, each vertex's colour-plane point G (PRE_VS's aW), 3 floats a
  // vertex in the mesh's order: the point in a form its triangle shares (the third float: 0, (ln |G|, arg G) * 16 / tau,
  // arg continuous across the triangle; 1, G; 2, 1/G); key: what w was computed for (res.wKey). -> false when res has
  // no buffers (evicted, or a lost context: upload the mesh first)
  function setPreW(res, w, key) {
    if (!ok || !res || !res.vao || !w || w.length < 3 * res.count) return false;
    if (!res.wBuf) { res.wBuf = gl.createBuffer(); res.bytes += w.byteLength; if (preAll.has(res)) preBytes += w.byteLength; }
    gl.bindBuffer(gl.ARRAY_BUFFER, res.wBuf);
    gl.bufferData(gl.ARRAY_BUFFER, w, gl.STATIC_DRAW);
    for (const vao of [res.vao, res.gvao]) {
      if (!vao) continue;
      gl.bindVertexArray(vao);
      attrib(3, 3, 12, 0, 0);
    }
    gl.bindVertexArray(null);
    res.wKey = key;
    return true;
  }
  // flat pre-mapped mesh res at other positions than it was built with (a glide frame's stand-in: its source points
  // mapped by the frame's map on the CPU): pos, 2 floats a vertex in the mesh's order, less its origin (res.org), in a
  // buffer of their own with a vertex array of its own (res.gvao: the mesh's other attributes, its colour-plane points
  // once setPreW gave them), drawn with st.posed; key: what pos was computed for (res.posKey). -> false when res has no
  // buffers (evicted, or a lost context: upload the mesh first) or is the globe's
  function setPrePos(res, pos, key) {
    if (!ok || !res || !res.vao || res.sph || !pos || pos.length < 2 * res.count) return false;
    if (!res.posBuf) {
      res.posBuf = gl.createBuffer(); res.bytes += pos.byteLength; if (preAll.has(res)) preBytes += pos.byteLength;
      res.gvao = gl.createVertexArray();
      gl.bindVertexArray(res.gvao);
      gl.bindBuffer(gl.ARRAY_BUFFER, res.buf);
      preAttribs(2);
      if (res.wBuf) { gl.bindBuffer(gl.ARRAY_BUFFER, res.wBuf); attrib(3, 3, 12, 0, 0); }
      gl.bindBuffer(gl.ARRAY_BUFFER, res.posBuf);
      attrib(0, 2, 8, 0, 0);
      gl.bindVertexArray(null);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, res.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    res.posKey = key;
    return true;
  }
  function destroy(res) {
    if (!res || !gl) return;
    if (res.kind === 'pre') {
      if (preAll.delete(res)) preBytes -= res.bytes;
      if (res.vao) gl.deleteVertexArray(res.vao);
      if (res.buf) gl.deleteBuffer(res.buf);
      if (res.wBuf) gl.deleteBuffer(res.wBuf);
      if (res.gvao) gl.deleteVertexArray(res.gvao);
      if (res.posBuf) gl.deleteBuffer(res.posBuf);
      res.vao = res.buf = res.wBuf = res.wKey = res.gvao = res.posBuf = res.posKey = null; res.n = 0; res.count = 0;
      return;
    }
    freeCache(res);
    live.delete(res);
    for (const v of res.vaos.values()) gl.deleteVertexArray(v);
    gl.deleteBuffer(res.buf);
    for (const sk of res.skips || []) { gl.deleteBuffer(sk.buf); if (sk.tex) gl.deleteTexture(sk.tex); }
    for (const b of (res.arcs || new Map()).values()) gl.deleteBuffer(b);
    if (res.arcs) res.arcs.clear();
    res.vaos.clear();
    if (res.fillPts) { gl.deleteTexture(res.fillPts.tex); if (res.fillPts.tex1) gl.deleteTexture(res.fillPts.tex1); res.fillPts = null; }
    if (res.ptsTex) { gl.deleteTexture(res.ptsTex.tex); res.ptsTex = null; } res.n = 0;
  }

  // ---------------- map cache (spec 8.1) ----------------
  // Each entry holds one RG32F texture. Transform feedback writes into one shared scratch buffer (grown to the largest
  // pass) that is copied into the entry's texture, so a cached evaluation is held once.
  let tfObj = null, scratch = null, scratchBytes = 0;
  const CACHE_MAX = 4;                     // entries per resource (2 for entries over BIG_ENTRY: Max meshes)
  const BIG_ENTRY = 48 * 1024 * 1024;      // a Max mesh (480 base cells per side) holds ~115 MB per evaluation
  let CACHE_BYTES = 256 * 1024 * 1024;     // all entries; ones drawn in the last 250 ms are never evicted
  const cacheAll = new Map();              // entry -> true, least recently used first
  const tmpAll = new Set();                // scratch evaluations (tmpEntry); counted in cacheBytes
  let cacheBytes = 0;
  // the cache is over its budget with need bytes more (the scratch sweep, freeStaleTmp, then frees the steps view's
  // carried entries a second after their last draw)
  const cacheOver = (need = 0) => cacheBytes + need > CACHE_BYTES;
  function freeEntry(e) {
    if (!e) return;
    if (cacheAll.delete(e)) cacheBytes -= e.bytes;
    if (e.res && e.res.tf && e.res.tf.get(e.key) === e) e.res.tf.delete(e.key);
    if (gl && e.tex) gl.deleteTexture(e.tex);
    e.tex = null;
  }
  function floatTex() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  // Runs a transform-feedback pass into the scratch buffer, then copies bytes of it into tex (W x H texels).
  function runTF(P, vao, mode, count, instances, bytes, tex, W, H, ifmt, fmt) {
    if (!tfObj) tfObj = gl.createTransformFeedback();
    if (!scratch || scratchBytes < bytes) {
      if (scratch) gl.deleteBuffer(scratch);
      scratch = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, scratch);
      gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_COPY);
      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      scratchBytes = bytes;
    }
    gl.bindVertexArray(vao);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tfObj);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, scratch);
    gl.beginTransformFeedback(gl.POINTS);
    if (instances > 0) gl.drawArraysInstanced(gl.POINTS, 0, count, instances);
    else gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, scratch);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, W, H, 0, fmt, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  // (a hit: its values stand for the chain's evaluation this frame, so its sums past the GPU's budget count, frameOver)
  function touch(e) {
    e.t = performance.now();
    frameOver = Math.max(frameOver, e.over || 0);
    cacheAll.delete(e); cacheAll.set(e, true);
    e.res.tf.delete(e.key); e.res.tf.set(e.key, e);
    return e;
  }
  // The cached mapped values of res under map, for template size L (mesh) or M (lines); null = use the direct path.
  // The key is what the values depend on: the app's cacheKey (the geometry), L, the map, the chain structure and its
  // parameter values (of the chain version that computed them: an earlier one while the current one compiles).
  // Pf: use this transform-feedback program (an earlier chain version) instead of the current one
  function tfEntry(res, isMesh, L, map, cacheKey, Pf) {
    if (!res.tf) res.tf = new Map();
    const c = res.tf;
    const keyOf = (ch, m) => `${cacheKey}|${L}|${mapKeyOf(m)}|${ch.key}|${ch.hash}`;
    const hit = Pf ? null : c.get(keyOf(cur, map));
    if (hit) return touch(hit);
    const P = Pf || program(isMesh ? tfRegionName() : 'tfLine', map);
    if (!P) return null;
    const key = keyOf(P.ch, mapIn(P, map));
    const hit2 = c.get(key);
    if (hit2) return touch(hit2);
    const tpl = isMesh ? regionTemplate(L) : lineTemplate(L);
    const count = tpl.P * res.n;
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(count / W));
    if (H > maxTex) return null;
    const bytes = W * H * 8;
    while (c.size >= (bytes > BIG_ENTRY ? 2 : CACHE_MAX)) freeEntry(c.values().next().value);
    const now = performance.now();
    if (cacheOver(bytes)) freeStaleTmp(now, bytes);
    for (const e0 of [...cacheAll.keys()]) {
      if (!cacheOver(bytes)) break;
      if (now - e0.t > 250) freeEntry(e0);
    }
    const e = { tex: floatTex(), W, H, P: tpl.P, bytes, res, key, t: now, ck: cacheKey, L, chk: P.ch.key, over: overIn(P.ch, mapIn(P, map)) };
    use(P, map);
    originUniforms(P, res.org);
    const vao = isMesh ? meshTFVAO(res, L) : lineTFVAO(res, L);
    if (P.rt) (isMesh ? runPts(P, res, L, e.tex, W, H, true) : runRT(P, vao, tpl.P, res.n, e.tex, W, H));
    else runTF(P, vao, gl.POINTS, tpl.P, res.n, bytes, e.tex, W, H, gl.RG32F, gl.RG);
    c.set(key, e); cacheAll.set(e, true); cacheBytes += bytes;
    if (P.ch === cur && !sideMode) { dropSuperseded(c, e); if (!isMesh) chainEvaluated(res); }
    return e;
  }
  // The current chain's evaluation of (cacheKey, L) supersedes what earlier chain versions computed for it while the
  // current program compiled (an older ready program under the same app key, or an earlier version's stand-in at this
  // template size): those entries can never be looked up again (the current chain's key is checked first, and the
  // stand-in is only drawn while the current program is pending), so they are freed now instead of holding their
  // texture until the resource is rebuilt (a loaded example kept a second full-size evaluation of each shape)
  function dropSuperseded(c, e) {
    for (const o of [...c.values()]) {
      if (o === e || o.L !== e.L) continue;
      if (o.ck === e.ck || o.ck === 'stand-in') freeEntry(o);
    }
  }
  // Draws without a cache key (homotopy frames, thumbnails) still evaluate the map once per template point, into
  // one scratch texture per resource and template size that each such draw overwrites (rt only). So 2D views never
  // need the per-vertex chain programs (region, line): adding a step compiles two chain programs instead of four
  // (spec 8.7), and a frame evaluates the chain ~10x less often than per vertex. null while nothing can evaluate.
  function tmpEntry(res, isMesh, L, map) {
    const P = program(isMesh ? tfRegionName() : 'tfLine', map);
    if (!P) return null;
    const tpl = isMesh ? regionTemplate(L) : lineTemplate(L);
    const count = tpl.P * res.n;
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(count / W));
    if (H > maxTex || !P.rt) return null;
    if (!res.tmp) res.tmp = new Map();
    const slot = (isMesh ? 'm' : 'l') + L;
    const key = `${mapKeyOf(mapIn(P, map))}|${P.ch.key}|${P.ch.hash}`;
    let e = res.tmp.get(slot);
    const now = performance.now();
    sweepTmpLater();
    if (e) e.t = now;
    if (e && e.W === W && e.H === H && e.key === key) { frameOver = Math.max(frameOver, e.over || 0); return e; }
    const alloc = !e || e.W !== W || e.H !== H;
    if (alloc) {
      if (e) freeTmp(e);
      e = { tex: floatTex(), W, H, P: tpl.P, bytes: W * H * 8, res, slot, key: '', t: now };
      if (cacheOver(e.bytes)) freeStaleTmp(now, e.bytes);
      res.tmp.set(slot, e); tmpAll.add(e); cacheBytes += e.bytes;
    }
    e.key = key; e.over = overIn(P.ch, mapIn(P, map));
    use(P, map);
    originUniforms(P, res.org);
    if (isMesh) runPts(P, res, L, e.tex, W, H, alloc); else runRT(P, lineTFVAO(res, L), tpl.P, res.n, e.tex, W, H, alloc);
    if (!isMesh && !sideMode) chainEvaluated(res);
    return e;
  }
  // lines res evaluated by the current chain itself: its CPU stand-ins go, and with them the segments they read
  // (res.src); a later chain version stands in with this one's evaluation (stand())
  function chainEvaluated(res) {
    if (res.tf) for (const o of [...res.tf.values()]) if (o.cpu) freeEntry(o);
    res.src = null;
  }
  // The lines' stand-in while the chain's first version links (no earlier version's tfLine to stand in, stand()):
  // the template points of res under the map's CPU twin (cpuOf(): the app's cpuMap of it), in an entry as tfEntry's,
  // which lineC draws. Kept under the current chain's key and freed once the chain evaluates res itself
  // (chainEvaluated). It is made within the frame, so it keeps to CPU_LINE_MS: template size M, or the largest of 4, 2
  // and 1 below it whose evaluations fit, costed at the time per evaluation of the first CPU_LINE_PROBE segments (the
  // first ones wait on the JIT: an estimate on the high side). The entry's L is its template size, which drawLines
  // draws it at. null when not even size 1 fits (res.cpuNo then keeps the map and chain, so later frames do not try
  // again), res has no source segments (the chain has evaluated it), or the CPU twin throws. cpuLines keeps the last
  // CPU_LINE_LOG made or refused, {n (segments), m (template size, 0: refused), M (the size asked), ms, ev (evaluations made)} (tests:
  // GLR.lineStandIns). The
  // budget is a time, so the size depends on how fast the machine runs the probe: ?glline=ms (tests) sets it, a large
  // one fixes the size at M. A template point at a pole has no finite value here, as it has none from tfLine: the
  // lines' cfin drops its piece either way, so on the globe a curve through ∞ is drawn as the chain draws it
  const CPU_LINE_MS = 25, CPU_LINE_PROBE = 8, CPU_LINE_LOG = 8, cpuLines = [];
  const cpuLineMs = (() => { try { const v = +new URLSearchParams(location.search).get('glline'); return v > 0 ? v : CPU_LINE_MS; } catch (err) { return CPU_LINE_MS; } })();
  const cpuLineNote = (n, m, t0, ev, M) => { cpuLines.push({ n, m, M, ms: +(performance.now() - t0).toFixed(1), ev }); if (cpuLines.length > CPU_LINE_LOG) cpuLines.shift(); };
  function cpuEntry(res, M, map, cpuOf) {
    if (!res.src) return null;
    const want = `${M}|${mapKeyOf(map)}|${cur.key}|${cur.hash}`;
    if (res.cpuNo === want) return null;
    if (!res.tf) res.tf = new Map();
    for (const o of res.tf.values()) if (o.cpu && o.want === want) return touch(o);
    const t0 = performance.now(), d = res.src, ox = res.org[0], oy = res.org[1];
    let F, evals = 0;
    try { F = cpuOf(); } catch (err) { console.error('line stand-in', err); return null; }
    // the values at template size m, or the time per evaluation measured when they would not fit what is left
    const run = (m) => {
      // (lineTemplate's points along a segment: its m + 1 ends, then its m midpoints)
      const ts = [];
      for (let k = 0; k <= m; k++) ts.push(k / m);
      for (let k = 0; k < m; k++) ts.push((k + 0.5) / m);
      const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(ts.length * res.n / W));
      if (H > maxTex) return { per: Infinity };
      const vals = new Float32Array(W * H * 2), r0 = performance.now();
      for (let j = 0, o = 0; j < res.n; j++) {
        const ax = ox + d[j * LSTRIDE], ay = oy + d[j * LSTRIDE + 1], bx = ox + d[j * LSTRIDE + 2], by = oy + d[j * LSTRIDE + 3];
        for (const t of ts) {
          evals++;
          const w = F({ re: ax + t * (bx - ax), im: ay + t * (by - ay) });
          vals[o++] = w ? w.re : NaN; vals[o++] = w ? w.im : NaN;
        }
        if (j + 1 === CPU_LINE_PROBE || performance.now() - t0 > cpuLineMs) {
          const now = performance.now(), per = (now - r0) / ((j + 1) * ts.length);
          if (now - t0 + per * (res.n - j - 1) * ts.length > cpuLineMs) return { per };
        }
      }
      return { vals, W, H, P: ts.length };
    };
    let m = M, got = null;
    try {
      for (;;) {
        got = run(m);
        if (got.vals) break;
        const left = cpuLineMs - (performance.now() - t0), per = got.per;
        m = [4, 2, 1].find((k) => k < m && res.n * (2 * k + 1) * per <= left);
        if (!m) { res.cpuNo = want; cpuLineNote(res.n, 0, t0, evals, M); return null; }
      }
    } catch (err) { console.error('line stand-in', err); return null; }
    cpuLineNote(res.n, m, t0, evals, M);
    const { vals, W, H, P } = got, tex = floatTex();
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, W, H, 0, gl.RG, gl.FLOAT, vals);
    const key = `cpu|${want}`, bytes = W * H * 8;
    const e = { tex, W, H, P, bytes, res, key, want, t: performance.now(), ck: 'stand-in', L: m, cpu: true };
    while (res.tf.size >= CACHE_MAX) freeEntry(res.tf.values().next().value);
    res.tf.set(key, e); cacheAll.set(e, true); cacheBytes += bytes;
    return e;
  }
  // The fill's point pass (fillPts, FILL_PTS_VS) of mesh res at template size L (at most 2: uSub's size) under map,
  // after its map cache pass: gate {e, skip, kpx, lim, win} is the cache entry, the skip buffer and the uKPx, uKLim,
  // uKWin the fill draws with; gate.two: the second run too (uFPass 1), the places of the fill's pass 1, into tex1. ->
  // {tex, tex1, W, P} for the fill's uFT (unit 12), uFTW, uFTP; or null (fillPts compiling, no float target, too many
  // points for one texture), and the sheet program draws in the fill's place (carryPrep)
  function fillPoints(res, L, map, gate) {
    if (L > 2 || !rtOK) return null;
    const P = program(fillPtsName(), map);
    if (!P) return null;
    const tpl = regionTemplate(L), per = 4 * (tpl.count / 3), count = per * res.n;
    const W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(count / W));
    if (H > maxTex) return null;
    let f = res.fillPts;
    const unit = gl.getParameter(gl.ACTIVE_TEXTURE);
    const alloc = !f || f.W !== W || f.H !== H;
    if (!f) f = res.fillPts = { tex: floatTex(), tex1: null, W: 0, H: 0, P: per };
    const alloc1 = alloc || !f.tex1;
    if (gate.two && !f.tex1) f.tex1 = floatTex();
    f.W = W; f.H = H; f.P = per;
    const vao = fillPtsVAO(res, gate.skip || res.skip0);
    use(P, map);
    originUniforms(P, res.org);
    if (P.loc.uSub) gl.uniform2fv(P.loc.uSub, tpl.subs);
    if (P.loc.uSubI) gl.uniform4fv(P.loc.uSubI, tpl.subI);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gate.e.tex);
    u1i(P, 'uCW', gate.e.W); u1i(P, 'uCStride', gate.e.P); u1f(P, 'uKPx', gate.kpx); u1f(P, 'uKLim', gate.lim);
    { const w = gate.win; u4f(P, 'uKWin', w ? w.x0 : 0, w ? w.y0 : 0, w ? w.x1 : 0, w ? w.y1 : 0); }
    // (uFA on unit 13: empty for the first run, which writes tex; tex for the second)
    u1i(P, 'uFA', 13); u1i(P, 'uFPass', 0);
    gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE12);
    runFill(P, res, vao, per, f.tex, W, H, alloc, gate.skip || res.skip0);
    if (gate.two) {
      u1i(P, 'uFPass', 1);
      gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, f.tex);
      gl.activeTexture(gl.TEXTURE12);
      runFill(P, res, vao, per, f.tex1, W, H, alloc1, gate.skip || res.skip0);
      gl.activeTexture(gl.TEXTURE13); gl.bindTexture(gl.TEXTURE_2D, null);
    }
    gl.activeTexture(unit);
    fillPtsRuns++;
    return f;
  }
  // the point pass's vertex array of mesh res with skip buffer skip (instance attributes only)
  function fillPtsVAO(res, skip) {
    const vk = 'fillPts|' + skip.id;
    let vao = res.vaos.get(vk);
    if (!vao) {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      instanceAttribs(res, skip);
      gl.bindVertexArray(null);
      res.vaos.set(vk, vao);
    }
    return vao;
  }
  // A mesh's carried-colour textures and vertex arrays made before its first draw (the steps view's idle job, for the
  // outer ring's sizes): its map cache's scratch texture (tmpEntry's slot, kept as the carry's) and, for a chain whose
  // cuts the fill draws, its point pass's (fillPoints: both runs' for a cut not clipped), each at the size its draw
  // asks for; the fragment passes' inputs (runPts, runFill): the mesh's points and the fill's skip flags at the width
  // their targets have (meshTexOf, skipTexOf), and the template's points (tplTexOf); and the vertex arrays of its map
  // cache's pass, its point pass and its draw (meshTFVAO, fillPtsVAO, meshVAO) with the cells skip leaves out (none
  // without it), so that draw creates none of them
  function carryReserve(res, L, skip) {
    if (!ok || !rtOK || !res || !res.n) return false;
    const tpl = regionTemplate(L), W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(tpl.P * res.n / W));
    if (H > maxTex) return false;
    if (!res.tmp) res.tmp = new Map();
    const slot = 'm' + L;
    if (!res.tmp.get(slot)) {
      const e = { tex: floatTex(), W, H, P: tpl.P, bytes: W * H * 8, res, slot, key: '', t: performance.now(), carry: true };
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, W, H, 0, gl.RG, gl.FLOAT, null);
      res.tmp.set(slot, e); tmpAll.add(e); cacheBytes += e.bytes; carryTmpT = e.t;
      sweepTmpLater();
    }
    const k = carryKinds();
    if (L <= 2 && !res.fillPts && k.some((c) => c && (c.clip || c.h === 'sheet'))) {
      const per = 4 * (tpl.count / 3), FH = Math.max(1, Math.ceil(per * res.n / W));
      if (FH <= maxTex) {
        res.fillPts = { tex: floatTex(), tex1: null, W, H: FH, P: per };
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, FH, 0, gl.RGBA, gl.FLOAT, null);
        // (a cut not clipped: the second run's texture too, the places of the fill's pass 1)
        if (!k.some((c) => c && c.clip)) {
          res.fillPts.tex1 = floatTex();
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, FH, 0, gl.RGBA, gl.FLOAT, null);
        }
      }
    }
    if (tfRegionName() === 'tfRegion') {
      meshTexOf(res, W);
      tplTexOf(tpl);
    }
    if (res.fillPts && fillPtsName() === 'fillPts') skipTexOf(skip || res.skip0, W);
    meshTFVAO(res, L);
    if (res.fillPts) fillPtsVAO(res, skip || res.skip0);
    meshVAO(res, L, skip);
    return true;
  }
  // (the tests' record of the fill: runs, how many point passes have run; frames, the fill's frames drawn from the point
  // pass (points) or with the sheet program standing in (standIn); reverts, frames that stood in after the point pass
  // had drawn for the same fill program, so a program build switches to the point pass at most once)
  let fillPtsRuns = 0;
  const fillStats = { points: 0, standIn: 0, reverts: 0 }, fillDrewPts = new WeakSet();
  function noteFill(Q, pts) {
    if (pts) { fillStats.points++; fillDrewPts.add(Q); } else if (Q && fillDrewPts.has(Q)) fillStats.reverts++; else fillStats.standIn++;
  }
  const fillPointsStats = () => ({ runs: fillPtsRuns, frames: { points: fillStats.points, standIn: fillStats.standIn }, reverts: fillStats.reverts });
  // the probes' settings of the carried colour, set by the test hooks only (__svCarryProbe; with no argument, read):
  // noCarry, noKCDraw, noFill, noMask (drawRegionCarry); {} otherwise
  let carryProbe = {};
  function carryProbes(f) { if (f !== undefined) carryProbe = f || {}; return carryProbe; }
  function bindCache(P, e) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, e.tex);
    u1i(P, 'uTexW', e.W);
    u1i(P, 'uP', e.P);
  }

  // static 3D geometry
  let sphereGeo = null, emptyVAO = null;
  function icosphere(level) {
    const t = (1 + Math.sqrt(5)) / 2;
    let V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    V = V.map((p) => { const l = Math.hypot(...p); return p.map((x) => x / l); });
    let F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let s = 0; s < level; s++) {
      const mid = new Map();
      const m = (a, b) => {
        const k = a < b ? a * 1e6 + b : b * 1e6 + a;
        if (mid.has(k)) return mid.get(k);
        const p = [V[a][0] + V[b][0], V[a][1] + V[b][1], V[a][2] + V[b][2]];
        const l = Math.hypot(...p);
        V.push(p.map((x) => x / l));
        mid.set(k, V.length - 1);
        return V.length - 1;
      };
      const G = [];
      for (const [a, b, c] of F) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); G.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
      F = G;
    }
    return { pos: new Float32Array(V.flat()), idx: new Uint32Array(F.flat()) };
  }
  function sphere() {
    if (sphereGeo) return sphereGeo;
    const g = icosphere(5);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, makeBuf(g.pos));
    attrib(5, 3, 12, 0, 0);
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    sphereGeo = { vao, count: g.idx.length };
    return sphereGeo;
  }
  function empty() {
    if (!emptyVAO) emptyVAO = gl.createVertexArray();
    return emptyVAO;
  }
  // marks: instanced lines / discs / rings, 10 floats per instance (A, B, kind, radius, half width, -)
  let markVAO = null, markBuf = null;
  function drawMarks(MVP, list, rgb, alpha, opts = {}) {
    if (!list.length) return;
    const P = program('mark');
    if (!P) return;
    if (!markVAO) {
      markVAO = gl.createVertexArray();
      markBuf = gl.createBuffer();
      gl.bindVertexArray(markVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
      attrib(7, 3, 40, 0, 1); attrib(8, 3, 40, 12, 1); attrib(9, 4, 40, 24, 1);
      gl.bindVertexArray(null);
    }
    const data = new Float32Array(list.length * 10);
    list.forEach((m, i) => data.set(m, i * 10));
    use(P);
    uM4(P, 'uMVP', MVP);
    u2f(P, 'uPx', fw, fh);
    u1f(P, 'uZBias', opts.zBias || 0);
    u1f(P, 'uZFix', opts.once ? -0.9999 : -2);
    u3(P, 'uColor', rgb);
    gl.bindVertexArray(markVAO);
    gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    const draw = (a) => { u1f(P, 'uAlpha', a); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, list.length); };
    if (opts.once) {                      // a translucent polyline drawn last: each pixel blends once
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
      draw(alpha);
    } else if (opts.xray) {               // hidden parts faint, visible parts full
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false);
      gl.depthFunc(gl.GREATER); draw(alpha * 0.35);
      gl.depthFunc(gl.LEQUAL); draw(alpha);
    } else draw(alpha);
    gl.bindVertexArray(null);
  }
  const segM = (a, b, hw) => [a[0], a[1], a[2], b[0], b[1], b[2], 0, 0, hw, 0];
  const dotM = (a, r) => [a[0], a[1], a[2], 0, 0, 0, 1, r, 0, 0];

