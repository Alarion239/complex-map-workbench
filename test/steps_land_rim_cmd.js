// The Landscape's rim against the overflow region (#3913, #4142): Γ(z)·Γ(z) at the default camera, 1200 x 800 page, the
// left pane, strokes on, at rest. Past the level curve where |Γ(z)²| reaches float32's top, w is not finite and the
// surface is drawn in the overflow colour, in Tiles and in Plain alike: #F5F5F5 where w has an infinite part, the
// no-value hatch where it is NaN with none (dcolorAt's test, which albedo's Plain branch takes). The wall's top meets that
// region in a rim, which was a staircase: the sea-level line (white) fired in the 2 x 2 quads across the curve, where |w|
// read as NaN and ln |w| as its floor, and the switch inside a triangle was taken at each pixel's centre alone
// (03-glsl-3d-rim.js).
// The row reads each column of a window over the rim: from the first wall pixel (top) down to the first pixel of the
// overflow region (yb: light, not wall-coloured, so that a wall whose colours repeat every 3 pixels is not read as the
// region, and within HARD_TOL levels of the pixels 3 and 6 further down); the region's colour there is ob, the pixel 3
// below yb. The column is hard when the pixel above yb lies over 80 % of the way from ob to the wall's colour (the pixel
// 3 above yb): no mixed pixel between. Rows at dpr 1 and 2:
// - control: the rim is found in at least COLS_MIN of the window's columns (Tiles and Plain);
// - Tiles: at most HARD_MAX of those columns are hard (integration: 145 of 205 at dpr 1, 205 of 410 at dpr 2; now 30
//   and 51);
// - Plain's region: its colour (ov, each channel's median of ob over the columns) within OV_TOL levels of Tiles' (the
//   wheel at a NaN argument, which Plain drew there before, read 240,186,182 on llvmpipe; Tiles' region 246,250,252).
//   It is judged before the control, on its own floor of OV_COLS_MIN columns, so that a Plain whose rim is lost reds here by
//   name. With albedo's noFin branch undone (`if (uMaterial == 1) return dcolor(w);`, nothing else changed) ov reads 232,238,240
//   from 15 columns at dpr 1 and 31 at dpr 2 (the control wants 80 %): the region row and the control fail, at both ratios;
// - Plain's white pixels: none (each channel over WHITE_MIN, spread at most WHITE_SAT, and some channel more than HARD_TOL
//   levels over ob's) from top to yb + 2, the sea-level line's specks between the wall and the overflow region
//   (integration: 208 at dpr 1, 232 at dpr 2). The region is white itself, and a pixel that mixes it with the wall is
//   no lighter than it in any channel: a speck is lighter in some;
// - Plain's specks under the rim: no wall-coloured pixel more than SPECK_FAR levels from ob below the column's first
//   pixel of the region's colour (within HARD_TOL of ob), down to SPECK_DEPTH CSS pixels below yb (the w with both parts
//   infinite, which the wheel drew at their argument before: 5 and 86 at dpr 1 and 2). The window's next surface lies
//   16 CSS pixels below yb.
// Plain's hard columns are a ratchet (RIM_PLAIN_HARD, llvmpipe at dpr 1 and 2 only): at most 84 of 205 at dpr 1 and 123 of
// 410 at dpr 2, the measured values (a deterministic frame, 6 runs, no spread), never written as met and only going down. With #4121's cover
// off (rimTri answering 0 for every triangle, so no pixel takes the four-sample mix) Plain reads 174 at dpr 1 and 205 at dpr 2: red.
// The remaining steps are the cover's reach: #4121's cover reaches about 82 of 205 (a build that draws the finite wall one
// grey reads 82 hard at dpr 1 in Tiles and in Plain alike, so Tiles' 30 owes its margin to its own wall colours by the
// rim), and #4155 extends the cover toward #4142's at most 25 %. Without the albedo fix Plain reads 124 at dpr 1.
// Reported, in info: the wall's
// top silhouette against the background (an MSAA edge), read the same way as a reference, its hard columns in sil
// (Tiles: 54 or 55 of 205 at dpr 1, 121 of 410 at dpr 2); hardWall, the columns whose pixel above yb is still
// wall-coloured (saturated or dark: a mix with a saturated colour counts too).
// Plain's control, region, white pixels and specks are judged on every renderer and ratio: none reads a timing or an
// MSAA edge, and the region's colour does not depend on the renderer (the specks are a count of 0, and the control before
// them finds the rim in the window's columns on any renderer, so a window that missed it fails there, not the specks row). Tiles' control and hard columns are judged on
// llvmpipe at dpr 1 and 2; other renderers and ratios return noCheck with their name.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const RIM_PLAIN_HARD = { 1: 84, 2: 123 };
const HARD_TOL = 6, OV_MIN = 150, WHITE_MIN = 225, WHITE_SAT = 12, HARD_MAX = 0.25, COLS_MIN = 0.8, OV_TOL = 2, OV_COLS_MIN = 10, SPECK_FAR = 24, SPECK_DEPTH = 8;
// (the window over the rim, in fractions of the pane: x 0.4388 to 0.6755, y 0.2351 to 0.5172)
const WIN = [0.4388, 0.2351, 0.6755, 0.5172];
await view(1200, 800, false, false);
const loadScene = async (plain) => {
  const ns = 'landrim' + Date.now();
  await seed(ns, { v3: true, v4: true, landPlain: plain, shapes: [], steps: [{ type: 'custom', params: { expr: '\\Gamma(z)\\cdot\\Gamma(z)', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 6 }, nextId: 50, sv: { at: 0, T: 1, scope: 'all', surf: 'land' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 90000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  await settled({ max: 90000, until: '__cmwSvFixed() && !__cmwSvIdle().busy' }); await settled({ max: 90000 });
  if (plain) {
    await ev("__cmwSet('landPlain', true), 1");
    await settled({ max: 60000 }); await settled({ max: 90000, until: '__cmwSvFixed() && !__cmwSvIdle().busy' }); await settled({ max: 60000 });
  }
};
// (the counts, in the page: the window's columns with a rim, the hard ones, and the silhouette's hard ones)
const count = () => evJson(`JSON.stringify((() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  const px = (x, y) => { const i = 4 * (y * W + x); return [d[i], d[i + 1], d[i + 2]]; };
  const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const wall = (p) => Math.max(...p) - Math.min(...p) > 25 || Math.min(...p) < 170;
  const dpr = Math.round(W / c.clientWidth), x0 = Math.round(${WIN[0]} * W), x1 = Math.round(${WIN[2]} * W), y0 = Math.round(${WIN[1]} * H), y1 = Math.round(${WIN[3]} * H);
  let cols = 0, hard = 0, hardWall = 0, sil = 0, white = 0, speck = 0; const obs = [];
  for (let x = x0; x < x1; x++) {
    let top = -1; for (let y = y0; y < y1; y++) if (wall(px(x, y))) { top = y; break; }
    if (top < 0) continue;
    let yb = -1; for (let y = top + 1; y < y1 - 6; y++) { const p = px(x, y); if (Math.min(...p) > ${OV_MIN} && !wall(p) && far(p, px(x, y + 3)) <= ${HARD_TOL} && far(p, px(x, y + 6)) <= ${HARD_TOL}) { yb = y; break; } }
    if (yb < 0) continue;
    cols++;
    const ob = px(x, yb + 3), wb = px(x, yb - 3);
    obs.push(ob);
    for (let y = top; y < yb + 3; y++) { const p = px(x, y); if (Math.min(...p) > ${WHITE_MIN} && Math.max(...p) - Math.min(...p) <= ${WHITE_SAT} && p.some((v, k) => v > ob[k] + ${HARD_TOL})) white++; }
    let under = false; for (let y = top; y < Math.min(yb + ${SPECK_DEPTH} * dpr, y1); y++) { const p = px(x, y); if (far(p, ob) <= ${HARD_TOL}) under = true; else if (under && wall(p) && far(p, ob) > ${SPECK_FAR}) speck++; }
    if (dist(px(x, yb - 1), ob) > 0.8 * dist(wb, ob)) hard++;
    if (wall(px(x, yb - 1))) hardWall++;
    const bg = px(x, top - 3), wl = px(x, top + 2);
    if (far(px(x, top - 1), bg) <= ${HARD_TOL} && dist(px(x, top), bg) > 0.8 * dist(wl, bg)) sil++;
  }
  const med = (k) => { const v = obs.map((p) => p[k]).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : -1; };
  return { W, H, dpr, of: x1 - x0, cols, hard, hardWall, sil, white, speck, ov: [med(0), med(1), med(2)] };
})())`);
let renderer = null;
for (const [name, plain] of [['tiles', false], ['plain', true]]) {
  await loadScene(plain);
  if (renderer === null) info.renderer = renderer = String(await ev(`(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()`));
  const r = await count();
  info[name] = r;
  const judged = /llvmpipe/.test(renderer) && (r.dpr === 1 || r.dpr === 2);
  if (!plain && !judged) { noCheck.push(`${name}: not judged (${renderer || 'renderer unknown'}, dpr ${r.dpr})`); continue; }
  if (plain && r.cols >= OV_COLS_MIN) {
    const t = info.tiles.ov;
    ok(`the overflow region (Plain, dpr ${r.dpr}): its colour within ${OV_TOL} levels of Tiles' region, ${t}`, r.ov.every((v, k) => Math.abs(v - t[k]) <= OV_TOL), r);
  }
  if (!ok(`control (${name}, dpr ${r.dpr}): the rim is found in at least ${COLS_MIN * 100} % of the window's ${r.of} columns`, r.cols >= COLS_MIN * r.of, r)) continue;
  if (plain) {
    ok(`the rim against the overflow region (Plain, dpr ${r.dpr}): no white pixel between the wall and the overflow region`, r.white === 0, r);
    ok(`the overflow region under the rim (Plain, dpr ${r.dpr}): no wall-coloured speck`, r.speck === 0, r);
    if (judged) ok(`the rim against the overflow region (Plain, dpr ${r.dpr}): at most ${RIM_PLAIN_HARD[r.dpr]} hard columns, a ratchet toward #4142's ${HARD_MAX * 100} % (#4155)`, r.hard <= RIM_PLAIN_HARD[r.dpr], r);
  } else ok(`the rim against the overflow region (Tiles, dpr ${r.dpr}): at most ${HARD_MAX * 100} % of its columns step from the wall's colour to the overflow colour with no mixed pixel`, r.hard <= HARD_MAX * r.cols, r);
}
return { pass: fails.length === 0, fails, noCheck, info };
