// The style row's ⋯ pop-up (the steps view, Cauchy style on the example whose singularity is a regular part plus a pole):
// the formula note sits directly under the settings it describes, the Both / Inside / Outside parts, not after the other
// controls (Outlines, Unit circle). When the parts are inline in the pane head the note leads the pop-up, next to them.
// Read on laptop widths, where the head decides what goes behind ⋯, and on a phone, where every control is in the pop-up.
// A command file for a CDP daemon; prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const MENU_GUARD_MS = 500;   // (svStepMenu's: it raises no menu within this long of the last one)
const STATE = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
// the pop-up's children in order, by what they are
const popOrder = () => ev(`(() => { const p = document.querySelector('.opts-pop'); if (!p) return null;
  const kind = (c) => (c.querySelector('#cauchySeg') || c.id === 'cauchySeg') ? 'parts' : c.classList.contains('foot-note') ? 'note' : (c.querySelector('#outlineChk') || c.id === 'outlineChk') ? 'outlines' : (c.querySelector('#unitChk') || c.id === 'unitBox' || c.querySelector('#unitBox')) ? 'unit' : c.classList.contains('ovf') ? 'scrub' : 'other:' + (c.id || c.className);
  return [...p.children].map(kind); })()`);
const openPop = async () => {
  await ev(`(document.querySelector('.opts-pop') && document.body.click(), 1)`); await sleep(200);
  const hasBtn = await ev(`!!document.querySelector('#leftFoot .opts-btn')`);
  if (!hasBtn) return false;
  await ev(`(document.querySelector('#leftFoot .opts-btn').click(), 1)`); await sleep(500);
  return true;
};
const names = async () => ev(`(() => { const out = []; for (let i = 0; i < 80; i++) { try { __cmwExample(i); } catch (e) { break; } const l = document.querySelector('#examplesBtn .exlabel'); out.push(l ? l.textContent : ''); } return out; })()`);
const run = async (w, h, phone, tag) => {
  await view(w, h, false, phone);
  await loadView(null, 'fno' + tag + Date.now(), STATE, { lang: 'en' });
  await settled({ until: `typeof __cmwExample === 'function' && I18N.lang === 'en'` });
  if (!(await isSteps())) { ok(`${tag}: the steps view`, false, null); return null; }
  const ns = await names();
  const ir = ns.findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
  ok(`${tag}: the Cauchy example exists`, ir > 0, ns);
  await ev(`__cmwExample(${ir})`); await settled({ max: 60000, until: `__cmwSteps().ready.ready && document.querySelectorAll('#svStrip .sv-step .sv-fchip').length >= 3` });
  // (the regular part and a pole, z + 1/z: step 1 bypassed and step 2 turned on, through the chips' ⋯ menus)
  let raisedAt = null;   // (the page's clock just after the last menu's right click was dispatched, at or after the guard's own stamp)
  for (const k of [1, 2]) {
    await settled({ max: 8000, until: `!document.querySelector('.pop.menu') && !!document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-fchip')` });
    // (the thread raises no menu within MENU_GUARD_MS of the last one, a long press and its context menu being one)
    if (raisedAt != null) await settled({ max: 8000, panes: false, until: `performance.now() - ${raisedAt} >= ${MENU_GUARD_MS}` });
    // (a right click on the step's chip opens its ⋯ menu wherever the strip puts the ⋯ button: at 900 px it may not show it)
    raisedAt = await ev(`(() => { const e = document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-fchip'), r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 2 })); return performance.now(); })()`);
    await settled({ max: 8000, until: `[...document.querySelectorAll('.pop.menu [role=menuitem]')].some((x) => /Bypass this step|Turn this step back on/.test(x.textContent))` });
    await ev(`(() => { const m = [...document.querySelectorAll('.pop.menu [role=menuitem]')].find((x) => /Bypass this step|Turn this step back on/.test(x.textContent)); if (m) m.click(); return !!m; })()`);
    await settled({ max: 8000, until: `!document.querySelector('.pop.menu') && __cmwP().steps[${k - 1}].on === ${k === 2}` });
  }
  ok(`${tag}: z + 1/z is the step that is on`, JSON.stringify(await ev(`__cmwP().steps.map((x) => x.on !== false)`)) === '[false,true,false]', null);
  await settled();
  const kind = await ev(`(() => { const c = __cmwCauchy(); return c && c.kind; })()`);
  const opened = await openPop();
  ok(`${tag}: the ⋯ pop-up opens`, opened, null);
  const o = await popOrder();
  info[tag] = { kind, order: o };
  return o;
};
let seenBehind = false;
for (const [w, h] of [[1440, 900], [1180, 800], [1024, 768], [900, 700]]) {
  const o = await run(w, h, false, `laptop ${w}`);
  if (!o) continue;
  const iN = o.indexOf('note'), iP = o.indexOf('parts');
  ok(`laptop ${w}: the pop-up holds the formula note`, iN >= 0, o);
  if (iP >= 0) { seenBehind = true; ok(`laptop ${w}: the parts are behind ⋯ and the note is directly under them`, iN === iP + 1, o); }
  else ok(`laptop ${w}: the parts are inline, the note leads the pop-up`, iN === 0, o);
}
ok('on some laptop width the parts are behind ⋯ (the case this suite pins)', seenBehind, info);
const ph = await run(412, 860, true, 'phone 412');
if (ph) { const iN = ph.indexOf('note'), iP = ph.indexOf('parts'); ok('phone: the parts and the note are in the pop-up, the note directly under the parts', iP >= 0 && iN === iP + 1, ph); }
return { pass: !fails.length, fails, info };
