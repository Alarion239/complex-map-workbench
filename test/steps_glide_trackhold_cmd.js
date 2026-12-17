// A scrub held while its glide's pole tracks are made shows the plane before the thread while the frame's key would
// miss a point (#3428). On a page just opened, the thread jumps to plane 2 and is held at X on the next frame, before
// plane 3's pole tracks are made: the frame waits for them (svLinkHold, __cmwSteps().hold 3). At x1/4 the key the frame
// would draw with lacks the pole at 0.414i, which the tracks made so far have (the frame's seed search leaves it out:
// __cmwSteps({ seedDrop }), so the key misses it whatever the search finds), and the frame at X keyed so is another
// picture, most of the pane apart from the right one: svDrawPlane draws plane 2's frame instead, as it does for a glide
// or a play that waits. At x1 the key has both points, and the scrub follows the thread on the tracks made so far, each
// step of them drawn (the idle job asks for a frame of the held scrub at each step it makes). The left pane is read
// after every frame from the jump on, until the hold has ended and AFTER frames more are read; the whole key's points:
// those of the last frame read.
// Per scale (srcView s 22.5, x1/4, and s 90, x1, twice: as it comes, and with plane 3's seed search held until the
// tracks' first step is made in a frame, so that frame's paths are keyed without X's seed):
// - the scrub waits for the tracks: some frame is read with hold 3;
// - every frame read while the scrub waits whose key lacks a point of the whole key is plane 2's frame at rest (at most
//   HELD_SHARE of the pixels more than TOL levels apart in a channel); at x1/4 there are such frames;
// - the first frame drawn at the thread's place (its glide record at plane 3's u) has every point of the whole key;
// - x1: the scrub follows the thread: no frame read while it waits keyed at X with a step of the tracks made is plane
//   2's frame at rest, and none misses a point of the tracks' ('point'). One with no step made knows no pole yet, and
//   one past the tracks made whose seed step's search at X was not done as its paths found it would be keyed with the
//   tracks' last poles, not X's (svKeyShort's 'none' and 'seed', __cmwSteps().keyShort, whose record of each 'seed'
//   frame is checked: its tracks behind X, the seed not done): each of those waits, plane 2's frame. Every frame with a
//   step made is one of the two. From the first frame at the thread's place on, no frame
//   steps more than STEP_MAX pixels from the one before (the tracks' own steps);
// - x1: so does it while the tracks made lag the thread (their next step not past X's): there are such frames keyed at
//   X, and none of them is plane 2's frame at rest;
// - x1, the seed held: the frame that makes the first step waits for X's seed ('seed', plane 2's frame), and no frame
//   from the first at the thread's place on steps more than STEP_MAX (a frame keyed at X with the paths of the tracks'
//   first step, t 0's poles, would be another picture, the next frame snapping to the right one);
// - the wait ends with no further input: within WAIT_MS, one of the AFTER frames read after the hold is drawn at the
//   thread's place, its glide record at plane 3's u and plane 3's key there with every point of the whole key;
// - the pane goes from the last held frame to the frame at X in one step: each of the frames read after the hold is
//   one of the two (the frame at X once every track is made: the frame read when the page has settled with the thread
//   still held), and the last of them is the frame at X.
// - the cue: from the second frame read with hold 3 on, the LED is busy and says POLES_TIP and #plotL is aria-busy, and
//   where the wait lasts past HAIR_MS the hairline shows on a frame read past it; the last frame read after the wait has
//   none of them;
// - the cue follows the surface: a switch to the Sphere or the Landscape mid-wait (neither waits for tracks) clears it
//   from the second frame after the switch; on the Stack, whose floor waits as the plane does, it is gone after the wait;
// Those scales jump once plane 3's programs have linked (the thread taken to X until no link is pending, then plane 3's
// tracks dropped back on plane 2): where links do not run in the background each waits for a fence after it (#3630), and
// the rows above are about the tracks' wait. On the real path, x1/4 jumped
// to at once with links still pending (control: such frames are read), every frame read at X whose key lacks a point,
// held or not, is plane 2's exact picture at rest: neither the carried meshes nor the inverse pass draw X from an
// incomplete key while the links land (svPassStandIn, svHoldPass). The held frames are kept one a run of frames within
// HELD_SHARE of each other (at most KEEP runs), so a wait of any length is read in full.
// Control, x1/4: a glide played to plane 3 on the frame after the jump (the glide's clock fixed) waits for the tracks
// before it starts, so each of its frames is keyed with both points.
// The chain [Joukowski, Cayley, z^5 - 2z + 1], colour from z, Everywhere, the Plane, no shapes (the frames hold the
// colour alone), at a desk's 1200 x 800. info: per scale, the wait (frames and ms, from the first held frame to the
// first frame at X) and the pixels of that step (move: the last held frame against the frame at X).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const STEPS = [{ type: 'joukowski', params: {}, on: true }, K.MOB, { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true }];
// a pixel apart: its largest channel more than TOL levels from the other frame's; a frame is another's with at most HELD_SHARE of them
const TOL = 32, HELD_SHARE = 0.005;
// the largest step between two frames a scrub that follows the thread may make while the tracks are made: it fails a
// whole-pane swap (99 %) and allows the tracks' own steps (8 px at x1 here)
const STEP_MAX = 0.02;
// the LED's words while the view waits for a glide's pole tracks, and when the hairline shows by (its 300 ms, and a frame)
const POLES_TIP = 'Finding the poles for this glide…', HAIR_MS = 400;
// a frame's pole search budget (ms; __cmwSteps({ poleFrameMs })), small so the wait lasts past HAIR_MS on a fast machine too
const POLE_MS = 0.5;
// the surfaces the cue row switches to mid-wait
const SWITCH = ['sphere', 'land', 'stack'];
// the thread's place, the frames read after the hold, the longest wait (ms), the held frames kept, and the glide's ms a frame
const X = 2.741, AFTER = 6, WAIT_MS = 20000, KEEP = 120, CLOCK = 1000 / 60;
// (short: the frame's seed search leaves out the pole at 0.414i; drop: where and how far, as __cmwSteps({ seedDrop })
// takes it)
// hold: plane 3's seed search held until a frame's own slice has made n of its tracks' steps, then ended in one call
// (__cmwSteps({ seedHold: [3, n] })): that frame's paths are keyed without X's seed
// live: the jump at once, while the fresh page's links are still under their fences (where links do not run in the
// background); the others wait for them first (no link pending, GLR.linkPending, GLR.pendingLinks)
const SCALES = [{ tag: 'x1/4', s: 22.5, short: true, drop: [0, 0.414, 0.05], hold: null }, { tag: 'x1', s: 90, short: false, drop: null, hold: null },
  { tag: 'x1 seed held', s: 90, short: false, drop: null, hold: [3, 1] }, { tag: 'x1/4, links pending', s: 22.5, short: true, drop: [0, 0.414, 0.05], hold: null, live: true }];
