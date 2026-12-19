// The phone's sheets give the focus back to the key that opened them (#3802), whichever way they close: the header's More
// (#hdrMoreBtn), opened from the keyboard, closed by Escape, by Enter on its ✕ and by a tap on the backdrop, has the focus on
// #hdrMoreBtn again; the Display sheet open, the header's More opened over it and Escape: the focus is on #hdrMoreBtn (the key of the
// sheet that was showing), not on <body> and not on a control of the hidden sheet; then the Display sheet opened again and closed
// gives it back to the Display key (no stale opener); and the tool row's More, opened from the keyboard and closed by Escape, gives it
// back to its key as before. The non-modal sheets (#3858), Display and the tool row's More, leave a focus the user moved out to the
// plane's readout where it is, and give a focus lost to <body> back to their key. The Edit sheet (#3832) gives it back to the chip of
// the step it shows, from inside the sheet: opened from the chip, by the step's ⋯ menu's Open in the Inspector and by its Repeat…
// (the focus in the sheet's N field), closed by Escape or ✕; with the step removed while the sheet is open, to the chip now at its
// place; the header's More opened over it, to More's key; and a focus the user moved out of the sheet (the plane's readout) stays
// there. On a phone in portrait (390 × 844) and at the phone layout's widest (740 × 900). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (a sheet's open and close slide: a wait ends on the sheet's own state, the transitions run out (panes aside), and answers its ok,
// which each row reads: a wait that runs out fails the row)
const SHEET = `document.querySelector('.ph-sheet')`;
const wait = async (until) => (await settled({ max: 8000, panes: false, until })).ok;
// sheet k open, its slide ended and the focus placed in it
const opened = (k) => wait(`(() => { const s = ${SHEET}; return !!s && !s.hidden && s.classList.contains('open') && s.dataset.k === ${JSON.stringify(k)} && s.contains(document.activeElement); })()`);
// no sheet open, the closed one hidden
const closed = () => wait(`(() => { const s = ${SHEET}; return !s || (s.hidden && !s.classList.contains('open')); })()`);
// where the focus is: the element's name for the rows, and whether it is inside a sheet
const FOCUS = `(() => { const a = document.activeElement, sh = a && a.closest && a.closest('.ph-sheet');
  const st = a && a.closest && a.closest('.sv-step');
  const name = a === document.body ? 'BODY' : a.id === 'hdrMoreBtn' ? 'hdrMore' : a.id === 'leftReadout' ? 'readout' : st && a.classList.contains('sv-fchip') ? 'chip' + st.dataset.k : a.classList.contains('sv-wholemap') ? 'whole' : a.classList.contains('ph-dsp') ? 'display' : a.closest && a.closest('#toolMore') && a.tagName === 'SUMMARY' ? 'toolMore' : (a.getAttribute('aria-label') || a.className || a.tagName);
  return { name, inSheet: !!sh, sheetHidden: !!sh && (sh.hidden || !sh.classList.contains('open')), open: (document.querySelector('.ph-sheet.open') || {}).dataset ? document.querySelector('.ph-sheet.open').dataset.k : null }; })()`;
// the focus moved to the plane's readout (a key the phone shows beside a non-modal sheet); answers where the focus is then
const toReadout = async () => (await ev(`(() => { const b = document.getElementById('leftReadout'); if (b && b.getClientRects().length) b.focus({ preventScroll: true }); return 1; })()`)) && (await ev(FOCUS)).name;
const press = async (sel, k = 'Enter') => { await ev(`(document.querySelector(${JSON.stringify(sel)}).focus(), 1)`); await key(k); };
// the Edit sheet: a chain of three steps, the second repeated (its ⋯ menu has Repeat…); a step's chip and its ⋯ key
const CHAIN = { v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 1, visible: true }], nextId: 50, focus: 0,
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'add', params: { c: '0.2+0.1i' }, on: true, repeat: { n: 2, len: 1 } }, { type: 'add', params: { c: '-0.1i' }, on: true }] };
const CHIP = (k) => `.sv-step[data-k="${k}"] .sv-fchip`, MORE = (k) => `.sv-step[data-k="${k}"] .sv-more`;
// the Edit sheet open (it is not modal: the focus stays where it was)
const editOpen = () => wait(`(() => { const s = ${SHEET}; return !!s && !s.hidden && s.classList.contains('open') && s.dataset.k === 'edit'; })()`);
// the focus moved to the Edit sheet's first shown control, as a keyboard user editing the step leaves it; answers its name, or null
const intoSheet = () => ev(`(() => { const b = document.querySelector('.ph-sb[data-k="edit"]'), c = b && [...b.querySelectorAll('input, select, textarea, button, summary')].find((e) => e.getClientRects().length && !e.disabled);
  if (!c) return null; c.focus({ preventScroll: true }); return document.activeElement === c ? (c.getAttribute('aria-label') || c.className || c.tagName) : null; })()`);
