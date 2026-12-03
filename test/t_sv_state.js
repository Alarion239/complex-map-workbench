// The steps view's saved state (#366 issue C): S.sv = {at, T, scope, surf, speed} is repaired by Views.cleanSv, survives
// JSON (a save, a link and an undo entry are all JSON of it), and an old view opens on its equivalent (Views.svOf).
// Run: node test/t_sv_state.js
const { Views } = require('../src/view.js');
let fails = 0, n = 0;
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function check(name, got, want) { n++; if (!eq(got, want)) { fails++; console.log('FAIL', name, '\n  got ', JSON.stringify(got), '\n  want', JSON.stringify(want)); } }
const P = [0, 1, 2, 3];   // z and three active steps
const ok = { at: 1.4, T: 2, scope: 'in', surf: 'sphere', speed: 'slow' };
check('no sv: none', Views.cleanSv(undefined, P), null);
check('not an object: none', Views.cleanSv('x', P), null);
check('an array: none', Views.cleanSv([1], P), null);
check('valid, with a fractional at', Views.cleanSv(ok, P), ok);
// the round trips: a save, a link (JSON through the state) and an undo entry
for (const via of ['save', 'link', 'undo']) check('round trip ' + via + ' keeps a fractional at', Views.cleanSv(JSON.parse(JSON.stringify({ sv: ok })).sv, P), ok);
check('at past the last plane is clamped', Views.cleanSv({ ...ok, at: 9.5 }, P).at, 3);
check('negative at is clamped', Views.cleanSv({ ...ok, at: -2 }, P).at, 0);
check('NaN / string at is 0', [Views.cleanSv({ ...ok, at: NaN }, P).at, Views.cleanSv({ ...ok, at: '1' }, P).at], [0, 0]);
check('a shorter chain clamps at', Views.cleanSv(ok, [0, 1]).at, 1);
check('T the shorter chain lacks is the last plane (-1)', Views.cleanSv(ok, [0, 1]).T, -1);
check('T equal to the last plane is -1', Views.cleanSv({ ...ok, T: 3 }, P).T, -1);
check('fractional T is -1', Views.cleanSv({ ...ok, T: 1.5 }, P).T, -1);
check('a bypassed step is not a plane for T', Views.cleanSv({ ...ok, T: 2 }, [0, 1, 3]).T, -1);
check('unknown scope', Views.cleanSv({ ...ok, scope: 'x' }, P).scope, 'all');
check('unknown surface', Views.cleanSv({ ...ok, surf: 'cube' }, P).surf, 'plane');
check('the Stack is a surface', Views.cleanSv({ ...ok, surf: 'stack' }, P).surf, 'stack');
check('the Stack\'s connectors are kept', [Views.cleanSv({ ...ok, links: 'curved' }, P).links, Views.cleanSv({ ...ok, links: 'straight' }, P).links], ['curved', 'straight']);
check('an unknown kind of connector is dropped', 'links' in Views.cleanSv({ ...ok, links: 'wavy' }, P), false);
// the Stack's camera: [yaw, pitch] in degrees, kept through JSON, yaw into [−180, 180), pitch into [10, 90]; anything else dropped
check('cam: the Stack\'s camera is kept', Views.cleanSv({ ...ok, surf: 'stack', cam: [-30, 35] }, P).cam, [-30, 35]);
check('cam: a JSON round trip keeps it', Views.cleanSv(JSON.parse(JSON.stringify({ sv: { ...ok, cam: [0, 90] } })).sv, P).cam, [0, 90]);
check('cam: yaw is taken into [-180, 180)', [190, -190, 180, 540].map((y) => Views.cleanSv({ ...ok, cam: [y, 40] }, P).cam[0]), [-170, 170, -180, -180]);
check('cam: pitch is clamped to [10, 90]', [Views.cleanSv({ ...ok, cam: [0, 120] }, P).cam[1], Views.cleanSv({ ...ok, cam: [0, -5] }, P).cam[1]], [90, 10]);
check('cam: not two finite numbers is dropped', [[1], [1, 2, 3], ['1', 2], [NaN, 2], 'tilt', null].map((c) => 'cam' in Views.cleanSv({ ...ok, cam: c }, P)), [false, false, false, false, false, false]);
check('cam: a state without one has none (an old link)', 'cam' in Views.cleanSv(ok, P), false);
for (const sp of ['fast', 'normal', 'slow', 'slower']) check('speed ' + sp, Views.cleanSv({ ...ok, speed: sp }, P).speed, sp);
check('unknown speed is dropped (the device\'s applies)', 'speed' in Views.cleanSv({ ...ok, speed: 'warp' }, P), false);
check('a state without a speed has none', 'speed' in Views.cleanSv({ at: 1 }, P), false);
check('missing fields take defaults', Views.cleanSv({}, P), { at: 0, T: -1, scope: 'all', surf: 'plane' });
// a step shown alone: an active step's index, kept through a save, a link and an undo entry (JSON), dropped when the chain
// lacks the step or bypasses it, or when it is not a whole number
check('alone: a step of the chain is kept', Views.cleanSv({ ...ok, alone: 2 }, P).alone, 2);
check('a JSON round trip (a save, a link and an undo entry are all JSON of the state) keeps alone', Views.cleanSv(JSON.parse(JSON.stringify({ sv: { ...ok, alone: 3 } })).sv, P).alone, 3);
check('alone: a step the chain lacks is dropped', 'alone' in Views.cleanSv({ ...ok, alone: 7 }, P), false);
check('alone: a bypassed step is dropped', 'alone' in Views.cleanSv({ ...ok, alone: 2 }, [0, 1, 3]), false);
check('alone: z (0) is not a step', 'alone' in Views.cleanSv({ ...ok, alone: 0 }, P), false);
check('alone: fractional, string or negative is dropped', [1.5, '2', -1, NaN].map((x) => 'alone' in Views.cleanSv({ ...ok, alone: x }, P)), [false, false, false, false]);
check('alone: a state without one has none', 'alone' in Views.cleanSv(ok, P), false);
check('alone: the place stays the whole chain\'s', Views.cleanSv({ ...ok, alone: 2 }, P), { ...ok, alone: 2 });
check('alone: idempotent', Views.cleanSv(Views.cleanSv({ ...ok, alone: 2 }, P), P), { ...ok, alone: 2 });
check('idempotent', Views.cleanSv(Views.cleanSv({ ...ok, at: 9 }, P), P), Views.cleanSv({ ...ok, at: 9 }, P));
check('no planes given still returns a state', Views.cleanSv(ok, null).at, 0);
// old states: X → Y, Phase, Landscape (concept §6), from their legacy links as migrate reads them
const old = (o, areas) => Views.svOf(Views.migrate(Object.assign({}, o)).view, areas);
check('X → Y with areas: Inside regions at the last plane', old({ rightMode: 'image' }, true), { at: 0, T: -1, scope: 'in', surf: 'plane' });
check('X → Y without areas: everywhere', old({ rightMode: 'image' }, false).scope, 'all');
check('X → Y on the z-sphere keeps the sphere', old({ rightMode: 'image', leftSphere: true }, false).surf, 'sphere');
check('Phase: last plane, coloured everywhere (even with areas)', old({ rightMode: 'color' }, true), { at: 0, T: -1, scope: 'all', surf: 'plane' });
check('Phase on the sphere', old({ rightMode: 'sphere', sphereMode: 'color' }, false).surf, 'sphere');
check('Landscape: the relief', old({ rightMode: '3d' }, true), { at: 0, T: -1, scope: 'all', surf: 'land' });
check('a U-b view (no main) with the landscape', old({ view: { L: { surf: 'land', phase: true } } }, false).surf, 'land');
check('no view at all: X → Y', old({}, false).surf, 'plane');
// a Phase view with no steps is coloured everywhere (the chain is empty, so there are no regions to colour it in)
check('Phase with no steps: coloured everywhere, on the sphere', Views.svOf(Views.migrate({ view: { main: 'phase', P: { surf: 'sphere', eq: false }, D: { phase: true } } }).view, false, true), { at: 0, T: -1, scope: 'all', surf: 'sphere' });
check('X → Y with no steps: Inside regions', Views.svOf(Views.migrate({ rightMode: 'image' }).view, false, true).scope, 'in');
// the deformation's settings in S.sv: the bracket a…b (range), all at once (all: true) and the paths hidden (paths: false),
// each absent at its default; kept through JSON (a save, a link and an undo entry)
const rg = { a: 2, b: 3, ua: 'u2', ub: null };
check('deformation: range, all and paths are kept', Views.cleanSv({ ...ok, range: rg, all: true, paths: false }, P), { ...ok, range: rg, all: true, paths: false });
check('deformation: a JSON round trip keeps them', Views.cleanSv(JSON.parse(JSON.stringify({ sv: { ...ok, range: rg, all: true, paths: false } })).sv, P), { ...ok, range: rg, all: true, paths: false });
check('deformation: the defaults (all false, paths true) are absent', ['all', 'paths'].map((k) => k in Views.cleanSv({ ...ok, all: false, paths: true }, P)), [false, false]);
check('deformation: anything but true or false is the default', ['all', 'paths'].map((k) => k in Views.cleanSv({ ...ok, all: 1, paths: 0 }, P)), [false, false]);
check('deformation: a range without whole a and b, or with a uid not a string or null, is dropped', [null, 'x', { a: 2 }, { a: 1.5, b: 2 }, { a: '1', b: 2 }, { a: 1, b: 2, ua: 7 }].map((r) => 'range' in Views.cleanSv({ ...ok, range: r }, P)), [false, false, false, false, false, false]);
check('deformation: a range keeps only a, b and its uids', Views.cleanSv({ ...ok, range: { a: 1, b: 2, ub: 'u', x: 1 } }, P).range, { a: 1, b: 2, ub: 'u' });
check('deformation: an S.sv with only them holds no place (the view opens on Views.svOf)', Views.cleanSv({ all: true, range: rg }, P), { range: rg, all: true });
check('deformation: an S.sv with only defaults is none', Views.cleanSv({ all: false, paths: true }, P), null);
check('deformation: deformOf takes them alone', Views.deformOf({ ...ok, range: rg, all: true, paths: false }), { range: rg, all: true, paths: false });
check('deformation: deformOf of none is empty', [Views.deformOf(null), Views.deformOf(ok)], [{}, {}]);
// the old keys (S.homRange, S.homAll, S.morphPaths) of a save, a link or an example: liftSv moves them into S.sv
const lifted = (o) => { const st = JSON.parse(JSON.stringify(o)); Views.liftSv(st); return st; };
check('old keys: moved into sv', lifted({ homRange: { a: 2, b: 3 }, homAll: true, morphPaths: false }), { sv: { range: { a: 2, b: 3 }, all: true, paths: false } });
check('old keys: beside a place', lifted({ sv: ok, homAll: true }), { sv: { ...ok, all: true } });
check('old keys: at their defaults, no sv', lifted({ homAll: false, morphPaths: true }), {});
check('old keys: S.sv\'s own setting wins', lifted({ sv: { all: false, range: rg }, homAll: true, homRange: { a: 1, b: 1 } }), { sv: { all: false, range: rg } });
check('old keys: a damaged sv is replaced', lifted({ sv: 'x', morphPaths: false }), { sv: { paths: false } });
check('old keys: none, nothing changes', lifted({ sv: ok }), { sv: ok });
console.log(fails ? `${fails} of ${n} failed` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
