// The carried colour's scratch keep time and the Play gate (#2175): the idle job reserves the carried scratch of the glides
// ahead (GLR.carryReserve), and the scratch sweep frees every carried entry once none has been drawn or reserved for the keep
// time (CARRY_TMP_MS, 30 s: pinned by the first row). A press of Play waits behind the gate while the programs link ("Preparing
// the glide…"): that wait is not a rest of the user's, so the keep time does not run while it lasts, and counts from the moment the
// gate opens.
// - Mountain King, every link held (?glhold): the idle job reserves the carried scratch and ends (its end awaited by its
//   progress); a press of Play waits behind the gate, the keep time then shortened to 3 s (as steps_glide_cost's rows do), for
//   5 s, past the keep time, and the scratch is still kept, then the gate is let go and the glide starts with the carried
//   scratch still kept;
// - a rest of the user's, with no gate, longer than the keep time still frees the scratch.
// A command file for a CDP daemon:  <runner> test/steps_keeptime_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const names = exampleNames();
const ex = names.indexOf('In the Hall of the Mountain King');
ok('the Mountain King example is found', ex >= 0, names.length);
const KEEP_MS = 30000, TEST_KEEP_MS = 3000, WAIT_MS = 5000, WARM_KEEP_MS = 600000;
const IDLE_STALL_MS = 120000, IDLE_CAP_MS = 600000;   // (the idle job's end is awaited by its progress: it gives up when nothing moved for IDLE_STALL_MS)
const { idleEnds } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'idle_queue.js'), 'utf8'))({ ev, sleep });
await go(`http://localhost:${PORT}/test.html?view=steps&glhold&ns=kt${Date.now()}`);
await settled({ only: true, max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR && GLR.ok' });
await ev(`__cmwExample(${ex}); 1`);
await adopted();
await ev(`__cmwSteps(${JSON.stringify({ scope: 'all', surf: 'plane', go: 0, now: true })}); 1`);
info.keep = await ev('GLR.carryKeepMs(0)');
ok('the keep time is the product\'s, 30 s', info.keep === KEEP_MS, info.keep);
// (the idle job's reservations: carried scratch entries, none drawn. It reserves the glides ahead one ring size after another
// for as long as it takes (the pole tracks of a glide's planes first): the set is read once the idle job has ended, a state the
// page reports (idleEnds: its progress, not a clock), so that the wait behind the gate compares the same set. Meanwhile the keep
// time is long, so the sweep frees none of them while the idle job is still at work)
await ev(`GLR.carryKeepMs(${WARM_KEEP_MS}), 1`);
const reserved = await settled({ only: true, max: 60000, until: 'GLR.carryTmp.n > 0' });
const idle = await idleEnds(IDLE_STALL_MS, IDLE_CAP_MS);
info.reserved = { wait: reserved, idle, tmp: await ev('GLR.carryTmp') };
ok('before the press: the idle job has reserved the carried scratch and ended', reserved.ok && idle.ok && info.reserved.tmp.n > 0, info.reserved);
// (the press: the gate waits, the links held; then the keep time shortened to 3 s, past which the wait goes on)
await ev('(__cmwSteps({ play: true }), 1)');
const waiting = await settled({ only: true, max: 5000, until: '!!document.querySelector(".sv-play[aria-busy]")' });
ok('a press of Play waits behind the gate while the links are held', waiting.ok && (await ev('__cmwSteps().play')) === null, waiting);
await ev(`GLR.carryKeepMs(${TEST_KEEP_MS}), 1`);
const before = await ev('GLR.carryTmp');
await ev('window.__gateT0 = performance.now(), 1');
await settled({ only: true, max: WAIT_MS + 10000, panes: false, until: `performance.now() - window.__gateT0 > ${WAIT_MS}` });
const during = await ev('GLR.carryTmp');
info.gate = { before, during, stillWaiting: await ev('!!document.querySelector(".sv-play[aria-busy]")') };
ok('after a 5 s wait behind the gate, past the 3 s keep time: the carried scratch is still kept', before.n > 0 && during.n === before.n && during.bytes === before.bytes && info.gate.stillWaiting, info.gate);
// (let go: the gate opens and the glide starts; its scratch is the one kept)
await ev('(GLR.holdLinks(false), 1)');
const started = await settled({ only: true, max: 120000, until: '__cmwSteps().play !== null || __cmwSteps().moving' });
// (read as the glide starts: after its last draw the sweep may free the scratch, by the keep time, before a reading of the glide's end)
const atStart = await ev('GLR.carryTmp');
await settled({ only: true, max: 120000, until: '!__cmwSteps().moving && __cmwSteps().play === null' });
info.glide = { started, tmp: atStart };
ok('the gate opens and the glide starts', started.ok, info.glide);
ok('the glide starts with the carried scratch still kept', atStart.n >= before.n, info.glide);
// (a rest of the user's, with no gate: the keep time still frees the scratch)
const rested = await settled({ only: true, max: 30000, panes: false, until: 'GLR.carryTmp.n === 0' });
info.rest = { wait: rested, tmp: await ev('GLR.carryTmp') };
ok('a rest with no gate, past the keep time: the carried scratch is freed', rested.ok && info.rest.tmp.n === 0, info.rest);
await ev(`GLR.carryKeepMs(${KEEP_MS}), 1`);
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
