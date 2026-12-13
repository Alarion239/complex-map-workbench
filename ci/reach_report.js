'use strict';
// Before a wave's gate: the browser suites that no train has run since a change in their reach (#3557). Each train's check
// runs a list of suites; a suite a later change reaches, and no train ran after it, is first run by the wave's gate.
//   node ci/reach_report.js RECORDS [--base REF] [--head REF] [--json]
// RECORDS: one train a line, `<train> <landed sha> <suite> <suite> ...` (suites without _cmd.js; # starts a comment).
// --base: the wave's base (default origin/main); --head: its head (default HEAD). The changes are the first-parent
// commits from the base to the head; a change reaches the suites of its own diff's plan (ci/impact.js planOf, as
// --suites prints it but without its same-build check: a change that builds the same page, comments only, still counts
// as reaching its shards, which can only list more suites, never fewer). A suite's last run is the last train whose
// record lists it and whose landed sha is in the range; a suite no record lists is taken as not run since the base.
// Prints, for each suite a change reached after its last run, that run and the changes; exit 0 (a report, not a gate).
const fs = require('fs');
const { execFileSync } = require('child_process');
const { ROOT } = require('./lib');

// the records' text -> [{ train, sha (lowercase, as git prints it), suites: Set of base names (no _cmd.js, no #part) }],
// in the file's order
function parseRecords(text) {
  const out = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const [train, sha, ...suites] = line.split(/\s+/);
    if (!sha) throw new Error(`a record with no landed sha: ${raw.trim()}`);
    if (!/^[0-9a-f]{7,40}$/i.test(sha)) throw new Error(`a record's landed sha must be at least 7 hex characters (a shorter one can match more than one commit): ${raw.trim()}`);
    out.push({ train, sha: sha.toLowerCase(), suites: new Set(suites.map(base)) });
  }
  return out;
}
// a suite's base name: test/<name>_cmd.js[#part] or <name> -> <name>
const base = (s) => s.replace(/^test\//, '').replace(/#.*/, '').replace(/_cmd\.js$/, '');

// the suites not run since a change in their reach. commits: [{ sha, subject }], oldest first; floorOf(sha): the suites the
// commit's diff reaches (any form base() reads); records: parseRecords's, each sha a full sha or a prefix of 7 or more
// -> [{ suite, last: { train, sha } | null, changes: [{ sha, subject }] }], by suite
function stale(commits, floorOf, records) {
  const at = (sha) => commits.findIndex((c) => c.sha.startsWith(sha) || sha.startsWith(c.sha));
  // each suite's last run: the index of the latest commit at which a train that ran it landed (-1: none in the range)
  const last = new Map();
  for (const r of records) {
    const i = at(r.sha);
    if (i < 0) continue;
    for (const s of r.suites) if (!last.has(s) || last.get(s).i < i) last.set(s, { i, train: r.train, sha: r.sha });
  }
  const out = new Map();
  commits.forEach((c, i) => {
    for (const s of new Set(floorOf(c.sha).map(base))) {
      const l = last.get(s);
      if (l && l.i >= i) continue;
      if (!out.has(s)) out.set(s, { suite: s, last: l ? { train: l.train, sha: l.sha } : null, changes: [] });
      out.get(s).changes.push(c);
    }
  });
  return [...out.values()].sort((a, b) => a.suite.localeCompare(b.suite));
}

function report(rows, range) {
  const L = [`### Suites not run since a change in their reach (${range}): ${rows.length}`, ''];
  if (!rows.length) return L.concat('Every suite a change reached was run by a train after it.', '').join('\n');
  L.push('| suite | last run | changes since that reach it |', '|---|---|---|');
  for (const r of rows) {
    const shown = r.changes.slice(0, 4).map((c) => `${c.sha.slice(0, 9)} ${c.subject.slice(0, 60).replace(/\|/g, '/')}`);
    if (r.changes.length > 4) shown.push(`and ${r.changes.length - 4} more`);
    L.push(`| ${r.suite} | ${r.last ? `${r.last.train} (${r.last.sha.slice(0, 9)})` : 'not recorded since the base'} | ${shown.join('<br>')} |`);
  }
  return L.join('\n') + '\n';
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const file = a.find((x, i) => !x.startsWith('--') && !['--base', '--head'].includes(a[i - 1]));
  if (!file) { console.error('usage: node ci/reach_report.js RECORDS [--base REF] [--head REF] [--json]'); process.exit(2); }
  const git = (...g) => execFileSync('git', g, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }).trim();
  const baseRef = opt('--base', 'origin/main'), head = opt('--head', 'HEAD');
  const commits = git('log', '--first-parent', '--reverse', '--format=%H %s', `${baseRef}..${head}`).split('\n').filter(Boolean)
    .map((l) => ({ sha: l.slice(0, 40), subject: l.slice(41) }));
  const { planOf, suitesOfPlan } = require('./impact');
  const floorOf = (sha) => suitesOfPlan(planOf(`${sha}^1`, sha));
  const rows = stale(commits, floorOf, parseRecords(fs.readFileSync(file, 'utf8')));
  if (a.includes('--json')) console.log(JSON.stringify(rows, null, 1));
  else console.log(report(rows, `${baseRef}..${head}, ${commits.length} changes`));
}
module.exports = { parseRecords, stale, report };
