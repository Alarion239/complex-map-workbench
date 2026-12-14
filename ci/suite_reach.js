'use strict';
// Which browser suites reach each file of src/app/ and src/gl/ (#3577): ci/impact.js runs them, by name, for a change to
// that file, beside its row's shards. Built from a run of the views area's suites with V8's precise coverage on: a suite
// reaches a file when a function of that file ran in it. A function that holds most of its file's code (a module's
// body, the closure build.py wraps a split file's parts in) is left out, since it runs when the page loads, and so is one
// that starts in one file and ends in another. A file more than CAP suites reach is broad: ci/impact.js gives it its
// row's areas, as it does a file with no entry. The functions a plain load runs (test/suite_reach_load_cmd.js) run in
// every suite and are subtracted: a file whose only functions that ran are those is "load", its row's areas too.
//   node ci/suite_reach.js build [--out FILE]   build.py, the views suites with coverage, the map (a failed suite fails it:
//                                               no partial map); about 7 h on lavapipe, its three steps in one
//   node ci/suite_reach.js prep                 the page, the bundle again with its map, the plain load's coverage
//                                               (.ci/suite_reach/)
//   node ci/suite_reach.js run [--only REGEX] [--missing]   the views suites (those the expression names; those with no
//                                               coverage yet, to go on after a run stopped) with coverage on
//   node ci/suite_reach.js derive [--out FILE] [--unrun A_cmd.js,...]   the map, from prep's bundle and the coverage of
//                                               every views suite but those named (suites that cannot run on this
//                                               machine, listed in the map as unrun); at prep's commit, whose views
//                                               suites and page it reads (run refuses a page built since prep)
//   node ci/suite_reach.js check [FILE]                        the map's files and suites exist, its head is an ancestor
// The map (ci/suite_reach.json): { head, renderer, cap, suites (the views suites), unrun (those with no coverage: they
// reach no file here), files: { "src/app/x.js": [suite files] | "broad" | "load" } }, its keys sorted. Rebuilt once a wave, as a pull request.
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { ROOT, PY } = require('./lib');

const MAP_FILE = path.join(ROOT, 'ci', 'suite_reach.json');
// (a file more suites reach than this is broad: about one views shard's worth of named suites, views-2 running 72 and
// views-2b 66, is the most a map entry adds. ci/suite_reach.json's counts at its head run 1 to 59 under it, 67 to 71 just
// over it, then 101 to 337)
const CAP = 60;
// (the files the map covers: the app's and the GL's parts)
const COVERED = /^src\/(?:app|gl)\/\d\d-[^/]+\.js$/;
// (the plain load, whose functions are subtracted)
const LOAD = 'suite_reach_load_cmd.js';
// (a function that holds this share of its file's mapped code or more is the file's body)
const BODY_SHARE = 0.9;

// a source map's mappings -> per generated line, its segments [column, source, original line], sorted by column
function decodeMappings(mappings) {
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lines = [];
  let src = 0, oline = 0;
  for (const text of mappings.split(';')) {
    const segs = [];
    let col = 0;
    for (const seg of text ? text.split(',') : []) {
      const v = [];
      let shift = 0, value = 0;
      for (const ch of seg) {
        const d = B64.indexOf(ch);
        value += (d & 31) << shift;
        if (d & 32) shift += 5;
        else { v.push(value & 1 ? -(value >> 1) : value >> 1); shift = 0; value = 0; }
      }
      col += v[0];
      if (v.length >= 4) { src += v[1]; oline += v[2]; segs.push([col, src, oline]); }   // (v[3], the column: not needed)
    }
    lines.push(segs);
  }
  return lines;
}

