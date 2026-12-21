// ci/glide_ratchet.js (#2785): the work of a glide frame, counted at a fixed clock, only goes down. On made-up results:
// the frames' summary, its means kept to 4 decimals so that one count more in a glide of 144 frames shows; any rise
// fails, with no tolerance (a pass the entry lacks rises from 0); a frame count
// that differs fails (the clock did not hold); a drop is reported, and update lowers the entry, storing each metric at
// the lower of the entry and the result; a renderer with no entry, or one that could not be read, fails; update refuses
// a rise unless each is named with --raise and a --why is given, and keeps them in the entry; --init holds a new
// renderer to the other renderers' entries the same way, and with --why makes an entry over another clock, reps or
// places again; a pass that makes no draw is not gated; the getParameter reads that go to the GPU process (gp), and
// the getError (err) and checkFramebufferStatus (fbs) calls are, an entry without them at 0; prepLog lists the frames
// whose carried-colour layers change, and how.
// (standards-ok: no classic-scene rows: the ratchet's
// scenes are the steps view's, with no draws-only gating, #999)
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
// (a glide of 144 frames whose draws total T: one draw more is 1/144 = 0.0069 per frame, which 2 decimals can round away)
const glide = (T) => Array.from({ length: 144 }, (_, i) => fr(Math.floor(T / 144) + (i < T % 144 ? 1 : 0)));
ok('summarize: one draw more in a glide of 144 frames changes the mean (T = 2001 -> 2002; at 2 decimals both are 13.90)', G.summarize(glide(2002)).draws > G.summarize(glide(2001)).draws, [G.summarize(glide(2001)).draws, G.summarize(glide(2002)).draws]);

// the checked-in baseline: each renderer's entry has a scene for each of SCENES and no other, so a check never misses one
const BASE_FILE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ci', 'glide_baseline.json'), 'utf8'));
for (const [r, e] of Object.entries(BASE_FILE.renderers)) ok(`ci/glide_baseline.json: ${r}'s scenes are SCENES`, Object.keys(e.scenes).sort().join() === G.SCENES.slice().sort().join(), Object.keys(e.scenes));

const R = 'ANGLE (Mesa, lavapipe)';
const res = (scenes, o = {}) => Object.assign({ renderer: R, clock: G.CLOCK, reps: G.REPS, commit: 'c', scenes }, o);
const pull = (o = {}) => Object.assign(G.summarize([fr(10), fr(10)]), o);
const base = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: pull(), poly: G.summarize([fr(4), fr(4)]) } } } };
const C = (r) => G.compare(base, r);
const poly = base.renderers[R].scenes.poly;   // (a second scene: the rows below read pull's)

