// A suite may return `noCheck`: the rows (strings or { name, why, got } objects) that made no check in this run because of
// the runner (tour_auto's spike rows when the poll came too late: the row passes, and this list is what says it tested
// nothing). ci/browser.js shows them in the suite's log, in
// its head line and in the summary; they are not failures. (The field is `noCheck`, not `skipped`: tour_phone and tour_audit return a
// `skipped` of their own, the tour's "step skipped" log lines, which a normal run has. A result with no `noCheck`, or one that is not a
// list, has none.)
'use strict';

// A row is a string, or an object { name, why, got } (why and got optional): `name: why (got <got as JSON>)`. Any other object is its JSON.
const rowText = (row) => {
  if (!row || typeof row !== 'object') return String(row);
  if (typeof row.name !== 'string') return JSON.stringify(row);
  return row.name + (row.why !== undefined ? `: ${row.why}` : '') + (row.got !== undefined ? ` (got ${JSON.stringify(row.got)})` : '');
};
const noCheckOf = (out) => (out && Array.isArray(out.noCheck) ? out.noCheck.map(rowText) : []);

// the summary's lines for the suites' rows that made no check: [{ name, row }] -> markdown lines ([] when none); `esc` and `short` are browser.js's
const noCheckMarkdown = (list, esc, short) => (!list.length ? [] : [
  '<details><summary>Rows that made no check in this run (the runner was too late for them: not failures)</summary>', '',
  '| suite | row |', '|---|---|', ...list.map((x) => `| \`${x.name}\` | ${esc(short(x.row, 240))} |`), '', '</details>', '']);

// A suite whose timed rows are guarded returns its guard's tally as `guard` (ci/perf_busy.js's guardTally: { guard, limit,
// read, judged, readings }). One whose every timed reading went to noCheck tested none of those rows: ci/browser.js reports
// it as not judged, never as a pass, and exits 3 when nothing failed (a run to repeat: never pass on an empty sample).
const notJudged = (out) => !!(out && out.guard && out.guard.read > 0 && out.guard.judged === 0);
// the suite's guard in one line of the runner's log: which guard judged, the readings judged, and each reading
const guardLine = (out) => {
  const g = out && out.guard;
  if (!g || !g.read) return '';
  const each = g.readings.map((r) => (g.guard === 'foreign' ? `${r.foreign} (load ${r.load})` : `${r.load}`) + (r.quiet ? '' : ' busy'));
  return `guard: the ${g.guard === 'foreign' ? 'foreign-CPU guard, foreign cores' : 'load guard, 1-min load'} under ${g.limit}; `
    + `${g.judged} of ${g.read} readings judged: ${each.join(', ')}`;
};

module.exports = { noCheckOf, noCheckMarkdown, notJudged, guardLine };
