// A region's outline is drawn as a smooth curve wherever its plane's map stretches it: on [Cayley (z − i)/(z + i), Γ]
// with a disc on z (c 0.3 + 0.2i, r 0.6), Inside regions, the disc's image on w₂ has a loop that is the image of a
// short arc near z = i (Cayley's 0, Γ's pole). At rest on w₂ at ×¼ and ×1, on the desk and the phone, the outline's
// pieces as the rest frame draws them (__cmwRept({ outlineRest })) stray at most STRAY_PX device px from the image
// they stand for, over the segments whose image is finite and on the pane; the same in the glide's frames held
// between w₁ and w₂ at ×¼ (__cmwRept({ outlineM }), the M each frame drew with). Control: the default example (a strip
// through exp then a Möbius map) at rest on its last plane meets the same bound.
// A circle through Γ's pole (through z = i) is refined within the splits' caps and stops nowhere on the pane: at ×¼
// on the desk, and at ×1 on the desk and the phone, where each of its branches runs to the pane's edge (no piece with
// a point on the pane that GLR.drawLines drops as a jump, and none stray more than STRAY_PX).
// The splits' budget: a cap that binds does not pass quietly (held to CAPPED_COST, the outline counts as capped or
// skipped and the stray row reads the polygon); a segment of the real axis through both poles of 1/(z² − 1), broken in three,
// whose first judging pass cannot fit a budget of SMALL, is left as sampled at no cost and counted as skipped; a
// segment of the real axis through the three poles of 1/(z³ − z), under a short wave (+ 0.01i sin(500z)), broken by
// the singular points the line pass finds (pieces too short to draw dropped) into at least three pieces, whose first
// pass fits a budget of SCOPE_BUDGET but its whole pass does not, spends one budget for the curve (capped once, at most
// one judging past it), not one for each piece; a grid of 26 curves under the same map: those with no singular point
// by them stop at their pool, BEND_TOTAL budgets of GRID_BUDGET, the same work when refined again.
// The staged judge's parabola check walks a segment whose inflection its quarter points hide: a segment of the real
// axis under z + (0.15 / dpr)i sin(420z) e^(-(15z)^2) (a wave about one sample step long, a few steps wide, its height the
// same in device px at every dpr) takes splits with the check on and none with it off, and meets the bound with it on.
// The ζ example on its last plane, on the desk and the phone: its strip's outline strays more than STRAY_PX on the
// strip's left edge, Re z = 0, far up (|Im z| ≈ 168 to 1,728: that curve's splits are skipped, its first pass over
// the cap), and those pieces draw nothing: GLR.drawLines' jump test drops them. Without the points above |Im z| =
// ZETA_CUT (__cmwRept({ cutIm })) the rest stray at most STRAY_PX, and the frame, its chrome hidden, is the same
// pixel for pixel; controls: the whole outline strays more, and the frame without it differs. That pixel row holds
// while the curve is left undrawn there: #3559 is to draw it, refined, and its coverage rows (against a
// double-precision reference) then replace the pixel row, whose red is by design.
// Example 15 (the Mountain King) on its last plane, on the desk and the phone: its circle's outline, which the branch
// cuts of its logs cross (pieces GLR.drawLines drops as jumps), refined near them within the cap of a curve near a
// singular point, strays at most KING_CSS css px over the pieces drawn; controls: some are dropped, its lines current.
// Its last glide (step 2, a formula read as a chain: its formula part, which has branch cuts, then exp, then a
// multiplication), held over the first sub-step's end, u in [0.30, 0.335] (#3651's transient, #3898): the pieces drawn
// stray at most GLIDE_KING_CSS css px from the frame's map at KING_EVENT, at each of KING_SWEEP + 1 u over KING_SPAN and
// at each of KING_FIRST + 1 u over the whole first sub-step (and u KING_EARLIEST); the loop is gone: below 1/3 the
// pieces the GPU drops as jumps are as many at every u (no cut crossing appears or vanishes), and no piece of the
// frame's own curve strays more than GLIDE_KING_CSS css px; every dropped piece is a jump; every held frame drew the
// lines the pass by the cuts left it, keyed on what it found: where it split the glide's polylines, those, else the
// rest lines (#3728; control: the pass ran). The formula part plays the straight line, not the zoom (Funcs, #3898): the
// glide held at u 0, just past 1/3, 1/2, 2/3, 0.9 and 1, its outlines hidden, is the same pixel for pixel as on a page
// whose part keeps the zoom (?partzoom, a TEST-HOOK), and at KING_EVENT it differs (the control); the frames at
// KING_EYES are saved, both ways. On that page the pass splits the glide's polylines: #3728's rows, every held frame
// drew the glide's polylines and the pass splits them, are judged there, and so is the keyed row, whose must-fail
// (the glide's polylines turned off, __cmwGlideLines({ off })) reads red.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (device px: a piece's chord this far from the curve it stands for is a visible straight side)
const STRAY_PX = 1;
// (the splits' budget, in elementary evaluations: less than one judging pass over the ×¼ scene's 160 segments takes)
const CAPPED_COST = 3000;
// (a budget less than the poles segment's first pass, one the grid's curves with no singular point by them cannot
// all fit together, and the shape's pools in budgets, 03-exact-images.js's BEND_TOTAL)
const SMALL = 600, SCOPE_BUDGET = 32000, GRID_BUDGET = 5000, BEND_TOTAL = 8;
// (|Im z| past which the ζ example's strip outline strays: its stray pieces lie on Re z = 0 from |Im z| ≈ 168 up)
const ZETA_CUT = 150;
// (css px: example 15's outline in its last glide, the pieces drawn (atMDrawn) against the frame's own map, at most
// GLIDE_KING_CSS at the held u KING_US, by the first sub-step's end (step 2 is a chain of three, the first on
// [0, 1/3]), and at the control KING_CLEAN, past it)
const GLIDE_KING_CSS = 2, KING_US = [0.3, 0.32, 0.325, 0.3275, 0.33], KING_CLEAN = 0.335;
// (#3651's transient: KING_EVENT, where under the zoom a pair of the cut's crossings had just vanished, and KING_SWEEP +
// 1 u evenly over KING_SPAN; KING_FIRST + 1 u evenly over the first sub-step, (0, 1/3], and KING_EARLIEST)
const KING_EVENT = 0.3325, KING_SWEEP = 40, KING_SPAN = [0.3, 0.335], KING_FIRST = 10, KING_EARLIEST = 0.005;
// (the held frames compared with the zoom's page: the glide's start, the first sub-step's end just past it (the sum
// x - 1 + 1/3 can round below it), 1/2, 2/3, 0.9 and its end; and the frames saved for eyes, both ways)
const KING_SAME = [0, 1 / 3 + 2 ** -30, 0.5, 2 / 3, 0.9, 1];
const KING_EYES = [0.3, 0.32, 0.325, 0.3275, 0.33, 0.3325, 0.335];
// (css px: example 15's outline at rest, the pieces drawn, 0.65 px within its curve's cap; a segment bent at one end
// that the staged judge's parabola test passed unwalked would stray 1.11 px)
const KING_CSS = 0.8;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
// (the shapes' own outlines refined for the frame shown: the steps view's own lines, __sv…, are not refined; the
// budget is part of what they are refined for, so a new one is waited for here too)
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
const CAYLEY_GAMMA = (s, r = 0.6) => ({
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r }],
  steps: [{ type: 'custom', params: { expr: '\\frac{z-i}{z+i}', cut: 180 }, on: true }, { type: 'gamma', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s },
});
const DEFAULT = (s) => ({
  shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }],
  srcView: { cx: 0, cy: 0, s },
});
// (a segment of the real axis under a wave about one sample step long, a few steps wide: an inflection inside a segment.
// Its height is WAVE_H / dpr, the same in device px at every dpr: the segment's samples follow the window, in css px,
// and the staged judge's bounds are in device px, so at dpr 2 a wave of WAVE_H bends a segment past the parabola
// bound itself, a split whatever the check says)
const WAVE_H = 0.15;
const WAVE = (dpr) => ({
  shapes: [{ id: 's1', kind: 'segment', a: [-1, 0], b: [1, 0] }],
  steps: [{ type: 'custom', params: { expr: `z+${WAVE_H / dpr}i\\sin(420z)e^{-(15z)^2}`, cut: 180 }, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 },
});
// (a shape under 1/(z² − 1), poles at ±1)
const POLES = (shape) => ({ shapes: [shape], steps: [{ type: 'custom', params: { expr: '\\frac{1}{z^2-1}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 } });
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
// (the scene loaded at zoom s, Inside regions, and parked on plane `at`, its lines refined and the frame drawn)
const open = async (st, at) => {
  await loadView('steps', 'ostray' + Date.now(), st);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
  await ev(`__cmwSteps({ go: ${at}, now: true }), 1`);
  await settled({ max: 120000, until: `__cmwSteps().x === ${at} && !__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
};
// (the rest frame's outlines read after a redraw of the plane)
const rest = async () => {
  await ev('__cmwHideStrokes(true), 1');
  await settled({ max: 30000, until: DRAWN });
  await ev('__cmwHideStrokes(false), 1');
  await settled({ max: 30000, until: `${REFINED} && ${DRAWN}` });
  return ev('__cmwRept({ outlineRest: true })');
};
// (the shapes' outlines refined with the splits' budget b, null for the page's own)
const budget = async (b) => {
  await ev(`__cmwRept({ bendBudget: ${b} })`);
  await settled({ max: 120000, until: `${REFINED} && ${DRAWN}` });
};
// (the steps view's plane in css px, and the chrome over it shown or hidden: the toasts, tooltips, LEDs, busy hairlines
// and the phone's view buttons, which move up while a toast is shown, change between two screenshots of the same frame)
const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
const CHROME = '#toastHost, .tip, [role=tooltip], .led, #hairL, #hairR, .viewstack';
const chrome = (on) => ev(`(() => { let s = document.getElementById('qaNoChrome');
  if (!s) { s = document.createElement('style'); s.id = 'qaNoChrome'; document.head.append(s); }
  s.textContent = ${on} ? '' : '${CHROME} { visibility: hidden !important }'; return 1; })()`);
// (the pixels two screenshots differ in, and their box [x0, y0, x1, y1])
const differ = (a, b) => {
  let n = 0;
  const bb = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = (y * a.w + x) * a.ch;
    if (a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1] && a.data[i + 2] === b.data[i + 2]) continue;
    n++; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y);
  }
  return { n, bb: n ? bb : null };
};
const LINES = '__cmwLines().filter((l) => !l.id.startsWith("__"))';
// (a reading the hook could not make is no pass: atMOn is a number for every outline drawn)
const worst = (rows) => Math.max(0, ...rows.map((r) => (typeof r.atMOn === 'number' ? r.atMOn : Infinity)));
// (no place the outline stops on the pane: no loose end, no piece the GPU drops as a jump)
const whole = (rows) => rows.every((r) => r.loose.length === 0 && r.drop === 0);
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  for (const [zoom, s] of [['×¼', 22.5], ['×1', 90]]) {
    await open(CAYLEY_GAMMA(s), 2);
    const r = await rest(), lines = await ev('__cmwLines()');
    info[`${d.name} ${zoom} rest`] = { stray: r, lines };
    ok(`[Cayley, Γ], ${d.name}, ${zoom}, at rest on w₂: the outline's pieces stray at most ${STRAY_PX} px from its image`,
      r.length > 0 && worst(r) <= STRAY_PX, { stray: r, lines });
    if (zoom !== '×¼') continue;
    for (const x of [1.3, 1.6, 1.9]) {
      await ev(`__cmwRept({ outlineM: true }), __cmwSteps({ x: ${x} }), 1`);
      await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
      const g = await ev('__cmwRept({ outlineM: true })');
      info[`${d.name} ${zoom} held x ${x}`] = g;
      ok(`[Cayley, Γ], ${d.name}, ${zoom}, the glide held at x ${x}: the outline's pieces stray at most ${STRAY_PX} px from its image`,
        g.length > 0 && worst(g) <= STRAY_PX, g);
    }
  }
  // (the circle about 0.3 + 0.2i through i, where Cayley's image is Γ's pole at 0)
  for (const [zoom, s] of [['×¼', 22.5], ['×1', 90]]) {
    if (zoom === '×¼' && d.name !== 'desk') continue;
    await open(CAYLEY_GAMMA(s, Math.hypot(0.3, 0.8)), 2);
    const r = await rest(), lines = await ev(LINES);
    info[`${d.name} ${zoom} circle through the pole`] = { stray: r, lines };
    const refined = lines.length > 0 && lines.every((l) => l.refined && !l.running && l.bend && l.bend.capped === 0);
    // (at ×¼ the pieces through the pole itself, whose image passes through infinity, are the GPU's to drop)
    if (zoom === '×¼') {
      ok(`[Cayley, Γ], a circle through Γ's pole, ${d.name}, ${zoom}: its outline is refined to its end within the splits' caps`,
        refined && r.every((x) => x.loose.length === 0), { stray: r, lines });
    } else {
      ok(`[Cayley, Γ], a circle through Γ's pole, ${d.name}, ${zoom}: refined within the caps, each branch runs to the pane's edge`,
        refined && whole(r) && worst(r) <= STRAY_PX, { stray: r, lines });
    }
  }
  if (d.name === 'desk') {
    await open(CAYLEY_GAMMA(22.5), 2);
    await budget(CAPPED_COST);
    const capped = await rest(), cl = await ev('__cmwLines()');
    await ev('__cmwRept({ bendBudget: null })');
    info['desk ×¼ capped'] = { stray: capped, lines: cl };
    ok(`control: the splits' budget held to ${CAPPED_COST}, desk, ×¼: the outline counts as capped or skipped and strays more than ${STRAY_PX} px`,
      cl.length > 0 && cl.every((l) => l.bend && l.bend.capped + l.bend.skipped > 0) && worst(capped) > STRAY_PX, { stray: capped, lines: cl });
    // (a curve the poles break in three whose first pass cannot fit the budget: skipped, nothing spent)
    await open(POLES({ id: 's1', kind: 'segment', a: [-2, 0], b: [2, 0] }), 1);
    await budget(SMALL);
    const seg = await ev(LINES);
    await ev('__cmwRept({ bendBudget: null })');
    info['desk the real axis through both poles, budget ' + SMALL] = seg;
    ok(`the real axis through both poles of 1/(z² − 1), budget ${SMALL}: its first pass cannot fit, so it is skipped at no cost`,
      seg.length === 1 && seg[0].pieces === 3 && seg[0].bend.skipped === 1 && seg[0].bend.capped === 0 && seg[0].bend.cost === 0, seg);
    // (one budget for a curve the poles break in pieces, at least three, whose first pass fits it but whose whole
    // pass does not)
    await open({ shapes: [{ id: 's1', kind: 'segment', a: [-2, 0], b: [2, 0] }], srcView: { cx: 0, cy: 0, s: 90 },
      steps: [{ type: 'custom', params: { expr: '\\frac{1}{z^3-z}+0.01i\\sin(500z)', cut: 180 }, on: true }] }, 1);
    await budget(SCOPE_BUDGET);
    const three = await ev(LINES);
    await ev('__cmwRept({ bendBudget: null })');
    info['desk the real axis through the poles of 1/(z³ − z) under a wave, budget ' + SCOPE_BUDGET] = three;
    const tb = three[0] && three[0].bend;
    ok(`the real axis through the poles of 1/(z³ − z) under a wave, budget ${SCOPE_BUDGET}: the curve, in ≥ 3 pieces, spends one budget`,
      three.length === 1 && three[0].pieces >= 3 && tb.capped === 1 && tb.skipped === 0 && tb.curve >= SCOPE_BUDGET && tb.curve < 1.5 * SCOPE_BUDGET, three);
    // (the shape's pools: of a grid's 26 curves, those with no singular point by them stop at BEND_TOTAL budgets, their
    // cost less the others' (singCost), at most one judging past it, the rest left as sampled, capped or skipped; the
    // same work, the same polylines, when refined again)
    await open(POLES({ id: 's1', kind: 'cgrid', a: [-1.5, -1.5], b: [1.5, 1.5], n: 12 }), 1);
    await budget(GRID_BUDGET);
    const g1 = await ev(LINES);
    await budget(GRID_BUDGET + 1);
    await budget(GRID_BUDGET);
    const g2 = await ev(LINES);
    await ev('__cmwRept({ bendBudget: null })');
    info['desk a grid under 1/(z² − 1), budget ' + GRID_BUDGET] = [g1, g2];
    const T = BEND_TOTAL * GRID_BUDGET, same = (a, b) => a.pts === b.pts && a.sum === b.sum && JSON.stringify(a.bend) === JSON.stringify(b.bend);
    const gb = g1[0] && g1[0].bend, plain = gb ? gb.cost - gb.singCost : 0;
    ok(`a grid of 26 curves under 1/(z² − 1), budget ${GRID_BUDGET}: those with no pole by them stop at their pool, ${T}, the same again`,
      g1.length === 1 && plain >= T && plain < T + GRID_BUDGET / 2 && gb.singCost <= T && gb.capped > 0
        && same(g1[0], g2[0]), [g1, g2]);
    // (the wave: the check on walks the segments its inflections hide from the parabola test, off it walks none)
    await open(WAVE(await ev('devicePixelRatio')), 1);
    const on = await rest(), lOn = await ev(LINES);
    await ev('__cmwRept({ bendGuard: false })');
    await settled({ max: 120000, until: `${REFINED} && ${DRAWN}` });
    const off = await rest(), lOff = await ev(LINES);
    await ev('__cmwRept({ bendGuard: true })');
    info['desk wave, guard on / off'] = { on, off, lOn, lOff };
    ok(`a wave inside one segment, desk: with the staged judge's parabola check the outline takes splits and strays at most ${STRAY_PX} px`,
      on.length > 0 && worst(on) <= STRAY_PX && lOn[0].bend.added > 0, { on, lOn });
    ok('control: the same without the check takes none (the inflections inside a segment go unwalked)', lOff[0].bend.added === 0, lOff);
  }
  // (the ζ example on its last plane: the strip's outline above |Im z| = ZETA_CUT, the pieces that stray there, draws
  // no pixel; the chrome hidden, the frame compared with the same frame without them, and without the whole outline)
  await ev('__cmwExample(16), 1');
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  const zr = await rest(), zl = await ev(LINES), box = await ev(PANE);
  await chrome(false);
  const full = await img(box), cut = await ev(`__cmwRept({ cutIm: ${ZETA_CUT} })`);
  await settled({ max: 30000, until: DRAWN });
  const zc = await ev('__cmwRept({ outlineRest: true })'), lessCut = differ(full, await img(box));
  await ev('__cmwRept({ cutIm: -1 })');
  await settled({ max: 30000, until: DRAWN });
  const lessAll = differ(full, await img(box));
  await ev('__cmwRept({ cutIm: null })');
  await settled({ max: 30000, until: DRAWN });
  const back = differ(full, await img(box));
  await chrome(true);
  info[`${d.name} ζ zeros, at rest`] = { stray: zr, lines: zl, cut, strayCut: zc, lessCut, lessAll, back };
  ok(`control: the ζ example, ${d.name}, at rest: its strip's outline strays more than ${STRAY_PX} px`, worst(zr) > STRAY_PX, zr);
  ok(`the ζ example, ${d.name}, at rest: its strip's outline without its points above |Im z| ${ZETA_CUT} strays at most ${STRAY_PX} px`,
    cut > 0 && zc.length > 0 && worst(zc) <= STRAY_PX, { stray: zr, strayCut: zc, cut });
  ok(`the ζ example, ${d.name}, at rest: the pieces above |Im z| ${ZETA_CUT} draw nothing (the frame is the same without them; #3559's coverage rows replace this row)`,
    cut > 0 && lessCut.n === 0 && back.n === 0, { lessCut, back });
  ok(`control: the ζ example, ${d.name}, without its whole outline: the frame differs`, lessAll.n > 0, lessAll);
  // (example 15 on its last plane, its outline refined for it; the pieces the GPU drops as jumps not drawn)
  await ev('__cmwExample(15), 1');
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  const kr = await rest(), kl = await ev(LINES), kdpr = await ev('devicePixelRatio');
  info[`${d.name} example 15, at rest`] = { stray: kr, lines: kl, dpr: kdpr };
  ok(`example 15, ${d.name}, at rest on its last plane: its outline's pieces drawn stray at most ${KING_CSS} css px`,
    kr.length > 0 && worst(kr) <= KING_CSS * kdpr, { stray: kr, lines: kl, dpr: kdpr });
  ok(`control: example 15, ${d.name}: the GPU drops pieces of its outline as jumps; its lines refined for the plane`,
    kr.length > 0 && kr.every((r) => r.drop > 0) && kl.length > 0 && kl.every((l) => l.refined && l.current),
    { stray: kr, lines: kl });
  // (its last glide held at u, the glide's polylines made for it first, as at rest the idle job makes them)
  await settled({ max: 180000, until: '!__cmwGlideLines().job && !__cmwGlideLines().left' });
  const kx = await ev('__cmwSteps().x');
  // (the glide held at u: the outline checks of the frames before it dropped unchecked (__cmwRept's outlineM 'drop'),
  // then those of the frames drawn there; place, held there with no check)
  const place = async (u) => {
    await ev(`__cmwRept({ outlineM: 'drop' }), __cmwSteps({ x: ${kx - 1 + u} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${kx - 1 + u}) < 1e-9 && ${DRAWN}` });
  };
  const hold = async (u) => { await place(u); return ev('__cmwRept({ outlineM: true })'); };
  const held = {}, swept = {}, first = {}, ms = { t0: Date.now() }, lap = (k) => { ms[k] = Date.now() - ms.t0; };
  for (const u of [...KING_US, KING_CLEAN]) held[u] = await hold(u);
  const [u0, u1] = KING_SPAN, span = Array.from({ length: KING_SWEEP + 1 }, (_, k) => u0 + (u1 - u0) * k / KING_SWEEP);
  for (const u of [KING_EVENT, ...span]) swept[+u.toFixed(6)] = await hold(u);
  lap('swept');
  for (const u of [KING_EARLIEST, ...Array.from({ length: KING_FIRST }, (_, k) => (k + 1) / (3 * KING_FIRST))]) first[+u.toFixed(6)] = await hold(u);
  lap('first');
  info[`${d.name} example 15, glide held`] = { held, dpr: kdpr };
  const drawn = (rows) => Math.max(0, ...rows.map((r) => (typeof r.atMDrawn === 'number' ? r.atMDrawn : Infinity)));
  // (the frame's own curve over the pieces drawn and those dropped: atMOn, 16 points a piece)
  const onAny = (rows) => Math.max(0, ...rows.map((r) => (typeof r.atMOn === 'number' ? r.atMOn : Infinity)));
  const drops = (rows) => rows.reduce((t, r) => t + r.drop, 0);
  // (the glide's polylines: its entries the pass by the cuts judged (bend.cutMaps), their splits (bend.added) and the
  // points of those that took any. A frame drew them where its segments are those points less its polylines' count, at
  // most 4, and the rest lines where its segments are theirs. #3728, keyed on what the pass found: with splits, every
  // frame draws the glide's polylines; with none, the glide keeps none and its frames draw the rest lines)
  const cutPass = async () => (await ev('__cmwGlideLines()')).kept.filter((e) => e && e.bend && e.bend.cutMaps !== undefined);
  const splitsOf = (g) => g.reduce((t, e) => t + e.bend.added, 0);
  const madeOf = (g) => g.filter((e) => e.bend.added > 0).map((e) => e.pts);
  const glidesOf = (pm) => (rows) => rows.length > 0 && rows.every((r) => pm.some((pts) => pts - r.segs >= 1 && pts - r.segs <= 4));
  const restOf = (lines) => (rows) => rows.length > 0 && rows.every((r) => lines.some((l) => l.segs === r.segs));
  const keyed = (g, frames, lines) => (splitsOf(g) > 0
    ? madeOf(g).length > 0 && frames.every(glidesOf(madeOf(g))) : frames.every(restOf(lines)));
  const kg = await cutPass(), made = madeOf(kg);
  const sweep = Object.entries(swept).filter(([u]) => +u !== KING_EVENT).map(([u, r]) => [+u, drawn(r) / kdpr]);
  const whole1 = Object.entries(first).map(([u, r]) => [+u, drawn(r) / kdpr]);
  const below = Object.entries(swept).filter(([u]) => +u < 1 / 3).map(([u, r]) => [+u, drops(r)]);
  info[`${d.name} example 15, the transient`] = {
    event: drawn(swept[KING_EVENT]) / kdpr,
    worst: Math.max(...sweep.map(([, w]) => w)),
    sweep: sweep.map(([u, w]) => [+u.toFixed(5), +w.toFixed(3)]),
    first: whole1.map(([u, w]) => [+u.toFixed(5), +w.toFixed(3)]),
    drops: below,
    own: Object.entries(swept).map(([u, r]) => [+(+u).toFixed(5), +(onAny(r) / kdpr).toFixed(3)]),
    made,
  };
  for (const u of KING_US) {
    ok(`example 15, ${d.name}, its last glide held at u ${u}: the outline's pieces drawn stray at most ${GLIDE_KING_CSS} css px from the frame's map`,
      held[u].length > 0 && drawn(held[u]) <= GLIDE_KING_CSS * kdpr, held[u]);
  }
  ok(`example 15, ${d.name}, its last glide held at u ${KING_EVENT}: the pieces drawn stray at most ${GLIDE_KING_CSS} css px (#3598)`,
    swept[KING_EVENT].length > 0 && drawn(swept[KING_EVENT]) <= GLIDE_KING_CSS * kdpr, swept[KING_EVENT]);
  ok(`example 15, ${d.name}, its last glide held at ${KING_SWEEP + 1} u over [${KING_SPAN}]: the pieces drawn stray at most `
    + `${GLIDE_KING_CSS} css px at each (#3598)`, sweep.length === KING_SWEEP + 1 && sweep.every(([, w]) => w <= GLIDE_KING_CSS),
  info[`${d.name} example 15, the transient`]);
  ok(`example 15, ${d.name}, its last glide held at ${KING_FIRST + 1} u over its first sub-step (0, 1/3] and u ${KING_EARLIEST}: `
    + `the pieces drawn stray at most ${GLIDE_KING_CSS} css px at each`, whole1.length === KING_FIRST + 1
    && whole1.every(([, w]) => w <= GLIDE_KING_CSS), info[`${d.name} example 15, the transient`].first);
  // (the loop gone: no cut crossing appears or vanishes below 1/3, and the frame's own curve keeps to its chords)
  ok(`example 15, ${d.name}, its last glide over those u below 1/3: the pieces the GPU drops as jumps are as many at each u `
    + '(no cut crossing appears or vanishes)', below.length > 0 && below.every(([, k]) => k === below[0][1]), below);
  ok(`example 15, ${d.name}, its last glide over those u: no piece of the frame's own curve, drawn or dropped, strays more `
    + `than ${GLIDE_KING_CSS} css px from its chord`, Object.values(swept).every((r) => r.length > 0 && onAny(r) <= GLIDE_KING_CSS * kdpr),
  info[`${d.name} example 15, the transient`].own);
  ok(`example 15, ${d.name}, its last glide over those u: every piece the jump test drops is a jump`,
    Object.values(swept).every((r) => r.length > 0 && r.every((x) => x.dropCont === 0)),
    info[`${d.name} example 15, the transient`]);
  // (a piece the jump test drops is a jump, not a continuous piece left undrawn: its bisection does not shrink)
  for (const u of [...KING_US, KING_CLEAN]) {
    ok(`example 15, ${d.name}, its last glide held at u ${u}: every piece the jump test drops is a jump (no dropped `
      + 'piece whose halves both shrink)', held[u].length > 0 && held[u].every((r) => r.dropCont === 0), held[u]);
  }
  ok(`control: example 15, ${d.name}, its last glide held at u ${KING_CLEAN}: the pieces drawn stray at most `
    + `${GLIDE_KING_CSS} css px`, held[KING_CLEAN].length > 0 && drawn(held[KING_CLEAN]) <= GLIDE_KING_CSS * kdpr,
  held[KING_CLEAN]);
  // (the pass by the cuts on its glide's polylines, and the lines the frames held above drew)
  info[`${d.name} example 15, the cut pass`] = kg.map((e) => ({ pts: e.pts, base: e.base, bend: e.bend }));
  const frames = [...Object.values(held), ...Object.values(swept), ...Object.values(first)];
  ok(`example 15, ${d.name}: every frame held in its last glide drew the lines the pass by the cuts left it: the glide's `
    + 'polylines where it split them, else the rest lines (#3728)', keyed(kg, frames, kl), { splits: splitsOf(kg), made, rest: kl.map((l) => l.segs) });
  ok(`control: example 15, ${d.name}: the pass by the cuts ran on its glide's polylines`,
    kg.length > 0 && kg.every((e) => e.bend.cutMaps > 0), kg.map((e) => e.bend));
  // (the held frames, outlines hidden, against a page whose formula part keeps the zoom (?partzoom, Funcs' TEST-HOOK);
  // the frames at KING_EYES saved both ways, outlines shown. On that page the pass by the cuts splits the glide's
  // polylines, so #3728's rows are judged there)
  const kbox = await ev(PANE), same = {}, eyes = (tag, read) => async (u) => {
    const rows = read ? await hold(u) : await place(u);
    await chrome(false); await shot(`ex15-${d.name}-u${u}-${tag}`, kbox); await chrome(true);
    return rows;
  };
  for (const u of KING_EYES) await eyes('line', false)(u);
  const frame = async (u) => {
    await place(u);
    await ev('__cmwHideStrokes(true), 1');
    await settled({ max: 30000, until: DRAWN });
    await chrome(false);
    const im = await img(kbox);
    await chrome(true);
    await ev('__cmwHideStrokes(false), 1');
    return im;
  };
  const lineIm = {};
  for (const u of [...KING_SAME, KING_EVENT]) lineIm[u] = await frame(u);
  lap('line frames');
  const kscope = await ev('__cmwSteps().scope');
  await go(`http://localhost:8793/test.html?ns=ostrayz${Date.now()}&lang=en&view=steps&partzoom`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwExample(15), __cmwSteps({ scope: '${kscope}' }), 1`);
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  const zrest = await ev(LINES);
  await settled({ max: 180000, until: '!__cmwGlideLines().job && !__cmwGlideLines().left' });
  lap('zoom page');
  const zoomed = await ev('__cmwSteps().x');
  for (const u of KING_SAME) same[u] = differ(lineIm[u], await frame(u));
  const event = differ(lineIm[KING_EVENT], await frame(KING_EVENT));
  const zheld = {};
  for (const u of KING_EYES) zheld[u] = await eyes('zoom', true)(u);
  info[`${d.name} example 15, against the zoom`] = { same, event, x: [kx, zoomed] };
  ok(`example 15, ${d.name}: its last glide held at u ${KING_SAME.map((u) => +u.toFixed(4)).join(', ')}, outlines hidden, is the `
    + 'same pixel for pixel as with its formula part on the zoom', zoomed === kx && KING_SAME.every((u) => same[u].n === 0), { same, x: [kx, zoomed] });
  ok(`control: example 15, ${d.name}: held at u ${KING_EVENT}, outlines hidden, it differs from the zoom's frame`, event.n > 0, event);
  // (#3728, on the page whose formula part keeps the zoom: its glide held at KING_EYES)
  const zg = await cutPass(), zmade = madeOf(zg), zframes = Object.values(zheld);
  info[`${d.name} example 15 on the zoom, the cut pass`] = { pass: zg.map((e) => ({ pts: e.pts, base: e.base, bend: e.bend })), held: zheld };
  ok(`example 15, ${d.name}: every frame held in its last glide drew the glide's polylines, not the rest lines (#3728)`,
    zmade.length > 0 && zframes.every(glidesOf(zmade)), { made: zmade, segs: zframes.map((r) => r.map((x) => x.segs)) });
  ok(`example 15, ${d.name}: the pass by the cuts splits its glide's polylines`, zg.length > 0
    && zg.some((e) => e.bend.added > 0 && e.pts > e.base), zg.map((e) => e.bend));
  ok(`example 15, ${d.name}, its formula part on the zoom: every frame held in its last glide drew the lines the pass by `
    + "the cuts left it: the glide's polylines where it split them, else the rest lines (#3728)", splitsOf(zg) > 0 && keyed(zg, zframes, zrest),
  { splits: splitsOf(zg), made: zmade });
  // (the keyed row's must-fail: the glide's polylines turned off where the pass split them, every frame on the rest lines)
  await ev('__cmwGlideLines({ off: true }), 1');
  const offRows = [];
  for (const u of [0.3275, 0.33]) offRows.push(await hold(u));
  await ev('__cmwGlideLines({ off: false }), 1');
  lap('zoom frames');
  info[`${d.name} example 15, ms`] = ms;
  ok(`control: example 15, ${d.name}, its formula part on the zoom, the glide's polylines turned off: the row keyed on the `
    + 'pass by the cuts reads red', !keyed(zg, offRows, zrest), offRows.map((r) => r.map((x) => x.segs)));
  await open(DEFAULT(52), 2);
  const c = await rest();
  info[`${d.name} default example rest`] = c;
  // (a glide of steps that are no chain: no pass by the cuts on its polylines)
  await settled({ max: 180000, until: '!__cmwGlideLines().job && !__cmwGlideLines().left' });
  const dg = (await ev('__cmwGlideLines()')).kept.filter(Boolean);
  ok(`control: the default example, ${d.name}: its glides, of no chain step, take no pass by the cuts`,
    dg.every((e) => !e.bend || e.bend.cutMaps === undefined), dg.map((e) => e.bend));
  ok(`control: the default example, ${d.name}, at rest on its last plane: the outline's pieces stray at most ${STRAY_PX} px`,
    c.length > 0 && worst(c) <= STRAY_PX, c);
}
return { pass: !fails.length, fails, info };
