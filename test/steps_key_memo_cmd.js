// One glide key per frame (#3451): the steps view's sheet key mid-glide (svSheetKeyAt) is read about five times a frame by the
// inverse paths (svInvPaths' singAt through invHomPath). A frame's first read runs the seed step's search to its end and the rest
// of its frame gets its key: a read that finds the pole tracks not whole would otherwise run a slice of their search of its own
// (about 2 ms on llvmpipe), and the reads of a frame would differ (0 points by the first, both poles by the fifth). The chain
// [Joukowski, Cayley, z^5 - 2z + 1] on plane 3, colour from z, Everywhere, the Plane, at a desk's 1200 x 800, s 22.5 (x1/4)
// and 90 (x1), on a cold page (the tracks not made):
// - in one frame (__cmwSvKeyReads) six reads of the key at t 0.25 of the glide into plane 3: the first has a point within rs / 4
//   of each pole of the tracks (it runs the seed step's search to its end); the second to sixth run no pole slice (the first read
//   changed the pole state, which the memo's entry took after it) and give the first read's key;
// - in one frame, the keys of three ids on different tracks ([plane 3, t 0.25] on plane 0's view and on plane 1's, and [plane 2,
//   t 0.25]) read in turn over three rounds: after the first round no read runs a pole slice (a slice of one id's tracks leaves
//   the other ids' entries valid);
// - a glide from plane 2 to plane 3 at a fixed clock, the tracks dropped before it: the tracks are whole before u 0.5 of the
//   glide into plane 3 (MAKE_BY_U);
// - with the tracks whole, the frames held at u 0.25, 0.5 and 0.75 are the same with the memo off as on (the key's points, period
//   and window; the left canvas's pixels, no further apart than the memo on is from itself held a second time, or than
//   HOLD_NOISE levels: a held frame's pixels differ by one or two levels in a few pixels from one hold to the next).
// Info: the search's time in the glide and in its worst frame, the frames of the glide to whole tracks.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const STEPS = [{ type: 'joukowski', params: {}, on: true }, K.MOB, { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true }];
const READS = 6, T = 0.25, SLICE_MS = 0.5;   // (a read that ran no slice adds under SLICE_MS to the search's time; a slice adds about 2)
const MAKE_BY_U = 0.5, CLOCK_MS = 20, WAIT_MS = 120000, HELD = [0.25, 0.5, 0.75];
const HOLD_NOISE = 2;   // (levels: a measured readback floor: a frame held twice jitters one or two levels from hold to hold in a few pixels, while a wrong key is a sheet swap far above it)
// (a thread let go between planes is moving for good: back on plane i)
const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: 60000, until: `!__cmwSteps().moving && __cmwSvX() === ${i}` }); };
const open = async (s) => {
  await K.openChain({ ns: 'keymemo' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane' }); 1`);
};
for (const sc of [{ tag: 'x1/4', s: 22.5 }, { tag: 'x1', s: 90 }]) {
  await open(sc.s);
  const rows = await ev(`__cmwSvKeyReads(3, ${T}, ${READS})`);
  // (the poles of the tracks at that step, after the reads: the search __cmwSvSeed makes drains the page's own)
  const ref = await ev(`__cmwSvSeed(3, 16)`, 300000);
  info[sc.tag] = { reads: rows.map((r) => [+r.syncMs.toFixed(2), r.key.length]) };
  ok(`${sc.tag}: the second to sixth reads of the key in one frame run no pole slice`, rows.slice(1).every((r) => r.syncMs < SLICE_MS), info[sc.tag].reads);
  ok(`${sc.tag}: the six reads of the key in one frame give the first read's key`, rows.every((r) => r.key === rows[0].key), rows.map((r) => r.key));
  ok(`${sc.tag}: the first read of the key in one frame has a point within rs / 4 of each pole of the tracks`, ref.tracks.length === 2 && ref.tracks.every((p) => rows[0].pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= ref.rs / 4)), [rows[0].pts, ref.tracks, ref.rs]);
  await open(sc.s);
  const ids = await ev(`__cmwSvKeyIds([[3, ${T}, 0], [3, ${T}, 1], [2, ${T}, 0]], 3)`);
  info[sc.tag].ids = ids.map((r) => `${r.r}:${r.id} ${r.syncMs.toFixed(1)}ms`);
  ok(`${sc.tag}: the keys of three ids on different tracks read in turn in one frame: no read after the first round runs a pole slice`, ids.filter((r) => r.r > 0).every((r) => r.syncMs < SLICE_MS), info[sc.tag].ids);
  // a glide from plane 2 to plane 3 at a fixed clock, every frame's share of the pole search read
  await open(sc.s);
  await rest(2);
  await ev(`__cmwSteps({ dropTracks: true }); __cmwSteps({ clock: ${CLOCK_MS} }); globalThis.__svPathStats = {}; window.__kmFrames = []; window.__kmN = 0;
    (function sample() { const ps = globalThis.__svPathStats || {}, now = ps.poleSyncMs || 0, last = window.__kmLast || 0; window.__kmLast = now; const q = __cmwSteps();
      window.__kmFrames.push({ n: ++window.__kmN, d: now - last, x: q.x, whole: q.poleK(3) > 64 }); if (window.__kmFrames.length < 4000) requestAnimationFrame(sample); })();
    __cmwSteps({ go: 3 }); 1`);
  await settled({ max: WAIT_MS, until: '!__cmwSteps().moving' });
  const g = await ev(`(() => { const f = window.__kmFrames, whole = f.find((e) => e.whole);
    return { frames: f.length, total: f.reduce((a, e) => a + e.d, 0), worst: Math.max(...f.map((e) => e.d)), wholeX: whole ? whole.x : null, wholeN: whole ? whole.n : null }; })()`);
  info[sc.tag].glide = { frames: g.frames, searchMs: +g.total.toFixed(1), worstFrameMs: +g.worst.toFixed(1), wholeAtX: g.wholeX, framesToWhole: g.wholeN };
  ok(`${sc.tag}: the tracks are whole before u ${MAKE_BY_U} of the glide into plane 3`, g.wholeX != null && g.wholeX - 2 <= MAKE_BY_U, info[sc.tag].glide);
  // the frames held with the tracks whole: the memo off and on
  await ev(`__cmwSteps({ clock: 0 }); 1`);
  await settled({ max: WAIT_MS, until: '__cmwSteps().poleK(3) > 64' });
  const state = {};
  for (const memo of ['true', 'false', 'again']) {
    state[memo] = [];
    for (const u of HELD) {
      await ev(`__cmwSteps({ keyMemo: ${memo !== 'false'} }); 1`);
      const held = (await hold(2 + u)).ok, still = await grab(`m${memo}u${u}`);
      state[memo].push({ held, still, key: await ev(`(() => { const k = __cmwSvKey(3, ${u}); return JSON.stringify([k.sing, k.per, k.win]); })()`) });
      await ev('window.__svScrubUp(), 1');
      await rest(2);
    }
  }
  await ev(`__cmwSteps({ keyMemo: true }); 1`);
  for (const [i, u] of HELD.entries()) {
    const d = await compare(`mtrueu${u}`, `mfalseu${u}`), again = await compare(`mtrueu${u}`, `magainu${u}`);
    info[sc.tag]['u' + u] = { off: d && d.max, again: again && again.max };
    ok(`${sc.tag}: u ${u}, tracks whole: both frames are held and still`, state.true[i].held && state.false[i].held && state.true[i].still && state.false[i].still, [state.true[i].held, state.false[i].held, state.true[i].still, state.false[i].still]);
    ok(`${sc.tag}: u ${u}, tracks whole: the left canvas with the memo off is as near the memo on as the memo on is to itself held again, or within HOLD_NOISE levels`, !!d && !!again && d.max <= Math.max(again.max, HOLD_NOISE) && d.frac === 0, [d, again]);
    ok(`${sc.tag}: u ${u}, tracks whole: the key's points, period and window are the same with the memo off and on`, state.true[i].key === state.false[i].key, [state.true[i].key, state.false[i].key]);
  }
}
return { pass: fails.length === 0, fails, info };
