// A glide drawn by the inverse pass toward a plane whose map has a rotation the glide's map lacks arrives on that plane's
// own front sheets (#2883). z³ then cos, Everywhere, colour from z, a disc of radius 1.2: cos(z³) is unchanged by z -> -z
// (order 6, over z³'s 3), so at rest on w₂ the sheets z and -z tie and the tie order decides; during the glide from w₁
// cos's homotopy sets their keys apart by c (1 - u), so without more the key decides and the front sheet changes at once
// over a region on arrival. The glide's frames tie the rotation's partners as they near w₂ (the steps view's
// svGlideTie: GLR's uIxTieW and uIxRot, Inverse.order's keep band and orbit):
// - the ties: none at u <= 1/2 and at u = 1 (TIE_D's band), at 0.9 a keep band and cos(z³)'s order 6 about 0
//   (__cmwSteps().tieGlide(b, u)); none at 0.9 for z³ then exp, whose map gains no rotation at w₂ (exp(z³) keeps z³'s
//   order 3);
// - the departure: the frames at x = 1.3 and 1.5 are the frames drawn with TIE_D's band throughout (__cmwSteps({ tieGlide:
//   false })), not a pixel apart;
// - the arrival: the frame held at ARRIVE_X is the rest frame on w₂ but for at most the share ARRIVE_MAX of the pane
//   (held_frames' compare: pixels more than DIFF_TOL apart), at the scene's scale; at the last of them zoomed out, and
//   zoomed in twenty times (ZOOM_MAX: the frame's own motion over the glide's last 2 % is twenty times as many pixels)
//   about w = 0, where the frames tie, and about w = 1, where they do not (the sheet key's centre is 1,
//   about which svTies finds no rotation); and at x 1.999 about w = -0.85, near cos's critical value -1, where the next
//   layer's preimages lie at the partners' angles and within the keep band, at most WEDGE_PX pixels (Inverse.orbit's
//   bound on the distances' ratio, and the tolerance shrinking with sqrt(1 - u));
// - the warm-up: at rest on w₁, as soon as the view is ready with its glides' jobs done, the program of the frame at
//   u 0.75 (tied: INV_B_MAX entries at opacity 1) is linked and no inverse program is cold (the jobs, the gate and the
//   glide's holds ask for it, svInvStateArg); the frame held at x 1.75 makes no inverse program.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 110;                           // the scene's scale (px a unit)
const ARRIVE_X = [1.98, 1.999];              // the held frames near the arrival on w₂
const ARRIVE_MAX = { 1.98: 0.06, 1.999: 0.015 };   // the share of the pane apart from the rest frame
const WEDGE_PX = 50;                         // px apart about w = -0.85 at x 1.999 (×1)
const ZOOM_MAX = 0.03;                       // the same at x 1.999 zoomed in twenty times (with TIE_D's band: 0.51)
const DEPART_X = [1.3, 1.5];                 // the held frames on the glide's first half
const WAIT = 90000;                          // ms
await view(1440, 900, false, false);
const CUBE = { type: 'pown', params: { n: 3 }, on: true };
const COS = [CUBE, { type: 'cos', params: {}, on: true }], EXP = [CUBE, { type: 'exp', params: {}, on: true }];
const DISC = { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 1.2 }] };
const open = async (steps, view) => {
  await openSteps(PORT, steps, Object.assign({ srcView: view }, DISC));
  await ev(`__cmwSet('morphPaths', false); __cmwSteps({ scope: 'all', T: 0 }); 1`);
};
const held = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `(() => { const q = __cmwSteps(); return Math.abs(q.x - ${x}) < 1e-9 && !!q.glide && GLR.pendingLinks === 0; })() && ${DRAWN}` });
};
const rest = async () => {
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: WAIT, until: `(() => { const q = __cmwSteps(); return !q.moving && q.x === 2 && !!q.rest && q.rest.a === 2 && GLR.pendingLinks === 0; })() && ${DRAWN}` });
};

// ---- the band ----
await open(COS, { cx: 0, cy: 0, s: SCALE });
const band = info.band = await ev('(() => { const f = __cmwSteps().tieGlide; return [0.1, 0.3, 0.5, 0.9, 0.99, 1].map((u) => [u, f(2, u)]); })()');
ok('no ties past TIE_D\'s up to u = 1/2 and at u = 1; at 0.9 and 0.99 a keep band and the order-6 rotation about 0', band.every(([u, t]) => (u <= 0.5 || u === 1 ? t === null : !!t && t.tieW > 0 && t.tieRot[0] === 0 && t.tieRot[1] === 0 && t.tieRot[2] === 6 && t.tieRot[3] > 0)), band);

// ---- the departure: the same frames with and without the band ----
for (const x of DEPART_X) {
  await held(x);
  await grab('on' + x);
  await ev(`__cmwSteps({ tieGlide: false }); 1`);
  await held(x);
  await grab('off' + x);
  await ev(`__cmwSteps({ tieGlide: true }); 1`);
  const d = info['depart ' + x] = await compare('on' + x, 'off' + x);
  ok(`x ${x}: the frame is the one drawn with TIE_D's band throughout, not a pixel apart`, !!d && d.max === 0, d);
}

