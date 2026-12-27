// Node checks of the P2 renderer sources (no GPU): SPEC 6.1's byte-identity contract of REGION_FS against the fixtures
// recorded before P2 (test/fixtures/region_fs_*.glsl, from notes/backup-pre-sphere/src/gl.js), and the structure of
// GLChain.build(...).inverse (SPEC 4.1): the key is Inverse.inverseKey, the program's op list is Inverse.stepOps of
// every live step in order, the uInv allocator covers every op's parameters, a parameter change keeps the key, an
// eligibility flip changes it without touching the forward key or layout, and the walker nests one loop per
// multivalued op; the inverse program's leaf reaches each of its heavy helpers from one call site; and every program's
// two stages agree on their varyings' centroid qualifier (GLR._src.DEFS); and Γ's glide by its series-reversion table
// (the REV op: its members, its program's cells, GLSLRev.pack's layout). The GPU side is test/glsl_inverse_test.js.
// Run: node test/t_gl_inverse.js
const fs = require('fs'), path = require('path');
const { preprocess, functions, inline } = require('../ci/glsl_inline.js');
const ctx = require('./lib/gl_vm').loadGL();   // (gl.js: src/gl/*.js joined, as build.py does)
const { Funcs, Inverse, GLChain, GLR, Reversion, GLSLRev, CX } = ctx;
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
// ---- REGION_FS byte identity (patterns 0-8 since P3) ----
// P3 re-recorded the fixtures after a reviewed diff (SPEC 6.1): against the pre-P3 fixtures (region_fs_*.pre-p3.glsl,
// the P2 contract for patterns 0-7) the only additions are the uSphN uniform and the pattern-8 branch
const P8_UNIFORM = 'uniform float uSphN;\n';
const p8Branch = (src) => { const i = src.indexOf('  } else if (uPattern == 8) {'), j = src.indexOf('  } else {                          // Solid'); return i >= 0 && j > i ? src.slice(i, j) : null; };
for (const [k, sph] of [['flat', false], ['sphere', true]]) {
  const want = fs.readFileSync(path.join(__dirname, 'fixtures', `region_fs_${k}.glsl`), 'utf8');
  const pre = fs.readFileSync(path.join(__dirname, 'fixtures', `region_fs_${k}.pre-p3.glsl`), 'utf8');
  const got = GLR._src.REGION_FS(sph);
  check(`REGION_FS(${sph}) byte-identical to the fixture`, got === want, `${got.length} vs ${want.length}`);
  const br = p8Branch(got);
  check(`REGION_FS(${sph}) minus the pattern-8 branch and uSphN is the pre-P3 fixture`, !!br && got.replace(br, '').replace(P8_UNIFORM, '') === pre);
}
// the analytic pattern template shares the pattern formulas (PAT_CHAIN) with REGION_FS
const chainOf = (src) => src.slice(src.indexOf('  if (uPattern == 1) {'), src.lastIndexOf('  } else {                          // Solid'));
// (P2 review fixes: the analytic chain skips the polar near-origin fade where Lambda is exact, and uses ixChecker, the
// clamped checker filter with a float32 floor; P3: the spherical checker reads (ln rho, theta) and their footprints
// from the walk's polar block (sl8, slw8) instead of the fwidth coordinates; nothing else differs)
{
  const fade = '    col = mix(c0, col, clamp(0.5 + (rc - 1.0) / max(fgr * 12.0, 1e-9), 0.0, 1.0));';
  const sl = '    vec2 sl = gp * (TAU / 16.0), slw = gpw * (TAU / 16.0);   // (ln rho, theta) about the origin and their footprints\n';
  const fw = chainOf(GLR._src.PATTERN_SRC('fwidth')), an = chainOf(GLR._src.PATTERN_SRC('analytic'));
  check('PATTERN_SRC analytic and fwidth share the pattern formulas (three stated differences)', fw.includes(fade) && fw.includes(sl) && an === fw.replace(fade, '    if (!lamP) col = mix(c0, col, clamp(0.5 + (rc - 1.0) / max(fgr * 12.0, 1e-9), 0.0, 1.0));').replace(sl, '    vec2 sl = sl8, slw = slw8;\n').replace(/\bchecker\(/g, 'ixChecker(') && an.length > 500);
  check('the fwidth chain keeps checker() and the fade', /\bchecker\(/.test(fw) && !/ixChecker|lamP/.test(fw));
}
check('the analytic pattern has no screen-space derivative', !/fwidth|dFdx|dFdy|argWidth/.test(GLR._src.PATTERN_SRC('analytic')));
// ---- GLChain.build(...).inverse ----
const St = (type, params = {}, on = true) => ({ type, params: Object.assign(Funcs.defaults(type), params), on });
const build = (steps) => GLChain.build(steps, steps.map(Funcs.build));
const TYPES = Object.keys(Funcs.DEFS).filter((t) => t !== 'deriv');
for (const t of TYPES) {
  const steps = [St(t)], built = steps.map(Funcs.build), info = GLChain.build(steps, built), inv = info.inverse;
  check(`${t}: inverse built`, inv && inv.ok, inv && inv.reason);
  if (!inv || !inv.ok) continue;
  check(`${t}: key = Inverse.inverseKey`, inv.key === Inverse.inverseKey(steps, built));
  const so = Inverse.stepOps(built[0]);
  const kinds = so.ok ? so.ops.map((o) => o.kind) : ['X'];
  check(`${t}: program ops = stepOps`, JSON.stringify(inv.ops.map((o) => o.kind)) === JSON.stringify(kinds), JSON.stringify(inv.ops));
  const data = new Float32Array(4 * inv.slots);
  inv.fill(data);
  check(`${t}: uInv values finite`, data.every(Number.isFinite));
  check(`${t}: lib declares uInv[${inv.slots}] and every op function`, inv.lib.includes(`uniform vec4 uInv[${inv.slots}]`) && inv.ops.every((o) => new RegExp(`\\bix${o.j}_(one|nb|line|at)\\b`).test(inv.lib)));
  check(`${t}: the walker calls invLeaf once`, (inv.walker.match(/invLeaf\(/g) || []).length === 1);
}
// a 3-op chain nests a loop per multivalued op; inactive steps pass through (ixAct)
{
  const inv = build([St('affine', { a: '0.8', b: '0.1i' }), St('exp'), St('sin')]).inverse;
  check('3-op chain: AFF, EXP, SIN', JSON.stringify(inv.ops.map((o) => o.kind)) === '["AFF","EXP","SIN"]');
  check('3-op chain: two member loops, one base loop each', (inv.walker.match(/for \(int t\d+ = 0; t\d+ < 64;/g) || []).length === 2 && (inv.walker.match(/for \(int b\d+ = 0;/g) || []).length === 2);
  check('3-op chain: every op guarded by its step', [1, 2, 3].every((k) => inv.walker.includes(`ixAct(${k})`)));
}
// a parameter change keeps the key; an eligibility flip changes it at a constant forward key and layout
{
  const a = build([St('powa', { alpha: '1.5' })]).inverse.key, b = build([St('powa', { alpha: 'i' })]).inverse.key;
  check('powa 1.5 -> i keeps the inverse key (ROOTPOW mode is a uniform)', a === b);
  const p1 = build([St('poly', { co: '1, 0, 0, 0, -1, 0' })]), p2 = build([St('poly', { co: '1, 0, 0, 0, 0, 5' })]);
  check('poly 1,0,0,0,-1,0 -> 1,0,0,0,0,5: the forward key and layout stay', p1.key === p2.key && p1.slots === p2.slots);
  check('poly 1,0,0,0,-1,0 -> 1,0,0,0,0,5: the inverse key changes (X -> IPOW, AFF)', p1.inverse.key !== p2.inverse.key && /"X"/.test(p1.inverse.key) && /IPOW/.test(p2.inverse.key));
  const m1 = build([St('mobius', { a: '1', b: '2', c: '1', d: '3' })]), m2 = build([St('mobius', { a: '1', b: '2', c: '2', d: '4' })]);
  check('Mobius through degeneracy: forward key and layout stay, inverse key changes', m1.key === m2.key && m1.slots === m2.slots && m1.inverse.key !== m2.inverse.key);
  // the forward uChain values of the same structure keep their cells (the inverse has its own allocator)
  const f1 = new Float32Array(4 * p1.slots), f2 = new Float32Array(4 * p2.slots);
  p1.fill(f1); p2.fill(f2);
  check('poly flip: forward uChain cells hold the coefficients in the same places', f1.length === f2.length && f1[0] === f2[0] && f1[1] === f2[1]);
  // off and failed steps: no ops; a chain of more than 16 ops has no inverse program
  const off = build([St('exp'), St('sin', {}, false), St('log')]).inverse;
  check('a bypassed step has no op', JSON.stringify(off.ops.map((o) => o.step)) === '[1,3]');
  const long = build(Array.from({ length: 17 }, () => St('add', { c: '1' }))).inverse;
  check('17 ops: no inverse program', long.ok === false && /too long/.test(long.reason));
}
// the generated sources mention no forward chain (the inverse program needs GLChain.LIB and its own lib only)
{
  const inv = build([St('custom', { expr: 'e^{1/z}' })]).inverse;
  check('inverse lib independent of uChain', !/uChain/.test(inv.lib + inv.walker));
}
// ---- the cost guard's policy (SPEC 10.12; the user's rule "60 fps is enough": a fixed 60 Hz budget, half resolution
// before demotion, hysteresis by probes) ----
{
  const logs = [];
  const con0 = ctx.console.info;
  ctx.console.info = (m) => logs.push(m);
  const g = GLR.CostGuard();
  const f = (o) => g.frame('R', Object.assign({ key: 'k1', motion: true, inverse: true, t: 0 }, o));
  let r = f({ gpuMs: 7.9 });
  check('guard: budget 8 ms per pane frame, exit 5 ms', r.budget === 8 && r.exit === 5 && r.over === false && r.level === 0);
  r = f({ gpuMs: 8.2, displayMs: 8.33 });
  check('guard: the display refresh plays no part (120 Hz: the same 8 ms)', r.budget === 8 && r.over === true && r.level === 0);
  f({ gpuMs: 9 }); r = f({ gpuMs: 9 });
  check('guard: 3 consecutive over-budget motion frames: half resolution first', r.half && !r.demote && r.level === 1);
  check('guard: one console line', logs.length === 1 && /half resolution/.test(logs[0]), logs);
  r = f({ gpuMs: 12, level: 0 }); r = f({ gpuMs: 12, level: 0 }); r = f({ gpuMs: 12, level: 0 });
  check('guard: readings drawn at another level are ignored', r.level === 1 && r.over === null);
  for (let i = 0; i < 2; i++) f({ gpuMs: 9, level: 1 });
  r = f({ gpuMs: 9, level: 1 });
  check('guard: still over budget at half resolution: bounded shapes forward (the last resort)', r.half && r.demote && r.level === 2);
  for (let i = 0; i < 5; i++) r = f({ gpuMs: 20, level: 2 });
  check('guard: no level past 2', r.level === 2);
  r = f({ gpuMs: 1, motion: false });
  check('guard: sticky for the structure key', r.demote && r.half);
  r = g.frame('R', { key: 'k2', motion: true, inverse: true, gpuMs: 1 });
  check('guard: a new structure key resets', r.level === 0 && !r.half && !r.demote);
  f({ key: 'k3', gpuMs: 9 }); f({ key: 'k3', gpuMs: 1 }); r = f({ key: 'k3', gpuMs: 9 });
  check('guard: the streak must be consecutive', r.level === 0);
  f({ key: 'k3', gpuMs: 9, motion: false }); f({ key: 'k3', gpuMs: 9, motion: false }); r = f({ key: 'k3', gpuMs: 9, motion: false });
  check('guard: settled frames never count', r.level === 0);
  // readings between the exit and the budget change nothing at level 0
  for (let i = 0; i < 20; i++) r = f({ key: 'k4', gpuMs: 6 + (i % 3) });
  check('guard: 6-8 ms readings keep full resolution', r.level === 0);
  // without timer queries: the frame lag against 1.5 frames of 60 Hz (25 ms), whatever the display
  const g2 = GLR.CostGuard();
  for (let i = 0; i < 3; i++) r = g2.frame('L', { key: 'a', motion: true, inverse: true, gpuMs: null, intervalMs: 30, t: 0 });
  check('guard: lag fallback: 3 frames 30 ms late: half resolution', r.half && !r.demote);
  const g3 = GLR.CostGuard();
  for (let i = 0; i < 5; i++) r = g3.frame('L', { key: 'a', motion: true, inverse: true, gpuMs: null, intervalMs: 20, displayMs: 8.33 });
  check('guard: a 20 ms lag is not over (60 Hz budget, even on a 120 Hz display)', r.level === 0);
  check('guard: no escalate() (half comes first now)', !('escalate' in g));
  // both panes drew inverse passes in the measured frame: each gets half of the budget (and of the exit)
  const g5 = GLR.CostGuard();
  r = g5.frame('R', { key: 'b', motion: true, inverse: true, gpuMs: 4.5, share: 0.5 });
  check('guard: a shared frame halves the budget (4.5 ms > 4 ms)', r.over === true);
  r = g5.frame('R', { key: 'b', motion: true, inverse: true, gpuMs: 4.5 });
  check('guard: alone the same reading is under budget', r.over === false);
  ctx.console.info = con0;
}
// ---- the cost guard's window (#2976): d over among the last w readings at the level also move one level up, so frames
// that miss a vsync now and then (a 33 ms interval among 17 ms ones, the lag fallback) but seldom STREAK in a row do;
// none by default ----
{
  const con0 = ctx.console.info;
  ctx.console.info = () => {};
  // (lag readings: one 33.3 ms interval, a missed vsync, then two of 16.7 ms, over and over)
  const lag = (g, count, k = 'w', every = 3, t0 = 0) => { let r; for (let i = 0; i < count; i++) r = g.frame('L', { key: k, motion: true, inverse: true, gpuMs: null, intervalMs: i % every === 0 ? 33.3 : 16.7, t: t0 + i }); return r; };
  const opts = { maxLevel: 1, window: { d: 3, w: 12 } };
  check('guard: without a window, a missed vsync every third frame never halves (never 3 in a row)', lag(GLR.CostGuard({ maxLevel: 1 }), 120).level === 0);
  const g = GLR.CostGuard(opts);
  check('guard window: 2 over among the last 12 keep full resolution', lag(g, 6).level === 0);
  check('guard window: the 3rd over among the last 12 halves', lag(g, 1, 'w', 3, 6).level === 1);
  const g2 = GLR.CostGuard(opts);
  check('guard window: a missed vsync every 7th frame (at most 2 in 12) keeps full resolution', lag(g2, 140, 'w', 7).level === 0);
  // (the readings before a level change do not count at the new level: a floor that raises the level clears them)
  const g3 = GLR.CostGuard({ maxLevel: 2, window: { d: 3, w: 12 } });
  lag(g3, 4);
  g3.setFloor('L', 1, 10);
  let r = lag(g3, 4, 'w', 3, 20);
  check('guard window: a level change starts the window over (2 over at the new level keep it)', r.level === 1, r);
  r = lag(g3, 3, 'w', 3, 30);
  check('guard window: … and the 3rd over at the new level moves one up', r.level === 2, r);
  // (a new key starts the window over too)
  const g4 = GLR.CostGuard(opts);
  lag(g4, 6, 'a');
  check('guard window: a new structure key starts the window over', lag(g4, 6, 'b').level === 0);
  ctx.console.info = con0;
}
// ---- B classes and K (SPEC 4.2, 13.12: the compile-time buffer is K + 2 rounded up to 3 / 5 / 8, capped at 8) ----
{
  const K = GLR.inverseK, B = GLR.inverseB;
  check('K(1) = 1, K(0.85) = 3, K(0.5) = 8, K(0.2) = 25', K(1) === 1 && K(0.85) === 3 && K(0.5) === 8 && K(0.2) === 25);
  check('B(1) = 3, B(0.85) = 5, B(0.7) = 5, B(0.5) = 5, B(0.45) = 8, B(0.2) = 8 (no 16-entry buffer: P2 review)', B(1) === 3 && B(0.85) === 5 && B(0.7) === 5 && B(0.5) === 5 && B(0.45) === 8 && B(0.2) === 8);
  // the light beyond the buffer, (1 - alpha)^B, composited with the buffer's mean colour: at most 3.2 % from alpha 0.5
  for (const a of [0.999, 0.95, 0.9, 0.8, 0.7, 0.6, 0.55, 0.5]) check(`(1 - ${a})^B(${a}) <= 0.032`, Math.pow(1 - a, B(a)) <= 0.0313);
  for (const a of [0.999, 0.95, 0.9, 0.8, 0.7, 0.67]) check(`B(${a}) holds K: exact`, B(a) >= K(a));
  check('the CPU twin uses the same classes', [1, 0.95, 0.85, 0.7, 0.6, 0.5, 0.49, 0.3, 0.1].every((a) => ctx.Inverse.Bof(a) === B(a)));
  // the compositing past the buffer (INV_HEAD / INV_MAIN): rejected and dropped candidates enter through ixTr; the stop
  // is off when K > B for the own alpha (uKall)
  const head = GLR._src.INV_HEAD(8, ''), main = GLR._src.INV_MAIN(false);
  check('INV_HEAD: ixRest on rejection and on a full buffer', /pos >= min\(IX_BN, ixK\(\) \+ 2\)\) \{[^]*?if \(pos >= IX_BN \|\| !\(D - dK <= ixKeepBand\(dK\)\)\) \{ ixRest\(cv, ga\); return; \}\n {2}\}/.test(head) && /if \(nb == IX_BN\) \{ float lc = 0\.0, lg = 0\.0; IX_LAST\(bC, lc\) IX_LAST\(bG, lg\) ixRest\(lc, lg\); \}/.test(head));
  // (ixTieOrder reorders the buffer by ixSwap: every per-entry array of the buffer, the lazy pass's bS among them, moves
  // with its entry: read from entry i, swapped with entry j, written to entry i, else an entry reads another's direction,
  // key, colour or shading after the reorder)
  {
    const arrs = [...head.matchAll(/^(?:float|IxS) b\w+\[IX_B\];.*$/gm)].flatMap((m) => [...m[0].matchAll(/(b\w+)\[IX_B\]/g)].map((x) => x[1]));
    const sw = head.match(/void ixSwap\(int i, int j\) \{[^]*?\n\}/)[0], loops = sw.split('for (int k = 0; k < IX_B; k++)').slice(1);
    const at = (who) => loops.filter((l) => new RegExp(`^ if \\(k == ${who}\\)`).test(l));
    const has = (ls, re) => ls.some((l) => re.test(l));
    const miss = arrs.filter((a) => !(has(at('i'), new RegExp(`= ${a}\\[k\\]`)) && has(at('j'), new RegExp(`= ${a}\\[k\\][^]*${a}\\[k\\] = `))
      && has(at('i'), new RegExp(`${a}\\[k\\] = `))));
    check('INV_HEAD: ixSwap moves every per-entry array of the buffer', arrs.length >= 7 && arrs.includes('bG') && arrs.includes('bS') && !miss.length, { arrs, miss });
  }
  check('INV_HEAD: the early stop\'s front (ixDK) takes stacked members of one set as their union, as InvPatterns.satKey',
    /T \*= 1\.0 - ixLayerA\(i, a, bC\[i\], a\); if \(T < IX_SAT_T && i >= ixK\(\) - 1\) dk = bD\[i\];/.test(head)
    && /T \*= 1 - layerA\(ent, i, a, ent\[i\]\.cv\);/.test(String(ctx.InvPatterns.satKey)));
  check('INV_HEAD: no early stop when K > B and uKall', /if \(uKall > 0 && uKsat > IX_BN\) return 1e38;/.test(head));
  check('INV_MAIN: the rest composites through ixTr, then the tail closure', /C \+= T \* \(1\.0 - ixTr\) \* mc; T \*= ixTr;/.test(main) && /if \(ixTailInf \|\| uLastOpaque == 1\) \{ C \+= T \* mc; T = 0\.0; \}/.test(main) && !/nCov > IX_B/.test(main));
  check('INV_MAIN: with uLastOpaque the farthest buffered layer composites at alpha 1, after the tail\'s run is folded in',
    /float ixCompA\(int i\) \{\n {2}bool farthest = uLastOpaque == 1 && i == nb - 1 && ixTr >= 1\.0 && !ixTailInf;\n {2}return ixLayerA\(i, farthest \? 1\.0 : uAlpha, bC\[i\] \/ U, uAlpha\);/.test(head)
    && /ixRestFold\(\);\n {2}float T = 1\.0;/.test(main) && (main.match(/float a = ixCompA\(i\);/g) || []).length === 2 && !/float a = \(farthest/.test(main));
}
// ---- the cost guard's hysteresis: a level is left only by a probe of the finer one (SPEC 10.12) ----
{
  const con0 = ctx.console.info;
  const logs = [];
  ctx.console.info = (m) => logs.push(m);
  const g = GLR.CostGuard();
  const f = (o) => g.frame('R', Object.assign({ key: 'q', motion: true, inverse: true }, o));
  for (let i = 0; i < 3; i++) f({ gpuMs: 10, t: 0 });
  let st = g.state('R');
  check('guard: level 1 after 3 over-budget readings', st.level === 1 && st.half && !st.demote);
  // half-resolution readings that rise with a lower GPU clock (DVFS), under the budget: no escalation, no withdrawal
  for (let i = 0; i < 24; i++) f({ gpuMs: [5.9, 6.2, 5.1, 7.7, 6.4][i % 5], level: 1, t: 100 + i });
  st = g.state('R');
  check('guard: half readings under the budget keep level 1', st.level === 1 && !st.probe);
  let b = g.burst('R', 3000);
  check('guard: no probe before 4 s', b.level === 1 && !g.state('R').probe);
  b = g.burst('R', 4000);
  check('guard: a burst 4 s after the change probes full resolution', b.level === 0 && !b.half && g.state('R').probe);
  f({ gpuMs: 4.5, level: 0, t: 4100 }); f({ gpuMs: 4.8, level: 0, t: 4120 });
  check('guard: during the probe the pane draws the finer level', g.state('R').level === 0 && g.state('R').probe);
  f({ gpuMs: 6.0, level: 0, t: 4140 });
  st = g.state('R');
  check('guard: a probe reading between exit and budget: back to half at once', st.level === 1 && !st.probe && st.gap === 8000);
  b = g.burst('R', 4140 + 7999);
  check('guard: the next probe waits twice as long', b.level === 1 && !g.state('R').probe);
  b = g.burst('R', 4140 + 8000);
  check('guard: then probes again', b.level === 0 && g.state('R').probe);
  f({ gpuMs: 9.5, level: 0, t: 12200 });
  check('guard: an over-budget probe reading: back to half', g.state('R').level === 1 && g.state('R').gap === 16000);
  g.burst('R', 12200 + 16000);
  f({ gpuMs: 6, level: 1, t: 28300 });
  check('guard: readings of the coarser level during a probe are ignored', g.state('R').probe && g.state('R').level === 0);
  logs.length = 0;
  for (let i = 0; i < 3; i++) f({ gpuMs: 4.2, level: 0, t: 28400 + i });
  st = g.state('R');
  check('guard: 3 probe readings under the exit: full resolution sticks', st.level === 0 && !st.probe && st.gap === 4000 && logs.length === 1 && /full resolution/.test(logs[0]));
  for (let i = 0; i < 6; i++) f({ gpuMs: 4.2 + i, t: 28500 + i });
  check('guard: two over-budget readings are not a trend', g.state('R').level === 0);
  for (let i = 0; i < 3; i++) f({ gpuMs: 9, t: 28600 + i });
  check('guard: three are: half resolution again', g.state('R').level === 1);
  // level 2 probes level 1 (half, bounded shapes back to exact images)
  const g2 = GLR.CostGuard();
  const f2 = (o) => g2.frame('R', Object.assign({ key: 'r', motion: true, inverse: true }, o));
  for (let i = 0; i < 3; i++) f2({ gpuMs: 12, level: 0, t: 0 });
  for (let i = 0; i < 3; i++) f2({ gpuMs: 12, level: 1, t: 10 });
  check('guard: level 2', g2.state('R').level === 2 && g2.state('R').demote);
  b = g2.burst('R', 5000);
  check('guard: the probe of level 2 is level 1: half resolution, nothing demoted', b.level === 1 && b.half && !b.demote);
  for (let i = 0; i < 3; i++) f2({ gpuMs: 3, level: 1, t: 5100 + i });
  check('guard: under the exit at level 1: the demotion clears', g2.state('R').level === 1 && !g2.state('R').demote);
  b = g2.burst('R', 9200);
  check('guard: then level 0 is probed', b.level === 0);
  // the probe gap is capped
  const g3 = GLR.CostGuard();
  const f3 = (o) => g3.frame('R', Object.assign({ key: 's', motion: true, inverse: true }, o));
  for (let i = 0; i < 3; i++) f3({ gpuMs: 20, t: 0 });
  let t0 = 0;
  for (let k = 0; k < 8; k++) { t0 += g3.state('R').gap; g3.burst('R', t0); f3({ gpuMs: 20, level: 0, t: t0 }); }
  check('guard: probe gaps double up to 32 s', g3.state('R').gap === 32000 && g3.state('R').level === 1);
  // the key (B class, dpr, structure) starts clean
  const g4 = GLR.CostGuard();
  for (let i = 0; i < 3; i++) g4.frame('R', { key: 'a|B8', motion: true, inverse: true, gpuMs: 9 });
  check('guard: a new key (another B class) starts clean', g4.state('R').half && !g4.frame('R', { key: 'a|B5' }).half);
  // the predicted floor (13.14): app.js predictLevel sets it every frame from GLR.inverseEstimate
  const g5 = GLR.CostGuard();
  const f5 = (o) => g5.frame('R', Object.assign({ key: 'p', motion: true, inverse: true }, o));
  f5({ gpuMs: 3, t: 0 });
  logs.length = 0;
  let s5 = g5.setFloor('R', 1, 10);
  check('guard floor: a predicted floor of 1 is half resolution at once, one console line', s5.level === 1 && s5.half && !s5.demote && logs.length === 1 && /predicted/.test(logs[0]));
  for (let i = 0; i < 3; i++) f5({ gpuMs: 2, level: 1, t: 20 + i });
  b = g5.burst('R', 60000);
  check('guard floor: no probe below the floor (cheap half readings, long after)', b.level === 1 && !g5.state('R').probe);
  for (let i = 0; i < 3; i++) f5({ gpuMs: 12, level: 1, t: 60100 + i });
  check('guard floor: readings at the floor still escalate (a slower GPU)', g5.state('R').level === 2 && g5.state('R').demote);
  b = g5.burst('R', 70000);
  check('guard floor: a probe from level 2 stops at the floor', b.level === 1 && g5.state('R').probe);
  const g6 = GLR.CostGuard();
  g6.frame('R', { key: 'q2', motion: false });
  g6.setFloor('R', 1, 0);
  s5 = g6.setFloor('R', 0, 50);
  check('guard floor: a level the floor raised follows it back down', s5.level === 0 && !s5.half);
  check('guard floor: state reports it', g6.state('R').floor === 0 && g5.state('R').floor === 1);
  ctx.console.info = con0;
}
// ---- the prediction (GLR.inverseEstimate, 13.14): leaves per pixel of the walk, 0.45 ms per leaf and Mpx + 0.3 ----
{
  const E = GLR.inverseEstimate, px = 820 * 1032, prep = { ok: true, N: [17], inner: 0, stopOp: 0 };
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  check('estimate: alpha 1 (K 1): K + 1 leaves', near(E(prep, 1, 1, px), px * 1e-6 * (0.3 + 0.45 * 2)), E(prep, 1, 1, px));
  check('estimate: alpha 0.85 (K 3, B 5): 4 leaves', near(E(prep, 0.85, 0.85, px), px * 1e-6 * (0.3 + 0.45 * 4)));
  check('estimate: alpha 0.3 (K 16 > B 8, the tail rule): B + 1 leaves', near(E(prep, 0.3, 0.3, px), px * 1e-6 * (0.3 + 0.45 * 9)));
  check('estimate: hover-dimmed (K capped at B)', near(E(prep, 0.15, 0.3, px), px * 1e-6 * (0.3 + 0.45 * 9)));
  check('estimate: a finite family walks its whole budget', near(E({ ok: true, N: [3], inner: -1, stopOp: -1 }, 0.3, 0.3, px), px * 1e-6 * (0.3 + 0.45 * 3)));
  check('estimate: nested budgets multiply (capped at 64 leaves)', near(E({ ok: true, N: [17, 4], inner: 0, stopOp: 0 }, 1, 1, px), px * 1e-6 * (0.3 + 0.45 * 8)) && near(E({ ok: true, N: [17, 40], inner: 0, stopOp: 0 }, 0.3, 0.3, px), px * 1e-6 * (0.3 + 0.45 * 64)));
  check('estimate: an ineligible prep costs nothing', E({ ok: false }, 1, 1, px) === 0);
  // app.js HALF_EST = 2.2: alpha <= 0.5 at dpr 2 (820 x 1032) predicts half resolution, alpha 0.85 and dpr 1 do not
  check('estimate: at dpr 2 alpha 0.5 / 0.3 over 2.2 ms, alpha 0.85 under; dpr 1 under', E(prep, 0.5, 0.5, px) > 2.2 && E(prep, 0.3, 0.3, px) > 2.2 && E(prep, 0.85, 0.85, px) < 2.2 && E(prep, 0.3, 0.3, px / 4) < 2.2);
}
// ---- the tail rule and the next-member bound in the shader text (13.14) ----
{
  const head = GLR._src.INV_HEAD(8, '');
  check('INV_HEAD: ixDKTail returns the buffer\'s last key only with uIxTail, K > B for the own alpha, a full buffer and U final', /if \(uIxTail == 0 \|\| !\(uKall > 0 && uKsat > IX_BN\) \|\| nb < IX_BN \|\| !\(U >= 1\.0\)\) return 1e38;\s*float d = 0\.0; IX_LAST\(bD, d\)\s*return IX_FADE_DK\(d\);/.test(head));
  // (IX_FADE_DK: the key itself, or in a carried colour's pass with a glide's fading poles (uSingF) no smaller than the
  // start front's smallest key, ixSDm, so the walk stops only past it; #3267)
  check('INV_HEAD: IX_FADE_DK is the key itself, with fading poles in a carried pass at least the start front\'s smallest key', /#ifdef IX_CARRY[^]*#define IX_FADE_DK\(dk\) \(uSingF != 0 \? max\(dk, ixSDm\) : \(dk\)\)[^]*#else[^]*#define IX_FADE_DK\(dk\) dk\n[^]*#endif/.test(head));
  check('INV_HEAD: the AFF bound starts at the next member', /ixAddStopLB\(ixLastZ, goUp \? q : -q\)/.test(head) && /ac = zm \+ v - /.test(head));
  check('INV_HEAD: the log bound starts at the next member', /z = za \+ \(ixLastZ - za\) \* exp\(dir \* S\.x\)/.test(head));
  const steps = [St('exp')], w = build(steps).inverse.walker;
  check('walker: the tail rule for a side in range up to infinity, no hole, three covering members', /ixDKTail\(\); tl0 = true;/.test(w) && /cU0 >= 3 && hi0 >= IX_INF/.test(w) && /cD0 >= 3 && lo0 <= -IX_INF/.test(w) && /if \(tl0\) ixTailInf = true;/.test(w) && /!\(hl0 <= hh0\)/.test(w));
  const wz = build([St('powa', { alpha: 'i' })]).inverse.walker;
  check('walker: log families pass the key to ixStopLog', /ixStopLog\(0, st0, goUp0, sk0\)/.test(wz));
}
// ---- the pile-up cull of the line renderer (13.14): cached flat lines only ----
{
  const VS = (v, f) => GLR._src.LINE_VS ? GLR._src.LINE_VS(v, f) : '';
  const PILE = /floor\(q0 \/ cq\) == floor\(qP \/ cq\)/;
  check('LINE_VS: the pile-up cull exists for cached flat lines only', PILE.test(VS('', 'tex')) && !PILE.test(VS('', 'chain')) && !PILE.test(VS('S', 'tex')) && !PILE.test(VS('F', 'tex')));
  // P3 gate fix (SPEC 13.17): sub-pixel pieces are culled only in a segment that is a dot (start, middle and end within
  // a quarter pixel); in any other segment they are drawn and mitred, and the joins treat a sub-pixel neighbour as
  // drawn unless its segment is a dot. Not the per-segment-first-piece cull (beaded rims), not the quarter-pixel
  // thinning (overlapping capsules: saturated edges); the floor still culls them
  const DOT = /if \(len < 0\.25 \* uDpr && aTpl\.x > 0\.0\) \{\s*dotOwn = segDot\(0\) \? 1 : 0;\s*if \(dotOwn == 1\) good = false;\s*\}/;
  const DOTFN = /return len2\(qE - qS\) < cq && len2\(qH - qS\) < cq;/;
  const JOIN = /firstA \|\| la >= 0\.25 \* uDpr \|\| \(k0 > 0 \? \(dotOwn == -1 \? !segDot\(0\) : dotOwn == 0\) : !segDot\(1\)\)/.source + '[\\s\\S]*' + /firstB \|\| lb >= 0\.25 \* uDpr \|\| \(dotOwn == -1 \? !segDot\(0\) : dotOwn == 0\)/.source;
  const ok = (s) => DOT.test(s) && DOTFN.test(s) && new RegExp(JOIN).test(s);
  check('LINE_VS: sub-pixel pieces are culled only in dot segments and mitred otherwise (plane and globe, cached and not), the floor culls them', ['', 'S'].every((v) => ['tex', 'chain'].every((f) => ok(VS(v, f)))) && ok(VS('', 'local')) && !DOTFN.test(VS('F', 'tex')) && /if \(len < 0\.25 \* uDpr && aTpl\.x > 0\.0\) \{\s*good = false;\s*\}/.test(VS('F', 'tex')) && !/floor\(q0 \/ cq\) == floor\(cP\.xy/.test(VS('S', 'tex')) && !/aTpl\.x > 0\.0\) good = false;/.test(VS('S', 'tex')));
}
// ---- P3: the globes (SPEC 4.6; notes/ui-design/panels.md 9.0) ----
{
  // the conjugate lift P(z) = (2x, -2y, |z|^2 - 1) / (|z|^2 + 1): seen from outside through GLR.camera's right-handed
  // view, z -> screen keeps its orientation (det > 0 with screen y up) at every front-facing point; the plain lift
  // (2x, 2y, ...) reverses it everywhere (the mirror image of the U-b build)
  const lift = (x, y, conj) => { const q = x * x + y * y; return [2 * x / (q + 1), (conj ? -2 : 2) * y / (q + 1), (q - 1) / (q + 1)]; };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tally = { conj: [0, 0], plain: [0, 0] };
  for (let t = 0; t < 400; t++) {
    const cam = GLR.camera({ yaw: rnd() * 2 * Math.PI, pitch: (rnd() - 0.5) * 3, dist: 2 + 6 * rnd() }, 400, 500);
    const scr = (p) => { const c = GLR.M4.apply(cam.MVP, p); return [c[0] / c[3], c[1] / c[3]]; };
    const z = [(rnd() - 0.5) * 6, (rnd() - 0.5) * 6], h = 1e-5;
    for (const conj of [true, false]) {
      const p = lift(z[0], z[1], conj), v = [cam.eye[0] - p[0], cam.eye[1] - p[1], cam.eye[2] - p[2]];
      if (v[0] * p[0] + v[1] * p[1] + v[2] * p[2] <= 0.05) continue;    // the far side
      const a = scr(p), bx = scr(lift(z[0] + h, z[1], conj)), by = scr(lift(z[0], z[1] + h, conj));
      const det = (bx[0] - a[0]) * (by[1] - a[1]) - (by[0] - a[0]) * (bx[1] - a[1]);
      tally[conj ? 'conj' : 'plain'][det > 0 ? 0 : 1]++;
    }
  }
  check('the conjugate lift keeps the orientation of the plane on screen', tally.conj[0] > 100 && tally.conj[1] === 0, JSON.stringify(tally));
  check('(the plain lift reverses it: the mirror the conjugation removes)', tally.plain[1] > 100 && tally.plain[0] === 0, JSON.stringify(tally));
  const main = GLR._src.INV_MAIN(true);
  check('the globe inverse main takes w through the conjugate lift\'s inverse', main.includes('vec2(P.x, -P.y) / (1.0 - P.z)') && main.includes('cinv(P.xy / (1.0 + P.z))'));
  check('the globe inverse main hands its anisotropic footprint to the walk (IX_ANISO)', main.includes('ixAwX = ixDwX; ixAwY = ixDwY;') && !GLR._src.INV_MAIN(false).includes('ixAwX'));
  const lib = GLChain.build([St('exp')], [St('exp')].map(Funcs.build)).inverse.lib;
  check('the walk converts range levels to pixels through ixFoot (anisotropic under IX_ANISO only)', /lvlOut \/ ixFoot\(L\.J, lgOut\)/.test(lib) && /#ifdef IX_ANISO[\s\S]*ixAwX[\s\S]*#endif\s*return ixScale\(J\) \* ixPix;/.test(lib));
  // pattern 8 in both footprint modes
  check('pattern 8 in the fwidth and analytic patterns', /uPattern == 8/.test(GLR._src.PATTERN_SRC('fwidth')) && /vec2 sl = sl8, slw = slw8;/.test(GLR._src.PATTERN_SRC('analytic')));
  check('GLR.PATTERNS.sphere is 8', GLR.PATTERNS && GLR.PATTERNS.sphere === 8);
}
// ---- the staged-shape declarations ride on IX_STAGED: a carried program without a staged shape never mentions them ----
{
  const steps = [St('poly')], info = GLChain.build(steps, steps.map(Funcs.build));
  const STAGED_NAMES = /\b(uShStage|uEdgeOnly|uEdgeW|uEdgeA|uStageGrow|ixEdge)\b/;
  const plain = GLR._src.invSources(GLR.inverseB(1), false, [], GLR._src.INV_CARRY, info)[1];
  const staged = GLR._src.invSources(GLR.inverseB(1), false, [], GLR._src.INV_CARRY_STAGED, info)[1];
  const live = (src) => src.split('\n').reduce((o, l) => { if (/^#ifdef IX_STAGED/.test(l)) o.d++; else if (/^#(else|endif)/.test(l) && o.d) o.d--; else if (!o.d) o.t.push(l); return o; }, { d: 0, t: [] }).t.join('\n');
  check('carried program: staged names only under IX_STAGED', !STAGED_NAMES.test(live(plain)) && !STAGED_NAMES.test(plain.replace(/#ifdef IX_STAGED[\s\S]*?(?:#else|#endif)/g, '')));
  check('staged carried program declares the staged uniforms', /uniform int uShStage;/.test(staged) && /uniform float uStageGrow;/.test(staged));
}
// ---- a carried program declares each global name once, after the preprocessor: the start front's names (IX_FADE_*,
// 02-glsl-inverse-fade.js) beside a REPT op's search stack (Newton's map repeated twenty times), on the plane and the
// globe, plain and staged ----
{
  // the names declared outside every function and struct: each statement at brace depth 0 that is no prototype
  const globalsOf = (text) => {
    const t = text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, '').replace(/^\s*#.*$/gm, ''), names = [];
    let depth = 0, st = '';
    for (const ch of t) {
      if (ch === '{' || ch === '}') { depth += ch === '{' ? 1 : -1; st = ''; continue; }
      if (depth) continue;
      if (ch !== ';') { st += ch; continue; }
      const s = st.trim(), eq = s.indexOf('='), par = s.indexOf('(');
      st = '';
      if (!s || /^(precision|struct)\b/.test(s) || (par >= 0 && (eq < 0 || par < eq))) continue;
      let d = 0, cur = '';
      const parts = [];
      for (const c of s) { d += '(['.includes(c) ? 1 : ')]'.includes(c) ? -1 : 0; if (c === ',' && !d) { parts.push(cur); cur = ''; } else cur += c; }
      parts.push(cur);
      for (const p of parts) { const m = p.split('=')[0].replace(/\[[^\]]*\]/g, '').trim().match(/(\w+)$/); if (m) names.push(m[1]); }
    }
    return names;
  };
  const steps = [Object.assign(St('custom', { expr: 'z-(z^3-1)/(3*z^2)', cut: 180 }), { repeat: { n: 20, len: 1 } })];
  const info = GLChain.build(steps, Funcs.applyRepeats(steps, steps.map(Funcs.build))), dups = {};
  for (const [name, extra, globe] of [['plane', GLR._src.INV_CARRY, false], ['globe', GLR._src.INV_CARRY, true], ['staged', GLR._src.INV_CARRY_STAGED, false]]) {
    const g = globalsOf(preprocess(GLR._src.invSources(GLR.inverseB(1), globe, [], extra, info)[1]).text), seen = new Set();
    dups[name] = { n: g.length, fade: g.includes('ixSD'), twice: g.filter((x) => seen.has(x) || !seen.add(x)) };
  }
  check('a REPT op\'s carried programs (plane, globe, staged) declare each global name once, the start front\'s among them', info.inverse.rept && Object.values(dups).every((r) => r.fade && !r.twice.length), dups);
}
// ---- the leaf reaches each heavy helper from one call site: a shader compiler inlines every call, so a second call site
// of the chain (chainRange), the carried colour (dcolorD), the admission's shading (ixShadeAdm) or a formula's level
// (ixFormLevel) puts a second copy of it in the program (FXC's compile time grows faster than the inlined size) ----
{
  // copies of each function in main's full inlining, after the preprocessor (ci/glsl_inline.js, as ci/fxc_size.js sizes
  // a program)
  const copies = (src) => inline(src).copies;
  const steps = [St('exp'), St('mobius')], info = GLChain.build(steps, steps.map(Funcs.build));
  // (the carried variants as the renderer defines them: plain, staged, the whole plane's)
  const { INV_CARRY: CARRY, INV_CARRY_STAGED: STAGED, INV_CARRY_WHOLE: WHOLE } = GLR._src;
  const form = GLChain.levelGLSL('|\\Im z|<1', 'ilev0');
  const prog = (B, globe, extra, forms = []) => GLR._src.invSources(B, globe, forms, extra, info)[1];
  // (the lazy variant, IX_LAZY, as GLR.warmLazy asks for it: a carried key of the whole plane draws it once that has made
  // it; Inside regions draws eagerly, so its variant asked lazily is the eager one)
  const LAZY = Object.assign({ lazy: true }, WHOLE);
  check('a formula shape\'s level compiles', form.ok);
  // (the carried variant shaded on admission, as GLR.setLazyShade(false) links it: its one call site is ixShadeAdm's)
  GLR.setLazyShade(false);
  const eager = prog(8, false, CARRY);
  // (the carried programs from here on are the lazy variant's, IX_LAZY: GLR.setLazyShade(true), off by default)
  GLR.setLazyShade(true);
  const CASES = [
    ['the carried program', prog(5, false, CARRY), { chainRange: 1, dcolorD: 1 }],
    ['the carried program on the globe', prog(5, true, CARRY), { chainRange: 1, dcolorD: 1 }],
    ['the carried program of a later plane\'s shape', prog(5, false, STAGED), { chainRange: 2, dcolorD: 1 }],
    ['the carried program at B = 8', prog(8, false, LAZY), { ixCarryCol: 1, chainRange: 1, dcolorD: 1 }],
    ['the carried program at B = 8 shaded on admission', eager, { ixShadeAdm: 1, ixCarryCol: 1, chainRange: 1, dcolorD: 1 }],
    ['the program at B = 8', prog(8, false), { ixShadeAdm: 1 }],
    ['the program with a formula shape', prog(5, false, undefined, [form.source]), { ixFormLevel: 1 }],
  ];
  for (const [name, src, want] of CASES) {
    const c = copies(src);
    for (const [f, k] of Object.entries(want)) check(`${name} holds ${k} cop${k > 1 ? 'ies' : 'y'} of ${f}`, c.get(f) === k, `${c.get(f)} copies`);
  }
  // (the carried colour shaded after the walk, IX_LAZY: no candidate is shaded on admission)
  check('the carried program at B = 8 holds no copy of ixShadeAdm', !copies(prog(8, false, LAZY)).get('ixShadeAdm'));
  check('Inside regions\' carried program asked lazily still shades on admission (one ixShadeAdm)',
    copies(prog(8, false, Object.assign({ lazy: true }, CARRY))).get('ixShadeAdm') === 1);
  // (the inverse walk's trigonometric lines: SIN, COS and SINH hand ix_asin the line's own square root, TAN and TANH reach
  // ix_atan0 from one call site, and below |w| = 0.1 both walks take the bare series, without the zoom paths' casin or catan)
  const ASIN = { ix_sqrt1m: 1, casin: 0 }, ATAN = { ix_atan0: 1, catan: 0 };
  for (const [type, want] of [['sin', ASIN], ['cos', ASIN], ['sinh', ASIN], ['tan', ATAN], ['tanh', ATAN]]) {
    const st = [St(type)], c = copies(GLR._src.invSources(5, false, [], CARRY, GLChain.build(st, st.map(Funcs.build)))[1]);
    const got = Object.keys(want).map((f) => `${f} ${c.get(f) || 0}`).join(', ');
    check(`the carried program of ${type} z holds ${Object.entries(want).map(([f, k]) => `${k ? `${k} copy` : 'no copy'} of ${f}`).join(' and ')}`, Object.entries(want).every(([f, k]) => (c.get(f) || 0) === k), got);
  }
  // (the carried variant holds no pattern code: every draw of it sets uPattern 9, the carried colour; on the plane, on the
  // globe, staged, and the Cauchy style's variant)
  const carried = [['plane', prog(5, false, CARRY)], ['globe', prog(5, true, CARRY)], ['staged', prog(5, false, STAGED)], ['Cauchy', prog(5, false, Object.assign({ cz: true }, CARRY))]];
  check('the carried programs hold no copy of ixPattern, the plain one one', carried.every(([, src]) => !copies(src).has('ixPattern')) && copies(prog(5, false)).get('ixPattern') === 1,
    carried.map(([k, src]) => `${k} ${copies(src).get('ixPattern') || 0}`).join(', ') + `; plain ${copies(prog(5, false)).get('ixPattern')}`);
  // (the whole plane's carried variant, IX_WHOLE: ixShapePx is its finiteness test, so it holds none of the shapes'
  // level code, on the plane, on the globe and in the Cauchy style's variant (of exp then Mobius, the default example's
  // chain); the plain carried one holds it, measured on a chain whose leaf can reach Lambda = log z (IX_LAM, a log chain
  // here), whose plain carried program holds the Lambda rule too)
  const lamSteps = [St('log')], lamInfo = GLChain.build(lamSteps, lamSteps.map(Funcs.build));
  const lamProg = (B, globe, extra) => GLR._src.invSources(B, globe, [], extra, lamInfo)[1];
  const wholes = [['plane', prog(5, false, WHOLE)], ['globe', prog(5, true, WHOLE)], ['Cauchy', prog(5, false, Object.assign({ cz: true }, WHOLE))]];
  const levelCode = (src) => ['ixKindLevel', 'ixFromGrad', 'ixDirHalf'].map((f) => copies(src).get(f) || 0);
  check('the whole plane\'s carried programs hold no copy of the shapes\' level code, the plain carried one at least one of each',
    /#define IX_LAM 1/.test(lamInfo.inverse.lib) && wholes.every(([, src]) => levelCode(src).every((k) => k === 0)) && levelCode(lamProg(5, false, CARRY)).every((k) => k >= 1),
    wholes.map(([k, src]) => `${k} ${levelCode(src)}`).join(', ') + `; plain ${levelCode(lamProg(5, false, CARRY))}`);
  check('the whole plane\'s carried program is at least 8 KB smaller inlined than the plain carried one',
    inline(lamProg(5, false, CARRY)).size - inline(lamProg(5, false, WHOLE)).size >= 8 * 1024, `${inline(lamProg(5, false, CARRY)).size} vs ${inline(lamProg(5, false, WHOLE)).size}`);
  // (SwiftShader's programs, IX_CHAIN3_CALLS: ixChain3 is three calls, the chain three times, six with a staged shape)
  const sw = (src) => copies('#define IX_CHAIN3_CALLS 1\n' + src).get('chainRange');
  check('IX_CHAIN3_CALLS: the carried program holds 3 copies of chainRange', sw(prog(5, false, CARRY)) === 3, sw(prog(5, false, CARRY)));
  check('IX_CHAIN3_CALLS: the staged program holds 6 copies of chainRange', sw(prog(5, false, STAGED)) === 6, sw(prog(5, false, STAGED)));
  // (the count sees a second call site: ixCarryCol calling dcolorD twice)
  const one = prog(5, false, CARRY), two = one.replace('  return dcolorD(w, wx, wy);', '  if (uGt == 99) return dcolorD(w, wx, wy);\n  return dcolorD(w, wx, wy);');
  check('a second dcolorD call site counts as a second copy', two !== one && copies(two).get('dcolorD') === 2, copies(two).get('dcolorD'));
  // the carried colour (dcolorAt): the styles share the call sites of their wheel colours (pwheelF, which takes the hue to its
  // neutral near float32's floor: the first, the second of Contours and Grid, Grid's third) and of the isolines whose widths scale with uDpr (iso * dfade: two shared
  // by Contours and Grid, Grid's two at g / 5), with the arguments chosen by the style; Modulus's isolines at 1 px keep
  // their own call, and the zero lines theirs: iso0 for Grid's axes, the real one's site shared with Contours' |w| = 1
  // (iso0lr's terms), and iso0lr for the Tiles' |w| = 1
  const sites = (src, fn) => {
    const calls = {};
    for (const m of functions(preprocess(src).text).get(fn).body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) calls[m[1]] = (calls[m[1]] || 0) + 1;
    return calls;
  };
  const SITES = [['dcolorAt', { pwheelF: 3, iso: 5, dfade: 5, iso0: 2, iso0lr: 1 }]];
  for (const [fn, want] of SITES) {
    const got = sites(one, fn);
    for (const [f, k] of Object.entries(want)) check(`${fn} calls ${f} from ${k} site${k > 1 ? 's' : ''}`, got[f] === k, `${got[f]} sites`);
  }
  // (the count sees a second call site)
  const twoP = one.replace('  vec3 p0 = classic && uPal != 2 ?', '  vec3 p0 = uPal == 9 ? pwheelF(th, 0.5, ref, pb, tf, pm) : classic && uPal != 2 ?');
  check('a fourth pwheelF call site counts as a fourth site', twoP !== one && sites(twoP, 'dcolorAt').pwheelF === 4, sites(twoP, 'dcolorAt').pwheelF);
  // code that every draw of a program leaves unused is not compiled in: the formula shapes' path where the program's
  // formula bundle is empty (programs are built per bundle); in the staged program, the tail rule (its shapes, of later
  // planes, never have the tail flag: uIxTail 0) and the Lambda rule at the shape's own plane
  const noForm = copies(prog(5, false)), withForm = copies(prog(5, false, undefined, [form.source]));
  check('the formula path (ixCentral, ixFormLevel) only in a program with a formula bundle', !noForm.has('ixCentral') && !noForm.has('ixFormLevel') && withForm.get('ixCentral') === 1,
    `without ${noForm.get('ixCentral') || 0}, with ${withForm.get('ixCentral') || 0}`);
  const staged = prog(5, false, STAGED);
  check('the tail rule (ixDKTail, uIxTail) in the carried program, not in the staged one', copies(one).has('ixDKTail') && !copies(staged).has('ixDKTail') && !/\buIxTail\b/.test(preprocess(staged).text));
  check('a log chain\'s Lambda rule (ixDirHalf) in the carried program, not in the staged one', copies(lamProg(5, false, CARRY)).has('ixDirHalf') && !copies(lamProg(5, false, STAGED)).has('ixDirHalf'));
  // (and the Lambda rule only where a leaf can reach Lambda: not in the programs of exp then Mobius, IX_LAM 0, whose
  // IX_HASLAM is false)
  check('the Lambda rule (ixDirHalf) only in the programs of a chain with IX_LAM', /#define IX_LAM 0/.test(info.inverse.lib) && [prog(5, false), prog(5, false, CARRY), prog(5, true, CARRY), prog(8, false)].every((src) => !copies(src).has('ixDirHalf')) && copies(lamProg(5, false)).has('ixDirHalf'));
}
// ---- every program's stages agree on their varyings' centroid qualifier (GLSL ES 3.00 4.3.9: a mismatch fails the link) ----
{
  const decls = (src, dir) => {
    const m = new Map();
    for (const x of src.matchAll(new RegExp(`(?<![\\w(,]\\s*)((?:flat|smooth|centroid|invariant)\\s+)*\\b${dir}\\s+\\w+\\s+(\\w+)\\s*;`, 'g'))) m.set(x[2], /\bcentroid\b/.test(x[0]));
    return m;
  };
  const bad0 = [];
  let pairs = 0;
  for (const [name, d] of Object.entries(GLR._src.DEFS)) {
    if (typeof d.vs !== 'function' || typeof d.fs !== 'function') continue;
    const vs = d.vs(), fsrc = d.fs();
    const out = decls(vs, 'out'), inn = decls(fsrc, 'in');
    for (const [v, c] of inn) if (out.has(v)) { pairs++; if (out.get(v) !== c) bad0.push(`${name}.${v}: vs ${out.get(v) ? 'centroid' : 'plain'}, fs ${c ? 'centroid' : 'plain'}`); }
  }
  check('every program\'s vertex outputs and fragment inputs agree on centroid', pairs > 20 && bad0.length === 0, JSON.stringify({ pairs, bad: bad0 }));
}
// ---- RAT3's and RAT4's root polish near a double root ----
// The polish is up to two Newton steps on p - w q, each taken only when it lowers |p(u)|. At a double root p'(u) is
// small and p(u) is float32's rounding of its terms, so an unguarded step is that rounding over p' and throws the root
// off wherever that rounding is not 0. The rule on (z - 1)^2 (z + 2) and (z - 1)^2 (z + 2)(z - 3) at w = 0 from a root
// 1e-5 off, p(u) carrying float32 rounding of its terms (2^-24 T, T the terms' size at u = 1, 6 and 24, at a fixed
// phase): with the guard the root stays within 1e-4 of 1, without it the first step throws it past 1e-3 (the control).
// And the RAT3 op's source, the RAT4 op's ixQuartic and the RAT<n> ops' roots (GLSLRoots.ratAberthFns, which polish
// each of Aberth's roots the same way) carry the guard
{
  const C = (re, im = 0) => ({ re, im }), add = (a, b) => C(a.re + b.re, a.im + b.im), sub = (a, b) => C(a.re - b.re, a.im - b.im);
  const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re), cabs = (a) => Math.hypot(a.re, a.im);
  const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
  const ev = (co, u) => co.reduce((acc, c) => add(mul(acc, u), C(c)), C(0));
  // (P, DP: the polynomial and its derivative, highest first; T: its terms' size at u = 1)
  const polish = (P, DP, T, u, guard) => {
    const f = (x) => add(ev(P, x), C(T * 2 ** -24 * Math.cos(1), T * 2 ** -24 * Math.sin(1)));
    let fu = f(u);
    for (let it = 0; it < 2; it++) {
      const g = ev(DP, u);
      if (g.re === 0 && g.im === 0) break;
      const v = sub(u, div(fu, g)), fv = f(v);
      if (!Number.isFinite(v.re + v.im) || (guard && !(cabs(fv) < cabs(fu)))) break;
      u = v; fu = fv;
    }
    return u;
  };
  const u0 = C(1 + 1e-5);
  for (const [name, P, DP, T] of [['RAT3, (z - 1)^2 (z + 2)', [1, 0, -3, 2], [3, 0, -3], 6], ['RAT4, (z - 1)^2 (z + 2)(z - 3)', [1, -3, -3, 11, -6], [4, -9, -6, 11], 24]]) {
    const on = polish(P, DP, T, u0, true), off = polish(P, DP, T, u0, false);
    check(`${name}: polished near the double root with the guard, the root stays within 1e-4 of 1`, cabs(sub(on, C(1))) < 1e-4, JSON.stringify(on));
    check(`${name} (control): an unguarded step throws it past 1e-3`, cabs(sub(off, C(1))) > 1e-3, JSON.stringify(off));
  }
  const steps = [St('custom', { expr: 'z^3-3z+2', cut: 180 })], inv = GLChain.build(steps, steps.map(Funcs.build)).inverse;
  const src = inv && inv.ok ? inv.lib + inv.walker : '';
  check('the RAT3 op\'s source carries the polish guard', src.includes('!(cx_abs(fv) < cx_abs(f))'), src.length);
  // (RAT4: ixQuarticRoot's own polish carries it too)
  const q4 = [St('custom', { expr: 'z^4-3z^3-3z^2+11z-6', cut: 180 })], inv4 = GLChain.build(q4, q4.map(Funcs.build)).inverse;
  const src4 = inv4 && inv4.ok ? inv4.lib : '', at4 = src4.indexOf('vec2 ixQuarticRoot('), body4 = at4 >= 0 ? src4.slice(at4, src4.indexOf('\n}\n', at4)) : '';
  check('the RAT4 op\'s ixQuarticRoot polish carries the guard', body4.includes('!(cx_abs(fv) < cx_abs(f))'), src4.length);
  // (RAT5: its _roots' polish of Aberth's roots)
  const q5 = [St('custom', { expr: '\\frac{z^5+z}{2z^2-1}', cut: 180 })], inv5 = GLChain.build(q5, q5.map(Funcs.build)).inverse;
  const src5 = inv5 && inv5.ok ? inv5.lib + inv5.walker : '', at5 = src5.search(/void ix\d+_roots\(/), body5 = at5 >= 0 ? src5.slice(at5, src5.indexOf('\n}\n', at5)) : '';
  check('the RAT5 op\'s root polish carries the guard', at5 >= 0 && body5.includes('!(cx_abs(fv) < cx_abs(f))'), { len: src5.length, at: at5 });
}
// QUAD and RAT2 (z^2 + z + 1, and (z^2 + 2z + 3)/(z^2 - z + 2)) take their roots from ixQuadratic, the one stable
// quadratic in the program: their sources hold one discriminant, ixQuadratic's, and call it, and carry no ixRoots (no
// Cardano)
for (const [name, expr] of [['QUAD', 'z^2+z+1'], ['RAT2', '\\frac{z^2+2z+3}{z^2-z+2}']]) {
  const s = [St('custom', { expr, cut: 180 })], inv = GLChain.build(s, s.map(Funcs.build)).inverse;
  const src = inv && inv.ok ? inv.lib + inv.walker : '', ops = inv && inv.ops ? inv.ops.map((o) => o.kind) : [];
  const info = { ops, disc: (src.match(/disc = csqrtp/g) || []).length, calls: (src.match(/ixQuadratic\(/g) || []).length, cardano: src.includes('ixCardano') };
  check(`${name}: its roots come from ixQuadratic, the program's one quadratic, without ixRoots`, ops.includes(name) && info.disc === 1 && info.calls >= 2 && !info.cardano, JSON.stringify(info));
}
// Γ's glide by its series-reversion table (#1937): with revOf, Inverse.homOps gives its generic zoom as f's REV op between
// two AFFs after a BLEND (NEWT without); the members through those ops are preimages, H_u(z) = w, at u = 0.5, 0.75 and
// 0.999; below the zoom's t0 (u = 5e-4, s = u / t0, the table's blend box its S, #2901) they are (1 − s) w + s y of the
// members y at t0 in the box, in order (the others lie on G's other sheets, thousands of units out), and their dz/dw,
// each op's member derivative composed along the walk (a holomorphic chain: J conformal, its complex number passed to the
// BLEND), the central difference of their places; the program holds the REV op's
// functions and its three uInv cells (V's corner and the buckets' scale, S, the buckets and refBase); and GLSLRev.pack
// lays the table out as its header says (each cell's disc, box, tolerance and coefficients; each bucket's cells)
{
  const s = [St('gamma')], built = s.map(Funcs.build), b = built[0], S = { x0: -4, x1: 4, y0: -3, y1: 3 };
  const tab = Reversion.build({ f: b.f, df: (z) => CX.mul(CX.gamma(z), CX.digamma(z)), fInto: CX.gammaInto, S, V: S, tol: 0.005, K: 10, poles: b.poles });
  tab.blend = { box: S };
  const revOf = (x) => (x === b ? tab : null), kinds = (r) => (r.ok ? r.ops.map((o) => o.kind).join(',') : 'none');
  check('Γ\'s homotopy with a table is a BLEND, then f\'s REV op between two AFFs; without one, NEWT', kinds(Inverse.homOps(b, 0.5, { revOf })) === 'BLEND,AFF,REV,AFF' && kinds(Inverse.homOps(b, 0.5)) === 'NEWT', kinds(Inverse.homOps(b, 0.5, { revOf })));
  let worst = 0, members = 0;
  const walk = (t, w) => Inverse.homOps(b, t, { revOf }).ops.slice().reverse().reduce((ms, o) => ms.flatMap((m) => o.pre(m.u, w, [1, 0, 0, 1])), [{ u: w }]);
  for (const t of [0.5, 0.75, 0.999]) {
    const r = Inverse.homOps(b, t, { revOf }), H = b.hom(t);
    for (const w of [CX.C(0.7, 0.4), CX.C(-1.3, 0.2), CX.C(2.1, -1.4)]) {
      let ms = [{ u: w }];
      for (const o of r.ops.slice().reverse()) ms = ms.flatMap((m) => o.pre(m.u));
      members += ms.length;
      for (const m of ms) worst = Math.max(worst, CX.abs(CX.sub(H(m.u), w)) / (1 + CX.abs(w)));
    }
  }
  check('Γ\'s glide by its table: every member is a preimage (|H_u(z) − w| <= 1e-3 (1 + |w|))', members > 20 && worst <= 1e-3, { members, worst });
  const t0 = b.natData.t0, s5 = 5e-4 / t0, low = [CX.C(0.7, 0.4), CX.C(-1.3, 0.2), CX.C(2.1, -1.4)].map((w) => ({ w, a: walk(5e-4, w), y: walk(t0, w).filter((m) => m.u.re >= S.x0 && m.u.re <= S.x1 && m.u.im >= S.y0 && m.u.im <= S.y1) }));
  // (the walk with each member's dz/dw composed, g, passed to the BLEND as its conformal J)
  const walkD = (t, w) => Inverse.homOps(b, t, { revOf }).ops.slice().reverse().reduce((ms, o) => ms.flatMap((m) => o.pre(m.u, w, [m.g.re, -m.g.im, m.g.im, m.g.re]).map((q) => ({ u: q.u, g: CX.mul(q.d, m.g) }))), [{ u: w, g: CX.C(1, 0) }]);
  const dzdw = [CX.C(0.7, 0.4), CX.C(-1.3, 0.2), CX.C(2.1, -1.4)].map((w) => {
    const h = 1e-6, a = walkD(5e-4, w), p = walk(5e-4, CX.add(w, CX.C(h, 0))), m = walk(5e-4, CX.sub(w, CX.C(h, 0)));
    return a.map((q, i) => (p[i] && m[i] ? CX.abs(CX.sub(q.g, CX.scale(CX.sub(p[i].u, m[i].u), 1 / (2 * h)))) / CX.abs(q.g) : Infinity));
  }).flat();
  check('Γ\'s glide by its table below t0: its members\' dz/dw, composed through the BLEND, is the central difference of their places (within 1e-4)', dzdw.length > 0 && dzdw.every((e) => e <= 1e-4), dzdw);
  check('Γ\'s glide by its table below t0: its members are (1 − s) w + s y of the members y at t0 in the box, in order', low.every((q) => q.a.length > 0 && q.a.length === q.y.length && q.a.every((m, i) => CX.abs(CX.sub(m.u, CX.add(CX.scale(q.w, 1 - s5), CX.scale(q.y[i].u, s5)))) <= 1e-12 * (1 + CX.abs(m.u)))), low.map((q) => [q.a.length, q.y.length]));
  const pb = [Inverse.homBuilt(b, Inverse.homOps(b, 0.5, { revOf }))], inv = GLChain.buildInverse(s, pb), rev = inv.ok && inv.ops.find((o) => o.kind === 'REV');
  const src = inv.ok ? inv.lib + inv.walker : '', data = new Float32Array(4 * (inv.slots || 1));
  if (inv.ok) inv.fill(data);
  const c = rev ? 4 * rev.cell : 0, B = tab.BUCKETS, f32 = (x) => Math.fround(x);
  const want = [S.x0, S.y0, B / 8, B / 6, S.x0, S.y0, S.x1, S.y1, B, Math.ceil(tab.packed.counts.length / 2), 0, 0].map(f32);
  check('the REV program: its functions, its table (inv.rev, which the GL part binds), and its uInv cells (V, the buckets\' scale; S; the buckets and refBase)', !!rev && inv.rev === tab && /void ix\d+_roots\(vec2 v\)/.test(src) && src.includes('uRevCells') && want.every((x, i) => data[c + i] === x), { ok: inv.ok, reason: inv.reason, got: rev ? Array.from(data.subarray(c, c + 12)) : null });
  // (the REV op's reads of a pixel, #2901: llvmpipe's texelFetch is software, so _roots' cost follows its count. A Puiseux
  // cell's coefficients are read once for both signs of s, its box texel once v is in its disc, a texel of the leaf's list
  // once for its four cells; _nb is the count of members _roots found)
  const rP = rev ? `ix${inv.ops.indexOf(rev)}` : 'ix?', rAt = src.indexOf(`void ${rP}_roots(vec2 v) {`), rBody = rAt >= 0 ? src.slice(rAt, src.indexOf('\n}\n', rAt)) : '';
  const reads = {
    coefficients: rBody.split('ixRevT(uRevCells, c0 + 2 + k)').length - 1, signLoop: /for \(int sg\b/.test(rBody),
    boxAfterDisc: rBody.indexOf('ixRevT(uRevCells, c0 + 1)') > rBody.lastIndexOf('continue;'),
    listOnce: /if \(r \/ 4 != rq\) \{ rq = r \/ 4; rv = ixRevT\(uRevIdx, base \+ rq\); \}/.test(rBody),
    nb: src.includes(`int ${rP}_nb(Lf L) { if (!ixFin(L.u)) return 0; ${rP}_roots(L.u); return ${rP}_n; }`),
  };
  check('the REV op\'s reads: one read of a cell\'s coefficients for both signs of s, its box texel after the disc test, a list texel once for four cells; _nb the members found', reads.coefficients === 1 && !reads.signLoop && reads.boxAfterDisc && reads.listOnce && reads.nb, reads);
  const pk = GLSLRev.pack(tab), T = GLSLRev.CELL_TEXELS;
  const cellOk = tab.cells.every((q, i) => {
    const o = 4 * i * T, kind = q.pole ? 2 : q.crit ? 1 : 0;
    return pk.cells[o] === f32(q.vc.re) && pk.cells[o + 2] === f32(q.rho) && pk.cells[o + 3] === kind && pk.cells[o + 6] === f32((q.box.x1 - q.box.x0) / 2) && pk.cells[o + 7] === f32(q.e)
      && q.a.every((a, k) => pk.cells[o + 8 + 2 * k] === f32(a.re) && pk.cells[o + 9 + 2 * k] === f32(a.im));
  });
  const P = tab.packed, idxOk = Array.from(P.counts).every((cnt, k) => pk.idx[2 * k] === P.starts[k] && pk.idx[2 * k + 1] === cnt && (cnt < 0 || tab.index[k].every((cn, j) => pk.idx[4 * pk.refBase + P.starts[k] + j] === cn)));
  // (the REV program's samplers, in each variant it is drawn in: at most 16, the fragment stage's least
  // MAX_TEXTURE_IMAGE_UNITS)
  const info = Object.assign({}, GLChain.build(s, built), { inverse: inv }), samplers = {};
  const { INV_CARRY: carry, INV_CARRY_STAGED: staged } = GLR._src;
  for (const [name, extra, globe] of [['plain', undefined, false], ['carry', carry, false], ['staged', staged, false], ['carry cz', Object.assign({ cz: true }, carry), false], ['globe', carry, true]]) {
    const fs = GLR._src.invSources(GLR.inverseB(1), globe, [], extra, info)[1];
    samplers[name] = new Set([...fs.matchAll(/uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?\w*sampler\w*\s+(\w+)/g)].map((m) => m[1])).size;
  }
  check('the REV program declares at most 16 samplers in each variant (the fragment stage\'s least MAX_TEXTURE_IMAGE_UNITS)', Object.values(samplers).every((n) => n > 0 && n <= 16), samplers);
  check('GLSLRev.pack: every cell\'s disc, box, tolerance and coefficients, and every index node and its cells, where its header says; its splits are Reversion\'s', cellOk && idxOk && GLSLRev.revFits(tab) && GLSLRev.SUB === Reversion.SUB && GLSLRev.SPLIT_DEPTH === Reversion.SPLIT_DEPTH, { cellOk, idxOk, maxBucket: tab.maxBucket });
}
GLR.setLazyShade(false);
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
