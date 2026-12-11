// held_frames.js's judge with a region of a later plane, Inside regions (#3447): √z then exp, colour on the image (T 2),
// a disc on plane 2 (the right pane's) pulled back to z, strokes hidden and bare, paths off, srcView s 60. Late in exp's
// glide a pixel's front point lies far from the window, past plane z's parked frame. The judge's reference reads the
// regions' levels at such a point's image on each region's own plane (a disc of plane 2 at exp(√z), not at z): out of
// every region the point is paper, and judged; in one it is unknown, since the frame cannot show its colour there. The
// parked frame is WIDE times wider than the glide's view (its window holds the reference's Newton seeds, so the far
// points are found), and √'s branch point is a mark (window.__giMarks: a point next to it, where the region's preimage
// pinches, is left out as by a colour line).
// - exactness: the frame held at each x of HELD_X is the inverse pass's, and its carried colour is the exact picture
//   (judge passes);
// - controls, each with at least JUDGE_MIN_N pixels compared, fail the judge: the frame with its coloured pixels' red
//   and blue swapped (a region coloured wrongly where the reference reads it), with them painted the paper (the region
//   missing), and at SHIFT_X the frame drawn with the disc's centre moved by SHIFT (the region pulled back off its
//   place: wrong along its edge, where most front points lie past the parked frame's canvas and out of the disc).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, judge, JUDGE_MIN_N } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const HELD_X = [1.5, 1.75], WIDE = 16, SCALE = 60, STEP = 6;
const S = (type, params = {}) => ({ type, params, on: true });
const STEPS = [S('root', { n: 2, cut: 180, k: 0 }), S('exp')];
const SHAPES = [{ id: 'w1', kind: 'disc', c: [1, 0.5], r: 1.2, stage: 2 }];
const SHIFT = 0.2, SHIFT_X = 1.75, SHIFTED = [Object.assign({}, SHAPES[0], { c: [SHAPES[0].c[0] + SHIFT, SHAPES[0].c[1]] })];
await view(1200, 800, false, false);
await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 1, srcView: { cx: 0, cy: 0, s: SCALE } });
const go0 = "__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, T: 2, bare: true })";
need(await ev(`(__cmwSet('paths', false), __cmwHideStrokes(true), ${go0}, 1)`), 'the steps view');
await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${SCALE / WIDE} }), 1)`), 'the wide view');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
ok('plane z\'s parked frame settles', await grab('R0'), null);
need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${SCALE} }), window.__giMarks = [{ re: 0, im: 0 }], 1)`), 'the view');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
// (the kept frame tag with its coloured pixels changed, how 'swap' (red and blue) or 'paper', kept as out with tag's
// record) -> the pixels changed
const mutant = (tag, out, how) => ev(`(() => {
  const P = window.__heldPx[${JSON.stringify(tag)}], sh = (__cmwShapes().shapes || [])[0];
  const ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
  if (!P) return 0;
  const Q = P.slice();
  let n = 0;
  for (let i = 0; i < Q.length; i += 4) {
    if (Math.max(Math.abs(Q[i] - paper[0]), Math.abs(Q[i + 1] - paper[1]), Math.abs(Q[i + 2] - paper[2])) <= 12) continue;
    n++;
    if (${JSON.stringify(how)} === 'swap') { const t = Q[i]; Q[i] = Q[i + 2]; Q[i + 2] = t; }
    else { Q[i] = paper[0]; Q[i + 1] = paper[1]; Q[i + 2] = paper[2]; }
  }
  window.__heldPx[${JSON.stringify(out)}] = Q; window.__heldAt[${JSON.stringify(out)}] = window.__heldAt[${JSON.stringify(tag)}];
  return n;
})()`);
for (const x of HELD_X) {
  const at = `√z then exp with a region of plane 2, x ${x}`, r = info[at] = {};
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
  await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  const held = await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
  ok(`${at}: held and drawn`, held.ok, null);
  ok(`${at}: the frame is still`, await grab('M' + x), null);
  r.rec = await ev('(() => { const g = __cmwSteps().glide; return g && { b: g.b, u: g.u, path: g.path }; })()');
  ok(`${at}: the frame is the inverse pass's`, !!r.rec && r.rec.b === 2 && r.rec.path === 'inverse', r.rec);
  r.judge = await judge('R0', 'M' + x, { step: STEP });
  ok(`${at}: the colour is the exact picture's (judge passes)`, r.judge.pass, r.judge);
  for (const how of ['swap', 'paper']) {
    const changed = await mutant('M' + x, 'X' + how + x, how);
    const j = r[how] = Object.assign({ changed }, await judge('R0', 'X' + how + x, { step: STEP }));
    const what = how === 'swap' ? 'swapped' : 'painted the paper';
    ok(`${at}: control: the frame with its region's colour ${what} fails the judge, over ${JUDGE_MIN_N} pixels compared`,
      !j.pass && j.n >= JUDGE_MIN_N, j);
  }
  // (the region pulled back off its place, at SHIFT_X: the frame drawn with the disc's centre moved by SHIFT, judged
  // against the scene's own disc; its error lies along the region's edge, most of it at front points past P's canvas
  // and out of the disc, which the judge reads as the paper)
  if (x !== SHIFT_X) continue;
  need(await ev(`(__cmwSet('shapes', ${JSON.stringify(SHIFTED)}), 1)`), 'the shifted disc');
  await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
  ok(`${at}: the shifted disc's frame is still`, await grab('S' + x), null);
  need(await ev(`(__cmwSet('shapes', ${JSON.stringify(SHAPES)}), 1)`), 'the disc');
  await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
  const js = r.shift = await judge('R0', 'S' + x, { step: STEP });
  ok(`${at}: control: the frame with the disc pulled back from c + ${SHIFT} fails the judge, over ${JUDGE_MIN_N} pixels compared`,
    !js.pass && js.n >= JUDGE_MIN_N, js);
}
const isErr = (x) => x.t === 'EXC' || x.t === 'error' || x.t === 'log-error';
const exc = (await logs()).filter((x) => isErr(x) && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
