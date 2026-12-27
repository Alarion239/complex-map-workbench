// A glide frame's pattern fades only while it moves fast (#2824): DCOLOR's glideFade weighs the pattern by the frame's
// motion (the glide record's move: its finest level's change over one nominal frame, in cells), 1 up to a quarter cell.
// So a frame whose move is under a quarter cell is the picture the colour has with no fade at all: pixel for pixel the
// frame the same glide draws with the fade off (__cmwSteps({ patFade: false }): every frame's move 0, glideFade exactly
// 1, so the pattern's terms carry no fade term).
// Scenes: the default example (strip -> exp -> Möbius, Everywhere), (z² − 1)/(z² + 1) with a disc, and z² then z +
// 0.2·z̄ with a disc (tools/glide_perf.js's def, rat and poly), at their own srcView scale (x1) and four times it (x4),
// 700 x 450: a glide 0 -> last plane at a fixed clock (1/60 s a frame), render-ahead held live and the colour at full
// resolution, the left pane read after each draw (a hash of its pixels) with the frame's place and move, once with the
// fade off and once with it on, after a first glide that warms the scale (a first glide at a scale can draw its first
// frames otherwise than a later one: rat at x4 did). For each place both glides drew a fresh frame at:
// - a frame whose move is under 0.25 is the fade-off frame at that place (no pixel differs);
// - at least MIN such frames are compared in each scene and scale;
// - rat at x200 (its pattern faded until the glide's last frames): the glide's last frame before its plane has move 0,
//   full weight, so the plane's exact picture follows it with no change of weight (red first on 8cb57a80f, whose last
//   frame there had move 0.33, and tools/glide_perf.js --frames an arrival pop of 2.6x, change 4.9, where abc3e8a1d,
//   with no fade, changes by 4.2 with none);
// - uGlide is set only when its value changes (the held-value skip): a slow frame of the glide (move 0, as every frame
//   before it) and a frame at rest (drawn anew after a nudge of the view's scale) set no program's uGlide, so their
//   uniform calls are those the colour made with uRim alone (red first with dcUniforms setting uGlide on every draw: at
//   every scene and scale, every slow frame and the frame at rest set it once);
// - after each frame's draw (in the next task) the motion reads 0, so a draw outside the frame (a warm draw, the
//   Landscape's frame, a frame after a switch of surface) takes none (red first without svPatAt's reset: def and rat at
//   x1 and x4, whose faded frames' motion was still there after them);
// - def at x200 (its pattern faded before plane 1 and after it, the glide 0 -> 2 passing it): the frame drawn on plane
//   1 draws with its neighbours' fade (a uGlide.y over a quarter cell, the most its draws drew with), and
//   glide_frames.js's analyse() finds no pop into or out of it. Red first on bdfff6696, whose frame on plane 1 found no
//   paths of the glide frame before it (the frame's hold test had dropped them): uGlide.y 0 between frames at 0.5, and
//   a pop of 12.94x, change 22.5, at x 1.
// svPatAt's time per moving frame is reported in info as a TIMING line, not gated.
// Control: at x1 a second fade-off glide draws the same pixels at every place both drew (the frames repeat, so a
// difference above is the fade's). Red first: with glideFade's start lowered from a quarter cell to 0.05 (a fade that
// comes too early) every scene's row fails at x1 and x4 (def 39 of 93 and 38 of 98 frames differ, rat 17 of 40 and 15
// of 40, poly 2 of 106 and 22 of 106).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints
// {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { BASE, sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const { analyse } = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_frames.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 60;
const QUARTER = 0.25, MIN = 30, SLOW_MIN = 10, ARRIVE_F = 200;
const SCENES = {
  def: sceneState('default'),
  rat: Object.assign({}, BASE, {
    shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }],
    steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }],
    srcView: { cx: 0, cy: 0, s: 110 },
  }),
  poly: Object.assign({}, BASE, {
    shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
    steps: [
      { type: 'pown', params: { n: 2 }, on: true },
      { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true },
    ],
    srcView: { cx: 0, cy: 0, s: 110 },
  }),
};
const quiet = async () => {
  await settled({ max: LOAD_MAX_MS });
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
};
await view(700, 450, false, false);
// (the calls that set a program's uGlide, counted from the page's start, before the app's context takes its methods:
// window.__gfdUni.n; the locations getUniformLocation answers for the name uGlide are those calls' first argument. y:
// the most uGlide.y a draw call drew with since it was reset, null while no draw's program has a uGlide: each program's
// value as its last uniform2f set it, 0 before any, the program in use the context's last useProgram's)
const UNI = `(() => {
  if (window.__gfdUni) return;
  const C = window.__gfdUni = { n: 0, y: null }, G = WebGL2RenderingContext.prototype;
  const L = new WeakMap(), V = new WeakMap(), U = new WeakMap();
  const gl = G.getUniformLocation;
  G.getUniformLocation = function (p, name) {
    const l = gl.apply(this, arguments);
    if (l && name === 'uGlide') {
      L.set(l, p);
      if (!V.has(p)) V.set(p, 0);
    }
    return l;
  };
  const up = G.useProgram;
  G.useProgram = function (p) {
    U.set(this, p);
    return up.apply(this, arguments);
  };
  const u2 = G.uniform2f;
  G.uniform2f = function (l, x, y) {
    if (l && L.has(l)) {
      C.n++;
      V.set(L.get(l), y);
    }
    return u2.apply(this, arguments);
  };
  for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const d = G[k];
    G[k] = function () {
      const p = U.get(this);
      if (p && V.has(p)) C.y = Math.max(C.y ?? 0, V.get(p));
      return d.apply(this, arguments);
    };
  }
})();`;
await send('Page.addScriptToEvaluateOnNewDocument', { source: UNI });
const open = async (key, f) => {
  const ns = 'glfade' + Date.now();
  await seed(ns, SCENES[key]);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function"' });
  // (each frame that drew a new glide record: its place, the record's move and patMs, an FNV-1a hash of the left pane's
  // pixels, the calls that set a uGlide since the frame before (uni) and the steps view's motion as a task after the
  // frame reads it, __cmwSteps().patMove (pm))
  await ev(`(() => {
    const raf = window.__rafOrig || requestAnimationFrame.bind(window);
    const R = window.__gfd = { on: false, fr: [], rec: null };
    Object.defineProperty(R, 'uni', { get: () => window.__gfdUni.n, set: (v) => { window.__gfdUni.n = v; } });
    // (the pane's pixels: their hash, and their change from the frame before as glide_frames.js reads it, the mean
    // absolute change of r, g and b, 0..255; R.px: the frame before's)
    const read = () => {
      const c = document.getElementById('canvasL');
      const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const d = new Uint32Array(px.buffer), p = R.px;
      let h = 2166136261, sum = 0;
      for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
      if (p && p.length === px.length) {
        for (let i = 0; i < px.length; i += 4) {
          sum += Math.abs(px[i] - p[i]) + Math.abs(px[i + 1] - p[i + 1]) + Math.abs(px[i + 2] - p[i + 2]);
        }
      }
      R.px = px;
      return { h: h >>> 0, d: p ? sum / (0.75 * px.length) : null };
    };
    // (R.all: every frame of the glide, a new record or not: its place (the thread's), the most uGlide.y its draws drew
    // with (y) and its change)
    const tick = () => {
      if (!R.on) return;
      const s = __cmwSteps(), g = s.glide, fresh = !!g && g !== R.rec && g.b != null && g.u != null;
      const uni = R.uni, y = window.__gfdUni.y, px = read();
      R.uni = 0;
      window.__gfdUni.y = null;
      R.rec = g;
      if (fresh) R.fr.push({ x: g.b - 1 + g.u, move: g.move, ms: g.patMs, pm: s.patMove, uni, h: px.h });
      R.all.push({ x: s.x, fresh, y, d: px.d });
      if (!s.moving) R.on = false;
      else raf(tick);
    };
    R.start = () => {
      R.on = true;
      R.fr = [];
      R.all = [];
      R.px = null;
      R.uni = 0;
      window.__gfdUni.y = null;
      R.rec = __cmwSteps().glide;
      raf(tick);
      return 1;
    };
    // (the uniform calls of the frame at rest drawn after a switch of the fade and the view's scale set to s, after
    // three animation frames: a change of the view, so that the frame is drawn anew)
    R.rest = (fade, s) => new Promise((done) => {
      R.uni = 0;
      __cmwSteps({ patFade: fade });
      const win = __cmwSteps().win;
      __cmwSet('srcView', Object.assign({}, win && { cx: win[0], cy: win[1] }, { s }));
      raf(() => raf(() => raf(() => done(R.uni))));
    });
    return 1;
  })()`);
  await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK},
    half: false }), 1`);
  await settled({
    only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()',
  });
  const v = SCENES[key].srcView;
  await ev(`__cmwSet('srcView', { cx: ${v.cx}, cy: ${v.cy}, s: ${v.s * f} }), 1`);
  await quiet();
};
// one glide 0 -> last with the fade on or off -> its fresh frames { x, move, h }
const glide = async (fade) => {
  await ev(`(__cmwSteps({ patFade: ${fade}, go: 0, now: true }), 1)`);
  await settled({
    only: true, max: LOAD_MAX_MS,
    until: '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()',
  });
  await quiet();
  await ev('(__gfd.start(), __cmwSteps({ go: __cmwSteps().planes.length - 1 }), 1)');
  const g = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!window.__gfd.on' });
  return { ok: g.ok, fr: await ev('__gfd.fr'), all: await ev('__gfd.all') };
};
// the uniform calls of a frame at rest with the fade on and off, the page quiet first
const restUni = async (fade, s) => { await quiet(); return ev(`__gfd.rest(${fade}, ${s})`); };
// the slow frames of the glide on, those before its first faded frame (move 0, as every frame before it: each program's
// uGlide holds (0, 0) from the glide before), and those that set a uGlide
const slowUni = (on) => {
  const k = on.fr.findIndex((f) => f.move > 0), slow = on.fr.slice(1, k < 0 ? on.fr.length : k);
  return { n: slow.length, set: slow.filter((f) => f.uni > 0).map((f) => ({ x: +f.x.toFixed(4), calls: f.uni })) };
};
const q = (a, p) => {
  const s = a.slice().sort((u, v) => u - v);
  return s.length ? +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(3) : null;
};
// the frames of b at a place a drew too: { n, diff (b's frames whose pixels differ from a's there) }, of b's frames
// that pick(f) keeps
const pair = (a, b, pick) => {
  const at = new Map(a.fr.map((f) => [f.x, f.h]));
  const both = b.fr.filter((f) => pick(f) && at.has(f.x));
  const diff = both.filter((f) => f.h !== at.get(f.x)).map((f) => ({ x: +f.x.toFixed(4), move: f.move }));
  return { n: both.length, diff };
};
for (const key of Object.keys(SCENES)) for (const f of [1, 4]) {
  const tag = `${key} x${f}`;
  await open(key, f);
  // (the first two glides make what a glide's first frames wait for at this scale, the sheet key's pole tracks and the
  // warm-ups among them: the compared glides then start alike)
  await glide(false);
  await glide(false);
  const off = await glide(false), on = await glide(true);
  ok(`${tag}: both glides ran to their end`, off.ok && on.ok, { off: off.ok, on: on.ok });
  const r = pair(off, on, (q) => q.move != null && q.move < QUARTER);
  info[tag] = {
    frames: on.fr.length,
    under: r.n,
    over: on.fr.filter((q) => q.move >= QUARTER).length,
    maxMove: Math.max(0, ...on.fr.map((q) => q.move || 0)),
    diff: r.diff.slice(0, 5),
  };
  ok(`${tag}: every frame under a quarter cell a frame is the fade-off frame (${r.diff.length} of ${r.n} differ)`,
    r.diff.length === 0, r.diff.slice(0, 5));
  ok(`${tag}: at least ${MIN} frames under a quarter cell are compared`, r.n >= MIN, r.n);
  const su = slowUni(on), ms = on.fr.map((f) => f.ms).filter((m) => m != null && m > 0);
  info[tag].slowUni = { n: su.n, set: su.set.slice(0, 5), all: on.fr.reduce((t, f) => t + f.uni, 0) };
  info[tag].TIMING = `svPatAt ms a moving frame: median ${q(ms, 0.5)}, p95 ${q(ms, 0.95)}, max ${q(ms, 1)}`
    + ` over ${ms.length} frames (reported, not gated)`;
  ok(`${tag}: a slow frame (move 0, as every frame before it) sets no uGlide (${su.set.length} of ${su.n} do)`,
    su.n >= SLOW_MIN && su.set.length === 0, su.set.slice(0, 5));
  if (info[tag].over > 0) {
    ok(`${tag}: control: the glide's faded frames set uGlide (the count reads the app's context)`,
      info[tag].slowUni.all > 0, info[tag].slowUni);
  }
  const stale = on.fr.filter((f) => f.pm !== 0);
  ok(`${tag}: after each frame's draw the motion reads 0 again (a draw outside the frame takes none)`,
    stale.length === 0, stale.slice(0, 3).map((f) => ({ x: f.x, move: f.move, pm: f.pm })));
  // (the view's scale nudged and back, so each frame at rest is drawn anew from the same change)
  const s0 = SCENES[key].srcView.s * f;
  const ru = { on: await restUni(true, s0 * 1.001), off: await restUni(false, s0) };
  info[tag].restUni = ru;
  ok(`${tag}: a frame at rest sets no uGlide, the fade on or off`, ru.on === 0 && ru.off === 0, ru);
  if (f === 1) {
    const again = await glide(false), c = pair(off, again, () => true);
    info[tag].control = { n: c.n, diff: c.diff.length };
    ok(`${tag}: control: a second fade-off glide draws the same pixels (${c.diff.length} of ${c.n} differ)`,
      c.n >= MIN && c.diff.length === 0, c);
  }
}
// the glide's last frame before its plane at full weight (move 0), so the plane's exact picture at rest follows it with
// no change of weight: rat at x200, whose pattern is faded until the glide's last frames
{
  await open('rat', ARRIVE_F);
  const g = await glide(true), last = g.fr.filter((q) => q.x < 1).slice(-1)[0];
  info[`rat x${ARRIVE_F} arrival`] = { last, before: g.fr.filter((q) => q.x < 1).slice(-4, -1) };
  ok(`rat x${ARRIVE_F}: the glide ran to its end and faded its pattern on the way (a move over a quarter cell)`,
    g.ok && g.fr.some((q) => q.move >= QUARTER), g.fr.map((q) => q.move));
  ok(`rat x${ARRIVE_F}: the glide's last frame before its plane is drawn at full weight (move 0)`,
    !!last && last.move === 0, last);
}
// a frame drawn on a plane the glide passes through without stopping carries the fade of the glide frames beside it:
// def at x200, the glide 0 -> 2, its pattern faded before plane 1 and after it. Each frame on plane 1 (x 1, the thread
// there) whose moving neighbours both drew with a motion over a quarter cell draws with one too, and glide_frames.js's
// analyse(), over every frame of the glide, finds no pop at it or at the frame after it (the changes into and out of
// it)
{
  await open('def', ARRIVE_F);
  const g = await glide(true), last = await ev('__cmwSteps().planes.length - 1'), all = g.all;
  // (the moving frames before and after frame i)
  const nb = (i, s) => {
    for (let j = i + s; j >= 0 && j < all.length; j += s) {
      if (all[j].x !== all[i].x) return all[j];
    }
    return null;
  };
  const on = all.map((q, i) => ({ q, i, a: nb(i, -1), b: nb(i, 1) })).filter(({ q, i, a, b }) => (
    q.x > 0 && q.x < last && Math.abs(q.x - Math.round(q.x)) < 1e-9 && a && b && (i === 0 || all[i - 1].x !== q.x)));
  const rows = on.filter(({ a, b }) => a.y >= QUARTER && b.y >= QUARTER)
    .map(({ q, i, a, b }) => ({ i, x: q.x, y: q.y, d: q.d, around: [a.y, b.y] }));
  const pops = analyse(all.map((q) => ({ x: q.x, d: q.d }))).pops
    .filter((p) => rows.some((r) => p.i === r.i || p.i === r.i + 1));
  info[`def x${ARRIVE_F} passed plane`] = {
    last, rows, pops, near: rows.map(({ i }) => all.slice(Math.max(0, i - 2), i + 3)),
  };
  ok(`def x${ARRIVE_F}: the glide ran to its end and passed plane 1 with both its neighbours faded`
    + ` (the row's precondition)`,
    g.ok && rows.length > 0, on.map(({ q, a, b }) => [a, q, b]));
  const flat = rows.filter((r) => !(r.y >= QUARTER));
  ok(`def x${ARRIVE_F}: a frame on a passed plane draws with its neighbours' fade`
    + ` (${flat.length} of ${rows.length} at full weight)`,
    flat.length === 0, flat);
  ok(`def x${ARRIVE_F}: glide_frames.js finds no pop into or out of a frame on a passed plane (${pops.length})`,
    pops.length === 0, pops);
}
await ev('(__cmwSteps({ patFade: true, clock: 0 }), 1)');
return { pass: fails.length === 0, fails, info };
