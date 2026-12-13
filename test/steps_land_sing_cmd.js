// The steps view's Landscape carried through a point where the map is unbounded without being a pole: Möbius
// (z - 0.1i)/(z + 0.1i), then √ (the dipole). Colour from z (T = z), Everywhere, sheets off. Along the glide w₁ → w₂ the
// carry's map from z is the Möbius step to a power p from 1 to 1/2, which goes to ∞ like |z + 0.1i|^-p at the Möbius
// step's pole -0.1i: for p < 1 Newton's method on 1/F does not settle there, and the box grid's |F| next to it is small
// (about 1.3 to 3.3), so the patch search (svLandPatches through svPolesIn with sing) has to refine its starts to that
// point by other means (#1460). The power's principal branch has its cut on the segment from -0.1i to 0.1i (where the
// Möbius step is negative), so it reaches only the sector |arg w| < p pi of the block; the wedge past it is bare at any
// resolution (#1910).
// Read from the last frame's carry (__cmwLandCarry, __cmwLandCover: the points of a 480 x 400 grid over the block that no
// kept carried triangle covers) held at u = 0.1, 0.5 and 0.998 of the glide and at rest on plane w₂:
// - a carried frame from plane z with a patch about -0.1i (within 1e-6), its rings starting at the cut (the seam,
//   svPatchSeam, at angle pi/2 from the patch's centre within SEAM_TOL, on each ring it samples);
// - with the box grid alone (the hook without the patches), points are bare, and the patch covers some of them;
// - the patch about the branch point 0.1i (svLandBranches) draws only where the rest leave a hole: the frame with it and
//   the frame without it (__cmwSteps({ landBranches: 0 })) are at most BAND_PX pixels over 16/255 apart in a channel,
//   outside the column BAND_COL px either side of the floor point of w = 0, 0.1i's image, over which the patch fills
//   its hole. (Drawn over the box's finer cells, its coarse outer cells carried the shading bands' edges in straight
//   segments)
// - near plane w₂ (x = 2 - 1e-3), a glide's frame, the same rows as at the other held u;
// - at rest on plane w₂ (the hook's park at x = 2), the plane's own frame is a glide's arrival's: the same carry (u = 1,
//   from plane z, the same patches), the same points bare (the wedge past the branch cut: the scene's sheets are off, so
//   the surface drawn is the principal root's, and the wedge is the other sheet's), and the pixels of its Landscape canvas
//   at most BAND_PX over 16/255 apart; the coloured share of the block's screen area is that of the half the root's surface
//   stands over (FILL_MIN to FILL_MAX), the wedge past the cut paper.
// Held at those u and at every u = 0.04 to 0.96 in steps of 0.04 (p read from the map at 0.05i, on the cut):
// - no point of the wedge |arg w| > p pi + EDGE is covered (no carried triangle straddles the cut and bridges it), at
//   least MIN_N points read;
// - no point of the sector |arg w| < p pi - EDGE with |w| at least NEAR_W is bare (the patch's rings reach the cut's
//   sides, not short of them in steps), at least MIN_N points read. (Within NEAR_W of 0, the image of the cut's
//   other end 0.1i, a branch point of the power, a few points the patch's cells there reach only to their size are bare.)
// A patch's seam is measured once for its map and box: frames drawn again at a held u measure none, a new u measures it
// again.
// The height map's points of the same kind outside the carried box get far patches too (svLandHeightPoles): √ and ∛ of
// the Möbius (z - 8i)/(z + 8i), colour and height from w₂, have a patch about -8i, as the Möbius step's own pole does.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js lists it in.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const STEPS = [{ type: 'mobius', params: { a: '1', b: '-0.1i', c: '1', d: '0.1i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }];
const SING = [0, -0.1];
await view(1440, 900, false, false);
const ns = 'landsing' + Date.now();
await loadView('steps', ns, { shapes: [], steps: STEPS, sheets: false, height: 'im' });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 1, now: true }); 1`);
await settled({ max: 60000 });
const carried = async () => await evJson('JSON.stringify((({ u, s, patches, polar }) => ({ u, s, patches, polar: (polar || []).slice(0, patches || 0).map((p) => [p[0], p[1]]) }))(__cmwLandCarry() || {}))');
const cover = async (patches = true) => await evJson(`JSON.stringify(__cmwLandCover(480, 400, ${patches}))`);
// (SEAM_TOL: the patch's centre is the refined point, a few 1e-12 off -0.1i, an angle of about 1e-6 on its innermost ring)
// (the coloured share of the block's screen area, a pixel counting as coloured from CHROMA in max - min of its channels: 0.99 on a plane
// whose surface covers the block, 0.55 with the principal root's half)
const CHROMA = 40, FILL_MIN = 0.5, FILL_MAX = 0.62;
const EDGE = 0.02, NEAR_W = 0.3, MIN_N = 200, SEAM_TOL = 1e-5, BAND_PX = 15, BAND_COL = 16;
// (the Landscape canvas kept as tag; the pixels of two kept frames over 16/255 apart in a channel, outside the column
// BAND_COL px either side of w = 0's floor point, where the patch stands over the hole it fills: in CSS px, the
// canvas's device pixels scaled by its backing ratio k, so a count is the same at any device pixel ratio)
const keep = (tag) => ev(`window.__lsKeep = window.__lsKeep || {}; window.__lsKeep[${JSON.stringify(tag)}] = (() => { const cv = document.getElementById('canvasL'); return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; })(); 1`);
const apart = (a, b) => ev(`(() => { const A = window.__lsKeep[${JSON.stringify(a)}], B = window.__lsKeep[${JSON.stringify(b)}], cv = document.getElementById('canvasL'), W = cv.width, k = W / cv.getBoundingClientRect().width, c = __cmwLandFloorPx(0, 0) || [-1e9, -1e9]; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 16 && Math.abs(((i / 4) % W) / k - c[0]) > ${BAND_COL}) n++; return Math.round(n / (k * k)); })()`);
// the branch's sector and the wedge past it, read with the patches: p from the map at 0.05i (on the cut, where the Möbius
// step is negative, so its image is at arg p pi), the points of each
const branch = async () => evJson(`JSON.stringify((() => {
  const c = __cmwLandCarry(), w = __cmwEval('cpuMap', c.map, [[0, 0.05]])[0], p = Math.abs(Math.atan2(w[1], w[0])) / Math.PI, a = (x, y) => Math.abs(Math.atan2(y, x));
  return { p, sector: __cmwLandCover(480, 400, true, [], (x, y) => a(x, y) < p * Math.PI - ${EDGE} && Math.hypot(x, y) >= ${NEAR_W}),
    wedge: __cmwLandCover(480, 400, true, [], (x, y) => a(x, y) > p * Math.PI + ${EDGE}) };
})())`);
const branchRows = (tag, b) => {
  ok(`${tag}: no point of the wedge past the branch (|arg w| > ${b.p.toFixed(3)} pi) is covered`, !!b.wedge && b.wedge.n >= MIN_N && b.wedge.bare === b.wedge.n, { p: b.p, n: b.wedge && b.wedge.n, covered: b.wedge && b.wedge.n - b.wedge.bare });
  ok(`${tag}: no point of the branch's sector (|arg w| < ${b.p.toFixed(3)} pi, |w| at least ${NEAR_W}) is bare`, !!b.sector && b.sector.n >= MIN_N && b.sector.bare === 0, { p: b.p, sector: b.sector });
};
const hold = async (x) => { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: 60000 }); await ev(rAF2); };
// (a glide's arrival at plane w₂: the carry and the Landscape's pixels the park at x = 2 has to equal)
await ev('__cmwSteps({ go: 0, now: true }); 1'); await settled({ max: 60000 });
await ev('__cmwSteps({ go: 2 }); 1'); await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' }); await ev(rAF2);
const arrived = { carried: await carried(), covered: await cover() };
await keep('arrived');
await ev('__cmwSteps({ go: 0, now: true }); 1'); await settled({ max: 60000 });
for (const [tag, x, rest] of [['held at u = 0.1', 1.1, false], ['held at u = 0.5', 1.5, false], ['held at u = 0.998', 1.998, false], ['near plane w₂ (x = 2 - 1e-3)', 1.999, false], ['at rest on plane w₂', 2, true]]) {
  await hold(x);
  const c = info[tag] = { carried: await carried(), covered: await cover(), grid: await cover(false) };
  const near = (c.carried.polar || []).some((p) => Math.hypot(p[0] - SING[0], p[1] - SING[1]) < 1e-6);
  ok(`${tag}: a carried frame from plane z`, c.carried.s === 0, c.carried);
  ok(`${tag}: a patch about the singular point -0.1i`, near, c.carried);
  ok(`${tag}: the box grid alone leaves points bare, and the patch covers some of them`, !!c.grid && !!c.covered && c.grid.bare > 0 && c.covered.bare < c.grid.bare, { covered: c.covered, grid: c.grid });
  if (rest) {
    ok(`${tag}: the plane's own frame is a glide's arrival's: the same carry (u, plane, patches) and the same bare points`, !!c.covered && !!arrived.covered && c.carried.u === arrived.carried.u && c.carried.s === arrived.carried.s && c.carried.patches === arrived.carried.patches && c.covered.n === arrived.covered.n && c.covered.bare === arrived.covered.bare, { parked: { carried: c.carried, covered: c.covered }, arrived });
    await keep('parked');
    const px = info.restPx = await apart('arrived', 'parked');
    ok(`${tag}: the plane's own frame has the pixels of a glide's arrival (at most ${BAND_PX} over 16/255 apart)`, px <= BAND_PX, px);
    // (the scene has its sheets off, so the surface drawn is the principal root's, which stands over the half of the block with
    // |arg w| < pi/2 only; the wedge past it is the other sheet's, not drawn. The coloured pixels, in CSS px, are about half
    // of the block's screen area)
    const fill = info.restFill = await ev(`(() => { const b = __cmwLandCarry().box, cv = document.getElementById('canvasL'), k = cv.width / cv.getBoundingClientRect().width, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, P = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map((q) => __cmwLandFloorPx(q[0], q[1])); let A = 0, n = 0; for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4]; A += p[0] * q[1] - q[0] * p[1]; } A = Math.abs(A) / 2; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) >= ${CHROMA}) n++; return { block: Math.round(A), coloured: Math.round(n / (k * k)), share: n / (k * k) / A }; })()`);
    ok(`${tag}: the plane's own frame colours the sector's half of the block's screen area and leaves the wedge paper (${FILL_MIN} to ${FILL_MAX} of it coloured)`, fill.share >= FILL_MIN && fill.share <= FILL_MAX, fill);
    branchRows(tag, c.branch = await branch());
    continue;
  }
  // (the frame without the branch point's patch, then with it again)
  await keep('with');
  await ev('__cmwSteps({ landBranches: 0 }); 1'); await hold(x);
  const without = await carried();
  await keep('without');
  await ev('__cmwSteps({ landBranches: 1 }); 1'); await hold(x);
  const band = c.band = { apart: await apart('with', 'without'), patches: c.carried.patches, without: without.patches };
  ok(`${tag}: the branch point's patch draws only in the holes the rest leave (at most ${BAND_PX} px over 16/255 apart from the frame without it, away from w = 0)`, band.without === band.patches - 1 && band.apart <= BAND_PX, band);
  // (the patch's seam: pi/2 from its centre, the direction of the cut to 0.1i, on every ring it samples)
  const seam = c.seam = await ev('(() => { const c = __cmwLandCarry(), p = (c.polar || []).find((q) => Math.hypot(q[0], q[1] + 0.1) < 1e-6); return p && p.seam ? [...p.seam] : null; })()');
  ok(`${tag}: the patch's rings start at the cut (its seam at angle pi/2 from -0.1i)`, Array.isArray(seam) && seam.every((t) => Math.abs(Math.atan2(Math.sin(t - Math.PI / 2), Math.cos(t - Math.PI / 2))) < SEAM_TOL), seam);
  branchRows(tag, c.branch = await branch());
}
// (the glide's frames between: every 0.04 of u)
for (let k = 1; k <= 24; k++) {
  const u = +(0.04 * k).toFixed(2), tag = `held at u = ${u}`;
  await hold(1 + u);
  branchRows(tag, info[tag] = await branch());
}
// (a patch's seam is measured once for its map and box. Held at u = 0.5, frames drawn again (each a new carried frame:
// the last one's mark gone, waited for up to REDRAW_MAX ms) measure no seam; held at another u, the map is new and its seam is
// measured again)
const REDRAWS = 3, REDRAW_MAX = 10000;
await hold(1.5);
const seams0 = (await ev('__cmwLandSeams()')).runs, drawn = [];
for (let k = 0; k < REDRAWS; k++) {
  await ev('(__cmwLandCarry().__mark = 1, __cmwLandSeams(true), 1)');
  drawn.push((await settled({ max: REDRAW_MAX, panes: false, until: '!!__cmwLandCarry() && __cmwLandCarry().__mark !== 1' })).ok);
}
const seams1 = (await ev('__cmwLandSeams()')).runs;
await hold(1.52);
const seams2 = (await ev('__cmwLandSeams()')).runs;
info.seamRuns = { seams0, seams1, seams2, drawn };
ok(`held at u = 0.5: each of ${REDRAWS} frames asked for is drawn (a new carried frame; control)`, drawn.length === REDRAWS && drawn.every(Boolean), drawn);
ok(`held at u = 0.5: frames drawn again measure no seam (svPatchSeam kept with the poles)`, seams1 === seams0, { seams0, seams1 });
ok('held at u = 0.52: the new map\'s seam is measured again', seams2 > seams1, { seams1, seams2 });

