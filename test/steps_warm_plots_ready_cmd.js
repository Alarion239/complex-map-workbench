// The colour plots' warm draw at rest (svWarmPlots, GLR.warmColorPlot) is first-press work made after the page's first
// ready, and never ahead of a press that waits behind the gate (#3628): on a first visit's load it would take the main
// thread for a third of a second between load and ready (lavapipe), and ahead of a waiting press it would only put off
// that press's glide, which links and draws its own. On the default page opened fresh in the steps view, every
// GLR.warmColorPlot call recorded from the page's first script ([ms, a press waiting behind the gate, the gauge's
// reading]), and the gauge held (__cmwSteps({ holdJobs: true }), from the moment the hooks are up) until the links have
// landed and QUIET_MS have passed with none pending (or until a warm draw is made):
// - Play pressed before ready: while the press waits (control: it still waits, and no link is pending), no warm draw is
//   made; once the gauge is let go the press's glide moves with no warm draw made between the let-go and its first moved
//   frame; at rest where the play ends, the warm draw is made (__cmwSvWarmPlots().done), every call after that frame made
//   with no press waiting;
// - no press: no warm draw is made before ready; let go, the gauge reads ready with the warm draw not yet made (ready
//   does not wait for it), and the warm draw is then made (control: the default page has a coloured plane to warm),
//   every call after that first ready reading.
// A press after ready finds the warm draw made where the page has rested past it: test/steps_glide_first_key_cmd.js.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the quiet wait: ms with no link pending, past the warm draws' idle window, SV_WARM_IDLE_MS, and an idle callback's)
const QUIET_MS = 6000;
// (from the page's first script: each GLR.warmColorPlot call in __wp, and when a link was last pending, __busyAt)
const REC = `(() => {
  window.__wp = []; window.__busyAt = performance.now();
  let glr;
  const wrap = (G) => {
    if (!G || G.__wpWrap || !G.warmColorPlot) return G;
    const w = G.warmColorPlot;
    G.warmColorPlot = function () {
      let q = null;
      try { q = __cmwSteps(); } catch (e) { q = null; }
      window.__wp.push([Math.round(performance.now()), q ? q.gating : null, q ? q.ready.ready : null]);
      return w.apply(this, arguments);
    };
    G.__wpWrap = true;
    setInterval(() => { if (G.pendingLinks > 0) window.__busyAt = performance.now(); }, 50);
    return G;
  };
  Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => glr, set: (v) => { glr = wrap(v); } });
})()`;
const UP = 'typeof __cmwSteps === "function" && typeof __cmwSvWarmPlots === "function" && !!window.GLR && GLR.ok && __cmwSteps().on';
const QUIET = `(__wp.length > 0 || (GLR.pendingLinks === 0 && performance.now() - __busyAt > ${QUIET_MS}))`;
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
// (the default page opened fresh, the gauge held from the moment the hooks are up, then press(): the wait for the
// links to land and stay quiet, or for a warm draw)
const open = async (tag, press) => {
  const rec = await send('Page.addScriptToEvaluateOnNewDocument', { source: REC });
  try { await goOk(`http://localhost:${PORT}/test.html?ns=${tag}${Date.now()}&view=steps`); } finally {
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier });
  }
  const up = await settled({ max: 60000, only: true, until: UP });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  await ev(`__cmwSteps({ holdJobs: true }), ${press ? '__cmwSteps({ play: true }), ' : ''}1`);
  const q = await settled({ max: 180000, only: true, until: QUIET });
  return Object.assign({ quiet: q.ok }, await ev(`({ wp: __wp.slice(), gating: __cmwSteps().gating, ready: __cmwSteps().ready.ready,
    pending: GLR.pendingLinks, done: __cmwSvWarmPlots().done, x: __cmwSvX() })`));
};
try {
  await view(1440, 900, false, false);
  // ---- Play pressed before ready
  {
    const a = info.press = await open('wpp', true);
    ok('press before ready: the press still waits behind the gate, no link pending (control)', a.quiet && a.gating && a.pending === 0, a);
    ok('press before ready: no warm draw is made while the press waits', a.wp.length === 0, a.wp);
    await ev(`(() => {
      const x0 = __cmwSvX(); window.__mv = null; window.__rel = performance.now();
      const f = () => { if (__cmwSvX() > x0 + 0.001) { window.__mv = performance.now(); return; } requestAnimationFrame(f); };
      requestAnimationFrame(f);
      __cmwSteps({ holdJobs: false });
      return 1;
    })()`);
    const m = await settled({ max: 120000, only: true, until: 'window.__mv != null' });
    const g = a.glide = Object.assign({ moved: m.ok }, await ev('({ rel: Math.round(__rel), mv: Math.round(__mv), wp: __wp.slice() })'));
    ok('press before ready: let go, the press\'s glide moves (control)', g.moved, g);
    ok('press before ready: no warm draw is made between the let-go and the glide\'s first moved frame',
      g.moved && g.wp.filter((c) => c[0] >= g.rel && c[0] <= g.mv).length === 0, g);
    const r = await settled({ max: 180000, only: true, until: '__cmwSteps().play === null && !__cmwSteps().moving && __cmwSvWarmPlots().done' });
    const e = a.end = Object.assign({ rested: r.ok }, await ev('({ x: __cmwSvX(), wp: __wp.slice() })'));
    ok('press before ready: at rest where the play ends, the warm draw is made, with no press waiting',
      e.rested && e.x > 0 && e.wp.filter((c) => c[0] > g.mv).every((c) => c[1] === false), e);
  }
  // ---- no press
  {
    const b = info.noPress = await open('wpn', false);
    ok('no press: the gauge is held and no link is pending (control)', b.quiet && b.ready === false && b.pending === 0, b);
    ok('no press: no warm draw is made before ready', b.wp.length === 0, b.wp);
    await ev(`(() => {
      window.__rd = null;
      const f = () => { if (__cmwSteps().ready.ready) { window.__rd = [Math.round(performance.now()), __cmwSvWarmPlots().done, __wp.length]; return; } setTimeout(f, 20); };
      __cmwSteps({ holdJobs: false }); f();
      return 1;
    })()`);
    const rd = await settled({ max: 120000, only: true, until: 'window.__rd != null' });
    const w = await settled({ max: 120000, only: true, until: '__cmwSvWarmPlots().done' });
    const c = b.after = Object.assign({ ready: rd.ok, made: w.ok }, await ev('({ rd: __rd, wp: __wp.slice() })'));
    ok('no press: let go, the gauge reads ready with the warm draw not yet made', c.ready && !!c.rd && c.rd[1] === false && c.rd[2] === 0, c);
    ok('no press: the warm draw is then made, with a colour plot drawn (control)', c.made && c.wp.length > 0, c);
    ok('no press: every warm draw is made after the gauge\'s first ready reading, none with a press waiting',
      !!c.rd && c.wp.every((x) => x[0] >= c.rd[0] && x[1] === false), c);
  }
} catch (e) { fails.push({ name: 'the suite ran to its end', got: String(e && e.stack || e) }); }

return { pass: fails.length === 0, fails, info };
