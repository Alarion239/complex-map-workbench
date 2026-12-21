// The steps view saves a choice it is given (#3959): the Scope switch, the Surface menu and a plane gone to (svChoose) each schedule the state's
// save, so the choice is in storage one debounce (300 ms) later, with no other change to the page. Each row opens a steps view, lets
// the page's own saves settle (none for QUIET_MS), makes one choice and reads the saved state (localStorage's S.sv: scope, surf, at)
// WAIT_MS later: the choice is in it. Run at the device pixel ratio 1 and at 2 (ci/browser_suites.js): at 1 a save of another cause
// often comes within 0.1 to 0.3 s of a choice and writes it, at 2 none does (120 s, #3946's staged scene), so the row is red there
// on a build whose choice has no save() of its own.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const QUIET_MS = 2500, WAIT_MS = 900;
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
  // (the page's own saves settle: none for QUIET_MS)
  for (let k = 0; k < 40; k++) { const n = await ev('window.__lsAt.length'); await sleepMs(QUIET_MS); if ((await ev('window.__lsAt.length')) === n) break; }
};
const saved = () => evJson(`JSON.stringify(((JSON.parse(localStorage.getItem('complex-map-workbench-v1:${ns}') || '{}')).sv) || {})`);
const choice = async (tag, run, key, want) => {
  await open(tag);
  const before = await saved(), writes = await ev('window.__lsAt.length');
  await ev(run);
  await sleepMs(WAIT_MS);
  const after = await saved(), more = (await ev('window.__lsAt.length')) - writes;
  info[tag] = { dpr: DPR, before: before[key], after: after[key], writes: more };
  ok(`${tag} at dpr ${DPR}: the choice is saved one debounce later (S.sv.${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(want)}, read ${WAIT_MS} ms after)`, after[key] === want && before[key] !== want, info[tag]);
};
await choice('scope', `document.querySelector('.sv-scope button[data-v="all"]').click(); 1`, 'scope', 'all');
await choice('surface', `(() => { document.querySelector('.sv-surf1').click(); const it = [...document.querySelectorAll('[role="menuitemradio"]')].find((e) => /Sphere/.test(e.textContent)); if (it) it.click(); return !!it; })()`, 'surf', 'sphere');
await choice('plane', `__cmwSteps({ go: 1, now: true }); 1`, 'at', 1);
return { pass: fails.length === 0, fails, info };
