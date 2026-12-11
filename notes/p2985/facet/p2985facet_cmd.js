// probe (#2985 case 1 (a), not for merge): what the last moving frame of a played glide differs from rest in.
const { grab, compare, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const OUT = '/tmp/claude-0/-home-user-complex-map-workbench/d6bcf6dd-6d2b-5e43-874a-e29c62e2dd64/scratchpad/p2985a/';
const info = {};
const CLOCK = 1000 / 60, WAIT = 120000;
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const VIEWS = [['xq', 13]];
const still = `!__cmwSteps().moving && ${UNHELD} && ${DRAWN} && !__cmwLandRf().pending`;
const RECORD = `(() => { window.__af = { move: null }; const K = window.__heldPx || (window.__heldPx = {}); const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); let last = null; const tick = () => { const q = __cmwSteps(), x = q.x; if (x >= 1) return; if (x !== last) { g2.drawImage(cv, 0, 0); K.move = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); window.__af.move = { x, rf: __cmwLandRf().grids, carried: !!__cmwLandCarry() }; last = x; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
// (a diff image of kept frames a and b, each pixel's largest channel difference x 8, and where the pixels over 8 lie)
const diff = async (a, b, file) => {
  const r = await ev(`(() => { const K = window.__heldPx, A = K[${JSON.stringify(a)}], B = K[${JSON.stringify(b)}], cv = document.getElementById('canvasL'), W = cv.width, H = cv.height; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); const im = g.createImageData(W, H); let x0 = W, x1 = -1, y0 = H, y1 = -1, n = 0; const rows = new Array(Math.ceil(H / 50)).fill(0), cols = new Array(Math.ceil(W / 50)).fill(0); for (let i = 0, p = 0; i < A.length; i += 4, p++) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); const v = Math.min(255, d * 8); im.data[i] = v; im.data[i + 1] = v; im.data[i + 2] = v; im.data[i + 3] = 255; if (d > 8) { n++; const x = p % W, y = (p / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); rows[(y / 50) | 0]++; cols[(x / 50) | 0]++; } } g.putImageData(im, 0, 0); return { n, box: [x0, y0, x1, y1], rows, cols, png: c.toDataURL('image/png') }; })()`, 120000);
  if (file) fs.writeFileSync(OUT + file, Buffer.from(r.png.split(',')[1], 'base64'));
  delete r.png;
  return r;
};
const keepRest = async (tag) => { await ev(`(() => { const c = document.getElementById('canvasL'); const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const g = s.getContext('2d'); g.drawImage(c, 0, 0); window.__heldPx[${JSON.stringify(tag)}] = new Uint8Array(g.getImageData(0, 0, s.width, s.height).data); return 1; })()`); };
await view(1440, 900, false, false);
info.drawnBy = await ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); })()`);
for (const [tag, s] of VIEWS) {
  const r = info[tag] = {};
  await loadView('steps', 'p2985a' + Date.now(), { v5: true, v6: true, alpha: 0.85, shapes: SHAPES, steps: STEPS, srcView: { cx: 0, cy: 0, s } }, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: still });
  // played glide: the last moving frame
  await ev(RECORD);
  await ev(`__cmwSteps({ clock: ${CLOCK} }), __cmwSteps({ go: 1 }), 1`);
  await settled({ max: WAIT, until: still });
  await ev('__cmwSteps({ clock: 0 }), 1');
  r.rest = await grab('rest');
  const M = await ev('window.__af.move');
  r.move = M;
  // the rest frame without its refinement
  await ev('GLR._lw = Object.assign(GLR._lw || {}, { noRef: true }), __cmwSteps({ go: 1, now: true }), 1');
  await ev('__cmwSteps({ park: 1 - 1e-9 }), 1'); await settled({ max: WAIT, until: still });
  await ev('__cmwSteps({ go: 1, now: true }), 1'); await settled({ max: WAIT, until: still });
  r.restNoRef = await grab('restNoRef');
  await ev('GLR._lw.noRef = false, 1');
  // parked still at the last moving place: refined (a still carried frame) and not (as a moving frame is drawn)
  await ev(`__cmwSteps({ x: ${M.x} }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${M.x}) < 1e-9 && ${UNHELD} && ${DRAWN} && !__cmwLandRf().pending` });
  r.parkRf = await grab('parkRf');
  r.parkRfGrids = await ev('__cmwLandRf().grids');
  await ev(`GLR._lw.noCarryRf = true, __cmwSteps({ x: ${M.x + 1e-9} }), 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSvX() - ${M.x + 1e-9}) < 1e-12 && ${UNHELD} && ${DRAWN}` });
  r.parkNo = await grab('parkNo');
  r.parkNoGrids = await ev('__cmwLandRf().grids');
  await ev('GLR._lw.noCarryRf = false, 1');
  for (const t of ['move', 'rest', 'parkRf']) { const u = await ev(`(() => { const A = window.__heldPx[${JSON.stringify(t)}], cv = document.getElementById('canvasL'); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); const im = g.createImageData(cv.width, cv.height); im.data.set(A); g.putImageData(im, 0, 0); return c.toDataURL('image/png'); })()`, 120000); fs.writeFileSync(OUT + `raw_${tag}_${t}.png`, Buffer.from(u.split(',')[1], 'base64')); }
  r.cmp = {};
  for (const [a, b] of [['move', 'rest'], ['move', 'parkNo'], ['parkNo', 'rest'], ['parkRf', 'rest'], ['parkRf', 'parkNo'], ['restNoRef', 'rest'], ['parkNo', 'restNoRef']]) {
    r.cmp[a + '~' + b] = Object.assign(await compare(a, b), await diff(a, b, tag === 'xq' || tag === 'x4' || tag === 'x1' ? `${tag}_${a}_${b}.png` : null));
  }
}
return { pass: true, fails: [], info };
