// The steps view's strip keeps the keyboard focus when its state changes (#3700): a control of the strip that has the focus keeps
// it, the same element (a radio group's radio too, when another radio of its group is picked without moving the focus), not the page
// body. The changes, each from one of the strip's callers, made in the page (as a program, a pointer or another control makes them):
// - the Landscape's Height, a radio picked with the focus on the group (updateFocusUI);
// - the Phase style picked from Tiles to Modulus with the focus on the style's group (pickPhaseStyle);
// - the colour key switch in the legend chip changed with the focus on the style's group (its change handler), and with the
//   focus on the sectors' choice in the open ⋯ pop-up;
// Then keyboard picks (an arrow key on the Landscape's Height, and on its Colouring in the open ⋯ pop-up): the focus ends on the radio
// picked, checked. Then a control off after the rebuild (Outlines on the Landscape) and the Cauchy parts off for a curve with no pole inside: each stays
// focusable, and on the focused page its focus ring is drawn as an on control's of the same kind, at full opacity, the control in
// its off look, on the desk and in a phone's Display sheet.
// Each first on the page as the suites have it, unfocused (no focus events, so the focus keeper hears nothing), then focused, as a
// user's is. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
await view(1440, 900, false, false);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=footfocus${Date.now()}`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
// where the focus is: its id, the radio group it is in and whether that radio is checked
// and whether it is the element this case marked when it focused it (a new mark each case: the strip keeps its elements)
const where = () => ev(`(() => { const a = document.activeElement, g = a && a.closest && a.closest('[role="radiogroup"]'); return { tag: a && a.tagName, id: a && a.id || null, group: g ? g.id : null, checked: !!a && a.getAttribute('aria-checked') === 'true', same: !!a && !!a.__fk && a.__fk === window.__fkN }; })()`);
// every radio group of the strip and of the open ⋯ pop-up has exactly one Tab stop (tabIndex 0)
const stops = () => ev(`[...document.querySelectorAll('#leftFoot [role="radiogroup"], .disp-pop [role="radiogroup"]')].filter((g) => g.getClientRects().length).map((g) => ({ id: g.id, n: [...g.querySelectorAll('[role="radio"]')].filter((b) => b.tabIndex === 0).length })).filter((x) => x.n !== 1)`);
// the focused control's ring, once its ancestors' finite animations (a pop-up's fade in) are over: the opacity it is drawn at (the
// product of its own and its ancestors', with the ones below 1), and its outline
const RING = `(async () => { const still = []; for (let n = document.activeElement; n && n !== document.documentElement; n = n.parentElement) for (const an of n.getAnimations()) if (an.effect && an.effect.getComputedTiming().iterations !== Infinity) still.push(an.finished.catch(() => 0)); await Promise.all(still); const a = document.activeElement; let o = 1; for (let n = a; n && n !== document.documentElement; n = n.parentElement) o *= +getComputedStyle(n).opacity; const c = getComputedStyle(a); const dim = []; for (let n = a; n && n !== document.documentElement; n = n.parentElement) if (+getComputedStyle(n).opacity < 1) dim.push((n.id || n.tagName) + ' ' + getComputedStyle(n).opacity); return { o: Math.round(o * 100) / 100, dim, fv: a.matches(':focus-visible'), style: c.outlineStyle, width: c.outlineWidth, color: c.outlineColor }; })()`;
// (an off control's ring is drawn as an on one's of the same kind: at full opacity, in the same colour)
// a control's ink, once its transitions are over: how strongly its box (a check's fill and edge) and its words are drawn, its
// colours' alpha times the opacity it is drawn at. A focused off control keeps the ink it has unfocused: only its ring is at full strength
const INK = (sel) => `(async () => { const el = ${sel}; await Promise.all([el, ...el.querySelectorAll('*'), el.parentElement].flatMap((n) => n.getAnimations()).map((an) => an.finished.catch(() => 0))); const eff = (n) => { let o = 1; for (; n && n !== document.documentElement; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o; };
  const al = (c) => (c === 'transparent' ? 0 : c.includes('/') ? parseFloat(c.split('/').pop()) : c.startsWith('rgba') ? parseFloat(c.split(',').pop()) : 1), r = (x) => Math.round(x * 100) / 100;
  if (el.type === 'checkbox') { const sp = el.parentElement.querySelector(':scope > span'), c = getComputedStyle(el); return { box: r(eff(el) * al(c.backgroundColor)), edge: r(eff(el) * al(c.borderTopColor)), words: sp ? r(eff(sp) * al(getComputedStyle(sp).color)) : null }; }
  const c = getComputedStyle(el); return { words: r(eff(el) * al(c.color)), fill: r(eff(el) * al(c.backgroundColor)), edge: r(eff(el) * al(c.borderTopColor)) }; })()`;
const inkSame = (a, b) => Object.keys(b).every((k) => (a[k] === null && b[k] === null) || Math.abs(a[k] - b[k]) <= 0.03);
const ringAsOn = (r, ref) => r.fv && r.o === 1 && r.style !== 'none' && r.style === ref.style && r.width === ref.width && r.color === ref.color;
const plane = async (p) => { await ev(`__cmwSteps(${JSON.stringify(p)}); 1`); await settled({ max: 60000 }); };
const RADIO = (g) => `(document.querySelector('#${g} [role="radio"][aria-checked="true"]') || {}).focus`;
const WKEY = `(() => { const k = document.getElementById('wKeyChk'); k.checked = !k.checked; k.dispatchEvent(new Event('change', { bubbles: true })); return k.checked; })()`;
const PLANE = { scope: 'all', surf: 'plane', go: 0, now: true };
const CASES = [
  { name: "the Landscape's Height picked", at: { scope: 'all', surf: 'land', go: 0, now: true }, focus: RADIO('heightSeg'),
    change: `(() => { const r = [...document.querySelectorAll('#heightSeg [role="radio"]')].find((b) => b.getAttribute('aria-checked') !== 'true'); r.click(); return r.dataset.v; })()`,
    holds: (w) => w.group === 'heightSeg' && w.checked, after: (w) => w.group === 'heightSeg' && w.same },
  { name: 'the Phase style picked, Tiles to Modulus', at: PLANE, pre: `(document.querySelector('#dcSeg [data-v="enhanced"]').click(), 1)`, focus: RADIO('dcSeg'),
    change: `(document.querySelector('#dcSeg [data-v="classic"]').click(), 'classic')`,
    holds: (w) => w.group === 'dcSeg' && w.checked, after: (w) => w.group === 'dcSeg' && w.same },
  { name: 'the colour key switch changed, the focus on the Phase style', at: PLANE, focus: RADIO('dcSeg'), change: WKEY,
    holds: (w) => w.group === 'dcSeg' && w.checked, after: (w) => w.group === 'dcSeg' && w.checked && w.same },
  // (a control lent to the open ⋯ pop-up: the pop-up keeps it, or is built again around it, and the focus stays on it)
  { name: "the colour key switch changed, the focus on the sectors in the open ⋯ pop-up", at: PLANE,
    pre: [`(document.querySelector('#dcSeg [data-v="enhanced"]').click(), 1)`, `(document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`],
    focus: `(document.getElementById('secSel') || {}).focus`, change: WKEY,
    holds: (w) => w.id === 'secSel', after: (w) => w.id === 'secSel' && w.same },
];
for (const emu of [false, true]) {
  await send('Emulation.setFocusEmulationEnabled', { enabled: emu });
  const page = emu ? 'focused page' : 'unfocused page';
  for (const c of CASES) {
    await ev(`(document.querySelector('.disp-pop') && document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`);
    await plane(c.at);
    for (const p of [].concat(c.pre || [])) { await ev(p); await settle(); }
    const has = await ev(`(() => { const f = ${c.focus}; if (typeof f !== 'function') return false; ${c.focus.replace(/\.focus$/, '')}.focus(); return true; })()`);
    await ev(`(document.activeElement.__fk = window.__fkN = (window.__fkN || 0) + 1, 1)`); await settle();
    const w0 = await where();
    ok(`${c.name} (${page}): the strip's control takes the focus`, has && c.holds(w0), { has, w0 });
    const v = await ev(c.change);
    await settle();
    const w = await where();
    ok(`${c.name} (${page}): after the change the focus is on the same control, not the page body`, c.after(w), { v, w0, w });
    const st = await stops();
    ok(`${c.name} (${page}): each radio group has one Tab stop`, !st.length, st);
  }
}
// a keyboard pick: an arrow key on a radio group picks the next radio and focuses it (the group's key handler, after the pick asked
// the strip for its layout). The focus ends on that radio, checked: the Landscape's Height in the strip, and its Colouring in the open
// ⋯ pop-up, where Tiles ↔ Plaster changes the controls the pop-up lends, so the layout builds the pop-up again around them
const LANDP = { scope: 'all', surf: 'land', go: 0, now: true };
const picked = async (tag, sel, k) => {
  // (the radio the key will pick marked: the next one, or the first after the last; the previous, or the last before the first)
  await ev(`(() => { const a = document.activeElement, rs = [...a.closest('[role="radiogroup"]').querySelectorAll('[role="radio"]')], i = rs.indexOf(a);
    rs[(i + (${JSON.stringify(k)} === 'ArrowRight' ? 1 : rs.length - 1)) % rs.length].__fk = window.__fkN = (window.__fkN || 0) + 1; return 1; })()`);
  await key(k); await settle();
  const w = await ev(`(() => { const a = document.activeElement, p = document.querySelector('.disp-pop'); return { group: (a.closest('[role="radiogroup"]') || {}).id || null, v: a.dataset && a.dataset.v, checked: a.getAttribute('aria-checked') === 'true', same: !!a.__fk && a.__fk === window.__fkN, inPop: !!p && p.contains(a), active: a.id || a.tagName }; })()`);
  ok(`${tag}: the focus is on the radio the key picked, checked`, w.group === sel && w.checked && w.same, w);
  return w;
};
for (const emu of [false, true]) {
  await send('Emulation.setFocusEmulationEnabled', { enabled: emu });
  const page = emu ? 'focused page' : 'unfocused page';
  await ev(`(document.querySelector('.disp-pop') && document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`);
  await plane(LANDP); await settle();
  await ev(`(document.querySelector('#heightSeg [aria-checked="true"]').focus(), 1)`); await settle();
  await picked(`→ on the Landscape's Height (${page})`, 'heightSeg', 'ArrowRight');
  await picked(`← on the Landscape's Height (${page})`, 'heightSeg', 'ArrowLeft');
  // (the Colouring: in the strip, or lent to the ⋯ pop-up, opened for it)
  if (!(await ev(`!!document.querySelector('#leftFoot #landPaint')`))) { await ev(`(document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`); await settle(); }
  await ev(`(document.querySelector('#landPaint [data-v="tiles"]').click(), 1)`); await settle();
  await ev(`(document.querySelector('#landPaint [data-v="tiles"]').focus(), 1)`); await settle();
  const pl = await picked(`← on the Landscape's Colouring, Tiles to Plaster (${page})`, 'landPaint', 'ArrowLeft');
  info['plaster ' + page] = pl;
  await picked(`→ on the Landscape's Colouring, Plaster to Tiles (${page})`, 'landPaint', 'ArrowRight');
  await ev(`(document.querySelector('.disp-pop') && document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`); await settle();
}
// a control that is off after the rebuild (#3700): Outlines in the open ⋯ pop-up has the focus on a plane, and the view goes to the
// Landscape, where Outlines does not apply. The focus stays on it, which reads off (aria-disabled, with its reason) and does not
// toggle on a press; back on the plane it is on again, with no trace of the reason
for (const emu of [false, true]) {
  await send('Emulation.setFocusEmulationEnabled', { enabled: emu });
  const page = emu ? 'focused page' : 'unfocused page';
  const OL = `(() => { const i = document.getElementById('outlineChk'), a = document.activeElement, l = i && i.closest('label'); return { on: !!i && a === i, checked: !!i && i.checked, off: !!i && i.getAttribute('aria-disabled') === 'true', desc: i && i.getAttribute('aria-description'), tip: l && l.dataset.tip, lab: l && l.getAttribute('aria-disabled'), active: a.id || a.tagName }; })()`;
  await ev(`(document.querySelector('.disp-pop') && document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`);
  await plane({ scope: 'all', surf: 'plane', go: 0, now: true });
  await ev(`(document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`); await settle();
  await ev(`(document.getElementById('outlineChk').focus(), 1)`); await settle();
  const o0 = await ev(OL);
  await plane({ scope: 'all', surf: 'land', go: 0, now: true });
  const o1 = await ev(OL);
  if (emu) {
    const ring = await ev(RING), inkFocused = await ev(INK(`document.getElementById('outlineChk')`));
    await ev(`(document.getElementById('unitChk').focus(), 1)`);
    const ref = await ev(RING), inkOff = await ev(INK(`document.getElementById('outlineChk')`));
    await ev(`(document.getElementById('outlineChk').focus(), 1)`);
    ok(`Outlines off and focused (${page}): its focus ring is drawn as an on checkbox's, at full opacity`, ringAsOn(ring, ref), { ring, ref });
    ok(`Outlines off and focused (${page}): its box and words keep the off ink they have unfocused`, inkSame(inkFocused, inkOff), { inkFocused, inkOff });
  }
  ok(`Outlines in the open ⋯ pop-up, the view to the Landscape (${page}): the focus stays on Outlines, now off with its reason`, o0.on && o1.on && o1.off && !!o1.desc, { o0, o1 });
  await ev(`(document.activeElement.click(), 1)`); await settle();
  const o2 = await ev(OL);
  ok(`Outlines off (${page}): a press does not toggle it`, o2.checked === o1.checked, { o1, o2 });
  await plane({ scope: 'all', surf: 'plane', go: 0, now: true });
  const o3 = await ev(OL);
  ok(`Outlines back on the plane (${page}): it is on again, with no reason left (aria-disabled, aria-description, the tip)`, !o3.off && !o3.desc && o3.lab !== 'true' && o3.tip !== o1.tip, { o1, o3 });
}
// the Cauchy style's parts for a curve with no pole inside: off, with the reason, and still focusable (#3700). A radio takes the focus, a
// press or → does not change the choice, and the strip built again (the colour key switch) leaves the focus on the same group
for (const emu of [false, true]) {
  await send('Emulation.setFocusEmulationEnabled', { enabled: emu });
  const page = emu ? 'focused page' : 'unfocused page';
  const CS = `(() => { const g = document.getElementById('cauchySeg'), a = document.activeElement, r = g && g.querySelector('[role="radio"][aria-checked="true"]'); return { on: !!g && g.contains(a), off: !!r && r.getAttribute('aria-disabled') === 'true', desc: r && r.getAttribute('aria-description'), checked: r && r.dataset.v, active: a.id || a.tagName }; })()`;
  // (F = z² − 1 over the unit circle, selected: no pole inside, so the parts are off with that reason)
  const ns = 'footfocuscy' + Date.now();
  await load(ns, { shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, dc: 'cauchy' });
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
  await ev(`__cmwSelect('s1'); 1`);
  await settled({ max: 15000, until: '!__cmwSteps().moving' });
  await ev(`(document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`); await settle();
  // (the pop-up opens onto its first control that is on, not onto the off parts)
  const first = await ev(`(() => { const a = document.activeElement; return { inParts: !!a.closest('#cauchySeg'), off: a.getAttribute('aria-disabled') === 'true', active: a.id || a.tagName }; })()`);
  ok(`the Cauchy parts off (${page}): the ⋯ pop-up opens onto its first control that is on`, !first.inParts && !first.off && first.active !== 'BODY', first);
  await ev(`((document.querySelector('#cauchySeg [role="radio"][aria-checked="true"]') || {}).focus || (() => {})).call(document.querySelector('#cauchySeg [role="radio"][aria-checked="true"]')), 1`); await settle();
  const c0 = await ev(CS);
  if (emu) {
    const CR = `document.querySelector('#cauchySeg [role="radio"][aria-checked="true"]')`;
    const ring = await ev(RING), inkFocused = await ev(INK(CR));
    await ev(`(document.querySelector('#dcSeg [role="radio"][aria-checked="true"]').focus(), 1)`);
    const ref = await ev(RING), inkOff = await ev(INK(CR));
    await ev(`(${CR}.focus(), 1)`);
    ok(`the Cauchy parts off and focused (${page}): the radio's focus ring is drawn as an on radio's, at full opacity`, ringAsOn(ring, ref), { ring, ref });
    ok(`the Cauchy parts off and focused (${page}): the radio's words, fill and edge keep the off ink they have unfocused`, inkSame(inkFocused, inkOff), { inkFocused, inkOff });
  }
  ok(`the Cauchy parts off, no pole inside (${page}): the checked radio takes the focus and reads off with its reason`, c0.on && c0.off && !!c0.desc, c0);
  await ev(`(() => { const a = document.activeElement; a.click(); a.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); return 1; })()`); await settle();
  const c1 = await ev(CS);
  ok(`the Cauchy parts off (${page}): a press and → leave the choice as it was`, c1.checked === c0.checked, { c0, c1 });
  await ev(`(() => { const k = document.getElementById('wKeyChk'); k.checked = !k.checked; k.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await settle();
  const c2 = await ev(CS);
  ok(`the Cauchy parts off, the strip built again (${page}): the focus is on the same group`, c2.on && c2.off, { c0, c2 });
  await ev(`(document.querySelector('.disp-pop') && document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)').click(), 1)`);
}
// the phone's Display sheet holds the same strip: there too a focused off radio (the Cauchy parts' checked one) keeps the ink it has
// unfocused, with no chip of an on choice, and only its ring at full strength
{
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await view(390, 844, false, true);
  const ns = 'footfocusph' + Date.now();
  await load(ns, { shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, dc: 'cauchy' });
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
  await ev(`__cmwSelect('s1'); 1`);
  await settled({ max: 15000, until: '!__cmwSteps().moving' });
  await ev(`(document.querySelector('.ph-dsp').click(), 1)`);
  await settled({ max: 8000, until: `!!document.querySelector('.ph-sheet.open[data-k="display"] #cauchySeg')`, only: true });
  // (the sheet, once open, puts the focus on the style row: that first, then the focus is moved)
  await settled({ max: 8000, until: `!!document.activeElement.closest('.ph-sheet #dcSeg')`, only: true }); await settle();
  const CR = `document.querySelector('.ph-sheet #cauchySeg [role="radio"][aria-checked="true"]')`;
  await ev(`(document.querySelector('.ph-sheet #outlineChk').focus(), 1)`); await settle();
  const inkOff = await ev(INK(CR));
  // (the ring and the ink read together, 300 ms after the focus, while the radio has it: the sheet's own refresh can move it later)
  await ev(`(${CR}.focus(), new Promise((r) => setTimeout(r, 300)))`);
  const both = await ev(`(async () => { const on = document.activeElement === ${CR}; const ring = await ${RING}; const ink = await ${INK(CR).replace('await Promise.all(', 'await Promise.resolve(0) && Promise.all(')}; return { on, ring, ink }; })()`);
  const ring = both.ring, inkFocused = both.ink;
  ok("the phone's Display sheet: the Cauchy parts' off radio, focused, keeps the ink it has unfocused, with no on choice's chip", both.on && ring.fv && ring.o === 1 && inkSame(inkFocused, inkOff), { on: both.on, ring, inkFocused, inkOff });
  await view(1440, 900, false, false);
}
await send('Emulation.setFocusEmulationEnabled', { enabled: false });
return { pass: fails.length === 0, fails, info };
