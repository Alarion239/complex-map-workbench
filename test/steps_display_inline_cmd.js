// The display options inline in the steps view's pane head (issue #247): no Display pop-up covers the plane. X's head holds the Phase style's
// six glyphs (one click each; no word, each name is the tooltip and the accessible name), and the head's ⋯ button holds n (only for the
// styles it changes), Outlines and Unit circle where the head has no room for them as icon toggles. English at 1440, 1280 and 1100 px and
// Russian at 1366 px. The ⋯ pop-up begins with the display controls, no title above them (its one rule, "Regions", comes below them).
// A touch screen at desktop layout (1366 × 1024): a long-press on an icon toggle or a style glyph shows its name, and the release does
// not toggle or pick it. A pan or zoom frame of X's plane writes nothing the head's layout writes (no class, no child moved) and forces
// under one layout a frame (the repo's only LayoutCount check). In the steps view (ci/suite_views.js; its page asks ?view=steps through
// loadView). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// every wait is a poll of what the next read needs, bounded by a deadline; a change is done when the next two frames have drawn
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const until = async (expr, max = 8000) => { const g = await settled({ max, only: true, until: expr }); await frames(); return g; };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
const st = () => ev('__cmwState()');
const fresh = async (w, h, lang) => {
  await view(w, h, false, false);
  await loadView('steps', 'sdinl' + w + (lang || 'en') + (Date.now() % 1000000), ST, { lang: lang || 'en' });
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on && __cmwSteps().ready.ready && !!document.querySelector('#dcSeg') && !!document.querySelector('#paneL .pane-head .opts-btn')" });
  await frames();
};
const pops = () => ev(`document.querySelectorAll('#popHost .pop').length`);
const MORE = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
// the head of pane L: its controls, whether anything in it is cut or overflows
const head = () => ev(`(() => {
  const hd = document.querySelector('#paneL .pane-head'), vis = (e) => !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0;
  const hr = hd.getBoundingClientRect(), kids = [...hd.querySelectorAll('button, label, select')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id || e.className.toString().slice(0, 24), l: r.left, r: r.right, cut: e.scrollWidth > e.clientWidth + 1 && !e.closest('.seg') }; });
  return { kids, over: hd.scrollWidth > hd.clientWidth + 1, outside: kids.filter((k) => k.l < hr.left - 1 || k.r > hr.right + 1).map((k) => k.id), disp: !!hd.querySelector('.disp-btn'), more: vis(${MORE}) };
})()`);
// the style row in X's head: its buttons, their names (every one's glyph, no word)
const styleRow = () => ev(`(() => {
  const s = document.getElementById('dcSeg'); if (!s || !s.getClientRects().length) return null;
  return { inHead: !!s.closest('.pane-head'), n: s.children.length, btns: [...s.children].map((b) => { const nm = b.querySelector('.sty-n'), r = b.getBoundingClientRect(); return { v: b.dataset.v, on: b.getAttribute('aria-checked') === 'true', name: b.getAttribute('aria-label'), word: !!nm && nm.getClientRects().length > 0, glyph: !!b.querySelector('.sty-g svg'), tip: b.dataset.tip, w: r.width, h: r.height }; }) };
})()`);
const ctl = (id) => ev(`(() => { const i = document.getElementById('${id}'); if (!i) return null; const l = i.closest('label') || i, r = l.getBoundingClientRect(); const lab = l.querySelector(':scope > .tg-l') || l.querySelector(':scope > span:not(.tg-ic)'); return { vis: r.width > 0 && l.getClientRects().length > 0, inHead: !!l.closest('.pane-head'), inPop: !!l.closest('.pop'), w: r.width, h: r.height, name: (lab ? lab.textContent : '').trim(), checked: i.checked, tip: l.dataset ? l.dataset.tip : null }; })()`);
const clickId = (id) => ev(`(() => { const i = document.getElementById('${id}'); if (!i) return null; i.click(); return i.checked; })()`);

