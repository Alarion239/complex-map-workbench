// Steps view, a glide frame drawn by the carried meshes under a polar ring (#2943): the whole plane's mesh and the ring
// share the plane (svPolarSkip, svPolarOwnSkip), and the ring leaves the whole plane the box its mesh keeps
// (svPolarKeptBox), not clipWin. The whole plane's last column wholly inside clipWin can end more than 2h short of
// clipWin's edge, its cells stretched towards it; the ring's cells there were left out by both, a slit along the image
// of that column's edge, the plots underneath and the copies showing through.
// The scene: 'Logarithm of an annulus' in an 848 x 720 pane (1440 x 900, the tour's lane and toasts closed), its glide
// to plane 1 parked at u = GLIDE_U, zoomed ZOOM about the pane's centre (three presses of zoom-in, 1.6 each): the slit
// is at Re w = 0.94, BOX on the canvas. Measure: the mesh frame (__cmwForceForward(['__svGlide'])) against the exact
// frame, the pixels more than TOL levels apart in BOX at most FRAC of it, and in the whole frame no more than with the
// ring's share by clipWin. Each frame is read with the tiling's fix-up in (__cmwSvFixed, #3015). The control: the
// ring's share by clipWin (__cmwSteps({ polarKept: 0 })), more than CONTROL_FRAC of BOX apart.
// (measured: 0 of BOX's 11 011 pixels apart, 183 in the frame; the control 166 and 349)
// Then a fresh page at x5 about w = -1 (srcView s = 5 S1), u 0.4 and u 0.8 (#3029): clipWin's right edge 0.21 past
// log's branch point at 0, which takes the polar ring (the circle a whole-plane cell across about it lands in the
// view). The ring reaches in from R past that circle, to where its circles land past the view or within a pixel; one
// that stopped at R (the circle of radius R lands past the view, the disc inside it does not) drew nothing, while the
// whole plane's mesh left its cells past clipWin to it: there the copies behind showed through, wedges of the other
// branch on a quarter of the pane. Measure: the mesh frame against the exact one, at most FRAME_FRAC of the frame more
// than TOL levels apart, and the ring's inner radius (__cmwSvRing().r1) inside that circle.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const GLIDE_U = 0.4, ZOOM = 1.6 ** 3, TOL = 24, FRAC = 0.002, CONTROL_FRAC = 0.01, BOX = { x0: 633, x1: 753, y0: 308, y1: 398 };
const names = exampleNames(), ex = names.indexOf('Logarithm of an annulus');
ok('the example is found', ex >= 0, names.length);
await view(1440, 900, false, false);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=polarshare${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
await ev(`__cmwExample(${ex}); 1`);
await settled({ max: 20000 });
await ev(`(() => { try { Tour.dismissSuggestion(); } catch (e) { /* no suggestion up */ } document.querySelectorAll('.toast-x, .tl-x').forEach((x) => x.click()); return 1; })()`);
await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${GLIDE_U} }); 1`);
await settled({ max: 120000 });
const pane = await evJson(`JSON.stringify((() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })())`);
ok('the pane is 848 x 720 (the slit depends on clipWin, which the pane sets)', pane[0] === 848 && pane[1] === 720, pane);
// (wheel turns at the pane's centre, whose deltaY zooms by exp(-0.0016 deltaY), 14-interaction.js's wheel)
const s0 = (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
for (let k = 0; k < 6; k++) {
  const left = ZOOM * s0 / (await evJson('JSON.stringify(__cmwSteps().win)'))[2];
  if (left < 1.001) break;
  const c = await evJson(`JSON.stringify((() => { const r = document.getElementById('canvasL').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })())`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c[0], y: c[1] });
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: c[0], y: c[1], deltaX: 0, deltaY: -Math.log(Math.min(left, 4)) / 0.0016 });
  await settled({ max: 20000 });
}
await settled({ max: 30000, until: '!__cmwClipWin().pending' });
// (the frame at GLIDE_U drawn, its glide record u's, so its fix-up is the one asked for, and that fix-up in)
const keep = async (what, tag) => { await settled({ max: 120000, until: `!!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${GLIDE_U}) < 1e-6 && __cmwSvFixed()` }); ok(what, await grab(tag), null); };
await ev(`__cmwForceForward([]); __cmwSteps({ park: ${GLIDE_U} }); 1`);
await keep('the exact frame is drawn', 'exact');
const exactPath = await ev('__cmwSteps().glide.path');
await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
await keep('the mesh frame is drawn', 'mesh');
const meshPath = await ev('__cmwSteps().glide.path');
await ev('__cmwSteps({ polarKept: 0 }); 1');
await keep('the mesh frame with the ring\'s share by clipWin is drawn', 'clip');
await ev('__cmwSteps({ polarKept: 1 }); 1');
const r = await evJson(`JSON.stringify((() => {
  const W = document.getElementById('canvasL').width, E = window.__heldPx.exact, B = ${JSON.stringify(BOX)};
  const apart = (A) => { let box = 0, all = 0; for (let i = 0; i < E.length; i += 4) { if (Math.max(Math.abs(E[i] - A[i]), Math.abs(E[i + 1] - A[i + 1]), Math.abs(E[i + 2] - A[i + 2])) <= ${TOL}) continue; all++; const p = i / 4, x = p % W, y = (p - x) / W; if (x >= B.x0 && x <= B.x1 && y >= B.y0 && y <= B.y1) box++; } return { box, all }; };
  return { win: __cmwSteps().win, boxN: (B.x1 - B.x0 + 1) * (B.y1 - B.y0 + 1), mesh: apart(window.__heldPx.mesh), clip: apart(window.__heldPx.clip) };
})())`);
Object.assign(info, { pane, exactPath, meshPath }, r);
ok('the frames are the inverse pass\'s and the carried meshes\'', exactPath === 'inverse' && meshPath === 'mesh', { exactPath, meshPath });
ok(`zoomed ${ZOOM.toFixed(3)}`, Math.abs(r.win[2] / s0 - ZOOM) < 0.01 * ZOOM, r.win);
ok(`the mesh frame is the exact frame in BOX (Re w about 0.94), at most ${FRAC * 100} % of it more than ${TOL} levels apart, and in the whole frame no more apart than with the ring's share by clipWin`, r.mesh.box <= FRAC * r.boxN && r.mesh.all <= r.clip.all, r);
ok(`(control) with the ring's share by clipWin (__cmwSteps({ polarKept: 0 })), more than ${CONTROL_FRAC * 100} % of BOX more than ${TOL} levels apart`, r.clip.box > CONTROL_FRAC * r.boxN, r);
// ---- x5 about -1, a fresh clipWin: the polar ring about log's branch point reaches in (#3029) ----
{
  const S1 = 70, FRAME_FRAC = 0.005;
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=polarin${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
  await ev(`__cmwExample(${ex}); 1`);
  await settled({ max: 20000 });
  await ev(`(() => { try { Tour.dismissSuggestion(); } catch (e) { /* no suggestion up */ } document.querySelectorAll('.toast-x, .tl-x').forEach((x) => x.click()); return 1; })()`);
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSet('srcView', { cx: -1, cy: 0, s: ${5 * S1} }); 1`);
  await settled({ max: 60000, until: '!__cmwClipWin().pending' });
  for (const u of [0.4, 0.8]) {
    const held = async (what, tag) => { await settled({ max: 120000, until: `!!__cmwSteps().glide && Math.abs(__cmwSteps().glide.u - ${u}) < 1e-6 && __cmwSvFixed()` }); ok(what, await grab(tag), null); };
    await ev(`__cmwForceForward([]); __cmwSteps({ park: ${u} }); 1`);
    await held(`x5, u ${u}: the exact frame is drawn`, 'exact5');
    const ep = await ev('__cmwSteps().glide.path');
    await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${u} }); 1`);
    await held(`x5, u ${u}: the mesh frame is drawn`, 'mesh5');
    const mp = await ev('__cmwSteps().glide.path');
    const q = await evJson(`JSON.stringify((() => {
      const E = window.__heldPx.exact5, A = window.__heldPx.mesh5; let all = 0;
      for (let i = 0; i < E.length; i += 4) if (Math.max(Math.abs(E[i] - A[i]), Math.abs(E[i + 1] - A[i + 1]), Math.abs(E[i + 2] - A[i + 2])) > ${TOL}) all++;
      const w = __cmwClipWin().win;
      return { all, n: E.length / 4, ring: __cmwSvRing(), clip: w, cell: (w.x1 - w.x0) / 80 };
    })())`);
    info[`x5 about -1, u ${u}`] = Object.assign({ ep, mp }, q);
    ok(`x5 about -1, u ${u}: the frames are the inverse pass's and the carried meshes'`, ep === 'inverse' && mp === 'mesh', { ep, mp });
    ok(`x5 about -1, u ${u}: the polar ring about log's branch point reaches in past the circle a whole-plane cell across`, !!q.ring && q.ring.r1 < q.cell, q);
    ok(`x5 about -1, u ${u}: the mesh frame is the exact frame, at most ${FRAME_FRAC * 100} % of it more than ${TOL} levels apart`, q.all <= FRAME_FRAC * q.n, q);
  }
}
return { pass: fails.length === 0, fails, info };
