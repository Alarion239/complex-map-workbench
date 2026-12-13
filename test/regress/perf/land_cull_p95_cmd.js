// The copies' cull's frame time (#3303, 06-carry-cull.js), for a GPU machine: a command file for a CDP daemon
// (test/cdp_kit README; on the Mac its ANGLE is Metal, CMW_DPR=2 as the screen). Square root then logarithm, the
// Landscape, Im heights, the pane's words off, held near arrival in each of SCENES at each of SCALES; for each, ROUNDS
// rounds of the three modes interleaved (GLR._lw.cull 'off', 'flag', 'read', in a new order each round), each mode REPS
// frames drawn again (__cmwTime(1): the held frame drawn and its pixels read, which waits for the GPU) after one frame
// unmeasured. Prints {rows: [{scene, scale, mode, n, p50, p95, max}], env}: a frame's time in ms, per mode, the modes'
// samples from the same rounds.
const SCALES = [75, 300, 1200], ROUNDS = 10, REPS = 3;
const SCENES = [['all, u 0.8', "__cmwSteps({ order: 'all', span: [0, 2], glideSheets: 0, x: 1.6 })"], ['all, u 0.95', "__cmwSteps({ order: 'all', span: [0, 2], glideSheets: 0, x: 1.9 })"], ['step, u 0.95', "__cmwSteps({ span: null, order: 'step', glideSheets: 0, x: 1.95 })"]];
const MODES = ['off', 'flag', 'read'];
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const step = (type, params) => ({ type, params: params || {}, on: true });
await view(1440, 900, false, false);
await loadView('steps', 'cullp95' + Date.now(), { shapes: [], steps: [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })], sheets: false, srcView: { cx: 0, cy: 0, s: SCALES[0] } });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await wordsOff();
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
await settled({ max: 60000 });
await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
await settled({ max: 60000 });
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); };
const rows = [];
for (const s of SCALES) {
  await ev(`__cmwSteps({ span: null }); __cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }); __cmwSteps({ span: null, go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  for (const [scene, hold] of SCENES) {
    await ev(`${hold}; 1`);
    await settled({ max: 120000 });
    const T = { off: [], flag: [], read: [] };
    for (let r = 0; r < ROUNDS; r++) {
      const order = MODES.slice(r % 3).concat(MODES.slice(0, r % 3));
      for (const m of order) {
        const t = await ev(`(() => { GLR._lw = Object.assign(GLR._lw || {}, { cull: '${m}' }); __cmwTime(1); const out = []; for (let i = 0; i < ${REPS}; i++) out.push(__cmwTime(1).left); return out; })()`);
        T[m].push(...t);
      }
    }
    for (const m of MODES) rows.push({ scene, scale: s, mode: m, n: T[m].length, p50: q(T[m], 0.5), p95: q(T[m], 0.95), max: q(T[m], 1) });
  }
}
await ev('GLR._lw = {}, 1');
const env = await ev('({ ua: navigator.userAgent, dpr: devicePixelRatio, gl: (() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; })() })');
return { rows, env };
