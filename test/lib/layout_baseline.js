'use strict';
// The layout baseline's entries (#470, #2379): ci/layout_baseline.json holds, per run (en, ru, it), one entry per
// renderer: { matrix, renderer, skipped, rows } (and own: { why, keys } when the renderer's first entry differs from the
// others by keys named as its own). A run is gated against the entry of the renderer it ran on, so CI's lavapipe and
// a local machine's lavapipe each have their own. A renderer with no entry fails the gate, and so does a run whose
// renderer could not be read: a machine's new Mesa or LLVM, or a Chrome with no WebGL2, must never switch the gate off
// unseen. Shared by test/layout_invariants_cmd.js (the suite, through the daemon's require) and ci/layout_ratchet.js;
// test/t_layout_ratchet.js tests it.

// a run's entries (a run written before entries were per renderer is one object: its one entry)
const entries = (runEntry) => (Array.isArray(runEntry) ? runEntry : runEntry ? [runEntry] : []);

// a renderer's name that can have an entry: a non-empty string other than the suite's 'unknown' (no WebGL2, or a
// renderer that could not be read)
const knownRenderer = (r) => typeof r === 'string' && r.trim() !== '' && r.trim() !== 'unknown';

// how a run differs from another renderer's entry: the keys it has and the entry lacks (NEW), the keys the entry has
// and the run lacks (GONE), the states that did not open on one side only (skipped: …); a list of these names
function differences(run, entry) {
  const a = run.rows || {}, b = entry.rows || {}, sa = run.skipped || [], sb = entry.skipped || [];
  return [
    ...Object.keys(a).filter((k) => !(k in b)).map((k) => `NEW ${k}`),
    ...Object.keys(b).filter((k) => !(k in a)).map((k) => `GONE ${k}`),
    ...sa.filter((k) => !sb.includes(k)).map((k) => `skipped: ${k}`),
    ...sb.filter((k) => !sa.includes(k)).map((k) => `opened: ${k}`),
  ];
}

// a run's result against the baseline: run = { matrix, renderer, skipped, rows: { id: n } }
//   kind 'bad-renderer' the run's renderer could not be read: never matched, never written
//   kind 'no-run'       the baseline has no entry for this label
//   kind 'no-renderer'  it has entries, none for this renderer: renderers (theirs), sameMatrix (every one of them is
//                       over this run's matrix), diffs (how the run differs from them, without repeats)
//   kind 'matrix'       this renderer's entry is over another matrix (entry, fixed)
//   kind 'same'         this renderer's entry, over this matrix: added (keys it lacks), fixed (keys the run did not
//                       see), lost (states that opened for it and did not now)
function compare(baseline, label, run) {
  if (!knownRenderer(run.renderer)) return { kind: 'bad-renderer' };
  const E = entries(baseline && baseline.runs && baseline.runs[label]);
  if (!E.length) return { kind: 'no-run' };
  const entry = E.find((e) => knownRenderer(e.renderer) && e.renderer === run.renderer);
  if (!entry) {
    const diffs = [...new Set(E.flatMap((e) => differences(run, e)))];
    return { kind: 'no-renderer', renderers: E.map((e) => e.renderer), sameMatrix: E.every((e) => e.matrix === run.matrix), diffs };
  }
  const fixed = Object.keys(entry.rows || {}).filter((k) => !(k in run.rows));
  if (entry.matrix !== run.matrix) return { kind: 'matrix', entry, fixed };
  const added = Object.keys(run.rows).filter((k) => !(k in (entry.rows || {})));
  const lost = (run.skipped || []).filter((k) => !(entry.skipped || []).includes(k));
  return { kind: 'same', entry, added, fixed, lost };
}

// the baseline's runs with this run's entry for its renderer put in: the entry of the same renderer replaced, a new
// renderer's added after the others; every other entry as it was. A renderer that could not be read is refused
function put(baseline, label, run) {
  if (!knownRenderer(run.renderer)) throw new Error(`layout baseline: no entry for a renderer that could not be read (${JSON.stringify(run.renderer)})`);
  const runs = Object.assign({}, (baseline && baseline.runs) || {});
  const E = entries(runs[label]).slice();
  const i = E.findIndex((e) => e.renderer === run.renderer);
  if (i >= 0) E[i] = run; else E.push(run);
  runs[label] = E;
  return runs;
}

const ABOUT = 'test/layout_invariants_cmd.js: per run, one entry per renderer (the gate uses the entry of the renderer it runs on; a renderer with none, or one that could not be read, fails): its matrix and renderer, the states that did not open, each violation row\'s key with the matrix points it was seen at, and own (the keys a renderer\'s first entry was let differ by, and why) (ci/layout_ratchet.js, test/lib/layout_baseline.js)';

module.exports = { entries, knownRenderer, differences, compare, put, ABOUT };
