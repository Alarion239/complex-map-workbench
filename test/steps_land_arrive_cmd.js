// A Landscape glide's arrival on a coloured plane draws no frame of another relief (#3335). The glide's last frame has its
// place on the plane while the glide still runs, so the carry core draws it (svLandMoving's branch at a plane): it must be
// plane b's frame at rest as the steps view draws it there (svRestAt), not a relief under the glide's own view, which
// showed for one frame on 11-16 % of the pane. Each scene glides onto its plane on the Landscape with the glide's clock
// fixed (__cmwSteps({ clock })), the left pane read after every frame (test/lib/arrival_frames.js):
// - control: the glide's last frame off the plane is the carry core's;
// - no flash: none of the first FLASH_N frames on the plane differs from both the frame before it and the frame after it
//   on more than FLASH_SHARE of the pane's pixels by more than TOL levels (a one-frame picture of its own);
// - the picture on the plane is still by its last STILL_END frames read.
// Scenes: Γ alone 0 -> 1 and z + 0.3 -> 1/z -> e^z -> ζ 3 -> 4, Everywhere, opacity 85 %, the glide forced onto the
// carried meshes (__cmwForceForward(['__svGlide'])), at a desk's 1200 x 800 and a phone's 390 x 844.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const AF = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'arrival_frames.js'), 'utf8'));
// a pixel apart: its largest channel more than TOL levels from the other frame's; a flash: over FLASH_SHARE of the pane
const TOL = 7, FLASH_SHARE = 0.01, FLASH_N = 4;
// ms of glide time a frame (60 frames a second); the frames read on the plane, and the last of them, which change no pixel
const CLOCK = 1000 / 60, AFTER = 16, STILL_END = 6;
const GAMMA = [{ type: 'gamma', params: {}, on: true }];
const ZETA = [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }];
const SCENES = [
  { tag: 'gamma desk', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 1200, h: 800, mobile: false },
  { tag: 'gamma phone', steps: GAMMA, srcView: { cx: -0.5, cy: 0, s: 90 }, from: 0, to: 1, w: 390, h: 844, mobile: true },
  { tag: 'zeta desk', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 1200, h: 800, mobile: false },
  { tag: 'zeta phone', steps: ZETA, srcView: { cx: 0, cy: 0, s: 60 }, from: 3, to: 4, w: 390, h: 844, mobile: true },
];
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
for (const sc of SCENES) {
  await K.openChain({ ns: 'svla' + Date.now(), steps: sc.steps, shapes: [], srcView: sc.srcView, w: sc.w, h: sc.h, mobile: sc.mobile, max: 60000 });
  await ev(`__cmwSet('alpha', 0.85); __cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', surf: 'land', go: ${sc.from}, now: true }); 1`);
  await settled({ max: 180000, until: READY });
  // (a first glide there and back, so the frames read are drawn with the programs linked)
  await ev(`__cmwSteps({ go: ${sc.to} }); 1`); await settled({ max: 180000, until: READY });
  await ev(`__cmwSteps({ go: ${sc.from}, now: true }); 1`); await settled({ max: 180000, until: READY });
  await AF.start(sc.to, AFTER, TOL);
  await ev(`__cmwSteps({ clock: ${CLOCK}, go: ${sc.to} }); 1`);
  await settled({ max: 300000, until: AF.DONE, panes: false });
  const H = await AF.read();
  await ev('__cmwSteps({ clock: 0 }); 1');
  const k = H.arrive, last = H.fr[k - 1], on = H.fr.slice(k, k + AFTER + 1);
  // (frame i of the plane's against the one before (its own diff) and the one after (the next frame's))
  const flashes = on.slice(0, FLASH_N).map((f, i) => ({ i, core: f.core, before: f.frac, after: on[i + 1] ? on[i + 1].frac : null }))
    .filter((f) => f.before > FLASH_SHARE && f.after != null && f.after > FLASH_SHARE);
  info[sc.tag] = { arrive: k, err: H.err, last: last && { x: +last.x.toFixed(6), core: last.core }, whole: H.whole, first: on.slice(0, FLASH_N + 1).map((f) => [f.core, f.frac, f.max]) };
  ok(`${sc.tag}: the glide's last frame off the plane is the carry core's`, k > 0 && !!last && last.core === 'carry' && last.x < sc.to, last);
  ok(`${sc.tag}: no frame on the plane is a picture of its own (apart from both its neighbours on over ${FLASH_SHARE * 100} % of the pixels)`, flashes.length === 0, flashes);
  ok(`${sc.tag}: the picture on the plane is still by its last ${STILL_END} frames read`, on.length > STILL_END && on.slice(-STILL_END).every((f) => f.max === 0), on.slice(-STILL_END));
}
return { pass: fails.length === 0, fails, info };
