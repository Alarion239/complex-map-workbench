// The phone's Display sheet (the colour panel): the colour style is a wrapping grid of 48 px choices with their words
// under them, four to a row at 360 px, words wrapped to two lines at most and never cut, the chosen one marked and
// ringed; the sheet stays under 60 % of the viewport; a dimmed toggle keeps the default cursor. The controls sit in groups,
// each under a small-caps label (scope, colour style, its settings, opacity, overlays), 12 px apart, the rows of a group 8 px apart.
// Each sheet's key toggles its sheet and says whether it is open (aria-expanded).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PHONE = 360, WIDE_PHONE = 390, PHONE_H = 780;   // (viewport widths, and the height, in px)
const STYLES = 6, PER_ROW = 4, ROWS = 2, MAX_LINES = 2;   // (the grid at 360: its styles, a row, its rows, a word's lines)
const MIN_TILE = 48, MAX_SHEET_SHARE = 0.6, DIMMED_BELOW = 0.5;   // (px, the sheet's share of the viewport, an opacity)
const GROUP_GAP = 12, ROW_GAP = 8, GROUPS = 7;   // (px between groups, px between a group's rows, the groups the sheet has: scope, style, settings, opacity, overlays, regions, quality)
const MIN_TARGET = 44, MIN_FONT = 13, SCOPE_SEGMENTS = 2, FULL_WIDTH_SLACK = 12;   // (px; the segments; px a full-width control may stop short of its group)
const NUM_CHOICES = 4;   // (the sectors n offers 8, 12, 16 and 24)
const SLIDER_LINE = 44;   // (px: the slider's touch line)
const CHOICE_TARGET = 48;   // (px: a colour-style choice)
const SETTLE_FLOOR = 300;   // (ms the page stays quiet before a state is read)
const SHEET_FLOOR = 700;   // (ms to let the sheet finish opening before it is measured)
const SHEET_WAIT = 5000;   // (ms at most for the sheet to open or close after its key)
const ns = 'svsg' + Date.now();
const { axOf } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'ax_kit.js'), 'utf8'))({ send });
// the accessible name of the i-th element that selector matches (a name from a list of aria-labelledby ids, or a label, is what a voice-control user says)
const axName = async (selector, i = 0) => { const n = await axOf(selector, i); return n && n.name ? n.name : null; };
const st = { v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 's2', kind: 'circle', c: [0.3, 0.2], r: 0.8, ci: 0, visible: true }],
  steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 80 } };
