// ci/glide_ratchet.js (#2785): the work of a glide frame, counted at a fixed clock, only goes down. On made-up results:
// the frames' summary, its means kept to 4 decimals so that one count more in a glide of 144 frames shows; any rise
// fails, with no tolerance but pull's vertices' allowance (#2846; a pass the entry lacks rises from 0); a frame count
// that differs fails (the clock did not hold); a drop is reported, and update lowers the entry, storing each metric at
// the lower of the entry and the result; a renderer with no entry, or one that could not be read, fails; update refuses
// a rise unless each is named with --raise and a --why is given, and keeps them in the entry; --init holds a new
// renderer to the other renderers' entries the same way, and with --why makes an entry over another clock, reps or
// places again; the classic scene gates its draws only, and a pass that makes no draw is not gated.
// Run: node test/t_glide_ratchet.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const G = require('../ci/glide_ratchet.js');

let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };

// a frame of WORK's records
const fr = (draws, o = {}) => Object.assign({ draws, verts: draws * 6, px: draws * 1e6, full: 1, uni: draws * 10, pass: { drawLines: 1 }, passDraws: { drawLines: draws } }, o);
const s = G.summarize([fr(4), fr(6), fr(5)]);
ok('summarize: frames, mean and median draws', s.frames === 3 && s.draws === 5 && s.draws50 === 5, s);
ok('summarize: vertices, megapixels, full-screen draws, uniforms and passes per frame', s.verts === 30 && s.mpx === 5 && s.full === 1 && s.uni === 50 && s.pass.drawLines === 1 && s.passDraws.drawLines === 5, s);
ok('summarize: a pass only some frames call is its mean over every frame', G.summarize([fr(1, { pass: { a: 1 } }), fr(1, { pass: {} })]).pass.a === 0.5);
ok('summarize: the classic scene is marked', G.summarize([fr(0)], true).classic === true);
// (a glide of 144 frames whose draws total T: one draw more is 1/144 = 0.0069 per frame, which 2 decimals can round away)
const glide = (T) => Array.from({ length: 144 }, (_, i) => fr(Math.floor(T / 144) + (i < T % 144 ? 1 : 0)));
ok('summarize: one draw more in a glide of 144 frames changes the mean (T = 2001 -> 2002; at 2 decimals both are 13.90)', G.summarize(glide(2002)).draws > G.summarize(glide(2001)).draws, [G.summarize(glide(2001)).draws, G.summarize(glide(2002)).draws]);

const R = 'ANGLE (Mesa, lavapipe)';
const res = (scenes, o = {}) => Object.assign({ renderer: R, clock: G.CLOCK, reps: G.REPS, commit: 'c', scenes }, o);
const pull = (o = {}) => Object.assign(G.summarize([fr(10), fr(10)]), o);
const base = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: pull(), cpoly: G.summarize([fr(0, { pass: {}, passDraws: {}, verts: 0, px: 0, full: 0, uni: 0 })], true) } } } };
const C = (r) => G.compare(base, r);
const cpoly = base.renderers[R].scenes.cpoly;

