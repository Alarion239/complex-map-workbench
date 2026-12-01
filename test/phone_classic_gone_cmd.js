// The phone has one layout, the steps view's: no inset of a second plane, no swap, no Both, no chain bar and no chain
// sheet, and Phone offers none of their calls. ?view=classic opens the steps view, on a phone and on a desktop: the app has
// no other view. Rows, at 390 x 844 touch in en unless named:
// - ?view=classic on a phone opens the steps view: the root is .sv, not .classic, and the phone layout is on;
// - with ?view=classic and without, at the chain's planes: none of the classic layout's elements is in the page (.ph-swap,
//   .ph-both-key, .ph-crow, .ph-nums, the chain sheet's body, a .ph-inset pane), and #panes has none of its classes
//   (ph-one, ph-big-R, ph-both);
// - Phone has none of the classic layout's calls (largeView, largeBox, hold, chain, swap, setBig) and keeps the ones the
//   steps view and the tour use;
// - each sheet the steps view's phone opens (the Editor, More tools, Display, More) opens and closes;
// - ?view=classic opened at 1440 x 900 opens the steps view: the root is .sv, not .classic; narrowed to 390 x 844 it takes the
//   phone layout;
// - the page has none of the classic views' test hooks (__cmwSetMain, __cmwSetView, __cmwMorph), and __cmwSet of a classic
//   view field (rightMode) leaves the view as it was.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ns = 'pcg' + (Date.now() % 100000);
const st = { v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }],
  steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'pown', params: { n: 3 }, on: true }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } };
const CLASSIC = ['.ph-swap', '.ph-both-key', '.ph-crow', '.ph-nums', '.ph-sb[data-k="chain"]', '.pane.ph-inset'];
const PANES = ['ph-one', 'ph-big-R', 'ph-both'];
const GONE = ['largeView', 'largeBox', 'hold', 'chain', 'swap', 'setBig'];
const KEPT = ['init', 'open', 'close', 'refreshDisplay', 'isOn', 'tab', 'tabOf', 'ctx', 'sheet', 'geometry', 'shownCtxBar'];
const open = async (w, h, touch, tag, query) => {
  await view(w, h, false, touch);
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}${tag}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}${tag}&lang=en${query}`);
};
const layout = () => evJson(`JSON.stringify({ root: [...document.documentElement.classList].filter((c) => ['sv', 'classic', 'ph'].includes(c)), steps: typeof __cmwSteps === 'function' && __cmwSteps().on,
  classic: ${JSON.stringify(CLASSIC)}.filter((s) => !!document.querySelector(s)), panes: ${JSON.stringify(PANES)}.filter((c) => $('panes').classList.contains(c)) })`);
for (const [tag, query] of [['c', '&view=classic'], ['s', '']]) {
  await open(390, 844, true, tag, query);
  await settled({ max: 60000, until: `!!window.Phone && Phone.isOn() && typeof __cmwSteps === 'function'` });
  const l0 = info[`${tag} layout`] = await layout();
  if (tag === 'c') ok('?view=classic on a phone opens the steps view, in the phone layout', l0.steps && l0.root.includes('sv') && !l0.root.includes('classic') && l0.root.includes('ph'), l0);
  if (!l0.steps) continue;
  await settled({ max: 60000, until: `__cmwSteps().planes.length > 2` });
  for (const k of [0, 1, 2]) {
    await ev(`__cmwSteps({ T: 0, go: ${k}, now: true }); 1`);
    await settled({ max: 30000, until: `__cmwSteps().i === ${k} && !__cmwSteps().moving` });
    const l = await layout();
    ok(`${tag === 'c' ? '?view=classic' : 'no view'}, plane ${k}: no element or class of the classic phone layout`, l.classic.length === 0 && l.panes.length === 0, l);
  }
  if (tag === 's') {
    const api = info.api = await evJson(`JSON.stringify({ gone: ${JSON.stringify(GONE)}.filter((k) => k in Phone), kept: ${JSON.stringify(KEPT)}.filter((k) => typeof Phone[k] !== 'function') })`);
    ok('Phone has none of the classic layout\'s calls, and keeps the steps view\'s', api.gone.length === 0 && api.kept.length === 0, api);
    for (const k of ['edit', 'tools', 'display', 'more']) {
      await ev(`Phone.open(${JSON.stringify(k)}); 1`);
      await settled({ max: 10000, until: `Phone._state().kind === ${JSON.stringify(k)}` });
      const o = await evJson('JSON.stringify(Phone._state())');
      await ev('Phone.close(true); 1');
      await settled({ max: 10000, until: 'Phone._state().kind === null' });
      const c = await evJson('JSON.stringify(Phone._state())');
      ok(`the ${k} sheet opens and closes`, o.kind === k && c.kind === null, { open: o, closed: c });
    }
  }
}
// ?view=classic on a desktop opens the steps view, and narrowed to a phone's width it takes the phone layout
await open(1440, 900, false, 'd', '&view=classic');
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && (document.documentElement.classList.contains('sv') || document.documentElement.classList.contains('classic'))` });
const dl = info.desktop = await layout();
ok('?view=classic on a desktop opens the steps view', dl.steps && dl.root.includes('sv') && !dl.root.includes('classic') && !dl.root.includes('ph'), dl);
await view(390, 844, false, true);
await settled({ max: 20000, until: `document.documentElement.classList.contains('ph') || !document.documentElement.classList.contains('sv')` });
const nl = info.narrowed = await layout();
ok('?view=classic narrowed to a phone\'s width takes the phone layout', nl.root.includes('sv') && nl.root.includes('ph') && nl.classic.length === 0, nl);
// the classic views' test hooks: none is defined, and a classic view field set through __cmwSet does not move the view
const hooks = info.hooks = await ev(`(() => { const before = JSON.stringify(__cmwView()); const moved = []; for (const m of ['image', 'color', '3d']) { try { __cmwSet('rightMode', m); } catch (e) { return { threw: String(e) }; } if (JSON.stringify(__cmwView()) !== before) moved.push(m); } return { defined: ['__cmwSetMain', '__cmwSetView', '__cmwMorph'].filter((h) => typeof window[h] !== 'undefined'), moved }; })()`);
ok('the page has none of the classic views\' test hooks (__cmwSetMain, __cmwSetView, __cmwMorph)', !!hooks && !hooks.threw && hooks.defined.length === 0, hooks);
ok('__cmwSet(\'rightMode\', …) leaves the view as it was (image, color and 3d each)', !!hooks && !hooks.threw && Array.isArray(hooks.moved) && hooks.moved.length === 0, hooks);
return { pass: fails.length === 0, fails, info };