ok('the same work passes', (() => { const c = C(res({ pull: pull(), poly })); return c.kind === 'same' && !c.rises.length && !c.lowered.length; })());
ok('the smallest rise in the mean draws fails (one more draw in 100 frames)', C(res({ pull: pull({ draws: 10.01 }), poly })).rises.some((x) => x.key === 'draws'));
ok('a higher median draw count fails', C(res({ pull: pull({ draws50: 11 }), poly })).rises.some((x) => x.key === 'draws50'));
const polyBase = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { poly: pull() } } } };
ok('more full-screen draws, vertices or megapixels, by any amount, fail', ['full', 'verts', 'mpx'].every((k) => G.compare(polyBase, res({ poly: pull({ [k]: pull()[k] + 0.01 }) })).rises.some((x) => x.key === k)));
// (red first: a fake extra pass, a full-screen one each frame)
const extra = pull({ draws: 11, full: 2, pass: { drawLines: 1, drawColorPlot: 1 }, passDraws: { drawLines: 10, drawColorPlot: 1 } });
const ce = C(res({ pull: extra, poly }));
ok('a fake extra full-screen pass fails on draws, full-screen draws and the new pass', ['draws', 'full', 'pass.drawColorPlot', 'passDraws.drawColorPlot'].every((k) => ce.rises.some((x) => x.key === k)), ce.rises);
// (a pass called more often: the colour plots under the carried colour, 0.1 -> 1.9 calls per frame)
ok('a pass called more often fails', C(res({ pull: pull({ pass: { drawLines: 1.9 } }), poly })).rises.some((x) => x.key === 'pass.drawLines'));
ok('a pass that makes no draw (a CPU step) is reported, not gated', !C(res({ pull: pull({ pass: { drawLines: 1, warmBarStep: 0.57 } }), poly })).rises.length && C(res({ pull: pull({ pass: { drawLines: 1, warmBarStep: 0.57 }, passDraws: { drawLines: 10, warmBarStep: 1 } }), poly })).rises.some((x) => x.key === 'pass.warmBarStep'));
ok('a pass called once more in 100 frames fails, and one more draw in it', C(res({ pull: pull({ pass: { drawLines: 1.01 } }), poly })).rises.some((x) => x.key === 'pass.drawLines') && C(res({ pull: pull({ passDraws: { drawLines: 10.01 } }), poly })).rises.some((x) => x.key === 'passDraws.drawLines'));
ok('pull\'s vertices, a rise of 0.15 %, fail too (#2846)', C(res({ pull: pull({ verts: 60 * 1.0015 }), poly })).rises.some((x) => x.key === 'verts'));
ok('the smallest rise in uniforms fails', C(res({ pull: pull({ uni: 100.01 }), poly })).rises.some((x) => x.key === 'uni'));
ok('summarize: the GPU-process reads per frame (gp), 0 in a frame that records none', G.summarize([fr(1, { gp: 1 }), fr(1)]).gp === 0.5);
// (the checked-in entries have no gp: it reads as 0, so a result with none passes and one read in 100 frames fails)
const noGp = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: (({ gp, ...m }) => m)(pull()), poly } } } };
ok('an entry without gp: a result with no GPU-process read passes, one read in 100 frames fails', !G.compare(noGp, res({ pull: pull(), poly })).rises.length && G.compare(noGp, res({ pull: pull({ gp: 0.01 }), poly })).rises.some((x) => x.key === 'gp' && x.was === 0));
ok('update stores gp in an entry that had none', G.apply(noGp, res({ pull: pull(), poly })).next.renderers[R].scenes.pull.gp === 0);
ok('summarize: getError (err) and checkFramebufferStatus (fbs) calls per frame, 0 in a frame that records none', (({ err, fbs }) => err === 0.5 && fbs === 1)(G.summarize([fr(1, { err: 1, fbs: 2 }), fr(1)])));
// (the checked-in entries have no err or fbs either: they read as 0)
const noSync = { renderers: { [R]: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: (({ err, fbs, ...m }) => m)(pull()), poly } } } };
ok('an entry without err and fbs: a result with neither passes, one call of either in 100 frames fails on its own key', !G.compare(noSync, res({ pull: pull(), poly })).rises.length
  && ['err', 'fbs'].every((k) => G.compare(noSync, res({ pull: pull({ [k]: 0.01 }), poly })).rises.map((x) => x.key).join() === k));
