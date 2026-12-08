// A region's outline is drawn as a smooth curve wherever its plane's map stretches it: on [Cayley (z − i)/(z + i), Γ]
// with a disc on z (c 0.3 + 0.2i, r 0.6), Inside regions, the disc's image on w₂ has a loop that is the image of a
// short arc near z = i (Cayley's 0, Γ's pole). At rest on w₂ at ×¼ and ×1, on the desk and the phone, the outline's
// pieces as the rest frame draws them (__cmwRept({ outlineRest })) stray at most STRAY_PX device px from the image
// they stand for, over the segments whose image is finite and on the pane; the same in the glide's frames held
// between w₁ and w₂ at ×¼ (__cmwRept({ outlineM }), the M each frame drew with). Control: the default example (a strip through
// exp then a Möbius map) at rest on its last plane meets the same bound. A circle through Γ's pole (through z = i)
// is refined to its end within the splits' caps (the least source length stops it at the pole). And a cap that binds
// does not pass quietly: with the splits' budget held to CAPPED_COST, the outline counts as capped and the stray row
// reads the polygon. The staged judge's parabola check catches an inflection inside one segment: a segment of the
// real axis under z + 0.15i sin(420z) e^(-(15z)^2) (a wave about one sample step long, a few steps wide) meets the
// bound with the check on and not with it off. Info: the ζ example's outlines, whose splits end capped (the pieces beside ζ's pole on Re z = 1). Info: each outline's segments, points and splits.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (device px: a piece's chord this far from the curve it stands for is a visible straight side)
const STRAY_PX = 1;
// (the splits' budget, in elementary evaluations: less than one judging pass over the ×¼ scene's 160 segments takes)
const CAPPED_COST = 3000;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
// (the shapes' own outlines refined for the frame shown: the steps view's own lines, __sv…, are not refined)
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
// (a segment of the real axis under a wave about one sample step long, a few steps wide: an inflection inside a segment)
const WAVE = {
  shapes: [{ id: 's1', kind: 'segment', a: [-1, 0], b: [1, 0] }],
  steps: [{ type: 'custom', params: { expr: 'z+0.15i\\sin(420z)e^{-(15z)^2}', cut: 180 }, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 },
};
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
// (a reading the hook could not make is no pass: atMOn is a number for every outline drawn)
const worst = (rows) => Math.max(0, ...rows.map((r) => (typeof r.atMOn === 'number' ? r.atMOn : Infinity)));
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
  if (d.name === 'desk') {
    // (the circle about 0.3 + 0.2i through i, where Cayley's image is Γ's pole at 0)
    await open(CAYLEY_GAMMA(22.5, Math.hypot(0.3, 0.8)), 2);
    const r = await rest(), lines = await ev('__cmwLines()');
    info['desk ×¼ circle through the pole'] = { stray: r, lines, r: await ev('__cmwShapes().shapes[0].r') };
    ok('[Cayley, Γ], a circle through Γ\'s pole, desk, ×¼: its outline is refined to its end within the splits\' caps',
      lines.length > 0 && lines.every((l) => l.refined && !l.running && l.bend && l.bend.capped === 0), { stray: r, lines });
    await open(CAYLEY_GAMMA(22.5), 2);
    await ev(`__cmwRept({ bendBudget: ${CAPPED_COST} })`);
    await settled({ max: 120000, until: `${REFINED} && __cmwLines().every((l) => l.bend && l.bend.cost <= ${CAPPED_COST} + 2048) && ${DRAWN}` });
    const capped = await rest(), cl = await ev('__cmwLines()');
    await ev('__cmwRept({ bendBudget: null })');
    info['desk ×¼ capped'] = { stray: capped, lines: cl };
    ok(`control: the splits' budget held to ${CAPPED_COST}, desk, ×¼: the outline counts as capped and strays more than ${STRAY_PX} px`,
      cl.length > 0 && cl.every((l) => l.bend && l.bend.capped > 0) && worst(capped) > STRAY_PX, { stray: capped, lines: cl });
  }
  if (d.name === 'desk') {
    await open(WAVE, 1);
    const on = await rest();
    await ev('__cmwRept({ bendGuard: false })');
    await settled({ max: 120000, until: `${REFINED} && ${DRAWN}` });
    const off = await rest();
    await ev('__cmwRept({ bendGuard: true })');
    info['desk wave, guard on / off'] = { on, off };
    ok(`a wave inside one segment, desk: the outline's pieces stray at most ${STRAY_PX} px with the staged judge's parabola check`,
      on.length > 0 && worst(on) <= STRAY_PX, on);
    ok('control: the same without the check strays more (the inflection inside a segment goes unwalked)', off.length > 0 && worst(off) > STRAY_PX, off);
    // (the ζ example, its last plane: information only)
    await ev('__cmwExample(16), 1');
    await settled({ max: 60000, until: DRAWN });
    await ev('__cmwSteps({ go: 99, now: true }), 1');
    await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
    info['desk ζ zeros, at rest'] = { stray: await rest(), lines: await ev('__cmwLines().map((l) => ({ id: l.id, segs: l.segs, refMs: l.refMs, bend: l.bend }))') };
  }
  await open(DEFAULT(52), 2);
  const c = await rest();
  info[`${d.name} default example rest`] = c;
  ok(`control: the default example, ${d.name}, at rest on its last plane: the outline's pieces stray at most ${STRAY_PX} px`,
    c.length > 0 && worst(c) <= STRAY_PX, c);
}
return { pass: !fails.length, fails, info };
