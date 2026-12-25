// A pan or zoom of the plane peels the carried colour as a moving frame (#3868): its frames draw the layers a glide's
// moving frame draws (GLR.carryLayers' moving: PEEL_MOVE's, 1 at opacity 0.85, the next one faded out at the press),
// and the frame at rest after it fades the layers back in over PEEL_FADE_MS, as a glide's arrival does (svViewMoving,
// svPeelMoving, 19-steps-motion.js). Scene: steps_glide_peel's Γ, parked at u 0.5, opacity 0.85, the carried meshes'
// path, settled at rest (FINE). A step towards the glide frame budget (#3402), not the 16.7 ms fix: a pan's frame still
// draws the carried meshes once. Rows, the desk at dpr 1 and 2 (ci/browser_suites.js runs the suite at dpr 1, 2 and
// 2.6, the phone's):
// - R1, cost: a pan's frames (PAN_STEPS moves of the left pane), PAIRS alternating pairs of the frames peeled as moving
//   frames and as at rest (__cmwSteps({ peelMoving: false })): the median of the pairs' differences of the frames'
//   mean ms (renderLeft's, the asker ring's draw entries) is under 0; and the frames peeled as moving take at most
//   PAN_MS[dpr], the largest of the gate machines' quiet runs + 75 ms rounded down to 5 ms. Both judged on llvmpipe
//   (or a renderer whose name cannot be read) with the 1-min load average under LOAD_MAX (ci/perf_busy.js's
//   defaultLoadMax) at the pairs' start (after waiting up to QUIET_MS for it, quietWait) and at every sample up to their end; else they make no
//   check, returned in noCheck;
// - R2, the layers: the frames of a pan, of a wheel zoom and of a pan under Inside regions peel the moving frame's
//   layers (layerN 1, layerMoved) once the press's fade (a layer's, PEEL_FADE_MS) is over, and the frames at rest after
//   them all of theirs (the frame at rest's before the motion: 3 Everywhere, 2 Inside);
// - R3, the frame at rest after the motion: with the view put back where it was (__cmwSet('srcView')) and the fade
//   over, the pane is byte for byte the frame at rest before the motion, for the pan, the wheel zoom and Inside;
// - R4, no pop: with the fades held at their start (peelFade), the first frame at rest after a pan or a wheel zoom is
//   the motion's last frame's picture to 1 level (steps_glide_peel's switch row, for a glide's arrival);
// - R5, the frame after the motion: with nothing else asked, the frames at rest after a pan fade the layers back in
//   (the recheck that asks one frame once the view's motion has ended) within END_MS;
// - R6, a slider is no view motion: the frames of an Opacity drag (#alphaRange's input) peel as at rest, every layer
//   their opacity has (none moved);
// - R7, a wheel's notches: WHEEL_NOTCHES notches NOTCH_MS apart start no fade back between them: every frame from the
//   first notch's to the last notch moved (a wheel's change ends WHEEL_END_MS after the frame that drew it, a drag's
//   VIEW_END_MS). In a window of R7_W x R7_H, whose frames take well under NOTCH_MS on llvmpipe.
// The phone (390 x 844, touch, dpr 2.6) runs R2 and R4 for the pan.
// info: per case the frames' layers and times, the pairs and the loads, the pictures' differences.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const os = process.mainModule.require('os'), BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const PAN_STEPS = 6, PAIRS = 5, END_MS = 5000, WHEEL_NOTCHES = 6, NOTCH_MS = 250, R7_W = 480, R7_H = 360;
// (R1's bar: a pan frame's mean ms peeled as moving, the largest of every quiet run on the gate machines + 75 ms, rounded
// down to 5 ms (llvmpipe, a 4-core Xeon, the 1-min load 0.9-3.9). dpr 2: 612.0, 570.2, 585.5, 648.3, 663.5, 611.2, 668.3,
// 667.7, 685.0, 675, 686.8, 718.2, 677.2, 630.8 (the largest 718.2); dpr 1: 243.8, 265.3, 243.7, 261.3, 243.2, 239.0 (the
// largest 265.3). Each cap is under halfway to the frame peeled as at rest (about 1,060 and 414 ms), so the pair's median
// stays the row's must-fail guard and the cap its ceiling against a regression)
const PAN_MS = { 1: 340, 2: 790 };
const FINE = '__cmwSteps().ready.ready && !__cmwClipWin().pending && __cmwSvFixed() && !__cmwSteps().layerMoved && !__cmwSteps().layerFading && __cmwStripFrame().fine';
const settle = async () => { for (let i = 0; i < 2; i++) { await settled({ max: 180000, until: FINE }); await settled({ max: 30000 }); } };
// (in the page: each frame the pane draws, its time from the start, its layers, whether it moved and faded, and the view's
// motion; pics: the frames' pixels where asked (keep: 'moving', the last moving frame's; 'rest', the first at rest's))
const LOG = (keep) => `(() => { const W = window.__pl = { t0: performance.now(), frames: [], last: null, moving: null, rest: null };
  const c = document.getElementById('canvasL'), px = () => c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const tick = () => { const g = __cmwPaneStatus('L'), s = __cmwSteps(), v = __cmwViewPeel();
    if (g && g.t !== W.last) { W.last = g.t; const f = { t: Math.round(performance.now() - W.t0), n: s.layerN, moved: s.layerMoved, fading: s.layerFading, view: v.moving };
      W.frames.push(f);
      if (${!!keep} && f.moved) W.moving = px();
      if (${!!keep} && !f.moved && W.moving && !W.rest) W.rest = px(); }
    if (performance.now() - W.t0 < 30000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick); return 1; })()`;
