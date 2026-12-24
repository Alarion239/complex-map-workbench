// Zeros and poles in the steps view: on the plane after the zp step (w₁ of [zp, z²]), maps of degree 2, 3, 5, 13 and 16 are drawn by the
// inverse renderer and a degree-17 one forward, with its reason (the exact renderer's cap, InvOps.NEWT_RAT_MAX = 16, #3928: degree 13 and 16
// are the cap's inside edge, 17 its outside), and back to degree 2 the inverse renderer again. The renderer path
// is read through __cmwPaths on the plane shown. No page throws or logs an error on the way. In the steps view (ci/suite_views.js; its page asks ?view=steps through loadView).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const exc = (l) => l.filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
const errs = [];
const DISC = { id: 's1', kind: 'disc', c: [0, 1.2], r: 0.8, stage: 0 };
const POW2 = { type: 'pown', params: { n: 2 }, on: true };
const ZP = { type: 'zp', params: { a: '1', zeros: '1, -1', poles: '0' }, on: true };
const CASES = [
  ['degree 2', '1, -1', '0', 'inverse'],
  ['degree 3', '1, -1, 0.5i', '0', 'inverse'],
  ['degree 5', '1, -1, 0.5i, 2, -2i', '0', 'inverse'],
  ['degree 13', '1', '0, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12', 'inverse'],
  ['degree 16', '1', '0, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15', 'inverse'],
  ['degree 17', '1', '0, 1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16', 'forward'],
  ['back to degree 2', '1, -1', '0', 'inverse'],
];
await view(1440, 900, false, false);
for (const [name, zeros, poles, want] of CASES) {
  const state = { v3: true, v4: true, v5: true, shapes: [DISC], steps: [Object.assign({}, ZP, { params: { a: '1', zeros, poles } }), POW2], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 110 } };
  await loadView('steps', 'szp' + name.replace(/\W+/g, '') + Date.now(), state);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && __cmwSteps().on && __cmwSteps().ready.ready" });
  await ev(`__cmwSteps({ go: 1 }); 1`);
  await settled({ max: 30000, until: `__cmwSteps().stage === 1 && !__cmwSteps().moving` });
  await settled({ max: 30000, until: `__cmwPaths().some((p) => p.role === 'L')` });
  const paths = (await ev('__cmwPaths()')).filter((p) => p.role === 'L');
  info[name] = paths;
  ok(`${name}: the plane after the zp step is drawn by the ${want} renderer`, paths.length > 0 && paths.every((p) => p.path === want), paths);
  if (want === 'forward') ok(`${name}: forward, with its reason`, paths.length > 0 && paths.every((p) => /degree 17 \(the exact renderer inverts degree ≤ 16\)/.test(p.reason || '')), paths);
  errs.push(...exc(await logs()));
}
ok('no exceptions', errs.length === 0, errs.slice(0, 5));
return { pass: fails.length === 0, fails, info };
