// Play's gauge does not wait for good on a program no job will link (#3937). The gauge's inverse part counts programs
// that only the warm-up's jobs start (svPrestartInv's queue); a program it counts that is not started once the queue
// has drained under the key shown (one the GL program LRU dropped after its job, or one whose id moved on after the
// queue drained) has the queue made again by svInvShortLook, at most once per key until the part reads whole again.
// - gallery (Everywhere and Inside regions): the Mountain King (example 15) chosen through the gallery after the page
//   has read ready, on the plane surface with the thread on plane 0. Ready reads true within READY_MS. Then, for
//   HOLD_MS, Inside regions: whole ready never reads false again (a spell under a frame, FRAME_MS, with only the
//   'redraw' part short is no transition, and info counts it). Everywhere: the inverse part, without its half unit,
//   never falls short again; whole ready's drops are recorded in info (the 'ring' part's work found after ready,
//   #3946). Then, once the warm-up's queue has drained (invWarm, no job), the inverse part is whole. The queue's jobs
//   (the later glides' and the scope not shown's, which the gauge does not count) wait for the rest's own work and an
//   idle moment (svInvWarmNext), so they can run past the hold: the wait for them is a precondition wait on progress
//   (wait_kit.warmed, DRAIN_MS: a job fewer or a frame's fence resolved, a queue made again being none), and info.warm
//   logs its ms and the jobs queued when it began.
// - dropped (Everywhere and Inside regions): the Mountain King chosen with __cmwExample(15). Once ready reads true,
//   with the queue drained (invWarm, no job), the gauge's linked inverse programs are dropped
//   (__cmwSteps({ invEvict: true }), GLR.invDrop, as the LRU drops one) and a frame is asked for. Ready reads true
//   again within DROP_MS (control: the drop removes at least one program).
// - must-fail (Everywhere): the same with the requeue left out (__cmwSteps({ invShort: false })). The inverse part
//   stays short for DROP_MS with no job queued and invWarm true, which is #3937's state.
// - bound (Everywhere): the case svInvShortLook's once-per-key bound stops. With the queue drained, the programs are
//   dropped and kept dropped (__cmwSteps({ invEvict: 'keep' }): dropped again before each look counts them, an LRU
//   that drops them after every requeue). The queue is made again exactly once (its generation one more, once drained),
//   then not again for BOUND_MS while a frame at rest is asked for every BOUND_POKE_MS (each frame's look, with the
//   programs dropped again); the state then (the inverse part short, no job, invWarm, the key already tried:
//   invShortTried) is in info. Its must-fail, the bound removed (run by hand), requeues on every look.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, MENU_MS = 20000;
// (the watch after the first ready: steps_ready_mask's, three times the longest wait measured there for the queue)
const HOLD_MS = 10000;
// (the wait for ready after the drop: the requeue took 2.7-3.3 s on llvmpipe, locally; five times the longest)
const DROP_MS = 15000;
const FRAME_MS = 16.7;
// (the wait for the warm-up's queue to drain after the hold, a precondition wait on progress (CONTRIBUTING, Test bars and
// rows; wait_kit.warmed): it fails when the queue has made no progress for DRAIN_MS, or at warmed's 300 s backstop. The
// queue's first job ran 4.0-4.4 s after ready, and the queue drained within 0.1 s more, in 6 runs on llvmpipe, locally,
// #3937)
const DRAIN_MS = 60000;
// (the bound's watch: no requeue for BOUND_MS after the one, CONTRIBUTING's 60 s without progress; a frame at rest asked
// for every BOUND_POKE_MS, so the watch holds 30 looks)
const BOUND_MS = 60000, BOUND_POKE_MS = 2000;
// (the gallery's item of the Mountain King: example 15, as __cmwExample takes it)
const MK = 15;
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
info.warm = [];   // (each wait for the warm-up queue to drain: its ms and the jobs queued when it began)
await view(VIEW_W, VIEW_H, false);
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function"'
  + ' && typeof GLR === "object" && GLR.ok';
