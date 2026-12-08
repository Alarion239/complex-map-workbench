// The carried path's point passes as fragment passes: the map cache (tfRegion) and the fill's point pass (fillPts) write
// their float textures one pixel a texel by a fragment pass, not one vertex a point (05-carry-frag.js), and give what the
// point draws gave. Poly (z², then z + 0.2 z̄ with a disc: the fill's pass), ζ and Γ (the carried meshes of chains with no
// inverse plan), each at a place between planes drawn by the carried meshes; and the exp of a disc in Inside regions at
// rest, a plain 2D region view's cache (tfEntry). Each scene is drawn with the fragment passes, then, after epLegacy(true),
// with the point draws, at the same place:
// - the fragment passes ran (GLR.epRuns rises) in the first and not in the second;
// - every texture the passes wrote (the map cache, the fill's two runs, a view's cached entries) has the same bits (the
//   same texel count and hash) in the two, and the same set of meshes holds them;
// - the frame's picture is byte for byte the same: so the cache's decision to draw a triangle and the fill's to take it are
//   the same in both (a disagreement leaves a hole or a triangle drawn twice);
// - control: the dumps are not empty (a texture hashed in each scene), and the pictures are not blank.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
await view(1000, 700, false, false);
// (the carried frames: ζ's chain has four steps, so x = 3.5 is the glide into ζ; Γ's x = 0.5 the glide into Γ)
const SCENES = [
  { name: 'poly', steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], s: 110, x: 1.5, sv: {} },
  { name: 'zeta', steps: [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }], shapes: [], s: 60, x: 3.5, sv: {} },
  { name: 'gamma', steps: [{ type: 'gamma', params: {}, on: true }], shapes: [], s: 90, cx: -0.5, x: 0.5, sv: {} },
];
// the left pane's canvas as a hash of its pixels and their count (the page's own screenshot also holds what moves on its own)
const PANE = `(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, u = new Uint32Array(d.buffer.slice(0));
  let h = 2166136261, ink = 0; for (let i = 0; i < u.length; i++) { h = Math.imul(h ^ u[i], 16777619) >>> 0; if ((u[i] & 0xffffff) !== 0xffffff) ink++; } return { w: c.width, h: c.height, hash: h, ink }; })()`;
const quiet = () => settled({ max: 180000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
for (const sc of SCENES) {
  const ns = 'carryfrag' + sc.name + Date.now();
  await seed(ns, { v3: true, v4: true, shapes: sc.shapes, steps: sc.steps, srcView: { cx: sc.cx || 0, cy: 0, s: sc.s }, nextId: 50, sv: Object.assign({ at: 0, T: 0, scope: 'all', surf: 'plane' }, sc.sv) });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  const at = async (tag) => {
    await ev('__cmwSteps({ x: 0 }); 1'); await quiet();
    await ev(`__cmwSteps({ x: ${sc.x} }); 1`); await quiet(); await settled({ floor: 1500 });
    return { shot: await ev(PANE), dump: JSON.parse(await ev('JSON.stringify(GLR.epDump ? GLR.epDump() : null)')) };
  };
  // (every mesh's caches dropped first, so each draw makes its own)
  if (await ev('typeof GLR.epLegacy === "function"')) await ev('GLR.epLegacy(false); 1');
  const r0 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  const A = await at('frag');
  const r1 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  // (a control: the pane is drawn again with the fragment passes and is the same, so a difference below is the passes')
  const A2 = await at('frag2');
  await ev('GLR.epLegacy(true); 1');
  const B = await at('points');
  const r2 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  await ev('GLR.epLegacy(false); 1');
  info[sc.name] = { runs: [r0, r1, r2], dumpA: A.dump && A.dump.length, dumpB: B.dump && B.dump.length };
  ok(`${sc.name}: the fragment passes ran in the first draw`, r1 > r0, info[sc.name]);
  ok(`${sc.name}: some mesh holds a hashed texture (control)`, !!A.dump && A.dump.length > 0 && A.dump.some((m) => m.cache || m.tf.length || m.fill0), A.dump);
  // (a mesh built in one draw and not the other, a ring's, is left out: the meshes of one size n are compared by the set of
  // their textures' hashes; one draw may hold a further mesh of a size, so the smaller set must lie in the larger, and at least
  // two sizes must be in both)
  const byN = (dump) => { const m = new Map(); for (const e of dump || []) { const k = e.n; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(JSON.stringify([e.tf, e.cache, e.fill0, e.fill1])); } return m; };
  const mA = byN(A.dump), mB = byN(B.dump), common = [...mA.keys()].filter((n) => mB.has(n));
  const within = (a, b) => [...a].every((h) => b.has(h));
  const same = common.every((n) => within(mA.get(n), mB.get(n)) || within(mB.get(n), mA.get(n)));
  info[sc.name].common = common;
  ok(`${sc.name}: the meshes both draws made hold the same textures, bit for bit, with either pass`, common.length >= 2 && same, { frag: A.dump, points: B.dump });
  ok(`${sc.name}: the picture is not blank (control)`, A.shot.ink > 1000, A.shot);
  ok(`${sc.name}: drawn again with the fragment passes it is the same picture (control)`, A.shot.hash === A2.shot.hash, { first: A.shot, again: A2.shot });
  ok(`${sc.name}: the picture is pixel for pixel the same with either pass`, A.shot.hash === B.shot.hash && A.shot.ink === B.shot.ink, { frag: A.shot, points: B.shot });
}
// a plain 2D region draw's map cache (tfEntry, the program the region views and an earlier chain's stand-in use): a mesh of 3200
// triangles, at template sizes 2 and 4, made by each pass
await ev(`window.__epRes = GLR.createMesh(new Float32Array((() => { const t = []; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const x = -2 + i * 0.1, y = -2 + j * 0.1; t.push(x, y, x + 0.1, y, x, y + 0.1); } return t; })())); 1`);
const tfRows = async () => JSON.parse(await ev('JSON.stringify([2, 4].map((L) => GLR.epTf(window.__epRes, L, { mode: 0 })))'));
await ev('GLR.epLegacy(false); 1');
const t0 = await ev('GLR.epRuns ? GLR.epRuns() : 0'), TF = await tfRows(), t1 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
await ev('GLR.epLegacy(true); 1');
const TP = await tfRows(), t2 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
await ev('GLR.epLegacy(false); 1');
info.tf = { runs: [t0, t1, t2], frag: TF, points: TP };
ok('a plain region draw: the fragment pass ran for both template sizes, and the point draws not at all', t1 - t0 === 2 && t2 === t1, info.tf);
ok('a plain region draw: its map cache is bit for bit the same with either pass', !!TF[0] && !!TF[1] && JSON.stringify(TF) === JSON.stringify(TP), info.tf);
const L = logs().filter((l) => l.t === 'EXC');
ok('no page exceptions', L.length === 0, L.slice(0, 3));
return { pass: fails.length === 0, fails, info };
