#!/usr/bin/env node
'use strict';
// The glide scoreboard (#3434): the six scenes of #2737 and #2558's rationals of degree 12 and 16 (tools/glide_perf.js's
// default set), each glide's frame times at each zoom, against Alexander's bar of 16.7 ms a frame, as one markdown table
// and its JSON.
//
//   node tools/glide_scoreboard.js [--head SHA] [--md FILE] [--json FILE] RUN.json [RUN.json ...]
//
// RUN.json     a tools/glide_perf.js --out file, one per zoom (its --scale: the table's 0.25, 1 and 4), e.g.
//                node tools/glide_perf.js --sync 1 --reps 3 --scale 0.25 --out x0.25.json
//              and for the classic column, the same run with --core still (meta.core 'still'), one per zoom too
//              The Landscape keeps its own camera (glide_perf's --scale), so its row comes from the run at scale 1 alone.
// --head SHA   the integration head the runs were built from, named in the table's header
// --md FILE    the table as markdown (default: printed)
// --json FILE  the table's rows as JSON
//
// A row is a scene at one zoom, from glide_perf's own numbers over its measured glides:
//   shown p50 / p95   ms between frames whose place moved (vint50 / vint95): what the eye sees, and the bar's measure
//   cpu, gpu p50/p95  the main thread's ms per frame that drew, and the 1-px sync's (glide_perf's --sync 1)
//   frames            frames drawn over the measured glides
//   bar               "yes" when shown p95 <= 16.7 ms, "p95 over" when only p95 is over it, "over" when p50 is too; on a
//                     software renderer (llvmpipe, SwiftShader: the CPU rasterizes) "not judged", since the bar is a GPU's
//                     frame, and the table says so under it
//   classic           the classic core's glide of the same chain (#3441), from the --core still run at the row's
//                     zoom: its shown p50 / p95 where the classic core drew every measured frame; "n/a" with each
//                     reason and its frames where it left some to the carry core (a push plane, a d/dz step, the
//                     Landscape: the classic core colours a plane by pulling the colour back, so it draws no other);
//                     "not run" without such a run
// The renderer each run drew with (glide_perf's meta.renderer) heads the table. Of the software ones, only lavapipe's numbers
// compare across heads (ci/README.md, Which lavapipe the local gate uses).
const fs = require('fs');
const { DEFAULT_SCENES } = require('./glide_perf.js');
const { isSoftwareGL } = require('../test/lib/software_gl');

const NAMES = { poly: 'poly', rat: 'rat', def: 'default, Everywhere', pull: 'pull', land: 'default, Landscape', defin: 'default, Inside regions', rat12: 'rational 12', rat16: 'rational 16' };
const BAR = 16.7;

// the bar's verdict for a row's shown interval p50 and p95
const barOf = (p50, p95) => (p50 > BAR ? 'over' : p95 > BAR ? 'p95 over' : 'yes');
// whether a renderer (WEBGL_debug_renderer_info's string) rasterizes on the CPU (test/lib/software_gl.js), where the bar is
// not judged
const softwareGL = (renderer) => isSoftwareGL(renderer || '');
const NOT_JUDGED = 'not judged (software GL)';