// a source map and its bundle's text -> { at(offset) -> { source, line } | null (the source's index, its 0-based line),
// sources, body(source, start, end) -> whether the function from start to end holds BODY_SHARE of the source's mapped
// offsets or more, counted from the start of its first line to the end of its last (a module's body, a split file's closure) }
function locator(map, text) {
  const lines = decodeMappings(map.mappings), starts = [0];
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) starts.push(i + 1);
  const offs = map.sources.map(() => []);
  lines.forEach((segs, l) => { for (const [col, s] of segs) offs[s].push((starts[l] || 0) + col); });
  for (const o of offs) o.sort((a, b) => a - b);
  const lineOf = (off) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= off) lo = m; else hi = m - 1; } return lo; };
  const below = (arr, x) => { let lo = 0, hi = arr.length; while (lo < hi) { const m = (lo + hi) >> 1; if (arr[m] < x) lo = m + 1; else hi = m; } return lo; };
  const at = (off) => {
    const l = lineOf(off), segs = lines[l] || [], col = off - starts[l];
    let best = null;
    for (const sg of segs) { if (sg[0] <= col) best = sg; else break; }
    return best ? { source: best[1], line: best[2] } : null;
  };
  const body = (source, start, end) => {
    const o = offs[source], a = starts[lineOf(start)], le = lineOf(end), b = le + 1 < starts.length ? starts[le + 1] : text.length;
    return o.length > 0 && (below(o, b) - below(o, a)) / o.length >= BODY_SHARE;
  };
  return { at, sources: map.sources, body };
}

