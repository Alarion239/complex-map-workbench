// The steps view's chip menus: every request for a step's menu raises it, however soon after another menu, and the touch long
// press that raises one is not raised twice. A request is a right click on a chip, its ⋯ button, the ContextMenu key on it, or a
// long press (450 ms, then the browser's own contextmenu for the same press).
// On the Cauchy example's three chips, on a desk (1200 x 800), in the same task as the choice made in step 1's menu:
// - a right click on step 2's chip opens step 2's menu;
// - the ⋯ button of step 3 opens step 3's menu;
// - the ContextMenu key on step 2's chip opens step 2's menu.
// On a phone (390 x 844):
// - a long press on step 1's chip raises its menu once: the contextmenu the browser fires for the same press neither raises
//   it again nor closes it;
// - a long press on step 2's chip after the first menu is closed raises step 2's menu.
// A command file for a CDP daemon; prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const STATE = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const smgNames = async () => ev(`(() => { const out = []; for (let i = 0; i < 80; i++) { try { __cmwExample(i); } catch (e) { break; } const l = document.querySelector('#examplesBtn .exlabel'); out.push(l ? l.textContent : ''); } return out; })()`);
const smgLoad = async (w, h, phone, tag) => {
  await view(w, h, false, phone);
  await loadView(null, 'smg' + tag + Date.now(), STATE, { lang: 'en' });
  await settled({ until: `typeof __cmwExample === 'function' && I18N.lang === 'en'` });
  const ns = await smgNames();
  const ir = ns.findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
  ok(`${tag}: the Cauchy example exists`, ir > 0, ns);
  await ev(`__cmwExample(${ir})`); await settled({ max: 60000, until: `__cmwSteps().ready.ready && document.querySelectorAll('#svStrip .sv-step .sv-fchip').length >= 3` });
};
// (the labels of the menus that are open: a step's menu is named "More actions for f₂")
const smgOpen = () => ev(`JSON.stringify([...document.querySelectorAll('.pop.menu')].map((p) => p.getAttribute('aria-label')))`).then(JSON.parse);
const smgChip = (k) => `document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-fchip')`;
const smgRight = (k) => `(() => { const e = ${smgChip(k)}, r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 2 })); })()`;
const smgChoose = `(() => { const m = [...document.querySelectorAll('.pop.menu [role=menuitem]')].find((x) => /Bypass this step|Turn this step back on/.test(x.textContent)); if (m) m.click(); })()`;
const smgLabel = (k) => `More actions for f${'₀₁₂₃₄₅₆₇₈₉'[k]}`;

// desk: the second request in the task of the choice that closed the first menu
await smgLoad(1200, 800, false, 'desk');
for (const [name, secondJs, k] of [
  ["a right click on step 2's chip", smgRight(2), 2],
  ['the ⋯ button of step 3', `document.querySelector('#svStrip .sv-step[data-k="3"] .sv-more').click()`, 3],
  ["the ContextMenu key on step 2's chip", `(() => { const e = ${smgChip(2)}; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true })); })()`, 2]]) {
  await settled({ max: 8000, until: `!document.querySelector('.pop.menu')` });
  await ev(smgRight(1));
  const first = await smgOpen();
  ok(`desk: step 1's menu is open`, first.join() === smgLabel(1), first);
  // (the choice and the second request in one task: well inside 500 ms of the first menu)
  await ev(`(() => { ${smgChoose}; ${secondJs}; return 1; })()`);
  const got = await smgOpen();
  ok(`desk: ${name}, right after a choice in step 1's menu, opens its menu`, got.join() === smgLabel(k), got);
  await ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
}

// phone: the long press and the contextmenu of the same press. The contextmenu is sent the moment the long press's menu is in
// the page (a MutationObserver), so it is always inside the guard's window whatever the runner's speed.
await smgLoad(390, 844, true, 'phone');
const smgPress = (k, id) => `(() => { const e = ${smgChip(k)}, r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: ${id}, isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); })()`;
await ev(`(() => { const chip = ${smgChip(1)}; window.__same = null;
  const obs = new MutationObserver(() => {
    const m = document.querySelector('.pop.menu');
    if (!m || window.__same) return;
    obs.disconnect();
    const r = chip.getBoundingClientRect();
    chip.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0 }));
    const now = [...document.querySelectorAll('.pop.menu')];
    window.__same = { label: m.getAttribute('aria-label'), n: now.length, same: now[0] === m };
  });
  obs.observe(document.body, { childList: true, subtree: true }); })()`);
await ev(smgPress(1, 11));
await settled({ max: 10000, until: `!!window.__same` });
const same = await ev(`window.__same`);
ok("phone: a long press on step 1's chip raises its menu", !!same && same.label === smgLabel(1), same);
ok("phone: the contextmenu of the same press neither raises step 1's menu again nor closes it", !!same && same.n === 1 && same.same, same);
await ev(`${smgChip(1)}.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: 11 })); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
await settled({ max: 5000, until: `!document.querySelector('.pop.menu')` });
await ev(smgPress(2, 12));
await settled({ max: 10000, until: `!!document.querySelector('.pop.menu')` });
const second = await smgOpen();
ok("phone: a long press on step 2's chip, after the first menu is closed, raises step 2's menu", second.join() === smgLabel(2), second);
return { pass: !fails.length, fails, info };
