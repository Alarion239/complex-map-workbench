'use strict';
// tools/lib/gl_trace_stats.js (#3692, #3065): the statistics of tools/probes/gl_trace.js, read from the logs the in-page tracer
// (tools/lib/gl_trace_inject.js) keeps: the GPU fences of the warm jobs (GLR.gpuDone: submit, resolve, caller), the gap between a
// fence's resolve and the next one's submit, the first use of each draw state, and the table per job. Pure functions; times in ms
// (the page's clock, or from the rest event: whatever the caller passes, all in one).
//   a fence: { sub, done (null while unresolved), len (null likewise), stack }
//   a key (a draw state's first use): [t, 'ctx|program|colorMask|blend|target|draw fn', fs hash, stack, fs source length]

// the nearest-rank percentile (ceil(p n) of the sorted values; null entries left out); null without values
function percentile(values, p) {
  const a = values.filter((x) => x != null).sort((x, y) => x - y);
  return a.length ? a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)] : null;
}

// the source lines of a tracer stack ("url:line:col" frames joined by "<"; a named frame has no line), in order
function callerLines(stack) {
  return [...String(stack || '').matchAll(/:(\d+):\d+/g)].map((m) => +m[1]);
}

// the function a 1-based line of a source is in: the nearest "function name(" at or above it, null where there is none
function enclosingFunction(lines, lineNo) {
  for (let i = Math.min(lineNo, lines.length) - 1; i >= 0; i--) {
    const m = /^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(lines[i]);
    if (m) return m[1];
  }
  return null;
}

// the site a fence was asked for from: "function@line" of the first frame whose line is in a function, "?" where none is
function siteOf(stack, lines) {
  for (const l of callerLines(stack)) {
    const f = enclosingFunction(lines, l);
    if (f) return `${f}@${l}`;
  }
  return '?';
}

// gd: [[submit, resolve|null, stack, signalled]] -> the fences in submit order
// (capped: gpuDone settles with false when its cap ran out, or no fence could be made, with true once the GPU signalled: the 4th element;
// true here = settled at the cap, the length being the cap and not the GPU's time; null = unknown: a log without the settled value, or
// not resolved)
function fences(gd) {
  return gd
    .map(([sub, done, stack, ok]) => ({ sub, done, len: done == null ? null : done - sub, stack, capped: done == null || ok == null ? null : !ok }))
    .sort((a, b) => a.sub - b.sub);
}

// the gaps between consecutive fences in submit order: the next one's submit minus this one's resolve (negative: it was submitted before
// this one resolved, an overlap); null, with no overlap verdict, where this one never resolved; afterCapped: this one settled at its cap, so
// its resolve is later than the GPU's finish (or the cap's) and the gap is an upper bound
function gaps(fs) {
  const out = [];
  for (let i = 0; i + 1 < fs.length; i++) {
    const gap = fs[i].done == null ? null : fs[i + 1].sub - fs[i].done;
    out.push({ from: i, to: i + 1, gap, overlap: gap == null ? null : gap < 0, afterCapped: fs[i].capped === true });
  }
  return out;
}

// the first uses each fence owns: a state belongs to the first fence submitted at or after it (SLACK ms before it, as the draws of a job
// come just ahead of its gpuDone call), and only when that is within BEFORE ms; -> one array of { t, key, fsh, fsl } per fence
const SLACK = 30;
function firstUses(fs, keys, before) {
  const out = fs.map(() => []);
  for (const [t, key, fsh, , fsl] of keys) {
    const i = fs.findIndex((f) => f.sub >= t - SLACK);
    if (i >= 0 && fs[i].sub - t <= before) out[i].push({ t, key, fsh, fsl });
  }
  return out;
}

