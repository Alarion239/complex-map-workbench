// The colour where |w| passes float32's top (#3389): dcolor clamps ln |w| at ln 3e38, so past it the modulus saw stood at one
// phase, a flat wedge darker than the tiles beside it. modWeight fades the saw (Tiles) and the modulus lines (Contours) out over the
// last four and a half decades before the clamp (src/gl/01-state-glsl-2d.js, test/t_modweight.js). The steps view's glide of the
// custom step Γ(z)^-5 (#3367's scene: srcView cx -1, cy 0, s 90, 1200 x 800, colour plane w1, T 1, Everywhere, Plane), held at
// u = 0.06 (x 0.06), where the |w| > 3e38 region is a triangle on the pane's left edge (apex at 0.113 of its width, half its height;
// its base the pane's edge from 0.25 to 0.75 of its height), read from the left pane's pixels:
// - Tiles: the mean lightness (Rec. 601, 0-255) of the triangle's inside is within MEAN_TOL of the tiles' in a band beside its two
//   edges (before the change 24 under), and the step across its edges, 6 px inside against 6 px outside, mean over the rows, within
//   STEP_TOL (before: 23);
// - Contours: the modulus lines' ink (pixels under INK levels) in the 8 px band at the edge is at most EDGE_RATIO of that in the
//   bands beside it (before the change 2.1: the lines ended on the edge, a line of their own);
// - control: both sides are coloured, the lightness's sd over SD_MIN on each (a picture of stripes, not a blank pane that no step
//   could show).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_TOL = 3, STEP_TOL = 3, EDGE_RATIO = 1.4, INK = 215, SD_MIN = 5, U = 0.06;
// the triangle's apex and base, in fractions of the pane's canvas
const APEX = [0.113, 0.5], BASE = [0.25, 0.75];
await view(1200, 800, false, false);
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const read = (tag) => ev(`(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
  const lum = (x, y) => { const i = 4 * (y * W + x); return 0.299 * P[i] + 0.587 * P[i + 1] + 0.114 * P[i + 2]; };
  const ax = ${APEX[0]} * W, ay = ${APEX[1]} * H, y0 = ${BASE[0]} * H, y1 = ${BASE[1]} * H;
  // the edge's x at row y (the triangle's two sides, from the apex to the base's corners at the pane's left edge)
  const edgeX = (y) => ax * (1 - Math.abs(y - ay) / ((y < ay ? ay - y0 : y1 - ay)));
  const mean = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1), sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) * (v - m)))); };
  const ins = [], out = [], steps = [], ink = {};
  const OFFS = [-24, -16, -8, 0, 8, 16, 24, 32];
  for (const o of OFFS) ink[o] = [];
  for (let y = Math.ceil(y0 + 0.04 * H); y < Math.floor(y1 - 0.04 * H); y++) {
    const xe = edgeX(y);
    for (let x = 1; x < xe - 4; x++) ins.push(lum(x, y));
    for (let x = Math.ceil(xe + 5); x < xe + 65; x++) out.push(lum(x, y));
    if (y % 3 === 0) {
      const a = [], b = [];
      for (let k = 2; k < 8; k++) { a.push(lum(Math.floor(xe) - k, y)); b.push(lum(Math.floor(xe) + k, y)); }
      steps.push(mean(b) - mean(a));
    }
    for (const o of OFFS) { let n = 0; for (let x = Math.floor(xe) + o; x < Math.floor(xe) + o + 8; x++) if (lum(x, y) < ${INK}) n++; ink[o].push(n / 8); }
  }
  const inkAt = (o) => mean(ink[o]);
  const beside = mean([-24, -16, -8, 8, 16, 24].map(inkAt));
  return { insideMean: mean(ins), insideSd: sd(ins), outsideMean: mean(out), outsideSd: sd(out), step: mean(steps), edgeInk: inkAt(0), besideInk: beside, ratio: beside > 0 ? inkAt(0) / beside : null, n: [ins.length, out.length] };
})()`, 60000);
const scene = async (style, tag) => {
  await openSteps(PORT, [{ type: 'custom', params: { expr: '\\Gamma(z)^{-5}', cut: 180 }, on: true }], { srcView: { cx: -1, cy: 0, s: 90 } });
  await ev(`__cmwSet('dc', ${JSON.stringify(style)}); __cmwSteps({ scope: 'all', surf: 'plane', T: 1 }); 1`);
  await settled({ max: 120000, until: RDY });
  await ev(`__cmwSteps({ x: ${U} }); 1`);
  await settled({ max: 120000, until: RDY });
  if (!ok(`${tag}: the glide at u ${U} is still`, await grab(tag), null)) return null;
  const r = await read(tag);
  info[tag] = r;
  return r;
};
const t = await scene('enhanced', 'tiles');
if (t) {
  ok('tiles: both sides of the wedge\'s edge are coloured (the control)', t.insideSd > SD_MIN && t.outsideSd > SD_MIN && t.insideMean > 40 && t.insideMean < 220 && t.outsideMean > 40 && t.outsideMean < 220, t);
  ok(`tiles: the mean lightness of the |w| > 3e38 triangle is within ${MEAN_TOL} of the tiles beside it`, Math.abs(t.insideMean - t.outsideMean) <= MEAN_TOL, t);
  ok(`tiles: the step across the triangle's edges is within ${STEP_TOL} levels`, Math.abs(t.step) <= STEP_TOL, t);
}
const c = await scene('modulus', 'contours');
if (c) {
  ok('contours: the lines are on both sides of the edge (the control)', c.besideInk > 0.005 && c.insideSd > 0 && c.outsideSd > 0, c);
  ok(`contours: the modulus lines' ink in the band at the edge is at most ${EDGE_RATIO} of that beside it`, c.ratio != null && c.ratio <= EDGE_RATIO, c);
}
return { pass: fails.length === 0, fails, info };