// The height map's singular points outside the carried box (svLandHeightPoles, a far patch each): colour and height from
// plane w₂ (T = 2), carried from plane z, so the height map is √ (or ∛) of the Möbius (z - 8i)/(z + 8i), unbounded like
// |z + 8i|^-1/2 (or ^-1/3) at -8i, outside the box (±7.2 × ±6.15) and inside the far patches' inner ring. Held at u = 0.5
// of the glide z → w₁. The control, the Möbius step alone up to w₂ (a pole at -8i), has its patch there too.
const HEIGHT_POLE = [0, -8];
for (const [tag, second] of [['√', { type: 'root', params: { n: 2 }, on: true }], ['∛', { type: 'root', params: { n: 3 }, on: true }], ['the Möbius step alone (a pole)', { type: 'custom', params: { expr: 'z' }, on: true }]]) {
  const hs = 'landsinghp' + Date.now();
  await loadView('steps', hs, { shapes: [], steps: [{ type: 'mobius', params: { a: '1', b: '-8i', c: '1', d: '8i' }, on: true }, second], sheets: false, height: 'abs' });
  await go(`http://localhost:${PORT}/test.html?ns=${hs}&view=steps`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 2, go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await hold(0.5);
  const c = info[`height poles, ${tag}`] = await evJson('JSON.stringify((({ u, s, hmap, src, polar }) => ({ u, s, hmap, src, polar: (polar || []).map((p) => [p[0], p[1]]) }))(__cmwLandCarry() || {}))');
  const out = !!c.src && (HEIGHT_POLE[1] < c.src.y0 || HEIGHT_POLE[1] > c.src.y1);
  ok(`height poles, ${tag}: the height map is plane z's to w₂, and -8i lies outside the carried box`, c.s === 0 && !!c.hmap && c.hmap.b === 2 && out, c);
  // (within 1e-6 of the point's size: the search settles a few 1e-7 off -8i)
  ok(`height poles, ${tag}: a far patch about -8i`, (c.polar || []).some((p) => Math.hypot(p[0] - HEIGHT_POLE[0], p[1] - HEIGHT_POLE[1]) < 1e-6 * (1 + Math.hypot(...HEIGHT_POLE))), c);
}
return { pass: !fails.length, fails, info };
