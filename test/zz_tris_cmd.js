// Local probe (not for merging), #3169: the whole plane's carried mesh's triangles whose image reaches the pane's top
// two rows at ζ x4, x 0.9 (and 0.5, 0.95), with the fix-up in: how many, which the fix-up flags, and those with a
// corner far off the view (window.__cmwFixTris, this branch's probe hook)
const fails = [], info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
await openSteps(PORT, [{ type: 'zeta', params: {}, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 240 } });
await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const QUIET = `GLR.pendingLinks === 0 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed() && ${SM_IDLE}`;
for (const x of [0.9, 0.5, 0.95]) {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: 180000, until: QUIET });
  info['x' + x] = await ev('window.__cmwFixTris(2, 4096, 30)');
}
return { pass: false, fails, info };
