// The colour plots' warm draw at rest (svWarmPlots, GLR.warmColorPlot, #3628): with no press waiting it is first-press work
// made after the page's first ready (on a first visit's load it would take the main thread between load and ready); a
// press waiting behind the gate when all else is ready has it drawn at once, and its glide starts only once its fence
// has passed, so the pipeline's build waits under the gate's ring, not in the glide's first frame (#3558's rule: no
// pipeline is first built in a frame the user waits on). On a page opened fresh in the steps view (the default page; for the
// presses also Douady–Hubbard as test/steps_glide_first_key_cmd.js has it, and Douady–Hubbard with PLOT_ONE_BLEND's switch
// off from the page's first draw, GLR.plotOneBlend(false)), every
// GLR.warmColorPlot call recorded from the page's first script ([ms, a press waiting behind the gate, the gauge's
// reading]), each draw's pipeline key with the phase it was first drawn in (test/lib/first_keys.js: 'glide' from the
// moment the press's play starts, read off the Play button's change, until it ends), and the gauge held
// (__cmwSteps({ holdJobs: true }), from the moment the hooks are up) until the links have landed and QUIET_MS have
// passed with none pending (or until a warm draw is made):
// - Play pressed before ready: while the press waits (control: it still waits, and no link is pending), no warm draw is
//   made; once the gauge is let go, where the glide's colour plot states are not drawn yet (PLOT_ONE_BLEND off), the warm
//   draw is made and its fence passes (the GLR.gpuDone that follows it) after the let-go and before the play starts, and
//   where the frame at rest has drawn them (PLOT_ONE_BLEND on), no warm draw and no fence come in between (control); no
//   colour plot key (colorPass's) is first drawn while the play runs; at rest where the
//   play ends, the warm draw is made (__cmwSvWarmPlots().done), every call after the glide's first moved frame made with
//   no press waiting;
// - no press (the default page with PLOT_ONE_BLEND off, so the warm draw has a state to draw): no warm draw is made
//   before ready; let go, the gauge reads ready with the warm draw not yet made (ready does not wait for it), and the
//   warm draw is then made (control: the page has a coloured plane to warm), every call after that first ready reading;
// - Play pressed at the gauge's first ready reading, the warm draw not made yet (control; a page where the idle warm
//   draw came first is opened again, up to TRIES times): as for the press before ready, the warm draw and its fence before
//   the play starts with the switch off, neither with it on (control), and no colour plot key first drawn while the play
//   runs.
// The colour plot key rows read green on a build that skips the warm draw ahead of a waiting press while PLOT_ONE_BLEND is
// on: with it on, the frame at rest already draws the plain plot in the state the glide draws it in, so the rest frame
// holds the glide's state. With the switch off, the plain plot at rest is drawn with blending off and only the warm draw
// draws the glide's state: the rows are red first with it off (the scene that turns it off).
// A press after the warm draw at rest: test/steps_glide_first_key_cmd.js.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'));
const TRIES = 3;
// (the quiet wait: ms with no link pending, past the warm draws' idle window, SV_WARM_IDLE_MS, and an idle callback's)
const QUIET_MS = 6000;
// (from the page's first script: each GLR.warmColorPlot call in __wp, and when a link was last pending, __busyAt)
const REC = `(() => {
  window.__wp = []; window.__wpFence = []; window.__busyAt = performance.now();
  let glr, warmed = false;
  const wrap = (G) => {
    if (!G || G.__wpWrap || !G.warmColorPlot) return G;
    const w = G.warmColorPlot;
    G.warmColorPlot = function () {
      let q = null;
      try { q = __cmwSteps(); } catch (e) { q = null; }
      window.__wp.push([Math.round(performance.now()), q ? q.gating : null, q ? q.ready.ready : null]);
      warmed = true;
      return w.apply(this, arguments);
    };
    // (the fence the warm draw's maker asks for next, GLR.gpuDone's: when it passed, in __wpFence)
    const gd = G.gpuDone;
    G.gpuDone = function () {
      const p = gd.apply(this, arguments);
      if (warmed) { warmed = false; p.then(() => window.__wpFence.push(Math.round(performance.now()))); }
      return p;
    };
    G.__wpWrap = true;
    // (a scene with PLOT_ONE_BLEND's switch off: off before the page's first draw)
    if (window.__wpOneBlendOff && G.plotOneBlend) G.plotOneBlend(false);
    setInterval(() => { if (G.pendingLinks > 0) window.__busyAt = performance.now(); }, 50);
    return G;
  };
  Object.defineProperty(globalThis, 'GLR', { configurable: true, enumerable: true, get: () => glr, set: (v) => { glr = wrap(v); } });
})()`;
const UP = 'typeof __cmwSteps === "function" && typeof __cmwSvWarmPlots === "function" && !!window.GLR && GLR.ok && __cmwSteps().on';
const QUIET = `(__wp.length > 0 || (GLR.pendingLinks === 0 && performance.now() - __busyAt > ${QUIET_MS}))`;
// (from the press on: 'glide' from the play's start (__startAt) to its end)
const WATCH = `(() => {
  const btn = document.querySelector('.sv-play');
  window.__startAt = null;
  new MutationObserver((_, o) => {
    const q = __cmwSteps();
    if (window.__startAt == null && q.play !== null) {
      window.__startAt = Math.round(performance.now()); __firstKeys.phase = 'glide';
    } else if (window.__startAt != null && q.play === null) { __firstKeys.phase = 'after'; o.disconnect(); }
  }).observe(btn, { attributes: true, childList: true, subtree: true });
  return 1;
})()`;
// (the keys first drawn while the play ran, each 'by key'; the colour plot's are colorPass's)
const GLIDE_KEYS = "__firstKeys.first.filter((e) => e.phase === 'glide').map((e) => e.by + ' ' + e.k)";
const plotKeys = (l) => l.filter((x) => /^colorPass /.test(x));
// (the scenes the presses are made on: the default page, and Douady–Hubbard as test/steps_glide_first_key_cmd.js has it,
// whose glide draws the colour plot in a state the rest before it does not, set as the hooks come up)
const DH = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
  shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ on: true, type: 'dh', params: { N: 64 } }] };
