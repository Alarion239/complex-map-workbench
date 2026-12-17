// An Escape on a focused menu item, pressed three ways (test/cdp_kit README, #3664). On the Cauchy example in the steps view, with
// a message (toast) up and a step's ⋯ menu open, its first item focused (the menu's own Esc handler, 10-tools-menus.js, takes the
// key with preventDefault; the message's, 15-examples-guide.js, closes it only for a key no handler took, defaultPrevented false):
// - control: an in-page KeyboardEvent without cancelable on the item closes the menu and the message too (its preventDefault is
//   lost, so the message's handler finds the key untaken);
// - a real key, key('Escape') through the browser's input, closes the menu and leaves the message up;
// - escIn() (the kit's in-page Escape, cancelable and bubbling) does as the real key does, and answers that a handler took it.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const waited = (name) => (r) => { ok(name, !!(r && r.ok), r); return r; };
const STATE = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const MSG = 'A message under the menu';
const LONG_MS = 600000, GONE_MS = 2000;
const UP = `!!document.querySelector('#toastHost .toast:not(.toast-out)')`;
const ITEM = '#popHost .pop.menu .mi:not([disabled])';
await view(1200, 800, false, false);
await loadView('steps', 'kitesc' + Date.now(), STATE, { lang: 'en' });
await settled({ until: `typeof __cmwExample === 'function' && typeof __cmwToast === 'function' && I18N.lang === 'en'` }).then(waited('the page is up'));
const ir = exampleNames().findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
ok('the Cauchy example exists', ir >= 0, ir);
await ev(`__cmwExample(${ir})`);
await settled({ max: 60000, until: `__cmwSteps().ready.ready && document.querySelectorAll('#svStrip .sv-step .sv-more').length >= 2` }).then(waited('the steps view is ready'));
// (a message held up, then step 2's ⋯ menu open with its first item focused)
const open = async (how) => {
  await ev(`(document.querySelectorAll('#toastHost .toast').forEach((t) => t.remove()), __cmwToast(${JSON.stringify(MSG)}, 'Undo', { ms: ${LONG_MS} }), 1)`);
  await settled({ max: 5000, panes: false, until: UP }).then(waited(`${how}: the message shows`));
  await ev(`(document.querySelector('#svStrip .sv-step[data-k="2"] .sv-more').click(), 1)`);
  await settled({ max: 5000, panes: false, until: `!!document.querySelector(${JSON.stringify(ITEM)})` }).then(waited(`${how}: the menu opens`));
  return ev(`(() => { const b = document.querySelector(${JSON.stringify(ITEM)}); b.focus(); return document.activeElement === b; })()`);
};
// (after the key: the menu closed, then whether the message leaves within GONE_MS, a wait whose end is the answer: it is
// still up when the wait runs out)
const after = async (how) => {
  const shut = await settled({ max: 5000, panes: false, until: `!document.querySelector('#popHost > *')` });
  const gone = await settled({ max: GONE_MS, only: true, panes: false, until: `!(${UP})` });
  return info[how] = Object.assign(info[how] || {}, { menuClosed: shut.ok, messageUp: !gone.ok });
};

// control: an in-page Escape that is not cancelable
let focused = await open('not cancelable');
// (cancelable: false on purpose: this row shows what an in-page Escape that is not cancelable does)
await ev(`(document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: false })), 1)`);
let r = await after('not cancelable');
ok('control: an in-page Escape that is not cancelable, on the focused item, closes the menu and the message too', focused && r.menuClosed && !r.messageUp, r);

// a real key
focused = await open('key');
await key('Escape');
r = await after('key');
ok('a real Escape on the focused item closes the menu and leaves the message up', focused && r.menuClosed && r.messageUp, r);

// the kit's in-page Escape
focused = await open('escIn');
const took = await escIn();
r = await after('escIn');
r.took = took;
ok('escIn() on the focused item does as the real key does: the menu closes, the message stays, and a handler took the key', focused && r.menuClosed && r.messageUp && took === true, r);

await ev(`document.querySelectorAll('#toastHost .toast').forEach((t) => t.remove()), 1`);
return { pass: fails.length === 0, fails, info };