const open = async (w, lang, past) => {
  await view(w, PHONE_H, false, true);
  await loadView('steps', ns + lang + w + (past ? 'p' : ''), st, { lang });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-wholemap')` });
  if (past) {
    await ev(`document.querySelector('.sv-cp').click(); 1`);
    await settled({});
    await ev(`document.querySelector('#svStrip .sv-plane[data-i="1"]').click(); 1`);
    await settled({ max: 15000, until: `__cmwSteps().stage === 1 && !__cmwSteps().moving` });
  }
  await ev(`document.querySelector('.ph-dsp').click(); 1`);
  await settled({ floor: SHEET_FLOOR });
};
const grid = () => ev(`(() => {
  const g = document.querySelector('.ph-sheet .sty-seg'); if (!g) return null;
  const bs = [...g.querySelectorAll(':scope > button')], r = (e) => e.getBoundingClientRect();
  const tops = [...new Set(bs.map((b) => Math.round(r(b).top)))];
  const lh = (e) => parseFloat(getComputedStyle(e).lineHeight) || 13;
  const cut = bs.filter((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).length;
  const lines = Math.max(...bs.map((b) => { const t = b.querySelector('.sty-n'); return t ? Math.round(r(t).height / lh(t)) : 1; }));
  const sheet = document.querySelector('.ph-sheet').getBoundingClientRect();
  return { n: bs.length, rows: tops.length, perRow: bs.filter((b) => Math.round(r(b).top) === tops[0]).length,
    minW: Math.min(...bs.map((b) => r(b).width)), minH: Math.min(...bs.map((b) => r(b).height)), cut, lines,
    on: bs.filter((b) => b.getAttribute('aria-checked') === 'true').length,
    ring: bs.filter((b) => b.getAttribute('aria-checked') === 'true').every((b) => /inset/.test(getComputedStyle(b).boxShadow) && /2px/.test(getComputedStyle(b).boxShadow)),
    sheetShare: sheet.height / innerHeight, inside: bs.every((b) => r(b).left >= g.getBoundingClientRect().left - 1 && r(b).right <= g.getBoundingClientRect().right + 1) };
})()`);
const scope = () => ev(`(() => {
  const g = document.querySelector('.ph-sheet .ph-vopts .sv-sheet-scope'); if (!g) return null;
  const bs = [...g.children], r = (e) => e.getBoundingClientRect(), pr = r(g.parentElement), lh = (e) => parseFloat(getComputedStyle(e).lineHeight) || 16;
  return { n: bs.length, fullWidth: pr.width - r(g).width, minH: Math.min(...bs.map((b) => r(b).height)), minW: Math.min(...bs.map((b) => r(b).width)),
    font: Math.min(...bs.map((b) => parseFloat(getComputedStyle(b).fontSize))), lines: Math.max(...bs.map((b) => Math.round(r(b).height / lh(b)))),
    cut: bs.filter((b) => b.scrollWidth > b.clientWidth + 1).length, on: g.querySelector('[aria-checked="true"]') && g.querySelector('[aria-checked="true"]').dataset.v };
})()`);
const numChoice = () => ev(`(() => {
  const b = document.querySelector('.ph-sheet #secSel'); if (!b) return null;
  const r = b.getBoundingClientRect(), row = b.parentElement.getBoundingClientRect(), sheet = document.querySelector('.ph-sheet').getBoundingClientRect();
  return { tag: b.tagName, popup: b.getAttribute('aria-haspopup'), h: r.height, rowFree: row.right - r.right, inside: r.right <= sheet.right && r.left >= sheet.left, name: b.getAttribute('aria-label') };
})()`);
const slider = async () => {
  const r = await sliderRead();
  return r && Object.assign(r, { named: await axName('.ph-sheet .fader-row input[type="range"]') });
};
const sliderRead = () => ev(`(() => {
  const row = document.querySelector('.ph-sheet .fader-row'); if (!row) return null;
  const rng = row.querySelector('input[type="range"]'), v = row.querySelector('.fval'), lab = row.querySelector('.fl'), r = (e) => e.getBoundingClientRect(), pr = r(row.parentElement);
  return { rowFree: pr.width - r(row).width, rngW: r(rng).width, rowW: r(row).width, rngH: r(rng).height, valRight: r(row).right - r(v).right, valLeftOfLabel: r(v).left < r(lab).right,
    tab: getComputedStyle(v).fontVariantNumeric, text: v.textContent, vt: rng.getAttribute('aria-valuetext'),
    ranges: [...document.querySelectorAll('.ph-sheet input[type="range"]')].filter((i) => i.getClientRects().length && /opacity|alpha/i.test(i.id + ' ' + i.className)).length,
    labShown: lab.getClientRects().length > 0, groupLabel: row.closest('.ph-grp').firstElementChild.textContent };
})()`);
// the sheet's controls: each visible control's kind and its name, and the targets that are too small (a checkbox is its label's target)
const controls = () => ev(`(() => {
  const sheet = document.querySelector('.ph-sheet.open'), vis = (e) => e.getClientRects().length > 0;
  const cs = [...sheet.querySelectorAll('button, select, input, [role="radio"], [role="switch"], label.check')].filter((e) => vis(e) && !e.matches('.ph-grab') && !(e.matches('input[type="checkbox"]') && e.closest('label.check')));
  const need = (e) => (e.closest('.sty-seg') ? ${CHOICE_TARGET} : ${MIN_TARGET});
  return { list: cs.map((e) => e.tagName + '#' + (e.id || '') + '.' + (e.dataset.v || e.getAttribute('aria-label') || '')),
    small: cs.filter((e) => e.getBoundingClientRect().height < need(e) - 0.5 || e.getBoundingClientRect().width < ${MIN_TARGET} - 0.5).map((e) => e.tagName + '#' + e.id + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)) };
})()`);
const groups = () => ev(`(() => {
  const gs = [...document.querySelectorAll('.ph-sheet .ph-vopts > .ph-grp')], r = (e) => e.getBoundingClientRect();
  return { n: gs.length, labelled: gs.every((g) => g.firstElementChild.matches('h3.ph-h') && g.firstElementChild.textContent.trim()),
    caps: gs.every((g) => /small-caps/.test(getComputedStyle(g.firstElementChild).fontVariantCaps)),
    gaps: gs.slice(1).map((g, i) => Math.round(r(g).top - r(gs[i]).bottom)),
    rowGap: gs.flatMap((g) => { const k = g.children.length > 2 ? [...g.children] : g.children[1].matches('.field-col') ? [g.children[0], ...g.children[1].children] : []; const v = k.filter((e) => e.getClientRects().length); return v.length > 2 ? [Math.round(r(v[2]).top - r(v[1]).bottom)] : []; }),
    first: gs.map((g) => g.firstElementChild.textContent),
    labelLefts: [...new Set(gs.map((g) => Math.round(r(g.firstElementChild).left)))], rowLefts: [...new Set(gs.map((g) => Math.round(r(g.children[1]).left)))],
    labelStyles: [...new Set(gs.map((g) => { const c = getComputedStyle(g.firstElementChild); return [c.fontSize, c.fontWeight, c.fontVariantCaps, c.letterSpacing, c.color].join('|'); }))].length };
})()`);
for (const lang of ['en', 'ru', 'it']) {
  await open(PHONE, lang, false);
  const g = await grid();
  info[lang] = g;
  ok(`${lang} 360: six styles, four to a row, two rows`, g && g.n === STYLES && g.perRow === PER_ROW && g.rows === ROWS, g);
  ok(`${lang} 360: every choice is at least 48 px both ways`, g && g.minW >= MIN_TILE && g.minH >= MIN_TILE, g);
  ok(`${lang} 360: no word is cut and none takes more than two lines`, g && g.cut === 0 && g.lines <= MAX_LINES && g.inside, g);
  ok(`${lang} 360: one choice is marked (aria-checked), with a 2 px ring inside it`, g && g.on === 1 && g.ring, g);
  ok(`${lang} 360: the sheet is at most 60 % of the viewport`, g && g.sheetShare <= MAX_SHEET_SHARE, g);
  const ctl = await controls();
  info[lang + 'Controls'] = ctl;
  ok(`${lang} 360: every control in the sheet is at least ${MIN_TARGET} px (a style choice ${CHOICE_TARGET})`, ctl.small.length === 0 && ctl.list.length > 0, ctl.small);
  const sc = await scope();
  info[lang + 'Scope'] = sc;
  ok(`${lang} 360: the scope is a full-width switch of two segments, 44 px tall, text at least 13 px, none cut`, !!sc && sc.n === SCOPE_SEGMENTS && sc.fullWidth <= FULL_WIDTH_SLACK && sc.minH >= MIN_TARGET && sc.minW >= MIN_TARGET && sc.font >= MIN_FONT && sc.cut === 0, sc);
  const sl = await slider();
  info[lang + 'Slider'] = sl;
  ok(`${lang} 360: the opacity slider is full width on a 44 px line, its value at the right in tabular figures, said as its aria-valuetext`, !!sl && sl.rowFree <= FULL_WIDTH_SLACK && sl.rowW - sl.rngW <= FULL_WIDTH_SLACK && sl.rngH >= SLIDER_LINE && sl.valRight <= FULL_WIDTH_SLACK && !sl.valLeftOfLabel && /tabular-nums/.test(sl.tab) && sl.text === sl.vt && /%/.test(sl.text), sl);
  ok(`${lang} 360: the opacity row shows no second "Opacity": the slider is named by the group's label, and it is the sheet's only opacity slider`, !!sl && !sl.labShown && !!sl.named && sl.named === sl.groupLabel && sl.ranges === 1, sl);
  const nc = await numChoice();
  info[lang + 'N'] = nc;
  ok(`${lang} 360: n is a menu button, 44 px tall, across its row, inside the sheet`, !!nc && nc.tag === 'BUTTON' && nc.popup === 'menu' && nc.h >= MIN_TARGET && nc.rowFree <= FULL_WIDTH_SLACK && nc.inside, nc);
  const gr = await groups();
  info[lang + 'Groups'] = gr;
  ok(`${lang} 360: the controls are in ${GROUPS} groups, each under a small-caps label`, gr.n === GROUPS && gr.labelled && gr.caps, gr);
  ok(`${lang} 360: every group, the mesh quality's included, has one left edge for its label and its rows, and one label style`, /Quality|Качество|Qualità/.test(gr.first[GROUPS - 1]) && gr.labelLefts.length === 1 && gr.rowLefts.length === 1 && gr.labelStyles === 1, gr);
  ok(`${lang} 360: groups are ${GROUP_GAP} px apart and a group's rows ${ROW_GAP} px`, gr.gaps.every((x) => x === GROUP_GAP) && gr.rowGap.length > 0 && gr.rowGap.every((x) => x === ROW_GAP), gr);
}
await open(PHONE, 'en', false);
await ev(`document.querySelector('.ph-sheet .sv-sheet-scope [data-v="in"]').click(); 1`);
await settled({ floor: SETTLE_FLOOR });
const head = await ev(`(() => { const h = document.querySelector('#svHead .sv-scope .on'); return { head: h && h.dataset.v, sheet: document.querySelector('.ph-sheet .sv-sheet-scope .on').dataset.v }; })()`);
ok('the sheet\'s scope switch sets the scope and the head\'s switch follows', head.sheet === 'in' && head.head === 'in', head);
await ev(`document.querySelector('.ph-sheet #secSel').click(); 1`);
await settled({ floor: SETTLE_FLOOR });
const menu = await ev(`(() => { const it = [...document.querySelectorAll('[role="menuitemradio"]')]; return { n: it.length, minH: Math.min(...it.map((e) => e.getBoundingClientRect().height)) }; })()`);
ok('the n menu lists its four choices, each at least 44 px tall', menu.n === NUM_CHOICES && menu.minH >= MIN_TARGET, menu);
await open(WIDE_PHONE, 'en', false);
const g390 = await grid();
ok('390: four to a row too', g390 && g390.perRow >= PER_ROW && g390.minW >= MIN_TILE, g390);
ok('390: the sheet is at most 60 % of the viewport', g390 && g390.sheetShare <= MAX_SHEET_SHARE, g390);
const c390 = await controls();
ok(`390: every control in the sheet is at least ${MIN_TARGET} px (a style choice ${CHOICE_TARGET})`, c390.small.length === 0 && c390.list.length > 0, c390.small);
// closing the sheet gives focus back to the button that opened it
await ev(`document.querySelector('.ph-dsp').focus(); document.querySelector('.ph-dsp').click(); 1`);
await settled({ floor: SHEET_FLOOR });
await key('Escape');
await settled({ floor: SHEET_FLOOR });
const back = await ev(`({ open: !!document.querySelector('.ph-sheet.open'), focus: document.activeElement && (document.activeElement.className || document.activeElement.tagName) })`);
ok('Escape closes the sheet and focus returns to the Display button', !back.open && /ph-dsp/.test(back.focus), back);
await open(PHONE, 'en', false);
const before = await controls();
await open(PHONE, 'en', true);
const after = await controls();
ok('the sheet lists the same controls, in the same order, either side of the colour plane', before.list.length > 0 && JSON.stringify(before.list) === JSON.stringify(after.list), { before: before.list, after: after.list });
const cur = await ev(`(() => { const l = document.querySelector('.ph-sheet label.check[aria-disabled="true"]'); return l && { cursor: getComputedStyle(l).cursor, opacity: getComputedStyle(l).opacity }; })()`);
ok('a toggle that does not apply keeps the default cursor, dimmed', !!cur && cur.cursor === 'default' && +cur.opacity < DIMMED_BELOW, cur);
// every slider the sheet shows says what its readout shows: its aria-valuetext is the readout's text
const sliderTexts = () => ev(`(() => [...document.querySelectorAll('.ph-sheet input[type="range"]')].filter((i) => i.getClientRects().length).map((i) => {
  const out = i.closest('.fader-row').querySelector('.fval');
  return { id: i.id || i.className, text: out && out.textContent.trim(), said: i.getAttribute('aria-valuetext'), value: i.value };
}))()`);
await open(PHONE, 'en', false);
const said = await sliderTexts();
info.sliderTexts = said;
ok('the sheet shows the opacity, grid step and mesh sliders', ['opacityRange', 'patScale', 'meshRange'].every((id) => said.some((x) => x.id.includes(id))), said);
ok('each slider\'s aria-valuetext is its readout\'s text (opacity "85 %", grid step "×1", mesh "240")', said.length > 0 && said.every((x) => x.text && x.said === x.text), said);
ok('the readout is not the raw slider position (the mesh slider\'s position is not 240)', said.some((x) => x.id === 'meshRange' && x.value !== x.text), said);
// (#1642, label in name: a voice-control user says what they see) each slider's accessible name contains its visible label
const sliderRows = await ev(`(() => [...document.querySelectorAll('.ph-sheet input[type="range"]')].map((i, k) => {
  const row = i.closest('.fader-row'), fl = row && row.querySelector('.fl');
  return i.getClientRects().length ? { k, id: i.id || i.className, visible: fl && fl.getClientRects().length ? fl.textContent.trim() : null } : null;
}).filter(Boolean))()`);
const sliderNames = [];
for (const r of sliderRows) sliderNames.push({ id: r.id, visible: r.visible, name: (await axName('.ph-sheet input[type="range"]', r.k)) || '' });
info.sliderNames = sliderNames;
ok('each slider\'s accessible name contains its visible label (the mesh slider\'s "Mesh quality")', sliderNames.some((x) => x.id === 'meshRange' && x.visible) && sliderNames.every((x) => !x.visible || x.name.toLowerCase().includes(x.visible.toLowerCase())), sliderNames);
// a style chosen in the open sheet refills it: the settings that style has (n for Tiles, the grid step for Grid) replace the old style's
const styleControls = () => ev(`(() => ({ n: !!document.querySelector('.ph-sheet #secSel'), step: !!document.querySelector('.ph-sheet #dcGridSel'),
  checked: (document.querySelector('.ph-sheet .sty-seg [aria-checked="true"]') || {}).dataset && document.querySelector('.ph-sheet .sty-seg [aria-checked="true"]').dataset.v }))()`);
