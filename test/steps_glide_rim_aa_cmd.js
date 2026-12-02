// The no-value hatch's edge in a glide frame is drawn by each pixel's cover, not by its centre alone: the Douady-Hubbard
// map (N 24, Everywhere, the Plane), whose glide z -> w₁ leaves the image of the Mandelbrot set hatched (the departure
// plane's no-value colour where no point arrives), frozen at u in FRAMES, zoomed out (s 27.5) and in (s 440). The hatch's
// edge has two parts, and each is drawn by its cover: the set's own edge, where the departure plane's no-value plot
// hatches a pixel by its share with no value (drawColorPlot's noValue), and the rim of the glide's range, H_u of the
// set's edge, where the carried colour covers a pixel by its member's level against the rim (src/newtray.js). Read as
// the edge's steps: at each pixel of the hatch (its two greys, HATCH) and each of its four neighbours q not of the hatch,
// with q2 the pixel past q, the pair is an edge step when the hatch and q2 differ by CONTRAST or more, and a blend when
// q is a mix of the two, t of the hatch's grey and 1 - t of q2's colour with t in T_MIX, within MIX_TOL. The hatch is
// kept opaque to the glide's end (noValueFade 0, a test hook's), so the frames read its edge and not its fade near arrival
// (svNoValueA). Rows:
// - control: the frame is the inverse pass's, and its hatch has at least MIN_STEPS edge steps;
// - at least BLEND_MIN of the edge steps are blends (a hatch drawn by the pixels' centres has none);
// - at rest on plane z, whose colour is exact, the hatch's edge is drawn by the pixels' centres as before: at most
//   REST_MAX of its steps are blends (the colours by the set that happen to lie between its grey and the next pixel's).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR';
const DH = (s) => ({ shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s } });
const FRAMES = [[27.5, [0.5, 0.9]], [440, [0.7]]];
const GLIDE_MS = 8, FREEZE = 1e-9;
const HATCH = [127, 106], CONTRAST = 40, T_MIX = [0.15, 0.85], MIX_TOL = 12, MIN_STEPS = 40, BLEND_MIN = 0.25, REST_MAX = 0.12;
// (the edge steps of a kept frame and how many are blends)
const STEPS = (tag) => `(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], cv = document.getElementById('canvasL'), W = cv.width, H = cv.height;
  const at = (x, y) => 4 * (y * W + x);
  const hatch = (i) => P[i] === P[i + 1] && P[i + 1] === P[i + 2] && ${JSON.stringify(HATCH)}.some((g) => Math.abs(P[i] - g) <= 2);
  let steps = 0, blends = 0;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const p = at(x, y);
    if (!hatch(p)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = at(x + dx, y + dy), q2 = at(x + 2 * dx, y + 2 * dy);
      if (hatch(q) || hatch(q2)) continue;
      const g = [P[p], P[p + 1], P[p + 2]], c = [P[q2], P[q2 + 1], P[q2 + 2]], v = [P[q], P[q + 1], P[q + 2]];
      const gc = g.map((e, k) => e - c[k]), gg = gc.reduce((a, e) => a + e * e, 0);
      if (Math.sqrt(gg) < ${CONTRAST}) continue;
      steps++;
      const t = v.reduce((a, e, k) => a + (e - c[k]) * gc[k], 0) / gg;
      const res = Math.max(...v.map((e, k) => Math.abs(e - (c[k] + t * gc[k]))));
      if (t >= ${T_MIX[0]} && t <= ${T_MIX[1]} && res <= ${MIX_TOL}) blends++;
    }
  }
  return { steps, blends, share: steps ? +(blends / steps).toFixed(4) : 0 };
})()`;
await view(1440, 900, false, false);
for (const [s, us] of FRAMES) {
  await loadView('steps', 'svrimaa' + Date.now(), DH(s));
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('morphPaths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwTime(1), 1');
  await settled({ max: 60000 });
  const restTag = `rest ${s}`;
  ok(`s ${s}: the frame at rest on plane z is still`, await grab(restTag), null);
  const rest = info[restTag] = await ev(STEPS(restTag));
  ok(`s ${s}: at rest on plane z, whose colour is exact, at most ${REST_MAX} of the hatch's edge steps are blends`, rest.steps >= MIN_STEPS && rest.share <= REST_MAX, rest);
  for (const u of us) {
    const tag = `s ${s}, u ${u}`;
    await ev(`__cmwSteps({ clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ clock: ${GLIDE_MS}, noValueFade: 0 }); __cmwSteps({ go: 1 }); 1`);
    await settled({ max: 120000, until: `__cmwSteps().x >= ${u}`, only: true });
    await ev(`__cmwSteps({ clock: ${FREEZE} }); 1`);
    await settled({ max: 60000 });
    ok(`${tag}: the frame is still`, await grab(tag), null);
    const r = info[tag] = Object.assign(await ev(STEPS(tag)), { glide: await ev('(g => g && { u: +g.u.toFixed(4), path: g.path })(__cmwSteps().glide)') });
    ok(`${tag}: control: the inverse pass draws the frame and its hatch has ${MIN_STEPS} edge steps or more`, !!r.glide && r.glide.path === 'inverse' && r.steps >= MIN_STEPS, r);
    ok(`${tag}: at least ${BLEND_MIN} of the hatch's edge steps are blends (the edge is drawn by each pixel's cover)`, r.share >= BLEND_MIN, r);
  }
  await ev(`__cmwSteps({ clock: 0, go: 1, now: true, noValueFade: 1 }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
return { pass: fails.length === 0, fails, info };
