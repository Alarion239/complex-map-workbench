// The steps view's pane-head ⋯ pop-up follows its button when the head lays its row out again: the pop-up hangs under the head with its
// right edge on the head's (or ⋯'s, when that lies further right), as the opening rule places it, and does not reach the Inspector's
// column. Opened at 1440 × 900, then the window narrowed to 1425 (the head's row changes with it). The window is resized as a window is
// (no emulation reset), so the head's row may not change at all. In the steps view (ci/suite_views.js; its page asks ?view=steps through loadView). A command file for a CDP daemon
// (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ST = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'phase' } };
const TOL = 1.5;   // px
// the window's own resize (Playwright's setViewportSize): the page's size alone, with no media or touch emulation set again, which would lay the head out again by itself
const resize = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
const frames = (n) => ev(`new Promise((r) => { let k = ${n}; const t = () => (--k > 0 ? requestAnimationFrame(t) : r(1)); requestAnimationFrame(t); })`);
// the open pop-up's place against its button, the head and the Inspector
const BOXES = (btnSel, popSel) => `(() => {
  const R = (e) => { if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const btn = document.querySelector(${JSON.stringify(btnSel)}), pop = document.querySelector(${JSON.stringify(popSel)}), head = btn && btn.closest('.pane-head');
  return { btn: R(btn), pop: R(pop), head: R(head), insp: R(document.getElementById('propsPanel')), pressed: !!btn && btn.getAttribute('aria-expanded') === 'true' };
})()`;
// the opening rule: the pop-up's right edge on the head's less 6 px, or on the button's right edge when that lies further right
const stands = (tag, b) => {
  ok(`${tag}: the pop-up is open under the head's button`, !!b.pop && !!b.btn, b);
  if (!b.pop || !b.btn || !b.head) return;
  const want = Math.max(b.btn.r, b.head.r - 6);
  ok(`${tag}: its right edge is where the opening rule puts it (${Math.round(want)})`, Math.abs(b.pop.r - want) <= TOL, { want, got: b.pop.r, b });
  if (b.insp && b.insp.l > b.pop.l) ok(`${tag}: it does not reach the Inspector's column`, b.pop.r <= b.insp.l + TOL, b);
};
// the steps view's ⋯ pop-up
const OPT = '.pane-head .opts-btn:not(.pat-btn)';
await view(1440, 900, false, false);
await loadView('steps', 'headpopplaces' + Date.now(), Object.assign({ v3: true, v4: true, v5: true }, ST));
await settled({ max: 30000, until: 'window.__cmwSteps && __cmwSteps().on && !__cmwSteps().moving' });
await settled({ max: 15000, until: `!!document.querySelector('${OPT}')` });
await ev(`document.querySelector('${OPT}').click(), 1`);
await settled({ max: 8000, until: `!!document.querySelector('.disp-pop')`, only: true });
await frames(10);
stands('steps view ⋯, 1440', await ev(BOXES(OPT, '.disp-pop')));
{
  const w0 = await ev(`document.querySelector('${OPT}').closest('.pane-head').getBoundingClientRect().width`);
  await resize(1425, 900);
  const g = await settled({ max: 8000, until: `Math.abs(document.querySelector('${OPT}').closest('.pane-head').getBoundingClientRect().width - ${w0}) > 1`, only: true });
  ok('the steps view head\'s width changed for 1425', g.ok, g);
  await frames(20);
  stands('steps view ⋯, 1425', await ev(BOXES(OPT, '.disp-pop')));
}
return { pass: fails.length === 0, fails, info };
