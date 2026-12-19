// steps_glide_peel: a moving frame's layers (#2982, #3198). Below opacity 1 the carried colour is peeled in layers, front
// to back, the farthest drawn composited opaque (GLR.carryLayers). A moving frame peels those whose weight can reach 40
// levels (PEEL_MOVE), at opacity 0.85 1, the front layer alone composited opaque; a frame at rest, parked mid-glide
// included, peels 3. The first moving frame after a frame at rest fades the second layer out over PEEL_FADE_MS, and the
// first frame at rest after a moving one fades the layers it left out in. Here the frame parked at u is drawn with a
// moving frame's layers (__cmwSteps({ peelMoving: true })) and with its own, at x1, x4 and x1/4, Everywhere, the carried
// meshes' path, opacity 0.85, for z³ and Γ:
// - the moving frame peels 1 layer, the frame at rest 3;
// - no pixel more than CUT levels apart (the second layer's share is at most 0.15 of the pixel, 38.25 levels), and no
//   new edge: where the frame at rest is smooth about both of two neighbouring pixels (their steps to their neighbours
//   at most 6 levels), the moving frame's own steps past OWN (6 / 0.85: the picture's own steps, which the frame at rest
//   shows at 0.85 of the front layer's) only in runs at most EDGE_RUN CSS px long (pairs within 2 px of each other one
//   run), and never past twice 6 (Γ reads 12 at x1 and x1/4 on llvmpipe, the same on every run: the bound is what the
//   row means, a new step at most two of the steps the frame at rest calls smooth, and stays);
// - the press: with the fade held at its start (peelFade), the first moving frame peels 2 layers and is the frame at
//   rest's picture to 6 levels, and fades (the two frames share their first two layers, so they differ by the layers
//   past the second alone, at most 0.15² of the pixel together, 5.74 levels, and their 8-bit pixels by at most 6:
//   Γ reads 6);
// - the switch: with the fade held at its start, the first frames at rest are the moving frame's picture;
// - a glide under way at half resolution (half: true), each frame begun on again after its layers, parked: the frame
//   at rest fades the cut layers in;
// - the render-ahead probe that glide armed, set off by an arrival: its frames drawn off-screen as moving ones, the layers'
//   state (layerN, layerMoved, layerFading) is still the screen's frame at rest (svOffscreen);
// - an export's frame of the glide near plane 0, where only Γ's front layer draws: the screen's frame at rest after it,
//   parked at u 0.5, peels 3 layers as before it (the frames drawn off-screen count their own layers);
// - a motion let go at the press's first moving frame (layer m + 1 fully in, as an arrival whose fade-in is done
//   leaves it) and at its second (w 0.5, on the fixed clock), for Γ at opacity 0.85 and z⁶ at 0.5: the first frame at
//   rest is that moving frame's picture to 1 level (the fade at rest starts from the moving frame's own composite);
// - the context lost and restored between the peel state's save and its restore (GLR.carryPeelSave, carryPeelRestore):
//   the screen's queries of the lost context are not put back, and the frames at rest after peel as before;
// - at opacity 0.98, where the frame at rest peels 2: the moving frame peels 1, no pixel more than 6 levels apart (0.02
//   of the pixel), and the first frames at rest after the switch are its picture.
// Every pixel of the left pane is read. A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views
// shard (ci/browser_shards.js). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, detail) => { if (!cond) fails.push(name + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const STEP = 6, ALPHA = 0.85, EDGE_RUN = 3;   // (EDGE_RUN: CSS px)
const CUT = Math.ceil((1 - ALPHA) * 255), OWN = Math.ceil(STEP / ALPHA);
await view(1200, 800, false, false);
const scene = async (step, sv) => {
  await loadView('steps', `gpeel${Date.now()}`, { steps: [Object.assign({ on: true }, step)], srcView: sv });
  const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  need(await ev(`(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSet('alpha', ${ALPHA}), __cmwForceForward(['__svGlide']), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1)`), 'the scene');
  await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
};
// the left pane's pixels, kept in the page under name
const keep = (name) => ev(`(() => { const c = document.getElementById('canvasL'); (window.__peelShots || (window.__peelShots = {}))[${JSON.stringify(name)}] = { W: c.width, H: c.height, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data }; return 1; })()`);
// the pixels of a against b: the largest level apart in a channel, its place, the 99.9th percentile, and the pixels apart
// (edge: the largest step between two neighbouring pixels' differences, a channel's, its place and b's own step there;
// newEdge: a's own largest step between two neighbouring pixels where b is smooth about both, its steps to their
// neighbours at most STEP levels, where a step would be a new edge, and newEdgeN the pairs past OWN there)
const diff = (a, b) => ev(`(() => { const A = __peelShots[${JSON.stringify(a)}], B = __peelShots[${JSON.stringify(b)}], h = new Array(256).fill(0), W = A.W;
  let max = 0, at = null, apart = 0, edge = 0, edgeAt = null, edgeB = 0, newEdge = 0, newEdgeAt = null, newEdgeN = 0, flagged = [];
  const N = A.d.length / 4, H = A.H, rough = new Uint8Array(N);
  for (let p = 0; p < N; p++) for (const q of [p + 1, p + W]) {
    if (q >= N || (q === p + 1 && p % W === W - 1)) continue;
    const i = 4 * p, j = 4 * q;
    if (Math.max(Math.abs(B.d[i] - B.d[j]), Math.abs(B.d[i + 1] - B.d[j + 1]), Math.abs(B.d[i + 2] - B.d[j + 2])) > ${STEP}) rough[p] = rough[q] = 1;
  }
  for (let i = 0; i < A.d.length; i += 4) {
    const m = Math.max(Math.abs(A.d[i] - B.d[i]), Math.abs(A.d[i + 1] - B.d[i + 1]), Math.abs(A.d[i + 2] - B.d[i + 2]));
    h[m]++; if (m) apart++;
    if (m > max) { max = m; at = [(i / 4) % W, Math.floor(i / 4 / W)]; }
    for (const j of [i + 4, i + 4 * W]) {
      if (j >= A.d.length || (j === i + 4 && (i / 4) % W === W - 1)) continue;
      const sb = Math.max(Math.abs(B.d[i] - B.d[j]), Math.abs(B.d[i + 1] - B.d[j + 1]), Math.abs(B.d[i + 2] - B.d[j + 2])), smooth = !rough[i / 4] && !rough[j / 4];
      let e3 = 0;
      for (let c = 0; c < 3; c++) {
        const e = Math.abs((A.d[i + c] - B.d[i + c]) - (A.d[j + c] - B.d[j + c]));
        e3 = Math.max(e3, e);
        if (e > edge) { edge = e; edgeB = sb; edgeAt = [(i / 4) % W, Math.floor(i / 4 / W)]; }
      }
      const sa = Math.max(Math.abs(A.d[i] - A.d[j]), Math.abs(A.d[i + 1] - A.d[j + 1]), Math.abs(A.d[i + 2] - A.d[j + 2]));
      if (smooth && sa > newEdge) { newEdge = sa; newEdgeAt = [(i / 4) % W, Math.floor(i / 4 / W)]; }
      if (smooth && sa > ${OWN}) { newEdgeN++; flagged.push(i / 4); }
    }
  }
  // (the flagged pairs' runs: within 2 px of each other, one run; run: the longest's extent in CSS px, runN its pairs)
  const runOf = new Array(flagged.length).fill(-1);
  let run = 0, runN = 0;
  for (let s = 0; s < flagged.length; s++) {
    if (runOf[s] >= 0) continue;
    const q = [s]; runOf[s] = s; let len = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    while (q.length) {
      const a = flagged[q.pop()]; len++;
      x0 = Math.min(x0, a % W); x1 = Math.max(x1, a % W); y0 = Math.min(y0, Math.floor(a / W)); y1 = Math.max(y1, Math.floor(a / W));
      for (let t = 0; t < flagged.length; t++) if (runOf[t] < 0 && Math.abs((flagged[t] % W) - (a % W)) <= 2 && Math.abs(Math.floor(flagged[t] / W) - Math.floor(a / W)) <= 2) { runOf[t] = s; q.push(t); }
    }
    const ext = (Math.max(x1 - x0, y1 - y0) + 1) / devicePixelRatio;
    if (ext > run) { run = ext; runN = len; }
  }
  const n = N; let k = 0, p999 = 0;
  for (let m = 0; m < 256; m++) { k += h[m]; if (k >= 0.999 * n) { p999 = m; break; } }
  return { max, at, p999, apart, n, edge, edgeAt, edgeB, newEdge, newEdgeAt, newEdgeN, newEdgeRun: run, newEdgeRunN: runN, W, H };
})()`);
const parked = async (u) => {
  need(await ev(`(__cmwSteps({ park: ${u} }), 1)`), 'the park');
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === 'mesh' && Math.abs(g.u - ${u}) < 1e-6; })()` });
  for (let i = 0; i < 2; i++) {
    await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed() && !__cmwSteps().layerMoved' });
    await settled({ max: 30000 });
  }
};
// (the frame kept at rest is the DRAWN one: the page's jobs done (ready, the fix-up in, no layer moved) say nothing of the strip frame
// it last drew, the coarse one, drawn before the fix-up's end, until the next render draws the fine one, a picture that differs from it
// at the lips and in the pixels along them; so the frames at rest wait for the drawn frame not to be coarse, bounded, and a wait that
// runs out is a row, with the strip frame. The moving frames and the frames with the fade held read with layers moved or fading by
// design, and are not waited on this way: their strip frames were fine at every read)
const FINE = '__cmwSteps().ready.ready && __cmwSvFixed() && !__cmwSteps().layerMoved && __cmwStripFrame().fine';
// (the ms the wait took, once the page's jobs were done, are kept in info: the idle render that draws the fine frame, #3862)
const drawnFine = async (scene, what) => {
  const t0 = Date.now(), w = await settled({ max: 120000, until: FINE });
  info[`${scene}: ms waited for the fine frame ${what} (#3862)`] = Date.now() - t0;
  ok(`${scene}: the frame ${what} is fine within 120 s`, w.ok,
    w.ok ? undefined : { w, strip: await ev('JSON.stringify(__cmwStripFrame())') });
};
// the frame parked at u, the view at sv, with the moving frame's layers and with its own -> the two frames' diff
const pair = async (name, u, sv) => {
  need(await ev(`(__cmwSteps({ go: 0, now: true, peelMoving: null }), __cmwSet('srcView', ${JSON.stringify(sv)}), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  await parked(u);
  await drawnFine(name, 'at rest');
  const rest = need(await ev('__cmwSteps().layerN'), 'the layers at rest');
  await keep('rest');
  // (the press, the fade held at its start, then let go)
  need(await ev('(__cmwSteps({ peelMoving: true, peelFade: 1e9 }), 1)'), 'the moving layers, the fade held');
  await settled({ max: 30000 }); await settled({ max: 30000 });
  const press = need(await ev('(s => ({ n: s.layerN, fading: s.layerFading }))(__cmwSteps())'), 'the press');
  await keep('press');
  need(await ev('(__cmwSteps({ peelFade: null }), 1)'), 'the fade let go');
  await settled({ max: 30000, until: '!__cmwSteps().layerFading' }); await settled({ max: 30000 });
  const moving = need(await ev('__cmwSteps().layerN'), 'the moving layers');
  await keep('moving');
  // (the switch back to rest, the fade held at its start, then let go)
  need(await ev('(__cmwSteps({ peelMoving: null, peelFade: 1e9 }), 1)'), 'the layers back, the fade held');
  await settled({ max: 30000 }); await settled({ max: 30000 });
  await keep('switch');
  const switchFading = need(await ev('__cmwSteps().layerFading'), 'the fade at the switch');
  need(await ev('(__cmwSteps({ peelFade: null }), 1)'), 'the fade let go');
  await settled({ max: 30000, until: '!__cmwSteps().layerFading' }); await settled({ max: 30000 });
  await drawnFine(name, 'after the fade');
  await keep('after');
  const r = info[name] = Object.assign({ rest, moving }, await diff('moving', 'rest'), { press, pressDiff: await diff('press', 'rest'), switchFading, switch: await diff('switch', 'moving'), after: await diff('after', 'rest') });
  return r;
};
const zooms = [['x1', 1], ['x4', 4], ['x1/4', 0.25]];
await scene({ type: 'pown', params: { n: 3 } }, { cx: 0, cy: 0, s: 60 });
const grade = (name, r) => {
  ok(`${name}: the moving frame peels 1 layer, the frame at rest 3`, r.moving === 1 && r.rest === 3, r);
  ok(`${name}: no pixel more than ${CUT} levels apart`, r.max <= CUT, r);
  ok(`${name}: no new edge: where the frame at rest is smooth about both pixels, the moving frame's own steps past ${OWN} levels only in runs at most ${EDGE_RUN} CSS px long, and never past ${2 * STEP}`, r.newEdgeRun <= EDGE_RUN && r.newEdge <= 2 * STEP, r);
  ok(`${name}: the press: the first moving frame peels 2 layers, fades, and is the frame at rest's picture to ${STEP} levels`, r.press.n === 2 && r.press.fading === true && r.pressDiff.max <= STEP, { press: r.press, max: r.pressDiff.max, at: r.pressDiff.at });
  ok(`${name}: the first frames at rest after the switch are the moving frame's picture (within a level's rounding)`, r.switch.max <= 1, r.switch);
  ok(`${name}: the fade ends at the frame at rest`, r.after.max === 0, r.after);
};
for (const [zn, z] of zooms) grade(`z³, u 0.5, ${zn}`, await pair(`z³, u 0.5, ${zn}`, 0.5, { cx: 0, cy: 0, s: 60 * z }));
await scene({ type: 'gamma', params: {} }, { cx: -0.5, cy: 0, s: 90 });
for (const [zn, z] of zooms) grade(`Γ, u 0.5, ${zn}`, await pair(`Γ, u 0.5, ${zn}`, 0.5, { cx: -0.5, cy: 0, s: 90 * z }));
// (a glide under way at half resolution, __cmwSteps({ half: true }): its clock frozen mid-way (FREEZE ms of glide time
// a frame: the motion under way, its frames still), each frame's half layer drawn and then begun on again at full
// resolution, its fade-out ended; parked where it is, the frame at rest fades the cut layers in: the cut kept across the
// frames' own begins)
const FREEZE = 1e-9, EXPORT_X = 0.02;
need(await ev('(__cmwSteps({ go: 0, now: true, peelMoving: null }), __cmwSet(\'srcView\', { cx: -0.5, cy: 0, s: 90 }), __cmwSteps({ half: true, clock: 0 }), 1)'), 'half resolution');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
need(await ev('(__cmwSteps({ clock: 20 }), __cmwSteps({ go: 1 }), 1)'), 'the glide');
await settled({ max: 120000, until: '__cmwSteps().x >= 0.5', only: true });
need(await ev(`(__cmwSteps({ clock: ${FREEZE} }), 1)`), 'the glide frozen');
await settled({ max: 60000, until: '!__cmwSteps().layerFading' });
{
  const name = 'Γ, a glide under way at half resolution, parked', x = need(await ev('__cmwSteps().x'), 'the glide\'s place');
  const m = need(await ev('(s => ({ layerN: s.layerN, half: !!(s.glide && s.glide.half), gliding: !!s.anim || !!s.play }))(__cmwSteps())'), 'the moving frame');
  need(await ev(`(__cmwSteps({ clock: 0, peelFade: 1e9, park: ${x} }), 1)`), 'the park');
  await settled({ max: 60000 });
  const p = need(await ev('(s => ({ layerN: s.layerN, fading: s.layerFading, half: !!(s.glide && s.glide.half), anim: !!s.anim }))(__cmwSteps())'), 'the frame at rest');
  need(await ev('(__cmwSteps({ peelFade: null }), 1)'), 'the fade let go');
  await settled({ max: 30000, until: '!__cmwSteps().layerFading' });
  const r = info[name] = { x, m, p, after: need(await ev('__cmwSteps().layerFading'), 'the fade') };
  ok(`${name}: the moving frame, at half resolution, peels 1 layer`, m.gliding && m.half && m.layerN === 1, r);
  ok(`${name}: the frame at rest peels 3 and fades the cut layers in`, !p.anim && p.layerN === 3 && p.fading === true, r);
  ok(`${name}: the fade ends`, r.after === false, r);
}
need(await ev('(__cmwSteps({ half: null }), 1)'), 'half resolution back');
// (the render-ahead probe (__cmwSteps().aheadProbe): the glide above, over a chain whose frame cost is not measured, armed
// it, and an arrival sets it off, drawing frames of that glide off-screen, as moving frames, in idle moments after the
// screen's frame at rest (whatever svAheadExact says of Γ's glide, the test hook's ahead: { pre: false }); the layers'
// state stays that frame's)
{
  const name = 'Γ, the render-ahead probe after an arrival';
  const before = need(await ev('(p => (p ? p.drawn : 0))(__cmwSteps().aheadProbe)'), 'the probe before');
  need(await ev('(__cmwSteps({ ahead: { pre: false }, go: 0, now: true, peelMoving: null }), 1)'), 'the arrival');
  await settled({ max: 120000, until: `(p => !!p && p.drawn > ${before} && p.state !== 'waiting' && p.state !== 'drawing')(__cmwSteps().aheadProbe)` });
  const r = info[name] = need(await ev('(s => ({ probe: s.aheadProbe, n: s.layerN, moved: s.layerMoved, fading: s.layerFading, moving: s.moving }))(__cmwSteps())'), 'the state');
  ok(`${name}: the probe drew frames off-screen, and the layers' state is the screen's frame at rest (3 layers, not moved, no fade)`, r.probe.drawn > before && !r.moving && r.n === 3 && r.moved === false && r.fading === false, r);
}
// (an export's frame of the glide near plane 0 (__cmwFig.glideArt), where Γ's sheets barely overlap, so that only its
// front layer draws: the frames drawn off-screen count their own layers, and the screen's frame at rest after it, parked
// at u 0.5, still peels its 3)
{
  const name = 'Γ, u 0.5, a frame exported near plane 0';
  need(await ev('(__cmwSteps({ go: 0, now: true, peelMoving: null }), 1)'), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  await parked(0.5);
  const before = need(await ev('__cmwSteps().layerN'), 'the layers before');
  const f0 = need(await ev('GLR.carryLayerFrames()'), 'the frames before');
  need(await ev(`await (async () => { await __cmwFig.glideArt(${EXPORT_X}, { wpt: 240, dpi: 96 }); return 1; })()`, 120000), 'the export');
  await settled({ max: 30000 }); await settled({ max: 30000 });
  const r = info[name] = Object.assign({ before }, need(await ev(`(s => ({ n: s.layerN, moved: s.layerMoved, fading: s.layerFading, frames: GLR.carryLayerFrames() - ${f0} }))(__cmwSteps())`), 'the frame at rest after'));
  ok(`${name}: the screen's frame at rest after it peels 3 layers, as before it`, before === 3 && r.frames > 0 && r.n === 3 && r.moved === false, r);
}
// (a motion let go at the press's k-th moving frame, its fade-out set to FADE ms (peelFade), on the fixed clock at MID
// ms a frame: at k 1 layer m + 1 is fully in (w 1, as an arrival whose fade-in is done leaves it), at k 2 half (w 0.5);
// the layers back at once after it, the clock frozen, so the first frame at rest is read at the start of its fade)
const FADE = 200, MID = FADE / 2, LET_GO_TOL = 1;
const letGo = async (name, k, m) => {
  need(await ev('(__cmwSteps({ go: 0, now: true, peelMoving: null }), 1)'), 'the view');
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  await parked(0.5);
  const mv = need(await ev(`new Promise((res) => { const f0 = GLR.carryLayerFrames(), c = document.getElementById('canvasL');
    const tick = () => { const k = GLR.carryLayerFrames() - f0, s = __cmwSteps();
      if (k < ${k}) { requestAnimationFrame(tick); return; }
      (window.__peelShots || (window.__peelShots = {})).goMoving = { W: c.width, H: c.height, d: c.getContext('2d').getImageData(0, 0, c.width, c.height).data };
      __cmwSteps({ clock: ${FREEZE}, peelMoving: null }); res({ k, n: s.layerN, fading: s.layerFading }); };
    __cmwSteps({ clock: ${MID}, peelMoving: true, peelFade: ${FADE} }); requestAnimationFrame(tick); })`), 'the press, let go');
  await settled({ max: 30000 }); await settled({ max: 30000 });
  const rs = need(await ev('(s => ({ n: s.layerN, fading: s.layerFading }))(__cmwSteps())'), 'the frame at rest');
  await keep('goRest');
  need(await ev('(__cmwSteps({ clock: 0, peelFade: null }), 1)'), 'the clock and the fade back');
  await settled({ max: 30000, until: '!__cmwSteps().layerFading' });
  const r = info[name] = Object.assign({ mv, rs }, await diff('goRest', 'goMoving'));
  ok(`${name}: the moving frame let go is the press's ${k === 1 ? 'first' : 'second'} (${m + 1} layers, fading)`, mv.k === k && mv.n === m + 1 && mv.fading === true, r);
  ok(`${name}: the first frame at rest is that moving frame's picture to ${LET_GO_TOL} level`, rs.fading === true && r.max <= LET_GO_TOL, r);
};
await letGo('Γ, u 0.5, x1, a motion let go with layer 2 fully in', 1, 1);
await letGo('Γ, u 0.5, x1, a motion let go mid-fade', 2, 1);
// (at opacity 0.98 the frame at rest peels 2 and a moving frame 1: the second layer is at most 0.02 of the pixel)
need(await ev("(__cmwSet('alpha', 0.98), 1)"), 'opacity 0.98');
{
  const name = 'Γ, u 0.5, x1, opacity 0.98', r = await pair(name, 0.5, { cx: -0.5, cy: 0, s: 90 });
  ok(`${name}: the moving frame peels 1 layer, the frame at rest 2`, r.moving === 1 && r.rest === 2, r);
  ok(`${name}: no pixel more than ${STEP} levels apart`, r.max <= STEP, r);
  ok(`${name}: the first frames at rest after the switch are the moving frame's picture (within a level's rounding)`, r.switch.max <= 1, r.switch);
}
// (at opacity 0.5 a moving frame shows 3 layers: z⁶, whose sheets at u 0.5 overlap past 4 of them, so that the layers
// past m + 1 a frame at rest fades in are there)
await scene({ type: 'pown', params: { n: 6 } }, { cx: 0, cy: 0, s: 60 });
need(await ev("(__cmwSet('alpha', 0.5), 1)"), 'opacity 0.5');
await letGo('z⁶, u 0.5, x1, opacity 0.5, a motion let go with layer 4 fully in', 1, 3);
await letGo('z⁶, u 0.5, x1, opacity 0.5, a motion let go mid-fade', 2, 3);
// (the context lost and restored between the peel state's save and its restore, as it can be under an export: the
// screen's queries belong to the lost context and would never answer, so it counts its layers again from none seen: its
// first frame at rest peels them all, and the next, its queries answered, as many as before. Each step waits on the
// page's own state, bounded, as steps_glide_one_walk's)
{
  const name = 'z⁶, u 0.5, opacity 0.5, the context lost between the peel state\'s save and its restore';
  await parked(0.5);
  const before = need(await ev('__cmwSteps().layerN'), 'the layers before');
  const saved = need(await ev(`(window.__peelKept = GLR.carryPeelSave(), window.__peelLose = GLR.gl.getExtension('WEBGL_lose_context'), __peelLose.loseContext(), !!__peelKept.peelQ)`), 'the state saved, the context lost');
  const lost = await settled({ max: 10000, only: true, until: '!GLR.ok' });
  need(await ev('(__peelLose.restoreContext(), 1)'), 'the context restored');
  const back = await settled({ max: 120000, only: true, until: 'GLR.ok' });
  const r = info[name] = Object.assign({ saved, lost: lost.ok, back: back.ok }, need(await ev('(GLR.carryPeelRestore(__peelKept), (s => ({ asked: s.asked, seen: s.seen }))(GLR.carryLayerState()))'), 'the state restored'));
  await settled({ max: 120000, only: true, until: '__cmwSteps().ready.ready === true' });
  await parked(0.5);
  r.first = need(await ev('(s => ({ n: s.layerN, seen: GLR.carryLayerState().seen }))(__cmwSteps())'), 'the first frame at rest after');
  need(await ev('(__cmwSteps({ x: __cmwSteps().x }), 1)'), 'another frame');
  await settled({ max: 30000 }); await settled({ max: 30000 });
  r.after = need(await ev('(s => ({ n: s.layerN, moved: s.layerMoved, seen: GLR.carryLayerState().seen }))(__cmwSteps())'), 'the frame at rest after');
  ok(`${name}: the screen's queries of the lost context are not put back (none waits, none seen), and the frames at rest after peel ${before} layers as before`, r.saved === true && r.lost && r.back && r.asked === false && r.seen === 0 && r.after.n === before && r.after.moved === false && r.after.seen > 0, Object.assign({ before }, r));
}
need(await ev('(__cmwForceForward([]), 1)'), 'the exact pass back');
return { pass: fails.length === 0, fails, info };
