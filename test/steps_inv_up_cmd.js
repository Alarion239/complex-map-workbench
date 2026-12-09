// Where links are slow (GLR.slowLinks, as Direct3D's FXC: ?slowlinks), the half-resolution upsample (invUp, a static program) is
// linked at rest with the first glide's inverse programs, not by the glide's first frame (#3085: the steps view's half-resolution
// colour layer, GLR.layerDraw, links it there, and a link made while a glide plays takes far longer than one made alone).
// z^2 on the Plane, Everywhere, the colour plane first, on a page whose links land LINK_MS late (test/lib/late_links.js, as a GPU's
// parallel compile). At rest on plane z until its glides' jobs are done and the app's background warm-up is done too (WARM in
// the init part: the map modes, then the globes', then the Landscape's static programs, each group once nothing compiles and
// input has been quiet; a rest read before the globes' group started counts its programs as the glide's, #3258),
// - links are slow (control: the page's ?slowlinks) and the glide's inverse programs have linked (control: invUp's link is the
//   one that is missing, not a page whose links never landed);
// - the background warm-up is done (control: its programs are linked before the rest, not counted as the glide's);
// - invUp has linked (GLR.landProgs: 'invUp|static ready');
// then the glide to plane w1 forced at half resolution (__cmwSteps({ half: true }), the real clock), until it has landed and its
// links are done,
// - the glide composited its half-resolution colour layer (GLR.layerDraw's svHalf, the draw that uses invUp: control);
// - no program linked from the rest to the landing (the programs GLR.landProgs lists, invUp included).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const LINK_MS = 1500;
const progs = () => ev('GLR.landProgs().map((x) => x.split(" "))');
await view(1200, 800, false, false);
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const late = await installLateLinks(send, LINK_MS);
try {
  const ns = `invup${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'pown', params: { n: 2 } }] };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps&slowlinks`);
  const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
  await wordsOff();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', bare: false, T: 0, go: 0, now: true }), 1`);
  const jobsDone = '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
  await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === 0 && ${UNHELD}` });
  const r = await settled({ max: 120000, until: `${jobsDone} && __cmwWarm().phase === 'done'` });
  const p0 = await progs(), w0 = await ev('__cmwWarm()');
  const k0 = info['at rest'] = { settled: r.ok, slow: await ev('GLR.slowLinks()'), inv: p0.filter((x) => /^invS?\|/.test(x[0])).length, invUp: p0.filter((x) => x[0] === 'invUp|static'), warm: { phase: w0.phase, done: w0.done, total: w0.total, pending: w0.pending } };
  ok('at rest on plane z, the first glide\'s jobs are done (control: links are slow)', r.ok && k0.slow === true, k0);
  ok('at rest, the app\'s background warm-up is done (control: its programs are not the glide\'s)', k0.warm.phase === 'done' && k0.warm.done === k0.warm.total && k0.warm.pending === 0, k0);
  ok('at rest, the glide\'s inverse programs have linked (control: invUp\'s link is the one that is missing)', k0.inv > 0, k0);
  ok('at rest, invUp has linked', k0.invUp.length === 1 && k0.invUp[0][1] === 'ready', k0);
  // ---- the glide to plane w1, forced at half resolution; the steps view's half-resolution colour layer composited by
  // GLR.layerDraw (slot svHalf, at k 2), the draw that uses invUp, counted
  await ev('(() => { const l = GLR.layerDraw; window.__halfLayer = 0; GLR.layerDraw = function (slot, under, k) { if (slot === "svHalf" && k === 2) window.__halfLayer++; return l.apply(this, arguments); }; return 1; })()');
  await ev('__cmwSteps({ half: true }); 1');
  await ev('__cmwSteps({ go: 1 }); 1');
  const s = await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 1 && GLR.pendingLinks === 0' });
  const n = await ev('window.__halfLayer'), p1 = await progs();
  const k1 = info['the glide'] = { settled: s.ok, halfLayer: n, made: p1.filter((x) => !p0.some((y) => y[0] === x[0])).map((x) => x.join(' ')) };
  ok('the glide landed on plane w1 (control)', s.ok, k1);
  ok('the glide composited its half-resolution colour layer (control: the draw that uses invUp)', n > 0, k1);
  ok('no program linked from the rest to the landing', k1.made.length === 0, k1);
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier });
}
return { pass: fails.length === 0, fails, info };
