// The Sphere's carried sheet copies under the principal sheet's cover (#3585, src/gl/06-carry-globe-mask.js): a copy's
// fragment stage leaves out the pixels the principal sheet, drawn over the copies, covers, and the frame is no other.
// Scenes, the carried mesh's path (z⁵ − 5z, which has no inverse plan, then a root onto the root's plane w2): √ (1 copy)
// and ∛ (2), Everywhere, lines, paths and strokes hidden, on the desk (1440 x 900) at the kit's dpr (ci/browser_suites.js
// runs the suite at 1 and 2). Rows:
// - identity: parked at u in PLACES of the glide from w1 to w2, the left pane with the cover (GLR.copyMask true, a frame
//   that drew one: GLR._copyMask.why null) is byte for byte the pane without it (false); THIN, places near the glide's
//   ends, where the principal sheet's image on the globe is a thin crescent (its edge against the copies the longest);
// - far: the same with the camera at FAR_ZOOM's distance (the app's zoom of the globe, __cmwLandViews({ zoom })), at
//   FAR_PLACES: the globe a quarter of its size, its triangles a few px, so that a copy's triangle can lie wholly in the
//   pixels along the principal sheet's edge, which the cover's margin keeps;
// - tilted: the same with the camera turned by TILT (yaw, pitch, radians: __cmwCam), at PLACES: the principal sheet's
//   edge then seen at a slant, where it covers the globe's far side behind pixels whose near side it leaves to the
//   copies (the cover keeps only the side facing the camera, as the principal sheet's fragment stage does);
// - the copies show: the pane with the cover is not the pane with the copies left out (GLR._carriedCopies.off), so the
//   cover leaves them where the principal sheet does not cover. No copy can lie in front of the principal sheet: each
//   carried draw clears the depth before it (drawCarriedGlobe), so the principal sheet's fragments are tested against
//   its own alone (06-carry-globe-mask.js);
// - cold: on a fresh page with the cover's program held linking (GLR.holdLinks(true, ['carryGCover'])), the steps view
//   is ready (ready.ready: nothing waits for the cover), a frame asks for the cover and draws without it (why 'cold'),
//   byte for byte the pane without it, and the press of a glide (a scrub from the rest plane) draws its frames so;
//   that glide, pressed once the cover is let in and its link asked (held linking), asks no link of the cover from its
//   press to its landing (the press probe, PRESS_PROBE: asked and linking read at the press in its own dispatch and at
//   the landing, and no ask while it is pressed or moves). Its must-fail is a press that asks the cover's link
//   (GLR.warmInverse at the rail's pointerdown);
// - the cover arrives: after ready and a quiet moment, its links have been asked for (GLR._copyMask.asked) and a frame
//   draws it (why null): the optimisation is not dropped. Its must-fail is a page that never lets it in (svWarmCover's
//   GLR.copyCoverAllow left out);
// - hosts: on a fresh page whose links are synchronous (GLR.parallelCompile read as false) or slow (GLR.forceSlowLinks),
//   no link of the cover is ever asked for within HOST_MS after ready and the copies draw whole (svWarmLazy's hosts,
//   #3629). Its must-fail is svWarmCover without that gating;
// - first glide: the page's first glide, once the warm-up queue has ended (wait_kit's warmed) and the cover is linked
//   and drawn (warm), asks no link of the cover and has none linking from its press to its landing (the press probe):
//   asked and linking are the same at both, whatever moment a warm-up after ready lands on. Its longest main-thread task is reported
//   in info (each run's own) beside BUILD_MS, the class threshold of a pipeline's build (#3962), not judged: on llvmpipe
//   a ∛ glide's own frames reached 519 ms at dpr 1 (and 901 at dpr 2) with nothing of the cover in them (#3982);
// - first ready: on every fresh page with the cover not turned off, each link ask of the cover's programs
//   (GLR._copyMask.asked, warmCopyCover's) and each cover drawn (GLR._copyMask.drawn) up to the first frame that reads
//   ready is stamped with the steps view's ready read at that moment (__cmwSteps().ready, svReady peeked), and none
//   came while it was not ready: nothing of the cover runs before the steps view is ready, so it takes no time from a
//   first visit. The stamp is the ask's own, not the next frame's: ready can come, and the cover be let in and asked
//   for, between two frames. At that first frame, with no ask, nothing of the cover links (GLR.pending()), and with no
//   cover drawn, any copies drawn were drawn whole (why 'cold'). Judged on any renderer. Where the scene reads ready
//   before its first frame of copies (copiesAt null), nothing of the cover can come before ready and the row holds by
//   its order. Its must-fail is the cover let in from the page's start (copyCoverCold
//   without its copyCoverAllow check);
// - first visit: READY_PAIRS alternating pairs of fresh pages of √, the cover on and off from before the globe's
//   first frame: the ms from the switch to the Sphere until the steps view is ready, the median of the pairs'
//   differences, reported, not judged (info.firstVisit; a TIMING row of ci/browser_suites.js at FIRST_REPORT_MS, the
//   largest of the medians read plus two of their SDs: +20, -31, -5, -235, -75 and +117 ms at dpr 1 on llvmpipe): one
//   pair spans +-300 ms, and the first-ready row above holds what it measured;
// - cost (after the first glide: the cover linked): costPairs (COST_PAIRS, 6; 10 for the √ scene at dpr 1) alternating pairs of the left pane's frame ms (__cmwTime(1)) parked at u 0.5, with the cover and
//   without: the median of the pairs' differences (the upper of the middle two) below 0, the cover's pass and pyramid
//   counted in, per scene (info.cost, with the median of the CPU ms of the cover's pass, GLR._copyMask.ms): the cells
//   copyMaskOn rests on. Its precondition, judged on any renderer: each "on" sample's frames drew the cover
//   (GLR._copyMask.drawn grew in it, why null; COST_SAMPLE); a sample that did not is a missing value, never a reading,
//   and the cell with one fails. Timed: judged on llvmpipe (or a renderer whose name cannot be read) with the 1-min load
//   average under LOAD_MAX at the pairs' start and end; else noCheck. Its must-fail is a cover made that leaves no
//   triangle out (uCoverAt.w 0 in coverUniforms): +35 / +48 ms a frame at dpr 1 on llvmpipe, so the row is red.
//   The count per cell: the √ scene at dpr 1 reads the smallest saving, so it takes COST_PAIRS_SQRT_DPR1 pairs. Over 8
//   judged runs of 6 pairs its medians were -33.1, +6.7, -22.2, -12.6, -32.9, -30.4, -28.9 and -26.5 ms (median -27.7,
//   SD 13.6): a run's median sits 27.7 / 13.6 = 2.0 SD below 0, so one in 50 reads over 0. The SD of a run's median
//   shrinks as sqrt(6 / n): at 10 pairs it is 13.6 * sqrt(6 / 10) = 10.5 ms, so z = 27.7 / 10.5 = 2.63, about 1 run
//   in 250 over 0. The other cells (the ∛ scene at dpr 1, both scenes at dpr 2: -57 to -170 ms) are resolved at 6.
// Every fresh page but the hosts row's reads as a host the app lets the cover in on (LAZY_HOST: links parallel and not
// slow), so that the rows hold on any renderer; info.host is this renderer's own (on llvmpipe, links are synchronous:
// the app keeps the cover out there, which the hosts row reads).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const { hold, grab, compare, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { warmed } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
const PLACES = [0.25, 0.5, 0.75], THIN = [0.05, 0.95], FAR_ZOOM = 0.25, FAR_PLACES = [0.05, 0.5, 0.95], TILT = { yaw: 0.9, pitch: 0.7 }, COST_PAIRS = 6, COST_PAIRS_SQRT_DPR1 = 10, READY_PAIRS = 5, FIRST_REPORT_MS = 350, BUILD_MS = 500, HOST_MS = 10000;
const QUIET_UNTIL = "window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && !__cmwSteps().play && !(window.__cmwSphere && __cmwSphere().running)";
const quiet = () => settled({ floor: 400, max: 30000, until: QUIET_UNTIL });
const STATE = (n) => ({ steps: [{ type: 'custom', params: { expr: 'z^5-5z', cut: 180 }, on: true }, { type: 'root', params: { n, cut: 180 }, on: true }], shapes: [], srcView: { cx: 0, cy: 0, s: 90 } });
const SCENES = [{ id: '√', n: 2 }, { id: '∛', n: 3 }];
const DRAWN_BY_EV = "(() => { const c = document.createElement('canvas').getContext('webgl2'); const x = c && c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; })()";
// the app's reading of the host, from before the switch: links parallel and not slow, as on the hosts where it lets the
// cover in (svWarmCover), whatever this renderer's (info.host: llvmpipe has no parallel compile)
const LAZY_HOST = "(Object.defineProperty(GLR, 'parallelCompile', { get: () => true, configurable: true }), GLR.forceSlowLinks(false), 1)";
// what of the cover a fresh page did up to its first frame that reads ready, one record each (the first-ready row)
const firstReady = [];
// the scene sc parked at u 0.5 of the glide from w1 to w2, where the copies show (held: GLR.holdLinks' names, set before the steps view's programs start; mask:
// GLR.copyMask from before the globe's first frame) -> the ms from the switch to the Sphere to the steps view's ready.
// From the switch, each link ask of the cover and each cover drawn is stamped with ready at that moment, and a tick each
// frame keeps, at the first that reads ready, those stamps made while not ready (early), the asks, its programs
// linking, the covers drawn and when a frame first drew the copies (copiesAt, null: none before ready) (firstReady,
// when the cover is not turned off)
async function open(sc, held, mask) {
  await loadView('steps', `cmask${Date.now()}`, STATE(sc.n), { lang: 'en' });
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  if (held) need(await ev(`(GLR.holdLinks(true, ${JSON.stringify(held)}), 1)`), 'the hold');
  if (mask != null) need(await ev(`(GLR.copyMask = ${mask}, 1)`), 'the flag');
  info.host = info.host || await ev('({ parallel: GLR.parallelCompile, slow: GLR.slowLinks() })');
  need(await ev(LAZY_HOST), 'the host');
  need(await ev(`(() => { const n = { asked: 0, drawn: 0 }, early = [];
    GLR._copyMask = { why: 'none' }; window.__cmwFirstReady = null;
    for (const k of ['asked', 'drawn']) Object.defineProperty(GLR._copyMask, k, { configurable: true, enumerable: true, get: () => n[k],
      set: (v) => { n[k] = v; if (!window.__cmwFirstReady && !__cmwSteps().ready.ready) early.push([k, Math.round(performance.now() - window.__cmwT0)]); } });
    __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); window.__cmwT0 = performance.now();
    __cmwSteps({ scope: 'all', surf: 'sphere', go: 1, now: true }); __cmwSteps({ park: 1.5 });
    const t0 = performance.now(), copies = {};
    const tick = () => { const c = GLR._copyMask, now = Math.round(performance.now() - t0);
      if (copies.at == null && c.why !== 'none') copies.at = now;
      if (!__cmwSteps().ready.ready) { requestAnimationFrame(tick); return; }
      window.__cmwFirstReady = { at: now, copiesAt: copies.at == null ? null : copies.at, early, asked: c.asked, drawn: c.drawn, why: c.why, linking: GLR.pending().map((p) => p.id).filter((id) => /carryGCover|coverMin/.test(id)) }; };
    requestAnimationFrame(tick); return 1; })()`), 'the scene');
  const r = await settled({ max: 60000, until: `${QUIET_UNTIL} && (window.__cmwReadyMs = window.__cmwReadyMs || performance.now() - window.__cmwT0) > 0` });
  const ms = await ev('window.__cmwReadyMs');
  if (mask !== false) firstReady.push(Object.assign({ scene: sc.id, held: !!held }, await ev('window.__cmwFirstReady')));
  await quiet();
  return r.ok ? ms : null;
}
// the frame parked at u (a still frame of the glide: a held thread is a press, and the cover's warm-up waits for the
// press to end) with the cover on or off (mask) and the copies left out or not (off), kept as tag -> the cover's why
async function frameAt(u, mask, tag, off = false) {
  need(await ev(`(GLR.copyMask = ${mask}, GLR._copyMask = { why: 'none', drawn: 0, asked: GLR._copyMask ? GLR._copyMask.asked || 0 : 0 }, GLR._carriedCopies = ${off ? '{ off: true, scissor: false, drawn: 0 }' : 'null'}, 1)`), 'the mode');
  need(await ev(`(__cmwSteps({ park: ${1 + u} }), __cmwSteps({ x: ${1 + u} }), 1)`), 'the frame');
  await settled({ max: 30000, until: UNHELD });
  ok(`${tag}: the frame is still`, await grab(tag), tag);
  return ev('GLR._copyMask.why');
}
// the cover arriving by itself after ready (svWarmCover lets it in, GLR.warmInverse starts its links and makes its first
// draws at a quiet moment): the wait until its links were asked for (GLR._copyMask.asked, kept from open) and nothing is
// cold or linking -> {settled, asked, why, drawn}: the next frame's, parked at u 0.5 (why null and drawn 1: it drew one)
async function warm() {
  const r = await settled({ max: 30000, until: 'GLR._copyMask.asked > 0 && !GLR.inverseColdWaiting && !GLR.pendingLinks' });
  const asked = await ev('GLR._copyMask.asked'), why = await frameAt(0.5, true, 'warm');
  return { settled: r.ok, asked, why, drawn: await ev('GLR._copyMask.drawn') };
}
// a glide's press probe, put in the page before the press: at the press (pointerdown, in its own dispatch) the cover's
// link asks (GLR._copyMask.asked) and its programs linking; each ask made while the thread is pressed or a glide runs
// (__cmwSteps().anim or play), kept in inMotion; and at the landing (the first ask, or the first frame, with the thread
// let go and no glide running: a release between planes parks the thread there, svLetGo) the asks and the linking
// again, read before any ask the landing lets in
const PRESS_PROBE = `(() => { const c = GLR._copyMask; let n = c.asked || 0;
  const P = window.__cmwPress = { pressed: false, on: false, at: null, inMotion: [], landed: null };
  const moving = () => { const s = __cmwSteps(); return P.pressed || !!s.anim || !!s.play; };
  const linking = () => GLR.pending().map((p) => p.id).filter((id) => /carryGCover|coverMin/.test(id));
  const land = (a) => { if (!P.on) return; P.on = false; P.landed = { asked: a, linking: linking() }; };
  Object.defineProperty(c, 'asked', { configurable: true, enumerable: true, get: () => n,
    set: (v) => { const a = n; n = v; if (!P.on) return; if (moving()) P.inMotion.push(v); else land(a); } });
  const down = () => { P.pressed = true; P.on = true; P.at = { asked: n, linking: linking() }; };
  const watch = () => { if (!P.on) return; if (moving()) { requestAnimationFrame(watch); return; } land(n); };
  const up = () => { P.pressed = false; removeEventListener('pointerdown', down, true); removeEventListener('pointerup', up, true); requestAnimationFrame(watch); };
  addEventListener('pointerdown', down, true); addEventListener('pointerup', up, true); return 1; })()`;
