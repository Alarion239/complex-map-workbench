#!/usr/bin/env node
'use strict';
// Γ's series-reversion tables built by two versions of src/reversion.js, compared byte for byte (#2794): for a change to
// the build that must not change a table (a faster form of the same arithmetic). Four requests (03-glide-rev.js revAsk's,
// the s 90 view at (−0.5, 0) and the ×10 one at (0, 0.5)): Inside a disc of radius 0.9 (S the grown disc and the zoom's
// centre p), as the page asks for them, and Everywhere (S the guarded view and p), the largest table, which the page does
// not ask for (Everywhere keeps the carried mesh) but #2794 measures. Each is built as the worker builds it
// (src/revworker.js: Γ, Γ′ = Γψ, Γ at many points, its first 41 poles; pruned), and its packed arrays (f64, starts,
// counts, refs) hashed with FNV-1a. Then Reversion.drift over it, as the page's revBlend (03-glide-rev.js) asks at its
// first bound (Γ's zoom from p = 2 at t0 = 0.001, the values about S's centre): its d and dp compared exactly, as drift
// takes enclose's bounds. The requests, Γ's step and the tolerance are copies of the page's and the worker's constants
// (revAsk's, src/revworker.js's gamma and tol): change them there and here together.
//
//   node tools/rev_tables.js [--ref COMMIT] [--only all-s90,...]
//
// --ref COMMIT  the other side: that commit's src/reversion.js and src/cx.js, written under .ci/rev-tables-<commit>/
// --only        the requests to build (default all four: all-s90, all-x10, in-s90, in-x10)
// One line per request: each side's hash, cells, refs, build ms and drift's d and dp (null: drift answers none). Exit 1
// when a table or its drift differs between the sides.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..');

const VIEW_S90 = { x0: -7.691678574363462, x1: 6.691678574363462, y0: -6.125011907696796, y1: 6.125011907696796 };
const VIEW_X10 = { x0: -0.7267213041786277, x1: 1.0195077886470876, y0: -0.1200546375119611, y1: 1.120054637511961 };
const DISC = { x0: -1.35, x1: 2, y0: -1.35, y1: 1.35 };
const REQS = {
  'all-s90': { S: { x0: -7.566666666666666, x1: 6.566666666666666, y0: -6, y1: 6 }, V: VIEW_S90, tol: { px: 1 / 180, D: 18.54052618215328 } },
  'all-x10': { S: { x0: -0.7066666666666667, x1: 2, y0: -0.10000000000000009, y1: 1.1 }, V: VIEW_X10, tol: { px: 1 / 1800, D: 2.9607506555676792 } },
  'in-s90': { S: DISC, V: VIEW_S90, tol: { px: 1 / 180, D: 4.302615483633182 } },
  'in-x10': { S: DISC, V: VIEW_X10, tol: { px: 1 / 1800, D: 4.302615483633182 } },
};
const P = [2, 0], T0 = 0.05, K = 10, ZOOM_T0 = 0.001;

// the modules of a side: this checkout's, or a commit's written out
function sideOf(ref) {
  if (!ref) return { name: 'this', dir: path.join(ROOT, 'src') };
  const sha = execFileSync('git', ['rev-parse', '--short=12', ref], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dir = path.join(ROOT, '.ci', `rev-tables-${sha}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of ['reversion.js', 'cx.js']) fs.writeFileSync(path.join(dir, f), execFileSync('git', ['show', `${sha}:src/${f}`], { cwd: ROOT }));
  return { name: sha, dir };
}

function buildAll(side, names) {
  const Reversion = require(path.join(side.dir, 'reversion.js'));
  const CX = require(path.join(side.dir, 'cx.js'));
  const st = { f: CX.gamma, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), fInto: CX.gammaInto, poles: Array.from({ length: 41 }, (_, k) => CX.C(-k, 0)) };
  const p = CX.C(P[0], P[1]), out = {};
  for (const name of names) {
    const { S, V, tol } = REQS[name];
    const t0 = performance.now();
    const tab = Reversion.build(Object.assign({}, st, { S, V, K, tol: (z) => tol.px * Math.max(T0, CX.abs(CX.sub(z, p)) / tol.D) }));
    const ms = performance.now() - t0, pk = tab.packed;
    let h = 2166136261;
    for (const a of [pk.f64, pk.starts, pk.counts, pk.refs]) {
      const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
      for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619) >>> 0;
    }
    // (revBlend's first drift: the zoom G at t0 and the values within hd + hd / 16 of S's centre's)
    const fp = CX.gamma(p), ll = CX.log(st.df(p)), k = CX.scale(CX.exp(CX.scale(ll, ZOOM_T0 - 1)), 1 / ZOOM_T0);
    const c0 = CX.sub(CX.add(CX.scale(p, 1 - ZOOM_T0), CX.scale(fp, ZOOM_T0)), CX.mul(k, fp));
    const yc = CX.C((S.x0 + S.x1) / 2, (S.y0 + S.y1) / 2), hd = Math.hypot(S.x1 - S.x0, S.y1 - S.y0) / 2;
    const dr = Reversion.drift(pk, { alpha: k, beta: c0, gamma: 1 / ZOOM_T0, delta: CX.scale(p, 1 - 1 / ZOOM_T0), q: CX.div(CX.sub(yc, c0), k), rq: (hd + hd / 16) / CX.abs(k), Y: S });
    out[name] = { h: h.toString(16).padStart(8, '0'), cells: tab.cellCount, refs: pk.refs.length, ms: Math.round(ms), drift: dr ? [dr.d, dr.dp] : null };
  }
  return out;
}

function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const names = opt('only', Object.keys(REQS).join(',')).split(',');
  for (const n of names) if (!REQS[n]) throw new Error(`no request ${n}`);
  const sides = [sideOf(null)];
  if (opt('ref', null)) sides.push(sideOf(opt('ref')));
  const got = sides.map((s) => buildAll(s, names));
  let bad = 0;
  for (const n of names) {
    const same = got.every((g) => g[n].h === got[0][n].h && JSON.stringify(g[n].drift) === JSON.stringify(got[0][n].drift));
    if (!same) bad++;
    console.log(`${sides.length < 2 ? '' : same ? 'same  ' : 'DIFF  '}${n.padEnd(8)} ${sides.map((s, i) => `${s.name} ${got[i][n].h} (${got[i][n].cells} cells, ${got[i][n].refs} refs, ${got[i][n].ms} ms, drift ${JSON.stringify(got[i][n].drift)})`).join('  ')}`);
  }
  if (sides.length > 1) console.log(bad ? `${bad} table(s) or their drift differ` : 'every table and its drift is the same on both sides');
  process.exit(bad ? 1 : 0);
}
if (require.main === module) main();
