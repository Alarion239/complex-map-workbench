// #3711's crescents (#3897's row on them; the consultant's decision on #3695, 7872093872): on #3423's scene (Γ(z)^6,
// srcView cx -1 s 22.5, 1200 x 800, Everywhere, colour from w₁, the paths off), the glide's exact frames held at
// u = U0, U0 + DU, ..., U1. Where a near-mirror preimage's key crosses the front's as u moves, the front's sheet
// switches: a pixel whose colour at one u is more than CH from the colours at the u either side of it, which agree
// within CH / 2, shows the other sheet for one step of u alone (a crescent's pixel, A -> B -> A). The row: at each
// inner u, at most CRESCENT_MAX such pixels (#3897's bar 5: the near-tie blend's crescents gone). The hard switch,
// __cmwSteps({ keyRamp: false }), is read beside it (info), its crescents counted the same way.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const U0 = 0.1175, U1 = 0.125, DU = 0.0025, CH = 24, CRESCENT_MAX = 0;   // -, -, -, levels, px
const V0 = { cx: -1, cy: 0, s: 22.5 };
const PNG = process.mainModule.require(path.join(DIR, 'png.js')), decode = (dataUrl) => PNG(Buffer.from(dataUrl.split(',')[1], 'base64'));
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${x}) < 1e-9; })()` });
  await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
  return decode(await ev("document.getElementById('canvasL').toDataURL('image/png')"));
};
const apart = (f, g, k) => Math.max(Math.abs(f.data[k] - g.data[k]), Math.abs(f.data[k + 1] - g.data[k + 1]), Math.abs(f.data[k + 2] - g.data[k + 2]));
// (the pixels of frame b that leave the colour a and c agree on, by more than CH, a and c within CH / 2)
const crescent = (a, b, c) => {
  let n = 0;
  for (let k = 0; k < b.w * b.h * b.ch; k += b.ch) if (apart(a, c, k) <= CH / 2 && apart(a, b, k) > CH && apart(c, b, k) > CH) n++;
  return n;
};
try {
  await view(1200, 800, false, false);
  await loadView('steps', 'svcr' + Date.now(), { v3: true, v4: true, v5: true, v6: true, shapes: [], nextId: 50, focus: 0, srcView: V0,
    steps: [{ type: 'custom', params: { expr: '\\Gamma(z)^{6}' }, on: true }], sv: { at: 0, T: 1 } });
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  await ev("__cmwSet('paths', false), __cmwSet('alpha', 1), __cmwSteps({ scope: 'all', surf: 'plane' }), 1");
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  const us = [];
  for (let i = 0; U0 + i * DU <= U1 + 1e-9; i++) us.push(+(U0 + i * DU).toFixed(5));
  const run = async (ramp) => {
    await ev(`__cmwSteps({ keyRamp: ${ramp} }), 1`);
    const F = [];
    for (const u of us) F.push(await hold(u));
    return { hook: await ev('__cmwSteps().keyRamp'), path: await ev('(__cmwSteps().glide || {}).path || null'), n: us.slice(1, -1).map((u, i) => [u, crescent(F[i], F[i + 1], F[i + 2])]) };
  };
  const A = await run(true), B = await run(false);
  info.ramp = A; info.switch = B;
  ok(`Γ(z)^6's glide, u ${U0} to ${U1} by ${DU}: at each inner u at most ${CRESCENT_MAX} pixels show another sheet for that step of u alone (A -> B -> A by more than ${CH} levels)`,
    A.n.every(([, n]) => n <= CRESCENT_MAX), { ramp: A, switch: B });
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}
return { pass: fails.length === 0, fails, info };
