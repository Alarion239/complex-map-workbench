// Play's gauge stays ready on a page at rest once it has read ready, and the programs it counted are the ones the
// first press draws (#3937). Under Inside regions the gauge's inverse part counts the regions' mask program
// (19-steps-warm.js's SV_INV_MASK), whose id names the formula bundle of the shapes packed last (GLR.packShapes); the
// warm-up's mask job packs plane 0's visible shapes before it asks for the program, as the frame that draws the mask
// does (packRecs), so the program it links is the one that frame draws and the gauge counts.
// Per case of CASES (a scene, a scope, the plane surface, the thread on plane 0; saved: the page opened again from the
// state the app saved, else the scene chosen after the page loaded), in the page every animation frame:
// - ready reads true within READY_MS;
// - for HOLD_MS after it first did, form 'whole': ready never reads false again (0 transitions); form 'inverse': the
//   inverse part, without its half unit, never falls short again (0 transitions), whole ready and the half unit's
//   drops recorded in info: on the default scope work is found after ready (#3946: a warm-up's offscreen draw asks for
//   a pre-image grid the frame shown never asked for, which the 'ring' part counts, and a layer job's half-size
//   pipelines, the inverse part's half unit), and that issue's fix turns these cases to the 'whole' form. A spell of
//   not-ready under a frame (FRAME_MS) with only the 'redraw' part short (a program landed, the left pane not yet
//   redrawn) is no transition, and info counts it;
// - at the end the warm-up's queue is done (invWarm) and the inverse part whole;
// - Play pressed then: the thread moves and the play ends within PLAY_MS, and no inverse program is linked after the
//   press (GLR.profile(), ?glprof): every program the gauge counted is one the press drew;
// - Inside regions: the id the warm-up's mask job asked for (__cmwMaskAsked, its last) is the id the gauge counts for
//   the mask (GLR.invIdOf of SV_INV_MASK's state, read before the press); and where the press draws the mask's fills (a
//   region of plane 0: FORM0, with a formula region, so the formula bundle in the id is not empty), the counted id is
//   one the press's frames drew (GLR.invIdOf of each draw's state, GLR.drawInverse wrapped); the scenes with no region
//   of plane 0 draw none, which info records.
// - first draws held (#4001), the Mountain King, Everywhere: with the inverse programs' first draws held (holdJobs 'draw':
//   the warm-up's frame draws and the panes' warm-up of cold programs wait), the counted programs link (control), and
//   for DRAW_HOLD_MS after they have, ready never reads true: a program that has linked but whose first draw (its
//   pipeline's build) has not run is not ready, svInvCount's draw unit. Let go and the warm-up queued again (prestartInv,
//   as the next read that is no peek queues it: a press's gate), ready reads true within READY_MS with no draw unit left.
// The scenes: the Mountain King (example 15; a curve on plane 0, no staged region), STAGED (a disc on plane 2 of √z
// then sin, glide_perf's cbsin: svCarryShapes takes the whole plane, SV_ALL, for it at rest) and FORM0 (a formula
// region and a disc on plane 0 of the same chain: the press draws the disc's fills).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, SAVE_MS = 20000, PLAY_MS = 120000;
// (the watch after the first ready: the warm-up's queue ended (invWarm) 1.5-3.2 s after the first ready on the five
// pages measured (llvmpipe, #3937), and the reopens it caused came within it; HOLD_MS is three times the longest, and
// the end row checks that the queue did end within it)
const HOLD_MS = 10000;
// (the first draws held after the counted programs have linked: long enough for a gauge that counts links alone to read
// ready many times over, its gate polls every 100 ms)
const DRAW_HOLD_MS = 4000;
const STAGED = Object.assign({}, BASE, {
  shapes: [{ id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }],
  steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }],
  srcView: { cx: 0, cy: 0, s: 240 },
});
const FORM0 = Object.assign({}, STAGED, {
  shapes: [
    { id: 'f0', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
  ],
});
// (a frame: a spell of not-ready shorter than it, with only the 'redraw' part short, is no transition)
const FRAME_MS = 16.7;
const CASES = [
  { tag: 'mk in, saved', scene: 'mk', scope: 'in', saved: true, form: 'whole' },
  { tag: 'mk in, switch', scene: 'mk', scope: 'in', saved: false, form: 'whole' },
  { tag: 'mk all, saved', scene: 'mk', scope: 'all', saved: true, form: 'inverse' },
  { tag: 'staged in, saved', scene: 'staged', scope: 'in', saved: true, form: 'whole' },
  { tag: 'staged all, saved', scene: 'staged', scope: 'all', saved: true, form: 'inverse' },
  { tag: 'form0 in, saved', scene: 'form0', scope: 'in', saved: true, form: 'whole' },
];
await view(VIEW_W, VIEW_H, false);
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function"'
  + ' && typeof GLR === "object" && GLR.ok';
const MASK = '{ viewKind: "flat", look: { alphaOwn: 1 } }';
// in the page, every animation frame from the first ready for HOLD_MS: the transitions of whole ready and of the
// inverse part from true to false, and each spell of not-ready with the parts short in it
const WATCH = `(() => {
  const q = window.__rmq = { at: 0, readyDrops: 0, invDrops: 0, halfDrops: 0, blips: 0, spells: [], spell: null,
    invWas: null, done: false };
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
      if (inv && inv.half && inv.done < inv.total) q.halfDrops++;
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
const END = `(() => {
  const s = __cmwSteps(), r = s.ready;
  return { ready: r.ready, inv: r.parts.inverse, invWarm: s.invWarm, jobs: s.invJobs.length, scope: s.scope,
    counted: s.scope === 'in' ? GLR.invIdOf(${MASK}) : null, asked: __cmwMaskAsked() };
})()`;
// the press: every GLR.drawInverse call's program id from then on (no carried colour's: the mask and region fills),
// and Play pressed; window.__rmd = { at, ids }
const PRESS = `(() => {
  const d = window.__rmd = { at: performance.now(), ids: [] }, draw = GLR.drawInverse;
  GLR.drawInverse = function (st) {
    const id = st && !st.carry ? GLR.invIdOf(st) : null;
    if (id && !d.ids.includes(id)) d.ids.push(id);
    return draw.apply(this, arguments);
  };
  __cmwSteps({ play: true });
  return 1;
})()`;
const played = '(() => { const s = __cmwSteps(); return s.x > 1e-6 && !s.play && !s.moving; })()';
// a case's page: opened, its scene and scope set, saved and opened again (saved), the watch, then the press
const run = async (c) => {
  const ns = 'svrm' + Date.now(), url = `${base}/test.html?ns=${ns}&view=steps&glprof`;
  const scope = `__cmwSteps({ scope: '${c.scope}', surf: 'plane', go: 0, now: true })`;
  if (c.scene !== 'mk') await load(ns, c.scene === 'staged' ? STAGED : FORM0, '', 'steps');
  else await go(url);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(${c.scene === 'mk' ? '__cmwExample(15), ' : ''}${scope}, 1)`);
  if (c.saved) {
    const scene = c.scene === 'mk' ? '/"song":true/.test(raw)' : '(st.shapes || []).length > 0';
    const saved = `(() => {
      const raw = localStorage.getItem('complex-map-workbench-v1:${ns}') || 'null', st = JSON.parse(raw);
      return !!st && !!st.sv && st.sv.scope === '${c.scope}' && ${scene};
    })()`;
    const w = await settled({ max: SAVE_MS, only: true, until: saved });
    ok(`${c.tag}: the app saved the scene with its scope before the page is opened again`, w.ok, w);
    await go(url);
    await settled({ max: LOAD_MS, until: up });
  }
  await ev(WATCH);
  const first = await settled({ max: READY_MS, only: true, until: 'window.__rmq.at > 0' });
  const held = first.ok
    ? await settled({ max: HOLD_MS + 20000, only: true, until: 'window.__rmq.done' })
    : { ok: false };
  const q = await ev('({ ...window.__rmq })');
  const end = await ev(END);
  await ev(PRESS);
  const play = await settled({ max: PLAY_MS, only: true, until: played });
  const d = await ev('({ ...window.__rmd })');
  const linked = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${d.at}).map((x) => x.key)`);
  return { first: first.ok, held: held.ok, q, end, play: play.ok, drawn: d.ids, linked };
};
// first draws held (#4001): the inverse part every animation frame from the scene on: when the counted programs have all
// linked (every unit done but the draw unit), and each frame that reads ready while the draws are held
const DRAW_WATCH = `(() => {
  const q = window.__rmh = { linked: 0, readyHeld: 0, draws: 0, last: null, held: true };
  const t = () => {
    const r = __cmwSteps().ready, inv = r.parts && r.parts.inverse;
    if (inv && inv.total > 0 && !q.linked && inv.done >= inv.total - (inv.half || 0) - (inv.draw || 0)) q.linked = performance.now();
    if (q.held && r.ready) q.readyHeld++;
    if (q.held && inv && inv.draw) q.draws++;
    q.last = inv ? { done: inv.done, total: inv.total, draw: inv.draw || 0, fenced: inv.fenced || 0, half: inv.half || 0 } : null;
    if (q.held) requestAnimationFrame(t);
  };
  requestAnimationFrame(t);
  return 1;
})()`;
{
  const tag = 'mk all, first draws held';
  await go(`${base}/test.html?ns=svrmh${Date.now()}&view=steps&glprof`);
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ holdJobs: ['draw'] }), __cmwExample(15), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)`);
  await ev(DRAW_WATCH);
  const linked = await settled({ max: READY_MS, only: true, until: 'window.__rmh.linked > 0' });
  if (linked.ok) await settled({ max: DRAW_HOLD_MS + 10000, only: true, panes: false, until: `performance.now() - window.__rmh.linked > ${DRAW_HOLD_MS}` });
  const h = await ev('(window.__rmh.held = false, { ...window.__rmh })');
  await ev('(__cmwSteps({ holdJobs: null }), __cmwSteps({ prestartInv: 1 }), 1)');
  const after = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready' });
  const inv = await ev('__cmwSteps().ready.parts.inverse');
  info[tag] = { linked: linked.ok, held: h, after: after.ok, inv };
  ok(`${tag}: control: the counted inverse programs link while their first draws are held`, linked.ok, info[tag]);
  ok(`${tag}: for ${DRAW_HOLD_MS} ms after they have, ready never reads true (their pipelines not built: the inverse part's draw unit)`,
    linked.ok && h.readyHeld === 0, info[tag]);
  ok(`${tag}: let go and the warm-up queued again, ready reads true within ${READY_MS} ms, no draw unit left`, after.ok && !!inv && !inv.draw, info[tag]);
}
for (const c of CASES) {
  const w = info[c.tag] = await run(c);
  const { q, end } = w;
  ok(`${c.tag}: ready reads true within ${READY_MS} ms`, w.first && end.scope === c.scope, w);
  if (c.form === 'whole') {
    ok(`${c.tag}: ready never reads false in the ${HOLD_MS} ms after`, w.held && q.readyDrops === 0, q);
  } else {
    ok(`${c.tag}: the inverse part never falls short in the ${HOLD_MS} ms after`, w.held && q.invDrops === 0, q);
    w.note = 'whole ready and the half unit recorded, not judged: work found after ready, #3946';
  }
  ok(`${c.tag}: the warm-up's queue is done and the inverse part whole at the end`,
    end.invWarm && !!end.inv && end.inv.total > 0 && end.inv.done === end.inv.total, end);
  ok(`${c.tag}: Play pressed then plays to its end, and no inverse program is linked after the press`,
    w.play && w.linked.length === 0, { play: w.play, linked: w.linked });
  if (c.scope === 'in') {
    const asked = end.asked[end.asked.length - 1];
    ok(`${c.tag}: the mask id the warm-up's job asked for is the one the gauge counts`,
      !!asked && asked === end.counted, { asked: end.asked, counted: end.counted });
  }
  if (c.scene === 'form0') {
    const bundle = String(end.counted || '').split('|').slice(-2)[0];
    ok(`${c.tag}: the mask id the gauge counted is one the press drew, its formula bundle not empty`,
      !!end.counted && w.drawn.includes(end.counted) && !!bundle && bundle !== '0:0',
      { counted: end.counted, drawn: w.drawn });
  } else if (c.scope === 'in') w.maskFills = w.drawn.length ? w.drawn : 'none drawn: no region of plane 0';
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
