// Steps view, the Landscape (#3268): the warm-up's glide frame (svWarmLand, GLR.drawLandWarm) draws on grids of its own and
// leaves the rest frame's as they are: its heights, its refinement and what that refinement has built. Two rest frames
// whose refinement a frame on the shared grids would free or replace:
// - a carried rest frame: exp then a Möbius map with a disc, Everywhere, the colour plane T at z and the Landscape at the
//   next plane (the carried grids refined once still, landC and landPP's patches);
// - All sheets on a multivalued chain: Möbius then √, Im F, at the plane after z, whose map to the colour plane (the last)
//   is √'s two sheets (the sheets' grid refined, landS).
// For each, the warm-up is held (GLR.drawLandWarm wrapped) until the rest frame's refinement is built, then run at that
// place (an edit's svPrestart):
// - it draws its frame there (GLR.drawLandWarm, wrapped: a frame drawn, carried);
// - that frame leaves the refinement as it was: the carried grids' refinement bytes (GLR.carryRfBytes), the rest grids'
//   held bytes (GLR.landHeld) and the carried levels passes (carryRfStats.passes) the same before and after it;
// - and the map cache's entries (GLR.mapCacheKeys): the floor's outlines are evaluated outside it, so no entry a glide
//   reuses is evicted (a few a line resource, the oldest out first: #3384);
// - after CARRY_STILL_MS and a settle, the pane is the rest frame from before the warm-up, no pixel more than 2 levels
//   apart, and no carried levels pass has been made since.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const WARM_MS = 60000, RF_WAIT = 60000, STILL_MS = 350;
await view(1440, 900, false, false);
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
// (the warm frames drawn, each with the refinement's records just before and just after it; while __warmOpen is false none
// is drawn, so the warm-up waits and tries again, as while its programs link)
const WRAP = `(() => { const w0 = GLR.drawLandWarm, rec = () => ({ rf: GLR.carryRfBytes(), held: JSON.stringify(GLR.landHeld()), passes: GLR.carryRfStats.passes, cache: GLR.mapCacheKeys() });
  window.__warmRec = []; window.__warmOpen = false;
  GLR.drawLandWarm = (st) => { if (!__warmOpen) return null; const before = rec(), r = w0(st); __warmRec.push({ drew: !!r, carried: !!st.carry, before, after: rec() }); return r; }; return 1; })()`;
async function scene(name, state, setup, until) {
  const ns = 'landwarmrest' + name + Date.now();
  await loadView('steps', ns, state);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1");
  await settled({ max: WARM_MS, until: '__cmwSteps().landWarm === true && !__cmwSteps().moving' });
  // (the warm-up held from here: a new colour plane runs svPrestart itself, and the rest frame's refinement is built first)
  await ev(WRAP);
  await ev(setup);
  const rest = await settled({ max: RF_WAIT, until: `!__cmwSteps().moving && ${until}` });
  await ev(rAF2);
  await grab(name + 'Before');
  const passes0 = await ev('GLR.carryRfStats.passes');
  // (then let go, and an edit's svPrestart: the warm-up again, at the place shown)
  await ev("__warmOpen = true; __cmwSteps({ surf: 'land' }); 1");
  const warm = await settled({ max: WARM_MS, until: '__cmwSteps().landWarm === true && !__cmwSteps().moving && __warmRec.length > 0' });
  await ev(`new Promise((r) => setTimeout(r, ${STILL_MS * 3}))`);
  await settled({ max: 30000 });
  await ev(rAF2);
  await grab(name + 'After');
  const same = await compare(name + 'Before', name + 'After');
  const recs = await ev('__warmRec'), passes1 = await ev('GLR.carryRfStats.passes');
  info[name] = { rest: rest.ok, warm: warm.ok, recs, pane: same, passes: [passes0, passes1] };
  const drawn = recs.filter((r) => r.drew);
  ok(`${name}: the warm-up draws its glide frame at this place (GLR.drawLandWarm, carried)`, !!warm.ok && drawn.length > 0 && drawn.every((r) => r.carried), info[name]);
  ok(`${name}: the warm frame leaves the refinement as it was (carryRfBytes, landHeld, carryRfStats.passes)`, recs.every((r) => r.before.rf === r.after.rf && r.before.held === r.after.held && r.before.passes === r.after.passes), recs);
  ok(`${name}: the warm frame leaves the map cache's entries as they were, in their order (GLR.mapCacheKeys, least recently used first: the floor's outlines, among them, evaluated outside it)`, recs.length > 0 && recs.every((r) => JSON.stringify(r.before.cache) === JSON.stringify(r.after.cache)), recs.map((r) => ({ drew: r.drew, before: r.before.cache, after: r.after.cache })));
  ok(`${name}: after the warm-up the pane is the rest frame from before it (no pixel more than 2 levels apart)`, !!same && same.max <= 2, same);
  ok(`${name}: no carried levels pass made after the warm-up (carryRfStats.passes)`, passes1 === passes0, [passes0, passes1]);
}
await scene('carried', { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }] },
  "__cmwSteps({ T: 0 }); __cmwSteps({ go: 1, now: true }); 1", '(() => { const r = __cmwLandRf(); return !r.pending && Object.keys(r.grids).length > 0; })()');
await scene('sheets', { shapes: [], steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }], sheets: true, height: 'im' },
  "__cmwSteps({ go: 1, now: true }); 1", '(() => { const d = __cmwLandSheets().drawn; return !!(d && d.K > 1); })()');
return { pass: fails.length === 0, fails, info };
