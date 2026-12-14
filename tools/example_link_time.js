#!/usr/bin/env node
'use strict';
// How long an example's inverse programs take to link and to be ready (#3453): the steps view, one example opened with its scope
// Everywhere, the time from the example's adoption until every link has landed and the Play set is ready, and each inverse program's
// size and link wait (GLR.profile: the page's own log of the links it made, ?glprof). One run per build, so that a change to the
// inverse programs is read as two numbers on the same machine: run it on a build of the base and one of the head, with the same renderer
// (the pass prints it). On Direct3D the link waits are FXC's.
//
//   node tools/example_link_time.js [--dist DIR] [--example N] [--rounds R] [--out FILE]
// --example   the example's index (__cmwExample), 15 the Mountain King (default), 4 ... see ci/steps_scenes.js exampleNames
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DIST = path.resolve(opt('dist', path.join(ROOT, 'dist')));
const EXAMPLE = +opt('example', '15');
const ROUNDS = Math.max(1, +opt('rounds', '3') || 1);
const OUT = path.resolve(opt('out', path.join(ROOT, '.ci', 'example_link_time.json')));
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

(async () => {
  const { server, base } = await serve(DIST);
  const runs = [];
  let renderer = '';
  try {
    for (let i = 0; i < ROUNDS; i++) {
      const B = await launch({ width: 1440, height: 900, dpr: 1 });
      try {
        await B.nav(`${base}test.html?glprof&view=steps&ns=elt${Date.now()}`);
        await B.until('typeof __cmwSteps === "function" && !!window.GLR', 180000, 100);
        if (!renderer) renderer = await B.ev(`(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })()`);
        await B.until('__cmwSteps().ready.ready && GLR.pendingLinks === 0', 240000, 100);
        const t0 = Date.now();
        await B.ev(`__cmwExample(${EXAMPLE}), 1`);
        await B.until('__cmwSteps().adopted', 240000, 50);
        await B.ev(`__cmwSteps({ scope: 'all' }), 1`);
        await B.until('!__cmwSteps().moving && __cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0', 900000, 100);
        const ms = Date.now() - t0;
        const inv = JSON.parse(await B.ev('JSON.stringify(GLR.profile().filter((x) => x.inv).map((x) => ({ bytes: x.vs + x.fs, linkMs: x.ms == null ? null : Math.round(x.ms) })))'));
        runs.push({ readyMs: ms, inv });
        console.log(`[example_link_time] round ${i + 1}: ready after ${ms} ms; inverse programs ${inv.map((p) => `${p.bytes} B ${p.linkMs} ms`).join(', ')}`);
      } finally { await B.close(); }
    }
  } finally { server.close(); }
  const sum = (r) => r.inv.reduce((s, p) => s + (p.linkMs || 0), 0);
  console.log(`[example_link_time] ${renderer}`);
  console.log(`[example_link_time] example ${EXAMPLE}, ${ROUNDS} rounds: ready median ${med(runs.map((r) => r.readyMs))} ms; inverse link waits, summed per round, median ${med(runs.map(sum))} ms; inverse programs ${runs[0].inv.length}, ${runs[0].inv.reduce((s, p) => s + p.bytes, 0)} B`);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ renderer, example: EXAMPLE, runs }, null, 1));
  console.log(`[example_link_time] wrote ${OUT}`);
})().catch((e) => { console.error(e); process.exit(2); });
