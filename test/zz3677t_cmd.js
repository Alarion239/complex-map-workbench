// Scratch (#3677): svCarryTies' n, w and tau on the frames x 1.0, 1.5 and 2.5 of the default page with ZZ_EXPR as step 1, Inside regions
const info = {};
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
for (const expr of JSON.parse(process.env.ZZ_EXPRS || '["tan(z)/z","exp(z)/z","sin(z)/(z+1)"]')) {
  await go(`http://localhost:${PORT}/test.html?ns=zz3677t${Date.now()}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(expr)} }, 0), 1`); await settled({ max: 60000 });
  await adopted();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), __cmwSteps({ T: 0 }), 1`);
  await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
  for (const x of [1, 1.5, 2.5]) {
    await ev('globalThis.__zzTies = null, 1'); await hold(+(x + 0.002).toFixed(4)); await hold(x); await sleep(400);
    info[`${expr} x ${x}`] = await ev('globalThis.__zzTies');
  }
}
return { pass: true, fails: [], info };
