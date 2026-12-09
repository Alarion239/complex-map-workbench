// A Landscape glide's seams with no band keep only where their pair tears at a cut (#3234), one seam a multivalued step
// (#3264). A seam (svGlideSeams) is a surface drawn again with one step's cut turned half a turn, continuous across that
// cut's image. When no band about the cut fits it (a cut off the axes; an All-at-once span's cut, a curve on plane z),
// it covers the whole box, and past its turned cut it is another sheet's surface, one no copy draws mid-glide (√'s
// other sheet continues there as sheet −1, the copy is sheet 1). Each such seam keeps a triangle only where its pair,
// the surface it is the turned twin of, has finite corners and an edge across a jump of the map (carryKeep's
// uSeamPair): the slit along the cut's image. Where the pair leaves a triangle out for a steep wall or a stretched edge,
// the seam leaves it out too: past its turned cut it is another sheet there, a flap no surface draws. Its work is
// confined to the tiles where its pair tears (carryTiles), which changes nothing it draws.
// The Landscape, Everywhere, Im heights, the colour plane the last plane, the pane's words off. SCENES (each glide held
// at u = MID, the copies opaque; at u = FADE, the sheet copies and their seams translucent, drawn after the relief with
// their depth pass's own program; and at u = NEAR for the departure):
// - square root with its cut at 60° (no band: off the axes), the step glide from plane z;
// - z³ − 3z then square root, All at once over plane z → plane 2 (no band: a span);
// - square root then logarithm, All at once over plane z → plane 2 (two multivalued steps: two seams a surface, 16 in
//   all); its outside and fill rows are information (info).
// Rows, each frame drawn with the seams and without them (__cmwSteps({ glideSeams: 0 })):
// - the seams add no surface outside the slit: the pixels more than DIFF_TOL apart (largest channel) further than SLIT_PAD
//   px from any pixel the frame without them leaves bare are at most OUTSIDE_MAX (102 on the span, lines where the slit
//   shows a surface behind it; 3 at the 60° cut; a seam keeping every triangle its pair leaves out adds 3806 on the span,
//   another sheet's flaps); at FADE at most OUTSIDE_FADE_MAX (a seam whose depth pass ignored its pair adds 1851 at the
//   60° cut and 18243 on the span);
// - the seams fill some of the slit: they cover at least FILL_MIN pixels the frame without them leaves bare;
// - no seam reads another surface than its pair: each seam drawn, every (surface, step), read its pair's tears from the
//   textures the pair drew with, on grids of its own sizes (render3D.carried.seamPairs), a sheet copy's pair among them;
// - at FADE the translucent copies' depth pass drew with its depth-only program, landCarryZ (render3D.carried.copyDepth);
// - the seams' tiles change nothing: the frame drawn without them (GLR._lw.seamTiles 0) is the frame with them, byte for
//   byte; and the control, the tiles read one tile along x (seamTiles 'shift', carryTiles' uTilesFault 2), loses at
//   least SHIFT_LOSS pixels of the seams' fill or puts more than OUTSIDE_MAX outside the slit (gated). A point's own tile alone (seamTiles 'near0') is information: few
//   cells by a slit lie on a tile's edge, so it changes a few bytes or none;
// - the warm frame (GLR.drawLandWarm) of a frame with seams deletes every texture it makes, the seams' tiles too;
// - the departure, u = NEAR, is plane z parked, at most END_FRAC apart (an opaque seam over the whole box would show the
//   other sheet from the first frame: 5.5 % apart);
// - the seams drawn on their live tiles alone (instanced, #3346) are the seams drawn whole (GLR._lw.seamInst 0), byte for
//   byte, held and in motion; and so is the first place from LIVE_FROM on where a seam's live tiles change;
// - a frame with seams reads back once (every readPixels counted over READ_FRAMES frames, the seams' tiles' one read), and
//   draws its seams' live tiles instanced (drawArraysInstanced counted: the control that the frames drew them);
// - no draw renders into a texture bound to a unit its program samples (the console's "Feedback loop" message);
// - the same frame as a glide in motion draws it (held_frames' asInMotion when it is there; else the frame itself): the
//   seams draw the same, so the rows above hold there too.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const HF = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { grab, compare, wordsOff } = HF;
const NEAR = 1e-4, MID = 0.55, OFF = 1e-3, FADE = 0.3;   // (FADE: the sheet copies and their seams translucent, under SV_FADE_END)
const LIVE_FROM = 0.3, LIVE_TO = 0.8, LIVE_STEP = 0.05;   // the places scanned for a tile turning live
const READ_FRAMES = 4;                // frames whose reads back are counted
const END_FRAC = 0.01;                // the departure's share of pixels apart from plane z parked, at most
const DIFF_TOL = 32;                  // levels (0..255, largest channel): held_frames' tolerance
const SLIT_PAD = 2;                   // px about the slit (the pixels the frame without the seams leaves bare) that are its own
const OUTSIDE_MAX = 150;              // pixels further from it that the seams change, at most
const OUTSIDE_FADE_MAX = 400;         // the same at u = FADE (225 on the span, 28 at the 60° cut: a translucent copy's slit,
                                      // over the principal surface, filled by its translucent seam)