ok('update stores err and fbs in an entry that had none', (({ err, fbs }) => err === 0 && fbs === 0)(G.apply(noSync, res({ pull: pull(), poly })).next.renderers[R].scenes.pull));
ok('another frame count fails (the fixed clock did not hold), up or down', C(res({ pull: pull({ frames: 3 }), poly })).rises.some((x) => x.key === 'frames') && C(res({ pull: pull({ frames: 1 }), poly })).rises.some((x) => x.key === 'frames'));
const cl = C(res({ pull: pull({ draws: 9, pass: {} , passDraws: {} }), poly }));
ok('less work passes and is reported to lower, a pass gone included', !cl.rises.length && cl.lowered.some((x) => x.key === 'draws') && cl.lowered.some((x) => x.key === 'pass.drawLines'), cl);
ok('a scene that did not run fails', C(res({ poly })).missing.join() === 'pull');
ok('a scene that threw fails', C(res({ pull: { error: 'x' }, poly })).errors.length === 1);
ok('a renderer with no entry fails', C(res({ pull: pull() }, { renderer: 'Apple M2' })).kind === 'no-entry');
ok('a renderer that could not be read fails, an \'unknown\' entry or not', [null, '', 'unknown'].every((r) => G.compare({ renderers: { unknown: base.renderers[R] } }, res({ pull: pull() }, { renderer: r })).kind === 'bad-renderer'));
ok('another clock or reps fails', C(res({ pull: pull(), poly }, { clock: 40 })).kind === 'setup');
ok('another number of places fails (an entry without places has 2)', C(res({ pull: pull(), poly }, { places: 4 })).kind === 'setup' && C(res({ pull: pull(), poly }, { places: 2 })).kind === 'same');

// update
const A = (r, o) => G.apply(base, r, o);
const low = A(res({ pull: pull({ draws: 9 }), poly }));
ok('update lowers the entry', !low.refuse.length && low.next.renderers[R].scenes.pull.draws === 9);
ok('update refuses a rise', A(res({ pull: extra, poly })).refuse.length === 1);
const names = ce.rises.map((x) => `${x.scene} ${x.key}`);
ok('update refuses a rise named without --why', A(res({ pull: extra, poly }), { raise: names }).refuse.some((x) => /--why/.test(x)));
ok('update refuses when only some rises are named', A(res({ pull: extra, poly }), { raise: names.slice(1), why: 'w' }).refuse.length === 1);
ok('update refuses a --raise that names no rise', A(res({ pull: extra, poly }), { raise: [...names, 'pull uni'], why: 'w' }).refuse.some((x) => /names no rise/.test(x)));
const up = A(res({ pull: extra, poly }), { raise: names, why: 'the colour plot pass (#0)' });
ok('update with each rise named and a reason writes it, the reason kept', !up.refuse.length && up.next.renderers[R].scenes.pull.full === 2 && up.next.renderers[R].raised[0].why === 'the colour plot pass (#0)' && up.next.renderers[R].raised[0].keys.length === names.length);
const M2 = (scenes) => res(scenes, { renderer: 'Apple M2' });
ok('update refuses a renderer with no entry without --init, writes it with', A(M2({ pull: pull(), poly })).refuse.length === 1 && !!A(M2({ pull: pull(), poly }), { init: true }).next.renderers['Apple M2']);
ok('--init leaves the other entries as they were', A(M2({ pull: pull(), poly }), { init: true }).next.renderers[R] === base.renderers[R]);
ok('update refuses a renderer that could not be read, under --init too', ['unknown', null].every((r) => A(res({ pull: pull() }, { renderer: r }), { init: true }).refuse.length === 1));
ok('update refuses a result with a scene that did not run', A(res({ pull: pull({ draws: 9 }) })).refuse.length === 1);
ok('a renderer named as an Object property (constructor) has no entry', C(res({ pull: pull(), poly }, { renderer: 'constructor' })).kind === 'no-entry');

// what update stores: the lower of the entry and the result per metric, unless a named raise
const after = (n, f) => { let b = base; for (let i = 0; i < n; i++) { const a = G.apply(b, f(b)); if (a.refuse.length) return a.refuse; b = a.next; } return b.renderers[R].scenes.pull; };
ok('update refuses the smallest rise not named', Array.isArray(after(1, () => res({ pull: pull({ uni: 100.01 }), poly }))));
const mix = A(res({ pull: pull({ verts: 50 }), poly })).next.renderers[R].scenes.pull;
ok('an update that lowers one metric lowers it and keeps the others', mix.verts === 50 && mix.draws === 10 && mix.uni === 100, mix);
ok('a named raise is stored as measured, the other metrics at the lower', (() => { const p = up.next.renderers[R].scenes.pull; return p.draws === 11 && p.passDraws.drawColorPlot === 1 && p.passDraws.drawLines === 10; })());
ok('a pass gone is dropped from the entry', !('drawLines' in A(res({ pull: pull({ pass: {}, passDraws: {} }), poly })).next.renderers[R].scenes.pull.pass));

