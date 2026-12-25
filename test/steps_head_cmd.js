// The steps view's plane head (#441), at 1024, 1280 and 1440 px in en, ru and it, on each plane
// of Cayley, then cube with the colour plane last:
// - the head is one row: every item it shows sits on the bar's row, none overlaps the next, none is cut;
// - it keeps the style row (#247) and every control of the bar: the title, the colour plane, the scope, the surface;
// - short of room, the colour-plane button keeps its wheel and its name (its words in its accessible name);
// - the surface is one button, named "Surface: …", that opens a menu of the four, the shown one checked; a pick
//   changes the surface;
// - on a phone the head's controls are in the header and the surface button is the same one;
// - (#1596) on a phone at 360 px, in en, ru and it, each segment of the scope switch keeps the segmented control's 10 px of padding
//   each side of its label;
// - (#364) switching through every Phase style leaves the style buttons where they are, desk and phone, en/ru/it;
// - (UX20, #365) at 1440 px the option bar is in the head; the plane's colour key is the one thing on the plot, the Landscape's in the head.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const settle = async (ms = 500) => { await sleep(ms); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const ns = 'svh' + Date.now();
// a page opened through the kit (loadView: the saved state seeded, the document opened again by go() if its body stops arriving) and waited
// for until `until` is true; one that does not come up throws, naming the page, rather than letting the suite read on a page with no hooks
const up = async (what, view, name, state, lang, until, faces) => {
  await loadView(view, name, state, { lang });
  const r = await settled({ max: 60000, until, faces });
  if (!r.ok) throw new Error(`steps_head: ${what}: the page did not come up within 60000 ms (${JSON.stringify(r.busy)})`);
};
// Cayley, then cube's chain with the upper half-plane: z → w₁ (Möbius) → w₂ (cube)
const st = { v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 'h1', kind: 'halfplane', a: [0, 0], b: [1, 0], ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } };
const open = async (w, h, mobile, lang) => {
  await view(w, h, false, mobile);
  await up(`${w}x${h} ${lang}`, 'steps', `${ns}${lang}`, st, lang, "typeof __cmwSteps === 'function' && __cmwSteps().on && !!document.getElementById('svHead') && !!document.querySelector('#paneL .pane-head')");
  await settle(500);
};
// the head's items, as laid out: each shown item's box, whether it is on the bar's row, cut or overlapping the next
const LAYOUT = `(() => {
  const head = document.querySelector('#paneL .pane-head'), bar = document.getElementById('svHead'), hr = head.getBoundingClientRect(), br = bar.getBoundingClientRect();
  const items = [...bar.children, ...[...head.children].filter((c) => c !== bar)].filter((c) => c.getClientRects().length && c.getBoundingClientRect().width > 0.5);
  const box = (c) => { const r = c.getBoundingClientRect(); return { id: c.id || String(c.className).split(' ').slice(0, 2).join('.'), x: Math.round(r.left - hr.left), y: Math.round(r.top - hr.top), w: Math.round(r.width), h: Math.round(r.height), cut: c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).overflow !== 'visible', mid: r.top + r.height / 2 }; };
  const bs = items.map(box), row = br.top + br.height / 2;
  const off = bs.filter((b) => Math.abs(b.mid - row) > 8).map((b) => b.id);
  const lap = []; const xs = bs.filter((b) => Math.abs(b.mid - row) <= 8).sort((a, b) => a.x - b.x);
  for (let i = 1; i < xs.length; i++) if (xs[i].x < xs[i - 1].x + xs[i - 1].w - 0.5) lap.push(xs[i - 1].id + '/' + xs[i].id);
  const inHead = (sel) => { const e = bar.querySelector(sel) || head.querySelector(sel); return !!e && e.getClientRects().length > 0; };
  return { hh: Math.round(hr.height), bar: bar.className, off, lap, cut: bs.filter((b) => b.cut).map((b) => b.id), right: Math.max(...bs.map((b) => b.x + b.w)), hw: Math.round(head.clientWidth),
    has: { title: inHead('.sv-title'), cp: inHead('.sv-cp'), scope: inHead('.sv-scope') || inHead('.sv-scope-menu'), surf: inHead('.sv-surf1'), styles: inHead('#dcSeg') },
    cpName: (bar.querySelector('.sv-cp') || {}).getAttribute && bar.querySelector('.sv-cp').getAttribute('aria-label'),
    surfName: bar.querySelector('.sv-surf1') && bar.querySelector('.sv-surf1').getAttribute('aria-label') };
})()`;
const runs = [];
for (const lang of ['en', 'ru', 'it']) {
  for (const [w, h] of [[1024, 768], [1280, 800], [1440, 900]]) {
    await open(w, h, false, lang);
    for (const go of [0, 1, 2]) {
      await ev(`__cmwSteps({ go: ${go}, now: true }); 1`); await settle(700);
      const L = await ev(LAYOUT), n = `${lang} ${w} plane ${go}`;
      runs.push({ n, hh: L.hh, bar: L.bar });
      ok(`${n}: the head is one row`, L.off.length === 0 && L.hh <= 44, L);
      ok(`${n}: no item overlaps the next, none is cut, all inside the head`, L.lap.length === 0 && L.cut.length === 0 && L.right <= L.hw + 1, L);
      ok(`${n}: the title, the colour plane, the scope, the surface and the style row all show`, Object.values(L.has).every(Boolean), L.has);
      ok(`${n}: the colour plane and the surface are named`, !!L.cpName && /:/.test(L.surfName || ''), [L.cpName, L.surfName]);
    }
  }
}
// (#2757) the first scene's Phase plane at 1280 px, in English: the title's role is whole (the head's fold has taken none of it)
{
  const r = runs.find((x) => x.n === 'en 1280 plane 0');
  ok('en 1280 plane 0: the role is whole (none of sv-re, sv-rs, sv-c2)', !!r && !/\bsv-(re|rs|c2)\b/.test(r.bar), r);
}
// (rework on #473) the head is not fitted during a glide, and is fitted once it lands: ru at 1024, glide z → w₁ → w₂
await open(1024, 768, false, 'ru');
for (const go of [1, 2]) {
  await ev(`__cmwSteps({ go: ${go} }); 1`);
  for (let i = 0; i < 150; i++) { if (!(await ev('__cmwSteps().moving'))) break; await sleep(100); }
  await settle(600);
  const L = await ev(LAYOUT);
  ok(`ru 1024 after a glide to plane ${go}: the head is one row`, L.off.length === 0 && L.hh <= 44 && L.lap.length === 0, L);
}
// the surface menu (en, 1280): one button, a menu of the four with the shown one checked, a pick changes the surface
await open(1280, 800, false, 'en');
await ev(`document.querySelector('#svHead .sv-surf1').click(); 1`); await settle(400);
const menu = await ev(`(() => { const m = document.querySelector('.pop.menu'); if (!m) return null; return { label: m.getAttribute('aria-label'), items: [...m.querySelectorAll('[role=menuitemradio]')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-checked')) }; })()`);
ok('the surface button opens a menu of the four, Plane checked', menu && menu.label === 'Surface' && menu.items.join() === 'Plane:true,Sphere:false,Landscape:false,Stack:false', menu);
await ev(`[...document.querySelectorAll('.pop.menu [role=menuitemradio]')].find((b) => /Landscape/.test(b.textContent)).click(); 1`); await settle(1500);
const after = await ev(`({ surf: __cmwSteps().surf, name: document.querySelector('#svHead .sv-surf1').getAttribute('aria-label') })`);
ok('a pick in the menu changes the surface, and the button names it', after.surf === 'land' && after.name === 'Surface: Landscape', after);
// the phone: the same surface button in the header
await open(390, 844, true, 'en');
// (the steps view builds its head after the app's first layout: wait for it, at most 6 s on a software renderer)
for (let i = 0; i < 60 && !(await ev(`!!document.querySelector('#svHead .sv-surf1')`)); i++) await sleep(100);
const ph = await ev(`(() => { const b = document.querySelector('#svHead .sv-surf1'), r = b.getBoundingClientRect(); return { ph: document.documentElement.classList.contains('ph'), home: document.getElementById('svHead').parentElement.id, name: b.getAttribute('aria-label'), h: Math.round(r.height), popup: b.getAttribute('aria-haspopup') }; })()`);
ok('on a phone the header holds the same surface button, 40 px or more, with its menu', ph.ph && ph.home === 'top' && ph.name === 'Surface: Plane' && ph.h >= 40 && ph.popup === 'menu', ph);
// (phone on #473) at 360 px (and 390 in ru) the surface button stays clear of the header's ⋯: a tap on its right edge and
// on its middle lands on it; short of room it is its icon and ▾, still named "Surface: …"
// (eyes on #473: on every plane, w₁'s and w₂'s names are wider than z's)
// (#1596) the scope switch's segments keep the segmented control's inner padding (0 10px, notes/DESIGN_SPEC.md) at 360 px, and at
// 320 px in en, ru and it on every plane (where the head is at its tightest), on every plane: the space between a label and its segment's edge, each side; a head that has folded the switch to a menu button
// shows none to measure
const SEG_PAD = 10, LAST_PAD = 5, scopePad = [];   // (LAST_PAD: what the scope keeps in the head's last fold, sv-c5, where the bar would otherwise scroll)
for (const [w, lang, go] of [[360, 'en', 0], [360, 'ru', 0], [390, 'ru', 0], [360, 'en', 1], [360, 'ru', 1], [360, 'it', 1], [360, 'it', 2], [360, 'it', 0], [360, 'en', 2], [360, 'ru', 2], [320, 'en', 0], [320, 'en', 1], [320, 'en', 2], [320, 'ru', 0], [320, 'ru', 1], [320, 'ru', 2], [320, 'it', 0], [320, 'it', 1], [320, 'it', 2]]) {
  await open(w, 800, true, lang);
  for (let i = 0; i < 60 && !(await ev(`!!document.querySelector('#svHead .sv-surf1')`)); i++) await sleep(100);
  await ev(`__cmwSteps({ go: ${go}, now: true }); 1`);
  await settle(800);
  const t = await ev(`(() => { const s = document.querySelector('#svHead .sv-surf1'), m = document.getElementById('hdrMoreBtn'), r = s.getBoundingClientRect(), mr = m.getBoundingClientRect();
    const at = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && !!e.closest('.sv-surf1'); };
    const pad = [...document.querySelectorAll('#svHead .sv-scope > button')].filter((b) => b.getClientRects().length).map((b) => { const g = document.createRange(); g.selectNodeContents(b); const tr = g.getBoundingClientRect(), br = b.getBoundingClientRect(); return { text: ([...b.children].find((c) => c.getClientRects().length) || b).textContent.trim(), left: Math.round((tr.left - br.left) * 10) / 10, right: Math.round((br.right - tr.right) * 10) / 10 }; });
    const bar = document.getElementById('svHead');
    return { right: at(r.right - 3, r.top + r.height / 2), mid: at(r.left + r.width / 2, r.top + r.height / 2), gap: Math.round(mr.left - r.right), name: s.getAttribute('aria-label'), h: Math.round(r.height), pad, scrolls: bar.scrollWidth > bar.clientWidth + 1, c4: bar.classList.contains('sv-c4'), c5: bar.classList.contains('sv-c5') }; })()`);
  if (w <= 360) { scopePad.push(...t.pad); ok(`phone ${w} ${lang} plane ${go}: the header does not scroll sideways`, t.scrolls === false, t); ok(`phone ${w} ${lang} plane ${go}${t.c5 ? ' (sv-c5, the last fold)' : ''}: each scope segment's label keeps ${t.c5 ? LAST_PAD : SEG_PAD} px of padding on both sides`, t.pad.every((x) => x.left >= (t.c5 ? LAST_PAD : SEG_PAD) - 0.5 && x.right >= (t.c5 ? LAST_PAD : SEG_PAD) - 0.5), t.pad); }
  ok(`phone ${w} ${lang} plane ${go}: the surface button is the hit target at its right edge and middle, clear of ⋯, named`, t.right && t.mid && t.gap >= 0 && /: /.test(t.name || '') && t.h >= 40, t);
}
ok('the scope switch showed (not folded to its menu button) on a phone in at least one language and plane', scopePad.length >= 2, scopePad);
// (#364) a style's extra options never shift the style row: switching through every style leaves the style buttons'
// rects unchanged, in the head (1024, 1440) and in a phone's Display sheet (390), in en, ru and it. (standards-ok: the classic
// Phase head's legs repeated the steps head's at the same sizes and go with that view, #998)
const STYLE_RECTS = `(() => { const g = [...document.querySelectorAll('#dcSeg')].find((e) => e.getClientRects().length); if (!g) return null;
  return [...g.querySelectorAll('button, [role=radio]')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(','); }).join(' '); })()`;
