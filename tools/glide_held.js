#!/usr/bin/env node
'use strict';
// Held glide frames of two builds, side by side (#2901): whether they draw the same pixels, and the GPU time of the carried
// colour pass. For a change meant to keep every pixel (a faster form of the same arithmetic). Per scene, source view and
// glide place u: the frame is held (__cmwSteps({ x: u }), its programs linked and drawn, no glide table being built or
// warmed), the left pane's pixels are hashed (FNV-1a over canvasL's RGBA), and the frame is redrawn REDRAWS times at places
// 1e-7 apart with each GLR.drawInverse colour call (drawInverse.colour, as tools/glide_attrib.js splits the passes)
// bracketed by a 1-px readPixels; its median ms is kept (a redraw that draws no colour pass adds none). The pixels are read
// until two reads STABLE_MS apart agree (a held frame may still refine after it is drawn); one that never does in STABLE_READS
// reads is unsettled.
//
//   node tools/glide_held.js [--dist DIR] [--ref COMMIT | --ref-dist DIR] [--scenes a,b] [--setup EXPR] [--views V]
//                            [--us u,u,...] [--rest] [--rounds N] [--dpr N] [--out FILE]
//
// --dist        this side's build (default the checkout's dist/)
// --ref COMMIT  the other side, built in a worktree under .ci/ (ci/reference.js); --ref-dist DIR: a built one instead.
//               With neither, this side is read alone
// --scenes      tools/glide_perf.js's scenes (default gammad)
// --setup EXPR  a page expression evaluated once each scene is open and settled, before its scope is set, e.g. an example
//               opened on the scene's page ("__cmwExample(15)", the Mountain King on def: Everywhere); the default view is
//               then the page's own after it (own@)
// --views       the source views to hold: tag@cx,cy,s, separated by ';' (default x1@ the scene's own view)
// --us          the glide places (default 0.05,0.25,0.5,0.9)
// --rest        each view's frame at rest on plane 0 is read too, before the places, as the place 'rest' (no colour ms)
// --rounds N    each side is read N times in fresh browsers, the sides alternating (default 2); a side's rounds must hash
//               alike, and its time is the median over its rounds
// --dpr, --out  as tools/glide_perf.js
// One line per held frame: the hashes (one when the sides agree), the share of the pane inked, the frame's glide path,
// the colour pass's ms on each side, and this side's colour plots drawn for it (GLR.drawColorPlot's calls from the place's
// setting to its read, by kind: plain or noValue, alpha<1, under; none where the frame drew its plots from a kept layer). Exit 1 when a held frame's pixels differ between the sides or between a side's rounds,
// or when one is unsettled on a side (its hashes are not a settled frame's).
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { buildReference } = require(path.join(ROOT, 'ci', 'reference.js'));
const P = require('./glide_perf.js');

const REDRAWS = 5, STABLE_MS = 500, STABLE_READS = 20;
// the colour pass's timer, installed once the scene is open: the GL contexts are inject.js's (__perf.gls)
const WRAP = `(() => {
  const T = window.__held = { list: [], plots: {} }, px = new Uint8Array(4), dcp = GLR.drawColorPlot;
  GLR.drawColorPlot = function (st) {
    const k = (st && st.noValue ? 'noValue' : 'plain') + (st && st.alpha < 1 ? ' alpha<1' : '') + (st && st.under ? ' under' : '');
    T.plots[k] = (T.plots[k] || 0) + 1;
    return dcp.apply(this, arguments);
  };
  const sync = () => { for (const g of __perf.gls || []) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) {} if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  GLR.drawInverse = function (...a) { if (!(a[0] && a[0].carry && !a[0].edge)) return f.apply(this, a); sync(); const t0 = performance.now(); try { return f.apply(this, a); } finally { sync(); T.list.push(performance.now() - t0); } };
  return 1;
})()`;
// the left pane's pixels: their FNV-1a hash and the share inked (a channel below 200)
const HASH = `(() => {
  const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261, inked = 0;
  for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619) >>> 0;
  for (let i = 0; i < d.length; i += 4) if (Math.min(d[i], d[i + 1], d[i + 2]) < 200) inked++;
  return { h: h.toString(16).padStart(8, '0'), inked: +(inked / (c.width * c.height)).toFixed(4), path: (__cmwSteps().glide || {}).path || null };
})()`;
// a frame drawn and nothing pending: its programs linked, no frame queued, no glide table being built, warmed or faded in
const QUIET = `__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending
  && (typeof __cmwGlideRev !== 'function' || (() => { const k = __cmwGlideRev(); return !k.busy && !k.warm && !k.fading; })())`;

const median = (l) => { const s = l.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length ? (s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2) : NaN; };

