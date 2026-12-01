// "No English left" (phase 2b, notes/i18n/PHASE2B.md) in the steps view: the Russian interface through the steps view's
// thread (every plane on each surface, the colour plane chosen on each plane, the colour scope's choices, the play popover
// and a step's menu), the header's menus, every example on the plane and as a landscape, every drawing tool and shape
// editor, the context menus, the palette, the guide, the help menu, the export dialog and its controls, the sound popover,
// every step of every tour chapter, the Inspector and Parameters, the planes' menu, and on narrow screens the drawers, the
// tool sheet and every phone sheet. test/i18n_scan.js records every string with a Latin word that is not allowed (math,
// key names, file formats, product names, the app's name). A command file for a CDP daemon (test/cdp_kit README). For
// another width, prepend `globalThis.WALK = { w: 390, dark: true };`. Each scan waits for the state it reads (a menu
// open, a dialog built, a tour step shown); a state that never comes, or a part that visits less than the page has,
// is an error. Result: { w, dark, chapters, n, seen, errors, left: [{ text, words, where, state }] }; n = 0 and no
// errors passes.
const P = globalThis.WALK || {};
const W = P.w || 1440, DARK = !!P.dark, PHONE = W < 768;
const SCAN = fs.readFileSync(path.join(DIR, '..', 'i18n_scan.js'), 'utf8');
const errs = [], seen = {};
const count = (k) => { seen[k] = (seen[k] || 0) + 1; };
// the page's states the scans wait for
const POP = `!!document.querySelector('#popHost > .pop')`;
const NO_POP = `!document.querySelector('#popHost > .pop')`;
const MODAL = `!!document.querySelector('.modal-bg')`;
const AT_REST = `typeof __cmwSteps === 'function' && !__cmwSteps().moving`;
// a page of its own in Russian (the language setting of that test page, cmw-lang:<ns>, written with its scene), once the
// app has built the scene's chain (load(): a stalled document is opened again) and its thread is at rest
const open = async (ns, st) => {
  await load(ns, st, `localStorage.setItem('cmw-lang:${ns}', 'ru')`, 'steps');
  const r = await settled({ max: 30000, until: `${AT_REST} && !!document.querySelector('#svStrip .sv-plane')` });
  if (!r.ok) errs.push({ t: 'walk', m: `the page ${ns} did not come to rest` });
  await ev(SCAN);
};
// scan the page once `until` holds and the thread is at rest; a state that does not come is an error, and is not scanned.
// The scan reads words, so it waits for that state alone (only), not for the panes' frames or the page's animations:
// a tour step's highlight keeps the page from going quiet
const S = async (label, until = 'true', max = 15000) => {
  const r = await settled({ only: true, max, until: `(${until}) && ${AT_REST}` });
  if (!r.ok) { errs.push({ t: 'walk', m: `${label}: the state it reads did not come`, until }); return false; }
  await ev(`__i18nScan(${JSON.stringify(label)})`);
  return true;
};
// Escape, and wait for what it closes
const esc = async (until = NO_POP) => { await key('Escape'); await settled({ max: 5000, until }); };
// (a header button behind More is clicked as it is: its listener opens the same menu)
const clickId = async (id) => ev(`(() => { const b = document.getElementById(${JSON.stringify(id)}); if (!b) return false; b.click(); return true; })()`);
const center = async (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
// the header's More, where the bar folds: open it (its menu is a pop), or say it is not there
// (the bar's More: a popover, #hdrMenu, or on a phone its More sheet)
const more = async () => {
  const vis = await ev(`(() => { const b = document.getElementById('hdrMoreBtn'); return !!b && getComputedStyle(b).display !== 'none'; })()`);
  const OPEN = `(window.Phone && Phone.isOn() && Phone.sheet() === 'more') || document.getElementById('hdrMenu').matches(':popover-open')`;
  // (a press on More while it is open closes it)
  if (vis) { if (!(await ev(OPEN))) await clickId('hdrMoreBtn'); await S('more menu', OPEN); }
  return vis;
};
await view(W, PHONE ? 844 : 900, DARK, PHONE);

// ---- the thread: every plane on each surface, the colour plane on each plane, the scope's choices, the play popover and a
// step's menu
const st = { v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 'h1', kind: 'halfplane', a: [0, 0], b: [1, 0], ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } };
await open('svwalk' + Date.now(), st);
await S('steps start');
const planes = await ev('__cmwSteps().planes');
for (const surf of ['plane', 'sphere', 'land']) {
  await ev(`__cmwSteps({ surf: ${JSON.stringify(surf)} }), 1`);
  for (const p of planes) {
    await ev(`__cmwSteps({ go: ${p}, now: true }), 1`);
    if (await S(`steps ${surf} plane ${p}`, `__cmwSteps().surf === ${JSON.stringify(surf)} && __cmwSteps().i === ${planes.indexOf(p)}`)) count('thread planes');
  }
}
await ev(`__cmwSteps({ surf: 'plane' }), 1`);
for (const p of planes) {
  await ev(`__cmwSteps({ go: ${p}, now: true }), 1`);
  await ev(`__cmwSteps({ T: ${p} }), 1`);
  if (await S(`steps colour plane ${p}`, `__cmwSteps().T === ${p}`)) count('colour planes');
}
// the colour scope's choices, as the user picks them
const n = await ev(`document.querySelectorAll('#svHead .sv-scope [role=radio]').length`);
for (let i = 0; i < n; i++) {
  await ev(`document.querySelectorAll('#svHead .sv-scope [role=radio]')[${i}].click(), 1`);
  if (await S(`steps scope choice ${i}`, `document.querySelectorAll('#svHead .sv-scope [role=radio]')[${i}].getAttribute('aria-checked') === 'true'`)) count('scope choices');
}
await ev(`__cmwSteps({ T: 0, go: 0, now: true }), 1`);
// the play popover and a step's menu
const playMore = await ev(`(() => { const b = document.querySelector('#svStrip .sv-playmore'); if (!b) return false; b.click(); return true; })()`);
if (playMore && await S('steps play popover', `document.querySelector('#svStrip .sv-playmore').getAttribute('aria-expanded') === 'true'`)) count('play popover');
await esc(`document.querySelector('#svStrip .sv-playmore').getAttribute('aria-expanded') !== 'true'`);
const stepMore = await ev(`(() => { const b = document.querySelector('#svStrip .sv-fwrap .sv-more'); if (!b) return false; b.click(); return true; })()`);
if (stepMore && await S('steps step menu', POP)) count('step menu');
await esc();

