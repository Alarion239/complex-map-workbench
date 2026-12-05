// The steps view draws the colour plot and the pull-backs (color, the Cauchy style's cauchyF, pre) in map mode 0 only, at
// rest and in a glide, whose moving pictures are the meshes', the lines', the carried colour's and, under the carried mesh
// past the colour plane, the colour globe's (sphereP). So it links none of the three in a map mode other than 0, from the
// page's load through the warm-up at rest, on the plane and on the globe, while it does plan the colour globe in mode 1:
// - the default example, on a fresh page: none from the load to the end of the warm-up; then on the globe, to the end of
//   its warm-up, Everywhere; then a glide there and back, the plane again, and ▶ to the last plane (a draw that asks for
//   a program starts it, so none of these draws asked for one either);
// - the Cauchy style's pre-mapped colour (regionPKZ), which a frame at rest takes only where the chain has an inverse
//   plan: for z + tan z, which has none, it is not linked in any map mode, from the load through the glide to plane w
//   and the warm-up there (so no glide waits on it); for z + 1/z, which has one, it is linked in mode 0; and for z + 1/z
//   then d/dz with the colour plane moved to w₂, where plane w₁ is not coloured (the d/dz between) and its frame at rest
//   takes the pre-mapped mesh, a chain edit's prestart links it in mode 0;
// - the Cauchy style (z + 1/z, the unit circle its curve, the colour plane at z): none from the load to the end of the
//   warm-up, nor after a glide to plane w and back;
// - z², then z + sin z on the globe, Everywhere, the colour plane at z: the colour globe's program in mode 1 is linked
//   before the glide from plane w₁ to w₂ (which the carried mesh draws, its colour the globe's in that glide's map mode)
//   asks for it, and none of the three in a map mode other than 0 after it;
// - All at once (map mode 3), eᶻ then (z − 1)/(z + 1) with a disc staged on the last plane (pulled back to the planes
//   before it), Everywhere: none from the load to the end of the warm-up, nor in the glide from plane z to the last;
// controls: the colour plot (color, cauchyF) and the globe's (sphereP) are linked in mode 0, the glide's meshes and lines
// (tfRegion, tfLine) in mode 1, the carried mesh draws the globe glide's frames, the order is All at once there, and the
// glides move and end on their planes.
// Every page runs with test/lib/late_links.js installed before it loads: its parallel-compile extension is what lets the
// warm-up's modes group and the steps view's prestart plan map modes on a back end that links at once (lavapipe), as on a
// GPU machine. Links are read from GLR.profile() (the page opened with ?glprof).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// the waits (ms): for a page and its warm-up, and for a glide or a play to its end; each link's late landing
const LOAD_MS = 60000, WARM_MS = 240000, GLIDE_MS = 180000, LINK_MS = 300;
// the ms between two looks at the All-at-once glide, and its time a frame (a fixed clock, so that a slow renderer draws its
// frames between the planes too)
const SAMPLE_MS = 10, GLIDE_CLOCK_MS = 20;
const MODE0 = ['color', 'cauchyF', 'pre'];
const NONE = 'no color, cauchyF or pre in a map mode other than 0';
// (every link so far as name:mode, those of the three in a map mode other than 0, and the warm-up's end: its groups done,
// nothing linking, the chain ready)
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
const custom = (expr) => ({ type: 'custom', params: { expr, cut: 180 }, on: true });
const { selectStep } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'step_pick_kit.js'), 'utf8'))({ ev, settled, ok });
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const inj = await installLateLinks(send, LINK_MS);
try {
  await view(1440, 900, false, false);

  // the default example: at rest, on the globe, a glide there and back, and ▶ on the plane
  {
    await open(null);
    const w0 = await warmed();
    const atRest = await links();
    ok('the default example: the warm-up at rest ends, with the parallel-compile extension (control)', w0.ok && await ev('!!window.__lateLinks && __lateLinks.links > 0'), { wait: w0, warm: await ev('__cmwWarm()'), late: await ev('window.__lateLinks') });
    ok(`the default example, from the load to the end of the warm-up: ${NONE}`, others(atRest).length === 0, others(atRest));
    ok('the default example: the colour plot is linked in mode 0, and the glide\'s meshes and lines in mode 1 (control)', atRest.includes('color:0') && atRest.includes('tfRegion:1') && atRest.includes('tfLine:1'), atRest);
    await ev("__cmwSteps({ surf: 'sphere' }), 1");
    await settled({ max: GLIDE_MS, only: true, until: '__cmwSteps().surf === "sphere" && GLR.profile().some((p) => p.name === "sphereP")' });
    await warmed();
    // (Everywhere: the prestart runs again, now that the colour globe has been drawn)
    await ev("__cmwSteps({ scope: 'all' }), 1");
    const w1 = await warmed();
    const globe = await links();
    ok('the default example on the globe: the warm-up ends, with the colour globe linked in mode 0 (control)', w1.ok && globe.includes('sphereP:0'), { wait: w1, globe });
    ok(`the default example on the globe, to the end of its warm-up: ${NONE}`, others(globe).length === 0, others(globe));
    const x0 = await ev('__cmwSteps().x'), n = await ev('__cmwSteps().planes.length - 1'), on = x0 + 1 <= n ? x0 + 1 : x0 - 1;
    const g1 = await glideTo(on), g2 = await glideTo(x0);
    await ev("__cmwSteps({ surf: 'plane', go: 0, now: true }), 1");
    await warmed();
    await ev('__cmwSteps({ play: true }), 1');
    const p = await settled({ max: GLIDE_MS * 2, only: true, until: `!__cmwSteps().moving && !__cmwSteps().play && __cmwSteps().x === ${n}` });
    ok('the default example: the glides on the globe and ▶ on the plane end on their planes (control)', g1.ok && g2.ok && p.ok, { g1, g2, play: p, x: await ev('__cmwSteps().x') });
    const drawn = await links();
    ok(`the default example, after the glides on the globe and ▶ on the plane: ${NONE}`, others(drawn).length === 0, others(drawn));
    info.defaultExample = { atRest: atRest.length, globe: globe.length, drawn: drawn.length };
  }

  // the Cauchy style's pre-mapped colour, regionPKZ: a chain with no inverse plan (z + tan z: its plane w at rest drawn by
  // the live carried mesh, not the exact pass) and one with a plan (z + 1/z: drawn by the exact pass)
  {
    const CIRCLE = [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }];
    for (const [tag, expr, planned] of [['z + tan z', 'z+\\tan z', false], ['z + 1/z', 'z+\\frac{1}{z}', true]]) {
      await open({ v3: true, v4: true, v5: true, v6: true, shapes: CIRCLE, steps: [custom(expr)], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, focus: 0, pattern: 'checker', dc: 'cauchy' });
      await ev("__cmwSelect('s1'), __cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true }), 1");
      const w0 = await warmed(), g = await glideTo(1), w1 = await warmed();
      const rest = await ev('__cmwSteps().rest'), carried = await ev('GLR.carryNames(false, true)');
      const linked = await links();
      ok(`the Cauchy style on ${tag}: the warm-ups and the glide to plane w end, plane w at rest drawn by the ${planned ? 'exact pass' : 'live carried mesh'}, with the style's carried programs linked in mode 0 (control)`, w0.ok && g.ok && w1.ok && !!rest && rest.path === (planned ? 'inverse' : 'mesh') && carried.length > 0 && carried.every((n) => linked.includes(n + ':0')), { w0, g, w1, rest, carried, linked: linked.filter((n) => /^region|^carry/.test(n)) });
      const pkz = linked.filter((n) => n.startsWith('regionPKZ:'));
      if (planned) ok(`the Cauchy style on ${tag}, which has an inverse plan: its pre-mapped colour (regionPKZ) is linked in mode 0`, pkz.includes('regionPKZ:0'), pkz);
      else ok(`the Cauchy style on ${tag}, which has no inverse plan: its pre-mapped colour (regionPKZ), which no frame draws, is linked in no map mode`, pkz.length === 0, pkz);
      info['cauchyPre' + (planned ? 'Plan' : 'NoPlan')] = { linked: linked.length, pkz };
    }
  }

  // the colour plane moved past a d/dz (z + 1/z, then d/dz, the colour plane at w₂): plane w₁ is not coloured, so its frame
  // at rest takes the pre-mapped mesh, drawn by regionPKZ; the prestart after a chain edit (z + 2/z typed and committed)
  // starts it for the new chain
  {
    const CIRCLE = [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }];
    await open({ v3: true, v4: true, v5: true, v6: true, shapes: CIRCLE, steps: [custom('z+\\frac{1}{z}'), { type: 'deriv', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, focus: 0, pattern: 'checker', dc: 'cauchy' });
    await ev("__cmwSelect('s1'), __cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true }), 1");
    const w0 = await warmed();
    await ev('__cmwSteps({ T: 2 }), 1');
    const pkzN = (l) => l.filter((n) => n === 'regionPKZ:0').length;
    const k0 = await ev('GLR.chainKey'), pkz0 = pkzN(await links());
    // (step 1's Inspector, its chip pressed: the Inspector shows the last step, the d/dz, until a step is chosen)
    await selectStep(1);
    const edited = await ev(`(() => {
      const i = document.querySelector('#propsPanel input[data-pkey="expr"]');
      if (!i) return false;
      i.focus();
      i.value = 'z+2/z';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
      i.blur();
      return true;
    })()`);
    await ev("__cmwSelect('s1'), 1");
    await settled({ max: LOAD_MS, only: true, until: `GLR.chainKey !== ${JSON.stringify(k0)}` });
    const w1 = await warmed();
    const T = await ev('__cmwSteps().T'), k1 = await ev('GLR.chainKey'), pkz1 = pkzN(await links());
    ok('the Cauchy style on z + 1/z then d/dz, the colour plane at w₂: the chain edit lands and the warm-ups end, the colour plane kept (control)', w0.ok && w1.ok && edited && T === 2 && k1 !== k0, { w0, w1, edited, T, changed: k1 !== k0 });
    ok('the Cauchy style on z + 1/z then d/dz, the colour plane at w₂, after a chain edit: the pre-mapped colour (regionPKZ) that plane w₁ at rest takes is linked in mode 0 for the new chain', pkz1 > pkz0, { pkz0, pkz1 });
    info.cauchyPrePastDeriv = { pkz0, pkz1 };
  }

  // the Cauchy style
  {
    const CIRCLE = [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }];
    await open({ v3: true, v4: true, v5: true, v6: true, shapes: CIRCLE, steps: [custom('z+\\frac{1}{z}')], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, focus: 0, pattern: 'checker', dc: 'cauchy' });
    await ev("__cmwSelect('s1'), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true }), 1");
    const w0 = await warmed();
    const atRest = await links();
    ok('the Cauchy style: the warm-up at rest ends, with the style\'s colour plot linked in mode 0 (control)', w0.ok && await ev('__cmwState().dc === "cauchy"') && atRest.includes('cauchyF:0'), { wait: w0, atRest });
    ok(`the Cauchy style, from the load to the end of the warm-up: ${NONE}`, others(atRest).length === 0, others(atRest));
    const g1 = await glideTo(1), g2 = await glideTo(0);
    ok('the Cauchy style: the glide to plane w and back ends on its planes (control)', g1.ok && g2.ok, { g1, g2 });
    const drawn = await links();
    ok(`the Cauchy style, after the glide to plane w and back: ${NONE}`, others(drawn).length === 0, others(drawn));
    info.cauchy = { atRest: atRest.length, drawn: drawn.length };
  }

  // z², then z + sin z on the globe, Everywhere, the colour plane at z, and the glide from plane w₁ to w₂
  {
    await open({ v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [custom('z^2'), custom('z+\\sin z')], srcView: { cx: 0, cy: 0, s: 52 }, nextId: 50, focus: 0 });
    await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'sphere', go: 1, now: true }), 1");
    await settled({ max: GLIDE_MS, only: true, until: '__cmwSteps().surf === "sphere" && GLR.profile().some((p) => p.name === "sphereP" && p.mode === 0)' });
    // (the prestart again, now that the colour globe has been drawn, then the colour plane at z)
    await ev("__cmwSteps({ scope: 'in' }), __cmwSteps({ scope: 'all' }), __cmwSteps({ T: 0 }), 1");
    const planned = await settled({ max: WARM_MS, only: true, until: 'GLR.profile().some((p) => p.name === "sphereP" && p.mode === 1) && GLR.pendingLinks === 0' });
    const before = await links();
    ok('z², then z + sin z on the globe, the colour plane at z: the colour globe\'s program in map mode 1 is linked before the glide from plane w₁ to w₂ asks for it', planned.ok && before.includes('sphereP:1'), { wait: planned, before });
    // (a frame of that glide held halfway: the carried mesh draws it, so its colour globe takes the glide's map)
    await ev('__cmwSteps({ x: 1.5 }), 1');
    const held = await settled({ max: GLIDE_MS, only: true, until: '__cmwSteps().x === 1.5 && (__cmwSvGlobe() || {}).path === "mesh"' });
    ok('z², then z + sin z on the globe: a frame held halfway from plane w₁ to w₂ is drawn by the carried mesh (control)', held.ok, { held, globe: await ev('(({ carried, path, a, b, u }) => ({ carried, path, a, b, u }))(__cmwSvGlobe() || {})') });
    await ev('__cmwSteps({ go: 1, now: true }), 1');
    const g = await glideTo(2);
    ok('z², then z + sin z on the globe: the glide from plane w₁ to w₂ ends there (control)', g.ok, { g, x: await ev('__cmwSteps().x'), T: await ev('__cmwSteps().T') });
    const drawn = await links();
    ok(`z², then z + sin z on the globe, after the glide from plane w₁ to w₂: ${NONE}`, others(drawn).length === 0, others(drawn));
    info.globeGlide = { before: before.length, drawn: drawn.length };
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
    ok(`All at once, from the load to the end of the warm-up: ${NONE}`, others(atRest).length === 0, others(atRest));
    // (the glide's place, its map mode and whether it goes all at once, every SAMPLE_MS until it ends)
    await ev(`(() => { const s = window.__m0 = []; const tick = () => { const q = __cmwSteps(); s.push([+q.x.toFixed(3), q.between && q.between.mode, q.all]); if (q.moving || q.x !== 2) setTimeout(tick, ${SAMPLE_MS}); }; __cmwSteps({ clock: ${GLIDE_CLOCK_MS} }); __cmwSteps({ go: 2 }); tick(); })(), 1`);
    const g = await settled({ max: GLIDE_MS, only: true, until: '!__cmwSteps().moving && __cmwSteps().x === 2' });
    await ev('__cmwSteps({ clock: 0 }), 1');
    const seen = await ev('window.__m0.filter((s) => s[0] > 0.1 && s[0] < 1.9)');
    const drawn = await links();
    ok('All at once: the glide from plane z to the last is one homotopy (map mode 3) all the way, and ends there (control)', g.ok && seen.length > 0 && seen.every((s) => s[1] === 3 && s[2]), { g, seen: seen.slice(0, 20), inside: seen.length, samples: await ev('window.__m0.length'), first: await ev('window.__m0.slice(0, 5)'), drawn });
    ok(`All at once, after the glide from plane z to the last: ${NONE}`, others(drawn).length === 0, others(drawn));
    info.allAtOnce = { atRest: atRest.length, drawn: drawn.length };
  }
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
info.lateLinks = await ev('window.__lateLinks || null');
return { pass: fails.length === 0, fails, info };
