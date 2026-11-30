// "No English left" (phase 2b, notes/i18n/PHASE2B.md) in the steps view: the Russian interface through the steps view's
// thread (every plane on each surface, the colour plane chosen on each plane, the colour scope's choices, the play popover
// and a step's menu), the header's menus, every example on the plane and as a landscape, every drawing tool and shape
// editor, the context menus, the palette, the guide, the help menu, the export dialog and its controls, the sound popover,
// every step of every tour chapter, the Inspector and Parameters, the planes' menu, and on narrow screens the drawers, the
// tool sheet and every phone sheet. test/i18n_scan.js records every string with a Latin word that is not allowed (math,
// key names, file formats, product names, the app's name). A command file for a CDP daemon (test/cdp_kit README). For
// another width, prepend `globalThis.WALK = { w: 390, dark: true };`. Result: { w, dark, chapters, n, errors, left: [{ text,
// words, where, state }] }; n = 0 passes.
const P = globalThis.WALK || {};
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const W = P.w || 1440, DARK = !!P.dark, BASE = `http://localhost:${PORT}/`, PHONE = W < 768;
const SCAN = fs.readFileSync(path.join(DIR, '..', 'i18n_scan.js'), 'utf8');
const tryEv = async (js) => { try { return await ev(js); } catch (e) { return null; } };
// a page of its own, its scene written to the page's storage before it loads
const open = async (ns, st) => {
  await seed(ns, st);
  await go(`${BASE}test.html?ns=${ns}&lang=ru`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !__cmwSteps().moving && !!document.querySelector('#svStrip .sv-plane')` });
  await ev(SCAN);
};
// scan the page once the thread is at rest
const S = async (label, ms = 350) => { await sleep(ms); await settled({ max: 20000, until: '!__cmwSteps().moving' }); await ev(`__i18nScan(${JSON.stringify(label)})`); };
const esc = async () => { await key('Escape'); await sleep(200); };
const clickId = async (id) => ev(`(() => { const b = document.getElementById(${JSON.stringify(id)}); if (!b) return false; b.click(); return true; })()`);
const center = async (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : null; })()`);
const more = async () => { const vis = await ev(`(() => { const b = document.getElementById('hdrMoreBtn'); return !!b && getComputedStyle(b).display !== 'none'; })()`); if (vis) { await clickId('hdrMoreBtn'); await sleep(300); } return vis; };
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
    await S(`steps ${surf} plane ${p}`);
  }
}
await ev(`__cmwSteps({ surf: 'plane' }), 1`);
for (const p of planes) {
  await ev(`__cmwSteps({ go: ${p}, now: true }), 1`);
  await ev(`__cmwSteps({ T: ${p} }), 1`);
  await S(`steps colour plane ${p}`);
}
// the colour scope's choices, as the user picks them
const n = await ev(`document.querySelectorAll('#svHead .sv-scope [role=radio]').length`);
for (let i = 0; i < n; i++) {
  await ev(`document.querySelectorAll('#svHead .sv-scope [role=radio]')[${i}].click(), 1`);
  await S(`steps scope choice ${i}`);
}
await ev(`__cmwSteps({ T: 0, go: 0, now: true }), 1`);
// the play popover and a step's menu
await ev(`(() => { const b = document.querySelector('#svStrip .sv-play ~ .sv-more, #svStrip .sv-playmore, #svStrip [aria-haspopup]'); if (b) b.click(); })()`);
await S('steps play popover');
await esc();
await ev(`(() => { const b = document.querySelector('#svStrip .sv-fwrap .sv-more'); if (b) b.click(); })()`);
await S('steps step menu');
await esc();

