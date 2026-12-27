// A chain's cache goes with the chain (#1157): everything the chains own (programs, inverse programs, cached
// evaluations, the prestart lists and the version records of GLR.chainStats) belongs to the current chain alone after
// - an example is opened on the scene, and
// - an edit follows an Undo (the undone chain can no longer be redone);
// and Undo / Redo cycles keep the chains' state within the caps.
// A command file for a CDP daemon:  <runner> test/chain_discard_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const ns = 'cd' + Date.now();
const STATS = 'GLR.chainStats()';
const press = (id) => ev(`(document.getElementById("${id}").click(), 1)`);
// (the chain prepared and the thread at rest: the kit's one wait for a prepared chain, which names what is not done when
// it runs out)
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
info.warm = [];   // (each wait for the warm-up queue: its ms and the jobs queued when it began)
const calm = () => kit.prepared('!__cmwSteps().moving', 90000, { only: true });

await view(1440, 900, false);
await load(ns, {});
await ev('(__cmwExample(1), 1)');
const o = await ev('location.origin');
await nav(`${o}/test.html?ns=${ns}&view=steps`);
await settled({ max: 60000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
await calm();

// the chains an example leaves behind are freed
const a = await ev(STATS);
ok('the first scene: its chain owns programs', a.programs > 0 && a.keys.length >= 1, a);
await ev(`(__cmwExample(${exampleNames().indexOf('Joukowski airfoil')}), 1)`);
await calm();
const b = await ev(`({ s: ${STATS}, key: GLR.chainKey })`);
info.afterExample = b;
ok('after an example: only the current chain owns anything', b.s.keys.length === 1 && b.s.keys[0] === b.key && b.s.hist === 0 && b.s.wanted === 1, b);

// an edit after an Undo frees the undone chain
await ev(`(__cmwAddStep('custom', { expr: 'z+1', cut: 180 }), 1)`);
await calm();
const kB = await ev('GLR.chainKey');
await press('undoBtn');
await calm();
const mid = await ev(`({ s: ${STATS}, key: GLR.chainKey })`);
ok('after Undo: the undone chain is kept for Redo', mid.s.keys.includes(kB) && mid.key !== kB, { mid, kB });
await ev(`(__cmwAddStep('exp', {}), 1)`);
await calm();
const c = await ev(`({ s: ${STATS}, key: GLR.chainKey })`);
info.afterEdit = c;
ok('an edit after Undo: the undone chain is freed', !c.s.keys.includes(kB), { c, kB });

// Undo / Redo cycles do not grow what the chains own. The base is read after one cycle: the edit changed the scope (its
// chain adopted on Everywhere from Inside regions, a change its history entry keeps), so an undo shows Inside regions
// and a redo Everywhere, and in Inside regions the last plane's glides draw with the carried meshes, whose programs the
// warm-up links once for the chain. Each count is read at rest with
// the shown chain's warm-ups done (invWarm; the reversion table not building or waiting): a wait that runs out fails
// its own row, so a warm-up that never ends cannot pass for a count that does not grow. The chain programs, the
// inverse programs and the cached evaluations are each held to the base
const waits = [];
const rested = async () => {
  await calm();
  const w = await kit.warmed('(() => { const k = __cmwGlideRev(); return !k.busy && !k.warm && !k.awaiting; })()', 90000,
    { only: true, what: 'Undo / Redo: at rest', record: false, log: info.warm });
  waits.push(w.ok);
  if (!w.ok) info.why = w.why;
};
const cycle = async () => { await press('undoBtn'); await rested(); await press('redoBtn'); await rested(); };
await cycle();
const base = await ev(STATS);
for (let i = 0; i < 4; i++) await cycle();
const after = await ev(STATS);
info.cycles = { base, after };
ok('Undo / Redo cycles: every count is read at rest, each wait for the warm-ups within its bound', waits.length === 10 && waits.every(Boolean), { waits, why: info.why });
ok('Undo / Redo cycles keep the programs, inverse programs, cached evaluations, versions and prestart lists within the caps', after.programs <= base.programs && after.inverse <= base.inverse && after.cache <= base.cache && after.hist <= 3 && after.wanted <= 5 && after.keys.length <= 5, { base, after });

const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
