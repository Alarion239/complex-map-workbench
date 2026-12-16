// Escape closes an open pop-up from <body> and gives the focus back to the button that opened it (#3699). A pop-up's own Escape
// handler hears only the keys pressed inside it; when its focused control is lost (a layout moves or removes it) the focus falls to
// <body>, and the page-wide Escape closes the pop-up there. The focus then goes to its opener, shown as the keyboard's, and the
// opener reads unpressed. For the three kinds of pop-up: the steps view head's ⋯ display options, Settings (⚙) and a menu (a step's ⋯);
// then for a ⋯ that a layout built again while its pop-up was open: the focus goes to the new ⋯; and with the focus on a page
// control outside the pop-up, Escape closes it and leaves the focus there. Each is opened by the keyboard,
// then the focus is put on <body> in the page (as a lost control leaves it), then a key Escape. The page is focused, as a user's
// is (focus emulation), so :focus-visible follows the keyboard. In the steps view, on a desk (1440 x 900).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
const HEAD_MORE = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const HEADW = `document.querySelector('#paneL .pane-head').getBoundingClientRect().width`;
const POP = `document.querySelector('#popHost > .pop')`;
const KINDS = [
  { tag: "the head's ⋯ display options", btn: HEAD_MORE },
  { tag: 'Settings', btn: `document.getElementById('settingsBtn')` },
  { tag: "a step's ⋯ menu", btn: `document.querySelector('#svStrip .sv-step .sv-more')` },
];
// where the focus is after the Escape: on the opener (or, for a rebuilt ⋯, the head's ⋯ now), shown as the keyboard's, the opener unpressed
const AFTER = (btn) => `(() => { const b = ${btn}, a = document.activeElement; return { pop: !!${POP}, onOpener: !!b && a === b, visible: !!b && a === b && b.matches(':focus-visible'), expanded: b ? b.getAttribute('aria-expanded') : null, active: a ? a.tagName + (a.id ? '#' + a.id : '.' + String(a.className).slice(0, 30)) : null }; })()`;
const openByKey = async (btn) => {
  await settled({ max: 8000, until: `!${POP}`, only: true });
  await ev(`(${btn}.focus(), 1)`);
  await key('Enter');
  return settled({ max: 8000, until: `!!${POP} && !!document.activeElement && ${POP}.contains(document.activeElement)`, only: true });
};
// (the focus put on <body>, as a lost control leaves it)
const toBody = () => ev(`(document.activeElement && document.activeElement.blur(), document.activeElement === document.body)`);

await view(1440, 900, false, false);
await loadView('steps', 'popescbody' + Date.now(), ST);
await settled({ max: 30000, until: 'window.__cmwSteps && __cmwSteps().on && !__cmwSteps().moving' });
await settled({ max: 15000, until: `!!${HEAD_MORE} && !!document.querySelector('#svStrip .sv-step .sv-more')` });
await send('Emulation.setFocusEmulationEnabled', { enabled: true });

for (const k of KINDS) {
  const op = await openByKey(k.btn);
  ok(`${k.tag}: opened by the keyboard, the focus inside it`, op.ok, op);
  const onBody = await toBody();
  ok(`${k.tag}: the focus put on <body> with the pop-up open`, onBody && await ev(`!!${POP}`), { onBody });
  await key('Escape');
  await settled({ max: 4000, until: `!${POP} && document.activeElement !== document.body`, only: true });
  const got = await ev(AFTER(k.btn));
  ok(`${k.tag}: Escape on <body> closes it and gives the focus to its opener, shown as the keyboard's, the opener unpressed`,
    !got.pop && got.onOpener && got.visible && got.expanded !== 'true', got);
}

// a ⋯ built again: the pop-up stays open and is marked as opened from the new ⋯; Escape gives the focus to it
{
  const op = await openByKey(HEAD_MORE);
  await ev(`(window.__peOld = ${HEAD_MORE}, 1)`);
  const onBody = await toBody();
  const w0 = await ev(HEADW);
  await view(1330, 900, false, false);
  const again = await settled({ max: 8000, until: `${HEADW} < ${w0} - 1 && !!${HEAD_MORE} && ${HEAD_MORE} !== window.__peOld && !!${POP}`, only: true });
  ok("a ⋯ built again: the head narrowed and laid its row out with a new ⋯, the pop-up open, the focus on <body>",
    op.ok && onBody && again.ok && await ev('document.activeElement === document.body'), { op, onBody, again, w: [w0, await ev(HEADW)] });
  await key('Escape');
  await settled({ max: 4000, until: `!${POP} && document.activeElement !== document.body`, only: true });
  const got = await ev(AFTER(HEAD_MORE));
  ok("a ⋯ built again: Escape on <body> closes the pop-up and gives the focus to the head's new ⋯, shown as the keyboard's",
    !got.pop && got.onOpener && got.visible && got.expanded !== 'true', got);
}
// the guard: the focus on a page control outside the open pop-up (not <body>), Escape closes the pop-up and the focus stays on that control
{
  const PAGE = `document.getElementById('snapBtn')`;
  const op = await openByKey(HEAD_MORE);
  const on = await ev(`(${PAGE}.focus(), document.activeElement === ${PAGE} && !!${POP})`);
  await key('Escape');
  await settled({ max: 4000, until: `!${POP}`, only: true });
  const got = await ev(`(() => { const a = document.activeElement; return { pop: !!${POP}, stays: a === ${PAGE}, active: a ? a.tagName + (a.id ? '#' + a.id : '.' + String(a.className).slice(0, 30)) : null }; })()`);
  ok("the focus on a page control outside the open pop-up: Escape closes the pop-up and the focus stays on that control",
    op.ok && on && !got.pop && got.stays, { op, on, got });
}
await send('Emulation.setFocusEmulationEnabled', { enabled: false });
return { pass: fails.length === 0, fails, info };
