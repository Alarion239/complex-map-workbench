'use strict';
// The layout baseline's entries (#470, #2379): ci/layout_baseline.json holds, per run (en, ru, it), one entry per
// renderer: { matrix, renderer, skipped, rows }. A run is gated against the entry of the renderer it ran on, so CI's
// lavapipe and a local machine's lavapipe each have their own. A renderer with no entry fails the gate: a machine's
// new Mesa or LLVM must never switch the gate off unseen. Shared by test/layout_invariants_cmd.js (the suite, through
// the daemon's require) and ci/layout_ratchet.js; test/t_layout_ratchet.js tests it.

// a run's entries (a run written before entries were per renderer is one object: its one entry)
const entries = (runEntry) => (Array.isArray(runEntry) ? runEntry : runEntry ? [runEntry] : []);

// a run's result against the baseline: run = { matrix, renderer, skipped, rows: { id: n } }
//   kind 'no-run'       the baseline has no entry for this label
//   kind 'no-renderer'  it has entries, none for this renderer (renderers: theirs)
//   kind 'matrix'       this renderer's entry is over another matrix (entry)
//   kind 'same'         this renderer's entry, over this matrix: added (keys it lacks), fixed (keys the run did not
//                       see), lost (states that opened for it and did not now)
function compare(baseline, label, run) {
  const E = entries(baseline && baseline.runs && baseline.runs[label]);
  if (!E.length) return { kind: 'no-run' };
  const entry = E.find((e) => e.renderer === run.renderer);
  if (!entry) return { kind: 'no-renderer', renderers: E.map((e) => e.renderer) };
  const fixed = Object.keys(entry.rows || {}).filter((k) => !(k in run.rows));
  if (entry.matrix !== run.matrix) return { kind: 'matrix', entry, fixed };
  const added = Object.keys(run.rows).filter((k) => !(k in (entry.rows || {})));
  const lost = (run.skipped || []).filter((k) => !(entry.skipped || []).includes(k));
  return { kind: 'same', entry, added, fixed, lost };
}

// the baseline's runs with this run's entry for its renderer put in: the entry of the same renderer replaced, a new
// renderer's added after the others; every other entry as it was
function put(baseline, label, run) {
  const runs = Object.assign({}, (baseline && baseline.runs) || {});
  const E = entries(runs[label]).slice();
  const i = E.findIndex((e) => e.renderer === run.renderer);
  if (i >= 0) E[i] = run; else E.push(run);
  runs[label] = E;
  return runs;
}

const ABOUT = 'test/layout_invariants_cmd.js: per run, one entry per renderer (the gate uses the entry of the renderer it runs on; a renderer with none fails): its matrix and renderer, the states that did not open, and each violation row\'s key with the matrix points it was seen at (ci/layout_ratchet.js, test/lib/layout_baseline.js)';

module.exports = { entries, compare, put, ABOUT };