ok('the same work passes', (() => { const c = C(res({ pull: pull(), cpoly })); return c.kind === 'same' && !c.rises.length && !c.lowered.length; })());
ok('the smallest rise in the mean draws fails (one more draw in 100 frames)', C(res({ pull: pull({ draws: 10.01 }), cpoly })).rises.some((x) => x.key === 'draws'));
ok('a higher median draw count fails', C(res({ pull: pull({ draws50: 11 }), cpoly })).rises.some((x) => x.key === 'draws50'));
const polyBase = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { poly: pull() } } } };
ok('more full-screen draws, vertices or megapixels, by any amount, fail (a scene with no allowance)', ['full', 'verts', 'mpx'].every((k) => G.compare(polyBase, res({ poly: pull({ [k]: pull()[k] + 0.01 }) })).rises.some((x) => x.key === k)));
// (red first: a fake extra pass, a full-screen one each frame)
const extra = pull({ draws: 11, full: 2, pass: { drawLines: 1, drawColorPlot: 1 }, passDraws: { drawLines: 10, drawColorPlot: 1 } });
const ce = C(res({ pull: extra, cpoly }));
ok('a fake extra full-screen pass fails on draws, full-screen draws and the new pass', ['draws', 'full', 'pass.drawColorPlot', 'passDraws.drawColorPlot'].every((k) => ce.rises.some((x) => x.key === k)), ce.rises);
// (a pass called more often: the colour plots under the carried colour, 0.1 -> 1.9 calls per frame)
ok('a pass called more often fails', C(res({ pull: pull({ pass: { drawLines: 1.9 } }), cpoly })).rises.some((x) => x.key === 'pass.drawLines'));
ok('a pass that makes no draw (a CPU step) is reported, not gated', !C(res({ pull: pull({ pass: { drawLines: 1, warmBarStep: 0.57 } }), cpoly })).rises.length && C(res({ pull: pull({ pass: { drawLines: 1, warmBarStep: 0.57 }, passDraws: { drawLines: 10, warmBarStep: 1 } }), cpoly })).rises.some((x) => x.key === 'pass.warmBarStep'));
ok('a pass called once more in 100 frames fails, and one more draw in it', C(res({ pull: pull({ pass: { drawLines: 1.01 } }), cpoly })).rises.some((x) => x.key === 'pass.drawLines') && C(res({ pull: pull({ passDraws: { drawLines: 10.01 } }), cpoly })).rises.some((x) => x.key === 'passDraws.drawLines'));
ok('pull verts alone has its allowance (#2846): a rise within 0.2 % passes, beyond fails', !C(res({ pull: pull({ verts: 60 * 1.0015 }), cpoly })).rises.length && C(res({ pull: pull({ verts: 60 * 1.003 }), cpoly })).rises.some((x) => x.key === 'verts') && Object.keys(G.ALLOW).join() === 'pull verts');
ok('the smallest rise in uniforms fails', C(res({ pull: pull({ uni: 100.01 }), cpoly })).rises.some((x) => x.key === 'uni'));
ok('another frame count fails (the fixed clock did not hold), up or down', C(res({ pull: pull({ frames: 3 }), cpoly })).rises.some((x) => x.key === 'frames') && C(res({ pull: pull({ frames: 1 }), cpoly })).rises.some((x) => x.key === 'frames'));
const cl = C(res({ pull: pull({ draws: 9, pass: {} , passDraws: {} }), cpoly }));
ok('less work passes and is reported to lower, a pass gone included', !cl.rises.length && cl.lowered.some((x) => x.key === 'draws') && cl.lowered.some((x) => x.key === 'pass.drawLines'), cl);
ok('a scene that did not run fails', C(res({ cpoly })).missing.join() === 'pull');
ok('a scene that threw fails', C(res({ pull: { error: 'x' }, cpoly })).errors.length === 1);
ok('the classic scene: a WebGL draw fails; its frames and uniforms are not gated', C(res({ pull: pull(), cpoly: Object.assign({}, cpoly, { draws: 1 }) })).rises.some((x) => x.scene === 'cpoly' && x.key === 'draws') && !C(res({ pull: pull(), cpoly: Object.assign({}, cpoly, { frames: 99, uni: 5 }) })).rises.length);
ok('a renderer with no entry fails', C(res({ pull: pull() }, { renderer: 'Apple M2' })).kind === 'no-entry');
ok('a renderer that could not be read fails, an \'unknown\' entry or not', [null, '', 'unknown'].every((r) => G.compare({ renderers: { unknown: base.renderers[R] } }, res({ pull: pull() }, { renderer: r })).kind === 'bad-renderer'));
ok('another clock or reps fails', C(res({ pull: pull(), cpoly }, { clock: 40 })).kind === 'setup');
ok('another number of places fails (an entry without places has 2)', C(res({ pull: pull(), cpoly }, { places: 4 })).kind === 'setup' && C(res({ pull: pull(), cpoly }, { places: 2 })).kind === 'same');

