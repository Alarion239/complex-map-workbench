#!/usr/bin/env node
'use strict';
// The split of tools/first_visit_prof.js passes (its --out JSON), cold and warm apart: median [min-max] in ms, from navigation.
//   node notes/3065-measure/summarize_fv.js FILE.json
const fs = require('fs');
const res = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const passes = Array.isArray(res) ? res : res.passes;
const stat = (a) => { a = a.filter((x) => x != null && !Number.isNaN(x)).sort((p, q) => p - q); if (!a.length) return '-'; const k = a.length, m = k % 2 ? a[k >> 1] : (a[k / 2 - 1] + a[k / 2]) / 2; return `${Math.round(m)} [${Math.round(a[0])}-${Math.round(a[k - 1])}]`; };
const gl = (g, k) => { const e = (g.top || []).find((x) => x[0] === k); return e ? e[2] : 0; };
for (const side of ['cold', 'warm']) {
  const P = passes.filter((p) => p.label.startsWith(side) && !p.startTimedOut);
  if (!P.length) continue;
  const rows = [];
  const row = (name, f) => rows.push(`| ${name} | ${stat(P.map(f))} |`);
  const ex = (p) => p.start.exampleAt;
  row('DOMContentLoaded end (script load and init)', (p) => p.start.nav.dcl);
  row('getContext(webgl2), first call', (p) => (p.start.ctx.find((c) => c[0] === 'webgl2') || [])[2]);
  if (P[0].start.exampleAt != null) row('example loaded (hook)', ex);
  const lo = (p) => ex(p) || 0;
  const linksBefore = (p, until) => p.start.links.filter((l) => l[3] >= lo(p) && l[3] < until && l[4] > 0).reduce((s, l) => s + l[4], 0);
  row('program links before the first exact picture (sum of GLR.profile ms)', (p) => linksBefore(p, p.start.marks.pictureLDrawn));
  row('  their count', (p) => p.start.links.filter((l) => l[3] >= lo(p) && l[3] < p.start.marks.pictureLDrawn).length);
  const d = (p, k) => gl(p.start.glPic, k) - (p.start.glEx ? gl(p.start.glEx, k) : 0);
  row('GPU waits before the picture: 2d.drawImage (pipeline builds + raster)', (p) => d(p, '2d.drawImage'));
  row('  readPixels', (p) => d(p, 'readPixels'));
  row('  getProgramParameter (link reads)', (p) => d(p, 'getProgramParameter'));
  row('all WebGL calls before the picture', (p) => p.start.glPic.ms - (p.start.glEx ? p.start.glEx.ms : 0));
  row('CPU and other (window minus all WebGL calls)', (p) => (p.start.marks.pictureLDrawn - (ex(p) || p.start.nav.dcl)) - (p.start.glPic.ms - (p.start.glEx ? p.start.glEx.ms : 0)) + (ex(p) ? 0 : 0));
  row('first frame drawn (left pane)', (p) => p.start.marks.firstLDrawn);
  row('**first exact picture** (pictureLDrawn)', (p) => p.start.marks.pictureLDrawn);
  row('all links landed (doneLDrawn)', (p) => p.start.marks.doneLDrawn);
  for (const k of ['ring', 'meshes', 'poles', 'programs', 'warm', 'inverse']) row(`gauge part full: ${k}`, (p) => (p.start.parts[k] || {}).full);
  row('**gauge ready (svReady)**', (p) => p.start.marks.gauge);
  row('settled (main thread free: responsive)', (p) => p.start.marks.responsive);
  row('links before ready (sum ms)', (p) => linksBefore(p, p.start.marks.gauge));
  row('long tasks before ready (n)', (p) => p.start.long.n);
  row('long tasks (ms)', (p) => p.start.long.ms);
  row('ScriptDuration (s, whole start)', (p) => p.start.metrics.ScriptDuration * 1000);
  row('Play pressed: first exact frame (hook-timed)', (p) => p.glide.firstExact);
  console.log(`\n${side}: ${P.length} passes; drawn by: ${[...new Set(P.map((p) => p.renderer))].join(' / ')}\n| ms | median [min-max] |\n|---|---|\n${rows.join('\n')}`);
}
