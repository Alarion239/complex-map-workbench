'use strict';
// ci/newt_ab.js's verdict on synthetic records (no browser): base against head fails on any target that differs or that
// only one record holds; the control is seen only when its own recording suite passed, at least CONTROL_MIN of the
// targets both records hold differ, and, when the base records a dual op's scene, one of those is that scene's. A control
// build that recorded no dual scene (a timeout, a crash) changes nothing there, so it is not seen, and a control that
// holds none of the base's targets compares none, so it is not seen either.
//   node test/t_newt_ab_verdict.js
const { changed, verdict, DUAL_SCENE } = require('../ci/newt_ab.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
// a record: { 'scene@x': { target: { h } } } from { 'scene@x': { target: hash } }
const rec = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, Object.fromEntries(Object.entries(t).map(([q, h]) => [q, { h, blank: false }]))]));
const R = (o, ok = true) => ({ rec: rec(o), ok });
const DH = `${DUAL_SCENE}0.5`;
const BASE = { 'plain@0.5': { t1: 'a', t2: 'b' }, [DH]: { t3: 'c', t4: 'd' } };
const code = (A, B, C) => verdict(A, B, C).code;

check('equal records, a control that moves half the targets, one of the dual scene: pass',
  code(R(BASE), R(BASE), R({ 'plain@0.5': { t1: 'x', t2: 'b' }, [DH]: { t3: 'y', t4: 'd' } })) === 0);
check('no control run, equal records: pass', code(R(BASE), R(BASE), null) === 0);
check('a target only the head lacks: fail', code(R(BASE), R({ 'plain@0.5': { t1: 'a' }, [DH]: { t3: 'c', t4: 'd' } }), null) === 1);
check('a target whose hash differs: fail', code(R(BASE), R({ 'plain@0.5': { t1: 'a', t2: 'z' }, [DH]: { t3: 'c', t4: 'd' } }), null) === 1);
// (the control build's dual scene missing: its targets are not counted as changed, so the dual rule is not met)
const noDual = R({ 'plain@0.5': { t1: 'x', t2: 'y' } });
check('a control that recorded no dual scene: its targets count neither way', JSON.stringify(changed(rec(BASE), noDual.rec)) === JSON.stringify({ n: 2, d: ['plain@0.5 t1', 'plain@0.5 t2'] }), changed(rec(BASE), noDual.rec));
check('a control that recorded no dual scene: fail', code(R(BASE), R(BASE), noDual) === 1);
check('a control whose recording suite failed: fail', code(R(BASE), R(BASE), R({ 'plain@0.5': { t1: 'x', t2: 'b' }, [DH]: { t3: 'y', t4: 'd' } }, false)) === 1);
check('a control that moves no target: fail', code(R(BASE), R(BASE), R(BASE)) === 1);
check('a control that moves one target of four, the dual scene\'s: pass (a quarter)',code(R(BASE), R(BASE), R({ 'plain@0.5': { t1: 'a', t2: 'b' }, [DH]: { t3: 'y', t4: 'd' } })) === 0);
const plainOnly = { 'plain@0.5': { t1: 'a', t2: 'b', t5: 'e', t6: 'f', t7: 'g' } };
check('a record with no dual scene: the dual rule does not apply', code(R(plainOnly), R(plainOnly), R({ 'plain@0.5': { t1: 'x', t2: 'y', t5: 'e', t6: 'f', t7: 'g' } })) === 0);
check('a control under a quarter of the targets: fail', code(R(plainOnly), R(plainOnly), R({ 'plain@0.5': { t1: 'x', t2: 'b', t5: 'e', t6: 'f', t7: 'g' } })) === 1);
check('no dual scene and a control record that holds none of the base\'s targets: fail (nothing compared, nothing seen)', code(R(plainOnly), R(plainOnly), R({})) === 1);

console.log(`t_newt_ab_verdict: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
