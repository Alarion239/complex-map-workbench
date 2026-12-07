// The app's background warm-up (WARM in the init part: the map modes, then the globes' static programs, then the
// Landscape's) starts no group while the steps view plays, and finishes once it rests (#3279). Where links are slow
// (?slowlinks, the links landing LINK_MS late as a GPU's parallel compile, test/lib/late_links.js), a group would link
// its programs among a play's frames, where a link takes far longer than at rest (#3085). z² then z + 0.5 with a disc,
// Everywhere on the Plane, looping; the play pressed as soon as the chain's planes exist, the page just loaded and its
// warm-up under way:
// - control: at the press the globes' group has not started (the play is pressed before it);
// - no program of the globes' group starts in the PLAY_MS the play runs (every frame's time and the programs started
//   are kept; the longest frame is info). PLAY_MS is a window to watch, not a wait: where the play does not hold the
//   warm-up, the group starts 7 to 8 s into it, about halfway;
// then the play paused and the thread at rest on plane z:
// - the warm-up finishes: its driver done, the globes' programs linked (the hold ends with the glide; it does not
//   starve the warm-up);
// - a second play starts no program of the globes' group.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const LINK_MS = 1500, PLAY_MS = 15000, PLAY2_MS = 6000;
// the globes' group less mark, which the 2D views' start-up links
const GLOBE = "GLR.GLOBE_PROGS.filter((n) => n !== 'mark').map((n) => n + '|static')";
await view(1200, 800, false, false);
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const late = await installLateLinks(send, LINK_MS);
// (in the page: every frame's time from the start, and each program the page has that it had not at the start, with when)
const REC = `(() => { const R = window.__rec = { f: [], p: [], t0: performance.now() }; const base = new Set(GLR.landProgs().map((x) => x.split(' ')[0]));
  let last = R.t0; const loop = (t) => { if (!R.on) return; R.f.push([Math.round(t - R.t0), +(t - last).toFixed(1)]); last = t; requestAnimationFrame(loop); };
  R.on = true; requestAnimationFrame(loop);
  R.iv = setInterval(() => { for (const x of GLR.landProgs()) { const id = x.split(' ')[0]; if (!base.has(id) && !R.p.some((q) => q[1] === id)) R.p.push([Math.round(performance.now() - R.t0), id]); } }, 100);
  return 1; })()`;
const STOP = `(() => { const R = window.__rec; R.on = false; clearInterval(R.iv); return { f: R.f, p: R.p }; })()`;
// (the frames' count, median and longest, and the frames over LONG_MS with when they ended)
const LONG_MS = 100;
const summary = (rec) => { const d = rec.f.map((x) => x[1]).filter((x) => x > 0).sort((a, b) => a - b); return { frames: d.length, p50: d[Math.floor(d.length / 2)], max: d[d.length - 1], long: rec.f.filter((x) => x[1] > LONG_MS) }; };
try {
  const ns = `warmplay${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }] };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps&slowlinks`);
  const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwWarm === "function" && !!window.GLR && !!GLR.GLOBE_PROGS' });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true, loop: true }), 1`);
  await settled({ max: 60000, until: '__cmwSteps().planes.length >= 3' });
  // ---- the play pressed with the warm-up under way
  const g0 = info['at the press'] = await ev(`(() => { const ids = new Set(GLR.landProgs().map((x) => x.split(' ')[0])); const w = __cmwWarm(); return { phase: w.phase, globe: ${GLOBE}.filter((id) => ids.has(id)) }; })()`);
  ok('at the press, the globes\' group has not started (control: the play is pressed before it)', g0.globe.length === 0 && g0.phase !== 'done', g0);
  await ev(REC);
  await ev('__cmwSteps({ play: true }); 1');
  await sleep(PLAY_MS);
  const rec = await ev(STOP);
  const globeIds = await ev(GLOBE);
  const k1 = info['the play'] = Object.assign(summary(rec), { started: rec.p, globe: rec.p.filter(([, id]) => globeIds.includes(id)) });
  ok('the play drew its frames (control)', k1.frames > 50, k1);
  ok('no program of the globes\' group starts while the play runs', k1.globe.length === 0, k1);
  // ---- at rest: the warm-up finishes, and a second play starts none of the globes' programs
  // (paused, the thread may be parked between two planes, which reads as moving: it is put on plane z)
  await ev('__cmwSteps({ play: false }); __cmwSteps({ go: 0, now: true }); 1');
  const r = await settled({ max: 90000, until: `!__cmwSteps().moving && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwWarm().phase === 'done'` });
  const g2 = info['at rest'] = await ev(`(() => { const st = new Map(GLR.landProgs().map((x) => x.split(' '))); const w = __cmwWarm(); return { phase: w.phase, done: w.done, total: w.total, globe: ${GLOBE}.map((id) => [id, st.get(id) || null]) }; })()`);
  ok('at rest after the play, the warm-up finishes: done, the globes\' programs linked', r.ok && g2.phase === 'done' && g2.globe.every(([, s]) => s === 'ready'), g2);
  await ev(REC);
  await ev('__cmwSteps({ play: true }); 1');
  await sleep(PLAY2_MS);
  const rec2 = await ev(STOP);
  await ev('__cmwSteps({ play: false }); 1');
  const k2 = info['the second play'] = Object.assign(summary(rec2), { started: rec2.p });
  ok('the second play draws its frames (control)', k2.frames > 20, k2);
  ok('the second play starts no program of the globes\' group', !k2.started.some(([, id]) => globeIds.includes(id)), k2);
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier });
}
return { pass: fails.length === 0, fails, info };
