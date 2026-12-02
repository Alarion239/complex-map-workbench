// The |w| = 1 line of a Douady–Hubbard glide's last frames has no dark specks. The map (N 24, Everywhere, the Plane)
// glides from plane z to w₁ onto the outside of the unit disc; near arrival the rim of its range lies on the circle of
// radius s, the line at rest, and the pixels by the rim are covered in part by members a hair of the Mandelbrot set
// lies beside, thinner than a pixel. Each scale of SCALES zoomed out to in, frozen at each u (placed there): a pixel of
// the line at rest (within BAND px of the circle, its darkest channel LINE or more) is a speck where the frame's
// darkest channel is DROP or more below the rest frame's and none of its 8 neighbours in the frame is darker (a dark
// pixel on the white line: the colour's footprint, the difference across the pixel, ended inside the set, where the
// map has no value, and the line was drawn with none; a pixel along the line's edge where the line moved a fraction of a
// px has the colour beside the line next to it, darker, and is the line's place, not a speck: info's edge).
// Rows:
// - control: each scale's rest frame has the line's pixels to read, LINE_MIN of them or more per px of the circle on
//   the pane (its pixels within half a px of it);
// - the line: no speck on it at each scale and u.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR';
const DH = (s) => ({ shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s } });
// [s, the u its glide is placed at] (near the circle at those u: the rim lies (1 - u) |z - f(z)| s from it, under a px)
const SCALES = [[27.5, [0.99, 0.999]], [110, [0.999]], [440, [0.999]]];
const BAND = 2.5, LINE = 170, DROP = 60, LINE_MIN = 0.5;
// (the line's pixels at rest, and the specks of frame tag on them: the pane's centre is the view's, (0, 0))
const SPECKS = (tag, restTag, s) => `(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], R = window.__heldPx[${JSON.stringify(restTag)}], cv = document.getElementById('canvasL');
  const W = cv.width, H = cv.height, sc = ${s} * W / cv.clientWidth, X0 = W / 2, Y0 = H / 2;
  const dark = (A, i) => Math.min(A[i], A[i + 1], A[i + 2]);
  let line = 0, arc = 0;
  const specks = [], edge = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.abs(Math.hypot(x + 0.5 - X0, y + 0.5 - Y0) - sc);
      if (d >= ${BAND}) continue;
      if (d < 0.5) arc++;
      const i = 4 * (y * W + x);
      if (dark(R, i) < ${LINE}) continue;
      line++;
      if (dark(P, i) > dark(R, i) - ${DROP}) continue;
      // (the darkest of its 8 neighbours in the frame)
      let nb = 255;
      for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) nb = Math.min(nb, dark(P, 4 * ((y + dy) * W + x + dx)));
      (nb >= dark(P, i) ? specks : edge).push([x, y, dark(P, i), dark(R, i), nb]);
    }
  }
  return { sc, arc, line, n: specks.length, specks: specks.slice(0, 8), edge: edge.slice(0, 8) };
})()`;
await view(1440, 900, false, false);
for (const [s, US] of SCALES) {
  await loadView('steps', 'svrimspeck' + Date.now(), DH(s));
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('morphPaths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwTime(1), 1');
  await settled({ max: 60000 });
  const restTag = `rest ${s}`;
  ok(`s ${s}: the frame at rest on plane w₁ is still`, await grab(restTag), null);
  const rest = await ev(SPECKS(restTag, restTag, s));
  info[restTag] = { sc: rest.sc, arc: rest.arc, line: rest.line };
  ok(`s ${s}: control: the line at rest has ${LINE_MIN} pixels or more per px of the circle on the pane to read`, rest.arc > 0 && rest.line >= LINE_MIN * rest.arc, info[restTag]);
  for (const u of US) {
    const tag = `s ${s}, u ${u}`;
    await ev(`__cmwSteps({ clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    await ev(`__cmwSteps({ x: ${u} }); 1`);
    await settled({ max: 60000 });
    ok(`${tag}: the frame is still`, await grab(tag), null);
    await shot(tag.replace(/[^\w.]+/g, '_'));
    const r = await ev(SPECKS(tag, restTag, s));
    info[tag] = r;
    ok(`${tag}: no speck on the |w| = 1 line (a pixel ${DROP} or more darker than at rest, none around it darker)`, r.n === 0, r);
  }
}
return { pass: fails.length === 0, fails, info };
