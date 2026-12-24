// The map cache of a mesh and of lines and the fill's point pass, as fragment passes, give the point passes' values bit
// for bit on llvmpipe (a GPU may round the two stages' arithmetic apart, so nothing compares them with a stage-recomputed
// value; #3183). Where floats can be drawn into (rtOK) tfRegion (the lines' cache in its line mode) and fillPts are
// fragment passes (TF_REGION_FS, runPts; FILL_PTS_FS, runFill); api._lw.rtPts makes the same evaluations with the point
// passes (tfRegionPts, tfLine, fillPtsPts).
// The steps view, Plane, Everywhere, 1200 x 800 at dpr 1, a circle on plane z, the source window at scale 80 and 240: ζ alone, Γ alone and √z
// alone (its glide forced onto the carried meshes, so its cut makes the fill's point pass run), the thread held at x 0.5
// and 0.9: the carried meshes' scratch entries (tmpEntry, which runs runPts as the map cache's entries, tfEntry, do).
// The glides' warm-up at rest is held (warmInv: false): its jobs evaluate other places' meshes between a frame and
// its read. For each frame, with the map cache cleared before each pass, every evaluation (GLR._mcWords: program, template size
// or the fill, instances, its entry, a hash of the float32 words) is the same in both, and so are the frames' pixels.
// Controls: each frame's evaluations were all made by the passes it names, there were some, of scratch entries, the
// lines' cache made some of them (l and its template size), x 0.9's differ from x 0.5's, and √z's include the fill's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-3 shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 120000, SCALES = [80, 240], XS = [0.5, 0.9];
const ZETA = [{ type: 'zeta', params: {}, on: true }], GAMMA = [{ type: 'gamma', params: {}, on: true }];
// (a circle's outline on plane z: lines, whose map cache the frames evaluate as the meshes')
const CIRCLE = [{ kind: 'circle', c: [0.3, 0.2], r: 0.5, id: 'c1' }];
const ROOT = [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }];
await view(1200, 800, false, false);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const stillAt = (x) => `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed() && ${SM_IDLE}`;
// a frame drawn from a cleared map cache with the point passes (pts) or the fragment passes, kept as tag with its
// evaluations (sorted, so the two passes' are compared whatever order the frame made them in): still, the page
// expression the frame is still at, and redraw, the one that asks for it again
const frame = async (still, redraw, pts, tag) => {
  await ev(`GLR._lw = ${pts ? '{ rtPts: true }' : '{}'}; GLR.clearCaches(); GLR._mcWords = []; ${redraw}; 1`);
  const s = await settled({ max: WAIT, until: `${still} && GLR._mcWords.length > 0` });
  const kept = s.ok && (await grab(tag));
  const w = await ev(`(() => { const a = GLR._mcWords || []; GLR._mcWords = null; return a.map((e) => e.prog + ' ' + e.L + ' ' + e.n + ' ' + e.via + ' ' + e.h).sort(); })()`);
  return { kept, w };
};
const pxDiffer = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
    if (!A || !B || A.length !== B.length) return null;
    let n = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) n++;
    return n; })()`);
// both passes' frames at one place, compared (via: the entries the evaluations must be of); the evaluations, without
// their programs
const compare = async (k, still, redraw, via) => {
  const f = `f ${k}`, p = `p ${k}`;
  const F = await frame(still, redraw, false, f), P = await frame(still, redraw, true, p);
  ok(`${k}: the fragment passes' frame is still`, F.kept, F.w.length);
  ok(`${k}: the point passes' frame is still`, P.kept, P.w.length);
  const d = info[k] = { evals: F.w.length, px: await pxDiffer(f, p) };
  await ev(`delete window.__heldPx[${JSON.stringify(f)}]; delete window.__heldPx[${JSON.stringify(p)}]; 1`);
  ok(`${k}, control: the fragment passes made the frame's evaluations`, F.w.length > 0 && F.w.every((s) => /^(tfRegion|fillPts) /.test(s)), F.w.slice(0, 4));
  ok(`${k}, control: the point passes made the frame's evaluations`, P.w.length > 0 && P.w.every((s) => /^(tfRegionPts|tfLine|fillPtsPts) /.test(s)), P.w.slice(0, 4));
  // (without their programs, sorted again: the lines' point pass, tfLine, sorts before tfRegionPts)
  const a = F.w.map((s) => s.split(' ').slice(1).join(' ')).sort(), b = P.w.map((s) => s.split(' ').slice(1).join(' ')).sort();
  ok(`${k}, control: the map cache's evaluations are of ${via} entries`, a.some((s) => s.split(' ')[2] === via) && a.every((s) => [via, 'fill'].includes(s.split(' ')[2])), a.slice(0, 4));
  ok(`${k}, control: the lines' map cache made some of the evaluations`, a.some((s) => /^l\d/.test(s)), a.slice(0, 4));
  d.differ = a.filter((s, i) => s !== b[i]).length + Math.abs(a.length - b.length);
  ok(`${k}: every evaluation is the same words (evaluations that differ)`, a.length === b.length && d.differ === 0, { differ: d.differ, f: a.slice(0, 3), p: b.slice(0, 3) });
  ok(`${k}: the frames are the same pixels (differ)`, d.px === 0, d.px);
  return a;
};
for (const [name, steps] of [['ζ', ZETA], ['Γ', GAMMA], ['√z', ROOT]]) {
  for (const sc of SCALES) {
    await openSteps(PORT, steps, { shapes: CIRCLE, srcView: { cx: 0, cy: 0, s: sc } });
    await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0, warmInv: false }); ${name === '√z' ? "__cmwForceForward(['__svGlide']); " : ''}1`);
    let prev = null;
    for (const x of XS) {
      const k = `steps, ${name}, scale ${sc}, x ${x}`;
      await ev(`__cmwSteps({ x: ${x} }); 1`);
      ok(`${k}: the held frame is still`, (await settled({ max: WAIT, until: stillAt(x) })).ok, null);
      const a = await compare(k, stillAt(x), `__cmwSteps({ x: ${x} })`, 'tmp');
      if (prev) ok(`${k}, control: the evaluations differ from x ${XS[0]}'s`, a.join() !== prev.join(), a.slice(0, 3));
      if (name === '√z') ok(`${k}, control: the fill's point pass ran (the evaluations)`, a.some((s) => s.startsWith('fill ')), a.length);
      prev = a;
    }
  }
}
await ev("GLR._lw = {}; GLR._mcWords = null; __cmwSteps({ warmInv: true }); 1");
return { pass: !fails.length, fails, info };
