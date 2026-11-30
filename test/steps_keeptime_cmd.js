// The carried colour's scratch keep time and the Play gate (#2175): the idle job reserves the carried scratch of the glides
// ahead (GLR.carryReserve), and the scratch sweep frees every carried entry once none has been drawn or reserved for the keep
// time (CARRY_TMP_MS, 30 s). A press of Play waits behind the gate while the programs link ("Preparing the glide…"): that wait
// is not a rest of the user's, so the keep time does not run while it lasts, and counts from the moment the gate opens.
// - Mountain King, every link held (?glhold), the real keep time: the idle job reserves the carried scratch; a press of Play
//   waits behind the gate for 35 s, past the keep time, and the scratch is still kept, then the gate is let go and the glide
//   starts with the carried scratch kept (the first scrub's frames make no texture again);
// - a rest of the user's, with no gate, longer than the keep time (here shortened to 3 s, as steps_glide_cost's rows do) still
//   frees the scratch.
// A command file for a CDP daemon:  <runner> test/steps_keeptime_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const names = exampleNames();
const ex = names.indexOf('In the Hall of the Mountain King');
ok('the Mountain King example is found', ex >= 0, names.length);
const KEEP_MS = 30000, WAIT_MS = 35000;
await go(`http://localhost:${PORT}/test.html?view=steps&glhold&ns=kt${Date.now()}`);
await settled({ only: true, max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && GLR.ok' });
await ev(`__cmwExample(${ex}); 1`);
await adopted();
await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
info.keep = await ev('GLR.carryKeepMs(0)');
ok('the keep time is the product\'s, 30 s', info.keep === KEEP_MS, info.keep);
// (the idle job's reservations: carried scratch entries, none drawn)
const reserved = await settled({ only: true, max: 60000, until: 'GLR.carryTmp.n > 0' });
info.reserved = { wait: reserved, tmp: await ev('GLR.carryTmp') };
ok('before the press: the idle job has reserved the carried scratch', reserved.ok && info.reserved.tmp.n > 0, info.reserved);
// (the press: the gate waits, the links held)
await ev('(__cmwSteps({ play: true }), 1)');
const waiting = await settled({ only: true, max: 5000, until: '!!document.querySelector(".sv-play[aria-busy]")' });
ok('a press of Play waits behind the gate while the links are held', waiting.ok && (await ev('__cmwSteps().play')) === null, waiting);
const before = await ev('GLR.carryTmp');
await ev('window.__gateT0 = performance.now(), 1');
await settled({ only: true, max: WAIT_MS + 10000, panes: false, until: `performance.now() - window.__gateT0 > ${WAIT_MS}` });
const during = await ev('GLR.carryTmp');
info.gate = { before, during, stillWaiting: await ev('!!document.querySelector(".sv-play[aria-busy]")') };
ok('after a 35 s wait behind the gate, past the 30 s keep time: the carried scratch is still kept', before.n > 0 && during.n === before.n && during.bytes === before.bytes && info.gate.stillWaiting, info.gate);
// (let go: the gate opens and the glide starts; its scratch is the one kept)
await ev('(window.__made = 0, (() => { const P = WebGL2RenderingContext.prototype, mk = P.createTexture; P.createTexture = function () { if ((new Error().stack || "").includes("svCarryRegions")) window.__made++; return mk.apply(this, arguments); }; })(), GLR.holdLinks(false), 1)');
const started = await settled({ only: true, max: 120000, until: '__cmwSteps().play !== null || __cmwSteps().moving' });
await settled({ only: true, max: 120000, until: '!__cmwSteps().moving && __cmwSteps().play === null' });
info.glide = { started, made: await ev('window.__made'), tmp: await ev('GLR.carryTmp') };
ok('the gate opens and the glide starts', started.ok, info.glide);
ok('the glide\'s frames make no carried texture again', info.glide.made === 0 && info.glide.tmp.n >= before.n, info.glide);
// (a rest of the user's, with no gate: the keep time, shortened, still frees the scratch)
await ev('GLR.carryKeepMs(3000), 1');
const rested = await settled({ only: true, max: 30000, panes: false, until: 'GLR.carryTmp.n === 0' });
info.rest = { wait: rested, tmp: await ev('GLR.carryTmp') };
ok('a rest with no gate, past the keep time: the carried scratch is freed', rested.ok && info.rest.tmp.n === 0, info.rest);
await ev(`GLR.carryKeepMs(${KEEP_MS}), 1`);
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
