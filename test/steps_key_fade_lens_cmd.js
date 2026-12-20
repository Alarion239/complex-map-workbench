// A glide into a plane whose sheet key has no points (its step has no inverse plan: a polynomial of degree 5 or more)
// keys its frames by the glide's own poles, their weight fading out by t = 1 (svKeyFade). Where the fading points' term
// splits two preimages that an earlier step's cut separates, the boundary between the start key's sheet and the end
// key's runs along the cut's image, and the start sheet stays in front in a band there (#3267's lens). Each frame is
// read on #canvasL, held at its u, and its stray pixels counted about the image of the real axis (the cuts' image here):
// in each column x < STRAY_COLS, the pixels within STRAY_R rows of the axis row more than STRAY_T levels (any channel)
// from both the pixel STRAY_D rows above and the one STRAY_D rows below (rvA's measure on #3267).
//  - [Joukowski, Cayley, z⁵ − 2z + 1], colour from z, step 3's glide (w₂ -> w₃) at s 90 (×1), held at each of LENS_U:
//    at most LENS_MAX stray pixels each, the frame keyed without its fading points' readings (rvC's ruling 7886195696);
//  - control: each frame is held at its u.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const STRAY_COLS = 420, STRAY_R = 12, STRAY_D = 14, STRAY_T = 60;   // px, px, px, levels (rvA's measure)
// (step 3's u that Play lands on at ×1 where the lens shows, and the stray pixels the frame has without its fading
// points there, the bar: 2f0585d67 on llvmpipe, Vulkan 1.4.318, read 2,040 / 2,010 / 1,052 with them)
const LENS_U = [0.2778, 0.2963, 0.3148], LENS_MAX = [1242, 0, 0];
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z)
const open = async (s) => {
  const ns = 'svkl' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: DOWN, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll: false };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: 2, now: true }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  await settled({ max: 60000, until: `(() => { const k = __cmwSvKey(3, 0.5); return !!k.tracks && k.tracks.k >= k.tracks.of; })()` });
};
// the frame held at x: its pixels, its u and the pane's view ([cx, cy, s])
const frame = async (x) => {
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ x: ${x} }), 1`);
  const w = await settled({ max: WAIT, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${DRAWN}` });
  const s = await ev(`(() => { const q = __cmwSteps(), g = q.glide || {}; return { win: q.win, u: g.u, png: document.getElementById('canvasL').toDataURL('image/png') }; })()`);
  return { ok: w.ok, u: s.u, win: s.win, img: decode(s.png) };
};
// rvA's stray pixels of a frame
const stray = (f) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]);
  const px = (x, y) => { const i = ch * (y * W + x); return [b[i], b[i + 1], b[i + 2]]; };
  const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) > STRAY_T;
  let n = 0;
  for (let x = 0; x < Math.min(W, STRAY_COLS); x++) {
    for (let y = Math.max(STRAY_D, ay - STRAY_R); y <= Math.min(H - 1 - STRAY_D, ay + STRAY_R); y++) { const p = px(x, y); if (far(p, px(x, y - STRAY_D)) && far(p, px(x, y + STRAY_D))) n++; }
  }
  return n;
};

try {
  await view(1200, 800, false, false);
  await open(90);
  const rows = info.lens = [];
  for (const u of LENS_U) {
    const f = await frame(+(2 + u).toFixed(6));
    rows.push({ u, held: f.ok && Math.abs(f.u - u) < 1e-9, stray: stray(f) });
  }
  ok('control: each frame is held at its u', rows.every((r) => r.held), rows);
  ok(`×1: the frames at u ${LENS_U.join(' / ')} have at most ${LENS_MAX.join(' / ')} stray pixels about the cut's image (the frames' own without the fading points)`,
    rows.every((r, i) => r.stray <= LENS_MAX[i]), rows);
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
