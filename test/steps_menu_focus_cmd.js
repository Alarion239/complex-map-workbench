// The steps view's chip menus: after a choice the keyboard focus is on the step's chip, as the other items leave it (Escape
// returns it to the opener). On the Cauchy example's chips, on a desk (1200 x 800), the choice made with Enter on the item:
// - "Turn this step back on" / "Bypass this step" (the bypass item), the menu opened from the chip (the ContextMenu key) or from
//   the step's ⋯ button: focus is on that step's chip, and it shows the focus ring (:focus-visible) after a keyboard choice;
// - "Replace with derivative" on step 1 (a control for the helper): the same;
// - "Remove": focus goes to the previous step's chip; from the first step to the next step's chip (now the first); from the
//   only step to the "Add function" button.
// A command file for a CDP daemon; prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const ONE_STEP = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const smfNames = async () => ev(`(() => { const out = []; for (let i = 0; i < 80; i++) { try { __cmwExample(i); } catch (e) { break; } const l = document.querySelector('#examplesBtn .exlabel'); out.push(l ? l.textContent : ''); } return out; })()`);
const smfCauchy = async (tag) => {
  await view(1200, 800, false, false);
  await loadView(null, 'smf' + tag + Date.now(), ONE_STEP, { lang: 'en' });
  await settled({ until: `typeof __cmwExample === 'function' && I18N.lang === 'en'` });
  const ns = await smfNames();
  const ir = ns.findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
  ok(`${tag}: the Cauchy example exists`, ir > 0, ns);
  await ev(`__cmwExample(${ir})`); await settled({ max: 60000, until: `__cmwSteps().ready.ready && document.querySelectorAll('#svStrip .sv-step .sv-fchip').length >= 3` });
};
const smfStep = (k, part) => `document.querySelector('#svStrip .sv-step[data-k="${k}"] .${part}')`;
// (open the step's menu from its chip or its ⋯, focus the item by its label, press Enter)
const smfChoose = async (k, from, label) => {
  await settled({ max: 8000, until: `!document.querySelector('.pop.menu')` });
  await ev(from === 'chip'
    ? `(() => { const e = ${smfStep(k, 'sv-fchip')}; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true })); })()`
    : `${smfStep(k, 'sv-more')}.click()`);
  await settled({ max: 8000, until: `!!document.querySelector('.pop.menu [role=menuitem]')` });
  const found = await ev(`(() => { const m = [...document.querySelectorAll('.pop.menu [role=menuitem]')].find((x) => ${label}.test(x.textContent)); if (!m) return false; m.focus(); return true; })()`);
  await key('Enter');
  await settled({ max: 8000, until: `!document.querySelector('.pop.menu')` });
  return found;
};
const smfFocus = () => ev(`(() => { const a = document.activeElement, s = a && a.closest && a.closest('.sv-step'); return { cls: a ? String(a.className).split(' ')[0] : null, k: s ? s.dataset.k : null, ring: !!(a && a.matches && a.matches(':focus-visible')) }; })()`);

await smfCauchy('desk');
for (const from of ['chip', 'more']) {
  const bypassed = await smfChoose(2, from, '/Bypass this step|Turn this step back on/');
  const f = await smfFocus();
  info[`bypass from ${from}`] = f;
  ok(`desk: the bypass item chosen with Enter in step 2's menu opened from its ${from === 'chip' ? 'chip' : '⋯'} was found`, bypassed, null);
  ok(`desk: after it, focus is on step 2's chip (opened from its ${from === 'chip' ? 'chip' : '⋯'})`, f.cls === 'sv-fchip' && f.k === '2', f);
  ok(`desk: the chip shows the focus ring after the keyboard choice (opened from its ${from === 'chip' ? 'chip' : '⋯'})`, f.ring, f);
}
for (const from of ['chip', 'more']) {
  await smfCauchy('deriv-' + from);
  await smfChoose(1, from, '/Replace with derivative/');
  const g = await smfFocus();
  ok(`desk: "Replace with derivative" chosen with Enter in step 1's menu (opened from its ${from === 'chip' ? 'chip' : '⋯'}) leaves focus on step 1's chip`, g.cls === 'sv-fchip' && g.k === '1', g);
}
// Remove: a step in the middle
await smfCauchy('remove-middle');
await smfChoose(2, 'chip', '/^Remove/');
let f = await smfFocus();
ok("desk: removing step 2 of 3 leaves focus on step 1's chip", f.cls === 'sv-fchip' && f.k === '1', f);
// Remove: the first step
await smfCauchy('remove-first');
await smfChoose(1, 'chip', '/^Remove/');
f = await smfFocus();
ok("desk: removing the first of 3 steps leaves focus on the next step's chip, now the first", f.cls === 'sv-fchip' && f.k === '1', f);
// Remove: the only step
await view(1200, 800, false, false);
await loadView(null, 'smfonly' + Date.now(), ONE_STEP, { lang: 'en' });
await settled({ until: `typeof __cmwSteps === 'function' && document.querySelectorAll('#svStrip .sv-step .sv-fchip').length === 1`, max: 30000 });
await smfChoose(1, 'chip', '/^Remove/');
f = await smfFocus();
ok('desk: removing the only step leaves focus on the "Add function" button', f.cls === 'sv-add', f);
return { pass: !fails.length, fails, info };
