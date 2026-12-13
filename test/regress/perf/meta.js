'use strict';
// The perf run's meta: the hashes of the build measured, a static server for dist/, and an idle page's rAF interval
// (the throttle check).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const { ROOT, DIST } = require('./options');

function sha(file) { try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16); } catch (e) { return null; } }
function srcHash() {
  const h = crypto.createHash('sha256');
  const dir = path.join(ROOT, 'src');
  try { for (const f of fs.readdirSync(dir).sort()) h.update(f).update(fs.readFileSync(path.join(dir, f))); } catch (e) { return null; }
  return h.digest('hex').slice(0, 16);
}
async function reachable(url) {
  return new Promise((res) => {
    const req = http.get(url, (r) => { r.resume(); res(r.statusCode === 200); });
    req.on('error', () => res(false));
    req.setTimeout(3000, () => { req.destroy(); res(false); });
  });
}
// a tiny static server for dist/ (used with --serve, or when the base URL is unreachable)
function serveDist(dir = DIST) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.pdf': 'application/pdf' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(dir, path.normalize(u).replace(/^([/\\])+/, ''));
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res(srv)));
}

// the median interval between animation frames on an idle page in browser br (ms), or -1 when none came in 5 s
async function rafMedian(br) {
  await br.nav('about:blank');
  const r = await br.send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise((res) => { const t = []; let last = 0, n = 0; const f = (ts) => { if (last) t.push(ts - last); last = ts; if (++n < 62) requestAnimationFrame(f); else { t.sort((x, y) => x - y); res(t[t.length >> 1]); } }; requestAnimationFrame(f); setTimeout(() => res(-1), 5000); })` });
  const v = r && r.result ? r.result.value : -1;
  return typeof v === 'number' ? v : -1;
}

module.exports = { sha, srcHash, reachable, serveDist, rafMedian };
