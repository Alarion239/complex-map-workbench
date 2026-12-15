// The steps view's pane-head ⋯ pop-up (the display options) stays open, and its button stays pressed, when the head lays its row out again
// while the pop-up is open (#2432): right after the view comes up, while the page settles, and when the head's width changes (at 1440, then
// 1380 px). A second press on ⋯ closes it and the button reads unpressed; Escape gives the focus back to it. The relayouts are forced by a
// width change, so each row fails the same way every run. In the steps view (ci/suite_views.js; its page asks ?view=steps through loadView). A command file for a CDP daemon
// (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
// the pop-up and its button's state: the pop-up is there, and the button the head shows is pressed
const STATE = `(() => { const b = ${BTN}; return { pop: !!document.querySelector('.disp-pop'), pressed: !!b && b.getAttribute('aria-expanded') === 'true', shown: !!b && b.isConnected }; })()`;
const stands = async (tag) => {
  const s = await ev(STATE);
  ok(`${tag}: the pop-up is open and the head's button is pressed`, s.pop && s.pressed && s.shown, s);
};
await view(1440, 900, false, false);
// pressed at once after the view comes up, with the page still settling
await loadView('steps', 'headpoprelayouts' + Date.now(), ST);
await settled({ max: 30000, until: 'window.__cmwSteps && __cmwSteps().on && !__cmwSteps().moving' });
await settled({ max: 15000, until: `!!${BTN}` });
await ev(`${BTN}.click(), 1`);
const w = await settled({ max: 8000, until: `${STATE}.pop`, only: true });
ok('pressed right after the view comes up: it opens', w.ok, w);
// (the head laid out again by a width change while the pop-up is open, right after the view came up: forced, not left to the page's own settling)
const HEADW = `document.querySelector('#paneL .pane-head').getBoundingClientRect().width`;
const wSw = await ev(HEADW);
await view(1400, 900, false, false);
const nSw = await settled({ max: 8000, until: `${HEADW} < ${wSw} - 1`, only: true });
ok('right after the view comes up: the head narrowed', nSw.ok, { wSw, nSw });
await settled({ max: 8000, until: `${STATE}.pop && ${STATE}.pressed`, only: true });
await stands('right after the view comes up, the head laid out again');
// Escape (here, after that relayout) closes it and gives the focus back to the head's button, the one the head shows
await ev(`document.querySelector('.disp-pop').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 1`);
const esc = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && document.activeElement === ${BTN}`, only: true });
ok('Escape closes it and the focus is on the head\'s button', esc.ok, esc);
await ev(`${BTN}.click(), 1`);
await settled({ max: 8000, until: `${STATE}.pop`, only: true });
// at rest, the head's width changes: its row is laid out again with the pop-up open
await stands('at rest');
const w0 = await ev(HEADW);
await view(1380, 900, false, false);
const nw = await settled({ max: 8000, until: `${HEADW} < ${w0} - 1`, only: true });
ok('the head narrowed', nw.ok, { w0, nw });
await settled({ max: 8000, until: `${STATE}.pop && ${STATE}.pressed`, only: true });
await stands('after the head narrowed');
// a press on the head's button then closes the pop-up (it opens at the first press, closes at the second)
await ev(`${BTN}.click(), 1`);
const g = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && ${BTN}.getAttribute('aria-expanded') === 'false'`, only: true });
ok('a second press closes it and the button reads unpressed', g.ok, g);
// Escape, then the head lays its row out again (#3690): a width change fits the head (svFitHead), which builds the row and a new ⋯ in
// place of the one Escape focused, and the new ⋯ takes the focus, shown as the old one's was (:focus-visible). Twice: an Escape
// dispatched in the page (the kit's escIn), with the page not focused, so no focusin reaches the app's focus keeper; then a key
// Escape, which focuses the page, the old ⋯ shown as the keyboard's
const escThenRebuild = async (how, width) => {
  await ev(`${BTN}.click(), 1`);
  const re = await settled({ max: 8000, until: `${STATE}.pop`, only: true });
  ok(`${how}: at rest it opens again`, re.ok, re);
  if (how === 'key') await key('Escape'); else await escIn('.disp-pop');
  const back = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && document.activeElement === ${BTN}`, only: true });
  const was = await ev(`(window.__hpOld = ${BTN}, { visible: ${BTN}.matches(':focus-visible'), pageFocused: document.hasFocus() })`);
  ok(`${how}: Escape closes it and the focus is on the head's ⋯${how === 'key' ? ", shown as the keyboard's" : ''}`, back.ok && (how !== 'key' || was.visible), { back, was });
  const w1 = await ev(HEADW);
  await view(width, 900, false, false);
  const rebuilt = await settled({ max: 8000, until: `${HEADW} < ${w1} - 1 && !!${BTN} && ${BTN} !== window.__hpOld`, only: true });
  ok(`${how}: the head narrowed and laid its row out again with a new ⋯`, rebuilt.ok, { w1, rebuilt });
  const now = await ev(`(() => { const a = document.activeElement, b = ${BTN}; return { onNew: !!b && a === b, visible: !!b && a === b && b.matches(':focus-visible'), active: a ? a.tagName + '.' + String(a.className).slice(0, 40) : null }; })()`);
  ok(`${how}: Escape, then the head lays its row out again: the head's new ⋯ has the focus, shown as the old one was`, now.onNew && now.visible === was.visible, { was, now });
};
await escThenRebuild('in-page', 1340);
await escThenRebuild('key', 1300);
return { pass: fails.length === 0, fails, info };
