// The inverse pass's colour stage keeps the arguments of powers and exponentials, as the colour plot's does (#3453, #3341, #3367,
// #3399): a glide frame the inverse pass draws, coloured from a later plane, evaluates the chain at each pixel's preimage, and where
// that value is past float32's top or under its floor a plain power is infinity's white or a flat hue (0's), where the kept stand-in
// has the value's own hue (GLSLRoots.KEEP_FNS; the walk evaluates the same functions with them off, CX_KEEP_DYN).
// The chain z^2, z^50 on the Plane, Everywhere, coloured from plane 2 (T 2), the colour layer alone (bare), the glide to plane 1
// held at u = 0.999999 (the frame is the inverse pass's: the glide's record says 'inverse'). Its colour at a point p of the pane is that
// of p^50, a hue that turns 50 times about the centre, so the hue of a ring about the centre cycles 50 times:
// - control: a ring where |p^50| is in float32's normal range (|p| = 2.9 in the first view, 0.42 in the second): 50 cycles, so the
//   count measures what it says on this frame;
// - top: a ring where |p^50| is past 3e38 (|p| = 11.9, the first view, s 21): 50 cycles (white is none);
// - bottom: a ring where |p^50| is under 1e-37 (|p| = 0.1, the second view, s 600): 50 cycles (a flat hue is none);
// - no pixel of the top ring is infinity's white;
// - arrival: the plot's frame at rest on plane 1 (the colour plot, CX_KEEP defined) and the glide's frame at u = 0.999999 have the
//   same view, and on each ring at most DIFF_MAX of the pixels differ by more than 32 levels (the plot's frame is the glide's the
//   instant after it arrives: no jump from white or a flat hue to the kept hue).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const U = 0.999999, CYCLES = 50, WRAP_TOL = 1, DIFF_LEVELS = 32, DIFF_MAX = 0.05;
const WHITE = [245, 245, 245], NEAR = 6;   // infinity's white (dcolor, light theme)
await view(1200, 800, false, false);
// the hue of the pixels on a ring of radius r (px) about the pane's centre in the frame kept as tag: its turns, how many of its pixels are
// infinity's white, and how many differ by more than DIFF_LEVELS from the frame kept as 'r' (the plot's frame at rest on plane 1)
const ring = (r) => ev(`(() => {
  const P = window.__heldPx.g, Q = window.__heldPx.r, c = document.getElementById('canvasL'), W = c.width, H = c.height, n = 4000;
  const hue = (R, G, B) => { const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn || 1; const h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; return (h * 60 + 360) % 360; };
  const near = (i, k) => Math.abs(P[i] - k[0]) <= ${NEAR} && Math.abs(P[i + 1] - k[1]) <= ${NEAR} && Math.abs(P[i + 2] - k[2]) <= ${NEAR};
  let turns = 0, prev = null, white = 0, outside = 0, differ = 0, seen = 0;
  for (let a = 0; a <= n; a++) {
    const th = a * 2 * Math.PI / n, x = Math.round(W / 2 + ${r} * Math.cos(th)), y = Math.round(H / 2 - ${r} * Math.sin(th));
    if (x < 0 || y < 0 || x >= W || y >= H) { outside++; continue; }
    const i = 4 * (y * W + x), h = hue(P[i], P[i + 1], P[i + 2]);
    if (prev != null && prev - h > 180) turns++;
    prev = h;
    if (near(i, ${JSON.stringify(WHITE)})) white++;
    seen++;
    if (Math.max(Math.abs(P[i] - Q[i]), Math.abs(P[i + 1] - Q[i + 1]), Math.abs(P[i + 2] - Q[i + 2])) > ${DIFF_LEVELS}) differ++;
  }
  return { turns, white, outside, n, differ: seen ? differ / seen : null };
})()`, 60000);
const scene = async (s, rings) => {
  await openSteps(PORT, [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'pown', params: { n: 50 }, on: true }], { srcView: { cx: 0, cy: 0, s } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', T: 2, bare: true }); 1`);
  await settled({ max: 120000, until: RDY });
  await ev(`__cmwSteps({ x: ${U} }); 1`);
  await settled({ max: 120000, until: `${RDY} && Math.abs(__cmwSvX() - ${U}) < 1e-9 && __cmwSteps().moving` });
  if (!ok(`s ${s}: the glide frame is held still`, await grab('g'), null)) return null;
  const g = await ev(`(() => { const g = __cmwSteps().glide; return g ? { path: g.path, u: g.u } : null; })()`);
  ok(`s ${s}: the frame is the inverse pass's`, !!g && g.path === 'inverse', g);
  const viewG = await ev('JSON.stringify(__cmwCards().main.view)');
  await ev(`__cmwSteps({ go: 1, now: true }); 1`);
  await settled({ max: 120000, until: `${RDY} && !__cmwSteps().moving && __cmwSteps().i === 1` });
  if (!ok(`s ${s}: the frame at rest on plane 1 is still`, await grab('r'), null)) return null;
  ok(`s ${s}: the plot's frame at rest has the glide's view`, (await ev('JSON.stringify(__cmwCards().main.view)')) === viewG, viewG);
  const out = {};
  for (const [name, r] of Object.entries(rings)) out[name] = await ring(r);
  info['s' + s] = { glide: g, rings: out };
  return out;
};
const cyc = (r) => !!r && Math.abs(r.turns - CYCLES) <= WRAP_TOL;
const top = await scene(21, { control: 61, top: 250 });
if (top) {
  ok(`the control ring (|p| = 2.9, |p^50| in float32's normal range) turns ${CYCLES} times`, cyc(top.control), top.control);
  ok(`the control ring: at most ${DIFF_MAX * 100} % of its pixels differ by more than ${DIFF_LEVELS} levels from the plot's frame at rest`, top.control.differ <= DIFF_MAX, top.control);
  ok(`the top ring (|p^50| past 3e38) turns ${CYCLES} times: the kept hue, not infinity's white`, cyc(top.top), top.top);
  ok('no pixel of the top ring is infinity\'s white', top.top.white === 0, top.top);
  ok(`the top ring: at most ${DIFF_MAX * 100} % of its pixels differ by more than ${DIFF_LEVELS} levels from the plot's frame at rest`, top.top.differ <= DIFF_MAX, top.top);
}
const bottom = await scene(600, { control: 250, bottom: 60 });
if (bottom) {
  ok(`the control ring (|p| = 0.42, |p^50| in float32's normal range) turns ${CYCLES} times`, cyc(bottom.control), bottom.control);
  ok(`the bottom ring (|p^50| under 1e-37) turns ${CYCLES} times: the kept hue, not a flat one`, cyc(bottom.bottom), bottom.bottom);
  ok(`the bottom ring: at most ${DIFF_MAX * 100} % of its pixels differ by more than ${DIFF_LEVELS} levels from the plot's frame at rest`, bottom.bottom.differ <= DIFF_MAX, bottom.bottom);
}
return { pass: fails.length === 0, fails, info };
