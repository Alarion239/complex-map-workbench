// The steps view's Landscape chrome (#846): the head is one row and the height axis reads evenly.
// - the head (the plane's title, its controls, the Height key's chip, the status light) is one row, under 44 px tall,
//   at 1920, 1440, 1280, 1024 and 780 px wide, in en and ru, on plane w₁ (T = w₂) and on w₂ past T (T = w₁, the longest
//   title; en, T = 2, plane 1 at 1920, 1440, 1100, 900 and 800 px instead, below). The Height key's chip keeps its
//   words only where the bar fits beside them at a level that drops no words of it (the scope as a menu, the
//   colour-plane button as its wheel: SV_KEY_LEVEL); the surface button's name and the title's role outrank them, and
//   the key is its glyph (the .glyph class) otherwise. Each head's state is pinned (WORDS), its fold's margin at least
//   8 px either side (KEY_MARGIN), and on each page a head with more room (its width, which is not the window's: at
//   1280 px the pane is narrower than at 1024) never folds a key that a head with less room shows. (The narrowest head,
//   780 px, keeps clear of where the key's words start to fit: at ru, T = 2, plane 1 they fit from 802 px wide, so at
//   800 px a pixel of another runner's font metrics would show them; at 780 px they miss by 21 px);
// - each head is read at rest: no fit of it for STILL_MS (a strip or a face that changes width late fits it again), or
//   the row fails;
// - the strip's width changing after a fit fits the head again with no resize (#3787): at 1024 px, plane w₁, the Height
//   row made 60 px wider in place folds the key, a 1 px resize then changes nothing, and the row back to its width
//   shows the words again;
// - short of room (1024 px, plane w₁, no spacer, then one of 100 and 200 px set in the head): the key keeps its words
//   with none and folds to its glyph with either, the head still one row; folded with a spacer, folded with every wider
//   one;
// - the chip shown after the head's fit (the legend's draw shows it and writes its words on a later frame than a fit
//   may run): at ru 780 px, T = 2, plane 1, the chip hidden while a 1 px resize fits the head, then shown again by the
//   next draw, is folded to its glyph and the head is one row; the head is fitted at most LATE_FITS times from the
//   chip's hiding on (when it hides, at the resize, then when it shows: its fold changes its size and fits nothing
//   more), not once over IDLE_FRAMES idle frames, and no ResizeObserver loop is reported;
// - the height axis (the last frame's labels, __cmwLandTicks) has no two labels less than 18 px apart on the screen, at
//   plane w₁ and w₂ at rest and held between them;
// - the height ruler's name (__cmwLandHeight) on a frame held mid-glide is the one at rest on the plane the floor's
//   axis names name there (the nearer plane): held at x = 1.4 it is w₁'s at rest, at 1.6 and at the glide's last frames
//   (1.999, 1.9999) w₂'s, so nothing changes when the glide comes to rest on w₂ (#2825); and from w₂ back the same,
//   held at 1.0001, 1.001 and 1.4 it is w₁'s. the keys' words (the Height key on the Landscape, the colour key's line
//   on the plane) follow the same rule (#2831);
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const rAF2 = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))';
const headOf = () => ev(`(() => { const h = document.querySelector('#leftLegend') && document.querySelector('#leftLegend').parentNode, l = document.getElementById('leftLegend'); return h && l ? { h: Math.round(h.getBoundingClientRect().height), inHead: h.classList.contains('pane-head'), glyph: l.classList.contains('glyph'), w: Math.round(l.getBoundingClientRect().width), room: Math.round(h.clientWidth), bar: document.getElementById('svHead').className.replace('sv-head', '').trim() } : null; })()`);
// the head at rest: its fit count (__cmwSteps().fits) unchanged for STILL_MS, read every 100 ms, within STILL_MAX_MS; null when it
// never rests (a row that reads it then fails: a head read while it is still being fitted says nothing of where it rests)
// (STILL_MS: twice the ~600 ms after which the strip's Height row settles narrower, the late change measured in #3787; a head that
// has not rested by STILL_MAX_MS fails closed)
const STILL_MS = 1200, STILL_MAX_MS = 15000;
const fitsStill = async () => {
  const t0 = Date.now();
  let f = await ev('__cmwSteps().fits'), at = Date.now();
  while (Date.now() - t0 < STILL_MAX_MS) {
    await ev('new Promise((r) => setTimeout(() => r(1), 100))');
    const g = await ev('__cmwSteps().fits');
    if (g !== f) { f = g; at = Date.now(); } else if (Date.now() - at >= STILL_MS) return f;
  }
  return null;
};
// the page in lang at w px wide, the Landscape on plane p (with T at plane T, else the default T)
const open = async (w, lang, T, p) => {
  await view(w, 900, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=${lang}&ns=landchrome${w}${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'in', surf: 'land'${T ? `, T: ${T}` : ''}, go: ${p}, now: true }); 1`);
  await settled({ max: 60000 });
};
// the key's state at each head: language, T, plane -> words (W) or glyph (G) at each width of WIDTHS (the page's own, else the
// default). Each head is pinned clear of where the key's words start to fit: the fit's margin (its room less the bar, the rest of
// the head and the key's words; __cmwSteps().keyMargin) at least KEY_MARGIN either side, so another runner's font metrics do not
// move it. The margins below were measured on ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe)), one load a width (three at 1280, 1024
// and 780 px, the same to 0.01 px; the row checks the margin on every run). en,
// T = 2, plane 1 sits on that edge from 1280 to 780 px (margins −7.37 at 1280, +0.63 at 1024, +4.63 at 780, −5.37 at 770), so that
// page is read at widths clear of it (+55.6 at 1440, +76.6 at 1100, +27.6 at 900, +24.6 at 800); the other pages' margins are
// 21 px or more at every width read (#3787)
const KEY_MARGIN = 8;
const WIDTHS_DEFAULT = [1920, 1440, 1280, 1024, 780];
const WIDTHS = { 'en 2 1': [1920, 1440, 1100, 900, 800] };
const widthsOf = (key) => WIDTHS[key] || WIDTHS_DEFAULT;
const WORDS = { 'en 2 1': 'WWWWW', 'en 1 2': 'WWGGG', 'ru 2 1': 'WWGGG', 'ru 1 2': 'WGGGG' };
info.head = {};
for (const lang of ['en', 'ru']) for (const [T, p] of [[2, 1], [1, 2]]) for (const w of widthsOf(`${lang} ${T} ${p}`)) {
  await open(w, lang, T, p);
  const still = await fitsStill();
  const name = `${lang} ${w} px, T = ${T}, plane ${p}`, r = info.head[name] = await headOf();
  ok(`${name}: the head comes to rest (no fit for ${STILL_MS} ms, within ${STILL_MAX_MS} ms)`, still !== null, r);
  ok(`${name}: the head is one row (under 44 px)`, !!r && r.inHead && r.h < 44, r);
  const words = WORDS[`${lang} ${T} ${p}`][widthsOf(`${lang} ${T} ${p}`).indexOf(w)] === 'W';
  ok(`${name}: the Height key chip ${words ? 'keeps its words' : 'is its glyph'}`, !!r && (words ? !r.glyph && r.w > 60 : r.glyph && r.w < 40), r);
  const margin = await ev('__cmwSteps().keyMargin');
  if (r) r.margin = margin == null ? null : Math.round(margin * 100) / 100;
  ok(`${name}: the key's fold margin is at least ${KEY_MARGIN} px either side (else re-pin this head at a width clear of the fold)`, typeof margin === 'number' && Math.abs(margin) >= KEY_MARGIN, r);
}
// (on each page, by the head's room: folded on a head, folded on every head with less room)
for (const key of Object.keys(WORDS)) {
  const [lang, T, p] = key.split(' '), rs = widthsOf(key).map((w) => info.head[`${lang} ${w} px, T = ${T}, plane ${p}`]).filter(Boolean).sort((a, b) => b.room - a.room);
  const first = rs.findIndex((r) => r.glyph);
  ok(`${key}: a head with more room never folds a key that a head with less room shows`, first < 0 || rs.slice(first).every((r) => r.glyph), rs.map((r) => [r.room, r.glyph]));
}
// short of room: a spacer in the head, the head fitted again (a resize)
await open(1024, 'en', 2, 1);
info.spacer = {};
for (const sp of [0, 100, 200]) {
  // (spacer 0: none in the head; an element there, however narrow, takes a gap of the row)
  await ev(`(() => { const l = document.getElementById('leftLegend'); let s = document.getElementById('lhSpacer'); if (!${sp}) { if (s) s.remove(); return 1; } if (!s) { s = document.createElement('div'); s.id = 'lhSpacer'; s.style.flex = 'none'; l.parentNode.insertBefore(s, l); } s.style.width = '${sp}px'; return 1; })()`);
  await view(1025, 900, false, false);
  await ev(`await ${rAF2}; 1`);
  await view(1024, 900, false, false);
  await settled({ max: 20000 });
  await ev(`await ${rAF2}; 1`);
  const r = info.spacer[sp] = await headOf();
  ok(`spacer ${sp} px: the head is one row (under 44 px)`, !!r && r.inHead && r.h < 44, r);
  if (sp === 0) ok(`spacer ${sp} px: the Height key chip keeps its words`, !!r && !r.glyph && r.w > 60, r);
  else ok(`spacer ${sp} px: the Height key chip is folded to its glyph`, !!r && r.glyph && r.w < 40, r);
}
const sps = Object.keys(info.spacer).map(Number).sort((a, b) => a - b), firstFold = sps.findIndex((sp) => info.spacer[sp] && info.spacer[sp].glyph);
ok('the Height key chip, folded with a spacer, is folded with every wider one', firstFold < 0 || sps.slice(firstFold).every((sp) => info.spacer[sp] && info.spacer[sp].glyph), info.spacer);
// the strip's width changing after a fit (its row laid out again, a face loaded late) fits the head again, with no resize: at
// 1024 px, plane w₁, the key keeps its words; the Height row is then made 60 px wider in place, and the key folds to its glyph;
// then a 1 px resize, which fits the head whatever its key, leaves the key as it was (the fit was already the one for the head as
// it is); the row back to its width, the key keeps its words again
await open(1024, 'en', 2, 1);
const rest0 = await fitsStill();
info.strip = { before: await headOf() };
const widen = (px) => ev(`(() => { const b = document.querySelector('#heightSeg > button'); b.style.paddingRight = ${px ? `'${px}px'` : "''"}; return 1; })()`);
await widen(60);
const rest1 = await fitsStill();
info.strip.wider = await headOf();
await view(1025, 900, false, false); await ev(`await ${rAF2}; 1`); await view(1024, 900, false, false);
const rest2 = await fitsStill();
info.strip.resized = await headOf();
info.strip.rested = [rest0, rest1, rest2].map((x) => x !== null);
ok('the strip 60 px wider: the head is fitted again, the key folded to its glyph, before any resize', rest0 !== null && rest1 !== null && !!info.strip.before && !info.strip.before.glyph && !!info.strip.wider && info.strip.wider.glyph, info.strip);
ok('the strip 60 px wider: a resize then leaves the key as it was', rest1 !== null && rest2 !== null && !!info.strip.wider && !!info.strip.resized && info.strip.resized.glyph === info.strip.wider.glyph, info.strip);
await widen(0);
const rest3 = await fitsStill();
info.strip.back = await headOf();
info.strip.rested.push(rest3 !== null);
ok('the strip back to its width: the key keeps its words again', rest3 !== null && !!info.strip.back && !info.strip.back.glyph, info.strip);
// the chip shown after the head's fit: hidden while a resize fits the head, then shown by the legend's next draw
const LATE_FITS = 3, IDLE_FRAMES = 10;
await open(780, 'ru', 2, 1);
logs();
await ev(`window.__roErr = []; addEventListener('error', (e) => { if (/ResizeObserver/.test(e.message || '')) window.__roErr.push(e.message); }); 1`);
const fits0 = await ev('__cmwSteps().fits');
await ev(`document.getElementById('leftLegend').hidden = true; 1`);
await view(781, 900, false, false);
await settled({ max: 20000, until: `!document.getElementById('leftLegend').hidden` });
await ev(`await ${rAF2}; 1`);
await settled({ max: 5000 });
const late = info.late = await headOf();
const fits1 = await ev('__cmwSteps().fits');
await ev(`await new Promise((r) => { let n = 0; const f = () => (++n < ${IDLE_FRAMES} ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }); 1`);
const fits2 = await ev('__cmwSteps().fits');
const roErr = [...(await ev('window.__roErr')), ...logs().filter((l) => /ResizeObserver/.test(l.m)).map((l) => l.m)];
info.lateFits = { fits0, fits1, fits2, roErr };
ok(`the chip shown after the head's fit: the head is fitted at most ${LATE_FITS} times from the chip's hiding on`, fits1 - fits0 >= 1 && fits1 - fits0 <= LATE_FITS, info.lateFits);
ok(`the chip shown after the head's fit: no fit over ${IDLE_FRAMES} idle frames`, fits2 === fits1, info.lateFits);
ok('the chip shown after the head\'s fit: no ResizeObserver loop is reported', roErr.length === 0, info.lateFits);
ok('the chip shown after the head\'s fit (ru 781 px, T = 2, plane 1): the head is one row (under 44 px)', !!late && late.inHead && late.h < 44, late);
ok('the chip shown after the head\'s fit (ru 781 px, T = 2, plane 1): the Height key chip is its glyph', !!late && late.glyph && late.w < 40, late);
// ---- the height axis ----
await open(1440, 'en', 0, 1);
info.ticks = {};
for (const x of [1, 1.5, 2]) {
  await ev(`__cmwSteps({ go: ${Math.floor(x)}, now: true }); 1`);
  await settled({ max: 60000 });
  if (x % 1) { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: 60000 }); }
  await ev(`await ${rAF2}; 1`);
  const t = (await ev('JSON.stringify(__cmwLandTicks())')) || '[]';
  const ys = JSON.parse(t).sort((a, b) => a - b);
  info.ticks[x] = ys;
  const gap = ys.length > 1 ? Math.min(...ys.slice(1).map((y, i) => y - ys[i])) : 99;
  ok(`x = ${x}: the height axis has labels, none under 18 px from the next`, ys.length >= 2 && gap >= 18, ys);
}
// ---- the height ruler's name, held mid-glide and at rest ----
const nameAt = async (from, x) => {
  await ev(`__cmwSteps({ go: ${from}, now: true }); 1`);
  await settled({ max: 60000 });
  if (x !== from) { await ev(`__cmwSteps({ x: ${x} }); 1`); await settled({ max: 60000 }); }
  await ev(`await ${rAF2}; 1`);
  return ev('__cmwLandHeight()');
};
const rest = { 1: await nameAt(1, 1), 2: await nameAt(2, 2) };
info.heightName = { rest, held: {} };
ok('control: the height ruler names the height at rest on w₁ and on w₂, and they differ', !!rest[1] && !!rest[2] && rest[1] !== rest[2], rest);
for (const [from, x, at] of [[1, 1.4, 1], [1, 1.6, 2], [1, 1.999, 2], [1, 1.9999, 2], [2, 1.0001, 1], [2, 1.001, 1], [2, 1.4, 1]]) {
  const n = await nameAt(from, x);
  info.heightName.held[`${from}→${x}`] = n;
  ok(`the height ruler's name held at x = ${x} (from w${'₀₁₂'[from]}) is w${'₀₁₂'[at]}'s at rest`, n === rest[at], { n, rest: rest[at] });
}
// ---- the keys' words, held mid-glide and at rest ----
// The Height key on the Landscape and the colour key (the line saying where the colour is carried from, the colouring's name)
// on the plane change with the ruler and the floor's axis names, at x = n + ½: a frame held at x = 1.4 reads w₁'s words at rest,
// at 1.6 and at the glide's last frames w₂'s, and from w₂ back the same (#2831).
const keyAt = async (surf, from, x, T) => {
  await ev(`__cmwSteps({ scope: 'in', surf: '${surf}'${T ? `, T: ${T}` : ''}, go: ${from}, now: true }); 1`);
  ok(`the glide to w${'₀₁₂'[from]} came to rest before the keys were read`, (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${from}) < 1e-9 && !__cmwSteps().anim` })).ok, { surf, from });
  if (x !== from) {
    await ev(`__cmwSteps({ x: ${x} }); 1`);
    ok(`the frame held at x = ${x} settled before the keys were read`, (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && GLR.pendingLinks === 0` })).ok, { surf, from, x });
  }
  await ev(`await ${rAF2}; 1`);
  // (the key as the frames drew it, no repaint forced: __cmwLegend({ asShown: true }))
  return ev(`(() => { const l = __cmwLegend({ asShown: true }); return l.kind + ': ' + l.caption + ' | ' + l.said; })()`);
};
info.keyWords = {};
for (const [surf, what] of [['land', 'the Height key'], ['plane', "the colour key's line"]]) {
  const rest = { 1: await keyAt(surf, 1, 1), 2: await keyAt(surf, 2, 2) };
  info.keyWords[surf] = { rest, held: {} };
  ok(`control: ${what} reads a different line at rest on w₁ and on w₂`, !!rest[1] && !!rest[2] && rest[1] !== rest[2], rest);
  for (const [from, x, at] of [[1, 1.4, 1], [1, 1.6, 2], [1, 1.999, 2], [1, 1.9999, 2], [2, 1.0001, 1], [2, 1.001, 1], [2, 1.4, 1]]) {
    const n = await keyAt(surf, from, x);
    info.keyWords[surf].held[`${from}→${x}`] = n;
    ok(`${what} held at x = ${x} (from w${'₀₁₂'[from]}) reads the line it has at rest on w${'₀₁₂'[at]}`, n === rest[at], { n, rest: rest[at] });
  }
}
// the colour plane's own key (T = w₁) while a glide comes back to it from w₂: the key stays shown, «carried from w₁» up to x = 1.5, then the plane's own words
{
  const rest1 = await keyAt('plane', 1, 1, 1);
  ok('control: with T = w₁ the colour key shows on w₁ at rest', /^color: arg and \|w₁\|/.test(rest1), rest1);
  for (const x of [1.6, 1.4, 1.001]) {
    const n = await keyAt('plane', 2, x, 1);
    ok(`with T = w₁ the colour key held at x = ${x} (from w₂) is ${x > 1.5 ? "w₂'s, «carried from w₁»," : "w₁'s own,"} and shown`, x > 1.5 ? /^color: colour carried from w₁/.test(n) : n === rest1, { n, rest1 });
  }
}
// the export's key on a frame held mid-glide (__cmwFig.svKey with no position: the frame as it is) names the same plane as the pane's keys
const figKeyAt = async (from, x) => {
  await keyAt('plane', from, x);
  return ev(`(() => { const k = __cmwFig.svKey(); return JSON.stringify({ title: k.title, name: k.name, carried: k.carried && k.carried.from }); })()`);
};
const figRest = { 1: await figKeyAt(1, 1), 2: await figKeyAt(2, 2) };
info.figKey = { rest: figRest, held: {} };
ok('control: the export key differs at rest on w₁ and on w₂', figRest[1] !== figRest[2], figRest);
for (const [from, x, at] of [[1, 1.4, 1], [1, 1.6, 2], [2, 1.4, 1]]) {
  const n = await figKeyAt(from, x);
  info.figKey.held[`${from}→${x}`] = n;
  ok(`the export key held at x = ${x} (from w${'₀₁₂'[from]}) is the one it has at rest on w${'₀₁₂'[at]}`, n === figRest[at], { n, rest: figRest[at] });
}
return { pass: fails.length === 0, fails, info };
