// A glide's frames draw a region's outline from polylines refined for the glide's own maps (svGlideOutline): on [Cayley
// (z − i)/(z + i), Γ] with a disc on z (c 0.3 + 0.2i, r 0.6), Inside regions, the frames of the glide from w₁ to w₂
// (the thread parked on w₁, whose rest lines the glide starts from) held near w₂ (x 1.975, and 1.999999, where the rest
// lines' polygon showed) and off its twentieths (x 1.325) stray at most STRAY_PX device px from the image
// (__cmwRept({ outlineM })), at ×¼ and ×1, on the desk and the phone; so do the Airfoil example's last glide's frames
// off its twentieths (u 0.325 and 0.975). The glide's polylines only add splits to the rest lines: with the glide's
// budget held so low that they end capped, every twentieth's frame strays no more than the same frame drawn with the
// rest lines. A glide waiting at the gate draws the glide polylines made while it waits. A wait cancelled by another
// control leaves no choice to the next glide. Chosen once a glide: a glide that starts before its polylines are made
// draws the rest lines throughout (no frame of it is drawn by glide polylines), and the next one, once they are made,
// draws them. After a lost and restored context, the polylines kept from before it are forgotten and made again; and
// those that wait for rest lines refined to the same polylines after the idle job ended are made. With more outlined
// shapes than it keeps, it makes the plane's first SV_GLIDE_LINES_MAX and ends. Info: the glide polylines' points
// against the rest lines', their buffers' bytes and their splits' tallies.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const os = process.mainModule.require('os');
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
// (device px: a piece's chord this far from the curve it stands for is a visible straight side)
const STRAY_PX = 1;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
// (the glide polylines of the plane at rest all made: the idle job has none left)
const MADE = '!__cmwGlideLines().job && !__cmwGlideLines().left';
// (a wait for the glide polylines made, `until` (MADE and what else): a timeout is a failed row whose detail is what the page read
// then, as the job's state is the cause: running or not, what it has left, the idle job's and the links', and the machine's load)
const waitMade = async (what, until, max = 120000) => {
  const t0 = Date.now(), r = await settled({ max, until });
  if (r.ok) return r;
  const g = await ev('__cmwGlideLines()'), idle = await ev('__cmwSvIdle()');
  const state = await ev('({ x: __cmwSteps().x, anim: !!__cmwSteps().anim, moving: !!__cmwSteps().moving, ready: __cmwSteps().ready.ready, links: GLR.pendingLinks })');
  ok(`${what}: the glide polylines were made within ${max / 1000} s`, false, { ms: Date.now() - t0, job: g.job, left: g.left, kept: g.kept.length, made: g.made, idle, state, load: os.loadavg().map((v) => +v.toFixed(1)) });
  return r;
};
const CAYLEY_GAMMA = (s) => ({
  shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.6 }],
  steps: [{ type: 'custom', params: { expr: '\\frac{z-i}{z+i}', cut: 180 }, on: true }, { type: 'gamma', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s },
});
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
const worst = (rows) => Math.max(0, ...rows.map((r) => (typeof r.atMOn === 'number' ? r.atMOn : Infinity)));
// (the scene loaded, Inside regions, parked on plane `at`, its lines refined, the frame drawn and its glide polylines
// made)
const open = async (st, at) => {
  await loadView('steps', 'glines' + Date.now(), st);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
  await ev(`__cmwSteps({ go: ${at}, now: true }), 1`);
  await settled({ max: 120000, until: `__cmwSteps().x === ${at} && !__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  await waitMade('open', MADE, 120000);
};
// (the worst stray of the frame held at x)
const held = async (x) => {
  await ev(`__cmwRept({ outlineM: true }), __cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
  return +worst(await ev('__cmwRept({ outlineM: true })')).toFixed(3);
};
const back = async (at) => { await ev(`__cmwSteps({ x: ${at} }), 1`); await waitMade('back', `${DRAWN} && ${MADE}`, 60000); };
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  for (const [zoom, s] of [['×¼', 22.5], ['×1', 90]]) {
    await open(CAYLEY_GAMMA(s), 1);
    const kept = (await ev('__cmwGlideLines()')).kept.map((e) => ({ pts: e.pts, base: e.base, bytes: e.bytes, bend: e.bend }));
    const rows = {};
    for (const x of [1.325, 1.975, 1.999999]) rows[x] = await held(x);
    await back(1);
    info[`${d.name} ${zoom}`] = { rows, kept };
    // (at ×¼ the rest lines stray past it near w₂, so the glide's polylines are kept with splits of their own; at ×1
    // they need none)
    ok(`[Cayley, Γ], ${d.name}, ${zoom}: the glide w₁ → w₂ held at x 1.325, 1.975 and 1.999999 strays at most ${STRAY_PX} px`,
      (zoom !== '×¼' || kept.some((e) => e.bytes > 0)) && Object.values(rows).every((w) => w <= STRAY_PX), { rows, kept });
  }
}
await view(1200, 800, false, false);
// (the Airfoil example's last glide, from its last plane back: u 0.975 and 0.325, off its twentieths)
await loadView('steps', 'glines' + Date.now(), { shapes: [], steps: [{ type: 'exp', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 52 } });
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev('__cmwExample(8), 1');
await settled({ max: 60000, until: DRAWN });
await ev('__cmwSteps({ go: 99, now: true }), 1');
await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
await waitMade('Airfoil last glide', MADE, 120000);
const L = await ev('__cmwSteps().x'), ex8 = {};
for (const u of [0.975, 0.325]) ex8[u] = await held(L - 1 + u);
await back(L);
info['Airfoil, square root, Cayley, the last glide'] = { L, ex8, kept: (await ev('__cmwGlideLines()')).kept.map((e) => ({ pts: e.pts, base: e.base, bytes: e.bytes })) };
ok(`the Airfoil example's last glide held at u 0.975 and 0.325: it strays at most ${STRAY_PX} px`,
  Object.values(ex8).every((w) => w <= STRAY_PX), ex8);
// (the glide's polylines capped, its budget a few splits less than their whole refinement took: at each twentieth of
// the glide w₁ → w₂ from w₁, no worse than the rest lines)
await open(CAYLEY_GAMMA(22.5), 1);
const whole = Math.max(...(await ev('__cmwGlideLines()')).kept.filter((e) => e.bend && e.bend.added > 0).map((e) => e.bend.curve));
await ev(`__cmwGlideLines({ budget: ${whole - 5000}, drop: true }), 1`);
await waitMade('capped budget', MADE, 120000);
const capped = (await ev('__cmwGlideLines()')).kept.filter((e) => e.bend);
const glide = [], restLines = [];
for (let q = 1; q < 20; q++) glide.push(await held(1 + q / 20));
await ev('__cmwGlideLines({ off: true }), 1');
for (let q = 1; q < 20; q++) restLines.push(await held(1 + q / 20));
await ev('__cmwGlideLines({ off: false, budget: null, drop: true }), 1');
await back(1);
info['capped glide polylines against the rest lines, x 1.05 ... 1.95'] = { whole, glide, restLines, capped: capped.map((e) => e.bend) };
ok(`the glide's polylines capped at a budget of ${whole - 5000}: at each twentieth no worse than the rest lines`,
  capped.length > 0 && capped.some((e) => e.bend.capped > 0) && glide.every((w, i) => w <= restLines[i] + 1e-3), { glide, restLines, capped });
// (chosen once a glide: a glide w₁ → w₂ that starts with them not made draws none of them, the next one back does; the
// idle job held while the first one waits to start and glides)
await open(CAYLEY_GAMMA(22.5), 1);
await ev('__cmwGlideLines({ drop: true, hold: true }), 1');
const d0 = (await ev('__cmwGlideLines()')).drawn;
await ev('__cmwSteps({ go: 2 }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 2 && !__cmwSteps().anim && ${DRAWN}` });
const first = (await ev('__cmwGlideLines()')).drawn - d0;
await ev('__cmwGlideLines({ hold: false }), 1');
await waitMade('polylines made after the hold', `${REFINED} && ${MADE}`, 120000);
const d1 = (await ev('__cmwGlideLines()')).drawn;
await ev('__cmwSteps({ go: 1 }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 1 && !__cmwSteps().anim && ${DRAWN}` });
const second = (await ev('__cmwGlideLines()')).drawn - d1;
info['glide frames drawn by glide polylines: one started before they were made, the next'] = { first, second };
ok('a glide that starts before its polylines are made draws the rest lines throughout; the next glide draws them',
  first === 0 && second > 0, { first, second });
// (a glide waiting at the gate: the glide polylines made while it waits, the idle job held from the drop until the
// gate waits, are the ones its frames choose: it draws them)
await open(CAYLEY_GAMMA(22.5), 1);
await ev("__cmwGlideLines({ drop: true, hold: true }), __cmwSteps({ holdJobs: true }), 1");
const dg = (await ev('__cmwGlideLines()')).drawn;
await ev('__cmwSteps({ go: 2 }), 1');
await settled({ max: 30000, until: '__cmwSteps().gating' });
await ev('__cmwGlideLines({ hold: false }), __cmwSvIdle({ watch: true }), 1');
await settled({ max: 30000, until: '!__cmwSvIdle().busy' });
const atGate = await ev('({ kept: __cmwGlideLines().kept.length, gating: __cmwSteps().gating })');
await ev('__cmwSteps({ holdJobs: false }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 2 && !__cmwSteps().anim && ${DRAWN}` });
const gated = { atGate, drawn: (await ev('__cmwGlideLines()')).drawn - dg };
info['a glide waiting at the gate: glide polylines kept while it waits, frames drawn by them'] = gated;
ok('a glide waiting at the gate: the glide polylines made while it waits are drawn by its frames',
  atGate.gating && atGate.kept > 0 && gated.drawn > 0, gated);
// (a wait cancelled by another control: on z⁻² with a disc about 0, Everywhere, its frames drawn ahead (the
// chain's cost known from a first glide), ▶ waits on plane 0 with its frames drawn ahead before the glide polylines
// are made, so they choose none (▶'s choices, read while it waits, are there and all none); the polylines are made
// while it waits (the gate held by its redraw part); → for the same glide cancels ▶'s wait, and its glide, its frames
// drawn ahead again, chooses them, not the cancelled choice)
await loadView('steps', 'glines' + Date.now(), { shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5 }],
  steps: [{ type: 'pown', params: { n: -2 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 } });
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', ahead: { ms: 0, waitMs: 60000 } }), 1");
await ev('__cmwSteps({ go: 1 }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 1 && !__cmwSteps().moving && ${DRAWN}` });
await ev('__cmwSteps({ go: 0, now: true }), 1');
const AT0 = `__cmwSteps().x === 0 && !__cmwSteps().moving && ${REFINED} && ${DRAWN} && ${MADE}`;
await waitMade('plane 0', AT0, 120000);
await settled({ max: 60000, until: '!!__cmwSteps().aheadProbe && __cmwSteps().aheadProbe.state === "done"' });
await ev("__cmwGlideLines({ drop: true, hold: true }), __cmwSteps({ play: true }), 1");
await settled({ max: 30000, until: '__cmwSteps().gating && !!__cmwSteps().ahead && __cmwSteps().ahead.n > 0' });
await ev("__cmwSteps({ holdJobs: ['redraw'] }), 1");
const played = await ev(`({ gating: __cmwSteps().gating, x: __cmwSteps().x, kept: __cmwGlideLines().kept.length,
  picks: __cmwGlideLines().picks.map((p) => p.glide) })`);
await ev('__cmwGlideLines({ hold: false }), 1');
await waitMade('kept polylines', `__cmwGlideLines().kept.length > 0 && ${MADE}`, 60000);
const madeAt = await ev('__cmwGlideLines().kept.map((e) => e.bytes)');
// (the glide's clock held still while its choice is read, then let go)
await ev("__cmwSteps({ clock: 1e-6 }), __cmwSteps({ go: 1 }), __cmwSteps({ holdJobs: false }), 1");
await settled({ max: 60000, until: '!!__cmwSteps().anim' });
const picks = await ev('__cmwGlideLines().picks.map((p) => p.glide)');
await ev('__cmwSteps({ clock: 0 }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 1 && !__cmwSteps().moving && ${DRAWN}` });
const switched = { played, madeAt, picks };
info['a wait cancelled by another control: ▶ waiting, then → for the same glide'] = switched;
ok('a wait cancelled by another control: the next glide chooses the polylines made meanwhile, not the cancelled choice',
  played.gating && played.x === 0 && played.kept === 0 && played.picks.length > 0 && played.picks.every((g) => !g)
    && madeAt.length > 0 && picks.length > 0 && picks.every(Boolean),
  switched);
// (a lost and restored context: the polylines kept from before it are forgotten, those kept after it have their buffers
// in the restored context, and a glide draws them)
await open(CAYLEY_GAMMA(22.5), 1);
await ev('(window.__glLose = GLR.gl.getExtension("WEBGL_lose_context"), __glLose.loseContext(), 1)');
await settled({ max: 10000, only: true, until: '!GLR.ok' });
await ev('(__glLose.restoreContext(), 1)');
await settled({ max: 120000, until: `GLR.ok && ${DRAWN}` });
const dead = (await ev('__cmwGlideLines()')).kept.filter((e) => e.live === false).length;
await waitMade('after the context restore', `${REFINED} && ${MADE}`, 120000);
const after = (await ev('__cmwGlideLines()')).kept;
const d2 = (await ev('__cmwGlideLines()')).drawn;
await ev('__cmwSteps({ go: 2 }), 1');
await settled({ max: 60000, until: `__cmwSteps().x === 2 && !__cmwSteps().anim && ${DRAWN}` });
const restored = (await ev('__cmwGlideLines()')).drawn - d2;
info['a lost and restored context'] = { dead, kept: after.length, live: after.filter((e) => e.live).length, restored };
ok('a lost and restored context: no buffer of the lost one is kept, the glide polylines are made again and drawn',
  dead === 0 && after.some((e) => e.live) && after.every((e) => e.live !== false) && restored > 0,
  { dead, after, restored });
// (a missed wake-up: the rest lines refined again, to the same polylines (which asks for no frame), after the idle
// job ended with the glide polylines dropped and waiting for them; the line job's end starts the idle job again)
await open(CAYLEY_GAMMA(22.5), 1);
await ev('__cmwGlideLines({ drop: true, stale: true }), 1');
await settled({ max: 60000, until: REFINED });
await waitMade('with more shapes than kept', `${MADE} && __cmwGlideLines().kept.length > 0`, 30000);
const woke = await ev('(() => { const g = __cmwGlideLines(); return { kept: g.kept.length, job: g.job, left: g.left }; })()');
info['the rest lines refined to the same polylines after the idle job ended'] = woke;
ok('the rest lines refined again to the same polylines after the idle job ended: the glide polylines are made',
  woke.kept > 0 && !woke.job && !woke.left, woke);
// (more outlined shapes than the polylines kept: 14 discs want 28 glide polylines at rest, more than
// SV_GLIDE_LINES_MAX; the plane's first SV_GLIDE_LINES_MAX are made and kept, the idle job ends with none left, and
// makes no more when started again; the glide budget held at 1, so each is made at once, its curves left as the rest
// lines)
const DISCS = Array.from({ length: 14 }, (_, k) => ({ id: 'd' + k, kind: 'disc', c: [-1.3 + 0.2 * k, 0.2], r: 0.08 }));
await loadView('steps', 'glines' + Date.now(), Object.assign(CAYLEY_GAMMA(22.5), { shapes: DISCS }));
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev("__cmwSteps({ scope: 'in' }), __cmwGlideLines({ budget: 1 }), 1");
await ev('__cmwSteps({ go: 1, now: true }), 1');
await settled({ max: 120000, until: `__cmwSteps().x === 1 && !__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
await waitMade('the idle job ended', `${MADE} && !__cmwSvIdle({ watch: true }).left`, 60000);
const MANY = `(() => { const g = __cmwGlideLines();
  return { kept: g.kept.length, made: g.made, max: g.max, job: g.job, left: g.left, idle: __cmwSvIdle().left }; })()`;
const many0 = await ev(MANY);
// (the idle job started again, as a frame of the view starts it, and ended: it made none)
await ev('__cmwSvIdle({ watch: true }), 1');
await settled({ max: 30000, until: '!__cmwSvIdle().busy' });
const many1 = await ev(MANY);
info['14 discs: the glide polylines kept and made, and after the idle job is started again'] = { many0, many1 };
ok('14 outlined discs: the idle job ends with none left, keeps at most SV_GLIDE_LINES_MAX polylines, makes no more',
  !many0.job && !many0.left && !many0.idle && many0.kept > 0 && many0.kept <= many0.max && many1.made === many0.made
    && !many1.left && !many1.idle, { many0, many1 });
// A frame held between planes (__cmwSteps({ x }), no motion) is a glide's: it draws the glide's polylines, which are splits of the rest lines
// the thread last rested on, and the settle job (__cmwLinesRun: the lines refined for the current spec, as it runs after any quiet moment, and
// as a loaded page lands it before the next frame) leaves those rest lines as they were: their key (refKeyId) unchanged, the glide polylines
// kept, none made again, and every held frame draws them (the count of frames drawn by glide polylines goes up at each). Held at u 0.30 to
// 0.33 and at 0.60 to 0.63, of which one rounds to the plane the thread did not rest at, on the Cayley glide at ×¼ and ×1
// and on example 15's last glide. Back at rest the rest lines' key is the one before the hold, nothing was made again,
// and the glide's frame strays no more than before the hold. Example 15 opens under ?partzoom (a TEST-HOOK), whose formula
// part keeps today's zoom, so the pass by the cuts splits its glide's polylines: on the published page the part plays the
// straight line and no shipped chain glide splits (#3898), so these rows rest on a scene the test builds.
await view(1200, 800, false, false);
const HOLD_STEPS = 13, HOLD_STEP = 0.0025;
const SIG = `(() => { const g = __cmwGlideLines();
  return { kept: g.kept.map((e) => e.pts + ':' + e.base + ':' + e.bytes).join(), made: g.made, drawn: g.drawn,
    lines: __cmwLines().filter((l) => !l.id.startsWith('__')).map((l) => l.lineKeyId + ':' + l.refKeyId).join() }; })()`;
// the settle job asked for, and a pass of it made (it looks at the shapes' lines once the quiet moment after the held frame's input has come, however
// long a loaded page takes to give it), and no refinement running
const settleLines = async () => {
  const n = await ev('__cmwLinesRun()');
  await settled({ max: 120000, until: `__cmwLinesRun(false) > ${n} && __cmwLines().every((l) => !l.running)` });
};
// x0 .. x0 + 12 steps held, the settle job run at each: what each frame read
const sweep = async (x0) => {
  const rows = [];
  for (let k = 0; k < HOLD_STEPS; k++) {
    const x = +(x0 + k * HOLD_STEP).toFixed(4);
    await ev(`__cmwSteps({ x: ${x} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
    await settleLines();
    rows.push(await ev(SIG));
  }
  return rows;
};
// (the glide held starts at plane `from` and the thread rests at plane `at`, whose glide polylines were made)
// (draws: whether the glide's polylines have a buffer of their own to draw, bytes > 0; at ×1 they add no split to the rest lines and draw none)
// (stray: the frame's stray measured, __cmwRept's outlineM, which costs the Cayley glide milliseconds and example 15's outline 20 s or more
// a frame: its stray is measured by the glide ratchet's suite)
const holds = async (label, at, from, draws, stray) => {
  for (const u of [0.3, 0.6]) {
    const x0 = from + u, x1 = x0 + (HOLD_STEPS - 1) * HOLD_STEP;
    const frame = async () => {
      if (stray) return held(x1);
      await ev(`__cmwSteps({ x: ${x1} }), 1`);
      await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x1}) < 1e-9 && ${DRAWN}` });
      return 0;
    };
    const before = await ev(SIG), strayBefore = await frame();
    const rows = await sweep(x0);
    const strayAfter = await frame();
    await back(at);
    const rest = await ev(SIG);
    const d = rows.map((r, i) => r.drawn - (i ? rows[i - 1].drawn : before.drawn));
    info[`${label}, held at u ${u}`] = { before, rows: rows.length, last: rows[rows.length - 1], rest, strayBefore, strayAfter, drawnPerFrame: d };
    ok(`${label}: held at u ${u} to ${u + 0.03}, the settle job left the rest lines' key as it was at every frame`,
      rows.every((r) => r.lines === before.lines), { before: before.lines, changed: rows.map((r) => r.lines).filter((v) => v !== before.lines).length });
    ok(`${label}: held at u ${u}, the glide polylines kept were the same at every frame, none made again`,
      rows.every((r) => r.kept === before.kept && r.made === before.made), { before, last: rows[rows.length - 1] });
    const ids = before.lines.split(',').map((p) => p.split(':').map(Number));
    ok(`${label}: the rest lines' keys read (both ids non-zero, the line key's and the refinement's apart)`, ids.length > 0 && ids.every(([a, b]) => a !== 0 && b !== 0 && a !== b), before.lines);
    const drawable = /:[1-9]\d*(,|$)/.test(before.kept);
    ok(`${label}: the glide polylines ${draws ? 'have a buffer of their own' : 'add no split to the rest lines'}`, drawable === draws, before.kept);
    if (draws) ok(`${label}: held at u ${u}, every frame drew the glide polylines`, d.every((n) => n >= 1), d);
    ok(`${label}: back at rest the rest lines' key is the one before the hold and nothing was made again`,
      rest.lines === before.lines && rest.made === before.made, { before, rest });
    if (stray) ok(`${label}: held at u ${u}, the frame strays no more after the hold than before it`, strayAfter <= strayBefore + 0.5, { strayBefore, strayAfter });
  }
};
for (const [zoom, sc] of [['×¼', 22.5], ['×1', 90]]) {
  await open(CAYLEY_GAMMA(sc), 1);
  await holds(`[Cayley, Γ] ${zoom}`, 1, 1, zoom === '×¼', true);
}
await go(`http://localhost:${(/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1]}/test.html?ns=glh${Date.now()}&lang=en&view=steps&partzoom`);
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
await ev('__cmwExample(15), 1');
await settled({ max: 60000, until: DRAWN });
await ev('__cmwSteps({ go: 99, now: true }), 1');
await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
await settled({ max: 120000, until: MADE });
const L15 = await ev('__cmwSteps().x');
await holds('example 15, the last glide', L15, L15 - 1, true, false);
return { pass: !fails.length, fails, info };
