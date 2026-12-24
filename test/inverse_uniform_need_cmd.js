// An inverse program over the GPU's uniform limit is refused before it is built (#4000): invProgram counts the program's
// uniform vectors (GLR._src.invNeed, uChain included) and, over GLChain.uniformLimit, answers 'error' with over set and
// builds nothing, so the chain draws forward; one family refused for a chain stays refused at that limit. The limit is set
// by GLChain.setUniformVecs, as a GPU at WebGL2's minimum (224) would set it; llvmpipe allows far more, so the guard, not a
// failed link, is what is read. Rows (each program asked for in the page, GLR._src.invProgram, the staged variant
// GLR._src.INV_CARRY_STAGED unless named):
// - R1, the window: ten Möbius steps (a chain the cap lets through at 224, its slots within 89 to 138) are built and drawn
//   with no GL error; at 224 their staged program needs more than 224 vectors and is refused (state 'error', over, the
//   reason in plain words) with no shader or program created, and one console line says so; and with the plain family
//   refused (the limit one under its need), the shape's plan reads forward with that reason (__cmwPaths);
// - R6, one path: at a limit the smaller op list's program fits (the chain with its last five steps off) and the whole
//   one's does not, the whole one refused first, the smaller one is refused too and builds nothing; and rest, glide (step
//   1's homotopy at t = 0.5), rest read 'error' each;
// - R2, the boundary: the limit one under the program's need refuses it; at its need it is built and lands ready;
// - R4, no over-refusal: the chain refused at 224 gets its program (another B class) at 1024 on the same page; and the
//   default example (13 slots) gets its staged program at 224;
// - R3, the invariant: every program created while the limit was 224 takes at most 224 uniform vectors, counted from its
//   active uniforms (gl.getActiveUniform, the packing of glchain_slot_cap_cmd.js), and at least one was created.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in misc-3 (ci/browser_shards.js).
// Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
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
  await ev(`(() => {
    const g = GLR.gl, cs = g.createShader.bind(g), cp = g.createProgram.bind(g), ci = console.info.bind(console);
    window.__nd = { made: 0, progs: [], lines: [] };
    g.createShader = (t) => { __nd.made++; return cs(t); };
    g.createProgram = () => { __nd.made++; const p = cp(); __nd.progs.push({ p, lim: GLChain.uniformLimit() }); return p; };
    console.info = (...a) => { if (/uniform vectors/.test(String(a[0]))) __nd.lines.push(String(a[0])); ci(...a); };
    window.__ndAsk = (B, extra, inv, lim) => { if (lim) GLChain.setUniformVecs(lim); const m = __nd.made, r = GLR._src.invProgram(B, false, true, extra, inv || null, false); return { state: r.state, over: !!r.over, reason: r.reason || null, made: __nd.made - m }; };
    return true;
  })()`);
};
const ST = 'GLR._src.INV_CARRY_STAGED';
await open('ndwin', Array.from({ length: 10 }, () => MOB));
const device = await ev('GLChain.uniformLimit()');
// R1: the window
{
  const g = await ev(`(() => { const i = GLR.inverseInfo; return { cap: GLChain.maxChainSlots(224), slots: GLChain.build(${JSON.stringify(Array.from({ length: 10 }, () => MOB))}, ${JSON.stringify(Array.from({ length: 10 }, () => MOB))}.map((x) => Funcs.build(x)), 224).slots, ok: !!(i && i.ok), err: GLR.frameStatus().error, need: GLR._src.invNeed(false, [], ${ST}), plain: GLR._src.invNeed(false, [], undefined) }; })()`);
  R.window = g;
  ok(`R1: ten Möbius steps take ${g.slots} slots, inside the window the cap lets through at 224 (89 to 138), and have an inverse op list`, g.slots >= 89 && g.slots <= g.cap && g.ok, g);
  ok(`R1: the chain's programs link and draw with no GL error ("${g.err}")`, g.err === '', g);
  ok(`R1: its staged program needs ${g.need} uniform vectors, over 224`, g.need > 224, g);
  const r = await ev(`__ndAsk(3, ${ST}, null, 224)`);
  R.r1 = r;
  ok(`R1: at 224 its staged program is refused: state ${r.state}, over ${r.over} (${r.reason})`, r.state === 'error' && r.over && /more shader parameters/.test(String(r.reason)), r);
  ok(`R1: the refusal creates no shader or program (${r.made})`, r.made === 0, r);
  const again = await ev(`__ndAsk(3, ${ST})`), lines = await ev('__nd.lines');
  ok(`R1: asked again, still refused with nothing created, and one console line for the chain and family (${lines.length}: ${lines[0]})`, again.state === 'error' && again.made === 0 && lines.length === 1 && /staged inverse program needs \d+ uniform vectors, over this GPU's 224/.test(lines[0]), { again, lines });
  // the plan forward: the plain family refused at one under its need, the shape's path reads the reason
  const p = await ev(`(() => { const r = __ndAsk(8, undefined, null, ${g.plain - 1}); return { r, paths: __cmwPaths() }; })()`);
  R.plan = p;
  const s1 = (p.paths || []).find((x) => x.id === 's1');
  ok(`R1: with the plain family refused (limit ${g.plain - 1}), the shape's plan is forward, saying why (${JSON.stringify(s1)})`, p.r.over && s1 && s1.path === 'forward' && /more shader parameters/.test(String(s1.reason)), p);
}
// R6: one path
{
  await ev(`(() => { const st = ${JSON.stringify(Array.from({ length: 10 }, (_, i) => Object.assign({}, MOB, { on: i < 5 })))}; window.__ndSmall = GLChain.buildInverse(st, st.map((x) => Funcs.build(x))); return true; })()`);
  const n = await ev(`({ small: GLR._src.invNeed(false, [], ${ST}, null, __ndSmall), whole: GLR._src.invNeed(false, [], ${ST}) })`);
  R.r6need = n;
  ok(`R6: the smaller op list's staged program needs ${n.small} vectors, the whole one's ${n.whole}`, n.small < n.whole, n);
  const whole = await ev(`__ndAsk(5, ${ST}, null, ${n.small})`);
  const small = await ev(`__ndAsk(5, ${ST}, __ndSmall)`);
  R.r6 = { whole, small };
  ok(`R6: at ${n.small} the whole op list's program is refused (${whole.state}, over ${whole.over})`, whole.state === 'error' && whole.over && whole.made === 0, whole);
  ok(`R6: then the smaller op list's, which fits by its need, is refused too and builds nothing (${small.state}, over ${small.over}, ${small.made} made)`, small.state === 'error' && small.over && small.made === 0, small);
  const seq = await ev(`(() => { const st = ${JSON.stringify(Array.from({ length: 10 }, () => MOB))}, b = st.map((x) => Funcs.build(x)), bh = b.slice(); bh[0] = Inverse.homBuilt(b[0], Inverse.homOps(b[0], 0.5)); const glide = GLChain.buildInverse(st, bh); return [__ndAsk(5, ${ST}), __ndAsk(5, ${ST}, glide), __ndAsk(5, ${ST})]; })()`);
  R.r6seq = seq;
  ok(`R6: rest, glide, rest read one path: ${seq.map((x) => x.state).join(', ')}, nothing built`, seq.every((x) => x.state === 'error' && x.made === 0), seq);
}
// R2: the boundary
{
  const need = await ev(`GLR._src.invNeed(false, [], ${ST})`);
  const below = await ev(`__ndAsk(3, ${ST}, null, ${need - 1})`);
  const at = await ev(`__ndAsk(3, ${ST}, null, ${need})`);
  await settled({ only: true, max: 60000, until: `__ndAsk(3, ${ST}).state !== 'pending'` });
  const end = await ev(`__ndAsk(3, ${ST})`);
  R.r2 = { need, below, at, end };
  ok(`R2: one under its need (${need - 1}) the staged program is refused (${below.state}, over ${below.over}, ${below.made} made)`, below.state === 'error' && below.over && below.made === 0, below);
  ok(`R2: at its need (${need}) it is built (${at.state}, ${at.made} made) and lands ready (${end.state})`, at.made > 0 && !at.over && end.state === 'ready', { at, end });
}
// R4: no over-refusal
{
  const at1024 = await ev(`__ndAsk(8, ${ST}, null, 1024)`);
  await settled({ only: true, max: 60000, until: `__ndAsk(8, ${ST}).state !== 'pending'` });
  const end = await ev(`__ndAsk(8, ${ST})`);
  R.r4chain = { at1024, end };
  ok(`R4: the chain refused at 224 gets its staged program at 1024 (${at1024.state}, then ${end.state})`, !at1024.over && at1024.made > 0 && end.state === 'ready', R.r4chain);
}
const progsAt224 = async () => ev(`(() => {
  const g = GLR.gl, COST = { [g.FLOAT_MAT2]: 2, [g.FLOAT_MAT3]: 3, [g.FLOAT_MAT4]: 4, [g.FLOAT_MAT2x3]: 2, [g.FLOAT_MAT2x4]: 2, [g.FLOAT_MAT3x2]: 3, [g.FLOAT_MAT3x4]: 3, [g.FLOAT_MAT4x2]: 4, [g.FLOAT_MAT4x3]: 4 };
  const SAMPLER = new Set([g.SAMPLER_2D, g.SAMPLER_3D, g.SAMPLER_CUBE, g.SAMPLER_2D_ARRAY, g.SAMPLER_2D_SHADOW, g.INT_SAMPLER_2D, g.UNSIGNED_INT_SAMPLER_2D, g.SAMPLER_2D_ARRAY_SHADOW, g.INT_SAMPLER_2D_ARRAY]);
  return __nd.progs.filter((x) => x.lim === 224 && g.getProgramParameter(x.p, g.LINK_STATUS)).map((x) => {
    let n = 0; const k = g.getProgramParameter(x.p, g.ACTIVE_UNIFORMS);
    for (let i = 0; i < k; i++) { const u = g.getActiveUniform(x.p, i); if (!SAMPLER.has(u.type)) n += (COST[u.type] || 1) * u.size; }
    return n;
  });
})()`);
const counts = await progsAt224();
await ev(`GLChain.setUniformVecs(${device})`);
// R4: the default example at 224
await open('nddef', [{ type: 'exp', params: {}, on: true }, MOB]);
{
  const d = await ev(`(() => { const r = __ndAsk(3, ${ST}, null, 224); return { r, slots: GLR.inverseInfo && GLChain.build(${JSON.stringify([{ type: 'exp', params: {}, on: true }, MOB])}, ${JSON.stringify([{ type: 'exp', params: {}, on: true }, MOB])}.map((x) => Funcs.build(x)), 224).slots, need: GLR._src.invNeed(false, [], ${ST}) }; })()`);
  await settled({ only: true, max: 60000, until: `__ndAsk(3, ${ST}).state !== 'pending'` });
  const end = await ev(`__ndAsk(3, ${ST})`);
  R.r4default = { d, end };
  ok(`R4: the default example (${d.slots} slots) gets its staged program at 224 (need ${d.need}: ${d.r.state}, then ${end.state})`, !d.r.over && end.state === 'ready', R.r4default);
}
// R3: the invariant at 224
{
  const more = await progsAt224();
  const all = counts.concat(more);
  R.r3 = all;
  ok(`R3: ${all.length} programs created at 224, each within 224 uniform vectors (most ${Math.max(0, ...all)})`, all.length > 0 && all.every((n) => n <= 224), all);
}
await ev(`GLChain.setUniformVecs(${device})`);
return { pass: fails.length === 0, fails, results: R };