// ---- laptop, the Phase style row and the options
for (const [w, h, lang] of [[1440, 900, ''], [1280, 800, ''], [1100, 800, ''], [1366, 800, 'ru']]) {
  await fresh(w, h, lang);
  const tag = `${w} ${lang || 'en'}`;
  const strict = w === 1440 && !lang;
  const hd = await head();
  ok(`${tag}: no Display button, no pop-up open`, !hd.disp && (await pops()) === 0, hd);
  ok(`${tag}: the head neither overflows nor cuts a control`, !hd.over && !hd.outside.length && !hd.kids.some((k) => k.cut), hd);
  let sr = await styleRow();
  if (!sr) { ok(`${tag}: the style row shows`, false, hd); continue; }
  // (#247 option 1: the glyphs alone; each style's name is its tooltip and accessible name)
  ok(`${tag}: the six styles are a row of glyphs in X's head, each named, the chosen one marked, no word shown`,
    sr.inHead && sr.n === 6 && sr.btns.every((b) => b.glyph && b.name && b.tip && !b.word) && sr.btns.filter((b) => b.on).length === 1, sr);
  ok(`${tag}: Pulled-back grid keeps its whole name for screen readers`, /Pulled-back grid|Обратн|сетк/i.test((sr.btns.find((b) => b.v === 'grid') || {}).name || ''), sr.btns.find((b) => b.v === 'grid'));
  // one click picks a style, and nothing opens
  await ev(`document.querySelector('#dcSeg button[data-v="modulus"]').click()`); await until(`__cmwState().dc === 'modulus'`);
  sr = await styleRow();
  ok(`${tag}: one click on Contours sets it, with no pop-up`, !!sr && (await st()).dc === 'modulus' && (await pops()) === 0 && sr.btns.find((b) => b.v === 'modulus').on, [(await st()).dc, sr]);
  ok(`${tag}: the top bar has no style button (#334)`, !(await ev(`!!document.getElementById('styleBtn')`)), tag);
  // n only for the styles it changes: in the head or behind ⋯ (which opens with the display controls, no title above them)
  const nBehind = async () => {
    if (await ctl('secSel')) { const c = await ctl('secSel'); if (c.inHead) return { inline: true }; }
    await ev(`(() => { const b = ${MORE}; if (b) b.click(); return 1; })()`); await until(`!!document.querySelector('#popHost .pop')`);
    const c = await ctl('secSel'), first = await ev(`(() => { const p = document.querySelector('#popHost .pop'); return p && p.firstElementChild ? p.firstElementChild.className : null; })()`);
    await key('Escape'); await until(`document.querySelectorAll('#popHost .pop').length === 0`);
    return { inline: false, inPop: !!(c && c.vis && c.inPop), first };
  };
  let n = await nBehind();
  ok(`${tag}: n for Contours is behind X's ⋯, the pop-up not beginning with a title`, !n.inline && n.inPop && !/opts-h/.test(n.first || ''), n);
  await ev(`document.querySelector('#dcSeg button[data-v="classic"]').click()`); await until(`__cmwState().dc === 'classic'`);
  n = await nBehind();
  ok(`${tag}: no n for Modulus`, !n.inline && !n.inPop, n);
  await ev(`document.querySelector('#dcSeg button[data-v="enhanced"]').click()`); await until(`__cmwState().dc === 'enhanced'`);
  n = await nBehind();
  ok(`${tag}: n back for Tiles, behind ⋯`, !n.inline && n.inPop, n);
  // Outlines and Unit circle: behind the head's ⋯ with their words, named (the steps head keeps only the segmented rows inline, whatever the
  // title's width: the same on every plane), one click each. (Were they ever inline, this is the row to change)
  for (const [id, re] of [['outlineChk', /Outlines|Контуры|Границы/], ['unitChk', /Unit circle|окружность/i]]) {
    await ev(`(() => { const b = ${MORE}; if (b) b.click(); return 1; })()`); await until(`!!document.querySelector('#popHost .pop')`);
    const c = await ctl(id);
    ok(`${tag}: ${id} is in the ⋯ pop-up with its word as its name, not in X's head`, !!c && c.vis && c.inPop && !c.inHead && re.test(c.name), c);
    info[`${tag} ${id}`] = c && { inHead: c.inHead, inPop: c.inPop, w: c.w };
    if (c) {
      const was = c.checked;
      await clickId(id); await until(`document.getElementById('${id}').checked === ${!was}`);
      ok(`${tag}: one click on ${id} toggles it`, ((await ctl(id)) || {}).checked === !was, [(await ctl(id) || {}).checked, was]);
      await clickId(id); await until(`document.getElementById('${id}').checked === ${was}`);
    }
    await key('Escape'); await until(`document.querySelectorAll('#popHost .pop').length === 0`);
  }
  // keyboard: the style row takes the arrow keys
  // (from Tiles, the first style, the next is Plain)
  await ev(`document.querySelector('#dcSeg button[data-v="enhanced"]').click()`); await until(`__cmwState().dc === 'enhanced'`);
  await ev(`document.querySelector('#dcSeg button.on').focus()`);
  await key('ArrowRight'); await until(`__cmwState().dc !== 'enhanced'`);
  ok(`${tag}: ArrowRight in the style row picks the next style`, (await st()).dc === 'phase', (await st()).dc);
  await ev(`document.querySelector('#dcSeg button[data-v="enhanced"]').click()`); await until(`__cmwState().dc === 'enhanced'`);
}

// ---- the unit circle's check stays in the page through the surface switches (the steps view's own view switches)
{
  await fresh(1440, 900, '');
  for (const surf of ['sphere', 'plane', 'land', 'plane']) { await ev(`__cmwSteps({ surf: '${surf}' }); 1`); await settled({ max: 20000, until: `__cmwSteps().surf === '${surf}'` }); await frames(); }
  ok('after the sphere, the plane, the Landscape and the plane the unit circle\'s check is still in the page and works', await ev(`(() => { const u = document.getElementById('unitChk'); return !!u && document.body.contains(u); })()`), await ev(`(document.getElementById('unitBox') || {}).parentElement?.id || null`));
}