// ---- the arrival, at the scene's scale, zoomed in about w = 1 and zoomed out ----
for (const [tag, view] of [['×1', { cx: 0, cy: 0, s: SCALE }], ['×20 about w = 1', { cx: 1, cy: 0, s: SCALE * 20 }], ['×20 about w = 0', { cx: 0, cy: 0, s: SCALE * 20 }], ['×1/3', { cx: 0, cy: 0, s: SCALE / 3 }]]) {
  if (tag !== '×1') await open(COS, view);
  await rest();
  const ties = info[`${tag} ties at u 0.999`] = await ev('__cmwSteps().tieGlide(2, 0.999)');
  // (about w = 1 the sheet key's centre is 1, about which svTies finds no rotation: no ties, the frames as before)
  ok(`${tag}: the frame at u 0.999 ${/about w = 1/.test(tag) ? 'has no ties (the key\'s centre 1)' : 'ties the order-6 rotation'}`, /about w = 1/.test(tag) ? ties === null : !!ties && ties.tieRot[2] === 6, ties);
  await grab('R');
  for (const x of tag === '×1' ? ARRIVE_X : ARRIVE_X.slice(-1)) {
    await held(x);
    await grab('G' + x);
    const d = info[`${tag}, x ${x}`] = Object.assign({ path: await ev('__cmwSteps().glide.path') }, await compare('G' + x, 'R'));
    const max = /×20/.test(tag) ? ZOOM_MAX : ARRIVE_MAX[x];
    if (tag === '×1' && x === 1.999) {
      // (the window Re w -1.35 to -0.35, Im -0.5 to 0.5 in the pane's device px)
      const win = await ev(`(() => { const W = canvasL.width, H = canvasL.height, d = W / canvasL.clientWidth, q = __cmwSteps().win, fx = (x) => (W / 2 + (x - q[0]) * q[2] * d) / W, fy = (y) => (H / 2 - (y - q[1]) * q[2] * d) / H; return { x: [fx(-1.35), fx(-0.35)], y: [fy(0.5), fy(-0.5)], n: W * H * (fx(-0.35) - fx(-1.35)) * (fy(-0.5) - fy(0.5)) }; })()`);
      const wd = await compare('G' + x, 'R', { x: win.x, y: win.y }), px = info['×1, x 1.999, about w = -0.85 (px)'] = Math.round(wd.frac * win.n);
      ok(`×1, x 1.999: about w = -0.85, near cos's critical value -1, at most ${WEDGE_PX} px apart from the rest frame (the next layer tied as partners: 1692)`, px <= WEDGE_PX, { px, wd });
    }
    ok(`${tag}, x ${x}: the glide's frame by the inverse pass is the rest frame on w₂ but for at most ${max * 100} % of the pane`, d.path === 'inverse' && d.frac <= max, d);
  }
}

// ---- the warm-up: once ready at rest on w₁, the program the glide's tied frames draw with is linked ----
await open(COS, { cx: 0, cy: 0, s: SCALE });
await ev(`window.__rdy = null; __cmwSteps({ go: 1, now: true }); 1`);
const wr = await settled({ max: 120000, until: '(() => { const q = __cmwSteps(), r = !q.moving && q.x === 1 && q.invWarm && q.ready.ready; if (r && !window.__rdy) window.__rdy = { links: GLR.pendingLinks, cold: GLR.inverseColdWaiting, progs: GLR.landProgs().filter((x) => /^inv\\|/.test(x)) }; return r; })()' });
const rdy = info.warmReady = await ev('Object.assign({ jobs: __cmwSteps().invGlides, ties: __cmwSteps().tieGlide(2, 0.75) }, window.__rdy)');
ok('at rest on w₁ the view is ready and its glides\' jobs are done, the glide into w₂ at u = 0.75 among them, tied', wr.ok && rdy.jobs.some(([b, u]) => b === 2 && u === 0.75) && !!rdy.ties, rdy);
ok('… and then the program of the tied frame (B INV_B_MAX at opacity 1) is linked, and no inverse program is cold', rdy.progs.some((x) => /\\|B8 ready$/.test(x)) && rdy.links === 0 && rdy.cold === false, rdy);
const progs = () => ev("GLR.landProgs().filter((x) => /^invS?\\|/.test(x)).map((x) => x.split(' ')[0])");
const p0 = await progs();
await held(1.75);
const made = (await progs()).filter((x) => !p0.includes(x));
const wg = info.warmFrame = { made, path: await ev('__cmwSteps().glide.path') };
ok('x 1.75: the first frame is the inverse pass\'s and makes no inverse program', wg.path === 'inverse' && made.length === 0, wg);

// ---- the gate: no wider band where the map gains no rotation ----
await open(EXP, { cx: 0, cy: 0, s: SCALE });
const ex = info.expBand = await ev('__cmwSteps().tieGlide(2, 0.9)');
ok('z³ then exp (no rotation gained at w₂): no ties past TIE_D\'s at u = 0.9', ex === null, ex);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
