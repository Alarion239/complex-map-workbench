// The steps view's linking stand-in leaves no paper in the pane (#3498): [z^5 + z, then Cayley], a still map with no
// inverse plan, at rest on its last plane with the chain's programs held linking (GLR.holdLinks), All at once, Phase,
// bare, at scale 90 and 360. While they link the frame at rest draws the SphereMeshes' stand-in: first the coarse mesh
// ('|link|', SM_LINK_WORK), then the finer one ('|link+|') once it is meshed. Rows, at each scale:
// - the coarse stand-in is drawn, and no pixel of it farther than TIP_R px from the image of z = infinity (w = 1, the
//   map's own point, from the mesh's view) is paper: its far cells past SM_LINK_DEV fill what is bare (cfg.fillPending);
// - the finer stand-in replaces it, fills nothing, and leaves no paper outside TIP_R either.
// info: the paper inside TIP_R, the leaves each mesh filled, the frame time of each.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const TIP_R = 40;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
await view(1200, 800, false, false);

// (each animation frame at rest on the last plane: the first whose stand-in is the coarse meshes alone, and the first
// whose stand-in is the finer ones alone, each with its paper outside and inside TIP_R and the leaves its meshes filled)
const SAMPLE = `(() => { const B = window.__bare = { t0: performance.now(), coarse: null, fine: null };
  const PAPER = [252, 253, 253];
  const read = (es) => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data, v = es[0].view;
    const tx = W / 2 + (1 - v.cx) * v.s, ty = H / 2 + v.cy * v.s;
    let out = 0, tip = 0;
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - PAPER[0]) <= 3 && Math.abs(d[i + 1] - PAPER[1]) <= 3 && Math.abs(d[i + 2] - PAPER[2]) <= 3) { const p = i / 4, x = p % W, y = (p - x) / W; if (Math.hypot(x + 0.5 - tx, y + 0.5 - ty) <= ${TIP_R}) tip++; else out++; }
    return { t: +(performance.now() - B.t0).toFixed(1), out, tip, tipAt: [+tx.toFixed(1), +ty.toFixed(1)], filled: es.map((e) => e.filled || 0), n: es.map((e) => e.n) }; };
  const tick = () => { const q = __cmwSteps();
    if (!q.moving && q.carryPre > 0) {
      const es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot)), coarse = es.filter((e) => e.key.includes('|link|')), fine = es.filter((e) => e.key.includes('|link+|'));
      if (!B.coarse && coarse.length >= 2 && !fine.length) B.coarse = read(coarse);
      if (B.coarse && !B.fine && fine.length >= 2 && !coarse.length) B.fine = read(fine);
    }
    if (!B.fine && performance.now() - B.t0 < 180000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;

for (const [name, s] of [['scale 90', 90], ['scale 360', 360]]) {
  await loadView('steps', 'standinbare' + Date.now(), { alpha: 1, shapes: [], steps: [P5, CAYLEY], srcView: { cx: 0, cy: 0, s }, homAll: true }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
  await ev('(GLR.holdLinks(true), 1)');
  await ev(SAMPLE);
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  await settled({ max: 200000, until: '!!window.__bare.fine || performance.now() - window.__bare.t0 > 180000', only: true });
  const B = info[name] = await ev('({ coarse: window.__bare.coarse, fine: window.__bare.fine })');
  ok(`${name}: the coarse stand-in is drawn while the links are held, and none of it farther than ${TIP_R} px from the image of z = infinity is paper`, !!B.coarse && B.coarse.out === 0, B);
  ok(`${name}: the finer stand-in replaces it, fills nothing, and none of it farther than ${TIP_R} px from that point is paper`, !!B.fine && B.fine.out === 0 && B.fine.filled.every((f) => f === 0), B);
  await ev('(GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: drawn });
}
return { pass: fails.length === 0, fails, info };