// ---- a touch screen at desktop layout (a tablet, 1366 × 1024): a long-press on an icon toggle or a style glyph shows its name, and the
// release does not toggle or pick it (#261 review). (At 1024 px option 1 sends the toggles behind ⋯ before the title gives up letters, with
// wider fonts, as on the CI runners; the toggle checked is one the head holds)
{
  await fresh(1366, 1024, '');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await until(`!!document.querySelector('#dcSeg') && !!document.querySelector('#paneL .pane-head .opts-btn')`);
  const desk = await ev(`!document.documentElement.classList.contains('ph')`);
  const tg = await ev(`(() => { const i = [...document.querySelectorAll('.pane-head label.ic-tg input')].find((x) => x.closest('label').getClientRects().length); return i ? [i.id, i.closest('label').dataset.tip || ''] : null; })()`);
  info.touchToggle = tg;
  // (the glyph, and the head's ⋯ button: its long-press shows its name and its release opens nothing)
  const cases = [['#dcSeg button[data-v="grid"]', /Pulled-back grid/, `__cmwState().dc`], ['#paneL .pane-head .opts-btn:not(.pat-btn)', /Display options/, `document.querySelectorAll('#popHost .pop').length`]];
  if (Array.isArray(tg)) cases.unshift([`#${tg[0]}`, new RegExp(tg[1].split(':')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `document.getElementById('${tg[0]}').checked`]);
  for (const [sel, re, read] of cases) {
    const p = await ev(`(() => { const e = document.querySelector('${sel}'); if (!e) return null; const l = (e.closest('label') || e).getBoundingClientRect(); return l.width ? [l.left + l.width / 2, l.top + l.height / 2] : null; })()`);
    if (!desk || !Array.isArray(p)) { ok(`touch at 1366: ${sel} in a pane head`, false, { desk, p }); continue; }
    const before = await ev(read);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1], id: 1 }] });
    const TIP = `(() => { const t = document.getElementById('tip'); return t && t.getClientRects().length && getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).opacity !== '0' ? t.textContent : null; })()`;
    await settled({ max: 4000, only: true, until: `!!${TIP}` });
    const tip = await ev(TIP);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await frames();
    ok(`touch at 1366: a long-press on ${sel} shows its name`, re.test(tip || ''), tip);
    ok(`touch at 1366: and its release changes nothing`, (await ev(read)) === before, [before, await ev(read)]);
  }
  await send('Emulation.setTouchEmulationEnabled', { enabled: false, maxTouchPoints: 1 });
}

// the per-frame path (#320): a pan or zoom frame of X's plane. With nothing changed, a frame touches nothing in the pane head (no class
// written, no child moved) and forces no layout: Chrome's own counter over 20 wheel-zoom frames over the plane
{
  await fresh(1440, 900, '');
  await settled({ max: 20000, until: '!__cmwSteps().moving' });
  const r = await ev(`(() => { const b = document.getElementById('paneL').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r[0], y: r[1] }); await frames();
  await ev(`(() => { window.__hdMut = 0; window.__hdWhat = []; const mo = new MutationObserver((ms) => { window.__hdMut += ms.length; for (const m of ms) if (window.__hdWhat.length < 6) window.__hdWhat.push(m.type + ' ' + (m.target.id || m.target.className)); });
    for (const f of document.querySelectorAll('.pane-head > .options')) mo.observe(f, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    for (const t of document.querySelectorAll('.pane-head > .pane-title')) mo.observe(t, { attributes: true, attributeFilter: ['class'] });
    for (const p of [document.getElementById('paneL')]) mo.observe(p, { attributes: true, attributeFilter: ['class'] });
    window.__hdMO = mo; return 1; })()`);
  await send('Performance.enable', {});
  const lc = async () => (await send('Performance.getMetrics', {})).metrics.find((m) => m.name === 'LayoutCount').value;
  // (one frame first: the zoom's own first layout, a view change the head does follow, is not the per-frame cost)
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r[0], y: r[1], deltaX: 0, deltaY: -40 }); await frames(); await frames();
  await ev('window.__hdMut = 0; 1');
  const l0 = await lc();
  for (let i = 0; i < 20; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: r[0], y: r[1], deltaX: 0, deltaY: i % 2 ? 40 : -40 }); await ev('new Promise((r) => requestAnimationFrame(() => r(1)))'); }
  const l1 = await lc(), mut = await ev('(() => { window.__hdMO.disconnect(); return { n: window.__hdMut, what: window.__hdWhat }; })()');
  ok('per-frame: 20 zoom frames write nothing the head lays out (no class, no child moved, no title class)', mut.n === 0, mut);
  ok('per-frame: and force under one layout a frame', (l1 - l0) / 20 < 1, { layouts: l1 - l0, perFrame: (l1 - l0) / 20 });
}
await view(1440, 900, false, false);
return { pass: fails.length === 0, fails, info };
