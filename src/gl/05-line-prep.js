  // ---------------- the 2D lines' per-piece pass (PROTOTYPE) ----------------
  // lineC's vertex shader does a piece's width-free work (its ends on the pane, the culls, the joins and caps) for each of
  // the piece's 6 vertices and again in the casing's and the stroke's pass. linePrep does it once per piece, a point per
  // piece into three float targets: (q0, q1), (nA, nB), (len, kept, capA, capB); lineCP reads them and does the width's
  // part alone. Both are cut from LINE_VS('', 'tex')'s own text, so the arithmetic is the same.
  // (the published build drops each line's indentation: the cuts match a line whatever its indent)
  const LP_SPLIT = /^[ ]*vec2 q;\n/m, LP_BAD = /^[ ]*if \(!good\) \{ gl_Position = [^\n]*\n/m, LP_ZC = /^[ ]*float zc = [^\n]*\n/m;
  const lpParts = () => {
    const T = LINE_VS('', 'tex');
    const m = T.indexOf('void main() {\n'), s = T.search(LP_SPLIT);
    if (m < 0 || s < 0 || !LP_BAD.test(T) || !LP_ZC.test(T)) throw new Error('LINE_VS layout changed');
    return { head: T.slice(0, m), body: T.slice(m, s), tail: T.slice(s) };
  };
  const LINE_PREP_VS = () => {
    const { head, body } = lpParts();
    const h = head.replace('layout(location = 0) in vec4 aTpl;', 'vec4 aTpl;').replace('layout(location = 6) in vec4 aIdx;', 'vec4 aIdx;');
    return `${h}
uniform int uPM; uniform int uRtW; uniform vec2 uRtSz;
flat out vec4 lpA; flat out vec4 lpB; flat out vec4 lpC;
${body.replace('void main() {\n', `void main() {
  {
    int k = gl_VertexID;
    float M = float(uPM), t0 = float(k) / M;
    aTpl = vec4(t0, float(k + 1) / M, 0.0, 1.0);
    aIdx = vec4(float(k), float(k + 1), float(uPM + 1 + k), 0.0);
    int i = gl_InstanceID * uPM + k;
    gl_Position = vec4((vec2(float(i % uRtW), float(i / uRtW)) + 0.5) / uRtSz * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
  }
`).replace(LP_BAD, '  lpA = vec4(0.0); lpB = vec4(0.0); lpC = vec4(0.0);\n  if (!good) return;\n')}
  lpA = vec4(q0, q1); lpB = vec4(nA, nB); lpC = vec4(len, 1.0, capA ? 1.0 : 0.0, capB ? 1.0 : 0.0);
}
`;
  };
  const LINE_PREP_FS = `
flat in vec4 lpA; flat in vec4 lpB; flat in vec4 lpC;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
void main() { o0 = lpA; o1 = lpB; o2 = lpC; }
`;
  const LINE_LIGHT_VS = () => {
    const { head, tail } = lpParts();
    return `${head}
uniform highp sampler2D uLpA; uniform highp sampler2D uLpB; uniform highp sampler2D uLpC; uniform int uPM; uniform int uLpW;
void main() {
  vec2 s0 = mix(aP.xy, aP.zw, aTpl.x), s1 = mix(aP.xy, aP.zw, aTpl.y);
  int i = gl_InstanceID * uPM + int(aIdx.x + 0.5);
  ivec2 ti = ivec2(i % uLpW, i / uLpW);
  vec4 A = texelFetch(uLpA, ti, 0), B = texelFetch(uLpB, ti, 0), C = texelFetch(uLpC, ti, 0);
  if (C.y < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 q0 = A.xy, q1 = A.zw, nA = B.xy, nB = B.zw;
  float len = C.x;
  bool capA = C.z > 0.5, capB = C.w > 0.5;
  vec2 d = len > 1e-6 ? (q1 - q0) / len : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  float hw = 0.5 * uWidth + 1.0;
  bool atEnd = aTpl.z > 0.5;
  float side = aTpl.w;
${tail.replace(LP_ZC, '')}`;
  };
  // (per lines resource: the three targets, their size, and the framebuffer they are drawn through)
  let lpFbo = null;
  // the pieces of res (n segments of M pieces) through linePrep into res.lp; false when it cannot (no float targets, the
  // programs still linking): the caller draws with lineC. P0: lineC's chain entry e bound (the cache) by the caller
  function linePrep(res, e, M, st, dpr) {
    if (!rtOK || globalThis.__lpOff) return false;
    const Q = getProg('linePrep', cur, true, st.map), L = getProg('lineCP', cur, true, st.map);
    if (!Q || !L) return false;
    const count = M * res.n, W = Math.min(maxTex, 4096), H = Math.max(1, Math.ceil(count / W));
    if (H > maxTex) return false;
    let lp = res.lp;
    if (!lp || lp.W !== W || lp.H !== H) {
      if (lp) lp.tex.forEach((t) => gl.deleteTexture(t));
      lp = res.lp = { W, H, tex: [0, 1, 2].map(() => { const t = floatTex(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null); return t; }) };
    }
    use(Q, st.map);
    bindCache(Q, e);
    view2D(Q, st.view, dpr, res.org);
    u1i(Q, 'uPM', M); u1i(Q, 'uRtW', W); u2f(Q, 'uRtSz', W, H);
    if (!lpFbo) lpFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, lpFbo);
    lp.tex.forEach((t, j) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + j, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    const caps = [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST].filter((c) => gl.isEnabled(c));
    for (const c of caps) gl.disable(c);
    const mask = cmNow;
    colorMask(true, true, true, true);
    gl.viewport(0, 0, W, H);
    gl.bindVertexArray(lineVAO(res, M));
    gl.disableVertexAttribArray(12);
    gl.drawArraysInstanced(gl.POINTS, 0, M, res.n);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(vpX, vpY, fw, fh);
    for (const c of caps) gl.enable(c);
    colorMask(mask[0], mask[1], mask[2], mask[3]);
    lp.L = L;
    globalThis.__lpN = (globalThis.__lpN || 0) + 1;
    return true;
  }
  // lineCP current, its prep targets bound (units 2-4)
  function lineLight(res, M, st, dpr) {
    const P = res.lp.L;
    use(P, st.map);
    view2D(P, st.view, dpr, res.org);
    res.lp.tex.forEach((t, j) => { gl.activeTexture(gl.TEXTURE2 + j); gl.bindTexture(gl.TEXTURE_2D, t); });
    u1i(P, 'uLpA', 2); u1i(P, 'uLpB', 3); u1i(P, 'uLpC', 4);
    u1i(P, 'uPM', M); u1i(P, 'uLpW', res.lp.W);
    return P;
  }
