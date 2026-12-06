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
for (const k of ['rightMode', 'sphereMode', 'leftSphere', 'material', 'spherePlane', 'solo']) {
  const msg = info[`set ${k}`] = await ev(`(() => { try { __cmwSet(${JSON.stringify(k)}, 'color'); return null; } catch (e) { return String(e.message); } })()`);
  ok(`__cmwSet('${k}') throws and names the hooks that replace it`, typeof msg === 'string' && msg.includes(`__cmwSet('${k}')`) && msg.includes("__cmwSet('view', v)"), msg);
}
// (a set that fails leaves the state alone: no field of that name appears on it)
ok('a failed __cmwSet sets nothing', (await ev(`typeof __cmwState().view === 'object' && !('rightMode' in __cmwState())`)) === true, null);
const keys = info.keys = await ev(`({ state: Object.keys(__cmwState()), time: Object.keys(__cmwTime(1)) })`);
ok('__cmwState() has the view and no old mode', keys.state.includes('view') && !keys.state.includes('mode'), keys.state);
ok('__cmwTime() has the view and no old mode', keys.time.includes('view') && !keys.time.includes('mode'), keys.time);
ok('__cmwPaneOf and __cmwOtherPane are gone', (await ev(`typeof window.__cmwPaneOf + ' ' + typeof window.__cmwOtherPane`)) === 'undefined undefined', null);
return { pass: fails.length === 0, fails, info };
