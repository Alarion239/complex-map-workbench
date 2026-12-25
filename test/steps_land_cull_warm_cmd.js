// The Landscape's warm frame at rest (svWarmLand, #3268) and the copies' cull (#3303; 06-carry-cull.js): the warm-up links
// the cull's passes (landCullTiles, landCullFlags) with the carry's programs and draws them once, so the first glide whose
// copies are culled builds none of their pipelines; and the warm frame's grids, which it frees, leave nothing for the
// cull to read. A fresh page, square root then logarithm, the Landscape, Everywhere, at plane z:
// - the warm-up is done (__cmwSteps().landWarm) within WARM_MS of the Landscape's first picture;
// - after it the cull holds no pieces (GLR.landCull() null: the warm frame's grids are freed, and no carried frame has
//   drawn since);
// - the first glide, z to the next plane, GLIDE_CLOCK_MS of its time a frame, held at HOLD_X: its frame culls copies
//   (__cmwLandCarry().cull, at least one piece tested) and GLR.landCull() reads that frame's pieces back, each flag the
//   float64 test's;
// - let go, the glide uses no program for the first time in its moving frames (GLR._lwLog, each program's first use,
//   with whether the view was moving then: none moving). A regression guard: where links are not parallel (llvmpipe)
//   the warm frame links the cull's passes at their first draw whether or not svWarmLand waits for them, so the row
//   holds there without the wait too; the wait counts where links are parallel and still pending at the warm.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const WARM_MS = 60000;
const GLIDE_CLOCK_MS = 40, FREEZE_CLOCK_MS = 1e-9, HOLD_X = 0.5;   // ms of the glide's time a frame while it runs, and held
// (a held carried frame refines on, so the wait is for its cull's record: __cmwLandCarry().cull)
const CULLED = '(() => { const c = __cmwLandCarry(); return !!c && !!c.cull && c.cull.pieces >= 1; })()';
const step = (type, params) => ({ type, params: params || {}, on: true });
await view(1440, 900, false, false);
await loadView('steps', 'cullwarm' + Date.now(), { shapes: [], steps: [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })], sheets: false, srcView: { cx: 0, cy: 0, s: 75 } });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1");
const warm = await settled({ max: WARM_MS, until: '__cmwSteps().landWarm === true && !__cmwSteps().moving' });
info.warm = warm;
ok(`the Landscape's warm-up is done within ${WARM_MS / 1000} s of its first picture`, !!warm.ok, warm);
info.afterWarm = await ev('GLR.landCull()');
ok('after the warm-up the cull holds no pieces (its grids are freed): GLR.landCull() is null', info.afterWarm === null, info.afterWarm);
await ev(`(() => { const log = []; log.push = (e) => Array.prototype.push.call(log, e.concat([!!__cmwSteps().moving])); GLR._lwLog = log; __cmwSteps({ clock: ${GLIDE_CLOCK_MS} }); __cmwSteps({ go: 1 }); return 1; })()`);
await settled({ max: 120000, until: `__cmwSteps().x > ${HOLD_X}`, only: true });
await ev(`__cmwSteps({ clock: ${FREEZE_CLOCK_MS} })`);
await settled({ max: 60000, until: CULLED, only: true });
const held = info.held = await ev('(() => { const c = GLR.landCull(), f = __cmwLandCarry(); return { x: __cmwSteps().x, moving: !!__cmwSteps().moving, tested: f && f.cull ? f.cull.pieces : 0, n: c ? c.pieces.length : 0, agree: !!c && c.pieces.every((p) => p.past === p.cpu), bad: c ? c.pieces.filter((p) => p.past !== p.cpu).slice(0, 4) : null }; })()');
ok(`the glide held at x ${HOLD_X} culls copies (pieces tested)`, held.moving && held.tested >= 1, held);
ok('there GLR.landCull() reads the frame\'s pieces back, each flag the float64 test\'s', held.n >= 1 && held.agree, held);
await ev('__cmwSteps({ clock: 0 }), 1');
await settled({ max: 120000, until: '!__cmwSteps().moving' });
const used = info.glide = await ev('(() => { const L = GLR._lwLog || []; return { moving: L.filter((e) => e[2]).map((e) => e[0]), landing: L.filter((e) => !e[2]).map((e) => e[0]), x: __cmwSteps().x }; })()');
ok('the first glide uses no program for the first time in its moving frames, the cull\'s passes among them (GLR._lwLog)', used.moving.length === 0 && used.x === 1, used);
return { pass: fails.length === 0, fails, info };