const frames = () => ev('window.__pl.frames');
// (the largest level apart of the kept moving and rest pictures, and the pixels apart)
const PICDIFF = `(() => { const W = window.__pl; if (!W.moving || !W.rest) return null; let max = 0, apart = 0;
  for (let i = 0; i < W.moving.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(W.moving[i] - W.rest[i]); if (d) apart++; if (d > max) max = d; }
  return { max, apart }; })()`;
const SNAP = '(() => { const c = document.getElementById(\'canvasL\'); window.__plSnap = c.getContext(\'2d\').getImageData(0, 0, c.width, c.height).data; return 1; })()';
const SAME = '(() => { const c = document.getElementById(\'canvasL\'), a = window.__plSnap, b = c.getContext(\'2d\').getImageData(0, 0, c.width, c.height).data; let apart = 0, max = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d) apart++; if (d > max) max = d; } return { apart, max }; })()';
const paneMid = async () => { const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`); return r; };
// (wheel notches sent in the page, each at its time from the first (ms) on its own timer, dy each: CDP's wheel waits for
// the page's frame, half a second or more on llvmpipe, which would set the notches that far apart; a notch due during a
// frame comes after it, as the browser's own do. Their times from the log's start go in __pl.notches, and NOTCHED is
// true once all have come)
const WHEELS = (x, y, ms, dy) => `(() => { const W = window.__pl, at = document.elementFromPoint(${x}, ${y}), t0 = performance.now(); W.notches = [];
  ${JSON.stringify(ms)}.forEach((m, i) => setTimeout(() => { W.notches.push(Math.round(performance.now() - W.t0));
    at.dispatchEvent(new WheelEvent('wheel', { clientX: ${x}, clientY: ${y}, deltaY: ${JSON.stringify(dy)}[i], deltaMode: 0, bubbles: true, cancelable: true })); }, Math.max(0, t0 + m - performance.now())));
  return 1; })()`;
const NOTCHED = (n) => `window.__pl.notches.length >= ${n}`;
const DRAWN_BY_EV = "(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()";

async function scene(w, h, mobile, scope) {
  await view(w, h, false, mobile);
  const shapes = scope === 'in' ? [{ kind: 'disc', c: [-0.5, 0], r: 1.2, id: 'd1' }] : [];
  await loadView('steps', `panpeel${Date.now()}`, { steps: [{ type: 'gamma', params: {}, on: true }], shapes, srcView: { cx: -0.5, cy: 0, s: 90 } }, { lang: 'en' });
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
  need(await ev(`(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSet('alpha', 0.85), __cmwForceForward(['__svGlide']), __cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true, bare: true }), 1)`), 'the scene');
  await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
  need(await ev('(__cmwSteps({ park: 0.5 }), 1)'), 'the park');
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === 'mesh' && Math.abs(g.u - 0.5) < 1e-6; })()` });
  await settle();
}
// a motion (pan: a drag of the left pane by dx, dy; wheel: n notches of dy) logged, then the pane at rest after it
async function motion(kind, keep, a = 40, b = 25) {
  const [x0, y0] = await paneMid();
  need(await ev(`(__cmwAskRing(true), ${LOG(keep)})`), 'the log');
  if (kind === 'pan') await drag(x0, y0, x0 + a, y0 + b, PAN_STEPS, 16);
  else { need(await ev(WHEELS(x0, y0, [0, 40, 80], [-a, -a, -a])), 'the notches'); await settled({ max: 30000, until: NOTCHED(3), only: true }); }
  const t = await ev('Math.round(performance.now() - window.__pl.t0)');
  return t;
}
// (the pane at rest after a motion within END_MS: no view motion, no recheck kept, the layers at rest's (n) and no fade)
const atRest = async (n) => (await settled({ max: END_MS, until: `(() => { const s = __cmwSteps(); return !__cmwViewPeel().moving && !__cmwViewPeel().armed && s.layerN === ${n} && !s.layerFading && !s.layerMoved; })()`, only: true })).ok;
const sv0 = { cx: -0.5, cy: 0, s: 90 };
// R2 and R3 for one motion: the moving frames peel 1 once the press's fade is over, those at rest after them all the
// layers at rest's; the pane at rest, the view put back, the frame at rest before
async function layersAndRest(name, kind) {
  // (the frame at rest before the motion drawn as R3's after it is, the view put back: the scene's last frame may have
  // been drawn before its last work came in)
  need(await ev(`(__cmwSet('srcView', ${JSON.stringify(sv0)}), 1)`), 'the view');
  await settle();
  const n = await ev('__cmwSteps().layerN');
  await ev(SNAP);
  await motion(kind, false);
  const ended = await atRest(n), F = await frames();
  const inMotion = F.filter((f) => f.moved), faded = inMotion.filter((f) => !f.fading), after = F.filter((f) => !f.moved);
  info[`${name}: frames`] = F;
  info[`${name}: layers at rest`] = n;
  ok(`${name}: R2, the motion's frames peel the moving frame's layer (1) once the press's fade is over, and the frames at rest after it all theirs (${n})`,
    n > 1 && faded.length > 0 && faded.every((f) => f.n === 1) && inMotion.every((f) => f.n <= n) && after.length > 0 && after[after.length - 1].n === n, F);
  ok(`${name}: R5, with nothing else asked the layers have faded back in within ${END_MS} ms`, ended, F.slice(-4));
  need(await ev(`(__cmwSet('srcView', ${JSON.stringify(sv0)}), 1)`), 'the view back');
  await settle();
  const d = info[`${name}: the frame at rest, the view back`] = await ev(SAME);
  ok(`${name}: R3, the view put back and the fade over, the pane is byte for byte the frame at rest before the motion`, d.apart === 0, d);
}
// R4 for one motion: the fades held, the last moving frame against the first at rest
async function noPop(name, kind) {
  need(await ev('(__cmwSteps({ peelFade: 1e9 }), 1)'), 'the fade held');
  await settle();
  await motion(kind, true);
  await settled({ max: END_MS, until: '!!window.__pl.rest', only: true });
  const d = info[`${name}: R4 pictures`] = await ev(PICDIFF);
  ok(`${name}: R4, the fades held at their start, the first frame at rest is the motion's last frame's picture to 1 level`, !!d && d.max <= 1, d);
  need(await ev('(__cmwSteps({ peelFade: null }), 1)'), 'the fade let go');
  need(await ev(`(__cmwSet('srcView', ${JSON.stringify(sv0)}), 1)`), 'the view back');
  await settle();
}

