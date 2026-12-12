// A played glide's target plane on the Landscape is warm on arrival (#3483): while a Play glides, the frame at rest on
// the plane it goes to is built ahead between the play's frames (svLandAheadFrame, GLR.landAhead: its heights, normals and
// levels, one GPU pass a slot), so the frame that arrives builds no surface of its own, where the frames' slack allows
// it (the guard, svLandAheadVerdict). The ratchet's land scene (the perf suite's `default`, the Landscape, Everywhere),
// Play 0 -> 2, the jobs on. Each play is read frame by frame (the WebGL draws between two of the page's animation frames,
// those made inside GLR.landAhead counted apart), with the target built ahead and without (GLR.landAhead replaced by a
// no-op on the same page, the control).
// The mechanism, the guard set aside (__cmwSteps({ landAhead: { force: true } })), on the glide's fixed clock (CLOCK ms a
// frame):
// - control: without, the arrival frame (the first on plane 2 that draws) makes surface-build passes (a non-instanced
//   draw of BUILD_MIN points or more: the heights', the normals', the lattice's), as the page did before;
// - with: the target's record is whole before the play arrives, and the arrival frame makes no surface-build pass;
// - with: the glide's frames, the passes built ahead taken out, make the control's draws and vertices exactly (building
//   ahead adds nothing to a glide frame), and every pass built ahead is made outside an animation frame;
// - the record is gone once the play has arrived (taken), and once a play stopped half way has drawn a frame at rest
//   (dropped);
// - a play too fast for the record to be whole (FAST ms a frame): the arrival frame is the control's, pixel for pixel
//   (a record not whole is never drawn: the frame builds its own).
// The guard, on the wall clock (GUARD_PLAYS plays, then as many of the control's):
// - a pass is made only as one of at most two probes, or where its cost (at most SV_LAND_AHEAD_OVER ms) fits: where the
//   verdict stopped the building ahead, at most two passes were made in the session, no frame but those probes' follows
//   one, and the arrivals are cold as the control's; where it did not, the arrivals are warm. info: the verdict, the warm
//   share, and the glide frames' p95 and max with the probes' frames left out, against the control's;
// - a resize and a restored GL context each forget the verdict: the next play learns one of its own (its key the new
//   pane size, or the new context's).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
// the glide's ms a frame (the glide ratchet's), and a play's that leaves the record no time to be whole
const CLOCK = 50, FAST = 2000;
// a surface-build pass: a non-instanced draw of at least the grid's points (256 x 256, the default mesh)
const BUILD_MIN = 256 * 256;
const LOAD_MAX_MS = 60000, READY_MAX_MS = 180000, PLAY_MAX_MS = 300000;
// the guarded plays, and the most probe passes the guard may make in a session
const GUARD_PLAYS = 3, PROBES = 2;
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
await view(1440, 900, false, false);
const ns = 'landahead' + Date.now();
await seed(ns, sceneState('default'));
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ surf: 'land', scope: 'all', go: 0, now: true, loop: false, ahead: { cost: 1 }, half: false, landAhead: { force: true, reset: true } }), 1");
await settled({ max: READY_MAX_MS, until: READY });
// (the page's reader, window.__la: each animation frame's draws, vertices and surface-build passes, those made inside
// GLR.landAhead apart, the place and the play, the ahead record's state, and the left pane's pixels on the first frame on
// plane 2; GLR.landAhead's calls made inside an animation frame counted; __la.mode(on) puts GLR.landAhead or a no-op)
await ev(`(() => {
  const G = WebGL2RenderingContext.prototype, R = window.__la = { on: false, inAhead: false, inRaf: false, cur: null, fr: [], inFrame: 0, f: GLR.landAhead };
  const blank = () => ({ draws: 0, verts: 0, builds: 0, aDraws: 0, aVerts: 0 });
  const count = (n, inst) => { if (!R.on) return; const c = R.cur; if (R.inAhead) { c.aDraws++; c.aVerts += n * inst; return; } c.draws++; c.verts += n * inst; if (inst === 1 && n >= ${BUILD_MIN}) c.builds++; };
  const wrap = (k, f) => { const o = G[k]; G[k] = function () { count(...f(arguments)); return o.apply(this, arguments); }; };
  wrap('drawArrays', (a) => [a[2], 1]); wrap('drawElements', (a) => [a[1], 1]); wrap('drawArraysInstanced', (a) => [a[2], a[3]]); wrap('drawElementsInstanced', (a) => [a[1], a[4]]);
  const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const own = window.requestAnimationFrame;
  window.requestAnimationFrame = (cb) => own((t) => { R.inRaf = true; try { cb(t); } finally { R.inRaf = false; } });
  R.mode = (on) => { GLR.landAhead = on ? (st) => { if (R.inRaf) R.inFrame++; R.inAhead = true; try { return R.f(st); } finally { R.inAhead = false; } } : () => null; return 1; };
  const tick = () => {
    if (!R.on) return;
    const s = __cmwSteps(), c = R.cur;
    const now = performance.now(); Object.assign(c, { x: s.x, play: !!s.play, ah: GLR.landAheadState ? GLR.landAheadState() : null, dt: R.t ? now - R.t : null }); R.t = now;
    if (c.draws && Math.abs(s.x - 2) < 1e-9 && !R.px) { const cv = document.getElementById('canvasL'); R.px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; }
    R.fr.push(c); R.cur = blank(); raf(tick);
  };
  R.start = () => { R.fr = []; R.px = null; R.inFrame = 0; R.t = 0; R.cur = blank(); R.on = true; raf(tick); return 1; };
  R.stop = () => { R.on = false; return R.fr; };
  return 1;
})()`);
// a play 0 -> 2 at clock ms a frame, with the target built ahead or not -> its frames, the arrival's index and pixels kept as __la.keep[tag]
const play = async (tag, on, clock) => {
  await ev(`(__la.mode(${on}), __cmwSteps({ clock: 0, go: 0, now: true }), 1)`);
  await settled({ max: READY_MAX_MS, until: READY });
  await ev(`(__la.start(), __cmwSteps({ clock: ${clock}, play: true }), 1)`);
  await settled({ max: PLAY_MAX_MS, panes: false, until: '(() => { const s = __cmwSteps(); return !s.play && !s.moving && Math.abs(s.x - 2) < 1e-9; })()' });
  await settled({ max: READY_MAX_MS, until: READY });
  const fr = await ev('(__la.stop(), __cmwSteps({ clock: 0 }), (window.__la.keep || (__la.keep = {}))[' + JSON.stringify(tag) + '] = __la.px, __la.fr)');
  const k = fr.findIndex((f) => f.draws && Math.abs(f.x - 2) < 1e-9), glide = fr.slice(0, k < 0 ? fr.length : k).filter((f) => f.play && (f.draws || f.aDraws));
  const sum = (key) => glide.reduce((a, f) => a + f[key], 0);
  return { k, fr, arrival: k < 0 ? null : fr[k], before: k > 0 ? fr[k - 1].ah : null, glide: { n: glide.length, draws: sum('draws'), verts: sum('verts'), aDraws: sum('aDraws'), aVerts: sum('aVerts') }, inFrame: await ev('__la.inFrame'), after: await ev('GLR.landAheadState ? GLR.landAheadState() : null') };
};
const off = await play('off', false, CLOCK), on = await play('on', true, CLOCK);
info.off = Object.assign({}, off, { fr: undefined, arrival: off.arrival && [off.arrival.draws, off.arrival.verts, off.arrival.builds] });
info.on = Object.assign({}, on, { fr: undefined, arrival: on.arrival && [on.arrival.draws, on.arrival.verts, on.arrival.builds] });
ok('control: without the target built ahead the arrival frame builds its surface (surface-build passes > 0)', !!off.arrival && off.arrival.builds > 0, info.off);
ok('with it, the record is whole before the arrival, and the arrival frame makes no surface-build pass', !!on.arrival && !!on.before && on.before.done && on.arrival.builds === 0, info.on);
ok("with it, the glide's frames, the passes built ahead taken out, make the control's draws and vertices exactly", on.glide.n === off.glide.n && on.glide.draws === off.glide.draws && on.glide.verts === off.glide.verts && on.glide.aDraws > 0, { on: on.glide, off: off.glide });
ok('every pass built ahead is made outside an animation frame', on.inFrame === 0 && on.glide.aDraws > 0, { inFrame: on.inFrame, aDraws: on.glide.aDraws });
ok('the record is gone once the play has arrived (taken)', on.after === null, on.after);
// (a play stopped half way: once a frame at rest is drawn with no play, the record is dropped)
await ev('(__la.mode(true), __cmwSteps({ clock: 0, go: 0, now: true }), 1)');
await settled({ max: READY_MAX_MS, until: READY });
await ev(`(__cmwSteps({ clock: ${CLOCK}, play: true }), 1)`);
await settled({ max: PLAY_MAX_MS, panes: false, until: '(() => { const s = __cmwSteps(), a = GLR.landAheadState && GLR.landAheadState(); return !!a || (!s.play && !s.moving); })()' });
const mid = await ev('(() => { const a = GLR.landAheadState ? GLR.landAheadState() : null; __cmwSteps({ play: false }); return a; })()');
// (stopped between planes the thread is parked there, which READY does not wait out: the play gone, and the frames at
// rest it draws there)
const PAUSED = '!__cmwSteps().play';
await settled({ max: READY_MAX_MS, panes: false, until: PAUSED });
await ev('__cmwSteps({ bare: false }), 1');
await settled({ max: READY_MAX_MS, panes: false, until: PAUSED });
info.stopped = { mid, after: await ev('GLR.landAheadState ? GLR.landAheadState() : null'), x: await ev('__cmwSteps().x') };
ok('a play stopped half way drops the record once a frame at rest is drawn', !!mid && info.stopped.after === null && info.stopped.x < 2, info.stopped);
// (a play too fast for the record: the arrival frame builds its own, the control's picture)
const fastOff = await play('fastOff', false, FAST), fastOn = await play('fastOn', true, FAST);
const px = await ev(`(() => { const A = __la.keep.fastOff, B = __la.keep.fastOn; if (!A || !B || A.length !== B.length) return null; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 0) n++; return n; })()`);
info.fast = { off: fastOff.arrival && [fastOff.arrival.draws, fastOff.arrival.verts, fastOff.arrival.builds], on: fastOn.arrival && [fastOn.arrival.draws, fastOn.arrival.verts, fastOn.arrival.builds], before: fastOn.before, apart: px };
ok(`a play at ${FAST} ms a frame: the record is not whole at the arrival, and the arrival frame is the control's (its surface built in it, every pixel the same)`, !!fastOn.arrival && !(fastOn.before && fastOn.before.done) && fastOn.arrival.builds > 0 && px === 0, info.fast);
// (the guard: on the wall clock, the verdict learnt afresh)
const q = (a, p) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(p * (v.length - 1) + 0.5))] : null; };
const guarded = async (on, n) => {
  const out = [];
  for (let i = 0; i < n; i++) out.push(await play((on ? 'guard' : 'gctl') + i, on, 0));
  return out;
};
await ev('(__cmwSteps({ landAhead: { force: false, reset: true } }), 1)');
const G = await guarded(true, GUARD_PLAYS), C = await guarded(false, GUARD_PLAYS);
const verdict = await ev('__cmwSteps().landAhead.verdict');
// (a probe's frame: the frame after a pass, whose interval holds it)
const after = (fr) => fr.map((f, i) => (i > 0 && fr[i - 1].aDraws ? f : null)).filter(Boolean);
const passes = G.reduce((a, g) => a + g.fr.filter((f) => f.aDraws).length, 0);
const probeFrames = G.flatMap((g) => after(g.fr)), warm = G.filter((g) => g.arrival && g.arrival.builds === 0).length;
const ints = (gs, skip) => gs.flatMap((g) => g.fr.filter((f, i) => f.play && f.dt != null && !(skip && i > 0 && g.fr[i - 1].aDraws)).map((f) => f.dt));
const gi = ints(G, true), ci = ints(C, false);
info.guard = { verdict, passes, probeFrames: probeFrames.length, warm: `${warm} of ${G.length}`, arrivals: G.map((g) => g.arrival && [g.arrival.draws, g.arrival.builds]), p95: [q(gi, 0.95), q(ci, 0.95)], max: [Math.max(...gi), Math.max(...ci)] };
ok(`the guard: where its verdict stopped the building ahead, at most ${PROBES} passes in the session, no frame but theirs after one, and the arrivals the control's (cold); else every arrival warm`,
  !!verdict && (verdict.stopped ? passes <= PROBES && verdict.probes <= PROBES && G.every((g) => g.arrival && g.arrival.builds > 0) : warm === G.length), info.guard);
// (a resize forgets the verdict: the next play learns one for the new pane size)
const key0 = verdict && verdict.key;
await view(1200, 800, false, false);
await settled({ max: READY_MAX_MS, until: READY });
await play('resize', true, 0);
info.resize = { before: key0, after: await ev('__cmwSteps().landAhead.verdict') };
ok('a resize forgets the verdict: the next play learns one of its own (its key the new pane size)', !!info.resize.after && info.resize.after.key !== key0 && info.resize.after.probes <= PROBES, info.resize);
// (a restored GL context forgets it too)
const key1 = info.resize.after && info.resize.after.key;
await ev('(() => { const x = GLR.gl.getExtension("WEBGL_lose_context"); window.__lc = x; x.loseContext(); return 1; })()');
await settled({ max: 20000, panes: false });
await ev('(__lc.restoreContext(), 1)');
await settled({ max: READY_MAX_MS, until: READY });
await play('restore', true, 0);
info.restore = { before: key1, after: await ev('__cmwSteps().landAhead.verdict') };
ok('a restored GL context forgets the verdict: the next play learns one of its own (its key the new context)', !!info.restore.after && info.restore.after.key !== key1, info.restore);
return { pass: fails.length === 0, fails, info };
