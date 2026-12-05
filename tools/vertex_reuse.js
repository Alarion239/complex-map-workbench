#!/usr/bin/env node
'use strict';
// Whether the GPU reuses a vertex shaded for one triangle in the next ones (#2963): a grid of N x N points, two triangles a
// cell, drawn with a vertex shader of 12 texel fetches and some math, five ways: drawArrays, six vertices a cell, each
// corner shaded again for every triangle it is in (gl_VertexID -> corner), as the carried Landscape draws its grids; and
// drawElements with shared indices, the cells row by row (row) and in column strips 8, 16 or 32 cells wide, row by row in
// a strip (s8, s16, s32), whose rows' points recur while the GPU still holds them. Each draw is timed between two 1-px
// readPixels, the median of 7: in full (its fragments too) and scissored to one pixel (vsOnly: its vertex work alone).
// arrays over a strip's vsOnly is the vertex work a shared-index draw saves on this GPU.
//   node tools/vertex_reuse.js [--n 128,246] [--out FILE]
// (Chrome as test/regress/perf/cdp.js launches it; on Linux CMW_ANGLE and CMW_CHROME_ARGS choose the renderer, as for
// ci/browser.js.) The page is written to vertex_reuse.html in the system's temporary folder, each run over the last.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { launch } = require(path.join(__dirname, '..', 'test', 'regress', 'perf', 'cdp.js'));

// the page's script: window.__res {vsOnly, full: {arrays, row, s8, s16, s32} ms, N, renderer}, or window.__err
/* global window, document, location */
function pageMain() {
  window.onerror = (m) => { window.__err = String(m); };
  const g = document.getElementById('c').getContext('webgl2');
  const N = +(new URLSearchParams(location.search).get('n') || 246), K = 12, M = N - 1;
  const tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex);
  const data = new Float32Array(N * N * 4); for (let i = 0; i < data.length; i++) data[i] = Math.random();
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, N, N, 0, g.RGBA, g.FLOAT, data);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
  const body = (pt) => `#version 300 es
precision highp float; uniform highp sampler2D uT; uniform int uN; out vec3 vC;
void main() {
  ${pt}
  vec4 s = vec4(0.0);
  for (int i = 0; i < ${K}; i++) s += texelFetch(uT, clamp(p + ivec2(i % 3 - 1, i / 3 - 1), ivec2(0), ivec2(uN - 1)), 0) * float(i + 1);
  for (int i = 0; i < 24; i++) s = sin(s * 1.3 + 0.1) + cos(s.yzwx);
  vec2 q = (vec2(p) / float(uN - 1)) * 1.8 - 0.9;
  vC = s.xyz * 0.1 + 0.5;
  gl_Position = vec4(q, 0.5 + 0.0 * s.x, 1.0);
}`;
  const VS_ARR = body(`int M = uN - 1; int tri = gl_VertexID / 3, k = gl_VertexID - 3 * tri, cell = tri / 2, hf = tri - 2 * cell;
  ivec2 c = ivec2(cell % M, cell / M); ivec2 p = k == 0 ? c : (k == 1 ? (hf == 0 ? c + ivec2(1, 0) : c + ivec2(1, 1)) : (hf == 0 ? c + ivec2(1, 1) : c + ivec2(0, 1)));`);
  const VS_IDX = body('ivec2 p = ivec2(gl_VertexID % uN, gl_VertexID / uN);');
  const FS = `#version 300 es
precision highp float; in vec3 vC; out vec4 o; void main() { o = vec4(vC, 1.0); }`;
  const prog = (vs) => {
    const p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, FS]]) {
      const sh = g.createShader(t); g.shaderSource(sh, s); g.compileShader(sh);
      if (!g.getShaderParameter(sh, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(sh));
      g.attachShader(p, sh);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    return p;
  };
  const PA = prog(VS_ARR), PI = prog(VS_IDX);
  // the cells in column strips W wide (M: one strip, row by row), row by row within a strip
  const order = (W) => {
    const o = new Uint32Array(6 * M * M);
    let k = 0;
    for (let x0 = 0; x0 < M; x0 += W) for (let y = 0; y < M; y++) for (let x = x0; x < Math.min(M, x0 + W); x++) {
      const a = y * N + x, b = a + 1, c = a + N + 1, d = a + N;
      o.set([a, b, c, a, c, d], k); k += 6;
    }
    return o;
  };
  const vao = g.createVertexArray(); g.bindVertexArray(vao);
  const ibs = {};
  for (const [k, W] of [['row', M], ['s8', 8], ['s16', 16], ['s32', 32]]) { ibs[k] = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ibs[k]); g.bufferData(g.ELEMENT_ARRAY_BUFFER, order(W), g.STATIC_DRAW); }
  const px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
  const time = (P, f) => {
    g.useProgram(P); g.uniform1i(g.getUniformLocation(P, 'uN'), N);
    const t = [];
    for (let r = 0; r < 7; r++) { sync(); const a = performance.now(); f(); sync(); t.push(performance.now() - a); }
    t.sort((a, b) => a - b);
    return +t[3].toFixed(1);
  };
  const res = {};
  for (const vsOnly of [true, false]) {
    if (vsOnly) { g.enable(g.SCISSOR_TEST); g.scissor(0, 0, 1, 1); } else g.disable(g.SCISSOR_TEST);
    const r = res[vsOnly ? 'vsOnly' : 'full'] = { arrays: time(PA, () => g.drawArrays(g.TRIANGLES, 0, 6 * M * M)) };
    for (const k in ibs) { g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ibs[k]); r[k] = time(PI, () => g.drawElements(g.TRIANGLES, 6 * M * M, g.UNSIGNED_INT, 0)); }
  }
  const x = g.getExtension('WEBGL_debug_renderer_info');
  window.__res = Object.assign(res, { N, renderer: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '' });
  document.title = 'done';
}

(async () => {
  const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const ns = opt('n', '128,246').split(',').map(Number), out = opt('out', null);
  const file = path.join(os.tmpdir(), 'vertex_reuse.html');
  fs.writeFileSync(file, `<!doctype html><canvas id=c width=866 height=738></canvas><script>(${pageMain})();</script>\n`);
  const B = await launch({});
  const res = [];
  try {
    for (const n of ns) {
      await B.nav('file://' + file + '?n=' + n);
      await B.until('document.title === "done" || !!window.__err', 300000, 100);
      const r = await B.ev('window.__err ? { error: window.__err } : window.__res');
      res.push(r);
      if (r.error) { console.log(`[vertex_reuse] N ${n}: ${r.error}`); continue; }
      console.log(`[vertex_reuse] ${r.renderer}; N ${r.N} (${2 * (r.N - 1) * (r.N - 1)} triangles), ms (median of 7):`);
      for (const k of ['vsOnly', 'full']) console.log(`  ${k.padEnd(7)} ${Object.entries(r[k]).map(([a, v]) => `${a} ${v}`).join(', ')}  (arrays / s16: ${(r[k].arrays / r[k].s16).toFixed(2)}x)`);
    }
  } finally { await B.close(); }
  if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
