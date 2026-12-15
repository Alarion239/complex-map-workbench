// A message (toast) lies under what the user opens, and its time waits while it is covered (#3634). On the Cauchy example in
// the steps view, on a desk (1200 × 800) and a phone (390 × 844, touch), with its "Opened Cauchy…" message and Undo up:
// - each step's chip menu (a right click, or a long press on the phone) and its ⋯ menu, the plane's context menu (desk) and the
//   command palette (phone) meet the message, and lie over it at every point of a K × K grid of the boxes' overlap
//   (elementFromPoint); the palette on the desk and the sound pop-up are checked the same way where they meet it;
// - with no menu open, the message's Undo takes a press (elementFromPoint at its centre);
// - a timed message that a menu covers before its time runs out is still up after its time, the menu still open, and still up when
//   the menu closes; it leaves within its time left (at least 0.8 s) once uncovered. Control: the same message uncovered leaves on time;
// - the phone's Playback sheet lies over a message, which keeps its time while the sheet covers it, and the sheet's own controls
//   raise no message;
// - the export dialog (desk): a message said while it is open lies clear of it (the dialog ends above the message, #3663; its layer is
//   over the dialog's), and the dialog's Size menu lies over the message.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
// (a wait that runs out is a row: what the suite waited for did not come)
const waited = (name) => (r) => { ok(name, !!(r && r.ok), r); return r; };
const STATE = { shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 }, view: { main: 'xy' } };
const MSG = 'Opened Cauchy: one circle, three functions.';
const K = 5, ABSENT_MS = 400, SHORT_MS = 1500, PAST_MS = 2500, LEFT_MAX_MS = SHORT_MS + 800 + 1200, LONG_MS = 600000;
// (where a layer meets the message: the overlap of their boxes, and how many of a K × K grid of its points the page finds in each)
const meets = (sel) => ev(`(() => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const t = document.querySelector('#toastHost .toast:not(.toast-out)'), m = document.querySelector(${JSON.stringify(sel)});
  if (!t || !m || !m.getClientRects().length) return { toast: t ? R(t) : null, layer: m && m.getClientRects().length ? R(m) : null, over: null };
  const a = R(t), b = R(m), o = { l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) };
  const res = { toast: a, layer: b, over: o.r - o.l > 1 && o.b - o.t > 1 ? o : null, inLayer: 0, inToast: 0 };
  if (res.over) for (let i = 0; i < ${K}; i++) for (let j = 0; j < ${K}; j++) {
    const e = document.elementFromPoint(o.l + (i + 0.5) * (o.r - o.l) / ${K}, o.t + (j + 0.5) * (o.b - o.t) / ${K});
    if (e && m.contains(e)) res.inLayer++; else if (e && t.contains(e)) res.inToast++;
  }
  return res; })()`);
const raise = (ms) => ev(`(__cmwToast(${JSON.stringify(MSG)}, 'Undo', { ms: ${ms} }), 1)`);
const toastUp = () => ev(`!!document.querySelector('#toastHost .toast:not(.toast-out)')`);
// (what the user can have open over a message; the wait for a layer to open, and for a raised message to show)
const OPEN = '#popHost > *, #sndPop:not([hidden]), .sv-sheet:not([hidden])';
const opened = (sel) => settled({ max: 5000, panes: false, until: `!!document.querySelector(${JSON.stringify(sel)})` }).then(waited(`${sel} opens`));
const shown = () => settled({ max: 5000, panes: false, until: `!!document.querySelector('#toastHost .toast:not(.toast-out)')` }).then(waited('a raised message shows'));
// (closes what is open, and waits until nothing is: a menu or the palette by Esc, the sound pop-up by its button, the Playback sheet by
// its scrim)
const closeAll = () => ev(`(() => {
  if (document.querySelector('#popHost > *')) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  const s = document.getElementById('sndPop'); if (s && !s.hidden) document.getElementById('soundMore').click();
  const sc = document.querySelector('.sv-scrim:not([hidden])'); if (sc) sc.click();
  return 1; })()`).then(() => settled({ max: 5000, panes: false, until: `!document.querySelector(${JSON.stringify(OPEN)})` }).then(waited('what is open closes')));
const chip = (k) => `document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-fchip')`;
const rightClick = (target, at) => `(() => { const e = ${target}, r = e.getBoundingClientRect(), x = ${at ? at.x : 'r.left + r.width / 2'}, y = ${at ? at.y : 'r.top + r.height / 2'};
  (document.elementFromPoint(x, y) || e).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 })); return 1; })()`;
