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
  // The swap's fade: where the deeper mesh replaces the partial one on the page's pane (paneL), the pixels the swap
  // changes go from the partial mesh's picture to the deeper one's over SM_DEEP_FADE_MS, as drawPreimage's layer at rest
  // goes to the inverse pass's (svRestFadeTick), one animation frame at a time and with no frame of the pane drawn
  // again for it. Each frame of the pane while the slot's deeper job is wanted is kept once drawn (smDeepKept: a
  // microtask after it). The first frame that draws the deeper mesh of the kept frame's content, in the same place,
  // view and size (revFadeKey), is kept too (nu), and of the frame before it only the pixels this one changed (old, the
  // rest made transparent: the fade's footprint, outside which every frame is nu's). Each animation frame then draws nu
  // and old over it at alpha 1 - t (svFadeStep), t reaching 1 over SM_DEEP_FADE_MS; a frame of the pane drawn
  // meanwhile is kept as nu and the step drawn over it again. An input, motion, or another place, view or size of the
  // pane ends it, and the pane is drawn again. Under reduced motion, or with SM_DEEP_FADE_ON false, nothing is kept or
  // drawn and the swap takes one frame.
  // (smDeepKept: {cv, key, ck (the drawn partial mesh's content key)} or null; smDeepFade: {old, nu, key, at, t, prev
  // (svFadeStep's)} or null; for the test hook, smDeepKept's n (the frames kept), smDeepFade's t0, alphas (1 - t, as
  // drawn), px (the footprint's pixels), ms (its making) and kept (smDeepKept's n), and smDeepFadeLast, the last
  // fade's record with its end or cut ms, and smDeepOps, the fade's 2D draws and reads, drawImage, getImageData and
  // putImageData, counted)
  const SM_DEEP_FADE_MS = 200;
  // the fade's off switch: SM_DEEP_FADE_ON false keeps no frame and draws no fade (smDeepFadeOn: SM_DEEP_FADE_ON, or
  // a test's)
  const SM_DEEP_FADE_ON = true;
  let smDeepFadeOn = SM_DEEP_FADE_ON, smDeepKept = null, smDeepFade = null;
  // TEST-HOOK (dropped from the published page by build.py)
  let smDeepFadeLast = null, smDeepOps = 0;
  // TEST-HOOK
  // whether the swap's fade is under way (the left pane's status, __cmwPaneStatus)
  const smDeepFading = () => smDeepFade !== null;
  // the steps view's frame on pane, once its colour, grid and outlines are drawn and before its points (svPaneFades)
  function smDeepFadeFrame(pane) {
    if (pane !== paneL) return;
    const f = smDeepFade;
    if (f) { queueMicrotask(() => smDeepFadeRedraw(f)); return; }
    const k = smDeepKept, slot = SV_ALL.id + '|SV|flat';
    smDeepKept = null;
    if (!smDeepFadeOn || svReduced() || svGliding()) return;
    let e = null;
    for (const x of sm.entries.values()) if (x.slot === slot) e = x;
    if (!e) return;
    const key = revFadeKey(pane);
    if (e.info.deep) {
      if (k && k.key === key && k.ck + SM_DEEP_KEY === e.ck) queueMicrotask(() => smDeepFadeStart(k));
      return;
    }
    const w = sm.want.get(slot), j = w && sm.jobs.get(w);
    if (!j || !j.deep) return;
    const kept = smDeepKept = { cv: k && k.cv, key, ck: e.ck };
    // TEST-HOOK (dropped from the published page by build.py)
    Object.assign(kept, { n: (k ? k.n : 0) + 1 });
    // TEST-HOOK
    queueMicrotask(() => {
      if (smDeepKept !== kept) return;
      kept.cv = svCanvas(kept.cv, paneL);
      kept.cv.getContext('2d').drawImage(paneL.ctx.canvas, 0, 0);
      // TEST-HOOK (dropped from the published page by build.py)
      smDeepOps++;
      // TEST-HOOK
    });
  }
  // the fade begun once the swap's first frame is drawn: kept frame k's pixels that this frame changed, the others cleared
  // (this frame read from a copy made to be read, so that the pane is not read itself)
  function smDeepFadeStart(k) {
    const c = paneL.ctx.canvas, W = c.width, H = c.height;
    // TEST-HOOK (dropped from the published page by build.py)
    const made = performance.now();
    // TEST-HOOK
    if (smDeepFade || !k.cv || k.cv.width !== W || k.cv.height !== H) return;
    const g = k.cv.getContext('2d'), old = g.getImageData(0, 0, W, H), A = old.data;
    const B = svCanvasCopy(c, { willReadFrequently: true }).getContext('2d').getImageData(0, 0, W, H).data;
    // TEST-HOOK (dropped from the published page by build.py)
    smDeepOps += 3;
    // TEST-HOOK
    let px = 0;
    for (let i = 0; i < A.length; i += 4) {
      if (A[i] === B[i] && A[i + 1] === B[i + 1] && A[i + 2] === B[i + 2] && A[i + 3] === B[i + 3]) A[i] = A[i + 1] = A[i + 2] = A[i + 3] = 0;
      else px++;
    }
    if (!px) return;
    g.putImageData(old, 0, 0);
    const now = performance.now();
    const f = smDeepFade = { old: k.cv, nu: svCanvasCopy(c), key: k.key, at: now, t: 0, prev: now };
    // TEST-HOOK (dropped from the published page by build.py)
    Object.assign(f, { t0: now, alphas: [], px, ms: +(now - made).toFixed(1), kept: k.n });
    smDeepOps += 2;
    // TEST-HOOK
    smDeepFadeTick(f, now);
  }
  // whether fade f goes on: no input since it began, no motion, the pane in the same place, view and size; else it ends
  // (cut) and the pane is drawn again
  function smDeepFadeLive(f) {
    const c = paneL.ctx.canvas;
    if (lastInputT <= f.at && !svGliding() && revFadeKey(paneL) === f.key && c.width === f.nu.width && c.height === f.nu.height) return true;
    smDeepFadeEnd(f, 'cut');
    requestRender('L');
    return false;
  }
  function smDeepFadeTick(f, now) {
    if (smDeepFade !== f || !smDeepFadeLive(f)) return;
    const t = svFadeStep(f, now, SM_DEEP_FADE_MS);
    // TEST-HOOK (dropped from the published page by build.py)
    f.alphas.push(+(1 - t).toFixed(3));
    smDeepOps += t < 1 ? 2 : 1;
    // TEST-HOOK
    if (t < 1) requestAnimationFrame((n) => smDeepFadeTick(f, n));
    else smDeepFadeEnd(f, 'end');
  }
  // a frame of the pane drawn during fade f, once drawn: kept as its nu, and the fade's step drawn over it again
  function smDeepFadeRedraw(f) {
    if (smDeepFade !== f || !smDeepFadeLive(f)) return;
    f.nu = svCanvas(f.nu, paneL);
    f.nu.getContext('2d').drawImage(paneL.ctx.canvas, 0, 0);
    const t = svFadeStep(f, f.prev, SM_DEEP_FADE_MS);
    // TEST-HOOK (dropped from the published page by build.py)
    smDeepOps += t < 1 ? 3 : 2;
    // TEST-HOOK
  }
  // fade f over: ended (how 'end') or cut ('cut')
  function smDeepFadeEnd(f, how) {
    // TEST-HOOK (dropped from the published page by build.py)
    smDeepFadeLast = { key: f.key, t0: f.t0, [how]: performance.now(), alphas: f.alphas, px: f.px, ms: f.ms, kept: f.kept };
    // TEST-HOOK
    smDeepFade = null;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_rest_front_cmd.js) __cmwDeep(o): o.budget, the guard's budget in bytes (null: GLR.PRE_BYTES); o.on,
  // the switch (null: SM_DEEP_ON); o.fade, the fade's switch (null: SM_DEEP_FADE_ON); o.reset, smDeepEnded and the last
  // fade's record cleared -> {budget, on, ended: [{key, end, n, gpu, nodes, work, peak}], fade: {on, ms (SM_DEEP_FADE_MS),
  // last: {key, t0, end or cut, alphas, px, ms, kept} or null, ops (smDeepOps)}}
  window.__cmwDeep = (o = {}) => {
    if ('budget' in o) smDeepBudget = o.budget;
    if ('on' in o) smDeepOn = o.on === null ? SM_DEEP_ON : !!o.on;
    if ('fade' in o) smDeepFadeOn = o.fade === null ? SM_DEEP_FADE_ON : !!o.fade;
    if (o.reset) { smDeepEnded.clear(); smDeepFadeLast = null; }
    return { budget: smDeepBudget, on: smDeepOn, ended: [...smDeepEnded].map(([key, x]) => Object.assign({ key }, x)), fade: { on: smDeepFadeOn, ms: SM_DEEP_FADE_MS, last: smDeepFadeLast, ops: smDeepOps } };
  };
  // TEST-HOOK
