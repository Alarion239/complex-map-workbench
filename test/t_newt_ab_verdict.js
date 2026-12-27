'use strict';
// ci/newt_ab.js's verdict on synthetic records (no browser): base against head fails on any target that differs or that
// only one record holds; the control is seen only when its own recording suite passed, at least CONTROL_MIN of the
// targets both records hold differ, and, when the base records a dual op's scene, one of those is that scene's. A control
// build that recorded no dual scene (a timeout, a crash) changes nothing there, so it is not seen, and a control that
// holds none of the base's targets compares none, so it is not seen either.
// The trigonometric glides' scenes (TRIG_SCENES) are held to the same: a run that is not narrowed must hold a target of every one in
// the base's record (a base that recorded none of a trig scene, as one without the inverse pass's canvas readback, compares nothing
// there), and, when the control is run, one of the trig scenes' targets must be among those it changes.
// The trigonometric series' float record (TRIGBITS_SCENE: the library's arcsin and arctan drawn into a float target) is held to the
// same: a run that is not narrowed must hold it in the base's record, and the control, which takes the series out, must change one
// of its targets; its hashes are compared like any target's.
// The closed forms' scenes (RAT_SCENES): when the base records one, the control, which moves their Cardano, must change one of
// their targets.
//   node test/t_newt_ab_verdict.js
const { changed, verdict, DUAL_SCENE, TRIG_SCENES, TRIGBITS_SCENE, RAT_SCENES } = require('../ci/newt_ab.js');

let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
// a record: { 'scene@x': { target: { h } } } from { 'scene@x': { target: hash } }
const rec = (o) => Object.fromEntries(Object.entries(o).map(([k, t]) => [k, Object.fromEntries(Object.entries(t).map(([q, h]) => [q, { h, blank: false }]))]));
const R = (o, ok = true) => ({ rec: rec(o), ok });
const DH = `${DUAL_SCENE}0.5`;
const BASE = { 'plain@0.5': { t1: 'a', t2: 'b' }, [DH]: { t3: 'c', t4: 'd' } };
// (the rows above this one's are of the dual and plain scenes: narrowed, the trig scenes are not asked for)
const code = (A, B, C) => verdict(A, B, C, { narrowed: true }).code;
const codeAll = (A, B, C) => verdict(A, B, C).code;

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

// the trig scenes: one target each; a control that moves the dual scene's and the trig scenes' targets
const TRIG = Object.fromEntries(TRIG_SCENES.map((k) => [`${k}0.25`, { canvas: 'p' }]));
const TRIG_MOVED = Object.fromEntries(TRIG_SCENES.map((k) => [`${k}0.25`, { canvas: 'q' }]));
const TB = `${TRIGBITS_SCENE}0`, TB_BASE = { ix_asin: 'p', ix_atan0: 'q' }, TB_MOVED = { ix_asin: 'r', ix_atan0: 'q' };
const FULL = Object.assign({}, BASE, TRIG, { [TB]: TB_BASE }), FULL_MOVED = Object.assign({ 'plain@0.5': { t1: 'x', t2: 'b' }, [DH]: { t3: 'y', t4: 'd' } }, TRIG_MOVED, { [TB]: TB_MOVED });
check('every trig scene held, a control that moves them: pass', codeAll(R(FULL), R(FULL), R(FULL_MOVED)) === 0);
check('a base that recorded no trig scene (not narrowed): fail', codeAll(R(BASE), R(BASE), null) === 1);
check('a base that lacks one trig scene (not narrowed): fail', codeAll(R(Object.assign({}, FULL, { [`${TRIG_SCENES[0]}0.25`]: {} })), R(FULL), null) === 1);
check('a narrowed run holds only the scenes it asked for: pass', code(R(BASE), R(BASE), null) === 0);
check('a control that moves no trig target: fail', codeAll(R(FULL), R(FULL), R(Object.assign({}, FULL_MOVED, TRIG))) === 1);
check('a control that moves one trig target of the four: pass', codeAll(R(FULL), R(FULL), R(Object.assign({}, FULL_MOVED, TRIG, { [`${TRIG_SCENES[0]}0.25`]: { canvas: 'q' } }))) === 0);

check('a base without the float record (not narrowed): fail', codeAll(R(Object.assign({}, FULL, { [TB]: {} })), R(Object.assign({}, FULL, { [TB]: {} })), null) === 1);
check('a head whose float record differs in one function: fail', codeAll(R(FULL), R(Object.assign({}, FULL, { [TB]: { ix_asin: 'z', ix_atan0: 'q' } })), null) === 1);
check('a control that leaves the float record as it is: fail', codeAll(R(FULL), R(FULL), R(Object.assign({}, FULL_MOVED, { [TB]: TB_BASE }))) === 1);
check('a control that moves one function of the float record: pass', codeAll(R(FULL), R(FULL), R(FULL_MOVED)) === 0);

// the closed forms' scenes, narrowed to them: a control that moves one of their targets passes, one that moves none fails
const RATS = Object.fromEntries(RAT_SCENES.map((k) => [`${k}0.5`, { t1: 'a', t2: 'b' }]));
check('a control that moves one closed form\'s target of four: pass', code(R(RATS), R(RATS), R(Object.assign({}, RATS, { [`${RAT_SCENES[0]}0.5`]: { t1: 'x', t2: 'b' } }))) === 0);
check('a control that moves no closed form\'s target: fail', code(R(Object.assign({}, BASE, RATS)), R(Object.assign({}, BASE, RATS)), R(Object.assign({ 'plain@0.5': { t1: 'x', t2: 'y' }, [DH]: { t3: 'y', t4: 'z' } }, RATS))) === 1);

console.log(`t_newt_ab_verdict: ${n - bad} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
