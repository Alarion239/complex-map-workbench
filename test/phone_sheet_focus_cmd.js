// The phone's sheets give the focus back to the key that opened them (#3802), whichever way they close: the header's More
// (#hdrMoreBtn), opened from the keyboard, closed by Escape, by Enter on its ✕ and by a tap on the backdrop, has the focus on
// #hdrMoreBtn again; the Display sheet open, the header's More opened over it and Escape: the focus is on #hdrMoreBtn (the key of the
// sheet that was showing), not on <body> and not on a control of the hidden sheet; then the Display sheet opened again and closed
// gives it back to the Display key (no stale opener); and the tool row's More, opened from the keyboard and closed by Escape, gives it
// back to its key as before. On a phone in portrait (390 × 844) and at the phone layout's widest (740 × 900). A command file for a
// CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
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
  const name = a === document.body ? 'BODY' : a.id === 'hdrMoreBtn' ? 'hdrMore' : a.classList.contains('ph-dsp') ? 'display' : a.closest && a.closest('#toolMore') && a.tagName === 'SUMMARY' ? 'toolMore' : (a.getAttribute('aria-label') || a.className || a.tagName);
  return { name, inSheet: !!sh, sheetHidden: !!sh && (sh.hidden || !sh.classList.contains('open')), open: (document.querySelector('.ph-sheet.open') || {}).dataset ? document.querySelector('.ph-sheet.open').dataset.k : null }; })()`;
const press = async (sel, k = 'Enter') => { await ev(`(document.querySelector(${JSON.stringify(sel)}).focus(), 1)`); await key(k); };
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
}
return { pass: fails.length === 0, fails, info };
