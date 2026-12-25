// The stand-in suites' wait conditions (test/lib/standin_kit.js): STANDIN_LEVEL, the colour stand-in has a level, and
// STANDIN_ENDED(kind), its job has ended, as page expressions read against __cmwStandIn()'s states. A level is its nodes,
// or an end that comes only after one ('done', 'stopped', 'budget'); a job that ends with 'error' or 'linked' may have none,
// so those are no level, though the job has ended (#3637).
// Run: node test/t_standin_level.js
const fs = require('fs'), path = require('path');
const K = eval(fs.readFileSync(path.join(__dirname, 'lib', 'standin_kit.js'), 'utf8'));
let fails = 0, n = 0;
const ok = (c, msg, info) => { n++; if (!c) { fails++; console.log('FAIL', msg, info === undefined ? '' : JSON.stringify(info)); } };
// an expression read with __cmwStandIn() returning s (undefined: no hook on the page)
const read = (expr, s) => { if (s === undefined) delete globalThis.__cmwStandIn; else globalThis.__cmwStandIn = () => s; return (0, eval)(expr); };
const job = (o) => Object.assign({ nodes: 0, end: null, globe: false, land: false, carry: false }, o);
if (!(typeof K.STANDIN_LEVEL === 'string' && typeof K.STANDIN_ENDED === 'function')) { console.log('FAIL the kit gives STANDIN_LEVEL and STANDIN_ENDED'); process.exit(1); }
// [state, a level, ended]
const ROWS = [
  [undefined, false, false], [null, false, false],
  [job({}), false, false], [job({ nodes: 588 }), true, false],
  [job({ end: 'done', nodes: 33228 }), true, true], [job({ end: 'budget', nodes: 8453 }), true, true],
  [job({ end: 'stopped', nodes: 588 }), true, true],
  // (the end alone, as a job's end reads with its levels' nodes not read: 'done', 'stopped' and 'budget' come only after a level)
  [job({ end: 'done' }), true, true], [job({ end: 'budget' }), true, true], [job({ end: 'stopped' }), true, true],
  // (no level: an error or a link that came first, before any)
  [job({ end: 'error' }), false, true], [job({ end: 'linked' }), false, true],
];
for (const [s, level, ended] of ROWS) {
  const tag = JSON.stringify(s && { nodes: s.nodes, end: s.end });
  ok(read(K.STANDIN_LEVEL, s) === level, `STANDIN_LEVEL of ${tag} is ${level}`);
  ok(read(K.STANDIN_ENDED(), s) === ended, `STANDIN_ENDED() of ${tag} is ${ended}`);
}
// a kind's: only its own job's end
for (const kind of ['globe', 'land', 'carry']) {
  ok(read(K.STANDIN_ENDED(kind), job({ [kind]: true, end: 'done' })) === true, `STANDIN_ENDED('${kind}') of its job ended`);
  ok(read(K.STANDIN_ENDED(kind), job({ [kind]: true })) === false, `STANDIN_ENDED('${kind}') of its job running`);
  ok(read(K.STANDIN_ENDED(kind), job({ end: 'done' })) === false, `STANDIN_ENDED('${kind}') of another kind's job ended`);
}
delete globalThis.__cmwStandIn;
console.log(fails ? `${fails} of ${n} checks FAILED` : `all ${n} checks pass`);
process.exit(fails ? 1 : 0);