// a source map's sources and the map's directory -> per source index, (0-based line) -> its file under ROOT: a split
// file's lines to its parts (src/app.js -> src/app/NN-x.js, its wrap's lines to src/app/wrap.js), as test/src_text.js
// joins them
function fileOfLine(sources, base, root = ROOT) {
  const { parts } = require(path.join(root, 'test', 'src_text.js'));
  return sources.map((s) => {
    const rel = path.relative(root, path.resolve(base, s)).split(path.sep).join('/');
    const p = /^src\/[^/]+\.js$/.test(rel) ? parts(path.basename(rel), path.join(root, 'src')) : null;
    if (!p) return () => rel;
    const dir = rel.replace(/\.js$/, '');
    const wrap = fs.readFileSync(path.join(root, dir, 'wrap.js'), 'utf8').replace(/\r\n/g, '\n');
    const m = /^.*@parts.*\n/m.exec(wrap);
    const count = (t) => (t.match(/\n/g) || []).length;
    const table = [];
    let line = count(wrap.slice(0, m.index));
    for (const f of p) { const n = count(fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')); table.push([line, line + n, `${dir}/${path.basename(f)}`]); line += n; }
    return (l) => { const t = table.find(([a, b]) => l >= a && l < b); return t ? t[2] : `${dir}/wrap.js`; };
  });
}

// the functions that ran in the page's script ([[start, end]], its offsets), the bundle's offset in that script, the
// bundle's locator and fileOfLine -> the files reached, a Set
function reachedFiles(ran, offset, loc, files) {
  const out = new Set();
  for (const [start, end] of ran) {
    const s = start - offset, e = end - 1 - offset;
    if (s < 0) continue;
    const a = loc.at(s), b = loc.at(e);
    if (!a || !b || a.source !== b.source) continue;
    const fa = files[a.source](a.line), fb = files[b.source](b.line);
    if (fa !== fb) continue;
    if (loc.body(a.source, s, e)) continue;
    if (fa.endsWith('/wrap.js')) continue;
    out.add(fa);
  }
  return out;
}

// per suite file, the files it reached beyond the plain load, and the files the plain load reached -> { file: [suite
// files] | 'broad' | 'load' }, keys sorted, only the COVERED files
function invert(perSuite, cap = CAP, loaded = new Set()) {
  const by = {};
  for (const [suite, files] of Object.entries(perSuite)) for (const f of files) if (COVERED.test(f)) (by[f] || (by[f] = new Set())).add(suite);
  const out = {};
  for (const f of [...new Set([...Object.keys(by), ...[...loaded].filter((x) => COVERED.test(x))])].sort()) out[f] = !by[f] ? 'load' : by[f].size > cap ? 'broad' : [...by[f]].sort();
  return out;
}

// the views area's suite files (ci/impact.js AREAS.views), each once
function viewsSuites() {
  const { AREAS } = require('./impact');
  const { suitesOf } = require('./browser_shards');
  return [...new Set(AREAS.views.flatMap((id) => suitesOf(id)).map((r) => r.replace(/#.*/, '')))].sort();
}

// a suite's run -> its coverage file's name, <file>[#label].json (ci/browser.js has the daemon write it)
const coverageName = (file, label) => file.replace(/\.js$/, '') + (label ? '#' + label.replace(/[^\w.-]+/g, '_') : '') + '.json';

// a run's coverage once its verdict is known: the daemon wrote it as <name>.part, which a passing run renames to <name>
// and a failing one removes, so that a failed run leaves no coverage and run --missing runs its suite again
function settleCoverage(file, passed) {
  if (passed && fs.existsSync(file + '.part')) fs.renameSync(file + '.part', file);
  else fs.rmSync(file + '.part', { force: true });
}

// the views suites -> their runs' coverage names, { suite: [names] } (a suite whose SUITES entry lists runs has one each;
// a shard entry 'file#label' takes that run alone)
function viewsRuns() {
  const { AREAS } = require('./impact');
  const { suitesOf } = require('./browser_shards');
  const { SUITES } = require('./browser_suites');
  const out = {};
  for (const e of AREAS.views.flatMap((id) => suitesOf(id))) {
    const [file, label] = e.split('#');
    for (const r of (SUITES[file] && SUITES[file].runs) || [{}]) if (!label || r.label === label) (out[file] || (out[file] = new Set())).add(coverageName(file, r.label));
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort()]));
}

// the coverage directory and { suite: [names] } -> the suites some run of which has no coverage file there, sorted
const missingSuites = (dir, runs) => Object.keys(runs).filter((s) => runs[s].some((n) => !fs.existsSync(path.join(dir, n)))).sort();

// a map -> its problems: a file that is not one of the covered files on disk, a suite that does not exist (in a file's list
// or the unrun list), a head that is not an ancestor of HEAD (not checked when git cannot tell: a shallow clone)
function problems(m, root = ROOT) {
  const out = [];
  if (!m || typeof m !== 'object' || !m.files || typeof m.files !== 'object') return ['not a map'];
  const keys = Object.keys(m.files);
  if (keys.join('\n') !== [...keys].sort().join('\n')) out.push('the files are not sorted');
  for (const [f, v] of Object.entries(m.files)) {
    if (!COVERED.test(f) || !fs.existsSync(path.join(root, f))) out.push(`${f}: not a file of src/app/ or src/gl/`);
    if (v === 'broad' || v === 'load') continue;
    if (!Array.isArray(v) || !v.length) { out.push(`${f}: neither a list of suites, "broad" nor "load"`); continue; }
    if (v.length > (m.cap || CAP)) out.push(`${f}: ${v.length} suites, over the cap`);
    for (const s of v) if (!/_cmd\.js$/.test(s) || !fs.existsSync(path.join(root, 'test', s))) out.push(`${f}: ${s} is not a suite`);
  }
  const unrun = m.unrun || [];
  if (!Array.isArray(unrun) || unrun.join('\n') !== [...unrun].sort().join('\n')) out.push('the unrun suites are not a sorted list');
  else for (const s of unrun) if (!/_cmd\.js$/.test(s) || !fs.existsSync(path.join(root, 'test', s))) out.push(`unrun: ${s} is not a suite`);
  if (!/^[0-9a-f]{40}$/.test(m.head || '')) out.push('no head');
  else {
    const r = spawnSync('git', ['merge-base', '--is-ancestor', m.head, 'HEAD'], { cwd: root });
    if (r.status === 1) out.push(`its head ${m.head.slice(0, 9)} is not an ancestor of HEAD`);
  }
  return out;
}

const WORK = path.join(ROOT, '.ci', 'suite_reach'), COV = path.join(WORK, 'coverage'), MAPPED = path.join(WORK, 'bundle-test.js'), PAGE = path.join(WORK, 'test.html');
// (the suites' daemons answer the page's CDN files from vendor/, test/cdp_kit/vendor.js: the map needs no network, and a
// suite that waits on MathJax or the PDF library finishes where the CDN is unreachable)
const COV_ENV = { CMW_COVERAGE: COV, CMW_VENDOR: '1' };
const sh = (cmd, args, env) => { const r = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit', env: Object.assign({}, process.env, env || {}) }); if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')}: exit ${r.status}`); };

// the page and its bundle with the bundle's map (the same text as the page's, checked); the coverage directory emptied
function prep() {
  fs.rmSync(WORK, { recursive: true, force: true });
  fs.mkdirSync(COV, { recursive: true });
  sh(PY, ['build.py']);
  sh(process.execPath, ['tools/bundle.mjs', '--mode', 'test', '--out', MAPPED, '--map', MAPPED + '.map']);
  if (fs.readFileSync(MAPPED, 'utf8') !== fs.readFileSync(path.join(ROOT, 'dist', 'bundle-test.js'), 'utf8')) throw new Error('the mapped bundle differs from the page\'s');
  // (the page the suites load, kept beside the bundle: derive reads the bundle's place in it after later builds)
  fs.copyFileSync(path.join(ROOT, 'dist', 'test.html'), PAGE);
  fs.writeFileSync(path.join(WORK, 'head'), execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim());
  const { onlyOf } = require('./browser_shards');
  sh(process.execPath, ['ci/browser.js', '--no-build', '--include-excluded', '--only', onlyOf([LOAD])], COV_ENV);
}

// the views suites with coverage on (a failed suite throws: no partial map); their renderer, from browser.js's line
function runSuites(only, missing) {
  const { onlyOf } = require('./browser_shards');
  const lacking = new Set(missingSuites(COV, viewsRuns()));
  const suites = viewsSuites().filter((s) => (!only || new RegExp(only).test(s)) && (!missing || lacking.has(s)));
  if (!suites.length) { console.log('every views suite has its coverage'); return; }
  if (!fs.existsSync(PAGE) || !fs.readFileSync(PAGE).equals(fs.readFileSync(path.join(ROOT, 'dist', 'test.html')))) throw new Error('dist/test.html is not the page prep built (a build since?): run prep');
  const r = spawnSync(process.execPath, ['ci/browser.js', '--no-build', '--only', onlyOf(suites)], { cwd: ROOT, env: Object.assign({}, process.env, COV_ENV), encoding: 'utf8', maxBuffer: 1 << 28 });
  const log = (r.stdout || '') + (r.stderr || '');
  fs.appendFileSync(path.join(WORK, 'browser.log'), log);
  const drawn = (log.match(/drawn by: (.*)/) || [])[1];
  if (drawn) fs.writeFileSync(path.join(WORK, 'renderer'), drawn);
  if (r.status !== 0) throw new Error(`a suite failed (${path.relative(ROOT, path.join(WORK, 'browser.log'))}): no map is written`);
}

// the coverage that prep's page and every views suite left in COV, and the suites that cannot run on this machine (each
// named: a views suite with no coverage; the map lists them as unrun) -> the map, written to out (any other suite with no
// coverage throws, as does a named one that has some)
function derive(out, unrun = []) {
  const bundle = fs.readFileSync(MAPPED, 'utf8');
  const loc = locator(JSON.parse(fs.readFileSync(MAPPED + '.map', 'utf8')), bundle);
  const files = fileOfLine(loc.sources, path.dirname(MAPPED));
  const offset = bundleOffset(bundle);
  const ranOf = (f) => JSON.parse(fs.readFileSync(path.join(COV, f), 'utf8')).scripts.filter((sc) => sc.length === offset.length).flatMap((sc) => sc.ran);
  const loadFile = LOAD.replace(/\.js$/, '.json');
  if (!fs.existsSync(path.join(COV, loadFile))) throw new Error(`no coverage of the plain load (${LOAD}): run prep`);
  const base = ranOf(loadFile), baseSet = new Set(base.map(String));
  const loaded = reachedFiles(base, offset.offset, loc, files);
  const perSuite = {};
  for (const f of fs.readdirSync(COV)) {
    if (f === loadFile || !f.endsWith('.json')) continue;
    const suite = f.replace(/(#[^.]*)?\.json$/, '') + '.js';
    const got = perSuite[suite] || (perSuite[suite] = new Set());
    for (const x of reachedFiles(ranOf(f).filter((r) => !baseSet.has(String(r))), offset.offset, loc, files)) got.add(x);
  }
  const suites = viewsSuites();
  const missing = missingSuites(COV, viewsRuns()).filter((s) => !unrun.includes(s));
  if (missing.length) throw new Error(`no coverage from ${missing.length} suites (${missing.slice(0, 5).join(', ')}): no map is written`);
  const odd = unrun.filter((s) => !suites.includes(s) || perSuite[s]);
  if (odd.length) throw new Error(`--unrun names ${odd.join(', ')}: not a views suite, or one with coverage`);
  const read = (n) => { try { return fs.readFileSync(path.join(WORK, n), 'utf8').trim(); } catch (e) { return null; } };
  const m = { head: read('head'), renderer: read('renderer'), cap: CAP, suites: suites.length, unrun: [...unrun].sort(), files: invert(perSuite, CAP, loaded) };
  fs.writeFileSync(out, JSON.stringify(m, null, 1) + '\n');
  const n = (k) => Object.values(m.files).filter((v) => v === k).length;
  console.log(`${path.relative(ROOT, out)}: ${Object.keys(m.files).length} files from ${suites.length - unrun.length} of ${suites.length} suites, ${n('load')} load, ${n('broad')} broad`);
}

// prep's page's script that holds the bundle -> { offset (the bundle's in it), length (the script's) }
function bundleOffset(bundle) {
  const html = fs.readFileSync(PAGE, 'utf8'), re = /<script(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) { const offset = m[1].indexOf(bundle); if (offset >= 0) return { offset, length: m[1].length }; }
  throw new Error(`the bundle is not in ${path.relative(ROOT, PAGE)}`);
}

// the map's entry for a file -> its suites (a list), 'broad', 'load', or null (no entry; no map)
function entryOf(m, f) { return m && m.files && Object.prototype.hasOwnProperty.call(m.files, f) ? m.files[f] : null; }
const load = (file = MAP_FILE) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } };

// (exported before the commands run: ci/impact.js, which viewsSuites reads, reads this module too)
module.exports = { MAP_FILE, CAP, COVERED, LOAD, decodeMappings, locator, fileOfLine, reachedFiles, invert, viewsSuites, viewsRuns, coverageName, settleCoverage, missingSuites, problems, entryOf, load };

if (require.main === module) {
  const argv = process.argv.slice(2), opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : null);
  const out = path.resolve(opt('--out') || MAP_FILE);
  if (argv[0] === 'build') { prep(); runSuites(null); derive(out); }
  else if (argv[0] === 'prep') prep();
  else if (argv[0] === 'run') runSuites(opt('--only'), argv.includes('--missing'));
  else if (argv[0] === 'derive') derive(out, opt('--unrun') ? opt('--unrun').split(',') : []);
  else if (argv[0] === 'check') {
    const p = problems(load(argv[1] ? path.resolve(argv[1]) : MAP_FILE));
    if (p.length) { console.error(p.join('\n')); process.exit(1); }
    console.log('the suite map is sound');
  } else { console.error('usage: node ci/suite_reach.js build [--out FILE] | prep | run [--only REGEX] [--missing] | derive [--out FILE] [--unrun A_cmd.js,...] | check [FILE]'); process.exit(2); }
}
