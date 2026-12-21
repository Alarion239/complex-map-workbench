// The steps view saves a choice it is given (#3959): the Scope switch, the Surface menu and a plane gone to (svChoose) each schedule the
// state's save, so the choice is in storage one debounce (300 ms) later, with no other change to the page. Each row opens a steps view,
// waits until the page's own saves have been quiet for QUIET_MS (measured from the last write of the state's key, __lsAt), makes one
// choice, and waits (one bounded settled, at most WAIT_MS) until the saved state (localStorage's S.sv: scope, surf, at) holds it: the
// state held it, it was not held before, and one write of the key was made since the choice (the Surface menu's Sphere makes more, up to 3:
// the globe's own state follows the choice's by a later save, at dpr 2 alone: one write at dpr 1, two at 2). Run at the device pixel ratio 1 and
// at 2 (ci/browser_suites.js): where a save of another cause comes within 0.1 to 0.3 s of a choice it writes the choice by itself (#3946's
// dpr 1), but a page that is quiet before the choice has no such save, so the row is red at both ratios on a build whose choice has no
// save() of its own (nothing is stored within WAIT_MS): the scope and plane rows are. The surface row is not a must-fail: with the save() dropped
// the Sphere's own state is saved by a later save within WAIT_MS, so it holds the choice (it guards the writes and the stored value).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const QUIET_MS = 1500, WAIT_MS = 3000;
const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
const chain = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0,
  shapes: [{ id: 'd1', kind: 'disc', c: [0.3, 0.2], r: 1.4, ci: 0, visible: true }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'affine', params: { a: 'i', b: '0' }, on: true }] };
await view(1200, 800, false, false);
const DPR = Math.round(await ev('window.devicePixelRatio'));
let ns = null;
const open = async (tag) => {
  ns = 'svsave' + tag + Date.now();
  await loadView('steps', ns, chain, { lang: 'en' });
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('.sv-scope button[data-v]')` });
  await ev(`(() => { window.__lsAt = []; const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'complex-map-workbench-v1:${ns}') window.__lsAt.push(performance.now()); return set.call(this, k, v); }; return 1; })()`);
  // (the page's own saves settle: none for QUIET_MS since the last write of the key, or since the page was set up)
  await ev(`window.__lsT0 = performance.now(); 1`);
  await settled({ max: 60000, panes: false, until: `performance.now() - Math.max(window.__lsT0, ...window.__lsAt, 0) > ${QUIET_MS}` });
};
const saved = () => evJson(`JSON.stringify(((JSON.parse(localStorage.getItem('complex-map-workbench-v1:${ns}') || '{}')).sv) || {})`);
const choice = async (tag, run, key, want, most = 1) => {
  await open(tag);
  const before = await saved(), writes = await ev('window.__lsAt.length');
  await ev(run);
  const reached = await settled({ max: WAIT_MS, panes: false, until: `((JSON.parse(localStorage.getItem('complex-map-workbench-v1:${ns}') || '{}').sv || {}).${key}) === ${JSON.stringify(want)}` });
  const after = await saved(), more = (await ev('window.__lsAt.length')) - writes;
  info[tag] = { dpr: DPR, before: before[key], after: after[key], writes: more, reached: !!(reached && reached.ok) };
  ok(`${tag} at dpr ${DPR}: the choice is saved within ${WAIT_MS} ms (S.sv.${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(want)}), by ${most === 1 ? 'exactly one write' : 'a write (more follow it: the sphere\'s own state)'}`, after[key] === want && before[key] !== want && more >= 1 && more <= most, info[tag]);
};
await choice('scope', `document.querySelector('.sv-scope button[data-v="all"]').click(); 1`, 'scope', 'all');
await choice('surface', `(() => { document.querySelector('.sv-surf1').click(); const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => /Sphere/.test(e.textContent)); if (it) it.click(); return !!it; })()`, 'surf', 'sphere', 3);
await choice('plane', `__cmwSteps({ go: 1, now: true }); 1`, 'at', 1);
return { pass: fails.length === 0, fails, info };
