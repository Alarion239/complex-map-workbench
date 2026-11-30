'use strict';
/* global module */
// The perf suite's unit sv.tie_mesh, registered with run.js's unit(): kit holds run.js's helpers and state, and kit.B()
// its browser.
// The pre-mapped meshes (SphereMesh) of z³ then cos about 0 at rest on w₂, the pane's and its outer ring's, which end on
// the work budget or the node budget about the critical value's preimages (#2286). Built undisturbed: the time from the
// arrival until both are built, their nodes and work, the CPU they took, each and in all (__cmwSphere's
// stats), the main thread's long tasks meanwhile (the longest, and how many passed SV_TIE_LONG_MS: their jobs run in
// slices) and the GL bytes held: info rows. Then a pan within their guard box (panPlane), every frame of which draws
// them; and, with them dropped (__cmwSmReset) and building again, pan legs (there, and back) and scrubs of the strip from w₂ to w₁, each
// begun while their jobs run (.pan_building, .scrub_building; .building_after: the share of those legs that
// ended with a job still running); and the time from a glide's press to its first frame, pressed while they build
// and once they are built (.glide_building.first_ms, .glide_built.first_ms); and the built pass again at dpr 2 (.dpr2),
// where the pane has four times the device pixels for the same budgets
const SV_TIE_LONG_MS = 50;
module.exports = (unit, kit) => unit('sv.tie_mesh', 'the steps view, z³ then cos about 0 at rest on w₂: its pre-mapped meshes (the pane\'s and its outer ring\'s), the time from the arrival until both are built, the CPU they took (each and in all), the long tasks meanwhile, their nodes and the GL bytes held (info); a pan of the plane within their guard box, which draws them every frame; a pan and a scrub begun while they build, a glide\'s press to its first frame while they build and once built; and the built meshes and their pan again at dpr 2 (#2286)', async () => {
  const B = kit.B(), { put, detail, settle, pageNow, openSteps, panPlane, windowStats, jankIn, legSummary, paneRect, setDpr, putInteraction, REPS, SETTLE_TIMEOUT, SV_TIE_STATE } = kit;
  const pre = 'sv.tie_mesh';
  // (both meshes built, the pane's and its outer ring's, and none building or asked for; whether a frame draws them is
  // smNeed's call, not the build's)
  const BUILT = '(() => { const q = __cmwSphere(); return q.entries.length >= 2 && q.jobs.length === 0 && !q.kick; })()';
  const BUILDING = '(() => { const q = __cmwSphere(); return q.jobs.length > 0; })()';
  const putLong = async (id, a, b) => {
    const ds = (await B.ev(`__perf.longSince(${a}, ${b})`)).map((t) => t[1]);
    put(`${id}.long_max_ms`, 'info', 'ms', [Math.max(0, ...ds)]);
    put(`${id}.long_over_${SV_TIE_LONG_MS}`, 'info', '', [ds.filter((d) => d > SV_TIE_LONG_MS).length]);
  };
  // (the page opened, the meshes built undisturbed and the rows above read, then the pan within their guard box, under
  // the id `id`; alpha 1, the colour plane first: plane w₂ at rest is drawn by its carried meshes, then by their
  // pre-mapped ones)
  const builtPass = async (id) => {
    await openSteps(Object.assign({}, SV_TIE_STATE, { alpha: 1 }));
    await B.ev("document.querySelector('.sv-cp').click(), 1");
    await settle(await pageNow());
    const t0 = await pageNow(), ms0 = await B.ev('__cmwSphere().stats.ms');
    await B.ev("__cmwSteps({ scope: 'all', go: 2, now: true }), 1");
    await B.until(BUILT, 120000);
    const t1 = await pageNow(), q = await B.ev('(() => { const q = __cmwSphere(); return { ms: q.stats.ms, entries: q.entries.map((e) => ({ slot: e.slot, nodes: e.nodes, work: e.work, ms: e.ms, partial: e.partial })) }; })()');
    put(`${id}.built_ms`, 'info', 'ms', [t1 - t0]);
    put(`${id}.cpu_ms`, 'info', 'ms', [q.ms - ms0]);
    // (each mesh's own CPU: the pane's, __svAll, and its outer ring's, __svRing, whose budgets differ)
    for (const [tag, re] of [['all', /^__svAll\|/], ['ring', /^__svRing\|/]]) { const e = q.entries.find((x) => re.test(x.slot)); if (e) put(`${id}.${tag}_cpu_ms`, 'info', 'ms', [e.ms]); }
    put(`${id}.nodes`, 'info', '', [q.entries.reduce((a, e) => a + e.nodes, 0)]);
    detail(`${id}.meshes`, JSON.stringify(q));
    await putLong(id, t0, t1);
    const mem = await B.ev('__perf.mem()');
    put(`${id}.gpu_live_bytes`, 'info', 'B', [mem.live]);
    put(`${id}.gpu_peak_bytes`, 'info', 'B', [mem.peak]);
    await settle(await pageNow());
    await panPlane(id);
  };
  await builtPass(pre);
  // (a leg begun while the meshes build: dropped, the pane asked again at w₂, and the leg started once a job runs)
  const strip = () => B.ev(`(() => { const ps = document.querySelectorAll('.sv-plane'), a = ps[1].getBoundingClientRect(), b = ps[2].getBoundingClientRect(); return { x1: a.left + a.width / 2, x2: b.left + b.width / 2, y: a.top + a.height / 2 }; })()`);
  let legs = 0, after = 0;
  const building = async (fn) => {
    await B.ev("__cmwSteps({ scope: 'all', go: 2, now: true }), 1");
    await B.until(BUILT, 120000);
    await B.ev('__cmwSmReset(), __cmwSteps({ x: 2 }), 1');
    await B.until(BUILDING, 20000);
    const a = await pageNow();
    await fn();
    const b = await pageNow();
    legs++; if (await B.ev(BUILDING)) after++;
    const w = await windowStats(a, b), st = await settle(b);
    await putLong(`${pre}.building_leg${legs}`, a, b);
    return Object.assign(w, { settle: st.timeout ? null : Math.max(0, st.t - b), settleTimeout: st.timeout, jank: await jankIn(b + 1, st.now), a, b });
  };
  const pans = [], scrubs = [];
  for (let i = 0; i < REPS; i++) {
    const r = await paneRect();
    const l1 = await building(() => B.drag(r.cx - 80, r.cy - 35, r.cx + 80, r.cy + 35, { n: 40, dt: 16, button: 'middle' }));
    const l2 = await building(() => B.drag(r.cx + 80, r.cy + 35, r.cx - 80, r.cy - 35, { n: 40, dt: 16, button: 'middle' }));
    pans.push(legSummary([l1, l2], 'pointermove'));
    const s = await strip();
    const s1 = await building(() => B.drag(s.x2, s.y, s.x1, s.y, { n: 40, dt: 16 }));
    const s2 = await building(async () => { const t = await strip(); await B.drag(t.x2, t.y, t.x1, t.y, { n: 40, dt: 16 }); });
    scrubs.push(legSummary([s1, s2], 'pointermove'));
  }
  // (a glide to w₁ pressed while they build, and once they are built: the time from the press to its first frame off w₂,
  // the Play gate's wait included; the pre-mapped meshes' jobs are idle jobs, not the gate's)
  const first = { building: [], built: [] };
  for (let i = 0; i < REPS; i++) {
    for (const k of ['building', 'built']) {
      await B.ev("__cmwSteps({ scope: 'all', go: 2, now: true }), 1");
      await B.until(BUILT, 120000);
      if (k === 'building') { await B.ev('__cmwSmReset(), __cmwSteps({ x: 2 }), 1'); await B.until(BUILDING, 20000); } else await settle(await pageNow());
      const a = await pageNow();
      await B.ev('__cmwSteps({ go: 1 }), 1');
      await B.until('__cmwSteps().x < 1.999', 60000, 5);
      first[k].push((await pageNow()) - a);
      await B.until('!__cmwSteps().moving', SETTLE_TIMEOUT, 20);
    }
  }
  for (const k of ['building', 'built']) put(`${pre}.glide_${k}.first_ms`, 'info', 'ms', first[k]);
  // (the same at dpr 2: four times the device pixels, the same budgets)
  await setDpr(2);
  try { await builtPass(`${pre}.dpr2`); } finally { await setDpr(1); }
  putInteraction(`${pre}.pan_building`, pans);
  putInteraction(`${pre}.scrub_building`, scrubs);
  put(`${pre}.building_after`, 'info', '', [after / Math.max(1, legs)]);
}, { timeoutS: 900 });