// ---- the header and its menus (through More where the bar folds)
for (const id of ['settingsBtn', 'exportBtn', 'shareBtn', 'helpBtn', 'soundMore', 'examplesBtn']) {   // (Language is in Settings)
  if (await more()) await S('more menu');
  await clickId(id); await S('menu ' + id, 500); await esc(); await esc();
}
// ---- every example, its hover readout, and the example as a landscape
for (let i = 0; i < 40; i++) {
  const ok = await ev(`(() => { try { __cmwExample(${i}); return true; } catch (e) { return String(e); } })()`);
  if (ok !== true) break;
  await S('example ' + i, 1500);
  const c = await center('#overlayL');
  if (c) { await move(c[0], c[1]); await S(`example ${i} hover`, 400); }
  await ev(`__cmwSteps({ surf: 'land' }), 1`); await S(`example ${i} land`, 900);
  await ev(`__cmwSteps({ surf: 'plane' }), 1`); await sleep(300);
}
// ---- tools: each tool's hint
const tools = await ev(`[...document.querySelectorAll('.tool[data-tool]')].map((b) => b.dataset.tool)`);
for (const t of [...new Set(tools)]) { await ev(`(() => { const b = document.querySelector('.tool[data-tool=${t}]'); b && b.click(); })()`); await S('tool ' + t, 250); }
await esc();
// ---- a circle drawn, the shape's context menu and the empty plane's
await ev(`__cmwExample(0), 1`); await S('example 0 again', 1500);
{
  const L = await center('#overlayL');
  if (L) {
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=circle]'); b && b.click(); })()`);
    await drag(L[0], L[1], L[0] + 60, L[1], 8, 20); await S('drew circle', 800);
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=select]'); b && b.click(); })()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: L[0] + 60, y: L[1], button: 'right', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: L[0] + 60, y: L[1], button: 'right', clickCount: 1 });
    await S('context menu circle', 900);
    await esc();
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: L[0] - 80, y: L[1] - 70, button: 'right', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: L[0] - 80, y: L[1] - 70, button: 'right', clickCount: 1 });
    await S('context menu empty', 900);
    await esc();
  }
}
// ---- one shape of each kind drawn by drag, with its editor open
{
  const L = await center('#overlayL');
  if (L) {
    let dx = -120;
    for (const t of ['segment', 'line', 'ray', 'arc', 'disc', 'rect', 'halfplane', 'annulus', 'sector', 'cgrid', 'pgrid', 'curve', 'point']) {
      const ok = await ev(`(() => { const b = document.querySelector('.tool[data-tool=${t}]'); if (!b || !b.offsetParent) return false; b.click(); return true; })()`);
      if (!ok) continue;
      if (t === 'point') await click(L[0] + dx, L[1] + 40); else await drag(L[0] + dx, L[1] - 40, L[0] + dx + 50, L[1] + 30, 10, 20);
      await S('drew ' + t, 700);
      await ev(`(() => { const r = document.querySelector('#shapeList .shape.sel .shape-name, #shapeList .shape:last-child .shape-name'); r && r.click(); })()`);
      await S('editor ' + t, 500);
      dx += 20;
    }
    await ev(`(() => { const b = document.querySelector('.tool[data-tool=select]'); b && b.click(); })()`);
  }
}
// ---- the palette with queries
for (const q of ['', 'sin', 'tan', 'язык', 'language', 'нули', 'z^2', 'f(z', 'экспорт', 'deform']) {
  await key('k', 4); await sleep(300); if (q) await type(q); await S('palette ' + q, 700); await esc();
}
// ---- the guide, the help menu, the export dialog and its menus
await key('?'); await S('guide', 1200); await esc();
await tryEv(`Tour.openHelpMenu && Tour.openHelpMenu(document.getElementById('helpBtn')), 1`); await S('help menu', 600); await esc();
await key('e', 4); await S('export dialog', 2500);
const xb = await ev(`[...document.querySelectorAll('.modal-bg button[aria-haspopup], .modal-bg summary, .modal-bg [role=tab], .modal-bg .seg button')].length`);
for (let i = 0; i < Math.min(xb, 30); i++) {
  await ev(`(() => { const b = [...document.querySelectorAll('.modal-bg button[aria-haspopup], .modal-bg summary, .modal-bg [role=tab], .modal-bg .seg button')][${i}]; b && b.click(); })()`);
  await S('export control ' + i, 900);
  await ev(`(() => { const m = document.querySelector('#popHost > .pop, .menu:popover-open'); if (m) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); })()`); await sleep(150);
}
await esc(); await esc();
// ---- the sound popover and Sound on
await ev(`(() => { const b = document.getElementById('soundMore'); b && b.click(); })()`); await S('sound popover', 700); await esc();
await key('M', 8); await S('sound on', 1500); await key('M', 8); await sleep(400);
// ---- the tour: every step of every chapter
const chapters = await ev(`Tour.chapters().map((c) => c.id)`);
for (const ch of chapters) {
  await ev(`Tour.start({ chapter: ${JSON.stringify(ch)} }), 1`); await sleep(1500);
  for (let s = 0; s < 40; s++) {
    const cur = await ev(`JSON.stringify(Tour.current())`);
    if (cur === 'null' || !cur.includes(`"${ch}"`)) break;
    await S(`tour ${cur}`, 700);
    await ev(`Tour.next(), 1`); await sleep(900);
  }
  await S('tour end ' + ch, 500);
  await ev(`Tour.stop(), 1`); await sleep(800);
}
// ---- the phone and tablet panels: the drawers and the tool More sheet
if (W < 1024) {
  for (const id of ['toggleLeft', 'toggleRight']) { await more(); if (await clickId(id)) { await S('drawer ' + id, 900); await esc(); } }
  await ev(`(() => { const t = document.getElementById('toolMore'); if (t) t.open = true; })()`); await S('tool more', 600);
  await ev(`(() => { const t = document.getElementById('toolMore'); if (t) t.open = false; })()`);
}