const BEFORE_MS = 600;
// a draw state's identity across runs: its colorMask, blend, kind of target (a texture's number is the order it was bound in), draw function and
// depth/stencil, and the fragment shader's hash; not the program's id or the context's (the order of first use in that run)
const stateId = (key, fsh) => key.split('|').slice(2).map((x) => (/^fb\d+$/.test(x) ? 'fb' : x)).join('|') + '#' + fsh;
// runs: [{ gd, keys }] (a run's logs, times in one clock) -> one row per job (a site) in the submit order of its first appearance:
// { job, n, min, median, p95, max (its fences' lengths over the runs), capped (how many settled at the cap) of known (with a verdict),
// pipelines (the distinct first-use states, in first-seen order) }
function byJob(runs, lines) {
  const rows = new Map();
  for (const r of runs) {
    const fs = fences(r.gd), uses = firstUses(fs, r.keys || [], BEFORE_MS);
    fs.forEach((f, i) => {
      const job = siteOf(f.stack, lines);
      const row = rows.get(job) || rows.set(job, { job, lens: [], pipelines: [], seen: new Set(), capped: 0, known: 0 }).get(job);
      row.lens.push(f.len);
      if (f.capped != null) { row.known++; if (f.capped) row.capped++; }
      for (const u of uses[i]) if (!row.seen.has(stateId(u.key, u.fsh))) { row.seen.add(stateId(u.key, u.fsh)); row.pipelines.push(u); }
    });
  }
  return [...rows.values()].map((r) => {
    const l = r.lens.filter((x) => x != null);
    return {
      job: r.job, n: r.lens.length, min: l.length ? Math.min(...l) : null, median: percentile(l, 0.5), p95: percentile(l, 0.95),
      max: l.length ? Math.max(...l) : null, capped: r.capped, known: r.known, pipelines: r.pipelines,
    };
  });
}

// the gaps by pair of jobs over the runs: { from, to, n, median, p95, min, overlaps (how many of the n were overlaps), unknown (previous fence unresolved) }
function gapTable(runs, lines) {
  const rows = new Map();
  for (const r of runs) {
    const fs = fences(r.gd);
    for (const g of gaps(fs)) {
      const from = siteOf(fs[g.from].stack, lines), to = siteOf(fs[g.to].stack, lines), k = from + '>' + to;
      const row = rows.get(k) || rows.set(k, { from, to, vals: [], overlaps: 0, unknown: 0, afterCapped: 0 }).get(k);
      if (g.afterCapped) row.afterCapped++;
      if (g.gap == null) row.unknown++; else { row.vals.push(g.gap); if (g.overlap) row.overlaps++; }
    }
  }
  return [...rows.values()].map((r) => ({
    from: r.from, to: r.to, n: r.vals.length, median: percentile(r.vals, 0.5), p95: percentile(r.vals, 0.95),
    min: r.vals.length ? Math.min(...r.vals) : null, overlaps: r.overlaps, unknown: r.unknown, afterCapped: r.afterCapped,
  }));
}

// the link fences (the programs linking while the idle queue waits): the windows between two jobs, from a fence's resolve to the next one's submit
// (the positive gaps), and how much of a window no link fence covers: windows [a, b]; links [[start, settle]]
function gapWindows(fs) {
  return gaps(fs).filter((g) => g.gap != null && g.gap > 0).map((g) => [fs[g.from].done, fs[g.to].sub]);
}
// the page's link-fence log, [[start, settle|null, ...]], as intervals: one not yet settled (null) is open-ended
const linkIntervals = (log) => log.map(([a, b]) => [a, b == null ? Infinity : b]);
function uncovered([a, b], links) {
  const iv = links.map(([x, y]) => [Math.max(x, a), Math.min(y, b)]).filter(([x, y]) => y > x).sort((p, q) => p[0] - q[0]);
  let covered = 0, end = a;
  for (const [x, y] of iv) { const from = Math.max(x, end); if (y > from) { covered += y - from; end = y; } }
  return (b - a) - covered;
}
// per window: the ms no link fence covers, and whether that is within tol (1 s: rvC's bar)
function coverage(windows, links, tol) {
  return windows.map(([from, to]) => { const u = uncovered([from, to], links); return { from, to, uncovered: u, ok: u <= tol }; });
}

