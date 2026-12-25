// Raw readback of the NEWT ops' GPU output, for comparing two builds bit for bit (ci/newt_ab.js runs it on a base build
// and on a branch build and compares what it records). Scenes: the glide of the zeta step (a pole member), a plain NEWT
// step (the series), a seeded one (the inverse Joukowski map), a polynomial one (of degree 5: degrees 3 and 4 are the
// closed forms' RAT3 and RAT4 ops, with no NEWT op, which rat3 and rat4 record under Everywhere: Cardano's and Ferrari's
// roots, solved once per w), and the Douady-Hubbard map's under Everywhere (seeded, landed down
// the external ray, with the dual derivative), also zoomed onto the rim of its range, each at several places of its
// thread (and parked on plane 1), once per fresh page load. Every draw into a framebuffer is read back as it is drawn
// (the float target as float32; a one-row target, a table upload, is left out), and so is the inverse pass's draw into
// the canvas (where the members are applied and cover their pixels by their levels, the rim's among them), and each is
// hashed over its raw bits.
// The roots pass seeds each pass from the last one of the same size and view, at whatever t that was, and each pass moves
// its targets on (a held place never stops changing), so what a place shows depends on how many passes ran before, which
// timing decides. The record of a place inside the thread is therefore taken from a cold start: after a frame at another
// window width (another key), the first pass back at the first width seeds from nothing, and the record of each frame-sized
// target (the roots pass's, the carried colour targets) is its hashes over that pass and the PASSES - 1 after it, each
// asked for one at a time; a smaller target keeps its last hash, and the detour's own targets are left out. Parked, where no roots pass runs, the record is each
// target's last hash and the left canvas's pixels once the scene has settled. The page's idle warm-up jobs for the planes at rest
// draw other frames into the same targets (the last hash of a target smaller than a frame would then be theirs), so a place inside
// the thread is recorded with them put off (warmInv: false), once the glide's own programs are ready. A target smaller
// than a frame is recorded only from a program that holds the inverse ops (its uInv active: the inverse pass and the NEWT
// roots pass): the carried meshes' cache (its transform-feedback points, 4096 wide) draws such targets too, whenever its
// own jobs run, which timing decides, and it is not a NEWT op's output.
// Without CMW_NEWT_AB_OUT it checks that a scene's record is the same on two loads, that it read targets back (a blank
// target is marked '(blank)' in the info, not failed: a scene may draw a target that stays empty) and that a glide inside
// the thread took the inverse pass; with it, it also writes the records there, as JSON.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the full gate, as two runs, the series' places (plain)
// and the others' (others), each in a shard of its own, newt-ab and newt-ab-2 (ci/browser_suites.js, ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const OUT = process.env.CMW_NEWT_AB_OUT || '';
// (CMW_NEWT_AB_ONLY: a regex of the 'scene@x' records to take, the caller's narrowing; CMW_NEWT_AB_PART: the same, set by the run
// of ci/browser_suites.js, so that the caller's applies on top of it: a place is taken when it matches both)
const ONLY = process.env.CMW_NEWT_AB_ONLY ? new RegExp(process.env.CMW_NEWT_AB_ONLY) : null;
const PART = process.env.CMW_NEWT_AB_PART ? new RegExp(process.env.CMW_NEWT_AB_PART) : null;
// (CMW_NEWT_AB_RAW: a folder to write each float target's raw float32 data to, '<scene>@<x> <target>.f32')
const RAW = process.env.CMW_NEWT_AB_RAW || '';
// (the places of a thread: x is the plane index plus the glide's u)
const U = [0.25, 0.5, 0.75, 0.998];
const RECT = { id: 's1', kind: 'rect', a: [-3, -3], b: [3, 3] };
// (scope 'all': the steps view's Everywhere, where the Douady-Hubbard glide takes the inverse pass)
const SCENES = [
  { name: 'zeta', step: { type: 'zeta', params: {}, on: true }, shapes: [{ id: 's1', kind: 'rect', a: [1.5, -6], b: [5, 6] }], view: { cx: 3, cy: 0, s: 60 }, xs: [...U, 1] },
  { name: 'plain', step: { type: 'series', params: {}, on: true }, shapes: [RECT], view: { cx: 0, cy: 0, s: 60 }, xs: U },
  { name: 'seeded', step: { type: 'ijouk', params: {}, on: true }, shapes: [RECT], view: { cx: 0, cy: 0, s: 60 }, xs: U },
  { name: 'polynomial', step: { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true }, shapes: [RECT], view: { cx: 0, cy: 0, s: 60 }, xs: U },
  { name: 'dh', step: { type: 'dh', params: {}, on: true }, shapes: [], scope: 'all', view: { cx: 0, cy: 0, s: 60 }, xs: U },
  // (the same zoomed onto the rim of its range at t = 1/4, H_t(-2) = -2 + t: the pixels its members' rim level covers in part)
  { name: 'dhrim', step: { type: 'dh', params: {}, on: true }, shapes: [], scope: 'all', view: { cx: -1.75, cy: 0, s: 480 }, xs: [0.25] },
  // (the trigonometric glides: one step of a custom map through the inverse walk's series, as steps_glide_trig_first_cmd.js builds them; cos ×200 is centred on π/2, where cos z is near 0 and its arcsin's argument is inside the series' |w| < 0.1 (about 0 it stays near 1))
  { name: 'cos', step: { type: 'custom', params: { expr: '\\cos z', cut: 180 }, on: true }, shapes: [], scope: 'all', sheets: false, view: { cx: 0, cy: 0, s: 60 }, xs: [0.25] },
  { name: 'tan', step: { type: 'custom', params: { expr: '\\tan z', cut: 180 }, on: true }, shapes: [], scope: 'all', sheets: false, view: { cx: 0, cy: 0, s: 60 }, xs: [0.25] },
  { name: 'sinh', step: { type: 'custom', params: { expr: '\\sinh z', cut: 180 }, on: true }, shapes: [], scope: 'all', sheets: false, view: { cx: 0, cy: 0, s: 60 }, xs: [0.25] },
  { name: 'cosx200', step: { type: 'custom', params: { expr: '\\cos z', cut: 180 }, on: true }, shapes: [], scope: 'all', sheets: false, view: { cx: Math.PI / 2, cy: 0, s: 10400 }, xs: [0.25] },
  { name: 'rat3', step: { type: 'poly', params: { co: '1, 0, -2, 1' }, on: true }, shapes: [], scope: 'all', view: { cx: 0, cy: 0, s: 60 }, xs: U },
  { name: 'rat4', step: { type: 'poly', params: { co: '1, -3, -3, 11, -6' }, on: true }, shapes: [], scope: 'all', view: { cx: 0, cy: 0, s: 60 }, xs: U },
];
// (the record's sizes; the waits below say how they are used)
// (DETOUR_W: the detour's window width, near enough the first one's (1440) that the clip window stays the first width's: a pass
// draws its range and cut tests in that window (uWin), which a resize re-centres 200 ms after it (sourceViewChanged) only when
// the pane's box moved or resized past its thresholds (recentreClip: an aspect change of 0.15, a zoom of WIN_RETAKE_ZOOM). The
// pane is 848 px wide at 1440 and 768 at 1360, an aspect change of 0.09; at 1280 (688 px, 0.20) the first passes back drew in
// the detour's window and the later ones in the first's, so the pass that switched depended on timing)
const PASSES = 3, STABLE_FRAMES = 6, DETOUR_W = 1360, FRAME_MIN = 64;
// (the hash of a target's raw bits, in the hook and in the float record of the trigonometric series below)
const HASH = `const hash = (u) => { let a = 0x811c9dc5 | 0, b = 0x01000193 | 0; for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 0x01000193); b = Math.imul(b + u[i] | 0, 0x85ebca6b) ^ (b >>> 13); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); };`;
// Installed once per page: the hook of the draw calls; rec, the last hash of each target; seq, the hashes of each
// frame-sized target since the last draw of a frame-sized target at another size (so from a cold roots pass).
const HOOK = `(() => {
  if (window.__ab) return 1;
  const gl = GLR.gl, rec = {}, seq = {}, st = { on: false, frames: 0, changed: 0, size: '' };
  // (st.frames counts animation frames, st.changed is the frame at which a target's hash last changed)
  const tick = () => { st.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  ${HASH}
  const raw = {}, invOf = new WeakMap();
  // (a program that holds the inverse ops: its uInv is active)
  const isInv = (p) => { if (!p) return false; if (!invOf.has(p)) invOf.set(p, gl.getUniformLocation(p, 'uInv') !== null || gl.getUniformLocation(p, 'uInv[0]') !== null); return invOf.get(p); };
  const grab = (k, w, h, float, x0 = 0, y0 = 0) => { if ((w < ${FRAME_MIN} || h < ${FRAME_MIN}) && !isInv(gl.getParameter(gl.CURRENT_PROGRAM))) return; const buf = float ? new Float32Array(4 * w * h) : new Uint8Array(4 * w * h); gl.readPixels(x0, y0, w, h, gl.RGBA, float ? gl.FLOAT : gl.UNSIGNED_BYTE, buf); const u = new Uint32Array(buf.buffer); let blank = true; for (let i = 0; i < u.length; i++) if (u[i] !== u[0]) { blank = false; break; } const key = k + '|' + w + 'x' + h, hu = hash(u), was = rec[key]; if (!was || was.h !== hu) st.changed = st.frames; rec[key] = { h: hu, blank }; if (w >= ${FRAME_MIN} && h >= ${FRAME_MIN}) { if (st.size !== w + 'x' + h) { st.size = w + 'x' + h; for (const q of Object.keys(seq)) delete seq[q]; } (seq[key] = seq[key] || []).push({ h: hu, blank }); if (float && seq[key].length === ${PASSES}) raw[key] = buf; } else if (float) raw[key] = buf; };
  const capture = () => {
    const vp = gl.getParameter(gl.VIEWPORT), fb = gl.getParameter(gl.FRAMEBUFFER_BINDING), w = vp[2], h = vp[3];
    if (!(w > 0 && h > 0) || h < 2) return;
    // (the inverse pass's own draw into the canvas, where it applies the members and covers by their levels: the pane's
    // frame-sized viewport read back from the canvas, 8 bits a channel)
    if (!fb) {
      if (w < ${FRAME_MIN} || h < ${FRAME_MIN} || !isInv(gl.getParameter(gl.CURRENT_PROGRAM))) return;
      const rf = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      grab('canvas', w, h, false, vp[0], vp[1]);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rf);
      return;
    }
    const rb = gl.getParameter(gl.READ_BUFFER);
    for (let i = 0; i < 8; i++) {
      if (gl.getParameter(gl.DRAW_BUFFER0 + i) === gl.NONE) continue;
      const att = gl.COLOR_ATTACHMENT0 + i;
      const float = gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER, att, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE) === gl.FLOAT;
      gl.readBuffer(att);
      grab('fbo' + i + (float ? 'f' : 'b'), w, h, float);
    }
    gl.readBuffer(rb);
  };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced']) {
    const o = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...a) { o.apply(this, a); if (st.on && this === gl) { try { capture(); } catch (e) { rec.error = String(e); } } };
  }
  window.__ab = { rec, seq, st, raw };
  return 1;
})()`;
const stateOf = (sc) => Object.assign({ shapes: sc.shapes, steps: [sc.step], rightMode: 'image', srcView: sc.view }, sc.sheets === false ? { sheets: false } : {});
// (waits: the page's load, the scope's prestart, the page quiet once the hook is installed (no pane frame pending), the
// glide's frame at its place (u within GLIDE_U_TOL) with its programs warm (__cmwSteps().ready.ready, the wait for a held
// frame), no re-centre of the clip window pending (__cmwViewsBusy), the glide drawn at DETOUR_W and back, then each pass
// asked for, until every frame-sized target has PASSES, and again no re-centre pending;
// parked, STABLE_FRAMES animation frames in which no target changed. A target of at least FRAME_MIN × FRAME_MIN pixels is
// frame-sized)
const LOAD_MAX_MS = 60000, WARM_MAX_MS = 120000, GLIDE_MAX_MS = 90000, PASS_MAX_MS = 30000, GLIDE_U_TOL = 1e-9;
// (a scene is loaded LOADS_PER_SCENE times, a third only when the first two disagree: a software renderer's frame count varies)
const LOADS_PER_SCENE = 2;
const ready = () => settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwP === "function" && !!window.GLR' });
// the record of a scene at thread place x, from a fresh page load
const record = async (sc, x) => {
  await view(1440, 900, false);
  await loadView('steps', `ab${Date.now()}`, stateOf(sc));
  await ready();
  if (sc.scope) {
    await ev(`__cmwSteps({ scope: ${JSON.stringify(sc.scope)} }), 1`);
    await settled({ max: WARM_MAX_MS, until: '__cmwSteps().ready.ready' });
  }
  await ev(HOOK);
  await settled({ max: WARM_MAX_MS });
  // (a place inside the thread waits for the glide's frame there: the thread reaches x before that frame is drawn)
  const parked = x === Math.floor(x);
  const atX = parked ? `__cmwSteps().x === ${x}` : `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < ${GLIDE_U_TOL}; })()`;
  await ev(`__cmwSteps({ ${parked ? 'park' : 'x'}: ${x} }), 1`);
  await settled({ max: GLIDE_MAX_MS, until: atX });
  await settled({ max: GLIDE_MAX_MS, until: '__cmwSteps().ready.ready' });
  // (the glide's path at a place inside the thread: the NEWT ops are drawn by the inverse pass)
  if (!parked) { const drawn = await ev('__cmwSteps().glide.path'); ok(`${sc.name}@${x}: the glide takes the inverse pass`, drawn === 'inverse', drawn); }
  let r;
  if (!parked) {
    // (the page's idle jobs draw the frame at rest of each plane either side of the one shown into these same targets, at a place of
    // their own, whenever the page has been idle long enough: a target smaller than a frame keeps its last draw, so one that came
    // between the passes and the read changes its hash. They are put off, as steps_late_links does, once the glide's own programs
    // are ready, which they would otherwise be warming, and which a second wait for ready.ready then confirms)
    await ev('__cmwSteps({ warmInv: false }), 1');
    await settled({ max: GLIDE_MAX_MS, until: '__cmwSteps().ready.ready' });
    // (from a cold pass: the frame at DETOUR_W is a pass of another key, and the first frame-sized draw back at the first
    // width clears seq, so each frame-sized target's hashes start at that pass)
    // (the clip window, once no re-centre is pending: the same after the passes, else a pass drew in another window)
    await settled({ max: GLIDE_MAX_MS, until: '!__cmwViewsBusy()' });
    const win0 = await ev('JSON.stringify(__cmwClipWin().win)');
    const w0 = await ev('__cmwSteps().glide.w');
    await ev('window.__ab.st.on = true, 1');
    await view(DETOUR_W, 900, false);
    const away = await settled({ max: GLIDE_MAX_MS, until: `__cmwSteps().glide.w !== ${w0} && __cmwSteps().ready.ready` });
    ok(`${sc.name}@${x}: the glide draws at the detour's width`, away.ok, away.busy);
    await view(1440, 900, false);
    const back = await settled({ max: GLIDE_MAX_MS, until: `__cmwSteps().glide.w === ${w0} && ${atX} && __cmwSteps().ready.ready` });
    ok(`${sc.name}@${x}: the glide draws back at the first width`, back.ok, back.busy);
    const fewest = `(() => { const q = Object.values(window.__ab.seq); return q.length ? Math.min(...q.map((e) => e.length)) : 0; })()`;
    for (let n = await ev(fewest); n < PASSES; n = await ev(fewest)) {
      await ev(`__cmwSteps({ x: ${x} }), 1`);
      const drawn = await settled({ max: PASS_MAX_MS, until: `${fewest} > ${n}` });
      if (!drawn.ok) { ok(`${sc.name}@${x}: pass ${n + 1} of ${PASSES} is drawn`, false, drawn.busy); break; }
    }
    await settled({ max: GLIDE_MAX_MS, until: '!__cmwViewsBusy()' });
    const win1 = await ev('JSON.stringify(__cmwClipWin().win)');
    ok(`${sc.name}@${x}: the passes draw in the clip window of the first width (the detour does not re-centre it)`, win1 === win0, { before: win0, after: win1 });
    r = await ev(`JSON.stringify(Object.assign({}, ...Object.entries(window.__ab.rec).filter(([k]) => { const m = /\\|(\\d+)x(\\d+)$/.exec(k); return m && (+m[1] < ${FRAME_MIN} || +m[2] < ${FRAME_MIN}); }).map(([k, v]) => ({ [k]: v })), ...Object.entries(window.__ab.seq).map(([k, q]) => ({ [k]: { h: q.slice(0, ${PASSES}).map((e) => e.h).join(','), blank: q.slice(0, ${PASSES}).every((e) => e.blank) } })), window.__ab.rec.error ? { error: window.__ab.rec.error } : {}))`);
  } else {
    await ev('Object.keys(window.__ab.rec).forEach((k) => delete window.__ab.rec[k]), window.__ab.st.on = true, 1');
    const stable = await settled({ max: GLIDE_MAX_MS, until: `window.__ab.st.frames - window.__ab.st.changed >= ${STABLE_FRAMES}` });
    ok(`${sc.name}@${x}: the record settles (${STABLE_FRAMES} frames with no target changed)`, stable.ok, stable.busy);
    r = await ev(`(() => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); const u = new Uint32Array(g.getImageData(0, 0, c.width, c.height).data.buffer); let a = 0x811c9dc5 | 0, blank = true; for (let i = 0; i < u.length; i++) { a = Math.imul(a ^ u[i], 0x01000193); if (u[i] !== u[0]) blank = false; } window.__ab.rec['canvasL|' + c.width + 'x' + c.height] = { h: (a >>> 0).toString(16), blank }; return JSON.stringify(window.__ab.rec); })()`);
  }
  return typeof r === 'string' ? JSON.parse(r) : r;
};
const records = {};
for (const sc of SCENES) {
  for (const x of sc.xs) {
    const key = `${sc.name}@${x}`;
    if ((ONLY && !ONLY.test(key)) || (PART && !PART.test(key))) continue;
    let a = await record(sc, x), b = await record(sc, x);
    let loads = LOADS_PER_SCENE;
    // (a load that disagrees with both of two others is the odd one out: the frame count of a software renderer's run varies)
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      const c = await record(sc, x);
      loads++;
      if (JSON.stringify(c) === JSON.stringify(a)) b = c;
      else if (JSON.stringify(c) === JSON.stringify(b)) a = b;
    }
    records[key] = a;
    if (RAW) {
      fs.mkdirSync(RAW, { recursive: true });
      for (const t of Object.keys(a)) {
        if (!/^fbo/.test(t)) continue;
        const b64 = await ev(`(() => { const u8 = new Uint8Array(window.__ab.raw[${JSON.stringify(t)}].buffer); let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); })()`);
        fs.writeFileSync(path.join(RAW, `${key} ${t}.f32`), Buffer.from(b64, 'base64'));
      }
    }
    const targets = Object.keys(a).filter((k) => k !== 'error');
    ok(`${key}: draws were read back`, targets.length > 0 && !a.error, a.error || targets.length);
    ok(`${key}: a second load records the same hashes`, JSON.stringify(a) === JSON.stringify(b), Object.keys(a).filter((k) => !b[k] || a[k].h !== b[k].h));
    if (loads > LOADS_PER_SCENE) info[key + ' loads'] = loads;
    info[key] = targets.map((k) => k + (a[k].blank ? ' (blank)' : '')).join(' ');
  }
}
// The inverse walk's arcsin and arctan, as the library has them (GLChain.LIB + GLChain.INV_LIB), drawn in a WebGL2 context of their
// own (the page's is not touched) at a fixed set of inputs (below), into an RGBA32F target: each function's float32 output hashed over
// its raw bits, '<function>' the target of the record 'trigbits@0' (the scenes' trigonometric glides draw to the canvas, 8 bits a
// channel, which shows a change of a few float bits only where a scene's pixels reach it)
const TRIG_FNS = ['ix_asin', 'ix_asinh', 'ix_atan0', 'ix_atan', 'ix_atanh', 'cx_asinS', 'cx_atanS'];
// (ix_asin and ix_asinh take the square root they branch on, which the caller computes: ix_sqrt1m of w and of i w)
const TRIG_CALLS = { ix_asin: 'ix_asin(w, ix_sqrt1m(w))', ix_asinh: 'ix_asinh(w, ix_sqrt1m(vec2(-w.y, w.x)))' };
const TRIGBITS = `(() => {
  ${HASH}
  // (the inputs: |w| log-spaced from 1e-6 to 0.3 at 16 arguments; the axes with exact +-0 components; the series' switch, |w| = 0.1,
  // at 0.1 (1 +- 2^-20) and the float32 neighbours of 0.1; a ring of |w| from 0.3 to 3 at the same arguments, the branch points
  // +-1 and +-i, and the cuts' two sides, +0 and -0 across the real axis beyond +-1 and across the imaginary axis beyond +-i)
  const pts = [], M = 40, A = 16, f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  for (let i = 0; i < M; i++) for (let k = 0; k < A; k++) { const m = 1e-6 * Math.pow(0.3 / 1e-6, i / (M - 1)), a = k * Math.PI / 8; pts.push([m * Math.cos(a), m * Math.sin(a)]); }
  for (const m of [1e-6, 1e-3, 0.05, 0.1, 0.5, 2]) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pts.push([x * m, y * m]);
  for (const [x, y] of [[0, 0], [-0, 0], [0, -0], [-0, -0]]) pts.push([x, y]);
  f32[0] = 0.1; const t0 = u32[0], near = [0.1 * (1 - Math.pow(2, -20)), 0.1, 0.1 * (1 + Math.pow(2, -20))];
  for (const d of [-2, -1, 1, 2]) { u32[0] = t0 + d; near.push(f32[0]); }
  for (const m of near) for (let k = 0; k < A; k++) { const a = k * Math.PI / 8; pts.push([m * Math.cos(a), m * Math.sin(a)]); }
  for (let i = 0; i < 12; i++) for (let k = 0; k < A; k++) { const m = 0.3 * Math.pow(10, i / 11), a = k * Math.PI / 8; pts.push([m * Math.cos(a), m * Math.sin(a)]); }
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const e of [0, 1e-6, -1e-6, 1e-3]) pts.push([x + (y ? e : 0), y + (x ? e : 0)]);
  for (const x of [-3, -1.5, 1.5, 3]) for (const z of [0, -0]) pts.push([x, z]);
  for (const y of [-3, -1.5, 1.5, 3]) for (const z of [0, -0]) pts.push([z, y]);
  const n = pts.length, c = new OffscreenCanvas(n, 1), gl = c.getContext('webgl2');
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return { error: 'no float32 render target' };
  const fns = ${JSON.stringify(TRIG_FNS)}, calls = ${JSON.stringify(TRIG_CALLS)}, inp = new Float32Array(4 * n);
  pts.forEach((q, j) => inp.set([q[0], q[1], 0, 0], 4 * j));
  const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x).slice(0, 400)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\\nvoid main() { vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float; precision highp int;\\n' + GLChain.LIB + GLChain.INV_LIB + '\\nuniform sampler2D uIn; uniform int uF; out vec4 o;\\nvoid main() { vec2 w = texelFetch(uIn, ivec2(gl_FragCoord.xy), 0).xy, r = vec2(0.0);\\n' + fns.map((f, j) => (j ? 'else ' : '') + 'if (uF == ' + j + ') r = ' + (calls[f] || f + '(w)') + ';').join('\\n') + '\\no = vec4(r, 0.0, 0.0); }'));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr).slice(0, 400));
  const tex = (data) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, data); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return t; };
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex(null), 0);
  gl.activeTexture(gl.TEXTURE0);
  tex(inp);
  gl.useProgram(pr);
  gl.uniform1i(gl.getUniformLocation(pr, 'uIn'), 0);
  gl.viewport(0, 0, n, 1);
  const out = {};
  fns.forEach((f, j) => {
    gl.uniform1i(gl.getUniformLocation(pr, 'uF'), j);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const buf = new Float32Array(4 * n);
    gl.readPixels(0, 0, n, 1, gl.RGBA, gl.FLOAT, buf);
    out[f] = { h: hash(new Uint32Array(buf.buffer)) };
  });
  return out;
})()`;
const trigBits = async () => {
  // (the page of any chain: GLChain is a global of the test build; the record is the library's, not a scene's)
  await view(1440, 900, false);
  await loadView('steps', `ab${Date.now()}`, stateOf(SCENES[0]));
  await ready();
  const r = await ev(TRIGBITS);
  return typeof r === 'string' ? JSON.parse(r) : r;
};
if (!(ONLY && !ONLY.test('trigbits@0')) && !(PART && !PART.test('trigbits@0'))) {
  const a = await trigBits(), b = await trigBits();
  records['trigbits@0'] = a;
  ok('trigbits@0: the functions\' float32 outputs were read back', !a.error && TRIG_FNS.every((f) => a[f] && a[f].h), a.error || Object.keys(a));
  ok('trigbits@0: a second draw gives the same bits', JSON.stringify(a) === JSON.stringify(b), Object.keys(a).filter((k) => !b[k] || a[k].h !== b[k].h));
  info['trigbits@0'] = Object.keys(a).join(' ');
}
// (a run takes the places its narrowings name, and ci/browser_suites.js has two of them: the records of both end in the one file. A
// narrowing that names none of the suite's places has run nothing, which is a failure, not a pass; the caller's together with a run's
// may take none, as when it asks for a scene the other run has)
const PLACES = SCENES.flatMap((sc) => sc.xs.map((x) => `${sc.name}@${x}`)).concat('trigbits@0');
for (const [name, re] of [['CMW_NEWT_AB_ONLY', ONLY], ['CMW_NEWT_AB_PART', PART]]) if (re) ok(`${name} ${re} matches a place of the suite`, PLACES.some((k) => re.test(k)), PLACES);
if (OUT) fs.writeFileSync(OUT, JSON.stringify(Object.assign(fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {}, records), null, 1));
return { pass: fails.length === 0, fails: fails.slice(0, 10), info };
