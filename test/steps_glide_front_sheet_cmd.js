// The carried meshes front the sheet the exact pass fronts, through the glide of z³ then cos (#3028, #3050). Everywhere,
// colour from z, the source plane at SCALE px a unit, opacity ALPHA, lines, paths and strokes off;
// each frame held at its x and drawn twice, by the inverse pass (the exact picture) and by the carried meshes
// (__cmwForceForward(['__svGlide'])), and the two counted apart: the pixels with a channel more than DIFF levels apart.
// - x 1.7, the pane's top-left corner (CORNER device px a side): where |cos(z³)'s homotopy'| is about 100 at the three
//   cube roots in front, which tie exactly and of which the exact pass fronts the one at 135°, the meshes draw that root
//   too, at most CORNER_MAX pixels apart (its triangles there are long and straight: a cull by their length against the
//   pane left it out, and its siblings showed);
// - the same frame zoomed in ZOOM times about W_ZOOM, between 0 and the corner's roots, at most ZOOM_MAX pixels apart (a
//   cull by the pane's size drops more of the triangles the further it is zoomed in: at 79a1c82c2, 88,564 apart);
// - x 1.8, the whole frame, at most TIE_MAX pixels apart: past u = 1/2 the exact pass ties the partners of cos(z³)'s
//   rotation of order 6 (svGlideTie: the keep band and Inverse.orbit's test), and the meshes tie the same ones (at
//   79a1c82c2, which tie z³'s order 3 alone, 260,893 apart). What is left lies along the contour where the partners'
//   angles reach tau, which the meshes' interpolated source points place in teeth up to a triangle wide.
// Each page is opened in the steps view (steps_chain_kit's openChain).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { grab, MOTION_FIX } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const MODES = [['held', 'M', true], ['in motion', 'D', MOTION_FIX]];
const { CUBE, openChain } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'steps_chain_kit.js'), 'utf8'))({ ev, go, view, settled, PORT });
const SCALE = 80;                            // the source plane's px a unit
const ALPHA = 0.85;                          // the layers' opacity
const DIFF = 6;                              // levels apart that count a pixel
const CORNER = 160;                          // device px: the pane's top-left corner counted at x 1.7
const CORNER_MAX = 400;                      // px apart there (79a1c82c2: 13,640)
const ZOOM = 3, W_ZOOM = [-1.5, 1.2];        // the zoomed frame's scale over SCALE and centre
const ZOOM_MAX = 3000;                       // px apart in the zoomed frame
const TIE_MAX = 30000;                       // px apart at x 1.8
const WAIT = 180000;                         // ms
const COS = [CUBE, { type: 'cos', params: {}, on: true }];
// (the frame as it is held, with the tiling's fix-up, and as a glide in motion draws it: held_frames' MOTION_FIX, no fix-up)
const READY = (fix) => `(() => { const q = __cmwSteps(); return GLR.pendingLinks === 0 && q.ready && q.ready.ready${fix ? ' && __cmwSvFixed()' : ''}; })()`;
const open = async (srcView) => {
  await openChain({ ns: `gfs${Date.now()}`, steps: COS, w: 1440, h: 900, shapes: [], srcView, max: WAIT });
  await ev(`__cmwSet('alpha', ${ALPHA}); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true, T: 0 }); 1`);
  await settled({ max: WAIT });
};
// the frame at x drawn by the force's path ([]: the inverse pass; ['__svGlide']: the carried meshes), kept as tag
const frame = async (x, force, tag, fix = true) => {
  await ev(`__cmwSteps({ fix: ${fix} }); __cmwForceForward(${JSON.stringify(force)}); __cmwSteps({ park: ${x} }); 1`);
  await settled({ max: WAIT, until: READY(fix) });
  await settled({ max: 30000 });
  await grab(tag);
  return ev('__cmwSteps().glide.path');
};
// the pixels of kept frames a and b more than DIFF apart, in the device px rectangle [x0, y0, x1, y1] (the whole pane: null)
const apart = (a, b, r = null) => ev(`(() => {
  const W = document.getElementById('canvasL').width, A = __heldPx['${a}'], B = __heldPx['${b}'], H = A.length / 4 / W, r = ${JSON.stringify(r)} || [0, 0, W, H];
  let n = 0;
  for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) {
    const i = 4 * (y * W + x);
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${DIFF}) n++;
  }
  return n;
})()`);
const pair = async (x, tag) => {
  info[tag + ' paths'] = [await frame(x, [], tag + 'E'), await frame(x, ['__svGlide'], tag + 'M'), await frame(x, ['__svGlide'], tag + 'D', false)];
  ok(`${tag}: the exact frame by the inverse pass and the others, held and in motion, by the meshes`, info[tag + ' paths'][0] === 'inverse' && info[tag + ' paths'][1] === 'mesh' && info[tag + ' paths'][2] === 'mesh', info[tag + ' paths']);
};

await open({ cx: 0, cy: 0, s: SCALE });
await pair(1.7, 'x1.7');
for (const [how, k] of MODES) {
  const corner = info[`x 1.7 corner ${how}`] = await apart('x1.7E', `x1.7${k}`, [0, 0, CORNER, CORNER]);
  ok(`x 1.7, ${how}: the meshes front the exact pass's root in the corner, at most ${CORNER_MAX} px apart`, corner <= CORNER_MAX, corner);
}
await pair(1.8, 'x1.8');
for (const [how, k] of MODES) {
  const tie = info[`x 1.8 ${how}`] = await apart('x1.8E', `x1.8${k}`);
  ok(`x 1.8, ${how}: the meshes tie the glide's partners as the exact pass does, at most ${TIE_MAX} px apart`, tie <= TIE_MAX, tie);
}
await open({ cx: W_ZOOM[0], cy: W_ZOOM[1], s: SCALE * ZOOM });
await pair(1.7, 'zoom');
for (const [how, k] of MODES) {
  const zoom = info[`x 1.7 ×${ZOOM} ${how}`] = await apart('zoomE', `zoom${k}`);
  ok(`x 1.7 zoomed in ${ZOOM} times, ${how}: at most ${ZOOM_MAX} px apart`, zoom <= ZOOM_MAX, zoom);
}
return { pass: fails.length === 0, fails, info };
