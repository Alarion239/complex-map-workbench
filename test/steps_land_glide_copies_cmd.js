// The steps view's Landscape glide over a multivalued step draws every sheet, as the plane it arrives at does: the
// glide's frames are the copies of the carried surface, one per sheet combo of the steps the glide crosses, each placed
// by the glide's map continued on its combo, at its heights and in its colour on it (svGlideSheets, GLR.drawLandscape's
// carry.copies). The copies fade in over the glide: none leaving plane a, as plane a parked with All sheets off shows
// the principal sheet alone, and whole from u = 1/2 on (alpha smoothstep(0, 1/2, u)). The Landscape, Everywhere, Im
// heights, the colour plane the last plane (so the plane a glide arrives at is coloured by its own variable), the
// pane's words off (held_frames.js wordsOff). Square root alone (from plane z) and z³ − 3z then square root (from
// plane w₁: the cubic's step is before the carry's source and has no copy), the glide onto the square root's plane at
// u = NEAR, 1/2 and 1 − NEAR, each frame drawn as it is and with the principal combo alone
// (__cmwSteps({ glideSheets: 1 }), the K = 1 control):
// - every frame between the planes draws one copy, the root's other sheet, and its two seams, and the control none;
//   at u = NEAR the copy and the second seam are fainter than copyAlphaMin (1 / (510 n), n copies) and left out, and
//   the first seam (opaque at every u) is drawn alone;
// - departure, u = NEAR: the frame is plane a parked (All sheets off), at most END_FRAC of its pixels apart;
// - the copies' alpha (carried.copyAlpha) is under ALPHA_NEAR at u = NEAR, 1 from u = 1/2 on, and never falls as u
//   grows (u = 0.05, 0.1, ..., 0.95);
// - at u = 1/4 (alpha 1/2), where the copy shows, the frame is the half-and-half blend of the same frame with the
//   copies opaque (__cmwSteps({ glideFade: 1 })) and without them (glideFade: 0): a pixel blends once, also where a
//   copy folds over itself or its seam's surface lies on it (every translucent copy's depth is drawn first, then each
//   one's colour with LEQUAL and a stencil of one blend a pixel). At most BLEND_SHARE of those pixels more than
//   BLEND_TOL from the blend;
// - arrival, u = 1 − NEAR: the frame is plane b parked, at most END_FRAC of its pixels more than DIFF_TOL apart
//   (held_frames.js), and the control at least MISS further from it
//   (the other sheet's half of the relief is missing). The view is a small window about 0 (S.srcView.s = SCALE), which
//   the square root maps onto a disc that covers it: the carried points reach the whole of plane b's window.
// - the same arrival at the page's default window (S.srcView.s = WIDE), square root alone: there the corners of plane
//   b's window come from outside the carried box, on both sheets, so each copy draws the far patches the principal
//   surface draws, on its combo. The frame is plane b parked within END_FRAC, and bare where plane b has surface at
//   most WIDE_BARE pixels a device px a CSS px: every surface's far patches tear along the cut's image too, and the seams close that tear
//   past the box as they do on it (a slit across the relief, widening outward, left over 800 bare).
//   Along the cut's image in the outer far ring the walls' torn cell (svLandWallE) leaves the gap the seams fill: the
//   frame differs from the same frame with that cell WIDE_WALL_REF each side of the wall (__cmwSteps({ wallE })) in at
//   most WIDE_DASHES pixels (with the cell under a pixel the seams show through it in dashes).
// - the seam where the two sheets meet: every surface drawn tears along the image of the cut, so each is drawn again
//   with the cut turned half a turn (svGlideSeams), continuous there. At u = 1/2 and 1 − NEAR, against the same frame
//   without those surfaces (the control, __cmwSteps({ glideSeams: 0 })): the seams leave at most SEAM_GAP pixels bare
//   that the control covers, and the control differs from the frame with them (over OVER_TOL in a channel) in at least
//   half as many pixels as the cut's image is long on the screen (the slit: each surface's band at the cut, #3427,
//   leaves it under a pixel wide, so it shows as paper blended into the surface's pixels rather than as bare ones; the
//   cut's on-screen length is the diagonal of the box of the pixels the same pair differs in with the box's own cells
//   at the cut, GLR._lw.noBand, whose slit is a cell wide; the bare pixels are printed); at 1 − NEAR, against plane b
//   parked, the frame is bare no more often than the control, and at most ARRIVE_BARE pixels: the surface's outer edge,
//   a pixel apart. Inside the surface (a pixel whose eight neighbours are surface on plane b parked) at most
//   INNER_BARE: along the cut's image, where the two sheets' branch point patches meet, a pixel a patch's edge covers
//   in part takes its colour on its own side of the cut (LAND_FS's vZq, #2303), not the other branch's at the pixel's
//   centre, which would blend grey with the other patch's. (Each sheet's copy draws that patch on its side of the cut,
//   so the control's slit lies out on the box's cells alone); where the control's surface is plane b's colour (within
//   OVER_TOL), the frame is too, at all but OVER_MAX pixels: the seams fill the slit and draw nothing over the surfaces
//   about it (a translucent band down the cut's image where their triangles come out in front). Those within OVER_NEAR
//   px of the control's bare pixels are left out, at most as many as the cut's image is long and none more than
//   OVER_EDGE from plane b: there the control's slit, under a pixel, blends paper into the surface's pixels and can
//   come out near plane b's arg line along the cut, which the seams' surface then covers; and the control shades at
//   most SHADE_MAX pixels of the surface darker than plane b parked (the occlusion reads only the heights on a vertex's
//   own piece: across the cut's image the other sheet's would shade the surface beside it);
// - at rest, plane z with the square root's colours, Im heights: beside the cut each piece is shaded as a little off it
//   (REST_SHADE), the lower piece measured and the upper one the control;
// - Inside regions, an annulus about 0 under the square root: plane w parked shows the principal sheet's image of the
//   region, and so does the glide onto it: no copy at u = 1/2 and 1 − NEAR.
// - the page's own heights (log |F|) and window, square root alone: leaving plane z the other sheet has the
//   principal's modulus, so its copy lies in the principal surface's place on triangles of its own. Held at u = NEAR,
//   0.02, 0.05 and 0.15, the frame and the control (the principal combo alone) differ in at most SPECKLE isolated
//   pixels where both show surface (over SPECKLE_TOL in a channel, with at most two of their eight neighbours apart at
//   all): the principal surface is the one shown where they coincide, where a tie in depth speckled the whole surface
//   with the copy's colours. (Where the copy slides out of it, near the cut, the two differ in whole wedges, the fading
//   copy pale over the paper of the control's slit, whose edges are not isolated; where it reaches past the principal
//   surface's rim, turned about the branch point with its own far patches, it adds surface where the control shows
//   paper, at a grazing angle a dotted line of single pixels that only the frame shows as surface). At the
//   Landscape's Opacity 0.6 the relief is drawn in layers (landLayers), the carried surface and its copies among them:
//   once the copy has slid out of the principal surface's place (u = 0.15) it shows as a layer of its own where both
//   show surface (most of it lies over the paper of the control's slit, and its patches leave out their triangles across
//   a jump, as the principal's do); mid-glide (u = 0.5), where its far patch lies on the principal's, each layer shows
//   one or the other at every pixel (at most SPECKLE isolated pixels); and under Im heights mid-glide, where it lies
//   behind the principal surface and in front of it, it shows through it, and the surface covers as many pixels as at
//   opacity 1 (within COVER_TOL: the front surface is not lost where two surfaces nearly meet). Where the copy lies in
//   the principal's place, early in the glide (u = NEAR, 0.02 and 0.05), it is one layer with the principal's, its
//   cells, its own patches and its seams alike (#2225: coinciding sheets merge into one surface; #2747): the frame and
//   the control differ in at most COVERED_ONCE pixels, about as many as at opacity 1, at most SPECKLE of them isolated
// At those places, under the funnel's ring (THROAT_BOX), the principal surface's throat shows through the funnel's
// front wall as deep as the frame with the copy shows it: the lowest row darker than its row's median, within
// THROAT_TOL and at least THROAT_MIN down the box, at u = 0.02 and 0.05 (#3045; at u = NEAR it is read, where the
// copy's own throat reaches a few px deeper than the principal's).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the glide's places near its ends: u and 1 − u
const END_FRAC = 0.01;                // the share of pixels a frame near an end may differ from that end's plane
const MISS = 0.03;                    // how much further from it the control is, at least
const ALPHA_NEAR = 0.01;              // the copies' alpha leaving plane a, at most
const BLEND_TOL = 24;                 // u = 1/4: a pixel's distance (0..255 a channel) from the blend it should be
const BLEND_SHARE = 0.002;            // u = 1/4: the share of the copy's pixels that may be further from it (edges)
const COPY_SHOWS = 48;                // u = 1/4: the copy shows where the frames with and without it differ by more
const SEAM_GAP = 20;                  // the pixels the seams' surfaces may leave bare that the frame without them covers (edges)
const ARRIVE_BARE = 200;              // arrival: the pixels the frame with the seams may leave bare against the parked plane (176; 224 with the patches' edge pixels coloured at their centres)
const INNER_BARE = 10;                // arrival: of those, the ones inside the surface (2; 46 with the edge pixels coloured at their centres, a grey line down the cut's image)
const OVER_MAX = 20;                  // arrival: the pixels the seams' surfaces may draw over the other surfaces
const OVER_TOL = 8;                   // a pixel counts more than this apart in a channel (the band is translucent, under DIFF_TOL)
const OVER_NEAR = 1;                  // arrival: the pixels this near the control's bare ones are left out of the seams' over-draw
const OVER_EDGE = 40;                 // and none of those more than this from plane b parked in a channel
const SHADE_TOL = 8;                  // arrival: a pixel is shaded when it is darker than plane b parked by more, in every channel
const SHADE_MAX = 1000;               // arrival, without the seams: the shaded pixels, at most (the carried mesh's own shading)
const REST_SHADE = 8;                 // at rest: the median darkening beside the cut, at most (0..255, the channels' mean)
const SCALE = 900;                    // px per unit: a window of about ±0.5, inside the disc its square root covers
const WIDE = 60;                      // px per unit: the page's default window
const WIDE_BARE = 400;                // the pixels its arrival may leave bare where plane b parked has surface, per device px a CSS px (lines a pixel wide)
const WIDE_WALL_REF = 3e-2;           // the walls' cell's half-width of its reference frame, wide enough that the seams fill it whole
const WIDE_DASHES = 40;               // the pixels the arrival may differ in from that reference, by more than SPECKLE_TOL a channel (about 15; 70 at 1x and 130 at 2x with the walls' own width)
const SPECKLE = 40, SPECKLE_TOL = 24; // log |F| heights: the isolated pixels the frame and the control may differ in, and by how much
const OPACITY = 0.6;                  // the Landscape's Opacity the layer rows repeat at
const COVERED_ONCE = { [NEAR]: 300, 0.02: 2000, 0.05: 4000 }; // at that opacity, with the copy in the principal's place: the pixels the frame and the control may differ in (54, 880 and 2330; at opacity 1, 1, 390 and 1159; with the copy's patches and seams a layer of their own, 2767, 7036 and 12838; each sheet a layer of its own, 18581, 21109 and 24872)
const THROAT_BOX = [0.484, 0.501, 0.527, 0.583]; // the box under the funnel's ring, through whose front wall the √'s throat shows at that opacity (fractions of canvasL: x0, y0, x1, y1)
const THROAT_TOL = 4;                 // its tip's row, with and without the copy, at most this far apart (px; 0 at u 0.02 and 0.05, the tips 50 and 51 px down the box; with the principal's branch point patch drawn only where the box's cells leave a hole on the screen, its throat behind the front wall is lost from every layer: the control's tip 16 against the frame's 45)
const THROAT_MIN = 40;                // and the control's tip at least this far down the box (px; 50 and 51, and 16 with the throat lost from every layer)
const THROAT_SIDE = 0.035;            // a row's median is read this far either side of the box too (a fraction of canvasL's width)
const THROAT_DARK = 8;                // a pixel of the throat is darker than its row's median by more than this (0..255, the channels' mean)
const SHOWS_MIN = 80;                 // at that opacity, once the copy has slid out of the principal's place: the pixels where both show surface that the frame and the control differ in at least (about 120, most of the copy lying over the paper of the control's slit; at opacity 1, 63; with the copy hidden in the layers, 0: the bound lies between those and the 120)
const THROUGH_MIN = 10000;            // and where it lies behind and in front of the principal surface (Im heights, mid-glide; about 30k where both show surface)
const COVER_TOL = 0.005;              // and the share by which its surface (saturated pixels) may differ from the same frame at opacity 1
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), CUBIC = step('custom', { expr: 'z^3-3z', cut: 180 });
await view(1440, 900, false, false);
// SAT: a surface pixel's saturation (max − min channel) is over it, as steps_land_cover counts them; floor and paper
// are grey
const SAT = 30;
// (the Landscape's surface pixels: saturation over SAT)
const surface = () => ev(`(() => { const cv = document.getElementById('canvasL'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > ${SAT}) n++; return n; })()`);
// the pixels bare (saturation SAT or less: floor or paper) in the kept frame tag where the kept frame ref shows
// surface: n, inner those of them whose eight neighbours ref shows surface too; reverse: the other way round
const gap = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}]; const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT}; const W = document.getElementById('canvasL').width; let n = 0, inner = 0, reverse = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < A.length; i += 4) { const a = sat(A, i), b = sat(B, i); if (b && !a) { n++; const p = i / 4, x = p % W, y = (p - x) / W; if (x > 0 && y > 0 && x < W - 1 && i + 4 * (W + 1) < A.length && [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1].every((d) => sat(B, i + 4 * d))) inner++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (a && !b) reverse++; } return { n, inner, reverse, box: n ? [x0, x1, y0, y1] : null }; })()`);
// the pixels where the kept frame ctrl shows surface within OVER_TOL of the kept frame ref in every channel and the
// kept frame tag is more than OVER_TOL from it in one (what tag draws over ctrl's surface), and their box; those within
// OVER_NEAR px of ctrl's bare pixels (saturation SAT or less) counted apart (excluded), with the most any of them is
// from ref in a channel (exMax)
const over = (tag, ctrl, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], C = window.__heldPx[${JSON.stringify(ctrl)}], R = window.__heldPx[${JSON.stringify(ref)}]; const W = document.getElementById('canvasL').width, H = A.length / 4 / W, K = ${OVER_NEAR};
  const dist = (P, i) => Math.max(Math.abs(P[i] - R[i]), Math.abs(P[i + 1] - R[i + 1]), Math.abs(P[i + 2] - R[i + 2])), far = (P, i) => dist(P, i) > ${OVER_TOL};
  const bare = (i) => Math.max(C[i], C[i + 1], C[i + 2]) - Math.min(C[i], C[i + 1], C[i + 2]) <= ${SAT};
  const nearBare = (x, y) => { for (let dy = -K; dy <= K; dy++) for (let dx = -K; dx <= K; dx++) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < W && v < H && bare(4 * (v * W + u))) return true; } return false; };
  let n = 0, excluded = 0, exMax = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let i = 0; i < A.length; i += 4) {
    if (bare(i) || far(C, i) || !far(A, i)) continue;
    const p = i / 4, x = p % W, y = (p - x) / W;
    if (nearBare(x, y)) { excluded++; exMax = Math.max(exMax, dist(A, i)); continue; }
    n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { n, excluded, exMax, box: n ? [x0, x1, y0, y1] : null }; })()`);
