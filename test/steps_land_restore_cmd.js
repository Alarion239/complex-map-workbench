// The Landscape's carried grids after a WebGL context loss and restore (#3468): the restore handler forgets the
// carried grids (landC, landPP, landCopies: 05-frames-2d-draws.js), so the next carried frame makes their textures
// again instead of drawing into the lost context's. √ then log, the view at s SCALE, the Landscape, Everywhere, Im
// heights, coloured by plane 2, the step glide into plane 2 held at x = 1 + U with the carried refinement off
// (GLR._lw.noCarryRf), the pane's words off:
// - control: the frame has the other sheets' copies (__cmwLandCarry().copies), and the glide held twice, with the rest
//   frame between, gives frames at most NOISE_SHARE of whose pixels are apart (their noise);
// - after the rest frame, the context lost and restored (WEBGL_lose_context) and the steps view ready again, the same
//   glide held: its frame at most NOISE_SHARE apart from the first and none of its pixels more than DIFF_TOL from it;
// - the glide held with the carried refinement on, its refined frame once still: after the restore the same as before
//   the loss (at most NOISE_SHARE apart, none over DIFF_TOL), so the carried grids refine again (#3467 moved this here).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 75;                     // px per unit: √ then log's window (steps_land_copy_depth's)
const U = 0.25;                       // the glide's place held: the copies drawn at alpha 1/2
const NOISE_SHARE = 0.002;            // the share of pixels two holds of one glide may differ in
const DIFF_TOL = 32;                  // and the most any of them may be apart (0..255 a channel)
const READY_MS = 120000;
const step = (type, params) => ({ type, params: params || {}, on: true });
const STEPS = [step('root', { n: 2, cut: 180 }), step('log', { cut: 180, k: 0 })];
await view(1440, 900, false, false);
await loadView('steps', 'landrestore' + Date.now(), { shapes: [], steps: STEPS, srcView: { cx: 0, cy: 0, s: SCALE } });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await wordsOff();
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 2, now: true }); 1`);
await settled({ max: 60000 });
await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
await ev(`__cmwSteps({ go: 2, now: true }); 1`);
await settled({ max: 60000 });
const carried = async () => JSON.parse(await ev('JSON.stringify((({ u, copies }) => ({ u, copies }))(__cmwLandCarry() || {}))'));
// the glide held at 1 + U, its frame kept as tag; then back to the rest frame on plane 2
const hold = async (tag, lw = { noCarryRf: true }) => {
  await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ x: ${1 + U} }); 1`);
  await settled({ max: READY_MS });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  const c = await carried();
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: READY_MS });
  return c;
};
// two kept frames: the pixels apart at all (n), their share and the most apart (max)
const diff = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return null;
  let n = 0, max = 0;
  for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (d) n++; if (d > max) max = d; }
  return { n, share: n / (A.length / 4), max }; })()`);
info.first = await hold('first');
info.refined = await hold('refined', {});
info.again = await hold('again');
info.noise = await diff('first', 'again');
ok('control: the glide frame has the other sheets\' copies', info.first.copies > 0, info.first);
ok(`control: two holds of the glide at most ${NOISE_SHARE} apart`, !!info.noise && info.noise.share <= NOISE_SHARE, info.noise);
// the context lost and restored at the rest frame
await ev('(window.__lrLose = GLR.gl.getExtension("WEBGL_lose_context"), __lrLose.loseContext(), 1)');
await settled({ max: 10000, only: true, until: '!GLR.ok' });
await ev('(__lrLose.restoreContext(), 1)');
await settled({ max: READY_MS, only: true, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
await settled({ max: READY_MS });
info.restored = await hold('restored');
info.after = await diff('first', 'restored');
info.refinedAgain = await hold('refinedAgain', {});
info.afterRefined = await diff('refined', 'refinedAgain');
ok('after the restore: the glide frame has the other sheets\' copies', info.restored.copies > 0, info.restored);
ok(`after the restore: the glide frame is the one before it (at most ${NOISE_SHARE} apart, none over ${DIFF_TOL})`, !!info.after && info.after.share <= NOISE_SHARE && info.after.max <= DIFF_TOL, info.after);
ok(`after the restore: the refined glide frame is the one before it (at most ${NOISE_SHARE} apart, none over ${DIFF_TOL})`, !!info.afterRefined && info.afterRefined.share <= NOISE_SHARE && info.afterRefined.max <= DIFF_TOL, info.afterRefined);
return { pass: !fails.length, fails, info };
