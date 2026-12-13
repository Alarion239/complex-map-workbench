// #3531 survey (scratch): per scene (tools/glide_perf.js's runs), the draw keys first seen in the first glide (plane 0 -> 1,
// run to its end) that the load and the rest had not drawn, each with its caller (colorPass or another)
const HOOK = fs.readFileSync('/tmp/claude-0/-home-user-complex-map-workbench/d92703f0-ce44-59cb-ada0-d82da398d45e/scratchpad/m1_hook.js', 'utf8');
const GP = process.mainModule.require(path.join(DIR, '..', '..', 'tools', 'glide_perf.js'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SCENES = (process.env.S3531_RUNS || 'dh,pull,def,defin,gamma,rat,zeta').split(',');
const hook = await send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
const out = {};
try {

  for (const run of SCENES) {
    const r = out[run] = {};
    try {
      const [, surf, scope] = GP.RUNS[run];
      const ns = `s3531${run}${Date.now()}`;
      await go(`http://localhost:${PORT}/gl-helpers.html`);
      await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(GP.stateOf(run)))}); 1`);
      await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
      const r0 = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
      if (!r0.ok) { r.err = 'hooks'; continue; }
      await ev(`window.__m1.phase = 'rest', __cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true }), 1`);
      const rr = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSvX() === 0' });
      r.rested = rr.ok;
      await sleep(3000);   // (the idle warm-ups: SV_WARM_IDLE_MS after the last input)
      await settled({ max: 60000, until: 'GLR.pendingLinks === 0' });
      r.keysAtRest = await ev('window.__m1.first.length');
      await ev("window.__m1.phase = 'glide', window.__m1.stackIn.glide = true, __cmwSteps({ go: 1 }), 1");
      const g = await settled({ max: 120000, only: true, until: '!__cmwSteps().moving && __cmwSvX() === 1' });
      r.arrived = g.ok;
      r.draws = await ev('window.__m1.draws.glide');
      r.fresh = (await ev("window.__m1.report(['glide'])")).filter((e) => /^draw/.test(e.k)).map((e) => ({
        k: e.k.slice(5).replace(/\|va\[.*$/, ''), t: e.t, by: (/at (colorPass|drawColorPlot|[A-Za-z_$][\w$]*) \(/.exec((e.stack || '').split(' < ').slice(2).join(' < ')) || [0, '?'])[1],
        stack: (e.stack || '').split(' < ').slice(2, 6).map((x) => x.replace(/ \(.*$/, '')).join(' < ') }));
    } catch (e) { r.err = String(e).slice(0, 300); }
  }
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: hook.identifier }); }
return out;