// a glide, a press from the plane 0 to x 1.3 and its release, with the press probe and the main thread's long tasks
// observed. during (async, optional): run while the thread is held -> {asked: [at the press, at the landing], linking:
// [the same], inMotion, tasks, max} (asked and linking null where the probe saw no press or no landing; long tasks in
// ms, null where the page cannot observe them)
async function glide(during) {
  need(await ev(PRESS_PROBE), 'the press probe');
  need(await ev(`(() => { window.__longT = []; try { window.__longObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longT.push(Math.round(e.duration)); }); window.__longObs.observe({ entryTypes: ['longtask'] }); } catch (e) { window.__longT = null; } return 1; })()`), 'the long-task log');
  await hold(1.3, false);
  if (during) await during();
  need(await ev('(window.__svScrubUp(), 1)'), 'the release');
  await settled({ max: 30000, until: 'window.__cmwPress.landed !== null' });
  await quiet();
  const p = await ev('window.__cmwPress'), tasks = await ev('(window.__longObs && window.__longObs.disconnect(), window.__longT)');
  return { asked: p.at && p.landed ? [p.at.asked, p.landed.asked] : null, linking: p.at && p.landed ? [p.at.linking, p.landed.linking] : null,
    inMotion: p.inMotion, tasks, max: tasks && tasks.length ? Math.max(...tasks) : 0 };
}
// the cover's asks and linking unchanged from a glide's press to its landing, and no ask in its motion
const still = (fg) => !!fg.asked && fg.asked[0] === fg.asked[1] && fg.inMotion.length === 0 && JSON.stringify(fg.linking[0]) === JSON.stringify(fg.linking[1]);
// a cost sample: the left pane's frame ms (__cmwTime(1)) with the cover frames drawn in it (GLR._copyMask.drawn's growth)
// and the last frame's why
const COST_SAMPLE = "(() => { const c = GLR._copyMask, d0 = c.drawn, ms = __cmwTime(1).left; return { ms, drew: c.drawn - d0, why: c.why }; })()";
// on llvmpipe (or a renderer whose name cannot be read), where the frame times are judged
const timed = () => !info.drawnBy || /llvmpipe/.test(info.drawnBy);
await view(1440, 900, false, false);
const DPR = await ev('devicePixelRatio');
info.dpr = DPR;
for (const sc of SCENES) {
  await open(sc);
  info.drawnBy = info.drawnBy || await ev(DRAWN_BY_EV);
  // (the section starts once the warm-up queue has ended and the cover is linked and drawn)
  await warmed('true', undefined, { what: sc.id });
  const w = info[`${sc.id}: warm`] = await warm();
  // (its longest task beside BUILD_MS, reported: #3982)
  const fg = info[`${sc.id}: first glide`] = Object.assign(await glide(), { buildMs: BUILD_MS, issue: 3982 });
  ok(`${sc.id}: the first glide, the cover linked, asks no link of the cover and links none (asked and linking unchanged from its press to its landing)`, still(fg) && fg.linking[0].length === 0, fg);
  const g = await ev('(() => { const g = __cmwSvGlobe(0, 0); return { path: g.path, sheets: g.sheets }; })()');
  info[`${sc.id}: glide`] = g;
  ok(`${sc.id}: the frame is the carried mesh's, with its copies`, g.path === 'mesh' && g.sheets === sc.n, g);
  if (!ok(`${sc.id}: the cover arrives after ready: its links asked for at a quiet moment, and a frame draws it`, w.settled && w.asked >= 1 && w.why === null && w.drawn >= 1, w)) continue;
  for (const u of [...PLACES, ...THIN]) {
    const name = `${sc.id}, u ${u}${THIN.includes(u) ? ' (thin)' : ''}`;
    const whyOff = await frameAt(u, false, 'off'), whyOn = await frameAt(u, true, 'on');
    await frameAt(u, true, 'none', true);
    const d = await compare('off', 'on'), shown = await compare('on', 'none');
    info[name] = { whyOff, whyOn, apart: d && d.apart, max: d && d.max, copiesApart: shown && shown.apart };
    ok(`${name}: identity, the pane with the cover is byte for byte the pane without it`, whyOff === 'off' && whyOn === null && !!d && d.apart === 0, info[name]);
    ok(`${name}: the copies show where the principal sheet does not cover (the pane with the cover is not the pane without the copies)`, !!shown && shown.apart > 0, info[name]);
  }
  // far
  need(await ev(`(__cmwLandViews({ zoom: ${FAR_ZOOM} }), 1)`), 'the far camera');
  for (const u of FAR_PLACES) {
    const name = `${sc.id}, far, u ${u}`;
    const whyOff = await frameAt(u, false, 'off'), whyOn = await frameAt(u, true, 'on');
    await frameAt(u, true, 'none', true);
    const d = await compare('off', 'on'), shown = await compare('on', 'none');
    info[name] = { whyOff, whyOn, apart: d && d.apart, max: d && d.max, copiesApart: shown && shown.apart };
    ok(`${name}: identity, the pane with the cover is byte for byte the pane without it`, whyOff === 'off' && whyOn === null && !!d && d.apart === 0, info[name]);
    ok(`${name}: the copies show where the principal sheet does not cover`, !!shown && shown.apart > 0, info[name]);
  }
  need(await ev(`(__cmwLandViews({ zoom: ${1 / FAR_ZOOM} }), 1)`), 'the camera back');
  // tilted
  const cam0 = await ev("__cmwCam('L')");
  need(await ev(`(__cmwCam('L', { yaw: ${TILT.yaw}, pitch: ${TILT.pitch} }), 1)`), 'the tilt');
  for (const u of PLACES) {
    const name = `${sc.id}, tilted, u ${u}`;
    const whyOff = await frameAt(u, false, 'off'), whyOn = await frameAt(u, true, 'on');
    await frameAt(u, true, 'none', true);
    const d = await compare('off', 'on'), shown = await compare('on', 'none');
    info[name] = { whyOff, whyOn, apart: d && d.apart, max: d && d.max, copiesApart: shown && shown.apart };
    ok(`${name}: identity, the pane with the cover is byte for byte the pane without it`, whyOff === 'off' && whyOn === null && !!d && d.apart === 0, info[name]);
  }
  need(await ev(`(__cmwCam('L', { yaw: ${cam0.yaw}, pitch: ${cam0.pitch} }), 1)`), 'the camera back');
  // cost: alternating pairs at u 0.5
  const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after, pairs = [], passMs = [];
  const costPairs = sc.id === '√' && DPR < 2 ? COST_PAIRS_SQRT_DPR1 : COST_PAIRS;
  for (let i = 0; i < costPairs; i++) {
    const t = {};
    for (const m of i % 2 ? [true, false] : [false, true]) {
      await frameAt(0.5, m, 'cost');
      await ev('__cmwTime(1)');
      const smp = await ev(COST_SAMPLE);
      // (an "on" sample whose frames drew no cover is a missing value, never a reading)
      if (m) { t.on = smp.drew > 0 && smp.why === null ? smp.ms : null; passMs.push(await ev('GLR._copyMask.ms')); } else t.off = smp.ms;
    }
    pairs.push(t.on == null ? { on: null, off: +t.off.toFixed(1), d: null } : { on: +t.on.toFixed(1), off: +t.off.toFixed(1), d: +(t.on - t.off).toFixed(1) });
  }
  const missing = pairs.filter((p) => p.d == null).length;
  const load1 = os.loadavg()[0], ds = pairs.map((p) => p.d).filter((d) => d != null).sort((a, b) => a - b), med = ds.length ? ds[Math.floor(ds.length / 2)] : null;
  const ps = passMs.filter((x) => x != null).sort((a, b) => a - b), pass = ps.length ? +ps[Math.floor(ps.length / 2)].toFixed(2) : null;
  const cost = info[`${sc.id}: cost`] = { pairs, med, missing, passMs: pass, copies: (g.sheets || 1) - 1, loads: [+load0.toFixed(2), +load1.toFixed(2)], timed: timed() };
  ok(`${sc.id}, dpr ${DPR}: the cost's precondition, each "on" sample drew the cover (its frames drew one, why null)`, missing === 0, cost);
  const costName = `${sc.id}, dpr ${DPR}: the cover saves frame time, the median of ${costPairs} pairs (on − off) below 0`;
  if (!cost.timed || load0 >= LOAD_MAX || load1 >= LOAD_MAX) noCheck.push(`${costName}: ${med} ms (${cost.timed ? `load ${load0.toFixed(2)} / ${load1.toFixed(2)}, under ${LOAD_MAX}` : `drawn by ${info.drawnBy}`})`);
  else ok(costName, missing === 0 && med < 0, cost);
  need(await ev('(GLR.copyMask = null, GLR._copyMask = null, GLR._carriedCopies = null, 1)'), 'the reset');
}
// first visit
if (DPR < 2) {
  const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after, pairs = [];
  for (let i = 0; i < READY_PAIRS; i++) {
    const t = {};
    for (const m of i % 2 ? [true, false] : [false, true]) t[m ? 'on' : 'off'] = await open(SCENES[0], null, m);
    pairs.push({ on: t.on && Math.round(t.on), off: t.off && Math.round(t.off), d: t.on != null && t.off != null ? Math.round(t.on - t.off) : null });
  }
  const load1 = os.loadavg()[0], ds = pairs.map((p) => p.d).filter((d) => d != null).sort((a, b) => a - b), med = ds.length ? ds[Math.floor(ds.length / 2)] : null;
  info.firstVisit = { pairs, med, loads: [+load0.toFixed(2), +load1.toFixed(2)] };
  const name = `timing: first visit: the steps view's ready on the Sphere with the cover is at most ${FIRST_REPORT_MS} ms later than without it (the median of ${READY_PAIRS} pairs; reported, not gated)`;
  if (!timed() || load0 >= LOAD_MAX || load1 >= LOAD_MAX) noCheck.push(`${name}: ${med} ms (${timed() ? `load ${load0.toFixed(2)} / ${load1.toFixed(2)}, under ${LOAD_MAX}` : `drawn by ${info.drawnBy}`})`);
  else ok(name, med !== null && med <= FIRST_REPORT_MS, info.firstVisit);
  need(await ev('(GLR.copyMask = null, 1)'), 'the reset');
}
// cold: the cover's program held linking on a fresh page
{
  await open(SCENES[0], ['carryGCover']);
  const ready = await ev('__cmwSteps().ready.ready');
  const whyOff = await frameAt(0.5, false, 'coldOff'), whyOn = await frameAt(0.5, true, 'coldOn');
  const d = await compare('coldOff', 'coldOn');
  // the press: a scrub from the rest plane, its frames read as they come, once the cover is let in and its link asked
  // (held linking)
  need(await ev('(window.__cmwColdWhy = [], GLR._copyMask = { why: \'none\', drawn: 0, asked: GLR._copyMask.asked || 0 }, 1)'), 'the log');
  need(await ev('(__cmwSteps({ park: 1 }), 1)'), 'the rest plane');
  await quiet();
  const letIn = (await settled({ max: 30000, until: 'GLR._copyMask.asked > 0' })).ok;
  need(await ev(`(() => { const W = window.__cmwColdWhy, t0 = performance.now(); let last = null;
    const tick = () => { const g = __cmwPaneStatus('L'); if (g && g.t !== last) { last = g.t; W.push(GLR._copyMask.why); } if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else W.done = true; };
    requestAnimationFrame(tick); return 1; })()`), 'the press log');
  // (links: false, the cover's link held, so it stays pending)
  let ended = false, press = null, drawn = null;
  const fg = await glide(async () => {
    ended = (await settled({ max: 10000, until: 'window.__cmwColdWhy.done === true' })).ok;
    press = await ev('window.__cmwColdWhy.filter((w) => w !== \'none\')');
    drawn = await ev('GLR._copyMask.drawn');
  });
  info.cold = { ready, whyOff, whyOn, apart: d && d.apart, press, ended, drawn, pending: await ev('GLR.pendingLinks'), letIn: letIn, glide: fg };
  ok('cold: the steps view is ready while the cover\'s program links (nothing waits for it)', ready === true, info.cold);
  ok('cold: a frame before the cover\'s program has linked draws without the cover, byte for byte the pane without it', whyOff === 'off' && whyOn === 'cold' && !!d && d.apart === 0, info.cold);
  ok('cold: the press draws its frames without the cover', ended && press.length > 0 && press.every((w) => w === 'cold') && drawn === 0, info.cold);
  ok('cold: a glide that starts with the cover let in and not linked asks no link of the cover (asked and linking unchanged from its press to its landing)',
    letIn && still(fg) && fg.asked[0] > 0 && fg.linking[0].some((id) => /carryGCover/.test(id)), info.cold);
  need(await ev('(GLR.holdLinks(false), GLR.copyMask = null, GLR._copyMask = null, 1)'), 'the hold let go');
}
// hosts: links synchronous, then slow, each on a fresh page from before its switch to the Sphere
{
  const hosts = info.hosts = {};
  for (const [k, set] of [['sync', "Object.defineProperty(GLR, 'parallelCompile', { get: () => false, configurable: true })"], ['slow', 'GLR.forceSlowLinks(true)']]) {
    await loadView('steps', `cmaskh${Date.now()}`, STATE(SCENES[0].n), { lang: 'en' });
    await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
    need(await ev(`(${set}, GLR._copyMask = { why: 'none', drawn: 0, asked: 0 }, 1)`), 'the host');
    need(await ev("(__cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSteps({ scope: 'all', surf: 'sphere', go: 1, now: true }), __cmwSteps({ park: 1.5 }), 1)"), 'the scene');
    const r = await settled({ max: 60000, until: QUIET_UNTIL });
    const late = await settled({ max: HOST_MS, until: 'GLR._copyMask.asked > 0' });
    hosts[k] = { ready: r.ok, asked: await ev('GLR._copyMask.asked'), askedWithin: late.ok, why: await frameAt(0.5, true, `host${k}`), linking: await ev("GLR.pending().map((p) => p.id).filter((id) => /carryGCover|coverMin/.test(id))") };
    ok(`hosts, ${k}: no link of the cover is asked for within ${HOST_MS} ms of ready, and the copies draw whole`, hosts[k].ready && hosts[k].asked === 0 && hosts[k].why === 'cold' && hosts[k].linking.length === 0, hosts[k]);
  }
}
// first ready, over every fresh page above with the cover not turned off
info.firstReady = firstReady;
ok('first ready: no link of the cover\'s programs is asked for and no cover drawn while the steps view is not ready (each stamped at its own moment); up to its first frame that reads ready, with none asked nothing links, and with none drawn any copies drew whole (cold)',
  firstReady.length > 0 && firstReady.every((f) => f && f.early.length === 0 && (f.asked > 0 || f.linking.length === 0)
    && (f.drawn > 0 ? f.why === null : f.why === 'cold' || (f.why === 'none' && f.copiesAt === null))), firstReady);
return { pass: fails.length === 0, fails, noCheck, info };