// --init of a new renderer: held to the other renderers' entries
ok('--init refuses a rise over the other entries', /against the other renderers/.test(A(M2({ pull: pull({ draws: 10.01 }), poly }), { init: true }).refuse.join()));
const m2 = A(M2({ pull: pull({ draws: 10.1 }), poly }), { init: true, raise: ['pull draws'], why: 'the M2 draws its lines in two batches (#0)' });
ok('--init with the rise named and a reason writes it, the reason kept', !m2.refuse.length && m2.next.renderers['Apple M2'].scenes.pull.draws === 10.1 && m2.next.renderers['Apple M2'].raised[0].why.startsWith('the M2'));
const m2w = A(M2({ pull: pull({ uni: 90 }), poly }), { init: true }).next.renderers['Apple M2'].scenes.pull;
ok('--init stores a result at or under the others\' entries as measured', m2w.draws === 10 && m2w.uni === 90, m2w);
ok('--init refuses a result that lacks a scene of the other entries', A(M2({ pull: pull() }), { init: true }).refuse.length === 1);
ok('--init held to the lowest of two other entries', (() => { const b2 = { renderers: Object.assign({ Z: { clock: G.CLOCK, reps: G.REPS, scenes: { pull: pull({ draws: 8 }), poly } } }, base.renderers) }; return G.apply(b2, M2({ pull: pull({ draws: 9 }), poly }), { init: true }).refuse.length === 1 && !G.apply(b2, M2({ pull: pull({ draws: 8 }), poly }), { init: true }).refuse.length; })());
ok('--init with no other entry over the same clock writes the result as measured', (() => { const b1 = { renderers: { [R]: Object.assign({}, base.renderers[R], { clock: 40 }) } }; return G.apply(b1, M2({ pull: pull({ draws: 99 }) }), { init: true }).next.renderers['Apple M2'].scenes.pull.draws === 99; })());

// another clock or reps: the entry made again with --init --why
const r40 = res({ pull: pull({ frames: 3, draws: 12 }), poly }, { clock: 40 });
ok('another clock: update refuses, --init without --why refuses', A(r40).refuse.length === 1 && A(r40, { init: true }).refuse.length === 1);
const s40 = A(r40, { init: true, why: 'the clock is 40 (#0)' });
ok('another clock: --init --why makes the entry again as measured, the reason kept, the others as they were', !s40.refuse.length && s40.next.renderers[R].clock === 40 && s40.next.renderers[R].scenes.pull.draws === 12 && s40.next.renderers[R].setup[0].why === 'the clock is 40 (#0)' && s40.next.renderers[R].setup[0].was.clock === G.CLOCK);
const p4 = G.apply(up.next, res({ pull: pull({ draws: 10.0069 }), poly }, { places: 4 }), { init: true, why: 'means to 4 decimals' }).next.renderers[R];
ok('other places: --init --why makes the entry again, recording its places and the old setup, the raises kept', p4.places === 4 && p4.setup[0].was.places === 2 && p4.raised.length === 1 && p4.scenes.pull.draws === 10.0069, p4);
ok('another clock: a scene that threw is refused under --init --why too', A(res({ pull: { error: 'x' }, poly }, { clock: 40 }), { init: true, why: 'w' }).refuse.length === 1);

