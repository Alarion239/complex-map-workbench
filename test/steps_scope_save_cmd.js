// The steps view saves a choice it is given (#3959): the Scope switch, the Surface menu and a plane gone to (svChoose) each schedule the
// state's save, so the choice is in storage one debounce (300 ms) later, with no other change to the page. Each row opens a steps view,
// waits until the page's own saves have been quiet for QUIET_MS (measured from the last write of the state's key, __lsAt), makes one
// choice, and waits (one bounded settled, at most WAIT_MS) until the saved state (localStorage's S.sv: scope, surf, at) holds it: the
// state held it, it was not held before, and at least one write of the key was made since the choice (the debounce merges the saves of
// other causes into one write, so the count cannot tell them apart: the guard against another cause's save is the quiet before the
// choice). Run at the device pixel ratio 1 and at 2 (ci/browser_suites.js):
// where a save of another cause comes within 0.1 to 0.3 s of a choice it writes the choice by itself (#3946's
// dpr 1), but a page that is quiet before the choice has no such save, so the row is red at both ratios on a build whose choice has no
// save() of its own (nothing is stored within WAIT_MS): the scope and plane rows are. The surface row is not a must-fail: with the
// save() dropped the Sphere's own state is saved by a later save within WAIT_MS, so it holds the choice (it guards the writes and the
// stored value).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
// (save()'s debounce, setTimeout(writeState, 300) in src/app/01-core.js; the quiet before a choice is five of them; the wait for the
// choice's write is one of them and a margin that a heavy frame (the Sphere's) holding the timer past its time stays within)
const DEBOUNCE_MS = 300, QUIET_MS = 5 * DEBOUNCE_MS, MARGIN_MS = 2700, WAIT_MS = DEBOUNCE_MS + MARGIN_MS;
const chain = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0,
  shapes: [{ id: 'd1', kind: 'disc', c: [0.3, 0.2], r: 1.4, ci: 0, visible: true }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'affine', params: { a: 'i', b: '0' }, on: true }] };
await view(1200, 800, false, false);
const DPR = Math.round(await ev('window.devicePixelRatio'));
let ns = null;
const KEY = () => `complex-map-workbench-v1:${ns}`;
const open = async (tag) => {
  ns = 'svsave' + tag + Date.now();
  await loadView('steps', ns, chain, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('.sv-scope button[data-v]')` });
  // (the writes of the state's key, their times in window.__lsAt)
  await ev(`(() => {
    window.__lsAt = [];
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === '${KEY()}') window.__lsAt.push(performance.now());
      return set.call(this, k, v);
    };
    return 1;
  })()`);
  // (the page's own saves settle: none for QUIET_MS since the last write of the key, or since the page was set up)
  await ev(`window.__lsT0 = performance.now(); 1`);
  await settled({ max: 60000, panes: false, until: `performance.now() - Math.max(window.__lsT0, ...window.__lsAt, 0) > ${QUIET_MS}` });
};
// the saved S.sv[key] in storage
const SAVED = (key) => `((JSON.parse(localStorage.getItem('${KEY()}') || '{}').sv || {}).${key})`;
const choice = async (tag, run, key, want) => {
  await open(tag);
  const before = await evJson(`JSON.stringify(${SAVED(key)} ?? null)`), writes = await ev('window.__lsAt.length');
  const found = await ev(run);
  const reached = await settled({ max: WAIT_MS, panes: false, until: `${SAVED(key)} === ${JSON.stringify(want)}` });
  const after = await evJson(`JSON.stringify(${SAVED(key)} ?? null)`), more = (await ev('window.__lsAt.length')) - writes;
  info[tag] = { dpr: DPR, before, after, writes: more, reached: !!(reached && reached.ok) };
  ok(`${tag} at dpr ${DPR}: the choice is saved within ${WAIT_MS} ms`
    + ` (S.sv.${key}: ${JSON.stringify(before)} -> ${JSON.stringify(want)}), by a write`,
    found !== false && after === want && before !== want && more >= 1, info[tag]);
};
await choice('scope', `document.querySelector('.sv-scope button[data-v="all"]').click(); true`, 'scope', 'all');
// (the Surface menu's Sphere item: false when the menu has none)
await choice('surface', `(() => {
  document.querySelector('.sv-surf1').click();
  const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => /Sphere/.test(e.textContent));
  if (it) it.click();
  return !!it;
})()`, 'surf', 'sphere');
await choice('plane', `__cmwSteps({ go: 1, now: true }); true`, 'at', 1);
return { pass: fails.length === 0, fails, info };
