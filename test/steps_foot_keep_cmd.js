// The steps view's strip keeps its controls when its state changes (#3700): a change that leaves the set of controls as it was
// moves no control, builds none again and drops no focus, and the open ⋯ pop-up stays as it is. For each change (the Phase style
// Tiles → Modulus and back, the plane shown moved and back, the Landscape's Height), with the focus on a control:
// - every control is the same element as before (each is marked first), and no listener is added to any of them;
// - the focused control does not lose the focus (no focusout), and each radio group has one Tab stop;
// - with the ⋯ pop-up open it is the same pop-up, the only one, its button pressed; Escape then closes it and unpresses the button.
// The strip a change leaves is the strip a fresh page in that state builds (the page loaded again, its saved state the same):
// the Phase styles Grid and Tiles, the Landscape with its colouring and with Plaster, and back on the desk from a phone's width;
// on the fresh page each radio group of the strip and its open ⋯ pop-up is one Tab stop, a group with no choice made too.
// The Landscape's View row checks the camera's preset after each build: Top kept while the camera is there, not once it is reset.
// A change of the strip's look (its language) builds every control, the ⋯ and the open pop-up again: the focus goes to the lent
// control's twin, and Escape to the new ⋯. A kept control acts as a fresh one: the same presses on a strip kept through changes and on a fresh one give the same state.
// The page is focused (focus emulation), as a user's is. A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const plane = async (p) => { await ev(`__cmwSteps(${JSON.stringify(p)}); 1`); await settled({ max: 60000 }); await settle(); };
const PLANE = { scope: 'all', surf: 'plane', go: 0, now: true }, LAND = { scope: 'all', surf: 'land', go: 0, now: true };
const open = async (ns) => {
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  // (a counter of the listeners added to elements, read for the ones that end up in the strip or its pop-up)
  await ev(`(() => { if (window.__adds) return 1; window.__adds = new Set(); const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (...a) { if (window.__counting && this instanceof Element) window.__adds.add(this); return add.apply(this, a); }; return 1; })()`);
};
const popOpen = async () => { if (!(await ev(`!!document.querySelector('.disp-pop')`))) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
const popShut = async () => { if (await ev(`!!document.querySelector('.disp-pop')`)) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
// footShape: the strip and its open pop-up as a person and a screen reader meet them, element by element: the tag, the id (or
// the class for one with none), the role, the classes but the state's, the ARIA states and names, the tip, a form control's
// checked, value and tabIndex, its own text, and its box (x from the strip's or the pop-up's left edge, and width, to the pixel)
const SHAPE = `(() => { const out = []; const roots = [document.getElementById('leftFoot'), document.querySelector('.disp-pop')].filter(Boolean);
  const A = ['role', 'aria-checked', 'aria-pressed', 'aria-disabled', 'aria-description', 'aria-label', 'aria-valuetext', 'aria-expanded', 'data-tip', 'hidden'];
  for (const r of roots) { const rx = r.getBoundingClientRect().x; for (const e of [r, ...r.querySelectorAll('*')]) { if (e.closest('svg') && e.tagName !== 'svg') continue;
    const b = e.getBoundingClientRect(), own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ');
    out.push([e.tagName, e.id || String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className).split(' ').filter((c) => !/^(on|measuring)$/.test(c)).sort().join('.'),
      ...A.map((a) => e.getAttribute(a)), 'checked' in e ? e.checked : null, 'value' in e && e.tagName !== 'BUTTON' && e.tagName !== 'LI' ? String(e.value) : null, e.tabIndex, own, Math.round(b.x - rx), Math.round(b.width)].join('|')); } }
  return out; })()`;
const diff = (a, b) => { const out = []; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) out.push({ i, kept: a[i], fresh: b[i] }); return out.slice(0, 6); };
// the radio groups of the strip and the open pop-up that are not one Tab stop each
const STOPS = `(() => { const gs = [...document.querySelectorAll('#leftFoot [role="radiogroup"], .disp-pop [role="radiogroup"]')].filter((g) => g.getClientRects().length);
  return { n: gs.length, bad: gs.map((g) => ({ id: g.id, n: [...g.querySelectorAll('[role="radio"]')].filter((x) => x.tabIndex === 0).length })).filter((x) => x.n !== 1) }; })()`;
// every control of the strip and the open pop-up marked, and the pop-up itself
const MARK = `(() => { for (const e of document.querySelectorAll('#leftFoot [id], #leftFoot > *, .disp-pop [id], .disp-pop > *')) e.__kept = 1; const p = document.querySelector('.disp-pop'); if (p) p.__kept = 1; window.__outs = 0; const a = document.activeElement; window.__fo = a; a.addEventListener('focusout', () => window.__outs++); window.__adds.clear(); window.__counting = true; return a.id || a.tagName; })()`;
const AFTER = `(() => { window.__counting = false; const els = [...document.querySelectorAll('#leftFoot [id], #leftFoot > *, .disp-pop [id], .disp-pop > *')];
  const pops = document.querySelectorAll('.disp-pop'), b = ${BTN};
  const groups = [...document.querySelectorAll('#leftFoot [role="radiogroup"], .disp-pop [role="radiogroup"]')].filter((g) => g.getClientRects().length).map((g) => ({ id: g.id, n: [...g.querySelectorAll('[role="radio"]')].filter((x) => x.tabIndex === 0).length })).filter((x) => x.n !== 1);
  return { fresh: els.filter((e) => !e.__kept).map((e) => e.id || e.className).slice(0, 8), adds: [...window.__adds].filter((e) => e.isConnected && e.closest('#leftFoot, .disp-pop')).length, addsOn: [...window.__adds].filter((e) => e.isConnected && e.closest('#leftFoot, .disp-pop')).map((e) => e.id || e.tagName + '.' + e.className).slice(0, 4),
    outs: window.__outs, same: document.activeElement === window.__fo, active: document.activeElement.id || document.activeElement.tagName, pops: pops.length, popKept: pops.length === 1 && !!pops[0].__kept, pressed: !!b && b.getAttribute('aria-expanded') === 'true', groups }; })()`;
const change = async (tag, focus, run, pop) => {
  if (pop) await popOpen(); else await popShut();
  await ev(`(${focus}.focus(), 1)`); await settle();
  const on = await ev(MARK);
  await ev(run); await settle();
  const g = await ev(AFTER);
  ok(`${tag}: every control is the same element, with no listener added`, !g.fresh.length && g.adds === 0, { on, ...g });
  ok(`${tag}: the focused control keeps the focus (no focusout), and each radio group has one Tab stop`, g.same && g.outs === 0 && !g.groups.length, { on, ...g });
  if (pop) ok(`${tag}: the ⋯ pop-up is the same one, the only one, its button pressed`, g.popKept && g.pops === 1 && g.pressed, { on, ...g });
};
await view(1440, 900, false, false);
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
const ns = 'footkeep' + Date.now();
await open(ns);
await plane(PLANE);
await ev(`(document.querySelector('#dcSeg [data-v="enhanced"]').click(), 1)`); await settle();
const SEC = `document.getElementById('secSel')`, STYLE = (v) => `(document.querySelector('#dcSeg [data-v="${v}"]').click(), 1)`;
await change('the Phase style Tiles → Modulus, the focus on n in the open ⋯ pop-up', SEC, STYLE('modulus'), true);
await change('the Phase style Modulus → Tiles, the focus on n in the open ⋯ pop-up', SEC, STYLE('enhanced'), true);
await change('the Phase style Tiles → Modulus, the focus on the style row', `document.querySelector('#dcSeg [aria-checked="true"]')`, STYLE('modulus'), false);
await ev(STYLE('enhanced')); await settle();
await change('the plane shown moved, the focus on n in the open ⋯ pop-up', SEC, `(__cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }), 1)`, true);
await change('the plane shown moved back, the focus on n in the open ⋯ pop-up', SEC, `(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`, true);
// Escape in the pop-up closes it and unpresses its button
await popOpen(); await ev(`(${SEC}.focus(), 1)`); await key('Escape'); await settle();
const esc = await ev(`(() => { const b = ${BTN}; return { pop: !!document.querySelector('.disp-pop'), expanded: b.getAttribute('aria-expanded'), onBtn: document.activeElement === b }; })()`);
ok('Escape closes the ⋯ pop-up, its button unpressed and focused', !esc.pop && esc.expanded === 'false' && esc.onBtn, esc);
await plane(LAND);
await change("the Landscape's Height, the focus on its row", `document.querySelector('#heightSeg [aria-checked="true"]')`, `(() => { const r = [...document.querySelectorAll('#heightSeg [role="radio"]')].find((b) => b.getAttribute('aria-checked') !== 'true'); r.click(); return 1; })()`, false);

// the Landscape's View row reads the camera on each build: the preset it is at stays checked through a change that builds the strip, and
// one the camera has left (Reset camera) is not checked after the next build
const VIEWC = `(() => { const g = document.getElementById('viewSeg'); return g ? [...g.querySelectorAll('[role="radio"]')].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.dataset.v).join() : null; })()`;
const CAMNOW = `(() => { const c = __cmwState().cam; return [Math.round(c.yaw / Math.PI * 180), Math.round(c.pitch / Math.PI * 180)]; })()`;
const HEIGHT = `(() => { const r = [...document.querySelectorAll('#heightSeg [role="radio"]')].find((b) => b.getAttribute('aria-checked') !== 'true'); r.click(); return 1; })()`;
const press = async (sel) => { if (!(await ev(`!!document.querySelector('#leftFoot ${sel}')`))) await popOpen(); await ev(`(document.querySelector('${sel}').click(), 1)`); await settled({ max: 8000 }); await settle(); };
await plane(LAND);
await press('#viewSeg [data-v="top"]');
await settled({ max: 4000, until: `Math.abs(__cmwState().cam.pitch / Math.PI * 180 - 88) < 0.5`, only: true });
await popShut(); await ev(HEIGHT); await settle(); await popOpen();
const vTop = { v: await ev(VIEWC), cam: await ev(CAMNOW) };
ok("the Landscape's View: Top picked, then a change that builds the strip (the Height): Top is still checked, the camera at Top", vTop.v === 'top', vTop);
await press('.cam-reset');
await settled({ max: 4000, until: `Math.abs(__cmwState().cam.pitch / Math.PI * 180 - 88) > 1`, only: true }); await settle();
await popShut(); await ev(HEIGHT); await settle(); await popOpen();
const vReset = { v: await ev(VIEWC), cam: await ev(CAMNOW) };
ok("the Landscape's View: the camera reset from Top, then a change that builds the strip (the Height): Top is no longer checked", vReset.v !== null && vReset.v !== 'top', vReset);
await popShut();

// a change of the strip's look (its language; in use a language change reloads the page, so the test hook sets it in place): every
// control and the ⋯ button are built again, and the open ⋯ pop-up is built again around them, opened from the new ⋯. The focus goes
// from the lent control to its twin in the new pop-up, not to <body>, and Escape gives it to the new ⋯
const lookChange = async (page) => {
  await plane(PLANE); await ev(STYLE('enhanced')); await settle();
  await popOpen(); await ev(`(${SEC}.focus(), window.__lookOld = { btn: ${BTN}, pop: document.querySelector('.disp-pop'), ctl: document.activeElement }, 1)`); await settle();
  await ev(`(I18N._setLang('ru'), 1)`); await ev(STYLE('modulus')); await settle();
  const look = await ev(`(() => { const o = window.__lookOld, b = ${BTN}, p = document.querySelector('.disp-pop'), a = document.activeElement;
    return { newBtn: !!b && b !== o.btn, newPop: !!p && p !== o.pop, opener: !!p && p._opener === b, pressed: !!b && b.getAttribute('aria-expanded') === 'true', pops: document.querySelectorAll('.disp-pop').length,
      twin: a !== o.ctl && a.id === 'secSel' && !!p && p.contains(a), active: a.id || a.tagName, oldGone: !o.btn.isConnected }; })()`);
  ok(`the language changed with the ⋯ pop-up open (${page}): a new ⋯, the pop-up built again, opened from it, its button pressed`, look.newBtn && look.oldGone && look.newPop && look.opener && look.pressed && look.pops === 1, look);
  ok(`the language changed with the ⋯ pop-up open (${page}): the focus is on the lent control's twin in the new pop-up, not on <body>`, look.twin, look);
  await key('Escape'); await settle();
  const lookEsc = await ev(`(() => { const b = ${BTN}; return { pop: !!document.querySelector('.disp-pop'), onBtn: document.activeElement === b, fresh: b !== window.__lookOld.btn, expanded: b.getAttribute('aria-expanded') }; })()`);
  ok(`the language changed with the ⋯ pop-up open (${page}): Escape closes it and gives the focus to the new ⋯, unpressed`, !lookEsc.pop && lookEsc.onBtn && lookEsc.fresh && lookEsc.expanded === 'false', lookEsc);
  await ev(`(I18N._setLang('en'), 1)`); await ev(STYLE('enhanced')); await settle();
};
// (first on an unfocused page, where the focus keeper hears no focusin and the strip's own layout gives the focus back, then focused)
await send('Emulation.setFocusEmulationEnabled', { enabled: false });
await lookChange('unfocused page');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await lookChange('focused page');

// the strip a change leaves is the strip a fresh page builds in the same state
const same = async (tag, at) => {
  await popOpen(); const kept = await ev(SHAPE); await popShut();
  await open(ns); await plane(at); await popOpen(); const fresh = await ev(SHAPE); const stops = await ev(STOPS); await popShut();
  const d = diff(kept, fresh);
  ok(`${tag}: the strip and its open ⋯ pop-up are as a fresh page builds them`, kept.length > 3 && !d.length, { n: [kept.length, fresh.length], d });
  ok(`${tag}: on a fresh page each radio group of the strip and its open ⋯ pop-up has one Tab stop`, stops.n > 0 && !stops.bad.length, stops);
};
// the Landscape's colouring, pressed where it is: in the strip, or in the ⋯ pop-up when the strip lends it there
const paint = async (v) => {
  if (!(await ev(`!!document.getElementById('landPaint')`))) await popOpen();
  await ev(`(document.querySelector('#landPaint [data-v="${v}"]').click(), 1)`); await settle(); await popShut();
};
await plane(PLANE);
await ev(STYLE('grid')); await settle();
await same('the Phase style Grid', PLANE);
await ev(STYLE('modulus')); await settle(); await ev(STYLE('enhanced')); await settle();
await same('the Phase style Tiles, after Modulus and back', PLANE);
await plane(LAND);
await same('the Landscape', LAND);
await paint('plaster');
await same('the Landscape under Plaster', LAND);
await paint('tiles');
await plane(PLANE);
await view(390, 844, false, true); await settle();
await view(1440, 900, false, false); await settle();
await plane(PLANE);
await same("back on the desk from a phone's width", PLANE);

// the controls a strip kept through changes act as a fresh strip's: the same presses from the same state, the same state after each
const presses = async () => {
  const out = [];
  for (const run of [STYLE('phase'), `(document.getElementById('outlineChk').click(), 1)`, STYLE('enhanced'), STYLE('grid')]) {
    await popOpen(); await ev(run); await settle(); await popOpen();
    out.push({ st: await ev(`(() => { const s = __cmwState(); return [s.dc, s.landPlain, s.height]; })()`), shape: await ev(SHAPE) });
    await popShut();
  }
  return out;
};
await open('footkeepfresh' + Date.now()); await plane(PLANE); await ev(STYLE('enhanced')); await settle();
const fresh = await presses();
await open('footkeepkept' + Date.now()); await plane(PLANE); await ev(STYLE('enhanced')); await settle();
for (const v of ['modulus', 'enhanced']) { await ev(STYLE(v)); await settle(); }
await ev(`(__cmwSteps({ scope: 'all', surf: 'plane', go: 1, now: true }), 1)`); await settle(); await plane(PLANE);
const kept = await presses();
kept.forEach((k, i) => ok(`a press (${i + 1}) on the kept strip gives the state and the strip a fresh one does`, JSON.stringify(k.st) === JSON.stringify(fresh[i].st) && !diff(k.shape, fresh[i].shape).length, { kept: k.st, fresh: fresh[i].st, d: diff(k.shape, fresh[i].shape) }));
await send('Emulation.setFocusEmulationEnabled', { enabled: false });
return { pass: fails.length === 0, fails, info };
