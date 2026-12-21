// Play's gauge stays ready on a page at rest once it has read ready, and the programs it counted are the ones the
// first press draws (#3937). Under Inside regions the gauge's inverse part counts the regions' mask program
// (19-steps-warm.js's SV_INV_MASK), whose id names the formula bundle of the shapes packed last (GLR.packShapes); the
// warm-up's mask job packs plane 0's visible shapes before it asks for the program, as the frame that draws the mask
// does (packRecs), so the program it links is the one that frame draws and the gauge counts.
// Per case of CASES (a scene, a scope, the plane surface, the thread on plane 0; saved: the page opened again from the
// state the app saved, else the scene chosen after the page loaded): a page opened again reads the case's scope and
// scene; then, in the page every animation frame:
// - ready reads true within READY_MS;
// - for HOLD_MS after it first did, ready never reads false again (0 transitions): no work is found after ready (#3946:
//   the queued layer jobs are counted, so their bands' programs, first draws and half-size pipelines come before
//   ready). A spell of not-ready under a frame (FRAME_MS) with only the 'redraw' part short (a program landed, the left
//   pane not yet redrawn) is no transition, and info counts it;
// - the Mountain King with the whole plane (readyMs): ready reads true within the case's ratchet at the run's device
//   pixel ratio (CMW_DPR), counted from the page's start (a timing check, ci/browser_suites.js's TIMING); a cheaper
//   warm-up of the layer jobs is #3953, and ready's fine judgement is paired, as #3946's was;
// - at the end the warm-up's queue is done (invWarm) and the inverse part whole;
// - Play pressed then: the thread moves and the play ends within PLAY_MS, and no inverse program is linked after the
//   press (GLR.profile(), ?glprof): every program the gauge counted is one the press drew;
// - Inside regions: the id the warm-up's mask job asked for (__cmwMaskAsked, its last) is the id the gauge counts for
//   the mask (GLR.invIdOf of SV_INV_MASK's state, read before the press); and where the press draws the mask's fills (a
//   region of plane 0: FORM0, with a formula region, so the formula bundle in the id is not empty), the counted id is
//   one the press's frames drew (GLR.invIdOf of each draw's state, GLR.drawInverse wrapped); the scenes with no region
//   of plane 0 draw none, which info records.
// - press (PRESS_CASES: the default scope, the Mountain King and STAGED): Play pressed in the first animation frame
//   that reads ready; no inverse program is linked after the press, the thread first moves within the case's moveMs,
//   and no main-thread task over BUILD_MS starts in the PRESS_WATCH_MS after the press (PerformanceObserver's long
//   tasks) and ends with the thread still short of plane 1: the press meets no build in its first glide. A task that
//   ends with the thread on plane 1 or past it is the first glide's end, which info names and no row judges: the
//   arrival's rest frame (#3603), or, where Play goes on, the next glide's first frame, which STAGED draws in about
//   4 s on llvmpipe on every press, a warm second press too (#3952, the case's note). Info lists every task over
//   LONG_MS. The move and the tasks are judged at the device pixel ratio their numbers were measured at (PRESS_DPR);
//   at another, a glide frame on llvmpipe can itself be a task over BUILD_MS, and info records them unjudged. At every
//   ratio, no inverse program (GLR.drawInverse's) is drawn for the first time from the press until the thread first
//   reaches plane 1 (test/lib/first_keys.js's keys, phase 'press', whose program no key of an earlier phase has): the
//   warm-up drew each program the first glide draws. The keys first drawn then in a state alone (a blend, a target)
//   are info: the general first-seen warm is #3558's.
// - press before ready (PRESS_CASES' early ones, at PRESS_DPR): Play pressed as soon as the page opened again is up,
//   so it waits behind the gate (control); from the frame the gate lets it go, read as the press above is: no inverse
//   program drawn for the first time until the thread reaches plane 1, and no task over BUILD_MS in the first glide;
//   and no pipeline state (stateOf: the drawing function, the draw framebuffer, the blend, the write mask) first drawn
//   from the release until the thread reaches plane 1 but #3977's five (KNOWN_FIRST), on every renderer. Those five
//   are in noCheck, each naming #3977, and a task over BUILD_MS that starts in the release frame and holds the first
//   draw of one of them is in noCheck with its ms and states, not a failure, until #3977 warms them.
//   The gate waits for the layer jobs of its glides too (svInvCount's layer units for its steps G). Its links are info:
//   Play's hold begins its later glides' links while the first glide moves. The gate lets the press go within the
//   case's gateMs of the press (a ratchet naming #3630; #3961 and #3949 shorten the wait), judged on llvmpipe while
//   the 1-min load average is under LOAD_MAX (ci/perf_busy.js's defaultLoadMax) at the case's start and at the
//   release, else the row made no check (noCheck, ci/browser_no_check.js) with its time and why; and the wait never
//   reaches the gate's hang message (SV.gate.hung, read from ▶'s data-wait "hung" on every frame of the wait), judged
//   as the bar is, else a noCheck with its reading that names #3974 (the message after a time without progress).
// The scenes: the Mountain King (example 15; a curve on plane 0, no staged region), STAGED (a disc on plane 2 of √z
// then sin, glide_perf's cbsin: svCarryShapes takes the whole plane, SV_ALL, for it at rest) and FORM0 (a formula
// region and a disc on plane 0 of the same chain: the press draws the disc's fills).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, noCheck, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const { firstKeysSource } = process.mainModule.require(path.join(DIR, '..', 'lib', 'first_keys.js'));
const os = process.mainModule.require('os');
const BUSY = process.mainModule.require(path.join(DIR, '..', '..', 'ci', 'perf_busy.js'));
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const LOAD_MAX = BUSY.defaultLoadMax(os.cpus().length), QUIET_MS = 60000;
const quietLoad = async () => {
  const q = await BUSY.quietWait({ limit: LOAD_MAX, maxWaitMs: QUIET_MS, pollMs: 1000, sleep, log: () => {} });
  return +q.after.toFixed(2);
};
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, SAVE_MS = 20000, PLAY_MS = 120000;
// (the watch after the first ready: the warm-up's queue ended (invWarm) 1.5-3.2 s after the first ready on the five
// pages measured (llvmpipe, #3937), and the reopens it caused came within it; HOLD_MS is three times the longest, and
// the end row checks that the queue did end within it)
const HOLD_MS = 10000;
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
// (#3977: the Everywhere glide's half-size layer states, which no warm-up draws before ready, so a press before ready
// draws them first in its release frame: the drawing function, the draw framebuffer, the blend and the write mask;
// 36064=32856 is a framebuffer whose COLOR_ATTACHMENT0 (36064) is RGBA8 (32856), the half-size target)
const KNOWN_FIRST = [
  'colorPass 36064=32856 noblend cm1111', 'upDraw 36064=32856 noblend cm1111',
  'colorPass 36064=32856 bl1,771/32774 cm1111', 'drawInverse default bl776,1,1,1/32774 cm1111',
  'upDraw default bl773,1/32774 cm1111',
];
// (a first_keys key as the state row reads it, by the function that drew it: no shader source hash)
const stateOf = (by, k) => {
  const p = k.split('|');
  return [by, p[2], p.find((x) => /^bl/.test(x)) || 'noblend', p.find((x) => /^cm/.test(x))].join(' ');
};
// (the press at the first ready: on llvmpipe a frame of the first glide is a task of 56-350 ms, and a program or
// pipeline build the press meets in it is one of 1.0 s or more (#3946's trace and runs), so BUILD_MS sits between the
// two classes; info lists the tasks over LONG_MS in the PRESS_WATCH_MS after the press)
const LONG_MS = 50, BUILD_MS = 500, PRESS_WATCH_MS = 1000, PRESS_DPR = 1;
// (the device pixel ratio the daemon draws at, CMW_DPR, 1 by default)
const DPR = (typeof process !== 'undefined' && +process.env.CMW_DPR) || 1;
// (readyMs: the largest time from the page's start to ready of seven runs of this suite's first three cases in its
// order on llvmpipe, per device pixel ratio, 13851 and 16869 ms, plus twice their standard deviation, 1418 and 985 ms,
// rounded down to 5 ms)
const MK_READY_MS = { 1: 16685, 2: 18835 };
const CASES = [
  { tag: 'mk in, saved', scene: 'mk', scope: 'in', saved: true },
  { tag: 'mk in, switch', scene: 'mk', scope: 'in', saved: false },
  { tag: 'mk all, saved', scene: 'mk', scope: 'all', saved: true, readyMs: MK_READY_MS },
  { tag: 'staged in, saved', scene: 'staged', scope: 'in', saved: true },
  { tag: 'staged all, saved', scene: 'staged', scope: 'all', saved: true },
  { tag: 'form0 in, saved', scene: 'form0', scope: 'in', saved: true },
];
// (moveMs: the largest press-to-move of six quiet runs of the fix on llvmpipe, 360 and 275 ms, plus 75 ms; the head
// 2d2b6164a, whose press met the builds, took 655-736 ms on the Mountain King and 1893-2001 ms on STAGED)
const MK_MOVE_MS = 435, STAGED_MOVE_MS = 350;
// (gateMs: from the press before ready to the gate's release, the largest of the runs on llvmpipe plus twice their
// standard deviation, rounded down to 5 ms: the Mountain King 5215-7312 ms over 9 runs, SD 638; STAGED 3443-5774 ms
// over 17, SD 559; past SV_GATE_HANG_MS / 2, which is #3630's to bring down)
const MK_GATE_MS = 8585, STAGED_GATE_MS = 6890;
// (stillMs: the longest time without progress (Σ done of the gate's parts reaching a new high) from the press before
// ready to the release, the largest of the warm runs on llvmpipe plus twice their standard deviation, rounded down to
// 5 ms, 6 runs each with the driver's cache warm: the Mountain King 2,423-3,010 ms, SD 224; STAGED 2,102-3,762 ms, SD 580.
// A cold first run, 13,616 ms for one unit on the Mountain King, is #3558's and #3503's and no part of the bar.
// STILL_ASK_MS: SV_GATE_HANG_MS / 2, past which a gap is a question for #3974)
const MK_STILL_MS = 3455, STAGED_STILL_MS = 4920, STILL_ASK_MS = 5000;
const PRESS_CASES = [
  { tag: 'mk all, press at ready', scene: 'mk', scope: 'all', saved: true, moveMs: MK_MOVE_MS },
  { tag: 'staged all, press at ready', scene: 'staged', scope: 'all', saved: true, moveMs: STAGED_MOVE_MS,
    note: '#3952: the sin glide\'s first frame, drawn long on llvmpipe' },
  { tag: 'mk all, press before ready', scene: 'mk', scope: 'all', saved: true, early: true, gateMs: MK_GATE_MS, stillMs: MK_STILL_MS },
  { tag: 'staged all, press before ready', scene: 'staged', scope: 'all', saved: true, early: true,
    gateMs: STAGED_GATE_MS, stillMs: STAGED_STILL_MS,
    note: '#3952: the sin glide\'s first frame, drawn long on llvmpipe' },
];
await view(VIEW_W, VIEW_H, false);
await send('Page.addScriptToEvaluateOnNewDocument', { source: firstKeysSource });
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function"'
  + ' && typeof GLR === "object" && GLR.ok';
