// An inverse program over the GPU's uniform limit is refused before it is built (#4000): invProgram counts the program's
// uniform vectors (GLR._src.invNeed, uChain included) and, over GLChain.uniformLimit, answers 'error' with over set and
// builds nothing, so the chain draws forward; one variant (family, style, surface) refused for a chain stays refused at that
// limit, and refuses no other variant. The limit is set by GLChain.setUniformVecs, as a GPU at WebGL2's minimum (224) would
// set it; llvmpipe allows far more, so the guard, not a failed link, is what is read. Rows (each program asked for in the page, GLR._src.invProgram, the staged variant
// GLR._src.INV_CARRY_STAGED unless named):
// - R1, the window: ten Möbius steps (a chain the cap lets through at 224, its slots within 89 to 138) are built and drawn
//   with no GL error; at 224 their staged program needs more than 224 vectors and is refused (state 'error', over, the
//   reason in plain words) with no shader or program created, and one console line says so; and with the plain family
//   refused (the limit one under its need), the shape's plan reads forward with that reason (__cmwPaths);
// - R6, one path: at a limit the smaller op list's program fits (the chain with its last five steps off) and the whole
//   one's does not, the whole one refused first, the smaller one is refused too and builds nothing; and rest, glide (step
//   1's homotopy at t = 0.5), rest read 'error' each;
// - R2, the boundary: the limit one under the program's need refuses it; at its need it is built and lands ready;
// - R7, the style: the Cauchy-style carried program refused, the plain carried colour (which fits) is built and lands ready;
// - R8, the surface: the plane's program refused, the globe's (the smaller op list, which fits) is built and lands ready;
//   and the globe's plain walk refused, the plane's is built and lands ready;
// - R4, no over-refusal: the chain refused at 224 gets its program (another B class) at 1024 on the same page; and the
//   default example (13 slots) gets its staged program at 224;
// - R3, the invariant: every program the suite starts while the limit is 224 needs at most 224 uniform vectors (invNeed),
//   and at least one is started; and each, once linked, takes at most 224 by its active uniforms (gl.getActiveUniform,
//   the packing of glchain_slot_cap_cmd.js: a driver keeps only the active ones, so this bound is the weaker).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in misc-3 (ci/browser_shards.js).
// Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
// an expression's value in the page, through JSON (arrays and nested objects come back whole)
const evj = (x) => evJson(`JSON.stringify(${x})`);
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const MOB = { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true };
const open = async (tag, steps) => {
  const ns = tag + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, rightMode: 'image', shapes: [{ kind: 'disc', c: [0.3, 0.2], r: 0.5, id: 's1' }], steps, sv: { at: steps.length, T: 1, scope: 'in', surf: 'plane' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR" });
  await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
  // the page's hooks: shaders and programs created (made), each program with the limit it was created under (progs), and
  // the console's refusal lines
  await evj(`(() => {
    const g = GLR.gl, cs = g.createShader.bind(g), cp = g.createProgram.bind(g), ci = console.info.bind(console);
    window.__nd = { made: 0, progs: [], lines: [], needs: [] };
    g.createShader = (t) => { __nd.made++; return cs(t); };
    g.createProgram = () => { __nd.made++; const p = cp(); __nd.progs.push({ p, lim: GLChain.uniformLimit() }); return p; };
    console.info = (...a) => { if (/uniform vectors/.test(String(a[0]))) __nd.lines.push(String(a[0])); ci(...a); };
    // (each program created at 224 is counted once linked, before it is deleted: its active uniforms' vectors, n)
    const COST = { [g.FLOAT_MAT2]: 2, [g.FLOAT_MAT3]: 3, [g.FLOAT_MAT4]: 4, [g.FLOAT_MAT2x3]: 2, [g.FLOAT_MAT2x4]: 2, [g.FLOAT_MAT3x2]: 3, [g.FLOAT_MAT3x4]: 3, [g.FLOAT_MAT4x2]: 4, [g.FLOAT_MAT4x3]: 4 };
    const SAMPLER = new Set([g.SAMPLER_2D, g.SAMPLER_3D, g.SAMPLER_CUBE, g.SAMPLER_2D_ARRAY, g.SAMPLER_2D_SHADOW, g.INT_SAMPLER_2D, g.UNSIGNED_INT_SAMPLER_2D, g.SAMPLER_2D_ARRAY_SHADOW, g.INT_SAMPLER_2D_ARRAY]);
    const countOf = (x) => {
      if (x.n != null || x.lim !== 224 || !g.getProgramParameter(x.p, g.LINK_STATUS)) return;
      let n = 0; const k = g.getProgramParameter(x.p, g.ACTIVE_UNIFORMS);
      for (let i = 0; i < k; i++) { const u = g.getActiveUniform(x.p, i); if (!SAMPLER.has(u.type)) n += (COST[u.type] || 1) * u.size; }
      x.n = n;
    };
    window.__ndCount = () => { __nd.progs.forEach(countOf); return true; };
    const dp = g.deleteProgram.bind(g);
    g.deleteProgram = (p) => { const x = __nd.progs.find((y) => y.p === p); if (x) countOf(x); return dp(p); };
    window.__ndAsk = (B, extra, inv, lim, globe = false) => { if (lim) GLChain.setUniformVecs(lim); const m = __nd.made; try { const r = GLR._src.invProgram(B, globe, true, extra, inv || null, false); __ndCount(); if (__nd.made > m && GLChain.uniformLimit() === 224) __nd.needs.push(GLR._src.invNeed(globe, [], extra, null, inv || null)); return { state: r.state, over: !!r.over, reason: r.reason || null, made: __nd.made - m }; } catch (e) { return { state: 'threw', over: false, reason: String(e && e.stack || e), made: __nd.made - m }; } };
    return true;
  })()`);
};
const ST = 'GLR._src.INV_CARRY_STAGED';
await open('ndwin', Array.from({ length: 10 }, () => MOB));
const device = await evj('GLChain.uniformLimit()');
// R1: the window
{
  const g = await evj(`(() => { const i = GLR.inverseInfo; return { cap: GLChain.maxChainSlots(224), slots: GLChain.build(${JSON.stringify(Array.from({ length: 10 }, () => MOB))}, ${JSON.stringify(Array.from({ length: 10 }, () => MOB))}.map((x) => Funcs.build(x)), 224).slots, ok: !!(i && i.ok), err: GLR.frameStatus().error, need: GLR._src.invNeed(false, [], ${ST}), plain: GLR._src.invNeed(false, [], undefined) }; })()`);
  R.window = g;
  ok(`R1: ten Möbius steps take ${g.slots} slots, inside the window the cap lets through at 224 (89 to 138), and have an inverse op list`, g.slots >= 89 && g.slots <= g.cap && g.ok, g);
  ok(`R1: the chain's programs link and draw with no GL error ("${g.err}")`, g.err === '', g);
  ok(`R1: its staged program needs ${g.need} uniform vectors, over 224`, g.need > 224, g);
  const r = await evj(`__ndAsk(3, ${ST}, null, 224)`);
  R.r1 = r;
  ok(`R1: at 224 its staged program is refused: state ${r.state}, over ${r.over} (${r.reason})`, r.state === 'error' && r.over && /more shader parameters/.test(String(r.reason)), r);
  ok(`R1: the refusal creates no shader or program (${r.made})`, r.made === 0, r);
  const again = await evj(`__ndAsk(3, ${ST})`), lines = await evj('__nd.lines');
  ok(`R1: asked again, still refused with nothing created, and one console line for the chain and variant (${lines.length}: ${lines[0]})`, again.state === 'error' && again.made === 0 && lines.length === 1 && /staged inverse program needs \d+ uniform vectors, over this GPU's 224/.test(lines[0]), { again, lines });
  // the plan forward: the plain family refused at one under its need, the shape's path reads the reason
  const pr = await evj(`__ndAsk(8, undefined, null, ${g.plain - 1})`), paths = await evj('__cmwPaths()');
  const p = { r: pr, paths };
  R.plan = p;
  const s1 = (Array.isArray(p.paths) ? p.paths : []).find((x) => x.id === 's1');
  ok(`R1: with the plain family refused (limit ${g.plain - 1}), the shape's plan is forward, saying why (${JSON.stringify(s1)})`, !!(p.r && p.r.over) && !!s1 && s1.path === 'forward' && /more shader parameters/.test(String(s1.reason)), p);
}
// R6: one path
{
  await ev(`(() => { const st = ${JSON.stringify(Array.from({ length: 10 }, (_, i) => Object.assign({}, MOB, { on: i < 5 })))}; window.__ndSmall = GLChain.buildInverse(st, st.map((x) => Funcs.build(x))); return true; })()`);
  const n = await evj(`({ small: GLR._src.invNeed(false, [], ${ST}, null, __ndSmall), whole: GLR._src.invNeed(false, [], ${ST}) })`);
  R.r6need = n;
  ok(`R6: the smaller op list's staged program needs ${n.small} vectors, the whole one's ${n.whole}`, n.small < n.whole, n);
  const whole = await evj(`__ndAsk(5, ${ST}, null, ${n.small})`);
  const small = await evj(`__ndAsk(5, ${ST}, __ndSmall)`);
  R.r6 = { whole, small };
  ok(`R6: at ${n.small} the whole op list's program is refused (${whole.state}, over ${whole.over})`, whole.state === 'error' && whole.over && whole.made === 0, whole);
  ok(`R6: then the smaller op list's, which fits by its need, is refused too and builds nothing (${small.state}, over ${small.over}, ${small.made} made)`, small.state === 'error' && small.over && small.made === 0, small);
  const seq = await evj(`(() => { const st = ${JSON.stringify(Array.from({ length: 10 }, () => MOB))}, b = st.map((x) => Funcs.build(x)), bh = b.slice(); bh[0] = Inverse.homBuilt(b[0], Inverse.homOps(b[0], 0.5)); const glide = GLChain.buildInverse(st, bh); return [__ndAsk(5, ${ST}), __ndAsk(5, ${ST}, glide), __ndAsk(5, ${ST})]; })()`);
  R.r6seq = seq;
  ok(`R6: rest, glide, rest read one path: ${seq.map((x) => x.state).join(', ')}, nothing built`, seq.every((x) => x.state === 'error' && x.made === 0), seq);
}
// R2: the boundary
{
  const need = await evj(`GLR._src.invNeed(false, [], ${ST})`);
  const below = await evj(`__ndAsk(3, ${ST}, null, ${need - 1})`);
  const at = await evj(`__ndAsk(3, ${ST}, null, ${need})`);
  await settled({ only: true, max: 60000, until: `__ndAsk(3, ${ST}).state !== 'pending'` });
  const end = await evj(`__ndAsk(3, ${ST})`);
  R.r2 = { need, below, at, end };
  ok(`R2: one under its need (${need - 1}) the staged program is refused (${below.state}, over ${below.over}, ${below.made} made)`, below.state === 'error' && below.over && below.made === 0, below);
  ok(`R2: at its need (${need}) it is built (${at.state}, ${at.made} made) and lands ready (${end.state})`, at.made > 0 && !at.over && end.state === 'ready', { at, end });
}
// R4: no over-refusal
{
  const at1024 = await evj(`__ndAsk(8, ${ST}, null, 1024)`);
  await settled({ only: true, max: 60000, until: `__ndAsk(8, ${ST}).state !== 'pending'` });
  const end = await evj(`__ndAsk(8, ${ST})`);
  R.r4chain = { at1024, end };
  ok(`R4: the chain refused at 224 gets its staged program at 1024 (${at1024.state}, then ${end.state})`, !at1024.over && at1024.made > 0 && end.state === 'ready', R.r4chain);
}
// R7, the style: the carried colour's Cauchy-style program refused, the plain one of the same chain, family and surface
// (one that fits at the limit) is still built and lands ready
const CZ = `Object.assign({}, GLR._src.INV_CARRY, { cz: true })`;
{
  const n = await evj(`({ carry: GLR._src.invNeed(false, [], GLR._src.INV_CARRY), cz: GLR._src.invNeed(false, [], ${CZ}) })`);
  const cz = await evj(`__ndAsk(5, ${CZ}, null, ${n.carry})`), plain = await evj(`__ndAsk(5, GLR._src.INV_CARRY)`);
  await settled({ only: true, max: 60000, until: `__ndAsk(5, GLR._src.INV_CARRY).state !== 'pending'` });
  const end = await evj(`__ndAsk(5, GLR._src.INV_CARRY)`);
  R.r7 = { n, cz, plain, end };
  ok(`R7: at ${n.carry} the Cauchy-style carried program (need ${n.cz}) is refused (${cz.state}, over ${cz.over})`, n.cz > n.carry && cz.state === 'error' && cz.over && cz.made === 0, R.r7);
  ok(`R7: the plain carried colour (need ${n.carry}) still gets its program (${plain.state}, over ${plain.over}, ${plain.made} made, then ${end.state})`, !plain.over && end.state === 'ready', R.r7);
}
// R8, the surface: a plane's refusal leaves the globe its program, and a globe's the plane its own. (A globe program needs one
// vector more than the plane's of the same op list, INV_TERM's globe, so a plane refused for its op list leaves a globe that
// fits only with a smaller op list: R6's, the chain's last five steps off)
{
  const n = await evj(`({ plane: GLR._src.invNeed(false, [], GLR._src.INV_CARRY_WHOLE), globeSmall: GLR._src.invNeed(true, [], GLR._src.INV_CARRY_WHOLE, null, __ndSmall), plain: GLR._src.invNeed(false, [], undefined), plainGlobe: GLR._src.invNeed(true, [], undefined) })`);
  const plane = await evj(`__ndAsk(3, GLR._src.INV_CARRY_WHOLE, null, ${n.globeSmall})`), globe = await evj(`__ndAsk(3, GLR._src.INV_CARRY_WHOLE, __ndSmall, 0, true)`);
  await settled({ only: true, max: 60000, until: `__ndAsk(3, GLR._src.INV_CARRY_WHOLE, __ndSmall, 0, true).state !== 'pending'` });
  const gEnd = await evj(`__ndAsk(3, GLR._src.INV_CARRY_WHOLE, __ndSmall, 0, true)`);
  const gl2 = await evj(`__ndAsk(5, undefined, null, ${n.plain}, true)`), pl2 = await evj(`__ndAsk(5, undefined)`);
  await settled({ only: true, max: 60000, until: `__ndAsk(5, undefined).state !== 'pending'` });
  const pEnd = await evj(`__ndAsk(5, undefined)`);
  R.r8 = { n, plane, globe, gEnd, gl2, pl2, pEnd };
  ok(`R8: at ${n.globeSmall} the whole plane's carried program on the plane (need ${n.plane}) is refused (${plane.state}, over ${plane.over})`, n.plane > n.globeSmall && plane.state === 'error' && plane.over && plane.made === 0, R.r8);
  ok(`R8: the globe still gets its own (the smaller op list, need ${n.globeSmall}: ${globe.state}, over ${globe.over}, ${globe.made} made, then ${gEnd.state})`, !globe.over && gEnd.state === 'ready', R.r8);
  ok(`R8: at ${n.plain} the plain walk on the globe (need ${n.plainGlobe}) is refused (${gl2.state}, over ${gl2.over}) and the plane's (need ${n.plain}) is built (${pl2.state}, over ${pl2.over}, then ${pEnd.state})`, n.plainGlobe > n.plain && gl2.state === 'error' && gl2.over && !pl2.over && pEnd.state === 'ready', R.r8);
}
const progsAt224 = async () => evj('(__ndCount(), __nd.progs.filter((x) => x.lim === 224 && x.n != null).map((x) => x.n))');
const counts = await progsAt224(), needsBefore = await evj('__nd.needs');
await ev(`GLChain.setUniformVecs(${device})`);
// R4: the default example at 224
await open('nddef', [{ type: 'exp', params: {}, on: true }, MOB]);
{
  const d = await evj(`(() => { const r = __ndAsk(3, ${ST}, null, 224); return { r, slots: GLR.inverseInfo && GLChain.build(${JSON.stringify([{ type: 'exp', params: {}, on: true }, MOB])}, ${JSON.stringify([{ type: 'exp', params: {}, on: true }, MOB])}.map((x) => Funcs.build(x)), 224).slots, need: GLR._src.invNeed(false, [], ${ST}) }; })()`);
  await settled({ only: true, max: 60000, until: `__ndAsk(3, ${ST}).state !== 'pending'` });
  const end = await evj(`__ndAsk(3, ${ST})`);
  R.r4default = { d, end };
  ok(`R4: the default example (${d.slots} slots) gets its staged program at 224 (need ${d.need}: ${d.r.state}, then ${end.state})`, !d.r.over && end.state === 'ready', R.r4default);
}
// R3: the invariant at 224
{
  const more = await progsAt224(), needs = await evj('__nd.needs');
  const all = counts.concat(more), needAll = needsBefore.concat(needs);
  R.r3 = { active: all, needs: needAll };
  ok(`R3: ${needAll.length} inverse programs started at 224, each needing at most 224 uniform vectors (${needAll.join(', ')})`, needAll.length > 0 && needAll.every((n) => n <= 224), R.r3);
  ok(`R3: and each linked takes at most 224 by its active uniforms (${all.join(', ')})`, all.every((n) => n <= 224), R.r3);
}
await ev(`GLChain.setUniformVecs(${device})`);
return { pass: fails.length === 0, fails, results: R };
