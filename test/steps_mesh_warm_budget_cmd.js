// The steps view's warm jobs and the map cache's budget (#3161): at rest, the jobs draw the frames the carried meshes
// draw, a glide's (svMeshWarm) and a plane's at rest (svRestWarmDraw), which make the carried colour's scratch entries
// (GLR.carryTmp). Over the cache's budget, the scratch sweep frees those entries a second after their last draw
// (freeStaleTmp), so a warm draw that makes them again, or puts the cache over its budget by making them, makes what
// the sweep frees a second later. On the Mountain King, Everywhere, at rest on plane 0 with its jobs done:
// - the colour plane changed (each glide's frame another key, svMeshDrawn), under the budget: the jobs draw the meshes'
//   glide frames (GL draws with svMeshWarm on the stack; control). They make no texture: the carried entries the page's
//   first jobs made are kept and drawn into again;
// - the budget squeezed to 1 byte, and the sweep's frees done (GLR.carryTmp.n 0; control); then the budget set just
//   above the cache, by half the bytes of the carried entries kept before, so that the cache is under its budget and
//   the entries made again would put it over; the colour plane changed again: the jobs make no carried scratch texture
//   (createTexture with glideRevWarmJob and the carry's carryPrep on the stack), they still end, and the cache stays
//   under the budget (control: the row is not one of a cache already over it);
// - every carried entry freed CYCLES times over (GLR.clearCaches, each time with a glide frame held at FREE_X, which
//   drew them again, on screen): at the default budget a carried frame would not put the cache over it
//   (GLR.carryOver(), whose bytes are the last carried frame's entries the cache no longer holds, not every entry ever
//   freed).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the exact shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const JOBS_MS = 120000, SWEEP_MS = 20000, REST_MS = 60000;
const CYCLES = 12, FREE_X = 0.5;
await view(1200, 800, false, false);
const names = exampleNames();
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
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
// the jobs queued again for colour plane k and ended (__cmwSteps().invWarm: the warm key the page's, no job left)
const jobsFor = async (k) => {
  await ev(`__cmwSteps({ T: ${k} }), 1`);
  await settled({ max: 5000, panes: false, until: `__cmwSteps().T === ${k}` });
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
// ---- under the budget: the warm job draws the meshes' frames (control) ----
const k1 = planes.find((p) => p !== T0), k2 = planes.find((p) => p !== T0 && p !== k1);
const under = await jobsFor(k1);
const draws = await ev('window.__mwDraws.length'), made1 = await ev('window.__mwMade.length');
const kept = await ev('GLR.carryTmp');
info['under the budget'] = { T: k1, jobs: under.ok, draws, made: made1, carryTmp: kept };
ok('under the budget: the colour plane changed, the jobs draw the carried meshes\' glide frames (control)', under.ok && draws > 0, info['under the budget']);
// ---- the sweep's frees done over the budget, then just under it: the jobs make nothing the sweep would free ----
const budget = await ev('GLR.cacheBudget');
let swept, near, over, made2, n2, draws2, bytes;
try {
  await ev('GLR.cacheBudget = 1, 1');
  swept = await settled({ max: SWEEP_MS, panes: false, until: 'GLR.carryTmp.n === 0' });
  const half = Math.floor(((kept && kept.bytes) || 0) / 2);
  near = await ev(`GLR.cacheBudget = GLR.cacheBytes + ${half}, GLR.cacheBudget`);
  await ev('window.__mwMade.length = 0, window.__mwDraws.length = 0, 1');
  over = await jobsFor(k2);
  made2 = await ev('window.__mwMade.slice(0, 4)'); n2 = await ev('window.__mwMade.length'); draws2 = await ev('window.__mwDraws.length');
  bytes = await ev('GLR.cacheBytes');
} finally { await ev(`GLR.cacheBudget = ${budget}, 1`); }
info['just under the budget'] = { T: k2, swept: swept.ok, budget: near, bytes, jobs: over.ok, made: n2, first: made2, draws: draws2, carryTmp: await ev('GLR.carryTmp') };
ok('over the budget: the sweep frees the carried scratch entries (control)', swept.ok, info['just under the budget']);
ok('just under the budget: the colour plane changed, the jobs end', over.ok, info['just under the budget']);
ok('just under the budget: the cache stays under it (control)', bytes <= near, info['just under the budget']);
ok('just under the budget: the jobs make no carried scratch texture (none the sweep would free a second later)', n2 === 0, info['just under the budget']);
// ---- every carried entry freed many times over: the need stays the last frame's ----
const cycles = [];
for (let i = 0; i < CYCLES; i++) {
  const h = await hold(FREE_X);
  const n = await ev('GLR.carryTmp.n');
  await ev('GLR.clearCaches(), window.__svScrubUp(), 1');
  const r = await settled({ max: REST_MS, panes: false, until: '!__cmwSteps().moving' });
  cycles.push([h.ok, n, r.ok]);
}
const overDefault = await ev('GLR.carryOver()');
info['many frees'] = { cycles, carryOver: overDefault, budget: await ev('GLR.cacheBudget'), bytes: await ev('GLR.cacheBytes') };
ok(`many frees: each of ${CYCLES} held frames drew carried entries, then all were freed and the glide came to rest (control)`, cycles.every(([h, n, r]) => h && n > 0 && r), info['many frees']);
ok('many frees: at the default budget a carried frame would not put the cache over it', overDefault === false, info['many frees']);
return { pass: fails.length === 0, fails, info };