const pickStyle = async (v) => { await ev(`document.querySelector('.ph-sheet .sty-seg [data-v="${v}"]').click(); 1`); await settled({ floor: SETTLE_FLOOR }); };
await open(PHONE, 'en', false);
const tiles = await styleControls();
ok('the sheet opens on Tiles with n and no grid step', tiles.checked === 'enhanced' && tiles.n && !tiles.step, tiles);
await pickStyle('grid');
const gridSt = await styleControls();
ok('choosing Grid in the open sheet replaces n by the grid step', gridSt.checked === 'grid' && !gridSt.n && gridSt.step, gridSt);
const kept = await ev(`document.activeElement && document.activeElement.closest('.sty-seg') && document.activeElement.dataset.v`);
ok('the chosen style keeps the focus after the sheet is refilled', kept === 'grid', kept);
await pickStyle('enhanced');
const backTiles = await styleControls();
ok('choosing Tiles again brings n back and takes the grid step away', backTiles.checked === 'enhanced' && backTiles.n && !backTiles.step, backTiles);
// a control of the sheet that rebuilds the strips (the Landscape's Colouring, a segmented choice that is not the style row) keeps the
// focus in the sheet, on the same choice, after the refill
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
await settled({ max: 60000 });
const focusAfter = async (sel) => {
  await ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); b.focus(); b.click(); return 1; })()`);
  await settled({ floor: SETTLE_FLOOR });
  return ev(`(() => { const a = document.activeElement; return { tag: a && a.tagName, inSheet: !!(a && a.closest('.ph-sheet')), group: a && a.closest('[role="radiogroup"]') && a.closest('[role="radiogroup"]').id, v: a && a.dataset && a.dataset.v, checked: a && a.getAttribute('aria-checked') }; })()`);
};
// (the sheet stays open across the surface change, showing the Landscape's controls)
const landOpen = await ev(`({ open: !!document.querySelector('.ph-sheet.open'), paint: !!document.querySelector('.ph-sheet.open #landPaint') })`);
ok('the open sheet stays open across the change to the Landscape and shows its Colouring choice', landOpen.open && landOpen.paint, landOpen);
const plaster = await focusAfter('.ph-sheet #landPaint [data-v="plaster"]');
ok('pressing Plaster in the Landscape colouring keeps the focus on that segmented control\'s checked choice, inside the sheet', plaster.inSheet && plaster.group === 'landPaint' && plaster.checked === 'true', plaster);
ok('after any refill the focus is not on the page body', plaster.tag !== 'BODY', plaster);
const tilesAgain = await focusAfter('.ph-sheet #landPaint [data-v="tiles"]');
ok('pressing Tiles in the Landscape colouring keeps the focus on it inside the sheet', tilesAgain.inSheet && tilesAgain.group === 'landPaint' && tilesAgain.v === 'tiles' && tilesAgain.checked === 'true', tilesAgain);
// the Landscape surface on a landscape phone: the "Opacity" group holds the opacity slider and nothing else; the Height choice,
// the Scale slider and the View choice are under "Height", and the Colouring choice under "Colour style", none of them under "Overlays"
const LAND_PHONE_W = 844, LAND_PHONE_H = 390;   // (px: a phone on its side)
await view(LAND_PHONE_W, LAND_PHONE_H, false, true);
await loadView('steps', ns + 'land', st, { lang: 'en' });
await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-wholemap')` });
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
await settled({ max: 60000 });
await ev(`document.querySelector('.ph-dsp').click(); 1`);
await settled({ floor: SHEET_FLOOR });
// the sheet opens with the focus on the current Colouring: the checked choice of the Landscape's colour style, as on the Plane it is the checked style
const focusOpen = await ev(`(() => { const a = document.activeElement, g = a && a.closest('[role="radiogroup"]'); return { id: g && g.id, checked: a && a.getAttribute('aria-checked'), tag: a && a.tagName }; })()`);
ok('on the Landscape surface the sheet opens with the focus on the checked Colouring choice', focusOpen.id === 'landPaint' && focusOpen.checked === 'true', focusOpen);
// the ids of the segmented choices and sliders in the group under a heading (null when no group has it)
const idsIn = (head) => `(() => { const g = [...document.querySelectorAll('.ph-sheet .ph-grp')].find((e) => e.querySelector('h3') && e.querySelector('h3').textContent === ${JSON.stringify(head)}); return g ? [...g.querySelectorAll('[role="radiogroup"][id], input[type="range"]')].map((i) => i.id) : null; })()`;
const opac = await ev(idsIn('Opacity')), heightIds = await ev(idsIn('Height')), styleIds = await ev(idsIn('Colour style'));
ok('on the Landscape surface the Opacity group holds only the opacity slider', !!opac && opac.length === 1 && /^opacityRange/.test(opac[0]), opac);
const HEIGHT_GROUP = ['heightSeg', 'lscaleRange', 'viewSeg'];   // (the ids, in the order they show: Height, Scale, View)
ok('on the Landscape surface the Height group holds the Height choice, the Scale slider and the View choice, in that order', JSON.stringify(heightIds) === JSON.stringify(HEIGHT_GROUP), heightIds);
ok('on the Landscape surface the Colouring choice is under Colour style', !!styleIds && styleIds.includes('landPaint'), styleIds);
const overlays = await ev(idsIn('Overlays'));
ok('on the Landscape surface Overlays holds none of the Height, Scale, View or Colouring controls', !!overlays && !overlays.some((i) => i === 'landPaint' || HEIGHT_GROUP.includes(i)), overlays);
// The Style row is in Colour style, and the Landscape's Colouring is named by that group's heading
const styleRow = await ev(`(() => { const r = document.querySelector('.ph-sheet .ph-style'), g = r && r.closest('.ph-grp'), lp = document.getElementById('landPaint'), lab = lp && lp.getAttribute('aria-labelledby'), head = lab && document.getElementById(lab);
  return { shown: !!r && r.getClientRects().length > 0, group: g && g.querySelector('h3') && g.querySelector('h3').textContent, labelledBy: head ? head.textContent : null }; })()`);
