// A later plane's shape drawn with its footprints from chainRangeJ (GLChain; #3514) against the chain's differences
// (GLR.setChainJ(false)), in the steps view's colour pass, held mid-glide, Inside regions:
// - ∛z (cut 180°) then sin, the disc (0.5, 0.3) r 0.4 of plane 2, at x 1.5 (glide_perf's cbsinin);
// - ∛z then exp, the disc (1, 0.5) r 0.4 of plane 2, at x 1.5 (cbexpin);
// - a shape edge across a cut: ∛z then sin, the disc (0.5, 0.866) r 0.3 of plane 1, whose edge crosses the image of the
//   root's cut (arg 60°), at x 0.5.
// Each scene's two frames, the same place, compared pixel by pixel (each pixel's largest channel difference): every pixel
// within NEAR (8 levels) in ∛z then sin and ∛z then exp. ∛z then sin's far members a fraction of a pixel past a copy's
// side, which drew there unreduced with the chain read across the cut (a seam of lighter pixels along the cut's image,
// where the differences span the cut and widen the shape's ramp while the derivative does not), are dropped (#3816,
// ixStPast); must-fail: with them kept (GLR.stSkipTest's noDrop) the seam is back, every pixel of it past NEAR with a
// covering leaf within a footprint of the cut, z on the negative real axis (the CPU twin, Inverse.enumerate, on the
// draw's own plan and prep). The shape edge across the cut: every pixel past NEAR has such a leaf too. Those past FAR
// (32 levels) listed in info.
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
  { name: '∛z then sin', clean: true, seam: true, steps: [S('root', { n: 3, cut: 180, k: 0 }), S('sin')], shape: { id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }, x: 1.5 },
  { name: '∛z then exp', clean: true, steps: [S('root', { n: 3, cut: 180, k: 0 }), S('exp')], shape: { id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }, x: 1.5 },
  { name: 'a shape edge across the root\'s cut', steps: [S('root', { n: 3, cut: 180, k: 0 }), S('sin')], shape: { id: 's1', kind: 'disc', c: [0.5, 0.866], r: 0.3, stage: 1 }, x: 0.5 },
];
// (the two kept frames' pixels: count past NEAR and FAR, the largest, and the first few places past NEAR, in the page)
const diffOf = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width;
  if (!A || !B || A.length !== B.length) return null;
  let near = 0, far = 0, max = 0, shown = 0; const at = [];
  for (let i = 0; i < A.length; i += 4) {
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (A[i + 3] > 0) shown++;
    if (d > ${NEAR}) { near++; at.push([(i / 4) % W, Math.floor(i / 4 / W), d]); }
    if (d > ${FAR}) far++;
    if (d > max) max = d;
  }
  // (each one's covering leaves' least distance to the root's cut, in their footprints, from the frame's colour draw)
  const st = window.__capSt, H = A.length / 4 / W;
  const cutFp = !st ? [] : at.map(([i, j]) => {
    const v = st.view, sc = v.s * (st.dpr || 1), w = CX.C(v.cx + (i + 0.5 - W / 2) / sc, v.cy - (j + 0.5 - H / 2) / sc);
    const lv = Inverse.enumerate(st.plan, st.prep, w, 1 / sc, { K: 1, B: Inverse.Bof(1), all: true, alpha: 1, secAll: false }).leaves.filter((l) => l.cv > 0);
    return Math.min(Infinity, ...lv.map((l) => (l.z.re < 0 ? Math.abs(l.z.im) / (Math.hypot(l.dX.re, l.dX.im) + Math.hypot(l.dY.re, l.dY.im)) : Infinity)));
  });
  return { px: A.length / 4, shown, near, far, max, at: at.slice(0, 12), cutFpMax: cutFp.length ? Math.max(...cutFp) : null };
})()`);
for (const sc of SCENES) {
  await openSteps(PORT, sc.steps, { shapes: [sc.shape], srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: 2, bare: true }); 1`);
  await settled({ max: 180000, until: `!__cmwSteps().moving && __cmwSvX() === 0` });
  await ev(`(() => { if (!GLR.__capOrig) GLR.__capOrig = GLR.drawInverse; const o = GLR.__capOrig; GLR.drawInverse = function (st) { if (st && st.prep && !st.edge) window.__capSt = st; return o.apply(this, arguments); }; return 1; })()`);
  const frame = async (j, tag) => {
    await ev(`(GLR.setChainJ(${j}), 1)`);
    await hold(sc.x + 1e-3);
    const h = await hold(sc.x);
    return h.ok && (await grab(tag)) && (await ev('(__cmwSteps().glide || {}).path'));
  };
  try {
    const pj = await frame(true, 'J'), pd = await frame(false, 'D');
    const d = await diffOf('J', 'D');
    info[sc.name] = { path: [pj, pd], diff: d };
    ok(`${sc.name}: both frames held and drawn by the inverse pass`, pj === 'inverse' && pd === 'inverse', [pj, pd]);
    ok(`${sc.name}: a picture compared`, !!d && d.shown > 0.1 * d.px, d);
    if (sc.clean) ok(`${sc.name}: every pixel within ${NEAR} levels`, !!d && d.near === 0, d);
    else ok(`${sc.name}: every pixel past ${NEAR} levels has a covering leaf within a footprint of the root's cut (those past ${FAR} in info)`, !!d && d.near > 0 && d.cutFpMax <= 1, d);
    if (sc.seam) {
      await ev('(GLR.stSkipTest({ noDrop: true }), 1)');
      const qj = await frame(true, 'Jk'), qd = await frame(false, 'Dk'), m = await diffOf('Jk', 'Dk');
      info[`must-fail: ${sc.name}, the members past a side kept`] = { path: [qj, qd], diff: m };
      ok(`must-fail: ${sc.name}, the members past a copy's side kept (noDrop): a seam past ${NEAR} levels, each pixel with a covering leaf within a footprint of the root's cut`, !!m && m.near > 0 && m.cutFpMax <= 1, m);
    }
  } finally { await ev('(GLR.stSkipTest(null), GLR.setChainJ(true), 1)'); }
}
return { pass: fails.length === 0, fails, info };
