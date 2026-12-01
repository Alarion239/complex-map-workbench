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
//   (held_frames' compare: pixels more than DIFF_TOL apart), at the scene's scale; zoomed in about w = 1 (where the
//   partners' keys lie furthest apart: z near 0) and zoomed out, at the last of them (zoomed in, the frame's own motion
//   over the glide's last 2 % is twenty times as many pixels).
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
for (const [tag, view] of [['×1', { cx: 0, cy: 0, s: SCALE }], ['×20 about w = 1', { cx: 1, cy: 0, s: SCALE * 20 }], ['×1/3', { cx: 0, cy: 0, s: SCALE / 3 }]]) {
  if (tag !== '×1') await open(COS, view);
  await rest();
  await grab('R');
  for (const x of tag === '×1' ? ARRIVE_X : ARRIVE_X.slice(-1)) {
    await held(x);
    await grab('G' + x);
    const d = info[`${tag}, x ${x}`] = Object.assign({ path: await ev('__cmwSteps().glide.path') }, await compare('G' + x, 'R'));
    ok(`${tag}, x ${x}: the glide's frame by the inverse pass is the rest frame on w₂ but for at most ${ARRIVE_MAX[x] * 100} % of the pane`, d.path === 'inverse' && d.frac <= ARRIVE_MAX[x], d);
  }
}

// ---- the gate: no wider band where the map gains no rotation ----
await open(EXP, { cx: 0, cy: 0, s: SCALE });
const ex = info.expBand = await ev('__cmwSteps().tieGlide(2, 0.9)');
ok('z³ then exp (no rotation gained at w₂): no ties past TIE_D\'s at u = 0.9', ex === null, ex);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
