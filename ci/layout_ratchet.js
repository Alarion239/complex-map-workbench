#!/usr/bin/env node
'use strict';
// The layout ratchet (#470): the violations of test/layout_invariants_cmd.js may not grow beyond ci/layout_baseline.json,
// and the baseline only shrinks, as ci/lint_ratchet.js does for lint. A violation is a row of the suite's report, keyed
// by its boxes' structure (test/lib/layout.js key()); the baseline holds, per run (en, ru, it), one entry per renderer
// (test/lib/layout_baseline.js): the matrix and renderer it is made over, the states that did not open, and each row's
// key with the number of matrix points it is seen at. A run is compared with the entry of the renderer it ran on (CI's
// lavapipe, a local machine's lavapipe); a renderer with no entry fails, as the suite's gate does. A key the entry lacks
// fails; a key the entry has and the run did not see is fixed: lower the baseline. The counts are reported, not gated
// (on software GL a row is seen at a point or two more or less from run to run). Another matrix needs --init.
//   node ci/layout_ratchet.js check RESULT.json...    exit 1 on a new key, a run with no entry for its renderer (the
//                                                     keys it differs by from the other renderers' entries listed), or
//                                                     a renderer that could not be read
//   node ci/layout_ratchet.js update RESULT.json...   write the runs' keys into their renderers' entries, every other
//                                                     entry as it was (refused on a new key; --init: for a run with no
//                                                     entry for its renderer, or one made over another matrix;
//                                                     --rules: the checks themselves changed in this diff
//                                                     (test/lib/layout.js, the suite's DECLARED), and their new keys
//                                                     are taken in (tiers on #499))
// A renderer's first entry (--init, no entry for it yet) is refused unless the run is over the other entries' matrix,
// and unless it has the other entries' keys and states: each difference (NEW key, GONE key, skipped: or opened: state)
// is named with --own '<difference>' and the reason given with --why '<reason>' (a font's metrics, a pixel's
// rounding, shown on the row's screenshots); they are kept in the entry (own: { why, keys }). A renderer that could
// not be read (none, or 'unknown': no WebGL2) never gets an entry (ci/README.md, Layout invariants).
// RESULT: ci/browser.js's result of a run (.ci/browser/layout_invariants_cmd.js_<label>_.json), the suite's own result
// ({ report, label }), or a job's log (its LAYOUT-RESULT lines: ci/browser_suites.js logLine), as saved from GitHub.
const fs = require('fs');
const path = require('path');
const LB = require('../test/lib/layout_baseline');

