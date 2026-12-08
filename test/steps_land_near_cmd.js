// The Landscape's near plane leaves no depth tie between two nearly parallel sheets (#3094): exp then a Möbius map, the
// view's three shapes, the plane at scale 52, the thread parked at u = 0.1. There the carried surface's inner far ring lays
// two copies close over each other near the block's top, a lit one and a shaded one; with the near plane at dist / 50 the
// 24-bit depth buffer ties them, a dithered band along the line where they cross. In the window about that line (WIN,
// fractions of the pane), the frame is the frame drawn with the near plane at 0.3 dist (api._lw.nearF, landNear's test
// hook), whose depth steps are a third as deep as dist / 10's: at most NEAR_PX pixels more than 32/255 apart (measured 2;
// the copies' lit and shaded colours are 8 to 40 levels apart there, so most of a band's pixels lie under 32).
// The control: the frame drawn with the near plane at dist / 50 (nearF 0.02) is more than NEAR_PX apart, so the window
// sees the band (measured 20). Each frame is read held, and again as a glide in motion draws it (held_frames'
// asInMotion, the carried grids unrefined: measured 4 apart, control 12), and both rows hold for both. Control: the
// held frame draws refined cells of the carried grids (__cmwLandRf's grids), the moving one none.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-3 shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, wordsOff, UNHELD, asInMotion } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 120000, NEAR_PX = 8, U = 0.1, WIN = { x: [0.3, 0.42], y: [0.22, 0.35] };
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: 52 } });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
await wordsOff();
// the frame at u = U with the test hook lw, kept held and as in motion (asInMotion) as tag + ' held' and tag + '
// moving', with the refined cells of the carried grids it draws
const at = async (lw, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ x: ${U} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${U}) < 1e-9 && GLR.pendingLinks === 0 && ${UNHELD} && ${DRAWN}` });
  const cells = 'Object.values(__cmwLandRf().grids).reduce((n, g) => n + g.cells, 0)';
  return asInMotion(async (t) => ({ still: await grab(t), cells: await ev(cells) }), { land: true, tag, wait: DRAWN, max: WAIT });
};
const own = info.own = await at({}, 'own');
const deep = info.deep = await at({ nearF: 0.3 }, 'deep');
const old = info.old = await at({ nearF: 0.02 }, 'old');
const still = (r) => r.held.still && r.moving.still;
ok('the frame is still, held and as in motion', still(own), own);
ok('the frame with the near plane at 0.3 dist is still, held and as in motion', still(deep), deep);
ok('the frame with the near plane at dist / 50 is still, held and as in motion', still(old), old);
for (const [tag, r] of [['own', own], ['deep', deep], ['old', old]]) {
  ok(`${tag}: control: held, the carried grids are drawn refined; as in motion, unrefined`, r.held.cells > 0 && r.moving.cells === 0, r);
}
await ev('GLR._lw = {}; 1');
// the pixels in WIN of two kept frames more than 32/255 apart in some channel
const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], c = document.getElementById('canvasL'), W = c.width, H = c.height;
    if (!A || !B || A.length !== B.length) return null;
    const w = ${JSON.stringify(WIN)}, x0 = Math.round(w.x[0] * W), x1 = Math.round(w.x[1] * W), y0 = Math.round(w.y[0] * H), y1 = Math.round(w.y[1] * H);
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = 4 * (y * W + x); if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 32) n++; }
    return n; })()`);
for (const k of ['held', 'moving']) {
  const r = info[k] = { apart: await apart(`own ${k}`, `deep ${k}`), control: await apart(`old ${k}`, `deep ${k}`) };
  ok(`${k}: about the line where the two copies cross, the frame is the one drawn with the near plane at 0.3 dist (pixels apart)`, r.apart != null && r.apart <= NEAR_PX, r);
  ok(`${k}: control: the frame drawn with the near plane at dist / 50 is not (pixels apart)`, r.control != null && r.control > NEAR_PX, r);
}
return { pass: !fails.length, fails, info };
