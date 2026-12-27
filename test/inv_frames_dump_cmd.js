// A writer, no verdict (#3630): the glide frames of a few scenes, each held still mid-glide at full and at half resolution,
// written byte for byte to CMW_FRAMES_OUT, so that two builds' frames can be compared (test/inv_frames_compare.js). Run it
// in each build's checkout with the same window: `CMW_FRAMES_OUT=<dir> node ci/browser.js --only inv_frames_dump
// --include-excluded`, then `node test/inv_frames_compare.js <dir a> <dir b>`.
// Each scene on a page of its own: a glide to its last plane and back first, so that every program the frames draw is
// linked and warm; then, for each place x of the scene, the thread at rest on plane floor(x), the glide clock fixed
// (GLIDE_MS a frame) and a glide to the next plane, frozen (FREEZE ms a frame) by a page callback in the first animation
// frame whose thread is at x or past it, so that the frozen frame is the same frame of the glide in either build. The
// frame is read forced at full resolution, then at half (__cmwSteps({ half })), each once two reads agree. The view is bare
// (the colour layer alone, no outlines or paths over it). Each frame's
// record: the thread's place and the glide's record (u, path, half), the size, the bytes' sha256 (and the bytes in a
// file), and the inverse programs' buffer classes drawn while it was held (the B a draw keeps: a program's IX_B, or its
// uIxBn where it has one and that is set), read by a recorder of every linked program's fragment text, and the frame's cost
// (ms: the median of three __cmwTime(TIME_N) reads, each the left pane drawn and read back TIME_N times), after the bytes.
// The scenes: z³ on two discs (steps_arrive_cold_cmd.js's op, opacity 0.85: the B 5 class, and the rotation's tie frames
// with the keep band: B 8), the same at opacity 0.3 (B 8 by opacity), the Mountain King (mk, opacity 0.85, and 0.55), and
// exp of the left half-plane at opacity 0.55 (more covering candidates than B 5 keeps: B 5 and B 8 draw it apart).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const crypto = process.mainModule.require('crypto');
const OUT = (typeof process !== 'undefined' && process.env.CMW_FRAMES_OUT) || '';
ok('CMW_FRAMES_OUT names a directory to write to', !!OUT, OUT);
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const GLIDE_MS = 40, FREEZE = 1e-9, TIME_N = 10;
const RECORDER = `(() => {
  const R = window.__ib = { B: new WeakMap(), drawn: {} };
  const P = WebGL2RenderingContext.prototype, link = P.linkProgram;
  P.linkProgram = function (p) {
    for (const s of this.getAttachedShaders(p) || []) {
      if (this.getShaderParameter(s, this.SHADER_TYPE) !== this.FRAGMENT_SHADER) continue;
      const m = /const int IX_B = (\\d+);/.exec(this.getShaderSource(s) || '');
      if (m) R.B.set(p, +m[1]);
    }
    return link.apply(this, arguments);
  };
  for (const k of ['drawArrays', 'drawElements']) {
    const f = P[k];
    P[k] = function () {
      const p = this.getParameter(this.CURRENT_PROGRAM), b = p && R.B.get(p);
      if (b) {
        const l = this.getUniformLocation(p, 'uIxBn'), n = l ? this.getUniform(p, l) : 0;
        const key = (n > 0 ? n : b) + (n > 0 ? ' (B' + b + ' program)' : '');
        R.drawn[key] = (R.drawn[key] || 0) + 1;
      }
      return f.apply(this, arguments);
    };
  }
})()`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: RECORDER });
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const OP = { v3: true, v4: true, v5: true, v6: true, alpha: 0.85,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 }, sv: { scope: 'in' } };
const MK = { v3: true, v4: true, v5: true, v6: true, dc: 'enhanced', alpha: 0.85, pattern: 'phase', lines: true, unit: true,
  shapes: [{ id: 's1', kind: 'formula', ci: 0, visible: true, expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', ci: 1, visible: true, a: [0, 0.8], b: [1, 0.8] },
    { id: 's3', kind: 'point', ci: 2, visible: true, p: [0, 0], label: 'z₀', num: 0 }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  nextId: 4, focus: 0, srcView: { cx: 0, cy: 0, s: 52 }, sv: { at: 0, T: -1, scope: 'in', surf: 'plane' } };
// (exp of the left half-plane: every member z + 2 pi i k of a point covers it, so a pixel has more covering candidates than
// the B 5 class keeps: at opacity 0.55, K is 7, which B 5 composites through its transmittance and B 8 keeps)
const EX = { v3: true, v4: true, v5: true, v6: true, alpha: 0.55, shapes: [{ id: 's1', kind: 'formula', ci: 0, visible: true, expr: '\\Re z<0' }],
  steps: [{ type: 'exp', params: {}, on: true }], nextId: 4, focus: 0, srcView: { cx: 0, cy: 0, s: 52 }, sv: { at: 0, T: -1, scope: 'in', surf: 'plane' } };
const SCENES = [
  { id: 'op', st: OP, last: 1, xs: [0.2, 0.45, 0.7, 0.9] },
  { id: 'op30', st: Object.assign({}, OP, { alpha: 0.3 }), last: 1, xs: [0.3, 0.6, 0.85] },
  { id: 'mk', st: MK, last: 2, xs: [0.3, 0.7, 1.3, 1.7] },
  { id: 'mk55', st: Object.assign({}, MK, { alpha: 0.55 }), last: 2, xs: [0.7, 1.3] },
  { id: 'ex55', st: EX, last: 1, xs: [0.3, 0.7] },
];
// (a frame grab kept in the page, brought out as its bytes, as held_frames.js's keep does)
const bytesOf = async (tag) => {
  const b64 = await ev(`(() => { const P = (window.__heldPx || {})[${JSON.stringify(tag)}]; if (!P) return ''; let s = ''; for (let i = 0; i < P.length; i += 0x8000) s += String.fromCharCode.apply(null, P.subarray(i, i + 0x8000)); return btoa(s); })()`);
  return b64 ? Buffer.from(b64, 'base64') : null;
};
const half = () => ev('(h => h ? h.frames : { half: 0, full: 0 })(__cmwSteps().half)');
await view(1200, 800, false, false);
info.renderer = await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()");
const recs = [];
for (const sc of SCENES) {
  await loadView('steps', 'invfd' + sc.id + Date.now(), sc.st);
  ok(`${sc.id}: ready`, (await settled({ max: 120000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' })).ok, null);
  // (the colour layer alone, bare: the inverse pass's picture, without the outlines and the paths of the points over it, which
  // idle jobs refine as they find them, so that a frame may hold more of them in one build than in the other)
  await ev("__cmwSet('paths', false); __cmwSteps({ bare: true }); 1");
  // (every program the frames draw, linked and warm: the glide there and back, at the app's own clock)
  await ev(`__cmwSteps({ go: ${sc.last} }); 1`);
  await settled({ max: 120000, until: `!__cmwSteps().moving && Math.abs(__cmwSvX() - ${sc.last}) < 1e-6` });
  await ev('__cmwSteps({ go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  info.renderer = info.renderer || await ev("(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()");
  for (const x of sc.xs) {
    const a = Math.floor(x);
    await ev(`__cmwSteps({ half: null, clock: 0, go: ${a}, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await settled({ max: 60000 });
    await ev(`(() => { const F = window.__fz = { at: ${x}, done: false };
      const tick = () => { if (F.done) return; if (__cmwSvX() >= F.at) { __cmwSteps({ clock: ${FREEZE} }); F.done = true; F.x = __cmwSvX(); return; } requestAnimationFrame(tick); };
      __cmwSteps({ clock: ${GLIDE_MS} }); requestAnimationFrame(tick); __cmwSteps({ go: ${a + 1} }); return 1; })()`);
    const fr = await settled({ max: 120000, until: '__fz.done', only: true });
    ok(`${sc.id} x ${x}: frozen`, fr.ok, fr);
    await settled({ max: 60000 });
    for (const [k, o] of [['full', 'false'], ['half', 'true']]) {
      const h0 = await half();
      await ev(`__cmwSteps({ half: ${o} }); window.__ib.drawn = {}; 1`);
      await settled({ max: 60000, until: `(h => !h || h.frames.${k} > ${h0[k]} + 2)(__cmwSteps().half)` });
      await settled({ max: 60000 });
      const tag = `${sc.id}_${x}_${k}`;
      const still = await grab(tag);
      ok(`${tag}: the frame is still`, still, null);
      const meta = await ev(`(() => { const g = __cmwSteps().glide, c = document.getElementById('canvasL'); return { x: window.__fz.x, xNow: __cmwSvX(), u: g && g.u, path: g && g.path, half: g && !!g.half, size: [c.width, c.height], drawn: Object.assign({}, window.__ib.drawn) }; })()`);
      const buf = await bytesOf(tag);
      meta.sha = buf ? crypto.createHash('sha256').update(buf).digest('hex') : null;
      // (the held frame's cost: the left pane drawn TIME_N times and read back, __cmwTime, three times; their median, ms)
      const ms = [];
      for (let i = 0; i < 3; i++) ms.push(await ev(`__cmwTime(${TIME_N}).left`));
      meta.ms = ms.sort((p, q) => p - q)[1];
      if (buf && OUT) fs.writeFileSync(path.join(OUT, tag + '.rgba'), buf);
      recs.push(Object.assign({ tag }, meta));
      await ev(`delete window.__heldPx[${JSON.stringify(tag)}]; 1`);
    }
    await ev('__cmwSteps({ half: null }); 1');
  }
}
info.frames = recs;
if (OUT) fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify({ renderer: info.renderer, frames: recs }, null, 1));
return { pass: !fails.length, fails, info };