const BASELINE = process.env.CMW_LAYOUT_BASELINE || path.join(__dirname, 'layout_baseline.json');   // (the env: test/t_layout_ratchet.js)
const argv = process.argv.slice(2);
const mode = argv[0], init = argv.includes('--init'), rules = argv.includes('--rules');
const own = [], files = [];
let why = null;
for (let i = 1; i < argv.length; i++) {
  if (argv[i] === '--own') own.push(argv[++i]);
  else if (argv[i] === '--why') why = argv[++i];
  else if (!/^--(init|rules)$/.test(argv[i])) files.push(argv[i]);
}
if (!['check', 'update'].includes(mode) || !files.length || own.includes(undefined) || why === undefined) {
  console.error("usage: node ci/layout_ratchet.js check|update [--init|--rules] [--own '<difference>'... --why '<reason>'] RESULT.json|JOB.log...");
  process.exit(2);
}
const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : { runs: {} };
const runs = {};
const results = [];
for (const f of files) {
  const text = fs.readFileSync(f, 'utf8');
  const lines = text.split('\n').map((l) => /LAYOUT-RESULT (\{.*\})\s*$/.exec(l)).filter(Boolean);
  if (lines.length) { for (const m of lines) results.push([f, JSON.parse(m[1])]); continue; }
  results.push([f, JSON.parse(text)]);
}
for (const [f, j] of results) {
  const out = j.out || j, label = j.run || out.label || (out.info && out.info.label);
  if (!out || !Array.isArray(out.report) || !label) { console.error(`${f}: not a layout_invariants_cmd.js result with a label`); process.exit(2); }
  const info = out.info || {};
  runs[label] = { matrix: info.matrix || null, renderer: info.renderer || null, skipped: info.skipped || [], rows: Object.fromEntries(out.report.map((r) => [r.id, r.n])) };
}
let grew = false, grewSame = false;   // (grewSame: a run grew over its renderer's entry, same matrix, which --init may not take in)
const refuse = [];   // (what no flag lets update write)
const owned = {};    // label -> own: { why, keys } of a renderer's first entry
const named = new Set();
const lines = [];
for (const [label, run] of Object.entries(runs)) {
  const c = LB.compare(base, label, run), now = run.rows;
  if (c.kind === 'bad-renderer') { grew = true; refuse.push(`${label}: the renderer could not be read (${JSON.stringify(run.renderer)}): no entry is made for it`); lines.push(`${label}: the renderer could not be read (${JSON.stringify(run.renderer)}): the gate fails; run where Chrome has WebGL2 (ci/README.md, Layout invariants)`); continue; }
  if (c.kind === 'no-renderer') {
    grew = true;
    lines.push(`${label}: no entry for this renderer (${run.renderer}); the entries are for: ${c.renderers.join('; ')}${c.sameMatrix ? '' : '; over another matrix than theirs'}${c.diffs.length ? `; it differs from them by: ${c.diffs.join('; ')}` : '; its keys and states are theirs'}: update --init on a run on this renderer`);
    // (a renderer's first entry is written by --init alone, after the checks below; --rules never writes one)
    if (!init) { refuse.push(`${label}: a renderer's first entry needs --init (and its checks: the other entries' matrix, each difference named)`); continue; }
    if (!c.sameMatrix) { refuse.push(`${label}: a renderer's first entry is made over the other entries' matrix (at a head the gate passed on), not over another`); continue; }
    const unnamed = c.diffs.filter((d) => !own.includes(d));
    if (unnamed.length) { refuse.push(`${label}: it differs from the other renderers' entries by ${unnamed.join('; ')}: when each is the renderer's own (a font's metrics, a pixel's rounding: see the row's screenshot), name it with --own '<difference>' and give --why '<reason>'; a layout change is fixed, not taken in`); continue; }
    if (c.diffs.length && !why) { refuse.push(`${label}: --own needs --why '<reason>'`); continue; }
    c.diffs.forEach((d) => named.add(d));
    if (c.diffs.length) owned[label] = { why, keys: c.diffs.slice().sort() };
    continue;
  }
  if (c.kind === 'matrix') { grew = true; if (!init) refuse.push(`${label}: an entry over another matrix needs --init`); lines.push(`${label}: made over another matrix than this renderer's entry (${run.renderer}): update --init`); continue; }
  const b = c.kind === 'same' ? c.entry.rows || {} : {};
  const added = c.kind === 'same' ? c.added : Object.keys(now), fixed = c.kind === 'same' ? c.fixed : [], lost = c.kind === 'same' ? c.lost : [];
  // (no entry for the run at all: it fails even with no rows, as the suite's gate does)
  if (added.length || lost.length || c.kind === 'no-run') { grew = true; if (c.kind === 'same') grewSame = true; }
  lines.push(`${label}: ${c.kind === 'no-run' ? 'no entry for this run; ' : ''}${Object.keys(now).length} rows (baseline ${Object.keys(b).length})${added.length ? `; NEW: ${added.join('; ')}` : ''}${lost.length ? `; did not open: ${lost.join('; ')}` : ''}${fixed.length ? `; fixed, lower the baseline: ${fixed.join('; ')}` : ''}`);
}
const stray = own.filter((d) => !named.has(d));
if (mode === 'update' && stray.length && !refuse.length) refuse.push(`--own names no difference of a renderer's first entry: ${stray.join('; ')}`);
console.log(lines.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Layout ratchet\n\n${lines.map((l) => `- ${l}`).join('\n')}\n\n`);
if (mode === 'update') {
  if (refuse.length) { console.error(`refusing to write the baseline:\n${refuse.map((r) => `  ${r}`).join('\n')}`); process.exit(1); }
  // (--init does not take in new violations of a run over its renderer's entry and that entry's matrix: those go
  // through DECLARED with a reason, or --rules when the checks themselves changed)
  if (grew && !rules && (!init || grewSame)) { console.error(init ? 'refusing --init: the runs have an entry for their renderer over the same matrix; fix the new violations, declare them in the suite with a reason, or (when this diff changes the checks) use --rules' : 'refusing to add to the baseline: fix the new violations, or declare them in the suite with a reason (a renderer with no entry, or another matrix: --init)'); process.exit(1); }
  let next = { about: LB.ABOUT, runs: base.runs || {} };
  for (const [label, run] of Object.entries(runs)) next = { about: LB.ABOUT, runs: LB.put(next, label, owned[label] ? Object.assign({}, run, { own: owned[label] }) : run) };
  fs.writeFileSync(BASELINE, JSON.stringify(next, null, 1) + '\n');
  console.log('baseline written');
} else if (grew) {
  console.error('layout ratchet: new violations (fix them, or declare them in DECLARED of test/layout_invariants_cmd.js with a reason), a run with no entry for its renderer or over another matrix (update --init), or a renderer that could not be read');
  process.exit(1);
}
