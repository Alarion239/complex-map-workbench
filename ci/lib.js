'use strict';
// Helpers shared by the CI scripts (ci/README.md): a static server for a dist/ folder, the job summary, commands, and
// Chrome's Metal caches on macOS (ci/glprof.js, tools/first_draw.js).
const fs = require('fs');
const http = require('http');
const path = require('path');
const { spawn, spawnSync, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const PY = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
// serves dir on 127.0.0.1 at a free port (or the given one); -> {server, base}
function serve(dir, port = 0) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      const file = path.resolve(dir, rel);
      if (!file.startsWith(path.resolve(dir)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve({ server, base: `http://127.0.0.1:${server.address().port}/` }));
  });
}

// appends markdown to the job summary (GitHub Actions), or prints it
function summary(md) {
  const f = process.env.GITHUB_STEP_SUMMARY;
  if (f) fs.appendFileSync(f, md.endsWith('\n') ? md : md + '\n');
  else process.stdout.write('\n' + md + '\n');
}

// runs a command, inheriting stdio; -> exit status (a missing command or a signal counts as 2)
function run(cmd, args, opts = {}) {
  console.log(`$ ${cmd} ${args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`);
  const r = spawnSync(cmd, args, Object.assign({ stdio: 'inherit', cwd: ROOT }, opts));
  if (r.error) { console.error(r.error.message); return 2; }
  return r.status == null ? 2 : r.status;
}

// the same without blocking this process (a server of serve() in this process must keep answering the command)
function runAsync(cmd, args, opts = {}) {
  console.log(`$ ${cmd} ${args.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(' ')}`);
  return new Promise((resolve) => {
    const c = spawn(cmd, args, Object.assign({ stdio: 'inherit', cwd: ROOT }, opts));
    c.on('error', (e) => { console.error(e.message); resolve(2); });
    c.on('close', (code) => resolve(code == null ? 2 : code));
  });
}

// runs a command and keeps its output -> { ok, out } (its stdout, then its stderr); env adds to this process's environment
function capture(cmd, args, cwd = ROOT, env = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, env), maxBuffer: 1 << 28 });
  return { ok: r.status === 0, out: (r.stdout || '') + (r.stderr || '') };
}

// an A/B run's base: a detached worktree of ref at dir, this checkout's node_modules linked in and the files kit (paths from
// ROOT, the run's own copies of files the base may predate) copied over its own -> dir; git worktree remove --force undoes it
function worktreeAt(dir, ref, kit = []) {
  const w = capture('git', ['worktree', 'add', '--detach', dir, ref]);
  if (!w.ok) throw new Error('worktree ' + ref + ': ' + w.out);
  fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'));
  for (const f of kit) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  return dir;
}

// a Markdown table cell: backslashes first (a \| already in the text stays a backslash and a pipe), then the pipes that
// would end the cell, and newlines that would end the row
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\n/g, ' ');

// a string made literal inside a RegExp source: every metacharacter (and the backslash) escaped
const reEscape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// macOS keeps the Metal shaders it compiled for a process in the user's cache folder (getconf DARWIN_USER_CACHE_DIR),
// outside Chrome's profile: under com.apple.metal/<process>/ and <process>/com.apple.metal/. Chrome's are the ones
// whose process names Chrome (its GPU process is a Chrome helper); -> [{ dir, kb }]
const du = (d) => { let n = 0; try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); n += e.isDirectory() ? du(f) : e.isFile() ? fs.statSync(f).size : 0; } } catch (e) { /* gone */ } return n; };
const ls = (d) => { try { return fs.readdirSync(d); } catch (e) { return []; } };
function userCacheDir() {
  if (process.platform !== 'darwin') return '';
  try { return execFileSync('getconf', ['DARWIN_USER_CACHE_DIR'], { encoding: 'utf8' }).trim(); } catch (e) { return ''; }
}
function metalCaches() {
  const C = userCacheDir(), out = [];
  if (!C) return out;
  for (const x of ls(path.join(C, 'com.apple.metal'))) if (/chrom/i.test(x)) out.push(path.join(C, 'com.apple.metal', x));
  for (const x of ls(C)) if (/chrom/i.test(x)) for (const y of ls(path.join(C, x))) if (/^com\.apple\.metal/.test(y)) out.push(path.join(C, x, y));
  return out.map((dir) => ({ dir, kb: Math.round(du(dir) / 1024) }));
}
// empties Chrome's Metal caches (only those folders), saying what it removed (tag: the log lines' prefix); when there is
// none, what the cache folder holds that could be one (Metal's folders and Chrome's), so the right one can be found
function clearMetal(tag) {
  const C = userCacheDir();
  if (!C) { console.log(`[${tag}] no user cache folder (getconf DARWIN_USER_CACHE_DIR): nothing cleared`); return; }
  const found = metalCaches();
  for (const { dir, kb } of found) { fs.rmSync(dir, { recursive: true, force: true }); console.log(`[${tag}] removed Chrome's Metal cache ${dir} (${kb} KB)`); }
  if (!found.length) {
    const near = ls(C).filter((x) => /metal|chrom/i.test(x)).map((x) => x + (/metal/i.test(x) ? ` [${ls(path.join(C, x)).join(', ')}]` : ''));
    console.log(`[${tag}] no Chrome Metal cache under ${C}; there: ${near.join('; ') || 'nothing named metal or chrome'}`);
  }
}

// an --only pattern as a RegExp, null for none: a regular expression, where a comma at its top level (outside (), [] and {}, and not
// escaped) separates alternatives, so 'a_cmd.js,b_cmd.js' names two files and 'a{1,3}' keeps its quantifier
function onlyRe(s) {
  if (s == null) return null;
  const alts = [];
  let cur = '', depth = 0, cls = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') { cur += c + (i + 1 < s.length ? s[i + 1] : ''); i++; continue; }
    if (cls) { if (c === ']') cls = false; cur += c; continue; }
    if (c === '[') cls = true;
    else if (c === '(' || c === '{') depth++;
    else if ((c === ')' || c === '}') && depth > 0) depth--;
    else if (c === ',' && depth === 0) { alts.push(cur); cur = ''; continue; }
    cur += c;
  }
  alts.push(cur);
  return new RegExp(alts.length > 1 ? alts.map((a) => `(?:${a})`).join('|') : alts[0]);
}
// an --only that selects nothing: the line that says so, naming the pattern and how many there were to choose from, and the exit
// code 1 its script returns (a run that ran nothing does not pass)
function noneSelected(tool, s, n, what) {
  console.error(`${tool}: --only "${s}" selects none of the ${n} ${what}`);
  return 1;
}

module.exports = { ROOT, PY, serve, summary, run, runAsync, capture, worktreeAt, esc, reEscape, metalCaches, clearMetal, onlyRe, noneSelected };