// ---- the header and its menus (through More where the bar folds); the sound popover is its own panel
const SND_OPEN = `(() => { const p = document.getElementById('sndPop'); return !!p && !p.hidden; })()`;
for (const id of ['settingsBtn', 'exportBtn', 'shareBtn', 'helpBtn', 'soundMore', 'examplesBtn']) {   // (Language is in Settings)
  await more();
  const opened = id === 'soundMore' ? SND_OPEN : POP;
  if (await clickId(id) && await S('menu ' + id, opened)) count('header menus');
  await esc(id === 'soundMore' ? `!${SND_OPEN}` : NO_POP);
}
// ---- every example, its hover readout, and the example as a landscape
const NAMES = exampleNames();
// (the empty canvas has no chain to build: ready with nothing to do)
const READY = `(__cmwSteps().ready.ready || __cmwSteps().ready.total === 0)`;
// (a slow example's Landscape takes over 35 s on lavapipe, a natural boundary's for one; the wait ends when it is ready)
const EX_MAX = 120000;
for (let i = 0; i < NAMES.length; i++) {
  const ok = await ev(`(() => { try { __cmwExample(${i}); return true; } catch (e) { return String(e); } })()`);
  if (ok !== true) { errs.push({ t: 'walk', m: `example ${i} (${NAMES[i]}) did not open: ${ok}` }); continue; }
  if (!(await S('example ' + i, READY, EX_MAX))) continue;
  const c = await center('#overlayL');
  if (c) { await move(c[0], c[1]); await S(`example ${i} hover`); }
  await ev(`__cmwSteps({ surf: 'land' }), 1`);
  if (await S(`example ${i} land`, `__cmwSteps().surf === 'land' && ${READY}`, EX_MAX)) count('examples');
  await ev(`__cmwSteps({ surf: 'plane' }), 1`);
}
// ---- tools: each tool's hint
// (on a phone the formula tool's tile does nothing until the Tools sheet holds it: its words are read with that sheet)
const tools = [...new Set(await ev(`[...document.querySelectorAll('.tool[data-tool]')].map((b) => b.dataset.tool)`))].filter((t) => !(PHONE && t === 'formula'));
for (const t of tools) {
  const ok = await ev(`(() => { const b = document.querySelector('.tool[data-tool=${t}]'); if (!b) return false; b.click(); return true; })()`);
  // (the formula tool is no drawing tool: it takes the focus to the formula box)
  const on = t === 'formula' ? `document.activeElement === document.getElementById('formulaInput')` : `document.querySelector('.tool[data-tool=${t}]').classList.contains('on')`;
  if (ok && await S('tool ' + t, on)) count('tools');
}
await key('Escape');
// ---- a circle drawn and its context menu (an empty spot has none: the planes' menu has items for a shape and for a
// construction, src/planemenu.js)
await ev(`__cmwExample(0), 1`); await S('example 0 again', READY, 30000);
const NSH = `__cmwShapes().shapes.length`;
{
  const L = await center('#overlayL');
  if (!L) errs.push({ t: 'walk', m: 'the plane (#overlayL) is not on the page' });
  else {
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=circle]'); b && b.click(); })()`);
    const n0 = await ev(NSH);
    await drag(L[0], L[1], L[0] + 60, L[1], 8, 20);
    if (await S('drew circle', `${NSH} > ${n0}`)) count('circle');
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=select]'); b && b.click(); })()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: L[0] + 60, y: L[1], button: 'right', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: L[0] + 60, y: L[1], button: 'right', clickCount: 1 });
    if (await S('context menu circle', POP)) count('context menus');
    await esc();
  }
}
// ---- one shape of each kind drawn by drag, with its editor open (on a phone the kinds behind More are drawn from its sheet)
const KINDS = ['segment', 'line', 'ray', 'arc', 'disc', 'rect', 'halfplane', 'annulus', 'sector', 'cgrid', 'pgrid', 'curve', 'point'];
{
  const L = await center('#overlayL');
  if (L) {
    for (const t of KINDS) {
      // (each kind on an empty plane: a press on a shape already drawn, a half-plane or a grid covering the spot, picks that
      // shape instead of drawing)
      await ev(`(__cmwSet('shapes', []), 1)`);
      await settled({ max: 5000, until: `${NSH} === 0` });
      const ok = await ev(`(() => { const b = document.querySelector('.tool[data-tool=${t}]'); if (!b) return false; b.click(); return b.classList.contains('on'); })()`);
      if (!ok) { errs.push({ t: 'walk', m: `the ${t} tool could not be picked` }); continue; }
      const n0 = await ev(NSH);
      // (the point with Alt held, which places it freely: dropped on a curve, the axes or the unit circle, it would be a point
      // on that curve, a construction, which has no shape editor)
      if (t === 'point') {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: L[0] + 37, y: L[1] - 29 });
        for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: L[0] + 37, y: L[1] - 29, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1, modifiers: 1 });
      } else await drag(L[0] - 40, L[1] - 40, L[0] + 40, L[1] + 30, 10, 20);
      if (!(await S('drew ' + t, `${NSH} > ${n0}`))) continue;
      // (a shape just drawn is selected, its editor open: in the Inspector, or on a phone in its row; a press on its name would
      // deselect it, so its row is pressed only when it is not selected; a point is placed without being selected)
      const id = await ev(`__cmwShapes().shapes[__cmwShapes().shapes.length - 1].id`), ROW = `#shapeList .shape[data-id="${id}"]`;
      await ev(`(() => { const r = document.querySelector(${JSON.stringify(ROW)}); if (r && !r.classList.contains('sel')) r.querySelector('.shape-name').click(); return 1; })()`);
      if (await S('editor ' + t, `!!document.querySelector(${JSON.stringify(ROW + '.sel')}) && !!document.querySelector(${JSON.stringify('.sh-insp .shape-edit, ' + ROW + '.sel .shape-edit')})`)) count('shapes with an editor');
    }
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=select]'); b && b.click(); })()`);
  }
}
// ---- the palette with queries
const PAL = `!!document.querySelector('.pop.palette .pal-input')`;
for (const q of ['', 'sin', 'tan', 'язык', 'language', 'нули', 'z^2', 'f(z', 'экспорт', 'deform']) {
  await key('k', 4);
  if (!(await settled({ max: 5000, until: PAL })).ok) { errs.push({ t: 'walk', m: 'the palette did not open' }); continue; }
  if (q) await type(q);
  if (await S('palette ' + q, `${PAL} && document.querySelector('.pop.palette .pal-input').value === ${JSON.stringify(q)}`)) count('palette queries');
  await esc(`!${PAL}`);
}
// ---- the guide, the help menu, the export dialog and its menus
await key('?');
if (await S('guide', MODAL)) count('guide');
await esc(`!${MODAL}`);
await ev(`Tour.openHelpMenu(document.getElementById('helpBtn')), 1`);
if (await S('help menu', `!!document.querySelector('.tour-menu')`)) count('help menu');
await esc(`!document.querySelector('.tour-menu')`);
const DLG = `(() => { const d = __cmwFig.dialog(); return !!(d && d.fig && !d.building); })()`;
await key('e', 4);
if (await S('export dialog', DLG, 60000)) count('export dialog');
const XSEL = '.modal-bg button[aria-haspopup], .modal-bg summary, .modal-bg [role=tab], .modal-bg .seg button';
const xb = await ev(`document.querySelectorAll(${JSON.stringify(XSEL)}).length`);
for (let i = 0; i < Math.min(xb, 30); i++) {
  const ok = await ev(`(() => { const b = document.querySelectorAll(${JSON.stringify(XSEL)})[${i}]; if (!b) return false; b.click(); return true; })()`);
  if (ok && await S('export control ' + i, DLG, 60000)) count('export controls');
  if (await ev(POP)) await esc();
}
await esc(`!${MODAL}`);
// ---- Sound on (the popover was read with the header's menus)
const HEAR = `document.getElementById('soundBtn').getAttribute('aria-pressed') === 'true'`;
await key('M', 8);
if (await S('sound on', HEAR)) count('sound on');
await key('M', 8); await settled({ max: 5000, until: `!${HEAR}` });
// ---- the tour: every step of every chapter
const CUR = 'JSON.stringify(Tour.current())';
// (the chapters this screen offers: Palette and keys are not on touch)
const chapters = await ev(`(() => { const T = Tour._t; return T.CHAPTERS.filter((c) => !T.chapterShown || T.chapterShown(c)).map((c) => c.id); })()`);
// (the tour does not move on by itself while a step is read: Move on by itself is off, as layout_matrix has it)
await ev(`(() => { try { Tour.dismissSuggestion(); Tour.auto(false); } catch (e) { /* */ } return 1; })()`);
for (const ch of chapters) {
  await ev(`Tour.start({ chapter: ${JSON.stringify(ch)} }), 1`);
  let steps = 0;
  for (let s = 0; s < 40; s++) {
    if (!(await settled({ only: true, max: 15000, until: `(${CUR}).includes(${JSON.stringify('"' + ch + '"')}) || ${CUR} === 'null'` })).ok) break;
    const cur = await ev(CUR);
    if (cur === 'null' || !cur.includes(`"${ch}"`)) break;
    if (await S(`tour ${cur}`, `${CUR} === ${JSON.stringify(cur)}`, 30000)) steps++;
    await ev(`Tour.next(), 1`);
    await settled({ only: true, max: 15000, until: `${CUR} !== ${JSON.stringify(cur)}` });
  }
  if (steps) count('tour chapters'); else errs.push({ t: 'walk', m: `the tour's chapter ${ch} showed no step` });
  await ev(`Tour.stop(), 1`); await settled({ only: true, max: 5000, until: `${CUR} === 'null'` });
}
// ---- the phone and tablet panels: the drawers and the tool More sheet
if (W < 1024) {
  for (const id of ['toggleLeft', 'toggleRight']) {
    await more();
    if (await clickId(id) && await S('drawer ' + id)) count('drawers');
    await key('Escape');
  }
  await ev(`(() => { const t = document.getElementById('toolMore'); if (t) t.open = true; })()`);
  if (await S('tool more', `!!document.getElementById('toolMore') && document.getElementById('toolMore').open`)) count('tool more');
  await ev(`(() => { const t = document.getElementById('toolMore'); if (t) t.open = false; })()`);
}
// (a page load starts the scan afresh: what this page left is kept first)
const left0 = await ev('__i18nLeft()');