ok('on the Landscape surface the Style row is in the Colour style group', styleRow.shown && styleRow.group === 'Colour style', styleRow);
ok('on the Landscape surface the Colouring choice is named by the Colour style heading', styleRow.labelledBy === 'Colour style', styleRow);
// (#1640) Reset camera is a camera control, not an overlay: on the Landscape it follows View in the Height group, on the Sphere it
// has a group of its own, View; either way its name is shown beside the icon (read as the user sees it: innerText and the word's
// computed display and width, not textContent, which holds the word while it is display: none)
const camOf = () => ev(`(() => { const b = document.querySelector('.ph-sheet [aria-label="Reset camera"]'), g = b && b.closest('.ph-grp'), prev = b && b.previousElementSibling;
  return b ? { group: g && g.querySelector('h3') && g.querySelector('h3').textContent, after: prev && prev.id, shown: b.innerText.trim(), word: (() => { const w = b.querySelector('.cr-t'); return w ? { display: getComputedStyle(w).display, width: Math.round(w.getBoundingClientRect().width) } : null; })(), name: b.getAttribute('aria-label'), h: Math.round(b.getBoundingClientRect().height) } : null; })()`);
const camLand = await camOf();
ok('on the Landscape surface Reset camera follows View in the Height group, its name shown', !!camLand && camLand.group === 'Height' && camLand.after === 'viewSeg' && camLand.shown === 'Reset camera' && !!camLand.word && camLand.word.display !== 'none' && camLand.word.width > 0 && camLand.h >= 44, camLand);
await ev(`document.querySelector('.ph-sheet .ph-x').click(); 1`);
await settled({ floor: SHEET_FLOOR });
await ev(`__cmwSteps({ surf: 'sphere' }); 1`);
await settled({ max: 60000 });
await ev(`document.querySelector('.ph-dsp').click(); 1`);
await settled({ floor: SHEET_FLOOR });
const camSphere = await camOf();
ok('on the Sphere Reset camera is in a group of its own, View, its name shown', !!camSphere && camSphere.group === 'View' && camSphere.shown === 'Reset camera' && !!camSphere.word && camSphere.word.display !== 'none' && camSphere.word.width > 0 && camSphere.h >= 44, camSphere);
const sphereOverlays = await ev(`(() => { const g = [...document.querySelectorAll('.ph-sheet .ph-grp')].find((e) => e.querySelector('h3') && e.querySelector('h3').textContent === 'Overlays'); return g ? !!g.querySelector('[aria-label="Reset camera"]') : false; })()`);
ok('on the Sphere Overlays does not hold Reset camera', sphereOverlays === false, sphereOverlays);
// the Display key on its open sheet closes it, as every other sheet's key does, by keyboard (Enter on the focused key) and by a
// press. (On a phone on its side the key stays on screen beside the sheet; upright, the open sheet hides the plane's button column)
const sheetNow = () => ev(`(() => { const b = document.querySelector('.ph-dsp'), r = b.getBoundingClientRect(); return { open: !!document.querySelector('.ph-sheet.open'), shown: r.width > 0 && r.height > 0, focus: document.activeElement && (document.activeElement.className || document.activeElement.tagName) }; })()`);
const withSheet = await sheetNow();
await ev(`document.querySelector('.ph-dsp').focus(); 1`);
const SHUT = "!document.querySelector('.ph-sheet.open')", OPEN = "!!document.querySelector('.ph-sheet.open')";
await key('Enter');
await settled({ max: SHEET_WAIT, until: SHUT });
const byKey = await sheetNow();
await ev(`document.querySelector('.ph-dsp').click(); 1`);
await settled({ max: SHEET_WAIT, until: OPEN });
const reopened = await sheetNow();
await ev(`document.querySelector('.ph-dsp').click(); 1`);
await settled({ max: SHEET_WAIT, until: SHUT });
const byPress = await sheetNow();
info.dspToggle = { withSheet, byKey, reopened, byPress };
ok('on a phone on its side the Display key is on screen beside its open sheet', withSheet.open && withSheet.shown, withSheet);
ok('Enter on the Display key closes its open sheet, the focus on the key', !byKey.open && /ph-dsp/.test(byKey.focus), byKey);
ok('pressing the Display key opens its sheet, and pressing it again closes it', reopened.open && !byPress.open, { reopened, byPress });
// each sheet key (Display, the tool row's More, the header's More) says whether its sheet is open, as a screen reader hears it
// (aria-expanded, read from the accessibility tree), upright and on its side: collapsed at rest; with its sheet open, expanded, or out
// of the tree where the sheet covers or hides it (the tool row's More: inert, or not shown); collapsed again once the sheet closes, by
// a second press of the key where it can be reached, else by Escape, and after Escape. The tool row's More, opened from the keyboard,
// gives the focus to its sheet, and gets it back when the sheet closes
const SHEET_KEYS = [['display', '.ph-dsp'], ['tools', '#toolMore > summary'], ['more', '#hdrMoreBtn']];
const axState = async (sel) => { const n = await axOf(sel); return n ? n.state : null; };
const sheetK = () => ev(`(() => { const s = document.querySelector('.ph-sheet.open'); return s ? s.dataset.k : null; })()`);
const press = async (sel, until) => { await ev(`document.querySelector(${JSON.stringify(sel)}).click(); 1`); await settled({ max: SHEET_WAIT, until }); };
const escape = async () => { await key('Escape'); await settled({ max: SHEET_WAIT, until: SHUT }); };
const expanded = {};
for (const [pose, w, hgt] of [['upright', PHONE, PHONE_H], ['side', LAND_PHONE_W, LAND_PHONE_H]]) {
  await view(w, hgt, false, true);
  await loadView('steps', ns + 'keys' + pose, st, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-wholemap')` });
  for (const [k, sel] of SHEET_KEYS) {
    const r = expanded[pose + ' ' + k] = { rest: await axState(sel) };
    await press(sel, OPEN);
    r.open = await axState(sel); r.sheet = await sheetK();
    if (r.open === 'true') await press(sel, SHUT); else await escape();
    r.closed = await axState(sel); r.closedSheet = await sheetK();
    await press(sel, OPEN);
    await escape();
    r.escape = await axState(sel); r.escapeSheet = await sheetK();
  }
  const tk = '#toolMore > summary', focusIn = () => ev(`(() => { const a = document.activeElement; return { inSheet: !!(a && a.closest('.ph-sheet')), key: a === document.querySelector(${JSON.stringify(tk)}) }; })()`);
  await ev(`document.querySelector(${JSON.stringify(tk)}).focus(); 1`);
  await key('Enter');
  await settled({ max: SHEET_WAIT, until: OPEN });
  const kb = expanded[pose + ' tools focus'] = { opened: await focusIn() };
  await escape();
  kb.closed = await focusIn();
}
info.expanded = expanded;
for (const pose of ['upright', 'side']) {
  for (const [k] of SHEET_KEYS) {
    const r = expanded[pose + ' ' + k];
    ok(`${pose}: the ${k} sheet's key is collapsed at rest, expanded with its sheet open (or out of the tree under it), and collapsed once the sheet closes and after Escape`,
      r.rest === 'false' && (r.open === 'true' || r.open === null) && r.sheet === k && r.closed === 'false' && r.closedSheet === null && r.escape === 'false' && r.escapeSheet === null, r);
  }
  const kb = expanded[pose + ' tools focus'];
  ok(`${pose}: Enter on the tool row's More gives the focus to its sheet, and Escape gives it back to the key`, kb.opened.inSheet && kb.closed.key, kb);
}
return { pass: fails.length === 0, fails, info };
