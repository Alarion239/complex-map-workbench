// The rim of the zoom certificate's disc in a glide's start front (#4101). Inside a polynomial zoom glide's certificate
// (InvOps.zoomCert) the glide keeps the root that continues from z = w, and the roots born at infinity are members
// outside it: each carries the range level |w − p| − Rw, so the disc's rim is a coverage ramp, not a one-pixel step.
// [Joukowski, Cayley, z⁵ − 2z + 1], colour from z, step 3's glide (w₂ -> w₃) at s 90 (×1), #canvasL (848 × 620), held at
// u k/54 for k up to STEP_K: the start key's front alone (__cmwSteps({ keyPoles: 'start' })), where the born roots' preimages
// are in front outside the disc and the continuing root's inside, against the frame keyed without the fading poles
// (keyPoles false), drawn in the same order:
//  - one-pixel steps within DISC_R px of DISC (the disc's centre, the image of the zoom's p): neighbouring pixels (across,
//    down) more than STEP_T levels apart (any channel), with the pixel beyond each side moving at most STEP_SIDE of that
//    jump, off CUT_R rows about the axis row (the cut's image, a genuine discontinuity), counted where the frame without
//    the fading poles has none within 1 px (#3936's measure): at most STEP_MAX[k - 1] each (the whole frame's count is
//    info);
//  - control: each frame is held at its u, and the start front's frame differs from the no-fade frame within the disc.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const STEP_K = 13, STEP_T = 8, STEP_SIDE = 0.1, DISC = [503, 311], DISC_R = 64, CUT_R = 3;   // -, levels, -, px, px, px
// (the bars: 2L of the readings, a deterministic frame's: 9 runs of this fix merged with #3936's blended start front
// (e68764b4b) on 6034bc47b, 6 at 46ac351dc and 3 at 89a105f5e (the same code), on llvmpipe, Vulkan 1.4.318, 26 Dec,
// read 0 / 0 / 0 / 9 / 18 / 7 / 14 / 5 / 0 / 2 / 0 / 1 / 0
// each; #3936's front without this fix read 0 / 0 / 0 / 94 / 108 / 73 / 82 / 17 / 14 / 1 / 0 / 1 / 0, the rim a one-pixel
// step where the born roots appeared at k 4-9. What remains is the ramp's own: a pixel-wide ramp whose middle pixel falls
// within a tenth of either end reads as a step)
const STEP_MAX = [0, 0, 0, 18, 36, 14, 28, 10, 0, 4, 0, 2, 0];
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z)
const open = async (s, more = {}) => {
  const ns = 'svkl' + Date.now();
  const st = Object.assign({ v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: DOWN, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll: false }, more);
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
// the frame's one-pixel steps at threshold T: a mask over the pairs (i, i + 1) across (bit 1) and down (bit 2), set where
// the pair is more than T levels apart and the pixel beyond each side of it moves at most STEP_SIDE of that, off CUT_R
// rows about the axis row
const steps1 = (f, T) => {
  const { w: W, h: H, data: b, ch } = f.img, ay = Math.round(H / 2 + f.win[1] * f.win[2]), m = new Uint8Array(W * H);
  const d = (i, j) => Math.max(Math.abs(b[i] - b[j]), Math.abs(b[i + 1] - b[j + 1]), Math.abs(b[i + 2] - b[j + 2]));
  const off = (y) => Math.abs(y - ay) > CUT_R;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = ch * (y * W + x);
      if (!off(y)) continue;
      if (x >= 1 && x + 2 < W) { const J = d(i, i + ch); if (J > T && d(i - ch, i) <= STEP_SIDE * J && d(i + ch, i + 2 * ch) <= STEP_SIDE * J) m[y * W + x] |= 1; }
      if (off(y + 1) && y >= 1 && y + 2 < H) { const J = d(i, i + ch * W); if (J > T && d(i - ch * W, i) <= STEP_SIDE * J && d(i + ch * W, i + 2 * ch * W) <= STEP_SIDE * J) m[y * W + x] |= 2; }
    }
  }
  return { m, W, H };
};
// the steps of mask a that mask b has none of (the same direction) within 1 px: {disc, all}, those within DISC_R px of
// DISC and in the whole frame
const newSteps = (a, b) => {
  const { m, W, H } = a, n = b.m, c = { disc: 0, all: 0 };
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x, v = m[k];
      if (!v) continue;
      const near = n[k] | (x > 0 ? n[k - 1] : 0) | (x + 1 < W ? n[k + 1] : 0) | (y > 0 ? n[k - W] : 0) | (y + 1 < H ? n[k + W] : 0);
      const inDisc = Math.hypot(x + 0.5 - DISC[0], y + 0.5 - DISC[1]) <= DISC_R;
      for (const bit of [1, 2]) if (v & bit && !(near & bit)) { c.all++; if (inDisc) c.disc++; }
    }
  }
  return c;
};
// the pixels within DISC_R px of DISC where two frames differ by more than STEP_T levels
const differ = (f, g) => {
  const { w: W, h: H, data: a, ch } = f.img, b = g.img.data;
  let n = 0;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!(Math.hypot(x + 0.5 - DISC[0], y + 0.5 - DISC[1]) <= DISC_R)) continue;
      const i = ch * (y * W + x);
      if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > STEP_T) n++;
    }
  }
  return n;
};
const xOf = (u) => +(2 + u).toFixed(6);
const K = Array.from({ length: STEP_K }, (_, i) => i + 1);

try {
  await view(1200, 800, false, false);
  const held = [];
  // (a fresh page keyed as keyPoles says, each frame of xs held in turn: a frame's last bits depend on the frames drawn
  // before it, so the frames compared are drawn in the same order)
  const run = async (keyPoles, xs, each) => {
    await open(90);
    await ev(`__cmwSteps({ keyPoles: ${JSON.stringify(keyPoles)} }), 1`);
    const out = [];
    for (const x of xs) {
      const f = await frame(x);
      held.push(f.ok && Math.abs(f.u - (x - 2)) < 1e-9);
      out.push(each(f));
    }
    return out;
  };
  const xs = K.map((k) => xOf(k / 54));
  const keep = (f) => ({ st: steps1(f, STEP_T), img: f.img });
  const st = await run('start', xs, keep), nf = await run(false, xs, keep);
  const rows = info.steps = K.map((k, i) => Object.assign({ k }, newSteps(st[i].st, nf[i].st), { differ: differ(st[i], nf[i]) }));
  ok(`×1: the start key's front at u k/54, k ≤ ${STEP_K}, has at most ${STEP_MAX.join(' / ')} one-pixel steps within ${DISC_R} px of the certificate disc's centre that the frame without the fading poles has none of within 1 px`,
    rows.length === STEP_K && rows.every((r, i) => r.disc <= STEP_MAX[i]), rows.map((r) => `${r.k}: ${r.disc} (all ${r.all})`).join(', '));
  ok('control: each frame is held at its u, and the start front differs from the no-fade frame within the disc', held.every(Boolean) && rows.some((r) => r.differ > 0), { held, differ: rows.map((r) => r.differ) });
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
