// The lean variant of the carried inverse programs and its full twins (#3065): a first visit draws the carried programs lean (a formula
// shape, clip range kinds), and once the page is ready its idle queue links the full twin of each, last, so that a plan that leaves the
// lean predicate finds its program linked:
// - the first visit's carried draws asked for the lean variant (GLR.leanStats: lean > 0, none refused for a range kind or a shape), and the
//   full twins of those programs are noted (twins.wanted > 0);
// - the idle queue links every twin and hands it to the cold-program warm-up within TWIN_MS of the gauge's being full, one link in flight at
//   a time (the programs pending, GLR.pendingLinks, never above 1 while it runs), with no glide or Play moving;
// - ready is unchanged by it: the gauge stays full, with the same parts counted, from the moment it first fills to the last twin's;
// - a plan that leaves the predicate (setLeanFull: every carried draw asks for its full program) draws the full programs without a link,
//   a program or a stand-in: no program pending, none more in the profile, and the glide's frame is the inverse pass's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const TWIN_MS = 120000;
await view(1200, 800, false, false);
// the default example: exp, then a Mobius map
await openSteps(PORT, [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], {});
await ev(`__cmwSteps({ scope: 'all', surf: 'plane' }); 1`);
// the gauge's first full moment, not after the twins
await settled({ max: 240000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
const gauge = () => ev(`(() => { const r = __cmwSteps().ready; return { ready: r.ready, done: r.done, total: r.total, parts: Object.keys(r.parts || {}).sort().join() }; })()`);
const g0 = await gauge(), t0 = Date.now(), s0 = await ev('GLR.leanStats()');
info.gauge = g0; info.statsAtReady = s0;
ok('the gauge is full', g0.ready === true, g0);
ok('the first visit asked for the lean variant of the carried programs', s0.lean > 0, s0);
ok('no first-visit draw was refused for a range kind or a shape', s0.refused.rk === 0 && s0.refused.kind === 0 && s0.refused.none === 0, s0.refused);
// the twins link one at a time, with the gauge unchanged
let maxPending = 0, changed = null, s = s0;
for (;;) {
  s = await ev('GLR.leanStats()');
  const p = await ev('GLR.pendingLinks'), g = await gauge();
  maxPending = Math.max(maxPending, p);
  if (!changed && (!g.ready || g.done !== g0.done || g.total !== g0.total || g.parts !== g0.parts)) changed = g;
  if (s.twins.wanted > 0 && s.twins.handed === s.twins.wanted) break;
  if (Date.now() - t0 > TWIN_MS) break;
  await sleep(250);
}
info.twinsAfter = { ms: Date.now() - t0, stats: s, maxPending };
ok('the full twins of the lean programs were noted', s.twins.wanted > 0, s.twins);
ok(`every full twin linked and was handed to the warm-up within ${TWIN_MS / 1000} s of the gauge's being full`, s.twins.wanted > 0 && s.twins.handed === s.twins.wanted, s.twins);
ok('at most one program was linking while the twins were (one link in flight)', maxPending <= 1, maxPending);
ok('the gauge stayed full, with the same parts and counts, while the twins linked', changed === null, changed);
// the cold-program warm-up draws what was handed on: nothing is left waiting for its first draw
await settled({ max: 180000, until: `GLR.pendingLinks === 0 && !GLR.inverseColdWaiting` });
const idle = await ev('({ links: GLR.pendingLinks, cold: !!GLR.inverseColdWaiting })');
ok('the handed twins are drawn once by the warm-up: no program waits for its first draw', idle.links === 0 && idle.cold === false, idle);
// a plan that leaves the predicate: the full programs, already linked and drawn
const progs0 = await ev('GLR.profile().length'), before = await ev('GLR.leanStats()');
await ev(`GLR.setLeanFull(true); __cmwSteps({ x: 0.5 }); 1`);
await settled({ max: 120000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - 0.5) < 0.01 && __cmwSteps().moving` });
const after = await ev('GLR.leanStats()'), g = await ev(`(() => { const q = __cmwSteps().glide; return { path: q && q.path, links: GLR.pendingLinks, progs: GLR.profile().length }; })()`);
await ev('GLR.setLeanFull(false); 1');
info.forced = { before: before.full, after: after.full, g };
ok('the frames drew the full programs', after.full > before.full && after.refused.forced > before.refused.forced, { before: before.refused, after: after.refused });
ok('no program linked for them', g.links === 0 && g.progs === progs0, { progs0, g });
ok('the glide\'s frame is the inverse pass\'s, not a stand-in', g.path === 'inverse', g);
return { pass: fails.length === 0, fails, info };
