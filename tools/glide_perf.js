#!/usr/bin/env node
'use strict';
// Glide frame times of the steps view, scene by scene (#2737): how long a glide waits before it moves, the intervals of the
// frames it shows, the main thread's time in each frame and the GPU's, and the GL calls a frame makes.
//
//   node tools/glide_perf.js [--dist DIR | --url URL] [--scenes a,b,...] [--reps N] [--dpr N] [--sync 0|1] [--setup EXPR]
//                            [--until EXPR] [--read EXPR] [--prof] [--scale F] [--core carry|still] [--label L]
//                            [--out FILE]
//   node tools/glide_perf.js --frames [--scales f,f,...] [--centre x,y] [--half MS] [--shots DIR] [--dist DIR | --url URL]
//                            [--scenes ...] [--dpr N] [--setup EXPR] [--label L] [--out FILE]
//
// --dist DIR   a built dist/ (python3 build.py), served by this script on a free port; the default is the checkout's dist/.
// --url URL    the base of a page server that serves dist/ instead, e.g. http://localhost:8793/ (test.html is opened under it).
//              The page must be test.html: the published page has no test hooks (__cmwSteps), which the glides go through.
// --scenes     the scenes below, comma-separated (default poly,rat,def,pull,land,defin,rat12,rat16)
// --reps N     measured glide pairs per scene, plane 0 -> last -> 0 (default 3), after one warm pair
// --dpr N      the device pixel ratio (default 1; 2 for a Retina Mac's)
// --phone      the phone's window, 390 x 844 css px, mobile (the steps_* suites' phone); else the desk's 1440 x 900
// --sync 1     (default) each frame that drew ends with the perf suite's 1-px readPixels, so the GPU's time is the frame's gpu
//              and the main thread's is its cpu; --sync 0 leaves the browser's own pacing (gpu reads 0)
// --setup EXPR a page expression evaluated once the scene is open and settled, before the glides, e.g.
//              "__cmwSteps({ ahead: { cost: 1 } })" (a chain's render-ahead cost pinned under AHEAD_MS: its glides play live and
//              no probe runs), "__cmwHideStrokes(true)" (no outlines or pulled-back regions)
// --until EXPR a page expression waited for (at most 180 s) after --setup, before the glides: e.g. a table or program the
//              glides should find ready ("__cmwSteps().ready.ready")
// --read EXPR  a page expression read after each scene's glides, kept as probe.read (e.g. "GLR.bandWalks")
// --prof       a V8 CPU profile over the glides, <label>.<scene>.cpuprofile beside --out (open it in Chrome's DevTools)
// --scale F    the glides at F times the scene's own srcView scale, about its centre (default 1), as --frames' --scales zoom
//              (tools/glide_scoreboard.js's columns: 0.25, 1, 4); the Landscape (land, polyland) keeps its own camera, so its
//              rows are at 1 whatever F is, and each result says the scale it ran at (scale)
// --core still the glides drawn by the classic core where it can draw them (#3441: __cmwSteps({ glideCore: 'still' }),
//              set before --setup): the window of the plane a glide leaves, coloured through the glide's map; each
//              result's classic is the frames it drew over the measured glides and those it left to the carry core
//              by reason (classicCount), and meta.core says the core; tools/glide_scoreboard.js's classic column.
//              Default carry
// --label L    the name of this run in the output lines (default: the name of the folder that holds dist/, e.g. a worktree's;
//              'url' with --url)
// --out FILE   the results as JSON (per scene: the rows below, gl: calls per frame, seq: each glide's frame ms, probe: the
//              render-ahead state at the end: the chain's cost, its plan, the last motion's frames drawn ahead and the probe's log,
//              and half: the half-resolution governor's frames at each size, __cmwSteps().half, where the build has it; perFrame:
//              each glide's shown intervals, places, drawn-frame intervals and the governor's readings, frame by frame, the shown
//              interval vint[k] ending at the place xs[k + 1]: perFrame below)
// --frames     the smoothness check instead of the timings (tools/glide_frames.js, #2826): per scene and srcView scale, a glide
//              0 -> last plane and back at a fixed glide clock (1/60 s a frame), every frame of the left pane read, and its breaks
//              reported: pops (a one-frame spike of the change per unit of x), still changes (the picture changes while x does
//              not: a renderer or a layer switching at the glide's ends), strobe runs (zoomed far in), half/full switches and
//              specks; a verdict smooth / steps / breaks / too little change per glide (glide_frames.js's header). The
//              Landscape (land) is read at its own camera only. No time is read: lavapipe serves.
// --scales     --frames: the srcView scales, as factors of the scene's own (default 0.25,1,4,20,40,200)
// --centre x,y --frames: the point the scales zoom about (default the scene's centre), e.g. a pole: --centre 0,1 for rat's i
// --half MS    --frames: the half-resolution governor's frame reading pinned at MS (#2801: under the fixed glide clock it is
//              off, so its switches show only with --half; over the budget, 14, it draws half frames, e.g. --half 40)
// --shots DIR  --frames: the frames about each flagged one, as PNG at half size, <scene>.x<scale>.<to>.<frame>.png
// The browser is the perf suite's (test/regress/perf/cdp.js: Chrome, with the platform's ANGLE back end, Metal on a Mac; CMW_ANGLE
// and CMW_CHROME_ARGS as there), 1440 x 900, one fresh profile per run. Its timings are only comparable on a quiet machine.
//
// One line per scene:
//   WAIT first / med / max   ms from the press (__cmwSteps({ go })) to the first frame whose place moved: the page's first glide,
//                            then the median and the longest over the measured glides
//   motion                   ms from that frame to the last place shown (the median glide)
//   shown int p50 / p95 / max  ms between frames whose place moved: what the eye sees
//   fr                       frames drawn over the measured glides; int: rAF intervals of those frames
//   cpu / gpu p50 / p95      the main thread's ms in rAF callbacks, and the 1-px sync's ms (--sync 1), per frame that drew; a wait
//                            for the GPU inside the frame (a readback, a synchronous query; which calls wait depends on the browser)
//                            counts in cpu, so read their sum as the frame's cost and gpu as what was left at its end
//   gl/frame                 draws, uniform calls, buffer and texture uploads (KB), readPixels (the sync's included), getError,
//                            getParameter (the reads that go to the GPU process / every read: tools/glide_kit.js's
//                            PAGE_SIDE_PARAMS; dj: the timer poll's GPU_DISJOINT_EXT reads), checkFramebufferStatus,
//                            isEnabled (answered in the page), getProgramParameter and getShaderParameter, framebuffer
//                            binds, programs used, fence waits, per frame
// Scenes (each a saved page, opened in the steps view):
//   poly   z², then z + 0.2·z̄ (no inverse plan: carried meshes), a disc         rat    (z² − 1)/(z² + 1), a disc
//   def    the default example (strip -> exp -> Möbius), Everywhere            defin  the same, Inside regions
//   pull   shapes on planes 1-3 pulled back to z (the perf suite's stages3)     land   the default example on the Landscape
//   gamma  Γ alone, Everywhere                                                  gammad Γ with a disc, Inside regions
//   zeta   z + 0.3 -> 1/z -> e^z -> ζ, Everywhere (ζ has no inverse plan: its glide draws the carried meshes, read on
//          plane 3, #2862), at x1;  zeta4  the same at x4
//   polyland  poly on the Landscape
//   dh     the Douady–Hubbard map, N 64, with a disc (steps_glide_warm's scene), Everywhere: a NEWT glide, whose roots pass resumes
//          from the frame before's at its stage (floor(32 x) on its step): perFrame's xs give each frame's (#3101)
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { BASE, sceneState } = require(path.join(ROOT, 'test', 'regress', 'perf', 'scenes.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const Frames = require('./glide_frames.js');
const { SEASONG } = require(path.join(ROOT, 'src', 'seasong.js'));

// (the zeta and zeta4 scenes' chain)
const ZETA_STEPS = [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }];
// the scenes run when --scenes is not given: the six of #2737's report (tools/glide_scoreboard.js's rows)
const DEFAULT_SCENES = ['poly', 'rat', 'def', 'pull', 'land', 'defin', 'rat12', 'rat16'];
// the saved pages: def and pull are the perf suite's scenes (default, stages3); poly and rat are this tool's own
const SC = {
  poly: { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } },
  rat: { shapes: [{ id: 's1', kind: 'disc', c: [0.3, 0.2], r: 0.8 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } },
  gamma: { shapes: [], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } },
  zeta: { shapes: [], steps: ZETA_STEPS, srcView: { cx: 0, cy: 0, s: 60 } },
  zeta4: { shapes: [], steps: ZETA_STEPS, srcView: { cx: 0, cy: 0, s: 240 } },
  gammad: { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9 }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } },
  dh: { shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8 }], steps: [{ type: 'dh', params: { N: 64 }, on: true }], srcView: { cx: 0, cy: 0, s: 90 } },
  // (#2320's span scenes: z³ − 3z then √, and √ then log, coloured by their last plane; their glide All at once is one
  // span, --setup "__cmwSteps({ order: 'all' })")
  span: { shapes: [], steps: [{ type: 'custom', params: { expr: 'z^3-3z', cut: 180 }, on: true }, { type: 'root', params: { n: 2, cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 300 } },
  // (#3514's scene, steps_glide_sector_alone's third: ∛z then exp, a disc of plane 2, its glides Inside regions as cbexpin)
  cbexp: { shapes: [{ id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }], steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'exp', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 240 } },
  // (steps_glide_sector_alone's fourth and second: √z then exp, the disc of cbexp, and ∛z then sin, a disc at
  // 0.5 + 0.3i; their glides Inside regions as sqexpin and cbsinin, and the latter's Everywhere as cbsinall, the glide
  // ratchet's: its first frames walk sin's far members, #3952)
  sqexp: { shapes: [{ id: 's2', kind: 'disc', c: [1, 0.5], r: 0.4, stage: 2 }], steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }, { type: 'exp', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 240 } },
  cbsin: { shapes: [{ id: 's2', kind: 'disc', c: [0.5, 0.3], r: 0.4, stage: 2 }], steps: [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }], srcView: { cx: 0, cy: 0, s: 240 } },
  spanlog: { shapes: [], steps: [{ type: 'root', params: { n: 2, cut: 180 }, on: true }, { type: 'log', params: { cut: 180, k: 0 }, on: true }], srcView: { cx: 0, cy: 0, s: 75 } },
  // (#2558's rows: the rationals (z^d + z)/(z^2 + 2) of degree 12 and 16, by Aberth's roots up to the rational cap
  // InvOps.NEWT_RAT_MAX, over steps_glide_look's disc at 270 px a unit; their glides Everywhere as rat12 and rat16)
  rat12: { shapes: [{ id: 's1', kind: 'disc', c: [0.5, 0.3], r: 0.6 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^{12}+z}{z^2+2}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 270 } },
  rat16: { shapes: [{ id: 's1', kind: 'disc', c: [0.5, 0.3], r: 0.6 }], steps: [{ type: 'custom', params: { expr: '\\frac{z^{16}+z}{z^2+2}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 270 } },
  // (#3898's scene: example 15, the Mountain King (src/seasong.js), its two laps of the circle, Inside regions as mkin;
  // its last glide's step is a formula read as a chain, whose formula part has branch cuts)
  mk: { shapes: [{ id: 's1', kind: 'curve', pts: SEASONG.pts, song: true }], steps: SEASONG.steps.map((st) => Object.assign({}, st, { on: true })), srcView: SEASONG.view },
  // (#4044's row: the Mountain King's chain at its example's view, its glides Everywhere as king)
  king: { shapes: [], steps: require(path.join(ROOT, 'src', 'seasong.js')).SEASONG.steps.map((st) => ({ type: st.type, params: Object.assign({}, st.params), on: true })), srcView: { cx: 0, cy: 0, s: 380 } },
  // (#4043's scenes: the polynomials z^3 - 2z + 1 and (z - 1)^2 (z + 2)(z - 3), whose glides are the closed forms' RAT3
  // and RAT4 ops between affine maps, over the disc of rat12 at 270 px a unit; their glides Everywhere as rat3 and rat4)
  rat3: { shapes: [{ id: 's1', kind: 'disc', c: [0.5, 0.3], r: 0.6 }], steps: [{ type: 'poly', params: { co: '1, 0, -2, 1' }, on: true }], srcView: { cx: 0, cy: 0, s: 270 } },
  rat4: { shapes: [{ id: 's1', kind: 'disc', c: [0.5, 0.3], r: 0.6 }], steps: [{ type: 'poly', params: { co: '1, -3, -3, 11, -6' }, on: true }], srcView: { cx: 0, cy: 0, s: 270 } },
};
const PERF_SCENE = { def: 'default', pull: 'stages3' };
// a run: [the saved page, the surface ('plane' or 'land'), the scope]
const RUNS = {
  poly: ['poly', 'plane', 'all'], rat: ['rat', 'plane', 'all'], def: ['def', 'plane', 'all'], pull: ['pull', 'plane', 'all'],
  defin: ['def', 'plane', 'in'], land: ['def', 'land', 'all'], polyland: ['poly', 'land', 'all'],
  gamma: ['gamma', 'plane', 'all'], gammad: ['gammad', 'plane', 'in'], zeta: ['zeta', 'plane', 'all'], zeta4: ['zeta4', 'plane', 'all'], dh: ['dh', 'plane', 'all'],
  rat12: ['rat12', 'plane', 'all'], rat16: ['rat16', 'plane', 'all'], mkin: ['mk', 'plane', 'in'], king: ['king', 'plane', 'all'], rat3: ['rat3', 'plane', 'all'], rat4: ['rat4', 'plane', 'all'],
  cbexpin: ['cbexp', 'plane', 'in'], sqexpin: ['sqexp', 'plane', 'in'], cbsinin: ['cbsin', 'plane', 'in'], cbsinall: ['cbsin', 'plane', 'all'], spanland: ['span', 'land', 'all'], spanlogland: ['spanlog', 'land', 'all'],
};
const stateOf = (run) => { const k = RUNS[run][0]; return PERF_SCENE[k] ? sceneState(PERF_SCENE[k]) : Object.assign({}, BASE, SC[k]); };

// GL call counters and the place sampler (tools/glide_kit.js), installed before the perf suite's inject.js
const { COUNT } = require('./glide_kit.js');
const OPEN_WAIT = require('./lib/open_wait.js');
const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');

const q = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))]; };
const r1 = (x) => Math.round(x * 10) / 10;
// each glide's frames one by one: xs, the glide's place at each frame whose place moved (to 0.001); vint, the shown intervals,
// one fewer than xs (vint[k] ends at the frame of xs[k + 1]); ints, the intervals of the frames that drew; reads, the
// half-resolution governor's own readings (__cmwSteps().half.log: t from the glide's first reading, int and gpu the ms it read,
// over and under its verdict, lv the level it was read at, level the level the frame was drawn at, after the reading and the
// floor), null on a build without the log
const perFrame = (G) => G.map((g) => ({ vint: g.vint.map(r1), xs: (g.xs || []).map((x) => Math.round(x * 1000) / 1000), ints: g.ints.map(r1),
  reads: g.reads && g.reads.map((x, i, a) => ({ t: r1(x.t - a[0].t), int: x.int == null ? null : r1(x.int), gpu: x.gpu == null ? null : r1(x.gpu), over: x.over, under: x.under, lv: x.lv, level: x.level })) }));

