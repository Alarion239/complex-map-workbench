// #4203 probe (scratch, not a suite): profile the long frames after a source-view change at rest in Landscape, and time a
// Play press during them against a calm one. Mode from window name: PROFILE (GL call timing, CPU profile, GPU trace) and
// pairs of T/C presses.
const fails = [], info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const QUIET = `!__cmwSteps().moving && __cmwSvX() === 1 && ${UNHELD} && !__cmwLandPoleState().pending && !__cmwLandPoleState().fading`;
const loadAvg = () => +fs.readFileSync('/proc/loadavg', 'utf8').split(' ')[0];
const MODE = process.env.R4203_MODE || 'profile', PAIRS = +(process.env.R4203_PAIRS || 2), DELAY = +(process.env.R4203_DELAY || 1000);
info.mode = MODE;
const open = async (tag) => {
  const ns = `r4203${tag}${Date.now()}`;
  await view(1200, 800, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev('__cmwExample(24), 1');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  await wordsOff();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 0, now: true, clock: 0 }); 1`);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ go: 1, now: true }), 1');
  await settled({ max: 120000, until: QUIET });
  await ev(rAF2);
  await sleep(1500);
  await settled({ max: 120000, until: QUIET });
};
info.drawnBy = null;
const zoom = async () => {
  const v = await evJson('JSON.stringify(__cmwFigureState().srcView)');
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${v.s * 0.9} }), 1`);
};
// frame recorder + GL call timer (calls bucketed by the rAF frame they ran in)
const INSTR = `(() => {
  const R = window.__R = { on: false, frame: 0, frames: [], t0: 0 };
  const P = WebGL2RenderingContext.prototype;
  const DRAW = new Set(['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']);
  for (const k of Object.getOwnPropertyNames(P)) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    if (!d || typeof d.value !== 'function' || k === 'constructor') continue;
    const f = d.value;
    P[k] = function (...a) {
      if (!R.on) return f.apply(this, a);
      const t = performance.now(); const r = f.apply(this, a); const dt = performance.now() - t;
      const fr = R.frames[R.frame] || (R.frames[R.frame] = { by: {}, draws: 0, verts: 0, big: [] });
      const e = fr.by[k] || (fr.by[k] = [0, 0]); e[0]++; e[1] += dt;
      if (DRAW.has(k)) { fr.draws++; const n = k.startsWith('drawArrays') ? a[2] : a[1]; const inst = k.endsWith('Instanced') ? a[a.length - 1] : 1; fr.verts += n * inst; }
      if (dt > 30) fr.big.push([k, Math.round(dt), Math.round(t - R.t0), new Error().stack.split('\\n').slice(2, 7).map((s) => s.trim().replace(/https?:\\/\\/[^/]+\\//, '')).join(' < ')]);
      return r;
    };
  }
  const tick = (ts) => { if (!R.on) return; const fr = R.frames[R.frame] || (R.frames[R.frame] = { by: {}, draws: 0, verts: 0, big: [] }); fr.end = performance.now() - R.t0; R.frame++; requestAnimationFrame(tick); };
  R.start = () => { R.on = true; R.t0 = performance.now(); R.frame = 0; R.frames = []; requestAnimationFrame(tick); };
  R.stop = () => { R.on = false; let prev = 0; return R.frames.map((f, i) => { const o = Object.assign({ i, dur: Math.round(((f && f.end) || prev) - prev) }, f || {}); prev = (f && f.end) || prev; return o; }); };
  return 1;
})()`;

