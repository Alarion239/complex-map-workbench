// A moving glide frame that would miss its budget draws its colour layer at half resolution and scales it up (svHalfColour,
// GLR.CostGuard's hysteresis); a frame at rest is always drawn at full resolution. Two chains on the Plane, Everywhere: the
// Douady–Hubbard map (its glide drawn by the inverse pass, frozen at u = 0.6) and z², then z + 0.2·z̄ (frozen on its second step,
// which has no inverse plan: the carried meshes), each with the steps view's look (not bare: the grid and the outlines over the colour
// layer).
// - Rest: the frame at rest on plane w₁ is the same, pixel for pixel, with the governor forced at half resolution, forced at full, and
//   after a glide drawn at half resolution (the guard then at its half level);
// - forced (__cmwSteps({ half })): a glide frozen mid-way (the fixed clock: its motion under way, its frames still) draws at half
//   resolution when forced on: the glide's record says so, the half frame is ceil(pw / 2) x ceil(ph / 2) device px, and the frame
//   differs from the frame forced at full resolution (control: they are not the same picture) by at most MEAN_TOL on average (the same
//   picture, softer). Forced off it is the frame drawn before the governor was touched;
// - a scrub held still (held_frames.js hold) is at rest: forced on, it draws half frames while it moves and its frame at full
//   resolution once it stops;
// - the guard (the fixed glide clock, the readings pinned with halfMs): a glide whose frames read over the budget draws its frames at
//   half resolution once STREAK of them did, and one whose frames read under it draws every frame at full resolution; readings back
//   under the budget within the same glide keep it at half (no flicker between sizes).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MEAN_TOL = 8, OVER = 40, UNDER = 4, STREAK = 3, GRACE = 1;
const GLIDE_MS = 20, FREEZE = 1e-9;   // the glide's time a frame while it runs to x = MID, and once frozen there (ms)
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR';
const CHAINS = {
  dh: { held: 0.6, path: 'inverse', state: { shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false } },
  poly: { held: 1.6, path: 'mesh', state: { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], sheets: false } },
};
// (a page without the governor reads as one that drew no frame at either size)
const half = () => ev('__cmwSteps().half || { frames: { half: 0, full: 0 }, size: null, guard: null }');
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
  await ev(`__cmwSet('morphPaths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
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
  ok(`${name}: control: the frame frozen at x ≈ ${MID} is drawn by the ${PATH} path`, !!f.off.glide && f.off.glide.path === PATH, f.off.glide);
  ok(`${name}: forced on, the moving frame is drawn at half resolution (its glide record)`, !!on.glide && on.glide.half === true, on.glide);
  ok(`${name}: forced on, the half frame is ceil(pw / 2) x ceil(ph / 2) device px`, !!on.half.size && on.half.size[0] === Math.ceil(on.pane[0] / 2) && on.half.size[1] === Math.ceil(on.pane[1] / 2), { size: on.half.size, pane: on.pane });
  ok(`${name}: control: the half frame is not the full one`, !!diff && diff.max > 0, diff);
  ok(`${name}: the half frame is the full picture, softer (mean channel difference at most ${MEAN_TOL})`, !!diff && diff.mean <= MEAN_TOL, diff);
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
  for (const [k, ms] of [['over', OVER], ['under', UNDER]]) {
    await ev(`__cmwSteps({ half: null, halfMs: null, clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ halfMs: ${ms}, clock: 2 }); __cmwSteps({ go: 1 }); 1`);
    const h0 = await half();
    // (GRACE frames unread, then STREAK readings, then the frames that follow)
    await settled({ max: 120000, until: `(h => !h || h.frames.half + h.frames.full >= ${h0.frames.half + h0.frames.full + GRACE + STREAK + 4})(__cmwSteps().half)` });
    const h1 = await half();
    g[k] = { h0, h1, half: h1.frames.half - h0.frames.half, full: h1.frames.full - h0.frames.full, level: h1.guard && h1.guard.level };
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
  // ---- rest after half-resolution glides: full resolution, the frame at rest as before ----
  await restAt(1, name + 'restAfter');
  const ra = info[name + ' rest after'] = { cmp: await compare(name + 'rest0', name + 'restAfter'), half: await half() };
  ok(`${name}: at rest after glides drawn at half resolution, the frame at rest is the same (pixel for pixel)`, !!ra.cmp && ra.cmp.max === 0, ra);
}
return { pass: fails.length === 0, fails, info };
