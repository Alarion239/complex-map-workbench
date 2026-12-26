// The start front's blend with its runner-up (#3936) at the first frames of a fading glide: no isolated dot on flat
// colour. [Joukowski, Cayley, z⁵ − 2z + 1], colour from z, step 3's glide (w₂ -> w₃) at s 90 (×1), held at u k/54 for
// each k of DOT_K (steps_key_fade_lens_cmd's scene), #canvasL read at the run's device pixel ratio
// (ci/browser_suites.js runs it at dpr 1 and 2). A dot is the eyes reviewer's speck on flat colour (8080527055): a
// pixel more than DOT_T levels (any channel) from each of its four neighbours, where those four agree within DOT_FLAT
// of each other. Those within STEP_DISC_R CSS px of STEP_DISC (#4101's disc, steps_key_fade_lens_cmd's) are left out,
// and reported.
//  - each frame of DOT_K: at most DOT_MAX dots off the disc;
//  - control: each frame is held at its u and takes a start share (u within 1e-6 of k/54: the frame's x, 2 + k/54, is
//    rounded to 6 decimals, 5e-7 at most).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const DOT_K = [1, 2, 3, 4, 5, 6, 7], DOT_T = 20, DOT_FLAT = 10, DOT_MAX = 0;   // levels, levels, dots a frame
const STEP_DISC = [503, 311], STEP_DISC_R = 64;   // CSS px in #canvasL
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z)
const open = async (s) => {
  const ns = 'svkd' + Date.now();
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
// the frame held at x: its pixels, its u, its start share and #canvasL's CSS width
const frame = async (x) => {
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ x: ${x} }), 1`);
  const w = await settled({ max: WAIT, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${DRAWN}` });
  const s = await ev(`(() => { const q = __cmwSteps(), g = q.glide || {}, c = document.getElementById('canvasL');
    return { u: g.u, start: g.start, css: c.getBoundingClientRect().width, png: c.toDataURL('image/png') }; })()`);
  return { ok: w.ok, u: s.u, start: s.start, css: s.css, img: decode(s.png) };
};
// a frame's dots: {out, disc, at}: those off and on the disc, and the first few off it ([x, y] in canvas pixels)
const dots = (f) => {
  const { w: W, h: H, data: b, ch } = f.img, r = W / f.css, c = { out: 0, disc: 0, at: [] };
  const d = (i, j) => Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2]));
  for (let y = 1; y + 1 < H; y++) {
    for (let x = 1; x + 1 < W; x++) {
      const i = ch * (y * W + x), n = [i - ch, i + ch, i - ch * W, i + ch * W];
      if (!n.every((j) => d(i, j) > DOT_T)) continue;
      let flat = true;
      for (let a = 0; a < 4 && flat; a++) for (let e = a + 1; e < 4; e++) if (d(n[a], n[e]) > DOT_FLAT) { flat = false; break; }
      if (!flat) continue;
      if (Math.hypot((x + 0.5) / r - STEP_DISC[0], (y + 0.5) / r - STEP_DISC[1]) <= STEP_DISC_R) { c.disc++; continue; }
      c.out++;
      if (c.at.length < 8) c.at.push([x, y]);
    }
  }
  return c;
};

try {
  await view(1200, 800, false, false);
  await open(90);
  const held = [];
  info.dots = [];
  for (const k of DOT_K) {
    const f = await frame(+(2 + k / 54).toFixed(6));
    held.push(f.ok && Math.abs(f.u - k / 54) < 1e-6 && f.start > 0);
    info.dots.push(Object.assign({ k, share: f.start, size: [f.img.w, f.img.h] }, dots(f)));
  }
  ok(`each frame at u k/54, k ${DOT_K[0]}-${DOT_K[DOT_K.length - 1]}, has at most ${DOT_MAX} dots on flat colour off #4101's disc`,
    info.dots.every((r) => r.out <= DOT_MAX), info.dots.map((r) => r.k + ': ' + r.out + ' (disc ' + r.disc + ')').join(', '));
  ok('control: each frame is held at its u and takes a start share', held.length === DOT_K.length && held.every(Boolean), held);
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