for (const lang of ['en', 'ru', 'it']) {
  for (const [w, h, mobile] of [[1024, 768, false], [1440, 900, false], [390, 844, true]]) {
    await view(w, h, false, mobile);
    await up(`style row ${w}x${h} ${lang}`, 'steps', `${ns}s${lang}${w}1`, Object.assign({}, st, { view: { main: 'phase' } }), lang, "typeof window.__cmwPaneStatus === 'function' && typeof __cmwSteps === 'function'");
    await settle(500);
    if (mobile) { await ev(`Phone.open('display'), 1`); await settle(1000); }
    // (the style row is built after the page's first layout, later on a loaded runner than the fixed wait above: wait for it, at most 15 s)
    await settled({ only: true, max: 15000, until: `(() => { const g = [...document.querySelectorAll('#dcSeg')].find((e) => e.getClientRects().length); return !!g && g.querySelectorAll('button, [role=radio]').length >= 3; })()` });
    const n = await ev(`(() => { const g = [...document.querySelectorAll('#dcSeg')].find((e) => e.getClientRects().length); return g ? g.querySelectorAll('button, [role=radio]').length : 0; })()`);
    const seen = [];
    for (let i = 0; i < n; i++) {
      await ev(`(() => { const g = [...document.querySelectorAll('#dcSeg')].find((e) => e.getClientRects().length); g.querySelectorAll('button, [role=radio]')[${i}].click(); return 1; })()`); await settle(500);
      seen.push(await ev(STYLE_RECTS));
    }
    const tag = `${w} ${lang}`;
    ok(`#364 ${tag}: the style row shows (${n} styles)`, n >= 3, n);
    ok(`#364 ${tag}: switching through every style leaves the style buttons where they were`, seen.length > 0 && seen.every((r) => r === seen[0]), seen);
  }
}
// (#1047) the Landscape with All sheets, the chain √, cos, log and Height = Im F, at 1024 × 768: the title keeps its
// words, whole ("z · landscape of Im F", else "z · landscape"; no word is cut) and is not folded to the plane's letter alone
// (and at 1460 × 900 in en: the scope is a menu button and the key, folded to its glyph while the bar was short, is unfolded again, as the bar fits beside it)
for (const [lang, W, H] of [['en', 1024, 768], ['ru', 1024, 768], ['it', 1024, 768], ['en', 1460, 900]]) {
  const okl = (n, pass, detail) => ok(`${lang} ${W} × ${H} ${n}`, pass, detail);
  const LAND = Object.assign({}, st, { shapes: [], height: 'im', sheets: true,
    steps: [{ type: 'root', params: { n: 2 }, on: true }, { type: 'cos', params: {}, on: true }, { type: 'log', params: {}, on: true }] });
  await view(W, H, false, false);
  // (waits on a condition: the state the next step reads, polled every 100 ms for up to 15 s)
  const until = async (expr, faces) => (await settled({ until: expr, faces, max: 15000, only: true, poll: 100 })).ok;
  await up(`landscape ${W}x${H} ${lang}`, 'steps', `${ns}land${lang}${W}`, LAND, lang, `typeof __cmwSteps === 'function' && !!document.querySelector('#svHead .sv-title')`, true);
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  // (the head is fitted: the surface is the Landscape, the title shows its words, and the bar's classes hold across two reads)
  await until(`(() => { const b = document.getElementById('svHead'), k = b.className + '|' + b.querySelector('.sv-title').innerText, r = window.__fk !== k; window.__fk = k;
    return __cmwSteps().surf === 'land' && /Im F/.test(b.querySelector('.sv-title').textContent) && !r; })()`);
  const title = await ev(`(() => { const t = document.querySelector('#svHead .sv-title'), r = t.getBoundingClientRect();
    return { surf: __cmwSteps().surf, hh: Math.round(document.querySelector('#paneL .pane-head').getBoundingClientRect().height), w: Math.round(r.width), cw: t.clientWidth, sw: t.scrollWidth, full: t.textContent, tip: t.getAttribute('data-tip'), before: getComputedStyle(t.querySelector('.sv-role'), '::before').content.replace(/"/g, ''), cut: [...document.querySelectorAll('#svHead, #svHead *')].filter((e) => { const c = getComputedStyle(e); return c.textOverflow === 'ellipsis' || (/hidden|clip/.test(c.overflowX) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && !/^(svg|path|canvas)$/i.test(e.tagName)); }).map((e) => e.id || String(e.className).slice(0, 30)), text: t.innerText, bar: document.getElementById('svHead').className }; })()`);
  info[`title${W}${lang}`] = title;
  const short = /\bsv-rs\b/.test(title.bar);
  okl('Landscape, All sheets, √ cos log: the title keeps its role, whole: "z · landscape of Im F" or "z · landscape"', title.surf === 'land' && !/\bsv-c2\b/.test(title.bar) && /Im F/.test(title.full || '') && (!short || title.before.length > 3), title);
  okl('Landscape, All sheets: the head is one row (under 48 px)', title.hh < 48, title);
  okl('Landscape, All sheets: the title is not folded to the plane\'s letter (it is 40 px or more: the letter, the dot and a word)', title.cw >= 40, title);
  okl('Landscape, All sheets: the role as one word has the whole title as its tip', !short || /^z · .*Im F/.test(title.tip || ''), title);
  okl('Landscape, All sheets: nothing in the steps bar is ellipsized or cut', title.cut.length === 0, title.cut);
  // (#1047) the fold order: the scope's switch is a menu button before the colour-plane button is its wheel, and the title's role goes last
  const fold = await ev(`(() => { const b = document.getElementById('svHead'), c = b.classList, m = b.querySelector('.sv-scope-menu'), sg = b.querySelector('.sv-scope:not(.sv-scope-menu)');
    const mr = m.getBoundingClientRect(), t = b.querySelector('.sv-title').getBoundingClientRect();
    return { cls: b.className, sm: c.contains('sv-sm'), c1: c.contains('sv-c1'), c2: c.contains('sv-c2'), keyFolded: (() => { const lg = document.getElementById('leftLegend'); return !!lg && !lg.hidden && lg.classList.contains('glyph'); })(), glyph: (() => { const lg = document.getElementById('leftLegend'); return !lg || lg.hidden || lg.classList.contains('glyph'); })(), si: c.contains('sv-si'), menuShown: mr.width > 0, segShown: sg.getBoundingClientRect().width > 0, menuH: Math.round(mr.height), tw: Math.round(t.width),
      name: m.getAttribute('aria-label'), popup: m.getAttribute('aria-haspopup'), text: m.textContent.trim() }; })()`);
  info[`fold${W}${lang}`] = fold;
  if (W === 1460) okl('Landscape, All sheets: the scope is a menu button and the Height key is unfolded again, the bar fitting beside it', fold.sm && !fold.keyFolded && title.hh < 48, fold);
  okl('the fold order: the Height key is a glyph while the scope is a menu button, unless the bar fits beside the unfolded key (one row)', !fold.sm || fold.keyFolded || fold.glyph || title.hh < 48, fold);
  okl('the fold order: the role goes last (sv-c2 only with sv-c1 and sv-sm)', !fold.c2 || (fold.c1 && fold.sm && fold.si), fold);
  okl('the folded scope is one menu button, haspopup=menu, named "Where colour shows: Everywhere", its words "Everywhere"',
    fold.sm ? fold.menuShown && !fold.segShown && fold.popup === 'menu' && (lang !== 'en' || (fold.name === 'Where colour shows: Everywhere' && fold.text === 'Everywhere')) : !fold.menuShown && fold.segShown, fold);
  if (lang === 'en' && fold.sm) {
    await ev(`document.querySelector('.sv-scope-menu').click(); 1`);
    await until(`!!document.querySelector('.pop.menu [role=menuitemradio]')`);
    const sm = await ev(`(() => { const m = document.querySelector('.pop.menu'); return m && { label: m.getAttribute('aria-label'), items: [...m.querySelectorAll('[role=menuitemradio]')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-checked')) }; })()`);
    okl('the scope button opens a menu of the two, Everywhere checked', sm && sm.label === 'Where colour shows' && sm.items.join() === 'Everywhere:true,Inside regions:false', sm);
    await ev(`[...document.querySelectorAll('.pop.menu [role=menuitemradio]')].find((b) => /Inside/.test(b.textContent)).click(); 1`);
    await until(`__cmwSteps().scope === 'in' && /Inside/.test(document.querySelector('.sv-scope-menu').textContent)`);
    const after = await ev(`(() => { const m = document.querySelector('.sv-scope-menu'); return { scope: __cmwSteps().scope, name: m.getAttribute('aria-label'), text: m.textContent.trim() }; })()`);
    okl('a pick changes the scope, and the button names it', after.scope === 'in' && after.name === 'Where colour shows: Inside regions' && after.text === 'Inside', after);
  }
}
const SV_ELL = 12, SV_MORE = 40;   // (the ellipsis' room, and the room a cut role has beyond its first word: svFitHead's SV_ROLE_ELL and SV_ROLE_MORE)
// the Landscape carried past the colour plane, ln|w₁| on w₂: the title's role is long ("landscape of ln|w₁|, carried from w₁").
// Where it does not fit whole (1024 and 1280 px) the head shows its short form, which keeps where the surface is carried from
// ("landscape, carried from w₁"), the whole title in its tip; at 1440 px it is whole
const CLAUSE = { en: 'carried from w₁', ru: 'перенесённый из w₁', it: 'trasportato da w₁' };
for (const [lang, W, H] of [1024, 1280, 1440].flatMap((w) => ['en', 'ru', 'it'].map((l) => [l, w, w === 1024 ? 768 : w === 1280 ? 800 : 900]))) {
  await view(W, H, false, false);
  const CARRY = Object.assign({}, st, { shapes: [], height: 'log', steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }] });
  await up(`carry ${lang}`, 'steps', `${ns}carry${lang}`, CARRY, lang, "typeof __cmwSteps === 'function' && __cmwSteps().on && !!document.querySelector('#svHead .sv-title')", true);
  await ev(`__cmwSteps({ T: 1, surf: 'land', go: 2, now: true }); 1`);
  await settled({ max: 60000, until: "__cmwSteps().i === 2 && __cmwSteps().surf === 'land' && !__cmwSteps().moving" });
  await settled({ max: 60000 });
  const C = await ev(`(() => { const b = document.getElementById('svHead'), t = b.querySelector('.sv-title'), role = t.querySelector('.sv-role'), head = document.querySelector('#paneL .pane-head'), hr = head.getBoundingClientRect();
    const kids = [...b.children, ...[...head.children].filter((c) => c !== b)].filter((c) => c.getClientRects().length && c.getBoundingClientRect().width > 0.5);
    const sp = [...head.children].find((c) => c.classList.contains('grow')), wordW = (text) => { const r = document.createElement('span'); r.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:400 13px ' + getComputedStyle(role).fontFamily; r.textContent = text; document.body.appendChild(r); const w = r.getBoundingClientRect().width; r.remove(); return Math.round(w); };
    const words = role.textContent.trim().split(' '), re = b.classList.contains('sv-re'), rs = b.classList.contains('sv-rs'), shown = re ? [...role.children].filter((w) => !w.classList.contains('sv-wx')).length : rs ? 1 : words.length;
    return { hh: Math.round(hr.height), empty: sp ? Math.round(sp.getBoundingClientRect().width) : -1, has: { title: !!t.getClientRects().length, cp: !!b.querySelector('.sv-cp').getClientRects().length, surf: !!b.querySelector('.sv-surf1').getClientRects().length, styles: !!document.getElementById('dcSeg') && document.getElementById('dcSeg').getClientRects().length > 0 },
      cut: role.classList.contains('sv-cut') && getComputedStyle(role, '::after').content.replace(/"/g, '') === '…' && role.scrollWidth <= role.clientWidth + 1, tip: t.getAttribute('data-tip'), firstW: wordW(words[0]), nextW: shown < words.length ? wordW(words[shown]) : 0, bar: b.className, full: t.textContent, shown: t.innerText, roleW: Math.round(role.getBoundingClientRect().width), role: role.textContent, short: (role.dataset.short || '') + (role.dataset.shortP || ''), shortP: role.dataset.shortP || '', shortFont: getComputedStyle(role, '::after').fontStyle + ' ' + getComputedStyle(role, '::after').fontFamily, nameFont: (() => { const i = t.querySelector('.sv-role i'); return i ? getComputedStyle(i).fontStyle + ' ' + getComputedStyle(i).fontFamily : ''; })(), kept: [...role.children].filter((w) => !w.classList.contains('sv-wx')).map((w) => w.textContent).join(''), tnote: !!document.querySelector('#svTnote') && !document.querySelector('#svTnote').hidden,
      hw: Math.round(head.clientWidth), kids: kids.map((c) => (c.id || String(c.className).slice(0, 14)) + ':' + Math.round(c.getBoundingClientRect().left - hr.left) + '+' + Math.round(c.getBoundingClientRect().width)), T: __cmwSteps().T, surf: __cmwSteps().surf, stage: __cmwSteps().stage }; })()`);
  info[`carry${lang}${W}`] = C;
  const n = `${lang} ${W} carried Landscape`;
  const cut = /\bsv-(re|rs)\b/.test(C.bar);
  ok(`${n}: the head is one row, the title, the colour plane and the surface all show`, C.hh <= 44 && C.has.title && C.has.cp && C.has.surf, C);
  // (the role as the head shows it: whole, its whole words cut by the room with an ellipsis (sv-re), its short form (sv-rs), or none
  // (sv-c2))
  const seen = /\bsv-c2\b/.test(C.bar) ? '' : /\bsv-rs\b/.test(C.bar) ? C.short : /\bsv-re\b/.test(C.bar) ? C.kept + '…' : C.role;
  ok(`${n}: the role shown keeps where the surface is carried from ("${CLAUSE[lang]}")`, !!seen && seen.includes(CLAUSE[lang]), { seen, C });
  if (W === 1440) ok(`${n}: the role is whole (control)`, !cut && !/\bsv-c2\b/.test(C.bar), C);
  // (the scenario: at 1024 and 1280 px the carried title does not fit whole, and the fold lands on the role: a leg that the fold
  // never reaches would pass empty)
  else ok(`${n}: the role is shown short (sv-rs) or cut to the room (sv-re), not dropped (sv-c2) or left whole over the head`, cut && !/\bsv-c2\b/.test(C.bar) && C.roleW > 0, C);
  if (W !== 1440) ok(`${n}: the role is shown as its short form (sv-rs)`, /\bsv-rs\b/.test(C.bar) && !/\bsv-c2\b/.test(C.bar), C);
  if (W !== 1440) ok(`${n}: shown short, the plane's name that ends it is set as the role's other plane names are (italic, the maths face)`, C.shortP === 'w₁' && !!C.nameFont && C.shortFont === C.nameFont, { shortP: C.shortP, shortFont: C.shortFont, nameFont: C.nameFont });
  ok(`${n}: shown short, the title's tip has the whole title`, !/\bsv-rs\b/.test(C.bar) || C.tip === C.full, C);
  ok(`${n}: a role cut short leaves no room for the word that follows it (the room left is the role's, not a first word with a gap after it)`, !/\bsv-re\b/.test(C.bar) || C.nextW === 0 || C.empty < C.nextW + SV_ELL, C);
  ok(`${n}: a role cut to the room is its whole words and an ellipsis (no word cut), and the title's tip has the whole title`, !/\bsv-re\b/.test(C.bar) || (C.cut && C.tip === C.full), C);
  ok(`${n}: the role shows more than its first word when it is cut by the room`, !/\bsv-re\b/.test(C.bar) || C.roleW >= C.firstW + SV_MORE, C);
}
// (UX20, #365) at 1440 px: on the plane the option bar is in X's pane head and the colour key is the one thing on the plot; on
// the Landscape the option bar and the key are both in the head, and nothing is over the plot
await open(1440, 900, false, 'en');
const UX20 = `(() => { const F = document.getElementById('leftFoot'), plot = document.getElementById('plotL'), L = document.getElementById('leftLegend'); return { head: !!F && F.parentNode.classList.contains('pane-head'), leg: !!L && L.parentNode.classList.contains('pane-head'), bars: plot ? [...plot.querySelectorAll(':scope > .options, :scope > .legend-chip:not([hidden]):not(.calc-chip)')].filter((e) => e.getClientRects().length).length : -1 }; })()`;
for (const surf of ['plane', 'land']) {
  await ev(`__cmwSteps({ surf: '${surf}' }), 1`);
  await settled({ max: 60000, until: `__cmwSteps().surf === '${surf}' && __cmwSteps().ready.ready && !__cmwSteps().moving` });
  const g = await ev(UX20);
  info['ux20 ' + surf] = g;
  if (surf === 'plane') ok('UX20/#365 1440 plane: the option bar is in X\'s pane head, the colour key is the one thing on the plot', g.head && !g.leg && g.bars === 1, g);
  else ok('UX20 1440 Landscape: the option bar and the key are in X\'s pane head, nothing over the plot', g.head && g.leg && g.bars === 0, g);
}
info.runs = runs.map((r) => `${r.n}: ${r.hh} px, ${r.bar.replace('sv-head', '').trim() || 'whole'}`);
info.checks = 'steps view head: one row at 1024/1280/1440 in en/ru/it on every plane, the surface menu, the phone';
return { pass: fails.length === 0, fails, info };
