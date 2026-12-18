// The Play gate's 10 s message names the part the gate waits on (#3506), its motion's frames drawn ahead (`ahead`) included: while a
// glide from rest waits at the gate for its frames, every read where `ahead` is the only part of the gate's gauge not done
// (__cmwGateParts: svReady for the gate's motion M and glides G) has the message's part (__cmwGateMissing) naming `ahead`, and at any
// read the named part is the first of the gate's parts not done (or none when all are). The two are read in one evaluation, so they
// see the same moment. The render-ahead setup is steps_ahead's: the chain z⁻², Everywhere, on the plane, the fast speed,
// the cost at most which a motion plays live set to 0 (ahead: { ms: 0 }), the chain's first motion played once and its probe ended, so its cost is known.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const FRAME_MS = 14, WAIT_MS = 120000;
const STATE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, sv: { speed: 'fast' },
  shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }], steps: [{ type: 'pown', params: { n: -2 }, on: true }] };
const ns = `gahead${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(STATE))}); 1`);
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwGateParts === "function" && !!window.GLR' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await view(900, 600, false, false);
await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', ahead: { ms: 0, waitMs: ${WAIT_MS} } }), 1`);
const rest = async (i) => {
  await ev(`__cmwSteps({ go: ${i}, now: true }), 1`);
  await settled({ only: true, max: 60000, until: `!__cmwSteps().moving && __cmwSteps().x === ${i} && __cmwSteps().ready.ready` });
};
await rest(0);
// (the chain's first motion starts at once and measures its cost; the next glide from rest waits for its frames)
await ev(`__cmwSteps({ clock: 1000 / 60, go: 1 }), 1`);
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 1' });
const probed = await settled({ only: true, max: WAIT_MS, until: '(() => { const p = __cmwSteps().aheadProbe; return !!p && p.state !== "waiting" && p.state !== "drawing"; })()' });
info.probe = await ev('__cmwSteps().aheadProbe');
if (!probed.ok) throw new Error('the frames\' probe did not end: ' + JSON.stringify(info.probe));
await rest(0);
// the gate's parts and the part its message names, read together
const READ = `(() => { const p = __cmwGateParts(); if (!p) return null; const notDone = Object.keys(p).filter((k) => p[k].done < p[k].total);
  return { missing: __cmwGateMissing(), first: notDone[0] || null, notDone, ahead: p.ahead ? [p.ahead.done, p.ahead.total] : null }; })()`;
await ev(`__cmwSteps({ clock: ${FRAME_MS} }), __cmwSteps({ go: 1 }), 1`);
const reads = [];
const t0 = Date.now();
while (Date.now() - t0 < WAIT_MS) {
  const r = await ev(READ);
  if (!r) { if (reads.length || (await ev('!!__cmwSteps().anim'))) break; continue; }
  reads.push(r);
}
const aheadOnly = reads.filter((r) => r.notDone.length === 1 && r.notDone[0] === 'ahead');
const wrong = reads.filter((r) => r.missing !== r.first);
info.reads = reads.length; info.aheadOnly = aheadOnly.length; info.sample = reads.slice(0, 3).concat(reads.slice(-3)); info.wrong = wrong.slice(0, 5);
ok('the gate waited on its motion\'s frames drawn ahead, all else done, at some read', aheadOnly.length > 0, { reads: reads.length, sample: info.sample });
ok('while the gate waits on `ahead` alone, its message names `ahead`', aheadOnly.every((r) => r.missing === 'ahead'), aheadOnly.slice(0, 5));
ok('at every read the message names the first of the gate\'s parts not done (none when all are)', wrong.length === 0, wrong.slice(0, 5));
return { pass: fails.length === 0, fails, info };
