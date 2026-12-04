// The region's boundary in a Douady–Hubbard glide is one whole line, from the rim of the glide's range to plane b's
// |w| = 1 line at rest. The map (N 24, Everywhere, the Plane) glides from plane z to w₁ onto the outside of the unit
// disc: its frame at u carries the colour onto the outside of the rim H_u(∂M), and the colour's |w| = 1 line is that
// rim (src/app/19-steps-arrive.js, svRimGlide). Zoomed out (s 27.5) and in (s 110, and s 440 at arrival), frozen at u
// in SCALES. The rim's place on each degree around the centre is the CPU's: the outermost w along the ray from the centre
// with no member (InvOps' NEWT op of Inverse.homOps at the frame's u, by bisection to RIM_TOL px), past any hair of the
// range thinner than a pixel. A degree's whiteness is its whitest pixel's darkest channel within BAND px of a place, the
// hatch's greys left out. Rows:
// (every row reads only the degrees whose places lie on the pane)
// - control: at rest on plane w₁ the |w| = 1 line is white on every degree within BAND px of the circle of radius s (which
//   places the pane's centre and scale) at an opacity of A_MIN or more; WHITE is its whiteness's 10th percentile less WHITE_TOL;
// - control: the inverse pass draws the glide's frames;
// at u JUDGED and past it (the frames at u 0.5 are read, not judged: there the rim is fractal at the pixel's scale, and the
// place the CPU finds on a ray may lie several px off the edge the line follows):
// - the line: on every degree the line's opacity within BAND px of the rim along the ray, its whitest pixel over the colour
//   BAND + 2 px outside it, is A_MIN or more (no gaps along it; a line's pixel nearest its middle has 0.43 of its 0.6 or more),
//   but where the rim lies within AXIS px of one of the pane's axes, whose ink is drawn over the line;
// - one line, at u ONE and past it, in the frames with READ_MIN degrees to read: on every degree where the circle of radius s
//   lies GAP px or more inside the rim, with no part of the rim within GAP px of it (no point of the glide has arrived there),
//   the circle's opacity within 1 px, over the brighter of the colours 4 px either side, is under LINE_A (plane b's own |w| = 1
//   line under the glide's colour is not a second line there: a whole line's pixel nearest its middle has 0.43 or more; a line
//   is brighter than both sides, a step of plane b's tiles or the hatch's stripes than one, and the hatch's own pixels, tinted at
//   an edge by the colour beside them, are no line; a fragment along a hair, fainter),
//   but for the ANTENNA degrees about 180, where the rim's hair along the real axis (the image of the set's antenna, thinner
//   than a pixel) crosses the circle; and control: each scale with such frames reads that many in one of them (the rim near
//   arrival lies closer to the circle than GAP, where the row has nothing to read);
// - arrival: placed at u END (a glide's last frame at the normal speed lies about there or nearer 1), also at s 440: the
//   line's place, its whitest pixel's radius along each ray within BAND + 2 px of the circle, lies on the mean within
//   ARRIVE_PX of the line's at rest (the step to rest; the rim itself is still (1 - u) |z - f(z)| s from the circle, under
//   0.5 px at s 440).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const READY = 'typeof __cmwSteps === "function" && typeof __cmwTime === "function" && !!window.GLR && !!window.Inverse && !!window.Funcs && !!window.CX';
const DH = (s) => ({ shapes: [], steps: [{ type: 'dh', params: { N: 24 }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s } });
// [s, the u its glide is frozen at]
const SCALES = [[27.5, [0.5, 0.75, 0.9, 0.99]], [110, [0.5, 0.75, 0.9, 0.99, 0.999]], [440, [0.999]]], JUDGED = 0.9, ONE = 0.75, END = 0.999;
const BAND = 3, GAP = 4, RIM_TOL = 0.05, WHITE_TOL = 40, A_MIN = 0.25, ANTENNA = 2, AXIS = 2, ARRIVE_PX = 0.6, READ_MIN = 12, LINE_A = 0.35, HATCH_TINT = 12;
// (per degree: the whiteness within BAND px of the circle of radius s, and with u, of the rim, and the circle's whiteness
// within 1 px and its place against the rim; the pane's centre is the camera's, the glide record's or at rest the scene's)
const RING = (tag, u, s) => `(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], cv = document.getElementById('canvasL'), W = cv.width, H = cv.height;
  const g = __cmwSteps().glide, v = (g && g.view) || { cx: 0, cy: 0, s: ${s} }, css = (g && g.w) || cv.clientWidth;
  const k = W / css, sc = v.s * k, cx = v.cx, cy = v.cy, X0 = W / 2 - cx * sc, Y0 = H / 2 + cy * sc;
  // (the whitest pixel within rad px of the place at radius r on th, or, with rad 0, along the ray over [r0, r1])
  const whiteAt = (x, y, tint) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return 0;
    const i = 4 * (y * W + x);
    // (the no-value hatch's greys, which are not a line; with tint, nor are its pixels at an edge, tinted by up to HATCH_TINT of
    // the colour beside them: the colours read as a line's sides keep theirs)
    if (Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) <= 2 && [127, 106].some((g) => Math.abs(P[i] - g) <= 2)) return 0;
    if (tint && [127, 106].some((g) => Math.max(Math.abs(P[i] - g), Math.abs(P[i + 1] - g), Math.abs(P[i + 2] - g)) <= ${HATCH_TINT})) return 0;
    return Math.min(P[i], P[i + 1], P[i + 2]);
  };
  const white = (r0, r1, th, tint) => {
    let best = 0;
    for (let r = r0; r <= r1; r += 0.25) best = Math.max(best, whiteAt(Math.round(X0 + r * Math.cos(th)), Math.round(Y0 - r * Math.sin(th)), tint));
    return best;
  };
  // (the place at radius r on th lies on the pane)
  const onPane = (r, th) => { const x = X0 + r * Math.cos(th), y = Y0 - r * Math.sin(th); return x >= 0 && y >= 0 && x < W && y < H; };
  // (the radius of the whitest pixel along the ray over [r0, r1], the line's place)
  const peak = (r0, r1, th) => {
    let best = -1, at = r0;
    for (let r = r0; r <= r1; r += 0.25) { const w = whiteAt(Math.round(X0 + r * Math.cos(th)), Math.round(Y0 - r * Math.sin(th))); if (w > best) { best = w; at = r; } }
    return at;
  };
  // (the opacity a of a line whose whitest pixel is w over a colour of whiteness bg: w = bg + a (255 - bg))
  const over = (w, bg) => +(bg >= 250 ? 1 : Math.max(0, (w - bg) / (255 - bg))).toFixed(3);
  // (the opacity of a line on the circle from its whitest pixel w on th about radius r, over the brighter of the colours 4 px in
  // and out along th)
  const opaAt = (w, r, th) => over(w, Math.max(...[-4, 4].map((e) => whiteAt(Math.round(X0 + (r + e) * Math.cos(th)), Math.round(Y0 - (r + e) * Math.sin(th))))));
  // (a line's opacity from its whitest pixel w on th about radius r, over the colour BAND + 2 px outside it, off the ray by 3 px
  // either way, the darker (the pane's axes run along the rays at 0, 90, 180 and 270 degrees))
  const opa = (w, r, th) => {
    const R = r + ${BAND} + 2;
    return over(w, Math.min(...[-1, 1].map((e) => whiteAt(Math.round(X0 + R * Math.cos(th + e * 3 / R)), Math.round(Y0 - R * Math.sin(th + e * 3 / R))))));
  };
  // (whether some part of the rim lies within rad px of the place at radius r on th: members and none around it)
  const rimNear = (r, th, rad) => {
    const x = r * Math.cos(th), y = r * Math.sin(th), m = new Set();
    for (let k = 0; k < 16; k++) for (const q of [rad / 2, rad]) m.add(op.pre(CX.C((x + q * Math.cos(k * Math.PI / 8)) / sc, (y + q * Math.sin(k * Math.PI / 8)) / sc)).length > 0);
    return m.size > 1;
  };
  const U = ${u === null ? 'null' : u};
  const op = U === null ? null : Inverse.homOps(Funcs.build({ type: 'dh', params: Object.assign(Funcs.defaults('dh'), { N: 24 }), on: true }), U).ops.find((o) => o.kind === 'NEWT');
  const has = (r, th) => op.pre(CX.C(r * Math.cos(th) / sc, r * Math.sin(th) / sc)).length > 0;
  const out = [];
  for (let d = 0; d < 360; d++) {
    const th = d * Math.PI / 180, o = { circle: white(sc - ${BAND}, sc + ${BAND}, th), circle1: white(sc - 1, sc + 1, th, true) };
    o.a1 = opaAt(o.circle1, sc, th);
    o.a = opa(o.circle, sc, th); o.peak = peak(sc - ${BAND} - 2, sc + ${BAND} + 2, th); o.axisC = Math.min(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))) * sc <= ${AXIS};
    o.off = !onPane(sc + ${BAND} + 5, th);
    if (op) {
      let lo = 6 * sc;
      while (lo > 1 && has(lo, th)) lo /= 1.1;
      let hi = lo * 1.1;
      while (hi - lo > ${RIM_TOL}) { const m = (hi + lo) / 2; if (has(m, th)) hi = m; else lo = m; }
      // (past a hair of the range thinner than a pixel, which no pixel's cover draws: the rim is where 1 px holds no member)
      while (lo > 2 && (has(lo - 0.5, th) || has(lo - 1, th))) {
        hi = lo - 0.5;
        while (hi > 1 && !(has(hi, th) && !has(hi - 0.5, th) && !has(hi - 1, th))) hi -= 0.5;
        lo = hi - 0.5;
        while (hi - lo > ${RIM_TOL}) { const m = (hi + lo) / 2; if (has(m, th)) hi = m; else lo = m; }
      }
      o.off = o.off || !onPane(hi + ${BAND} + 5, th); o.rim = +hi.toFixed(2); o.line = white(hi - ${BAND}, hi + ${BAND}, th); o.a = opa(o.line, hi, th); o.axis = Math.min(Math.abs(hi * Math.cos(th)), Math.abs(hi * Math.sin(th))) <= ${AXIS}; o.inside = hi - sc; o.near = rimNear(sc, th, ${GAP});
    }
    out.push(o);
  }
  return { sc, out };
})()`;
await view(1440, 900, false, false);
for (const [s, US] of SCALES) {
  let judgedOne = 0;
  await loadView('steps', 'svrimstroke' + Date.now(), DH(s));
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  await ev('__cmwTime(1), 1');
  await settled({ max: 60000 });
  const restTag = `rest ${s}`;
  ok(`s ${s}: the frame at rest on plane w₁ is still`, await grab(restTag), null);
  await shot(restTag.replace(/[^\w.]+/g, '_'));
  const rest = await ev(RING(restTag, null, s));
  const ws = rest.out.filter((o) => !o.off).map((o) => o.circle).sort((x, y) => x - y), p10 = Math.floor(ws.length / 10), WHITE = ws[p10] - WHITE_TOL;
  info[restTag] = { sc: rest.sc, on: ws.length, p10: ws[p10], min: ws[0], WHITE };
  const ra = rest.out.filter((o) => !o.off).map((o) => o.a).sort((x, y) => x - y);
  info[restTag].a = [ra[0], ra[p10]];
  ok(`s ${s}: control: at rest the |w| = 1 line is white on every degree within ${BAND} px of the circle of radius s, at opacity ${A_MIN} or more`, ws[0] >= WHITE && ra[0] >= A_MIN, info[restTag]);
  for (const u of US) {
    const tag = `s ${s}, u ${u}`;
    await ev(`__cmwSteps({ clock: 0, go: 0, now: true }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    // (the frame is placed at u exactly: a frozen glide's clock reaches u in steps of a frame's length, so a frame found by
    // polling lies a varying way past it, and the line's rim with it)
    await ev(`__cmwSteps({ x: ${u} }); 1`);
    await settled({ max: 60000 });
    ok(`${tag}: the frame is still`, await grab(tag), null);
    await shot(tag.replace(/[^\w.]+/g, '_'));
    const g = await ev('(g => g && { u: g.u, path: g.path })(__cmwSteps().glide)');
    ok(`${tag}: control: the inverse pass draws the frame`, !!g && g.path === 'inverse', g);
    // (the frame is at the u asked: a snap or rounding of x would move the rim under the rows below again)
    ok(`${tag}: control: the frame's u is the u asked`, !!g && Math.abs(g.u - u) < 1e-6, g);
    if (!g) continue;
    const r = await ev(RING(tag, g.u, s));
    const gaps = r.out.map((o, d) => [d, o.a, o.rim, o.axis || o.off]).filter(([, a, , skip]) => !skip && a < A_MIN);
    // (the degrees the one-line row reads: the circle GAP px or more inside the rim, no part of the rim within GAP px of it)
    const read = r.out.map((o, d) => [d, o.a1, +o.inside.toFixed(1)]).filter(([d, , ins], i) => ins >= GAP && !r.out[i].near && !r.out[i].off && Math.abs(d - 180) > ANTENNA);
    const second = read.filter(([, a]) => a >= LINE_A);
    info[tag] = { u: +g.u.toFixed(4), gaps: gaps.length, gapAt: gaps.slice(0, 12), read: read.length, second: second.length, secondAt: second.slice(0, 12) };
    if (u >= JUDGED) ok(`${tag}: the line: on every degree its opacity within ${BAND} px of the rim is ${A_MIN} or more (no gaps)`, gaps.length === 0, info[tag]);
    if (u >= ONE && read.length >= READ_MIN) {
      judgedOne++;
      ok(`${tag}: one line: where the circle of radius s lies ${GAP} px or more inside the rim, no line lies on it (its opacity under ${LINE_A})`, second.length === 0, info[tag]);
    }
    if (u < END) continue;
    const off = r.out.map((o, d) => (o.axisC || o.off || rest.out[d].off ? null : o.peak - rest.out[d].peak)).filter((x) => x !== null);
    info[tag].arrive = +(off.reduce((x, y) => x + y, 0) / off.length).toFixed(3);
    ok(`${tag}: arrival: the line lies within ${ARRIVE_PX} px of the line at rest, on the mean over the degrees (no step to rest)`, Math.abs(info[tag].arrive) <= ARRIVE_PX, info[tag]);
  }
  if (US.some((u) => u >= ONE && u < END)) ok(`s ${s}: control: the one-line row reads ${READ_MIN} degrees or more in one of its frames`, judgedOne > 0, US);
  await ev(`__cmwSteps({ clock: 0, go: 1, now: true }); 1`);
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}
return { pass: fails.length === 0, fails, info };
