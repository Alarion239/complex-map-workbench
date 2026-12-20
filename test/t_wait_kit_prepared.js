// test/lib/wait_kit.js's prepared() on a fake page (no browser): a chain prepared in time answers settled's answer and records nothing; one
// that is not records a failure that names the parts left (or that the chain is not up, or the extra condition), with the page's state read twice
// READY_WHY_MS apart and whether the gauge was still progressing, and the wait's name when o.what is given.
//   node test/t_wait_kit_prepared.js
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
const make = (waits, reads) => {
  const log = [], fails = [];
  const settled = async (o) => { log.push(['wait', o.until, o.max]); return waits.shift(); };
  const ev = async (expr) => { log.push(['ev']); return reads.shift(); };
  const sleep = async (ms) => { log.push(['sleep', ms]); };
  const kit = eval(fs.readFileSync(path.join(__dirname, 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
  return { kit, log, fails };
};
const state = (done, extra) => Object.assign({ i: 1, moving: false, done, total: 12, failed: false, pendingLinks: 2 }, extra);
(async () => {
  let k = make([{ ok: true, ms: 30, busy: [] }], []);
  let r = await k.kit.prepared();
  ok('a chain prepared in time answers settled\'s answer, reads nothing, records nothing, bounded at PREPARED_MS', r.ok === true && k.fails.length === 0 && k.log.length === 1 && k.log[0][2] === k.kit.PREPARED_MS && k.kit.PREPARED_MS === 60000, [r, k.log]);
  k = make([{ ok: true }], []);
  await k.kit.prepared('__cmwSteps().i === 0', 30000);
  ok('the extra condition joins ready.ready and the bound is the one given', /ready\.ready && \(__cmwSteps\(\)\.i === 0\)/.test(k.log[0][1]) && k.log[0][2] === 30000, k.log);
  k = make([{ ok: false, ms: 60001, busy: ['until'] }], [{ total: 12, left: 'poles 0/1, ring 0/1' }, state(10), state(11)]);
  r = await k.kit.prepared('true', 60000, { what: 'the thread held at 1.45' });
  const f = k.fails[0];
  ok('a chain not prepared in time: ok false, one failure named with the wait, the parts left, and the gauge progressing', r.ok === false && k.fails.length === 1 && f.name === 'the thread held at 1.45: the chain was not prepared in time' && f.got.left === 'poles 0/1, ring 0/1' && f.got.progressing === true && f.got.at.done === 10 && f.got.later.done === 11 && f.got.at.pendingLinks === 2, [r, k.fails]);
  ok('the two reads of the state are READY_WHY_MS apart', k.log.map((e) => e[0]).join() === 'wait,ev,ev,sleep,ev' && k.log[3][1] === 3000, k.log);
  k = make([{ ok: false }], [{ total: 12, left: 'poles 0/1' }, state(10), state(10)]);
  await k.kit.prepared();
  ok('a gauge that did not grow is stuck, not progressing; without o.what the name is the kit\'s', k.fails[0].got.progressing === false && k.fails[0].name === 'the chain was not prepared in time', k.fails);
  k = make([{ ok: false }], [{ total: 0, left: '' }, state(0), state(0)]);
  await k.kit.prepared();
  ok('a chain that is not up is named so', /the chain is not up/.test(k.fails[0].name) && k.fails[0].got.total === 0, k.fails);
  k = make([{ ok: false }], [{ total: 12, left: '' }, state(12), state(12)]);
  await k.kit.prepared('document.hidden === false');
  ok('a prepared chain whose extra condition did not hold names the condition', /extra condition/.test(k.fails[0].name) && k.fails[0].got.also === 'document.hidden === false', k.fails);
  ok('the suites use the kit', ['steps_glide_tile_cmd.js', 'steps_stack_chain_cmd.js'].every((n) => /lib', 'wait_kit\.js'/.test(fs.readFileSync(path.join(__dirname, n), 'utf8'))));
  console.log(`t_wait_kit_prepared: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