const press = async (k, id) => {
  await ev(`(() => { const e = ${chip(k)}, r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', pointerId: ${id}, isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); return 1; })()`);
  await settled({ max: 5000, panes: false, until: `!!document.querySelector('.pop.menu')` }).then(waited('a long press opens the chip menu'));
  await ev(`${chip(k)}.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', pointerId: ${id} })), 1`);
};
const openChip = async (phone, k, id) => { if (phone) await press(k, id); else { await ev(rightClick(chip(k))); await opened('.pop.menu'); } };
// (a row: the layer meets the message where it must, and lies over it at every point they share)
const over = (tag, name, m, must) => {
  info[`${tag} ${name}`] = m;
  if (must) ok(`${tag}: ${name} meets the message`, !!m.over, m);
  if (m.over) ok(`${tag}: ${name} lies over the message at every point they share`, m.inLayer === K * K, { inLayer: m.inLayer, inToast: m.inToast, over: m.over });
};

for (const [w, h, phone] of [[1200, 800, false], [390, 844, true]]) {
  const tag = phone ? 'phone 390 × 844' : 'desk 1200 × 800';
  await view(w, h, false, phone);
  await loadView('steps', 'tum' + w + Date.now(), STATE, { lang: 'en' });
  await settled({ until: `typeof __cmwExample === 'function' && typeof __cmwToast === 'function' && I18N.lang === 'en'` }).then(waited('the page is up'));
  const ir = exampleNames().findIndex((n) => /^Cauchy: one circle, three functions/.test(n));
  ok(`${tag}: the Cauchy example exists`, ir >= 0, ir);
  await ev(`__cmwExample(${ir})`);
  await settled({ max: 60000, until: `__cmwSteps().ready.ready && document.querySelectorAll('#svStrip .sv-step .sv-fchip').length >= 3` }).then(waited('the steps view is ready'));
  ok(`${tag}: opening the example shows its message with Undo`, await ev(`[...document.querySelectorAll('#toastHost .toast[data-undo]')].some((t) => t.textContent.startsWith(${JSON.stringify(MSG)}))`), null);

  // the menus over a message (one held up for the whole check)
  let id = 40;
  for (const k of [1, 2, 3]) {
    await closeAll(); await raise(LONG_MS);
    await openChip(phone, k, id++);
    over(tag, `step ${k}'s chip menu`, await meets('.pop.menu'), true);
    await closeAll(); await raise(LONG_MS);
    await ev(`(() => { const b = document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-more'); if (b) b.click(); return 1; })()`);
    await opened('.pop.menu');
    over(tag, `step ${k}'s ⋯ menu`, await meets('.pop.menu'), true);
  }
  if (!phone) {
    await closeAll(); await raise(LONG_MS);
    // (a right click on the plane 40 px over the message's centre: the menu opens down over it)
    await ev(rightClick(`document.getElementById('plotL')`, { x: `(() => { const t = document.querySelector('#toastHost .toast').getBoundingClientRect(); return (t.left + t.right) / 2; })()`, y: `document.querySelector('#toastHost .toast').getBoundingClientRect().top - 40` }));
    await opened('.pop.menu');
    over(tag, "the plane's context menu", await meets('.pop.menu'), true);
  }
  await closeAll(); await raise(LONG_MS);
  await ev(`document.getElementById('cmdBtn').click(), 1`);
  await opened('.pop.palette');
  over(tag, 'the command palette', await meets('.pop.palette'), phone);
  await closeAll(); await raise(LONG_MS);
  await ev(`document.getElementById('soundMore').click(), 1`);
  await opened('#sndPop:not([hidden])');
  over(tag, 'the sound pop-up', await meets('#sndPop'), false);

  // control: with nothing open the message's Undo takes a press
  await closeAll(); await raise(LONG_MS); await shown();
  const undo = await ev(`(() => { const b = document.querySelector('#toastHost .toast:not(.toast-out) .toast-act'); if (!b) return null; const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e); })()`);
  ok(`${tag}: with no menu open, the message's Undo takes a press`, undo === true, undo);

  // a covered message keeps its time; control: uncovered, it leaves on time
  await closeAll();
  await raise(SHORT_MS);
  await sleep(PAST_MS);
  ok(`${tag}: control: an uncovered message leaves after its ${SHORT_MS} ms`, !(await toastUp()), null);
  await raise(SHORT_MS);
  await openChip(phone, 2, id++);
  await sleep(PAST_MS);
  const held = await ev(`({ up: !!document.querySelector('#toastHost .toast:not(.toast-out)'), menu: !!document.querySelector('.pop.menu') })`);
  ok(`${tag}: a message a menu covers is still up past its time, the menu open`, held.up && held.menu, held);
  await closeAll();
  ok(`${tag}: and still up when the menu closes`, await toastUp(), null);
  const gone = await settled({ max: LEFT_MAX_MS, panes: false, until: `!document.querySelector('#toastHost .toast')` });
  ok(`${tag}: once uncovered it leaves within its time left`, gone.ok, gone);

  if (phone) {
    // the Playback sheet lies over a message and keeps its time; its controls raise none
    await closeAll(); await raise(SHORT_MS);
    await ev(`document.querySelector('.sv-playback').click(), 1`);
    await settled({ max: 5000, panes: false, until: `!!document.querySelector('.sv-sheet:not([hidden])')` }).then(waited('the Playback sheet opens'));
    const sh = await meets('.sv-sheet');
    info[`${tag} Playback sheet`] = sh;
    const sheetOver = await ev(`(() => { const t = document.querySelector('#toastHost .toast'); if (!t) return null; const r = t.getBoundingClientRect(), e = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!e && !t.contains(e) && !!e.closest('.sv-sheet, .sv-scrim'); })()`);
    ok(`${tag}: the Playback sheet (or its scrim) lies over the message`, sheetOver === true, { sheetOver, sh });
    await sleep(PAST_MS);
    ok(`${tag}: a message under the Playback sheet keeps its time`, await toastUp(), null);
    await ev(`document.querySelectorAll('#toastHost .toast').forEach((t) => t.remove()), 1`);
    await ev(`(() => { for (const b of document.querySelectorAll('.sv-sheet button')) if (!/Done|Close/i.test(b.textContent + (b.getAttribute('aria-label') || ''))) b.click(); return 1; })()`);
    await sleep(ABSENT_MS);   // (an absence: how long a message the controls raised would take to show)
    const said = await ev(`[...document.querySelectorAll('#toastHost .toast')].map((t) => t.textContent)`);
    ok(`${tag}: the Playback sheet's controls raise no message`, said.length === 0, said);
    await closeAll();
  } else {
    // the export dialog: a message said in it lies clear of it, and its Size menu over the message
    await closeAll();
    await key('e', 2);
    await settled({ max: 20000, panes: false, until: `!!document.querySelector('.modal-bg #xfSize')` }).then(waited('the export dialog opens'));
    await raise(LONG_MS);
    await shown();
    const dlg = await meets('.modal-bg > *');
    info[`${tag} export dialog`] = dlg;
    ok(`${tag}: a message said in the export dialog lies clear of it: the dialog ends above the message`, !!dlg.toast && !!dlg.layer && dlg.toast.t >= dlg.layer.b - 0.5 && !dlg.over, dlg);
    // (over a dialog a message takes no press where it lies over the dialog's controls (page.html), so elementFromPoint passes through
    // it: its layer is compared)
    const zs = await ev(`({ toast: +getComputedStyle(document.getElementById('toastHost')).zIndex, dialog: +getComputedStyle(document.querySelector('.modal-bg')).zIndex })`);
    ok(`${tag}: and its layer is over the dialog's`, zs.toast > zs.dialog, zs);
    await ev(`document.getElementById('xfSize').click(), 1`);
    await opened('.pop.over-modal');
    const sz = await meets('.pop.over-modal');
    over(tag, "the export dialog's Size menu", sz, false);
    ok(`${tag}: the Size menu's layer is over the message's`, await ev(`(() => { const m = document.querySelector('.pop.over-modal'); return !!m && +getComputedStyle(m).zIndex > +getComputedStyle(document.getElementById('toastHost')).zIndex; })()`), null);
    // (Esc where the key goes, the focused item: the menu takes it on itself, and the dialog's own Escape handling lies under it)
    await ev(`(document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 1`);
    await settled({ max: 5000, panes: false, until: `!document.querySelector('.pop.over-modal')` }).then(waited(`${tag}: Escape closes the export dialog's Size menu`));
    await ev(`(() => { const x = document.querySelector('.modal-bg .xf-x'); if (x) x.click(); return 1; })()`);
  }
}
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || '')).map((x) => x.m).slice(0, 5);
ok('no errors', !errs.length, errs);
return { pass: fails.length === 0, fails, info };
