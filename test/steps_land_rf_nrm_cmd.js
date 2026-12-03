// The still carried frame's refined vertex records in two passes (carryRefine's default: the places, then the records
// with each normal's neighbours read from the places where the neighbour is a vertex of the same entry at the normal's
// spacing, carryRf's uPass 4 and 5) are the records of the single pass that evaluates every neighbour (uPass 2,
// GLR._lw.rfExactNrm), word for word (GLR.landRfRecs: every refined grid's records, two texels a vertex). The frame is
// held, refined, read; then refined again with rfExactNrm (the glide moved off its place and back, a new refinement
// key) and read again:
// - the default page (z, exp, Möbius) on the Landscape, Everywhere, at the scene's scale and zoomed out four times,
//   held at XS on the Möbius step and at u 0.5 of exp's;
// - the dipole of steps_land_rf_edge (Möbius (z − 0.1i)/(z + 0.1i), then √; Everywhere, sheets off), held at u 0.5 of
//   the glide w₁ → w₂: its seamed pole patches, whose first and last columns take one-sided normals.
// At each place the refinement is built (__cmwLandRf: nothing pending) with some refined grid, and every grid's records
// are the same 32-bit words both ways.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js lists it in.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (RF_WAIT: the refinement's still wait, its levels read back and its groups built, on lavapipe)
const RF_WAIT = 60000;
const XS = [0.5, 1.3, 1.7];
await view(1440, 900, false, false);
// (the records at the held place, kept in the page as __rfA (keep) or compared with them)
const KEEP = `(() => { const r = GLR.landRfRecs(); window.__rfA = Object.fromEntries(Object.entries(r).map(([k, a]) => [k, new Uint32Array(a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength))])); return Object.fromEntries(Object.entries(r).map(([k, a]) => [k, a.length])); })()`;
const SAME = `(() => {
  const r = GLR.landRfRecs(), A = window.__rfA || {}, out = {};
  for (const k of new Set([...Object.keys(A), ...Object.keys(r)])) {
    const a = A[k], b = r[k] ? new Uint32Array(r[k].buffer.slice(r[k].byteOffset, r[k].byteOffset + r[k].byteLength)) : null;
    let diff = 0;
    if (!a || !b || a.length !== b.length) diff = -1;
    else for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    out[k] = { words: b ? b.length : 0, diff };
  }
  return out;
})()`;
const built = () => settled({ max: RF_WAIT, until: '!__cmwLandRf().pending' });
// (both ways at place x: the default records kept, the exact pass's compared with them)
const both = async (tag, x) => {
  await ev(`GLR._lw = Object.assign(GLR._lw || {}, { rfExactNrm: false }); __cmwSteps({ x: ${x} }); 1`);
  await settled({ max: 60000 });
  await built();
  const kept = await ev(KEEP);
  await ev(`GLR._lw.rfExactNrm = true; __cmwSteps({ x: ${x} + 1e-4 }); 1`);
  await settled({ max: 60000 });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: 60000 });
  await built();
  const d = info[`${tag} x ${x}`] = await ev(SAME);
  await ev('GLR._lw.rfExactNrm = false; 1');
  const grids = Object.keys(kept);
  ok(`${tag} x ${x}: the held frame is refined (a refined grid's records)`, grids.length > 0 && grids.some((k) => kept[k] > 0), kept);
  ok(`${tag} x ${x}: every refined grid's records in two passes are the single pass's, word for word`, grids.length > 0 && Object.values(d).every((q) => q.diff === 0 && q.words > 0), d);
};
// ---- the default page ----
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const DEF = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
for (const [tag, f] of [['x1', 1], ['x1/4', 0.25]]) {
  await openSteps(PORT, DEF, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: 52 * f } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  for (const x of XS) await both(tag, x);
}
// ---- the dipole's seamed patches ----
{
  const STEPS = [{ type: 'mobius', params: { a: '1', b: '-0.1i', c: '1', d: '0.1i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }];
  const ns = 'landrfnrm' + Date.now();
  await loadView('steps', ns, { shapes: [], steps: STEPS, sheets: false, height: 'im' });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 0, go: 1, now: true }); 1`);
  await settled({ max: 60000 });
  await both('dipole', 1.5);
}
return { pass: fails.length === 0, fails, info };
