// The ζ example's strip is bounded at |Im z| = ZETA_TMAX, the height up to which the GPU's ζ is defined (CX_ZETA_TMAX,
// src/glslspecial.js; past it the GPU's ζ is blank), and its ends are drawn: the shape's boundary is one closed curve
// whose points lie in 0 ≤ Re z ≤ 1, |Im z| ≤ ZETA_TMAX, with both ends, Im z = ±ZETA_TMAX, running from Re z = 0 to 1.
// On its last plane at rest, on the desk and the phone:
// - at the example's own view, the outline drawn has no point past |Im z| ZETA_TMAX and reaches it (points within
//   END_NEAR of it), is refined with no curve capped or skipped, and strays at most STRAY_PX device px from the image it
//   stands for over its whole length, on the pane and off it, with no piece GLR.drawLines drops as a jump and no loose end;
// - at a view that holds the whole image (OVERVIEW), the images of the strip's ends are on the pane, and the outline
//   meets the same bound there.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const ZETA_TMAX = Number(/const float CX_ZETA_TMAX = ([\d.]+);/.exec(fs.readFileSync(path.join(DIR, '../../src/glslspecial.js'), 'utf8'))[1]);
// (device px: a piece's chord this far from the curve it stands for is a visible straight side; the outline's points
// within END_NEAR of |Im z| = ZETA_TMAX are those of its ends and the corners)
const STRAY_PX = 1, END_NEAR = 0.5;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
// (a view holding the image of the whole outline, |ζ| under about 30 on the strip up to ZETA_TMAX)
const OVERVIEW = { desk: { cx: 0, cy: 0, s: 8 }, phone: { cx: 0, cy: 0, s: 5 } };
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
// (points of the strip's two ends, Im z = ±t, from Re z = 0 to 1)
const ENDS = (t) => [0, 0.25, 0.5, 0.75, 1].flatMap((x) => [[x, t], [x, -t]]);
// (the rest frame's outlines read after a redraw of the plane: the strip's, the first shape)
const rest = async () => {
  await ev('__cmwHideStrokes(true), 1');
  await settled({ max: 30000, until: DRAWN });
  await ev('__cmwHideStrokes(false), 1');
  await settled({ max: 30000, until: `${REFINED} && ${DRAWN}` });
  const id = await ev('__cmwShapes().shapes[0].id');
  return (await ev('__cmwRept({ outlineRest: true })')).find((r) => r.id === id) || null;
};
// (the outline's source points past |Im z| y, its polylines put back after)
const pastIm = async (y) => {
  const n = await ev(`__cmwRept({ cutIm: ${y} })`);
  await ev('__cmwRept({ cutIm: null })');
  await settled({ max: 30000, until: DRAWN });
  return n;
};
const exact = (r) => !!r && r.atM <= STRAY_PX && r.drop === 0 && r.loose.length === 0;
const ex = exampleNames().indexOf('Zeros of the zeta function');
ok('the ζ example is found', ex >= 0, exampleNames());
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=zstrip${Date.now() % 1e7}`);
  await settled({ max: 60000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwExample(${ex}), 1`);
  await settled({ max: 60000, until: DRAWN });
  // (the shape's own boundary: its curves' points)
  const b = await ev(`(() => { const s = __cmwShapes().shapes[0], cs = Region.curvesOf(s, __cmwClipWin().win);
    const pts = cs.flatMap((c) => (c.pts || []).map((z) => [z.re, z.im])), ys = pts.map((p) => p[1]), xs = pts.map((p) => p[0]);
    const end = (y) => pts.filter((p) => p[1] === y).map((p) => p[0]);
    return { kind: s.kind, curves: cs.length, closed: cs.map((c) => !!c.closed), n: pts.length,
      x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)],
      top: [Math.min(...end(${ZETA_TMAX})), Math.max(...end(${ZETA_TMAX}))], bottom: [Math.min(...end(${-ZETA_TMAX})), Math.max(...end(${-ZETA_TMAX}))] }; })()`);
  info[`${d.name} boundary`] = b;
  ok(`the ζ example, ${d.name}: its strip's boundary is one closed curve in 0 ≤ Re z ≤ 1, |Im z| ≤ ${ZETA_TMAX}, its ends `
    + `Im z = ±${ZETA_TMAX} running from Re z = 0 to 1`, !!b && b.curves === 1 && b.closed[0] === true && b.x[0] === 0 && b.x[1] === 1
    && b.y[0] === -ZETA_TMAX && b.y[1] === ZETA_TMAX && b.top[0] === 0 && b.top[1] === 1 && b.bottom[0] === 0 && b.bottom[1] === 1, b);
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 180000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  const r = await rest(), lines = await ev('__cmwLines()'), past = await pastIm(ZETA_TMAX), near = await pastIm(ZETA_TMAX - END_NEAR);
  const line = lines.find((l) => l.id === (r && r.id));
  info[`${d.name} at rest`] = { stray: r, line, past, near };
  ok(`the ζ example, ${d.name}, at rest on its last plane: its strip's outline has no point past |Im z| ${ZETA_TMAX} and reaches it`,
    past === 0 && near > 0, { past, near });
  ok(`the ζ example, ${d.name}, at rest on its last plane: its strip's outline is refined, no curve capped or skipped`,
    !!line && line.refined && line.current && !!line.bend && line.bend.capped === 0 && line.bend.skipped === 0, line);
  ok(`the ζ example, ${d.name}, at rest on its last plane: its strip's outline strays at most ${STRAY_PX} px over its whole length, `
    + 'no piece dropped as a jump and no loose end', exact(r), r);
  // (the whole image in view: the ends' images on the pane, the outline drawn there within the bound)
  const ov = OVERVIEW[d.name];
  await ev(`__cmwSet('srcView', ${JSON.stringify(ov)}), 1`);
  await settled({ max: 180000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  const o = await rest(), pane = await ev('__cmwClipWin().pane');
  const ends = await ev(`__cmwEval('F', null, ${JSON.stringify(ENDS(ZETA_TMAX))})`);
  const inView = (w) => !!w && Math.abs(w[0] - ov.cx) <= pane[0] / 2 / ov.s && Math.abs(w[1] - ov.cy) <= pane[1] / 2 / ov.s;
  info[`${d.name} overview`] = { stray: o, ends, pane };
  ok(`the ζ example, ${d.name}, its whole image in view on its last plane: the images of its strip's ends are on the pane`,
    ends.length > 0 && ends.every(inView), { ends, pane, view: ov });
  ok(`the ζ example, ${d.name}, its whole image in view on its last plane: its strip's outline strays at most ${STRAY_PX} px, `
    + 'no piece dropped as a jump and no loose end', exact(o), o);
}
return { pass: !fails.length, fails, info };
