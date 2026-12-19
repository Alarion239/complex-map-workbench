// test/lib/ready_kit.js on a fake page (no browser): a wait that comes answers settled's answer as it is; one that runs out answers it with
// what the page lacked then and READY_WHY_MS later, and whether the gauge was still progressing.
//   node test/t_ready_kit.js
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
const make = (waits, reads) => {
  const log = [];
  const settled = async (o) => { log.push(['wait', o.until, o.max]); return waits.shift(); };
  const ev = async (expr) => { log.push(['ev', expr === kit.readyWhy ? 'why' : expr]); return reads.shift(); };
  const sleep = async (ms) => { log.push(['sleep', ms]); };
  const kit = eval(fs.readFileSync(path.join(__dirname, 'lib', 'ready_kit.js'), 'utf8'))({ ev, settled, sleep });
  return { kit, log };
};
(async () => {
  let k = make([{ ok: true, ms: 40, busy: [] }], []);
  let r = await k.kit.readyWait('__cmwSteps().ready.ready');
  ok('a wait that comes answers settled\'s answer, reads nothing, bounded at 60000 by default', r.ok === true && r.why === undefined && k.log.length === 1 && k.log[0][2] === 60000, [r, k.log]);
  k = make([{ ok: true }], []);
  await k.kit.readyWait('x', { max: 30000 });
  ok('max bounds the wait', k.log[0][2] === 30000, k.log);
  const at = { i: 1, moving: false, done: 10, total: 12, failed: false, lack: { poles: { done: 0, total: 1 } }, pendingLinks: 2 };
  k = make([{ ok: false, ms: 60001, busy: ['until'], at: -1 }], [at, Object.assign({}, at, { done: 11 })]);
  r = await k.kit.readyWait('x');
  ok('a wait that runs out is ok false with why: the first read, the second read READY_WHY_MS later, progressing when the gauge grew',
    r.ok === false && r.busy[0] === 'until' && r.why.progressing === true && r.why.at.done === 10 && r.why.later.done === 11 && r.why.at.lack.poles.total === 1
    && k.log.map((e) => e[0]).join() === 'wait,ev,sleep,ev' && k.log[2][1] === k.kit.READY_WHY_MS, [r, k.log]);
  k = make([{ ok: false }], [at, at]);
  r = await k.kit.readyWait('x');
  ok('a gauge that did not grow is stuck, not progressing', r.why.progressing === false, r.why);
  ok('the read is the expression the kit names (the plane, the gauge, its missing parts, the pending links)', /__cmwSteps\(\)/.test(k.kit.readyWhy) && /pendingLinks/.test(k.kit.readyWhy) && /lack/.test(k.kit.readyWhy));
  ok('the suites use the kit', ['steps_glide_tile_cmd.js', 'steps_stack_chain_cmd.js'].every((f) => /lib', 'ready_kit\.js'/.test(fs.readFileSync(path.join(__dirname, f), 'utf8'))));
  console.log(`t_ready_kit: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
