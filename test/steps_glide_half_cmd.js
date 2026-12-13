// A moving glide frame that would miss its budget draws its colour layer at half resolution and scales it up (svHalfColour,
// GLR.CostGuard's hysteresis); a frame at rest is always drawn at full resolution. Two chains on the Plane, Everywhere: the
// Douady–Hubbard map (its glide drawn by the inverse pass, frozen at u = 0.6) and z², then z + 0.2·z̄ (frozen on its second step,
// which has no inverse plan: the carried meshes), each with the steps view's look (not bare: the grid and the outlines over the colour
// layer).
// - Rest: the frame at rest on plane w₁ is the same, pixel for pixel, with the governor forced at half resolution, forced at full, and
//   after the glides drawn at half resolution (below);
// - forced (__cmwSteps({ half })): a glide frozen mid-way (the fixed clock: its motion under way, its frames still) draws at half
//   resolution when forced on: the glide's record says so, the half frame is ceil(pw / 2) x ceil(ph / 2) device px, and the frame
//   differs from the frame forced at full resolution (control: they are not the same picture) by at most MEAN_TOL on average (the same
//   picture, softer). Forced off it is the frame drawn before the governor was touched. On a pane of an odd size in device px (the
//   first chain), the half frame is still ceil(pw / 2) x ceil(ph / 2) and no further from the full frame than at an even size (its
//   centre moved half a pixel: not shifted);
// - a scrub held still (held_frames.js hold) is at rest: forced on, it draws half frames while it moves and its frame at full
//   resolution once it stops;
// - the guard (the fixed glide clock, the readings pinned with halfMs): a glide whose frames read over the budget draws its frames at
//   half resolution once STREAK of them did, and one whose frames read under it draws every frame at full resolution; readings back
//   under the budget within the same glide keep it at half (no flicker between sizes); the frame at rest after it, the guard still at
//   its half level (control), is the frame at rest; the guard's log (__cmwSteps({ halfLog })) holds those readings as the guard took
//   them: each the ms pinned, over or under the budget, at the level it was read at and the one it left (half from the STREAKth over);
// - the guard's log on a live glide (the clock real, the app's readings): a chain's cost over the render-ahead line puts the floor
//   at half resolution from the first frame, and the line raised mid-glide drops it; each reading is read at the level the one
//   before left, so the level the floor dropped is in the reading of the frame it dropped on;
// - the regions pulled back over the colour (a disc on plane w₁ of z², then + 1), forced on: at dpr 1 their edges are drawn at full
//   resolution over the scaled-up fill (no edge pass at half the ratio), at dpr 2 at half resolution with it (GLR.drawInverse's passes
//   tapped: the dpr each drew at; the outlines' edge passes are at the full ratio either way).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_TOL = 8, OVER = 40, UNDER = 4, STREAK = 3, GRACE = 1;
// px: the half frame read about 0.004 off, and drawn half a pixel off (its centre not moved) about 0.14, the grid and the outlines
// drawn in place over it
const SHIFT_TOL = 0.05;
const GLIDE_MS = 20, FREEZE = 1e-9;   // the glide's time a frame while it runs to x = MID, and once frozen there (ms)
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR';
const CHAINS = {
  dh: { held: 0.6, path: 'inverse', state: { shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false } },
  poly: { held: 1.6, path: 'mesh', state: { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], sheets: false } },
};
// (a page without the governor reads as one that drew no frame at either size)
const half = () => ev('__cmwSteps().half || { frames: { half: 0, full: 0 }, size: null, guard: null }');
// how far frame a lies from frame b, in px each way: least squares on their luminance, sum((La - Lb) grad Lb) / sum(grad Lb ^ 2)
// (frames kept by grab, of canvasL's size; a picture moved by d px reads about d, the same picture about 0)
const shift = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
  const L = (P, i) => 0.299 * P[i] + 0.587 * P[i + 1] + 0.114 * P[i + 2];
  let nx = 0, dx = 0, ny = 0, dy = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = 4 * (y * W + x), gx = (L(B, i + 4) - L(B, i - 4)) / 2, gy = (L(B, i + 4 * W) - L(B, i - 4 * W)) / 2, e = L(A, i) - L(B, i);
    nx += e * gx; dx += gx * gx; ny += e * gy; dy += gy * gy;
  }
  return [dx ? -nx / dx : 0, dy ? -ny / dy : 0];
})()`);
// the frame at rest on plane i, kept as tag
const restAt = async (i, tag) => {
  await ev(`__cmwSteps({ clock: 0, go: ${i}, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwTime(1), 1');
  await settled({ max: 60000 });
  return grab(tag);
};
await view(1440, 900, false, false);
for (const [name, { held: MID, path: PATH, state }] of Object.entries(CHAINS)) {
  await loadView('steps', 'svhalf' + name + Date.now(), state);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  // ---- rest: full resolution whatever the governor says ----
  await restAt(1, name + 'rest0');
  const r = info[name + ' rest'] = {};
  for (const [k, o] of [['on', 'true'], ['off', 'false']]) {
    await ev(`__cmwSteps({ half: ${o} }); 1`);
    await restAt(1, name + 'rest' + k);
    r[k] = await compare(name + 'rest0', name + 'rest' + k);
  }
  ok(`${name}: at rest, the frame forced at half resolution is the frame at rest (pixel for pixel)`, !!r.on && r.on.max === 0, r.on);
  ok(`${name}: at rest, the frame forced at full resolution is the frame at rest (pixel for pixel)`, !!r.off && r.off.max === 0, r.off);
  // ---- forced: a glide frozen at x = MID (the fixed clock, FREEZE ms a frame: its frames still, the motion under way) ----
  // (the readings pinned under the budget: the guard, and a chain's measured cost, leave the frozen frame at full resolution)
  await ev(`__cmwSteps({ half: null, halfMs: ${UNDER}, clock: 0, go: ${Math.floor(MID)}, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev(`__cmwSteps({ clock: ${GLIDE_MS} }); __cmwSteps({ go: ${Math.floor(MID) + 1} }); 1`);
  await settled({ max: 120000, until: `__cmwSteps().x >= ${MID}`, only: true });
  await ev(`__cmwSteps({ clock: ${FREEZE} }); 1`);
  await settled({ max: 60000 });
  ok(`${name}: the frame frozen at x ≈ ${MID} is still`, await grab(name + 'held0'), null);
  const f = info[name + ' forced'] = {};
  for (const [k, o] of [['on', 'true'], ['off', 'false']]) {
    const h0 = await half();
    await ev(`__cmwSteps({ half: ${o} }); 1`);
    await settled({ max: 60000, until: `(h => !h || h.frames.${k === 'on' ? 'half' : 'full'} > ${h0.frames[k === 'on' ? 'half' : 'full']} + 2)(__cmwSteps().half)` });
    ok(`${name}: the frame frozen at x ≈ ${MID}, forced ${k}, is still`, await grab(name + 'held' + k), null);
    f[k] = { half: await half(), glide: await ev('(g => g && { half: !!g.half, u: g.u, path: g.path })(__cmwSteps().glide)'), pane: await ev('(c => [c.width, c.height])(document.getElementById("canvasL"))') };
  }
  await ev('__cmwSteps({ half: null }), 1');
  const on = f.on, diff = f.diff = await compare(name + 'heldon', name + 'heldoff'), same = f.same = await compare(name + 'held0', name + 'heldoff');
  f.shift = await shift(name + 'heldon', name + 'heldoff');
  // (a pane of an odd size in device px: the half frame's centre moved half a pixel, svHalfPane; on the first chain)
  if (name === 'dh') {
    let odd = null;
    for (const [w, h] of [[1441, 901], [1443, 903], [1445, 905], [1447, 907]]) {
      await view(w, h, false, false);
      await settled({ max: 60000 });
      const c = await ev('(c => [c.width, c.height])(document.getElementById("canvasL"))');
      if (c[0] % 2 || c[1] % 2) { odd = c; break; }
    }
    const o = info[name + ' odd'] = { pane: odd };
    ok(`${name}: control: a window size gives the pane an odd width or height in device px`, !!odd, o);
    if (odd) {
      for (const [k, v] of [['on', 'true'], ['off', 'false']]) {
        const h0 = await half();
        await ev(`__cmwSteps({ half: ${v} }); 1`);
        await settled({ max: 60000, until: `(h => !h || h.frames.${k === 'on' ? 'half' : 'full'} > ${h0.frames[k === 'on' ? 'half' : 'full']} + 2)(__cmwSteps().half)` });
        await grab(name + 'odd' + k);
        o[k] = await half();
      }
      o.diff = await compare(name + 'oddon', name + 'oddoff'); o.shift = await shift(name + 'oddon', name + 'oddoff');
      ok(`${name}: odd size: the half frame is ceil(pw / 2) x ceil(ph / 2) device px`, !!o.on.size && o.on.size[0] === Math.ceil(odd[0] / 2) && o.on.size[1] === Math.ceil(odd[1] / 2), { size: o.on.size, pane: odd });
      ok(`${name}: odd size: the half frame is the full picture, softer (mean channel difference at most ${MEAN_TOL})`, !!o.diff && o.diff.mean <= MEAN_TOL, o.diff);
      ok(`${name}: odd size: the half frame is not shifted (at most ${SHIFT_TOL} px each way)`, o.shift.every((d) => Math.abs(d) <= SHIFT_TOL), { odd: o.shift, even: f.shift });
    }
    await ev('__cmwSteps({ half: null }), 1');
    await view(1440, 900, false, false);
    await settled({ max: 60000 });
  }
  ok(`${name}: control: the frame frozen at x ≈ ${MID} is drawn by the ${PATH} path`, !!f.off.glide && f.off.glide.path === PATH, f.off.glide);
  ok(`${name}: forced on, the moving frame is drawn at half resolution (its glide record)`, !!on.glide && on.glide.half === true, on.glide);
  ok(`${name}: forced on, the half frame is ceil(pw / 2) x ceil(ph / 2) device px`, !!on.half.size && on.half.size[0] === Math.ceil(on.pane[0] / 2) && on.half.size[1] === Math.ceil(on.pane[1] / 2), { size: on.half.size, pane: on.pane });
  ok(`${name}: control: the half frame is not the full one`, !!diff && diff.max > 0, diff);
  ok(`${name}: the half frame is the full picture, softer (mean channel difference at most ${MEAN_TOL})`, !!diff && diff.mean <= MEAN_TOL, diff);
  ok(`${name}: the half frame is not shifted (at most ${SHIFT_TOL} px each way)`, f.shift.every((d) => Math.abs(d) <= SHIFT_TOL), f.shift);
  ok(`${name}: forced off, the moving frame is the frame drawn before (pixel for pixel), at full resolution`, !!same && same.max === 0 && !!f.off.glide && !f.off.glide.half, { same, glide: f.off.glide });
  // ---- a scrub held still is at rest: drawn at full resolution once it stops, even forced on ----
  await ev(`__cmwSteps({ half: true, clock: 0, go: ${Math.floor(MID)}, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  const sh0 = await half();
  await hold(MID);
  ok(`${name}: the scrub held at x = ${MID} is still`, await grab(name + 'scrub'), null);
  const sc = info[name + ' scrub'] = { h0: sh0, h1: await half(), glide: await ev('(g => g && { half: !!g.half, u: g.u })(__cmwSteps().glide)'), cmp: await compare(name + 'scrub', name + 'heldoff') };
  await ev('window.__svScrubUp && __svScrubUp(), __cmwSteps({ half: null }), 1');
  ok(`${name}: control: the scrub drew a half frame while it moved`, sc.h1.frames.half > sc.h0.frames.half, sc);
  ok(`${name}: the scrub held still is drawn at full resolution (its glide record)`, !!sc.glide && sc.glide.half === false, sc.glide);
  // ---- the guard: readings pinned over and under the budget ----
  const g = info[name + ' guard'] = {};
  // (under first, over last: the frame at rest below is read with the guard at its half level)
  for (const [k, ms] of [['under', UNDER], ['over', OVER]]) {
    await ev(`__cmwSteps({ half: null, halfMs: null, clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ halfMs: ${ms}, halfLog: true, clock: 2 }); __cmwSteps({ go: 1 }); 1`);
    const h0 = await half();
    // (GRACE frames unread, then STREAK readings, then the frames that follow)
    await settled({ max: 120000, until: `(h => !h || h.frames.half + h.frames.full >= ${h0.frames.half + h0.frames.full + GRACE + STREAK + 4})(__cmwSteps().half)` });
    const h1 = await half();
    g[k] = { h0, h1, half: h1.frames.half - h0.frames.half, full: h1.frames.full - h0.frames.full, level: h1.guard && h1.guard.level, log: h1.log };
    if (k === 'over') {
      // (back under the budget within the same glide: no probe until a later motion)
      await ev(`__cmwSteps({ halfMs: ${UNDER} }); 1`);
      const n0 = (await half()).frames;
      await settled({ max: 120000, until: `(h => !h || h.frames.half + h.frames.full >= ${n0.half + n0.full + STREAK + 2})(__cmwSteps().half)` });
      const n1 = (await half()).frames;
      g.back = { half: n1.half - n0.half, full: n1.full - n0.full };
    }
  }
  await ev('__cmwSteps({ halfMs: null, clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  ok(`${name}: frames over the budget: the glide goes to half resolution once ${STREAK} of them read over it`, g.over.level === 1 && g.over.half >= 4 && g.over.full <= GRACE + STREAK, g.over);
  ok(`${name}: frames under the budget: every frame of the glide at full resolution`, g.under.half === 0 && g.under.full >= GRACE + STREAK + 4, g.under);
  ok(`${name}: back under the budget within the glide, it stays at half resolution (no flicker)`, g.back.full === 0 && g.back.half >= STREAK + 2, g.back);
  // (the guard's log, __cmwSteps({ halfLog }): its own readings, the ms pinned, each one's verdict and the level it left)
  const logOk = (log, ms, over) => Array.isArray(log) && log.length >= STREAK && log.every((r, i) => r.gpu === ms && r.int === null && r.over === over && r.under === !over && r.lv === (over && i >= STREAK ? 1 : 0) && r.level === (over && i >= STREAK - 1 ? 1 : 0));
  ok(`${name}: the guard's log: under the budget, every reading the ms pinned, under it, at full resolution`, logOk(g.under.log, UNDER, false), g.under.log);
  ok(`${name}: the guard's log: over the budget, every reading over it, the level raised at the ${STREAK}th`, logOk(g.over.log, OVER, true), g.over.log);
  // ---- rest after half-resolution glides: full resolution, the frame at rest as before ----
  await restAt(1, name + 'restAfter');
  const ra = info[name + ' rest after'] = { cmp: await compare(name + 'rest0', name + 'restAfter'), half: await half() };
  ok(`${name}: control: at rest after the glide drawn at half resolution, the guard is at its half level`, !!ra.half.guard && ra.half.guard.level === 1, ra.half);
  ok(`${name}: at rest after glides drawn at half resolution, the frame at rest is the same (pixel for pixel)`, !!ra.cmp && ra.cmp.max === 0, ra);
  // ---- the guard's log on a live glide whose floor drops mid-way: each reading's level is the one its frame is drawn at ----
  // (the app's readings, the clock real: a chain's cost of 1 ms over the render-ahead line of 0.5 ms, with no wait for frames ahead
  // so the glide plays live: the floor is half resolution from its first frame; once the first reading is in, the line goes to
  // 1e9 and the floor drops the level on a later reading's frame; the next reading is read at the level the one before left.
  // The glide at the slowest speed, and the log read once it holds a reading that dropped and one after it, not when the glide
  // ends: a slow machine draws few frames a glide, and one that ended first read no drop (#3168). The glide then ends at once)
  const speed0 = await ev('__cmwSteps().speed');
  await ev('__cmwSteps({ half: null, halfMs: null, clock: 0, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await choose('#svStrip .sv-speed', 'slower');
  await ev('__cmwSteps({ ahead: { cost: 1, ms: 0.5, waitMs: 0 }, halfLog: true }); __cmwSteps({ go: 1 }); 1');
  await settled({ max: 60000, until: '(h => !!h && !!h.log && h.log.length >= 1)(__cmwSteps().half)' });
  await ev('__cmwSteps({ ahead: { ms: 1e9 } }); 1');
  await settled({ max: 60000, until: '(h => !!h && !!h.log && h.log.findIndex((r) => r.lv === 1 && r.level === 0) >= 0 && h.log.findIndex((r) => r.lv === 1 && r.level === 0) < h.log.length - 1)(__cmwSteps().half) || !__cmwSteps().moving' });
  const fl = info[name + ' floor log'] = (await half()).log || [];
  await ev('__cmwSteps({ ahead: { ms: null, waitMs: null }, halfLog: false, go: 0, now: true }); 1');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await choose('#svStrip .sv-speed', speed0);
  const chained = fl.every((r, i) => i === 0 || r.lv === fl[i - 1].level), dropped = fl.some((r) => r.lv === 1 && r.level === 0);
  ok(`${name}: the guard's log on a live glide: the level the floor dropped is in the reading of the frame it dropped on (each reading read at the level the one before left)`, fl.length >= 3 && fl[0].lv === 1 && dropped && chained, fl);
}
// ---- the regions pulled back over the colour: drawn at full resolution under SV_HALF_EDGES_DPR (2), in the half frame from it on ----
// (z², then + 1, a disc on plane w₁ pulled back over the glide's colour; GLR.drawInverse's passes tapped: the dpr each pass drew
// at, the regions' edges (st.edge) apart from the fill)
{
  await view(1440, 900, false, false);
  await loadView('steps', 'svhalfedges' + Date.now(), { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.5 }, { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.6, stage: 1 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '1' }, on: true }], sheets: false });
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  await ev(`(() => { const o = GLR.drawInverse; window.__invDpr = { edge: [], fill: [] }; GLR.drawInverse = (st) => { (st && st.edge ? window.__invDpr.edge : window.__invDpr.fill).push(st && st.dpr); return o(st); }; return 1; })()`);
  for (const dpr of [1, 2]) {
    // (the window a pixel wider at each ratio: a ratio alone resizes no pane)
    await send('Emulation.setDeviceMetricsOverride', { width: 1440 + dpr, height: 900, deviceScaleFactor: dpr, mobile: false });
    await settled({ max: 60000 });
    await ev(`__cmwSteps({ half: true, clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ clock: ${GLIDE_MS} }); __cmwSteps({ go: 1 }); 1`);
    await settled({ max: 120000, until: '__cmwSteps().x >= 0.6', only: true });
    await ev(`__cmwSteps({ clock: ${FREEZE} }); 1`);
    await settled({ max: 60000 });
    const h0 = await half();
    await ev('window.__invDpr = { edge: [], fill: [] }, 1');
    await settled({ max: 60000, until: `(h => !h || h.frames.half > ${h0.frames.half + 2})(__cmwSteps().half)` });
    const t = info['edges dpr ' + dpr] = await ev('(d => ({ edge: [...new Set(d.edge)], fill: [...new Set(d.fill)], n: d.edge.length, nFill: d.fill.length }))(window.__invDpr)');
    t.dpr = await ev('devicePixelRatio'); t.pane = await ev('(c => [c.width, c.height])(document.getElementById("canvasL"))');
    // (edge passes at the full ratio are the outlines', at full resolution whatever the governor; one at half the ratio is the
    // pulled-back region's in the half frame)
    ok(`dpr ${dpr}: control: the glide frame draws edge passes, and its fill at half resolution (dpr ${dpr / 2})`, t.n > 0 && t.fill.includes(dpr / 2), t);
    if (dpr < 2) ok(`dpr ${dpr}: the pulled-back region's edges are drawn at full resolution (no edge pass at dpr ${dpr / 2})`, t.n > 0 && !t.edge.includes(dpr / 2), t);
    else ok(`dpr ${dpr}: the pulled-back region's edges are drawn at half resolution, with the fill (an edge pass at dpr ${dpr / 2})`, t.edge.includes(dpr / 2), t);
  }
  await ev('__cmwSteps({ half: null, clock: 0, go: 0, now: true }); 1');
  await view(1440, 900, false, false);
}
return { pass: fails.length === 0, fails, info };
