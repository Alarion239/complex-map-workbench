// Steps view, the Landscape (#3268): the page's first Landscape glide draws no program for the first time. A first moved
// frame draws the carry's programs (landCarryNrm among them) in states no frame at rest draws, whose machine code a
// renderer like llvmpipe makes at a draw's first use (0.6-2.4 s of that frame there). At rest the warm-up links them
// (svPrestart's prestartNames) and draws the glide's frame once into the GL canvas, which no pane shows (svWarmLand).
// A fresh page, exp then a Möbius map with a disc, Everywhere, the Landscape at plane z:
// - the warm-up is done (__cmwSteps().landWarm) within WARM_MS of the Landscape's first picture;
// - it left the pane as it was: the left pane then is the rest frame drawn again, none of its pixels more than 2
//   levels apart;
// - the first glide, z to the next plane, uses no program for the first time in its moving frames (GLR._lwLog, each
//   program's first use, with whether the view was moving then: none moving); recorded, those of the frame it lands on
//   (the next plane's own frame at rest: its floor's outlines in that plane's map, tfLine, a pipeline's first draw);
// - recorded: the glide's frame intervals (ms), the first moved frame's among them.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const WARM_MS = 60000;
await view(1440, 900, false, false);
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const CHAIN = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const ns = 'landwarm' + Date.now();
await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: CHAIN });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1");
const warm = await settled({ max: WARM_MS, until: '__cmwSteps().landWarm === true && !__cmwSteps().moving' });
info.warm = warm;
ok(`the Landscape's warm-up is done within ${WARM_MS / 1000} s of its first picture`, !!warm.ok, warm);
await ev(rAF2);
await grab('afterWarm');
await ev("__cmwSteps({ go: 0, now: true }); 1");
await settled({ max: 30000 });
await ev(rAF2);
await grab('redrawn');
const same = await compare('afterWarm', 'redrawn');
info.pane = same;
ok('the warm-up leaves the pane as it was: the rest frame drawn again, no pixel more than 2 levels apart', !!same && same.max <= 2, same);
await ev(`(() => { const log = []; log.push = (e) => Array.prototype.push.call(log, e.concat([!!__cmwSteps().moving])); GLR._lwLog = log; window.__lwT = []; const raf = requestAnimationFrame; const tick = (t) => { if (!window.__lwOn) return; __lwT.push(t); raf(tick); }; window.__lwOn = true; raf(tick); __cmwSteps({ go: 1 }); return 1; })()`);
await settled({ max: 120000, until: '!__cmwSteps().moving' });
const used = await ev('(() => { window.__lwOn = false; const t = __lwT; const L = GLR._lwLog || []; return { moving: L.filter((e) => e[2]).map((e) => e[0]), landing: L.filter((e) => !e[2]).map((e) => e[0]), ints: t.slice(1).map((x, i) => Math.round(x - t[i])) }; })()');
info.glide = used;
ok('the first Landscape glide uses no program for the first time in its moving frames (GLR._lwLog)', used.moving.length === 0, used);
return { pass: fails.length === 0, fails, info };
