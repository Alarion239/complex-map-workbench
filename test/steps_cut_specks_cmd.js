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
// (the roots at the desk's zoom, the sheets of a root past the second: a copy's lip that borders another copy is stripped within
// SV_STRIP_BAND_PX of the lip's image, where the meshes' chords leave a sliver the sheet behind shows through, 2 to 4 px wide for
// z^(1/4) at u 0.7 and 0.8, and 18 specks for z^(1/3) at u 0.8, which no strip there fills)
const ROOT = (n) => ({ name: `z^(1/${n})`, state: { steps: [{ type: 'root', params: { n, cut: 180 }, on: true }] }, cut: 180 });
const ROOT_VIEWS = [[ROOT(4), 0.7], [ROOT(4), 0.8], [ROOT(3), 0.8]];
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
const keep = async (what, tag) => {
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const s = await settled({ max: 120000, until: '__cmwSvFixed()' });
  ok(`${what}, with the fix-up in`, await ev('__cmwSvFixed()') === true, s);
  ok(what, await grab(tag), null);
};
// the view zoomed z times about the point at of plane L, by wheel turns there (14-interaction.js's wheel, deltaY zooms by
// exp(-0.0016 deltaY)), once clipWin is settled
const zoomAbout = async (at, z) => {
  const s0 = (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
  for (let k = 0; k < 8; k++) {
    const left = z * s0 / (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
    if (left < 1.01) break;
    const p = await evJson(`JSON.stringify(__cmwW2S('L', ${at[0]}, ${at[1]}))`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] });
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: p[0], y: p[1], deltaX: 0, deltaY: -Math.log(Math.min(left, 4)) / 0.0016 });
    await settled({ max: 20000 });
  }
  await settled({ max: 30000, until: '!__cmwClipWin().pending' });
};
// the specks of the kept mesh frame against the kept exact frame: { n, at: the first few [x, y, levels off] }
const SPECKS = `(() => {
  const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height, M = window.__heldPx.mesh, E = window.__heldPx.exact, at = [];
  let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = 4 * (y * W + x), d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
    if (d <= ${SPECK_LEVELS}) continue;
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
const count = async (c, tag, z, strip, u = GLIDE_U) => {
  await open(c, 'specks');
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); 1");
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', park: ${u} }); 1`);
  await keep(`${tag}: the exact frame is drawn`, 'exact');
  if (z > 1) {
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
  const r = await evJson(`JSON.stringify(${SPECKS})`), turn = await evJson(`JSON.stringify(${TURNS(c, u)})`);
  return Object.assign({ path, turn }, r);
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
for (const [c, u] of ROOT_VIEWS) {
  await view(1440, 900, false, false);
  const tag = `${c.name} ×1 (desk), u = ${u}`, r = await count(c, tag, 1, 1, u);
  info[tag] = { n: r.n, path: r.path, at: r.at.slice(0, 3) };
  ok(`${tag}: the carried meshes' frame has at most ${SPECK_MAX} specks (pixels more than ${SPECK_LEVELS} levels off the exact frame where it is smooth about them)`, r.path === 'mesh' && r.n <= SPECK_MAX, r);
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