// a step menu's item, by the start of its text, clicked once the menu is up; answers whether it was found
const menuPick = async (label) => (await wait(`[...document.querySelectorAll('#popHost [role^="menuitem"]')].some((b) => b.textContent.trim().startsWith(${JSON.stringify(label)}) && b.getClientRects().length)`))
  && ev(`(() => { const it = [...document.querySelectorAll('#popHost [role^="menuitem"]')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(label)}) && b.getClientRects().length); if (!it) return false; it.click(); return true; })()`);
for (const [w, h] of [[390, 844], [740, 900]]) {
  const tag = `${w} × ${h}`;
  await view(w, h, false, true);
  const ns = 'phfocus' + w + Date.now();
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  const up = (await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' })).ok && await closed();
  ok(`${tag}: the page is up with no sheet open`, up, up);
  // the header's More, three ways to close it
  for (const route of ['Escape', '✕', 'backdrop']) {
    await press('#hdrMoreBtn');
    const w0 = await opened('more'), o = await ev(FOCUS);
    if (route === 'Escape') await key('Escape'); else if (route === '✕') await key('Enter'); else await ev(`(document.querySelector('.ph-scrim').click(), 1)`);
    const w1 = await closed(), r = await ev(FOCUS);
    info[`${tag} more ${route}`] = { w0, o, w1, r };
    ok(`${tag}: the header's More, opened from the keyboard and closed by ${route}: the focus is on its key again`, w0 && w1 && o.open === 'more' && r.open === null && r.name === 'hdrMore', { w0, o, w1, r });
  }
  // the header's More over the Display sheet, Escape
  await press('.ph-dsp');
  const w2 = await opened('display'), disp = await ev(FOCUS);
  await press('#hdrMoreBtn');
  const w3 = await opened('more'), over = await ev(FOCUS);
  await key('Escape');
  const w4 = await closed(), r1 = await ev(FOCUS);
  info[`${tag} display then more`] = { w2, disp, w3, over, w4, r1 };
  ok(`${tag}: the Display sheet, the header's More opened over it, Escape: the focus is on the header's More key, not <body> nor in the hidden sheet`, w2 && w3 && w4 && disp.open === 'display' && over.open === 'more' && r1.open === null && r1.name === 'hdrMore' && !r1.inSheet, { w2, disp, w3, over, w4, r1 });
  // then the Display sheet alone: back to its key (no opener left from before)
  await press('.ph-dsp');
  const w5 = await opened('display');
  await key('Escape');
  const w6 = await closed(), r2 = await ev(FOCUS);
  info[`${tag} display`] = { w5, w6, r2 };
  ok(`${tag}: the Display sheet, opened from its key and closed by Escape: the focus is on the Display key`, w5 && w6 && r2.open === null && r2.name === 'display', { w5, w6, r2 });
  // the tool row's More, as before
  await press('#toolMore > summary');
  const w7 = await opened('tools');
  await key('Escape');
  const w8 = await closed(), r3 = await ev(FOCUS);
  info[`${tag} tools`] = { w7, w8, r3 };
  ok(`${tag}: the tool row's More, opened from the keyboard and closed by Escape: the focus is on its key`, w7 && w8 && r3.open === null && r3.name === 'toolMore', { w7, w8, r3 });
  // the non-modal sheets (#3858): a focus the user moved out of the sheet (the plane's readout, shown beside it) stays where it was put
  for (const [sh, keySel] of [['display', '.ph-dsp'], ['tools', '#toolMore > summary']]) {
    await press(keySel);
    const n0 = await opened(sh), moved = await toReadout();
    await key('Escape');
    const n1 = await closed(), r = await ev(FOCUS);
    info[`${tag} ${sh} plane`] = { n0, moved, n1, r };
    ok(`${tag}: the ${sh === 'display' ? 'Display sheet' : "tool row's More"}, opened from its key, the focus moved to the plane's readout, Escape: the focus stays on the readout`, n0 && moved === 'readout' && n1 && r.name === 'readout' && !r.inSheet, { n0, moved, n1, r });
  }
  // the Display sheet with the focus lost (on <body>), Escape: back to the Display key
  await press('.ph-dsp');
  const l0 = await opened('display'), lostAt = await ev(`(document.activeElement && document.activeElement.blur(), document.activeElement === document.body)`);
  await key('Escape');
  const l1 = await closed(), rl = await ev(FOCUS);
  info[`${tag} display lost`] = { l0, lostAt, l1, rl };
  ok(`${tag}: the Display sheet, the focus lost to <body>, Escape: the focus is on the Display key`, l0 && lostAt && l1 && rl.name === 'display', { l0, lostAt, l1, rl });
  // the Edit sheet (#3832): its key is the chip of the step it shows
  await loadView('steps', 'phfocusE' + w + Date.now(), CHAIN, { lang: 'en' });
  const upE = (await settled({ max: 30000, until: `typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector(${JSON.stringify(CHIP(3))})` })).ok && await closed();
  ok(`${tag}: the page with three steps is up with no sheet open`, upE, upE);
  for (const route of ['Escape', '✕']) {
    await press(CHIP(2));
    const e0 = await editOpen(), into = await intoSheet();
    if (route === 'Escape') await key('Escape'); else await press('.ph-sheet .ph-sh .ph-x');
    const e1 = await closed(), r = await ev(FOCUS);
    info[`${tag} edit chip ${route}`] = { e0, into, e1, r };
    ok(`${tag}: step 2's Edit sheet, opened from its chip, the focus moved into the sheet, closed by ${route}: the focus is on step 2's chip`, e0 && !!into && e1 && r.name === 'chip2', { e0, into, e1, r });
  }
  // from the step's ⋯ menu: Open in the Inspector (the menu is gone by the close: the step's chip)
  await press(MORE(2));
  const m0 = await menuPick('Open in the Inspector'), e2 = await editOpen(), into2 = await intoSheet();
  await key('Escape');
  const e3 = await closed(), r4 = await ev(FOCUS);
  info[`${tag} edit menu`] = { m0, e2, into2, e3, r4 };
  ok(`${tag}: step 2's Edit sheet, opened by its ⋯ menu's Open in the Inspector, closed by Escape from inside: the focus is on step 2's chip`, m0 && e2 && !!into2 && e3 && r4.name === 'chip2', { m0, e2, into2, e3, r4 });
  // from the step's ⋯ menu: Repeat…, which puts the focus in the sheet's N field (inside the closing sheet: the step's chip)
  await press(MORE(2));
  // (Repeat… is in the menu, or under its Repeat)
  const direct = await wait(`[...document.querySelectorAll('#popHost [role^="menuitem"]')].some((b) => b.getClientRects().length)`)
    && await ev(`[...document.querySelectorAll('#popHost [role^="menuitem"]')].some((b) => b.textContent.trim().startsWith('Repeat…') && b.getClientRects().length)`);
  const m1 = direct || await menuPick('Repeat'), m2 = m1 && await menuPick('Repeat…'), e4 = await editOpen();
  const inField = await wait(`(() => { const a = document.activeElement; return !!a && a.tagName === 'INPUT' && ${SHEET}.contains(a); })()`);
  await key('Escape');
  const e5 = await closed(), r5 = await ev(FOCUS);
  info[`${tag} edit repeat`] = { m1, m2, e4, inField, e5, r5 };
  ok(`${tag}: step 2's Edit sheet, opened by its ⋯ menu's Repeat… (the focus in its N field), closed by Escape: the focus is on step 2's chip`, m1 && m2 && e4 && inField && e5 && r5.name === 'chip2', { m1, m2, e4, inField, e5, r5 });
  // the header's More over the Edit sheet: More's own key, not the step's chip
  await press(CHIP(2));
  const e6 = await editOpen(), into3 = await intoSheet();
  await press('#hdrMoreBtn');
  const o1 = await opened('more');
  await key('Escape');
  const e7 = await closed(), r6 = await ev(FOCUS);
  info[`${tag} edit then more`] = { e6, into3, o1, e7, r6 };
  ok(`${tag}: step 2's Edit sheet, the header's More opened over it, Escape: the focus is on the header's More key, not the step's chip`, e6 && !!into3 && o1 && e7 && r6.name === 'hdrMore', { e6, into3, o1, e7, r6 });
  // the focus moved out of the Edit sheet to a key of the plane, then Escape: it stays where it was put
  await press(CHIP(2));
  const e8 = await editOpen(), into4 = await intoSheet();
  const plane = await toReadout();
  await key('Escape');
  const e9 = await closed(), r7 = await ev(FOCUS);
  info[`${tag} edit plane`] = { e8, into4, plane, e9, r7 };
  ok(`${tag}: step 2's Edit sheet, the focus moved to the plane's key, Escape: the focus stays on that key`, e8 && !!into4 && plane === 'readout' && e9 && r7.name === 'readout' && !r7.inSheet, { e8, into4, plane, e9, r7 });
  // step 2 removed while its Edit sheet is open: the chip now at its place (step 3's, renumbered 2)
  await press(CHIP(2));
  const e10 = await editOpen();
  await press(MORE(2));
  const m3 = await menuPick('Remove');
  const gone = await wait(`!document.querySelector(${JSON.stringify(CHIP(3))}) && !!document.querySelector(${JSON.stringify(CHIP(2))})`);
  const stillOpen = await editOpen(), into5 = stillOpen ? await intoSheet() : null;
  await key('Escape');
  const e11 = await closed(), r8 = await ev(FOCUS);
  info[`${tag} edit removed`] = { e10, m3, gone, stillOpen, into5, e11, r8 };
  ok(`${tag}: step 2 removed while its Edit sheet is open, the focus in the sheet, Escape: the focus is on the chip now at its place`, e10 && m3 && gone && stillOpen && !!into5 && e11 && r8.name === 'chip2', { e10, m3, gone, stillOpen, into5, e11, r8 });
}
return { pass: fails.length === 0, fails, info };
