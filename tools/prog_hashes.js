'use strict';
// tools/prog_hashes.js (#4047): the table of program-text hashes a returning visitor's shader caches are keyed by. The browser and the
// driver cache a linked program by its source text, so any edit to text a first visit builds (GLChain.LIB above all, which every chain program
// includes) makes every returning visitor cold again: 2 to 3.5 times slower to a first picture. The table makes such an edit deliberate.
// Built offline, without a browser (test/lib/gl_vm.js: GLR._src.programSources, invSources), for the two scenarios the first-visit
// measurements use, the default example and the Mountain King:
//   - prestart: the chain programs and static programs svPrestart asks for (src/app/19-steps-view.js: prestartNames in map modes 0 and 1, and prestart's
//     regionP, keepA, regionPKid), each as the hash of its vertex and fragment text;
//   - glide: the first glide's inverse programs at t = 0.5, the carried colour's (plane) and the plain walk (plane);
//   - shared: the text every chain program includes (GLChain.LIB, the inverse program's head and main), a row for when shared GLSL changed.
// ci/program_hashes.json holds `head` (what the source builds now) and `releases` (`head` as it was at each release, added at the wave's
// release, with the rows that changed since the release before). test/t_program_hashes.js fails when `head` differs from the source.
//   node tools/prog_hashes.js            print what the source builds, against the table's head
//   node tools/prog_hashes.js --write    write the table's head
//   node tools/prog_hashes.js --release TAG   --write, and record the release (the orchestrator, when it tags the wave)
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const TABLE = path.join(ROOT, 'ci', 'program_hashes.json');
const { source } = require(path.join(ROOT, 'test', 'src_text'));
const { UNIFORM_VECS, glideBuild } = require(path.join(ROOT, 'test', 'lib', 'glide_build'));
const MODES = [0, 1];
// the lists the steps view's prestart passes to GLR.prestartNames (the chain programs, in map modes 0 and 1: svPrestartMaps's
// list, which it asks for whole where links are not slow) and GLR.prestart (the static ones: svPrestart's), read from their
// source, so that a program added there reaches the table
function prestartLists() {
  const read = (file, fn) => { const text = fs.readFileSync(path.join(ROOT, 'src', 'app', file), 'utf8'); return text.slice(text.indexOf(`function ${fn}(`)); };
  const list = (body, fn, re) => { const m = body.match(re); if (!m) throw new Error(`prog_hashes: ${fn} no longer matches ${re}`); return JSON.parse(m[1].replace(/'/g, '"')); };
  return {
    names: list(read('19-steps-warm.js', 'svPrestartMaps'), 'svPrestartMaps', /GLR\.prestartNames\((\[[^\]]*\])[^;]*, \[0, 1\]\)/),
    statics: list(read('19-steps-view.js', 'svPrestart'), 'svPrestart', /GLR\.prestart\((\[[^\]]*\])\)/),
  };
}
// the default example's steps, read from the examples' source (src/app/15-examples-guide.js, the entry named 'Strip to disc')
function defaultExampleSteps() {
  const text = fs.readFileSync(path.join(ROOT, 'src', 'app', '15-examples-guide.js'), 'utf8');
  const entry = text.slice(text.indexOf("name: $t('Strip to disc')"));
  const m = entry.match(/\n\s*steps: (\[.*\]),\n/);
  if (!m) throw new Error('prog_hashes: the default example\'s steps are not found');
  return vm.runInNewContext('(' + m[1] + ')');
}
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

function compute() {
  const ctx = require(path.join(ROOT, 'test', 'lib', 'gl_vm')).loadGL();
  vm.runInContext(source('seasong.js', path.join(ROOT, 'src'), { esm: 'strip' }) + '\n;globalThis.SEASONG = SEASONG;', ctx, { filename: 'seasong.js' });
  const { Funcs, GLChain, GLR } = ctx;
  const St = (type, params = {}) => ({ type, params: Object.assign(Funcs.defaults(type), params), on: true });
  const scenarios = {
    'default example': defaultExampleSteps().map((s) => St(s.type, s.params)),
    'Mountain King': ctx.SEASONG.steps.map((s) => St(s.type, s.params)),
  };
  const { names, statics } = prestartLists();
  const out = { shared: { 'GLChain.LIB': sha(GLChain.LIB), 'inverse head': sha(String(GLR._src.INV_HEAD(1, ''))), 'inverse main': sha(String(GLR._src.INV_MAIN(false))) }, scenarios: {} };
  for (const [name, steps] of Object.entries(scenarios)) {
    const built = steps.map(Funcs.build), info = GLChain.build(steps, built, UNIFORM_VECS);
    GLR.setChain(info);
    const prestart = {};
    for (const n of names) for (const m of MODES) prestart[`${n}:${m}`] = sha(GLR._src.programSources(n, m).join('\n\0\n'));
    for (const n of statics) prestart[n] = sha(GLR._src.programSources(n, 0).join('\n\0\n'));
    // the first glide, halfway through step 1's homotopy
    const { full } = glideBuild(ctx, steps, 1, 0.5);
    const inv = (extra) => GLR._src.invSources(GLR.inverseB(1), false, [], extra, full)[1];
    out.scenarios[name] = { prestart, glide: { carried: sha(inv(GLR._src.INV_CARRY)), plain: sha(inv(undefined)) } };
  }
  return out;
}

// the rows that differ: [row, was, is]
function diff(a, b) {
  const rows = [], flat = (o) => { const f = {}; const walk = (p, v) => { if (typeof v === 'string') f[p] = v; else for (const k of Object.keys(v)) walk(p ? p + ' / ' + k : k, v[k]); }; walk('', o); return f; };
  const fa = flat(a), fb = flat(b);
  for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) if (fa[k] !== fb[k]) rows.push([k, fa[k] || '(none)', fb[k] || '(none)']);
  return rows;
}
const read = () => JSON.parse(fs.readFileSync(TABLE, 'utf8'));
const write = (t) => fs.writeFileSync(TABLE, JSON.stringify(t, null, 1) + '\n');
// whether shared GLSL changed since the last recorded release -> the rows, or [] (also none while no release is recorded)
function sharedChanged(t) {
  const rel = Object.keys(t.releases || {});
  return rel.length ? diff(t.releases[rel[rel.length - 1]].shared, t.head.shared) : [];
}
// record `now` as release `tag` in table t (and as its head) -> the rows that changed since the release before, or null for the first release
function release(t, now, tag) {
  const prev = Object.keys(t.releases || {}).pop();
  t.releases = t.releases || {};
  let changed = null;
  if (prev) { const { shared, scenarios } = t.releases[prev]; changed = diff({ shared, scenarios }, now).map((r) => r[0]); }
  t.releases[tag] = Object.assign({ changedSincePrevious: changed }, now);
  t.head = now;
  return changed;
}
module.exports = { compute, diff, read, write, sharedChanged, release, prestartLists, defaultExampleSteps, TABLE };

if (require.main === module) {
  const argv = process.argv.slice(2), ri = argv.indexOf('--release'), rel = ri >= 0 ? argv[ri + 1] : null;
  if (ri >= 0 && (!rel || rel.startsWith('--'))) { console.error('usage: node tools/prog_hashes.js --release TAG   (TAG: the release\'s name, e.g. v17.0-beta.3)'); process.exit(2); }
  const now = compute(), t = fs.existsSync(TABLE) ? read() : { head: { shared: {}, scenarios: {} }, releases: {} };
  const rows = diff(t.head, now);
  if (!rows.length) console.log('program_hashes.json: head matches the source');
  for (const [k, a, b] of rows) console.log(`${k}: ${a} -> ${b}`);
  if (rel || argv.includes('--write')) {
    if (rel) release(t, now, rel); else t.head = now;
    write(t);
    console.log('wrote ' + path.relative(ROOT, TABLE) + (rel ? ' (release ' + rel + ')' : ''));
  }
}
