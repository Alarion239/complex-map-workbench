  // ---------------- the deeper mesh of the parked whole plane (#3497) ----------------
  // The steps view's whole plane at rest (SV_ALL, '__svAll', role SV) is meshed by the sheet key, front sheets first,
  // and a mesh that ends on its map evaluations or its nodes leaves the sheets past its last key pending. Where one of
  // those lies in front, the outer ring's own frontmost sheet fills the pixels: a far one, as the ring holds no point
  // inside its inner circle. So once that mesh is drawn on a parked frame (a still map on the screen: no glide, play,
  // scrub or swipe, no stand-in for another map's programs, no off-screen frame), one deeper mesh of the same content
  // is meshed in the idle slices after every other wanted job, with SM_DEEP_WORK times the map evaluations and
  // SM_DEEP_NODES times the nodes, and replaces it when it publishes. Its key is the mesh's and SM_DEEP_KEY. One deeper
  // mesh a parked state: one that ends partial too is not followed by another, nor one the guard did not publish
  // (smDeepEnded). Its leaves that the first mesh finalised are refined by the same decisions, so the swap changes only
  // the pixels under the first mesh's pending leaves. Motion stops it: a slice after the view moves, or its slot wants
  // another mesh, it is cancelled, and it never publishes then. Under the live nodes' bound it is the first job
  // dropped. 02-gpu-regions.js's smFor, smRequest, smPump and smFinish call these.
  // (SM_DEEP_NODES: the deeper mesh's triangles, about 0.47 of its nodes, cost 96 bytes each on the GPU, and its
  // pre-mapped mesh is drawn beside the ring's: at 1.5 times the nodes, about 210,000 triangles take 19 to 20 MB of
  // GLR.PRE_BYTES' 32, the ring's about 7; at twice, 26 MB with the ring's 7 is over it, and each frame's two uploads
  // evict each other)
  const SM_DEEP_KEY = '*', SM_DEEP_WORK = 4, SM_DEEP_NODES = 1.5;
  // the off switch: SM_DEEP_ON false keys no deeper mesh (smDeepKey null), so none is asked for, meshed or published,
  // and the parked whole plane draws its first mesh alone, partial or not (smDeepOn: SM_DEEP_ON, or a test's)
  const SM_DEEP_ON = true;
  let smDeepOn = SM_DEEP_ON;
  // the deeper meshes the guard did not publish (smDeepFits), by key -> {end: 'gpu', the mesh's size and stats}: none
  // is asked for again (at most SM_DEEP_ENDED kept, the oldest dropped)
  const smDeepEnded = new Map(), SM_DEEP_ENDED = 64;
  // the deeper mesh's key for smFor's draw of shape s (content key ck, need why; linkOf: smFor's), or null
  const smDeepKey = (s, role, ck, why, linkOf) => (smDeepOn && s.id === SV_ALL.id && role === 'SV' && why !== 'linking' && !linkOf && !offRender && !svGliding() ? ck + SM_DEEP_KEY : null);
  // the deeper mesh's key of content ck, whatever the draw (null with the switch off): smFor draws a published one by
  // it also where the draw keys none, as the first still frame after a glide (svGliding() still true) does, and does not
  // ask for the first mesh again there
  const smDeepOf = (ck) => (smDeepOn ? ck + SM_DEEP_KEY : null);
  // whether smFor's drawn mesh e is the deeper mesh of job j's content: j, a first mesh of it, is not needed, and is
  // cancelled with the slot's want (else it would stay in sm.jobs, wanted by no slot, its mesh held)
  const smDeepCovers = (e, j) => j.ck + SM_DEEP_KEY === e.ck;
  // whether smFor's published mesh e, drawn for the deeper key dk, asks for its deeper mesh: a partial mesh that is not
  // one, whose deeper mesh has not ended already
  const smDeepWanted = (e, dk) => !!dk && e.ck + SM_DEEP_KEY === dk && !smDeepEnded.has(dk) && !!e.info.partial && (e.info.budgetWhy === 'work' || e.info.budgetWhy === 'nodes');
  // a job's budget factors (work, nodes) for smRequest's late: the deeper mesh's, else 1
  const smDeepScale = (late) => (late === 'deep' ? [SM_DEEP_WORK, SM_DEEP_NODES] : [1, 1]);
  // whether a deeper job stops (smPump, before each slice and in place of its wait for the motion to end) or does not
  // publish (smFinish): the view has moved, or its slot wants another mesh
  const smDeepStale = (job) => !!job.deep && (svGliding() || interacting() || sm.want.get(job.slot) !== job.key);
  // the pre-mapped budget the guard reads: GLR.PRE_BYTES (smDeepBudget: a test's lower one)
  let smDeepBudget = null;
  // smFinish's guard: whether the deeper job's published data d fits the pre-mapped meshes' GPU budget. GLR.preBytes
  // already counts every pre-mapped mesh on the GPU, the outer ring's and the preimage grids' among them; less the
  // slot's own (the mesh it replaces), with d's bytes as createPreMesh lays it out (3 vertices of 2 position floats, or
  // 3 on the globe, and 6 attribute floats a triangle), it must stay within GLR.PRE_BYTES, or the two meshes drawn each
  // frame would evict each other. When it does not, d is dropped and the mesh it would replace stays drawn, as it was:
  // no swap, no new frame; the end is kept as 'gpu' (smDeepEnded).
  function smDeepFits(job, d, stats, peak) {
    let mine = 0;
    for (const x of sm.entries.values()) if (x.slot === job.slot && x.res && x.res.n) mine += x.res.bytes;
    const need = d.n * 3 * ((d.pos3 ? 3 : 2) + 6) * 4, fits = GLR.preBytes - mine + need <= (smDeepBudget ?? GLR.PRE_BYTES);
    if (!fits) {
      smDeepEnded.set(job.ck, { end: 'gpu', n: d.n, gpu: need, nodes: stats.nodes, work: stats.work, peak });
      if (smDeepEnded.size > SM_DEEP_ENDED) smDeepEnded.delete(smDeepEnded.keys().next().value);
    }
    return fits;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_rest_front_cmd.js) __cmwDeep(o): o.budget, the guard's budget in bytes (null: GLR.PRE_BYTES); o.on,
  // the switch (null: SM_DEEP_ON); o.reset, smDeepEnded cleared -> {budget, on, ended: [{key, end, n, gpu, nodes, work,
  // peak}]}
  window.__cmwDeep = (o = {}) => {
    if ('budget' in o) smDeepBudget = o.budget;
    if ('on' in o) smDeepOn = o.on === null ? SM_DEEP_ON : !!o.on;
    if (o.reset) smDeepEnded.clear();
    return { budget: smDeepBudget, on: smDeepOn, ended: [...smDeepEnded].map(([key, x]) => Object.assign({ key }, x)) };
  };
  // TEST-HOOK
