// A SphereMesh job lives while its slot wants it (#3643): a hop away before a plane's whole-plane mesh is made leaves
// no job behind, and the return builds it again. z³, then cos, then 2z + 1 (four planes), Everywhere, srcView s 80,
// the whole plane drawn forward (__cmwForceForward(['__svAll'])), on the desk (1200 x 800) and the phone (390 x 844,
// dpr 3):
// - the hop: plane 2's meshes made, a glide to plane 1 whose whole-plane job is held mid-make (HOLD: SphereMesh.create
//   wrapped in the page, a mesh made while __smk.hold does not step until it is let go), and back to plane 2 at once
//   (go, now: no glide, whose motion would keep the idle driver waiting on that job, smPump, which then drops it
//   itself): once the frame there is drawn, no SphereMesh job is left that no slot wants (a job is wanted when
//   __cmwSphere()'s want maps its slot to its key); the control: plane 1's job was made and held, unfinished, while
//   plane 1 was shown;
// - the return to plane 1, the hold let go: its first frame at rest is not blank (some of the pane's GRID points show
//   the plane's colour, carry_kit's bare: grey), and has no more bare points than plane 1's first frame at rest on the
//   page's first visit (both before their meshes); once made (MADE), its whole-plane mesh has as many nodes as the
//   first visit's, within NODES_TOL;
// - the phone, HOPS hops each held as above: no job is left that no slot wants, and the meshes alive in the page
//   (made, not disposed: the HOLD wrapper's count of their bytes) are within BYTES_TOL of before the hops.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, lpx } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const STEPS = [{ type: 'pown', params: { n: 3 }, on: true }, { type: 'cos', params: {}, on: true }, { type: 'affine', params: { a: '2', b: '1' }, on: true }];
const GRID = [20, 14];              // the pane's points read for bare paper, across and down
const NODES_TOL = 0.01;             // the return's whole-plane mesh against the first visit's, a share of its nodes
const HOPS = 5;
const BYTES_TOL = 1024 * 1024;      // the meshes' bytes after the hops, at most this over before them
const MESH_WAIT = 240000;           // ms for a plane's meshes to be made
// (SphereMesh.create wrapped: a mesh made while __smk.hold steps nothing until the hold is let go; __smk.live: the
// meshes made and not disposed, whose bytes are the mesher's arrays alive in the page)
const HOLD = `(() => { if (window.__smk) return 1; const K = window.__smk = { hold: false, live: new Set() }, make = SphereMesh.create;
  SphereMesh.create = (cfg) => { const m = make(cfg), held = K.hold, step = m.step, dispose = m.dispose;
    m.step = (ms) => (held && K.hold ? { done: false, partial: false } : step(ms));
    m.dispose = () => { K.live.delete(m); return dispose(); };
    K.live.add(m); return m; };
  K.bytes = () => { let b = 0; for (const m of K.live) b += m.bytes(); return b; };
  return 1; })()`;
