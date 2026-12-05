// Local probe (not committed), #2963 lever A: the carried box drawn with shared vertices (api._lw.idx, with the
// collapse of points whose triangles are all left out) against the arrays draw: the default page, Landscape, parked at
// u 0.5, 1.3 and 0.999, at x1/4, x1 and x4, refined at rest and unrefined (noCarryRf)
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 180000;
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const at = async (x, lw, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && GLR.pendingLinks === 0 && ${UNHELD} && ${DRAWN}` });
  return grab(tag);
};
const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
    if (!A || !B || A.length !== B.length) return null;
    let any = 0, big = 0, max = 0; for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d > 0) any++; if (d > 32) big++; if (d > max) max = d; }
    return [any, big, max]; })()`);
for (const s of [52, 208, 13]) {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
  for (const x of [0.5, 1.3, 0.999]) for (const rf of [false, true]) {
    const base = rf ? { noCarryRf: true } : {};
    const k = `s${s} x${x} ${rf ? 'unrefined' : 'refined'}`;
    ok(`${k}: still (arrays)`, await at(x, base, 'a'), null);
    ok(`${k}: still (idx, collapse)`, await at(x, Object.assign({ idx: true }, base), 'b'), null);
    info[k] = await apart('a', 'b');
  }
}
await ev('GLR._lw = {}; 1');
return { pass: false, fails, info };
