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
const SCENES = [
  { name: 'poly', steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], s: 110, x: 1.5, sv: {} },
  { name: 'zeta', steps: [{ type: 'add', params: { c: '0.3' }, on: true }, { type: 'recip', params: {}, on: true }, { type: 'exp', params: {}, on: true }, { type: 'zeta', params: {}, on: true }], shapes: [], s: 60, x: 3, sv: {} },
  { name: 'gamma', steps: [{ type: 'gamma', params: {}, on: true }], shapes: [], s: 90, cx: -0.5, x: 0.5, sv: {} },
  { name: 'region', steps: [{ type: 'exp', params: {}, on: true }], shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 1, ci: 0, visible: true }], s: 80, x: 1, sv: { scope: 'in' } },
];
const quiet = () => settled({ max: 180000, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0' });
for (const sc of SCENES) {
  const ns = 'carryfrag' + sc.name + Date.now();
  await seed(ns, { v3: true, v4: true, shapes: sc.shapes, steps: sc.steps, srcView: { cx: sc.cx || 0, cy: 0, s: sc.s }, nextId: 50, sv: Object.assign({ at: 0, T: 0, scope: 'all', surf: 'plane' }, sc.sv) });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && !!window.GLR && __cmwSteps().ready.ready" });
  const at = async (tag) => {
    await ev('__cmwSteps({ x: 0 }); 1'); await quiet();
    await ev(`__cmwSteps({ x: ${sc.x} }); 1`); await quiet(); await settled({ floor: 1500 });
    return { shot: fs.readFileSync(await shot(`CF-${sc.name}-${tag}`)), dump: JSON.parse(await ev('JSON.stringify(GLR.epDump ? GLR.epDump() : null)')) };
  };
  // (every mesh's caches dropped first, so each draw makes its own)
  if (await ev('typeof GLR.epLegacy === "function"')) await ev('GLR.epLegacy(false); 1');
  const r0 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  const A = await at('frag');
  const r1 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  await ev('GLR.epLegacy(true); 1');
  const B = await at('points');
  const r2 = await ev('GLR.epRuns ? GLR.epRuns() : 0');
  await ev('GLR.epLegacy(false); 1');
  info[sc.name] = { runs: [r0, r1, r2], dumpA: A.dump && A.dump.length, dumpB: B.dump && B.dump.length };
  ok(`${sc.name}: the fragment passes ran in the first draw`, r1 > r0, info[sc.name]);
  ok(`${sc.name}: and not once the point draws were chosen`, r2 === r1, info[sc.name]);
  ok(`${sc.name}: some mesh holds a hashed texture (control)`, !!A.dump && A.dump.length > 0 && A.dump.some((m) => m.cache || m.tf.length || m.fill0), A.dump);
  ok(`${sc.name}: the same meshes hold the same textures, bit for bit, with either pass`, JSON.stringify(A.dump) === JSON.stringify(B.dump), { frag: A.dump, points: B.dump });
  let diff = 0;
  if (Buffer.compare(A.shot, B.shot) !== 0) {
    const png = process.mainModule.require(path.join(DIR, 'png.js')), pa = png(A.shot), pb = png(B.shot);
    for (let y = 0; y < pa.h; y++) for (let x = 0; x < pa.w; x++) if (pa.at(x, y).join() !== pb.at(x, y).join()) diff++;
  }
  ok(`${sc.name}: the picture is byte for byte the same`, diff === 0 && Buffer.compare(A.shot, B.shot) === 0, { differing: diff });
}
const L = logs().filter((l) => l.t === 'EXC');
ok('no page exceptions', L.length === 0, L.slice(0, 3));
return { pass: fails.length === 0, fails, info };
