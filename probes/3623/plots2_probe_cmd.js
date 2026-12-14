const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const READY_MS = 90000;     // the longest the page takes to be ready (a cold shader cache on lavapipe: about 25 s)
const LONG_MS = 1000;       // the longest main-thread task a glide may hold
await view(1200, 800, false, false);
const rested = (i) => `__cmwSteps().stage === ${i} && __cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSvFixed()`;
// the page of saved state st in the steps view, with the recorder installed as soon as the app is up: each GLR.warmInverse
// call with the glide's state and svReady's inverse part (linking: a job's program still links); the most programs waiting
// for their half pipelines in a frame (asked) and in a moving one (askedMoving); the frames at rest whose ready was true
// while one waited (readyCold); the long tasks, each with whether the glide was moving towards its plane when it started
const openScene = async (tag, st) => {
  const ns = 'svhw' + tag + Date.now();
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!window.GLR ` });
  await ev(`(() => {
    const R = window.__hw = { warm: [], asked: 0, askedMoving: 0, readyCold: [], long: [], moving: false, to: null };
    const f = GLR.warmInverse;
    GLR.warmInverse = function (half) {
      const s = __cmwSteps(), inv = s.ready.parts.inverse || null;
      R.warm.push({ half: !!half, anim: !!s.anim, x: +(+s.x).toFixed(3), linking: !!inv && inv.done + (inv.half || 0) < inv.total });
      return f.apply(this, arguments);
    };
    const tick = () => {
      const s = __cmwSteps(), n = GLR.inverseHalfCold ? GLR.inverseHalfCold() : 0;
      R.moving = !!s.anim && s.stage !== R.to;
      R.asked = Math.max(R.asked, n);
      if (s.anim) R.askedMoving = Math.max(R.askedMoving, n);
      if (R.moving && !R.plotsAt) R.plotsAt = { done: window.__cmwSvWarmPlots ? __cmwSvWarmPlots().done : null, warm: R.warm.length, t: Math.round(performance.now()) };
      else if (!s.moving && n > 0 && s.ready.ready && R.readyCold.length < 20) R.readyCold.push({ n, stage: s.stage, x: +(+s.x).toFixed(3) });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push({ ms: Math.round(e.duration), moving: R.moving }); }).observe({ type: 'longtask' }); } catch (e) { R.noLong = String(e); }
    return 1;
  })()`);
};
const linkingRow = async (tag) => {
  const w = info[tag + ' warm'] = await ev('__hw.warm.filter((w) => w.half)');
  ok(`${tag}: no GLR.warmInverse(true) call while a job's program still links`, w.every((x) => !x.linking), w);
};

// ---- steps_opacity's scene, w₁ pressed before the page is ready ----
await openScene('op', { v3: true, v4: true, v5: true, v6: true,
  shapes: [{ id: 's2', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }, { id: 's3', kind: 'disc', c: [1.4, 0], r: 0.3, ci: 1, visible: true }],
  steps: [{ type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } });
await settled({ max: 30000, until: `!!document.querySelector('#svStrip .sv-wholemap')` });
await ev(`document.querySelector('.sv-cp').click(); 1`);
await settled({});
const press = info.press = await ev(`(() => { const r = __cmwSteps().ready; __hw.to = 1; document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); return { ready: r.ready, gating: __cmwSteps().gating }; })()`);
ok('control: w₁ is pressed before the page is ready (behind the Play gate)', press.ready === false && press.gating === true, press);
await settled({ max: READY_MS, until: rested(1) });
const op = info.op = await ev(`({ warmAll: __hw.warm, plotsAt: __hw.plotsAt, stage: __cmwSteps().stage, asked: __hw.asked, long: __hw.long.slice(), noLong: __hw.noLong || null })`);
ok('the press made before ready arrives on w₁', op.stage === 1, op.stage);
ok('no half pipeline is asked for (its glides draw no band)', op.asked === 0, op.asked);
ok(`no main-thread task over ${LONG_MS} ms starts while the glide moves`, !op.noLong && op.long.every((l) => !l.moving || l.ms <= LONG_MS), op.long);
await linkingRow('opacity');

return { pass: fails.length === 0, fails, info };
