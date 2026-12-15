// A later plane's shape drawn with its footprints from chainRangeJ (GLChain; #3514) against the chain's differences
// (GLR.setChainJ(false)), in the steps view's colour pass, held mid-glide, Inside regions:
// - ∛z (cut 180°) then sin, the disc (0.5, 0.3) r 0.4 of plane 2, at x 1.5 (glide_perf's cbsinin);
// - ∛z then exp, the disc (1, 0.5) r 0.4 of plane 2, at x 1.5 (cbexpin);
// - a shape edge across a cut: ∛z then sin, the disc (0.5, 0.866) r 0.3 of plane 1, whose edge crosses the image of the
//   root's cut (arg 60°), at x 0.5.
// Each scene's two frames, the same place, compared pixel by pixel (each pixel's largest channel difference): every pixel
// within NEAR (8 levels) but those next to a cut or a pole, where the differences span the cut and widen the ramp while
// the derivative does not; those listed in info (count, largest, place), none past FAR (32 levels).
// The page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { hold, grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const S = (type, params = {}) => ({ type, params, on: true });
const NEAR = 8, FAR = 32;
const SCENES = [
  { name: '∛z then sin', steps: [S('root', { n: 3, cut: 180, k: 0 }), S('sin')], shape: { id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }, x: 1.5 },
  { name: '∛z then exp', steps: [S('root', { n: 3, cut: 180, k: 0 }), S('exp')], shape: { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }, x: 1.5 },
  { name: 'a shape edge across the root\'s cut', steps: [S('root', { n: 3, cut: 180, k: 0 }), S('sin')], shape: { id: 's1', kind: 'disc', c: [0.5, 0.866], r: 0.3, stage: 1 }, x: 0.5 },
];
// (the two kept frames' pixels: count past NEAR and FAR, the largest, and the first few places past NEAR, in the page)
const diffOf = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width;
  if (!A || !B || A.length !== B.length) return null;
  let near = 0, far = 0, max = 0, shown = 0; const at = [];
  for (let i = 0; i < A.length; i += 4) {
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (A[i + 3] > 0) shown++;
    if (d > ${NEAR}) { near++; if (at.length < 12) at.push([(i / 4) % W, Math.floor(i / 4 / W), d]); }
    if (d > ${FAR}) far++;
    if (d > max) max = d;
  }
  return { px: A.length / 4, shown, near, far, max, at };
})()`);
for (const sc of SCENES) {
  await openSteps(PORT, sc.steps, { shapes: [sc.shape], srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 2, bare: true }); 1`);
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvX() === 0` });
  const frame = async (j, tag) => {
    await ev(`(GLR.setChainJ(${j}), 1)`);
    await ev(`__cmwSteps({ x: ${sc.x + 1e-3} }); 1`);
    await settled({ max: 60000, until: '!__cmwSteps().moving' });
    const h = await hold(sc.x);
    return h.ok && (await grab(tag)) && (await ev('(__cmwSteps().glide || {}).path'));
  };
  try {
    const pj = await frame(true, 'J'), pd = await frame(false, 'D');
    const d = await diffOf('J', 'D');
    info[sc.name] = { path: [pj, pd], diff: d };
    ok(`${sc.name}: both frames held and drawn by the inverse pass`, pj === 'inverse' && pd === 'inverse', [pj, pd]);
    ok(`${sc.name}: a picture compared`, !!d && d.shown > 0.1 * d.px, d);
    ok(`${sc.name}: no pixel past ${FAR} levels (those within it past ${NEAR}, next to a cut or a pole, in info)`, !!d && d.far === 0, d);
  } finally { await ev('(GLR.setChainJ(true), 1)'); }
}
return { pass: fails.length === 0, fails, info };
