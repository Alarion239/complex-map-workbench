// A chain that __cmwExample loads is adopted at the left pane's next render, which gives the steps view the chain's own view (for
// this example, the scope inside the regions: 'in'). A choice made between the load and that render (the Scope switch, the hook, a
// tour step) is held by the page and is the one shown once the chain is adopted (#2892, #2919: the choice hold, which
// steps_choice_held covers for every kind of choice); H.adopted (test/cdp_kit/cdpd.js) waits for the adoption, so a suite that
// reads the adopted state does not read the page before it:
//   - control: a scope set before the render, with no wait, is kept by the adoption. The page's animation frames are held until the
//     scope is set (and PAUSE_MS has passed, longer than any delay a slow runner makes between two calls), so the control does not
//     depend on how fast the calls are, and the scope is set while the chain is not yet adopted (the row for that). A frame that the
//     page asked for before the hold is not held (the page asks for one frame at a time, and while it is pending asks for no other):
//     it is let through, DRAIN, before the example is loaded, or it would render the loaded chain and adopt it before the scope is
//     set;
//   - the page's animation frames are held back LATE_MS, so that the render comes after the suite's next call: the scope set after
//     adopted() is still there when the page is quiet.
// It runs in the steps view. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const LATE_MS = 400, PAUSE_MS = 1500, EXAMPLE = 1, SET = 'all';   // (SET: a scope other than the example's own, 'in')
await view(1440, 900, false, false);
await load('kitadopted' + Date.now(), { shapes: [], steps: [] });
// the scope after the example and a set of SET: with the frames held until the set (the control, no wait), or late by LATE_MS while the
// suite waits for the adoption
const HOLD = `(() => { const raf = window.requestAnimationFrame.bind(window); window.__rafOrig = window.__rafOrig || raf; window.__rafQ = []; window.requestAnimationFrame = (f) => (window.__rafQ.push(f), 0); return 1; })()`;
const LATE = `(() => { const raf = window.requestAnimationFrame.bind(window); window.__rafOrig = window.__rafOrig || raf; window.requestAnimationFrame = (f) => setTimeout(() => window.__rafOrig(f), ${LATE_MS}); return 1; })()`;
// two frames of the browser's own, which a frame asked for before the hold is one of: after them the page has none pending, and what it asks for is held
const DRAIN = `new Promise((r) => window.__rafOrig(() => window.__rafOrig(() => r(1))))`;
const RELEASE = `(() => { window.requestAnimationFrame = window.__rafOrig; for (const f of (window.__rafQ || []).splice(0)) window.__rafOrig(f); return 1; })()`;
const scopeAfter = async (waitForAdoption) => {
  await ev(waitForAdoption ? LATE : HOLD);
  if (!waitForAdoption) await ev(DRAIN);
  try {
    await ev(`__cmwExample(${EXAMPLE}), 1`);
    if (waitForAdoption) await adopted(); else await sleep(PAUSE_MS);
    if (!waitForAdoption) info.adoptedAtSet = await ev('__cmwSteps().adopted');
    await ev(`__cmwSteps({ scope: '${SET}' }), 1`);
    if (!waitForAdoption) await ev(RELEASE);
    await settled({ until: `__cmwSteps().adopted`, max: 60000 });
  } finally { await ev(RELEASE); }
  await settled({ max: 30000 });
  return ev('__cmwSteps().scope');
};
info.control = await scopeAfter(false);
ok('control: the chain is not yet adopted when the scope is set', info.adoptedAtSet === false, info.adoptedAtSet);
ok('control: a scope set right after the example, with no wait, is kept by its adoption', info.control === SET, info.control);
info.waited = await scopeAfter(true);
ok('the scope set after adopted() is kept', info.waited === SET, info.waited);
return { pass: fails.length === 0, fails, info };