const DH_SETUP = "__cmwSteps({ scope: 'all' }), __cmwSet('paths', false), __cmwSet('sheets', false), __cmwSteps({ bare: true, T: 0 })";
const SCENES = [{ name: 'default', tag: 'wpd' }, { name: 'Douady–Hubbard', tag: 'wph', state: DH, setup: DH_SETUP },
  { name: 'Douady–Hubbard, PLOT_ONE_BLEND off', tag: 'wpo', state: DH, setup: DH_SETUP, off: true }];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
// (the default page opened fresh, the gauge held from the moment the hooks are up, then press(): the wait for the
// links to land and stay quiet, or for a warm draw)
const open = async (tag, press, sc = null) => {
  const rec = await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__wpOneBlendOff = ${!!(sc && sc.off)};\n${REC}` });
  const ns = `${tag}${Date.now()}`;
  try {
    if (sc && sc.state) {
      await goOk(`http://localhost:${PORT}/gl-helpers.html`);
      await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(sc.state))}); 1`);
    }
    await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  } finally {
    await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier });
  }
  const up = await settled({ max: 60000, only: true, until: UP });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  await ev(`${sc && sc.setup ? `${sc.setup}, ` : ''}__cmwSteps({ holdJobs: true }), ${press ? `${WATCH}, __cmwSteps({ play: true }), ` : ''}1`);
  const q = await settled({ max: 180000, only: true, until: QUIET });
  return Object.assign({ quiet: q.ok }, await ev(`({ wp: __wp.slice(), gating: __cmwSteps().gating, ready: __cmwSteps().ready.ready,
    pending: GLR.pendingLinks, done: __cmwSvWarmPlots().done, x: __cmwSvX(), oneBlend: GLR.plotOneBlend ? GLR.plotOneBlend() : null })`));
};
const keys = await send('Page.addScriptToEvaluateOnNewDocument', { source: firstKeysSource });
try {
  await view(1440, 900, false, false);
  for (const sc of SCENES) {
    // ---- Play pressed before ready
    {
      const a = info[`press ${sc.name}`] = await open(sc.tag + 'p', true, sc);
      ok(`${sc.name}: press before ready: the press still waits behind the gate, no link pending (control)`, a.quiet && a.gating && a.pending === 0, a);
      ok(`${sc.name}: press before ready: no warm draw is made while the press waits`, a.wp.length === 0, a.wp);
      if (sc.off) ok(`${sc.name}: the switch is off (control)`, a.oneBlend === false, a);
      await ev(`(() => {
        const x0 = __cmwSvX(); window.__mv = null; window.__rel = performance.now();
        const f = () => { if (__cmwSvX() > x0 + 0.001) { window.__mv = performance.now(); return; } requestAnimationFrame(f); };
        requestAnimationFrame(f);
        __cmwSteps({ holdJobs: false });
        return 1;
      })()`);
      const m = await settled({ max: 120000, only: true, until: 'window.__mv != null' });
      const g = a.glide = Object.assign({ moved: m.ok }, await ev('({ rel: Math.round(__rel), mv: Math.round(__mv), start: __startAt, fence: __wpFence.slice(), wp: __wp.slice() })'));
      ok(`${sc.name}: press before ready: let go, the press's glide moves (control)`, g.moved, g);
      const gw = g.wp.filter((c) => c[0] >= g.rel && c[0] <= g.start), gf = g.fence.filter((t) => t >= g.rel && t <= g.start);
      if (sc.off) {
        ok(`${sc.name}: press before ready: let go, the glide's colour plot states not drawn yet, the warm draw is made and its fence passes before the play starts`,
          g.moved && g.start != null && gw.length > 0 && gf.length > 0 && g.start <= g.mv, g);
      } else {
        ok(`${sc.name}: press before ready: let go, the glide's colour plot states drawn at rest, no warm draw and no fence come between the let-go and the play's start (control)`,
          g.moved && g.start != null && gw.length === 0 && gf.length === 0, g);
      }
      const r = await settled({ max: 180000, only: true, until: '__cmwSteps().play === null && !__cmwSteps().moving && __cmwSvWarmPlots().done' });
      const e = a.end = Object.assign({ rested: r.ok }, await ev(`({ x: __cmwSvX(), wp: __wp.slice(), keys: ${GLIDE_KEYS} })`));
      ok(`${sc.name}: press before ready: no colour plot key is first drawn while the play runs`, e.rested && plotKeys(e.keys).length === 0, plotKeys(e.keys));
      ok(`${sc.name}: press before ready: at rest where the play ends, the warm draw is made, with no press waiting`,
        e.rested && e.x > 0 && e.wp.filter((c) => c[0] > g.mv).every((c) => c[1] === false), e);
    }
    // ---- Play pressed at the gauge's first ready reading
    {
      const tries = info[`at ready ${sc.name}`] = [];
      let c = null;
      for (let i = 0; i < TRIES && !(c && c.pressedEarly); i++) {
        await open(sc.tag + 'r', false, sc);
        await ev(`(() => {
          window.__pr = null;
          const f = () => {
            if (!__cmwSteps().ready.ready) { setTimeout(f, 5); return; }
            window.__pr = [Math.round(performance.now()), __cmwSvWarmPlots().done];
            if (!window.__pr[1]) { ${WATCH}; __cmwSteps({ play: true }); }
          };
          __cmwSteps({ holdJobs: false }); f();
          return 1;
        })()`);
        const pr = await settled({ max: 120000, only: true, until: 'window.__pr != null' });
        c = Object.assign({ ready: pr.ok }, await ev('({ pr: __pr })'));
        c.pressedEarly = c.ready && !!c.pr && c.pr[1] === false;
        tries.push(c);
      }
      ok(`${sc.name}: press at ready: Play is pressed at the first ready reading with the warm draw not yet made (control)`, c.pressedEarly, tries);
      if (c.pressedEarly) {
        const r = await settled({ max: 180000, only: true, until: '__startAt != null && __cmwSteps().play === null && !__cmwSteps().moving' });
        const d = c.play = Object.assign({ ended: r.ok }, await ev(`({ start: __startAt, fence: __wpFence.slice(), wp: __wp.slice(), keys: ${GLIDE_KEYS} })`));
        const dw = d.wp.filter((x) => x[0] >= c.pr[0] && x[0] <= d.start), df = d.fence.filter((t) => t >= c.pr[0] && t <= d.start);
        if (sc.off) {
          ok(`${sc.name}: press at ready: the glide's colour plot states not drawn yet, the warm draw is made and its fence passes before the play starts`,
            d.start != null && dw.length > 0 && df.length > 0, d);
        } else {
          ok(`${sc.name}: press at ready: the glide's colour plot states drawn at rest, no warm draw and no fence come between the press and the play's start (control)`,
            d.start != null && dw.length === 0 && df.length === 0, d);
        }
        ok(`${sc.name}: press at ready: no colour plot key is first drawn while the play runs`, d.ended && plotKeys(d.keys).length === 0, plotKeys(d.keys));
      }
    }
  }
  // ---- no press
  {
    const b = info.noPress = await open('wpn', false, { off: true });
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
} catch (e) { fails.push({ name: 'the suite ran to its end', got: String(e && e.stack || e) }); } finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: keys.identifier });
}

return { pass: fails.length === 0, fails, info };
