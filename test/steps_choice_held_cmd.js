// The steps view's scope chosen while a loaded chain waits to be adopted (#2892): an example brings its own view, which
// the steps view adopts at its next frame (svCheck, svAdopt: the scope from Views.svOf). The example is loaded and a
// scope chosen in the same task, so the choice comes before that frame, as on a page whose frames come late:
// - control: each example opened alone takes its own scope: Strip to disc (X → Y with a region) Inside regions, the
//   Mountain King (Phase) Everywhere;
// - a scope chosen right after the load, through the hook (__cmwSteps({ scope })) or the Scope switch (.sv-scope), is
//   the one shown once the example is adopted, for each example (the other scope than its own);
// - a scope chosen before the load, on the chain shown then and adopted with it, gives way to the example's own.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const names = exampleNames();
const EX = { strip: names.indexOf('Strip to disc'), king: names.indexOf('In the Hall of the Mountain King') };
ok('the Strip to disc and the Mountain King examples are found', EX.strip >= 0 && EX.king >= 0, names.length);
const open = async () => {
  await go(`http://localhost:${PORT}/test.html?view=steps&lang=en&ns=sc${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!document.querySelector(".sv-scope")' });
};
// example ex loaded, then `after` run in the same task: the scope once the example is adopted
const loadThen = async (ex, after = '') => {
  await ev(`__cmwExample(${ex}); ${after} 1`);
  await adopted();
  await settled({ max: 30000, panes: false });
  return ev('__cmwSteps().scope');
};
const other = (s) => (s === 'in' ? 'all' : 'in');
const own = {};
for (const k of ['strip', 'king']) { await open(); own[k] = await loadThen(EX[k]); }
info.own = own;
ok('control: Strip to disc opens on Inside regions and the Mountain King on Everywhere', own.strip === 'in' && own.king === 'all', own);
for (const k of ['strip', 'king']) {
  const want = other(own[k]);
  await open();
  const hook = await loadThen(EX[k], `__cmwSteps({ scope: '${want}' });`);
  await open();
  const sw = await loadThen(EX[k], `document.querySelector('.sv-scope button[data-v="${want}"]').click();`);
  // (chosen and adopted on the page's own chain first, then the example loaded alone)
  await open();
  await ev(`__cmwSteps({ scope: '${want}' }); 1`);
  await adopted();
  await settled({ max: 30000, panes: false });
  const before = await loadThen(EX[k]);
  info[k] = { own: own[k], want, hook, sw, before };
  ok(`${k}: the scope chosen through the hook right after the load (${want}) is kept once the example is adopted`, hook === want, info[k]);
  ok(`${k}: the scope chosen on the Scope switch right after the load (${want}) is kept once the example is adopted`, sw === want, info[k]);
  ok(`${k}: a scope chosen before the load gives way to the example's own (${own[k]})`, before === own[k], info[k]);
}
return { pass: fails.length === 0, fails, info };
