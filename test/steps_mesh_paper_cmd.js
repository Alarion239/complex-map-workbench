// The steps view's region meshes cover the pane at rest (#2359). z³ then cos about 0 (srcView s 80), the colour plane
// the last plane, at rest on plane w₂ with the whole plane forced onto the carried meshes
// (__cmwForceForward(['__svAll']): Everywhere the inverse pass draws it, by the far cover of the whole plane through
// z³, #2823), the pre-mapped meshes dropped (__cmwSmReset) and the frame read before one is built again
// (__cmwSteps().carryPre 0): the region meshes' own frame. Near the pane's left corners the front sheet's triangles are
// long in w (|F′| about 46 at their preimages, |z| about 1.5), longer than the carried draw's lim (0.35 of the pane's
// larger side, in the plane's units), and their corners lie inside the sheet key's window: the draw keeps them (it
// leaves out a longer triangle only with a corner past that window, a point the map sends far). No point of a
// PAPER_NX x PAPER_NY grid over the pane is bare paper (every channel of the 3 x 3 device pixels about it over
// PAPER_MIN) on a desktop window 1440 x 900 (with every triangle over lim left out, the four points at the left
// corners are) and 1200 x 800.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the misc-1 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }];
const PAPER_NX = 24, PAPER_NY = 16, PAPER_MIN = 235;   // the pane's grid for bare paper, and paper's least channel
const ARRIVE_WAIT = 30000, PLANE_WAIT = 60000, PLANE_TRIES = 3;   // ms for a click's arrival, ms for a frame; the clicks on plane 2 at most
// the windows (CSS px, device pixel ratio 1)
const LEGS = [{ id: 'desk1440', w: 1440, h: 900 }, { id: 'desk1200', w: 1200, h: 800 }];
for (const L of LEGS) {
  await view(L.w, L.h, false, false);
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await ev(`__cmwForceForward(['__svAll']); 1`);
  // (plane 2 is clicked again, up to PLANE_TRIES times, until the thread rests on it, and then the arrival's fix-up and
  // frame are waited for; each wait's answer is read, so a click that did not land is no fault of the suite. With
  // llvmpipe the first glide and the fix-ups of the two forced meshes take 10-12 s from the click)
  let tries = 0, arrived = null;
  while (tries++ < PLANE_TRIES) {
    await ev(`document.querySelector('#svStrip .sv-plane[data-i="2"]').click(); 1`);
    arrived = await settled({ max: ARRIVE_WAIT, until: '__cmwSteps().stage === 2 && !__cmwSteps().moving' });
    if (arrived.ok) break;
  }
  const fixed = await settled({ max: PLANE_WAIT, until: `__cmwSvFixed() && ${DRAWN}` });
  // (the region meshes: the pre-mapped ones dropped, read before one is built again, on plane 2)
  await ev('__cmwSmReset(), 1');
  const wait = await settled({ max: PLANE_WAIT, until: `__cmwSteps().stage === 2 && __cmwSteps().carryPre === 0 && __cmwSvFixed() && ${DRAWN}` });
  const r = info[L.id] = await ev(`(() => { const c = document.getElementById('canvasL'), g = c.getContext('2d'), cells = [];
    for (let i = 0; i < ${PAPER_NX}; i++) for (let j = 0; j < ${PAPER_NY}; j++) {
      const d = g.getImageData(Math.floor((i + 0.5) / ${PAPER_NX} * c.width) - 1, Math.floor((j + 0.5) / ${PAPER_NY} * c.height) - 1, 3, 3).data;
      let bare = true; for (let k = 0; k < 36; k += 4) if (!(d[k] > ${PAPER_MIN} && d[k + 1] > ${PAPER_MIN} && d[k + 2] > ${PAPER_MIN})) bare = false;
      if (bare) cells.push([i, j]);
    }
    const q = __cmwSteps();
    return { tries: ${tries}, canvas: [c.width, c.height], paper: cells.length, cells: cells.slice(0, 8), carryPre: q.carryPre, rest: q.rest && q.rest.path, stage: q.stage }; })()`);
  Object.assign(r, { arrived: arrived.ok, fixed: fixed.ok, wait });
  ok(`${L.id} (${L.w} x ${L.h}): z³ then cos at rest on plane 2, forced onto the meshes, the region meshes' frame: no point of the pane is bare paper`, arrived.ok && fixed.ok && wait.ok && r.stage === 2 && r.carryPre === 0 && r.paper === 0, r);
}
return { pass: fails.length === 0, fails, info };
