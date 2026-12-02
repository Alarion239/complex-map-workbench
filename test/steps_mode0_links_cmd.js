// The steps view draws the colour plot, the pull-backs and the colour globe (color and the Cauchy style's cauchyF, pre,
// sphereP) in map mode 0 only, at rest and in a glide, whose moving pictures are the meshes', the lines' and the carried
// colour's. So it links none of them in another map mode, from the page's load through the warm-up at rest, on the plane
// and on the globe:
// - the default example, on a fresh page: none from the load to the end of the warm-up; then on the globe, to the end of
//   its warm-up, Everywhere; then a glide there and back, the plane again, and ▶ to the last plane (a draw that asks for
//   a program starts it, so none of these draws asked for one either);
// - All at once (map mode 3), eᶻ then (z − 1)/(z + 1) with a disc staged on the last plane (pulled back to the planes
//   before it), Everywhere: none from the load to the end of the warm-up, nor in the glide from plane z to the last;
// controls: the colour plot (color) and the globe's (sphereP) are linked in mode 0, the glide's meshes and lines
// (tfRegion, tfLine) in mode 1, the order is All at once there, and the glides move and end on their planes.
// Links are read from GLR.profile() (the page opened with ?glprof).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// the waits (ms): for a page and its warm-up, and for a glide or a play to its end
const LOAD_MS = 60000, WARM_MS = 240000, GLIDE_MS = 180000;
// the ms between two looks at the All-at-once glide, and its time a frame (a fixed clock, so that a slow renderer draws its
// frames between the planes too)
const SAMPLE_MS = 10, GLIDE_CLOCK_MS = 20;
const MODE0 = ['color', 'cauchyF', 'pre', 'sphereP'];
await view(1440, 900, false, false);
// (every link so far as name:mode, those of the three in another map mode, and the warm-up's end: its groups done, nothing
// linking, the chain ready)
const links = () => ev('GLR.profile().filter((p) => !p.inv).map((p) => p.name + ":" + p.mode)');
const others = (l) => l.filter((s) => MODE0.includes(s.split(':')[0]) && !s.endsWith(':0'));
const warmed = () => settled({ max: WARM_MS, only: true, until: '__cmwWarm().phase === "done" && GLR.pendingLinks === 0 && __cmwSteps().ready.ready' });
const glideTo = async (k) => {
  await ev(`__cmwSteps({ go: ${k} }), 1`);
  return settled({ max: GLIDE_MS, only: true, until: `!__cmwSteps().moving && __cmwSteps().x === ${k}` });
};
const open = async (st) => {
  const ns = 'mode0' + Date.now();
  if (st) await seed(ns, st);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps&glprof`);
  await settled({ max: LOAD_MS, only: true, until: 'typeof __cmwSteps === "function" && typeof __cmwWarm === "function" && !!window.GLR && typeof GLR.profile === "function"' });
  await adopted();
};

// the default example: at rest, on the globe, a glide there and back, and ▶ on the plane
{
  await open(null);
  const w0 = await warmed();
  const atRest = await links();
  ok('the default example: the warm-up at rest ends (control)', w0.ok, { wait: w0, warm: await ev('__cmwWarm()') });
  ok('the default example, from the load to the end of the warm-up: no color, pre or sphereP in another map mode than 0', others(atRest).length === 0, others(atRest));
  ok('the default example: the colour plot is linked in mode 0, and the glide\'s meshes and lines in mode 1 (control)', atRest.includes('color:0') && atRest.includes('tfRegion:1') && atRest.includes('tfLine:1'), atRest);
  await ev("__cmwSteps({ surf: 'sphere' }), 1");
  await settled({ max: GLIDE_MS, only: true, until: '__cmwSteps().surf === "sphere" && GLR.profile().some((p) => p.name === "sphereP")' });
  await warmed();
  // (Everywhere: the prestart runs again, now that the colour globe has been drawn)
  await ev("__cmwSteps({ scope: 'all' }), 1");
  const w1 = await warmed();
  const globe = await links();
  ok('the default example on the globe: the warm-up ends, with the colour globe linked in mode 0 (control)', w1.ok && globe.includes('sphereP:0'), { wait: w1, globe });
  ok('the default example on the globe, to the end of its warm-up: no color, pre or sphereP in another map mode than 0', others(globe).length === 0, others(globe));
  const x0 = await ev('__cmwSteps().x'), n = await ev('__cmwSteps().planes.length - 1'), on = x0 + 1 <= n ? x0 + 1 : x0 - 1;
  const g1 = await glideTo(on), g2 = await glideTo(x0);
  await ev("__cmwSteps({ surf: 'plane', go: 0, now: true }), 1");
  await warmed();
  await ev('__cmwSteps({ play: true }), 1');
  const p = await settled({ max: GLIDE_MS * 2, only: true, until: `!__cmwSteps().moving && !__cmwSteps().play && __cmwSteps().x === ${n}` });
  ok('the default example: the glides on the globe and ▶ on the plane end on their planes (control)', g1.ok && g2.ok && p.ok, { g1, g2, play: p, x: await ev('__cmwSteps().x') });
  const drawn = await links();
  ok('the default example, after the glides on the globe and ▶ on the plane: no color, pre or sphereP in another map mode than 0', others(drawn).length === 0, others(drawn));
  info.defaultExample = { atRest: atRest.length, globe: globe.length, drawn: drawn.length };
}

// All at once, with a disc staged on the last plane
{
  const EXP = { type: 'exp', params: {}, on: true }, MOB_STRIP = { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true };
  await open({ v3: true, v4: true, v5: true, v6: true, alpha: 1, homAll: true, steps: [EXP, MOB_STRIP], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 52 },
    shapes: [{ id: 'd2', kind: 'disc', c: [0.3, 0.2], r: 0.6, stage: 2, ci: 1, visible: true }] });
  await ev("__cmwSteps({ order: 'all', scope: 'all', surf: 'plane', go: 0, now: true }), 1");
  const w0 = await warmed();
  const atRest = await links();
  ok('All at once: the order is All at once and the warm-up at rest ends (control)', w0.ok && await ev('__cmwSteps().homAll'), { wait: w0, warm: await ev('__cmwWarm()'), homAll: await ev('__cmwSteps().homAll') });
  ok('All at once, from the load to the end of the warm-up: no color, pre or sphereP in another map mode than 0', others(atRest).length === 0, others(atRest));
  // (the glide's place, its map mode and whether it goes all at once, every SAMPLE_MS until it ends)
  await ev(`(() => { const s = window.__m0 = []; const tick = () => { const q = __cmwSteps(); s.push([+q.x.toFixed(3), q.between && q.between.mode, q.all]); if (q.moving || q.x !== 2) setTimeout(tick, ${SAMPLE_MS}); }; __cmwSteps({ clock: ${GLIDE_CLOCK_MS} }); __cmwSteps({ go: 2 }); tick(); })(), 1`);
  const g = await settled({ max: GLIDE_MS, only: true, until: '!__cmwSteps().moving && __cmwSteps().x === 2' });
  await ev('__cmwSteps({ clock: 0 }), 1');
  const seen = await ev('window.__m0.filter((s) => s[0] > 0.1 && s[0] < 1.9)');
  const drawn = await links();
  ok('All at once: the glide from plane z to the last is one homotopy (map mode 3) all the way, and ends there (control)', g.ok && seen.length > 0 && seen.every((s) => s[1] === 3 && s[2]), { g, seen: seen.slice(0, 20), inside: seen.length, samples: await ev('window.__m0.length'), first: await ev('window.__m0.slice(0, 5)'), drawn });
  ok('All at once, after the glide from plane z to the last: no color, pre or sphereP in another map mode than 0', others(drawn).length === 0, others(drawn));
  info.allAtOnce = { atRest: atRest.length, drawn: drawn.length };
}
return { pass: fails.length === 0, fails, info };
