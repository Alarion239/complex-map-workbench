// The steps view's Inside-regions mask with the steps view's fix-up (#3677; svMask's svFix, drawScene's carryFix): on a
// frame at rest between planes, the regions' fills that make the mask are drawn with the fix-up the carried meshes have
// under the frame's map, so the mask keeps the colour the fixed meshes carry. The scene is [Cayley (a 1, b -i, c 1, d i),
// Gamma] with one disc on z (c 0.3 + 0.2i, r 0.6), Inside regions, at srcView s 22.5 (x1/4), desk 1200 x 800, at the run's
// device pixel ratio (CMW_DPR: the rows are meant at 1 and 2): step 2's glide there is drawn by the carried meshes (the
// seed check: Gamma's Newton op misses the disc's points), and near x 1.975 their triangles around H_t's singular point
// fail the midpoint test at the template's size, so the mask's fills, without the fix-up, leave slits of paper where the
// colour is.
// - the reference: the thread placed at x 1.975 (at rest; the fix-up made, __cmwSvFixed) with fixGen's deepest subdivision
//   REF_DEPTH (__cmwSteps({ fixDepth })), the mask with the fix-up;
// - the frame at the page's own depth, placed at x 1.975: no pixel the paper where the reference has colour (the slits);
//   and no pixel coloured where the reference is the paper but within 1 px of colour in the reference (a leak);
// - the same with the mask's fix-up off (__cmwSteps({ maskFix: false })): pixels the paper where the reference has colour
//   (the must-fail: the slits are the mask's);
// - in motion the frames are the same with the mask's fix-up on and off, pixel for pixel, at x 1.5, 1.9 and 1.975 held (a
//   frame in motion has no fix-up: the mask takes it at rest only, as svCarryRegions does);
// - cost, each arm on a page of its own (so neither finds the other's fix-up made): from the thread's placement to the
//   fix-up made, no long task (PerformanceObserver) of LONG_MS or more, unless the arm with the mask's fix-up off has one
//   that long too: then none longer than LONG_SLACK times it (a frame of the software renderer can last that long by
//   itself, and the mask's fix-up draws its extra triangles in it); the time to the fix-up is reported for both.
const info = {};
const fails = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const X_REST = 1.975, X_MOVING = [1.5, 1.9, 1.975], REF_DEPTH = 11, LONG_MS = 300, LONG_SLACK = 1.15;
// (canvasL's pixels kept in the page as window.__mfK[tag], once grab has found the frame still)
const KEEP = (tag) => `(() => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); (window.__mfK = window.__mfK || {})[${JSON.stringify(tag)}] = { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; return 1; })()`;
// (frame tag against the reference: { slits: the paper where the reference has colour, leaks: colour where the reference
// is the paper with no colour within 1 px of it there })
const SLITS = (tag) => `(() => {
  const R = window.__mfK.ref, F = window.__mfK[${JSON.stringify(tag)}], W = R.W, H = R.H;
  const sh = (__cmwShapes().shapes || [])[0], ph = __cmwLook(sh.id, 'L').plane, paper = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
  const isP = (D, i) => Math.max(Math.abs(D[i] - paper[0]), Math.abs(D[i + 1] - paper[1]), Math.abs(D[i + 2] - paper[2])) <= 6;
  let slits = 0, leaks = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = 4 * (y * W + x), rp = isP(R.d, i), fp = isP(F.d, i);
    if (!rp && fp) slits++;
    else if (rp && !fp) {
      let near = false;
      for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && !isP(R.d, 4 * (yy * W + xx))) { near = true; break; } }
      if (!near) leaks++;
    }
  }
  return { slits, leaks, px: W * H };
})()`;
// (the thread placed at x, at rest, once the fix-up is made and nothing links, the frame kept as tag: { ok, ms, longMax })
const place = async (x, tag) => {
  await ev('window.__mfLong = 0; if (!window.__mfObs) { window.__mfObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__mfLong = Math.max(window.__mfLong, e.duration); }); window.__mfObs.observe({ type: "longtask" }); } 1');
  const t0 = Date.now();
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  const h = await settled({ max: 300000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && __cmwSvFixed() && GLR.pendingLinks === 0` });
  const ms = Date.now() - t0;
  await grab(tag); await ev(KEEP(tag));
  return { ok: h.ok, ms, longMax: +(await ev('window.__mfLong')).toFixed(1), g: await ev('(() => { const g = __cmwSteps().glide; return g ? { u: +g.u.toFixed(4), path: g.path } : null; })()') };
};
// (the thread back on plane 2 at rest, so the next placement is a new one)
const back = async () => { await ev('__cmwSteps({ park: 2 }), 1'); await settled({ max: 120000, until: '__cmwSteps().x === 2 && !__cmwSteps().moving' }); };

// (the scene on a page of its own, at rest on plane 2, every glide made ready, the mask's fix-up on or off)
const openScene = async (maskFix) => {
  const ns = 'mfix' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, homAll: true, srcView: { cx: 0, cy: 0, s: 22.5 },
    shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6, ci: 0, visible: true }],
    steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'gamma', params: {}, on: true }] };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', go: 2, now: true, maskFix: ${maskFix} }), 1`);
  await settled({ max: 180000, until: '__cmwSteps().ready && __cmwSteps().ready.ready && __cmwSteps().invWarm' });
};

await view(1200, 800, false, false);
await openScene(true);

// the reference, then the page's own depth, then the mask without the fix-up
await ev(`__cmwSteps({ fixDepth: ${REF_DEPTH} }), 1`);
info.ref = await place(X_REST, 'ref');
await back();
await ev('__cmwSteps({ fixDepth: null }), 1');
const on = await place(X_REST, 'on');
const onS = await ev(SLITS('on'));
info.on = Object.assign(on, onS);
ok(`placed at x ${X_REST}: drawn by the carried meshes`, !!on.g && on.g.path === 'mesh', on);
ok(`placed at x ${X_REST}: no pixel the paper where the depth-${REF_DEPTH} reference has colour (the slits)`, onS.slits === 0, onS);
ok(`placed at x ${X_REST}: no pixel coloured more than 1 px from the reference's colour (a leak)`, onS.leaks === 0, onS);
await back();
await ev('__cmwSteps({ maskFix: false }), 1');
const off = await place(X_REST, 'off');
const offS = await ev(SLITS('off'));
info.off = Object.assign(off, offS);
ok(`placed at x ${X_REST} with the mask's fix-up off: pixels the paper where the reference has colour (the must-fail)`, offS.slits > 0, offS);
// in motion: each place held with the mask's fix-up on, then off, the frames compared
for (const x of X_MOVING) {
  await ev('__cmwSteps({ maskFix: true }), 1');
  await hold(x + 1e-4); await hold(x); await grab('mon');
  await ev('__cmwSteps({ maskFix: false }), 1');
  await hold(x + 1e-4); await hold(x); await grab('moff');
  const d = await compare('mon', 'moff');
  info[`moving x ${x}`] = d;
  ok(`held at x ${x} in motion: the same frame with the mask's fix-up on and off`, !!d && d.max === 0, d);
}
await ev('window.__svScrubUp && window.__svScrubUp(), __cmwSteps({ maskFix: true }), 1');
// the cost, each arm on a page of its own
const cost = {};
for (const [mf, tag] of [[true, 'on'], [false, 'off']]) {
  await openScene(mf);
  cost[tag] = await place(X_REST, 'cost' + tag);
}
info.cost = cost;
ok(`placed at x ${X_REST}, each arm on a page of its own: the fix-up made, with no long task of ${LONG_MS} ms or more, or none over ${LONG_SLACK} times the longest with the mask's fix-up off`, cost.on.ok && cost.off.ok && (cost.on.longMax < LONG_MS || cost.on.longMax <= cost.off.longMax * LONG_SLACK), cost);
return { pass: !fails.length, fails, info };