// update
const A = (r, o) => G.apply(base, r, o);
const low = A(res({ pull: pull({ draws: 9 }), cpoly }));
ok('update lowers the entry', !low.refuse.length && low.next.renderers[R].scenes.pull.draws === 9);
ok('update refuses a rise', A(res({ pull: extra, cpoly })).refuse.length === 1);
const names = ce.rises.map((x) => `${x.scene} ${x.key}`);
ok('update refuses a rise named without --why', A(res({ pull: extra, cpoly }), { raise: names }).refuse.some((x) => /--why/.test(x)));
ok('update refuses when only some rises are named', A(res({ pull: extra, cpoly }), { raise: names.slice(1), why: 'w' }).refuse.length === 1);
ok('update refuses a --raise that names no rise', A(res({ pull: extra, cpoly }), { raise: [...names, 'pull uni'], why: 'w' }).refuse.some((x) => /names no rise/.test(x)));
const up = A(res({ pull: extra, cpoly }), { raise: names, why: 'the colour plot pass (#0)' });
ok('update with each rise named and a reason writes it, the reason kept', !up.refuse.length && up.next.renderers[R].scenes.pull.full === 2 && up.next.renderers[R].raised[0].why === 'the colour plot pass (#0)' && up.next.renderers[R].raised[0].keys.length === names.length);
const M2 = (scenes) => res(scenes, { renderer: 'Apple M2' });
ok('update refuses a renderer with no entry without --init, writes it with', A(M2({ pull: pull(), cpoly })).refuse.length === 1 && !!A(M2({ pull: pull(), cpoly }), { init: true }).next.renderers['Apple M2']);
ok('--init leaves the other entries as they were', A(M2({ pull: pull(), cpoly }), { init: true }).next.renderers[R] === base.renderers[R]);
ok('update refuses a renderer that could not be read, under --init too', ['unknown', null].every((r) => A(res({ pull: pull() }, { renderer: r }), { init: true }).refuse.length === 1));
ok('update refuses a result with a scene that did not run', A(res({ pull: pull({ draws: 9 }) })).refuse.length === 1);
ok('a renderer named as an Object property (constructor) has no entry', C(res({ pull: pull(), cpoly }, { renderer: 'constructor' })).kind === 'no-entry');

// what update stores: the lower of the entry and the result per metric, unless a named raise
const after = (n, f) => { let b = base; for (let i = 0; i < n; i++) { const a = G.apply(b, f(b)); if (a.refuse.length) return a.refuse; b = a.next; } return b.renderers[R].scenes.pull; };
ok('update refuses the smallest rise not named', Array.isArray(after(1, () => res({ pull: pull({ uni: 100.01 }), cpoly }))));
const mix = A(res({ pull: pull({ verts: 50 }), cpoly })).next.renderers[R].scenes.pull;
ok('an update that lowers one metric lowers it and keeps the others', mix.verts === 50 && mix.draws === 10 && mix.uni === 100, mix);
ok('a named raise is stored as measured, the other metrics at the lower', (() => { const p = up.next.renderers[R].scenes.pull; return p.draws === 11 && p.passDraws.drawColorPlot === 1 && p.passDraws.drawLines === 10; })());
ok('a pass gone is dropped from the entry', !('drawLines' in A(res({ pull: pull({ pass: {}, passDraws: {} }), cpoly })).next.renderers[R].scenes.pull.pass));
ok('the classic scene\'s ungated frames are stored as measured', A(res({ pull: pull(), cpoly: Object.assign({}, cpoly, { frames: 9 }) })).next.renderers[R].scenes.cpoly.frames === 9);

// --init of a new renderer: held to the other renderers' entries
ok('--init refuses a rise over the other entries', /against the other renderers/.test(A(M2({ pull: pull({ draws: 10.01 }), cpoly }), { init: true }).refuse.join()));
const m2 = A(M2({ pull: pull({ draws: 10.1 }), cpoly }), { init: true, raise: ['pull draws'], why: 'the M2 draws its lines in two batches (#0)' });
ok('--init with the rise named and a reason writes it, the reason kept', !m2.refuse.length && m2.next.renderers['Apple M2'].scenes.pull.draws === 10.1 && m2.next.renderers['Apple M2'].raised[0].why.startsWith('the M2'));
const m2w = A(M2({ pull: pull({ uni: 90 }), cpoly }), { init: true }).next.renderers['Apple M2'].scenes.pull;
ok('--init stores a result at or under the others\' entries as measured', m2w.draws === 10 && m2w.uni === 90, m2w);
ok('--init refuses a result that lacks a scene of the other entries', A(M2({ pull: pull() }), { init: true }).refuse.length === 1);
ok('--init held to the lowest of two other entries', (() => { const b2 = { renderers: Object.assign({ Z: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: pull({ draws: 8 }), cpoly } } }, base.renderers) }; return G.apply(b2, M2({ pull: pull({ draws: 9 }), cpoly }), { init: true }).refuse.length === 1 && !G.apply(b2, M2({ pull: pull({ draws: 8 }), cpoly }), { init: true }).refuse.length; })());
ok('--init with no other entry over the same clock writes the result as measured', (() => { const b1 = { renderers: { [R]: Object.assign({}, base.renderers[R], { clock: 40 }) } }; return G.apply(b1, M2({ pull: pull({ draws: 99 }) }), { init: true }).next.renderers['Apple M2'].scenes.pull.draws === 99; })());