const LINKS_DONE = '!(GLR.linkPending && GLR.linkPending()) && !(GLR.pendingLinks > 0)';
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
const HELD = `__cmwSteps().ready.ready && !__cmwSteps().hold && Math.abs(__cmwSteps().x - ${X}) < 1e-9`;
// (the page's reader, window.__th: after each frame the pane's pixels, how many are apart from the frame before, and the
// frame's hold, place, glide record and plane 3's key at the record's u (X when there is none); the frames read with a
// hold kept, at most KEEP, and the AFTER + 1 after it. go: on the frame after the reader starts, the thread held at X
// ('scrub') or a glide played to plane 3 ('play'))
const reader = (goExpr) => `(() => {
  const raf = window.__rafOrig || requestAnimationFrame.bind(window), c = document.getElementById('canvasL');
  const R = window.__th = { fr: [], held: [], post: [], prev: null, seen: false, done: false, t0: performance.now(), g0: __cmwSteps().glide };
  const apart = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) n++; return n; };
  // (read after the frame's callbacks, the app's draw among them, so the pixels and the tracks read are the same
  // frame's)
  const tick = () => { if (R.done) return; raf(tick); setTimeout(read, 0); };
  const read = () => {
    if (R.done) return;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, s = __cmwSteps(), g = s.glide === R.g0 ? null : s.glide, at = g && g.b === 3 && g.u != null ? g.u : ${X} - 2;
    const k = __cmwSvKey(3, at);
    const f = { stand: !!(g && g.stand), lp: (!!GLR.linkPending && GLR.linkPending()) || GLR.pendingLinks > 0, t: Math.round(performance.now() - R.t0), x: s.x, hold: s.hold, b: g ? g.b : null, u: g ? g.u : null, moving: s.moving, sing: k.sing.length, rs: k.rs, tracks: k.tracks ? k.tracks.k : null, why: s.keyShort ? s.keyShort.why : null, kk: s.keyShort ? s.keyShort.k : null, seeded: s.keyShort ? s.keyShort.seeded : null, led: (document.getElementById('leftLed') || {}).className || null, tip: document.getElementById('leftLed') ? document.getElementById('leftLed').getAttribute('data-tip') : null, hair: !document.getElementById('hairL').hidden, busy: document.getElementById('plotL').getAttribute('aria-busy') === 'true', n: R.prev ? apart(d, R.prev) : null };
    R.fr.push(f);
    // (the held frames: one kept a run of frames each within HELD_SHARE of the one kept before it, at most KEEP kept, so a
    // long wait is read in full)
    if (f.hold || (window.__thLive && Math.abs(f.x - ${X}) < 1e-9 && f.sing < 2)) {
      const k = R.held[R.held.length - 1], near = k && apart(d, k.d) <= ${HELD_SHARE} * c.width * c.height;
      if (near) k.n.push(R.fr.length - 1);
      else if (R.held.length < ${KEEP}) R.held.push({ i: R.fr.length - 1, d, n: [R.fr.length - 1] });
    }
    if (f.hold) R.seen = true;
    else if (R.seen) R.post.push({ i: R.fr.length - 1, d });
    R.prev = d;
    if (R.fr.length === 2) ${goExpr};
    if (R.post.length > ${AFTER} || performance.now() - R.t0 > ${WAIT_MS}) R.done = true;
  };
  window.__thApart = apart;
  raf(tick);
  return 1;
})()`;
// a fresh page on the chain at srcView scale s: open, not yet ready (plane 3's tracks not made), the colour from z, Everywhere, the Plane,
// a frame's pole search POLE_MS
const open = async (s) => {
  await K.openChain({ ns: 'svth' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane', poleFrameMs: ${POLE_MS} }); 1`);
};
for (const sc of SCALES) {
  await open(sc.s);
  await ev(`__cmwSteps({ seedDrop: ${JSON.stringify(sc.drop)}, seedHold: ${JSON.stringify(sc.hold)} }); window.__thLive = ${!!sc.live}; 1`);
  // ((3), the scales off the real path: plane 3's programs linked first, the thread taken to X until no link is pending,
  // then plane 3's tracks dropped (__cmwSteps({ dropTracks })) with the thread back on plane 2, so the jump below finds
  // the programs linked and the tracks not made, as a fresh page did where links were read at once)
  if (!sc.live) {
    await ev(`__cmwSteps({ x: ${X} }); 1`);
    await settled({ max: 120000, panes: false, until: LINKS_DONE });
    await ev('__cmwSteps({ go: 2, now: true, dropTracks: true }); 1');
  }
  await ev(reader(`__cmwSteps({ x: ${X} })`));
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: WAIT_MS + 30000, panes: false, until: 'window.__th.done' });
  const fr = await ev('__th.fr');
  // (the frame at X once every track is made: the page settled with the thread still held)
  await settled({ max: 120000, until: HELD });
  await ev(`(() => { const c = document.getElementById('canvasL'); window.__thX = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return 1; })()`);
  // (plane 2's frame at rest)
  await ev('__cmwSteps({ go: 2, now: true }); 1');
  await settled({ max: 120000, until: READY });
  const cmp = await ev(`(() => { const c = document.getElementById('canvasL'), P = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, N = c.width * c.height, A = __thApart;
    const last = __th.held.length ? __th.held[__th.held.length - 1].d : null;
    return { N, held: __th.held.flatMap((h) => { const a = A(h.d, P); return h.n.map((i) => ({ i, apart: a })); }), post: __th.post.map((h) => ({ i: h.i, held: last ? A(h.d, last) : null, atX: A(h.d, __thX) })),
      move: last ? A(last, __thX) : null }; })()`);
  const held = fr.filter((f) => f.hold), first = fr.findIndex((f) => f.hold), most = HELD_SHARE * cmp.N, whole = fr[fr.length - 1].sing;
  const apart = new Map(cmp.held.map((h) => [h.i, h.apart])), short = held.filter((f) => f.sing < whole), post = cmp.post.map((p) => Object.assign({}, fr[p.i], p));
  const at = (f) => f.b === 3 && Math.abs(f.u - (X - 2)) < 1e-9 && !f.stand, there = fr.findIndex((f, i) => i >= 2 && at(f));
  const atX = post.find((p) => p.atX <= most), drawn = post.find((p) => p.hold === 0 && Math.abs(p.x - X) < 1e-9 && at(p));
  const steps = there < 0 ? [] : fr.slice(there + 1).map((f) => f.n), offShort = fr.map((f, i) => Object.assign({ i, apart: apart.get(i) }, f)).filter((f) => f.hold && f.sing < whole && !(f.apart <= most));
  info[sc.tag] = { frames: fr.length, held: held.length, short: short.length, whole, wait: atX && first >= 0 ? { frames: atX.i - first, ms: atX.t - fr[first].t } : null, move: cmp.move,
    rs: fr[fr.length - 1].rs, first: there < 0 ? null : { i: there, sing: fr[there].sing, hold: fr[there].hold }, offShort: offShort.slice(0, 5).map((f) => [f.i, f.sing, f.apart]), stepMax: Math.max(0, ...steps),
    post: post.map((p) => [p.hold, p.b, p.u, p.sing, p.held, p.atX]), tracks: held.map((f) => f.tracks).filter((v, i, a) => a.indexOf(v) === i) };
  if (sc.live) {
    // (the real path: from the jump on, every frame read at X whose key lacks a point of the whole key, held or not, is plane
    // 2's exact picture at rest; a frame keyed so at X would be another picture, #3428's)
    const shortX = fr.map((f, i) => Object.assign({ i, apart: apart.get(i) }, f)).filter((f) => Math.abs(f.x - X) < 1e-9 && f.sing < whole);
    info[sc.tag].shortX = { n: shortX.length, lp: shortX.filter((f) => f.lp).length, off: shortX.filter((f) => !(f.apart <= most)).slice(0, 5).map((f) => [f.i, f.t, f.hold, f.sing, f.apart]) };
    ok(`${sc.tag}: control: frames are read at ${X} with a link still pending and a key that lacks a point`, whole === 2 && shortX.some((f) => f.lp), info[sc.tag].shortX);
    ok(`${sc.tag}: from the jump on, every frame read at ${X} whose key lacks a point of the whole key is plane 2's exact picture at rest (at most ${HELD_SHARE * 100} % of the pixels more than ${TOL} apart)`, shortX.length > 0 && shortX.every((f) => f.apart <= most), info[sc.tag].shortX);
    continue;
  }
  ok(`${sc.tag}: the scrub held at ${X} on a fresh page waits for plane 3's pole tracks (a frame read with hold 3)`, held.length > 0 && held.every((f) => f.hold === 3), info[sc.tag]);
  ok(`${sc.tag}: every frame read while the scrub waits whose key lacks a point of the whole key is plane 2's frame at rest (at most ${HELD_SHARE * 100} % of the pixels more than ${TOL} apart)${sc.short ? '; there are such frames' : ''}`, held.length > 0 && whole === 2 && offShort.length === 0 && (!sc.short || short.length > 0), info[sc.tag]);
  ok(`${sc.tag}: the first frame drawn at the thread's place has every point of the whole key`, there >= 0 && fr[there].sing === whole, info[sc.tag]);
  if (!sc.short) {
    // (a frame with no step of the tracks made knows no pole yet, and waits; so does one past the tracks made whose seed
    // step's search at X was not done as its paths found it: svKeyShort's 'none' and 'seed', __cmwSteps().keyShort at its
    // draw. The others with a step made are keyed at X: none at x1 misses a point, 'point', so none is left out of both)
    const made = cmp.held.filter((h) => fr[h.i].tracks > 0), keyed = made.filter((h) => fr[h.i].why === false), seedWait = made.filter((h) => ['none', 'seed'].includes(fr[h.i].why));
    // (each 'seed' frame's own record: its tracks' steps made behind X, (k - 1) / 64 < X - 2, and X's seed step not done)
    const seedOff = made.filter((h) => fr[h.i].why === 'seed' && !(fr[h.i].kk >= 1 && (fr[h.i].kk - 1) / 64 < X - 2 && fr[h.i].seeded === false));
    const lag = keyed.filter((h) => fr[h.i].tracks <= (X - 2) * 64);
    info[sc.tag].why = made.map((h) => [h.i, fr[h.i].tracks, fr[h.i].why, h.apart, fr[h.i].kk, fr[h.i].seeded]);
    ok(`${sc.tag}: the scrub follows the thread while the tracks made lag it: there are such frames (keyed at X), none of them plane 2's frame at rest`, lag.length > 0 && lag.every((h) => h.apart > most), { lag: lag.map((h) => [h.i, fr[h.i].tracks, h.apart]) });
    ok(`${sc.tag}: the scrub follows the thread while the tracks are made: no frame read while it waits keyed at X with a step of the tracks made is plane 2's frame at rest, none misses a point, each held for X's seed step is (its tracks behind X and the seed not done as its paths found it), and from the first frame at the thread's place on none steps more than ${STEP_MAX * 100} % of the pixels`,
      keyed.length > 0 && keyed.length + seedWait.length === made.length && seedOff.length === 0 && keyed.every((h) => h.apart > most) && seedWait.every((h) => h.apart <= most) && there >= 0 && steps.every((n) => n <= STEP_MAX * cmp.N), info[sc.tag]);
    if (sc.hold) {
      const seeded = made.filter((h) => fr[h.i].why === 'seed');
      ok(`${sc.tag}: the frame that makes the tracks' first step while X's seed search is held waits for it ('seed'), plane 2's frame, and from the first frame at the thread's place on none steps more than ${STEP_MAX * 100} % of the pixels`,
        seeded.length > 0 && seeded.every((h) => h.apart <= most) && there >= 0 && steps.every((n) => n <= STEP_MAX * cmp.N), { seeded: seeded.map((h) => [h.i, fr[h.i].tracks, h.apart]), stepMax: info[sc.tag].stepMax, first: info[sc.tag].first });
    }
  }
  const cueOff = held.slice(1).filter((f) => !(f.led && f.led.split(' ').includes('busy') && f.tip === POLES_TIP && f.busy)), late = held.filter((f) => f.t - fr[first].t >= HAIR_MS), end = fr[fr.length - 1];
  info[sc.tag].cue = { off: cueOff.slice(0, 3).map((f) => [f.led, f.tip, f.busy]), late: late.length, hair: late.some((f) => f.hair), end: [end.led, end.tip, end.hair, end.busy] };
  ok(`${sc.tag}: while the scrub waits for the tracks the LED is busy and says "${POLES_TIP}", the plot is aria-busy and the hairline shows past ${HAIR_MS} ms; after the wait none of them is left`,
    held.length > 1 && cueOff.length === 0 && (!late.length || late.some((f) => f.hair)) && !end.hair && !end.busy && end.tip !== POLES_TIP, info[sc.tag].cue);
  ok(`${sc.tag}: the wait ends with no further input: a frame after it is drawn at the thread's place, at plane 3's u, keyed with every point of the whole key`, post.length > AFTER && !!drawn && drawn.sing === whole, info[sc.tag]);
  ok(`${sc.tag}: after the wait the pane goes from the last held frame to the frame at ${X} in one step (each frame after it one of the two, the last the frame at ${X}; at most ${HELD_SHARE * 100} % of the pixels more than ${TOL} apart)`, post.length > 0 && post.every((p) => p.atX <= most || (p.held != null && p.held <= most)) && post[post.length - 1].atX <= most, info[sc.tag]);
}
// (the cue follows the surface: the scrub held at X at x1/4 and, once a frame read shows the cue, the surface switched to
// SWITCH's. On the Sphere and the Landscape the frame waits for no tracks: from the second frame read after the switch on,
// none shows the LED's poles tip, aria-busy or the hairline. On the Stack the floor is the plane's frame and waits as it
// does: the last frame read, after the wait, shows none of them)
for (const surf of SWITCH) {
  await open(22.5);
  // ((3): the surface's programs and plane 3's linked first, then plane 3's tracks dropped back on plane 2 on the Plane)
  await ev(`__cmwSteps({ surf: '${surf}' }); window.__thLive = false; 1`);
  await settled({ max: 120000, panes: false, until: LINKS_DONE });
  await ev(`__cmwSteps({ surf: 'plane' }); __cmwSteps({ x: ${X} }); 1`);
  await settled({ max: 120000, panes: false, until: LINKS_DONE });
  await ev('__cmwSteps({ go: 2, now: true, dropTracks: true }); 1');
  await ev(reader(`__cmwSteps({ x: ${X} })`));
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  const cued = await settled({ max: WAIT_MS, panes: false, until: `window.__th.fr.some((f) => f.hold && f.tip === ${JSON.stringify(POLES_TIP)} && f.busy)` });
  const at = await ev(`(__cmwSteps({ surf: '${surf}' }), __th.fr.length)`);
  await settled({ max: WAIT_MS + 30000, panes: false, until: 'window.__th.done' });
  const fr = await ev('__th.fr'), after = fr.slice(at + 1), end = fr[fr.length - 1];
  const cue = (f) => f.tip === POLES_TIP || f.busy || f.hair;
  info['switch ' + surf] = { cued: cued.ok, at, frames: fr.length, after: after.map((f) => [f.hold, f.tip === POLES_TIP, f.busy, f.hair]).slice(0, 8), end: [end.hold, end.tip, end.busy, end.hair] };
  ok(surf === 'stack' ? 'x1/4: a switch to the Stack mid-wait: the floor waits as the plane does, and after the wait no frame shows the cue'
    : `x1/4: a switch to the ${surf === 'sphere' ? 'Sphere' : 'Landscape'} mid-wait clears the cue: from the second frame after the switch, no LED poles tip, aria-busy or hairline`,
  cued.ok && after.length > 1 && (surf === 'stack' ? !cue(end) && end.hold === 0 : after.slice(1).every((f) => !cue(f))), info['switch ' + surf]);
}
// (control: a played glide waits for the tracks before it starts)
await open(22.5);
await ev(reader(`__cmwSteps({ clock: ${CLOCK}, go: 3 })`));
await ev(`__cmwSteps({ go: 2, now: true }); 1`);
await settled({ max: 300000, panes: false, until: 'window.__th.fr.length > 2 && !__cmwSteps().moving && Math.abs(__cmwSteps().x - 3) < 1e-9' });
await ev('(__th.done = true, __cmwSteps({ clock: 0 }), 1)');
const pf = (await ev('__th.fr')).filter((f) => f.b === 3 && f.u != null && f.u > 0 && f.u < 1);
info.play = { frames: pf.length, short: pf.filter((f) => f.sing !== 2).slice(0, 5) };
ok('x1/4: a glide played on the frame after the jump keys each of its frames with both of plane 3\'s points', pf.length > 10 && info.play.short.length === 0, info.play);
return { pass: fails.length === 0, fails, info };
