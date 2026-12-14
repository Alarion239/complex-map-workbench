// The gate on the steps view's preimage grids made ahead (svPreGateOf, src/app/19-steps-pre.js): open once the gauge
// reads ready, and wherever it never will, so those grids never wait for good: a program of the chain failed (ready
// then stays false), or the gauge counts nothing (svReady's early return: no GL, or no chain). Shut while the gauge
// counts work not yet done. The predicate is read from the source and run on svReady's result shapes.
// Run: node test/t_pre_gate.js
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', '19-steps-pre.js'), 'utf8');
const m = /const svPreGateOf = (\(r\) => [^;\n]+);/.exec(src);
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
check('svPreGateOf is defined in 19-steps-pre.js as one arrow on r', !!m);
if (m) {
  const gate = eval(m[1]);
  // (svReady's shapes: {done, total, parts, ready, rest, failed})
  const early = { done: 0, total: 0, parts: {}, ready: false, failed: false };
  check('open when the gauge reads ready', gate({ done: 7, total: 7, parts: {}, ready: true, rest: true, failed: false }) === true);
  check('open when a program of the chain failed (ready stays false for good)', gate({ done: 3, total: 7, parts: {}, ready: false, rest: false, failed: true }) === true);
  check('open when the gauge counts nothing (svReady\'s early return: no GL or no chain)', gate(early) === true);
  check('open when the gauge counts nothing besides (total 0 with no early return)', gate({ done: 0, total: 0, parts: {}, ready: false, rest: false, failed: false }) === true);
  check('shut while work is counted and not done', gate({ done: 3, total: 7, parts: {}, ready: false, rest: false, failed: false }) === false);
  check('shut while only the inverse part is left (rest, not ready)', gate({ done: 6, total: 7, parts: {}, ready: false, rest: true, failed: false }) === false);
}
console.log(`t_pre_gate: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