// ---- the Inspector, Parameters (add, a refused name, rename, the number's menu), the planes' menu on a zeros-and-poles chain
// (on the disc and on the line) and, on a phone, every sheet
await open(`xbi-walk15-${W}-${Date.now()}`, { v3: true, v4: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 60 },
  shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.6 }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: 'a', d: '1' }, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }],
  params: [{ name: 'a', value: 0.5, min: -2, max: 2, step: 0.01 }] });
if (!PHONE) {
  if (await S('inspector', `!!document.querySelector('#propsPanel .prm-row')`)) count('inspector');
} else {
  await ev(`(Phone.open('edit'), 1)`);
  await settled({ max: 8000, until: `Phone.sheet() === 'edit'` });
}
const ROWS = `document.querySelectorAll('.prm-row').length`;
const r0 = await ev(ROWS);
await ev(`(() => { const b = document.querySelector('.prm-add button'); if (b) b.click(); return 1; })()`);
if (await S('parameters: new number', `${ROWS} > ${r0} || !!document.querySelector('.prm-row input:focus, .prm-new input')`)) count('parameters');
await type('д'); await key('Enter');
await S('parameters: a refused name');
await key('Escape');
await ev(`(() => { const b = document.querySelector('.prm-row .prm-name'); if (b) b.click(); return 1; })()`);
if (await S('parameters: rename', `!!document.querySelector('.prm-row input')`)) count('parameters');
await key('Escape');
await ev(`(() => { const b = document.querySelector('.prm-row .prm-more'); if (b) b.click(); return 1; })()`);
if (await S('parameters: menu', POP)) count('parameters');
await esc();
if (!PHONE) {
  for (const [lab, re, im] of [['the disc', 0.1, 0.1], ['the line', 0.5, 0.8]]) {
    await ev(`(() => { const p = __cmwPlaneMenu().w2s('L', ${re}, ${im}); PlaneMenu.open('L', null, { clientX: p[0], clientY: p[1] }); return 1; })()`);
    if (await S('plane menu ' + lab, POP)) count('plane menus');
    await esc();
  }
} else {
  if (await ev('Phone.sheet()')) await ev('(Phone.close(true), 1)');
  for (const k of ['edit', 'tools', 'display', 'more']) {
    await ev(`(Phone.open(${JSON.stringify(k)}), 1)`);
    if (await S('phone sheet ' + k, `Phone.sheet() === ${JSON.stringify(k)}`)) count('phone sheets');
    await ev('(Phone.close(true), 1)'); await settled({ max: 5000, until: '!Phone.sheet()' });
  }
}
// ---- the Mountain King example and its hint
const mk = NAMES.findIndex((x) => /mountain/i.test(x));
if (mk < 0) errs.push({ t: 'walk', m: 'no Mountain King among the examples' });
else {
  await ev(`__cmwExample(${mk}), 1`);
  if (await S('Mountain King and its hint', `__cmwSteps().ready.ready && /горного/i.test((document.querySelector('#examplesBtn .exlabel') || {}).textContent || '')`, 30000)) count('Mountain King');
}