// in the page, every animation frame from the first ready (at, from the page's start) for HOLD_MS: the transitions of
// whole ready from true to false, and each spell of not-ready with the parts short in it
const WATCH = `(() => {
  const q = window.__rmq = { at: 0, readyDrops: 0, blips: 0, spells: [], spell: null, done: false };
  const end = (now) => {
    const sp = q.spell;
    sp.ms = Math.round(now - q.at) - sp.t;
    if (sp.ms < ${FRAME_MS} && sp.short.length === 1 && sp.short[0] === 'redraw') q.blips++;
    else q.readyDrops++;
    q.spells.push(sp);
    q.spell = null;
  };
  const t = () => {
    const now = performance.now(), r = __cmwSteps().ready, p = r.parts || {};
    if (!q.at && r.ready) q.at = now;
    if (q.at) {
      if (!r.ready && !q.spell) q.spell = { t: Math.round(now - q.at), ms: 0, short: [] };
      if (q.spell) for (const k in p) if (p[k].done < p[k].total && !q.spell.short.includes(k)) q.spell.short.push(k);
      if (r.ready && q.spell) end(now);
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
    counted: s.scope === 'in' ? GLR.invIdOf(__cmwMaskState()) : null, asked: __cmwMaskAsked() };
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
// the press at the first ready: Play pressed in the first animation frame that reads ready (at), the frame the thread
// first moved in (moved), the main-thread tasks over LONG_MS that start in the PRESS_WATCH_MS after the press or
// before that move (long: [start - at, ms]), and each animation frame's time and thread from the press
// (f: [t - at, x]) until the PRESS_WATCH_MS are over, the thread has moved and it has reached plane 1; window.__rmp.
// The first keys' phase (window.__firstKeys) is 'rest' before the press, 'press' while the thread is short of plane 1
// at the draw (__cmwSvX), and 'after' from then on
// early: Play pressed at once, before ready, so the press waits behind the gate (gated), and at is the frame the gate
// let it go in, from which the rest is read
const pressScript = (early) => `(() => {
  const q = window.__rmp = { at: 0, moved: 0, long: [], f: [], done: false, gated: false, pressed: 0, hung: false, high: -1, highAt: 0, still: 0 };
  const K = window.__firstKeys;
  if (K) Object.defineProperty(K, 'phase', { get: () => (!q.at ? 'rest' : __cmwSvX() < 1 - 1e-6 ? 'press' : 'after') });
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        const end = Math.max(q.at + ${PRESS_WATCH_MS}, q.moved || Infinity);
        if (q.at && e.startTime >= q.at && e.startTime < end && e.duration > ${LONG_MS}) {
          q.long.push([Math.round(e.startTime - q.at), Math.round(e.duration)]);
        }
      }
    }).observe({ type: 'longtask' });
  } catch (e) { q.long = null; }
  if (${early}) {
    __cmwSteps({ play: true });
    q.pressed = performance.now();
    q.gated = __cmwSteps().gating;
  }
  const t = () => {
    const now = performance.now(), s = __cmwSteps();
    if (${early} && !q.at && s.gating) q.gated = true;
    // (progress as the gate's hang guard reads it: Σ done of the gate's parts reaching a new high; still, the longest
    // time from the press without it, until the release)
    const P = ${early} && !q.at && q.pressed ? __cmwGateParts() : null;
    if (P) {
      let dn = 0;
      for (const k in P) dn += P[k].done;
      if (dn > q.high) { q.still = Math.max(q.still, now - (q.highAt || q.pressed)); q.high = dn; q.highAt = now; }
    }
    if (${early} && !q.at && (document.querySelector('.sv-play') || {}).dataset?.wait === 'hung') q.hung = true;
    if (!q.at && (${early} ? !s.gating : s.ready.ready)) {
      q.at = now;
      if (${early}) q.still = Math.max(q.still, now - (q.highAt || q.pressed));
      q.warmAt = s.invWarm;
      if (!${early}) __cmwSteps({ play: true });
    } else if (q.at && !q.moved && s.x > 1e-6) q.moved = now;
    if (q.at) q.f.push([Math.round(now - q.at), s.x]);
    if (!q.at || now - q.at < ${PRESS_WATCH_MS} || !q.moved || s.x < 1 - 1e-6) requestAnimationFrame(t);
    else q.done = true;
  };
  requestAnimationFrame(t);
  return 1;
})()`;
// a case's page: opened, its scene and scope set, and saved and opened again (saved)
const openCase = async (c) => {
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
    // (a choice of scope asks for no save itself (#3959): the state reaches the page opened again through the app's
    // next save, or through pagehide's writeState, as the navigation hides the page; the wait for that next save, up
    // to SAVE_MS, is info, its time or null, and the row reads the page opened again)
    const w = await settled({ max: SAVE_MS, only: true, until: saved });
    await go(url);
    await settled({ max: LOAD_MS, until: up });
    const got = await ev(`({ scope: __cmwSteps().scope,
      shapes: __cmwShapes().shapes.map((x) => [x.id, x.stage || 0, !!x.song]) })`);
    const has = (id, stage) => got.shapes.some((x) => x[0] === id && x[1] === stage);
    const sceneOk = c.scene === 'mk' ? got.shapes.some((x) => x[2])
      : c.scene === 'staged' ? has('s2', 2) : has('f0', 0) && has('d0', 0);
    ok(`${c.tag}: the page opened again reads the case's scope and scene`, got.scope === c.scope && sceneOk, got);
    return { saveMs: w.ok ? w.ms : null };
  }
  return {};
};
// a case: the watch, then the press
const run = async (c) => {
  const { saveMs } = await openCase(c);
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
  return { saveMs, first: first.ok, held: held.ok, q, end, play: play.ok, drawn: d.ids, linked };
};
for (const c of CASES) {
  const w = info[c.tag] = await run(c);
  const { q, end } = w;
  ok(`${c.tag}: ready reads true within ${READY_MS} ms`, w.first && end.scope === c.scope, w);
  ok(`${c.tag}: ready never reads false in the ${HOLD_MS} ms after`, w.held && q.readyDrops === 0, q);
  const bar = c.readyMs && c.readyMs[DPR];
  if (bar) {
    ok(`timing: ${c.tag}: ready reads true within ${bar} ms of the page's start at dpr ${DPR} (a ratchet; #3953)`,
      w.first && q.at <= bar, { at: Math.round(q.at), bar });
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
// (the renderer the pane draws with, read once; TIMED: the gate's bars hold for it, llvmpipe's or one not named)
let DRAWN_BY, TIMED = true;
const RENDERER = `(() => {
  try {
    const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info');
    return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null;
  } catch (e) { return null; }
})()`;
const drawnBy = async () => {
  if (DRAWN_BY !== undefined) return;
  DRAWN_BY = await ev(RENDERER);
  TIMED = !DRAWN_BY || /llvmpipe/i.test(DRAWN_BY);
  info.drawnBy = DRAWN_BY;
};
for (const c of PRESS_CASES) {
  if (c.early && DPR !== PRESS_DPR) {
    info[c.tag] = `not run: dpr ${DPR}, the gated press is judged at dpr ${PRESS_DPR}`;
    continue;
  }
  const load = c.early ? await quietLoad() : null;
  const { saveMs } = await openCase(c);
  await ev(pressScript(!!c.early));
  const done = await settled({ max: READY_MS + PLAY_MS, only: true, until: 'window.__rmp.done' });
  const p = await ev('({ ...window.__rmp })');
  const linked = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${p.at || 0}).map((x) => x.key)`);
  const moved = p.moved ? Math.round(p.moved - p.at) : null, long = p.long || [];
  // (a task at the first glide's end: the first frame read past its middle, so one this page's frame callbacks read
  // inside it after the app's or the next, has the thread on plane 1 or past it)
  const ends = ([at, ms]) => {
    const f = p.f.find(([t]) => t >= at + ms / 2);
    return !!f && f[1] >= 1 - 1e-6;
  };
  const builds = long.filter((x) => x[1] > BUILD_MS && !ends(x));
  const keys = await ev('window.__firstKeys ? window.__firstKeys.first.map((e) => [e.phase, e.by, e.k, e.t]) : null');
  const fresh = (keys || []).filter(([ph]) => ph === 'press').map(([, by, k]) => `${by} ${k}`);
  // (a key's program: its second field, the program's label)
  const prog = (k) => k.split('|')[1];
  const before = new Set((keys || []).filter(([ph]) => ph === 'load' || ph === 'rest').map(([, , k]) => prog(k)));
  const isNew = ([ph, by, k]) => ph === 'press' && /drawInverse/.test(by) && !before.has(prog(k));
  const newProgs = (keys || []).filter(isNew).map(([, by, k]) => `${by} ${k}`);
  const w = info[c.tag] = { saveMs, done: done.ok, moved, long, linked, builds, fresh, newProgs };
  if (c.early) Object.assign(w, { gated: p.gated, waited: p.at && p.pressed ? Math.round(p.at - p.pressed) : null });
  if (c.early) w.invWarmAtRelease = p.warmAt;
  if (c.early) ok(`${c.tag}: the press waits behind the gate (control)`, done.ok && p.gated, w);
  if (c.early) {
    // (each state first drawn from the release until the thread reaches plane 1, ms from the release; the program's
    // source hash and length in info)
    w.firsts = (keys || []).filter(([ph]) => ph === 'press')
      .map(([, by, k, t]) => ({ state: stateOf(by, k), at: Math.round(t - p.at), prog: k.split('|')[1] }));
    const other = w.firsts.filter((f) => !KNOWN_FIRST.includes(f.state));
    ok(`${c.tag}: no pipeline state is first drawn from the release until the thread reaches plane 1, but #3977's`,
      done.ok && Array.isArray(keys) && other.length === 0, other);
    for (const f of w.firsts.filter((f) => KNOWN_FIRST.includes(f.state))) {
      noCheck.push(`${c.tag}: ${f.state} first drawn ${f.at} ms after the release (#3977)`);
    }
  }
  if (c.early) {
    w.hung = p.hung;
    await drawnBy();
    const load1 = +os.loadavg()[0].toFixed(2), row = `${c.tag}: the gate lets the press go within ${c.gateMs} ms`
      + ' of the press, the page kept quiet (a ratchet; #3630)';
    const why = !TIMED ? `the bar is llvmpipe's, the pane draws with ${DRAWN_BY}`
      : load < LOAD_MAX && load1 < LOAD_MAX ? '' : `load ${load} / ${load1}, under ${LOAD_MAX}`;
    Object.assign(w, { load, load1 });
    if (!why) ok(row, done.ok && w.waited !== null && w.waited <= c.gateMs, w);
    else noCheck.push(`${row}: ${w.waited} ms (${why})`);
    const hangRow = `${c.tag}: the gate's wait never shows its hang message (SV.gate.hung)`;
    if (!why) ok(hangRow, done.ok && !p.hung, w);
    else {
      noCheck.push(`${hangRow}: hung ${p.hung}, ${w.waited} ms, load ${load} / ${load1}, drawn by ${DRAWN_BY} (#3974)`);
    }
    // (#3974's row 7: the longest time without progress in the wait, info on every renderer; on llvmpipe at most
    // c.stillMs; over SV_GATE_HANG_MS / 2 on any renderer, a question for #3974)
    w.stillMs = Math.round(p.still);
    const stillRow = `${c.tag}: the gate's wait goes at most ${c.stillMs} ms without progress (Σ done's new high; #3974)`;
    if (!why) ok(stillRow, done.ok && w.stillMs <= c.stillMs, w);
    else noCheck.push(`${stillRow}: ${w.stillMs} ms (${why})`);
    if (w.stillMs > STILL_ASK_MS) noCheck.push(`${c.tag}: ${w.stillMs} ms without progress, over ${STILL_ASK_MS} ms (SV_GATE_HANG_MS / 2): a question for #3974 (a cold build: #3558, #3503)`);
  }
  const at = c.early ? 'the gate lets it go' : 'Play pressed at the first ready frame';
  w.glideEnd = long.filter((x) => x[1] > BUILD_MS && ends(x)).map(([at, ms]) => `${ms} ms at +${at} ms`);
  if (c.note && w.glideEnd.length) w.note = c.note;
  // (a press before ready: the links after the gate lets it go are info, as Play's hold begins its later glides' links
  // while the first glide moves)
  if (!c.early) ok(`${c.tag}: no inverse program is linked after ${at}`, done.ok && linked.length === 0, w);
  ok(`${c.tag}: no inverse program is drawn for the first time after ${at}, until the thread reaches plane 1`,
    done.ok && Array.isArray(keys) && newProgs.length === 0, newProgs);
  if (DPR !== PRESS_DPR) {
    w.unjudged = `the move and the tasks: dpr ${DPR}, the numbers are dpr ${PRESS_DPR}'s`;
    continue;
  }
  if (c.moveMs) {
    ok(`${c.tag}: the press moves the thread within ${c.moveMs} ms`, done.ok && moved !== null && moved <= c.moveMs, w);
  }
  // (a press before ready: a task in the release frame over a state of #3977's first drawn in it is that state's
  // build, in noCheck until #3977 warms them; any other fails)
  const listed = c.early ? (w.firsts || []).filter((f) => KNOWN_FIRST.includes(f.state)) : [];
  const owners = ([a, d]) => (a <= FRAME_MS ? listed.filter((f) => f.at >= a && f.at <= a + d) : []);
  for (const x of builds.filter((x) => owners(x).length)) {
    noCheck.push(`${c.tag}: a task of ${x[1]} ms at +${x[0]} ms in the release frame, which first drew `
      + `${owners(x).map((f) => f.state).join('; ')} (#3977)`);
  }
  ok(`${c.tag}: no task over ${BUILD_MS} ms in the press's first glide (the first ${PRESS_WATCH_MS} ms)`,
    done.ok && Array.isArray(p.long) && builds.every((x) => owners(x).length > 0), w);
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, noCheck, info };
