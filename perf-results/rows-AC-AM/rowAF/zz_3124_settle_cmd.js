// #3124 Mac row: go -> first picture and go -> settled (the fix-up in), Γ at rest on plane 1, 8 reps
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
await view(1440, 900, false, false);
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const reps = [];
for (let rep = 0; rep < 8; rep++) {
  await openSteps(PORT, [{ type: 'gamma', params: {}, on: true }], { shapes: [] });
  await ev("__cmwSet('dc', 'modulus'); __cmwSet('sectors', 12); __cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', T: 0, bare: true }); 1");
  await settled({ max: 120000, until: RDY });
  await ev('(() => { globalThis.__zzF = 0; const g = globalThis.__zzG = performance.now(); __cmwSteps({ go: 1, now: true }); const loop = () => { const s = __cmwSteps(); if (Math.abs(s.x - 1) < 1e-9 && !s.moving && GLR.pendingLinks === 0) requestAnimationFrame(() => { globalThis.__zzF = performance.now() - g; }); else requestAnimationFrame(loop); }; requestAnimationFrame(loop); return 1; })()');
  await settled({ max: 120000, until: RDY });
  reps.push(await ev('({ first: Math.round(globalThis.__zzF), done: Math.round(performance.now() - globalThis.__zzG) })'));
}
const med = (k) => { const a = reps.map((r) => r[k]).sort((x, y) => x - y); return (a[3] + a[4]) / 2; };
return { pass: true, fails: [], info: { first: med('first'), done: med('done'), reps } };
