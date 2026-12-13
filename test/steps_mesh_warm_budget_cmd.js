// The steps view's warm jobs and the map cache's budget (#3161): at rest, the jobs draw the frames the carried meshes
// draw, a glide's (svMeshWarm) and a plane's at rest (svRestWarmDraw), which make the carried colour's scratch entries
// (GLR.carryTmp). Over the cache's budget, the scratch sweep frees those entries a second after their last draw
// (freeStaleTmp), so a warm draw that makes them again over the budget, or puts the cache over it by making them,
// makes what the sweep frees a second later. On the Mountain King, Everywhere, at rest on plane 0 with its jobs done:
// - the colour plane changed (each glide's frame another key, svMeshDrawn), under the budget: the jobs draw the meshes'
//   glide frames (GL draws with svMeshWarm on the stack; control). They make no texture: the carried entries the page's
//   first jobs made are kept and drawn into again;
// - the budget squeezed to 1 byte, and the sweep's frees done (GLR.carryTmp.n 0; control); the colour plane changed
//   again with the jobs held (holdWarm: they wait for the rest of the gauge) until the frame shown has been drawn
//   (carry_kit's DRAWN) and the sweep has freed every scratch entry (GLR.tmpEntries 0; control), then the budget set a
//   byte above the cache, so that the cache is under its budget and any entry made again puts it over, and the jobs
//   let go: they end, and none of the carried scratch textures they make (createTexture with glideRevWarmJob and the
//   carry's carryPrep on the stack) is freed by the sweep (deleteTexture with freeTmp on the stack) in the FREED_MS
//   after: two of the sweep's passes (sweepTmpLater, every SWEEP_EVERY_MS) past the second after an entry's last draw
//   that it keeps one over the budget;
// - the glide frame at HELD_X drawn (__cmwSteps({ x }): it draws the carried entries, control), and the thread put back
//   on plane 0 at once, then EDITS chain edits (a step put first), each of which frees every carried entry for good
//   (another chain's), each with its jobs ended; then the budget set above the cache by the carried bytes of a whole
//   frame's entries and MARGIN (the most the page has kept, before the edits or after them): a carried frame would not
//   put the cache over it (GLR.carryOver(), whose bytes are at most one frame's). The row guards that bound: on this
//   page the edits make about as many entries again as they free, so a count of every entry ever freed stays within
//   a frame here too.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the exact shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const JOBS_MS = 120000, SWEEP_MS = 20000, EDITS = 3, MARGIN = 1024 * 1024, HELD_X = 1.5, REST_MS = 60000;
// (the sweep's timer, sweepTmpLater, and freeStaleTmp's keep of an entry over the budget: src/gl/05-frames-2d-draws.js)
const SWEEP_EVERY_MS = 1200, SWEEP_KEEP_MS = 1000, FREED_MS = SWEEP_KEEP_MS + 2 * SWEEP_EVERY_MS;
await view(1200, 800, false, false);
const names = exampleNames();
const { DRAWN } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
// the calls of the named methods of WebGL2's prototype whose stack holds every one of the frames named, kept in the
// page as window[into]: each a line "name at < ... <" of the stack's first frames
const watch = (methods, frames, into) => ev(`(() => {
  const o = WebGL2RenderingContext.prototype, A = window[${JSON.stringify(into)}] = [];
  for (const name of ${JSON.stringify(methods)}) {
    const f = o[name];
    o[name] = function (...a) { const st = new Error().stack || ''; if (${JSON.stringify(frames)}.every((k) => st.includes(k))) A.push(name + ' ' + st.split('\\n').slice(2, 9).map((l) => l.trim()).join(' < ')); return f.apply(this, a); };
  }
  return 1;
})()`);
// the jobs queued again for colour plane k and ended (__cmwSteps().invWarm: the warm key the page's, no job left);
// before: run once the frame of plane k is drawn and every scratch entry freed (over a 1-byte budget), the jobs held
// until it ends (quiet: that wait's settled() answer)
let quiet = null;
const jobsFor = async (k, before = null) => {
  if (before) await ev('__cmwSteps({ holdWarm: true }), 1');
  await ev(`__cmwSteps({ T: ${k} }), 1`);
  await settled({ max: 5000, panes: false, until: `__cmwSteps().T === ${k}` });
  if (before) {
    quiet = await settled({ max: SWEEP_MS, until: `${DRAWN} && GLR.tmpEntries === 0` });
    await before();
    await ev('__cmwSteps({ holdWarm: false }), 1');
  }
  return settled({ max: JOBS_MS, panes: false, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready' });
};
const ex = names.indexOf('In the Hall of the Mountain King');
ok('the Mountain King example is found', ex >= 0, names.length);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=mwb${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwExample(${ex}); 1`);
await adopted();
await settled({ max: 30000, panes: false });
await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
const rest = await settled({ max: JOBS_MS, panes: false, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready' });
const planes = await ev('__cmwSteps().planes'), T0 = await ev('__cmwSteps().T');
info.start = { rest: rest.ok, planes, T: T0 };
ok('plane 0 rests with its jobs done', rest.ok && Array.isArray(planes) && planes.length >= 3, info.start);
await watch(['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced'], ['svMeshWarm'], '__mwDraws');
await watch(['createTexture'], ['glideRevWarmJob', 'carryPrep'], '__mwMade');
// (the textures the jobs' carried draws make, and how many of them freeTmp deletes)
await ev(`(() => {
  const o = WebGL2RenderingContext.prototype, make = o.createTexture, del = o.deleteTexture, T = window.__mwTex = new Set();
  window.__mwFreed = 0;
  o.createTexture = function (...a) { const t = make.apply(this, a), st = new Error().stack || ''; if (st.includes('glideRevWarmJob') && st.includes('carryPrep')) T.add(t); return t; };
  o.deleteTexture = function (t) { if (T.has(t) && (new Error().stack || '').includes('freeTmp')) window.__mwFreed++; return del.apply(this, arguments); };
  return 1;
})()`);
// ---- under the budget: the warm job draws the meshes' frames (control) ----
const k1 = planes.find((p) => p !== T0), k2 = planes.find((p) => p !== T0 && p !== k1);
const under = await jobsFor(k1);
const draws = await ev('window.__mwDraws.length'), made1 = await ev('window.__mwMade.length');
const kept = await ev('GLR.carryTmp');
info['under the budget'] = { T: k1, jobs: under.ok, draws, made: made1, carryTmp: kept };
ok('under the budget: the colour plane changed, the jobs draw the carried meshes\' glide frames (control)', under.ok && draws > 0, info['under the budget']);
// ---- the sweep's frees done over the budget, then a byte under it: the jobs make nothing the sweep frees ----
const budget = await ev('GLR.cacheBudget');
let swept, near, over, made2, n2, draws2, freed;
try {
  await ev('GLR.cacheBudget = 1, 1');
  swept = await settled({ max: SWEEP_MS, panes: false, until: 'GLR.carryTmp.n === 0' });
  over = await jobsFor(k2, async () => {
    near = await ev('GLR.cacheBudget = GLR.cacheBytes + 1, GLR.cacheBudget');
    await ev('window.__mwMade.length = 0, window.__mwDraws.length = 0, window.__mwTex.clear(), window.__mwFreed = 0, 1');
  });
  made2 = await ev('window.__mwMade.slice(0, 4)'); n2 = await ev('window.__mwMade.length'); draws2 = await ev('window.__mwDraws.length');
  await ev('window.__mwT = performance.now(), 1');
  await settled({ max: FREED_MS + 10000, panes: false, until: `performance.now() - window.__mwT > ${FREED_MS}` });
  freed = await ev('window.__mwFreed');
} finally { await ev(`GLR.cacheBudget = ${budget}, 1`); }
info['a byte under the budget'] = { T: k2, swept: swept.ok, quiet: quiet && quiet.ok, budget: near, jobs: over.ok, made: n2, freed, first: made2, draws: draws2, carryTmp: await ev('GLR.carryTmp') };
ok('over the budget: the sweep frees the carried scratch entries (control)', swept.ok, info['a byte under the budget']);
ok('over the budget: the colour plane\'s frame is drawn and every scratch entry freed before the jobs (control)', !!quiet && quiet.ok, info['a byte under the budget']);
ok('a byte under the budget: the colour plane changed, the jobs end', over.ok, info['a byte under the budget']);
ok('a byte under the budget: none of the carried scratch textures the jobs make is freed by the sweep', freed === 0, info['a byte under the budget']);
// ---- chain edits, each freeing every carried entry for good: the need stays the last frame's ----
await ev(`__cmwSteps({ x: ${HELD_X} }), 1`);
const heldFrame = await settled({ max: REST_MS, until: `Math.abs(__cmwSvX() - ${HELD_X}) < 1e-9 && ${DRAWN}` });
const heldN = await ev('GLR.carryTmp.n'), heldPath = await ev('(__cmwSteps().glide || {}).path || null');
await ev(`__cmwSteps(${JSON.stringify({ go: 0, now: true })}), 1`);
const rested = await settled({ max: REST_MS, until: `!__cmwSteps().moving && __cmwSvX() === 0 && ${DRAWN}` });
ok(`chain edits: the glide frame at ${HELD_X} draws carried entries, and plane 0 is drawn again (control)`, heldFrame.ok && heldN > 0 && rested.ok, { held: heldFrame.ok, n: heldN, path: heldPath, rested: rested.ok });
const edits = [];
// (the entries stay past the slowest chain edit: a chain whose programs compile cold takes longer than the keep time (CARRY_TMP_MS,
// 30 s) to end its jobs, and a rest that long frees them, as it should; this block asks what an edit frees)
const keepWas = await ev('GLR.carryKeepMs(1e9)');
try {
for (let i = 0; i < EDITS; i++) {
  // (each edit frees the entries the last one's jobs drew: they are read once the page holds them again, the jobs' end
  // being no sign that they are drawn)
  const entries = await settled({ max: JOBS_MS, panes: false, until: 'GLR.carryTmp.n > 0' });
  const n0 = await ev('GLR.carryTmp.n'), steps = await ev(`__cmwAddStep('mul', { c: '1' }, 0)`);
  await settled({ max: 30000, panes: false, until: `__cmwSteps().planes.length === ${steps + 1}` });
  const r = await settled({ max: JOBS_MS, panes: false, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready' });
  edits.push([n0, steps, r.ok, entries.ms]);
}
} finally { await ev(`GLR.carryKeepMs(${keepWas}), 1`); }
const held = await ev('GLR.carryTmp'), frame = Math.max((kept && kept.bytes) || 0, (held && held.bytes) || 0);
let near2, overNear;
try {
  near2 = await ev(`GLR.cacheBudget = GLR.cacheBytes + ${frame + MARGIN}, GLR.cacheBudget`);
  overNear = await ev('GLR.carryOver()');
} finally { await ev(`GLR.cacheBudget = ${budget}, 1`); }
info['chain edits'] = { edits, carryOver: overNear, budget: near2, frame, carryTmp: held };
ok(`chain edits: ${EDITS} steps put first, each with carried entries to free and its jobs ended (control)`, edits.every(([n0, , r]) => n0 > 0 && r), info['chain edits']);
ok('chain edits: with a whole frame\'s carried bytes of room, a carried frame would not put the cache over the budget', overNear === false, info['chain edits']);
return { pass: fails.length === 0, fails, info };
