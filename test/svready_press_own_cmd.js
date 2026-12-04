// What a press of › waits for where links are slow. Every link lands LINK_MS after it began (test/lib/late_links.js,
// installed before every page this suite opens, as KHR_parallel_shader_compile on a GPU machine). The default example
// opens in the steps view on plane z: its first glide (› to plane 1) is drawn by the inverse pass, Inside regions, so it
// draws none of the carried meshes' programs (GLR.carryNames, map mode 1, which the prestart starts for the glides that
// draw with them). Those are held (GLR.holdLinks with their names) from the page's start (?glhold, released for every
// other program once the chain is up), so they never land until the suite lets them.
// - slow path (?slowlinks): the warm-up at rest begins the first glide's inverse programs before any carried mesh's
//   program; › pressed while the carried meshes' programs are held glides to plane 1 within PRESS_MS; when its glide
//   began, none of its own (inverse) programs was linking, and its frames were the inverse pass's; the carried meshes'
//   programs were still not linked when it arrived;
// - slow path, ▶ then pressed on plane 1, the carried meshes' programs still held: the play waits (a play may draw the
//   carried meshes: later glides do), and once they are let go it starts;
// - slow path, nothing held: once every program has linked and the carried meshes' warm draw is made (the full count
//   ready), the count for a press from plane z (__cmwSteps().readyNext) is ready too, and › glides to plane 1 within
//   PRESS_MS;
// - slow path, a shape staged on a later plane (STAGED: its frames go through the regions' mask, and the pass may refuse
//   them past some place of the glide): › with the carried meshes' programs held waits for them (no glide within
//   HELD_MS), the wait starts them, and once they are let go › glides to plane 1;
// - fast path (?slowlinks=0), the control: › pressed while the carried meshes' programs are held waits for them (no glide
//   within HELD_MS), and glides to plane 1 once they are let go.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the exact shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// ms a link reads not complete; the bound on the press's glide reaching plane 1, and on each other wait; how long a
// wait that must not end is watched
const LINK_MS = 300, PRESS_MS = 90000, READY_MS = 60000, HELD_MS = 8000;
const loaded = 'typeof __cmwSteps === "function" && !!window.GLR && GLR.ok && __cmwSteps().on && GLR.carryNames(false).length > 0';
// the carried meshes' programs linked (none of them is started by asking)
const CARRY_LINKED = 'GLR.linked(GLR.carryNames(false), { mode: 1 })';
// in the page: each program that begins linking, in order (sampled every few ms; a link reads pending for LINK_MS), as
// 'inv' for an inverse program, 'carry' for a carried mesh's, else its name; the glide's start: when __cmwSteps().anim
// is first set, the programs then linking, and the carried meshes' state; and whether a play has started (played, with
// the carried meshes' state then: a play to the last plane may end between two reads of the page)
const WATCH = `(() => {
  const w = window.__poWatch = { seen: new Set(), order: [], start: null, played: null };
  const carry = new Set(GLR.carryNames(false));
  w.timer = setInterval(() => {
    for (const p of GLR.pending()) if (!w.seen.has(p.id)) {
      w.seen.add(p.id); const f = p.id.split('|');
      w.order.push(/^invS?$/.test(f[0]) ? 'inv' : carry.has(f[0]) && f[2] === 'm1' ? 'carry' : f[0]);
    }
    const s = __cmwSteps();
    if (s.anim && !w.start) w.start = { pending: GLR.pending().map((p) => p.id.split('|')[0]), carryLinked: ${CARRY_LINKED} };
    if (s.play && !w.played) w.played = { carryLinked: ${CARRY_LINKED} };
  }, 4);
  return 1;
})()`;
const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__lateLinkMs = ${LINK_MS};\n` + fs.readFileSync(path.join(DIR, '..', 'lib', 'late_links.js'), 'utf8') });
// a fresh page on the slow path (slow true) or the fast one, the carried meshes' programs held; -> whether the hook says
// the path is on
const open = async (slow) => {
  await view(1440, 900, false);
  await go(`${BASE}/test.html?ns=po${Date.now()}&lang=en&view=steps&glhold&slowlinks${slow ? '' : '=0'}`);
  await settled({ max: READY_MS, panes: false, until: loaded });
  await ev(`(GLR.holdLinks(true, GLR.carryNames(false)), ${WATCH})`);
  return ev('typeof __cmwSlowLinks === "function" ? __cmwSlowLinks().on : null');
};
// a fresh page on the slow path with state st (localStorage, as the app saves it), the carried meshes' programs held
const openState = async (st) => {
  const ns = `pos${Date.now()}`;
  await view(1440, 900, false);
  await go(`${BASE}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`${BASE}/test.html?ns=${ns}&lang=en&view=steps&glhold&slowlinks`);
  await settled({ max: READY_MS, panes: false, until: loaded });
  await ev(`(GLR.holdLinks(true, GLR.carryNames(false)), ${WATCH})`);
};
// the scenes with a shape staged on a later plane: the step's formula, and the disc's plane
const STAGED = [{ label: 'exp(sin z), a disc on plane 1', steps: [{ type: 'custom', params: { expr: 'exp(sin(z))', cut: 180 }, on: true }], stage: 1 },
  { label: 'z^2, a disc on plane 1', steps: [{ type: 'pown', params: { n: 2 }, on: true }], stage: 1 },
  { label: 'z^2 then z+1, a disc on plane 2', steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+1', cut: 180 }, on: true }], stage: 2 }];
const stagedState = (sc) => ({ v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
  shapes: [{ id: 'd0', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }, { id: 'd1', kind: 'disc', c: [0.3, 0.2], r: 0.5, ci: 1, visible: true, stage: sc.stage }], steps: sc.steps });
// › pressed once nothing but the carried meshes' programs links (or after READY_MS)
const press = async () => {
  await waitFor('(() => { const c = new Set(GLR.carryNames(false)); return GLR.pending().every((p) => c.has(p.id.split("|")[0])); })()', READY_MS);
  await ev('(__cmwSteps({ go: 1 }), 1)');
};
const atPlane1 = '(() => { const s = __cmwSteps(); return !s.moving && Math.abs(s.x - 1) < 1e-6; })()';
// a wait whose end is what a row checks (a wait that must not end, too): -> whether it ended (reading it marks the
// kit's fault for a wait that did not end as read)
const waitFor = async (until, max) => (await settled({ max, only: true, until })).ok === true;
try {
  // the slow path
  {
    const on = await open(true);
    ok('control: the slow path is on (?slowlinks)', on === true, on);
    await press();
    const t0 = Date.now(), arrived = await waitFor(atPlane1, PRESS_MS);
    const w = await ev(`(() => { const w = window.__poWatch, g = __cmwSteps().glide; return { order: w.order, start: w.start, glide: g ? { path: g.path, b: g.b } : null, carryLinked: ${CARRY_LINKED} }; })()`);
    info.slow = Object.assign({ ms: Date.now() - t0, arrived }, w);
    const inv = w.order.indexOf('inv'), carry = w.order.indexOf('carry');
    ok('slow path: the warm-up at rest begins the first glide\'s inverse programs before any carried mesh\'s program', inv >= 0 && (carry < 0 || inv < carry), w.order);
    ok(`slow path: › glides to plane 1 within ${PRESS_MS} ms while the carried meshes' programs are held`, arrived === true, info.slow);
    ok('slow path: when the glide began, none of its own (inverse) programs was linking', !!w.start && !w.start.pending.some((n) => /^invS?$/.test(n)), w.start);
    ok('slow path: the glide\'s frames were the inverse pass\'s', !!w.glide && w.glide.path === 'inverse' && w.glide.b === 1, w.glide);
    ok('slow path: the carried meshes\' programs were not linked when the glide began, nor when it arrived', !!w.start && w.start.carryLinked === false && w.carryLinked === false, { start: w.start, end: w.carryLinked });
    // ▶ on plane 1: the play waits for the carried meshes' programs, and starts once they land
    await ev('(__cmwSteps({ play: true }), 1)');
    await waitFor('!!window.__poWatch.played', HELD_MS);
    const held = await ev('(() => { const s = __cmwSteps(); return { played: window.__poWatch.played, moving: s.moving }; })()');
    info.playHeld = held;
    ok(`slow path: ▶ with the carried meshes' programs held waits (no play within ${HELD_MS} ms)`, held.played === null && held.moving === true, held);
    await ev('(GLR.holdLinks(false), 1)');
    await waitFor('!!window.__poWatch.played', READY_MS);
    const went = await ev('window.__poWatch.played');
    info.playWent = went;
    ok('slow path: once they are let go, the play starts, with them linked', !!went && went.carryLinked === true, went);
    await ev('(__cmwSteps({ play: false }), 1)');
  }
  // the slow path with nothing held: a press once all has linked and been warmed
  {
    await open(true);
    await ev('(GLR.holdLinks(false), 1)');
    const quiet = await waitFor(`GLR.pendingLinks === 0 && ${CARRY_LINKED} && __cmwSteps().ready.ready`, READY_MS);
    const at = await ev('(() => { const s = __cmwSteps(), p = (r) => Object.fromEntries(Object.entries(r.parts).map(([k, v]) => [k, [v.done, v.total]])); return { ready: s.ready.ready, next: s.readyNext.ready, nextParts: p(s.readyNext) }; })()');
    await ev('(__cmwSteps({ go: 1 }), 1)');
    const arrived = await waitFor(atPlane1, PRESS_MS);
    info.settled = Object.assign({ quiet, arrived }, at);
    ok('slow path, nothing held: once all has linked and the carried meshes are warmed, a press\'s own count is ready', quiet && at.next === true, info.settled);
    ok(`slow path, nothing held: then › glides to plane 1 within ${PRESS_MS} ms`, arrived === true, info.settled);
  }
  // the slow path, a shape staged on a later plane: the press waits for the carried meshes' programs, and starts them
  info.staged = {};
  for (const sc of STAGED) {
    await openState(stagedState(sc));
    await press();
    await waitFor(atPlane1, HELD_MS);
    const held = await ev(`(() => { const s = __cmwSteps(), c = new Set(GLR.carryNames(false)); return { x: s.x, anim: !!s.anim, moving: s.moving, started: GLR.pending().some((p) => { const f = p.id.split('|'); return c.has(f[0]) && f[2] === 'm1'; }), carryLinked: ${CARRY_LINKED}, glide: s.glide ? { path: s.glide.path, b: s.glide.b, reason: s.glide.reason || null } : null }; })()`);
    await ev('(GLR.holdLinks(false), 1)');
    const arrived = await waitFor(atPlane1, PRESS_MS);
    const k = info.staged[sc.label] = Object.assign({ arrived }, held);
    ok(`slow path, ${sc.label}: › with the carried meshes' programs held waits for them (no glide within ${HELD_MS} ms), and the wait starts them`, held.x === 0 && !held.anim && held.started === true, k);
    ok(`slow path, ${sc.label}: once they are let go, › glides to plane 1`, arrived === true, k);
  }
  // the fast path: the press waits for the carried meshes' programs
  {
    const on = await open(false);
    ok('control: the fast path is on (?slowlinks=0)', on === false, on);
    await press();
    await waitFor(atPlane1, HELD_MS);
    const held = await ev(`(() => { const s = __cmwSteps(); return { x: s.x, anim: !!s.anim, moving: s.moving, carryLinked: ${CARRY_LINKED} }; })()`);
    info.fastHeld = held;
    ok(`fast path (control): › with the carried meshes' programs held waits for them (no glide within ${HELD_MS} ms)`, held.x === 0 && !held.anim && held.moving === true, held);
    await ev('(GLR.holdLinks(false), 1)');
    const arrived = await waitFor(atPlane1, PRESS_MS);
    info.fastArrived = arrived;
    ok('fast path (control): once they are let go, › glides to plane 1', arrived === true, arrived);
  }
  const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
  ok('no console errors', exc.length === 0, exc.slice(0, 4));
} finally {
  await ev('window.__poWatch && clearInterval(window.__poWatch.timer), 1').catch(() => 0);
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
return { pass: fails.length === 0, fails, info };
