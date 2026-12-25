// The steps view's carried Landscape past its box, zoomed in: a glide whose places repeat and whose heights do not
// draws its copies of the box with the inner far ring (#3001), its only far ring (#3038). The default page (z, exp,
// Möbius, its shapes, opacity 0.85) on the Landscape, Everywhere, 1440 x 900, the height ln |z| carried from z, the glide
// z → w₁ parked at u 0.5 and 0.999. There the glide map has the period P = 2πi/u and the height none, so each copy z +
// kP of the box is a sheet of its own over the same places. Zoomed in four times (srcView s 208) the box's half-width
// (1.8) is under the half-period, and the outer far ring's cells span up to a period across it: a glide's exponential
// turns each into a wedge about its asymptotic value u − 1/u (radial spikes), and the plane-edge test tears the longest
// (a shredded ring).
// Read from __cmwLandCarry's far rings and from held frames (held_frames' compare: each pixel's largest channel
// difference, 0..255, over the pane):
// - the inner ring reaches LAND_FAR_COPIES half-periods (2|P|), at more points a side than CARRY_FAR_N's (its rings as
//   close as at its usual reach, svLandCoverRing), and is the carry's only far ring: the stack of copies ends at its
//   reach, where an outer ring's cells, a tenth of a period across and more, would draw a fringe of shards along the
//   block's back edge (#3038);
// - at rest (refined) and not refined, the frame is the same frame drawn with each far ring at twice its own points a
//   side (GLR._lw.farX 2: 488 and 362 for the inner ring at u 0.5 and 0.999, past its cap) but for a mean of at most
//   MEAN_MAX: what the rings draw there is resolved, not a wedge as wide as their cells; and in at most FRINGE_MAX of
//   the pane's pixels (compare's frac), at rest, as at the scene's scale at u 0.1: no fringe of coarse copies whose
//   shards move with the ring's points;
// - the control: the same pair of frames with the rings by the box alone and drawn together (__cmwSteps({ farCover:
//   false })) are off by more than CONTROL_MIN at each place, so the measure sees the spikes;
// - at the scene's scale and zoomed out four times (srcView s 52 and 13) the rings already reach past the first copies,
//   and the frame is the control's, not a pixel apart (at u 0.5 and 0.999; at u 0.1 the control's outer ring draws its
//   fringe).
// openSteps (carry_kit) opens the steps view, ?view=steps. A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const XS = [0.5, 0.999];                       // the parked places: the glide z → w₁ at u 0.5 and 0.999
const FAR_N = [128, 96];                       // GLR.CARRY_FAR_N
const MEAN_MAX = 0.6;                          // the mean difference allowed against the denser rings (0..255)
const FRINGE_MAX = 0.001;                      // and the share of the pane's pixels (0, 0.0001 and 0.0003 at x4 u 0.5, 0.999 and x1 u 0.1; with an outer ring past the inner one, its fringe: 0.0025, 0.0029 and 0.0016)
const FRINGE_X1 = 0.1;                         // the scene's scale's place for that row (the glide's period there is long, 2 pi / u)
const CONTROL_MIN = 1.5;                       // the control's mean difference at least
const WAIT = 120000;                           // ms
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
const open = async (f) => {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: 52 * f } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
};
// the frame parked at x with the far rings' switches (cover: svLandFar's; lw: GLR._lw), kept as tag -> its far rings
const ST = `(() => { const r = window.__cmwLandRf ? __cmwLandRf() : null, c = __cmwLandCarry(), g = __cmwPaneStatus('L'), q = __cmwLandPoleState(); return { t: Date.now(), rf: r && { passes: r.passes, pending: r.pending, grids: r.grids }, far: c && c.far ? c.far.map((p) => [...p]) : null, polar: c && c.polar ? c.polar.map((p) => [...p].map((v) => +(+v).toFixed(4))) : null, copies: c && c.copies, sheets: c && c.sheets, refined: c && c.refined, jump: c && c.jump, step: c && c.step, cells: c && c.cells, patchN: c && c.patchN, seamFar: c && c.seamFar, cull: c && c.cull, st: g, poles: { pending: q.pending, pool: q.pool.length }, idle: __cmwSvIdle(), stage: __cmwSteps().stage, glide: __cmwSteps().glide, layerN: __cmwSteps().layerN, resolved: __cmwSteps().resolved }; })()`;
const at = async (x, cover, lw, tag) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ farCover: ${cover}, x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && GLR.pendingLinks === 0 && ${UNHELD} && ${DRAWN}` });
  await grab(tag);
  (globalThis.__dbg || (globalThis.__dbg = [])).push({ x, cover, tag, s: await ev(ST) });
  return ev('(() => { const c = __cmwLandCarry(); return c ? c.far.map((p) => ({ ring: [...p] })) : null; })()');
};
const mean = async (a, b) => { const d = await compare(a, b); return d ? +d.mean.toFixed(3) : null; };
const frac = async (a, b) => { const d = await compare(a, b); return d ? d.frac : null; };

// ---- zoomed in four times ----
await open(4);
for (const x of XS) {
  const u = x, P = (2 * Math.PI) / u;
  for (const [name, lw] of [['rest', {}], ['norf', { noCarryRf: true }]]) {
    const far = await at(x, true, lw, 'a');
    await at(x, true, Object.assign({ farX: 2 }, lw), 'b');
    await at(x, false, lw, 'c');
    await at(x, false, Object.assign({ farX: 2 }, lw), 'd');
    const m = { now: await mean('a', 'b'), control: await mean('c', 'd') };
    info[`x4 u ${u} ${name}`] = Object.assign({ inner: far && far[0] }, m);
    if (name === 'rest') {
      ok(`x4 u ${u}: the inner ring reaches 2|P| (${(2 * P).toFixed(2)}), at more than ${FAR_N[0]} points a side, and is the only far ring`, !!far && far.length === 1 && far[0].ring[3] >= 2 * P && far[0].ring[4] > FAR_N[0], far);
      const fr = await frac('a', 'b');
      info[`x4 u ${u} rest`].frac = fr;
      ok(`x4 u ${u}: the frame is the frame with each far ring at twice its points but in at most ${FRINGE_MAX} of the pixels (no fringe of coarse copies)`, fr !== null && fr <= FRINGE_MAX, fr);
    }
    ok(`x4 u ${u} ${name}: the frame is the frame with each far ring at twice its points but for a mean of ${MEAN_MAX}`, m.now !== null && m.now <= MEAN_MAX, m);
    ok(`x4 u ${u} ${name}: the control (rings by the box alone) is off by more than ${CONTROL_MIN}`, m.control !== null && m.control > CONTROL_MIN, m);
  }
}
// ---- the scene's scale and zoomed out four times: unchanged ----
for (const [tag, f] of [['x1', 1], ['x1/4', 0.25]]) {
  await open(f);
  for (const x of XS) {
    await at(x, true, {}, 'a');
    await at(x, false, {}, 'c');
    const d = await compare('a', 'c');
    info[`${tag} u ${x}`] = d && { frac: d.frac, max: d.max, mean: d.mean };
    ok(`${tag} u ${x}: the frame is the control's, not a pixel apart`, !!d && d.max === 0, d);
    info[`${tag} u ${x} dbg`] = globalThis.__dbg.slice(-2);
    if (!d || d.max !== 0) {
      const OUT = '/tmp/claude-0/s/156688104432/scratchpad/4089/png';
      fs.mkdirSync(OUT, { recursive: true });
      const stamp = Date.now() + '-' + tag.replace('/', '_') + '-' + x;
      info[`${tag} u ${x} after`] = await ev(ST);
      for (const k of ['a', 'c']) {
        const b64 = await ev(`(() => { const P = __heldPx[${JSON.stringify(k)}], c = document.getElementById('canvasL'), cv = document.createElement('canvas'); cv.width = c.width; cv.height = c.height; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(P), c.width, c.height), 0, 0); return cv.toDataURL('image/png').split(',')[1]; })()`, 120000);
        fs.writeFileSync(`${OUT}/${stamp}-${k}.png`, Buffer.from(b64, 'base64'));
      }
      await grab('n'); const dn = await compare('a', 'n'), dc = await compare('c', 'n');
      info[`${tag} u ${x} regrab`] = { aVsNow: dn && { apart: dn.apart, max: dn.max }, cVsNow: dc && { apart: dc.apart, max: dc.max } };
      fs.writeFileSync(`${OUT}/${stamp}-state.json`, JSON.stringify({ log: globalThis.__dbg.slice(-2), d, after: info[`${tag} u ${x} after`], regrab: info[`${tag} u ${x} regrab`] }, null, 1));
    }
  }
  if (f === 1) {
    await at(FRINGE_X1, true, {}, 'a');
    await at(FRINGE_X1, true, { farX: 2 }, 'b');
    const fr = await frac('a', 'b');
    info[`x1 u ${FRINGE_X1}`] = { frac: fr };
    ok(`x1 u ${FRINGE_X1}: the frame is the frame with each far ring at twice its points but in at most ${FRINGE_MAX} of the pixels (no fringe of coarse copies)`, fr !== null && fr <= FRINGE_MAX, fr);
  }
}
await ev(`GLR._lw = {}; __cmwSteps({ farCover: true }); 1`);
return { pass: fails.length === 0, fails, info };