// the left pane's pixels once two reads STABLE_MS apart agree (a frame may still refine after it is drawn) -> HASH's
// { h, inked, path } with reads and settled
async function stableHash(B) {
  let px = await B.ev(HASH), reads = 1, settled = false;
  for (; reads < STABLE_READS; reads++) {
    await new Promise((res) => setTimeout(res, STABLE_MS));
    await B.until(QUIET, 60000, 100);
    const again = await B.ev(HASH);
    if (again.h === px.h) { settled = true; break; }
    px = again;
  }
  return Object.assign(px, { reads, settled });
}
// one round of a side: every scene, view and place -> { 'scene view u': { h, inked, path, ms } }
async function readSide(dist, o) {
  const { base, close } = await P.pageBase({ dist });
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: o.dpr, kit: true });
  const got = {};
  try {
    for (const key of o.scenes) {
      await P.openRun(B, base, key);
      await P.settle(B);
      if (o.setup) { await B.ev(o.setup); await P.settle(B); }
      await B.ev(`(__perf.sync = false, __cmwSteps({ scope: '${P.RUNS[key][2]}', surf: '${P.RUNS[key][1]}', go: 0, now: true }), 1)`);
      await B.ev(WRAP);
      const views = o.views || [o.setup ? ['own', await B.ev('__cmwClipWin().srcView')] : ['x1', P.stateOf(key).srcView]];
      for (const [tag, v] of views) {
        await B.ev('__held.plots = {}, __cmwSteps({ park: 0 }), 1');
        await B.until('__cmwSteps().x === 0 && !__cmwSteps().moving', 60000, 100);
        await B.ev(`__cmwSet('srcView', ${JSON.stringify(v)}), 1`);
        await B.until(QUIET, 180000, 100);
        if (o.rest) got[`${key} ${tag} rest`] = Object.assign(await stableHash(B), { ms: NaN, n: 0, plots: await B.ev('__held.plots') });
        for (const u of o.us) {
          await B.ev(`__held.plots = {}, __cmwSteps({ x: ${u} }), 1`);
          await B.until(`(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })() && ${QUIET}`, 180000, 100);
          const px = Object.assign(await stableHash(B), { plots: await B.ev('__held.plots') });
          await B.ev('__held.list = [], 1');
          for (let i = 1; i <= REDRAWS; i++) await B.ev(`new Promise((res) => { __cmwSteps({ x: ${u} + ${i * 1e-7} }); requestAnimationFrame(() => requestAnimationFrame(() => res(1))); })`);
          const l = await B.ev('__held.list');
          got[`${key} ${tag} u${u}`] = Object.assign(px, { ms: median(l), n: l.length });
        }
      }
    }
  } finally {
    await B.close();
    close();
  }
  return got;
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scenes = opt('scenes', 'gammad').split(',');
  for (const s of scenes) if (!P.RUNS[s]) throw new Error(`no scene ${s}`);
  const views = opt('views', null) && opt('views').split(';').map((t) => { const [tag, a] = t.split('@'); const [cx, cy, s] = a.split(',').map(Number); return [tag, { cx, cy, s }]; });
  const o = { scenes, views, us: opt('us', '0.05,0.25,0.5,0.9').split(',').map(Number), dpr: +opt('dpr', '1'), setup: opt('setup', ''), rest: argv.includes('--rest') };
  const rounds = +opt('rounds', '2');
  const sides = [['this', path.resolve(opt('dist', path.join(ROOT, 'dist')))]];
  if (opt('ref', null)) sides.push(['ref', buildReference(opt('ref')).dist]);
  else if (opt('ref-dist', null)) sides.push(['ref', path.resolve(opt('ref-dist'))]);
  const reads = Object.fromEntries(sides.map(([s]) => [s, []]));
  for (let r = 0; r < rounds; r++) {
    for (const [s, dist] of r % 2 ? sides.slice().reverse() : sides) reads[s].push(await readSide(dist, o));
  }
  let bad = 0;
  const out = { meta: { dpr: o.dpr, rounds, sides: Object.fromEntries(sides) }, frames: {} };
  for (const k of Object.keys(reads.this[0])) {
    const row = {};
    for (const [s] of sides) {
      const l = reads[s].map((g) => g[k]);
      const ms = l.map((x) => x.ms).filter((x) => x === x);
      row[s] = { hashes: [...new Set(l.map((x) => x.h))], settled: l.every((x) => x.settled), inked: l[0].inked, path: l[0].path, ms: ms.length ? +median(ms).toFixed(1) : null, rounds: l };
    }
    const all = [...new Set(sides.flatMap(([s]) => row[s].hashes))];
    row.same = all.length === 1;
    row.settled = sides.every(([s]) => row[s].settled);
    if (!row.same || !row.settled) bad++;
    out.frames[k] = row;
    const ms = sides.map(([s]) => `${s} ${row[s].ms} ms`).join(', ');
    console.log(`${!row.settled ? 'UNSETTLED' : row.same ? 'same' : 'DIFF'}  ${k.padEnd(22)} ${sides.map(([s]) => `${s} ${row[s].hashes.join('/')}`).join('  ')}  inked ${row.this.inked}  ${row.this.path}  colour ${ms}  plots ${JSON.stringify(row.this.rounds[0].plots)}`);
  }
  if (opt('out', null)) fs.writeFileSync(opt('out'), JSON.stringify(out, null, 1));
  console.log(bad ? `${bad} held frame(s) differ or never settled` : 'every held frame is the same on both sides');
  process.exit(bad ? 1 : 0);
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(2); });