// the command line: check and update on files
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glide-ratchet-'));
const B = path.join(dir, 'b.json');
fs.writeFileSync(B, JSON.stringify(base));
const run = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'ci', 'glide_ratchet.js'), ...a], { env: Object.assign({}, process.env, { CMW_GLIDE_BASELINE: B }), encoding: 'utf8' });
const file = (r) => { const f = path.join(dir, `r${Math.random()}.json`); fs.writeFileSync(f, JSON.stringify(r)); return f; };
ok('check: the same work exits 0', run('check', file(res({ pull: pull(), poly }))).status === 0);
const cx = run('check', file(res({ pull: extra, poly })));
ok('check: a fake extra pass exits 1 and names each rise', cx.status === 1 && /ROSE pull pass.drawColorPlot: 0 -> 1/.test(cx.stdout), cx.stdout);
ok('update: refused rise leaves the file as it was', run('update', file(res({ pull: extra, poly }))).status === 1 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].scenes.pull.draws === 10);
ok('update --init FILE: the file after the flag is the result (a new renderer)', run('update', '--init', file(M2({ pull: pull(), poly }))).status === 0 && !!JSON.parse(fs.readFileSync(B, 'utf8')).renderers['Apple M2']);
ok('update with --raise and --why before the file reads the file, not a flag\'s value', run('update', '--raise', 'pull draws', '--why', 'w', file(res({ pull: pull({ draws: 11 }), poly }))).status === 0);
ok('update: lowering writes the file', run('update', file(res({ pull: pull({ draws: 9 }), poly }))).status === 0 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].scenes.pull.draws === 9);
ok('update --init --why on another clock writes the file', run('update', '--init', '--why', 'the clock is 40', file(res({ pull: pull({ frames: 3 }), poly }, { clock: 40 }))).status === 0 && JSON.parse(fs.readFileSync(B, 'utf8')).renderers[R].clock === 40);
fs.rmSync(dir, { recursive: true, force: true });

// prepLog (--prep-log): each frame's carried-colour layers from WORK's why lists, listed where they change, and how
const prep = (m, o = {}) => Object.assign({ k: 'prep', m, n: 100, L: 4, peel: false, skip: false, sc: 0, depth: 'only', got: 'cache', draws: 1 }, o);
const pre = (m) => ({ k: 'pre', m, n: 100, drawn: true, draws: 1 });
const wf = (why) => fr(2, { why });
const pl = G.prepLog([wf([pre(1)]), wf([pre(1)]), wf([prep(1)]), wf([prep(1)]), wf([prep(1, { peel: true }), prep(2)]), wf([prep(1, { peel: true }), prep(1, { peel: true })]), wf([pre(1)]), wf([])]);
ok('prepLog: the frames, the frames that prepared and the calls', pl.frames === 8 && pl.prepFrames === 4 && pl.prepCalls === 6, pl);
ok('prepLog: a frame is listed only where its layers change (the first whole)', pl.changes.map((c) => c.i).join() === '0,2,4,5,6,7', pl.changes.map((c) => c.i));
const ch = (i) => (pl.changes.find((c) => c.i === i) || {}).changed || [];
ok('prepLog: a mesh prepared that was drawn pre-mapped the frame before', ch(2).includes('+m1 was pre'), ch(2));
ok('prepLog: a field of the state it was asked with, and a new mesh', ch(4).includes('m1 L4 only: cache -> L4 peel only: cache') && ch(4).includes('+m2 new'), ch(4));
ok('prepLog: a mesh no longer prepared, and one prepared twice in a frame', ch(5).includes('-m2 gone') && ch(5).includes('m1 prepared 2 times'), ch(5));
ok('prepLog: a mesh drawn pre-mapped again, then not drawn', ch(6).includes('-m1 now pre') && ch(7).includes('-m1 pre, gone'), [ch(6), ch(7)]);
ok('prepLog: a frame\'s prep entry names its mesh, its points, its state, what it chose and its draws', pl.changes[1].prep[0] === 'm1 n100 L4 only: cache, 1 draws', pl.changes[1].prep);
ok('prepLog: frames without why lists (the flag off) prepare nothing', G.prepLog([fr(1), fr(2)]).prepFrames === 0);

