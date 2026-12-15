// A glide's frames in motion at x1/4 (#3099), and ζ at x1 mid-glide: the whole plane's carried mesh with the nearest twentieth's fix-up
// (fix 'motion') is no further from the frame at rest (the exact fix-up at the thread's place, fix true) than the frame
// with no fix-up (fix false) is, by a quarter of that and 300 pixels, at the twentieths' own places (u a multiple of
// 0.05, where the twentieth's map is the frame's; and, at x1, halfway between two). ζ alone on a phone's pane (360 x 640, centre 0, s 60 times 1/4) and
// Γ alone on a desktop's (1440 x 900, centre -0.5, s 90 times 1/4), each coloured from w1 (T 1), Everywhere, the Plane,
// opacity 1. And ζ at x1 on a desktop's pane (1440 x 900, centre 0, s 60) at u 0.375, 0.425 and 0.45, where the cells that fail the midpoint test at the pane's left edge are left whole by a twentieth, as the
// frame with no fix-up draws them: the same row, so that the frame in motion is not worse there. And ζ at x1 on a 1200 x 800 desktop's pane at u 0.4465 (a played glide's frame between
// twentieths 9 and 10, where the cells past the far arc at the pane's right edge are drawn as blocks): in the pane's right 7 % the
// frame in motion is no further from the frame drawn 4 times finer than the frame with no fix-up is, by 300 pixels. Controls as in test/lib/fixq_shards.js (the frame is drawn from the carried meshes, reads still, and had the
// twentieth's fix-up it asked for).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
// (the page is opened with ?view=steps in the library)
const run = (o, us) => fixqShards(Object.assign({ fs, path, DIR, PORT, view, go, ev, settled, sleep, scales: [0.25], us, judged: {}, versus: { 0.25: us }, noFine: true }, o));
const z = await run({ tag: 'qzeta', step: 'zeta', centre: 0, s0: 60, size: [360, 640] }, [0.6, 0.8, 0.95]);
const g = await run({ tag: 'qgamma', step: 'gamma', centre: -0.5, s0: 90 }, [0.5, 0.9]);
const z2 = await run({ tag: 'qzeta2', step: 'zeta', centre: 0, s0: 60, scales: [1], size: [1200, 800], edge: { 1: [0.4465] }, versus: {} }, [0.4465]);
const z1 = await run({ tag: 'qzeta1', step: 'zeta', centre: 0, s0: 60, scales: [1], versus: { 1: [0.375, 0.425, 0.45] } }, [0.375, 0.425, 0.45]);
return { pass: z.fails.length + g.fails.length + z1.fails.length + z2.fails.length === 0, fails: z.fails.concat(g.fails, z1.fails, z2.fails), info: Object.assign({}, z.info, g.info, z1.info, z2.info) };
