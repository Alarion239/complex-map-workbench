'use strict';
const { SOFTWARE_GL } = require('./software_gl');
// How fast the GPU is at this moment, and what the page's main thread waits on, for a suite that times one press (#2884).
// A CommonJS module, as test/lib/late_links_kit.js is: a suite loads it with
// `const { gpuProbeSource, blockingSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'))`
// and evaluates a source in the page with ev(source).
// - gpuProbeSource: window.__gpuProbe() draws a fixed, fragment-heavy full-size frame on a canvas of its own (a second WebGL2
//   context, never shown, never the page's) and reads one pixel of it, so the call returns when the GPU has run the draw;
//   the answer is how long that took, in ms. Called between presses it reads the machine's speed then: on CI's lavapipe
//   (4 cores) 125-148 ms quiet and 238-322 ms with 4 busy processes beside it, and it varies by under 10 % at one moment.
//   Its draw finishes before the call returns, so it can not overlap a press's own wait; a call made after a press queues
//   behind that press's leftover GPU work on the shared GPU process, so a reading across a press is the lesser of the one
//   before it and the one after it.
// - blockingSource: window.__blocking.start() wraps every WebGL2 and Canvas2D method with a timer, window.__blocking.stop()
//   puts the originals back and answers the calls that took at least BLOCK_MS, as [name, ms, ms from start(), the call's
//   start], the longest first; the start is in performance.now()'s time, so it compares with a long task's startTime. A press's
//   long task names its cause there (the blit's drawImage waiting for the GPU, or a link or compile call).
const ITER = 120;
const W = 1200, H = 800;
const BLOCK_MS = 25;

const gpuProbeSource = `(() => {
  const c = document.createElement('canvas'); c.width = ${W}; c.height = ${H};
  const gl = c.getContext('webgl2'); if (!gl) return false;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\\nin vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; out vec4 o; void main() { float s = gl_FragCoord.x * .001; for (int i = 0; i < ${ITER}; i++) s = sin(s * 1.7 + float(i)) * cos(s + .3); o = vec4(s, s, s, 1.); }'));
  gl.linkProgram(p); gl.useProgram(p);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.viewport(0, 0, ${W}, ${H});
  const px = new Uint8Array(4);
  window.__gpuProbe = () => { const t = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round(performance.now() - t); };
  // (n draws of the probe's frame queued with no read: work for the GPU that the page's next canvas copy waits on where the GPU is
  // shared and software, llvmpipe's CPU threads; a hardware GPU's copy need not wait on it)
  window.__gpuQueue = (n) => { for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); };
  window.__gpuProbe(); window.__gpuProbe();
  return true;
})()`;

// rendererSource: the renderer's name and vendor (WEBGL_debug_renderer_info's unmasked ones, else RENDERER and VENDOR) and
// whether either names a software renderer (test/lib/software_gl.js), where the GPU is CPU threads the page shares
const rendererSource = `(() => { try {
  const g = document.createElement('canvas').getContext('webgl2'), d = g.getExtension('WEBGL_debug_renderer_info');
  const name = String(g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER)), vendor = String(g.getParameter(d ? d.UNMASKED_VENDOR_WEBGL : g.VENDOR));
  return { renderer: name, vendor, software: ${SOFTWARE_GL}.test(name + ' ' + vendor) };
} catch (e) { return { renderer: String(e), software: false }; } })()`;

const blockingSource = `(() => {
  const protos = [['gl', WebGL2RenderingContext.prototype], ['2d', CanvasRenderingContext2D.prototype]];
  let saved = [], calls = [], t0 = 0;
  window.__blocking = {
    start: () => {
      calls = []; t0 = performance.now(); saved = [];
      for (const [tag, proto] of protos) for (const k of Object.getOwnPropertyNames(proto)) {
        const d = Object.getOwnPropertyDescriptor(proto, k);
        if (!d || typeof d.value !== 'function' || k === 'constructor') continue;
        const f = d.value; saved.push([proto, k, f]);
        proto[k] = function () { const t = performance.now(), r = f.apply(this, arguments), dt = performance.now() - t; if (dt >= ${BLOCK_MS}) calls.push([tag + '.' + k, Math.round(dt), Math.round(t - t0), Math.round(t)]); return r; };
      }
      return 1;
    },
    stop: () => { for (const [proto, k, f] of saved) proto[k] = f; saved = []; return calls.sort((a, b) => b[1] - a[1]); },
  };
  return 1;
})()`;

module.exports = { gpuProbeSource, blockingSource, rendererSource, BLOCK_MS };