// the page base (a served dist or --url) for the options o -> { base, close }
async function pageBase(o) {
  if (o.url) return { base: o.url.endsWith('/') ? o.url : o.url + '/', close: () => {} };
  const dist = path.resolve(o.dist || path.join(ROOT, 'dist'));
  if (!fs.existsSync(path.join(dist, 'test.html'))) throw new Error(`no test.html in ${dist}: run python3 build.py`);
  const { server, base } = await serve(dist);
  return { base, close: () => server.close() };
}
let nsN = 0;
// opens run `run` on browser B (its saved page under a fresh namespace) and waits for its hooks and a quiet page -> nothing
async function openRun(B, base, run) {
  const ns = `glideperf${process.pid}_${++nsN}`;
  const own = await B.addInit(OPEN_WAIT.INIT);
  const seed = await B.addInit(`if (new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(stateOf(run)))}); } catch (e) {} }`);
  await B.nav(`${base}test.html?ns=${ns}`);
  await B.removeInit(seed);
  await B.removeInit(own);
  await OPEN_WAIT.waitOpen(B, 'typeof __cmwSteps === "function" && __perf.draws > 0', { timeout: 60000 });
}
// the expression that is true while the steps view glides
const MOVING = '__cmwSteps().moving';
// opens run `run` on browser B, puts the steps view on its surface and scope at plane 0 and waits (at most 90 s) for the
// Play gate's prepared chain -> go(to): starts the glide to plane `to` (0, or 'last': the chain's last plane)
async function stepsScene(B, base, run) {
  const [, surf, scope] = RUNS[run];
  await openRun(B, base, run);
  await settle(B);
  await B.ev(`__cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true }), 1`);
  await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
  return (to) => B.ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`);
}
// puts run `run`'s plane at f times its saved srcView scale, about its saved centre or about `centre` ([x, y]), for
// --scale here and --frames' --scales (glide_frames.js) -> the scale the glides run at: 1 on the Landscape, which keeps
// its own camera and is left as it is
async function zoomRun(B, run, f, centre = null) {
  if (RUNS[run][1] === 'land') return 1;
  const v = stateOf(run).srcView;
  await B.ev(`(__cmwSet('srcView', ${JSON.stringify({ cx: centre ? centre[0] : v.cx, cy: centre ? centre[1] : v.cy, s: v.s * f })}), 1)`);
  return f;
}
// the classic core's counts (19-steps-classic.js), read before and after the measured glides; a build without the
// hook reads null
const CLASSIC = '(() => { const c = __cmwSteps().classic; return c ? { drawn: c.drawn, fell: c.fell } : null; })()';
// the classic core's frames over the measured glides: its counts after them (b) less those before (a), each reason with
// frames left to the carry core kept; an error where the build has no hook
function classicCount(a, b) {
  if (!a || !b) return { error: 'the build has no classic core hook (__cmwSteps().classic)' };
  const fell = {};
  for (const [why, n] of Object.entries(b.fell || {})) if (n - ((a.fell || {})[why] || 0) > 0) fell[why] = n - ((a.fell || {})[why] || 0);
  return { drawn: b.drawn - a.drawn, fell };
}
// the expression that is true once the steps view rests with the Play gate's chain prepared
const READY = '(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()';
// waits (at most maxMs) for a page with no GL draw for 800 ms and no busy job (__cmwJobsBusy: read, never set; a build
// without it reads none)
async function settle(B, maxMs = 30000) {
  const t0 = Date.now();
  for (;;) {
    const st = await B.ev('(() => ({ quiet: performance.now() - __perf.lastActT, busy: typeof __cmwJobsBusy === "function" ? !!__cmwJobsBusy() : false }))()');
    if ((st.quiet > 800 && !st.busy) || Date.now() - t0 > maxMs) return;
    await sleep(100);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const o = { dist: opt('dist', null), url: opt('url', null) };
  const scenes = opt('scenes', DEFAULT_SCENES.join()).split(',');
  for (const s of scenes) if (!RUNS[s]) throw new Error(`no scene ${s}: ${Object.keys(RUNS).join(', ')}`);
  const FRAMES = argv.includes('--frames'), SCALES = opt('scales', '0.25,1,4,20,40,200').split(',').map(Number), CENTRE = opt('centre', null), SHOTS = opt('shots', null), HALF = opt('half', null);
  const REPS = +opt('reps', '3'), SCALE = +opt('scale', '1'), DPR = +opt('dpr', '1'), SYNC = opt('sync', '1') === '1', SETUP = opt('setup', ''), CORE = opt('core', 'carry'), UNTIL = opt('until', ''), READ = opt('read', ''), PROF = argv.includes('--prof');
  if (CORE !== 'carry' && CORE !== 'still') throw new Error(`--core ${CORE}: carry or still`);
  const OUT = opt('out', null), LABEL = opt('label', o.url ? 'url' : path.basename(path.dirname(path.resolve(o.dist || path.join(ROOT, 'dist')))));
  const { base, close } = await pageBase(o);
  const PHONE = argv.includes('--phone');
  const B = await launch({ inject: COUNT + '\n' + INJECT, dpr: DPR, kit: true, ...(PHONE ? { width: 390, height: 844, mobile: true } : {}) });
  const renderer = await B.renderer('?');
  const out = { meta: { label: LABEL, phone: PHONE, dpr: DPR, sync: SYNC, reps: REPS, scale: SCALE, core: CORE, setup: SETUP, chrome: B.version.product, renderer, base } };
  console.error(`[glide_perf] ${B.version.product}; ${renderer}; dpr ${DPR}; sync ${SYNC ? 1 : 0}`);
  try {
    if (FRAMES) {
      for (const key of scenes) {
        try {
          const res = out[key] = await Frames.check(B, base, key, SCALES, { openRun, settle, stateOf, zoomRun, READY, RUNS }, { setup: SETUP, shots: SHOTS, half: HALF, centre: CENTRE && CENTRE.split(',').map(Number) });
          for (const f of Object.keys(res)) for (const to of ['last', 0]) console.log(`${LABEL} ${key} x${f} ->${to}: ${Frames.line(res[f][to])}`);
        } catch (e) {
          out[key] = { error: String(e).slice(0, 300) };
          console.log(`${LABEL} ${key}: ERROR ${String(e).slice(0, 300)}`);
        }
      }
    } else for (const key of scenes) {
      const t0 = Date.now();
      try {
        const go = await stepsScene(B, base, key);
        const scale = SCALE === 1 ? 1 : await zoomRun(B, key, SCALE);
        if (scale !== 1) await B.until(READY, 180000, 250).catch(() => {});
        if (CORE === 'still') await B.ev("(__cmwSteps({ glideCore: 'still' }), 1)");
        if (SETUP) await B.ev(SETUP);
        if (UNTIL) await B.until(UNTIL, 180000, 250);
        await settle(B);
        const openMs = Date.now() - t0;
        // one glide to plane `to`: its frames (inject.js's), its sampled places and its GL calls
        const glide = async (to) => {
          const gl0 = await B.ev('Object.assign({}, __glc)');
          await B.ev('__sampStart(__cmwSvX)');
          // (the half-resolution governor's readings of this glide: its log emptied; a build without the hook ignores it)
          await B.ev('(__cmwSteps({ halfLog: true }), 1)');
          const a = await B.ev(`(__perf.sync = ${SYNC}, performance.now())`);
          await go(to);
          await B.until(`!(${MOVING})`, 60000, 16);
          const b = await B.ev('performance.now()');
          const smp = await B.ev('__sampStop()');
          const gl1 = await B.ev('Object.assign({}, __glc)');
          const reads = await B.ev('(h => (h && h.log) || null)(__cmwSteps().half)').catch(() => null);
          const fr = await B.ev(`__perf.frames.filter((f) => f.ts >= ${a} - 1 && f.t0 <= ${b}).map((f) => [f.ts, f.t0, f.t1, f.cpu, f.gpu, f.draws])`);
          // (the frames that drew)
          const drawn = fr.filter((f) => f[5] > 0 || f[3] > 1.5);
          const ints = [];
          for (let i = 1; i < drawn.length; i++) ints.push(drawn[i][0] - drawn[i - 1][0]);
          let mv = -1;
          const vis = [];
          const xs = [];
          for (let i = 1; i < smp.length; i++) if (smp[i][1] !== smp[i - 1][1]) { if (mv < 0) mv = smp[i][0] - a; vis.push(smp[i][0]); xs.push(smp[i][1]); }
          const vint = [];
          for (let i = 1; i < vis.length; i++) vint.push(vis[i] - vis[i - 1]);
          const gl = {};
          for (const k of Object.keys(gl1)) gl[k] = gl1[k] - gl0[k];
          return { wait: mv, vint, xs, mdur: vis.length ? vis[vis.length - 1] - a - mv : 0, n: drawn.length, ints, cpu: drawn.map((f) => f[3]), gpu: drawn.map((f) => f[4]), gl, reads };
        };
        const first = await glide('last');
        await settle(B, 10000);
        await glide(0);
        await settle(B, 10000);
        if (PROF) await B.send('Profiler.enable'), await B.send('Profiler.setSamplingInterval', { interval: 200 }), await B.send('Profiler.start');
        const G = [], cl0 = CORE === 'still' ? await B.ev(CLASSIC) : null;
        for (let i = 0; i < REPS; i++) { G.push(await glide('last')); await settle(B, 8000); G.push(await glide(0)); await settle(B, 8000); }
        if (PROF) {
          const { profile } = await B.send('Profiler.stop');
          fs.writeFileSync(path.join(path.dirname(path.resolve(OUT || 'x')), `${LABEL}.${key}.cpuprofile`), JSON.stringify(profile));
        }
        const classic = CORE === 'still' ? classicCount(cl0, await B.ev(CLASSIC)) : undefined;
        const all = (k) => G.flatMap((g) => g[k]);
        const nfr = G.reduce((s, g) => s + g.n, 0);
        const glPer = {};
        for (const k of Object.keys(G[0].gl)) glPer[k] = r1(G.reduce((s, g) => s + g.gl[k], 0) / Math.max(1, nfr));
        const res = {
          scale, openMs, firstWait: r1(first.wait), wait50: r1(q(G.map((g) => g.wait), 0.5)), waitMax: r1(Math.max(...G.map((g) => g.wait))), mdur: r1(q(G.map((g) => g.mdur), 0.5)),
          vint50: r1(q(all('vint'), 0.5)), vint95: r1(q(all('vint'), 0.95)), vintMax: r1(Math.max(0, ...all('vint'))),
          frames: nfr, int50: r1(q(all('ints'), 0.5)), int95: r1(q(all('ints'), 0.95)),
          cpu50: r1(q(all('cpu'), 0.5)), cpu95: r1(q(all('cpu'), 0.95)), gpu50: r1(q(all('gpu'), 0.5)), gpu95: r1(q(all('gpu'), 0.95)),
          gl: glPer, seq: G.map((g) => g.gpu.map((x, i) => r1(x + g.cpu[i]))), perFrame: perFrame(G),
          probe: await B.ev(`(() => { const s = __cmwSteps(); return { cost: s.aheadCost, plan: s.aheadPlan, ahead: s.ahead, probe: s.aheadProbe, half: s.half${READ ? `, read: (${READ})` : ''} }; })()`).catch(() => null),
          classic,
          exceptions: B.logs().filter((l) => l.t === 'EXC').map((l) => l.m).slice(0, 3),
        };
        out[key] = res;
        console.log(`${LABEL} ${key}${scale === 1 ? '' : ` x${scale}`}: WAIT first ${res.firstWait} med ${res.wait50} max ${res.waitMax} | motion ${res.mdur} ms, shown int ${res.vint50}/${res.vint95} max ${res.vintMax} || fr ${nfr} | int ${res.int50}/${res.int95} | cpu ${res.cpu50}/${res.cpu95} gpu ${res.gpu50}/${res.gpu95} | gl/frame draw ${glPer.draw} uni ${glPer.uniform} buf ${glPer.bufferData}+${glPer.bufferSubData} ${Math.round(glPer.bufBytes / 1024)}KB tex ${glPer.texImage}+${glPer.texSub} ${Math.round(glPer.texBytes / 1024)}KB rp ${glPer.readPixels} err ${glPer.getError} gp ${glPer.getParameter}/${glPer.getParameterAll} dj ${glPer.disjointReads} fbs ${glPer.checkFramebufferStatus} isEn ${glPer.isEnabled} pp ${glPer.getProgramParameter} sp ${glPer.getShaderParameter} fb ${glPer.bindFramebuffer} prog ${glPer.useProgram} wait ${glPer.clientWait}${classic ? ` | classic ${classic.error || `${classic.drawn} drawn${Object.entries(classic.fell).map(([w, n]) => `, ${n} ${w}`).join('')}`}` : ''}`);
      } catch (e) {
        out[key] = { error: String(e).slice(0, 300) };
        console.log(`${LABEL} ${key}: ERROR ${String(e).slice(0, 300)}`);
      }
    }
  } finally {
    await B.close();
    close();
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
}

module.exports = { SC, RUNS, BASE, MOVING, DEFAULT_SCENES, classicCount, stateOf, serve, pageBase, openRun, stepsScene, settle, perFrame };
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
