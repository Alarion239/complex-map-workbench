// The steps view's pane-head ⋯ pop-up (the display options) stays open, and its button stays pressed, when the head lays its row out again
// while the pop-up is open (#2432): right after the view comes up, while the page settles, and when the head's width changes (at 1440, then
// 1380 px), where it still hangs under the head's ⋯ as the opening rule puts it (#3700). A second press on ⋯ closes it and the button
// reads unpressed; Escape gives the focus back to it. The relayouts are forced by a width change, so each row fails the same way every
// run. In the steps view (ci/suite_views.js; its page asks ?view=steps through loadView). A command file for a CDP daemon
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
// where the pop-up hangs and where the opening rule puts it, by the head's button as it is now (placeFootPop): under the head, its
// right edge on the head's right edge less 6 px, or on the button's when that lies further right, kept 12 px inside the window
const PLACE = `(() => { const p = document.querySelector('.disp-pop'), b = ${BTN}; if (!p || !b) return null;
  const r = b.getBoundingClientRect(), hr = b.closest('.pane-head').getBoundingClientRect(), pr = p.getBoundingClientRect(), pw = p.offsetWidth, ph = p.offsetHeight;
  const left = Math.max(12, Math.min(innerWidth - pw - 12, Math.max(r.right, hr.right - 6) - pw)), top = Math.max(12, Math.min(innerHeight - ph - 12, r.bottom + 6));
  return { left: Math.round(left), top: Math.round(top), at: [Math.round(pr.left), Math.round(pr.top)], d: Math.max(Math.abs(pr.left - left), Math.abs(pr.top - top)) }; })()`;
const placed = async (tag) => {
  // (the pop-up's own animations over: a fade or a slide would move its box)
  await ev(`(async () => { const p = document.querySelector('.disp-pop'); if (p) await Promise.all(p.getAnimations({ subtree: true }).filter((a) => a.effect && a.effect.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => 0))); return 1; })()`);
  const at = await ev(PLACE);
  ok(`${tag}: the pop-up hangs under the head's ⋯ where the opening rule puts it`, !!at && at.d <= 2, at);
  return at;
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
await placed('after the head narrowed');
// a press on the head's button then closes the pop-up (it opens at the first press, closes at the second)
await ev(`${BTN}.click(), 1`);
const g = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && ${BTN}.getAttribute('aria-expanded') === 'false'`, only: true });
ok('a second press closes it and the button reads unpressed', g.ok, g);
// Escape, then the head lays its row out again (#3690): a width change fits the head (svFitHead), which lays the row out again and keeps
// the ⋯ Escape focused (#3700), and that ⋯ keeps the focus, shown as it was (:focus-visible). Twice: first with an
// Escape dispatched in the page (the kit's escIn) on a page that is not focused, the suites' case: no focus events, so the app's focus
// keeper hears no focusin; then, with focus emulated (below), a key Escape, a user's page: the ⋯ shown as the keyboard's
const escThenRelayout = async (how, width) => {
  await ev(`${BTN}.click(), 1`);
  const re = await settled({ max: 8000, until: `${STATE}.pop`, only: true });
  ok(`${how}: at rest it opens again`, re.ok, re);
  if (how === 'key') await key('Escape'); else await escIn('.disp-pop');
  const back = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && document.activeElement === ${BTN}`, only: true });
  const was = await ev(`(window.__hpOld = ${BTN}, { visible: ${BTN}.matches(':focus-visible'), pageFocused: document.hasFocus() })`);
  ok(`${how}: Escape closes it and the focus is on the head's ⋯${how === 'key' ? ", shown as the keyboard's" : ''}`, back.ok && (how !== 'key' || was.visible), { back, was });
  const w1 = await ev(HEADW);
  await view(width, 900, false, false);
  const kept = await settled({ max: 8000, until: `${HEADW} < ${w1} - 1 && ${BTN} === window.__hpOld`, only: true });
  ok(`${how}: the head narrowed and laid its row out again, keeping its ⋯`, kept.ok, { w1, kept });
  const now = await ev(`(() => { const a = document.activeElement, b = ${BTN}; return { onIt: !!b && a === b, visible: !!b && a === b && b.matches(':focus-visible'), active: a ? a.tagName + '.' + String(a.className).slice(0, 40) : null }; })()`);
  ok(`${how}: Escape, then the head lays its row out again: the head's ⋯ keeps the focus, shown as it was`, now.onIt && now.visible === was.visible, { was, now });
};
await escThenRelayout('in-page', 1340);
// (from here the page is focused, as a user's is: focus events, and so :focus-visible and the focus keeper's focusin, reach it, until
// the rows end)
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
// Opened by the keyboard, the focus on a control inside it, the head lays its row out again (a width change) with the same controls
// lent: the pop-up is kept, the same one around the same controls (#3700), and the control keeps the focus, shown as the keyboard's;
// then a key Escape gives it to the head's ⋯, shown as the keyboard's (#3690). On the focused page, a user's case. Three widths, each
// must hold
const keptInside = [];
for (const width of [1330, 1315, 1300]) {
  await ev(`(${BTN}.focus(), 1)`);
  await key('Enter');
  const op = await settled({ max: 8000, until: `${STATE}.pop && !!document.activeElement && document.querySelector('.disp-pop').contains(document.activeElement)`, only: true });
  await ev(`(window.__hpPop = document.querySelector('.disp-pop'), window.__hpIn = document.activeElement, 1)`);
  const w2 = await ev(HEADW);
  await view(width, 900, false, false);
  const kept = await settled({ max: 8000, until: `${HEADW} < ${w2} - 1 && document.querySelector('.disp-pop') === window.__hpPop`, only: true });
  const at = await placed(`opened by the keyboard, the head laid out again at ${width}`);
  const inside = await ev(`(() => { const a = document.activeElement, p = document.querySelector('.disp-pop'); return { same: a === window.__hpIn, inPop: !!p && p.contains(a), visible: !!a && a.matches(':focus-visible'), active: a ? a.tagName + (a.id ? '#' + a.id : '.' + String(a.className).slice(0, 30)) : null }; })()`);
  await key('Escape');
  const out = await settled({ max: 8000, until: `!document.querySelector('.disp-pop') && document.activeElement === ${BTN}`, only: true });
  const vis = await ev(`${BTN}.matches(':focus-visible')`);
  keptInside.push({ width, op: op.ok, kept: kept.ok, at, w: [w2, await ev(HEADW)], inside, out: out.ok, vis });
}
ok("opened by the keyboard, the head laid out again around it: the pop-up is kept, the focused control keeps the focus in it, shown as the keyboard's, and a key Escape gives it to the head's ⋯, shown as the keyboard's (at 1330, 1315 and 1300 px)",
  keptInside.every((r) => r.op && r.kept && r.inside.same && r.inside.visible && r.out && r.vis), keptInside);
await escThenRelayout('key', 1290);
await send('Emulation.setFocusEmulationEnabled', { enabled: false });
return { pass: fails.length === 0, fails, info };