// the commit an entry is `made` at (#3613): a result measured on another build's dist records the commit of the dist, not of the checkout.
// madeCommit: --made (7 to 40 hex digits) over the dist's stamp (dist/BUILD_COMMIT) over the checkout's HEAD, which is only the checkout's own
// dist/ (no --dist, no --url); another dist with neither is not recorded at all (from: 'unknown', commit null)
const HEAD = 'a'.repeat(40), X = 'b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0', Y = '1234567abcdef';
const M = (o) => G.madeCommit(Object.assign({ made: null, stamp: null, ownDist: false, head: HEAD }, o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
ok('madeCommit: the checkout\'s own dist/ records the checkout\'s HEAD', same(M({ ownDist: true }), { commit: HEAD, from: 'head' }), M({ ownDist: true }));
ok('madeCommit: another dist with a stamp records the stamp (a trailing newline is no part of it)',
  same(M({ stamp: X + '\n' }), { commit: X, from: 'stamp' }), M({ stamp: X + '\n' }));
ok('madeCommit: --made over HEAD, the stamp over HEAD', M({ made: Y, ownDist: true }).commit === Y && M({ stamp: X, ownDist: true }).commit === X);
ok('madeCommit: a --made that agrees with the stamp (either a prefix of the other) is the stamp\'s',
  same(M({ made: X, stamp: X }), { commit: X, from: 'stamp' }) && same(M({ made: X.slice(0, 9), stamp: X }), { commit: X, from: 'stamp' }));
const clash = M({ made: Y, stamp: X });
ok('madeCommit: a --made that disagrees with a present stamp is an error, not an override', typeof clash.error === 'string', clash);
ok('madeCommit: a dirty stamp is the stamp-dirty commit, with or without an agreeing --made',
  same(M({ stamp: X + '-dirty\n' }), { commit: X, from: 'stamp-dirty' }) && M({ made: X, stamp: X + '-dirty' }).from === 'stamp-dirty');
ok('madeCommit: another dist with neither is unknown, not HEAD', same(M({}), { commit: null, from: 'unknown' }), M({}));
ok('madeCommit: a --made that is no sha, or a stamp that is none, is an error',
  [M({ made: 'main' }), M({ stamp: 'not a sha' }), M({ made: 'abc' })].every((r) => typeof r.error === 'string'));
ok('madeCommit: no git (own dist, HEAD unreadable) is the old null', same(M({ ownDist: true, head: null }), { commit: null, from: 'head' }));
// (rvC's row: a result from a dist stamped at X is made at X, in made, raised[].made and setup[].made, whatever the checkout's HEAD)
const stamped = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-ratchet-dist-'));
fs.writeFileSync(path.join(stamped, 'BUILD_COMMIT'), X + '\n');
const fromDist = G.commitOf({ dist: stamped, url: null, made: null, head: HEAD });
ok('commitOf: a dist with a BUILD_COMMIT stamp is read from the file', fromDist.commit === X && fromDist.from === 'stamp', fromDist);
ok('commitOf: a dist with no stamp, and no --made, is unknown', G.commitOf({ dist: os.tmpdir(), url: null, made: null, head: HEAD }).from === 'unknown');
ok('commitOf: --url with no --made is unknown too', G.commitOf({ dist: null, url: 'http://x/', made: null, head: HEAD }).from === 'unknown');
const own = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-ratchet-root-'));
const ownOf = (o) => G.commitOf(Object.assign({ dist: null, url: null, made: null, head: HEAD, root: own }, o));
ok('commitOf: neither --dist nor --url is the checkout\'s own dist/: with no stamp there, HEAD (from: head)',
  same(ownOf({}), { commit: HEAD, from: 'head' }), ownOf({}));
fs.mkdirSync(path.join(own, 'dist'));
fs.writeFileSync(path.join(own, 'dist', 'BUILD_COMMIT'), Y + '\n');
ok('commitOf: the checkout\'s own dist/ reads its stamp, whatever HEAD is now', same(ownOf({}), { commit: Y, from: 'stamp' }), ownOf({}));
fs.writeFileSync(path.join(own, 'dist', 'BUILD_COMMIT'), X + '-dirty\n');
ok('commitOf: and a dirty stamp there is stamp-dirty', same(ownOf({}), { commit: X, from: 'stamp-dirty' }), ownOf({}));
ok('commitOf: --made against the stamp of the own dist/ that disagrees is an error', typeof ownOf({ made: Y }).error === 'string');
const header = G.resultOf(R, { commit: X, from: 'stamp' });
ok('the result carries the commit it is made at, and where it came from', header.commit === X && header.commitFrom === 'stamp', header);
const ro = G.runOptions(['run', '--dist', 'd', '--made', Y, '--scenes', 'pull,poly']);
ok('run reads --made, --dist and --scenes', ro.made === Y && ro.dist === 'd' && same(ro.scenes, ['pull', 'poly']) && ro.url === null, ro);
ok('run without --made: null', G.runOptions(['run']).made === null);
const bare = G.runOptions(['run', '--dist', 'd', '--made']);
ok('run with --made and no value after it: an error before the browser, as for a bad sha',
  bare.made === '' && typeof G.commitOf({ dist: null, url: null, made: bare.made, head: HEAD }).error === 'string', bare);
const from = { commit: fromDist.commit, commitFrom: fromDist.from };
const made = G.apply(base, res({ pull: pull(), poly }, from), {});
ok('a result measured on a stamped dist is made at the stamp, not at the checkout (made)', made.next.renderers[R].made === X, made.next.renderers[R].made);
const rise = G.apply(base, res({ pull: pull({ draws: 11 }), poly }, from), { raise: ['pull draws'], why: 'because' });
ok('and in raised[].made', rise.next.renderers[R].raised[0].made === X, rise.next.renderers[R].raised);
const reset = G.apply(base, res({ pull: pull(), poly }, Object.assign({ clock: G.CLOCK * 2 }, from)), { init: true, why: 'a new clock' });
ok('and in setup[].made', reset.next.renderers[R].setup[0].made === X && reset.next.renderers[R].made === X, reset.next.renderers[R]);
const refused = (o) => G.apply(base, res({ pull: pull(), poly }, o), {});
const unk = refused({ commit: null, commitFrom: 'unknown' });
ok('update refuses a result whose commit is unknown, and says to pass --made',
  unk.refuse.some((m) => /--made/.test(m)) && unk.next.renderers[R] === base.renderers[R], unk.refuse);
const noStamp = refused({ commit: HEAD, commitFrom: 'head' });
ok('update refuses a commit taken from HEAD (a dist with no stamp: rebuild it)',
  noStamp.refuse.some((m) => /BUILD_COMMIT|build\.py/.test(m)) && noStamp.next.renderers[R] === base.renderers[R], noStamp.refuse);
const dirty = refused({ commit: X, commitFrom: 'stamp-dirty' });
ok('update refuses a dirty stamp (a measurement of uncommitted code is made at no commit)',
  dirty.refuse.some((m) => /dirty/.test(m)) && dirty.next.renderers[R] === base.renderers[R], dirty.refuse);
ok('update accepts a clean stamp and a --made',
  !refused({ commit: X, commitFrom: 'stamp' }).refuse.length && !refused({ commit: Y, commitFrom: 'flag' }).refuse.length);
ok('update refuses a null commit whatever commitFrom says',
  ['head', 'stamp', 'flag', undefined].every((f) => refused({ commit: null, commitFrom: f }).refuse.length > 0));
const old = G.apply(base, res({ pull: pull(), poly }), {});
ok('a result from before the field (no commitFrom) is made at its commit as it was', old.next.renderers[R].made === 'c');

console.log(`t_glide_ratchet: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
