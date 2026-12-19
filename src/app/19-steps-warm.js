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
  // loaded example, an edit or a plane's first frame gets its programs first. The glide into the next plane and the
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
  // a press waits behind the gate (SV.gate) its job is put off, but for the plane that press lands on (svInvTier's tier 2),
  // whose job ready counts (svInvCount's first). Then the job draws the pipeline variants that frame draws in and no earlier frame makes, one at
  // a time (svRestVariants, GLR.warmVariant), and under Inside regions a coloured plane next to the one shown has a job
  // of its own for them (svRestPlotPlanes). Before those, under Inside regions, the regions' mask's
  // program of the planes a press lands on (svMaskJobs), which the landing's frame draws its regions with and the
  // glide's frames do not: part of svReady when Play lands on the colour plane (svInvMaskLand), else put off behind the
  // gate. A job's links and draw that started just before a press are still ahead of that press's frame in the GPU's
  // queue: they can delay its first frame, never what it shows.
  // Last, the scope not shown (svOtherScopeJobs), whose carried colour has programs of its own (Everywhere's tests no
  // shape: GLR.packShapes' whole): the plane shown at rest, then each part of the first glide, so a switch of scope at
  // rest links none of the programs its first frames draw with. Those jobs are no part of svReady either
  const SV_INV_WARM_MAX = 4;
  // (the left pane's stand-in for a NEWT frame's warm draw, the pane itself (its prototype, so its methods) but SV_WARM_NR_PX
  // device px square; warm: its roots pass
  // keeps to targets of its own, GLR.newtRoots' st.warm, and leaves the glide frames' roots as they were)
  const SV_WARM_NR_PX = 16;
  const svWarmPane = () => Object.create(paneL, { pw: { value: SV_WARM_NR_PX }, ph: { value: SV_WARM_NR_PX }, warm: { value: true } });
  // (the jobs left [{b, u, asked, scope, mask, land, plot}], u null for a plane's frame at rest (svRestWarmPlanes; plot: a
  // coloured plane's, svRestPlotPlanes), scope set for
  // the scope not shown, mask for a regions' mask's program (svMaskJobs', and svOtherScopeJobs' for the scope not shown)
  // and land for what Play lands on (svReady's: not put off behind the gate), for what svInvWarmKey names: the chain, the
  // surface, the scope, the colour plane, the colour style and the plane shown; svInvFlushing: a job's frame is still
  // running on the GPU; read by the test hooks; svInvQueuedAt: when the jobs were queued, 0 for the page's first queue;
  // svInvQueuedParked: the thread was parked between planes when they were; svInvGen: the queues made, whose last alone
  // goes on, svInvWarmNext)
  let svInvJobs = [], svInvWarmKey = null, svInvFlushing = false, svInvFlushJob = null, svInvQueuedAt = 0, svInvQueuedParked = false, svInvGen = 0;
  // (the place and chain the queue was made for: svInvKey but the series-reversion table's part, svInvPlaceKey, which a
  // table's arrival and its taking in change, 03-glide-rev.js)
  let svInvWarmPlace = null;
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_warm_rest_requeue_cmd.js) the queue (svInvGen) of each of the warm-up's last idle steps
  const svInvStepGens = [];
  // TEST-HOOK
  // (test hook: no jobs queued while set, and those left dropped; svReady's inverse part, which counts the jobs' glides,
  // built again)
  let svInvWarmOff = false;
  const svInvWarmOffSet = (on) => { svInvWarmOff = !!on; svInvStates = null; if (on) svInvJobs = []; };
  // when an edit last changed the chain shown, as svPrestart sees it: 0 for the chain the page opened with, which no edit
  // made, so its warm draw (svWarmCarry's t0) waits for input alone
  let svChainSeen = null, svChainAt = 0;
  function svChainChangedAt() {
    const sig = chainSig[nSteps()];
    if (sig !== svChainSeen) { svChainAt = svChainSeen === null ? 0 : performance.now(); svChainSeen = sig; }
    return svChainAt;
  }
  const svInvPlaceKey = () => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${Math.round(SV.g.x)}`;
  const svInvKey = () => `${svInvPlaceKey()}|${glideRevWarmKey()}:${glideRevKey()}`;
  // whether a prestart scheduled (timer: svPrestartTimer, 19-steps-view.js) holds ready: it is for a place the queue was
  // not made for (svInvWarmPlace; none made yet included). A series-reversion table's arrival or taking in is no new place
  // (svInvKey's part alone), and the timer always fires, so a reader that only peeks waits for it at most
  const svPrestartHolds = (timer) => !!timer && svInvWarmPlace !== svInvPlaceKey();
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
  function svInvMaskLand() {
    if (svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !paneL || !GLR.inverseRequest || nSteps() < 1 || !svMaskOn(SV.scope)) return false;
    const P = svPlanes(), j = svPlaneShown(P), last = P[P.length - 1];
    return P.length - 1 > j && svColoured(last) && !isDeriv(last);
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
  // plane (svInvMaskLand) the job is that landing's too: land, which svReady counts, on the last plane (b)
  function svMaskJobs(G) {
    if (!svMaskOn() || !GLR.inverseRequest || !G.length) return [];
    const P = svPlanes(), j = svPlaneShown(P), areas = visibleAreas();
    if (svInvMaskLand()) return [{ mask: true, land: true, b: P[P.length - 1] }];
    return svMaskDrawnAt(P[j + 1], areas) || svMaskDrawnAt(P[j - 1], areas) ? [{ mask: true }] : [];
  }
  // whether plane k's frame draws the regions of an earlier plane by the regions' mask's program (not across a d/dz step)
  const svMaskDrawnAt = (k, areas = visibleAreas()) => k != null && areas.some((x) => shapeStage(x) < k && !derivIn(shapeStage(x), k));
  // whether the glide M of a press from rest lands on a plane whose frame draws the regions' mask, Inside regions on the flat plane:
  // while that program links, its landing would wait for the rest of the link, so the press's wait counts it (svReady). G: the
  // steps the wait is for (a Play's first step, whose landing is the last of them, forward): the landing is the last of G, else M's end
  function svMaskLanding(M, G = null) {
    if (!M || svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !GLR.inverseRequest || !GLR.inverseWarmup || !svMaskOn()) return false;
    return svMaskDrawnAt(svLandingOf(M, G));
  }
  // the plane the glide M of a press from rest lands on (G: the steps its wait is for, a Play's first step, whose landing is
  // the last of them going forward; else M's end)
  const svLandingOf = (M, G = null) => { const P = svPlanes(); return P[G && G.length && M.to >= M.from ? P.indexOf(G[G.length - 1]) : Math.round(M.to)]; };
  // under Inside regions, the coloured planes either side of the one shown (the colour plane and those before it, no d/dz
  // step), whose frame at rest is the regions' mask over their colour plot: each a job of its own after the planes
  // svRestWarmPlanes gives, which warms that frame's variants (svRestVariants); [] where those jobs are off
  function svRestPlotPlanes() {
    if (svInvWarmOff || !svMaskOn() || SV.surf !== 'plane' || !lFlat() || !paneL || nSteps() < 1) return [];
    const P = svPlanes(), j = svPlaneShown(P);
    return [1, -1].map((d) => P[j + d]).filter((k) => k != null && svColoured(k) && !isDeriv(k));
  }
  // under Inside regions, the plots a glide out of the plane shown draws under its colour (svPlotsUnderFaded: of the plane
  // shown and those either side of it, the coloured ones, svWarmPlots's), and the plots' layer it keeps and draws back
  // (GLR.layerDraw's invUp, unblended), in the regions' mask's state, the colour alone written, which no frame at rest draws:
  // one job (under) for the press's first frames, of tier 2
  function svUnderJobs() {
    if (svInvWarmOff || !svMaskOn() || SV.surf !== 'plane' || !lFlat() || !paneL || nSteps() < 1) return [];
    const P = svPlanes(), j = svPlaneShown(P);
    return [P[j - 1], P[j], P[j + 1]].some((k) => k != null && svColoured(k)) ? [{ b: P[j], u: null, under: true }] : [];
  }
  // -> those plots' programs in that state, blended and not, and the layer's, unblended (GLR.warmVariant's [{ prog, st }]);
  // null while one of them is asked for and still links (GLR.warmProgState), so the job collects them again once it has; one
  // not asked for, skipped and counted (svVarsSkipped)
  function svUnderVariants() {
    const P = svPlanes(), j = svPlaneShown(P), RGB = [true, true, true, false], layer = { name: 'invUp' };
    const want = [P[j - 1], P[j], P[j + 1]].filter((k) => k != null && svColoured(k)).map((k) => ({ plot: svPlotSt(paneL, svColourMap(k)) }));
    const states = [...want, layer].map((w) => GLR.warmProgState(w));
    if (states.includes('pending')) return null;
    svVarsSkipped += states.filter((x) => x === 'none').length;
    const progs = new Set(want.map((w) => GLR.warmProg(w)).filter(Boolean)), up = GLR.warmProg(layer);
    return [...progs].flatMap((prog) => [{ prog, st: { mask: RGB, blend: true } }, { prog, st: { mask: RGB, blend: false } }])
      .concat(up ? [{ prog: up, st: { mask: RGB, blend: false } }] : []);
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
  // the warm-up's jobs queued again (svPrestartInv) at rest on a plane when they were made ready under another key and
  // either the queue was made while the thread was parked between two planes, or Inside regions (a table that lands or
  // is taken in, a view that leaves or enters a table's cover). Each frame looks (glideRevRest), and so does the
  // warm-up's idle step when it drops the jobs of a key that is no longer svInvKey's, with no frame drawn. Another key
  // reached otherwise (a plane or colour plane set, a style) is queued by its own prestart, or by svReady
  function svInvRequeue() {
    if (svMoving() || svInvJobs.length || svInvFlushing || svInvWarmKey === null) return;
    if (svInvWarmKey === svInvKey()) { svInvRequeueWin(); return; }
    if (!svInvQueuedParked && SV.scope !== 'in') return;
    svPrestartInv();
  }
  // The window a glide's carried meshes are keyed in at the scale of the source view (svSrcWin: taken again past
  // WIN_RETAKE_ZOOM), in steps of WIN_RETAKE_ZOOM: a zoom past one changes the meshes a glide's frame draws (#3671's route
  // 2), a pan or a smaller zoom does not. svInvWinKey: the one the warm-up's jobs were queued under
  let svInvWinKey = null;
  function svWarmWinKey() {
    const vb = viewBox(S.srcView);
    return Math.round(Math.log(Math.hypot(vb.x1 - vb.x0, vb.y1 - vb.y0) / 2) / Math.log(WIN_RETAKE_ZOOM));
  }
  // at rest under the jobs' own key, a window other than theirs (svWarmWinKey): the press's own glide's jobs (svInvTier's
  // tier 2) queued again, which ready's first counts, their carried meshes' frame drawn in the new window (svMeshWarm's key
  // has it); the rest of the queue is not, its programs and states being the window's own
  function svInvRequeueWin() {
    if (svInvWinKey === null || svInvWinKey === svWarmWinKey()) return;
    svInvWinKey = svWarmWinKey();
    const jobs = svInvGlides().map((g) => ({ b: g.b, u: g.u, asked: false })).filter((j) => svInvTier(j) === 2 && svInvQueued(j));
    if (!jobs.length) return;
    svInvJobs = jobs;
    svInvQueuedAt = performance.now();
    svInvGen++;
    svInvWarmNext(svInvGen);
  }
  // whether a job is queued: not one that warms nothing new (svInvWarmDone: the queue holds only work), but the regions'
  // mask's, whose work is its program's link, and the half job, which reads its own pipelines' state
  const svInvQueued = (j) => !!j.mask || !!j.half || !svInvWarmDone(j);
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
    svInvWarmPlace = svInvPlaceKey();
    svInvWinKey = svWarmWinKey();
    svInvQueuedParked = svParked();
    svInvGen++;
    // (the planes Play lands on are svReady's too, land: a press behind the gate waits for them; the plane before the one
    // shown is not)
    const glides = svInvGlides(), land = svInvLandOffsets(glides), landed = new Set(svRestWarmPlanes(land));
    svInvJobs = /** @type {any[]} */ (glides.map((g) => ({ b: g.b, u: g.u, asked: false }))).concat(svMaskJobs(glides), svUnderJobs(), svRestWarmPlanes([...new Set([1, ...land, -1])]).map((k) => ({ b: k, u: null, asked: false, land: landed.has(k) })),
      svRestPlotPlanes().map((k) => ({ b: k, u: null, plot: true })), svOtherScopeJobs(glides),
      svMaskOn() ? svRestWarmPlanes([0, 1, -1]).map((k) => ({ b: k, u: null, plain: true })) : []);
    // (svReady's list built again against these jobs: a plane they land on whose paths are not ready yet is late)
    svInvStates = null;
    // (a program that list counts not linked, while the jobs that would ask for it are memo-done: dropped since (a program
    // cache keeps so many) or not yet asked for under this key, so the memo no longer says what is warm: it is let go, and
    // every job is queued and asks again; else the queue holds only work, svInvQueued)
    if (svInvDone.size && GLR.inverseWarmup) { const inv = GLR.inverseWarmup(svInvList(null)); if (inv.done < inv.total) svInvDone.clear(); }
    svInvJobs = svInvJobs.filter(svInvQueued);
    // (where links are slow, the half-resolution upsample links with the glides' programs, as no pane's yet: the glide's
    // half-resolution colour layer would link it in its first frame, GLR.layerDraw)
    if (GLR.slowLinks && GLR.slowLinks() && GLR.prestart && glides.length) GLR.prestart(['invUp'], true);
    if (glides.length) svGlideExtraProgs();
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
  // (GLR's offView: the Play gate's count leaves them out)
  function svInvFrame(b, u, globe, scope) {
    const h = svInvPaths(b, u, globe ? 'globe' : 'flat', { r: null }, null, false, scope);
    if (!h) return null;
    const carry = svCarryStyle(svT()), offView = !!scope && scope !== SV.scope;
    return { h, sts: h.paths.map((p, i) => Object.assign(globe ? Object.assign({ viewKind: 'globe' }, svInvArg(paneL, p, h.list[i], carry), svGlideTie(b, u)) : svInvStateArg(h, i, b, u), { offView })) };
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
  // The pipeline variants plane b's frame at rest draws that no frame drawn before its landing makes: a renderer that
  // makes a draw's machine code at its first use in a state (llvmpipe: a fragment shader variant for each program, write
  // mask and blending; Metal: a render pipeline) holds the landing's frame for each one, in its copy to the pane: 1.5-2 s
  // on lavapipe with a cold shader cache (#3627). Only the states that frame draws in, each compile ~1 s there: Everywhere
  // the carried colour's inverse programs (f: svRestWarmFrame's) in the frames' own state; under Inside regions the frame is
  // the regions' mask's pass (svMask), which draws those programs, and the graph paper or a coloured plane's plot, with the
  // colour alone written, and the regions' mask's program (the tiling's inverse program at opacity 1) with the alpha alone.
  // A warmed inverse entry is warm (GLR.warmVariant), so a live frame draws it rather than leaving it out as cold.
  // -> [{ prog, st }], GLR.warmVariant's, of the programs that have linked
  // plain: the frames' own state of those programs and of the regions' mask's program instead, which under Inside regions
  // the landing never draws and other frames do (Everywhere's, a half-resolution colour layer's, a frame with no mask): the
  // idle work's last job of the plane shown and each next to it (svPrestartInv), after what a press waits for. null while
  // one of those programs is asked for and still links (GLR.warmProgState: the job collects them again once it has); one
  // not asked for, skipped and counted (svVarsSkipped)
  function svRestVariants(b, f, plain = false) {
    if (!GLR.warmProg || !GLR.warmVariant) return [];
    const RGB = [true, true, true, false], A = [false, false, false, true], mask = svMaskOn() && !plain, out = [];
    let pending = false;
    const add = (what, st) => { const s = GLR.warmProgState(what); if (s === 'pending') pending = true; else if (s === 'ready') out.push({ prog: GLR.warmProg(what), st }); else if (s === 'none') svVarsSkipped++; };
    const result = () => (pending ? null : out);
    if (plain) { for (const st of (f && f.sts) || []) add({ inv: st }, { blend: true }); add({ mask: 1 }, { blend: true }); return result(); }
    for (const st of (f && f.sts) || []) add({ inv: st }, mask ? { mask: RGB, blend: true } : { blend: true });
    if (!mask) return result();
    if (svColoured(b)) add({ plot: svPlotSt(paneL, svColourMap(b)) }, { mask: RGB, blend: false });
    else if (!SV.bare) add({ name: 'grid' }, { mask: RGB, blend: false });
    add({ mask: 1 }, { mask: A, blend: true });
    return result();
  }
  function svRestWarmDraw(b, f, into, inverseOnly) {
    const T = svT(), map = svBetween(svPlanes().indexOf(b)).map, pre = svCarryPre;
    let drawn = false;
    try {
      drawn = !!f.h && svDrawInverse(paneL, f.h.list, f.h.paths, T, into, f.nt ? 1 : null, null, null, b) === 'drawn';
      if (inverseOnly) return drawn;
      if (!drawn && !(GLR.carryOver && GLR.carryOver())) drawn = svCarryRegions(paneL, map, T, b, into, null);
      if (drawn && !SV.bare) svOutlines(paneL, map, into, false);
    } catch (e) {
      // (the landing's own frame draws it, and makes what this one did not)
      drawn = false;
    } finally { svCarryPre = pre; }
    return drawn;
  }
  // The frame of step b's glide at u that the inverse pass does not draw (svInvFrame null) is drawn by the carried meshes
  // (svRenderMoving's svCarryRegions). svMeshWarm(b, u) asks for the programs that frame draws them with, as
  // svCarryRegions picks them (GLR.carryProgsState, nothing drawn; asking starts those not started): below full opacity
  // the layers' (carryLayers and the variants that write the sheet key, which a frame whose sheets can tie at its start
  // draws with too, svCarryTies: the glide's tie at u first), and the colour style's Cauchy variants. 'pending' while one
  // links; once all have linked, the frame is drawn into a frame no pane shows, so the first draw with each, whose GPU
  // work a link alone does not do (a driver's pipeline for the draw), is made at rest: once for the frame's key
  // (svMeshDrawn, not kept when the draw waited on a program, frameStatus().pending), and again only when one of its
  // programs is another (linked again) -> 'drawn'. piece: the warm queue's (svInvWarmNext), which makes the frame's
  // pipeline variants first, one a step -> 'piece' while one goes. extra: more drawn into the frame once it is drawn
  // (svGlideExtra). Else 'none', as where the meshes draw nothing (no shape to carry, a
  // d/dz step), and with nothing drawn where the scratch entries the frame makes would put the map cache over its
  // budget (GLR.carryOver): the sweep would free them a second after the draw, so the glide's first frame makes them.
  // The left pane's count of pre-mapped draws and its last carried frame's plane stay the screen frame's
  // (svMeshDrawn: the key of each frame svMeshWarm drew, the chain, the scope, the colour style, the colour plane, b and
  // u and the window (svWarmWinKey), -> the programs it drew with; at most SV_MESH_DRAWN_MAX, the oldest dropped)
  const svMeshDrawn = new Map(), SV_MESH_DRAWN_MAX = 64;
  function svMeshWarm(b, u, piece = null, extra = null) {
    const list = svCarryShapes() || [];
    if (isDeriv(b) || !list.length || !GLR.carryProgsState || !GLR.drawRegion) return 'none';
    const map = svBetween(svPlanes().indexOf(b) - 1 + u, null).map, T = svT(), got = [];
    // (the ties under plane b's key: the glide's key at u has its window, the one svCarryTies reads)
    const layers = svOpacity() < 0.999 && !!GLR.carryLayers, ties = !layers && GLR.carryResolve && !svCarrySrc(map, T, list) ? svCarryTies(map, b, svSheetKey(b)) : 0;
    const state = GLR.carryProgsState(map, { peel: layers || !!ties, layers, carry: svCarryStyle(T), got });
    if (state !== 'ready') return state === 'pending' ? 'pending' : 'none';
    const key = `${chainSig[nSteps()]}|${SV.scope}|${T}|${S.dc}|${b}|${u}|${svWarmWinKey()}`, was = svMeshDrawn.get(key);
    if (was && was.length === got.length && was.every((p, i) => p === got[i])) return 'none';
    if (GLR.carryOver && GLR.carryOver()) return 'none';
    const pre = svCarryPre, read = svCarryRead;
    const draw = () => {
      GLR.begin(paneL.pw, paneL.ph);
      let d = false;
      try { d = svCarryRegions(paneL, map, T, b, { open: true }, null); } finally { svCarryPre = pre; svCarryRead = read; }
      if (d && extra) extra();
      return d;
    };
    if (piece && piece(draw)) return 'piece';
    let drawn = false;
    try { drawn = draw(); } catch (e) { drawn = false; }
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
  // (svInvSteps: the steps of the jobs' glides the list was built for, whose seed checks svInvCount counts)
  let svInvStates = null, svInvStatesKey = null, svInvLate = [], svInvSteps = [];
  const svInvListKey = () => `${svInvKey()}|${glideSeedGen()}|${svOpacity()}|${S.sheets ? 1 : 0}|${S.shapes.map((x) => `${x.id}:${x.kind}:${x.expr || ''}:${x.visible === false ? 0 : 1}:${shapeStage(x)}`).join(',')}`;
  function svInvList(G = null) {
    const key = svInvListKey();
    if (!svInvStates || svInvStatesKey !== key) {
      const globe = SV.surf === 'sphere', all = [], P = svPlanes(), G = svInvGlides();
      svInvSteps = [...new Set(G.map((g) => g.b))];
      for (const g of G) { const f = svInvFrame(g.b, g.u, globe); if (f) for (const st of f.sts) all.push({ b: g.b, st }); }
      const late = [], queued = (k) => svInvJobs.some((j) => j.land && j.u == null && !j.scope && j.b === k);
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
  // the window, which the check is keyed by and svInvKey is not, would otherwise wait for a job none queues)
  // M: the glide a press from rest starts: when it lands on a plane that draws the regions' mask (svMaskLanding), and that
  // program is linking though the list no longer names it, one more unit not done, so the glide waits for the link its landing
  // would otherwise wait for. mask: 1 while the regions' mask's program links and the list or the landing counts it: one unit
  // with nothing counted inside it, which the Play gate's ring shows as unknown (svGateFill) once it is all that is left
  // half: 1 while a program the jobs drew asked for its half-resolution pipelines (GLR.wantHalfSince) and they are not
  // built (GLR.inverseHalfCold): one unit with nothing counted inside it, built by the queue's half job (svHalfJob), which
  // this queues once the rest of the part is done (no job's program still links), unless peek (svReady's), at rest (a glide
  // that started before they were built draws full resolution, and they are built once it ends)
  // first: 1 while a job of tier 1 or 2 (svInvTier: the regions' mask's program, and what a press draws first) is queued or
  // its frame still runs on the GPU: one unit with nothing counted inside it, in ready (with M or without), never in rest, so
  // every program and state the press's first frame draws is warm when ready reads true, but the one compile in flight
  // whether a job of tier 1 or 2 is left: queued (jobs) or its frame still running on the GPU (flush), each job's tier by
  // tier (svInvTier), but a queued job that warms nothing new (done(j): svInvWarmDone); svInvCount's first
  // (test/t_sv_first.js)
  const svInvFirstLeft = (jobs, flush, tier, done = /** @type {((j: any) => boolean) | null} */ (null)) => [flush, ...jobs.filter((j) => !(done && done(j)))].some((j) => !!j && tier(j) <= 2);
  // The warm jobs done, by what fixes the states their draws make (svInvDoneKey: the chain, the surface, the scope, the
  // colour plane, the style, half resolution, and the job's plane, place and kind): a job queued again under the same key
  // warms nothing new, so first does not count it (rvC 7793964074). The window is no part of it: a zoom moves the meshes,
  // which first does not guarantee. A job whose collectors skipped a program not asked for (svVarsSkipped: job.skipped) is not
  // kept: that program may link later, and the job queued again then has it to warm. Kept to SV_INV_DONE_MAX keys
  const SV_INV_DONE_MAX = 512;
  let svVarsSkipped = 0;
  const svInvDone = new Set();
  const svInvDoneKey = (j) => [chainSig[nSteps()], SV.surf, SV.scope, svT(), S.dc, svHalfCan(), j.b, j.u, j.mask ? 'mask' : j.under ? 'under' : j.plot ? 'plot' : j.layer ? 'layer' : j.half ? 'half' : j.seed ? 'seed' : '', j.scope || '', !!j.plain].join('|');
  const svInvWarmDone = (j) => svInvDone.has(svInvDoneKey(j));
  function svInvCount(G, M = null, peek = false) {
    const list = svInvList(G), inv = GLR.inverseWarmup(list), late = svInvLate.filter((k) => !G || G.includes(k)).length;
    // (no seed unit while the warm-up is off, the test hook's svInvWarmOff: svInvGlides names no glide then, so
    // svInvSteps is empty; a glide pressed before its check is done is the carried meshes' to its end, glideMeshWhy)
    const steps = svInvSteps.filter((b) => !G || G.includes(b)), seed = glideSeedLeft(steps);
    const listed = list.includes(SV_INV_MASK), landing = !!M && !listed && svMaskLanding(M, G);
    const mask = (listed || landing) && GLR.inverseWarmup([SV_INV_MASK]).pending > 0 ? 1 : 0;
    const half = GLR.inverseHalfCold && GLR.inverseHalfCold() > 0 ? 1 : 0;
    const first = svInvFirstLeft(svInvJobs, svInvFlushJob, svInvTier, svInvWarmDone) ? 1 : 0;
    if (seed) svSeedJob(steps);
    if (half && !peek && inv.done === inv.total && !late && !seed && !mask) svHalfJob();
    return late || seed || mask || half || first ? { done: inv.done, total: inv.total + late + seed + (landing ? mask : 0) + half + first, mask, half, first } : inv;
  }
  // A glide's hold (svHolds): whether it may begin its programs' links now. Where they compile in the background
  // (KHR_parallel_shader_compile), at once; else a link blocks the page until it returns, so a play's hold begins them
  // only once its waiting cue has been on the screen for a frame (svHoldWaitTick's presented)
  const svHoldStart = () => !!GLR.parallelCompile || !SV.play || !!(SV.hold && SV.hold.presented);
  // whether the inverse program of state st (svInvStateArg's) is one a hold waits for: linking, or not begun
  const svHoldWaits = (st) => { const s = GLR.inverseState(st); return s === 'pending' || (s === 'none' && GLR.inverseWarmup([st]).done === 0); };
  // 1 when the last frame drawn at glide frame g's place had its inverse pass answer pending (svGlideRec's reason) and a
  // link's fence is pending (GLR.linkPending, where links do not run in the background; every fence settles, so the hold
  // ends):
  // the pass draws with programs the hold's own states do not name, and its fallback, the carried meshes, would draw that
  // place from a key the links have not given yet (#3428's wrong picture, #3630); else 0
  // a scrub's frame (no glide or play) whose own inverse pass answered pending (why.r) while a program links: plane a's
  // exact picture at rest (svCarryExact), as its hold draws from the next frame on (svHoldPass), not the carried meshes,
  // which would draw the place from a key the links have not given yet (#3428, #3630) -> whether it drew
  function svPassStandIn(pane, a, T, frame, why) {
    if (why.r !== 'inverse pass pending' || svMotion() || svColoured(a)) return false;
    if (!((!!GLR.linkPending && GLR.linkPending()) || GLR.pendingLinks > 0)) return false;
    const own = svInvPaths(a, null, 'flat', { r: null }), drew = !!own && svCarryExact(pane, a, T, frame, own);
    // (the glide's record says so: the place is not drawn, plane a is, stand)
    if (drew && svGlideRec) svGlideRec.stand = true;
    return drew;
  }
  // (svHoldPass: whether svHolds' last answer counted it, so a held scrub draws the plane before, not its place)
  let svHoldPass = false;
  function svHoldPassWaits(g) {
    const r = svGlideRec;
    svHoldPass = !!r && r.b === g.b && r.u != null && Math.abs(r.u - g.u) <= 1e-9 && r.reason === 'inverse pass pending'
      && !!GLR.linkPending && GLR.linkPending();
    return svHoldPass ? 1 : 0;
  }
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
  // a layer job for a glide job's place (svInvWarmNext's job.layer), queued after the glides' jobs, ahead of those a press
  // waiting behind the gate puts off
  function svLayerJob(job) {
    const i = svInvJobs.findIndex((j) => (j.u == null && !j.seed) || j.scope || j.layer);
    svInvJobs.splice(i < 0 ? svInvJobs.length : i, 0, { layer: true, b: job.b, u: job.u });
  }
  // the half job: the half-resolution pipelines the programs asked for (svInvCount's half, a layer job's bands;
  // GLR.warmInverse(true)), built in the queue's turn once no program svReady counts still links, after the jobs of svReady's
  // own programs and ahead of the rest (the scope not shown's, the layer jobs, the frames at rest no glide lands on); queued
  // once, and the queue started when it was idle (one job in flight)
  // (whether a program svReady's inverse part counts still links, its half unit aside: the half job waits, the jobs behind it
  // going on meanwhile; while a press waits behind the gate, the part the gate counts, its glides' alone (SV.gate.G), as the
  // jobs it puts off, svInvPutOff, wait for it)
  const svInvLinking = () => {
    const inv = svReady(null, true, SV.gate && SV.gate.G ? SV.gate.G : null).parts.inverse;
    return !!inv && inv.done + (inv.half || 0) < inv.total;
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
  // whether job waits while a press waits behind the gate (SV.gate): the scope not shown's, a layer job (svLayerJob), a
  // plane's frame at rest that no glide the jobs make ready lands on (land), and, for a wait for the glides through steps G
  // (SV.gate.G, a step's press or a play's first), a job of a step outside G other than the regions' mask and the half job,
  // which svInvList and svInvCount count for any G (a seed job waits as its step's glide jobs do)
  // whether job is the regions' mask's, its program asked for and still linking: the jobs after it go on meanwhile
  const svInvMaskWaits = (job) => !!job.mask && !!job.asked && GLR.inverseRequest(1, SV.surf === 'sphere' ? 'globe' : 'flat', true) === 'pending';
  const svInvPutOff = (job) => !!SV.gate && !job.half && svInvTier(job) === 3 && (!!job.scope || !!job.layer || (job.u == null && !job.land && !job.seed) || (!!SV.gate.G && !job.mask && !SV.gate.G.includes(job.b)));
  // The idle queue's one order (#3627, #3630, #3668): its jobs go by tier, then in their queue order, the scope shown's
  // frames in their states before the frames' own states of the planes next to it (plain) within tier 3. -> the tier of job:
  // 1, the regions' mask's program (mask); 2, what a press from the plane shown draws first: at rest, each place of the glide
  // out of it into the next plane ({b: P[j + 1], u}) and the frame at rest of a plane Play lands on (land); while a press
  // waits behind the gate (SV.gate), its own: each place of its glides (SV.gate.G), unless all its frames are to be drawn
  // ahead (SV.gate.A: the fill draws those places itself; a fill cut to play live puts them back in tier 2), and the frame
  // at rest of the plane it lands on (svLandingOf), which its last frame draws live, the scope shown's; 3, the rest
  function svInvTier(job) {
    if (job.mask) return 1;
    if (job.under) return 2;
    if (job.scope || job.layer || job.half || job.plain || job.plot) return 3;
    const g = SV.gate;
    if (g && g.M) return (job.u != null ? !g.A && !!g.G && g.G.includes(job.b) : job.b === svLandingOf(g.M, g.G)) ? 2 : 3;
    if (job.u != null) { const P = svPlanes(); return job.b === P[svPlaneShown(P) + 1] ? 2 : 3; }
    return job.land ? 2 : 3;
  }
  // whether a warm-up's draw is still on the GPU: a pipeline variant's (GLR.warmPending) or the idle queue's frame
  // (svInvFlushing). The frames nothing asked for wait for it (warmDefers): their copy to the pane would wait for it.
  const svWarmFencing = () => svInvFlushing || (!!GLR.warmPending && GLR.warmPending());
  // whether a warm draw goes in pieces: once the gauge reads ready. Before it a press waits behind the gate (SV.gate) for
  // the warm-up whatever is on the GPU, and a frame's whole batch lets the renderer build its pipelines together (on
  // lavapipe, one at a time took about 6 s more before ready); after it, a press waits behind one piece at most
  const svWarmSplit = () => !!GLR.warmRecord && svReady(null, true).ready;
  // a promise settled once busy() is false, looked at every SV_WARM_FREE_MS; svWarmFree: once no warm-up's draw is on the
  // GPU (svWarmFencing)
  const SV_WARM_FREE_MS = 8;
  const svWarmUntil = (busy) => /** @type {Promise<void>} */ (new Promise((res) => {
    const look = () => { if (busy()) setTimeout(look, SV_WARM_FREE_MS); else res(); };
    look();
  }));
  const svWarmFree = () => svWarmUntil(svWarmFencing);
  // Where links do not run in the background, an inverse program's link status, or that of a program the warm-up asks
  // for by name, is read once a fence after its link has signalled (07-inverse-api.js, linkFence): a warm draw submitted
  // while that fence is pending is queued ahead of the next link, and so ahead of ready (0.8 s of ready on lavapipe,
  // #3630). The warm-up submits no draw while one is pending (GLR.linkPending); an ask, which starts a link, goes on
  const svWarmLinkHeld = () => !!GLR.linkPending && GLR.linkPending();
  // whether a warm draw waits: one on the GPU at a time, whole or a piece, whoever made it (svWarmFencing), and none while
  // a link fence is pending (svWarmLinkHeld). svWarmIdle: a promise settled once none waits
  const svWarmBusy = () => svWarmFencing() || svWarmLinkHeld();
  const svWarmIdle = () => svWarmUntil(svWarmBusy);
  // A job's states as no pane's (offView), which its asks and its looks at their programs use: no frame shown draws them,
  // so their links tell the app nothing. Asked for as a pane's, a link that lands at rest has GLR.onReady draw both panes
  // again, and that frame's copy to its pane waits on the GPU for the job's draw ahead of it, an input with it (#3630).
  // The job's draw asks for them as its frame's own.
  // The states the press's own glide's moving frames draw that no other warm draw makes, drawn into its job's frame (the
  // inverse pass's or the carried meshes', svMeshWarm's), which the job fences once (warmVariant's fence false): the grid
  // under the carried colour (GLR.drawGrid's st.under: ONE_MINUS_DST_ALPHA, ONE), and, where those frames can be drawn at
  // half resolution (svHalfCan), the upsample of their colour layer (GLR.layerDraw: invUp, no blending; the colour alone
  // under Inside regions too). job: a glide job; nothing for one of another tier than 2
  function svGlideExtra(job) {
    if (svInvTier(job) !== 2 || !GLR.warmProg) return;
    const { grid, up } = svGlideExtraProgs();
    if (grid) GLR.warmVariant(grid, { blend: [SV_GL_ONE_MINUS_DST_ALPHA, SV_GL_ONE], fence: false });
    if (up) GLR.warmVariant(up, { blend: false, fence: false });
    if (up && svMaskOn()) GLR.warmVariant(up, { blend: false, mask: [true, true, true, false], fence: false });
  }
  // the programs svGlideExtra draws with, {grid, up}, each null until it has linked: GLR.warmProg's first ask starts its
  // link as no pane's, which no ask waits for (svPrestartInv asks when it queues the glides' jobs, so their draws find
  // them linked, the jobs held meanwhile by the link's fence, svWarmLinkHeld)
  function svGlideExtraProgs() {
    return {
      grid: !SV.bare && GLR.warmProg ? GLR.warmProg({ name: 'grid' }) : null,
      up: svHalfCan() && GLR.warmProg ? GLR.warmProg({ name: 'invUp' }) : null,
    };
  }
  // whether svGlideExtra's programs are still to link: asked for (svGlideExtraProgs, whose first ask starts a link) and
  // one of them not linked while a link's fence is pending (GLR.linkPending); one that failed to link has none pending,
  // and its frame leaves it out
  function svGlideExtraLinks() {
    const { grid, up } = svGlideExtraProgs();
    return ((!SV.bare && !grid) || (svHalfCan() && !up)) && !!GLR.linkPending && GLR.linkPending();
  }
  // (WebGL's blend factors, for warmVariant's states)
  const SV_GL_ONE = 1, SV_GL_ONE_MINUS_DST_ALPHA = 0x0305;
  const svInvOff = (sts) => sts.map((x) => Object.assign({}, x, { offView: true }));
  // (gen: the queue's, svInvGen; a step of an earlier queue ends it, so two queues of one key never both go on)
  // (soon: at once, not in an idle moment: the next piece of a job whose last one the GPU has just run, so the GPU does not
  // wait between two pieces)
  let svInvNetBusy = false;
  function svInvWarmNext(gen = svInvGen, soon = false) {
    if (gen !== svInvGen) return;
    // (the queue empty: ready read once as no peek does, which queues the place again where its programs are still short
    // (svReady's svPrestartInv). svReady queues again only on a read that is no peek, and at rest the only readers may be
    // peeks (the test hooks' ready, svFullWarm's poll): a program the list counts would then be left with no job to ask for
    // it, ready never true. Guarded against re-entry (svInvNetBusy: not again from inside that read, whose queue may be empty
    // too), so it runs once per empty exit and cannot loop. The queue holds only work (svInvQueued), so a place whose programs
    // are short has its jobs queued again on the next read that is no peek; this read covers a place where none comes, a
    // reader that only peeks)
    if (!svInvJobs.length) {
      if (!svInvNetBusy) {
        svInvNetBusy = true;
        try { svReady(null); } finally { svInvNetBusy = false; }
        if (svInvJobs.length) return;
      }
      glideRevWarmed();
      svFullWarm();
      return;
    }
    const key = svInvWarmKey, again = () => svInvWarmNext(gen);
    (soon ? (f) => f() : svIdle)(() => {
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
      const failed = svReady(null, true).failed;
      if (failed) { svInvJobs = []; requestRender('L'); return; }
      if (key !== svInvKey()) { svInvJobs = []; svReady(null); svInvRequeue(); return; }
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
      const now = performance.now();
      if (!svReady().rest) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      const wait = SV.gate ? 0 : Math.max(svInvQueuedAt, lastInputT) + SV_WARM_IDLE_MS - now;
      if (wait > 0) { setTimeout(again, Math.max(wait, SV_INV_WARM_AGAIN_MS)); return; }
      // (by tier, svInvTier, then the queue's order, the frames' own states last within tier 3: of the jobs a press waiting behind
      // the gate does not put off, svInvPutOff, but the regions' mask's while its program links, svInvMaskWaits, and a job
      // whose programs still link, until its retryAt)
      let at = -1, rank = Infinity;
      svInvJobs.forEach((j, i) => { const k = svInvTier(j) * 2 + (j.plain ? 1 : 0); if (k < rank && !svInvPutOff(j) && !(j.half && svInvLinking()) && !svInvMaskWaits(j) && !(j.retryAt > now)) { rank = k; at = i; } });
      if (at < 0) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
      const job = svInvJobs[at], globe = SV.surf === 'sphere', T = svT(), done = () => {
        const i = svInvJobs.indexOf(job);
        if (i >= 0) svInvJobs.splice(i, 1);
        if (job.skipped) return;
        if (svInvDone.size >= SV_INV_DONE_MAX) svInvDone.clear();
        svInvDone.add(svInvDoneKey(job));
      };
      // (the next step once the GPU has run what this one submitted: p, a warm fence's promise (GLR.warmFence's,
      // GLR.warmVariant's: polled, never waited on, settled at warmFenceCap with a warning where a driver hangs); meanwhile the job's frame is in flight, svInvFlushJob, which ready's first counts, and the
      // frames nothing asked for wait for it, svWarmFencing)
      // (a job past its ask, or one that asks nothing and draws: none while a warm draw or a link fence is pending,
      // svWarmBusy)
      if (!job.mask && (job.asked || job.half || job.layer || job.under || job.plot) && svWarmBusy()) {
        svWarmIdle().then(() => svInvWarmNext(gen, true));
        return;
      }
      const flush = (p, now = false) => { svInvFlushing = true; svInvFlushJob = job; p.then(() => { svInvFlushing = false; svInvFlushJob = null; svInvWarmNext(gen, now); }); };
      // (the job's frame recorded once, job.rec (GLR.warmRecord: nothing drawn), then its next pipeline variant made alone,
      // one fence a step (GLR.warmReplay), before the frame is drawn whole, which then builds none, svWarmPiece's way) ->
      // whether a variant went
      const piece = (draw) => {
        if (!svWarmSplit()) return false;
        // (one warm draw on the GPU at a time, whoever made it: svWarmPiece's too)
        if (svWarmFencing()) { svWarmFree().then(() => svInvWarmNext(gen, true)); return true; }
        if (!job.rec) job.rec = GLR.warmRecord(draw);
        const v = job.rec.shift();
        if (!v) return false;
        flush(GLR.warmReplay(v), true);
        return true;
      };
      // (the half job, svHalfJob: kept while the upsample still links, GLR.warmInverse building nothing yet; then the next job
      // once the GPU has run the warm draws)
      if (job.half) {
        if (GLR.warmInverse(true)) warmRedraw('L');
        if (GLR.inverseHalfCold() > 0) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        done();
        if (GLR.warmFence) { flush(GLR.warmFence()); return; }
        again();
        return;
      }
      // (the regions' mask's program, on the surface shown: asked for until it has linked, as no pane's yet; then, the
      // scope shown's, asked for as a pane's, so its first draw is made at this quiet moment (scheduleWarm) and not in the
      // landing's frame, which would draw a stand-in until it was)
      if (job.mask) {
        const kind = globe ? 'globe' : 'flat';
        if (GLR.inverseRequest(1, kind, true) === 'pending') { job.asked = true; setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        if (!job.scope && GLR.inverseRequest(1, kind) === 'ready' && GLR.inverseColdWaiting) scheduleWarm(0);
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
        done();
        if (GLR.warmFence) { flush(GLR.warmFence()); return; }
        again();
        return;
      }
      // (a plane's frame at rest: its inverse programs asked for, then, once none links, the frame drawn and flushed; then its
      // pipeline variants (svRestVariants, a coloured plane's alone under Inside regions, job.plot), one at a time, each
      // submitted once the GPU has run the one before (GLR.warmVariant's fence): a frame that has to wait for the GPU, an
      // input's, waits for one compile at most. Under Inside regions, once the regions' mask's program has linked. The
      // frame's layer of later planes' regions first, svRestLayerJob)
      if (job.u == null) {
        const r = job.plot || job.under ? null : glideRevWarmJob(() => svRestWarmFrame(job.b, job.scope));
        if (r && !job.asked) { if (r.sts.length) GLR.inverseWarmup(svInvOff(r.sts), { start: true }); job.asked = true; again(); return; }
        if (r && svInvOff(r.sts).some((x) => GLR.inverseState(x) === 'pending')) { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        // (and the layer of later planes' regions that its rest frame draws by the inverse pass, svRestPullLayer's)
        if (r && !job.scope && svRestLayerWants(job.b) && svRestLayerJob(job.b) === 'pending') { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
        // (the frame drawn whole into a frame no pane shows, but under Inside regions, whose landing draws the mask's states
        // alone: the frames' own state of its programs would be one more compile of each, which that frame never draws)
        const whole = !job.drew && !job.plain && r && !(svMaskOn() && !job.scope);
        if (whole && piece(() => svRestWarmDraw(job.b, r, { open: false, offView: !!job.scope }, !!job.scope))) return;
        if (!job.drew && !job.plain) {
          job.drew = true;
          if (r && !(svMaskOn() && !job.scope) && glideRevWarmJob(() => svRestWarmDraw(job.b, r, { open: false, offView: !!job.scope }, !!job.scope)) && GLR.warmFence) { flush(GLR.warmFence()); return; }
        }
        if (!job.scope && !job.vars) {
          // (the regions' mask's program asked for as no pane's yet, as its own job asks: a link the gauge does not count; the
          // plots' job, which draws none of it, goes on)
          if (!job.under && svMaskOn() && GLR.inverseRequest && GLR.inverseRequest(1, 'flat', true) === 'pending') { setTimeout(again, SV_INV_WARM_AGAIN_MS); return; }
          svVarsSkipped = 0;
          job.vars = job.under ? (GLR.warmProg && GLR.warmVariant ? svUnderVariants() : []) : svRestVariants(job.b, r, !!job.plain);
          job.skipped = (job.skipped || 0) + svVarsSkipped;
          // (a program it wants still links: nothing kept, the variants collected again once it has, the jobs after it going on
          // meanwhile: the pick passes over it until retryAt)
          if (job.vars === null) { job.retryAt = performance.now() + SV_INV_WARM_AGAIN_MS; again(); return; }
        }
        const v = job.vars && job.vars.shift();
        if (v) { flush(GLR.warmVariant(v.prog, v.st)); return; }
        done();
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
        // pass's, svStagedLayer's: a layer job for them once the frame is done; a tier-2 glide's waits while svGlideExtra's
        // programs link)
        const m = svInvTier(job) === 2 && svGlideExtraLinks() ? 'pending' : !globe && !job.scope ? glideRevWarmJob(() => svMeshWarm(job.b, job.u, piece, () => svGlideExtra(job))) : 'none';
        if (m === 'piece') return;
        if (m === 'pending') next = SV_INV_WARM_AGAIN_MS;
        else {
          done();
          if (!globe && !job.scope) svLayerJob(job);
          if (m === 'drawn' && GLR.warmFence) { flush(GLR.warmFence()); return; }
        }
      } else if (!job.asked) { GLR.inverseWarmup(svInvOff(f.sts), { start: true }); job.asked = true; }
      else {
        const st = svInvOff(f.sts).map((x) => GLR.inverseState(x)), w = GLR.inverseWarmup(f.sts);
        // (and, a tier-2 glide's, while svGlideExtra's programs link)
        if (st.includes('pending') || w.done < w.total || (svInvTier(job) === 2 && svGlideExtraLinks())) next = SV_INV_WARM_AGAIN_MS;
        else {
          const all = !globe && st.every((x) => x === 'ready'), pane = h.paths.some((q) => q.inv && q.inv.nr) ? svWarmPane() : paneL;
          // (the frame into a frame no pane shows: its carried colour, then its outlines over it, the scope shown's; the glide
          // frame would build their pass's scratch and pipeline otherwise; the scope shown's job draws them for the scope not
          // shown) -> whether the colour was drawn
          const draw = () => {
            const warmFrame = { open: false, offView: !!job.scope };
            const drawn = glideRevWarmJob(() => svDrawInverse(pane, h.list, h.paths, T, warmFrame, job.u, null, null, job.b)) === 'drawn';
            if (drawn && !SV.bare && !job.scope) { try { svOutlines(pane, svBetween(svPlanes().indexOf(job.b) - 1 + job.u).map, warmFrame, false); } catch (e) { /* the glide frame draws them */ } }
            if (drawn) svGlideExtra(job);
            return drawn;
          };
          // (first its pipeline variants, one a step, the job kept in the queue)
          if (all && piece(draw)) return;
          done();
          // (then the frame drawn whole, its commands flushed, and the next job only once the GPU has run them: left in the
          // queue they would run in the first glide frame's copy to its pane)
          if (all) {
            let drawn = false;
            try { drawn = draw(); } catch (e) { drawn = false; }
            // (then a layer job, which draws the pulled-back regions' bands and asks for the half-size pipelines their coarse
            // draws use, so the first glide's frames do not refuse them; queued after the glides' jobs, ahead of those a press
            // waiting behind the gate puts off. This frame's own draws use none: its colour is drawn whole, and the glide's half
            // frames into the pane's own target, svHalfColour)
            if (drawn && !job.scope) svLayerJob(job);
            if (drawn && GLR.warmFence) { flush(GLR.warmFence()); return; }
          }
        }
      }
      if (next) setTimeout(again, next); else again();
    });
  }
  // The full variants of the carried inverse programs (#3065): the lean variant draws for the plans it admits (GLR.leanExtra), and a plan that
  // leaves it (a box range kind, a shape other than a formula) would find the full program missing and draw the stand-in until it has linked.
  // They are the idle work's last tier: one idle moment at a time asks GLR.warmFullVariants for the next full twin, one link in flight overall,
  // and only once everything ahead of them is done: the queue's jobs (svInvJobs, the half job among them, and a frame's fence, svInvFlushing),
  // the gauge full, and the programs svReady counts linked (svInvLinking). Nothing runs while the thread moves, a glide, a Play
  // or a hand-over fade runs (svHandFading), input is coming or a formula is typed. The rest of what stands ahead holds them back
  // at most SV_FULL_WARM_WAIT_MS, so one that never ends
  // cannot starve them: a program the gauge does not count still linking (GLR.pendingLinks), a first-press warm draw not yet made (svWarmCarry,
  // svWarmLand, svWarmPlots: svWarmDrawsWait). A probe's frames (svAheadProbing) hold them back as long as they run. A linked twin is handed
  // to the cold-program warm-up, which draws it once. It counts in no part of svReady: nothing a pane shows waits for it
  const SV_FULL_WARM_WAIT_MS = 30000;
  let svFullWarmOn = false;
  // whether a warm draw svPrestart asks for is still to be made for the chain, place and pane shown (each one's own early return)
  const svWarmDrawsWait = () => {
    const sig = chainSig[nSteps()];
    return !!((GLR.drawRegion && nSteps() >= 1 && !derivIn(0, 1) && svWarmSig !== sig)
      || (SV.surf === 'land' && svPlanes().length >= 2 && svWarmLandSig !== svWarmLandKey())
      || (SV.surf === 'plane' && GLR.warmColorPlot && svWarmPlotsSig !== svWarmPlotsKey()));
  };
  // the queue ahead of the full variants, by what holds them back (ready: the gauge, read by the caller)
  const svFullWarmBusy = () => interacting() || svMoving() || svGliding() || svHandFading() || typingHold() > 0;
  const svFullWarmAhead = (ready) => ({
    jobs: svInvJobs.length > 0 || svInvFlushing, ready, linking: svInvLinking(), pending: GLR.pendingLinks > 0, warm: svWarmDrawsWait(),
    probe: !!svAheadProbing, busy: svFullWarmBusy(),
  });
  function svFullWarm() {
    if (svFullWarmOn || !GLR.warmFullVariants) return;
    svFullWarmOn = true;
    let since = 0;
    const step = () => svIdle(() => {
      const again = () => setTimeout(step, SV_INV_WARM_AGAIN_MS);
      // (the queue's own steps have not ended: it calls svFullWarm again when its jobs are done)
      if (svInvJobs.length || svInvFlushing) { svFullWarmOn = false; return; }
      // (cheapest first: before the gauge is full, one svReady pass and nothing else; none while the thread moves)
      const ready = !svFullWarmBusy() && svReady(null, true).ready;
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
  // its commands sent behind a warm fence (GLR.warmFence), never waited on. GLR.drawLandWarm draws it on grids of its own, so the rest
  // frame's grids, refinement and records stay as they are, and what render3D sets for the screen is put back after it:
  // the camera's fit (cam's and its tweens' distance, CAM3's) and render3D.linear. Not while the pane draws a stand-in
  // (render3D.standIn: its programs are still linking). Once a chain, place, order, look and pane (svWarmLandSig)
  const SV_WARM_LAND_CELLS = 32, SV_WARM_LAND_U = 0.3;
  // the warm draws svPrestart asks for (t0: when an edit last changed the chain, svChainChangedAt): the region meshes'
  // carried colour (svWarmCarry), the Landscape's glide frame (svWarmLand) and the colour plots' glide states (svWarmPlots)
  const svWarmDraws = (t0) => { svWarmCarry(0, t0); svWarmLand(0, t0); svWarmPlots(0, t0); };
  let svWarmLandSig = null;
  const svWarmLandKey = () => JSON.stringify([chainSig[nSteps()], SV.g.x, homAll(), S.sheets, S.height, svT(), svOpacity(), paneL ? [paneL.pw, paneL.ph] : 0]);
  function svWarmLand(n, t0) {
    if (SV.surf !== 'land' || svWarmLandSig === svWarmLandKey() || n > SV_WARM_TRIES || !GLR.ok || svPlanes().length < 2) return;
    svWarmWhenIdle(svWarmLand, n, t0, () => {
      if (svWarmBusy()) return svWarmIdle();
      if (SV.surf !== 'land' || !lLand() || !render3D.box || render3D.standIn || !paneL || svMoving()) return false;
      if (!GLR.linked(['landCarryTF', 'landCarry'], { mode: 1 }) || !GLR.linked(['landCarryNrm', 'landCullTiles', 'landCullFlags'])) return false;
      const last = svPlanes().length - 1, from = Math.round(SV.g.x), to = homAll() ? (from < last ? last : 0) : from < last ? from + 1 : from - 1;
      const g = svBetween(Math.min(from, to) + SV_WARM_LAND_U * Math.abs(to - from), svSpanOf(from, to));
      const fit = [cam.dist, CAM3.dist, render3D.linear, camTweens.map((tw) => [tw.from.dist, tw.to.dist])];
      const put = () => { [cam.dist, CAM3.dist, render3D.linear] = fit; camTweens.forEach((tw, i) => { if (fit[3][i]) [tw.from.dist, tw.to.dist] = fit[3][i]; }); };
      // (its pipeline variants first, one a step, svWarmPiece)
      const piece = svWarmPiece('land', svWarmLandKey(), () => { try { render3D(paneL, svLandCopies(g, svLandCarryNow(g)), SV_WARM_LAND_CELLS); } finally { put(); } });
      if (piece) return piece;
      let info = null;
      try { info = render3D(paneL, svLandCopies(g, svLandCarryNow(g)), SV_WARM_LAND_CELLS); } catch (e) { info = null; }
      put();
      if (!info) return false;
      // (made once the GPU has run the frame's commands, its warm fence done; else drawn again, svWarmLand's next try)
      const key = svWarmLandKey();
      if (!GLR.warmFence) { svWarmLandSig = key; return true; }
      GLR.warmFence().then((done) => {
        if (done !== true) svWarmLand(n + 1, t0);
        else if (svWarmLandKey() === key) svWarmLandSig = key;
      });
      return true;
    });
  }
  // A warm draw made in pieces (#3630): a renderer that builds a pipeline at its first draw in a state builds every one a
  // frame first draws in a single batch on the GPU (2-16 s of them on lavapipe with a cold shader cache), and anything
  // queued behind it waits for the whole batch, a press's frame or a copy to a pane with it. svWarmPiece(name, key,
  // draw) records draw's pipeline variants once for name and key (GLR.warmRecord: nothing drawn) and makes the next one
  // alone (GLR.warmReplay) -> its promise, settled once the GPU has run it; null once none is left (or none could be
  // recorded), when the caller draws the frame whole, which then builds none. A frame waiting for the GPU waits for one
  // variant at most.
  const svWarmRecs = new Map();
  function svWarmPiece(name, key, draw) {
    if (!svWarmSplit()) return null;
    // (one warm draw on the GPU at a time, the idle queue's too: looked at again a little later)
    if (svWarmFencing()) return svWarmFree();
    let r = svWarmRecs.get(name);
    if (!r || r.key !== key) { r = { key, left: GLR.warmRecord(draw) }; svWarmRecs.set(name, r); }
    const v = r.left.shift();
    if (!v) { svWarmRecs.delete(name); return null; }
    return GLR.warmReplay(v);
  }
  // after a step of svWarmWhenIdle's (r: its answer): next as soon as a piece of it has run on the GPU (r a promise: the
  // next piece is submitted then, with no idle moment or timer between, so the GPU does not wait between two pieces), else
  // retry unless it is done (r true)
  function svWarmAfter(r, next, retry) {
    if (r && typeof r.then === 'function') r.then(next);
    else if (r !== true) retry();
  }
  // (t0: when an edit last changed the chain, svChainChangedAt; 0 for none)
  function svWarmCarry(n, t0) {
    const sig = chainSig[nSteps()];
    if (svWarmSig === sig || svWarmFlushing === sig || n > SV_WARM_TRIES || !GLR.ok || !GLR.drawRegion || nSteps() < 1 || derivIn(0, 1)) return;
    svWarmWhenIdle(svWarmCarry, n, t0, () => {
      if (svWarmBusy()) return svWarmIdle();
      const pane = paneL;
      const draw = () => {
        const r = shapeGPU(SV_WARM, { base: 2 });
        if (!r || !r.meshRes || !pane || !pane.view) return false;
        GLR.begin(pane.pw, pane.ph);
        const map = { mode: 1, hi: 1, t: 0.5 }, key = svSheetKey(1);
        return GLR.drawRegion(r.meshRes, { map, view: pane.view, dpr: pane.dpr, L: SV_CARRY_L, alpha: 1, pattern: 'carry', cell: 1, lines: false, carry: svCarryStyle(svT()), key, lim: 1e30 });
      };
      // (its pipeline variants first, one a step, svWarmPiece)
      const piece = svWarmPiece('carry', sig, () => { try { draw(); } finally { dropShapeGPU(SV_WARM.id); } });
      if (piece) return piece;
      let done = false;
      try { done = draw(); } catch (e) { done = false; }
      // the speck is no shape of the scene: its cache entry goes, or the line job's "every shape refined" never holds
      dropShapeGPU(SV_WARM.id);
      if (!done) return false;
      // (made once the GPU has run the draw's commands, its warm fence done (GLR.warmFence: polled, never waited on): left in
      // the queue of the GL canvas, which no pane shows, they would run in the next copy of that canvas to a pane, the
      // first glide frame's, and that frame would wait for the carried colour's machine code after all. A fence that settles
      // at its cap is no proof: the draw is made again, svWarmCarry's next try)
      const made = (done) => {
        svWarmFlushing = null;
        if (done !== true) { svWarmCarry(n + 1, t0); return; }
        if (chainSig[nSteps()] === sig) { svWarmSig = sig; svWarmAt = performance.now(); }
      };
      svWarmFlushing = sig;
      if (GLR.warmFence) GLR.warmFence().then(made); else made(true);
      return true;
    });
  }
  // the colour plot of map m in pane as the steps view draws it (GLR.drawColorPlot's st), with more's fields
  const svPlotSt = (pane, m, more) => Object.assign({ map: m, view: pane.view, dpr: pane.dpr, style: S.dc, sectors: S.sectors || 12,
    grid: dcGridStep(), plane: TH.planeRGB, ink: TH.inkRGB, dark: TH.dark, cauchy: null, alpha: 1, exact: true }, more);
  // The colour plots of the planes a glide from the rest plane draws (the plane and the two next to it, those coloured),
  // drawn once in the states a glide draws them in and the plane at rest does not (GLR.warmColorPlot: into one pixel of the
  // GL canvas, which no pane shows until a frame copies it), in an idle moment as svWarmCarry's: a renderer that builds a
  // pipeline at its first draw in a state builds it then, not in the glide's first frame, whose copy would wait for it
  // (#3531). Not while the view moves, nor while a program links: the links ready waits for go first, as the one idle
  // queue of #3065 has them. Made once its warm fence (GLR.warmFence) is done; once a chain, place, colour plane, look and pane
  // (svWarmPlotsSig)
  let svWarmPlotsSig = null;
  const svWarmPlotsKey = () => JSON.stringify([chainSig[nSteps()], SV.g.x, svT(), S.dc, S.sectors, dcGridStep(), TH.dark,
    paneL ? [paneL.pw, paneL.ph, paneL.dpr] : 0]);
  function svWarmPlots(n, t0) {
    if (SV.surf !== 'plane' || svWarmPlotsSig === svWarmPlotsKey() || n > SV_WARM_TRIES || !GLR.ok || !GLR.warmColorPlot) return;
    svWarmWhenIdle(svWarmPlots, n, t0, () => {
      if (svWarmBusy()) return svWarmIdle();
      if (SV.surf !== 'plane' || !paneL || !paneL.view || svMoving() || GLR.pendingLinks > 0) return false;
      const key = svWarmPlotsKey(), P = svPlanes(), x = Math.round(SV.g.x);
      const ks = [P[x - 1], P[x], P[x + 1]].filter((k) => k !== undefined && svColoured(k));
      const piece = ks.length ? svWarmPiece('plots', key, () => { GLR.begin(paneL.pw, paneL.ph); for (const k of ks) GLR.warmColorPlot(svPlotSt(paneL, svColourMap(k))); }) : null;
      if (piece) return piece;
      if (ks.length) {
        GLR.begin(paneL.pw, paneL.ph);
        if (!ks.map((k) => GLR.warmColorPlot(svPlotSt(paneL, svColourMap(k)))).every(Boolean)) return false;
      }
      // (made once its warm fence is done; one settled at its cap is drawn again, svWarmPlots' next try)
      const made = (done) => {
        if (done !== true) { svWarmPlots(n + 1, t0); return; }
        if (svWarmPlotsKey() === key) svWarmPlotsSig = key;
      };
      if (ks.length && GLR.warmFence) GLR.warmFence().then(made); else made(true);
      return true;
    });
  }