const ms = (x) => (x == null ? '-' : String(Math.round(x)));
function formatJobs(table) {
  const lines = ['job (site)                         n   fence ms: min  median  p95   max   capped  pipelines'];
  for (const r of table) {
    const cols = [ms(r.min).padStart(6), ms(r.median).padStart(7), ms(r.p95).padStart(5), ms(r.max).padStart(6)].join(' ');
    lines.push(`${r.job.padEnd(34)} ${String(r.n).padStart(2)}   ${cols}   ${(r.capped + '/' + r.known).padStart(6)}  ${r.pipelines.length}`);
    for (const u of r.pipelines) lines.push(`    ${u.key.replace(/^c\d+\|/, '')}  fs ${u.fsh} (${u.fsl} chars)`);
  }
  return lines.join('\n');
}
function formatGaps(table) {
  const lines = ['gap = the next job\'s submit minus the previous fence\'s resolve (ms); negative = overlap,'
    + ' the next was submitted before the previous resolved',
    'from > to                                     n   median   p95    min   overlaps  unknown  after capped'];
  for (const r of table) {
    const cols = [ms(r.median).padStart(8), ms(r.p95).padStart(6), ms(r.min).padStart(6), String(r.overlaps).padStart(8),
      String(r.unknown).padStart(8), String(r.afterCapped).padStart(13)];
    lines.push(`${(r.from + ' > ' + r.to).padEnd(44)} ${String(r.n).padStart(2)} ${cols.join(' ')}`);
  }
  lines.push('(a fence\'s resolve time is when the page saw gpuDone settle, a poll, not when the GPU finished: a gap is an upper bound on the idle time'
    + ' between two jobs, an overlap is real; a fence capped by gpuDone\'s maxMs (3 s) or warmFence\'s cap (60 s)'
    + ' settled at the cap, not at the GPU\'s finish)');
  return lines.join('\n');
}

// --isolate's census of the draw states (#4037). A key is 'ctx|program|colorMask|blend|target|draw fn' (+ '|depth' / '|stencil'), its target's state
// 'type+bits x attachments sSamples WxH' (or 'def sSamples WxH' for the canvas).
// whether llvmpipe builds the state as an opaque one: a single target, no samples, no blend, every colour channel written, no depth or stencil test
function isOpaque(key, tgt) {
  const [, , mask, blend, , , ...more] = key.split('|'), t = String(tgt).split(' '), n = /x(\d+)$/.exec(t[0]);
  return mask === '1111' && blend === '-' && !more.length && (!n || n[1] === '1') && t[1] === 's0';
}
const kiB = (chars) => chars / 1024;
// ms per KiB of a program's inlined source; null without a size
const msPerKiB = (t, kib) => (kib ? t / kib : null);
const med = (a) => { const x = a.slice().sort((p, q) => p - q), k = x.length; return k % 2 ? x[k >> 1] : Math.round((x[k / 2 - 1] + x[k / 2]) / 2); };

// the per-state rows of a side's runs, in the order of the first use. A run: { prof: [[name, inverse, fs length, key, t0, vs length]],
// keysAbs: [[t, key, fs hash, stack, fs length, pre, build, target, vs length]], pic, ready, inl: { fs hash: inlined characters } }.
// A row: the state's id (the same from run to run: the program's name and source lengths, and the state), its median, min and max build
// (ms), the inlined KiB, ms per KiB of the median, the opaque flag, and where each run's first use fell (P before the first picture,
// R before ready, 'after').
function isolateRows(runs) {
  const rows = new Map();
  for (const r of runs) {
    const byLen = new Map(r.prof.map(([name, inv, fsl, key, , vsl]) => [vsl + '/' + fsl, { name: name + (inv ? ' (inv)' : ''), kind: key === 'static' ? 'fixed' : /^inv\|/.test(key) ? 'per-chain inverse' : /^tf/.test(name) ? 'per-step' : 'per-chain' }]));
    for (const [t, key, hash, stack, fsl, , build, tgt, vsl] of r.keysAbs) {
      if (build == null) continue;
      const [ctx, , mask, blend, target, fn, ...more] = key.split('|'), pg = byLen.get(vsl + '/' + fsl) || { name: '?', kind: '?' };
      const canvas = target === 'def' ? 'canvas' : 'fbo';
      const id = `${pg.name}|${vsl}/${fsl}|${ctx}|${mask}|${blend}|${canvas} ${tgt}|${fn}|${more.join('|')}`;
      const e = rows.get(id) || rows.set(id, { id, name: pg.name, kind: pg.kind, fsl, kib: null, opaque: isOpaque(key, tgt), state: `${ctx} ${mask} ${blend === 'B' ? 'blend' : 'opaque'} ${canvas} ${tgt} ${fn}${more.length ? ' ' + more.join(' ') : ''}`, site: stack.split('<')[1] || '', t: [], build: [], before: [], n: 0 }).get(id);
      if (e.kib == null && r.inl && r.inl[hash] != null) e.kib = kiB(r.inl[hash]);
      e.n++; e.t.push(t); e.build.push(build); e.before.push(t < (r.pic || Infinity) ? 'P' : t < (r.ready || Infinity) ? 'R' : 'after');
    }
  }
  return [...rows.values()].map((e) => Object.assign(e, { med: med(e.build), min: Math.min(...e.build), max: Math.max(...e.build), tMed: med(e.t), perKiB: msPerKiB(med(e.build), e.kib), before: [...new Set(e.before)].join('/') }))
    .sort((a, b) => a.tMed - b.tMed);
}
const fix = (x, d = 1) => (x == null ? '-' : x.toFixed(d));
function formatIsolate(rows) {
  const lines = ['first use (med) | before | build ms med [min-max] | runs | program | kind | fs kB | inlined KiB | ms/KiB | opaque | state (context, mask, blend, target fmt+bits x attachments, samples, viewport, draw) | site'];
  for (const e of rows) lines.push(`${e.tMed} | ${e.before} | ${e.med} [${e.min}-${e.max}] | ${e.n} | ${e.name} | ${e.kind} | ${(e.fsl / 1000).toFixed(1)} | ${fix(e.kib)} | ${fix(e.perKiB)} | ${e.opaque ? 'opaque' : 'not'} | ${e.state} | ${e.site}`);
  return lines.join('\n');
}

