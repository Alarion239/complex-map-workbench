// The classic view's test hooks are gone (P9a, #994): a saved view field (rightMode, sphereMode, leftSphere, material, spherePlane, solo) is read
// by no code, so `__cmwSet` of one throws instead of testing nothing; `__cmwState()` and `__cmwTime()` carry the view (`view`), not an old
// `mode`; `__cmwPaneOf` and `__cmwOtherPane` (which pane an old rightMode named) do not exist.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const READY_MS = 60000;
await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/test.html?ns=hlg${Date.now()}&lang=en&view=steps`);
await settled({ max: READY_MS, until: 'typeof __cmwSet === "function" && typeof __cmwState === "function" && !!window.GLR' });
// (a set that throws leaves the state as it was: the state read before and after it is the same; the old hook applied it)
const snap = () => ev(`JSON.stringify(__cmwState())`);
for (const k of ['rightMode', 'sphereMode', 'leftSphere', 'material', 'spherePlane', 'solo']) {
  const before = await snap();
  const msg = info[`set ${k}`] = await ev(`(() => { try { __cmwSet(${JSON.stringify(k)}, 'color'); return null; } catch (e) { return String(e.message); } })()`);
  await settled({ max: READY_MS });
  ok(`__cmwSet('${k}') throws and names the hooks that replace it`, typeof msg === 'string' && msg.includes(`__cmwSet('${k}')`) && msg.includes("__cmwSet('view', v)"), msg);
  ok(`__cmwSet('${k}') sets nothing: the state is as it was`, (await snap()) === before, { k });
}
const keys = info.keys = await ev(`({ state: Object.keys(__cmwState()), time: Object.keys(__cmwTime(1)) })`);
ok('__cmwState() has the view and no old mode', keys.state.includes('view') && !keys.state.includes('mode'), keys.state);
ok('__cmwTime() has the view and no old mode', keys.time.includes('view') && !keys.time.includes('mode'), keys.time);
ok('__cmwPaneOf and __cmwOtherPane are gone', (await ev(`typeof window.__cmwPaneOf + ' ' + typeof window.__cmwOtherPane`)) === 'undefined undefined', null);
return { pass: fails.length === 0, fails, info };
