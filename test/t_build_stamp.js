'use strict';
// test/t_build_stamp.js (#3613, #3792): the stamp build.py leaves in dist/ (tools/build_stamp.py): the commit the dist was built from, HEAD's
// sha, with -dirty after it where a tracked file differs from HEAD; none (and no stale one left) where there is no git checkout. On throwaway
// repositories, and on this checkout.
//   node test/t_build_stamp.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
let fails = 0, rows = 0;
const ok = (name, c, d) => { rows++; if (!c) { fails++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
const ROOT = path.resolve(__dirname, '..');
const STAMP = path.join(ROOT, 'tools', 'build_stamp.py');

const git = (cwd, ...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-stamp-'));
// writes the stamp of repo `root` into root/dist (the tool's CLI) -> the file's text, or null where there is none
const stampOf = (root) => {
  const r = spawnSync('python3', ['-I', STAMP, root, path.join(root, 'dist')], { encoding: 'utf8' });
  const f = path.join(root, 'dist', 'BUILD_COMMIT');
  return { status: r.status, text: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null, err: r.stderr };
};
const repo = () => {
  const r = tmp();
  git(r, 'init', '-q');
  fs.writeFileSync(path.join(r, 'a.txt'), 'one\n');
  git(r, 'add', 'a.txt'); git(r, 'commit', '-q', '-m', 'one');
  return r;
};

{
  const r = repo(), head = git(r, 'rev-parse', 'HEAD').stdout.trim();
  const s = stampOf(r);
  ok('a clean tree: the stamp is HEAD\'s sha and a newline', s.status === 0 && s.text === head + '\n', s);
  fs.writeFileSync(path.join(r, 'untracked.txt'), 'x\n');
  ok('an untracked file does not make the tree dirty', stampOf(r).text === head + '\n');
  fs.writeFileSync(path.join(r, 'a.txt'), 'two\n');
  ok('a modified tracked file: the sha, then -dirty', stampOf(r).text === head + '-dirty\n', stampOf(r));
  git(r, 'checkout', '-q', 'a.txt');
  ok('the change undone: clean again', stampOf(r).text === head + '\n');
  fs.writeFileSync(path.join(r, 'a.txt'), 'a third line\n');
  git(r, 'add', 'a.txt');
  ok('a staged change counts too', stampOf(r).text === head + '-dirty\n');
  git(r, 'commit', '-q', '-m', 'third commit');
  const head2 = git(r, 'rev-parse', 'HEAD').stdout.trim();
  ok('a new commit: the stamp follows HEAD', head2 !== head && stampOf(r).text === head2 + '\n');
}
{
  const r = tmp();
  fs.mkdirSync(path.join(r, 'dist'));
  fs.writeFileSync(path.join(r, 'dist', 'BUILD_COMMIT'), 'deadbeefdeadbeef\n');
  const s = stampOf(r);
  ok('no git checkout: no stamp is written, and a stale one is removed (it would name another build)', s.status === 0 && s.text === null, s);
}
{
  // (a directory inside another repository is not that repository's checkout: its HEAD is not the tree's)
  const outer = repo(), inner = path.join(outer, 'sub');
  fs.mkdirSync(inner);
  ok('a tree inside another repository, not its root: no stamp', stampOf(inner).text === null);
}
{
  const r = repo();
  const none = spawnSync('python3', ['-I', STAMP, r, path.join(r, 'dist')], { encoding: 'utf8' });
  ok('the tool makes the dist directory itself', none.status === 0 && fs.existsSync(path.join(r, 'dist', 'BUILD_COMMIT')), none.stderr);
}
// this checkout: the tool run on it, into a throwaway dist directory, says what git says (HEAD's sha, -dirty where a tracked file differs), and
// build.py runs the tool. Nothing is written to ROOT/dist, and no earlier build is needed; where ROOT is no git checkout the stamp is not judged
{
  const head = git(ROOT, 'rev-parse', 'HEAD');
  const here = git(ROOT, 'rev-parse', '--show-toplevel');
  if (head.status !== 0 || path.resolve(here.stdout.trim()) !== ROOT) console.log('t_build_stamp: this tree is no git checkout: its stamp is not judged here');
  else {
    const out = tmp();
    const r = spawnSync('python3', ['-I', STAMP, ROOT, out], { encoding: 'utf8' });
    const want = head.stdout.trim() + (git(ROOT, 'status', '--porcelain', '--untracked-files=no').stdout.trim() ? '-dirty' : '') + '\n';
    const got = fs.existsSync(path.join(out, 'BUILD_COMMIT')) ? fs.readFileSync(path.join(out, 'BUILD_COMMIT'), 'utf8') : null;
    ok('this checkout\'s stamp is HEAD\'s sha, then -dirty where a tracked file differs', r.status === 0 && got === want, { got, want, err: r.stderr });
  }
  const b = fs.readFileSync(path.join(ROOT, 'build.py'), 'utf8');
  const call = /subprocess\.run\(\[sys\.executable, str\(root \/ 'tools' \/ 'build_stamp\.py'\), str\(root\), str\(dist\)\]/;
  ok('build.py runs tools/build_stamp.py on its root and its dist directory', call.test(b));
}
console.log(`t_build_stamp: ${rows - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
