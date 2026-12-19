// The steps view's ⋯ pop-up, open when the page turns into its phone layout (#3742): the layout viewport narrowed from 1440 to 740, 640
// and 568 px (the cdp_kit's view(), mobile false), where the head's ⋯ is gone and its controls are the Display sheet's. The pop-up
// closes: nothing of the strip's is left open in #popHost (no .opts-pop: a pop-up hung under the plot's button, which a phone does not
// show, would sit at the window's top left over the head), nothing of a pop-up is painted at the top left, and the focus, which was in
// the pop-up, is on a control in view, not <body>. The page: loaded at 1380 px, its ⋯ opened and shut, then at 1440 px its ⋯ opened (the
// Phase style row lent to the pop-up). At 1380 px the pop-up hangs under its ⋯ (steps_headpop_relayout's rows). A command file for a CDP
// daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const ST = { v3: true, v4: true, v5: true, shapes: [], steps: [{ type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 80 } };
const PLANE = { scope: 'all', surf: 'plane', go: 0, now: true };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); await new Promise((r) => setTimeout(r, 450)); };
// the strip's pop-ups left in the page, what is painted near the top left, and where the focus is
const STATE = `(() => { const pops = [...document.querySelectorAll('#popHost .opts-pop')].filter((p) => p.isConnected);
  const painted = [[40, 40], [100, 50], [60, 120]].filter(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest('.pop')); });
  const a = document.activeElement;
  return { pops: pops.length, painted: painted.map((p) => p.join(',')), ph: document.documentElement.classList.contains('ph'), active: a === document.body ? 'BODY' : (a.id || a.className || a.tagName), shown: a !== document.body && a.getClientRects().length > 0 }; })()`;
for (const w of [740, 640, 568]) {
  const ns = 'hpphone' + w + Date.now();
  await load(ns, ST);
  await view(1380, 900, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=en&ns=${ns}`);
  await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
  await ev(`__cmwSteps(${JSON.stringify(PLANE)}); 1`); await settle();
  await ev(`(${BTN}.click(), 1)`); await settle(); await ev(`(${BTN}.click(), 1)`); await settle();
  await view(1440, 900, false, false); await settle();
  await ev(`(${BTN}.click(), 1)`); await settle();
  const before = await ev(`({ pop: !!document.querySelector('.disp-pop'), focusIn: !!document.querySelector('.disp-pop') && document.querySelector('.disp-pop').contains(document.activeElement) })`);
  await view(w, 900, false, false); await settle();
  const after = await ev(STATE);
  info[w] = { before, after };
  ok(`${w} px: the ⋯ pop-up was open, the focus in it, before the page turned into its phone layout`, before.pop && before.focusIn, before);
  ok(`${w} px: the page in its phone layout leaves no pop-up of the strip's open, none painted at the top left`, after.ph && after.pops === 0 && after.painted.length === 0, after);
  ok(`${w} px: the focus, which was in the pop-up, is on a control in view, not <body>`, after.shown, after);
}
await view(1440, 900, false, false);
return { pass: fails.length === 0, fails, info };
