// #3531 measurement (scratch): the first Douady–Hubbard press and NCTL controls, as steps_glide_warm's, with the M1 hook's
// first-seen draw keys per phase and a gpu.angle trace over each press.
const info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { gpuProbeSource, blockingSource, rendererSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'gpu_probe.js'));
const HOOK = fs.readFileSync('/tmp/claude-0/-home-user-complex-map-workbench/d92703f0-ce44-59cb-ada0-d82da398d45e/scratchpad/m1_hook.js', 'utf8');
const NCTL = +(process.env.M3531_CTL || 3), TRACE = process.env.M3531_TRACE !== '0';
const CATS = (process.env.M3531_CATS || 'gpu.angle,gpu,gpu.service,disabled-by-default-gpu.service,disabled-by-default-gpu.decoder,viz,skia.gpu').split(',');
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const WARM = process.env.M3531_WARM || '';
const MC = process.env.MESA_SHADER_CACHE_DIR || '';
// (the Mesa disk cache's files: a new one is a shader variant llvmpipe compiled; the cache is written as it compiles)
const mesaFiles = () => { if (!MC) return -1; let n = 0; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) walk(path.join(d, e.name)); else n++; } }; try { walk(MC); } catch (e) { return -1; } return n; };
const hook = await send('Page.addScriptToEvaluateOnNewDocument', { source: HOOK + (WARM ? `;window.__m1.warm = { hash: '${WARM}', n: 0 };` : '') });
// (a trace's events while tracing, and the end's promise)
let evs = [], doneTr = null;
listen((m) => {
  if (m.method === 'Tracing.dataCollected') evs.push(...m.params.value);
  else if (m.method === 'Tracing.tracingComplete' && doneTr) doneTr();
});
const traceOn = async () => { if (!TRACE) return; evs = []; await sendB('Tracing.start', { traceConfig: { includedCategories: CATS, recordMode: 'recordAsMuchAsPossible' }, transferMode: 'ReportEvents' }); };
const traceOff = async () => {
  if (!TRACE) return null;
  const p = new Promise((r) => { doneTr = r; });
  await sendB('Tracing.end');
  await Promise.race([p, sleep(20000)]);
  // (durations by name: complete events, and begin/end pairs per thread)
  const by = {}, open = {}, procs = {}, thr = {};
  for (const e of evs) {
    if (e.ph === 'M') { if (e.name === 'process_name') procs[e.pid] = e.args.name; if (e.name === 'thread_name') thr[e.pid + ':' + e.tid] = e.args.name; continue; }
    let d = null;
    if (e.ph === 'X') d = e.dur;
    else if (e.ph === 'B') { (open[e.pid + ':' + e.tid] = open[e.pid + ':' + e.tid] || []).push(e); continue; }
    else if (e.ph === 'E') { const b = (open[e.pid + ':' + e.tid] || []).pop(); if (b) { d = e.ts - b.ts; e.name = b.name; e.cat = b.cat; } }
    if (d == null) continue;
    const k = (procs[e.pid] || e.pid) + '/' + (thr[e.pid + ':' + e.tid] || e.tid) + ' ' + e.cat + ' ' + e.name;
    const x = by[k] = by[k] || { n: 0, ms: 0, max: 0 };
    x.n++; x.ms += d / 1000; x.max = Math.max(x.max, d / 1000);
  }
  const top = Object.entries(by).map(([k, v]) => [k, v.n, Math.round(v.ms), Math.round(v.max)]).sort((a, b) => b[2] - a[2]);
  const pipe = top.filter((x) => /ipeline|ompile|Shader|vkCreate|Link|link|Program/.test(x[0]));
  return { events: evs.length, top: top.slice(0, 30), pipe: pipe.slice(0, 30) };
};
try {
  const ns = `m3531${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'dh', params: { N: 64 } }] };
  await view(1200, 800, false, false);
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const r0 = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
  if (!r0.ok) throw new Error('hooks not up ' + JSON.stringify(r0));
  if (!(await ev('!!window.__m1'))) throw new Error('M1 hook not in the page');
  await wordsOff();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', bare: false, T: 0 }), 1`);
  await ev("__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'all' }), 1");
  const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === ${i} && ${UNHELD}` }); };
  const invProgs = () => ev("GLR.landProgs().filter((x) => /^invS?\\|/.test(x)).map((x) => x.split(' ')[0])");
  info.renderer = await ev(rendererSource);
  await ev(gpuProbeSource); await ev(blockingSource);
  const gpuNow = async () => Math.min(await ev('window.__gpuProbe()'), await ev('window.__gpuProbe()'));
  const press = async (tag) => {
    const p0 = await invProgs();
    const before = await gpuNow();
    const mf0 = mesaFiles();
    await ev(`window.__m1.phase = 'pre-${tag}', 1`);
    await traceOn();
    await ev(`window.__m1.phase = '${tag}', window.__m1.stackIn['${tag}'] = true, window.__blocking.start(), 1`);
    const t0 = Date.now();
    let h, blocked;
    try { h = await hold(0.5); } finally { blocked = await ev('window.__blocking.stop()'); }
    const ms = Date.now() - t0;
    const mf1 = mesaFiles();
    await ev(`window.__m1.phase = 'post-${tag}', 1`);
    const tr = await traceOff();
    const p1 = await invProgs();
    const after = await gpuNow();
    const g = await ev('(() => { const g = __cmwSteps().glide; return g && { u: g.u, path: g.path }; })()');
    const fresh = await ev(`window.__m1.report(['${tag}'])`);
    const draws = await ev(`window.__m1.draws['${tag}']`);
    await ev('window.__svScrubUp(), 1');
    const copies = blocked.filter((x) => x[0] === '2d.drawImage');
    return { ms, held: h.ok, glide: g, made: p1.filter((x) => !p0.includes(x)), wait: Math.max(0, ...copies.map((x) => x[1])), blocked: blocked.slice(0, 6),
      probes: [before, after], mesa: [mf0, mf1], draws, newKeys: fresh.length, fresh, trace: tr };
  };
  await ev("window.__m1.phase = 'rest0', 1");
  await rest(0);
  const r = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
  info.rested = r.ok;
  info.keysBefore = await ev('({ n: window.__m1.first.length, byPhase: window.__m1.first.reduce((a, e) => (a[e.phase] = (a[e.phase] || 0) + 1, a), {}), draws: window.__m1.draws })');
  info.warm = await ev('window.__m1.warm || null');
  info.press1 = await press('press1');
  info.ctl = [];
  for (let c = 1; c <= NCTL; c++) {
    await ev(`window.__m1.phase = 'rest${c}', 1`);
    await ev(`__cmwSet('srcView', { cx: ${c} / 90, cy: 0, s: 90 }), 1`);
    await rest(0);
    const rc = await settled({ max: 120000, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
    info.ctl.push(Object.assign(await press('ctl' + c), { rested: rc.ok }));
  }
  info.allKeys = await ev('window.__m1.first.map((e) => e.phase + ' + "' '" + ' + e.t + ' + "' '" + ' + e.k)');
} finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: hook.identifier }); }
return info;