const readyNow = '__cmwSteps().ready.ready';
const drained = '(() => { const s = __cmwSteps(); return s.ready.ready && s.invWarm && !s.invJobs.length; })()';
const scopeOf = (scope) => `__cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true })`;
// what the gauge reads: whole ready, the parts short, the queue's jobs and whether it is done
const STATE = `(() => {
  const s = __cmwSteps(), r = s.ready;
  return { ready: r.ready, short: Object.entries(r.parts).filter(([, p]) => p.done < p.total)
    .map(([k, p]) => k + ' ' + p.done + '/' + p.total), inv: r.parts.inverse || null, jobs: s.invJobs.length,
    invWarm: s.invWarm, scope: s.scope };
})()`;
// in the page, every animation frame from the first ready for HOLD_MS: the transitions of whole ready and of the
// inverse part (without its half unit) from true to false, and each spell of not-ready with the parts short in it
const WATCH = `(() => {
  const q = window.__rqq = { at: 0, readyDrops: 0, invDrops: 0, blips: 0, spells: [], spell: null, invWas: null,
    done: false };
  const end = (now) => {
    const sp = q.spell;
    sp.ms = Math.round(now - q.at) - sp.t;
    if (sp.ms < ${FRAME_MS} && sp.short.length === 1 && sp.short[0] === 'redraw') q.blips++;
    else q.readyDrops++;
    q.spells.push(sp);
    q.spell = null;
  };
  const t = () => {
    const now = performance.now(), r = __cmwSteps().ready, p = r.parts || {}, inv = p.inverse;
    const invWhole = !!inv && inv.done >= inv.total - (inv.half || 0);
    if (!q.at && r.ready) q.at = now;
    if (q.at) {
      if (!r.ready && !q.spell) q.spell = { t: Math.round(now - q.at), ms: 0, short: [] };
      if (q.spell) for (const k in p) if (p[k].done < p[k].total && !q.spell.short.includes(k)) q.spell.short.push(k);
      if (r.ready && q.spell) end(now);
      if (q.invWas === true && !invWhole) q.invDrops++;
      q.invWas = invWhole;
    }
    if (!q.at || now - q.at < ${HOLD_MS}) requestAnimationFrame(t);
    else {
      if (q.spell) end(now);
      q.done = true;
    }
  };
  requestAnimationFrame(t);
  return 1;
})()`;
// a page of the steps view opened on its first example, read ready, the first-run tour's offer put away
const open = async (tag) => {
  await go(`${base}/test.html?ns=svrq${Date.now()}&view=steps`);
  await settled({ max: LOAD_MS, until: up });
  const first = await settled({ max: READY_MS, only: true, until: readyNow });
  ok(`${tag}: the page's first example reads ready within ${READY_MS} ms (control)`, first.ok, first);
  await ev('(() => { try { Tour.dismissSuggestion(); Tour.auto(false); } catch (e) { /* (no tour) */ } return 1; })()');
};
// ---- gallery: example 15 through the gallery after the page has read ready
for (const scope of ['all', 'in']) {
  const tag = `gallery, ${scope}`, w = info[tag] = {};
  await open(tag);
  await ev(`document.getElementById('examplesBtn').click(), 1`);
  const items = `document.querySelectorAll('#popHost .examples .ex-item')`;
  const menu = await settled({ max: MENU_MS, until: `${items}.length > ${MK}` });
  ok(`${tag}: the gallery lists the Mountain King (control)`, menu.ok, menu);
  await ev(`(${items}[${MK}].click(), ${scopeOf(scope)}, 1)`);
  w.chosen = await ev('__cmwShapes().shapes.some((x) => !!x.song)');
  await ev(WATCH);
  const first = await settled({ max: READY_MS, only: true, until: 'window.__rqq.at > 0' });
  const held = first.ok ? await settled({ max: HOLD_MS + 20000, only: true, until: 'window.__rqq.done' })
    : { ok: false };
  const q = w.q = await ev('({ ...window.__rqq })');
  w.held = await ev(STATE);
  const dr = await kit.warmed('true', DRAIN_MS, { only: true, record: false, what: tag, log: info.warm });
  w.drain = dr.ok ? info.warm[info.warm.length - 1] : dr.why;
  const end = w.end = await ev(STATE);
  ok(`${tag}: the Mountain King, chosen in the gallery, reads ready within ${READY_MS} ms`,
    w.chosen && first.ok && w.held.scope === scope, w);
  if (scope === 'in') {
    ok(`${tag}: ready never reads false in the ${HOLD_MS} ms after`, held.ok && q.readyDrops === 0, q);
  } else {
    ok(`${tag}: the inverse part never falls short in the ${HOLD_MS} ms after`, held.ok && q.invDrops === 0, q);
    w.note = 'whole ready recorded, not judged: the ring part\'s work found after ready, #3946';
  }
  ok(`${tag}: the warm-up's queue drains and the inverse part is whole then`,
    dr.ok && end.invWarm && !!end.inv && end.inv.total > 0 && end.inv.done === end.inv.total, { drain: w.drain, end });
}
// ---- dropped: the gauge's linked programs dropped once the queue has drained; mustFail: the requeue left out
for (const c of [{ scope: 'all' }, { scope: 'in' }, { scope: 'all', mustFail: true }]) {
  const tag = `${c.mustFail ? 'must-fail: ' : ''}dropped, ${c.scope}${c.mustFail ? ', the requeue left out' : ''}`;
  const w = info[tag] = {};
  await open(tag);
  await ev(`(__cmwExample(${MK}), ${scopeOf(c.scope)}, 1)`);
  if (c.mustFail) await ev('__cmwSteps({ invShort: false }), 1');
  const d = await settled({ max: READY_MS, only: true, until: drained });
  ok(`${tag}: the Mountain King reads ready with the warm-up's queue done (control)`, d.ok, d);
  w.dropped = await ev('__cmwSteps({ invEvict: true }).invEvicted');
  ok(`${tag}: a linked program the gauge counts is dropped (control)`, w.dropped > 0, w);
  const back = w.back = await settled({ max: DROP_MS, only: true, until: readyNow });
  w.end = await ev(STATE);
  if (!c.mustFail) {
    ok(`${tag}: ready reads true again within ${DROP_MS} ms of the drop`, back.ok, w);
    continue;
  }
  ok(`${tag}: the inverse part stays short for ${DROP_MS} ms with no job queued and the queue done`,
    !back.ok && !!w.end.inv && w.end.inv.done < w.end.inv.total && w.end.jobs === 0 && w.end.invWarm, w);
}
// ---- bound: the programs kept dropped through the requeue; the queue made again once, then not for BOUND_MS
{
  const tag = 'bound, all', w = info[tag] = {};
  await open(tag);
  await ev(`(__cmwExample(${MK}), ${scopeOf('all')}, 1)`);
  const d = await settled({ max: READY_MS, only: true, until: drained });
  ok(`${tag}: the Mountain King reads ready with the warm-up's queue done (control)`, d.ok, d);
  const g0 = w.gen0 = await ev('__cmwSteps().invGens.gen');
  w.dropped = await ev(`__cmwSteps({ invEvict: 'keep' }).invEvicted`);
  ok(`${tag}: a linked program the gauge counts is dropped (control)`, w.dropped > 0, w);
  const once = await kit.warmed(`__cmwSteps().invGens.gen > ${g0}`, DRAIN_MS,
    { only: true, record: false, what: `${tag}: the requeue`, log: info.warm });
  w.requeue = once.ok ? info.warm[info.warm.length - 1] : once.why;
  ok(`${tag}: the queue is made again and drains (control)`, once.ok, w);
  const t0 = Date.now(), again = `__cmwSteps().invGens.gen > ${g0 + 1}`;
  let more = { ok: false };
  w.looks = 0;
  while (once.ok && !more.ok && Date.now() - t0 < BOUND_MS) {
    await ev(`__cmwSteps({ invEvict: 'keep' }), 1`);
    w.looks++;
    more = await settled({ max: Math.min(BOUND_POKE_MS, BOUND_MS - (Date.now() - t0)), only: true, until: again });
  }
  w.watchMs = Date.now() - t0;
  w.end = await ev(`(() => { const s = __cmwSteps(), x = ${STATE}; return Object.assign(x, { gen: s.invGens.gen,
    tried: s.invShortTried, evicted: s.invEvicted }); })()`);
  await ev(`__cmwSteps({ invEvict: false }), 1`);
  const e = w.end;
  ok(`${tag}: the queue is made again exactly once, then not again for ${BOUND_MS} ms, the inverse part short with no job`
    + ' and the key already tried', once.ok && !more.ok && w.watchMs >= BOUND_MS && e.gen === g0 + 1 && !!e.inv
    && e.inv.done < e.inv.total && e.jobs === 0 && e.invWarm && e.tried, w);
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
