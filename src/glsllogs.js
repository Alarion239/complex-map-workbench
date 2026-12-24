// @ts-check
'use strict';
// A large typed formula's run of log terms as one loop (GLChain's custom formulas, #4044). A sum c₁·(log P₁ − log Q₁) +
// c₂·(log P₂ − log Q₂) + … written out has two clog calls a term, and a shader compiler that inlines every call (Direct3D's
// FXC behind ANGLE, the Vulkan drivers) compiles a copy of clog for each: the Mountain King's 29 logs are about a third of
// its step's inlined size. A run of such terms long enough that its logs inline past LOOP_KIB is generated as straight-line
// code for each term's P, Q and c, kept in arrays, and a loop over the terms whose trip count is a uniform (so no compiler
// unrolls it), with one clog call for the P's and one for the Q's. The loop does what the written-out terms do, in the
// same order: the sum so far plus c·(log P − log Q), term after term, so its values are the same. Any other sum, and a
// shorter run, is GLChain's own straight-line code: what this module does not take keeps its GLSL byte for byte.
//   map(n, ctx)  -> the sum's value (a GLSL name), or null: genCustom's code for an 'add' node
//   pair(n, ctx) -> [centre, point] names, or null: the sheet code's (genCustomPair), each log on its own sheet and local
//                   cut, its digit read from combo in the order the written-out code reads them (a term's P, then its Q)
//   runOf(n, dep) -> { leaves, a, b } | null: the longest run of such terms in a left-associated sum (leaves[a..b])
const LogLoop = (() => {
  // the inlined size of one clog call (ci/glsl_inline.js's measure of the library's clog with its callees; test/t_glsl_logs.js
  // holds it to that measure), and the size of a run's logs past which the run is a loop. LOOP_KIB sits between 9 terms'
  // logs (18 × 1.22 = 22.0 KiB) and 10 terms' (24.4 KiB), so a run of 10 terms or more is a loop: t_glsl_logs' 9- and
  // 10-term rows fail if it moves past either. Today only the Mountain King's run (14 terms) crosses it: every other
  // program the page links (856) is byte-identical with and without this module. The loop's cost to a glide frame is
  // per pixel; on lavapipe it is within the A/A noise of paired runs (drawInverse.colour and drawColorPlot, #4074), too
  // coarse to settle it, so whether the line stands is judged on the mac-gpu row: the Mountain King's paired glide at dpr 2.
  // Its off position is LOOP_KIB = Infinity: no run is a loop, and every program is the written-out code again.
  const CLOG_KIB = 1.22, LOOP_KIB = 24;
  const isLog = (n) => !!n && n.t === 'call' && n.f === 'log';
  // an argument without a branch node or a loop: z (and x, y, r, θ), constants, + − × ÷, negation and integer powers
  // that are literal numbers (genCustom writes their rounds out, the sheet code calls cipow: neither reads a digit)
  function plain(n, dep) {
    if (!dep(n)) return true;
    switch (n.t) {
      case 'var': return true;
      case 'neg': return plain(n.a, dep);
      case 'add': case 'sub': case 'mul': case 'div': return plain(n.a, dep) && plain(n.b, dep);
      case 'pow': return n.b.t === 'num' && n.b.param == null && n.b.v.im === 0 && Number.isInteger(n.b.v.re) && Math.abs(n.b.v.re) <= 4096 && plain(n.a, dep);
    }
    return false;
  }
  // a term c·(log P − log Q): c constant, P and Q plain and not constant
  const termOf = (n, dep) => n.t === 'mul' && !dep(n.a) && n.b.t === 'sub' && isLog(n.b.a) && isLog(n.b.b)
    && dep(n.b.a.a) && dep(n.b.b.a) && plain(n.b.a.a, dep) && plain(n.b.b.a, dep);
  function runOf(n, dep) {
    const leaves = [];
    for (let x = n; ; x = x.a) { if (x.t !== 'add' || !dep(x)) { leaves.unshift(x); break; } leaves.unshift(x.b); }
    let best = null;
    for (let a = 0; a < leaves.length;) {
      let b = a;
      while (b < leaves.length && termOf(leaves[b], dep)) b++;
      if (b > a && (!best || b - a > best.b - best.a + 1)) best = { leaves, a, b: b - 1 };
      a = b > a ? b : a + 1;
    }
    return best && 2 * (best.b - best.a + 1) * CLOG_KIB > LOOP_KIB ? best : null;
  }
  // the sum of leaves[0..k] as a node (the left-associated sum's own node: its code is GLChain's)
  const prefix = (n, leaves, k) => { let x = n; for (let i = leaves.length - 1; i > k; i--) x = x.a; return x; };
  const list = (type, xs) => `${type}[${xs.length}](${xs.join(', ')})`;

  // the run's arrays and its trip count (a uniform: a cell written with the count)
  const bound = (ctx, N) => { const cell = ctx.A.cell(); ctx.writers.push((put) => put(cell.c, N, 0)); return `int(${cell.x})`; };
  // the leaves after the run, added to the sum one after another, as GLChain's 'add' does
  function rest(ctx, run, acc, add) {
    for (const t of run.leaves.slice(run.b + 1)) acc = add(acc, ctx.g(t));
    return acc;
  }

  // ctx: { g (node -> its GLSL name), name () -> a fresh name, line (GLSL statements), dep, A and writers (GLChain's cells
  // and their writers), TH (the formula's cut) }
  function map(n, ctx) {
    const run = runOf(n, ctx.dep);
    if (!run) return null;
    const terms = run.leaves.slice(run.a, run.b + 1), acc = run.a > 0 ? ctx.g(prefix(n, run.leaves, run.a - 1)) : null;
    const c = [], p = [], q = [];
    for (const t of terms) { c.push(ctx.g(t.a)); p.push(ctx.g(t.b.a.a)); q.push(ctx.g(t.b.b.a)); }
    const id = ctx.name(), N = terms.length, j = `${id}_j`, s = `${id}_t`;
    ctx.line(`  vec2 ${id}_c[${N}] = ${list('vec2', c)}, ${id}_p[${N}] = ${list('vec2', p)}, ${id}_q[${N}] = ${list('vec2', q)};
  vec2 ${id} = ${acc || 'vec2(0.0)'};
  for (int ${j} = 0; ${j} < ${bound(ctx, N)}; ${j}++) {
    vec2 ${s} = cmul(${id}_c[${j}], clog(${id}_p[${j}], ${ctx.TH}, 0.0) - clog(${id}_q[${j}], ${ctx.TH}, 0.0));
    ${id} = ${acc ? `${id} + ${s}` : `${j} == 0 ? ${s} : ${id} + ${s}`};
  }`);
    return rest(ctx, run, id, (x, v) => { const nm = ctx.name(); ctx.line(`  vec2 ${nm} = ${x} + ${v};`); return nm; });
  }
  // ctx: as map's, g answering [centre, point], with rads (the formula's branch nodes' radix cells, in the order their
  // digits are read), theta (the formula's cut) and bn (a log node -> Funcs.branchNode's node)
  function pair(n, ctx) {
    const run = runOf(n, ctx.dep);
    if (!run) return null;
    const terms = run.leaves.slice(run.a, run.b + 1), acc = run.a > 0 ? ctx.g(prefix(n, run.leaves, run.a - 1)) : null;
    const c = [], pc = [], pw = [], qc = [], qw = [], r = [];
    // (in tree order, as the written-out code allocates them: c, P's cells and its node's, then Q's)
    const node = (x) => { const rc = ctx.A.cell(), bn = ctx.bn(x); ctx.rads.push(rc); ctx.writers.push((put) => put(rc.c, bn.n, ctx.theta)); r.push(`vec2(${rc.x}, ${rc.y})`); };
    for (const t of terms) {
      c.push(ctx.g(t.a)[0]);
      const P = ctx.g(t.b.a.a); node(t.b.a); pc.push(P[0]); pw.push(P[1]);
      const Q = ctx.g(t.b.b.a); node(t.b.b); qc.push(Q[0]); qw.push(Q[1]);
    }
    const id = ctx.name(), N = terms.length, j = `${id}_j`;
    const at = (x) => `s = cxs0_dig(r.x, c) + floor((r.y - carg(${x})) / (2.0 * CX_PI)); th = carg(${x}) + CX_PI;`;
    const sum = (x, t) => (acc ? `${x} + ${t}` : `${j} == 0 ? ${t} : ${x} + ${t}`);
    ctx.line(`  vec2 ${id}_k[${N}] = ${list('vec2', c)}, ${id}_pc[${N}] = ${list('vec2', pc)}, ${id}_pw[${N}] = ${list('vec2', pw)};
  vec2 ${id}_qc[${N}] = ${list('vec2', qc)}, ${id}_qw[${N}] = ${list('vec2', qw)}, ${id}_r[${2 * N}] = ${list('vec2', r)};
  vec2 ${id}c = ${acc ? acc[0] : 'vec2(0.0)'}, ${id}w = ${acc ? acc[1] : 'vec2(0.0)'};
  for (int ${j} = 0; ${j} < ${bound(ctx, N)}; ${j}++) {
    vec2 r = ${id}_r[2 * ${j}], a = ${id}_pc[${j}]; float s, th;
    ${at('a')}
    vec2 lc = clog(a, th, s), lw = clog(${id}_pw[${j}], th, s);
    r = ${id}_r[2 * ${j} + 1]; a = ${id}_qc[${j}];
    ${at('a')}
    vec2 tc = cmul(${id}_k[${j}], lc - clog(a, th, s)), tw = cmul(${id}_k[${j}], lw - clog(${id}_qw[${j}], th, s));
    ${id}c = ${sum(`${id}c`, 'tc')}; ${id}w = ${sum(`${id}w`, 'tw')};
  }`);
    return rest(ctx, run, [`${id}c`, `${id}w`], (x, v) => { const nm = ctx.name(); ctx.line(`  vec2 ${nm}c = ${x[0]} + ${v[0]};\n  vec2 ${nm}w = ${x[1]} + ${v[1]};`); return [`${nm}c`, `${nm}w`]; });
  }
  return { CLOG_KIB, LOOP_KIB, runOf, map, pair };
})();
export { LogLoop };
