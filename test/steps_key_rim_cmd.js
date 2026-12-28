// The olive lens rim of a glide's end composite (#4102; the consultant's 8096437335): where two members' keys cross,
// the front preimage jumps (|Δz| about 0.28 across one pixel), a genuine discontinuity that #3897's gated blend draws
// with a coverage ramp of about 1 px, at most 2 px, inside the exact inverse pass. [Joukowski, Cayley, z⁵ − 2z + 1],
// colour from z, step 3's glide (w₂ -> w₃) at s 90 (×1), #canvasL (848 × 620), keyed without the fading poles
// (__cmwSteps({ keyPoles: false }): the end key's front alone), held at each u of RIM_U. Whether a neighbouring pixel
// pair lies on a key crossing is read off the CPU twin's front member (__cmwSvTwinCols, Inverse.enumerate on the frame's
// own plan and key): the largest jump of its point z between neighbouring pixels within 1 px of the pair.
//  - the rim's steps: one-pixel steps (test/lib/one_px_steps.js: neighbours more than STEP_T levels apart, any channel,
//    with the pixel beyond each side moving at most STEP_SIDE of that jump, off CUT_R rows about the axis row) where the
//    twin's front jumps by more than RIM_DZ. The target is TARGET each; it is not reached, so the row ratchets at the
//    measured RATCHET (#4243). The steps on the cut's image inside the lens, a jump of KEY_DZ to RIM_DZ, and the
//    frame's other steps are info;
//  - control: at each u the frame has at most half the switch frame's rim steps (the switch frame below, its steps
//    counted the same way);
//  - the jump is kept: the frame against the switch frame, the same frames drawn in the same order on a fresh page with
//    the key crossings switched hard (__cmwSteps({ keyRamp: false })), differs by more than OUT_TOL levels only at
//    pixels within BAND px of a key crossing (a twin jump of more than KEY_DZ); and down every GRID-th column, at each
//    rim crossing that runs within 45° of the row (the crossing in the next column within a row of it) with the twin's
//    front unbroken for SIDE rows on each side, at least CROSS_MIN of them, the pixels SIDE rows beyond it differ by more
//    than JUMP_MIN levels.
//  - at rest mid-glide: each frame parked at its u (__cmwSteps({ park }), the glide let go there and the idle job done)
//    equals the frame held there, pixel for pixel past OUT_TOL levels, on the page that ramps (the switch page's
//    count is info);
//    #3897 must provide that switch, read back as __cmwSteps().keyRamp (false once set). Without it the switch frame is
//    the frame drawn again, which is the switch frame only while nothing ramps a key crossing: the row fails when the
//    switch is missing and the rim's steps are within STEP_MAX.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (#3936's measure: a frame's one-pixel steps, a mask over the pairs across (bit 1) and down (bit 2))
const { steps1 } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'one_px_steps.js'), 'utf8'));
// (CUT_R: the rows about the axis row are left out for good: the composite's front changes sheet along the axis row, a
// genuine discontinuity drawn as designed, so their steps are not the rim's)
const RIM_U = [0.0926, 0.14, 0.19], STEP_T = 8, CUT_R = 3;   // -, levels, px
// (the twin's front jump between neighbouring pixels, in z: on the rim it is more than 0.1 (0.28 at the diagnosis's
// column), on the cut's image inside the lens 0.03 to 0.1, and where the front moves smoothly 0.018 at most, all three
// read on the frames below)
const RIM_DZ = 0.1, KEY_DZ = 0.025;
// (the target: what a ramp of 1 px leaves of the rim's steps at most. A ramp clamp(0.5 − d/fwidth(d)) across a straight
// edge between two flat colours, simulated over the edge's angle and offset, leaves a one-pixel step only where the edge
// runs within 10° of a pixel row or column (its one mixed pixel then falls within a tenth of either end): any share
// of the steps within 2° (one offset holds along such a stretch), at most 18 % of those from 2° to 10°, and none
// beyond; a ramp of 1.5 px or more leaves none. The hard switch at 32e08a7d8 on llvmpipe, Vulkan 1.4.318, reads
// 1,120 / 572 / 249 rim steps, of which 86 / 8 / 8 run within 2° of a row or column (the principal direction of the rim
// steps within 6 px; at u 0.0926 the lens's right side, a vertical edge 80 rows long) and 160 / 89 / 41 from 2° to 10°:
// 86 + 18 % of 160, and so on, rounded up. The ratchet: the most rim steps read over 3 runs of the end key's front ramp
// at d5662d187 on llvmpipe, Vulkan 1.4.318, 28 Dec 2026 (#3897), per u; it only goes down, toward TARGET (#4243))
const TARGET = [115, 25, 16], RATCHET = [178, 146, 108];
// (the switch frame: OUT_TOL, a pixel unchanged, as the frame and the switch frame read today; JUMP_MIN, half the smallest
// jump SIDE rows either side of a rim crossing today, 22 / 36 / 40 levels at the three u, which a ramp of at most BAND
// px does not reach; CROSS_MIN, half the fewest rim crossings read down every GRID-th column today, 94 / 75 / 64)
const BAND = 2, OUT_TOL = 0, GRID = 8, SIDE = 4, JUMP_MIN = 11, CROSS_MIN = 32;   // px, levels, px, px, levels, -
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z)
const open = async (s) => {
  const ns = 'svkr' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: DOWN, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll: false };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: 2, now: true }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  await settled({ max: 60000, until: `(() => { const k = __cmwSvKey(3, 0.5); return !!k.tracks && k.tracks.k >= k.tracks.of; })()` });
};
// the frame held at x once the steps view's idle job has no work left (its pole tracks polished, its meshes made, so
// that two pages draw the same frame): its pixels, its u and the pane's view ([cx, cy, s])
const IDLE = `(() => { const q = __cmwSvIdle({ watch: true }); return !q.busy && !q.left; })()`;
const frame = async (x) => {
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ x: ${x} }), 1`);
  const w = await settled({ max: WAIT, until: `__cmwSvX() === ${x} && __cmwSvFixed() && ${IDLE} && ${DRAWN}` });
  const s = await ev(`(() => { const q = __cmwSteps(), g = q.glide || {}; return { win: q.win, u: g.u, png: document.getElementById('canvasL').toDataURL('image/png') }; })()`);
  return { ok: w.ok, u: s.u, win: s.win, img: decode(s.png) };
};
const xOf = (u) => +(2 + u).toFixed(6);
// the frame parked at x: the glide let go there (__cmwSteps({ park })) and left at rest once the idle job is done
const parked = async (x) => {
  await ev(`__cmwSteps({ park: ${x} }), 1`);
  const until = `__cmwSvX() === ${x} && !__cmwSteps().moving && __cmwSvFixed() && ${IDLE} && ${DRAWN}`;
  const w = await settled({ max: WAIT, until });
  return { ok: w.ok, img: decode(await ev("document.getElementById('canvasL').toDataURL('image/png')")) };
};
// the twin's front point down each column of xs at u (rounded to 1e-5, far below KEY_DZ), as a map x -> rows
const twin = async (u, xs) => {
  const t = await ev(`(__cmwSvTwinCols(3, ${u}, ${JSON.stringify(xs)}) || []).map((c) => c.map((p) => (p ? [+p[0].toFixed(5), +p[1].toFixed(5)] : null)))`, 600000);
  return new Map(xs.map((x, i) => [x, t[i] || null]));
};
// (the front's jump between two pixels' points: a pixel with no point against one with a point is a jump)
const dz = (p, q) => (!p || !q ? (p === q ? 0 : Infinity) : Math.hypot(p[0] - q[0], p[1] - q[1]));
// the largest twin jump between neighbouring pixels (across and down) in the columns x0..x1 and rows y0..y1
const jumpIn = (T, x0, x1, y0, y1) => {
  let J = 0;
  for (let x = x0; x <= x1; x++) {
    const c = T.get(x), c1 = x < x1 ? T.get(x + 1) : null;
    if (!c) continue;
    for (let y = Math.max(0, y0); y <= y1 && y < c.length; y++) {
      if (c1) J = Math.max(J, dz(c[y], c1[y]));
      if (y < y1 && y + 1 < c.length) J = Math.max(J, dz(c[y], c[y + 1]));
    }
  }
  return J;
};
const near = (W, xs, r) => { const s = new Set(); for (const x of xs) for (let d = -r; d <= r + 1; d++) if (x + d >= 0 && x + d < W) s.add(x + d); return [...s].sort((a, b) => a - b); };
const px = (f, x, y) => { const i = f.img.ch * (y * f.img.w + x), b = f.img.data; return [b[i], b[i + 1], b[i + 2]]; };
const apart = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

try {
  await view(1200, 800, false, false);
  const xs = RIM_U.map(xOf);
  // (a fresh page keyed without the fading poles, the hard switch set when ramp is false, each frame of xs held in turn,
  // one after the other: a frame's last bits depend on the frames drawn before it and on the work the page did between
  // them, so the frames compared are drawn in the same order with nothing between them)
  const run = async (ramp) => {
    await open(90);
    await ev(`__cmwSteps({ keyPoles: false${ramp ? '' : ', keyRamp: false'} }), 1`);
    const hook = await ev('__cmwSteps().keyRamp'), out = [];
    for (let i = 0; i < xs.length; i++) {
      const f = await frame(xs[i]);
      out.push({ held: f.ok && Math.abs(f.u - RIM_U[i]) < 1e-9, f, idle: await ev('__cmwSvIdle()') });
    }
    for (let i = 0; i < xs.length; i++) out[i].parked = await parked(xs[i]);
    return { hook, out };
  };
  const A = await run(true), B = await run(false);
  // (each frame's steps, each pair's twin jump, and the rim crossings down every GRID-th column with the colours beyond;
  // the pixels more than OUT_TOL apart from the switch frame, and those of them with no twin jump above KEY_DZ within
  // BAND px. The twin is read on the switch frames' page, the same scene and key)
  for (let i = 0; i < xs.length; i++) {
    const f = A.out[i].f, g = B.out[i].f, { m, W, H } = steps1(f, STEP_T, CUT_R), at = [], diff = [];
    const mB = steps1(g, STEP_T, CUT_R).m;
    for (let k = 0; k < W * H; k++) if (m[k] || mB[k]) at.push(k % W);
    let max = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = apart(px(f, x, y), px(g, x, y));
        if (d > OUT_TOL) diff.push([x, y]);
        max = Math.max(max, d);
      }
    }
    const grid = [];
    for (let x = 0; x + 1 < W; x += GRID) grid.push(x, x + 1);
    const T = await twin(f.u, [...new Set([...near(W, at, 1), ...grid, ...near(W, diff.map((p) => p[0]), BAND)])].sort((a, b) => a - b));
    // (a step mask's steps by the twin's jump about each: on the rim, on the cut's image, elsewhere)
    const kinds = (mask) => {
      const c = { rim: 0, cut: 0, other: 0 };
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const v = mask[y * W + x];
          for (const dir of [1, 2]) {
            if (!(v & dir)) continue;
            const J = jumpIn(T, x - 1, x + 2, y - 1, y + 2);
            c[J > RIM_DZ ? 'rim' : J > KEY_DZ ? 'cut' : 'other']++;
          }
        }
      }
      return c;
    };
    const c = kinds(m), cB = kinds(mB);
    // (rim crossings within 45° of the row, the twin's front unbroken SIDE rows either side, and the colours there)
    const jumps = [];
    for (let x = 0; x + 1 < W; x += GRID) {
      const a = T.get(x), b = T.get(x + 1);
      if (!a || !b) continue;
      for (let y = SIDE; y + SIDE + 1 < H; y++) {
        if (!(dz(a[y], a[y + 1]) > RIM_DZ)) continue;
        if (![y - 1, y, y + 1].some((r) => r >= 0 && r + 1 < H && dz(b[r], b[r + 1]) > RIM_DZ)) continue;
        let whole = true;
        for (let r = y - SIDE; r < y; r++) whole = whole && dz(a[r], a[r + 1]) <= KEY_DZ;
        for (let r = y + 1; r < y + SIDE + 1; r++) whole = whole && dz(a[r], a[r + 1]) <= KEY_DZ;
        if (whole) jumps.push(apart(px(f, x, y - SIDE), px(f, x, y + 1 + SIDE)));
      }
    }
    const far = diff.filter(([x, y]) => !(jumpIn(T, x - BAND, x + BAND, y - BAND, y + BAND) > KEY_DZ));
    Object.assign(A.out[i], { c, cB, jumps, diff: diff.length, max, far: far.length, farAt: far.slice(0, 8) });
  }
  const rows = info.rim = RIM_U.map((u, i) => {
    const { c, cB, jumps: d, diff, max, far, farAt } = A.out[i];
    const jumpMin = d.length ? Math.min(...d) : null;
    const crossings = d.length;
    return { u, rim: c.rim, cut: c.cut, other: c.other, switchRim: cB.rim, crossings, jumpMin, diff, max, far, farAt };
  });
  // (the pixels more than OUT_TOL apart between each held frame and the frame parked at its u, on each page)
  const restDiff = (o) => {
    const g = { img: o.parked.img };
    let n = 0;
    for (let y = 0; y < o.f.img.h; y++) {
      for (let x = 0; x < o.f.img.w; x++) if (apart(px(o.f, x, y), px(g, x, y)) > OUT_TOL) n++;
    }
    return n;
  };
  info.parked = { frame: A.out.map(restDiff), switch: B.out.map(restDiff) };
  const restRow = `at rest mid-glide: at each u the frame parked there equals the frame held there (no pixel more than ${OUT_TOL} `
    + 'levels apart)';
  const parkedOk = A.out.every((o) => o.parked.ok) && info.parked.frame.every((n) => n === 0);
  ok(restRow, parkedOk, { parked: info.parked, waited: A.out.map((o) => o.parked.ok) });
  info.idle = { frame: A.out.map((o) => o.idle), switch: B.out.map((o) => o.idle) };
  info.hook = { frame: A.hook, switch: B.hook };
  const ramps = rows.every((r, i) => r.rim <= RATCHET[i]), switched = B.hook === false;
  const rimRow = `×1 (ratchet; target ${TARGET.join(' / ')}, not met, open as #4243): the end key's front at u `
    + `${RIM_U.join(' / ')} has at most ${RATCHET.join(' / ')} one-pixel steps where the twin's front jumps by more `
    + `than ${RIM_DZ} (the olive rim's key crossing)`;
  ok(rimRow, ramps, rows.map((r) => `${r.u}: ${r.rim} (cut's image ${r.cut}, other ${r.other})`).join(', '));
  ok('control: at each u the frame has at most half the switch frame\'s rim steps',
    rows.every((r) => r.switchRim > 0 && 2 * r.rim <= r.switchRim),
    rows.map((r) => `${r.u}: ${r.rim} of ${r.switchRim}`).join(', '));
  ok(`×1: the jump is kept: the frame differs from the switch frame by more than ${OUT_TOL} levels only within ${BAND} px of a key crossing, and the pixels ${SIDE} rows either side of each of at least ${CROSS_MIN} rim crossings differ by more than ${JUMP_MIN} levels`,
    rows.every((r) => r.far === 0 && r.crossings >= CROSS_MIN && r.jumpMin > JUMP_MIN) && (switched || !ramps),
    { switched, ramps, rows: rows.map((r) => ({ u: r.u, diff: r.diff, max: r.max, far: r.far, farAt: r.farAt, crossings: r.crossings, jumpMin: r.jumpMin })) });
  ok('control: each frame is held at its u', A.out.every((o) => o.held) && B.out.every((o) => o.held), { frame: A.out.map((o) => o.held), switch: B.out.map((o) => o.held) });
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