// the pixels where the kept frames tag and ref are more than OVER_TOL apart in a channel (n), and the diagonal of their
// box in px (len)
const apartPx = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}]; const W = document.getElementById('canvasL').width;
  let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let i = 0; i < A.length; i += 4) {
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) <= ${OVER_TOL}) continue;
    n++; const p = i / 4, x = p % W, y = (p - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { n, len: n ? Math.hypot(x1 - x0, y1 - y0) : 0 }; })()`);
// the pixels of the kept frame tag darker than the kept frame ref by more than SHADE_TOL in every channel, where both
// show surface (saturation over SAT), and their box
const shaded = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}]; const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT}; const W = document.getElementById('canvasL').width; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < A.length; i += 4) { if (!sat(A, i) || !sat(B, i) || !(A[i] < B[i] - ${SHADE_TOL} && A[i + 1] < B[i + 1] - ${SHADE_TOL} && A[i + 2] < B[i + 2] - ${SHADE_TOL})) continue; n++; const p = i / 4, x = p % W, y = (p - x) / W; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { n, box: n ? [x0, x1, y0, y1] : null }; })()`);
// the throat's tip in the kept frame tag: the lowest row of THROAT_BOX with a pixel darker than the row's median (read over
// the box and THROAT_SIDE either side) by more than THROAT_DARK, in device px from the top of the box; null: none
const tipRow = (tag) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], W = document.getElementById('canvasL').width, H = A.length / 4 / W;
  const [x0, y0, x1, y1] = ${JSON.stringify(THROAT_BOX)}.map((f, k) => Math.round(f * (k % 2 ? H : W))), side = Math.round(${THROAT_SIDE} * W);
  const lum = (x, y) => { const i = 4 * (y * W + x); return (A[i] + A[i + 1] + A[i + 2]) / 3; };
  let tip = null;
  for (let y = y0; y < y1; y++) {
    const row = []; for (let x = x0 - side; x < x1 + side; x++) row.push(lum(x, y));
    row.sort((p, q) => p - q); const med = row[row.length >> 1];
    for (let x = x0; x < x1; x++) if (med - lum(x, y) > ${THROAT_DARK}) { tip = y - y0; break; }
  }
  return tip; })()`);
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, s, copies, copyAlpha }) => ({ u, s, copies, copyAlpha }))(__cmwLandCarry() || {}))'));
// where the kept frames A and P differ (a copy shows, over COPY_SHOWS in a channel): the share of those pixels of the
// kept frame F more than BLEND_TOL from (A + P) / 2
const blend = (F, A, P) => ev(`(() => { const f = window.__heldPx[${JSON.stringify(F)}], a = window.__heldPx[${JSON.stringify(A)}], p = window.__heldPx[${JSON.stringify(P)}]; let n = 0, far = 0; for (let i = 0; i < f.length; i += 4) { let d = 0, e = 0; for (let c = 0; c < 3; c++) { d = Math.max(d, Math.abs(a[i + c] - p[i + c])); e = Math.max(e, Math.abs(f[i + c] - (a[i + c] + p[i + c]) / 2)); } if (d <= ${COPY_SHOWS}) continue; n++; if (e > ${BLEND_TOL}) far++; } return { n, far, share: n ? far / n : null }; })()`);
// the chain steps on the Landscape (All sheets: sheets), Im heights, parked on plane k, at scale px per unit
const open = async (steps, sheets, k, scale = SCALE) => {
  await loadView('steps', 'landcopies' + Date.now(), { shapes: [], steps, sheets, srcView: { cx: 0, cy: 0, s: scale } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: ${k}, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await ev(`__cmwSteps({ go: ${k}, now: true }); 1`);
  await settled({ max: 60000 });
};
// the glide held at x with the copies drawn as they are (k 0) or the principal combo alone (k 1): its frame held as tag
const at = async (x, k, tag) => {
  await ev(`__cmwSteps({ glideSheets: ${k}, x: ${x} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return Object.assign(await carried(), { surface: await surface() });
};
for (const [name, steps] of [['square root', [ROOT]], ['z³ − 3z then square root', [CUBIC, ROOT]]]) {
  const r = info[name] = {}, b = steps.length, a = b - 1;
  // plane b parked, then plane a (All sheets off)
  await open(steps, false, b);
  ok(`${name}: plane ${b} parked is still`, await grab('pb'), null);
  await ev(`__cmwSteps({ go: ${a}, now: true }); 1`);
  await settled({ max: 60000 });
  ok(`${name}: plane ${a} parked is still`, await grab('pa'), null);
  for (const u of [NEAR, 0.5, 1 - NEAR]) {
    const all = await at(a + u, 0, `u${u}`);
    const one = await at(a + u, 1, `k${u}`);
    r[`u ${u}`] = { all, one };
    ok(`${name}, u = ${u}: a carried frame from plane ${a} with the other sheet's copy and the two surfaces' seams (at u = ${NEAR}, the first seam alone)`, all.s === a && all.copies === (u === NEAR ? 1 : 3), all);
    ok(`${name}, u = ${u}: with the principal combo alone (K = 1) no copy is drawn`, one.s === a && one.copies === 0, one);
  }
  const dep = r.departure = await compare(`u${NEAR}`, 'pa');
  ok(`${name}, u = ${NEAR}: the frame is plane ${a} parked (within ${END_FRAC})`, !!dep && dep.frac <= END_FRAC, dep);
  ok(`${name}, u = ${NEAR}: the copies' alpha is under ${ALPHA_NEAR}`, r[`u ${NEAR}`].all.copyAlpha < ALPHA_NEAR, r[`u ${NEAR}`].all);
  ok(`${name}, u = 0.5: the copies are whole (alpha 1)`, r['u 0.5'].all.copyAlpha === 1, r['u 0.5'].all);
  // the alpha over the glide
  const al = r.alpha = [];
  for (let k = 1; k < 20; k++) { await ev(`__cmwSteps({ glideSheets: 0, x: ${a + k / 20} }); 1`); await settled({ max: 60000 }); al.push((await carried()).copyAlpha); }
  ok(`${name}: the copies' alpha never falls from u = 0.05 to 0.95, and is 1 from u = 0.5 on`, al.every((v, k) => typeof v === 'number' && (k === 0 || v >= al[k - 1]) && (k < 9 || v === 1)), al);
  // one blend where the copy shows, at u = 1/4
  await at(a + 0.25, 0, 'f25');
  await ev('__cmwSteps({ glideFade: 1 }); 1'); await at(a + 0.25, 0, 'a25');
  await ev('__cmwSteps({ glideFade: 0 }); 1'); await at(a + 0.25, 0, 'p25');
  await ev('__cmwSteps({ glideFade: null }); 1');
  const bl = r.blend = await blend('f25', 'a25', 'p25');
  ok(`${name}, u = 0.25: where the copy shows, the frame is the half-and-half blend of it opaque and of none (at most ${BLEND_SHARE} over ${BLEND_TOL} apart)`, bl.n > 1000 && bl.share <= BLEND_SHARE, bl);
  const arr = r.arrival = { all: await compare(`u${1 - NEAR}`, 'pb'), one: await compare(`k${1 - NEAR}`, 'pb') };
  ok(`${name}, u = ${1 - NEAR}: the frame is plane ${b} parked (within ${END_FRAC})`, !!arr.all && arr.all.frac <= END_FRAC, arr);
  ok(`${name}, u = ${1 - NEAR}: the control is at least ${MISS} further from it`, !!arr.all && !!arr.one && arr.one.frac >= arr.all.frac + MISS, arr);
  // the seam: no gap where the two sheets meet, at u = 1/2 and 1 − NEAR, against the frame without the seams' surfaces
  for (const u of [0.5, 1 - NEAR]) {
    // (the cut's on-screen length: the slit of the box's own cells at the cut, a cell wide)
    await ev('GLR._lw = { noBand: true }; __cmwSteps({ glideSeams: 0 }); 1');
    await at(a + u, 0, `bns${u}`);
    await ev('__cmwSteps({ glideSeams: 1 }); 1');
    await at(a + u, 0, `bs${u}`);
    await ev('GLR._lw = {}; __cmwSteps({ glideSeams: 0 }); 1');
    await at(a + u, 0, `ns${u}`);
    await ev('__cmwSteps({ glideSeams: 1 }); 1');
    await at(a + u, 0, `s${u}`);
    const g = r[`seam ${u}`] = { seams: await gap(`s${u}`, 'pb'), none: await gap(`ns${u}`, 'pb'), slit: await gap(`ns${u}`, `s${u}`), slitPx: await apartPx(`ns${u}`, `s${u}`), cutLen: (await apartPx(`bns${u}`, `bs${u}`)).len };
    ok(`${name}, u = ${u}: the seams' surfaces only add surface (at most ${SEAM_GAP} px bare that the frame without them covers)`, g.slit.reverse <= SEAM_GAP, g);
    ok(`${name}, u = ${u}: the control, without them: the slit along the seam, at least half the cut's on-screen length (${(g.cutLen / 2).toFixed(0)} px) apart from the frame with them (got ${g.slitPx.n}; ${g.slit.n} of them bare)`, g.cutLen > 0 && g.slitPx.n >= g.cutLen / 2, g);
    if (u !== 0.5) {
      ok(`${name}, u = ${u}: against plane ${b} parked, the frame with the seams is bare no more often than without them, and at most ${ARRIVE_BARE} px`, g.seams.n <= g.none.n && g.seams.n <= ARRIVE_BARE, g);
      ok(`${name}, u = ${u}: against plane ${b} parked, at most ${INNER_BARE} px bare inside the surface (the arg line along the cut's image drawn in colour)`, g.seams.inner <= INNER_BARE, g.seams);
      g.over = await over(`s${u}`, `ns${u}`, 'pb');
      ok(`${name}, u = ${u}: the seams' surfaces draw over at most ${OVER_MAX} px where the frame without them is plane ${b} parked (left out: ${g.over.excluded} px within ${OVER_NEAR} px of its bare ones, at most the cut's on-screen length, ${g.cutLen.toFixed(0)}, and ${g.over.exMax} levels from plane ${b}, at most ${OVER_EDGE})`, g.over.n <= OVER_MAX && g.over.excluded <= g.cutLen && g.over.exMax <= OVER_EDGE, g.over);
      g.shaded = await shaded(`ns${u}`, 'pb');
      ok(`${name}, u = ${u}: without the seams, at most ${SHADE_MAX} px of the surface are shaded darker than plane ${b} parked (more than ${SHADE_TOL} in every channel)`, g.shaded.n <= SHADE_MAX, g.shaded);
    }
  }
  await ev('__cmwSteps({ glideSeams: 1 }); 1');
  await ev('__cmwSteps({ glideSheets: 0 }); 1');
}
// ---- the arrival at the page's default window: the copy's far patches ----
{
  const r = info.wide = {};
  await open([ROOT], false, 1, WIDE);
  ok(`square root, s = ${WIDE}: plane 1 parked is still`, await grab('wpb'), null);
  await ev('__cmwSteps({ go: 0, now: true }); 1');
  await settled({ max: 60000 });
  r.frame = await at(1 - NEAR, 0, 'wide');
  r.arrival = await compare('wide', 'wpb');
  r.bare = await gap('wide', 'wpb');
  ok(`square root, s = ${WIDE}, u = ${1 - NEAR}: the frame is plane 1 parked (within ${END_FRAC}), the copy's far corners drawn`, !!r.arrival && r.arrival.frac <= END_FRAC, r);
  const bareMax = WIDE_BARE * (await ev('window.devicePixelRatio || 1'));
  ok(`square root, s = ${WIDE}, u = ${1 - NEAR}: bare where plane 1 parked has surface at most ${bareMax} px (no slit along the cut past the box)`, r.bare.n <= bareMax, r);
  // (the cut's image where a copy meets the principal surface, in the outer far ring: there the walls' torn cell leaves a
  // gap the seams fill, a line where it is a pixel wide or more, and dashes where it misses pixel centres. The reference
  // is the same frame with the cell WIDE_WALL_REF each side of the wall)
  await ev(`__cmwSteps({ wallE: ${WIDE_WALL_REF} }); 1`);
  await settled({ max: 60000 });
  ok(`square root, s = ${WIDE}, u = ${1 - NEAR}, the walls' cell at ${WIDE_WALL_REF}: the frame is still`, await grab('wref'), null);
  await ev('__cmwSteps({ wallE: null }); 1');
  await settled({ max: 60000 });
  r.dashes = await ev(`(() => { const A = window.__heldPx.wide, B = window.__heldPx.wref; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${SPECKLE_TOL}) n++; return n; })()`);
  ok(`square root, s = ${WIDE}, u = ${1 - NEAR}: where a copy meets the principal surface along the cut the seams fill a whole line: at most ${WIDE_DASHES} px apart from the frame with the walls' cell at ${WIDE_WALL_REF}`, r.dashes <= WIDE_DASHES, { dashes: r.dashes });
  await ev('__cmwSteps({ glideSheets: 0 }); 1');
}
// ---- At rest, plane z with the square root's colours (Im √z, torn along the cut): the shading beside the cut ----
// Across the negative real axis ∂(Im √z)/∂y is 0 (√z is imaginary there), so each piece's slope, and its shading, is the
// same just beside the cut (y = ±REST_NEAR) as a little further off (±REST_FAR). The median over Re z of how much darker
// the surface is beside it (the channels' mean) is at most REST_SHADE on the lower piece; the upper piece is the
// control. (The shading's occlusion reads the heights about a vertex only on its own piece: across the cut, the upper
// piece's would shade the lower piece's edge)
{
  const REST_NEAR = 0.005, REST_FAR = 0.05, r = info.rest = {};
  await open([ROOT], false, 0);
  const side = async (s) => JSON.parse(await ev(`(() => { const cv = document.getElementById('canvasL'), k = cv.width / cv.getBoundingClientRect().width, g = cv.getContext('2d');
    const lum = (x, y) => { const p = __cmwLandSurfacePx(x, y); if (!p) return null; const d = g.getImageData(Math.round(p[0] * k), Math.round(p[1] * k), 1, 1).data; return (d[0] + d[1] + d[2]) / 3; };
    const ds = [];
    for (let i = 0; i <= 17; i++) { const x = -(0.1 + 0.02 * i), a = lum(x, ${s} * ${REST_NEAR}), b = lum(x, ${s} * ${REST_FAR}); if (a != null && b != null) ds.push(b - a); }
    ds.sort((p, q) => p - q);
    return JSON.stringify({ n: ds.length, median: ds.length ? +ds[ds.length >> 1].toFixed(1) : null, ds: ds.map((d) => +d.toFixed(1)) }); })()`));
  r.lower = await side(-1); r.upper = await side(1);
  ok(`at rest, plane z with Im √z: beside the cut the lower piece is no darker than a little off it (median at most ${REST_SHADE})`, r.lower.n >= 14 && r.lower.median <= REST_SHADE, r);
  ok(`at rest, plane z with Im √z (control): the upper piece beside the cut likewise (median at most ${REST_SHADE})`, r.upper.n >= 14 && r.upper.median <= REST_SHADE, r);
}
// ---- Inside regions: an annulus under the square root ----
{
  const ns = 'landcopiesin' + Date.now(), r = info.inside = {};
  await loadView('steps', ns, { shapes: [{ id: 'a1', kind: 'annulus', c: [0, 0], r1: 0.5, r2: 2, ci: 0, visible: true }], steps: [ROOT], srcView: { cx: 0, cy: 0, s: 90 } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSteps({ scope: 'in', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  for (const u of [0.5, 1 - NEAR]) {
    const c = r[`u ${u}`] = await at(u, 0, `in${u}`);
    ok(`Inside regions, u = ${u}: a carried frame of the principal sheet's image of the region alone (no copy)`, c.s === 0 && c.copies === 0, c);
  }
}
// the Landscape's Opacity slider (display options) set to a
const setOpacity = async (a) => {
  if (!(await ev(`!!document.querySelector('#popHost #opacityRange')`))) {
    await ev(`document.querySelector('.pane-head .opts-btn[aria-label="Display options"]').click(); 1`);
    await settled({ max: 15000, until: `!!document.querySelector('#popHost #opacityRange')` });
  }
  await ev(`(() => { const r = document.querySelector('#popHost #opacityRange'); r.value = '${a}'; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
  await settled({ max: 60000 });
};
// ---- the page's own heights (log |F|) and window: no speckle where the copy lies in the principal surface's place ----
{
  const r = info.modulus = {};
  // (apart: the pixels over SPECKLE_TOL apart between the kept frames a and b; apartSurface: those of them where both
  // show surface (saturation over SAT); isolated: those with at most two of their eight neighbours apart)
  const speckle = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width, H = A.length / 4 / W;
    const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT};
    const D = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) { const i = 4 * k; D[k] = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${SPECKLE_TOL} ? 1 : 0; }
    let n = 0, all = 0, surf = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!D[k]) continue; all++; if (!sat(A, 4 * k) || !sat(B, 4 * k)) continue; surf++; const m = D[k - W - 1] + D[k - W] + D[k - W + 1] + D[k - 1] + D[k + 1] + D[k + W - 1] + D[k + W] + D[k + W + 1]; if (m <= 2) n++; }
    return { isolated: n, apart: all, apartSurface: surf }; })()`);
  await loadView('steps', 'landcopiesabs' + Date.now(), { shapes: [], steps: [ROOT], sheets: false });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  r.height = await ev('(document.querySelector("#heightSeg button[aria-pressed=true], #heightSeg button.on") || {}).dataset?.v || null');
  for (const u of [NEAR, 0.02, 0.05, 0.15]) {
    const all = await at(u, 0, `m${u}`);
    const one = await at(u, 1, `mk${u}`);
    const sp = r[`u ${u}`] = Object.assign({ copies: all.copies }, await speckle(`m${u}`, `mk${u}`));
    ok(`log |F| heights, u = ${u}: where both show surface, the frame with the other sheet's copy and the control differ in at most ${SPECKLE} isolated pixels (no speckle)`, all.copies >= 1 && sp.isolated <= SPECKLE, sp);
  }
  // the Landscape's Opacity (display options) at OPACITY: the relief's surfaces are layers that let the ones behind show
  // through (landLayers), the carried surface and its copies peeled with them. Once the copy has slid out of the principal
  // surface's place (u = 0.15) it is a layer of its own
  await setOpacity(OPACITY);
  // (where the copy lies in the principal surface's place, early in the glide, the two are one layer: the frame is the
  // control's but for a few pixels)
  for (const u of [NEAR, 0.02, 0.05]) {
    const all = await at(u, 0, `ma${u}`);
    await at(u, 1, `mka${u}`);
    const sp = r[`opacity ${OPACITY}, u ${u}`] = Object.assign({ copies: all.copies, layers: await ev('__cmwLandSheets().layers') }, await speckle(`ma${u}`, `mka${u}`));
    ok(`log |F| heights, opacity ${OPACITY}, u = ${u}: the copy lies in the principal surface's place and is one layer with it: the frame and the control differ in at most ${COVERED_ONCE[u]} pixels`, all.copies >= 1 && sp.layers > 1 && sp.apart <= COVERED_ONCE[u], sp);
    ok(`log |F| heights, opacity ${OPACITY}, u = ${u}: at most ${SPECKLE} of them isolated (no speckle)`, sp.isolated <= SPECKLE, sp);
    const th = r[`opacity ${OPACITY}, u ${u}, throat`] = { frame: await tipRow(`ma${u}`), control: await tipRow(`mka${u}`) };
    if (u !== NEAR) ok(`log |F| heights, opacity ${OPACITY}, u = ${u}: under the funnel's ring the principal surface's throat shows through the front wall as deep as with the copy: its tip within ${THROAT_TOL} px of the frame's, at least ${THROAT_MIN} px down the box`, th.frame !== null && th.control !== null && Math.abs(th.frame - th.control) <= THROAT_TOL && th.control >= THROAT_MIN, th);
  }
  {
    const u = 0.15, all = await at(u, 0, `ma${u}`);
    await at(u, 1, `mka${u}`);
    const sp = r[`opacity ${OPACITY}, u ${u}`] = Object.assign({ copies: all.copies, layers: await ev('__cmwLandSheets().layers') }, await speckle(`ma${u}`, `mka${u}`));
    ok(`log |F| heights, opacity ${OPACITY}, u = ${u}: the relief is drawn in layers, and the copy, slid out of the principal surface's place, shows as one: where both show surface, the frame and the control differ in at least ${SHOWS_MIN} pixels`, all.copies >= 1 && sp.layers > 1 && sp.apartSurface >= SHOWS_MIN, sp);
  }
  // (mid-glide the copy lies on the principal surface along a band, its far patch on the principal's: there too each
  // layer shows one surface or the other as a whole, not pixel by pixel)
  {
    const u = 0.5, all = await at(u, 0, `ma${u}`);
    await at(u, 1, `mka${u}`);
    const sp = r[`opacity ${OPACITY}, u ${u}`] = Object.assign({ copies: all.copies, layers: await ev('__cmwLandSheets().layers') }, await speckle(`ma${u}`, `mka${u}`));
    ok(`log |F| heights, opacity ${OPACITY}, u = ${u}: where both show surface, the frame with the other sheet's copy and the control differ in at most ${SPECKLE} isolated pixels (no speckle)`, all.copies >= 1 && sp.layers > 1 && sp.isolated <= SPECKLE, sp);
  }
  // Im heights: the other sheet's copy lies behind the principal surface and in front of it, and shows through it
  const imBtn = await ev(`(() => { const b = document.querySelector('#heightSeg button[data-v="im"]'); if (!b) return null; b.click(); return 1; })()`);
  await settled({ max: 60000 });
  ok('Im heights: the height control has an Im button, and it is pressed', imBtn === 1 && await ev(`(document.querySelector('#heightSeg button[aria-pressed=true], #heightSeg button.on') || {}).dataset?.v === 'im'`), { imBtn });
  await setOpacity(1);
  const opaque = await at(0.5, 0, 'mi1');
  await setOpacity(OPACITY);
  {
    const all = await at(0.5, 0, 'mi');
    await at(0.5, 1, 'mki');
    const sp = r['opacity Im, u 0.5'] = Object.assign({ copies: all.copies, layers: await ev('__cmwLandSheets().layers'), surface: all.surface, opaque: opaque.surface }, await speckle('mi', 'mki'));
    ok(`Im heights, opacity ${OPACITY}, u = 0.5: the copy shows through the principal surface: where both show surface, the frame and the control differ in at least ${THROUGH_MIN} pixels`, all.copies >= 1 && sp.layers > 1 && sp.apartSurface >= THROUGH_MIN, sp);
    ok(`Im heights, opacity ${OPACITY}, u = 0.5: the surface covers as many pixels as at opacity 1 (within ${COVER_TOL}: the front surface is not lost where two surfaces nearly meet)`, Math.abs(sp.surface - sp.opaque) <= COVER_TOL * sp.opaque, sp);
  }
  await setOpacity(1);
  await ev('__cmwSteps({ glideSheets: 0 }); 1');
}
return { pass: fails.length === 0, fails, info };