const left = left0.concat(await ev('__i18nLeft()'));
errs.push(...logs().filter((l) => /error|exception/i.test(JSON.stringify(l)) && !/favicon|404|fonts\.g|ERR_TUNNEL/.test(JSON.stringify(l))).slice(0, 8));
// a walk that saw less than the page has proves nothing: each part's count against what the page holds
const want = { 'thread planes': 3 * planes.length, 'colour planes': planes.length, 'header menus': 6, examples: NAMES.length, tools: tools.length,
  circle: 1, 'context menus': 1, 'shapes with an editor': KINDS.length, 'palette queries': 10, guide: 1, 'help menu': 1, 'export dialog': 1,
  'export controls': Math.min(Math.max(xb, 1), 30), 'sound on': 1, 'tour chapters': Math.max(chapters.length, 5), parameters: 3, 'Mountain King': 1,
  'step menu': 1, 'play popover': 1 };
if (!PHONE) Object.assign(want, { 'scope choices': Math.max(n, 2), inspector: 1, 'plane menus': 2 });
else Object.assign(want, { 'phone sheets': 4, 'tool more': 1 });
for (const [k, v] of Object.entries(want)) if ((seen[k] || 0) < v) errs.push({ t: 'walk', m: `${k}: ${seen[k] || 0} of ${v}` });
if (planes.length < 3) errs.push({ t: 'walk', m: `the thread showed ${planes.length} planes` });
return { w: W, dark: DARK, chapters: chapters.length, n: left.length, seen, errors: errs, left };