// GPU split: each TF pass and each draw of over 50k vertices is drained before and after (a 4-byte getBufferSubData,
// a full finish) and the after-wait is its GPU time; labelled by the calling functions
const GPUSPLIT = `(() => {
  const R = window.__G = { on: false, frame: 0, frames: [] };
  const P = WebGL2RenderingContext.prototype, o = {};
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'endTransformFeedback', 'enable', 'disable', 'readPixels']) o[k] = P[k];
  let buf = null, discard = false;
  const sync = (gl) => { const t = performance.now(); if (!buf) { buf = gl.createBuffer(); const prev = gl.getParameter(gl.COPY_WRITE_BUFFER_BINDING); gl.bindBuffer(gl.COPY_WRITE_BUFFER, buf); gl.bufferData(gl.COPY_WRITE_BUFFER, 16, gl.STREAM_READ); gl.bindBuffer(gl.COPY_WRITE_BUFFER, prev); } const prev = gl.getParameter(gl.COPY_READ_BUFFER_BINDING); gl.bindBuffer(gl.COPY_READ_BUFFER, buf); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, new Float32Array(1)); gl.bindBuffer(gl.COPY_READ_BUFFER, prev); return performance.now() - t; };
  const fr = () => R.frames[R.frame] || (R.frames[R.frame] = { items: {}, pre: 0, n: 0 });
  const lab = () => new Error().stack.split('\\n').slice(3, 6).map((s) => (/at (\\S+)/.exec(s) || [0, '?'])[1]).join('<');
  P.enable = function (c) { if (c === this.RASTERIZER_DISCARD) discard = true; return o.enable.call(this, c); };
  P.disable = function (c) { if (c === this.RASTERIZER_DISCARD) discard = false; return o.disable.call(this, c); };
  const wrapDraw = (k) => { P[k] = function (...a) {
    const inst = k.endsWith('Instanced') ? a[a.length - 1] : 1, n = (k.startsWith('drawArrays') ? a[2] : a[1]) * inst;
    if (!R.on || discard || n < 50000) return o[k].apply(this, a);
    const f = fr(); f.pre += sync(this); const r = o[k].apply(this, a); const dt = sync(this);
    const L = 'draw ' + lab(); const e = f.items[L] || (f.items[L] = [0, 0, 0]); e[0]++; e[1] += n; e[2] += dt; return r; }; };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) wrapDraw(k);
  // a TF pass: the draw inside begin/end is queued; drained at its end
  P.endTransformFeedback = function () { const r = o.endTransformFeedback.call(this); if (!R.on) return r; const f = fr(); const dt = sync(this); const L = 'tf ' + lab(); const e = f.items[L] || (f.items[L] = [0, 0, 0]); e[0]++; e[2] += dt; return r; };
  const B = P.beginTransformFeedback; P.beginTransformFeedback = function (m) { if (R.on) fr().pre += sync(this); return B.call(this, m); };
  const tick = () => { if (!R.on) return; const f = fr(); f.end = performance.now() - R.t0; R.frame++; requestAnimationFrame(tick); };
  R.start = () => { R.on = true; R.t0 = performance.now(); R.frame = 0; R.frames = []; requestAnimationFrame(tick); };
  R.stop = () => { R.on = false; let prev = 0; return R.frames.map((f, i) => { const d = Math.round(((f && f.end) || prev) - prev); prev = (f && f.end) || prev; return { i, dur: d, pre: Math.round((f && f.pre) || 0), items: Object.entries((f && f.items) || {}).map(([k, v]) => [k, v[0], v[1], Math.round(v[2])]) }; }).filter((f) => f.dur > 60); };
  return 1;
})()`;