// (a page load starts the scan afresh: what this page left is kept first)
const left0 = await ev('__i18nLeft()');
// ---- the Inspector, Parameters (add, a refused name, rename, the number's menu), the planes' menu (a zeros-and-poles chain,
// a shape) and, on a phone, every sheet
await open(`xbi-walk15-${W}-${Date.now()}`, { v3: true, v4: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 60 },
  shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.6 }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: 'a', d: '1' }, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }],
  params: [{ name: 'a', value: 0.5, min: -2, max: 2, step: 0.01 }] });
await tryEv(`(() => { for (const x of document.querySelectorAll('#propsPanel details.ifold')) x.open = true; return 1; })()`); await S('inspector folds', 600);
await tryEv(`(() => { const b = document.querySelector('.prm-add button'); b && b.click(); return 1; })()`); await S('parameters: new number', 500);
await type('д'); await key('Enter'); await S('parameters: a refused name', 500); await esc();
await tryEv(`(() => { const b = document.querySelector('.prm-row .prm-name'); b && b.click(); return 1; })()`); await S('parameters: rename', 500); await esc();
await tryEv(`(() => { const b = document.querySelector('.prm-row .prm-more'); b && b.click(); return 1; })()`); await S('parameters: menu', 500); await esc();
if (!PHONE) {
  for (const [lab, re, im] of [['empty plane', -1.2, -1.1], ['shape', 0.5, 0.8]]) {
    await tryEv(`(() => { const p = __cmwPlaneMenu().w2s('L', ${re}, ${im}); PlaneMenu.open('L', null, { clientX: p[0], clientY: p[1] }); return 1; })()`);
    await S('plane menu ' + lab, 600); await esc();
  }
} else {
  for (const k of ['edit', 'tools', 'display', 'more']) { await tryEv(`(Phone.open(${JSON.stringify(k)}), 1)`); await S('phone sheet ' + k, 800); await tryEv('(Phone.close(true), 1)'); await sleep(300); }
}
// ---- the Mountain King example and its hint
await tryEv(`(() => { for (let i = 0; i < 40; i++) { try { __cmwExample(i); } catch (e) { return -1; } const l = document.querySelector('#examplesBtn .exlabel'); if (l && /горного|mountain/i.test(l.textContent)) return i; } return -1; })()`);
await S('Mountain King and its hint', 1500);

const left = left0.concat(await ev('__i18nLeft()'));
const errs = logs().filter((l) => /error|exception/i.test(JSON.stringify(l)) && !/favicon|404|fonts\.g|ERR_TUNNEL/.test(JSON.stringify(l))).slice(0, 8);
// a walk that saw no thread proves nothing: the planes, three surfaces and (on a desktop, where the head has them) the
// scope's choices must all have been visited, and the tour's chapters
if (planes.length < 3 || (!PHONE && n < 2) || chapters.length < 5) errs.push({ t: 'walk', m: `the thread showed ${planes.length} planes and ${n} scope choices; the tour ${chapters.length} chapters` });
return { w: W, dark: DARK, chapters: chapters.length, n: left.length, errors: errs, left };