// another clock or reps: the entry made again with --init --why
const r40 = res({ pull: pull({ frames: 3, draws: 12 }), cpoly }, { clock: 40 });
ok('another clock: update refuses, --init without --why refuses', A(r40).refuse.length === 1 && A(r40, { init: true }).refuse.length === 1);
const s40 = A(r40, { init: true, why: 'the clock is 40 (#0)' });
ok('another clock: --init --why makes the entry again as measured, the reason kept, the others as they were', !s40.refuse.length && s40.next.renderers[R].clock === 40 && s40.next.renderers[R].scenes.pull.draws === 12 && s40.next.renderers[R].setup[0].why === 'the clock is 40 (#0)' && s40.next.renderers[R].setup[0].was.clock === G.CLOCK);
const p4 = G.apply(up.next, res({ pull: pull({ draws: 10.0069 }), cpoly }, { places: 4 }), { init: true, why: 'means to 4 decimals' }).next.renderers[R];
ok('other places: --init --why makes the entry again, recording its places and the old setup, the raises kept', p4.places === 4 && p4.setup[0].was.places === 2 && p4.raised.length === 1 && p4.scenes.pull.draws === 10.0069, p4);
ok('another clock: a scene that threw is refused under --init --why too', A(res({ pull: { error: 'x' }, cpoly }, { clock: 40 }), { init: true, why: 'w' }).refuse.length === 1);

// the command line: check and update on files
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-ratchet-'));
const B = path.join(dir, 'b.json');
fs.writeFileSync(B, JSON.stringify(base));
const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'ci', 'glide_ratchet.js'), ...a], { env: Object.assign({}, process.env, { CMW_GLIDE_BASELINE: B }), encoding: 'utf8' });
const file = (r) => { const f = path.join(dir, `r${Math.random()}.json`); fs.writeFileSync(f, JSON.stringify(r)); return f; };
ok('check: the same work exits 0', run('check', file(res({ pull: pull(), cpoly }))).status === 0);
const cx = run('check', file(res({ pull: extra, cpoly })));
ok('check: a fake extra pass exits 1 and names each rise', cx.status === 1 && /ROSE pull pass.drawColorPlot: 0 -> 1/.test(cx.stdout), cx.stdout);
ok('update: refused rise leaves the file as it was', run('update', file(res({ pull: extra, cpoly }))).status === 1 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].scenes.pull.draws === 10);
ok('update --init FILE: the file after the flag is the result (a new renderer)', run('update', '--init', file(M2({ pull: pull(), cpoly }))).status === 0 && !!JSON.parse(fs.readFileSync(B, 'utf8')).renderers['Apple M2']);
ok('update with --raise and --why before the file reads the file, not a flag\'s value', run('update', '--raise', 'pull draws', '--why', 'w', file(res({ pull: pull({ draws: 11 }), cpoly }))).status === 0);
ok('update: lowering writes the file', run('update', file(res({ pull: pull({ draws: 9 }), cpoly }))).status === 0 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].scenes.pull.draws === 9);
ok('update --init --why on another clock writes the file', run('update', '--init', '--why', 'the clock is 40', file(res({ pull: pull({ frames: 3 }), cpoly }, { clock: 40 }))).status === 0 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].clock === 40);
fs.rmSync(dir, { recursive: true, force: true });

console.log(`t_glide_ratchet: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