// A against B, key by key: { id, a, b (a row, or null where the key is on one side only), delta (B's median build minus A's), beyond (the
// two sides' min-max spreads do not overlap) }, the biggest change first
function abRows(rowsA, rowsB) {
  const a = new Map(rowsA.map((r) => [r.id, r])), b = new Map(rowsB.map((r) => [r.id, r])), out = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(id) || null, y = b.get(id) || null;
    out.push({ id, a: x, b: y, delta: x && y ? y.med - x.med : null, beyond: !!(x && y && (y.min > x.max || y.max < x.min)) });
  }
  return out.sort((p, q) => Math.abs(q.delta == null ? (q.a || q.b).med : q.delta) - Math.abs(p.delta == null ? (p.a || p.b).med : p.delta));
}
// the sum of each side's median builds over the keys (a key on one side only counts on that side)
const abTotals = (ab) => ({ a: ab.reduce((s, r) => s + (r.a ? r.a.med : 0), 0), b: ab.reduce((s, r) => s + (r.b ? r.b.med : 0), 0) });
function formatAb(ab) {
  const cell = (r) => (r ? `${r.med} [${r.min}-${r.max}] x${r.n}` : '-');
  const lines = ['A -> B: build ms, median [min-max] over the runs | delta | beyond spread | inlined KiB | opaque | key (program | vs/fs length | context | mask | blend | target | draw)'];
  for (const r of ab) {
    const x = r.a || r.b;
    lines.push(`${cell(r.a)} -> ${cell(r.b)} | ${r.delta == null ? (r.a ? 'only in A' : 'only in B') : (r.delta > 0 ? '+' : '') + r.delta} | ${r.beyond ? 'YES' : 'no'} | ${fix(x.kib)} | ${x.opaque ? 'opaque' : 'not'} | ${r.id}`);
  }
  const t = abTotals(ab);
  lines.push(`sum of the medians: A ${t.a} ms, B ${t.b} ms (${r1(t.b - t.a)} ms); ${ab.filter((r) => r.beyond).length} of ${ab.length} keys changed beyond their spread`);
  return lines.join('\n');
}
const r1 = (x) => (x > 0 ? '+' : '') + x;

module.exports = {
  percentile, callerLines, enclosingFunction, siteOf, fences, gaps, firstUses, byJob, gapTable, gapWindows, linkIntervals, uncovered, coverage,
  isOpaque, kiB, msPerKiB, isolateRows, formatIsolate, abRows, abTotals, formatAb, formatJobs, formatGaps, BEFORE_MS,
};