const FILL_MIN = 50;                  // pixels of the slit the seams cover, at least (124 on the span, 527 at the 60° cut)
const SHIFT_LOSS = 10;                // pixels of that fill the tiles read one tile along lose, at least, or they put more than
                                      // OUTSIDE_MAX outside the slit (√ 60° loses 463, √ → log 92; the span loses 7 and puts
                                      // 10061 outside)
const SAT = 30;                       // a surface pixel's saturation (max − min channel) is over it; floor and paper are grey
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const SCENES = [
  { name: 'square root, cut at 60°, step glide', steps: [step('root', { n: 2, cut: 60 })], scale: 300, at: (u) => ({ order: 'step', span: null, x: u }) },
  { name: 'z³ − 3z then square root, All at once', steps: [step('custom', { expr: 'z^3-3z', cut: 180 }), step('root', { n: 2, cut: 180 })], scale: 300, at: (u) => ({ order: 'all', span: [0, 2], x: 2 * u }) },
  { name: 'square root then logarithm, All at once', steps: [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })], scale: 75, at: (u) => ({ order: 'all', span: [0, 2], x: 2 * u }), info: true },
];
await view(1440, 900, false, false);
// (the pixels where tag shows surface and ref is bare: fill; where the two are more than DIFF_TOL apart further than SLIT_PAD
// px from any pixel ref leaves bare: outside)
const split = (tag, ref) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(tag)}], B = window.__heldPx[${JSON.stringify(ref)}];
  const W = document.getElementById('canvasL').width, n = A.length / 4, H = n / W, slit = new Uint8Array(n);
  const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT};
  let fill = 0, outside = 0;
  for (let k = 0, i = 0; k < n; k++, i += 4) {
    if (sat(B, i)) continue;
    if (sat(A, i)) fill++;
    const x = k % W, y = (k - x) / W;
    for (let v = Math.max(0, y - ${SLIT_PAD}); v <= Math.min(H - 1, y + ${SLIT_PAD}); v++) for (let u = Math.max(0, x - ${SLIT_PAD}); u <= Math.min(W - 1, x + ${SLIT_PAD}); u++) slit[v * W + u] = 1;
  }
  for (let k = 0, i = 0; k < n; k++, i += 4) if (!slit[k] && Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${DIFF_TOL}) outside++;
  return { fill, outside }; })()`);
const held = async (o, tag) => {
  await ev(`__cmwSteps(${JSON.stringify(o)}); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
};
// (the bytes two kept frames differ in)
const bytes = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}]; let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return n; })()`);
// (the frame held at o with the tiles' test hook lw added to GLR._lw, which is put back after (a frame in motion keeps its
// own switch there, held_frames' asInMotion): drawn again from a place OFF away, as the hook alone draws nothing)
const withTiles = async (o, lw, tag) => {
  await ev(`window.__wtLw = GLR._lw; GLR._lw = Object.assign({}, GLR._lw || {}, ${JSON.stringify(lw)}); 1`);
  await held(Object.assign({}, o, { x: o.x + OFF }), `${tag} near`);
  await held(o, tag);
  await ev('GLR._lw = window.__wtLw; 1');
};
for (const c of SCENES) {
  const r = info[c.name] = {};
  await loadView('steps', 'seampair' + Date.now(), { shapes: [], steps: c.steps, sheets: false, srcView: { cx: 0, cy: 0, s: c.scale } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  // (the last frame the Landscape drew, its state st, for the warm frame's row below)
  await ev('(() => { const d0 = GLR.drawLandscape; GLR.drawLandscape = (st) => { window.__landSt = st; return d0(st); }; return 1; })()');
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
  await settled({ max: 60000 });
  ok(`${c.name}: plane z parked is still`, await grab(`${c.name} pa`), null);
  // (the frame as a glide in motion draws it, where held_frames has asInMotion; the held frame alone otherwise)
  const reads = HF.asInMotion ? [['held', null], ['moving', { land: true }]] : [['held', null]];
  for (const [how, o] of reads) {
    for (const u of [MID, FADE]) {
      const read = async (tg) => {
        await held(Object.assign(c.at(u), { glideSeams: null }), `${tg} seams`);
        const cr = JSON.parse(await ev('JSON.stringify((({ seamPairs, copyDepth }) => ({ seamPairs, copyDepth }))(__cmwLandCarry() || {}))'));
        const pairs = cr.seamPairs || [];
        const verts = JSON.parse(await ev('JSON.stringify((__cmwLandCarry() || {}).seamVerts || null)'));
        await withTiles(c.at(u), { seamInst: 0 }, `${tg} whole`);
        const whole = await bytes(`${tg} whole`, `${tg} seams`);
        await held(Object.assign(c.at(u), { glideSeams: 0 }), `${tg} bare`);
        await ev('__cmwSteps({ glideSeams: null }); 1');
        return Object.assign(await split(`${tg} seams`, `${tg} bare`), { pairs: pairs.length, disagree: pairs.filter((p) => !p.agree).length, pairList: pairs, copyDepth: cr.copyDepth ?? null, whole, verts });
      };
      const at = `u = ${u} (${how})`;
      const got = (r[how] = r[how] || {})[u] = o ? (await HF.asInMotion(read, Object.assign({ tag: `${c.name} ${how} ${u}` }, o))).moving : await read(`${c.name} ${how} ${u}`);
      const most = u === FADE ? OUTSIDE_FADE_MAX : OUTSIDE_MAX;
      if (!c.info) ok(`${c.name}, ${at}: the seams change the frame further than ${SLIT_PAD} px from the slit in at most ${most} pixels`, got.outside <= most, got);
      if (!c.info) ok(`${c.name}, ${at}: the seams fill at least ${FILL_MIN} pixels of the slit`, got.fill >= FILL_MIN, got);
      ok(`${c.name}, ${at}: every seam drawn read its pair's tears from the textures the pair drew with`, got.pairs > 0 && got.disagree === 0, got);
      ok(`${c.name}, ${at}: the seams read include a sheet copy's pair (pair 1 or more)`, got.pairList.some((p) => p.pair >= 1), got.pairList);
      ok(`${c.name}, ${at}: the seams drawn on their live tiles alone are the seams drawn whole, byte for byte`, got.whole === 0, got);
      if (u === FADE) ok(`${c.name}, ${at}: the translucent copies' depth pass drew with its depth-only program (landCarryZ)`, got.copyDepth === 'landCarryZ', got.copyDepth);
    }
  }
  // (the seams' tiles: drawn with them, without them, read one tile along, and with each point's own tile alone)
  const t = r.tiles = {}, tg = `${c.name} tiles`;
  await withTiles(c.at(MID), {}, `${tg} on`);
  await withTiles(c.at(MID), { seamTiles: 0 }, `${tg} off`);
  await withTiles(c.at(MID), { seamTiles: 'shift' }, `${tg} shift`);
  await withTiles(c.at(MID), { seamTiles: 'near0' }, `${tg} near0`);
  t.off = await bytes(`${tg} off`, `${tg} on`);
  t.shift = Object.assign(await split(`${tg} shift`, `${c.name} held ${MID} bare`), { bytes: await bytes(`${tg} shift`, `${tg} on`) });
  t.near0 = await bytes(`${tg} near0`, `${tg} on`);
  ok(`${c.name}, u = ${MID}: the frame with the seams' tiles is the frame without them, byte for byte`, t.off === 0, t);
  ok(`${c.name}, u = ${MID}: the control, the tiles read one tile along, loses at least ${SHIFT_LOSS} pixels of the seams' fill or puts more than ${OUTSIDE_MAX} outside the slit`, t.shift.bytes > 0 && (r.held[MID].fill - t.shift.fill >= SHIFT_LOSS || t.shift.outside > OUTSIDE_MAX), Object.assign({ fill: r.held[MID].fill }, t));
  // (the warm frame, GLR.drawLandWarm, drawing this frame on grids of its own: every texture it makes is deleted after it,
  // the seams' tiles too)
  await held(c.at(MID), `${c.name} warm`);
  r.warm = await ev(`(() => { const st = window.__landSt; if (!st || !st.carry) return null;
    const p = WebGL2RenderingContext.prototype, c0 = p.createTexture, d0 = p.deleteTexture, made = new Set();
    p.createTexture = function () { const t = c0.call(this); made.add(t); return t; };
    p.deleteTexture = function (t) { made.delete(t); return d0.call(this, t); };
    let drew = false;
    try { drew = !!GLR.drawLandWarm(st); } finally { p.createTexture = c0; p.deleteTexture = d0; }
    return { drew, seams: (st.carry.copies || []).filter((cp) => cp.seam).length, left: made.size }; })()`);
  ok(`${c.name}, u = ${MID}: the warm frame (GLR.drawLandWarm) deletes every texture it makes, the seams' tiles too`, !!r.warm && r.warm.drew && r.warm.seams > 0 && r.warm.left === 0, r.warm);
  // (a tile turning live mid-glide: the first place from LIVE_FROM on, LIVE_STEP apart, where the seams' live tiles
  // change, drawn on them alone and whole)
  let prev = null;
  r.live = null;
  for (let u = LIVE_FROM; u <= LIVE_TO + 1e-9 && !r.live; u += LIVE_STEP) {
    await held(c.at(u), `${c.name} live`);
    const lv = JSON.stringify((JSON.parse(await ev('JSON.stringify((__cmwLandCarry() || {}).seamLive || null)')) || []));
    if (prev != null && lv !== prev) {
      await withTiles(c.at(u), { seamInst: 0 }, `${c.name} live whole`);
      r.live = { u, bytes: await bytes(`${c.name} live whole`, `${c.name} live`) };
    }
    prev = lv;
  }
  ok(`${c.name}: where a seam's tile turns live mid-glide, its live tiles alone draw the frame its whole grid does, byte for byte`, !!r.live && r.live.bytes === 0, r.live);
  // (the reads back a frame makes, every readPixels: the seams' tiles' one)
  // (and the instanced draws, the control that the frames drew their seams' live tiles)
  await held(c.at(MID), `${c.name} reads`);
  r.reads = await ev(`(async () => { const p = WebGL2RenderingContext.prototype, o = p.readPixels, oi = p.drawArraysInstanced; let n = 0, m = 0;
    p.readPixels = function (...a) { n++; return o.apply(this, a); };
    p.drawArraysInstanced = function (...a) { m++; return oi.apply(this, a); };
    const raf = () => new Promise((f) => requestAnimationFrame(() => f()));
    try { for (let k = 0; k < ${READ_FRAMES}; k++) { __cmwHideStrokes(true); await raf(); await raf(); } } finally { p.readPixels = o; p.drawArraysInstanced = oi; }
    return { reads: n / ${READ_FRAMES}, inst: m / ${READ_FRAMES} }; })()`);
  ok(`${c.name}: a frame with seams reads back once (every readPixels counted), and draws its seams' live tiles instanced`, r.reads.reads === 1 && r.reads.inst > 0, r.reads);
  await held(c.at(NEAR), `${c.name} dep`);
  const dep = r.departure = await compare(`${c.name} dep`, `${c.name} pa`);
  ok(`${c.name}, u = ${NEAR}: the frame is plane z parked (within ${END_FRAC})`, !!dep && dep.frac <= END_FRAC, dep);
  const loops = (await logs()).filter((l) => /feedback loop/i.test(l.m || ''));
  ok(`${c.name}: no draw found a texture it renders into on a unit it samples (no "Feedback loop" message)`, loops.length === 0, loops.slice(0, 3));
}
return { pass: fails.length === 0, fails, info };
