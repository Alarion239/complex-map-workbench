#!/usr/bin/env node
'use strict';
// The Mac row for #3398 (#3243 step A, rvC's cost gate): the glide frame's time on the Landscape, base against head.
// √ then log (glide_perf.js's spanlog chain), Im heights, the step glide 1 → 2 held at u ½, at s 75 (the default zoom), ×¼
// (s 18.75) and ×⅛ (s 9.375), "sheets ±" 1 and 2. For each build the frame is redrawn every frame (the place moved by
// 1e-7 each time) and the perf kit's GPU-synchronised frame records are read (test/regress/perf/inject.js: cpu, the
// main thread's rAF time, and gpu, the 1-pixel readPixels that waits for the GPU); the row is the median of cpu + gpu
// over FRAMES frames after WARM frames, with the surfaces drawn (the carried surface, its sheet copies and seams) and the
// frame's WebGL draw calls.
//
//   node mac_row_3398.js [--repo DIR] [--out DIR] [--base SHA] [--head SHA] [--frames 16] [--warm 4]
//
// --repo   a checkout whose objects hold both commits (the row fetches them) and whose node_modules are used
//          (default: the current directory)
// --out    where everything goes (default: <repo>/.ci/mac_row_3398): wt-base/ and wt-head/ (detached worktrees, removed
//          at the end), row.json, row.md and run.log
// --base   default 379180acb (#3318's head, the build before step A); --head default 33d303f4f (#3398's head)
// The browser is the perf suite's (test/regress/perf/cdp.js): on the Mac, Chrome draws with Metal unless CMW_ANGLE says
// otherwise; row.md names the renderer that drew.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const REPO = path.resolve(opt('repo', process.cwd()));
const OUT = path.resolve(opt('out', path.join(REPO, '.ci', 'mac_row_3398')));
const BUILDS = [['base', opt('base', '379180acb')], ['head', opt('head', '33d303f4f')]];
const FRAMES = +opt('frames', '16'), WARM = +opt('warm', '4');
const SCENES = [['s75', 75, 2], ['q_w1', 18.75, 1], ['q_w2', 18.75, 2], ['e_w1', 9.375, 1], ['e_w2', 9.375, 2]];
const git = (...a) => execFileSync('git', a, { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
fs.mkdirSync(OUT, { recursive: true });
const logf = path.join(OUT, 'run.log');
const log = (s) => { fs.appendFileSync(logf, s + '\n'); console.error(s); };

// one build's rows: a detached worktree at sha, built, measured with its own perf kit and its own dist
async function measure(name, sha) {
  const wt = path.join(OUT, 'wt-' + name);
  if (fs.existsSync(wt)) git('worktree', 'remove', '--force', wt);
  git('worktree', 'add', '--detach', wt, sha);
  try {
    const nm = path.join(wt, 'node_modules');
    if (!fs.existsSync(nm)) fs.symlinkSync(path.join(REPO, 'node_modules'), nm);
    execFileSync('python3', ['build.py'], { cwd: wt, stdio: ['ignore', 'pipe', 'pipe'] });
    const P = require(path.join(wt, 'tools', 'glide_perf.js'));
    const { launch, sleep } = require(path.join(wt, 'test', 'regress', 'perf', 'cdp.js'));
    const { COUNT } = require(path.join(wt, 'tools', 'glide_kit.js'));
    const INJECT = fs.readFileSync(path.join(wt, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
    const { base, close } = await P.pageBase({ dist: path.join(wt, 'dist') });
    const B = await launch({ inject: COUNT + '\n' + INJECT, dpr: 1 });
    const out = { sha: git('rev-parse', sha), chrome: B.version.product, rows: {} };
    try {
      out.renderer = await B.ev('(() => { try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (e) { return null; } })()');
      log(`[${name}] ${out.sha.slice(0, 9)}: ${out.chrome}; ${out.renderer}`);
      for (const [key, s, W] of SCENES) {
        const ns = `macrow${process.pid}_${name}_${key}`;
        const st = Object.assign({}, P.BASE, P.SC.spanlog, { srcView: { cx: 0, cy: 0, s }, sheetW: W });
        const seed = await B.addInit(`if (new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(st))}); } catch (e) {} }`);
        await B.nav(`${base}test.html?ns=${ns}`);
        await B.removeInit(seed);
        await B.until('typeof __cmwSteps === "function" && __perf.draws > 0', 60000);
        await P.settle(B);
        await B.ev(`(__cmwSet('lines', false), __cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }), 1)`);
        await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
        await P.settle(B);
        await B.ev('((document.querySelector(\'#heightSeg button[data-v="im"]\') || {}).click?.(), 1)');
        await P.settle(B);
        await B.ev('(__cmwSteps({ span: null, go: 2, now: true }), 1)');
        await P.settle(B);
        await B.ev('(__cmwSteps({ span: null, x: 1.5 }), 1)');
        await P.settle(B, 60000);
        // (the frame redrawn every frame: the place moved by 1e-7 and back; each frame's record read once it is in)
        await B.ev('(__perf.sync = true, 1)');
        const recs = [];
        for (let i = 0; i < WARM + FRAMES; i++) {
          const n0 = await B.ev('__perf.frames.length');
          await B.ev(`(__cmwSteps({ x: ${i % 2 ? 1.5 + 1e-7 : 1.5} }), 1)`);
          await B.until(`__perf.frames.slice(${n0}).some((f) => f.draws > 0)`, 60000, 4);
          const f = await B.ev(`(() => { const f = __perf.frames.slice(${n0}).find((x) => x.draws > 0); return [f.cpu, f.gpu, f.draws]; })()`);
          if (i >= WARM) recs.push(f);
          await sleep(20);
        }
        const med = (a) => { const s2 = a.slice().sort((x, y) => x - y); return Math.round(10 * s2[s2.length >> 1]) / 10; };
        const c = await B.ev('(() => { const c = __cmwLandCarry() || {}, cp = c.sheetCopies || []; return { u: c.u, sheets: cp.filter((q) => !q.seam).length, seams: cp.filter((q) => q.seam).length }; })()');
        const row = out.rows[key] = { s, W, u: c.u, surfaces: c.sheets + c.seams + 1, sheets: c.sheets, seams: c.seams,
          ms: med(recs.map((f) => f[0] + f[1])), cpu: med(recs.map((f) => f[0])), gpu: med(recs.map((f) => f[1])), drawCalls: med(recs.map((f) => f[2])),
          min: Math.round(10 * Math.min(...recs.map((f) => f[0] + f[1]))) / 10, max: Math.round(10 * Math.max(...recs.map((f) => f[0] + f[1]))) / 10, n: recs.length };
        log(`[${name}] ${key}: ${JSON.stringify(row)}`);
      }
    } finally {
      await B.close();
      close();
    }
    return out;
  } finally {
    git('worktree', 'remove', '--force', wt);
  }
}

(async () => {
  const res = {};
  for (const [name, sha] of BUILDS) res[name] = await measure(name, sha);
  fs.writeFileSync(path.join(OUT, 'row.json'), JSON.stringify(res, null, 1));
  const label = { s75: 's 75 (default), sheets ±2', q_w1: '×¼, sheets ±1', q_w2: '×¼, sheets ±2', e_w1: '×⅛, sheets ±1', e_w2: '×⅛, sheets ±2' };
  const lines = [`Drawn by: ${res.head.renderer} (${res.head.chrome}). Base ${res.base.sha.slice(0, 9)}, head ${res.head.sha.slice(0, 9)}. Frozen at u ½, median of ${FRAMES} GPU-synchronised frames (cpu + gpu ms).`, '',
    '| scene | surfaces, base → head | ms/frame, base → head | ratio | gpu ms, base → head |', '|---|---|---|---|---|'];
  for (const [key] of SCENES) {
    const b = res.base.rows[key], h = res.head.rows[key];
    lines.push(`| ${label[key]} | ${b.surfaces} → ${h.surfaces} | ${b.ms} → ${h.ms} | ${(h.ms / b.ms).toFixed(2)} | ${b.gpu} → ${h.gpu} |`);
  }
  fs.writeFileSync(path.join(OUT, 'row.md'), lines.join('\n') + '\n');
  console.log(lines.join('\n'));
  console.log(`written to ${OUT}`);
})().catch((e) => { log(String(e && e.stack || e)); process.exit(1); });
