  // ---------------- the warm-up at rest (a part of the steps view: svPrestart queues its jobs, svReady counts its glides) ----------------
  // The glides Play plays from the plane shown and the glide into it made ready at rest, on the plane and the globe, so
  // a press links no inverse program and builds no pipeline inside its first frame: on a renderer that links in the
  // main thread and makes a draw's machine code at its first use (SwiftShader, llvmpipe) those hold a first frame
  // 0.5-2.7 s. Each job is one part of a glide (svGlideParts) and takes an idle moment of its own: it asks for the
  // inverse programs of its frame (svInvPaths: the programs svCarryExactHom and svGlobeCarryInv draw with, and the NEWT
  // roots pass of a frame whose first op is a NEWT op; with KHR_parallel_shader_compile they link in the background,
  // and a later moment looks again), then, on the plane, draws that frame once into the GL canvas, which no pane shows
  // until a frame copies it (svWarmCarry's way). A NEWT frame is drawn SV_WARM_NR_PX square (svWarmPane): its roots
  // pass writes float targets of the frame's size, and the machine code of both its programs is the same at any size. A
  // part whose frame the inverse pass does not draw (svInvPaths refuses its paths there, as it does a region of a later
  // plane's whole-plane path far into some glides) is the carried meshes': on the plane its job starts the programs
  // that frame draws them with, when one is not linked yet, and once they have linked draws the frame as the glide does
  // (svMeshWarm), so the glide's frames neither link nor first draw with any of the meshes' programs; once a frame is
  // drawn, a later rest's job for it draws nothing while its programs stay the same. The jobs start once the rest's own
  // work is done (svReady) and SV_WARM_IDLE_MS have passed since the jobs were queued and since the last input, so a
  // loaded example, an edit or a plane's first frame gets its programs first; a job ready waits for (a glide job of the
  // scope shown and its layer job) waits, while the page is not ready, only SV_WARM_IDLE_MS after the last continuing
  // input. The glide into the next plane and the
  // glide back come first, both glides' first places before either one's extra places (svGlideParts), then Play's later
  // glides in order to the last plane, their first places before their extra places; at most SV_INV_WARM_MAX glide jobs
  // a rest, so a long chain links nothing more there. Any input puts the job off; anything svInvKey names changing
  // drops the rest, and svPrestart, which runs after such a change, queues them again.
  // After the glides, the planes a press lands on: the planes those glides land on and the one before the plane shown
  // that the carry core draws at rest on the flat plane (past the colour plane, svRestWarmPlanes), each a job of its
  // own, whose frame at rest (svRestWarmDraw: its carried colour, by the inverse pass or by the carried meshes, and its
  // outlines) is drawn once into the GL canvas as a glide's is, so the first frame on that plane links none of its
  // programs and builds none of its pipelines (where that frame links them, it takes 400-480 ms on lavapipe at 1200 x
  // 800). The planes Play lands on are part of svReady with their glides (Play's landing on a plane draws it at rest,
  // the step's own ops: other programs than its glide's frames, #3072); the plane before the one shown is not, and while
  // a press waits behind the gate (SV.gate) its job is put off. Before those, under Inside regions, the regions' mask's
  // program of the planes a press lands on (svMaskJobs), which the landing's frame draws its regions with and the
  // glide's frames do not: part of svReady when Play lands on the colour plane (svInvMaskLand), else put off behind the
  // gate. A job's links and draw that started just before a press are still ahead of that press's frame in the GPU's
  // queue: they can delay its first frame, never what it shows.
  // Last, the scope not shown (svOtherScopeJobs), whose carried colour has programs of its own (Everywhere's tests no
  // shape: GLR.packShapes' whole): the plane shown at rest, then each part of the first glide, so a switch of scope at
  // rest links none of the programs its first frames draw with. Those jobs are no part of svReady either, and are a late
  // tier (svLateOk): they start their programs one at a time, in the idle window after the first ready and the last input
  const SV_INV_WARM_MAX = 4;
  // (the left pane's stand-in for a NEWT frame's warm draw, the pane itself (its prototype, so its methods) but SV_WARM_NR_PX
  // device px square; warm: its roots pass
  // keeps to targets of its own, GLR.newtRoots' st.warm, and leaves the glide frames' roots as they were)
  const SV_WARM_NR_PX = 16;
  const svWarmPane = () => Object.create(paneL, { pw: { value: SV_WARM_NR_PX }, ph: { value: SV_WARM_NR_PX }, warm: { value: true } });
  // (the glide frame's map the warm draws are made under: svWarmCarry's and svWarmLines'; a fresh one for each draw)
  const svWarmMap = () => ({ mode: 1, hi: 1, t: 0.5 });
  // (the jobs left [{b, u, asked, scope, mask, land}], u null for a plane's frame at rest (svRestWarmPlanes), scope set for
  // the scope not shown, mask for a regions' mask's program (svMaskJobs', and svOtherScopeJobs' for the scope not shown)
  // and land for what Play lands on (svReady's: not put off behind the gate), for what svInvWarmKey names: the chain, the
  // surface, the scope, the colour plane, the colour style and the plane shown; svInvFlushing: a job's frame is still
  // running on the GPU; read by the test hooks; svInvQueuedAt: when the jobs were queued, 0 for the page's first queue;
  // svInvQueuedParked: the thread was parked between planes when they were; svInvGen: the queues made, whose last alone
  // goes on, svInvWarmNext)
  let svInvJobs = [], svInvWarmKey = null, svInvFlushing = false, svInvQueuedAt = 0, svInvQueuedParked = false, svInvGen = 0;
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_warm_rest_requeue_cmd.js) the queue (svInvGen) of each of the warm-up's last idle steps
  const svInvStepGens = [];
  // (test/steps_warm_input_cmd.js) the queue's last jobs taken up past its quiet moment: when, and the job's kind
  const svInvTaken = [];
  /** @type {any} */ (window).__cmwInvTaken = () => svInvTaken.slice();
  // TEST-HOOK
  // (test hook: no jobs queued while set, and those left dropped; svReady's inverse part, which counts the jobs' glides,
  // built again)
  let svInvWarmOff = false;
  const svInvWarmOffSet = (on) => { svInvWarmOff = !!on; svInvStates = null; if (on) svInvJobs = []; };
  // (test hook, __cmwSteps({ holdLayer }): while set, the layer jobs (svLayerJob) stay queued and the other jobs go on;
  // the queue, which looks again every SV_INV_WARM_AGAIN_MS while jobs are left, takes them once it is cleared)
  let svLayerHold = false;
  // (test hook, __cmwSteps({ holdInvLast }): while set, the queue keeps its last job, or its held scope jobs (svScopeHeld)
  // once they are all that is left: it looks at them again every SV_INV_WARM_AGAIN_MS and never ends, so __cmwSteps's
  // invWarm reads false; test/steps_ready_mask_cmd.js's must-fail)
  let svInvLastHold = false;
  // when an edit last changed the chain shown, as svPrestart sees it: 0 for the chain the page opened with, which no edit
  // made, so its warm draw (svWarmCarry's t0) waits for input alone
  let svChainSeen = null, svChainAt = 0;
  function svChainChangedAt() {
    const sig = chainSig[nSteps()];
    if (sig !== svChainSeen) { svChainAt = svChainSeen === null ? 0 : performance.now(); svChainSeen = sig; }
    return svChainAt;
  }
  const svInvKey = () => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${Math.round(SV.g.x)}|${glideRevWarmKey()}:${glideRevKey()}`;
  // the index in planes P of the plane the thread is at
  const svPlaneShown = (P) => Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x)));
  // the index in planes P of the plane a place x draws from (svBetween): the plane below x, within SV_PLANE_TOL, or the
  // plane above it where x is in its glide's end form, the last stretch where the homotopy of the step gliding into that
  // plane draws ops of other programs than at SV_LAST_PART_U: a logarithm's own op in its last 1e-6 (Inverse.homOps), or
  // the last 1e-6/n of a formula or Repeat of n sub-steps whose last is a logarithm. That stretch draws the plane at rest,
  // whose programs the rest links, and not a program no frame of the glide has; the two pictures differ there by at most
  // |H_u − log z| at 1 − u = 1e-6 in the logarithm's own u (its sub-step's, so for any n), about u(|log z|²/2 + 1): 2.9e-5
  // of the log plane for 0.01 ≤ |z| ≤ 1000 (0.004 px on an 800 px pane 2π tall). Every other glide's frames are drawn up
  // to SV_PLANE_TOL below the plane. The ops are read as svInvProgSig reads them (step b from the glide's skeleton, each
  // op's signature, and whether the ops are exact): the programs a frame draws with. SV_LAST_PART_U is a place before
  // every end form (1e-6/n at most) and after every other change of program in a glide (a sub-step's own, at a part's
  // end, or a phase's, at its middle), so it reads the program of the glide's last part
  const SV_PLANE_TOL = 1e-9, SV_LAST_PART_U = 1 - 1e-5;
  function svPlaneAt(P, x) {
    const j = Math.floor(x + SV_PLANE_TOL), u = x - j, b = P[j + 1];
    if (!b || isDeriv(b) || !(u > SV_LAST_PART_U)) return j;
    const sig = (t) => {
      try {
        const h = Inverse.homOps((invHomSkeleton(0, b) || built)[b - 1], t);
        return h.ok ? h.ops.map(Inverse.opSig).join() : '!';
      } catch (e) { return '!'; }
    };
    return sig(u) !== sig(SV_LAST_PART_U) ? j + 1 : j;
  }
  // the glides the jobs make ready, [{b, u}]: each part of the glide into the next plane and of the glide back (the glides
  // › and ‹ play), both glides' first places before either one's extra places (svGlideParts), then Play's later glides
  // in order to the last plane (each plane ahead's step glides into it), their first places before their extra places;
  // one place a program (svInvProgSig): a place whose frame draws with an earlier place's programs is no job of its own,
  // and the next place takes its slot; at most SV_INV_WARM_MAX, so a cap reached cuts Play's later glides before a
  // step's places, and a set's extra places before its first places; [] where there are no jobs (the Landscape, which
  // draws no frames between planes: a program linking there would redraw its pane after the pane settled; no inverse
  // programs; the test hook's warmInv: false)
  function svInvGlides() {
    const globe = SV.surf === 'sphere', out = [];
    if (svInvWarmOff || (!globe && !svFlatSurf(true)) || !paneL || !GLR.inverseState || nSteps() < 1) return out;
    const P = svPlanes(), j = svPlaneShown(P);
    for (const bs of [[P[j + 1], P[j]], P.slice(j + 2)]) {
      const first = [], extra = [];
      for (const b of bs) {
        if (!b || isDeriv(b)) continue;
        const p = svGlideParts(b);
        for (const u of p.first) first.push({ b, u });
        for (const u of p.extra) extra.push({ b, u });
      }
      out.push(...first, ...extra);
    }
    const jobs = [], seen = new Set();
    for (const g of out) {
      if (jobs.length >= SV_INV_WARM_MAX) break;
      const sig = svInvProgSig(g.b, g.u, globe);
      if (seen.has(sig)) continue;
      seen.add(sig);
      jobs.push(g);
    }
    return jobs;
  }
  // the inverse programs of step b's glide frame at u (on the globe or the plane), as a string two places share when their
  // frames draw with the same ones: GLChain.buildInverse's key is each step's ops' signatures (Inverse.opSig), step b's
  // read from the glide's skeleton as the frame reads it (invHomSkeleton: the chain's options, so a Repeat the chain plans
  // as one REPT op is one here too), the other steps' the same at every place of b's glide; the frame's ties (svGlideTie)
  // pick its B class. A place has a string of its own where its frame has no inverse paths (svInvFrame null: a plan the
  // inverse pass refuses, whose frame the carried meshes draw, svMeshWarm's job, and whose job makes none of the inverse
  // pass's programs), where its ops are not all exact, or where they include a NEWT op:
  // the frame builds those with an anchor and options of its own, and where the frame draws a generic zoom by a table of
  // local inverses (its REV op, from the frame's revOf) this call, which has no table, gives a NEWT op
  function svInvProgSig(b, u, globe) {
    let h = null;
    try { h = Inverse.homOps((invHomSkeleton(0, b) || built)[b - 1], u); } catch (e) { h = null; }
    if (!h || !h.ok || h.ops.some((o) => o.kind === 'NEWT') || !svInvFrame(b, u, globe)) return `${b}@${u}`;
    return `${b}|${h.ops.map(Inverse.opSig).join()}|${svGlideTie(b, u) ? 'tie' : ''}`;
  }
  // whether Play from the plane shown lands on the colour plane, the last, Inside regions on the flat plane: its frame at
  // rest keeps the colour inside the regions by their exact images through the whole chain (svMask: the chain's inverse
  // program at opacity 1, GLR.inverseRequest's), which svReady counts with the glides (SV_INV_MASK, its state)
  const SV_INV_MASK = { viewKind: 'flat', look: { alphaOwn: 1 } };
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, #3937) the program id each mask job of the scope shown asked for (GLR.invIdOf), oldest first
  const svMaskAsked = [];
  // TEST-HOOK
  function svInvMaskLand() {
    if (svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !paneL || !GLR.inverseRequest || nSteps() < 1 || !svMaskOn(SV.scope)) return false;
    const P = svPlanes(), j = svPlaneShown(P), last = P[P.length - 1];
    return P.length - 1 > j && svColoured(last) && !isDeriv(last);
  }
  // the plane Play lands on from the plane shown when it is past the colour plane, Inside regions on the flat plane, and its
  // frame at rest keeps its carried colour (svRestWarmPlanes') inside the regions of earlier planes, whose mask the chain's
  // inverse program at opacity 1 draws (svMaskDrawnAt, svMaskJobs' job); else null
  function svMaskPushLand() {
    if (!svMaskOn(SV.scope) || !GLR.inverseRequest) return null;
    const P = svPlanes(), d = P.length - 1 - svPlaneShown(P), k = P[P.length - 1];
    return d > 0 && svRestWarmPlanes([d]).length && svMaskDrawnAt(k) ? k : null;
  }
  // the planes Play lands on whose glides the jobs make ready (svInvGlides' planes ahead of the one shown), as offsets from
  // the plane shown, nearest first (G: those glides, svInvGlides')
  function svInvLandOffsets(G) {
    const P = svPlanes(), j = svPlaneShown(P);
    return [...new Set(G.map((g) => P.indexOf(g.b) - j).filter((d) => d > 0))];
  }
  // the planes the jobs draw at rest after the glides' (svPrestartInv): of the planes `near` the one shown (offsets; by
  // default those either side of it, the next one first), those that the carry core draws at rest on the flat plane (past
  // the colour plane, no d/dz step); [] off the Plane (the globe, the stack, the Landscape) and while the jobs are off (the
  // test hook's warmInv: false)
  function svRestWarmPlanes(near = [1, -1]) {
    if (svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !paneL || !GLR.inverseState || nSteps() < 1) return [];
    const P = svPlanes(), j = svPlaneShown(P);
    return near.map((d) => P[j + d]).filter((k) => k != null && !svColoured(k) && !isDeriv(k));
  }
  // the regions' mask's program for the planes a press lands on from the one shown, a job of the scope shown: [{mask}]
  // under Inside regions when a plane either side of the one shown has a visible region of an earlier plane, with no d/dz
  // step between, whose image the mask's pass draws there by the tiling's inverse program at opacity 1
  // (GLR.inverseRequest); else [], and [] where the jobs make no glide ready (G, svInvGlides'). When Play lands on the colour
  // plane (svInvMaskLand), or past it where the landing's frame keeps the colour inside the regions (svMaskPushLand), the
  // job is that landing's too: land, which svReady counts (the program, or the landing mask's warm that waits for it) and a
  // press behind the gate does not put off, on the last plane (b)
  function svMaskJobs(G) {
    if (!svMaskOn() || !GLR.inverseRequest || !G.length) return [];
    const P = svPlanes(), j = svPlaneShown(P), areas = visibleAreas();
    if (svInvMaskLand() || svMaskPushLand() != null) return [{ mask: true, land: true, b: P[P.length - 1] }];
    return svMaskDrawnAt(P[j + 1], areas) || svMaskDrawnAt(P[j - 1], areas) ? [{ mask: true }] : [];
  }
  // whether plane k's frame draws the regions of an earlier plane by the regions' mask's program (not across a d/dz step)
  const svMaskDrawnAt = (k, areas = visibleAreas()) => k != null && areas.some((x) => shapeStage(x) < k && !derivIn(shapeStage(x), k));
  // whether the glide M of a press from rest lands on a plane whose frame draws the regions' mask, Inside regions on the flat plane:
  // while that program links, its landing would wait for the rest of the link, so the press's wait counts it (svReady). G: the
  // steps the wait is for (a Play's, svPlayG, whose landing is the last of them, forward): the landing is the last of G, else M's end
  function svMaskLanding(M, G = null) {
    if (!M || svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !GLR.inverseRequest || !GLR.inverseWarmup || !svMaskOn()) return false;
    const P = svPlanes();
    return svMaskDrawnAt(P[G && G.length && M.to >= M.from ? P.indexOf(G[G.length - 1]) : Math.round(M.to)]);
  }
  // the scope not shown, and the jobs that link its programs at rest, as no pane's yet (GLR's offView): under Inside regions
  // the regions' mask's program (the tiling's inverse program at opacity 1, GLR.inverseRequest), then the plane shown's frame at rest (svRestWarmPlanes'
  // [0]), then each part of the first of the jobs' glides (G, svInvGlides': the glide on, or on the last plane the glide into it); none when
  // that scope colours the same shapes as the one shown (Inside regions with no regions to mask: the whole plane in both),
  // and none where links are slow (GLR.slowLinks: Direct3D's FXC links them on the CPU, so links at rest after every edit
  // would cost more than the scope's own variant saves; there a switch of scope links them)
  const svOtherScope = () => (SV.scope === 'in' ? 'all' : 'in');
  function svOtherScopeJobs(G) {
    const scope = svOtherScope(), same = (hom) => {
      const a = svCarryShapes(hom), o = svCarryShapes(hom, scope);
      return !!a && !!o && a.length === o.length && a.every((x, i) => x === o[i]);
    };
    if (svInvWarmOff || (GLR.slowLinks && GLR.slowLinks()) || (same(false) && same(true))) return [];
    const first = G.filter((g) => g.b === G[0].b);
    const mask = /** @type {any[]} */ (svMaskOn(scope) && GLR.inverseRequest ? [{ mask: true, scope }] : []);
    return mask.concat(svRestWarmPlanes([0]).map((k) => ({ b: k, u: null, asked: false, scope })), first.map((g) => ({ b: g.b, u: g.u, asked: false, scope })));
  }
  // The scope not shown's jobs wait until the page's first glide has landed (#4115): they run once ready has come, and a
  // frame's first draw of a program builds its pipeline, 0.5-0.8 s of the GPU process on lavapipe, behind which a press
  // made then waits before its first moving frame (input and frames alike). Held, they leave the queue at its idle step once
  // they are all it holds (svScopeLater, with the key they were queued under), and the queue ends as an empty one does, its
  // last tier (svFullWarm) as before. Each frame of the steps view looks (svScopeLook, from svInvRequeue): its first keeps
  // the plane the view is at (svScopeFrom), and the first frame at rest on another plane (a glide's landing) releases them
  // (svScopeLand), back at the queue's end, to run when the queue next reaches them, at rest and idle as every job. A queue
  // made again under another key drops them, and once released they are never held again.
  // svScopeWait false runs them at once (set by a test hook alone, __cmwSteps({ scopeWait: false }))
  let svScopeWait = true, svScopeFree = false, svScopeLater = { key: null, jobs: [] };
  let svScopeFrom = /** @type {{ at: number | null } | null} */ (null);
  function svScopeHeld(job) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (while the late tiers' test hold is on, svLateTest, the scope jobs stay queued, held at the front by svLateOk, so a
    // test finds the queue with only them left and lets them reach this step with the hold's end)
    if (svLateTest) return false;
    // TEST-HOOK
    return svScopeWait && !svScopeFree && !!job.scope;
  }
  function svScopeLook() {
    if (svScopeFree) return;
    if (!svScopeFrom) { svScopeFrom = { at: SV.at }; return; }
    if (SV.at != null && SV.at !== svScopeFrom.at && !svMoving()) svScopeLand();
  }
  function svScopeLand() {
    svScopeFree = true;
    const { key, jobs } = svScopeLater;
    svScopeLater = { key: null, jobs: [] };
    if (!jobs.length || key !== svInvWarmKey) return;
    const idle = !svInvJobs.length && !svInvFlushing;
    svInvJobs.push(...jobs);
    if (idle) svInvWarmNext();
  }
  // the warm-up's jobs queued again (svPrestartInv) at rest on a plane when they were made ready under another key and
  // either the queue was made while the thread was parked between two planes, or Inside regions (a table that lands or
  // is taken in, a view that leaves or enters a table's cover). Each frame looks (glideRevRest), and so does the
  // warm-up's idle step when it drops the jobs of a key that is no longer svInvKey's, with no frame drawn. Another key
  // reached otherwise (a plane or colour plane set, a style) is queued by its own prestart, or by svReady
  function svInvRequeue() {
    svScopeLook();
    if (svMoving() || svInvJobs.length || svInvFlushing || svInvWarmKey === null || svInvWarmKey === svInvKey()) return;
    if (!svInvQueuedParked && SV.scope !== 'in') return;
    svPrestartInv();
  }
  // A series-reversion table that landed for a step whose REV programs no table has linked (revLanded): the jobs that plan
  // with it, those of the glide REV draws (glideRevServes: Inside regions, plane z into plane 1: its places, their layer
  // jobs, its seed job; and its places of the scope not shown, whose jobs plan while Inside regions is shown), queued
  // again under the key that names it, the scope shown's at the queue's front and the other's at its end, as
  // svPrestartInv orders them; the other jobs kept as they were, their progress with them, and svInvQueuedAt too, as a
  // table is no input (the idle wait runs from the last input and the queue's own start). k0: svInvKey before the table;
  // a queue of another key, or one made while REV draws no glide (Everywhere shown: a table asked for under Inside
  // regions that lands after a switch of scope), is made again whole (svPrestartInv)
  function svInvRevRequeue(k0) {
    if (svInvWarmKey !== k0 || !glideRevServes(0, 1)) { svPrestartInv(); return; }
    const P = svPlanes(), rev = (j) => j.b === P[1] && (j.seed || j.u != null), all = svInvGlides();
    const glides = all.filter((g) => g.b === P[1]), other = svOtherScopeJobs(all).filter(rev);
    svInvJobs = glides.map((g) => ({ b: g.b, u: g.u, asked: false })).concat(svInvJobs.filter((j) => !rev(j)), other);
    svInvWarmKey = svInvKey();
    svInvGen++;
    svInvStates = null;
    svInvWarmNext();
  }
  function svPrestartInv() {
    // (the page's first queue follows no change of what svInvKey names: no example, edit or plane's first frame to go
    // first, so its jobs wait for the rest's own work and the last input alone)
    svInvQueuedAt = svInvWarmKey === null ? 0 : performance.now();
    svInvWarmKey = svInvKey();
    svInvQueuedParked = svParked();
    svInvGen++;
    // (the planes Play lands on are svReady's too, land: a press behind the gate waits for them; the plane before the one
    // shown is not)
    const glides = svInvGlides(), land = svInvLandOffsets(glides), landed = new Set(svRestWarmPlanes(land));
    svScopeLater = { key: null, jobs: [] };
    svInvJobs = /** @type {any[]} */ (glides.map((g) => ({ b: g.b, u: g.u, asked: false }))).concat(svMaskJobs(glides), svRestWarmPlanes([...new Set([1, ...land, -1])]).map((k) => ({ b: k, u: null, asked: false, land: landed.has(k) })), svOtherScopeJobs(glides));
    // (svReady's list built again against these jobs: a plane they land on whose paths are not ready yet is late)
    svInvStates = null;
    // (where links are slow, the half-resolution upsample links with the glides' programs, as no pane's yet: the glide's
    // half-resolution colour layer would link it in its first frame, GLR.layerDraw)
    if (GLR.slowLinks && GLR.slowLinks() && GLR.prestart && glides.length) GLR.prestart(['invUp'], true);
    // (the bands' staged programs of every glide place, svBandStates, asked for at once as no pane's: their links run while
    // the jobs ahead of their glide's go on, and that glide's own ask finds them begun)
    if (glides.length && SV.surf !== 'sphere' && GLR.inverseWarmup) GLR.inverseWarmup(glides.flatMap((g) => svBandStates(g.b, g.u)).map((x) => Object.assign({}, x, { offView: true })), { start: true });
    svInvWarmNext();
  }
  // the places in step b's glide whose homotopy has ops of their own kinds (Inverse.homOps), {first, extra}: for a
  // recognised formula (or a Repeat), first one place a sub-step, its middle, or, for a sub-step in two phases (its ops'
  // kinds at its 0.25 and 0.75 differ: z^a with Re a < 0, its power path, then its Möbius path; a nested formula of two
  // parts, its first and second), its first phase's middle; extra, its second phase's middle, and the end of a logarithm
  // before the last sub-step (its end form is its own op, which homOps draws there and in the sub-step's own 1e-6 before
  // it, 1e-6/n of the glide, a program none of its frames has). Else first the first half and the second (z^-n's two
  // phases), and no extra place. svInvGlides puts the extra places after every glide's first places. Kept per built step
  // (svGlidePartsOf), whose places they are alone: the prestart and svReady's list ask for them on every arrival, where
  // homOps would decompose a formula's sub-steps again
  const svGlidePartsOf = new WeakMap();
  function svGlideParts(b) {
    const st = built[b - 1];
    if (st && svGlidePartsOf.has(st)) return svGlidePartsOf.get(st);
    const p = svGlidePartsNew(st);
    if (st) svGlidePartsOf.set(st, p);
    return p;
  }
  function svGlidePartsNew(st) {
    const r = st && st.rec, n = r ? r.built.length : 0;
    if (n <= 1) return { first: [0.25, 0.75], extra: [] };
    const kinds = (s, t) => {
      const h = Inverse.homOps(s, t);
      return h.ok ? h.ops.map((o) => o.kind).join() : '';
    };
    const first = [], extra = [];
    r.built.forEach((s, i) => {
      const two = kinds(s, 0.25) !== kinds(s, 0.75);
      first.push((i + (two ? 0.25 : 0.5)) / n);
      if (two) extra.push((i + 0.75) / n);
      if (i < n - 1 && s.def.id === 'log') extra.push((i + 1) / n);
    });
    return { first, extra };
  }
  // the inverse programs the frame of step b's glide at u draws its carried colour with, on the globe or the plane: {h (its
  // paths, svInvPaths), sts (GLR.inverseState's arguments, one a path)}, or null when the frame has no inverse pass.
  // scope: the scope it is drawn in, the one shown by default; another one's programs are started as no pane's yet
  // (GLR's offView: the Play gate's count leaves them out). On the plane, in the scope shown, sts ends with the states of
  // the frame's bands (svBandStates, also given alone as bands), which the glide job asks for with the colour's and
  // svInvList counts with them
  function svInvFrame(b, u, globe, scope) {
    const h = svInvPaths(b, u, globe ? 'globe' : 'flat', { r: null }, null, false, scope);
    if (!h) return null;
    const carry = svCarryStyle(svT()), offView = !!scope && scope !== SV.scope;
    const sts = h.paths.map((p, i) => Object.assign(globe ? Object.assign({ viewKind: 'globe' }, svInvArg(paneL, p, h.list[i], carry), svGlideTie(b, u)) : svInvStateArg(h, i, b, u), { offView }));
    const bands = globe || scope ? [] : svBandStates(b, u);
    return { h, sts: sts.concat(bands), bands };
  }
  // The staged programs of the bands that svStagedLayer draws over the colour in the frame of step b's glide at u: one for
  // each region of a later plane pulled back there (svStagedOf's own < 1), with that frame's look (svInvStateArg, as a
  // hold asks for them, svHoldPathWaits). Their links are ready's (#3751): asked for when the warm-up queues its jobs
  // (svPrestartInv), they run while the jobs ahead go on; a press at ready finds them linked, and the layer job's draw of
  // the bands (svLayerJob) stays idle work after it. -> GLR.inverseState's arguments
  function svBandStates(b, u) {
    const q = svStagedOf(false, svBetween(svPlanes().indexOf(b) - 1 + u));
    if (!q) return [];
    return q.paths.flatMap((p, i) => (q.own(q.list[i]) < 1 ? [svInvStateArg(q, i, q.g.b, q.g.u, q.g.a)] : []));
  }
  // the inverse paths of plane b's carried colour at rest as svCarryExact draws it, and their programs' states (sts,
  // GLR.inverseState's arguments, with the rest's look: the slider's opacity, which picks the B class): {h, sts}; h null
  // (the carried meshes draw it) when it has no inverse paths, or its plan has a NEWT op for the scope not shown (scope
  // set: its roots pass is the landing's, which costs 85 ms at the pane's size on a quiet page). nt: a path's plan has a
  // NEWT op, whose roots pass runs at rest at t = 1 (svCarryExact's). scope: as svInvFrame's
  function svRestWarmFrame(b, scope) {
    const h = svInvPaths(b, null, 'flat', { r: null }, null, false, scope);
    const nt = !!h && h.paths.some((p) => p.plan.ops.some((o) => o.kind === 'NEWT'));
    if (!h || (nt && scope)) return { h: null, sts: [] };
    const carry = svCarryStyle(svT()), offView = !!scope && scope !== SV.scope;
    return { h, nt, sts: h.paths.map((p, i) => Object.assign({ viewKind: 'flat', offView }, svInvArg(paneL, p, h.list[i], carry))) };
  }
  // plane b's frame at rest drawn into a frame no pane shows (into: { open }), as svRenderMoving's colour layer draws
  // it on the flat plane: the carried colour by the inverse pass (f: svRestWarmFrame's) or else by the carried meshes,
  // and the outlines over it. The meshes draw nothing where the scratch entries their frame makes would put the map
  // cache over its budget (GLR.carryOver: the sweep would free them a second later, as svMeshWarm's). The left pane's
  // count of pre-mapped draws (svCarryPre) is the screen frame's and stays as it was. A NEWT plan's frame (f.nt) is
  // drawn as svCarryExact draws it, its roots pass at t = 1 on the pane's own size: that pass's first draw at the
  // landing's size is what a landing would otherwise make (400 ms on lavapipe at 848 x 620), which a pass on svWarmPane's
  // 16 px of targets of its own does not make; it leaves the roots the landing seeds from, those of the same frame.
  // inverseOnly: the inverse pass alone (the scope not shown: its meshes and outlines are the scope shown's) -> whether
  // the colour was drawn
  // (a test slot: svWarmOutlinesOff leaves the outlines out of the warm-ups' frames, svRestWarmDraw's,
  // svMaskedRestDraw's and svInvWarmNext's; set by a test hook alone, __cmwSteps({ warmOutlines: false }), and false in
  // the app)
  let svWarmOutlinesOff = false;
  function svRestWarmDraw(b, f, into, inverseOnly) {
    // (the plane Play lands on past the colour plane, Inside regions: drawn as the landing's frame draws it, by the
    // landing mask's warm, svWarmMaskDraw, once)
    const mk = !inverseOnly && !svWarmMaskOff && svMaskPushLand() === b ? svWarmMaskKey() : '';
    if (mk) return svWarmMaskFlushing !== mk && svWarmMaskSig !== mk && !!svWarmMaskDraw(mk, f);
    const T = svT(), map = svBetween(svPlanes().indexOf(b)).map, pre = svCarryPre;
    let drawn = false;
    try {
      drawn = !!f.h && svDrawInverse(paneL, f.h.list, f.h.paths, T, into, f.nt ? 1 : null, null, null, b) === 'drawn';
      if (inverseOnly) return drawn;
      if (!drawn && !(GLR.carryOver && GLR.carryOver())) drawn = svCarryRegions(paneL, map, T, b, into, null);
      if (drawn && !SV.bare && !svWarmOutlinesOff) svOutlines(paneL, map, into, false);
    } catch (e) {
      // (the landing's own frame draws it, and makes what this one did not)
      drawn = false;
    } finally { svCarryPre = pre; }
    return drawn;
  }
  // The steps view's prestart (svPrestart) of the programs keyed by the map that a first glide would link synchronously,
  // in map modes 0 and 1; the colour plot and the pull-backs, drawn in mode 0 only, GLR plans in mode 0 alone. Where links
  // are slow (GLR.slowLinks: Direct3D's FXC links on the CPU, #3926), two of them only where this scene's frames draw
  // them, and the prestart that runs again after an edit of the shapes, of the scope or of the chain asks for them then:
  // - the region fills' map-cache places in mode 0 (tfRegion), which the regions' mask draws (svMask, svLandMask: Inside
  //   regions, with a region shown) and the Cauchy style's carried colour at rest (its regionKCNZ in mode 0, asked for with
  //   it). Everywhere in another style, or with curves alone (the Mountain King), no frame of the views draws them, and a
  //   frame at rest the carried meshes draw in mode 0 links them with their colour (regionKCN in mode 0, which no prestart
  //   asks for): no glide waits on them. Mode 1, which the carried meshes' glide draws, is asked for on every path;
  // - the grid (GL's start-up leaves it out there, PRESTART_2D_SLOW), which the steps view draws only on a plane that
  //   is not coloured (svColoured): asked for when the chain has such a plane, so a glide to it does not link it.
  function svPrestartMaps() {
    if (!GLR.prestartNames) return;
    const slow = !!(GLR.slowLinks && GLR.slowLinks()), fills = !slow || S.dc === 'cauchy' || (svMaskOn(SV.scope) && visibleAreas().length > 0);
    GLR.prestartNames(['region0', 'regionC', 'regionP', 'line0', 'lineC', 'tfRegion', 'tfLine', 'color', 'pre'].filter((n) => fills || n !== 'tfRegion'), [0, 1]);
    if (!fills) GLR.prestartNames(['tfRegion'], [1]);
    if (slow && GLR.prestart && svPlanes().some((k) => !svColoured(k))) GLR.prestart(['grid']);
  }
  // The frame of step b's glide at u that the inverse pass does not draw (svInvFrame null) is drawn by the carried meshes
  // (svRenderMoving's svCarryRegions). svMeshWarm(b, u) asks for the programs that frame draws them with, as
  // svCarryRegions picks them (GLR.carryProgsState, nothing drawn; asking starts those not started): below full opacity
  // the layers' (carryLayers and the variants that write the sheet key, which a frame whose sheets can tie at its start
  // draws with too, svCarryTies: the glide's tie at u first), and the colour style's Cauchy variants. 'pending' while one
  // links; once all have linked, the frame is drawn into a frame no pane shows, so the first draw with each, whose GPU
  // work a link alone does not do (a driver's pipeline for the draw), is made at rest: once for the frame's key
  // (svMeshDrawn, not kept when the draw waited on a program, frameStatus().pending), and again only when one of its
  // programs is another (linked again) -> 'drawn'. Else 'none', as where the meshes draw nothing (no shape to carry, a
  // d/dz step), and with nothing drawn where the scratch entries the frame makes would put the map cache over its
  // budget (GLR.carryOver): the sweep would free them a second after the draw, so the glide's first frame makes them.
  // The left pane's count of pre-mapped draws and its last carried frame's plane stay the screen frame's
  // (svMeshDrawn: the key of each frame svMeshWarm drew, the chain, the scope, the colour style, the colour plane, b and
  // u, -> the programs it drew with; at most SV_MESH_DRAWN_MAX, the oldest dropped)
  const svMeshDrawn = new Map(), SV_MESH_DRAWN_MAX = 64;
  function svMeshWarm(b, u) {
    const list = svCarryShapes() || [];
    if (isDeriv(b) || !list.length || !GLR.carryProgsState || !GLR.drawRegion) return 'none';
    const map = svBetween(svPlanes().indexOf(b) - 1 + u, null).map, T = svT(), got = [];
    // (the ties under plane b's key: the glide's key at u has its window, the one svCarryTies reads)
    const layers = svOpacity() < 0.999 && !!GLR.carryLayers, ties = !layers && GLR.carryResolve && !svCarrySrc(map, T, list) ? svCarryTies(map, b, svSheetKey(b)) : 0;
    const state = GLR.carryProgsState(map, { peel: layers || !!ties, layers, carry: svCarryStyle(T), got });
    if (state !== 'ready') return state === 'pending' ? 'pending' : 'none';
    const key = `${chainSig[nSteps()]}|${SV.scope}|${T}|${S.dc}|${b}|${u}`, was = svMeshDrawn.get(key);
    if (was && was.length === got.length && was.every((p, i) => p === got[i])) return 'none';
    if (GLR.carryOver && GLR.carryOver()) return 'none';
    const pre = svCarryPre, read = svCarryRead;
    let drawn = false;
    GLR.begin(paneL.pw, paneL.ph);
    try { drawn = svCarryRegions(paneL, map, T, b, { open: true }, null); } catch (e) { drawn = false; } finally { svCarryPre = pre; svCarryRead = read; }
    if (!drawn) return 'none';
    if (GLR.frameStatus().pending) return 'drawn';
    svMeshDrawn.delete(key);
    svMeshDrawn.set(key, got);
    if (svMeshDrawn.size > SV_MESH_DRAWN_MAX) svMeshDrawn.delete(svMeshDrawn.keys().next().value);
    return 'drawn';
  }
  // Those of the jobs' glides (svInvGlides), the states svReady's inverse part counts: built once for what svInvListKey
  // names (svPrestartSoon drops them after an edit). Besides what svInvKey names, a state's program depends on the
  // opacity and the sheets (its B class, svCarryAlpha) and on the shapes (which, their kinds, formulas and stages, and
  // whether they show): a list kept past a change of those would count programs no job asks for, and ready would never
  // read true. A plane Play lands on whose frame has no states yet while its job is still queued (svInvLate: its paths
  // not ready when the list was built, which its job will read again) keeps the list from being kept, and counts as one
  // unit not done (svInvCount). With G, the glides through G and the planes they land on, and the regions' mask, which
  // every glide's frames draw on the way to the colour plane
  // (svInvSteps: the steps of the jobs' glides the list was built for, whose seed checks svInvCount counts; svInvBands:
  // the band states of each of those glide places that has any, [{b, u, sts}], which svBandJob looks at)
  let svInvStates = null, svInvStatesKey = null, svInvLate = [], svInvSteps = [], svInvBands = [];
  const svInvListKey = () => `${svInvKey()}|${glideSeedGen()}|${svOpacity()}|${S.sheets ? 1 : 0}|${S.shapes.map((x) => `${x.id}:${x.kind}:${x.expr || ''}:${x.visible === false ? 0 : 1}:${shapeStage(x)}`).join(',')}`;
  function svInvList(G = null) {
    const key = svInvListKey();
    if (!svInvStates || svInvStatesKey !== key) {
      const globe = SV.surf === 'sphere', all = [], P = svPlanes(), G = svInvGlides();
      svInvSteps = [...new Set(G.map((g) => g.b))];
      svInvBands = [];
      for (const g of G) {
        const f = svInvFrame(g.b, g.u, globe);
        if (f) for (const st of f.sts) all.push({ b: g.b, st });
        if (f && f.bands.length) svInvBands.push({ b: g.b, u: g.u, sts: f.bands });
      }
      const late = [], queued = (k) => svInvJobs.some((j) => j.land && j.u == null && !j.scope && !j.mask && j.b === k);
      for (const k of svRestWarmPlanes(svInvLandOffsets(G))) {
        const sts = svRestWarmFrame(k).sts;
        if (!sts.length && queued(k)) late.push(k);
        for (const st of sts) all.push({ b: k, st });
      }
      if (svInvMaskLand()) all.push({ b: P[P.length - 1], st: SV_INV_MASK });
      svInvStatesKey = late.length ? null : key;
      svInvStates = all;
      svInvLate = late;
    }
    return (G ? svInvStates.filter((x) => G.includes(x.b) || x.st === SV_INV_MASK) : svInvStates).map((x) => x.st);
  }
  // svReady's inverse part for the glides through steps G: the programs svInvList counts, and one unit not done for
  // each plane they land on that is still late (svInvLate) and for each of their steps whose seed check is not done
  // (glideSeedLeft), which a seed job steps when no job would (svSeedJob, peek or not: a read of ready after a change of
  // the window, which the check is keyed by and svInvKey is not, would otherwise wait for a job none queues); and, peek
  // or not, a glide job again for each place whose bands' programs have not linked and that no job asks for (svBandJob)
  // M: the glide a press from rest starts: when it lands on a plane that draws the regions' mask (svMaskLanding), and that
  // program is linking though the list no longer names it, one more unit not done, so the glide waits for the link its landing
  // would otherwise wait for. mask: 1 while the regions' mask's program links and the list or the landing counts it: one unit
  // with nothing counted inside it, which the Play gate's ring shows as unknown (svGateFill) once it is all that is left
  // half: 1 while a program the jobs drew asked for its half-resolution pipelines (GLR.wantHalfSince) and they are not
  // built (GLR.inverseHalfCold): one unit with nothing counted inside it, built by the queue's half job (svHalfJob), which
  // this queues once the rest of the part is done (no job's program still links), unless peek (svReady's), at rest (a glide
  // that started before they were built draws full resolution, and they are built once it ends)
  // (whether glide (b, u)'s layer units count for the glides through G: for every glide without G, else until its layer
  // job has been done once, svLayerDone; and whether job j is one svInvCount counts a layer unit for: a layer job, or a
  // glide job of the scope shown, which queues one when it is done)
  const svLayerCold = (G, b, u) => !G || !svLayerDone.has(svLayerDoneKey(b, u));
  const svLayerOf = (j, G) => (j.layer || (j.u != null && !j.scope && !j.mask && !j.seed && !j.half))
    && (!G || G.includes(j.b)) && svLayerCold(G, j.b, j.u);
  // draw: 1 once the listed programs have all linked and one of them has never been drawn (GLR.inverseCold: its first
  // draw, which builds its pipeline, not made), so a press at ready never meets a program's first draw in its first frame:
  // one unit with nothing counted inside it, which the jobs' draws make (svInvWarmNext), with no wait for the GPU; a
  // program not drawn, with no job left to draw it, is queued again as one not linked is (svReady). The globe's glide
  // states are left out: no job draws them (the glide's frame does); so is the regions' mask's (SV_INV_MASK): its first
  // draw is the panes' cold-program warm-up's, which its job asks for (scheduleWarm); so are the bands' (svInvBands): their
  // first draw is the layer job's (svLayerJob), idle work after the press that the gate puts off (svInvPutOff), so a press
  // waiting on them would wait for ever (#3751: ready waits for their links alone). The layers' upsample program
  // (GLR.upsampleCold), which a glide's arrival fade first draws (svPlotsUnderFaded's layer mix), counts with them: the
  // jobs' draws make it too, a glide's job whose frame the carried meshes draw included, and the queue's end when none did;
  // not with __cmwSteps' invUpWarm: false (svWarmUpOff), which keeps it cold, so the gate never waits on it. No draw unit
  // while mask is 1: the landing plane's rest job draws only once the mask's job is done (svMaskRestWaits), and the queue
  // ends after it, so until the mask has linked the draw waits on that link alone and the ring reads it as unknown
  function svInvCount(G, M = null, peek = false) {
    const list = svInvList(G), inv = GLR.inverseWarmup(list), late = svInvLate.filter((k) => !G || G.includes(k)).length;
    // (no seed unit while the warm-up is off, the test hook's svInvWarmOff: svInvGlides names no glide then, so
    // svInvSteps is empty; a glide pressed before its check is done is the carried meshes' to its end, glideMeshWhy)
    const steps = svInvSteps.filter((b) => !G || G.includes(b)), seed = glideSeedLeft(steps);
    const listed = list.includes(SV_INV_MASK), landing = !!M && !listed && svMaskLanding(M, G);
    const mask = (listed || landing) && GLR.inverseWarmup([SV_INV_MASK]).pending > 0 ? 1 : 0;
    const half = GLR.inverseHalfCold && GLR.inverseHalfCold() > 0 ? 1 : 0;
    if (seed) svSeedJob(steps);
    svBandJob(G);
    if (half && !peek && inv.done === inv.total && !late && !seed && !mask) svHalfJob();
    // (the layer jobs of the glides through G, one unit each, at rest on the plane: those queued, and the one each
    // glide job of the scope shown still queued queues when it is done (svLayerJob), so ready does not read true while
    // it draws, and one more while a queue asked for has not started (svPrestartTimer: on arriving at a plane, its
    // glides' jobs come then); their bands' programs and first draws, and the half-size pipelines they find cold, are
    // work a press from here meets in its first glide, so the gauge and the Play gate's question (svGateNeeded, G its
    // glides' steps) both count them, and the gate does not put them off, svInvPutOff. The gate counts a glide's only
    // until its layer job has been done once (svLayerDone): a window seen after that queues them again (svInvKey names
    // the window), but they build nothing then, and a press would wait for their seed check and draws alone. And one
    // more while the last job's draws are still on the GPU (svInvFlushing), which the first glide frame's copy would
    // wait for: while a press waits behind the gate, whatever the job; else while they are a layer job's
    // (svLayerFlushing), whose draws build the pipelines its unit stood for, so ready does not read true while the GPU
    // still builds them)
    const due = svPrestartTimer && svInvSteps.length > 0
      && (!G || svInvGlides().some((g) => G.includes(g.b) && svLayerCold(G, g.b, g.u))) ? 1 : 0;
    const flush = svInvFlushing && (SV.gate || svLayerFlushing) ? 1 : 0;
    const layer = SV.surf === 'sphere' ? 0 : svInvJobs.filter((j) => svLayerOf(j, G)).length + due + flush;
    const bands = new Set(svInvBands.flatMap((x) => x.sts));
    const flat = list.filter((st) => st.viewKind !== 'globe' && st !== SV_INV_MASK && !bands.has(st));
    const draw = inv.done === inv.total && !mask && GLR.inverseCold && (GLR.inverseCold(flat) > 0 || (flat.length > 0 && !svWarmUpOff && GLR.upsampleCold())) ? 1 : 0;
    if (!(late || seed || mask || half || layer || draw)) return inv;
    return { done: inv.done, total: inv.total + late + seed + (landing ? mask : 0) + half + layer + draw, mask, half,
      layer, draw };
  }
  // A glide's hold (svHolds): whether it may begin its programs' links now. Where they compile in the background
  // (KHR_parallel_shader_compile), at once; else a link blocks the page until it returns, so a play's hold begins them
  // only once its waiting cue has been on the screen for a frame (svHoldWaitTick's presented)
  const svHoldStart = () => !!GLR.parallelCompile || !SV.play || !!(SV.hold && SV.hold.presented);
  // whether the inverse program of state st (svInvStateArg's) is one a hold waits for: linking, or not begun
  const svHoldWaits = (st) => { const s = GLR.inverseState(st); return s === 'pending' || (s === 'none' && GLR.inverseWarmup([st]).done === 0); };
  // how many of q's paths (a hold's staged paths, or none) a hold on glide g waits for; a: the plane the glide leaves
  const svHoldPathWaits = (q, g, a) => (q
    ? q.paths.filter((p, i) => svHoldWaits(svInvStateArg(q, i, g.b, g.u, a, svHoldStart()))).length : 0);
  // how many of the programs of the plane a play's step glide g lands on (b: a play goes forward) its hold waits for,
  // when the carry core draws that plane at rest (svRestWarmPlanes, svRestWarmFrame's states, as svInvList counts its
  // landing), so the glide lands with them linked rather than holding a hair short of the plane
  let svHoldLandMemo = null;
  function svHoldLand(g) {
    if (g.all || !SV.play || SV.play.slide) return 0;
    const key = `${svInvKey()}|${g.b}`, start = svHoldStart(), P = svPlanes();
    if (!svHoldLandMemo || svHoldLandMemo.key !== key) svHoldLandMemo = { key, sts: svRestWarmPlanes([P.indexOf(g.b) - svPlaneShown(P)]).length ? svRestWarmFrame(g.b).sts : [] };
    return svHoldLandMemo.sts.filter((st) => svHoldWaits(Object.assign({}, st, { start }))).length;
  }
  // the next job of svPrestartInv's in an idle moment: its programs asked for, or, once they are ready, its frame drawn.
  // The jobs wait for the rest of svReady (svReady's rest: all but their own part, which waits for them), and while a
  // glide waits for svReady (SV.gate) the glides' jobs of the scope shown take no idle wait: that press asked for the glide
  // they prepare (the others wait for it). Where links are slow they wait while a formula is being typed, until the edit
  // is committed (typingHold). A job whose programs still link is looked at again every SV_INV_WARM_AGAIN_MS for as long
  // as they take
  const SV_INV_WARM_AGAIN_MS = 250;
  // The layers' upsample program drawn once off the globe (GLR.warmUpsample), for svInvCount's draw unit: while it still
  // links, which draws nothing, looked at again every SV_INV_WARM_AGAIN_MS, one timer at a time; none with __cmwSteps'
  // invUpWarm: false (svWarmUpOff), a page with no warm of the upsample, whose cost then lands in the glide
  let svUpWarmT = 0;
  function svUpWarm() {
    if (svWarmUpOff) return;
    if (svUpWarmT || SV.surf === 'sphere' || !GLR.upsampleCold || !GLR.upsampleCold() || GLR.warmUpsample()) return;
    svUpWarmT = setTimeout(() => { svUpWarmT = 0; svUpWarm(); }, SV_INV_WARM_AGAIN_MS);
  }
  // (the test hooks hold the first draws of the inverse programs: holdJobs names 'draw', svJobsHold: the jobs end with no
  // frame drawn, and the panes' warm-up of cold programs, scheduleWarm, waits)
  const svDrawHeld = () => Array.isArray(svJobsHold) && svJobsHold.includes('draw');
  // The idle work's late tiers (#4042): the jobs of the scope not shown (svOtherScopeJobs), then the full twins (svFullWarm),
  // then the lazy variants (svWarmLazy), in that order, one link in flight at a time. None is part of svReady, and a link
  // that has started cannot be called back, so each starts a link (and a job of the scope not shown draws its frame) only
  // when the page is ready, no press waits behind the gate, no glide, Play or drag runs (svGliding: SV.anim, SV.play, the
  // thread moving, a drag; a thread parked between planes is at rest), no input comes (interacting), no hand-over fade
  // runs and nothing is typed (typingHold), and SV_WARM_IDLE_MS have passed since the later of the page's first ready
  // (svFirstReadyAt, which svReady stamps once, from a reading for every glide) and the last input; a press inside that
  // window plays with none of their links ahead of it in the GPU's queue
  let svFirstReadyAt = 0;
  const svReadyMark = (ready, G) => { if (ready && !G && !svFirstReadyAt) svFirstReadyAt = performance.now(); return ready; };
  // (the idle window's wait: ms left until SV_WARM_IDLE_MS after the later of t and the last input, lastInputT; 0 or less once
  // it has passed. svWarmWhenIdle, svInvWarmNext and the late tiers, svLateWait, wait with it)
  const svIdleWait = (t) => Math.max(t, lastInputT) + SV_WARM_IDLE_MS - performance.now();
  const svLateWait = () => (svFirstReadyAt ? svIdleWait(svFirstReadyAt) : SV_WARM_IDLE_MS);
  // TEST-HOOK (dropped from the published page by build.py)
  // (__cmwSteps({ lateHold }): the late tiers held while set, as by any hold below, and the scope not shown's jobs kept in
  // the queue (svScopeHeld), so a test finds the queue with only their jobs left however late the jobs ahead of them end;
  // test/steps_late_tiers_cmd.js)
  let svLateTest = false;
  // TEST-HOOK
  // (the late tiers' holds, as above; svLateOk waits for none of them to be on)
  function svLateHeld() {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svLateTest) return true;
    // TEST-HOOK
    return !!SV.gate || interacting() || svGliding() || svHandFading() || typingHold() > 0;
  }
  const svLateOk = () => !!svFirstReadyAt && svLateWait() <= 0 && !svLateHeld() && svReady(null, true).ready;
  // (a job of the scope not shown starts the programs of its states sts one at a time: true while one of them links or is
  // still to start, which this call starts)
  const svLateStart = (sts) => {
    const w = sts.map((x) => GLR.inverseWarmup([x]));
    if (w.some((x) => x.pending)) return true;
    const i = w.findIndex((x) => x.done < x.total);
    if (i >= 0) GLR.inverseWarmup([sts[i]], { start: true });
    return i >= 0;
  };
  // a layer job for a glide job's place (svInvWarmNext's job.layer), queued after the glides' jobs, ahead of those a press
  // waiting behind the gate puts off
  // the glides whose layer job has been done on this page, by chain, surface, scope, T, colour, step and place
  // (svLayerDoneKey: not the window, which changes no program or pipeline the job builds)
  const svLayerDone = new Set();
  // (a layer job's draws on the GPU: svInvFlushing set by a layer job, which svInvCount counts as a layer unit)
  let svLayerFlushing = false;
  const svLayerDoneKey = (b, u) => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${b}|${u}`;
  function svLayerJob(job) {
    const i = svInvJobs.findIndex((j) => (j.u == null && !j.seed) || j.scope || j.layer);
    svInvJobs.splice(i < 0 ? svInvJobs.length : i, 0, { layer: true, b: job.b, u: job.u });
  }
  // the other sheets' copies a glide frame from plane a to b draws (svCopySheets, svGlideSheets): none for a frame at
  // rest (still), a map not drawn as colour, a derivative step, a plane b not coloured, Inside regions or
  // SV.glideSheets 1
  const svSatSheets = (still, map, a, b) => svCopySheets(!still && map.mode === 1 && !isDeriv(b) && svColoured(b)
    && !svMaskOn() && SV.glideSheets !== 1, a, b);
  // whether glide (b, u) with those copies (sheets) draws its frame front to back (svRenderMoving's colour(),
  // svSatWarm): copies to draw, SV.glideSat not 0 (painter's order), an exact glide and no repeat's plan (REPT, whose
  // pass writes marks)
  const svSatPath = (sheets, b, u) => sheets.length > 0 && SV.glideSat !== 0 && svExactGlide(b, u, null)
    && !svHomPaths(b, u, null).h.paths.some((p) => p.plan.ops.some((o) => o.kind === 'REPT'));
  // The front-to-back states of glide (b, u)'s frame, drawn by a layer job (svInvWarmNext's job.layer) the first time
  // it is done for its place (svLayerDone), into a frame no pane shows (svWarmPane's): where svRenderMoving's colour()
  // draws that frame front to back (svSatPath), its plots into two layers (svPlotsInto: plane b's picture drawn back
  // into the plots' layer, unblended, and plane a's no-value colour blended over it), the carried colour blended by
  // SRC_ALPHA_SATURATE (frame.sat) into the frame, and the plots' layer drawn under it (layerDraw's under), with plane
  // a's no-value colour faded as the frame fades it (svFadeMix, svNoValueA), so the state the fade mix chooses is drawn
  // too. Each is a pipeline state of a program the jobs have drawn in other states, which the press's first glide frame
  // would build otherwise; the gate counts the layer job (svInvCount's layer unit), so a press waits for them. Plane
  // b's own plot into its layer is left out: the rest frame draws it in that state. A throw draws nothing more: the
  // glide frame builds the rest then
  const SV_SAT_A = 'svSatWarmA', SV_SAT_B = 'svSatWarmB';
  function svSatWarm(job) {
    if (SV.surf !== 'plane') return;
    const { a, b, u, map } = svBetween(svPlanes().indexOf(job.b) - 1 + job.u);
    if (u <= SV_REST_U || b === a || !svSatPath(svSatSheets(false, map, a, b), b, u)) return;
    const pane = svWarmPane(), frame = { open: true, offView: false, sat: false };
    GLR.begin(pane.pw, pane.ph);
    const plot = (k, al, noValue) => {
      if (k !== a || !noValue || !svColoured(a)) return;
      const st = { alpha: al, noValue, under: undefined, standIn: null, rim: 0 };
      GLR.drawColorPlot(svPlotSt(pane, svColourMap(a), st));
    };
    try {
      if (!svPlotsInto(plot, a, b, SV_SAT_A, SV_SAT_B)) return;
      frame.sat = true;
      const drew = svCarryExactHom(pane, b, u, svT(), frame, { r: null }, null);
      frame.sat = false;
      if (drew) GLR.layerDraw(SV_SAT_A, true, 1, svFadeMix(svNoValueA(u), SV_SAT_B));
    } catch (e) {
      // (nothing more drawn)
    } finally {
      GLR.layerDrop(SV_SAT_A);
      GLR.layerDrop(SV_SAT_B);
    }
  }
  // the half job: the half-resolution pipelines the programs asked for (svInvCount's half, a layer job's bands;
  // GLR.warmInverse(true)), built in the queue's turn once no program svReady counts still links, after the jobs of svReady's
  // own programs and ahead of the rest (the scope not shown's, the layer jobs, the frames at rest no glide lands on); queued
  // once, and the queue started when it was idle (one job in flight)
  // (whether a program svReady's inverse part counts still links, its half, layer and draw units aside: the half job waits, the jobs behind it
  // going on meanwhile; while a press waits behind the gate, the part the gate counts, its glides' alone (SV.gate.G), as the
  // jobs it puts off, svInvPutOff, wait for it)
  const svInvLinking = () => {
    const inv = svReady(null, true, SV.gate && SV.gate.G ? SV.gate.G : null).parts.inverse;
    return !!inv && inv.done + (inv.half || 0) + (inv.layer || 0) + (inv.draw || 0) < inv.total;
  };
  // (jobs of another key than svInvKey's are dropped by the queue: the jobs of the current one queued first, svPrestartInv)
  function svHalfJob() {
    if (svInvWarmKey !== svInvKey()) { svPrestartInv(); return; }
    if (svInvJobs.some((j) => j.half)) return;
    const idle = !svInvJobs.length && !svInvFlushing;
    const i = svInvJobs.findIndex((j) => j.scope || j.layer || (j.u == null && !j.land && !j.mask && !j.seed));
    svInvJobs.splice(i < 0 ? svInvJobs.length : i, 0, { half: true });
    if (idle) svInvWarmNext();
  }
  // the seed jobs: one for each of steps bs whose seed check is not done and that no job queued steps (a seed job, or a
  // glide job of the scope shown, which steps it first), at the queue's front, and the queue started when it was idle;
  // none while the jobs are another key's (svPrestartInv queues the glide jobs of svInvKey's)
  function svSeedJob(bs) {
    if (svInvWarmOff || svInvWarmKey !== svInvKey()) return;
    const steps = (b) => svInvJobs.some((j) => j.b === b && (j.seed || (j.u != null && !j.scope && !j.layer)));
    const left = bs.filter((b) => glideSeedLeft([b]) && !steps(b));
    if (!left.length) return;
    const idle = !svInvJobs.length && !svInvFlushing;
    svInvJobs.unshift(...left.map((b) => ({ seed: true, b })));
    if (idle) svInvWarmNext();
  }
  // the glide jobs again, at the queue's front and the queue started when it was idle, for the places of the glides through
  // steps G (all with no G) whose bands' programs (svInvBands) are not all done and that no glide job of the scope shown
  // asks for: the shapes are not in svInvKey, so a change of them that keeps the key (a restored scene with other regions
  // of later planes) builds svInvList again with band programs no job of the queue asked for, which ready would wait for
  // with nothing to start them. The job asks for them with its colour's and waits for their links (svInvWarmNext). A queue
  // of another key that has ended (its jobs dropped once the key moved on: a restored scene on another plane, which no
  // prestart follows at rest) is made again whole for svInvKey's (svPrestartInv, as svReady's own read does), which asks
  // for them; one of another key still going is left to drop its jobs and queue the new key's, and the page's first queue
  // (no key yet) is its own prestart's
  function svBandJob(G) {
    if (svInvWarmOff || !svInvBands.length) return;
    const asked = (g) => svInvJobs.some((j) => j.b === g.b && j.u === g.u && !j.scope && !j.layer);
    const left = svInvBands.filter((g) => (!G || G.includes(g.b)) && !asked(g) && GLR.inverseWarmup(g.sts).done < g.sts.length);
    if (!left.length) return;
    const idle = !svInvJobs.length && !svInvFlushing;
    if (svInvWarmKey !== svInvKey()) { if (idle && svInvWarmKey !== null) svPrestartInv(); return; }
    svInvJobs.unshift(...left.map((g) => ({ b: g.b, u: g.u, asked: false })));
    if (idle) svInvWarmNext();
  }
  // whether job waits while a press waits behind the gate (SV.gate): the scope not shown's, a layer job the gate does not
  // count (svLayerCold: done before, svLayerDone, for a wait for the glides through steps G; a wait for all, an All-at-once
  // glide's, counts every one, so none waits), a plane's frame at rest that no glide the jobs make ready lands on (land),
  // and, for a wait for the glides through steps G
  // (SV.gate.G, a step's press or a play's), a job of a step outside G other than the regions' mask and the half job,
  // which svInvList and svInvCount count for any G (a seed job waits as its step's glide jobs do)
  const svInvPutOff = (job) => !!SV.gate && !job.half && (!!job.scope
    || (!!job.layer && !svLayerCold(SV.gate.G, job.b, job.u)) || (job.u == null && !job.land && !job.seed)
    || (!!SV.gate.G && !job.mask && !SV.gate.G.includes(job.b)));
  // (gen: the queue's, svInvGen; a step of an earlier queue ends it, so two queues of one key never both go on. At
  // either end of the queue (end: no jobs left, or only the held scope jobs, svScopeHeld), the layers' upsample program
  // drawn once if no job's draw has drawn it (svUpWarm): svInvCount's draw unit waits for it, and a queue whose programs
  // were all drawn by the panes' own frames, whose frame draws drew nothing, or whose jobs left are the held scope ones
  // alone, would leave it cold with no job to draw it)
  function svInvWarmNext(gen = svInvGen) {
    if (gen !== svInvGen) return;
    const end = () => { svUpWarm(); glideRevWarmed(); svFullWarm(); };
    if (!svInvJobs.length) { end(); return; }
    const key = svInvWarmKey, again = () => svInvWarmNext(gen);
    svIdle(() => {
      if (gen !== svInvGen || key !== svInvWarmKey || !svInvJobs.length) return;
      // TEST-HOOK (dropped from the published page by build.py)
      // (test/steps_half_warm_cmd.js tells this idle callback from the page's others by its source text, the name
      // svInvStepGens: its row on the queue's steps waiting at once counts none if that name leaves this callback)
      svInvStepGens.push(gen);
      if (svInvStepGens.length > 200) svInvStepGens.shift();
      // TEST-HOOK
      // (a chain that failed to compile: the jobs end, and the pane is drawn, which shows the error. Jobs of a key that is no
      // longer svInvKey's (a stop across a plane's middle, another colour plane, chain or scope): dropped with no frame
      // drawn, as a frame here could be a still Landscape frame's again inside the wait before its refinement
      // (CARRY_STILL_MS). The new key's are queued (svPrestartInv) as a frame's svReady and glideRevRest would queue them,
      // with the thread at rest on a plane (svInvRequeue); a thread parked between planes is looked at again by its first
      // frame at rest on a plane. The queue's next step is an idle callback (svIdle), never this one, so the new key is
      // looked at in a later idle moment)
      const R0 = svReady(null, true), failed = R0.failed;
      if (failed) { svInvJobs = []; requestRender('L'); return; }
      if (key !== svInvKey()) { svInvJobs = []; svReady(null); svInvRequeue(); return; }
      // (the test hook's hold of the queue's last job, svInvLastHold)
      if (svInvLastHold && (svInvJobs.length === 1 || svInvJobs.every(svScopeHeld))) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      // (the scope jobs held, svScopeHeld, all that is left: they leave the queue, which ends as an empty one does. svReady
      // is read first, not peek, as the step below reads it while jobs are left: a part short of programs no job asks for
      // (a change of the seed check, an evicted program) queues the warm-up again (svPrestartInv, a new gen) while the jobs
      // left are the held ones alone, which no later step would read once the queue has ended)
      if (svInvJobs.every(svScopeHeld)) {
        svReady(null);
        if (gen !== svInvGen) return;
        svScopeLater = { key, jobs: svScopeLater.jobs.concat(svInvJobs) };
        svInvJobs = [];
        end();
        return;
      }
      if (interacting() || svGliding() || typingHold() > 0) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      // (a seed job, svSeedJob, first: a t of its check an idle slot, until the check is done, waiting neither for the
      // rest of svReady nor for the idle wait after input, as the check is the CPU's alone (no program, no draw) and
      // ready counts it; the rest of the queue waits for both)
      const seed = svInvJobs.find((j) => j.seed && !svInvPutOff(j));
      if (seed) {
        if (!glideSeedStep(seed.b)) svInvJobs.splice(svInvJobs.indexOf(seed), 1);
        again();
        return;
      }
      if (!svReady().rest) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      // (once the gauge reads ready, the outline's warm draw (svWarmLines) ahead of the jobs left, none of which the gauge
      // counts: their draws on the GPU, the scope not shown's builds of 2 s on lavapipe among them, would come before the
      // outline's fence and the first glide frame's copy; not while a press waits behind the gate)
      if (!SV.gate && R0.ready && svWarmLinesDue()) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      // (the first job a press waiting behind the gate does not put off, svInvPutOff, ahead of those it does; no scope job
      // held, svScopeHeld, and no layer job while the test hook holds them, svLayerHold)
      // (and, while a press waits, not the landing mask's job of svMaskPushLand while its program links, svMaskJobLinking)
      const at = svInvJobs.findIndex((j) => !svInvPutOff(j) && !svScopeHeld(j) && !(j.half && svInvLinking()) && !(j.layer && svLayerHold) && !svMaskJobLinking(j));
      if (at < 0) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      // (the quiet moment: none while a press waits behind the gate; for a job the gauge counts a layer unit for (svLayerOf)
      // while the page is not ready, SV_WARM_IDLE_MS after the last continuing input alone (a drag, a wheel, a slider, a
      // held key, motionInT; a formula typed, typedT), as a single click such as a switch of scope is over when the wait
      // would begin; for the rest, SV_WARM_IDLE_MS after the jobs were queued and after the last input)
      const gauged = svLayerOf(svInvJobs[at], null) && !svReady(null, true).ready;
      const now = performance.now(), wait = SV.gate ? 0 : gauged ? Math.max(motionInT, typedT) + SV_WARM_IDLE_MS - now : svIdleWait(svInvQueuedAt);
      if (wait > 0) { setTimeout(again, Math.max(wait, SV_INV_WARM_AGAIN_MS)); return; }
      const job = svInvJobs[at], globe = SV.surf === 'sphere', T = svT(), done = () => { const i = svInvJobs.indexOf(job); if (i >= 0) svInvJobs.splice(i, 1); };
      // (a job of the scope not shown, a late tier: put off until svLateOk holds. The jobs ahead of it are done, so a warming
      // table is taken into use meanwhile, glideRevWarmed: the ready svLateOk waits for waits for it)
      if (job.scope && !svLateOk()) { glideRevWarmed(); setTimeout(again, Math.max(svLateWait(), SV_INV_WARM_AGAIN_MS)); return; }
      // TEST-HOOK (dropped from the published page by build.py)
      svInvTaken.push({ t: now, kind: job.half ? 'half' : job.mask ? 'mask' : job.layer ? 'layer' : job.u == null ? 'plane' : 'glide', scope: !!job.scope });
      if (svInvTaken.length > 200) svInvTaken.shift();
      // TEST-HOOK
      // (the half job, svHalfJob: kept while the upsample still links, GLR.warmInverse building nothing yet; then the next job
      // once the GPU has run the warm draws)
      if (job.half) {
        if (GLR.warmInverse(true)) requestRender('L');
        if (GLR.inverseHalfCold() > 0) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        done();
        if (GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; again(); }); return; }
        again();
        return;
      }
      // (the regions' mask's program, on the surface shown: asked for until it has linked, as no pane's yet; then, the
      // scope shown's, asked for as a pane's, so its first draw is made at this quiet moment (scheduleWarm) and not in the
      // landing's frame, which would draw a stand-in until it was)
      if (job.mask) {
        const kind = globe ? 'globe' : 'flat';
        // (the program's key names the formula bundle of the shapes packed last, so plane 0's visible shapes are packed
        // first, as the frame that draws the mask's fills packs them (packRecs): before any frame has, the job would link
        // the program of an empty bundle, which no frame draws, and svReady would count the frame's as never started.
        // Every draw packs its own bundle first; this pack only names the program to link. It is made on each try, as
        // a frame drawn between two tries packs its own)
        packRecs();
        // TEST-HOOK (dropped from the published page by build.py)
        if (!job.scope && GLR.invIdOf) svMaskAsked.push(GLR.invIdOf(SV_INV_MASK));
        // TEST-HOOK
        if (GLR.inverseRequest(1, kind, true) === 'pending') { job.asked = true; setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        if (!job.scope && GLR.inverseRequest(1, kind) === 'ready') {
          // (the landing's mask in its own states, svWarmMaskDraw, which leaves the program warm, and the next job once the
          // GPU has run it, so the jobs after it do not build their pipelines meanwhile; on the colour plane alone: past it
          // the landing plane's rest job draws it, which waits for this job, svMaskRestWaits)
          const mk = svInvMaskLand() ? svWarmMaskKey() : '', fence = mk && !svWarmMaskDone() && svWarmMaskFlushing !== mk ? svWarmMaskDraw(mk) : null;
          if (fence) { done(); svInvFlushing = true; fence.then(() => { svInvFlushing = false; again(); }); return; }
          if (GLR.inverseColdWaiting) scheduleWarm(0);
        }
        done();
        again();
        return;
      }
      // (the bands of the regions pulled back in a glide's frame, svStagedLayer's at its place, into a frame no pane shows:
      // their programs asked for, the layer drawn again while one of them links; then the half-size pipelines that its
      // programs draw the bands' coarse masks with asked for, which the half job builds, svHalfJob)
      if (job.layer) {
        const mark = GLR.useMark;
        const r = glideRevWarmJob(() => svStagedLayer(paneL, { open: false, offView: false }, svBetween(svPlanes().indexOf(job.b) - 1 + job.u)));
        if (r === 'pending') { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        GLR.wantHalfSince(mark);
        if (GLR.inverseHalfCold() > 0) svHalfJob();
        // (and, the first time for its place, the glide frame's front-to-back states, svSatWarm)
        if (!svLayerDone.has(svLayerDoneKey(job.b, job.u))) glideRevWarmJob(() => svSatWarm(job));
        svLayerDone.add(svLayerDoneKey(job.b, job.u));
        done();
        if (GLR.gpuDone) {
          svInvFlushing = svLayerFlushing = true;
          GLR.gpuDone().then(() => { svInvFlushing = svLayerFlushing = false; again(); });
          return;
        }
        again();
        return;
      }
      // (a plane's frame at rest: its inverse programs asked for, then, once none links, the frame drawn and flushed, its
      // layer of later planes' regions first, svRestLayerJob; no draw while the test hooks hold the first draws, svDrawHeld)
      if (job.u == null) {
        const r = glideRevWarmJob(() => svRestWarmFrame(job.b, job.scope));
        if (!job.asked) {
          if (job.scope && svLateStart(r.sts)) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
          if (!job.scope && r.sts.length) GLR.inverseWarmup(r.sts, { start: true });
          job.asked = true; again(); return;
        }
        if (r.sts.some((x) => GLR.inverseState(x) === 'pending')) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        // (and the layer of later planes' regions that its rest frame draws by the inverse pass, svRestPullLayer's)
        if (!job.scope && svRestLayerWants(job.b) && svRestLayerJob(job.b) === 'pending') { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        if (!job.scope && svMaskRestWaits(job.b)) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        done();
        if (!svDrawHeld() && glideRevWarmJob(() => svRestWarmDraw(job.b, r, { open: false, offView: !!job.scope }, !!job.scope)) && GLR.gpuDone) { if (!job.scope) svUpWarm(); svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; again(); }); return; }
        again();
        return;
      }
      // (step b's seed check first, a t an idle slot (glideSeedStep): its answer picks the frame's paths)
      if (!job.scope && glideSeedStep(job.b)) { again(); return; }
      const f = glideRevWarmJob(() => svInvFrame(job.b, job.u, globe, job.scope)), h = f && f.h;
      let next = 0;
      if (!f) {
        // (a frame the carried meshes draw, on the plane, the scope shown's: its programs started and looked at again until
        // they have linked, then the frame drawn once for its key and those programs; its bands are still the inverse
        // pass's, svStagedLayer's: a layer job for them once the frame is done. The layers' upsample program is drawn once
        // here, svUpWarm: such a glide has no inverse frame to draw it, and svInvCount's draw unit waits for it,
        // while the gate puts the layer job off)
        const m = !globe && !job.scope ? glideRevWarmJob(() => svMeshWarm(job.b, job.u)) : 'none';
        if (m === 'pending') next = SV_INV_WARM_AGAIN_MS;
        else {
          done();
          if (!globe && !job.scope) { svLayerJob(job); svUpWarm(); }
          if (m === 'drawn' && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; again(); }); return; }
        }
      } else if (!job.asked) {
        if (job.scope && svLateStart(f.sts)) next = SV_INV_WARM_AGAIN_MS;
        else { if (!job.scope) GLR.inverseWarmup(f.sts, { start: true }); job.asked = true; }
      }
      else {
        const st = f.sts.map((x) => GLR.inverseState(x)), w = GLR.inverseWarmup(f.sts);
        if (st.includes('pending') || w.done < w.total) next = SV_INV_WARM_AGAIN_MS;
        else {
          done();
          // (the frame's commands flushed, and the next job only once the GPU has run them (GLR.gpuDone's fence, polled,
          // never waited on): left in the queue they would run in the first glide frame's copy to its pane)
          if (!globe && !svDrawHeld() && st.every((x) => x === 'ready')) {
            let drawn = false;
            const warmFrame = { open: false, offView: !!job.scope }, pane = h.paths.some((q) => q.inv && q.inv.nr) ? svWarmPane() : paneL;
            try { drawn = glideRevWarmJob(() => svDrawInverse(pane, h.list, h.paths, T, warmFrame, job.u, null, null, job.b)) === 'drawn'; } catch (e) { drawn = false; }
            // (then a layer job, which draws the pulled-back regions' bands and asks for the half-size pipelines their coarse
            // draws use, so the first glide's frames do not refuse them; queued after the glides' jobs, ahead of those a press
            // waiting behind the gate puts off. This frame's own draws use none: its colour is drawn whole, and the glide's half
            // frames into the pane's own target, svHalfColour)
            if (drawn && !job.scope) svLayerJob(job);
            // (and the outlines over it, into the same frame, which no pane shows: the first glide frame would build
            // their pass's scratch and pipeline otherwise; the scope shown's job draws them for the scope not shown)
            if (drawn && !SV.bare && !job.scope && !svWarmOutlinesOff) { try { svOutlines(pane, svBetween(svPlanes().indexOf(job.b) - 1 + job.u).map, warmFrame, false); } catch (e) { /* the glide frame draws them */ } }
            // (and the half-resolution upsample, GLR.warmUpsample: linked and drawn once, one pixel at alpha 0, so a glide's
            // first half-resolution frame neither links it nor builds its pipeline; once a page, here, before the press can come: svUpWarm,
            // which __cmwSteps' invUpWarm: false, svWarmUpOff, turns off with every other warm of the upsample)
            if (drawn && GLR.gpuDone) { if (!job.scope) svUpWarm(); svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; again(); }); return; }
          }
        }
      }
      if (next) setTimeout(again, next); else again();
    });
  }
  // The landing mask's job where Play lands past the colour plane (svMaskPushLand: a land job, which a press behind the gate
  // does not put off) while its program links, once asked: passed over while a press waits, so that the landing plane's rest
  // job links that frame's programs meanwhile and the press's wait comes down to the mask's link alone, nothing counted
  // inside it (svGateFill's unknown ring). With no press waiting the queue waits at it, in its turn
  const svMaskJobLinking = (j) => !!SV.gate && j.mask && j.land && j.asked && !j.scope && !svInvMaskLand()
    && GLR.inverseWarmup([SV_INV_MASK]).pending > 0;
  // whether the rest job of plane b waits for the landing mask's job still queued: b is the plane Play lands on past the
  // colour plane, whose frame the landing mask's warm draws (svRestWarmDraw) once the mask's program has linked
  const svMaskRestWaits = (b) => svMaskPushLand() === b && svInvJobs.some((j) => j.mask && j.land && !j.scope);
  // The full variants of the carried inverse programs (#3065): the lean variant draws for the plans it admits (GLR.leanExtra), and a plan that
  // leaves it (a box range kind, a shape other than a formula) would find the full program missing and draw the stand-in until it has linked.
  // They are the idle work's last tier: one idle moment at a time asks GLR.warmFullVariants for the next full twin, one link in flight overall,
  // and only once everything ahead of them is done: the queue's jobs (svInvJobs, the half job among them, and a frame's fence, svInvFlushing),
  // the gauge full, and the programs svReady counts linked (svInvLinking). Nothing runs until svLateOk holds (a late tier: no press
  // behind the gate, no glide, Play, drag, fade or typing, the idle window after the first ready and the last input passed). The rest of
  // what stands ahead holds them back at most SV_FULL_WARM_WAIT_MS, so one that never ends
  // cannot starve them: a program the gauge does not count still linking (GLR.pendingLinks), a first-press warm draw not yet made (svWarmCarry,
  // svWarmMask, svWarmLand, svWarmPlots: svWarmDrawsWait). A probe's frames (svAheadProbing) hold them back as long as they run. A linked twin is handed
  // to the cold-program warm-up, which draws it once. It counts in no part of svReady: nothing a pane shows waits for it
  const SV_FULL_WARM_WAIT_MS = 30000;
  let svFullWarmOn = false;
  // whether a warm draw svPrestart asks for is still to be made for the chain, place and pane shown (each one's own early return)
  const svWarmDrawsWait = () => {
    const sig = chainSig[nSteps()];
    return !!((GLR.drawRegion && nSteps() >= 1 && !derivIn(0, 1) && (svWarmSig !== sig || !svWarmMaskDone()))
      || (SV.surf === 'land' && svPlanes().length >= 2 && svWarmLandSig !== svWarmLandKey())
      || svWarmPlotsLeft());
  };
  // the queue ahead of the full variants, by what holds them back: ready, svLateOk's reading (read by the caller), busy, its holds
  // (svLateHeld), and what stands ahead of a twin's link
  const svFullWarmAhead = (ready) => ({
    jobs: svInvJobs.length > 0 || svInvFlushing, ready, linking: svInvLinking(), pending: GLR.pendingLinks > 0, warm: svWarmDrawsWait(),
    probe: !!svAheadProbing, busy: svLateHeld(),
  });
  function svFullWarm() {
    if (svFullWarmOn || !GLR.warmFullVariants) return;
    svFullWarmOn = true;
    let since = 0;
    const step = () => svIdle(() => {
      const again = () => setTimeout(step, SV_INV_WARM_AGAIN_MS);
      // (the queue's own steps have not ended: it calls svFullWarm again when its jobs are done)
      if (svInvJobs.length || svInvFlushing) { svFullWarmOn = false; return; }
      // (svLateOk: the late tiers' window and holds first, then one svReady pass)
      const ready = svLateOk();
      if (!ready) { since = 0; again(); return; }
      const q = svFullWarmAhead(ready), now = performance.now();
      if (q.linking || q.probe) { since = 0; again(); return; }
      if (q.pending || q.warm) {
        if (!since) since = now;
        if (now - since < SV_FULL_WARM_WAIT_MS) { again(); return; }
      }
      const left = GLR.warmFullVariants(q);
      if (GLR.inverseColdWaiting) scheduleWarm(0);
      if (left > 0) again(); else svFullWarmOn = false;
    });
    step();
  }
  // the steps a glide from place x0 to x1 goes through: the stage b of each plane it reaches past its first one, so the
  // glide from the plane before it into b (svBetween's), one step at a time
  function svGlideSteps(x0, x1) {
    const P = svPlanes(), out = [];
    const k0 = Math.max(0, Math.floor(Math.min(x0, x1) + SV_REST_U)), k1 = Math.min(P.length - 1, Math.ceil(Math.max(x0, x1) - SV_REST_U));
    for (let k = k0 + 1; k <= k1; k++) out.push(P[k]);
    return out;
  }
  // ---------------- the Landscape's glide frame at rest (#3268) ----------------
  // The Landscape's carried surface drawn once at rest, as the plane's glides are made ready above: a Landscape glide's
  // first moved frame draws the carry's programs in states no frame at rest draws (its patches, far rings and copies'
  // passes), and a renderer that makes a draw's machine code at its first use (llvmpipe) holds the first such frame
  // 0.6-2.4 s for them. Once the Landscape has drawn a picture at rest (render3D.box) and the carry's programs have linked
  // (svPrestart's prestartNames, one an idle moment where links are not parallel), an idle moment draws the frame of the
  // glide a press would start from the thread's plane (to the next plane; All at once, to the last; from the last, back)
  // at SV_WARM_LAND_U of its way, where the copies fade in: render3D's warm frame, on a grid of SV_WARM_LAND_CELLS a side
  // (the machine code does not depend on the grid's size), into the GL canvas, which no pane shows, never copied to a pane;
  // its commands sent (GLR.gpuDone's flush), never waited on. GLR.drawLandWarm draws it on grids of its own, so the rest
  // frame's grids, refinement and records stay as they are, and what render3D sets for the screen is put back after it:
  // the camera's fit (cam's and its tweens' distance, CAM3's) and render3D.linear. Not while the pane draws a stand-in
  // (render3D.standIn: its programs are still linking). Once a chain, place, order, look and pane (svWarmLandSig)
  const SV_WARM_LAND_CELLS = 32, SV_WARM_LAND_U = 0.3;
  // the warm draws svPrestart asks for (t0: when an edit last changed the chain, svChainChangedAt): the region meshes'
  // carried colour (svWarmCarry) and its outline (svWarmLines), the landing's regions' mask (svWarmMask), the Landscape's
  // glide frame (svWarmLand), the colour plots' glide states (svWarmPlots), the carried colour's lazy variants
  // (svWarmLazy) and the Sphere's copies' cover (svWarmCover)
  const svWarmDraws = (t0) => {
    svWarmCarry(0, t0); svWarmLines(0, t0); svWarmMaskAsk(t0); svWarmLand(0, t0); svWarmPlots(0, t0); svWarmLazy(0, t0); svWarmCover(0, t0);
  };
  // The carried colour's lazy variants (GLR.warmLazy, #3623), an upgrade made once the page is ready: in an idle moment,
  // the view at rest and no press waiting behind the gate, so neither the load nor a glide waits for their links or first
  // draws, and a glide draws with the variant its keys had when it started. Only on the surfaces whose carried colour is
  // the inverse pass's (the plane and the sphere). Each lazy variant is a second link of a carried program after every
  // edit, so none where links are slow (GLR.slowLinks: Direct3D's FXC links on the CPU, as the other scope's jobs are
  // left out, svOtherScopeJobs) or synchronous (no KHR_parallel_shader_compile, GLR.parallelCompile false: the link
  // holds the main thread for the whole of it, hundreds of ms at rest on lavapipe, as the prestart starts nothing
  // there); there the eager variants draw. Asked again while a link is in flight, and until svLateOk holds and the late
  // tiers ahead of them are done (those waits not counted as tries)
  function svWarmLazy(n, t0) {
    const surf = () => SV.surf === 'plane' || SV.surf === 'sphere';
    if (n > SV_WARM_TRIES || !GLR.ok || !GLR.warmLazy || !surf() || !GLR.parallelCompile) return;
    if (GLR.slowLinks && GLR.slowLinks()) return;
    svWarmWhenIdle(svWarmLazy, n, t0, () => {
      if (!surf()) return true;
      // (the last of the late tiers: once svLateOk holds and the queue's jobs and the full twins are done)
      if (!svLateOk() || svInvJobs.length || svInvFlushing || svFullWarmOn) { setTimeout(() => svWarmLazy(n, t0), SV_WARM_RETRY_MS); return true; }
      return GLR.warmLazy() === 0;
    });
  }
  // The Sphere's carried copies' cover (GLR.copyCoverAllow, #3585), let in once the page is ready, as svWarmLazy's
  // variants: until then a frame draws the copies whole and starts nothing of the cover, so nothing of it comes before
  // ready (#3065); then its links and first draws wait for a quiet moment (scheduleWarm, GLR.warmInverse). Never let in
  // where links are slow or synchronous (svWarmLazy's hosts, #3629: a link there holds the main thread at whatever quiet
  // moment it lands on), so there the copies always draw whole
  function svWarmCover(n, t0) {
    if (n > SV_WARM_TRIES || !GLR.ok || !GLR.copyCoverAllow || SV.surf !== 'sphere' || !GLR.parallelCompile) return;
    if (GLR.slowLinks && GLR.slowLinks()) return;
    svWarmWhenIdle(svWarmCover, n, t0, () => {
      if (SV.surf !== 'sphere') return true;
      // (a frame held between planes is let in too: scheduleWarm keeps the links and first draws out of a glide or a press)
      if (svGateWaiting()) return false;
      if (!svReady(null, true).ready) { setTimeout(() => svWarmCover(n, t0), SV_WARM_RETRY_MS); return true; }
      GLR.copyCoverAllow();
      if (GLR.inverseColdWaiting) scheduleWarm(0);
      return true;
    });
  }
  let svWarmLandSig = null;
  const svWarmLandKey = () => JSON.stringify([chainSig[nSteps()], SV.g.x, homAll(), S.sheets, S.height, svT(), svOpacity(), paneL ? [paneL.pw, paneL.ph] : 0]);
  function svWarmLand(n, t0) {
    if (SV.surf !== 'land' || svWarmLandSig === svWarmLandKey() || n > SV_WARM_TRIES || !GLR.ok || svPlanes().length < 2) return;
    svWarmWhenIdle(svWarmLand, n, t0, () => {
      if (SV.surf !== 'land' || !lLand() || !render3D.box || render3D.standIn || !paneL || svMoving()) return false;
      if (!GLR.linked(['landCarryTF', 'landCarry'], { mode: 1 }) || !GLR.linked(['landCarryNrm', 'landCullTiles', 'landCullFlags'])) return false;
      const last = svPlanes().length - 1, from = Math.round(SV.g.x), to = homAll() ? (from < last ? last : 0) : from < last ? from + 1 : from - 1;
      const g = svBetween(Math.min(from, to) + SV_WARM_LAND_U * Math.abs(to - from), svSpanOf(from, to));
      const fit = [cam.dist, CAM3.dist, render3D.linear, camTweens.map((tw) => [tw.from.dist, tw.to.dist])];
      let info = null;
      try { info = render3D(paneL, svLandCopies(g, svLandCarryNow(g)), SV_WARM_LAND_CELLS); } catch (e) { info = null; }
      [cam.dist, CAM3.dist, render3D.linear] = fit;
      camTweens.forEach((tw, i) => { if (fit[3][i]) [tw.from.dist, tw.to.dist] = fit[3][i]; });
      if (!info) return false;
      if (GLR.gpuDone) GLR.gpuDone();
      svWarmLandSig = svWarmLandKey();
      return true;
    });
  }
  // The carried colour's outline, warmed (under svWarmMap, svWarmCarry's map): a glide's first frame draws each shape's
  // outline through the lines' map cache with no cache key (GLR.drawLines, tmpEntry's point pass: the template points
  // as POINTS into an RG32F texture), a pipeline of its own that the frame would build (#3779). The warm speck's
  // outline under the warm draw's map, drawn as soon as that draw has run on the GPU (svWarmCarry's fence:
  // svWarmCarryMade kicks it, so a read of the GL state then waits for no build) once the lines' programs have linked
  // (it links nothing of its own, so with no KHR_parallel_shader_compile too it holds the main thread for its draw
  // alone, unlike svWarmLazy's links), and once the gauge reads ready with no SphereMesh job left; else in an idle
  // moment, as the other warm draws. Into svWarmPane's small frame. Made once GLR.gpuDone's fence has passed, once a chain (svWarmLinesSig, at
  // svWarmLinesAt). svReady does not count it, and it waits for ready: neither holds the other back, so a press in the
  // first moment after ready may still find the outline's build running (#3932). The warm-up's jobs left at ready wait
  // for it while it is asked for the chain shown (svWarmLinesDue, svInvWarmNext). Past
  // SV_WARM_TRIES tries it is left out and counted made. svWarmLinesOff (a test hook's, its warmLines: false) leaves it
  // out
  // (svWarmLinesFlushing: the chain whose outline waits for its fence, drawn no second time; svWarmLinesKick: the step
  // svWarmCarry's fence starts; svWarmLinesAsked: the chain whose tries are under way)
  let svWarmLinesSig = null, svWarmLinesAt = 0, svWarmLinesOff = false, svWarmLinesFlushing = null, svWarmLinesKick = null, svWarmLinesAsked = null;
  const svWarmLinesDone = () => svWarmLinesOff || svWarmLinesSig === chainSig[nSteps()];
  const svWarmLinesDue = () => !svWarmLinesDone() && svWarmLinesAsked === chainSig[nSteps()];
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_press_points_cmd.js) the step's draw throwing (__cmwSteps({ warmLinesThrow: true })), and the throws made;
  // the draw held back svWarmLinesDelay ms past the first ready its step saw (__cmwSteps({ warmLinesDelay: ms })); each
  // step's record, svWarmLinesLog: [ms, ready, the lines' programs linked, the view moving, 'drew' | 'again' | 'unfinished',
  // the ms it ended at]
  let svWarmLinesThrow = false, svWarmLinesThrown = 0, svWarmLinesDelay = 0, svWarmLinesReadyAt = null;
  const svWarmLinesLog = [];
  // TEST-HOOK
  // (svWarmCarry's draw made for the chain shown: the outline's step in a task of its own, not in the animation frame
  // its fence settles in, where a pane's frame draws)
  const svWarmCarryMade = () => { const k = svWarmLinesKick; svWarmLinesKick = null; if (k) setTimeout(k, 0); };
  function svWarmLines(n, t0, kicked = false) {
    const sig = chainSig[nSteps()];
    if (svWarmLinesDone() || svWarmLinesFlushing === sig) return;
    if (!GLR.ok || !GLR.drawLines || nSteps() < 1 || derivIn(0, 1)) return;
    if (n > SV_WARM_TRIES) { svWarmLinesSig = sig; svWarmLinesAt = performance.now(); return; }
    svWarmLinesAsked = sig;
    // (the carried colour's warm draw first: its fence starts this step, svWarmCarryMade)
    if (svWarmSig !== sig) { svWarmLinesKick = () => svWarmLines(n, t0, true); return; }
    let step = () => {
      // (once the gauge reads ready: its build on the GPU just before ready held ready back by 0.1-1.2 s on lavapipe;
      // looked at again every SV_WARM_RETRY_MS meanwhile, not counted as tries, as svWarmLazy's wait. Into a frame of
      // SV_WARM_NR_PX a side, svWarmPane: a pipeline is keyed by its state, not the target's size. Nor while the
      // SphereMesh pump has a job, sm.running or sm.jobs, waited for the same way: a linking stand-in's mesh and its pane
      // pass yield to idle callbacks between slices, and the build would hold the pane's frames and the pump's slices
      // behind them, the stand-in's pass after a zoom by over a second on lavapipe)
      if (!svReady(null, true).ready || sm.running || sm.jobs.size) { setTimeout(() => svWarmLines(n, t0), SV_WARM_RETRY_MS); return true; }
      // TEST-HOOK (dropped from the published page by build.py)
      if (svWarmLinesReadyAt == null) svWarmLinesReadyAt = performance.now();
      if (performance.now() - svWarmLinesReadyAt < svWarmLinesDelay) { setTimeout(() => svWarmLines(n, t0), SV_WARM_RETRY_MS); return true; }
      // TEST-HOOK
      if (!paneL || !paneL.view) return false;
      const map = svWarmMap(), pane = svWarmPane();
      if (svMoving() || !GLR.linked(['tfLine', 'lineC'], map)) return false;
      // (no fix-up pass for the speck, never shown: one would run after ready, and its end would set the LEDs back to
      // rest)
      const r = shapeGPU(SV_WARM, { base: 2, warm: true });
      // (a throw counts as a try, as svWarmCarry's: the step returns false, svWarmWhenIdle retries, and past
      // SV_WARM_TRIES the outline is counted made)
      try {
        if (!r || !r.lineRes) return false;
        // TEST-HOOK (dropped from the published page by build.py)
        if (svWarmLinesThrow) { svWarmLinesThrown++; throw new Error('svWarmLines: a test throw'); }
        // TEST-HOOK
        GLR.begin(pane.pw, pane.ph);
        GLR.drawLines(r.lineRes, Object.assign({ map, view: pane.view, dpr: pane.dpr, cpu: () => cpuMap(map) }, shapeStroke(SV_WARM, pane.dpr, { plane: 0 })));
      } catch (e) { return false; } finally { dropShapeGPU(SV_WARM.id); }
      const made = () => { svWarmLinesFlushing = null; if (chainSig[nSteps()] === sig) { svWarmLinesSig = sig; svWarmLinesAt = performance.now(); } };
      svWarmLinesFlushing = sig;
      if (GLR.gpuDone) GLR.gpuDone().then(made, made); else made();
      return true;
    };
    // TEST-HOOK (dropped from the published page by build.py)
    const step0 = step;
    step = () => {
      const e = [Math.floor(performance.now()), svReady(null, true).ready, !!GLR.linked(['tfLine', 'lineC'], svWarmMap()), svMoving()], r = step0();
      svWarmLinesLog.push([...e, r !== true ? 'unfinished' : svWarmLinesFlushing === sig || svWarmLinesSig === sig ? 'drew' : 'again', Math.ceil(performance.now())]);
      return r;
    };
    // TEST-HOOK
    if (kicked && step() === true) return;
    svWarmWhenIdle(svWarmLines, n, t0, step);
  }
  // The steps view's carried colour drawn from a SphereMesh at rest (svCarryRegions: GLR.drawPreMapped with carry, regionPK
  // or a variant of it by the colour style and the colour plane) links that program and builds its pipeline at its first
  // draw, in the frame that publishes the mesh (about 0.34 s of the GPU on lavapipe with a cold shader cache, which the
  // frame's copy to the pane waits for), where the frames before drew the tessellated mesh with other programs.
  // svSmWarm, called by each slice of such a mesh's job (smPump's: the left pane's role SV on the flat plane, not a
  // linking stand-in's), makes both while the job runs: it starts the program (GLR.warmPreMapped, no frame marked waiting
  // for it) and, once it has linked, with nothing dragged or typed, the thread at rest, no press waiting behind the gate
  // and no hand-over fade, draws a speck (SV_SM_SPECK, one triangle of a pre-mapped mesh) with it as the publishing frame
  // draws the mesh: the plane shown's map and sheet key, the colour style and plane, below full opacity through the
  // layers (GLR.carryLayers) and through the resolve of ties where that frame's sheets can tie (svCarryTies), into the GL
  // canvas, which no pane shows until a frame draws it anew. The carried colour's peel state is put back (svOffscreen).
  // Once for what svSmWarmKey names, made once the GPU has run the draw (GLR.gpuDone's fence, as svWarmCarry's). A draw that
  // throws or draws nothing, and a program that fails to link, mark the key made too: the publishing frame then links the
  // program at its first draw, as it does with the warm off.
  // svSmWarmOff turns it off (set by a test hook alone, __cmwSteps({ preWarm: false }), and false in the app)
  let svSmWarmOff = false;
  const SV_SM_SPECK = { n: 1, pos: [0, 0, 1, 0, 0, 1], attr: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], tri: [0], cart: [0], origin: [0, 0] };
  const svSmWarmKey = () => `${chainSig[nSteps()]}|${SV.scope}|${svT()}|${S.dc}|${svOpacity()}|${Math.round(SV.g.x)}`;
  // (svSmSpeck: the speck's GPU mesh, made again after a lost context; svSmWarmMade: the key of the draw made; svSmWarmFlushing: the
  // key of the draw whose fence is pending)
  let svSmSpeck = null, svSmWarmMade = null, svSmWarmFlushing = null;
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_sm_warm_cmd.js, read by __cmwSvWarm().pre) each speck drawn: [ms, key, the thread's place, moving], and when
  // its fence was passed: [ms, key, 'made']
  const svSmWarmLog = [];
  // TEST-HOOK
  function svSmWarm() {
    if (svSmWarmOff || !GLR.warmPreMapped || !paneL || !paneL.view || SV.surf !== 'plane' || !lFlat() || nSteps() < 1) return;
    const k = svSmWarmKey();
    if (svSmWarmMade === k || svSmWarmFlushing === k || svMoving() || svGateWaiting() || interacting() || svHandFading()) return;
    const P = svPlanes(), b = P[svPlaneShown(P)], T = svT(), map = svBetween(svPlaneShown(P)).map, key = svSheetKey(b);
    if ((map.mode || 0) !== 0) return;
    if (!svSmSpeck || !svSmSpeck.n) svSmSpeck = GLR.createPreMesh(SV_SM_SPECK);
    if (!svSmSpeck) return;
    const carry = Object.assign(svCarryStyle(T), { s: 0 }), v = paneL.view;
    const st = {
      map, view: { cx: v.cx, cy: v.cy, s: v.s }, dpr: paneL.dpr, alpha: 1, pattern: 'carry', cell: 1, lines: false,
      carry, key, depth: 'only', preZ: GLR.PATTERNS[S.pattern] === GLR.PATTERNS.grid, peel: false, own: null, farClip: null,
    };
    const ties = GLR.carryResolve ? svCarryTies(map, b, key) : 0, a = svOpacity(), layers = a < 0.999 && !!GLR.carryLayers;
    st.peel = layers || !!ties;
    const q = GLR.warmPreMapped(null, st);
    if (q === 'error') svSmWarmMade = k;
    if (q !== 'ready') return;
    // (the speck at the view's centre: SV_SM_SPECK's triangle has unit sides from its origin)
    svSmSpeck.org = [v.cx, v.cy];
    let r = 'none';
    svOffscreen(1);
    try {
      GLR.begin(paneL.pw, paneL.ph);
      const draw = () => (r = GLR.warmPreMapped(svSmSpeck, st)) === 'drawn';
      const done = layers ? GLR.carryLayers(a, draw, ties ? svTieBand() : null, ties || 0, false, null) : ties ? GLR.carryResolve(svTieBand(), draw, ties) : null;
      if (done === null) draw();
    } catch (e) { r = 'none'; } finally { svOffscreen(-1); }
    if (r !== 'drawn') { svSmWarmMade = k; return; }
    // TEST-HOOK (dropped from the published page by build.py)
    svSmWarmLog.push([performance.now(), k, SV.g.x, svMoving()]);
    // TEST-HOOK
    const made = () => {
      svSmWarmFlushing = null;
      svSmWarmMade = k;
      // TEST-HOOK (dropped from the published page by build.py)
      svSmWarmLog.push([performance.now(), k, 'made']);
      // TEST-HOOK
    };
    svSmWarmFlushing = k;
    if (GLR.gpuDone) GLR.gpuDone().then(made, made); else made();
  }
  // The regions' mask of the plane Play lands on, Inside regions (svInvMaskLand), drawn once before ready in the states the
  // landing's frame at rest draws it in (#3603): svMask's fills write the frame's alpha alone, by the chain's inverse
  // program at opacity 1 (SV_INV_MASK's, which svReady counts until it has linked) and the landing map's regions through
  // the map cache, whose point pass is a program of that map's. Without this the landing's frame builds both pipelines,
  // a 1.4-2.7 s task on lavapipe at the end of the first glide. The program's variant at that write mask
  // (GLR.warmVariant: the frame's drawing buffer, the frames' blend, alpha alone), then the landing plane's fills as svMask
  // draws them, into a frame of SV_WARM_NR_PX a side (svWarmPane: a pipeline does not depend on the target's size) that
  // drawScene leaves in the GL canvas (keep). Where Play lands past the colour plane (svMaskPushLand), the landing's
  // frame whole as svMask draws it (svMaskedRestDraw), which adds the paper's graph paper and the carried colour in the
  // colour alone and the graph paper over them with its own blend, the rest job's frame of that plane (svRestWarmDraw).
  // Landing on the colour plane, by the warm-up's mask job once the program has linked, in the queue's turn
  // (svWarmMaskDraw); past it, by that rest job, which waits for the mask's job (svMaskRestWaits); else in an idle moment
  // as svWarmCarry's (svWarmMask). Made once GLR.gpuDone's fence has passed, or
  // once SV_WARM_TRIES tries have not drawn it, as the gauge must not wait for good. Once a key (svWarmMaskKey: svInvKey's
  // and the landing plane; '' where Play lands on no mask), asked for by svWarmDraws and, at rest, by svReady's arrive
  // part (svWarmArriveInto), as a switch of scope or place makes another key with no edit
  let svWarmMaskSig = null, svWarmMaskFlushing = null, svWarmMaskAsked = null;
  // (test switches, __cmwSteps' warmMask: false leaves the warm out, warmMaskAll draws it with every channel written)
  let svWarmMaskOff = false, svWarmMaskAll = false;
  const svWarmMaskKey = () => (svInvMaskLand() || svMaskPushLand() != null ? `${svInvKey()}|${svPlanes().length}` : '');
  const svWarmMaskDone = () => { const key = svWarmMaskKey(); return svWarmMaskOff || !key || svWarmMaskSig === key; };
  const svWarmMaskAsk = (t0) => {
    const key = svWarmMaskKey();
    if (svWarmMaskDone() || svWarmMaskAsked === key || svMoving()) return;
    svWarmMaskAsked = key;
    svWarmMask(0, t0, key);
  };
  // svReady's arrive part, at rest: the landing's mask and the glide's upsample (svWarmUp), each asked for, put in parts
  // as parts.arrive {done, total, whole: nothing counted inside it, as the warm part} -> the gauge's done and total with it
  // added. No part of the gauge's rest, which the warm-up's queue waits for: its mask job links the mask's program
  function svWarmArriveInto(parts, done, total) {
    const t0 = svChainChangedAt();
    svWarmMaskAsk(t0);
    svWarmUpAsk(t0);
    const a = parts.arrive = { done: (svWarmMaskDone() ? 1 : 0) + (svWarmUpDone() ? 1 : 0), total: 2, whole: true };
    return { done: done + a.done, total: total + a.total };
  }
  // the warm draws made again, a restored context's (svContextRestored): svWarmCarry's and its outline's, the landing's
  // mask and the glide's upsample
  function svWarmReset() {
    svWarmSig = svWarmLinesSig = svWarmLinesFlushing = svWarmLinesAsked = svWarmMaskSig = svWarmMaskAsked = svWarmUpAsked = null;
    svWarmUpMade = false;
  }
  const SV_WARM_MASK_FENCE_MS = 60000;
  // the landing's mask drawn now, its program linked as the warm-up's mask job asks for it (an ask of this warm's own
  // would link it ahead of the glides' jobs, and the gauge, which counts that link, would read ready before those jobs
  // drew the glides' programs): its key names the formula bundle of the shapes packed last, so the scene's are packed
  // first, as the mask's frame does -> GLR.gpuDone's promise, settled once the GPU has run the draws (made then), or
  // null where nothing was drawn
  function svWarmMaskDraw(key, f) {
    if (svWarmMaskKey() !== key || svMoving() || !paneL || !paneL.view) return null;
    packRecs();
    const e = GLR.inverseProg(1, 'flat');
    if (!e) return null;
    const P = svPlanes(), k = P[P.length - 1], all = svWarmMaskAll, push = !svInvMaskLand();
    // (past the colour plane, its carried colour too, whose programs, and their roots programs, have linked: f, the rest
    // job's, which waits for them, or else svRestWarmFrame's)
    if (push && !f) {
      f = svRestWarmFrame(k);
      const w = GLR.inverseWarmup(f.sts);
      if (w.done < w.total) return null;
    }
    // (past the colour plane svMask's fills draw that variant themselves)
    if (!push) GLR.warmVariant(e, { mask: all ? null : [false, false, false, true], fence: false });
    try {
      if (push) svMaskedRestDraw(k, f);
      else withSolidRegions(() => drawScene(svWarmPane(), stageMap(k), 'L', { noGrid: true, fills: true, domain: k === 0, plane: k,
        sm: 'SV', keep: true, under: () => GLR.writeMask(all, true), over: () => GLR.writeMask(true, true) }));
    } catch (err) { return null; } finally {
      GLR.writeMask(true, true);
      // (a REPT chain's draw into the warm pane answers pending, as its tiles go on in frames no pane draws: that answer
      // is the warm pane's, not the left pane's, so its frame's status does not take it, GLR.reptPendingTake)
      if (GLR.reptPendingTake) GLR.reptPendingTake();
    }
    const made = () => { svWarmMaskFlushing = null; if (svWarmMaskKey() === key) svWarmMaskSig = key; else svWarmMaskAsked = null; };
    svWarmMaskFlushing = key;
    const done = GLR.gpuDone ? GLR.gpuDone(SV_WARM_MASK_FENCE_MS) : Promise.resolve(true);
    done.then(made, made);
    return done;
  }
  // plane k's frame at rest, past the colour plane, as the landing's frame draws it Inside regions (svMask, on a pane whose
  // copies go nowhere, svUncopiedPane): the regions' fills into the alpha alone, then the paper, its graph paper and the
  // carried colour (f: svRestWarmFrame's, by the inverse pass as svCarryExact draws it, else by the carried meshes, as
  // svRestWarmDraw's) into the colour alone, then the graph paper and the outlines over it; where svMask cannot draw (its
  // keepInAlpha links), unmasked, as the landing's frame then draws it. The left pane's svCarryPre stays as it was
  function svMaskedRestDraw(k, f) {
    const T = svT(), map = svBetween(svPlanes().indexOf(k)).map, pre = svCarryPre, into = { open: false, offView: false };
    let drawn = false;
    const colour = () => {
      drawn = !!f.h && svDrawInverse(paneL, f.h.list, f.h.paths, T, into, f.nt ? 1 : null, null, null, k) === 'drawn';
      if (!drawn && !(GLR.carryOver && GLR.carryOver())) drawn = svCarryRegions(paneL, map, T, k, into, null);
    };
    const outlines = () => { if (drawn && !SV.bare && !svWarmOutlinesOff) svOutlines(paneL, map, into, false); };
    try {
      const masked = svMask(svUncopiedPane(), map, k, {
        paint: () => { GLR.clearRGB(TH.planeRGB); if (!SV.bare) svPaperGrid(paneL, false); into.open = true; colour(); },
        after: () => { if (!SV.bare) svPaperGrid(paneL, true); outlines(); },
      });
      if (!masked) { colour(); outlines(); }
    } finally { svCarryPre = pre; }
  }
  // the left pane, its frames' copies to the page (GLR.blit into its ctx) going nowhere: a warm draw of a frame that
  // copies itself (drawScene's), whose commands stay in the GL canvas, never waited on by a copy at rest
  const SV_NO_COPY = { save() {}, restore() {}, setTransform() {}, drawImage() {} };
  const svUncopiedPane = () => Object.create(paneL, { ctx: { value: SV_NO_COPY } });
  // the plane's graph paper as the steps view draws it past the colour plane (GLR.drawGrid; under: drawGrid's)
  const svPaperGrid = (pane, under) => GLR.drawGrid && GLR.drawGrid({ view: pane.view, dpr: pane.dpr, plane: TH.planeRGB, minor: GLR.hexRGB(TH.gridMinor),
    medium: GLR.hexRGB(TH.gridMedium), major: GLR.hexRGB(TH.gridMajor), axis: TH.axisRGB, unit: S.unit, unitAlpha: 0.55, under });
  // (the mask drawn in an idle moment where no mask job draws it: a key of another place, whose program has linked; tries
  // are not counted while the queue holds the scope shown's mask job or a rest job of a plane Play lands on, or waits on a
  // fence, as those jobs draw it)
  function svWarmMask(n, t0, key) {
    if (svWarmMaskKey() !== key || svWarmMaskDone() || !GLR.ok || !GLR.warmVariant) return;
    if (n > SV_WARM_TRIES) { svWarmMaskSig = key; return; }
    const queued = () => svInvFlushing || svInvJobs.some((j) => !j.scope && (j.mask || (j.land && j.u == null)));
    svWarmWhenIdle((m, t) => svWarmMask(queued() ? n : m, t, key), n, t0, () => {
      // (a key no longer shown, or the thread moving: these tries end, and svReady asks again at rest)
      if (svWarmMaskKey() !== key || svMoving()) { if (svWarmMaskAsked === key) svWarmMaskAsked = null; return true; }
      return svWarmMaskFlushing === key || svWarmMaskDone() || !!svWarmMaskDraw(key);
    });
  }
  // The glide's half-resolution colour layer drawn into its frame (GLR.layerDraw: invUp, no blending; Inside regions, the
  // colour alone written too), a state no frame at rest draws: the program linked and each variant drawn once before
  // ready (GLR.warmProg, GLR.warmVariant), as the first glide frame linked it otherwise, where links are not run in the
  // background a link of the main thread's (#3603). On the plane with a step; once a context (svWarmUpMade, which a
  // restored context clears) and counted in svReady's arrive part. In an idle moment as svWarmCarry's, once at a time for
  // a chain (svWarmUpAsked: its chainSig; svWarmWhenIdle drops the tries of a chain no longer shown, so another asks again)
  let svWarmUpMade = false, svWarmUpAsked = null;
  // (a test switch, __cmwSteps' invUpWarm: false leaves it out, and with it every warm of the upsample (svUpWarm)
  // and its term in svInvCount's draw unit)
  let svWarmUpOff = false;
  const svWarmUpDone = () => svWarmUpOff || svWarmUpMade || SV.surf !== 'plane' || nSteps() < 1 || !GLR.warmProg;
  const svWarmUpAsk = (t0) => {
    const sig = chainSig[nSteps()];
    if (svWarmUpDone() || svWarmUpAsked === sig || svMoving()) return;
    svWarmUpAsked = sig;
    svWarmUp(0, t0);
  };
  function svWarmUp(n, t0) {
    // (not needed now, as off the plane: the ask ends undrawn, so the plane asks again)
    if (svWarmUpDone()) { svWarmUpAsked = null; return; }
    if (n > SV_WARM_TRIES) { svWarmUpMade = true; return; }
    svWarmWhenIdle(svWarmUp, n, t0, () => {
      if (svWarmUpDone()) { svWarmUpAsked = null; return true; }
      if (svMoving()) { svWarmUpAsked = null; return true; }
      const up = GLR.warmProg({ name: 'invUp' });
      if (!up) return false;
      GLR.warmVariant(up, { blend: false, fence: false });
      GLR.warmVariant(up, { blend: false, mask: [true, true, true, false], fence: false });
      const made = () => { svWarmUpAsked = null; svWarmUpMade = true; };
      if (GLR.gpuDone) GLR.gpuDone().then(made, made); else made();
      return true;
    });
  }
