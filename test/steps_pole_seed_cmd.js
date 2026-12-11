// A seed step's pole search finds every pole the glide's finished tracks have (#3437). The chain [Joukowski, Cayley, z^5 - 2z + 1]
// (the Cayley step's poles at 0.414i and -2.414i; the glide into plane 3 keeps them, of order 5 at every t but 0), colour from z,
// Everywhere, the Plane, at a desk's 1200 x 800, plane 3's tracks made whole. At each scale of the source view (s 22.5, x1/4; 45, x1/2;
// 90, x1) and at each seed step j of the tracks (0, 8, ... 64: SV_POLE_SEED), the search svPolesNear makes there, run to its end, has
// a point within rs / 4 of each pole of the tracks at that step (rs the key's: rvC's tolerance on #3428). A pole missed is the key
// of a frame lacking it until the tracks are made.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const STEPS = [{ type: 'joukowski', params: {}, on: true }, K.MOB, { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true }];
const SCALES = [{ tag: 'x1/4', s: 22.5 }, { tag: 'x1/2', s: 45 }, { tag: 'x1', s: 90 }];
const SEEDS = [0, 8, 16, 24, 32, 40, 48, 56, 64];
for (const sc of SCALES) {
  await K.openChain({ ns: 'seed' + Date.now(), steps: STEPS, shapes: [], srcView: { cx: 0, cy: 0, s: sc.s }, w: 1200, h: 800, mobile: false, max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on" });
  await ev(`__cmwSteps({ T: 0, scope: 'all' }); __cmwSteps({ surf: 'plane' }); 1`);
  const rows = [];
  for (const j of SEEDS) {
    const r = await ev(`__cmwSvSeed(3, ${j})`, 300000);
    const tol = r.rs / 4, near = (p, L) => L.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol);
    rows.push({ j, seed: r.seed.length, tracks: r.tracks.length, missed: r.tracks.filter((p) => !near(p, r.seed)).map((p) => p.map((v) => +v.toFixed(3))) });
  }
  info[sc.tag] = { rows: rows.filter((r) => r.missed.length) };
  ok(`${sc.tag}: the tracks have both poles at every seed step`, rows.every((r) => r.tracks === 2), rows.map((r) => r.tracks));
  ok(`${sc.tag}: the search at each seed step (j ${SEEDS.join(', ')}) has a point within rs / 4 of each pole of the tracks`, rows.every((r) => !r.missed.length), info[sc.tag].rows);
}
return { pass: fails.length === 0, fails, info };