// every GL call drained after (a 4-byte getBufferSubData through the original methods): calls whose drain took > 3 ms
const GPUALL = `(() => {
  const R = window.__A = { on: false, frame: 0, frames: [] };
  const P = WebGL2RenderingContext.prototype, o = {};
  for (const k of Object.getOwnPropertyNames(P)) { const d = Object.getOwnPropertyDescriptor(P, k); if (d && typeof d.value === 'function' && k !== 'constructor') o[k] = d.value; }
  let buf = null;
  const sync = (gl) => { const t = performance.now(); if (!buf) { buf = o.createBuffer.call(gl); const pw = o.getParameter.call(gl, gl.COPY_WRITE_BUFFER_BINDING); o.bindBuffer.call(gl, gl.COPY_WRITE_BUFFER, buf); o.bufferData.call(gl, gl.COPY_WRITE_BUFFER, 16, gl.STREAM_READ); o.bindBuffer.call(gl, gl.COPY_WRITE_BUFFER, pw); } const pr = o.getParameter.call(gl, gl.COPY_READ_BUFFER_BINDING); o.bindBuffer.call(gl, gl.COPY_READ_BUFFER, buf); o.getBufferSubData.call(gl, gl.COPY_READ_BUFFER, 0, new Float32Array(1)); o.bindBuffer.call(gl, gl.COPY_READ_BUFFER, pr); return performance.now() - t; };
  const fr = () => R.frames[R.frame] || (R.frames[R.frame] = { items: {}, n: 0, sum: 0 });
  const lab = () => new Error().stack.split('\\n').slice(3, 6).map((s) => (/at (\\S+)/.exec(s) || [0, '?'])[1].replace(/^http.*?:(\\d+):\\d+$/, 'L$1')).join('<');
  const skip = /^(get|is|uniform|bind|use|vertexAttrib|enable|disable|activeTexture|pixelStorei|blendFunc|depth|stencil|colorMask|viewport|scissor|clearColor|clearDepth|cullFace|frontFace|polygonOffset|create|delete|flush|finish|fenceSync|clientWaitSync|drawBuffers|readBuffer)/;
  for (const k of Object.keys(o)) {
    if (skip.test(k)) continue;
    const f = o[k];
    P[k] = function (...a) { if (!R.on || R.busy) return f.apply(this, a); R.busy = true; const r = f.apply(this, a); const dt = sync(this); R.busy = false; const F = fr(); F.n++; F.sum += dt; if (dt > 3) { const L = k + ' ' + lab(); const e = F.items[L] || (F.items[L] = [0, 0]); e[0]++; e[1] += dt; } return r; };
  }
  // 2D drawImage of the GL canvas (the blit): timed as is
  const C = CanvasRenderingContext2D.prototype, di = C.drawImage;
  C.drawImage = function (...a) { if (!R.on || !(a[0] instanceof HTMLCanvasElement)) return di.apply(this, a); const t = performance.now(); const r = di.apply(this, a); const dt = performance.now() - t; const F = fr(); const L = 'drawImage2D ' + this.canvas.id; const e = F.items[L] || (F.items[L] = [0, 0]); e[0]++; e[1] += dt; return r; };
  const tick = () => { if (!R.on) return; const f = fr(); f.end = performance.now() - R.t0; R.frame++; requestAnimationFrame(tick); };
  R.start = () => { R.on = true; R.t0 = performance.now(); R.frame = 0; R.frames = []; requestAnimationFrame(tick); };
  R.stop = () => { R.on = false; let prev = 0; return R.frames.map((f, i) => { const d = Math.round(((f && f.end) || prev) - prev); prev = (f && f.end) || prev; return { i, dur: d, calls: f ? f.n : 0, drained: Math.round(f ? f.sum : 0), items: Object.entries((f && f.items) || {}).map(([k, v]) => [k, v[0], Math.round(v[1])]).sort((x, y) => y[2] - x[2]).slice(0, 25) }; }).filter((f) => f.dur > 100); };
  return 1;
})()`;
const summarizeProfile = (prof) => {
  const byId = new Map(prof.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of prof.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const dts = prof.timeDeltas, self = new Map(), incl = new Map();
  const nm = (n) => `${n.callFrame.functionName || '(anon)'} ${(n.callFrame.url || '').replace(/^.*\//, '')}:${n.callFrame.lineNumber + 1}`;
  for (let i = 0; i < prof.samples.length; i++) {
    const dt = (dts[i + 1] || 0) / 1000; let id = prof.samples[i];
    const n = byId.get(id); self.set(nm(n), (self.get(nm(n)) || 0) + dt);
    const seen = new Set();
    while (id != null) { const k = nm(byId.get(id)); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } id = parent.get(id); }
  }
  const top = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([a, b]) => [a, Math.round(b)]);
  return { self: top(self, 30), incl: top(incl, 45) };
};
// press timing: keydown capture listener; first frame with x off 1
const ARM = `(() => { window.__pressRec = null; const rec = { t0: 0, t1: 0, trace: [], frames: [] }; let last = performance.now(); const fl = (t) => { if (rec.t1) return; rec.frames.push(Math.round(t - last)); last = t; requestAnimationFrame(fl); }; requestAnimationFrame(fl); window.addEventListener('keydown', (e) => { if (rec.t0 || e.key.toLowerCase() !== 'k') return; rec.t0 = performance.now(); rec.pending = __cmwLandPoleState().pending; rec.rf0 = __cmwLandRf().passes; setTimeout(() => { const s = __cmwSteps(); rec.after0 = [Math.round(performance.now() - rec.t0), s.gating, s.play, s.ready.ready, s.moving]; }, 0); const tick = () => { const s = __cmwSteps(); rec.trace.push([Math.round(performance.now() - rec.t0), s.gating, s.play, s.ready.ready, s.moving, __cmwLandRf().passes, __cmwLandPoleState().pending]); if (Math.abs(s.x - 1) > 1e-6) { rec.t1 = performance.now(); rec.t1e = performance.timeOrigin + rec.t1; rec.t0e = performance.timeOrigin + rec.t0; window.__pressRec = rec; return; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }, { capture: true }); return 1; })()`;
const press = async (tag, change, delay = 1000) => {
  await open(tag);
  const l = loadAvg();
  await ev(ARM);
  if (change) await zoom();
  const tz = Date.now();
  await sleep(delay);
  const tIntend = Date.now();
  await key('k');
  await settled({ max: 60000, panes: false, until: '!!window.__pressRec' });
  const p = await evJson('JSON.stringify(window.__pressRec)');
  return { tag, load: l, wait: Math.round(p.t1e - tIntend), keyLate: Math.round(p.t0e - tIntend), handlerToGlide: Math.round(p.t1 - p.t0), afterZoom: tIntend - tz, pendingAtKey: p.pending, after0: p.after0, rf0: p.rf0, trace: p.trace.slice(0, 12), longest: Math.max(...p.frames), frames: p.frames.slice(-30) };
};
if (MODE === 'rest') {
  // the zoom at rest, no press: from the zoom to the last picture the pane changes to (the refined one), and the longest frame
  info.rest = [];
  for (let i = 0; i < PAIRS; i++) {
    await open('Z' + i);
    const l = loadAvg();
    await ev(`(() => { const cv = document.getElementById('canvasL'), x = cv.getContext('2d'); const R = window.__rz = { pics: [], frames: [], on: true, last: performance.now() };
      const tick = () => { if (!R.on) return; const now = performance.now(); R.frames.push(Math.round(now - R.last)); R.last = now; const d = new Uint32Array(x.getImageData(0, 0, cv.width, cv.height).data.buffer); let h = 2166136261;
        for (let j = 0; j < d.length; j++) h = Math.imul(h ^ d[j], 16777619) >>> 0;
        const l = R.pics[R.pics.length - 1]; if (!l || l[0] !== h) R.pics.push([h, Math.round(now)]); requestAnimationFrame(tick); };
      requestAnimationFrame(tick); return 1; })()`);
    await ev(rAF2);
    const t0 = await ev('performance.now()');
    await zoom();
    await sleep(1500);
    await settled({ max: 120000, until: QUIET + ' && Object.keys(__cmwLandRf().grids).length > 0' });
    await sleep(1000);
    const R = await evJson('JSON.stringify((__rz.on = false, __rz))');
    info.rest.push({ load: l, refinedMs: Math.round(R.pics[R.pics.length - 1][1] - t0), pics: R.pics.length, longest: Math.max(...R.frames.slice(2)) });
  }
} else if (MODE === 'redraw') {
  await open('R');
  info.load = loadAvg();
  await ev(`(() => { const C = CanvasRenderingContext2D.prototype, di = C.drawImage; window.__D = []; C.drawImage = function (...a) { if (!(a[0] instanceof HTMLCanvasElement) || this.canvas.id !== 'canvasL') return di.apply(this, a); const t = performance.now(); const r = di.apply(this, a); window.__D.push(Math.round(performance.now() - t)); return r; }; return 1; })()`);
  const one = async (tag, pre) => {
    await ev('window.__D = [], 1');
    if (pre) await ev(pre);
    const t = Date.now();
    await ev('__cmwHideStrokes(false), 1');
    await ev(rAF2); await sleep(800); await settled({ max: 60000, until: QUIET });
    const d = await evJson('JSON.stringify(window.__D)');
    const rf = await evJson('JSON.stringify((({ passes, pending }) => ({ passes, pending }))(__cmwLandRf()))');
    return { tag, blits: d, ms: Date.now() - t, rf };
  };
  info.redraws = [];
  info.redraws.push(await one('refined1'));
  info.redraws.push(await one('refined2'));
  info.redraws.push(await one('noCarryRf', 'GLR._lw = { noCarryRf: true }, 1'));
  info.redraws.push(await one('noCarryRf2'));
  info.redraws.push(await one('back', 'GLR._lw = null, 1'));
  // the zoom with the carried refinement off: the frames' blits
  await ev('GLR._lw = { noCarryRf: true }, window.__D = [], 1');
  await zoom(); await sleep(500); await settled({ max: 120000, until: QUIET });
  info.zoomNoRf = await evJson('JSON.stringify(window.__D)');
  await ev('GLR._lw = null, window.__D = [], 1');
  await ev('__cmwHideStrokes(false), 1'); await sleep(1500); await settled({ max: 120000, until: QUIET });
  info.afterOn = await evJson('JSON.stringify(window.__D)');
  info.lw = await evJson('JSON.stringify(GLR._lw || null)');
} else if (MODE === 'gpuall') {
  await open('A');
  info.load = loadAvg();
  await ev(GPUALL);
  await ev('__A.start(), 1');
  await zoom();
  await sleep(500);
  await settled({ max: 120000, until: QUIET });
  info.aframes = await evJson('JSON.stringify(__A.stop())');
} else if (MODE === 'gpu') {
  await open('G');
  info.load = loadAvg();
  await ev(GPUSPLIT);
  await ev('__G.start(), 1');
  await zoom();
  await sleep(500);
  await settled({ max: 120000, until: QUIET });
  info.gframes = await evJson('JSON.stringify(__G.stop())');
} else if (MODE === 'profile') {
  await open('P');
  info.drawnBy = await ev('(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; })()');
  info.load = loadAvg();
  info.rfBefore = await evJson('JSON.stringify(typeof __cmwLandRf === "function" ? __cmwLandRf() : null)');
  info.stateBefore = await evJson('JSON.stringify(__cmwLandPoleState())');
  await ev(INSTR);
  await send('Profiler.enable', {});
  await send('Profiler.setSamplingInterval', { interval: 500 });
  const stopTrace = await browserTrace(['toplevel', 'gpu', 'disabled-by-default-gpu.service', 'disabled-by-default-gpu.decoder']);
  await send('Profiler.start', {});
  await ev('__R.start(), 1');
  const tz = Date.now();
  await zoom();
  const st = [];
  // the pole state as it goes (each ev waits while the main thread is blocked)
  for (let i = 0; i < 40 && Date.now() - tz < 15000; i++) { st.push([Date.now() - tz, await evJson('JSON.stringify((({ pending, fading }) => ({ pending, fading }))(__cmwLandPoleState()))')]); await sleep(150); }
  await settled({ max: 120000, until: QUIET });
  info.quietAfter = Date.now() - tz;
  info.poleStates = st;
  const frames = await evJson('JSON.stringify(__R.stop())');
  const { profile } = await send('Profiler.stop', {});
  const evs = await stopTrace();
  info.frames = frames.map((f) => ({ i: f.i, end: Math.round(f.end || 0), dur: f.dur, draws: f.draws, verts: f.verts, gl: Object.entries(f.by || {}).filter(([, v]) => v[1] > 2).sort((a, b) => b[1][1] - a[1][1]).slice(0, 8).map(([k, v]) => `${k} x${v[0]} ${Math.round(v[1])}ms`), big: f.big }));
  info.longFrames = info.frames.filter((f) => f.dur > 100);
  info.frames = info.frames.map((f) => `${f.i}@${f.end}:${f.dur}ms d${f.draws} v${f.verts}`);
  info.profile = summarizeProfile(profile);
  info.rfAfter = await evJson('JSON.stringify(typeof __cmwLandRf === "function" ? __cmwLandRf() : null)');
  // trace: long events (> 40 ms) by process/thread and name
  const names = {};
  for (const e of evs) if (e.ph === 'M' && e.name === 'thread_name') names[e.pid + ':' + e.tid] = e.args.name;
  const longs = evs.filter((e) => e.ph === 'X' && e.dur > 40000).map((e) => [names[e.pid + ':' + e.tid] || e.pid + ':' + e.tid, e.name, Math.round(e.dur / 1000), Math.round(e.ts / 1000)]);
  longs.sort((a, b) => a[3] - b[3]);
  const t0 = longs.length ? longs[0][3] : 0;
  info.traceLong = longs.map((l) => `${l[0]} | ${l[1]} | ${l[2]}ms @${l[3] - t0}`).slice(0, 120);
  info.traceCount = evs.length;
} else {
  info.pairs = [];
  for (let i = 1; i <= PAIRS; i++) { info.pairs.push(await press('T' + i, true, DELAY)); info.pairs.push(await press('C' + i, false, 0)); }
  info.drawnBy = await ev('(() => { const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; })()');
}
return { pass: !fails.length, fails, info };
