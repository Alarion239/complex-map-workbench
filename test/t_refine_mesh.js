'use strict';
// The refinement gate's SphereMesh predicate (src/app/02-refine-gate.js smRefines, #3774), taken from the app's text with
// smValid: a mesh about to be published only refines the picture when its slot holds a complete mesh of the same content
// (ck, ck0) drawn for the new mesh's view (its guard box holds the view). Synthetic entries, a flat view 800 x 600 at
// scale 100 about 0:
//  * a complete, same-content mesh whose guard box holds the view -> refines;
//  * the slot's mesh of another content (ck), of another content without the cut (ck0), partial, in another slot, or
//    made for a view its guard box does not hold (a camera that moved: the new view off its box), or none -> fills;
//  * each of those cases is red when its condition is taken out of the predicate (the predicate's text with that test
//    removed answers refines for it), so every condition is held by a case.
// Run: node test/t_refine_mesh.js
const vm = require('vm');
const { source, fnText } = require('./src_text');
let bad = 0, n = 0;
const check = (name, ok, info = '') => {
  n++;
  if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); return; }
  if (process.env.V) console.log('ok  ', name);
};
const APP = source('app.js');
const VALID = fnText(APP, 'smValid'), REFINES = fnText(APP, 'smRefines');
check('smValid and smRefines are in the app', !!VALID && !!REFINES);
// the predicate from text (with smValid), as a function
const load = (text) => {
  const sb = {};
  vm.createContext(sb);
  vm.runInContext(`${VALID}\n${text}\n;globalThis.f = smRefines;`, sb);
  return sb.f;
};
const refines = load(REFINES);
const view = { kind: 'flat', cx: 0, cy: 0, s: 100, W: 800, H: 600 };
const box = { x0: -6, x1: 6, y0: -5, y1: 5 };   // (holds the view: x in [-4, 4], y in [-3, 3])
const mesh = (o = {}) => Object.assign({ slot: 's1|SV|flat', ck: 'c', ck0: 'c0', view, guardBox: box,
  info: { partial: false } }, o);
const e = mesh({ key: 'new' });
const CASES = [
  ['a complete mesh of the same content drawn for the view', [mesh()], true, null],
  ['another content (ck)', [mesh({ ck: 'other' })], false, 'x.ck === e.ck && '],
  ['another content without the cut (ck0)', [mesh({ ck0: 'other0' })], false, 'x.ck0 === e.ck0 && '],
  ['a partial mesh', [mesh({ info: { partial: true } })], false, ' && !x.info.partial'],
  ['another slot', [mesh({ slot: 's2|SV|flat' })], false, 'x.slot === e.slot && '],
  ['made for another view: its guard box off the new view',
    [mesh({ view: Object.assign({}, view, { cx: 20 }), guardBox: { x0: 14, x1: 26, y0: -5, y1: 5 } })], false,
    ' && smValid(x, e.view)'],
  ['none', [], false, null],
];
for (const [name, entries, want, cond] of CASES) {
  check(`${name}: ${want ? 'refines' : 'fills'}`, refines(entries, e) === want, refines(entries, e));
  if (!cond) continue;
  check(`${name}: the predicate's text tests it (${cond.trim()})`, REFINES.includes(cond), REFINES);
  const without = load(REFINES.replace(cond, ''));
  check(`${name}: red without its condition (${cond.trim()} taken out, it refines)`, without(entries, e) === true);
}
console.log(`t_refine_mesh: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
