// #3475 option 2 probe (local, not a suite): the carried meshes' template L 1 while moving against L 2.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const OUT = process.env.LMOVE_OUT || '/tmp';
const S = (type, params = {}) => ({ type, params, on: true });
const ZETA = [S('add', { c: '0.3' }), S('recip'), S('exp'), S('zeta')];
const CASES = [
  { tag: 'gamma', steps: [S('gamma')], cx: -0.5, xs: [0.25, 0.5, 0.75], end: [0.97, 1] },
  { tag: 'zeta', steps: ZETA, cx: 0, xs: [3.25, 3.5, 3.75], end: [3.97, 4] },
  { tag: 'gpow6', steps: [S('gamma'), S('pown', { n: 6 })], cx: -0.5, xs: [0.5, 1.25, 1.5, 1.75], end: [1.97, 2] },
].filter((c) => !process.env.LMOVE_ONLY || c.tag === process.env.LMOVE_ONLY);
const SCALES = [60, 15];
const redraw = async () => { await ev('(__cmwSteps({ x: __cmwSvX() }), 1)'); await settled({ max: 60000, until: '!GLR.pendingLinks' }); };
const png = async (name) => {
  const d = await ev(`document.querySelector('#canvasL') ? document.querySelector('#canvasL').toDataURL('image/png') : null`);
  if (d) fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(d.split(',')[1], 'base64'));
};
const cmp = async (a, b) => { const r = await compare(a, b); return r && { frac: +(r.frac * 100).toFixed(3), max: r.max, mean: +(r.mean || 0).toFixed(2) }; };
await view(1200, 800, false, false);
for (const c of CASES) for (const s of SCALES) {
  const K = `${c.tag} s${s}`, rec = info[K] = {};
  await openSteps(PORT, c.steps, { shapes: [], alpha: 1, srcView: { cx: c.cx, cy: 0, s } });
  need(await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)"), 'open');
  await settled({ max: 120000, until: '!__cmwSteps().moving' });
  for (const x of [...c.xs, c.end[0]]) {
    const r = rec['x' + x] = {};
    await ev('window.__svCarryLMove = 1, 1');
    r.held = (await hold(x)).ok;
    await redraw();
    r.g1 = await grab('M1');
    await ev('window.__svCarryLMove = 2, 1');
    await redraw();
    r.g2 = await grab('M2');
    r.look = await cmp('M1', 'M2');
    if (s === 60 && x === c.xs[1]) { await png(`${c.tag}-s${s}-x${x}-L2moving`); await ev('window.__svCarryLMove = 1, 1'); await redraw(); await png(`${c.tag}-s${s}-x${x}-L1moving`); }
    await ev('window.__svCarryLMove = 1, 1');
    await ev('window.__svScrubUp(), 1');
    await settled({ max: 60000, until: '!__cmwSteps().moving || __cmwSvFixed()' });
    r.gp = await grab('P');
    r.letgo1 = await cmp('M1', 'P');
    r.letgo2 = await cmp('M2', 'P');
    if (s === 60 && x === c.xs[1]) await png(`${c.tag}-s${s}-x${x}-parked`);
    if (x === c.end[0]) {
      need(await ev(`(__cmwSteps({ go: ${c.end[1]}, now: true }), 1)`), 'rest');
      await settled({ max: 60000, until: '!__cmwSteps().moving' });
      r.gr = await grab('R');
      r.end1 = await cmp('M1', 'R');
      r.end2 = await cmp('M2', 'R');
      need(await ev("(__cmwSteps({ go: 0, now: true }), 1)"), 'back');
      await settled({ max: 60000, until: '!__cmwSteps().moving' });
    }
  }
}
await ev('window.__svCarryLMove = 0, 1');
return { pass: fails.length === 0, fails, info };