await view(1200, 800, false, false);
const DPR = await ev('devicePixelRatio');
info.dpr = DPR;
if (DPR > 2.2) {
  // the phone
  await scene(390, 844, true, 'all');
  info.drawnBy = await ev(DRAWN_BY_EV);
  await layersAndRest('phone, pan', 'pan');
  await noPop('phone, pan', 'pan');
} else {
  await scene(1200, 800, false, 'all');
  const DRAWN_BY = info.drawnBy = await ev(DRAWN_BY_EV), TIMED = !DRAWN_BY || /llvmpipe/i.test(DRAWN_BY);
  await layersAndRest('desk, pan', 'pan');
  await layersAndRest('desk, wheel zoom', 'wheel');
  await noPop('desk, pan', 'pan');
  await noPop('desk, wheel zoom', 'wheel');
  // R1: the pairs
  {
    const load0 = (await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} })).after;
    const pairs = [];
    const run = async (rest, sign) => {
      need(await ev(`(__cmwSteps({ peelMoving: ${rest ? 'false' : 'null'} }), 1)`), 'the peel');
      await settle();
      const [x0, y0] = await paneMid();
      await ev('(__cmwAskRing(true), 1)');
      await drag(x0, y0, x0 + 30 * sign, y0 + 20 * sign, PAN_STEPS, 16);
      const ring = (await ev('__cmwAskRing(false)')) || [];
      const ms = ring.filter((e) => e.tag === 'draw moving' || e.tag === 'draw').map((e) => e.ms).filter((m) => m != null);
      await atRest(3);
      return ms.length ? ms.reduce((s, m) => s + m, 0) / ms.length : null;
    };
    for (let i = 0; i < PAIRS; i++) {
      const order = i % 2 ? ['rest', 'now'] : ['now', 'rest'], got = {};
      for (const k of order) got[k] = await run(k === 'rest', k === 'now' ? 1 : -1);
      pairs.push({ now: got.now && +got.now.toFixed(1), rest: got.rest && +got.rest.toFixed(1), d: got.now != null && got.rest != null ? +(got.now - got.rest).toFixed(1) : null });
    }
    need(await ev('(__cmwSteps({ peelMoving: null }), 1)'), 'the peel back');
    const load1 = BUSY.sectionLoad(), ds = pairs.map((p) => p.d).filter((d) => d != null).sort((a, b) => a - b), med = ds.length ? ds[Math.floor(ds.length / 2)] : null;
    const nows = pairs.map((p) => p.now).filter((m) => m != null).sort((a, b) => a - b), nowMed = nows.length ? nows[Math.floor(nows.length / 2)] : null;
    info.R1 = { pairs, med, nowMed, loads: [+load0.toFixed(2), +load1.toFixed(2)], bar: PAN_MS[DPR < 2 ? 1 : 2] };
    const why = !TIMED ? `llvmpipe's, the pane draws with ${DRAWN_BY}` : load0 < LOAD_MAX && load1 < LOAD_MAX ? '' : `load ${info.R1.loads.join(' / ')}, under ${LOAD_MAX}`;
    const r1a = `desk, pan: R1, a pan's frames peeled as a moving frame cost less than peeled as at rest: the median of ${PAIRS} pairs' differences under 0 (dpr ${DPR})`;
    const r1b = `desk, pan: R1, a pan's frame takes at most ${info.R1.bar} ms (the median of ${PAIRS} pans; dpr ${DPR})`;
    if (!why) { ok(r1a, med !== null && med < 0, info.R1); ok(r1b, nowMed !== null && nowMed <= info.R1.bar, info.R1); }
    else { noCheck.push(`${r1a}: ${med} ms (${why})`); noCheck.push(`${r1b}: ${nowMed} ms (${why})`); }
    need(await ev(`(__cmwSet('srcView', ${JSON.stringify(sv0)}), 1)`), 'the view back');
    await settle();
  }
  if (DPR < 2) {
    // R6: an Opacity drag peels every layer
    {
      need(await ev(`(__cmwAskRing(true), ${LOG(false)})`), 'the log');
      for (const v of [0.84, 0.83, 0.82, 0.83, 0.84, 0.85]) { await ev(`(() => { const r = document.getElementById('alphaRange'); r.value = ${v}; r.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`); await sleep(40); }
      await settle();
      const F = info['desk, Opacity drag: frames'] = await frames();
      ok('desk, Opacity drag: R6, a slider is no view motion: its frames peel as at rest (none moved, all their layers)', F.length > 1 && F.every((f) => !f.moved && !f.view), F);
    }
  }
  if (DPR < 2) {
    // R7: a wheel's notches, in a small window (R7_W x R7_H): its frames take well under NOTCH_MS, so the notches come
    // NOTCH_MS apart less a frame, and an end window shorter than that lets a frame at rest in between
    await scene(R7_W, R7_H, false, 'all');
    {
      const [x0, y0] = await paneMid(), n = await ev('__cmwSteps().layerN');
      need(await ev(`(__cmwAskRing(true), ${LOG(false)})`), 'the log');
      need(await ev(WHEELS(x0, y0, Array.from({ length: WHEEL_NOTCHES }, (_, i) => i * NOTCH_MS), Array.from({ length: WHEEL_NOTCHES }, (_, i) => (i % 2 ? 30 : -30)))), 'the notches');
      await settled({ max: 30000, until: NOTCHED(WHEEL_NOTCHES), only: true });
      await atRest(n);
      const at = await ev('window.__pl.notches'), F = await frames(), first = F.find((f) => f.t >= at[0] && f.moved);
      const between = first ? F.filter((f) => f.t > first.t && f.t <= at[at.length - 1]) : [];
      info[`desk ${R7_W} x ${R7_H}, wheel notches`] = { at, n, frames: F };
      ok(`desk ${R7_W} x ${R7_H}, ${WHEEL_NOTCHES} wheel notches ${NOTCH_MS} ms apart: R7, no fade back between them (every frame from the first notch's to the last notch moved)`,
        !!first && between.length > 0 && between.every((f) => f.moved), info[`desk ${R7_W} x ${R7_H}, wheel notches`]);
    }
  }
  // Inside regions
  await scene(1200, 800, false, 'in');
  await layersAndRest('desk, Inside, pan', 'pan');
}
return { pass: fails.length === 0, fails, noCheck, info };
