// A chain that __cmwExample loads is adopted at the left pane's next render, which gives the steps view the chain's own view
// (__cmwSteps().adopted turns true). H.adopted (test/cdp_kit/cdpd.js) waits for that, so a suite that reads the adopted state does not
// read the page before it. (What the page does with a choice made before the adoption is steps_choice_held's; it keeps it since
// #2892 and #2919, so a scope set after the example no longer tells a kit that waits from one that does not.) This suite checks the
// kit's promise:
//   - the page's animation frames are held back LATE_MS, longer than any delay a slow runner makes between two calls, so that the
//     render comes after the suite's next calls: the chain is not yet adopted just after __cmwExample (the premise, a row of its own);
//   - it is adopted the moment adopted() returns (red when adopted() returns without waiting).
// A frame that the page asked for before the delay is not delayed (the page asks for one frame at a time, and while it is pending asks
// for no other): it is let through, DRAIN, before the example is loaded, or it would render the loaded chain and adopt it before the
// premise is read.
// It runs in the steps view. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const LATE_MS = 1500, EXAMPLE = 1;
await view(1440, 900, false, false);
await load('kitadopted' + Date.now(), { shapes: [], steps: [] });
const LATE = `(() => { const raf = window.requestAnimationFrame.bind(window); window.__rafOrig = window.__rafOrig || raf; window.requestAnimationFrame = (f) => setTimeout(() => window.__rafOrig(f), ${LATE_MS}); return 1; })()`;
// two frames of the browser's own, which a frame asked for before the delay is one of: after them the page has none pending, and what it asks for is late
const DRAIN = `new Promise((r) => window.__rafOrig(() => window.__rafOrig(() => r(1))))`;
const RESTORE = `(() => { window.requestAnimationFrame = window.__rafOrig; return 1; })()`;
await ev(LATE);
await ev(DRAIN);
try {
  await ev(`__cmwExample(${EXAMPLE}), 1`);
  info.adoptedAtLoad = await ev('__cmwSteps().adopted');
  await adopted();
  info.adoptedAfterWait = await ev('__cmwSteps().adopted');
} finally { await ev(RESTORE); }
ok('the chain is not yet adopted just after the example is loaded (the premise: the frames are late)', info.adoptedAtLoad === false, info.adoptedAtLoad);
ok('the chain is adopted the moment adopted() returns', info.adoptedAfterWait === true, info.adoptedAfterWait);
return { pass: fails.length === 0, fails, info };
