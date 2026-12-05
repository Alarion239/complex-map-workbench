// The map cache of a mesh and the fill's point pass, as fragment passes, give the point passes' values bit for bit on
// llvmpipe (a GPU may round the two stages' arithmetic apart, so nothing compares them with a stage-recomputed value;
// #3183): ζ alone, Γ alone and √z alone, Plane, Everywhere, 1200 x 800 at dpr 1, the thread at x 1 (the plane's own
// meshes, tfEntry) and 0.5 (the carried meshes, tmpEntry), the source window at scale 80 and 240. Where floats can be
// drawn into (rtOK) tfRegion and fillPts are fragment passes (TF_REGION_FS, runPts; FILL_PTS_FS, runFill);
// api._lw.rtPts makes the same evaluations with the point passes (tfRegionPts, fillPtsPts). At each place, with the
// map cache cleared before each pass, every evaluation (GLR._mcWords: program, template size or the fill, instances,
// a hash of the float32 words) is the same in both, and so are the frames' pixels. Controls: each frame's evaluations
// were all made by the passes it names, there were some, x 0.5's differ from x 1's, and √z's at x 0.5 include the
// fill's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-3 shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 180000, SCALES = [80, 240], XS = [1, 0.5];
// (√z's cut tears the carried triangles across it, so its frames make the fill's point pass too; its glide is forced
// onto the carried meshes)
const CHAINS = { zeta: [{ type: 'zeta', params: {}, on: true }], gamma: [{ type: 'gamma', params: {}, on: true }], root: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }] };
await view(1200, 800, false, false);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const still = (x) => `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed() && ${SM_IDLE}`;
// the frame at x evaluated by the point pass (pts) or the fragment pass, from a cleared map cache, kept as tag with
// its evaluations (sorted, so the two passes' are compared whatever order the frame made them in)
const at = async (x, pts, tag) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: still(x) });
  await ev(`GLR._lw = ${pts ? '{ rtPts: true }' : '{}'}; GLR.clearCaches(); GLR._mcWords = []; __cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `${still(x)} && GLR._mcWords.length > 0` });
  const kept = await grab(tag);
  const w = await ev(`(() => { const a = GLR._mcWords; GLR._mcWords = null; return a.map((e) => e.prog + ' ' + e.L + ' ' + e.n + ' ' + e.h).sort(); })()`);
  return { kept, w };
};
const pxDiffer = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
    if (!A || !B || A.length !== B.length) return null;
    let n = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) n++;
    return n; })()`);
const words = (list) => list.map((s) => s.split(' ').slice(1).join(' '));
for (const [name, steps] of Object.entries(CHAINS)) {
  for (const sc of SCALES) {
    await openSteps(PORT, steps, { shapes: [], srcView: { cx: 0, cy: 0, s: sc } });
    await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); ${name === 'root' ? "__cmwForceForward(['__svGlide']); " : ''}1`);
    await settled({ max: WAIT, until: still(0) });
    let prev = null;
    for (const x of XS) {
      const k = `${name}, scale ${sc}, x ${x}`, f = `f ${k}`, p = `p ${k}`;
      const F = await at(x, false, f), P = await at(x, true, p);
      ok(`${k}: the fragment pass's frame is still`, F.kept, null);
      ok(`${k}: the point pass's frame is still`, P.kept, null);
      const d = info[k] = { evals: F.w.length, px: await pxDiffer(f, p) };
      await ev(`delete window.__heldPx[${JSON.stringify(f)}]; delete window.__heldPx[${JSON.stringify(p)}]; 1`);
      ok(`${k}, control: the fragment pass made the frame's evaluations`, F.w.length > 0 && F.w.every((s) => /^(tfRegion|fillPts) /.test(s)), F.w.slice(0, 4));
      ok(`${k}, control: the point pass made the frame's evaluations`, P.w.length > 0 && P.w.every((s) => /^(tfRegionPts|fillPtsPts) /.test(s)), P.w.slice(0, 4));
      const a = words(F.w), b = words(P.w);
      d.differ = a.filter((s, i) => s !== b[i]).length + Math.abs(a.length - b.length);
      ok(`${k}: every evaluation's points are the same words (evaluations that differ)`, a.length === b.length && d.differ === 0, { differ: d.differ, f: a.slice(0, 3), p: b.slice(0, 3) });
      ok(`${k}: the frames are the same pixels (differ)`, d.px === 0, d.px);
      if (prev) ok(`${k}, control: the evaluations differ from x ${XS[0]}'s`, a.join() !== prev.join(), a.slice(0, 3));
      if (name === 'root' && x === 0.5) ok(`${k}, control: the fill's point pass ran (its runs)`, a.some((s) => s.startsWith('fill ')), a.length);
      prev = a;
    }
  }
}
await ev('GLR._lw = {}; GLR._mcWords = null; 1');
return { pass: !fails.length, fails, info };
