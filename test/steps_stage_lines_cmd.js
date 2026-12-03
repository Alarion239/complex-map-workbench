// A later plane's shape gets its refined outline whatever the machine's load when it was first built (#2846): a refinement that
// missed the frame's budget in shapeGPU (refineNow) is made up at rest by the line job, as for a shape of plane z, under the maps
// from the shape's own plane to the planes its outline is drawn in (lineSpecNow(s)). The perf suite's stages3 scene (a disc of
// plane z, a disc of plane 1, a half-plane of plane 2 and an annulus of plane 3 under z² → +1 → exp), the steps view parked on
// plane 3, loaded twice: as it is, and with the CPU throttled THROTTLE times while it loads, so that the first refinements miss
// their budget, the throttling lifted once the page is ready. Each load waits for the line job to settle (__cmwLines(): nothing
// running, every line current). Then:
// - each shape's outline is current for its line key, and refined where it is drawn under a map (MAPPED: s1 to s3; s4, a shape of
//   the plane shown, is drawn in its own plane alone, its samples as they are);
// - each shape draws as many segments after the throttled load as after the other: the outline does not depend on the load.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const THROTTLE = 8, MAPPED = ['s1', 's2', 's3'];
const STATE = {
  shapes: [
    { id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 },
    { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 },
    { id: 's3', kind: 'halfplane', a: [1.5, 0], b: [1.5, 1], stage: 2 },
    { id: 's4', kind: 'annulus', c: [0, 0], r1: 2, r2: 5, stage: 3 },
  ],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }, { type: 'exp', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 },
};
const READY = 'typeof __cmwSteps === "function" && typeof __cmwLines === "function"';
const SETTLED = '(() => { const L = __cmwLines(); return L.length > 0 && L.every((l) => !l.running && l.current); })()';
const lines = () => ev('__cmwLines().filter((l) => /^s[1-4]$/.test(l.id)).map((l) => ({ id: l.id, refined: l.refined, current: l.current, segs: l.segs }))');
await view(1440, 900, false, false);
const runs = {};
for (const [tag, rate] of [['plain', 1], ['throttled', THROTTLE]]) {
  if (rate > 1) await send('Emulation.setCPUThrottlingRate', { rate });
  try {
    await loadView('steps', 'svstagelines' + tag + Date.now(), STATE);
    await settled({ max: 120000, until: READY });
    await ev('__cmwSteps({ scope: "all", surf: "plane", go: 3, now: true }); 1');
    await settled({ max: 120000, until: '!__cmwSteps().moving' });
  } finally { if (rate > 1) await send('Emulation.setCPUThrottlingRate', { rate: 1 }); }
  const r = await settled({ max: 120000, until: SETTLED });
  runs[tag] = { settled: r.ok, lines: await lines() };
}
info.runs = runs;
for (const tag of ['plain', 'throttled']) {
  const L = runs[tag].lines || [];
  ok(`${tag}: the line job settles`, runs[tag].settled, runs[tag]);
  for (const id of ['s1', 's2', 's3', 's4']) {
    const l = L.find((x) => x.id === id);
    ok(`${tag}: ${id}'s outline is current for its line key${MAPPED.includes(id) ? ', and refined' : ''}`, !!l && l.current && (l.refined || !MAPPED.includes(id)), l);
  }
}
for (const id of ['s1', 's2', 's3', 's4']) {
  const a = (runs.plain.lines || []).find((x) => x.id === id), b = (runs.throttled.lines || []).find((x) => x.id === id);
  ok(`${id} draws as many segments after the throttled load as after the plain one`, !!a && !!b && a.segs === b.segs, { plain: a, throttled: b });
}
return { pass: fails.length === 0, fails, info };
