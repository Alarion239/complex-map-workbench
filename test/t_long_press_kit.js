// test/lib/long_press_kit.js on a fake page (no browser): a press holds the finger down until the ring is full and says whether it
// was, lifts it either way, waits for what the release should do, and the suites that press and hold use the kit.
//   node test/t_long_press_kit.js
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
const make = (answers) => {
  const log = [];
  const send = async (m, p) => { log.push(p.type); };
  const maxes = [];
  const settled = async (o) => { log.push('wait:' + o.until); maxes.push(o.max); return { ok: answers.shift() !== false }; };
  const lp = eval(fs.readFileSync(path.join(__dirname, 'lib', 'long_press_kit.js'), 'utf8'))({ send, settled, sleep: async () => {} });
  return { lp, log, maxes };
};
(async () => {
  let k = make([]);
  ok('ringFull waits for the ring and answers the wait\'s ok (true)', (await k.lp.ringFull()) === true && k.log.join() === 'wait:' + k.lp.RING_FULL, k.log);
  k = make([false]);
  ok('ringFull answers false when the ring never fills', (await k.lp.ringFull()) === false);

  k = make([]);
  let r = await k.lp.longPress(10, 20, { opens: true });
  ok('a long press: down, the ring, up, the menu; both waits ok', r.ring && r.end && k.log.join() === ['touchStart', 'wait:' + k.lp.RING_FULL, 'touchEnd', 'wait:' + k.lp.MENU_OPEN].join(), [r, k.log]);
  k = make([]);
  r = await k.lp.longPress(10, 20);
  ok('a long press that opens nothing waits for the ring to be gone', k.log[3] === 'wait:' + k.lp.NO_RING, k.log);
  k = make([]);
  r = await k.lp.longPress(10, 20, { before: [40, 0], after: [50, 30] });
  const moves = (a, b) => k.log.slice(a, b).every((x) => x === 'touchMove');
  ok('a slide before is six moves before the ring, a slide after six moves with the ring full', k.log[0] === 'touchStart' && moves(1, 7) && k.log[7] === 'wait:' + k.lp.RING_FULL && moves(8, 14) && k.log[14] === 'touchEnd', k.log);
  k = make([false]);
  r = await k.lp.longPress(10, 20, { after: [50, 30] });
  ok('a ring that never fills is a ring false, and the finger still lifts and the release is still waited for', r.ring === false && r.end === true && k.log.includes('touchEnd') && k.log[k.log.length - 1] === 'wait:' + k.lp.NO_RING, [r, k.log]);
  k = make([]);
  await k.lp.longPress(10, 20, { opens: true, max: 60000 });
  ok('a max bounds both waits (30000 by default)', k.maxes.every((m) => m === 60000), k.maxes);
  k = make([]);
  await k.lp.longPress(10, 20);
  ok('the default bound is HOLD_MAX_MS', k.maxes.every((m) => m === k.lp.HOLD_MAX_MS) && k.lp.HOLD_MAX_MS === 30000, k.maxes);
  k = make([true, false]);
  r = await k.lp.longPress(10, 20, { opens: true });
  ok('a menu that never opens is an end false', r.ring === true && r.end === false, r);

  const cmds = fs.readdirSync(__dirname).filter((f) => /_cmd\.js$/.test(f));
  const own = cmds.filter((f) => /\bconst RING_FULL\b|\bHOLD_MAX_MS\s*=/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')));
  ok('no command file defines its own ring condition or bound: each reads the kit', own.length === 0, own);
  for (const f of ['v15_planemenu_cmd.js', 'v15_pan_load_cmd.js', 'seasong_cmd.js', 'sound_v152_cmd.js', 'tour_auto_cmd.js']) {
    ok(`${f} reads the kit`, /long_press_kit\.js/.test(fs.readFileSync(path.join(__dirname, f), 'utf8')), f);
  }
  console.log(`t_long_press_kit: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
