// The Landscape glide's copies of the other sheets past the block, culled (#3303; 06-carry-cull.js): near arrival,
// zoomed in, most copies lie wholly above or below the block, and a piece of a copy (its box's grid, a patch, a seam's band)
// none of whose finite places is inside one side draws nothing, so the cull leaves it out. Square root then logarithm, the
// Landscape, Im heights, the pane's words off, held near arrival in SCENES: All at once over the span (copies of both
// steps' combos), and the logarithm's step glide (its seams too), each at SCALES:
// - flag and CPU: every piece's flag (GLR.landCull, read back) is the one-side test recomputed in float64 from its places
//   read back (tex1);
// - count: in 'read' mode the pieces drawn are exactly the pieces that recompute finds reaching the block, and at the zoomed
//   scale at least CULLED_MIN of them are culled;
// - parity: the frame with the cull in 'flag' and in 'read' mode is the frame with it off (GLR._lw.cull), pixel for pixel,
//   and so is a still frame, once its principal grids are refined (render3D.carried.rf: waited for); the control:
//   two frames with the cull off are the same, so the rows can pass only by the frames agreeing;
// - boundary (after the restore below): a piece built for the test (GLR.landCullProbe, 2 x 2 places over the block [-1, 1]², half extents 1) with one
//   place exactly on the +x side and the others past it is not culled (pastBlock keeps a triangle with a corner there), nor
//   with that place at 1 + 2^-23, which blockAt's float32 arithmetic puts back on the side (the draw keeps it the same way);
//   with it at 1 + 2^-22, the first place blockAt puts past the side, or with no finite place, it is culled;
// - after a context loss and restore (WEBGL_lose_context, as steps_land_restore), the step glide at the zoomed scale drawn
//   with the cull before the loss: the cull's passes run again (the restore handler forgets their textures, cullLost):
//   a piece built for the test answers (GLR.landCullProbe; none answers while the cull holds the lost context's textures),
//   the boundary rows above run after the restore, and the glide held again has the frame with the cull the frame without
//   it, pixel for pixel, and every piece's flag the one-side test recomputed from its places (the restore handler makes the
//   carried grids again too, so the places are this context's);
// - 'read' mode across the restore: while the cull's two programs still link after it (a parallel compile whose
//   completion reads false for them alone, held: KHR_parallel_shader_compile handed to the restore, as test/lib/late_links.js
//   hands it at load), the frame is drawn, not held for them: in 'read' mode its copies are drawn with no piece tested or
//   culled (its cull record, cullFrame's) and it is the frame without the cull, pixel for pixel; once they link, it culls
//   again: the pieces drawn are those that reach the block, at least CULLED_MIN of them culled.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), LOG = step('log', { cut: 180, k: 0 });
const SCALES = [75, 300], ZOOMED = 300, CULLED_MIN = 10;
const SCENES = [['All at once, u 0.8', "__cmwSteps({ order: 'all', span: [0, 2], glideSheets: 0, x: 1.6 })"], ['the step glide, u 0.95', "__cmwSteps({ span: null, order: 'step', glideSheets: 0, x: 1.95 })"]];
await view(1440, 900, false, false);
await loadView('steps', 'copycull' + Date.now(), { shapes: [], steps: [ROOT, LOG], sheets: false, srcView: { cx: 0, cy: 0, s: SCALES[0] } });
await settled({ max: 30000, until: READY });
await wordsOff();
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
await settled({ max: 60000 });
await ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), 1`);
await settled({ max: 60000 });
// the held frame drawn again with the cull in mode m, its pixels kept as tag; the frame's cull record
const drawn = (m, tag) => ev(`(() => {
  GLR._lw = Object.assign(GLR._lw || {}, { cull: '${m}' });
  __cmwTime(1);
  const c = document.getElementById('canvasL'), g = window.__cullPx || (window.__cullPx = {});
  g[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const lc = __cmwLandCarry() || {};
  return { cull: lc.cull || null, copies: lc.copies, rf: lc.rf ? Object.keys(lc.rf) : null };
})()`);
const differ = (a, b) => ev(`(() => { const g = window.__cullPx, A = g[${JSON.stringify(a)}], B = g[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return -1; let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return n; })()`);
// (the held frame drawn with the cull off until two frames in a row are the same, at most STILL_TRIES: a frame just held
// may still change, a copy's fade or the refinement landing, and the rows compare frames, not a frame in motion)
const STILL_TRIES = 12;
const still = async () => {
  for (let n = 0; n < STILL_TRIES; n++) { await drawn('off', 'a'); await drawn('off', 'b'); if ((await differ('a', 'b')) === 0) return n + 1; }
  return 0;
};
const culls = () => ev('(() => { const c = GLR.landCull && GLR.landCull(); return c && c.pieces.map((p) => ({ past: p.past, cpu: p.cpu, culled: p.culled })); })()');
for (const s of SCALES) {
  await ev(`__cmwSteps({ span: null }); __cmwSet('srcView', { cx: 0, cy: 0, s: ${s} }); __cmwSteps({ span: null, go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  for (const [name, hold] of SCENES) {
    const at = `${name}, s ${s}`, r = info[at] = {};
    await ev(`${hold}; 1`);
    await settled({ max: 120000 });
    ok(`${at}: the held frame is still`, (r.still0 = await still()) > 0, r.still0);
    r.off = await drawn('off', 'off');
    r.flag = await drawn('flag', 'flag');
    const pf = r.flagPieces = await culls();
    ok(`${at}: every piece's flag is the one-side test recomputed from its places`, !!pf && pf.length > 0 && pf.every((p) => p.past === p.cpu), pf);
    r.read = await drawn('read', 'read');
    const pr = r.readPieces = await culls();
    ok(`${at}, 'read' mode: the pieces drawn are those that reach the block`, !!pr && pr.length > 0 && pr.every((p) => p.culled === p.cpu), pr);
    if (s === ZOOMED) ok(`${at}: at least ${CULLED_MIN} pieces culled`, !!pr && pr.filter((p) => p.culled).length >= CULLED_MIN, pr && pr.filter((p) => p.culled).length);
    r.off2 = await drawn('off', 'off2');
    r.same = { flag: await differ('off', 'flag'), read: await differ('off', 'read'), control: await differ('off', 'off2') };
    ok(`${at}: the control: two frames with the cull off are the same`, r.same.control === 0, r.same);
    ok(`${at}: with the cull, 'flag' and 'read', the frame is the frame without it, pixel for pixel`, r.same.flag === 0 && r.same.read === 0, r.same);
    // (a still frame: the principal grids refined, which no copy is)
    await ev("GLR._lw = Object.assign(GLR._lw || {}, { cull: 'off' }); 1");
    await settled({ max: 60000, until: '(() => { const c = __cmwLandCarry(); return !!c && !!c.rf && Object.keys(c.rf).length > 0; })()' });
    ok(`${at}, a still frame: still`, (r.still1 = await still()) > 0, r.still1);
    r.stillOff = await drawn('off', 'stillOff');
    r.stillFlag = await drawn('flag', 'stillFlag');
    r.still = await differ('stillOff', 'stillFlag');
    ok(`${at}, a still frame: refined (its principal grids)`, !!r.stillOff.rf && r.stillOff.rf.length > 0, r.stillOff);
    ok(`${at}, a still frame: with the cull it is the frame without it, pixel for pixel`, r.still === 0, r.still);
    await ev('delete window.__cullPx; GLR._lw = {}; 1');
  }
}
// ---- a context loss and restore ----
{
  const at = 'after a context restore', r = info.restore = {};
  const [, hold] = SCENES[1];
  await ev(`__cmwSteps({ span: null }); __cmwSet('srcView', { cx: 0, cy: 0, s: ${ZOOMED} }); __cmwSteps({ span: null, go: 0, now: true }); ${hold}; 1`);
  await settled({ max: 120000 });
  r.before = await drawn('flag', 'before');
  await ev('(window.__ccLose = GLR.gl.getExtension("WEBGL_lose_context"), __ccLose.loseContext(), 1)');
  await settled({ max: 10000, only: true, until: '!GLR.ok' });
  // (the restore reads KHR_parallel_shader_compile again: one whose completion reads false for the cull's two programs,
  // known by their fragment stage's output oCull, while window.__ccHold is set, and true for every other)
  await ev(`(() => { const P = WebGL2RenderingContext.prototype, C = 0x91B1, ge = P.getExtension, gp = P.getProgramParameter;
    const ext = { COMPLETION_STATUS_KHR: C, maxShaderCompilerThreadsKHR() {} };
    window.__ccHold = true;
    P.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? ext : ge.call(this, n); };
    P.getProgramParameter = function (p, k) {
      if (k !== C) return gp.call(this, p, k);
      return !window.__ccHold || !(this.getAttachedShaders(p) || []).some((sh) => (this.getShaderSource(sh) || '').includes('out vec4 oCull;'));
    };
    return 1; })()`);
  await ev('(__ccLose.restoreContext(), 1)');
  await settled({ max: 20000, only: true, until: 'GLR.ok' });
  await ev(`__cmwSteps({ span: null, go: 0, now: true }); ${hold}; 1`);
  await settled({ max: 60000 });
  r.heldLinks = await ev(`GLR.landProgs ? GLR.landProgs().filter((e) => /^landCull/.test(e)) : null`);
  r.heldOff = await drawn('off', 'hOff');
  r.heldRead = await drawn('read', 'hRead');
  r.heldSame = await differ('hOff', 'hRead');
  ok(`${at}, 'read' mode while the cull's programs link: control: they are not linked yet`, !!r.heldLinks && r.heldLinks.length === 2 && r.heldLinks.every((e) => / pending$/.test(e)), r.heldLinks);
  ok(`${at}, 'read' mode while the cull's programs link: the copies are drawn and no piece is tested or culled (the frame's cull record)`, r.heldRead.copies > 0 && !!r.heldRead.cull && r.heldRead.cull.pieces === 0 && r.heldRead.cull.culled === 0, r.heldRead);
  ok(`${at}, 'read' mode while the cull's programs link: the frame is the frame without the cull, pixel for pixel`, r.heldSame === 0, r.heldSame);
  await ev('(window.__ccHold = false, 1)');
  await settled({ max: 120000, only: true, until: 'GLR.ok && __cmwSteps().ready.ready === true' });
  await ev(`__cmwSteps({ span: null, go: 0, now: true }); ${hold}; 1`);
  await settled({ max: 120000 });
  ok(`${at}: the held frame is still`, (r.still = await still()) > 0, r.still);
  r.probe = await ev(`GLR.landCullProbe(2, [[0, 0, 1], [0.5, 0, 1], [0, 0.5, 1], [0.5, 0.5, 1]], [-1, -1, 2, 2], [1, 1])`);
  ok(`${at}: the cull's passes run again (a piece built for the test inside the block answers, not culled)`, r.probe === false, r.probe);
  r.off = await drawn('off', 'rOff');
  r.flag = await drawn('flag', 'rFlag');
  const pf = r.flagPieces = await culls();
  r.same = await differ('rOff', 'rFlag');
  ok(`${at}: with the cull the frame is the frame without it, pixel for pixel`, r.same === 0, r.same);
  ok(`${at}: every piece's flag is the one-side test recomputed from its places`, !!pf && pf.length > 0 && pf.every((p) => p.past === p.cpu), pf && { pieces: pf.length, wrong: pf.filter((p) => p.past !== p.cpu).length });
  r.read = await drawn('read', 'rRead');
  const pr = r.readPieces = await culls();
  ok(`${at}, 'read' mode once the cull's programs link: the pieces drawn are those that reach the block, at least ${CULLED_MIN} culled`, !!pr && pr.length > 0 && pr.every((p) => p.culled === p.cpu) && pr.filter((p) => p.culled).length >= CULLED_MIN, pr && { pieces: pr.length, culled: pr.filter((p) => p.culled).length, wrong: pr.filter((p) => p.culled !== p.cpu).length });
  await ev('delete window.__cullPx; GLR._lw = {}; 1');
}
// ---- the boundary: a place on the block's +x side is inside ----
{
  const ON = 1, PAST = 1.5, ROUNDS_ON = 1 + 2 ** -23, NEXT = 1 + 2 ** -22, BOX = [-1, -1, 2, 2], A = [1, 1];
  const probe = (places) => ev(`GLR.landCullProbe(2, ${JSON.stringify(places)}, ${JSON.stringify(BOX)}, ${JSON.stringify(A)})`);
  const b = info.boundary = {
    on: await probe([[ON, 0, 1], [PAST, 0, 1], [PAST, 0.5, 1], [PAST, -0.5, 1]]),
    roundsOn: await probe([[ROUNDS_ON, 0, 1], [PAST, 0, 1], [PAST, 0.5, 1], [PAST, -0.5, 1]]),
    next: await probe([[NEXT, 0, 1], [PAST, 0, 1], [PAST, 0.5, 1], [PAST, -0.5, 1]]),
    none: await probe([[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]),
    inside: await probe([[0, 0, 1], [PAST, 0, 1], [PAST, 0.5, 1], [PAST, -0.5, 1]]),
  };
  ok('boundary: a place exactly on the +x side keeps the piece (pastBlock keeps a triangle with a corner there)', b.on === false, b);
  ok('boundary: at 1 + 2^-23, which blockAt rounds back onto the side, it keeps the piece too', b.roundsOn === false, b);
  ok('boundary: at 1 + 2^-22, the first place blockAt puts past the side, and the others past it, the piece is culled', b.next === true, b);
  ok('boundary: a piece with no finite place is culled (keptTri leaves out every triangle)', b.none === true, b);
  ok('boundary: the control: a place inside keeps the piece', b.inside === false, b);
}
return { pass: fails.length === 0, fails, info };
