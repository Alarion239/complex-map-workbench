// The shards of Γ's glide frames drawn from the carried meshes, in motion (#3099, #3203): Γ alone, coloured from w1 (T 1),
// Everywhere, the Plane, opacity 1, srcView centred on -0.5, s 90 times each scale factor, 1440 x 900. The frame as in
// motion (fix 'motion') is compared with the frame at meshScale 4 (test/lib/fixq_shards.js has the method, and
// steps_glide_zeta_shards_cmd.js the figures for ζ). On 998a90632 (llvmpipe) the frame as in motion had no fix-up: x1 reads up
// to 869 and x1/4 up to 5,995 (u 0.1 to 0.7) and 349,730 at u 0.9 (the faceted frame of #3203); with the twentieths' fix-ups
// x1 reads at most 101 and x4 at most 33, x1/4, 255, 33, 3, 0 at u 0.1 to 0.7.
// - at x1 and x4 at each u, and at x1/4 at u 0.1 to 0.7: at most 1500 pixels;
// - x1/4 at u 0.05 and 0.9: kept in info. At u 0.9 the finer frame is no reference there either (the wedge frame of #3203
//   reads 111,264 with the fix-up, and 7,590 from the exact frame at the thread's place).
// (test/lib/fixq_shards.js opens the page with ?view=steps.) A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
const US = [0.05, 0.1, 0.3, 0.5, 0.7, 0.9];
const r = await fixqShards({ fs, path, DIR, PORT, view, go, ev, settled, sleep, tag: 'gshard', step: 'gamma', centre: -0.5, s0: 90, scales: [1, 4, 0.25],
  us: US, judged: { 1: US, 4: US, 0.25: [0.1, 0.3, 0.5, 0.7] }, max: 1500 });
return { pass: r.fails.length === 0, fails: r.fails, info: r.info };