// (no job wanted, none running, no frame due to ask for one)
const IDLE = `(() => { const q = __cmwSphere(); return !q.running && !q.kick && q.want.length === 0; })()`;
// (the jobs no slot wants: their slot's want is another key, or none)
const KEPT = `(() => { const q = __cmwSphere(), W = new Map(q.want); return q.jobs.filter((j) => W.get(j.slot) !== j.key).map((j) => ({ slot: j.slot, nodes: j.nodes, slices: j.slices })); })()`;
// (the whole plane's mesh made: published whole, or partial and replaced by its deeper one (02-sm-deep.js), and no
// job left)
const MADE = `(() => { const q = __cmwSphere(), e = q.entries.find((x) => x.slot === '__svAll|SV|flat'); return !!e && (!e.partial || e.deep) && ${IDLE}; })()`;
const WHOLE = `(() => { const e = __cmwSphere().entries.find((x) => x.slot === '__svAll|SV|flat'); return e ? { nodes: e.nodes, partial: e.partial, deep: e.deep } : null; })()`;
const toward = (i) => ev(`document.querySelector('#svStrip .sv-plane[data-i="${i}"]').click(); 1`);
// the pane's GRID points: how many show bare paper (carry_kit's bare: grey), of how many read
const bareCount = async () => {
  const q = await lpx([]), v = q.view, w = q.pw / q.dpr, h = q.ph / q.dpr, pts = [];
  for (let i = 0; i < GRID[0]; i++) for (let j = 0; j < GRID[1]; j++) pts.push([v.cx + ((i + 0.5) / GRID[0] - 0.5) * w / v.s, v.cy + ((j + 0.5) / GRID[1] - 0.5) * h / v.s]);
  const px = (await lpx(pts)).px.filter(Boolean).map((p) => p[4]);
  return { bare: px.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) < 6).length, n: px.length };
};
// plane i reached, and its first frame at rest drawn (its meshes not yet made)
const arrive = async (i) => {
  await toward(i);
  return settled({ max: 60000, until: `__cmwSteps().stage === ${i} && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
};
// the hop: at plane 2 with its meshes made, plane 1's whole-plane job made and held, and back to plane 2 at once ->
// {held, kept}
const hop = async () => {
  await ev('window.__smk.hold = true, 1');
  await toward(1);
  const held = await settled({ max: 60000, panes: false, until: `__cmwSteps().stage === 1 && __cmwSphere().jobs.some((j) => j.slot === '__svAll|SV|flat' && j.slices > 0 && new Map(__cmwSphere().want).get(j.slot) === j.key)` });
  await ev(`__cmwSteps({ go: 2, now: true }); 1`);
  await settled({ max: 60000, until: `__cmwSteps().stage === 2 && !__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  await settled({ max: MESH_WAIT, panes: false, until: IDLE });
  const kept = await ev(KEPT);
  await ev('window.__smk.hold = false, 1');
  return { held: held.ok, kept };
};
const run = async (tag, metrics) => {
  const R = info[tag] = {};
  await send('Emulation.setDeviceMetricsOverride', metrics);
  await openSteps(PORT, STEPS, { srcView: { cx: 0, cy: 0, s: 80 } });
  await ev(HOLD);
  await ev(`__cmwForceForward(['__svAll']); 1`);
  // the first visit to plane 1: its first frame at rest, then its meshes
  const first = await arrive(1);
  R.first = Object.assign(await bareCount(), { arrived: first.ok });
  R.first.meshed = (await settled({ max: MESH_WAIT, panes: false, until: MADE })).ok;
  R.first.whole = await ev(WHOLE);
  await arrive(2);
  R.at2 = (await settled({ max: MESH_WAIT, panes: false, until: IDLE })).ok;
  // the hop
  R.hop = await hop();
  ok(`${tag}: control: plane 1's whole-plane job was made and held, unfinished, while plane 1 was shown`, R.hop.held, R.hop);
  ok(`${tag}: after the hop back to plane 2, no SphereMesh job is left that no slot wants`, R.hop.kept.length === 0, R.hop.kept);
  // the return, the hold let go
  const back = await arrive(1);
  R.back = Object.assign(await bareCount(), { arrived: back.ok });
  ok(`${tag}: the return to plane 1: its first frame at rest is not blank`, back.ok && R.back.n > 0 && R.back.bare < R.back.n, R.back);
  ok(`${tag}: the return to plane 1: its first frame at rest has no more bare points than the first visit's`, back.ok && R.back.bare <= R.first.bare, { first: R.first, back: R.back });
  R.back.meshed = (await settled({ max: MESH_WAIT, panes: false, until: MADE })).ok;
  R.back.whole = await ev(WHOLE);
  const a = R.first.whole, b = R.back.whole;
  ok(`${tag}: the return to plane 1 makes its whole-plane mesh as the first visit did (nodes within ${NODES_TOL})`, !!a && !!b && Math.abs(b.nodes - a.nodes) <= NODES_TOL * a.nodes, { first: a, back: b });
};
await view(1200, 800, false, false);
await run('desk', { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
await run('phone', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
// ---- the phone: HOPS hops ----
{
  await arrive(2);
  await settled({ max: MESH_WAIT, panes: false, until: IDLE });
  const before = await ev('window.__smk.bytes()'), hops = [];
  for (let k = 0; k < HOPS; k++) hops.push(await hop());
  await settled({ max: MESH_WAIT, panes: false, until: IDLE });
  const kept = await ev(KEPT), after = await ev('window.__smk.bytes()');
  info.hops = { before, after, kept, held: hops.map((h) => h.held), keptEach: hops.map((h) => h.kept.length) };
  ok(`phone: ${HOPS} hops: control: each held plane 1's job unfinished`, hops.every((h) => h.held), info.hops);
  ok(`phone: ${HOPS} hops leave no SphereMesh job that no slot wants`, kept.length === 0, info.hops);
  ok(`phone: after ${HOPS} hops the meshes alive in the page are within ${BYTES_TOL} bytes of before them`, after - before <= BYTES_TOL, info.hops);
}
return { pass: fails.length === 0, fails, info };
