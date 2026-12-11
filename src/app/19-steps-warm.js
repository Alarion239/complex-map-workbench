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
  // glide back come first, then Play's later glides in order to the last plane; at most SV_INV_WARM_MAX glide jobs a
  // rest, so a long chain links nothing more there. Any input puts the job off; anything svInvKey names changing drops
  // the rest, and svPrestart, which runs after such a change, queues them again.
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
  // rest links none of the programs its first frames draw with. Those jobs are no part of svReady either
  const SV_INV_WARM_MAX = 4;
  // (the left pane's stand-in for a NEWT frame's warm draw, the pane itself (its prototype, so its methods) but SV_WARM_NR_PX
  // device px square; warm: its roots pass
  // keeps to targets of its own, GLR.newtRoots' st.warm, and leaves the glide frames' roots as they were)
  const SV_WARM_NR_PX = 16;
  const svWarmPane = () => Object.create(paneL, { pw: { value: SV_WARM_NR_PX }, ph: { value: SV_WARM_NR_PX }, warm: { value: true } });
  // (the jobs left [{b, u, asked, scope, mask, land}], u null for a plane's frame at rest (svRestWarmPlanes), scope set for
  // the scope not shown, mask for a regions' mask's program (svMaskJobs', and svOtherScopeJobs' for the scope not shown)
  // and land for what Play lands on (svReady's: not put off behind the gate), for what svInvWarmKey names: the chain, the
  // surface, the scope, the colour plane, the colour style and the plane shown; svInvFlushing: a job's frame is still
  // running on the GPU; read by the test hooks; svInvQueuedAt: when the jobs were queued, 0 for the page's first queue)
  let svInvJobs = [], svInvWarmKey = null, svInvFlushing = false, svInvQueuedAt = 0;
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
  const svInvKey = () => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${Math.round(SV.g.x)}|${glideRevWarmKey()}:${glideRevKey()}`;
  // the index in planes P of the plane the thread is at
  const svPlaneShown = (P) => Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x)));
  // the glides the jobs make ready, [{b, u}]: each part of the glide into the next plane and of the glide back (the glides
  // › and ‹ play), then of Play's later glides in order to the last plane (each plane ahead's step glides into it), at
  // most SV_INV_WARM_MAX, so a cap reached cuts Play's later glides, never a step's; [] where there are no
  // jobs (the Landscape, which draws no frames between planes: a program linking there would redraw its pane after the
  // pane settled; no inverse programs; the test hook's warmInv: false)
  function svInvGlides() {
    const globe = SV.surf === 'sphere', out = [];
    if (svInvWarmOff || (!globe && !svFlatSurf(true)) || !paneL || !GLR.inverseState || nSteps() < 1) return out;
    const P = svPlanes(), j = svPlaneShown(P);
    for (const b of new Set([P[j + 1], P[j], ...P.slice(j + 2)])) {
      if (b && !isDeriv(b)) for (const u of svGlideParts(b)) out.push({ b, u });
    }
    return out.slice(0, SV_INV_WARM_MAX);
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
  // the plane shown, nearest first (G: those glides, when the caller has them)
  function svInvLandOffsets(G = svInvGlides()) {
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
  // (GLR.inverseRequest); else [], and [] where the jobs make no glide ready (svInvGlides). When Play lands on the colour
  // plane (svInvMaskLand) the job is that landing's too: land, which svReady counts, on the last plane (b)
  function svMaskJobs() {
    if (!svMaskOn() || !GLR.inverseRequest || !svInvGlides().length) return [];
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
    const P = svPlanes();
    return svMaskDrawnAt(P[G && G.length && M.to >= M.from ? P.indexOf(G[G.length - 1]) : Math.round(M.to)]);
  }
  // the scope not shown, and the jobs that link its programs at rest, as no pane's yet (GLR's offView): under Inside regions
  // the regions' mask's program (the tiling's inverse program at opacity 1, GLR.inverseRequest), then the plane shown's frame at rest (svRestWarmPlanes'
  // [0]), then each part of the first of the jobs' glides (the glide on, or on the last plane the glide into it); none when
  // that scope colours the same shapes as the one shown (Inside regions with no regions to mask: the whole plane in both),
  // and none where links are slow (GLR.slowLinks: Direct3D's FXC links them on the CPU, so links at rest after every edit
  // would cost more than the scope's own variant saves; there a switch of scope links them)
  const svOtherScope = () => (SV.scope === 'in' ? 'all' : 'in');
  function svOtherScopeJobs() {
    const scope = svOtherScope(), same = (hom) => {
      const a = svCarryShapes(hom), o = svCarryShapes(hom, scope);
      return !!a && !!o && a.length === o.length && a.every((x, i) => x === o[i]);
    };
    if (svInvWarmOff || (GLR.slowLinks && GLR.slowLinks()) || (same(false) && same(true))) return [];
    const G = svInvGlides(), first = G.filter((g) => g.b === G[0].b);
    const mask = /** @type {any[]} */ (svMaskOn(scope) && GLR.inverseRequest ? [{ mask: true, scope }] : []);
    return mask.concat(svRestWarmPlanes([0]).map((k) => ({ b: k, u: null, asked: false, scope })), first.map((g) => ({ b: g.b, u: g.u, asked: false, scope })));
  }
  function svPrestartInv() {
    // (the page's first queue follows no change of what svInvKey names: no example, edit or plane's first frame to go
    // first, so its jobs wait for the rest's own work and the last input alone)
    svInvQueuedAt = svInvWarmKey === null ? 0 : performance.now();
    svInvWarmKey = svInvKey();
    // (the planes Play lands on are svReady's too, land: a press behind the gate waits for them; the plane before the one
    // shown is not)
    const glides = svInvGlides(), land = svInvLandOffsets(glides), landed = new Set(svRestWarmPlanes(land));
    svInvJobs = /** @type {any[]} */ (glides.map((g) => ({ b: g.b, u: g.u, asked: false }))).concat(svMaskJobs(), svRestWarmPlanes([...new Set([1, ...land, -1])]).map((k) => ({ b: k, u: null, asked: false, land: landed.has(k) })), svOtherScopeJobs());
    // (svReady's list built again against these jobs: a plane they land on whose paths are not ready yet is late)
    svInvStates = null;
    // (where links are slow, the half-resolution upsample links with the glides' programs, as no pane's yet: the glide's
    // half-resolution colour layer would link it in its first frame, GLR.layerDraw)
    if (GLR.slowLinks && GLR.slowLinks() && GLR.prestart && glides.length) GLR.prestart(['invUp'], true);
    svInvWarmNext();
  }
  // a place in each part of step b's glide whose homotopy has ops of their own kinds (Inverse.homOps): a recognised
  // formula's sub-steps, each one's middle; else the first half and the second (z^-n's power path, then its Möbius path)
  function svGlideParts(b) {
    const n = built[b - 1] && built[b - 1].rec ? built[b - 1].rec.built.length : 0;
    return n > 1 ? [...Array(n).keys()].map((i) => (i + 0.5) / n) : [0.25, 0.75];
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
  let svInvStates = null, svInvStatesKey = null, svInvLate = [];
  const svInvListKey = () => `${svInvKey()}|${svOpacity()}|${S.sheets ? 1 : 0}|${S.shapes.map((x) => `${x.id}:${x.kind}:${x.expr || ''}:${x.visible === false ? 0 : 1}:${shapeStage(x)}`).join(',')}`;
  function svInvList(G = null) {
    const key = svInvListKey();
    if (!svInvStates || svInvStatesKey !== key) {
      const globe = SV.surf === 'sphere', all = [], P = svPlanes();
      for (const g of svInvGlides()) { const f = svInvFrame(g.b, g.u, globe); if (f) for (const st of f.sts) all.push({ b: g.b, st }); }
      const late = [], queued = (k) => svInvJobs.some((j) => j.land && j.u == null && !j.scope && j.b === k);
      for (const k of svRestWarmPlanes(svInvLandOffsets())) {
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
  // each plane they land on that is still late (svInvLate)
  // M: the glide a press from rest starts: when it lands on a plane that draws the regions' mask (svMaskLanding), and that
  // program is linking though the list no longer names it, one more unit not done, so the glide waits for the link its landing
  // would otherwise wait for. mask: 1 while the regions' mask's program links and the list or the landing counts it: one unit
  // with nothing counted inside it, which the Play gate's ring shows as unknown (svGateFill) once it is all that is left
  function svInvCount(G, M = null) {
    const list = svInvList(G), inv = GLR.inverseWarmup(list), late = svInvLate.filter((k) => !G || G.includes(k)).length;
    const listed = list.includes(SV_INV_MASK), landing = !!M && !listed && svMaskLanding(M, G);
    const mask = (listed || landing) && GLR.inverseWarmup([SV_INV_MASK]).pending > 0 ? 1 : 0;
    return late || mask ? { done: inv.done, total: inv.total + late + (landing ? mask : 0), mask } : inv;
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
  // a layer job for a glide job's place (svInvWarmNext's job.layer), queued after the glides' jobs, ahead of those a press
  // waiting behind the gate puts off
  function svLayerJob(job) {
    const i = svInvJobs.findIndex((j) => j.u == null || j.scope || j.layer);
    svInvJobs.splice(i < 0 ? svInvJobs.length : i, 0, { layer: true, b: job.b, u: job.u });
  }
  // whether job waits while a press waits behind the gate (SV.gate): the scope not shown's, a layer job (svLayerJob), a
  // plane's frame at rest that no glide the jobs make ready lands on (land), and, for a wait for the glides through steps G
  // (SV.gate.G, a step's press or a play's first), a job of a step outside G other than the regions' mask, which
  // svInvList counts for any G
  const svInvPutOff = (job) => !!SV.gate && (!!job.scope || !!job.layer || (job.u == null && !job.land) || (!!SV.gate.G && !job.mask && !SV.gate.G.includes(job.b)));
  function svInvWarmNext() {
    if (!svInvJobs.length) { glideRevWarmed(); return; }
    const key = svInvWarmKey;
    svIdle(() => {
      if (key !== svInvWarmKey || !svInvJobs.length) return;
      if (key !== svInvKey() || svReady(null, true).failed) { svInvJobs = []; requestRender('L'); return; }
      if (interacting() || svGliding() || typingHold() > 0) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      const now = performance.now();
      if (!svReady().rest) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      const wait = SV.gate ? 0 : Math.max(svInvQueuedAt, lastInputT) + SV_WARM_IDLE_MS - now;
      if (wait > 0) { setTimeout(svInvWarmNext, Math.max(wait, SV_INV_WARM_AGAIN_MS)); return; }
      // (the first job a press waiting behind the gate does not put off, svInvPutOff, ahead of those it does)
      const at = svInvJobs.findIndex((j) => !svInvPutOff(j));
      if (at < 0) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      const job = svInvJobs[at], globe = SV.surf === 'sphere', T = svT(), done = () => { const i = svInvJobs.indexOf(job); if (i >= 0) svInvJobs.splice(i, 1); };
      // (the regions' mask's program, on the surface shown: asked for until it has linked, as no pane's yet; then, the
      // scope shown's, asked for as a pane's, so its first draw is made at this quiet moment (scheduleWarm) and not in the
      // landing's frame, which would draw a stand-in until it was)
      if (job.mask) {
        const kind = globe ? 'globe' : 'flat';
        if (GLR.inverseRequest(1, kind, true) === 'pending') { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
        if (!job.scope && GLR.inverseRequest(1, kind) === 'ready' && GLR.inverseColdWaiting) scheduleWarm(0);
        done();
        svInvWarmNext();
        return;
      }
      // (the bands of the regions pulled back in a glide's frame, svStagedLayer's at its place, into a frame no pane shows:
      // their programs asked for, the layer drawn again while one of them links; then the half-size pipelines that its
      // programs and its frame's (svInvFrame's, asked for by its job) draw with, the bands' coarse masks and the half frames,
      // built at this quiet moment (GLR.warmInverse), or at the next one, scheduleWarm, while the upsample links)
      if (job.layer) {
        const mark = GLR.useMark;
        const r = glideRevWarmJob(() => svStagedLayer(paneL, { open: false, offView: false }, svBetween(svPlanes().indexOf(job.b) - 1 + job.u)));
        if (r === 'pending') { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
        GLR.wantHalfSince(mark);
        if (GLR.warmInverse(true)) requestRender('L');
        if (GLR.inverseColdWaiting) scheduleWarm(0);
        done();
        if (GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
        svInvWarmNext();
        return;
      }
      // (a plane's frame at rest: its inverse programs asked for, then, once none links, the frame drawn and flushed)
      if (job.u == null) {
        const r = glideRevWarmJob(() => svRestWarmFrame(job.b, job.scope));
        if (!job.asked) { if (r.sts.length) GLR.inverseWarmup(r.sts, { start: true }); job.asked = true; svInvWarmNext(); return; }
        if (r.sts.some((x) => GLR.inverseState(x) === 'pending')) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
        done();
        if (glideRevWarmJob(() => svRestWarmDraw(job.b, r, { open: false, offView: !!job.scope }, !!job.scope)) && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
        svInvWarmNext();
        return;
      }
      const f = glideRevWarmJob(() => svInvFrame(job.b, job.u, globe, job.scope)), h = f && f.h;
      let next = 0;
      if (!f) {
        // (a frame the carried meshes draw, on the plane, the scope shown's: its programs started and looked at again until
        // they have linked, then the frame drawn once for its key and those programs; its bands are still the inverse
        // pass's, svStagedLayer's: a layer job for them once the frame is done)
        const m = !globe && !job.scope ? glideRevWarmJob(() => svMeshWarm(job.b, job.u)) : 'none';
        if (m === 'pending') next = SV_INV_WARM_AGAIN_MS;
        else {
          done();
          if (!globe && !job.scope) svLayerJob(job);
          if (m === 'drawn' && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
        }
      } else if (!job.asked) { GLR.inverseWarmup(f.sts, { start: true }); job.asked = true; }
      else {
        const st = f.sts.map((x) => GLR.inverseState(x)), w = GLR.inverseWarmup(f.sts);
        if (st.includes('pending') || w.done < w.total) next = SV_INV_WARM_AGAIN_MS;
        else {
          done();
          // (the frame's commands flushed, and the next job only once the GPU has run them (GLR.gpuDone's fence, polled,
          // never waited on): left in the queue they would run in the first glide frame's copy to its pane)
          if (!globe && st.every((x) => x === 'ready')) {
            let drawn = false;
            const warmFrame = { open: false, offView: !!job.scope }, pane = h.paths.some((q) => q.inv && q.inv.nr) ? svWarmPane() : paneL;
            const mark = GLR.useMark;
            try { drawn = glideRevWarmJob(() => svDrawInverse(pane, h.list, h.paths, T, warmFrame, job.u, null, null, job.b)) === 'drawn'; } catch (e) { drawn = false; }
            // (the scope shown's programs it drew then ask for their half-size pipelines, which the glide's half frames
            // draw with: built by a layer job, which draws the pulled-back regions' bands, so the first glide's frames do
            // not refuse them; queued after the glides' jobs, ahead of those a press waiting behind the gate puts off)
            if (drawn && !job.scope) { GLR.wantHalfSince(mark); svLayerJob(job); }
            // (and the outlines over it, into the same frame, which no pane shows: the first glide frame would build
            // their pass's scratch and pipeline otherwise; the scope shown's job draws them for the scope not shown)
            if (drawn && !SV.bare && !job.scope) { try { svOutlines(pane, svBetween(svPlanes().indexOf(job.b) - 1 + job.u).map, warmFrame, false); } catch (e) { /* the glide frame draws them */ } }
            if (drawn && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
          }
        }
      }
      if (next) setTimeout(svInvWarmNext, next); else svInvWarmNext();
    });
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
  // carried colour (svWarmCarry) and the Landscape's glide frame (svWarmLand)
  const svWarmDraws = (t0) => { svWarmCarry(0, t0); svWarmLand(0, t0); };
  let svWarmLandSig = null;
  const svWarmLandKey = () => JSON.stringify([chainSig[nSteps()], SV.g.x, homAll(), S.sheets, S.height, svT(), svOpacity(), paneL ? [paneL.pw, paneL.ph] : 0]);
  function svWarmLand(n, t0) {
    if (SV.surf !== 'land' || svWarmLandSig === svWarmLandKey() || n > SV_WARM_TRIES || !GLR.ok || svPlanes().length < 2) return;
    svWarmWhenIdle(svWarmLand, n, t0, () => {
      if (SV.surf !== 'land' || !lLand() || !render3D.box || render3D.standIn || !paneL || svMoving()) return false;
      if (!GLR.linked(['landCarryTF', 'landCarry'], { mode: 1 }) || !GLR.linked(['landCarryNrm'])) return false;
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
  // The Landscape's play target built ahead (#3483): while a Play glides (svLandAheadFrame, from the pane's carried
  // frames), the frame at rest on the plane it goes to (SV.play.to) is built one GPU pass a slot, never in a glide's
  // frame: an idle moment, or SV_LAND_AHEAD_MS after the last pass at the latest, between two frames (a play's frames come
  // back to back where each takes past its deadline, so a slot an idle moment alone could wait for the whole play). The
  // thread visits that plane for the call (svLandAheadPass) and render3D's frame there is handed to GLR.landAhead instead
  // of drawn, which makes its next pass into a record of its own. The frame on arrival takes the whole record (GLR's
  // landAheadTake): no heights or levels are built in it. Dropped (GLR.landAheadDrop) when the play has another target,
  // when a frame at rest is drawn with no play (stopped, or arrived: the arrival took it), and when the surface is not the
  // Landscape. A target whose rest frame is itself carried (svLandRest) or All sheets builds nothing ahead.
  // The guard: a pass is made only where it fits the frames' slack, learnt in the session (svLandAheadV, for the pane's
  // size and the GL context it was learnt with: a resize or a restored context learns again). A pass's cost is its GPU
  // time where timer queries exist (GLR.landAheadTimes), else the excess of the frame after it over the median of the last
  // frames with no pass before them (svLandAheadFr.clean, SV_LAND_AHEAD_CLEAN of them at least before a pass); no pass is
  // made while a timed pass's cost is still to come (svLandAheadFr.pending: a timer's result comes a frame or more
  // later). With no cost known the pass is a probe; once one is known a pass is made when it fits the median frame's
  // SV_LAND_AHEAD_FIT share less the last frame's own ms. A cost over SV_LAND_AHEAD_OVER ms halves the levels' strips once
  // (learnt again from a probe) and then stops the building ahead for the session: at most two probes, and the arrival
  // cold as before. svLandAheadForce (a test's) makes every pass, the guard aside
  const SV_LAND_AHEAD_MS = 50, SV_LAND_AHEAD_CLEAN = 3, SV_LAND_AHEAD_FIT = 0.8, SV_LAND_AHEAD_OVER = 2;
  const svLandAheadSlot = (f) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: SV_LAND_AHEAD_MS }) : setTimeout(f, SV_LAND_AHEAD_MS));
  let svLandAheadJob = null, svLandAheadV = null, svLandAheadForce = false;
  const svLandAheadFr = { t: 0, ms: 0, pass: false, pending: 0, clean: [] };
  const svMedian = (a) => { const q = a.slice().sort((x, y) => x - y); return q.length ? q[q.length >> 1] : 0; };
  // the guard's verdict for the pane's size and the GL context: { key, split, stopped, probes, cost (the dearest pass's
  // ms measured, null before any), seen (the last costs learnt, [ms, timed]) }, a new one where either changed (the
  // times of passes made before it forgotten)
  function svLandAheadVerdict() {
    const key = `${paneL.pw}x${paneL.ph}|${GLR.ctxGen ? GLR.ctxGen() : 0}`;
    if (!svLandAheadV || svLandAheadV.key !== key) { svLandAheadV = { key, split: 1, stopped: false, probes: 0, cost: null, seen: [] }; svLandAheadFr.clean.length = 0; svLandAheadFr.pending = 0; if (GLR.landAheadTimes) GLR.landAheadTimes(true); }
    return svLandAheadV;
  }
  // a pass's cost (ms) learnt: over SV_LAND_AHEAD_OVER the strips are halved (and the cost learnt again), or, halved
  // already, the building ahead stops. timed: the timer's (one pending the fewer; NaN, a disjoint one, teaches nothing)
  function svLandAheadLearn(ms, timed) {
    const V = svLandAheadVerdict();
    if (timed) svLandAheadFr.pending = Math.max(0, svLandAheadFr.pending - 1);
    if (Number.isNaN(ms)) return;
    V.seen.push([+ms.toFixed(1), timed]); if (V.seen.length > 4) V.seen.shift();
    if (ms > SV_LAND_AHEAD_OVER) {
      if (V.split === 1) { V.split = 2; V.cost = null; } else V.stopped = true;
    } else V.cost = Math.max(V.cost || 0, ms);
  }
  // each screen frame of the pane's Landscape (render3D): carried, a glide's; ms, its own draw's time
  function svLandAheadFrame(carried, ms) {
    const P = SV.play && !SV.play.slide ? SV.play : null, F = svLandAheadFr, now = performance.now();
    if (!P) { if (!carried) svLandAheadEnd(); F.t = 0; return; }
    if (!carried || SV.offscreen) return;
    // (the frame's interval: after a pass, its excess learnt where no timer reads the pass; else one of the clean ones)
    svLandAheadTimed();
    if (F.t) {
      const dt = now - F.t;
      if (F.pass && !(GLR.timer && GLR.timer.available)) svLandAheadLearn(dt - svMedian(F.clean), false);
      else if (!F.pass) { F.clean.push(dt); if (F.clean.length > 30) F.clean.shift(); }
    }
    F.t = now; F.ms = ms; F.pass = false;
    if (svLandAheadJob && svLandAheadJob.to === P.to) return;
    svLandAheadEnd();
    const job = svLandAheadJob = { to: P.to, passes: 0 };
    const slot = () => {
      if (svLandAheadJob !== job) return;
      if (!SV.play || SV.play.to !== job.to || SV.surf !== 'land' || !lLand()) { svLandAheadEnd(); return; }
      const V = svLandAheadVerdict();
      if (V.stopped && !svLandAheadForce) { svLandAheadEnd(); return; }
      // (one pass between two frames, and none while the last one's cost is to come)
      svLandAheadTimed();
      if (F.pass || F.pending) { svLandAheadSlot(slot); return; }
      if (!svLandAheadForce) {
        if (F.clean.length < SV_LAND_AHEAD_CLEAN) { svLandAheadSlot(slot); return; }
        if (V.cost == null) { if (V.probes >= 2) { svLandAheadEnd(); return; } V.probes++; }
        else if (V.cost > svMedian(F.clean) * SV_LAND_AHEAD_FIT - F.ms) { svLandAheadSlot(slot); return; }
      }
      const r = svLandAheadPass(job.to, V.split);
      job.passes++; F.pass = true; if (r && r.timed) F.pending++;
      if (r && !r.done) svLandAheadSlot(slot);
    };
    svLandAheadSlot(slot);
  }
  // the timer's results for the passes made ahead, learnt (by the verdict of now: a new one forgets the older ones)
  function svLandAheadTimed() { svLandAheadVerdict(); for (const t of GLR.landAheadTimes ? GLR.landAheadTimes() : []) svLandAheadLearn(t, true); }
  function svLandAheadEnd() {
    if (svLandAheadJob && GLR.landAheadDrop) GLR.landAheadDrop();
    svLandAheadJob = null;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (__cmwSteps({ landAhead: { force, reset } })) force: every pass made, the guard aside; reset: the verdict forgotten.
  // -> the guard's state (__cmwSteps().landAhead)
  function svLandAheadTune(o) {
    if ('force' in o) svLandAheadForce = !!o.force;
    if (o.reset) { svLandAheadV = null; svLandAheadVerdict(); }
  }
  const svLandAheadHook = () => ({ force: svLandAheadForce, verdict: svLandAheadV ? Object.assign({}, svLandAheadV, { seen: svLandAheadV.seen.slice() }) : null, clean: svLandAheadFr.clean.length, job: svLandAheadJob ? { to: svLandAheadJob.to, passes: svLandAheadJob.passes } : null });
  // TEST-HOOK
  // one pass of plane `to`'s frame at rest built ahead: the thread at plane to for the call and the view as an arrival there
  // sets it (svApply: past plane z, V.left is the camera every plane shares), render3D's frame there handed to
  // GLR.landAhead with the screen's cells and its strips split `split` times; what the visit and render3D set for the
  // screen put back (the thread, the play, the view, the camera's fit and render3D.linear, as svWarmLand does)
  // -> GLR.landAhead's { step, done, timed }, or null
  function svLandAheadPass(to, split) {
    const keep = { x: SV.g.x, i: SV.i, span: SV.span, anim: SV.anim, play: SV.play, held: SV.restHeld, view: Object.assign({}, V.left), fit: [cam.dist, CAM3.dist, render3D.linear, camTweens.map((tw) => [tw.from.dist, tw.to.dist])] };
    let r = null;
    SV.offscreen++;
    try {
      SV.anim = null; SV.play = null; SV.span = null; SV.restHeld = -1; SV.g.set(to); SV.i = to;
      if (svStage(to) > 0) Object.assign(V.left, S.srcView);
      r = render3D(paneL, svLandRest(svStage(to)), landCells(), split);
    } catch (e) {
      r = null;
    } finally {
      SV.anim = keep.anim; SV.play = keep.play; SV.span = keep.span; SV.restHeld = keep.held; SV.g.set(keep.x); SV.i = keep.i;
      Object.assign(V.left, keep.view);
      [cam.dist, CAM3.dist, render3D.linear] = keep.fit;
      camTweens.forEach((tw, i) => { if (keep.fit[3][i]) [tw.from.dist, tw.to.dist] = keep.fit[3][i]; });
      SV.offscreen--;
    }
    return r;
  }
