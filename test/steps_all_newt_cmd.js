// The steps view's All-at-once glide (map mode 3) through a step whose homotopy is inverted by Newton's method (#1742):
// the span is drawn by the inverse pass with the Newton op and seeds the step uses when it glides alone (Alexander's
// answer A), when that op is the span's first inverted one (the roots pass serves it, as a step's glide); a span whose
// Newton op is not the first inverted, or whose glide a step at a time would keep on the carried meshes, keeps them,
// with its reason. Colour from z, Everywhere.
//  - same as a step at a time: [1 z, f] all at once at u is [f] a step at a time at u (the first step the identity at
//    every t), on all but SAME_MAX of the pane, for f = z⁵ + z (its Newton op finds every root) and inverse Joukowski
//    (seeded by its exact inverse at t = 1); both frames the inverse pass's, the All-at-once one's ops holding NEWT; each
//    frame read once it holds still (still(): two reads one picture to DIFF_TOL);
//  - composed, Newton last: [Cayley, z⁵ − 2z + 1] past u = 0.3 and 0.6 is the inverse pass's, all at once, and the frame
//    just short of the last plane (u past ARRIVE_U, slowed past NEAR_END: the polynomial's homotopy moves the colour's
//    contours fast near u = 1, 0.6 % of the pane at u 0.99965, its lines alone) is the plane at rest on all but
//    ARRIVE_MAX of the pane;
//  - every zoom: that span's frame at u = 0.6 at the phone's view, at the source scale and at ZOOM times it, both the
//    inverse pass's, with no more specks (a front sheet flipping pixel by pixel, tools/glide_frames.js's count) at ZOOM
//    than SPECK_MAX;
//  - downward: [Joukowski, Cayley, z⁵ − 2z + 1] from w₃ to w₁, frozen just short of w₁ (x below 1 + DOWN_FINE_X), at the
//    phone's view, is the inverse pass's and differs from w₁ at rest in at most DOWN_MAX of the pane, the colour layer
//    alone (as steps_all_key reads its downward leg): the span's key at u meets plane w₁'s as u -> 0, as it meets w₃'s as
//    u -> 1. Keyed by w₃ at every u, the Cayley homotopy's pole pulled back through Joukowski would put Joukowski's other
//    sheet in front outside an ellipse (19 % of the pane). The frame is frozen nearer w₁ than steps_all_key's (the
//    polynomial's homotopy moves the colour's contours fast near u = 0: 4.4 % of the pane at x 1.0054, its lines alone);
//  - into a plane whose step has no inverse plan of its own (DH's, seeded: through the Everywhere guard): [Cayley, DH],
//    the frame just short of w₂ (u past ARRIVE_U) is the inverse pass's and w₂ at rest on all but ARRIVE_MAX of the pane
//    (that plane's key is the window alone, which the span's key meets at u = 1: svKeyFade). Control: DH's own glide a
//    step at a time, from w₁, frozen as near w₂, meets the same frame at rest;
//  - at rest on the phone: w₂ after [Cayley, DH] and after [Cayley, Böttcher] all at once is drawn by the inverse pass
//    (neither step has an exact inverse: its homotopy's form at t = 1, the form the glide's frames take, a Newton op
//    seeded by walks back), not by the carried mesh, which tears round the no-value disc; and it is the glide's last
//    frame on all but REST_EDGE_MAX of the pane, the colour layer alone; and so in the region scope with a disc on w₂
//    itself (W2_DISC, a region of a later plane, which takes the whole plane's path);
//  - a region through a Newton op with neither seeds nor every root: [Cayley, Γ] with a disc on z, the region scope,
//    all at once on the phone, is drawn by the carried meshes at both ends (across the span, Γ's Newton op finds some
//    of the disc's points over w, so the inverse pass would splatter it), and its frame short of w₂ is w₂ at rest on
//    all but REGION_END_MAX of the pane;
//  - no carried frame between the planes: every frame a glide of [1 z, z⁵ + z] draws between them is the inverse pass's;
//  - the globe: [1 z, z⁵ + z] all at once on the globe is drawn by the path [z⁵ + z]'s glide a step at a time takes there;
//  - the span's key between the steps of its pole tracks (t = j/64, read between them by interpolation): a track's pole
//    that is a pole the plan names (Cayley's, as its homotopy moves it) is that one pole all the way between two steps,
//    so the key of [Cayley, DH] has as many points at u = j/64 as half a step later (KEY_J); and no pole counts twice:
//    no two points of [Cayley, Γ]'s key (whose tracks find each of Γ's poles from more than one seed) lie within
//    KEY_ONE of each other;
//  - into a plane with no inverse plan of its own, whose key is the window alone: the span's key is its map's own poles
//    (its tracks'), fading as u -> 1, as a step's glide into that plane is keyed (svSheetKeyAt), with none of the plan's
//    points: the span from w₁ into w₃ over [Joukowski, Cayley, z⁵ − 2z + 1] has every point of its key on one of its
//    tracks at KEY_NOPLAN_U (Joukowski's pole at 0, which the plan names, is no pole of the span's map past Cayley, and
//    fading at the window's centre it would swap the front sheet over most of the phone's pane on the way down from w₃);
//  - into a plane with an inverse plan, through a Newton step that is not entire (inverse Joukowski's): a far pole the
//    plan names and the track that finds it are one pole at the tracks' steps too (the search reads a pole pulled back
//    from far off by up to 1e-8 times its residue, which grows as |p|^2), so the key of [Joukowski, Cayley, inverse
//    Joukowski] from w₁ has as many points at u = j/64 as half a step later (KEY_FAR_J); and no point comes or goes at
//    once where a seed step's search finds again a pole a track follows, stopped elsewhere in its stop disc (as
//    [Cayley, exp, inverse Joukowski]'s at its seed steps 16 and 24): that key's total weight changes by at most
//    KEY_W_STEP between eighths of a step of its tracks over two steps from each of KEY_MERGE_J, and so does the
//    order-5 span's from KEY_MERGE_J5;
//  - each point of the span's key is a pole of the span's map, and two of its points are two poles: within KEY_POLE_R
//    of each a circle winds about a pole of the map (cpuMap's, mode 3), and about two points closer than 2 KEY_POLE_R a
//    circle around both winds as often as the two do apart, at KEY_POLE_U of [Joukowski, Cayley, z⁵ − 2z + 1] from w₁
//    into w₃ (its poles of order 5, Cayley's past the polynomial and Joukowski) and of [z², Γ] and [z³, Γ] (Γ's at 0,
//    of order 2 and 3): the tracks' search stops where |1/F| < 1e-8, out to (1e-8 |c|)^(1/m) from a pole of order m,
//    so unpolished, one pole of order 5 is several points 0.01 to 0.3 off it (#3186);
//  - a frame held there keys the same on the tracks its slices made (their points unpolished, the frame refining those
//    its key reads) as once the idle slices have polished them, within KEY_HELD_TOL: no change at rest when the polish
//    lands (#3186);
//  - which steps are the span's Newton steps: a step before the span stands for itself (its own plan), so the span
//    from w₁ over [inverse Joukowski, Cayley, z⁵ − 2z + 1] (inverse Joukowski's own plan exact, its glide Newton's) has
//    one Newton step, its last, and is the inverse pass's;
//  - controls that keep the carried meshes, each with its reason: [1 z, Γ] (Everywhere under a Newton inverse with
//    neither seeds nor every root, as Γ's glide a step at a time), and [z⁵ + z, Cayley] (its Newton op is not the first
//    inverted: a Newton step before the span's last).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
info.warm = [];   // (each wait for the warm-up queue: its ms and the jobs queued when it began)
const { grab, snap, keep, compareKept, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { CAP } = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_frames.js'));
const MUL = (c) => ({ type: 'mul', params: { c }, on: true }), POLY = (co) => ({ type: 'poly', params: { co }, on: true });
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, IJOUK = { type: 'ijouk', params: {}, on: true }, DH = { type: 'dh', params: {}, on: true };
const BOTT = { type: 'bottcher', params: { c: '-1', N: 64 }, on: true };   // (Böttcher's φ_c at c = −1: no exact inverse, its homotopy's Newton op seeded, as DH's)
const W2_DISC = { id: 'd2', kind: 'disc', c: [0.6, 0], r: 0.9, ci: 0, visible: true, stage: 2 };   // (a disc on w₂ across the no-value disc's edge)
const GAMMA = { type: 'gamma', params: {}, on: true }, Z_DISC = { id: 'd0', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true };   // (a disc on z)
// the share of the pane a region's All-at-once glide through Γ may differ, just short of w₂, from w₂ at rest
const REGION_END_MAX = 0.005;
// the step-at-a-time region rows' scales (×1 and ×¼, as #3478's) and the held places of Γ's glide into w₂
const STEP_GAMMA_S = [[90, '1'], [22.5, '¼']], STEP_GAMMA_X = [1.975, 1.999999], STEP_GAMMA_END = 1e-5;
const P5 = POLY('1, 0, 0, 0, 1, 0'), P5B = POLY('1, 0, 0, 0, -2, 1');
// [1 z, f] against [f]
const SAME = [{ name: 'z⁵ + z', f: P5, s: 80 }, { name: 'inverse Joukowski', f: IJOUK, s: 80 }];
const SAME_U = [0.3, 0.7];
const SAME_MAX = 0.002;            // the share of the pane the two frames may differ in by more than DIFF_TOL
const COMPOSED = { name: 'Cayley, then z⁵ − 2z + 1', steps: [CAYLEY, P5B], s: 90 };
const AT_U = [0.3, 0.6], NEAR_END = 0.9985, ARRIVE_U = 0.9999, STEP_SLOW = 0.05;   // (the glide's x over n: past NEAR_END it slows, past ARRIVE_U it is frozen)
const ARRIVE_MAX = 0.005;          // the share of the pane the last frame may differ from the plane at rest in
const PHONE = [360, 640];          // the phone's view, where the zoom and the downward rows are read
const ZOOM = 4, ZOOM_U = 0.6, SPECK_MAX = 40;   // the zoom row's scale factor and place, and the specks a frame may have
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5B], DOWN_S = 80;
const DOWN_NEAR_X = 0.06, DOWN_FINE_X = 0.0006, FINE_CLOCK_MS = 0.2;   // the glide slows below 1 + DOWN_NEAR_X, is frozen below 1 + DOWN_FINE_X
// (the fine stage of the two rows that go to a plane's last 1e-3 or less in one glide, the downward row and DH's a
// step at a time: the distance to the plane falls by a constant factor a frame, so the frames to the freeze go as 1 /
// the clock. A frame of these chains takes about 180 ms on llvmpipe at 1x. The downward row takes 187 frames at 1 ms
// (35 s), so about 940 at FINE_CLOCK_MS (170 s, near the wait's 180 s) and about 94 at STAGE_CLOCK_MS; DH's takes 573
// at FINE_CLOCK_MS, 99 at 1 ms and about 50 at STAGE_CLOCK_MS, so a machine several times as slow still holds the
// wait)
const STAGE_CLOCK_MS = 2;
const KEY_J = [6, 14, 22, 30, 38, 46, 54], KEY_U = [0.2, 0.4, 0.6, 0.8], KEY_ONE = 1e-6, KEY_NOPLAN_U = [0.5, 0.8, 0.9];   // the key rows' steps of the tracks (of 64) and places, and one pole's spread (relative)
const KEY_FAR_J = [1, 2, 3, 5];   // the far-pole row's steps of the tracks, of 64
const KEY_POLE_R = 0.02, KEY_POLE_U = [0.5, 0.8];   // the pole row's radius about each key point, and its places
const KEY_HELD_TOL = 1e-9;          // how far a held frame's key may move when the idle slices polish its tracks
const KEY_MERGE_J5 = [8, 24, 40, 56];   // the merge row's first steps of the order-5 span's tracks (of 64)
const KEY_MERGE_J = [14, 16, 22, 24];  // the merge row's first steps of [Cayley, exp, inverse Joukowski]'s tracks, of 64
// the key's total weight's largest change an eighth of a step: a point that fades in or out evenly over a step changes
// it by an eighth, four at once by a half; a point taken or dropped at once changes it by 1
const KEY_W_STEP = 0.5;
const DOWN_MAX = 0.02;             // the share of the pane the downward glide's last frame may differ from w₁ at rest in (as steps_all_key's)
const REST_EDGE_MAX = 0.0005;      // the share of the pane w₂ at rest after [Cayley, DH] or [Cayley, Böttcher] may differ from the glide's last frame in, the colour layer alone (the carried mesh's shards round the no-value disc: 0.6 % and 0.4 %)
const GLIDE_CLOCK_MS = 20, FREEZE_CLOCK_MS = 1e-9;   // the glide's time a frame while it runs, and once frozen
const START_WAIT = 30000, GLIDE_WAIT = 180000, DRAWN_WAIT = 120000;   // ms
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const rec = () => ev('(() => { const q = __cmwSteps(); return { x: q.x, all: q.all, mode: q.between && q.between.mode, rec: q.glide && { all: q.glide.all, u: q.glide.u, path: q.glide.path, reason: q.glide.reason, ops: q.glide.ops } }; })()');
const globeRec = () => ev('(() => { const q = __cmwSteps(), g = __cmwSvGlobe(0, 0); return { x: q.x, all: q.all, mode: q.between && q.between.mode, surf: q.surf, globe: { path: g.path, u: g.u } }; })()');
const open = async (steps, s, homAll, surf = 'plane', shapes = [], scope = 'all') => {
  const ns = 'svan' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes, steps, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: START_WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  return ev('__cmwSteps().planes.length - 1');
};
// at rest on plane i, its frame drawn
const rest = async (i) => { await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` }); };
// the glide from plane `from` to plane `to` frozen once the thread is past x (below x going down; fine: a second x it
// goes on to at fineClock ms of glide a frame first, FINE_CLOCK_MS by default)
const frozenPast = async (from, to, x, fine = null, fineClock = FINE_CLOCK_MS) => {
  const down = to < from, past = (v) => `__cmwSteps().x ${down ? '<' : '>'} ${v}`;
  await rest(from);
  await ev(`__cmwSteps({ clock: ${GLIDE_CLOCK_MS} })`); await ev(`__cmwSteps({ go: ${to} })`);
  await settled({ max: GLIDE_WAIT, until: past(x), only: true });
  if (fine != null) { await ev(`__cmwSteps({ clock: ${fineClock} })`); await settled({ max: GLIDE_WAIT, until: past(fine), only: true }); }
  await ev(`__cmwSteps({ clock: ${FREEZE_CLOCK_MS} })`);
  await settled({ max: DRAWN_WAIT, until: drawn });
  return rec();
};
const inverse = (g) => g.all && g.mode === 3 && !!g.rec && g.rec.all && g.rec.path === 'inverse';
// a frame of a glide held on the frozen clock, kept as tag once it and the frame STILL_FRAMES animation frames later are
// one picture (no pixel over DIFF_TOL apart): the frozen clock still moves x by about 1e-11 a frame, and a frame through a
// Newton op redrawn there differs from the last by a level of a channel at a few pixels, a step's glide as a span's, so
// grab's two equal reads never come. The page's animation frames are counted, as held_frames' hold waits for two
const STILL_FRAMES = 2;
const animFrames = `(() => { if (!window.__anGf) { const G = window.__anGf = { n: 0 }; const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const tick = () => { G.n++; raf(tick); }; raf(tick); } return window.__anGf.n; })()`;
const still = async (tag) => {
  const n0 = await ev(animFrames);
  await snap(tag + '~');
  await settled({ max: DRAWN_WAIT, until: `${animFrames} >= ${n0 + 1 + STILL_FRAMES} && ${drawn}`, only: true });
  await snap(tag);
  const d = await compare(tag + '~', tag);
  return !!d && d.frac === 0;
};
// a still frame of the colour layer alone (the glide's tile, a chip over the plane, hidden), as steps_all_key grabs
const tileHidden = (on) => ev(`(() => { let s = document.getElementById('qaNoTile'); if (!s) { s = document.createElement('style'); s.id = 'qaNoTile'; document.head.append(s); } s.textContent = ${on} ? '#svTile{visibility:hidden!important}' : ''; return 1; })()`);
// (rest: a plane at rest, which draws no glide frames: grab's two equal reads)
const stillBare = async (tag, rest = false) => { await ev('__cmwSteps({ bare: true })'); await tileHidden(true); await settled({ max: DRAWN_WAIT, until: drawn }); const r = rest ? await grab(tag) : await still(tag); await tileHidden(false); await ev('__cmwSteps({ bare: false })'); return r; };
// the left pane's specks now (tools/glide_frames.js's count, on the pane's full canvas)
const specks = async () => { await ev(CAP); return ev('(__gf.fr = [], __gf.prev = null, __gf.grab(false), __gf.fr[0].specks)'); };
await view(1200, 800, false, false);
// ---- [1 z, f] all at once against [f] a step at a time, at the same u ----
for (const c of SAME) for (const u of SAME_U) {
  const tag = `${c.name}, u ${u}`;
  await open([MUL('1'), c.f], c.s, true);
  const g = await frozenPast(0, 2, 2 * u);
  ok(`${tag}: [1 z, f] all at once: a frame between the planes, the inverse pass's, through f's Newton op`, inverse(g) && Array.isArray(g.rec.ops) && g.rec.ops.includes('NEWT'), g);
  ok(`${tag}: the All-at-once frame holds still`, await still('A'), null);
  await keep('A');
  // (the span's progress is x / 2; step 2 runs at that time, step 1 is the identity)
  const at = g.x / 2;
  await open([c.f], c.s, false);
  await ev(`__cmwSteps({ x: ${at} }), 1`);
  // (and its frame's record: a step-at-a-time frame can be drawn held while its pole tracks are made, before it has one)
  await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${at}) < 1e-12 && ${drawn} && !!__cmwSteps().glide` });
  const h = await rec();
  ok(`${tag}: [f] a step at a time at the same u: the inverse pass's frame`, h.mode === 1 && !!h.rec && h.rec.path === 'inverse' && Math.abs(h.rec.u - at) < 1e-9, h);
  ok(`${tag}: the step-at-a-time frame holds still`, await still('B'), null);
  await keep('B');
  const d = compareKept('A', 'B');
  info[tag] = { g, h, d };
  ok(`${tag}: the two frames are one picture (at most ${SAME_MAX * 100} % of the pane apart)`, !!d && d.shown[0] && d.shown[1] && d.frac <= SAME_MAX, d);
}
// ---- composed, Newton last ----
{
  const c = COMPOSED, n = await open(c.steps, c.s, true);
  await rest(n);
  ok(`${c.name}: the last plane's frame at rest settles`, await grab('RN'), null);
  for (const u of AT_U) {
    const g = await frozenPast(0, n, u * n);
    info[`${c.name} u ${u}`] = g;
    ok(`${c.name} u ${u}: a frame between the planes, all at once, the inverse pass's`, inverse(g), g);
  }
  const g = await frozenPast(0, n, NEAR_END * n, ARRIVE_U * n);
  ok(`${c.name}: the frame short of the last plane holds still`, await still('E'), null);
  const d = await compare('E', 'RN');
  info[`${c.name} arrive`] = { g, frac: d && d.frac };
  ok(`${c.name}: the frame short of the last plane is the inverse pass's`, inverse(g) && g.x < n, g);
  ok(`${c.name}: it is the plane at rest (at most ${ARRIVE_MAX * 100} % of the pane apart)`, !!d && d.frac <= ARRIVE_MAX, info[`${c.name} arrive`]);
}
// ---- into a plane with no inverse plan of its own (DH's), Everywhere ----
{
  const n = await open([CAYLEY, DH], 90, true);
  await rest(n);
  ok('[Cayley, DH]: w₂ at rest settles', await grab('RD'), null);
  const g = await frozenPast(0, n, NEAR_END * n, ARRIVE_U * n);
  ok('[Cayley, DH]: the frame short of w₂ is the inverse pass\'s', inverse(g) && g.x < n, g);
  ok('[Cayley, DH]: the frame short of w₂ holds still', await still('ED'), null);
  const d = await compare('ED', 'RD');
  info.dh = { g, frac: d && d.frac };
  ok(`[Cayley, DH]: it is w₂ at rest (at most ${ARRIVE_MAX * 100} % of the pane apart)`, !!d && d.frac <= ARRIVE_MAX, info.dh);
  // (control: DH's glide a step at a time, w₁ to w₂, slowed STEP_SLOW short of w₂: a step's glide moves x twice as fast)
  const m = await open([CAYLEY, DH], 90, false);
  await rest(m);
  ok('control: [Cayley, DH] a step at a time, w₂ at rest settles', await grab('RS'), null);
  const h = await frozenPast(m - 1, m, m - STEP_SLOW, m - 1 + ARRIVE_U, STAGE_CLOCK_MS);
  ok('control: DH\'s glide a step at a time, short of w₂, is the inverse pass\'s', h.mode === 1 && !!h.rec && h.rec.path === 'inverse' && h.x < m, h);
  ok('control: its frame holds still', await still('ES'), null);
  const e = await compare('ES', 'RS');
  info.dhStep = { h, frac: e && e.frac };
  ok(`control: DH's glide a step at a time meets w₂ at rest (at most ${ARRIVE_MAX * 100} % of the pane apart)`, !!e && e.frac <= ARRIVE_MAX, info.dhStep);
}
// ---- every zoom, and downward, at the phone's view ----
await view(PHONE[0], PHONE[1], false, true);
{
  const c = COMPOSED, z = {};
  for (const s of [c.s, ZOOM * c.s]) {
    const n = await open(c.steps, s, true);
    const g = await frozenPast(0, n, ZOOM_U * n);
    z[s] = { g, specks: await specks() };
    ok(`${c.name} at ${s / c.s}× the scale, u ${ZOOM_U}: the inverse pass's frame`, inverse(g), g);
  }
  info.zoom = z;
  ok(`${c.name}, u ${ZOOM_U}: no shards at ${ZOOM}× the scale (at most ${SPECK_MAX} specks, as at 1×)`, z[ZOOM * c.s].specks <= SPECK_MAX && z[c.s].specks <= SPECK_MAX, z);
}
{
  const n = await open(DOWN, DOWN_S, true);
  await rest(1);
  ok('down: w₁ at rest holds still', await stillBare('R1', true), null);
  const g = await frozenPast(n, 1, 1 + DOWN_NEAR_X, 1 + DOWN_FINE_X, STAGE_CLOCK_MS);
  ok(`down: the glide from w₃ is frozen short of w₁, the inverse pass's`, inverse(g) && g.x < 1 + DOWN_FINE_X && g.x > 1, g);
  ok('down: its frame holds still', await stillBare('D'), null);
  const d = await compare('D', 'R1');
  info.down = { g, frac: d && d.frac };
  ok(`down: the glide's last frame is w₁, the plane it lands on (at most ${DOWN_MAX * 100} % of the pane apart)`, !!d && d.frac <= DOWN_MAX, info.down);
}
for (const [name, f] of [['DH', DH], ['Böttcher', BOTT]]) {
  const tag = `phone: [Cayley, ${name}]`, n = await open([CAYLEY, f], 90, true);
  await rest(n);
  const r = await ev('__cmwSteps().rest');
  ok(`${tag}: w₂ at rest is drawn by the inverse pass (the glide's end form), not the carried mesh`, !!r && r.a === n && r.path === 'inverse', r);
  ok(`${tag}: w₂ at rest holds still`, await stillBare('RP', true), null);
  const g = await frozenPast(0, n, NEAR_END * n, ARRIVE_U * n);
  ok(`${tag}: the frame short of w₂ is the inverse pass's`, inverse(g) && g.x < n, g);
  ok(`${tag}: its frame holds still`, await stillBare('EP'), null);
  const d = await compare('EP', 'RP');
  info[`rest ${name}`] = { r, g, frac: d && d.frac };
  ok(`${tag}: w₂ at rest is the glide's last frame, with no shards round the no-value disc (at most ${REST_EDGE_MAX * 100} % of the pane apart)`, !!d && d.frac <= REST_EDGE_MAX, info[`rest ${name}`]);
}
{
  // (a region on w₂ itself, the region scope: a region of a later plane than z's, drawn at rest by the whole plane's path)
  const tag = 'phone: [Cayley, DH], a disc on w₂', n = await open([CAYLEY, DH], 90, true, 'plane', [W2_DISC], 'in');
  await rest(n);
  const r = await ev('__cmwSteps().rest');
  ok(`${tag}: w₂ at rest is drawn by the inverse pass, not the carried mesh`, !!r && r.a === n && r.path === 'inverse', r);
  ok(`${tag}: w₂ at rest holds still`, await stillBare('RQ', true), null);
  const g = await frozenPast(0, n, NEAR_END * n, ARRIVE_U * n);
  ok(`${tag}: the frame short of w₂ is the inverse pass's`, inverse(g) && g.x < n, g);
  ok(`${tag}: its frame holds still`, await stillBare('EQ'), null);
  const d = await compare('EQ', 'RQ');
  info.restW2Disc = { r, g, frac: d && d.frac };
  ok(`${tag}: w₂ at rest is the glide's last frame (at most ${REST_EDGE_MAX * 100} % of the pane apart)`, !!d && d.frac <= REST_EDGE_MAX, info.restW2Disc);
}
{
  // (a region through an All-at-once glide over Γ, whose Newton op there has neither seeds nor every root: it finds
  // some of a region's points over w, so the carried meshes draw the span, as they draw the plane at rest it lands on)
  const tag = 'phone: [Cayley, Γ], a disc on z', n = await open([CAYLEY, GAMMA], 90, true, 'plane', [Z_DISC], 'in');
  await rest(n);
  ok(`${tag}: w₂ at rest holds still`, await stillBare('RG', true), null);
  const g = await frozenPast(0, n, NEAR_END * n, ARRIVE_U * n);
  const mesh = (q) => q.all && q.mode === 3 && !!q.rec && q.rec.path === 'mesh' && /^a region under a Newton inverse with neither seeds nor every root/.test(q.rec.reason || '');
  ok(`${tag}: the frame short of w₂ is the carried meshes', with the reason`, mesh(g), g);
  ok(`${tag}: its frame holds still`, await stillBare('EG'), null);
  const d = await compare('EG', 'RG');
  // (going down, the glide frozen once x is below DOWN_NEAR_X: the frame there is the carried meshes', with x > 0)
  const h = await frozenPast(n, 0, DOWN_NEAR_X);
  info.regionGamma = { g, h, frac: d && d.frac };
  ok(`${tag}: the frame short of z, going down, is the carried meshes' too`, mesh(h) && h.x > 0, h);
  ok(`${tag}: the frame short of w₂ is w₂ at rest (at most ${REGION_END_MAX * 100} % of the pane apart): no splatter, no pop`, !!d && d.frac <= REGION_END_MAX, info.regionGamma);
}
await view(1200, 800, false, false);
// ---- a step's own glide whose Newton op's seeds miss the region's points (#3478) ----
for (const [s, zoom] of STEP_GAMMA_S) {
  // ([Cayley, Γ] a step at a time: Γ, the second step, glides by a Newton op seeded about the disc's image alone; over
  // most of w₂ a w has preimages in the disc near several of Γ's poles, so that op finds some of them, and the carried
  // meshes draw the glide, as they draw w₂ at rest)
  const tag = `desk ×${zoom}: [Cayley, Γ], a disc on z, a step at a time`, n = await open([CAYLEY, GAMMA], s, false, 'plane', [Z_DISC], 'in');
  await rest(n);
  ok(`${tag}: w₂ at rest holds still`, await stillBare('RS', true), null);
  const mesh = (q) => !!q.rec && q.rec.path === 'mesh' && /^a region whose points the Newton op's seeds miss/.test(q.rec.reason || '');
  for (const x of STEP_GAMMA_X) {
    // (at rest on w₁ with its glides made ready, the seed check among them: svReady's inverse part)
    await rest(n - 1);
    await kit.warmed(`__cmwSteps().ready.ready && ${drawn}`, DRAWN_WAIT, { what: `x = ${x}: at rest on w${n - 1}`, log: info.warm });
    await ev(`__cmwSteps({ x: ${x} }), 1`);
    await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-12 && !!__cmwSteps().glide && __cmwSvFixed() && ${drawn}` });
    const g = await rec();
    ok(`${tag}, x ${x}: the carried meshes' frame, with the reason`, mesh(g), g);
    ok(`${tag}, x ${x}: its frame holds still`, await stillBare('SG'), null);
    const d = await compare('SG', 'RS');
    info[`${tag}, x ${x}`] = { g, frac: d && d.frac };
    // (short of w₂ by STEP_GAMMA_END at most, the glide's frame is w₂ at rest: the arrival swaps no part of the pane)
    if (2 - x <= STEP_GAMMA_END) ok(`${tag}, x ${x}: the frame is w₂ at rest (at most ${REGION_END_MAX * 100} % of the pane apart): no splatter, no pop`, !!d && d.frac <= REGION_END_MAX, info[`${tag}, x ${x}`]);
  }
}
// ---- no carried frame between the planes ----
{
  await open([MUL('1'), P5], 80, true);
  await rest(0);
  await ev(`(() => { const P = window.__anPaths = []; const raf = window.__rafOrig || requestAnimationFrame.bind(window);
    const tick = () => { const q = __cmwSteps(); if (q.moving && q.glide && q.glide.all) P.push(q.glide.path); if (!window.__anStop) raf(tick); }; window.__anStop = false; raf(tick); return 1; })()`);
  await ev(`__cmwSteps({ clock: ${GLIDE_CLOCK_MS} })`); await ev('__cmwSteps({ go: 2 })');
  await settled({ max: GLIDE_WAIT, until: '!__cmwSteps().moving && __cmwSteps().x === 2', only: true });
  const paths = await ev('(window.__anStop = true, window.__anPaths)');
  const counts = paths.reduce((m, p) => Object.assign(m, { [p]: (m[p] || 0) + 1 }), {});
  info.frames = counts;
  ok('[1 z, z⁵ + z]: every frame its glide draws between the planes is the inverse pass\'s', paths.length > 0 && paths.every((p) => p === 'inverse'), counts);
}
// ---- the globe ----
{
  const n = await open([MUL('1'), P5], 80, true, 'sphere');
  await rest(0);
  await ev(`__cmwSteps({ clock: ${GLIDE_CLOCK_MS} })`); await ev(`__cmwSteps({ go: ${n} })`);
  await settled({ max: GLIDE_WAIT, until: `__cmwSteps().x > ${0.6 * n}`, only: true });
  await ev(`__cmwSteps({ clock: ${FREEZE_CLOCK_MS} })`); await settled({ max: DRAWN_WAIT, until: drawn });
  const g = await globeRec();
  await open([P5], 80, false, 'sphere');
  await ev(`__cmwSteps({ x: ${g.x / 2} }), 1`);
  await settled({ max: DRAWN_WAIT, until: `Math.abs(__cmwSteps().x - ${g.x / 2}) < 1e-12 && ${drawn}` });
  const h = await globeRec();
  info.globe = { g, h };
  ok('the globe: [1 z, z⁵ + z] all at once takes the path [z⁵ + z] takes a step at a time', g.all && g.mode === 3 && g.surf === 'sphere' && !!g.globe.path && g.globe.path === h.globe.path, info.globe);
}
// ---- the span's key between the steps of its pole tracks, and the span's Newton steps ----
const keySpan = (a, b, u) => ev(`__cmwSvKeySpan(${a}, ${b}, ${u})`);
const spread = (sing) => { let m = Infinity; for (let i = 0; i < sing.length; i++) for (let j = i + 1; j < sing.length; j++) m = Math.min(m, Math.hypot(sing[i][0] - sing[j][0], sing[i][1] - sing[j][1]) / (1 + Math.hypot(sing[i][0], sing[i][1]))); return m; };
{
  await open([CAYLEY, { type: 'dh', params: {}, on: true }], 90, true);
  const rows = [];
  for (const j of KEY_J) { const A = await keySpan(0, 2, j / 64), B = await keySpan(0, 2, (j + 0.5) / 64); rows.push({ j, at: A.sing && A.sing.length, mid: B.sing && B.sing.length, path: A.path }); }
  info.keyDH = rows;
  ok('[Cayley, DH]: the span\'s key has as many points at each step of its tracks as half a step later', rows.every((r) => r.path === 'inverse' && r.at > 0 && r.at === r.mid), rows);
}
{
  await open([CAYLEY, { type: 'gamma', params: {}, on: true }], 90, true);
  const rows = [];
  for (const u of KEY_U) { const q = await keySpan(0, 2, u); rows.push({ u, n: q.sing && q.sing.length, spread: q.sing ? spread(q.sing) : null }); }
  info.keyGamma = rows;
  ok(`[Cayley, Γ]: no two points of the span's key within ${KEY_ONE} of each other`, rows.every((r) => r.n > 0 && r.spread > KEY_ONE), rows);
}
{
  await open(DOWN, DOWN_S, true);
  const rows = [];
  for (const u of KEY_NOPLAN_U) {
    const q = await keySpan(1, 3, u), on = (p) => Math.min(Infinity, ...q.tracks.map((t) => Math.hypot(p[0] - t[0], p[1] - t[1])));
    rows.push({ u, path: q.path, sing: q.sing, off: Math.max(0, ...(q.sing || []).map(on)) });
  }
  info.keyNoPlan = rows;
  ok('from w₁ into w₃ over [Joukowski, Cayley, z⁵ − 2z + 1] (no inverse plan of its own): every point of the span\'s key is on one of its tracks', rows.every((r) => r.path === 'inverse' && r.sing && r.sing.length > 0 && r.off <= KEY_ONE), rows);
}
{
  await open([{ type: 'joukowski', params: {}, on: true }, CAYLEY, IJOUK], 90, true);
  const rows = [];
  for (const j of KEY_FAR_J) { const A = await keySpan(1, 3, j / 64), B = await keySpan(1, 3, (j + 0.5) / 64); rows.push({ j, at: A.sing && A.sing.length, mid: B.sing && B.sing.length, path: A.path }); }
  info.keyFar = rows;
  ok('[Joukowski, Cayley, inverse Joukowski] from w₁: the span\'s key has as many points at each step of its tracks as half a step later', rows.every((r) => r.path === 'inverse' && r.at > 0 && r.at === r.mid), rows);
}
{
  // (the number of times F winds about 0 along the circle about c of radius r, 512 points)
  const wind = async (a, b, u, c, r) => {
    const N = 512, pts = Array.from({ length: N + 1 }, (_, i) => [c[0] + r * Math.cos(2 * Math.PI * i / N), c[1] + r * Math.sin(2 * Math.PI * i / N)]);
    const w = await ev(`__cmwEval('cpuMap', { mode: 3, a: ${a}, b: ${b}, t: ${u}, stepT: null }, ${JSON.stringify(pts)})`);
    if (!w || w.some((x) => !x)) return null;
    let s = 0;
    for (let i = 1; i < w.length; i++) { let d = Math.atan2(w[i][1], w[i][0]) - Math.atan2(w[i - 1][1], w[i - 1][0]); d -= 2 * Math.PI * Math.round(d / (2 * Math.PI)); s += d; }
    return Math.round(s / (2 * Math.PI));
  };
  const rows = [];
  for (const [name, steps, s, a, b] of [['[Joukowski, Cayley, z⁵ − 2z + 1]', DOWN, DOWN_S, 1, 3], ['[z², Γ]', [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'gamma', params: {}, on: true }], 90, 0, 2], ['[z³, Γ]', [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'gamma', params: {}, on: true }], 90, 0, 2]]) {
    await open(steps, s, true);
    for (const u of KEY_POLE_U) {
      // (the key a frame held at u draws from its slices' tracks, then once the idle slices have polished them)
      await ev('__cmwSteps({ dropTracks: true }), 1');
      const held = await ev(`__cmwSvKeySpan(${a}, ${b}, ${u}, null, true)`);
      const q = await keySpan(a, b, u), pts = (q.sing || []).filter((p) => p[2] > 0.01), own = [], same = [];
      const kept = !!held.sing && !!q.sing && held.sing.length === q.sing.length
        && held.sing.every((p) => q.sing.some((r) => Math.hypot(p[0] - r[0], p[1] - r[1]) <= KEY_HELD_TOL && Math.abs(p[2] - r[2]) <= KEY_HELD_TOL));
      for (const p of pts) own.push(await wind(a, b, u, p, KEY_POLE_R));
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const g = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
        if (g >= 2 * KEY_POLE_R) continue;
        const both = await wind(a, b, u, [(pts[i][0] + pts[j][0]) / 2, (pts[i][1] + pts[j][1]) / 2], g / 2 + KEY_POLE_R);
        if (both !== own[i] + own[j]) same.push([i, j]);
      }
      rows.push({ name, u, path: q.path, pts: pts.map((p) => p.map((x) => +x.toFixed(4))), own, same, kept, held: held.sing && held.sing.map((p) => p.map((x) => +x.toFixed(4))) });
    }
  }
  info.keyPoles = rows;
  ok(`the span's key: each point within ${KEY_POLE_R} of a pole of the span's map, no two points one pole`, rows.every((r) => r.path === 'inverse' && r.pts.length > 0 && r.own.every((w) => w !== null && w < 0) && r.same.length === 0), rows);
  ok(`the span's key: a frame held at u keys the same, within ${KEY_HELD_TOL}, on its slices' tracks as once the idle slices have polished them`, rows.every((r) => r.kept), rows.map((r) => ({ name: r.name, u: r.u, kept: r.kept, held: r.held, pts: r.pts })));
}
{
  const rows = [], W = (q) => (q.sing || []).reduce((a, p) => a + p[2], 0);
  for (const [name, steps, s, a, b, J] of [['[Cayley, exp, inverse Joukowski]', [CAYLEY, { type: 'exp', params: {}, on: true }, IJOUK], 90, 0, 3, KEY_MERGE_J],
    ['[Joukowski, Cayley, z⁵ − 2z + 1]', DOWN, DOWN_S, 1, 3, KEY_MERGE_J5]]) {
    await open(steps, s, true);
    for (const j of J) {
      const w = [], pts = [];
      for (let f = 0; f <= 2; f += 0.125) { const q = await keySpan(a, b, (j + f) / 64); w.push(W(q)); pts.push((q.sing || []).map((p) => [+p[0].toFixed(3), +p[1].toFixed(3), +p[2].toFixed(3)])); }
      rows.push({ name, j, w: w.map((x) => +x.toFixed(3)), jump: +Math.max(...w.slice(1).map((x, i) => Math.abs(x - w[i]))).toFixed(3), pts });
    }
  }
  info.keyMerge = rows;
  ok(`the span's key's total weight changes by at most ${KEY_W_STEP} an eighth of a step of its tracks`, rows.every((r) => r.jump <= KEY_W_STEP), rows.map((r) => ({ name: r.name, j: r.j, w: r.w, jump: r.jump })));
}
{
  await open([IJOUK, CAYLEY, P5B], 90, true);
  const q = await keySpan(1, 3, 0.5);
  info.fromW1 = { path: q.path, reason: q.reason };
  ok('from w₁ over [inverse Joukowski, Cayley, z⁵ − 2z + 1]: one Newton step, the last, so the inverse pass\'s', q.path === 'inverse', info.fromW1);
}
// ---- controls: the carried meshes, with their reasons ----
{
  const n = await open([MUL('1'), { type: 'gamma', params: {}, on: true }], 90, true);
  const g = await frozenPast(0, n, 0.5 * n);
  info.gamma = g;
  ok("[1 z, Γ]: the carried meshes draw it, as Γ's glide a step at a time Everywhere (neither seeds nor every root)", g.all && g.mode === 3 && !!g.rec && g.rec.path === 'mesh' && /neither seeds nor every root/.test(g.rec.reason || ''), g.rec);
}
{
  const n = await open([P5, CAYLEY], 80, true);
  const g = await frozenPast(0, n, 0.5 * n);
  info.before = g;
  ok('[z⁵ + z, Cayley]: the carried meshes draw it, the reason naming a Newton step before the span\'s last', g.all && g.mode === 3 && !!g.rec && g.rec.path === 'mesh' && /Newton step before the span's last/.test(g.rec.reason || ''), g.rec);
}
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no errors in the console', errs.length === 0, errs.slice(0, 5));
return { pass: fails.length === 0, fails, info };
