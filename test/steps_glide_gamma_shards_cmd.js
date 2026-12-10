// The shards of Γ's glide frames drawn from the carried meshes, in motion (#3099, #3203): Γ alone, coloured from w1 (T 1),
// Everywhere, the Plane, opacity 1, srcView centred on -0.5, s 90 times each scale factor, 1440 x 900. The frame as in
// motion (fix 'motion') is compared with the frame at meshScale 4 (test/lib/fixq_shards.js has the method, and
// steps_glide_zeta_shards_cmd.js the same for ζ).
// - at x1 at u 0.1 to 0.9, at x4 at each u, and at x1/4 at u 0.1 to 0.7: at most twice the place's noise (the frames at meshScale 4 and 8 differ by it) and 300 pixels;
// - x1 at u 0.05 (9,452 px with the first frame of a held glide: the same at no fix-up, and 0 with the next twentieth's; the child issue of
//   #3099 for the pole's corners, #3297, has it) and x1/4 at u 0.05 and 0.9 (the wedge frame of #3203 at u 0.9: the finer frame is no
//   reference there): kept in info.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
// (the page is opened with ?view=steps in the library)
const US = [0.05, 0.1, 0.3, 0.5, 0.7, 0.9];
const r = await fixqShards({ fs, path, DIR, PORT, view, go, ev, settled, sleep, tag: 'gshard', step: 'gamma', centre: -0.5, s0: 90, scales: [1, 4, 0.25],
  us: US, judged: { 1: US.slice(1), 4: US, 0.25: [0.1, 0.3, 0.5, 0.7] } });
return { pass: r.fails.length === 0, fails: r.fails, info: r.info };
