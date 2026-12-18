// No speckles along a cut's image in a glide frame of the carried meshes (#3244). The Logarithm of an annulus, the square root
// and the square root with its cut turned to 60° (a saved state), the steps view's colour layer alone (bare: no lines, paths
// or strokes) at u = GLIDE_U, the carried meshes' frame (__cmwForceForward(['__svGlide'])) against the exact frame (the
// inverse pass) at the same u, in the view as it opens and ZOOM times about the cut's image (the logarithm on a desk's pane and a
// phone's, the others on the desk's):
// a speck is a pixel more than SPECK_LEVELS off the exact frame in some channel where the exact frame is smooth about it (its
// 3 x 3 varies by under SMOOTH_LEVELS in each channel). The logarithm's frame has none, and so have the other two scenes, and z^(1/3) and z^(1/4), whose copies' lips border other copies, at the u named below.
// The meshes of a sheet's copy draw a pixel along the lip it shares with the chain as it is with a wrong colour (its source
// point is read past the lip's chord) in front of the strip's right one, which the layers composite at the opacity; the copy's
// meshes leave those pixels to the strip, as the chain's own do (svStripLip).
// The strips' quads (src/gl/03-carry-strip.js) meet along edges set off by one miter normal a joint, which leaves no
// hairline or wedge between them for turns of the lip's image up to TURN_MAX degrees (151° for the limit 4). The tested
// scenes' lips are straight rays (turn 0): the largest turn between consecutive segments, by the strips' own segments, on
// every sheet and both lips, is read and held to TURN_MAX so that a scene whose lips turn faster has the miter limit
// reconsidered.
// Controls: the same count without the strips (__cmwSteps({ strip: 0 })) is over CONTROL_MIN on the logarithm at the desk's
// zoom, so the count sees what the strips leave to the meshes.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const names = exampleNames();
// (u of the glide frame, as steps_cut_read's: at u = 1/2 the logarithm's copies k and k + 2 lie alike; ZOOM: the zoom of the
// second view; the cut's image: the point of the plane the view is zoomed about, the image of the source cut's upper lip)
// (CONTROL_MIN: the count without the strips, which leave the pixels along a lip to the meshes, is about 710 at the desk's ×4)
const GLIDE_U = 0.4, ZOOM = 4, SPECK_LEVELS = 12, SMOOTH_LEVELS = 14, CONTROL_MIN = 100;
// (the logarithm at the desk's zoom at these u too: at some u a copy's mesh fragment past its sheet's chord, whose source point is
// across the cut's ray, lies in front of the strip's pixel unless the yield takes its lip from the triangle's side, not from that
// point's; two in about forty of this scene's u show it at the desk's pane, and TIE_U holds the one GLIDE_U does not cover)
const TIE_U = [0.37];
// (the roots, whose sheets past the second have lips that border other copies: such a lip is stripped in a frame that is not coarse
// (svStripFine), where the meshes' chords leave a sliver the sheet behind shows through, 2 to 4 px wide for z^(1/4) at u 0.7 and
// 0.8 and 18 specks for z^(1/3) at u 0.8 with no strip there. Read at ×1 on both views, and at ×4 and ×1/4 about the cut's image on the
// desk's: the frame is the strips' (its gate open, copy lips drawn), and the pixels within ROOT_R(z) CSS px of the image of w = 0 (a wedge along the lips that grows with the zoom: 80 px at ×4 and dpr 1; ×1 and ×1/4 have none at dpr 1 and at dpr 2 one 15 px deep), where the
// sheets meet and the cells stretch (steps_cut_read's branch rows), are not counted: z^(1/4) at ×4 has some there, which are not the strips'. At dpr 2 the ×1 frames keep 17, 81 and 10 specks, all within 15 CSS px of w = 0 and none beyond 100)
const ROOT = (n) => ({ name: `z^(1/${n})`, state: { steps: [{ type: 'root', params: { n, cut: 180 }, on: true }] }, cut: 180 });
const ROOT_R = (z) => (z > 1 ? 160 : 20);
const ROOTS = [[ROOT(4), 0.7], [ROOT(4), 0.8], [ROOT(3), 0.8]];
// (the strips' constants are read from the source: STRIP_MITER_MAX and STRIP_OFF, the lips' offset from the cut's ray in
// radians, from src/gl/03-carry-strip.js; SV_STRIP_N, the segments of a lip, SV_STRIP_R, their |z| range over the pane's
// half diagonal in plane units, and SV_STRIP_LIM, the longest segment kept over the pane's larger side, from
// src/app/19-steps-strip.js. TURN_MAX is the turn the miter's limit reaches: 2 acos(1 / STRIP_MITER_MAX) degrees)
const read = (file, re, what) => {
  const m = re.exec(fs.readFileSync(path.join(DIR, '..', '..', 'src', file), 'utf8'));
  if (!m) throw new Error(`${what} is not in src/${file}`);
  return JSON.parse(m[1]);
};
const STRIP_MITER_MAX = read('gl/03-carry-strip.js', /STRIP_MITER_MAX = ([\d.]+),/, 'STRIP_MITER_MAX');
const STRIP_OFF = read('gl/03-carry-strip.js', /STRIP_OFF = ([\d.e-]+);/, 'STRIP_OFF');
const STRIP_N = read('app/19-steps-strip.js', /SV_STRIP_N = (\d+)/, 'SV_STRIP_N');
const STRIP_R = read('app/19-steps-strip.js', /SV_STRIP_R = (\[[^\]]+\])/, 'SV_STRIP_R');
const STRIP_LIM = read('app/19-steps-strip.js', /SV_STRIP_LIM = ([\d.]+)/, 'SV_STRIP_LIM');
const TURN_MAX = 2 * Math.acos(1 / STRIP_MITER_MAX) * 180 / Math.PI;
const SPECK_MAX = 0;
const SCENES = [
  { name: 'Logarithm of an annulus', example: 'Logarithm of an annulus', cut: 180, phone: true },
  { name: 'Square root and its sheets', example: 'Square root and its sheets', cut: 180, phone: false },
  { name: 'Square root, its cut turned to 60°', state: { steps: [{ type: 'root', params: { n: 2, cut: 60 }, on: true }] }, cut: 60, phone: false },
];
const VIEWS = [['desk', 1440, 900, false], ['phone', 390, 844, true]];
// (the steps view opened on scene c, the colour plane at T = 1 for a saved state)
const open = async (c, tag) => {
  if (c.state) await loadView('steps', `${tag}${Date.now()}`, c.state);
  else await go(`http://localhost:${PORT}/test.html?view=steps&ns=${tag}${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
  if (c.state) await ev('__cmwSteps({ T: 1 }); 1');
  else await ev(`__cmwExample(${names.indexOf(c.example)}); 1`);
  await settled({ max: 20000 });
};
// (the frame kept once the redraw the change asked for has run, the programs are linked and the steps view's fix-up of the
// shapes' meshes is in (__cmwSvFixed()): a mesh frame read before it is the frame without it)
// (the frame is not coarse: the steps view's fix-up in and no preimage grid still asked of its idle job, with the rest of what the
// view waits for, so the frame the strips draw is the one that stays)
const READY = '__cmwSvFixed() && __cmwStripFrame().want === 0 && __cmwSteps().ready.ready';
// (READY is what the jobs have done: the frame the strips last drew is the fine one only once the draw after the fix-up's end has run,
// so the frames read wait for the drawn frame not to be coarse too, a wait that fails closed when no such frame comes)
const FINE = `${READY} && __cmwStripFrame().fine`;
const keep = async (what, tag) => {
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const s = await settled({ max: 120000, until: FINE });
  ok(`${what}, with the fix-up in`, await ev('__cmwSvFixed()') === true, s);
  ok(what, await grab(tag), null);
};
// the view zoomed z times about the point at of plane L, by wheel turns there (14-interaction.js's wheel, deltaY zooms by
// exp(-0.0016 deltaY)), once clipWin is settled
const zoomAbout = async (at, z) => {
  const s0 = (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
  for (let k = 0; k < 8; k++) {
    const left = z * s0 / (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
    if (z > 1 ? left < 1.01 : left > 0.99) break;
    const p = await evJson(`JSON.stringify(__cmwW2S('L', ${at[0]}, ${at[1]}))`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p[0], y: p[1], deltaX: 0, deltaY: -Math.log(z > 1 ? Math.min(left, 4) : Math.max(left, 0.25)) / 0.0016 });
    await settled({ max: 20000 });
  }
  await settled({ max: 30000, until: '!__cmwClipWin().pending' });
};
// the specks of the kept mesh frame against the kept exact frame, leaving out the pixels within skip[2] of [skip[0], skip[1]] (none by
// default): { n, at: the first few [x, y, levels off] }
const SPECKS = (skip) => `(() => {
  const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, M = window.__heldPx.mesh, E = window.__heldPx.exact, at = [];
  const SK = ${JSON.stringify(skip || null)};
  let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = 4 * (y * W + x), d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
    if (d <= ${SPECK_LEVELS}) continue;
    if (SK && Math.hypot(x - SK[0], y - SK[1]) < SK[2]) continue;
    let smooth = true;
    for (let ch = 0; ch < 3 && smooth; ch++) {
      let lo = 255, hi = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = E[4 * ((y + dy) * W + x + dx) + ch]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo >= ${SMOOTH_LEVELS}) smooth = false;
    }
    if (!smooth) continue;
    n++;
    if (at.length < 8) at.push([x, y, d]);
  }
  return { n, at };
})()`;
// the pixels of the kept mesh frame more than SPECK_LEVELS off the kept exact frame, smooth about them or not, within box [x0, y0, x1, y1]
// of the canvas: { n, max: the most levels off }
const OFF = (box) => `(() => {
  const cv = document.getElementById('canvasL'), W = cv.width, M = window.__heldPx.mesh, E = window.__heldPx.exact, B = ${JSON.stringify(box)};
  let n = 0, max = 0;
  for (let y = B[1]; y <= B[3]; y++) for (let x = B[0]; x <= B[2]; x++) {
    const i = 4 * (y * W + x), d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
    if (d > ${SPECK_LEVELS}) { n++; max = Math.max(max, d); }
  }
  return { n, max };
})()`;
// the largest turn between two consecutive segments of a lip's image, in degrees, over the sheets the frame draws and both lips,
// the segments the strips draw (finite and over a pixel's length 0, up to STRIP_LIM of the pane's larger side)
const TURNS = (c, u) => `(() => {
  const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, win = __cmwSteps().win;
  const th = ${c.cut} * Math.PI / 180, hi = __cmwSteps().glide.b, lim = ${STRIP_LIM} * Math.max(cv.width, cv.height);
  const R = Math.hypot(rc.width, rc.height) / 2 / win[2], r0 = ${STRIP_R[0]} * R, r1 = ${STRIP_R[1]} * R;
  const dev = (w) => { const p = __cmwW2S('L', w[0], w[1]); return [(p[0] - rc.left) * k, (p[1] - rc.top) * k]; };
  let max = 0, at = null, n = 0;
  for (let sh = 0; sh < 8; sh++) {
    const spec = Object.assign({ mode: 1, base: 0, hi, t: ${u} }, sh ? { sheet: sh } : {});
    for (const e of [${STRIP_OFF}, -${STRIP_OFF}]) {
      const pts = [];
      for (let i = 0; i <= ${STRIP_N}; i++) { const r = r0 * Math.pow(r1 / r0, i / ${STRIP_N}); pts.push([r * Math.cos(th + e), r * Math.sin(th + e)]); }
      const ws = __cmwEval('cpuMap', spec, pts);
      if (!ws) break;
      const P = ws.map((w) => (w && isFinite(w[0]) && isFinite(w[1]) ? dev(w) : null));
      for (let i = 1; i < ${STRIP_N}; i++) {
        const a = P[i - 1], b = P[i], d = P[i + 1];
        if (!a || !b || !d) continue;
        const u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - b[0], d[1] - b[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
        if (!(lu > 0 && lv > 0 && lu <= lim && lv <= lim)) continue;
        n++;
        const t = Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (lu * lv)))) * 180 / Math.PI;
        if (t > max) { max = t; at = [sh, e > 0 ? '+' : '-', i, +lu.toFixed(2), +lv.toFixed(2)]; }
      }
    }
  }
  return { max: +max.toFixed(1), at, n };
})()`;
// the specks of scene c in view vp at zoom z (1 or ZOOM about the image of the cut's upper lip), strip: __cmwSteps's
const count = async (c, tag, z, strip, u = GLIDE_U, branchR = 0, box = null) => {
  await open(c, 'specks');
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); 1");
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', park: ${u} }); 1`);
  await keep(`${tag}: the exact frame is drawn`, 'exact');
  if (z !== 1) {
    const at = await ev(`(() => { const th = ${c.cut} * Math.PI / 180, w = __cmwEval('cpuMap', { mode: 1, base: 0, hi: __cmwSteps().glide.b, t: ${u} }, [[Math.cos(th + 1e-9), Math.sin(th + 1e-9)]]); return w && w[0] ? w[0] : null; })()`);
    ok(`${tag}: the cut's image has a point to zoom about`, !!at, at);
    if (!at) return null;
    await zoomAbout(at, z);
    await ev(`__cmwSteps({ park: ${u} }); 1`);
    await keep(`${tag}: the exact frame, zoomed`, 'exact');
  }
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${u}, strip: ${strip} }); 1`);
  await keep(`${tag}: the mesh frame is drawn`, 'mesh');
  const path = await ev('__cmwSteps().glide.path');
  // (the image of w = 0, where the roots' sheets meet: the pixels within branchR CSS px of it are left out of the count)
  const br = branchR ? await evJson(`JSON.stringify((() => { const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, p = __cmwW2S('L', 0, 0); return [(p[0] - rc.left) * k, (p[1] - rc.top) * k, ${branchR} * k]; })())`) : null;
  const r = await evJson(`JSON.stringify(${SPECKS(br)})`), turn = await evJson(`JSON.stringify(${TURNS(c, u)})`);
  return Object.assign({ path, turn, strips: await evJson('JSON.stringify(__cmwStripFrame())'), off: box ? await evJson(`JSON.stringify(${OFF(box)})`) : null }, r);
};
for (const [vp, vw, vh, touch] of VIEWS) {
  await view(vw, vh, false, touch);
  for (const c of SCENES.filter((x) => x.phone || vp === 'desk')) {
    if (c.state === undefined && names.indexOf(c.example) < 0) { ok(`${c.name}: the example is found`, false, names.length); continue; }
    for (const z of [1, ZOOM]) {
      const tag = `${c.name} ×${z} (${vp})`, r = await count(c, tag, z, 1);
      if (!r) continue;
      info[tag] = r;
      ok(`${tag}: the carried meshes' frame has at most ${SPECK_MAX} specks (pixels more than ${SPECK_LEVELS} levels off the exact frame where it is smooth about them)`, r.path === 'mesh' && r.n <= SPECK_MAX, r);
      if (r.turn) ok(`${tag}: the lips' images turn by at most ${TURN_MAX} degrees between consecutive strip segments (the quads' miter joins them up to that)`, r.turn.n > 0 && r.turn.max <= TURN_MAX, r.turn);
    }
  }
}
for (const u of TIE_U) {
  await view(1440, 900, false, false);
  const c = SCENES[0], tag = `${c.name} ×1 (desk), u = ${u}`, r = await count(c, tag, 1, 1, u);
  info[tag] = r;
  ok(`${tag}: the carried meshes' frame has at most ${SPECK_MAX} specks (pixels more than ${SPECK_LEVELS} levels off the exact frame where it is smooth about them)`, r.path === 'mesh' && r.n <= SPECK_MAX, r);
}
for (const [vp, vw, vh, touch] of VIEWS) {
  await view(vw, vh, false, touch);
  for (const z of vp === 'desk' ? [1, ZOOM, 1 / ZOOM] : [1]) for (const [c, u] of ROOTS.filter(([x]) => z === 1 || x.name === 'z^(1/4)')) {
    const tag = `${c.name} ×${z === 1 ? 1 : z > 1 ? z : '1/' + 1 / z} (${vp}), u = ${u}`, r = await count(c, tag, z, 1, u, ROOT_R(z));
    info[tag] = { n: r.n, path: r.path, strips: r.strips, at: r.at.slice(0, 3) };
    ok(`${tag}: the carried meshes' frame has at most ${SPECK_MAX} specks (pixels more than ${SPECK_LEVELS} levels off the exact frame where it is smooth about them, beyond ${ROOT_R(z)} px of w = 0)`, r.path === 'mesh' && r.n <= SPECK_MAX, r);
    ok(`${tag}: the strips along the copies' lips that border copies are drawn (the frame is not coarse)`, r.strips.fine === true && r.strips.copyLips > 0, r.strips);
  }
}
// The logarithm's lens at the desk's ×1, u = 0.7 (the small lens whose right end is at LENS_BOX of the left canvas, dpr 1): the lips
// of two copies meet there at a point, and the copies' meshes yield at those lips (their strips draw the lips whole) where the strip
// draws nothing at the tip, so a few pixels show the sheet behind: a small chevron at the lens's right end, 1 px wide strokes about
// 5 px long, up to 91 levels off. The window's pixels more than SPECK_LEVELS off are bounded at a tenth over what this frame has
// there, 80 (LENS_MAX, 88; the frame without the copies' strips has 100, some of them the lens's own ragged cross), and at the
// levels it reaches (LENS_LEVELS, 92):
// the chevron is no larger than what the strips replace. Follow-up: #3596, the yield only where the strip draws
const LENS_BOX = [185, 309, 225, 349], LENS_MAX = 88, LENS_LEVELS = 92, LENS_MIN = 40;
{
  await view(1440, 900, false, false);
  const c = SCENES[0], tag = `${c.name} ×1 (desk), u = 0.7, the lens`, r = await count(c, tag, 1, 1, 0.7, 0, LENS_BOX);
  info[tag] = { n: r.n, path: r.path, strips: r.strips, off: r.off };
  ok(`${tag}: the window at the lens's right end has pixels off the exact frame (the window is where the lens is)`, r.path === 'mesh' && r.off.n >= LENS_MIN, r.off);
  ok(`${tag}: the pixels in that window more than ${SPECK_LEVELS} levels off the exact frame are at most ${LENS_MAX}, none more than ${LENS_LEVELS} levels off`, r.off.n <= LENS_MAX && r.off.max <= LENS_LEVELS, r.off);
}
// The glide and the drag: the strips along the copies' lips that border copies are drawn at rest only (svStripFine), so every frame of
// a motion draws as the coarse frame does (copyLips 0) and a lip's strips change at most twice, where the motion starts and where
// the frame after it is not coarse (drew: all the frame's preimage grids drawn with the fix-up in, read off the draws, not off the
// gate). The drag holds a frame that would be fine at rest, the grids of u = 0.82 built before it
{
  await view(1440, 900, false, false);
  const c = ROOT(4), drew = (r) => r.grids && r.fixedAtDraw;
  const rAF = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const read = async () => Object.assign(await evJson('JSON.stringify(__cmwStripFrame())'), await evJson('JSON.stringify((() => { const s = __cmwSteps(); return { x: s.x, moving: s.moving }; })())'));
  const rest = async (u) => {
    await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ scope: 'all', surf: 'plane', park: ${u} }); 1`);
    await rAF();
    const t0 = Date.now(), w = await settled({ max: 120000, until: FINE });
    info[`${c.name} rest at u = ${u}: ms from the park to the frame not coarse`] = Date.now() - t0;
    ok(`${c.name}: the frame at rest at u = ${u} is not coarse within 120 s`, w.ok, w);
    await rAF();
    return read();
  };
  await open(c, 'specks');
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); 1");
  const parked = [];
  for (const u of [0.6, 0.65, 0.7, 0.75, 0.8]) parked.push(await rest(u));
  ok(`${c.name}: the frame at rest at each u of a run drew all the grids and the copies' strips`, parked.every((r) => r.fine && drew(r) && r.copies > 0 && r.copyLips > 0), parked);
  await rest(0.5);
  await ev('__cmwSteps({ clock: 10 }); __cmwSteps({ play: true }); 1');
  const moved = [];
  for (let n = 0; n < 60; n++) {
    await rAF();
    const r = await read();
    if (!r.moving) break;
    moved.push(r);
  }
  await ev('__cmwSteps({ clock: 0 }); 1');
  const mc = moved.filter((r) => r.copies > 0);
  info[`${c.name} glide frames (the strips' gate)`] = { parked, moved };
  ok(`${c.name}: the frames of a glide that draw copies draw none of their strips along the lips that border copies`, mc.length >= 3 && mc.every((r) => !r.fine && r.copyLips === 0), moved);
  await settled({ max: 120000, until: READY });
  const g = await rest(0.82), tr = await evJson(`JSON.stringify((() => { const C = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, t = document.querySelector('#svStrip .sv-thumb'), p = [...document.querySelectorAll('#svStrip .sv-plane')]; return { thumb: t ? C(t) : null, p0: p[0] ? C(p[0]) : null, p1: p[1] ? C(p[1]) : null }; })())`);
  ok(`${c.name}: the thumb and planes w₀, w₁ are on the strip`, !!(tr.thumb && tr.p0 && tr.p1), tr);
  ok(`${c.name}: the frame at rest at u = 0.82 has built the grids the drag passes`, g.fine && drew(g) && g.copyLips > 0, g);
  if (tr.thumb && tr.p0 && tr.p1) {
    const at = (u) => [tr.thumb[0] + (u - 0.82) * (tr.p1[0] - tr.p0[0]), tr.thumb[1]], drag = [];
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: tr.thumb[0], y: tr.thumb[1], button: 'none' });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: tr.thumb[0], y: tr.thumb[1], button: 'left', buttons: 1, clickCount: 1 });
    for (const u of [0.78, 0.8, 0.82, 0.82, 0.84, 0.86, 0.82, 0.8, 0.82]) {
      const p = at(u);
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1], button: 'left', buttons: 1 });
      await rAF();
      drag.push(await read());
    }
    const dc = drag.filter((r) => r.copies > 0);
    info[`${c.name} drag frames (the strips' gate)`] = drag;
    ok(`${c.name}: a drag through the u of a frame that would be fine at rest has such a frame`, dc.some(drew), drag);
    ok(`${c.name}: no frame of the drag draws the strips along the copies' lips that border copies (0 in every one, drawn or not the grids)`, dc.length >= 3 && dc.every((r) => !r.fine && r.copyLips === 0), drag);
    const e = at(0.82);
    const tRel = Date.now();
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: e[0], y: e[1], button: 'left', buttons: 0, clickCount: 1 });
    await rAF();
    const w = await settled({ max: 120000, until: FINE });
    info[`${c.name} release: ms to the frame not coarse`] = Date.now() - tRel;
    ok(`${c.name}: the frame after the release is not coarse within 120 s`, w.ok, w);
    await rAF();
    const after = await read();
    info[`${c.name} after the release`] = after;
    ok(`${c.name}: once the drag is released and the frame is not coarse the strips are drawn`, after.fine && drew(after) && after.copies > 0 && after.copyLips > 0, after);
  }
}
{
  await view(1440, 900, false, false);
  const c = SCENES[0], tag = `${c.name} ×${ZOOM} (desk), without the strips`, r = await count(c, tag, ZOOM, 0);
  if (r) {
    info[tag] = r;
    ok(`${tag} (control): more than ${CONTROL_MIN} specks, so the count sees what the strips leave to the meshes`, r.n > CONTROL_MIN, r);
  }
}
return { pass: fails.length === 0, fails, info };