// the classic column's cell of a --core still run's scene result r: { vint50, vint95 } where the classic core drew
// every measured frame, { na } (the reasons it left frames to the carry core, each with its frames of all) or
// { error }; null without the run
function classicCell(r) {
  if (!r) return null;
  if (r.error || (r.classic && r.classic.error)) return { error: r.error || r.classic.error };
  const c = r.classic || { drawn: 0, fell: {} }, fell = Object.entries(c.fell || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const all = c.drawn + fell.reduce((s, [, n]) => s + n, 0);
  if (fell.length) return { na: fell.map(([why, n]) => `${why}: ${n} of ${all} frames`).join('; ') };
  return c.drawn ? { vint50: r.vint50, vint95: r.vint95 } : { na: 'no frame drawn' };
}

// the rows of runs (glide_perf outputs) -> [{ scene, scale, vint50, vint95, cpu50, cpu95, gpu50, gpu95, frames, bar,
// error, classic }], by scene then scale, from the carry core's runs; bar is NOT_JUDGED for a run drawn by a software
// renderer, and classic is the cell of the --core still run at the row's zoom (classicCell)
function rows(runs) {
  const out = [], still = runs.filter((r) => r.meta.core === 'still');
  for (const key of DEFAULT_SCENES) {
    const seen = new Set();
    for (const run of runs.filter((r) => r.meta.core !== 'still').sort((a, b) => a.meta.scale - b.meta.scale)) {
      const r = run[key];
      if (!r) continue;
      const scale = r.scale == null ? run.meta.scale : r.scale;
      // (the Landscape's row at scale 1 only: the other runs drew it at its own camera too)
      if (seen.has(scale) || (key === 'land' && run.meta.scale !== 1)) continue;
      seen.add(scale);
      if (r.error) { out.push({ scene: key, scale, error: r.error }); continue; }
      const bar = softwareGL(run.meta.renderer) ? NOT_JUDGED : barOf(r.vint50, r.vint95);
      const cl = still.find((c) => c.meta.scale === run.meta.scale), classic = classicCell(cl && cl[key]);
      out.push({ scene: key, scale, vint50: r.vint50, vint95: r.vint95, cpu50: r.cpu50, cpu95: r.cpu95, gpu50: r.gpu50, gpu95: r.gpu95, frames: r.frames, bar, classic });
    }
  }
  return out;
}

// the table as markdown: its header (head, renderers, the runs' settings), then one line per row
function markdown(runs, R, head) {
  const renderers = [...new Set(runs.map((r) => r.meta.renderer || '?'))];
  const m = (runs.find((r) => r.meta.core !== 'still') || runs[0]).meta;
  const lines = [
    `**Glide scoreboard** at integration \`${head || '?'}\`: shown interval and frame cost per scene and zoom, against the bar of ${BAR} ms a frame.`,
    '',
    `drawn by: ${renderers.join('; ')}`,
    '',
    `glide_perf: dpr ${m.dpr}, sync ${m.sync ? 1 : 0}, ${m.reps} measured glide pairs a scene (plane 0 -> last -> 0) after one warm pair; ${m.chrome}.`,
    '',
    '| Scene | Zoom | Shown p50 | Shown p95 | cpu p50 / p95 | gpu p50 / p95 | Frames | ≤ 16.7 ms | Classic core shown p50 / p95 |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  const ms = (x) => (x == null ? '–' : `${x}`);
  for (const r of R) {
    const zoom = `×${r.scale}`;
    if (r.error) { lines.push(`| ${NAMES[r.scene]} | ${zoom} | error: ${r.error.replace(/\|/g, '/').slice(0, 80)} | | | | | | |`); continue; }
    const mark = (x) => (x > BAR ? `**${x}**` : ms(x)), c = r.classic;
    const classic = !c ? 'not run' : c.error ? `error: ${c.error.replace(/\|/g, '/').slice(0, 60)}` : c.na ? `n/a (${c.na})` : `${mark(c.vint50)} / ${mark(c.vint95)}`;
    lines.push(`| ${NAMES[r.scene]} | ${zoom} | ${mark(r.vint50)} | ${mark(r.vint95)} | ${ms(r.cpu50)} / ${ms(r.cpu95)} | ${ms(r.gpu50)} / ${ms(r.gpu95)} | ${r.frames} | ${r.bar} | ${classic} |`);
  }
  lines.push('', `Bold: over ${BAR} ms. The Landscape keeps its own camera, so its row is at ×1 only.`);
  lines.push('', 'Classic core: the same glides drawn as the classic Deformation drew them (glide_perf --core still): the window of the plane the glide leaves, coloured through the glide\'s map. It colours by pulling back, so a push plane, a d/dz step and the Landscape are n/a.');
  if (R.some((r) => r.bar === NOT_JUDGED)) lines.push('', `Software GL (${renderers.filter(softwareGL).join('; ')}): the CPU rasterizes, so its rows compare heads and scenes on one renderer and are not judged against the bar, which is a GPU's frame (the Mac rows, #2787).`);
  return lines.join('\n') + '\n';
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf('--' + k); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
  const head = opt('head'), md = opt('md'), json = opt('json');
  if (!argv.length) throw new Error('no glide_perf runs given: node tools/glide_scoreboard.js [--head SHA] [--md FILE] [--json FILE] RUN.json ...');
  const runs = argv.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
  for (const [i, r] of runs.entries()) if (!r.meta || r.meta.scale == null) throw new Error(`${argv[i]}: no meta.scale (a glide_perf run from before --scale)`);
  const R = rows(runs), text = markdown(runs, R, head);
  if (md) fs.writeFileSync(md, text); else process.stdout.write(text);
  if (json) fs.writeFileSync(json, JSON.stringify({ head, bar: BAR, renderers: [...new Set(runs.map((r) => r.meta.renderer))], meta: runs.map((r) => r.meta), rows: R }, null, 1));
}

module.exports = { rows, markdown, barOf, classicCell };
if (require.main === module) main();
