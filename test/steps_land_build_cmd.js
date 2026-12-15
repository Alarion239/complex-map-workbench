// A still carried Landscape frame's refinement is built between frames (src/gl/06-carry-build.js, #3146): in idle tasks
// of at most K passes and R rows of vertex records each, while the frames drawn meanwhile draw what the stop drew, and
// one redraw draws it once built. z² then z + 0.5 with a disc, Everywhere on the Landscape (s 52), the glide frame held at
// U after a hold 0.05 before it (each stop below; __cmwLandRf().build, the build's record):
// - control: the stop's build is made and swapped in, its refined frame differs from the stop's own;
// - every frame drawn between the stop and the swap (a redraw forced after each, the thread set at U again) has the
//   stop's own frame's pixels (FNV-1a over canvasL's RGBA), and none draws the carry's refinement;
// - no step makes more than K passes or writes more than R rows, and a second stop at the same place makes the same
//   steps; with requestIdleCallback gone (its timers' path) a third does too, and is swapped in;
// - an orbit (a mouse drag across the pane) begun inside the build: control, the build ends; its first frame's
//   drawLandscape call takes at most ORBIT_FRAMES times the stop's own (the draw, like with like), and starts at most
//   HANDOVER_MS after the drag's first move (the handover: two vsyncs for the input's dispatch and the wait for the
//   next animation frame, and 50 ms for the build the input ends, its step under way and its end; a build that went on
//   to its swap would hold the frame for its whole remaining work); once still again the build is made again and its
//   frame's pixels are those of a build begun afresh at the same camera;
// - a zoom (the camera's distance by ZOOM, another scale) inside the build: control, the build ends; no frame from the
//   zoom to the next swap draws the carry's refinement (nothing built for the old scale is drawn), and the swapped
//   frame's pixels are those of a build begun afresh at the new distance;
// - a press inside the build, dispatched in the page as its step PRESS_STEP starts (__cmwLandRf().pressInStep: a
//   pointerdown on the pane, synchronous, so the press lands in that step every run; the orbit above covers the input's
//   path through the browser, this the handler and the build, which the press ends, carryBuildInput): control, the
//   press is in the build, before its swap, and PRESS_STEP is not its last step (the stop's build took more: the rest
//   of the step the press came in runs on the ended build, and a last one would swap it in); it ends the build, and no
//   step of it starts after the press; it asks for a frame of the pane, which starts within PRESS_VSYNCS vsyncs of the
//   end of the step's task (a frame that draws nothing new where the camera has not moved); no call up to it draws the
//   carry's refinement, and the pane keeps the stop's pixels;
// - that press lifted where it was pressed (a click, the camera still): the refined frame is drawn within
//   CARRY_STILL_MS and one build's time (the stop's above, at its start to its swap) of the lift, and its pixels are
//   those of a build begun afresh at that camera, with no marks: the thread parked between planes, the Pick tool picks
//   nothing there (19-land-pick.js's landPickOn: the view at rest on a plane), so the click lights no twins, as without
//   the build.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const U = 0.5, ZOOM = 0.7, ORBIT_FRAMES = 1.5, HANDOVER_MS = 2 * 1000 / 60 + 50, PRESS_STEP = 2, PRESS_VSYNCS = 2;
// (06-carry-refine.js's: a still frame's wait before its refinement is built)
const CARRY_STILL_MS = 350;
const WAIT_MS = 60000;
await view(1200, 800, false, false);
const ns = 'landbuild' + Date.now();
await loadView('steps', ns, { shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }] });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!GLR.carryRfStats' });
if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
await ev(`(__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }), __cmwSet('srcView', { cx: 0, cy: 0, s: 52 }), 1)`);
const ready = await settled({ max: 120000, panes: false, until: '!!__cmwSteps().ready && __cmwSteps().ready.ready' });
ok('the chain reads prepared on the Landscape (control)', ready.ok, await ev('JSON.stringify(__cmwSteps().ready)'));
const HASH = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0; return h.toString(16).padStart(8, '0'); })()`;
const QUIET = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending && !__cmwLandRf().pending';
const frames2 = () => ev('new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => res(1))))');
const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'none', pointerType: 'mouse' }, o));
// (in the page: each drawLandscape call, [ms from t0 at its start, its ms (a 1-px readPixels before and after, so its GPU
// work counts), 1 when it draws the carry's refinement])
await ev(`(() => { if (window.__lbd) return 1; const R = window.__lbd = { t0: 0, calls: [] }, px = new Uint8Array(4), g = GLR.gl, f = GLR.drawLandscape;
  const sync = () => { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb); };
  GLR.drawLandscape = function () { sync(); const t = performance.now(); let out = null;
    try { return (out = f.apply(this, arguments)); } finally { sync(); R.calls.push([t - R.t0, performance.now() - t, out && out.carriedRf && Object.keys(out.carriedRf).length ? 1 : 0]); } };
  return 1; })()`);
const build = () => ev('__cmwLandRf().build');
const refinedAfter = (n) => `__lbd.calls.slice(${n}).some((c) => c[2])`;
// a stop at U from U - 0.05, settled; the calls kept from the stop on (first: an expression run at U - 0.05, settled)
const stopAt = async (x = U, first = '1') => {
  await ev(`__cmwSteps({ x: ${x - 0.05} }), 1`);
  await settled({ max: WAIT_MS, panes: false, until: QUIET });
  await ev(`(${first}, __lbd.calls = [], __lbd.t0 = performance.now(), __cmwSteps({ x: ${x} }), 1)`);
  await settled({ max: WAIT_MS, panes: false, until: '__lbd.calls.length > 0' });
};
const stepsOk = (b) => !!b && b.steps.length > 0 && b.steps.every(([p, r]) => p <= b.K && r <= b.R);

// ---- the frames between the stop and the swap
await stopAt();
await frames2();
const h0 = await ev(HASH), made0 = (await build()).made;
const between = [];
for (let i = 0; i < 40; i++) {
  if (await ev(refinedAfter(0))) break;
  await ev(`__cmwSteps({ x: ${U} }), 1`);
  await frames2();
  // (the check and the pixels read in one task, so no swap comes between them)
  const h = await ev(`${refinedAfter(0)} ? null : ${HASH}`);
  if (h === null) break;
  between.push(h);
}
await settled({ max: WAIT_MS, panes: false, until: QUIET });
const b1 = await build(), calls1 = await ev('__lbd.calls'), hRef = await ev(HASH);
info.between = { stop: h0, between, refined: hRef, calls: calls1, build: b1 };
ok('the stop\'s build is made and swapped in, and its refined frame differs from the stop\'s own (control)', b1.made === made0 && !!b1.t1 && hRef !== h0, info.between);
ok('every frame drawn between the stop and the swap has the stop\'s own pixels', between.length > 0 && between.every((h) => h === h0), info.between);
ok('no frame between the stop and the swap draws the carry\'s refinement', calls1.slice(0, calls1.findIndex((c) => c[2])).every((c) => !c[2]) && calls1.some((c) => c[2]), calls1);
ok(`no step makes more than K (${b1.K}) passes or writes more than R (${b1.R}) rows`, stepsOk(b1), b1.steps);
// ---- the same steps again, and without requestIdleCallback
await stopAt();
await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && !!__cmwLandRf().build.t1` });
const b2 = await build();
info.again = b2.steps;
ok('a second stop at the same place makes the same steps', stepsOk(b2) && JSON.stringify(b2.steps) === JSON.stringify(b1.steps), { first: b1.steps, second: b2.steps });
await ev('(window.__rIC = window.requestIdleCallback, delete window.requestIdleCallback, window.requestIdleCallback = undefined, 1)');
await stopAt();
const noIdle = await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && !!__cmwLandRf().build.t1 && ${refinedAfter(0)}` });
const b3 = await build();
await ev('(window.requestIdleCallback = window.__rIC, 1)');
info.noIdle = { ok: noIdle.ok, steps: b3.steps };
ok('with requestIdleCallback gone, the build is swapped in, in the same steps', noIdle.ok && JSON.stringify(b3.steps) === JSON.stringify(b1.steps), info.noIdle);

// ---- an orbit inside the build
{
  const unrefined = calls1[0][1];
  await stopAt();
  const ended0 = (await build()).ended, swapped0 = (await build()).swapped;
  // (inside the build: its first step taken, not swapped)
  await settled({ max: WAIT_MS, panes: false, until: '__cmwLandRf().build.steps.length > 0 || !!__cmwLandRf().build.t1' });
  const inside = !(await build()).t1;
  const [x0, y0, w, h] = await ev(`(() => { const o = document.getElementById('overlayL').getBoundingClientRect(); return [o.left, o.top, o.width, o.height]; })()`);
  const cx = x0 + w / 2, cy = y0 + h / 2;
  await mouse('mouseMoved', cx, cy);
  await mouse('mousePressed', cx, cy, { button: 'left', buttons: 1, clickCount: 1 });
  const n0 = (await ev('__lbd.calls.length')), tIn = await ev('performance.now() - __lbd.t0');
  for (let i = 1; i <= 6; i++) { await mouse('mouseMoved', cx + 6 * i, cy, { button: 'left', buttons: 1 }); await frames2(); }
  await frames2();
  await mouse('mouseReleased', cx + 36, cy, { button: 'left', buttons: 0, clickCount: 1 });
  const after = await ev(`__lbd.calls.slice(${n0})`), first = after[0] || null;
  // (info: the input to the end of that frame's draw, over the stop's draw: about 1.0–1.8 at llvmpipe)
  const draw = first ? first[1] : null, handover = first ? first[0] - tIn : null;
  const latency = first ? first[0] + first[1] - tIn : null;
  // (refined once the camera is at rest again: the thread stays parked at U, so __cmwSteps().moving is true throughout)
  await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && __cmwLandRf().build.swapped > ${swapped0}` });
  const bo = await build(), hOrbit = await ev(HASH);
  info.orbit = { inside, ended: bo.ended - ended0, draw, unrefined, handover, latency, ratio: latency / unrefined, swapped: bo.swapped - swapped0 };
  ok('an orbit inside the build ends it (control)', inside && bo.ended > ended0, info.orbit);
  ok(`the orbit's first draw takes at most ${ORBIT_FRAMES} times the stop's own`, draw != null && draw <= ORBIT_FRAMES * unrefined, info.orbit);
  ok(`the orbit's first draw starts within ${Math.round(HANDOVER_MS)} ms of its input`, handover != null && handover <= HANDOVER_MS, info.orbit);
  // (a build begun afresh at the camera the orbit left)
  await stopAt();
  await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && !!__cmwLandRf().build.t1` });
  const hFresh = await ev(HASH);
  info.orbit.hashes = { afterOrbit: hOrbit, fresh: hFresh };
  ok('once still after the orbit, the refined frame has the pixels of a build begun afresh at that camera', info.orbit.swapped > 0 && hOrbit === hFresh, info.orbit);
}
// ---- a zoom inside the build
{
  await stopAt();
  const ended0 = (await build()).ended, swapped0 = (await build()).swapped;
  await settled({ max: WAIT_MS, panes: false, until: '__cmwLandRf().build.steps.length > 0 || !!__cmwLandRf().build.t1' });
  const inside = !(await build()).t1, d = (await ev(`__cmwCam('L')`)).dist;
  const n0 = await ev('__lbd.calls.length');
  await ev(`__cmwCam('L', { dist: ${d} * ${ZOOM} }), 1`);
  await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && __cmwLandRf().build.swapped > ${swapped0}` });
  const bz = await build(), calls = await ev(`__lbd.calls.slice(${n0})`), hZoom = await ev(HASH);
  const k = calls.findIndex((c) => c[2]);
  info.zoom = { inside, ended: bz.ended - ended0, calls, firstRefined: k };
  ok('a zoom inside the build ends it (control)', inside && bz.ended > ended0, info.zoom);
  ok('no frame from the zoom to the next swap draws the carry\'s refinement', k > 0 && calls.slice(0, k).every((c) => !c[2]), info.zoom);
  await stopAt();
  await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && !!__cmwLandRf().build.t1` });
  const hFresh = await ev(HASH);
  info.zoom.hashes = { afterZoom: hZoom, fresh: hFresh };
  ok('the swapped frame after the zoom has the pixels of a build begun afresh at the new distance', hZoom === hFresh, info.zoom);
  await ev(`__cmwCam('L', { dist: ${d} }), 1`);
}

// ---- a press dispatched in the page as the build's step PRESS_STEP starts
{
  await stopAt(U, `__cmwLandRf().pressInStep(${PRESS_STEP})`);
  await frames2();
  const h0 = await ev(HASH);
  const got = await settled({ max: WAIT_MS, panes: false, until: '__cmwLandRf().build.pressFrame > 0' });
  await frames2();
  const bp = await build(), calls = await ev('__lbd.calls'), t0 = await ev('__lbd.t0'), hPress = await ev(HASH);
  const after = bp.starts.filter((t) => t > bp.press).map((t) => t - bp.press);
  const gap = bp.pressFrame && bp.pressEnd ? bp.pressFrame - bp.pressEnd : null;
  const upTo = calls.filter((c) => c[0] + t0 <= bp.pressFrame + 2 * 1000 / 60);
  info.press = { got: got.ok, step: PRESS_STEP, stopSteps: b1.starts.length, starts: bp.starts.length, ended: bp.pressEnded, asked: bp.pressAsked, swapped: !!bp.t1, after, gap, calls: upTo, hashes: { stop: h0, press: hPress } };
  // (PRESS_STEP is not the build's last step: the stop's build above, at the same place, took more steps)
  const inBuild = got.ok && bp.press > 0 && bp.starts.length >= PRESS_STEP && b1.starts.length > PRESS_STEP && (!bp.t1 || bp.t1 > bp.press);
  ok('a press dispatched as the build\'s step starts lands in the build, before its swap (control)', inBuild, info.press);
  ok('the press ends the build: no step of it starts after the press', inBuild && bp.pressEnded && after.length === 0, info.press);
  ok(`the press asks for a frame of the pane, which starts within ${PRESS_VSYNCS} vsyncs of the end of the step it came in`, bp.pressAsked && gap != null && gap <= PRESS_VSYNCS * 1000 / 60, info.press);
  ok('no frame up to it draws the carry\'s refinement, and the pane keeps the stop\'s pixels', upTo.every((c) => !c[2]) && hPress === h0, info.press);
  // (the click: lifted where it was pressed)
  const n1 = calls.length;
  const tUp = await ev(`(() => { const el = document.getElementById('overlayL'), r = el.getBoundingClientRect(); const t = performance.now(); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return t - __lbd.t0; })()`);
  const up = await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && ${refinedAfter(n1)}` });
  const callsUp = await ev(`__lbd.calls.slice(${n1})`), hUp = await ev(HASH);
  const refined = callsUp.find((c) => c[2]), buildMs = b1.t1 - b1.at;
  info.click = { settled: up.ok, toRefined: refined ? refined[0] + refined[1] - tUp : null, bound: CARRY_STILL_MS + buildMs, buildMs };
  ok('after a click inside the build, the refined frame is drawn within the still wait and one build\'s time', !!refined && info.click.toRefined <= info.click.bound, info.click);
  await stopAt();
  await settled({ max: WAIT_MS, panes: false, until: `${QUIET} && !!__cmwLandRf().build.t1` });
  info.click.hashes = { click: hUp, fresh: await ev(HASH) };
  ok('its pixels are those of a build begun afresh at the camera: the click lit no marks (no pick between planes)', hUp === info.click.hashes.fresh, info.click);
}
await ev('__cmwSteps({ go: 0, now: true }); 1');
return { pass: fails.length === 0, fails, info };
