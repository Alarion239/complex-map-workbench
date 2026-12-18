// A frame a click asks for is drawn at once while a warm-up's draw is on the GPU (#3753): the render loop defers a frame
// nothing asked for while a warm fence is pending (warmDefers, up to WARM_DEFER_MAX_MS, 2 s), and a click, which is how
// assistive technology activates a control (a screen reader's Enter or Space, a switch, voice control: a lone click, no
// pointer or key events), counts as an ask (clickInT) without counting as an input for the waits for a quiet page
// (lastInputT). The steps view on a circle at rest, a warm fence held pending (GLR.warmFenceTest's stuck fence, made by
// GLR.warmFence) and no input for WARM_INPUT_MS:
// - the circle's eye button activated by el.click() alone, RUNS times: the left pane's next frame comes within CLICK_MS of
//   the click (without clickInT it waits out the deferral, about 2 s);
// - the click moves the click's time (__cmwInputAt().click) and not the input's (lastInputT), which the warm-up's waits read;
// - control: with the fence pending and no click, the frame a render asks for is deferred (none within CLICK_MS).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const RUNS = 6;
// (the bar on a click's frame, ms: the largest of 24 runs (4 pages of RUNS) on llvmpipe, Vulkan 1.4.318, 102.6, and 75,
// rounded down to a multiple of 5)
const CLICK_MS = 175;
const QUIET_MS = 600;        // longer than WARM_INPUT_MS (500): no input this long before each try
const CAP_MS = 6000;         // the held fence's cap, longer than a try
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;

// (one try: a held warm fence, a quiet page, then act (a page expression) at t0 -> ms to the left pane's next frame, or
// null when none came within CAP_MS / 2)
const tryOnce = async (act) => {
  await settled({ max: 60000, until: `!GLR.warmPending() && ${drawn}` });
  await ev(`(GLR.warmFenceTest({ stuck: true, cap: ${CAP_MS} }), GLR.warmFence(), 1)`);
  await ev(`new Promise((r) => setTimeout(r, ${QUIET_MS}))`);
  const r = await ev(`new Promise((res) => { const g0 = __cmwPaneStatus('L').t, t0 = performance.now(), held = GLR.warmPending();
    ${act};
    const at = __cmwInputAt();
    const tick = () => { const g = __cmwPaneStatus('L'); if (g && g.t > g0 && g.t >= t0) res({ ms: +(g.t - t0).toFixed(1), held, at, t0 });
      else if (performance.now() - t0 > ${CAP_MS / 2}) res({ ms: null, held, at, t0 }); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); })`);
  await ev('(GLR.warmFenceTest({}), 1)');
  return r;
};

try {
  await view(1200, 800, false, false);
  await loadView('steps', 'wdclick' + Date.now(), { alpha: 0.85, shapes: [{ id: 'c1', kind: 'circle', c: [0, 0], r: 0.5, ci: 0, visible: true }], steps: [{ type: 'pown', params: { n: 2 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 }, nextId: 50 }, { lang: 'en' });
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && typeof __cmwInputAt === 'function' && !!document.querySelector('#shapeList .icon-btn.eye') && ${drawn}` });
  await ev(`__cmwSteps({ go: 0, now: true }), 1`);
  await settled({ max: 120000, until: `!__cmwSteps().moving && ${drawn}` });

  // (control: a render asked for by no input, __cmwSteps's fixPx, which asks for the left pane's frame, waits while the
  // fence is held)
  const ctl = info.control = await tryOnce('__cmwSteps({ fixPx: null })');
  const clicks = info.clicks = [];
  for (let k = 0; k < RUNS; k++) clicks.push(await tryOnce(`document.querySelector('#shapeList .icon-btn.eye').click()`));
  const ms = clicks.map((c) => c.ms);
  info.largest = ms.every((x) => x != null) ? Math.max(...ms) : null;
  ok('control: each try had the warm fence pending at its act', [ctl, ...clicks].every((c) => c.held), [ctl, ...clicks].map((c) => c.held));
  ok(`control: with the fence held and no input, the frame a render asks for is deferred past ${CLICK_MS} ms`, ctl.ms === null || ctl.ms > CLICK_MS, ctl);
  ok(`a click alone (el.click(), no pointer or key events) is drawn within ${CLICK_MS} ms, each of ${RUNS}`, ms.every((x) => x != null && x <= CLICK_MS), ms);
  ok('a click moves the click time, not the input time the warm-up waits read', clicks.every((c) => c.at.click >= c.t0 && c.at.input < c.t0), clicks.map((c) => c.at));
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
