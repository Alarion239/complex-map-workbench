// A glide's frames in motion at x1/4 (#3099): the whole plane's carried mesh with the nearest twentieth's fix-up
// (fix 'motion') is no further from the frame at rest (the exact fix-up at the thread's place, fix true) than the frame
// with no fix-up (fix false) is, by a quarter of that and 300 pixels, at the twentieths' own places (u a multiple of
// 0.05, where the twentieth's map is the frame's). ζ alone on a phone's pane (360 x 640, centre 0, s 60 times 1/4) and
// Γ alone on a desktop's (1440 x 900, centre -0.5, s 90 times 1/4), each coloured from w1 (T 1), Everywhere, the Plane,
// opacity 1. Controls as in test/lib/fixq_shards.js (the frame is drawn from the carried meshes, reads still, and had the
// twentieth's fix-up it asked for).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
// (the page is opened with ?view=steps in the library)
const run = (o, us) => fixqShards(Object.assign({ fs, path, DIR, PORT, view, go, ev, settled, sleep, scales: [0.25], us, judged: {}, versus: { 0.25: us }, noFine: true, max: 1500 }, o));
const z = await run({ tag: 'qzeta', step: 'zeta', centre: 0, s0: 60, size: [360, 640] }, [0.6, 0.8, 0.95]);
const g = await run({ tag: 'qgamma', step: 'gamma', centre: -0.5, s0: 90 }, [0.5, 0.9]);
return { pass: z.fails.length + g.fails.length === 0, fails: z.fails.concat(g.fails), info: Object.assign({}, z.info, g.info) };
