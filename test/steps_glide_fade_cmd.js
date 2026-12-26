// A glide frame's pattern fades only while it moves fast (#2824): DCOLOR's glideFade weighs the pattern by the frame's motion
// (the glide record's move: its finest level's change over one nominal frame, in cells), 1 up to a quarter cell. So a frame whose
// move is under a quarter cell is the picture the colour has with no fade at all: pixel for pixel the frame the same glide draws
// with the fade off (__cmwSteps({ patFade: false }): every frame's move 0, glideFade exactly 1, the colour pass's arithmetic as
// it was before the fade).
// Scenes: the default example (strip -> exp -> Möbius, Everywhere), (z² − 1)/(z² + 1) with a disc, and z² then z + 0.2·z̄ with a
// disc (tools/glide_perf.js's def, rat and poly), at their own srcView scale (x1) and four times it (x4), 700 x 450: a glide
// 0 -> last plane at a fixed clock (1/60 s a frame), render-ahead held live and the colour at full resolution, the left pane read
// after each draw (a hash of its pixels) with the frame's place and move, once with the fade off and once with it on, after a first
// glide that warms the scale (a first glide at a scale can draw its first frames otherwise than a later one: rat at x4 did). For each
// place both glides drew a fresh frame at:
// - a frame whose move is under 0.25 is the fade-off frame at that place (no pixel differs);
// - at least MIN such frames are compared in each scene and scale.
// Control: at x1 a second fade-off glide draws the same pixels at every place both drew (the frames repeat, so a difference above is
// the fade's). Red first: with glideFade's start lowered from a quarter cell to 0.05 (a fade that comes too early) every scene's row
// fails at x1 and x4 (def 39 of 93 and 38 of 98 frames differ, rat 17 of 40 and 15 of 40, poly 2 of 106 and 22 of 106).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { BASE, sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60, QUARTER = 0.25, MIN = 30;
const SCENES = {
  def: sceneState('default'),
  rat: Object.assign({}, BASE, { shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } }),
  poly: Object.assign({}, BASE, { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } }),
};
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
await view(700, 450, false, false);
const open = async (key, f) => {
  const ns = 'glfade' + Date.now();
  await seed(ns, SCENES[key]);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function"' });
  // (each frame: its place, the glide record's move when the frame drew a new record, and an FNV-1a hash of the left pane's pixels)
  await ev(`(() => {
    const raf = window.__rafOrig || requestAnimationFrame.bind(window);
    const R = window.__gfd = { on: false, fr: [], rec: null };
    const hash = () => { const c = document.getElementById('canvasL'), d = new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer); let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return h >>> 0; };
    const tick = () => { if (!R.on) return; const s = __cmwSteps(), g = s.glide, fresh = !!g && g !== R.rec && g.b != null && g.u != null; R.rec = g; if (fresh) R.fr.push({ x: g.b - 1 + g.u, move: g.move, h: hash() }); if (!s.moving) R.on = false; else raf(tick); };
    R.start = () => { R.on = true; R.fr = []; R.rec = __cmwSteps().glide; raf(tick); return 1; };
    return 1;
  })()`);
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK}, half: false }), 1`);
  await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
  const v = SCENES[key].srcView;
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${v.s * f} }), 1`);
  await quiet();
};
// one glide 0 -> last with the fade on or off -> its fresh frames { x, move, h }
const glide = async (fade) => {
  await ev(`(__cmwSteps({ patFade: ${fade}, go: 0, now: true }), 1)`);
  await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()' });
  await quiet();
  await ev('(__gfd.start(), __cmwSteps({ go: __cmwSteps().planes.length - 1 }), 1)');
  const g = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!window.__gfd.on' });
  return { ok: g.ok, fr: await ev('__gfd.fr') };
};
// the frames of b at a place a drew too: { n, diff (b's frames whose pixels differ from a's there) }, of b's frames that pick(f) keeps
const pair = (a, b, pick) => {
  const at = new Map(a.fr.map((f) => [f.x, f.h]));
  const both = b.fr.filter((f) => pick(f) && at.has(f.x));
  return { n: both.length, diff: both.filter((f) => f.h !== at.get(f.x)).map((f) => ({ x: +f.x.toFixed(4), move: f.move })) };
};
for (const key of Object.keys(SCENES)) for (const f of [1, 4]) {
  const tag = `${key} x${f}`;
  await open(key, f);
  // (a first glide makes what a glide's first frames wait for at this scale, the sheet key's pole tracks among them: the two
  // compared glides then start alike)
  await glide(false);
  const off = await glide(false), on = await glide(true);
  ok(`${tag}: both glides ran to their end`, off.ok && on.ok, { off: off.ok, on: on.ok });
  const r = pair(off, on, (q) => q.move != null && q.move < QUARTER);
  info[tag] = { frames: on.fr.length, under: r.n, over: on.fr.filter((q) => q.move >= QUARTER).length, maxMove: Math.max(0, ...on.fr.map((q) => q.move || 0)), diff: r.diff.slice(0, 5) };
  ok(`${tag}: every frame under a quarter cell a frame is the fade-off frame (${r.diff.length} of ${r.n} differ)`, r.diff.length === 0, r.diff.slice(0, 5));
  ok(`${tag}: at least ${MIN} frames under a quarter cell are compared`, r.n >= MIN, r.n);
  if (f === 1) {
    const again = await glide(false), c = pair(off, again, () => true);
    info[tag].control = { n: c.n, diff: c.diff.length };
    ok(`${tag}: control: a second fade-off glide draws the same pixels (${c.diff.length} of ${c.n} differ)`, c.n >= MIN && c.diff.length === 0, c);
  }
}
await ev('(__cmwSteps({ patFade: true, clock: 0 }), 1)');
return { pass: fails.length === 0, fails, info };
