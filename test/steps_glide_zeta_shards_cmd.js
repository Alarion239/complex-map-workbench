// The shards of ζ's glide frames drawn from the carried meshes, in motion (#3099): ζ alone, coloured from w1 (T 1), Everywhere,
// the Plane, opacity 1, srcView s 60 times each scale factor, 1440 x 900. ζ's glide has no inverse pass Everywhere (a Newton
// inverse with neither seeds nor every root), so its carried-mesh frame is what the page shows. The frame as in motion
// (__cmwSteps({ fix: 'motion' }): the nearest twentieth's fix-up, which a glide's frames draw, not the exact one at the thread's
// place: fix true, whose count is kept in info beside it) is compared with the frame at meshScale 4 (test/lib/fixq_shards.js
// has the method).
// - at x1, u 0.8 and 0.875, and at x4, at each u: at most twice the place's noise (the frames at meshScale 4 and 8 differ by it) and 300 pixels;
// - x1, u 0.6 and 0.7: the corners near the pole z = 1 (#3297), kept in info, judged by that issue's rows;
// - at x1/4 the finer frame is no reference: it draws straight-edged wedges of its own, in cells a finer base does not
//   refine. Its counts are kept in info, not judged.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
// (the page is opened with ?view=steps in the library)
const r = await fixqShards({ fs, path, DIR, PORT, view, go, ev, settled, sleep, tag: 'zshard', step: 'zeta', centre: 0, s0: 60, scales: [1, 4, 0.25],
  us: [0.6, 0.7, 0.8, 0.875], judged: { 1: [0.8, 0.875], 4: [0.6, 0.7, 0.8, 0.875] } });
return { pass: r.fails.length === 0, fails: r.fails, info: r.info };
