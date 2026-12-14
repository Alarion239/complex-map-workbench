// A seed step's pole search finds every pole the glide's finished tracks have (#3437). The chain [Joukowski, Cayley, z^5 - 2z + 1]
// (the Cayley step's poles at 0.414i and -2.414i; the glide into plane 3 keeps them, of order 5 at every t but 0), colour from z,
// Everywhere, the Plane, at a desk's 1200 x 800, plane 3's tracks made whole. At each scale of the source view (s 22.5, x1/4; 45,
// x1/2; 90, x1; and, where the poles 2.83 apart are under a cell of the search's grid, 11.25, x1/8; 5.625, x1/16; 2.8125, x1/32,
// #3492) and at each seed step j of the tracks (0, 8, ... 64: SV_POLE_SEED), the search svPolesNear makes there, run to its end,
// has a point within rs / 4 of each pole of the tracks at that step (rs the key's radius, R / 8; rs / 4 is rvC's tolerance on
// #3428), no point that is not within rs / 4 of a pole of the tracks, and no point within rho (svPoleOne's merge distance) of
// another; where rs / 4 is under the poles' distance (x1/4 to x1/8) as many points as the tracks have poles. At x1/16 and x1/32
// the pair, 2.83 apart, is within rs / 4 (2.9 and 5.8) of each other, so one point near both is within the key's tolerance of
// each pole (rvC, #3583); at x1/32 they also share one cell of the inner grid. There the rows ask for a point near each pole and
// no more points than poles, not for two points. Made twice at a step the search gives the same points.
// A pole missed is the key of a frame lacking it until the tracks are made.
// (and a cold scrub's wait, which keys by that search alone until the tracks are whole)
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const STEPS = [{ type: 'joukowski', params: {}, on: true }, K.MOB, { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true }];
const SCALES = [{ tag: 'x1/4', s: 22.5 }, { tag: 'x1/2', s: 45 }, { tag: 'x1', s: 90 }];
const SEEDS = [0, 8, 16, 24, 32, 40, 48, 56, 64];
const EXACT_FROM = 11.25;   // (x1/8, the widest view where rs / 4 is under the poles' distance: from there in the count is exact)
const SEED_SCALES = SCALES.concat([{ tag: 'x1/8', s: 11.25 }, { tag: 'x1/16', s: 5.625 }, { tag: 'x1/32', s: 2.8125 }]);   // (the scrub below keeps SCALES)
for (const sc of SEED_SCALES) {
  await K.openChain({ ns: 'seed' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s: sc.s }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane' }); 1`);
  const rows = [];
  for (const j of SEEDS) {
    const r = await ev(`(() => { const t = performance.now(), r = __cmwSvSeed(3, ${j}); r.ms = performance.now() - t; return r; })()`, 300000);
    const tol = r.rs / 4, near = (p, L) => L.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol);
    rows.push({ j, ms: r.ms, seed: r.seed.length, tracks: r.tracks.length, missed: r.tracks.filter((p) => !near(p, r.seed)).map((p) => p.map((v) => +v.toFixed(3))),
      rho: r.rho, tol, gap: r.tracks.length === 2 ? Math.hypot(r.tracks[0][0] - r.tracks[1][0], r.tracks[0][1] - r.tracks[1][1]) : Infinity, twice: r.seed.flatMap((p, a) => r.seed.slice(a + 1).filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r.rho).map((q) => [p, q])),
      spurious: r.seed.filter((p) => !near(p, r.tracks)).map((p) => p.map((v) => +v.toFixed(3))), key: JSON.stringify(r.seed) });
  }
  // (the same step's search again: its points are the same, in the same order)
  const again = await ev(`__cmwSvSeed(3, 16)`, 300000), once = rows.find((r) => r.j === 16);
  // (the search's time at each seed step in the page, in ms, the first call cold: info, not a row)
  info[sc.tag] = { rows: rows.filter((r) => r.missed.length), ms: rows.map((r) => Math.round(r.ms)) };
  ok(`${sc.tag}: the tracks have both poles at every seed step`, rows.every((r) => r.tracks === 2), rows.map((r) => r.tracks));
  ok(`${sc.tag}: the search at each seed step (j ${SEEDS.join(', ')}) has a point within rs / 4 of each pole of the tracks`, rows.every((r) => !r.missed.length), info[sc.tag].rows);
  ok(`${sc.tag}: no two points of the search at each seed step are within rho of each other (svPoleOne's merge distance)`, rows.every((r) => !r.twice.length), rows.filter((r) => r.twice.length).map((r) => [r.j, r.twice]));
  // (where rs / 4 is under the poles' distance the points are told apart, so there the count is exact; wider, one point near a pole is
  // within rs / 4 of both, and the rows above only ask for a point near each pole)
  const apart = rows.filter((r) => r.tol < r.gap);
  ok(`${sc.tag}: where rs / 4 is under the poles' distance, the search at each seed step has as many points as the tracks have poles`, apart.every((r) => r.seed === r.tracks), apart.map((r) => [r.j, r.seed, r.tracks]));
  if (sc.s >= EXACT_FROM) ok(`${sc.tag}: rs / 4 is under the poles' distance at every seed step, so the exact count row has all its steps`, apart.length === rows.length, rows.map((r) => [r.j, +r.tol.toFixed(3), +r.gap.toFixed(3)]));
  ok(`${sc.tag}: the search at each seed step has no more points than the tracks have poles`, rows.every((r) => r.seed <= r.tracks), rows.map((r) => [r.j, r.seed, r.tracks]));
  info[sc.tag].rho = rows[0].rho;
  ok(`${sc.tag}: every point of the search at each seed step is within rs / 4 of a pole of the tracks`, rows.every((r) => !r.spurious.length), rows.filter((r) => r.spurious.length).map((r) => [r.j, r.spurious]));
  ok(`${sc.tag}: the search at seed step 16 made twice gives the same points`, JSON.stringify(again.seed) === once.key, [once.key, JSON.stringify(again.seed)]);
}
// A scrub that waits for plane 3's pole tracks (the thread held at 2.741 on a fresh page at plane 2, the frames that hold the
// glide make the tracks): its key has a point for each pole the finished tracks have at every frame of the wait from the first
// step of the tracks made (as the search's points are the key's alone until the tracks are whole, svSheetKeyAt, svPolesNow;
// before a step is made no pole is known, and a held scrub is drawn at the plane before the thread, svKeyShort)
for (const sc of SCALES) {
  await K.openChain({ ns: 'scrub' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s: sc.s }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane' }); __cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  const w = await ev(`(async () => {
    const wait = () => new Promise((r) => requestAnimationFrame(r)), t0 = performance.now(), key = () => __cmwSvKey(3, 0.741);
    // (the first 8 frames' slices get 0.1 us, so they make no step of the tracks and are held for 'none')
    __cmwSteps({ poleFrameMs: 1e-4, x: 2.741 });
    await wait();
    let min = Infinity, frames = 0, k = key();
    // (a frame held at the plane before the thread, svKeyShort's reason, draws no key of its own. Held for timing: 'none' (no step
    // made, k 0 in the hook's record) and 'seed' (its seed step not yet searched), each counted. Held for 'point' (the seed grid
    // missed a pole a track followed) is the regression this guards, and any other reason is unknown: both are recorded in bad.
    // svKeyShort gives 'none' only with no step made, so the 'none@' entry is a guard that cannot fire today)
    let k0none = 0, seed = 0, n = 0;
    const bad = [];
    while (k.tracks.k <= k.tracks.of - 1 && performance.now() - t0 < 90000) {
      const ks = __cmwSteps().keyShort, why = ks ? ks.why : false;
      if (why === 'none') { if (ks.k === 0) k0none++; else bad.push('none@' + ks.k); }
      else if (why === 'seed') seed++;
      else if (why) bad.push(why);
      else if (k.tracks.k > 0) { frames++; min = Math.min(min, k.sing.length); }
      await wait(); k = key();
      if (++n === 8) __cmwSteps({ poleFrameMs: 0 });
    }
    __cmwSteps({ poleFrameMs: 0 });
    return { frames, seed, min: frames ? min : null, whole: k.sing.length, k0none, bad, ms: Math.round(performance.now() - t0) };
  })()`, 120000);
  info['scrub ' + sc.tag] = w;
  ok(`${sc.tag}: a scrub to 2.741 keys each frame it draws in its wait for plane 3's tracks with a point for each pole of the finished tracks`, w.frames > 0 && w.whole === 2 && w.min >= w.whole && !w.bad.length, w);
  ok(`${sc.tag}: the frames before a step of the tracks is made are held for 'none'`, w.k0none > 0, w);
}
// The idle job's slices: SV_POLE_CALM (8 ms) with nothing moving, SV_POLE_BUDGET (2 ms) while the view is moving (a thread parked
// between planes is moving), so a glide in motion is never made to wait for a longer slice, and the first glide's wait for its
// tracks, which an idle callback a frame (16 ms) apart gives 2 ms of, is no longer than the base's
{
  await K.openChain({ ns: 'slice' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s: 90 }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane' }); __cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwSteps({ dropTracks: true }); __cmwSvPoleSlices({ reset: true }); __cmwSvIdle({ watch: true }); 1');
  await settled({ max: 60000, until: '!__cmwSvIdle().busy' });
  const rest = await ev('__cmwSvPoleSlices()');
  info.slices = { rest };
  ok('with nothing moving the idle job\'s slices are given 8 ms', rest.calm.n > 0 && rest.calm.max === 8 && rest.moving.n === 0, rest);
  await ev(`__cmwSteps({ dropTracks: true }); __cmwSvPoleSlices({ reset: true }); __cmwSteps({ x: 2.741 }); 1`);
  await settled({ max: 90000, until: '(() => { const k = __cmwSvKey(3, 0.741); return k.tracks.k > k.tracks.of - 1 && !__cmwSvIdle().busy; })()' });
  const mv = await ev('__cmwSvPoleSlices()');
  info.slices.moving = mv;
  ok('while the thread is parked between planes the idle job\'s slices are given 2 ms, never more', mv.moving.n > 0 && mv.moving.max === 2 && mv.calm.n === 0, mv);
}
return { pass: fails.length === 0, fails, info };
