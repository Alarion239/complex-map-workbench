// #3588 probe (scratch, not committed): steps_opacity's scene up to the plane-1 click, then every 50 ms the parts of the
// settle condition (stage, moving, svFixed) and the page's other jobs, each change kept with its time; long tasks.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || '8793';
const info = { runs: [] };
await view(1200, 800, false, false);
const N = +((typeof process !== 'undefined' && process.env.PROBE_N) || 1);
for (let k = 0; k < N; k++) {
  const ns = 'svpr' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true,
    shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
    steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-wholemap')` });
  await ev(`document.querySelector('.sv-cp').click(); 1`);
  await settled({});
  const rec = `(() => {
    const R = window.__pr = { t0: performance.now(), ch: [], long: [], last: {}, done: null };
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push([Math.round(e.startTime - R.t0), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: false }); } catch (e) { R.noLong = String(e); }
    const snap = () => {
      const s = __cmwSteps(), g = __cmwPaneStatus ? __cmwPaneStatus('L') : null;
      return { stage: s.stage, moving: !!s.moving, gating: !!s.gating, anim: !!s.anim, play: s.play, x: +(+s.x).toFixed(3), fixed: !!__cmwSvFixed(),
        ready: s.ready ? !!s.ready.ready : null, invWarm: !!s.invWarm, invJobs: (s.invJobs || []).length, pend: g ? !!g.pending : null, comp: g ? !!g.compiling : null,
        led: (document.getElementById('leftLed') || {}).className || null,
        parts: s.ready && s.ready.parts ? Object.entries(s.ready.parts).filter(([k, v]) => v.done < v.total).map(([k, v]) => k + ' ' + v.done + '/' + v.total).join(', ') : null };
    };
    const tick = () => {
      const t = Math.round(performance.now() - R.t0), v = snap();
      for (const k of Object.keys(v)) if (JSON.stringify(v[k]) !== JSON.stringify(R.last[k])) R.ch.push([t, k, v[k]]);
      R.last = v;
      if (R.done == null && v.stage === 1 && !v.moving && v.fixed) R.done = t;
      if (t > 25000 || (R.done != null && t > R.done + 1500)) { clearInterval(R.iv); R.end = t; }
    };
    // (every GLR method's call over 200 ms, by name)
    R.slow = []; R.in = []; R.warm = [];
    for (const k of Object.keys(GLR)) { const f = GLR[k]; if (typeof f !== 'function' || f.__pr) continue;
      const w = function () { const a = performance.now(); R.in.push(k); try { return f.apply(this, arguments); } finally { R.in.pop(); const d = performance.now() - a; if (d > 200) R.slow.push([k, Math.round(a - R.t0), Math.round(d)]);
        if (k === 'warmInverse' || k === 'wantHalf' || k === 'wantHalfSince') { const s = __cmwSteps(); R.warm.push([k, Math.round(a - R.t0), Math.round(d), Array.from(arguments).map(String).join(','), !!s.moving, !!s.anim, !!s.gating, (new Error().stack || '').split('\\n').slice(2, 7).map((l) => l.trim().replace(/https?:[^ )]*\\//, '')).join(' < ')]); } } };
      w.__pr = true; GLR[k] = w; }
    // (each draw call timed with gl.finish() after it, from the click on: its program and the state it draws with)
    R.draws = []; R.progs = {};
    const P = WebGL2RenderingContext.prototype, hash = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
    const progOf = (gl) => { const p = gl.getParameter(gl.CURRENT_PROGRAM); if (!p) return null; if (p.__pr) return p.__pr;
      const sh = gl.getAttachedShaders(p) || [], src = sh.map((x) => gl.getShaderSource(x) || '').join('\\n'), id = hash(src);
      if (!R.progs[id]) R.progs[id] = { len: src.length, uni: Array.from(new Set((src.match(/uniform\\s+\\w+\\s+(\\w+)/g) || []).map((u) => u.split(/\\s+/).pop()))).slice(0, 12), defs: Array.from(new Set(src.match(/#define\\s+\\w+/g) || [])).slice(0, 8) };
      p.__pr = id; return id; };
    const stateOf = (gl) => { const fb = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), b = gl.isEnabled(gl.BLEND);
      return { fb: fb ? (fb.__id || (fb.__id = Math.random().toString(36).slice(2, 6))) : 'screen', blend: b ? [gl.getParameter(gl.BLEND_SRC_RGB), gl.getParameter(gl.BLEND_DST_RGB), gl.getParameter(gl.BLEND_SRC_ALPHA), gl.getParameter(gl.BLEND_DST_ALPHA), gl.getParameter(gl.BLEND_EQUATION_RGB)].join(',') : 'off',
        depth: gl.isEnabled(gl.DEPTH_TEST), stencil: gl.isEnabled(gl.STENCIL_TEST), cull: gl.isEnabled(gl.CULL_FACE), mask: gl.getParameter(gl.COLOR_WRITEMASK).map(Number).join(''), vp: Array.from(gl.getParameter(gl.VIEWPORT)).slice(2).join('x') }; };
    const G = GLR.gl;
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
      const f = G[k]; if (!f || f.__pr) continue;
      const w = function () { const a = performance.now(); const r = f.apply(this, arguments); const px = new Uint8Array(4); this.readPixels(0, 0, 1, 1, this.RGBA, this.UNSIGNED_BYTE, px); const d = performance.now() - a;
        if (d > 30) { const st = stateOf(this); R.draws.push([Math.round(a - R.t0), Math.round(d), k, progOf(this), st.fb, st.blend, st.depth, st.stencil, st.cull, st.mask, st.vp, R.in.join('>'), (new Error().stack || '').split('\\n').slice(2, 6).map((l) => l.trim().replace(/https?:[^ )]*\\//, '')).join(' < ')]); }
        return r; };
      w.__pr = true; G[k] = w; }
    R.own = Object.keys(G).filter((k) => /^draw/.test(k));
    R.glCanvas = [G.canvas.width, G.canvas.height, G.canvas.id || null, typeof G.finish, String(G.finish).slice(0, 60)];
    // (each 2D drawImage timed, synced by a one-pixel read: its target, source and compositing)
    R.d2 = [];
    const C2 = CanvasRenderingContext2D.prototype;
    for (const k of ['drawImage', 'putImageData', 'fill', 'stroke', 'fillRect', 'fillText']) {
      const f = C2[k]; if (!f || f.__pr) continue;
      const w = function () { const a = performance.now(); const r = f.apply(this, arguments); try { this.getImageData(0, 0, 1, 1); } catch (e) { /* tainted */ } const d = performance.now() - a;
        if (d > 30) { const src = arguments[0], c = this.canvas; R.d2.push([Math.round(a - R.t0), Math.round(d), k, c.id || c.className || 'off', c.width + 'x' + c.height, src && src.width ? (src.id || src.constructor.name) + ' ' + src.width + 'x' + src.height : null, this.globalCompositeOperation, +this.globalAlpha.toFixed(2), this.imageSmoothingEnabled, arguments.length, String(this.filter)]); }
        return r; };
      w.__pr = true; C2[k] = w; }
    R.iv = setInterval(tick, 50); tick();
    document.querySelector('#svStrip .sv-plane[data-i="1"]').click();
    return 1;
  })()`;
  await ev(rec);
  await settled({ max: 30000, panes: false, until: 'window.__pr && window.__pr.end != null' });
  const r = await ev('({ done: __pr.done, end: __pr.end, ch: __pr.ch, long: __pr.long, slow: __pr.slow, draws: __pr.draws, progs: __pr.progs, own: __pr.own, d2: __pr.d2, warm: __pr.warm, glCanvas: __pr.glCanvas, noLong: __pr.noLong || null })');
  info.runs.push(r);
}
return { pass: true, fails: [], info };
