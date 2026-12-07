// The preimage grids' boxes of a glide's twentieths (svPreMemo) are the ones their inputs give now, whenever the idle job
// made them. Γ alone, Everywhere, the colour plane at plane 1, the view about -0.5 at scale 90 (the glide ratchet's gamma
// scene, tools/glide_perf.js): the job makes the boxes of the glide into plane 1 as the page opens, some before plane 1's
// pole tracks are whole, and the tracks' poles are points a box is made about (svPreLpSing). Once the job has ended with
// no work left (__cmwSvIdle().left), each twentieth's boxes as made for the view on the screen equal those made from the
// tracks, the whole plane's mesh and the windows as they are now (__cmwSvPreBoxes); again after every box and grid is
// dropped and made afresh (__cmwSteps({ preDrop: 'all' }), control: made after the tracks). A command file for a CDP
// daemon (test/cdp_kit README); in the steps view (ci/suite_views.js). Prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const Q = 20;   // the glide's twentieths: q = 0 … Q (SV_RING_Q)
const IDLE = '(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()';
await view(1200, 800, false, false);
await loadView('steps', `pbox${Date.now()}`, { steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwSvPreBoxes === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)");
await settled({ max: 90000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
// (every twentieth's boxes as made against those made now: the twentieths that differ)
const compare = async (tag) => {
  const done = await settled({ only: true, max: 600000, until: IDLE });
  ok(`${tag}: the idle job ends with no work left (control)`, done.ok, done);
  const tracks = await ev('__cmwSvKey(1, 0.5, false).tracks');
  ok(`${tag}: plane 1's pole tracks are whole (control)`, !!tracks && tracks.k >= tracks.of, tracks);
  const off = [];
  let made = 0;
  for (let q = 0; q <= Q; q++) {
    const r = await ev(`__cmwSvPreBoxes(${q})`);
    if (r.made) made++;
    if (!r.made || JSON.stringify(r.made) !== JSON.stringify(r.now)) off.push({ q, made: r.made && r.made.length, now: r.now.length });
  }
  info[tag] = { made, off };
  ok(`${tag}: every twentieth's boxes are made (control)`, made === Q + 1, { made });
  ok(`${tag}: each twentieth's boxes are those its inputs give now`, off.length === 0, off);
};
await compare('as the page opened');
await ev("(__cmwSteps({ preDrop: 'all' }), 1)");
await compare('made afresh');
return { pass: fails.length === 0, fails, info };
