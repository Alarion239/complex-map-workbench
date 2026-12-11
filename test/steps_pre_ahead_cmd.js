// A glide's ahead grids (#3449): the boxes of its twentieths, which the idle job makes (svPreAhead) for the carried meshes' frames.
// ζ alone, coloured from w1, Everywhere, the Plane, srcView s 60: its 21 twentieths' boxes made, which the page reports
// (__cmwSvPre().memo).
// - a heavy chain is deferred by the count of evaluations, the same wherever it runs: with the bound set to 1,000 evaluations
//   (a test hook's) every twentieth is past it, 21 are deferred with or without a stall, and all 21 are made at the end, from where
//   they stopped, with none left waiting;
// - a stall in one slice (a test hook's: the slice of a twentieth's boxes held 300 ms once, as a collection pause or a busy thread
//   would) does not cost the glide its ahead grids: the twentieths made again, all 21 are made. A twentieth is judged by the
//   evaluations of the map it costs, which a stall does not change.
// - a twentieth asked for before the whole plane's mesh exists (a test hook's noMesh: the mesh reads as not made) gets no boxes and
//   builds no grid from that guess, which keeps boxes the mesh's gate drops later (svPreCoarse); once the mesh is there, the
//   boxes of every twentieth are the settled ones, the same as the first time.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const TWENTIETHS = 21;
await view(1440, 900, false, false);
const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
  srcView: { cx: 0, cy: 0, s: 60 }, steps: [{ type: 'zeta', params: {}, on: true }] };
const ns = `preahead${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function"' });
await wordsOff();
await ev(`(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`);
await settled({ max: 180000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
// (the idle job idle, and the boxes made unchanged for a while: a poll on its state, with a bound)
const IDLE = '(() => { const i = __cmwSvIdle(); return !i.busy && !i.mesh; })()';
const made = async () => {
  let last = -1, since = Date.now();
  for (let i = 0; i < 600; i++) {
    await sleep(500);
    const n = (await ev('__cmwSvPre().memo')) + (await ev(IDLE) ? 0 : 1000);
    if (n !== last) { last = n; since = Date.now(); }
    if (last < 1000 && Date.now() - since > 8000) return last;
  }
  return -1;
};
info.before = await made();
const set0 = await ev('__cmwSvPre()');
info.settled = set0.boxes;
ok('the twentieths\' boxes are made once the idle job has run', info.before >= TWENTIETHS, info.before);
await ev(`(__cmwSteps({ pre: { stall: 300, again: true } }), 1)`);
info.afterStall = await made();
ok(`a stall of 300 ms in one slice: the ${TWENTIETHS} twentieths' boxes are still made`, info.afterStall >= TWENTIETHS, info.afterStall);
// (no mesh: the twentieths asked for with the whole plane's mesh not made)
await ev(`(__cmwSteps({ pre: { noMesh: true, again: true } }), 1)`);
await made();
info.noMesh = await ev('__cmwSvPre()');
ok('with no whole-plane mesh no twentieth is made and no grid is built beyond the settled ones', info.noMesh.memo === 0 && info.noMesh.built <= set0.built, { noMesh: info.noMesh, settledBuilt: set0.built });
await ev(`(__cmwSteps({ pre: { noMesh: false, again: true } }), 1)`);
await made();
info.meshed = await ev('__cmwSvPre()');
ok('once the mesh is there every twentieth has the settled boxes', info.meshed.memo >= TWENTIETHS && JSON.stringify(info.meshed.boxes) === JSON.stringify(info.settled), { settled: info.settled, meshed: info.meshed.boxes });
// (a heavy chain: the bound 1,000 evaluations, a twentieth costs more than 8,000)
const heavy = async (stall) => {
  await ev(`(__cmwSteps({ pre: { evals: 1000, stall: ${stall}, again: true } }), 1)`);
  const n = await made();
  return Object.assign({ made: n }, await ev('__cmwSvPre()'));
};
info.heavy = await heavy(0);
info.heavyStall = await heavy(300);
for (const [tag, r] of [['heavy', info.heavy], ['heavy, with a stall', info.heavyStall]]) {
  ok(`${tag}: every twentieth is deferred by its count`, r.deferred === TWENTIETHS, r);
  ok(`${tag}: all ${TWENTIETHS} are made at the end and none is left waiting`, r.made >= TWENTIETHS && r.late === 0, r);
}
return { pass: fails.length === 0, fails, info };
