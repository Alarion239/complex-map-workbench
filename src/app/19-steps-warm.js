  // ---------------- the warm-up at rest (a part of the steps view: svPrestart queues its jobs, svReady counts its glides) ----------------
  // The glides out of and into the plane shown made ready at rest, on the plane and the globe, so the first glide links
  // no inverse program and builds no pipeline inside its first frame: on a renderer that links in the main thread and
  // makes a draw's machine code at its first use (SwiftShader, llvmpipe) those hold a first frame 0.5-2.7 s. Each job
  // is one part of a glide (svGlideParts) and takes an idle moment of its own: it asks for the inverse programs of its
  // frame (svInvPaths: the programs svCarryExactHom and svGlobeCarryInv draw with, and the NEWT roots pass of a frame whose
  // first op is a NEWT op; with KHR_parallel_shader_compile they link in the background, and a later moment looks again),
  // then, on the plane, draws that frame once into the GL canvas, which no pane shows until a frame copies it (svWarmCarry's
  // way). A NEWT frame is drawn SV_WARM_NR_PX square (svWarmPane): its roots pass writes float targets of the frame's size,
  // and the machine code of both its programs is the same at any size. A part whose frame the inverse pass does not draw
  // (svInvPaths refuses its paths there, as it does a region of a later plane's whole-plane path far into some glides)
  // is the carried meshes': on the plane its job starts the programs that frame draws them with, when one is not linked
  // yet, and once they have linked draws the frame as the glide does (svMeshWarm), so the glide's frames neither link
  // nor first draw with any of the meshes' programs; once a frame is drawn, a later rest's job for it draws nothing
  // while its programs stay the same. The jobs start once the rest's own work is done (svReady) and SV_WARM_IDLE_MS have
  // passed since that, since the jobs were queued and since the last input, so a loaded example, an edit or a plane's
  // first frame gets its programs first. The glides' first places come first, the glide on's then the glide back's,
  // then a nested formula's other places, then their extra places (svGlideParts); at most SV_INV_WARM_MAX glide jobs a
  // rest come first, and the places past those wait for every other job (the tail, below). Any input puts the job off;
  // anything svInvKey names changing drops the rest, and svPrestart, which runs after such a change, queues them again.
  // After the glides, the planes a press lands on: each plane either side of the one shown that the carry core draws at
  // rest on the flat plane (past the colour plane, svRestWarmPlanes) is a job of its own, whose frame at rest
  // (svRestWarmDraw: its carried colour, by the inverse pass or by the carried meshes, and its outlines) is drawn once
  // into the GL canvas as a glide's is, so the first frame on that plane links none of its programs and builds none of
  // its pipelines (where that frame links them, it takes 400-480 ms on lavapipe at 1200 x 800). Before those, under Inside
  // regions, the regions' mask's program of a plane a press lands on (svMaskJobs), which the landing's frame draws its
  // regions with and the glide's frames do not. Those jobs are no part of svReady: a press waits for its own glide's
  // programs only, and while it waits behind the gate (SV.gate) they are put off. A job's links and draw that started
  // just before a press are still ahead of that press's frame in the GPU's queue: they can delay its first frame, never
  // what it shows.
  // Then the scope not shown (svOtherScopeJobs), whose carried colour has programs of its own (Everywhere's tests no
  // shape: GLR.packShapes' whole): the plane shown at rest, then each part of the first glide, so a switch of scope at
  // rest links none of the programs its first frames draw with. Those jobs are no part of svReady either.
  // Last, the tail: the glides' places past SV_INV_WARM_MAX, one job each, in the same order. Their programs are asked for
  // as no pane's yet (GLR's offView), so neither svReady nor the Play gate counts them, and a press behind the gate puts
  // them off; a tail place the carried meshes draw is left to its frame (svMeshWarm asks for programs as a pane's). Such a job runs one link at a time, in idle moments only, so a press into a glide whose places the first
  // jobs made ready links nothing and waits for none of them; a press into a tail place finds its program linked or
  // linking, where without the tail it would start linking at the press. No tail where links are slow (GLR.slowLinks:
  // Direct3D's FXC links one program after another and cannot stop one, and a tail program there takes tens of seconds,
  // so a press into a place not yet linked would wait out the tail link under way before its own)
  const SV_INV_WARM_MAX = 4;
  // (the left pane's stand-in for a NEWT frame's warm draw, the pane itself (its prototype, so its methods) but SV_WARM_NR_PX
  // device px square; warm: its roots pass
  // keeps to targets of its own, GLR.newtRoots' st.warm, and leaves the glide frames' roots as they were)
  const SV_WARM_NR_PX = 16;
  const svWarmPane = () => Object.create(paneL, { pw: { value: SV_WARM_NR_PX }, ph: { value: SV_WARM_NR_PX }, warm: { value: true } });
  // (the jobs left [{b, u, asked, scope, mask, tail}], u null for a plane's frame at rest (svRestWarmPlanes), mask for the
  // regions' mask's program (svMaskJobs), scope set for the scope not shown (svOtherScopeJobs) and tail for a glide's
  // place past SV_INV_WARM_MAX (svPrestartInv), for what svInvWarmKey
  // names: the chain, the surface, the scope, the colour plane, the colour style and the plane shown; svInvFlushing: a
  // job's frame is still running on the GPU; read by the test hooks; svInvQueuedAt, svInvReadyAt: when the jobs were
  // queued, and since when svReady has read ready, 0 while it does not)
  let svInvJobs = [], svInvWarmKey = null, svInvFlushing = false, svInvQueuedAt = 0, svInvReadyAt = 0;
  // (test hook: no jobs queued while set, and those left dropped; svReady's inverse part, which counts the jobs' glides,
  // built again)
  let svInvWarmOff = false;
  const svInvWarmOffSet = (on) => { svInvWarmOff = !!on; svInvStates = null; if (on) svInvJobs = []; };
  // (what the jobs are made for; it names GLR.slowLinks, which decides whether a tail is queued and which a test may set)
  const svInvKey = () => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${Math.round(SV.g.x)}|${glideRevWarmKey()}:${glideRevKey()}|${GLR.slowLinks && GLR.slowLinks() ? 1 : 0}`;
  // the glides the jobs make ready, [{b, u}]: each part of the glide on and of the glide back, at most SV_INV_WARM_MAX
  // (o.all: every one, the tail's too), both glides' first places, then both glides' other places in a nested formula,
  // then both glides' extra places (svGlideParts), so that the cap cuts extra places first,
  // and one place a program (svInvProgSig): a place whose frame draws with an earlier place's programs is no job of its
  // own, and the next place takes its slot; [] where there are no jobs (the Landscape, which draws no frames between
  // planes: a program linking there would redraw its pane after the pane settled; no inverse programs; the test hook's
  // warmInv: false)
  function svInvGlides(o) {
    const globe = SV.surf === 'sphere', first = [], more = [], extra = [];
    if (svInvWarmOff || (!globe && !svFlatSurf(true)) || !paneL || !GLR.inverseState || nSteps() < 1) return first;
    const P = svPlanes(), j = Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x)));
    for (const b of new Set([P[Math.min(P.length - 1, j + 1)], P[j]])) {
      if (!b || isDeriv(b)) continue;
      const p = svGlideParts(b);
      for (const u of p.first) first.push({ b, u });
      for (const u of p.more) more.push({ b, u });
      for (const u of p.extra) extra.push({ b, u });
    }
    const jobs = [], seen = new Set();
    for (const g of first.concat(more, extra)) {
      const sig = svInvProgSig(g.b, g.u, globe);
      if (seen.has(sig)) continue;
      seen.add(sig);
      jobs.push(g);
    }
    return o && o.all ? jobs : jobs.slice(0, SV_INV_WARM_MAX);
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
  // the planes the jobs draw at rest after the glides' (svPrestartInv): of the planes `near` the one shown (offsets; by
  // default those either side of it, the next one first), those that the carry core draws at rest on the flat plane (past
  // the colour plane, no d/dz step); [] off the Plane (the globe, the stack, the Landscape) and while the jobs are off (the
  // test hook's warmInv: false)
  function svRestWarmPlanes(near = [1, -1]) {
    if (svInvWarmOff || SV.surf !== 'plane' || !lFlat() || !paneL || !GLR.inverseState || nSteps() < 1) return [];
    const P = svPlanes(), j = Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x)));
    return near.map((d) => P[j + d]).filter((k) => k != null && !svColoured(k) && !isDeriv(k));
  }
  // the regions' mask's program for the planes a press lands on from the one shown, a job of the scope shown: [{mask}]
  // under Inside regions when a plane either side of the one shown has a visible region of an earlier plane, with no d/dz
  // step between, whose image the mask's pass draws there by the tiling's inverse program at opacity 1
  // (GLR.inverseRequest); else [], and [] where the jobs make no glide ready (svInvGlides)
  function svMaskJobs() {
    if (!svMaskOn() || !GLR.inverseRequest || !svInvGlides().length) return [];
    const P = svPlanes(), j = Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x))), areas = visibleAreas();
    const drawn = (k) => k != null && areas.some((x) => shapeStage(x) < k && !derivIn(shapeStage(x), k));
    return drawn(P[j + 1]) || drawn(P[j - 1]) ? [{ mask: true }] : [];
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
    svInvWarmKey = svInvKey();
    const G = svInvGlides({ all: !(GLR.slowLinks && GLR.slowLinks()) }), glides = G.slice(0, SV_INV_WARM_MAX), job = (g, tail) => ({ b: g.b, u: g.u, asked: false, tail });
    svInvJobs = /** @type {any[]} */ (glides.map((g) => job(g, false))).concat(svMaskJobs(), svRestWarmPlanes().map((k) => ({ b: k, u: null, asked: false })), svOtherScopeJobs(), G.slice(SV_INV_WARM_MAX).map((g) => job(g, true)));
    svInvQueuedAt = performance.now();
    svInvReadyAt = 0;
    // (where links are slow, the half-resolution upsample links with the glides' programs, as no pane's yet: the glide's
    // half-resolution colour layer would link it in its first frame, GLR.layerDraw)
    if (GLR.slowLinks && GLR.slowLinks() && GLR.prestart && glides.length) GLR.prestart(['invUp'], true);
    svInvWarmNext();
  }
  // the places in step b's glide whose homotopy has ops of their own kinds (Inverse.homOps): for a
  // recognised formula (or a Repeat), first one place a sub-step, its middle, or, for a sub-step in two phases (its ops'
  // kinds at its 0.25 and 0.75 differ: z^a with Re a < 0, its power path, then its Möbius path), its first phase's
  // middle; extra, its second phase's middle, and its end where that is not the glide's and the step's ops there differ
  // in kind from those at its last place (the step read from the glide's skeleton as the frame reads it,
  // invHomSkeleton): a logarithm's end form is its own op, which homOps draws there and in the sub-step's own 1e-6
  // before it, and a Repeat the chain plans as one REPT op is that op at a copy's end once the gliding copy has a head,
  // programs none of the part's other frames has. A sub-step that is itself a recognised formula (a Repeat's copy of
  // one) has its own sub-steps' places, by the same rules, in its part of the glide: the first of its first places is first, the others more. Else first the first half and the
  // second (z^-n's two phases), and no other place. {first, more, extra}: svInvGlides puts every glide's first places
  // before any more place, and those before any extra place
  function svGlideParts(b) {
    const first = [], more = [], extra = [];
    if (!svRecSubs(built[b - 1])) return { first: [0.25, 0.75], more, extra };
    const kinds = (q, t) => {
      const h = Inverse.homOps(q, t);
      return h.ok ? h.ops.map((o) => o.kind).join() : '';
    };
    const skel = (invHomSkeleton(0, b) || built)[b - 1], at = (t) => kinds(skel, t);
    // (the places of formula f's sub-steps, in its part of the glide, [lo, lo + w]; top: f is the step's own formula)
    const walk = (f, lo, w, top) => f.rec.built.forEach((q, i, all) => {
      const a = lo + (w * i) / all.length, d = w / all.length;
      if (svRecSubs(q)) {
        const k = first.length;
        walk(q, a, d, false);
        if (top) more.push(...first.splice(k + 1));
      } else {
        const two = kinds(q, 0.25) !== kinds(q, 0.75), last = a + d * (two ? 0.75 : 0.5);
        first.push(a + d * (two ? 0.25 : 0.5));
        if (two) extra.push(last);
        if (a + d < 1 - 1e-9 && at(a + d) !== at(last)) extra.push(a + d);
      }
    });
    walk(built[b - 1], 0, 1, true);
    return { first, more, extra };
  }
  // (whether built step s is a recognised formula of more than one sub-step, whose glide walks them in turn)
  const svRecSubs = (s) => !!(s && s.rec && s.rec.built.length > 1);
  // the inverse programs the frame of step b's glide at u draws its carried colour with, on the globe or the plane: {h (its
  // paths, svInvPaths), sts (GLR.inverseState's arguments, one a path)}, or null when the frame has no inverse pass.
  // scope: the scope it is drawn in, the one shown by default; another one's programs are started as no pane's yet
  // (GLR's offView: the Play gate's count leaves them out), and so are a tail job's (tail: svPrestartInv's)
  function svInvFrame(b, u, globe, scope, tail) {
    const h = svInvPaths(b, u, globe ? 'globe' : 'flat', { r: null }, null, false, scope);
    if (!h) return null;
    const carry = svCarryStyle(svT()), offView = !!tail || (!!scope && scope !== SV.scope);
    return { h, sts: h.paths.map((p, i) => Object.assign(globe ? Object.assign({ viewKind: 'globe' }, svInvArg(paneL, p, h.list[i], carry), svGlideTie(b, u)) : svInvStateArg(h, i, b, u), { offView })) };
  }
  // the inverse paths of plane b's carried colour at rest as svCarryExact draws it, and their programs' states (sts,
  // GLR.inverseState's arguments, with the rest's look: the slider's opacity, which picks the B class): {h, sts}; h null
  // (the carried meshes draw it) when it has no inverse paths or its plan has a NEWT op, whose roots pass at rest (t = 1,
  // svCarryExact's) this job leaves to the landing's frame. scope: as svInvFrame's
  function svRestWarmFrame(b, scope) {
    const h = svInvPaths(b, null, 'flat', { r: null }, null, false, scope);
    if (!h || h.paths.some((p) => p.plan.ops.some((o) => o.kind === 'NEWT'))) return { h: null, sts: [] };
    const carry = svCarryStyle(svT()), offView = !!scope && scope !== SV.scope;
    return { h, sts: h.paths.map((p, i) => Object.assign({ viewKind: 'flat', offView }, svInvArg(paneL, p, h.list[i], carry))) };
  }
  // plane b's frame at rest drawn into a frame no pane shows (into: { open }), as svRenderMoving's colour layer draws
  // it on the flat plane: the carried colour by the inverse pass (f: svRestWarmFrame's) or else by the carried meshes,
  // and the outlines over it. The left pane's count of pre-mapped draws (svCarryPre) is the screen frame's and stays as
  // it was. inverseOnly: the inverse pass alone (the scope not shown: its meshes and outlines are the scope shown's)
  // -> whether the colour was drawn
  function svRestWarmDraw(b, f, into, inverseOnly) {
    const T = svT(), map = svBetween(svPlanes().indexOf(b)).map, pre = svCarryPre;
    let drawn = false;
    try {
      drawn = !!f.h && svDrawInverse(paneL, f.h.list, f.h.paths, T, into) === 'drawn';
      if (inverseOnly) return drawn;
      if (!drawn) drawn = svCarryRegions(paneL, map, T, b, into, null);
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
  // d/dz step). The left pane's count of pre-mapped draws and its last carried frame's plane stay the screen frame's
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
  // read true
  let svInvStates = null, svInvStatesKey = null;
  const svInvListKey = () => `${svInvKey()}|${svOpacity()}|${S.sheets ? 1 : 0}|${S.shapes.map((x) => `${x.id}:${x.kind}:${x.expr || ''}:${x.visible === false ? 0 : 1}:${shapeStage(x)}`).join(',')}`;
  function svInvList() {
    const key = svInvListKey();
    if (svInvStates && svInvStatesKey === key) return svInvStates;
    const globe = SV.surf === 'sphere', sts = [];
    for (const g of svInvGlides()) { const f = svInvFrame(g.b, g.u, globe); if (f) sts.push(...f.sts); }
    svInvStatesKey = key;
    return (svInvStates = sts);
  }
  // the next job of svPrestartInv's in an idle moment: its programs asked for, or, once they are ready, its frame drawn.
  // The jobs wait for the rest of svReady (svReady's rest: all but their own part, which waits for them), and while a
  // glide waits for svReady (SV.gate) the glides' jobs of the scope shown take no idle wait: that press asked for the glide
  // they prepare (the others wait for it). Where links are slow they wait while a formula is being typed, until the edit
  // is committed (typingHold). A job whose programs still link is looked at again every SV_INV_WARM_AGAIN_MS for as long
  // as they take
  const SV_INV_WARM_AGAIN_MS = 250;
  function svInvWarmNext() {
    if (!svInvJobs.length) { glideRevWarmed(); return; }
    const key = svInvWarmKey;
    svIdle(() => {
      if (key !== svInvWarmKey || !svInvJobs.length) return;
      if (key !== svInvKey()) { svInvJobs = []; requestRender('L'); return; }
      if (interacting() || svGliding() || typingHold() > 0) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      const now = performance.now();
      if (!svReady().rest) { svInvReadyAt = 0; setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      if (!svInvReadyAt) svInvReadyAt = now;
      const wait = SV.gate ? 0 : Math.max(svInvQueuedAt, svInvReadyAt, lastInputT) + SV_WARM_IDLE_MS - now;
      if (wait > 0) { setTimeout(svInvWarmNext, Math.max(wait, SV_INV_WARM_AGAIN_MS)); return; }
      const job = svInvJobs[0], globe = SV.surf === 'sphere', T = svT();
      // (a plane's frame at rest, the mask's program, the scope not shown's jobs and the tail are put off while a press
      // waits behind the gate)
      if (SV.gate && (job.u == null || job.scope || job.tail)) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      // (the mask's program, on the surface shown: asked for until it has linked, as no pane's yet, so a press does not wait
      // for it; then, the scope shown's, asked for as a pane's, so its first draw is made at this quiet moment (scheduleWarm)
      // and not in the landing's frame, which would draw a stand-in until it was)
      if (job.mask) {
        const kind = globe ? 'globe' : 'flat';
        if (GLR.inverseRequest(1, kind, true) === 'pending') { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
        if (!job.scope && GLR.inverseRequest(1, kind) === 'ready' && GLR.inverseColdWaiting) scheduleWarm(0);
        svInvJobs.shift();
        svInvWarmNext();
        return;
      }
      // (a plane's frame at rest: its inverse programs asked for, then, once none links, the frame drawn and flushed)
      if (job.u == null) {
        const r = glideRevWarmJob(() => svRestWarmFrame(job.b, job.scope));
        if (!job.asked) { if (r.sts.length) GLR.inverseWarmup(r.sts, { start: true }); job.asked = true; svInvWarmNext(); return; }
        if (r.sts.some((x) => GLR.inverseState(x) === 'pending')) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
        svInvJobs.shift();
        if (glideRevWarmJob(() => svRestWarmDraw(job.b, r, { open: false, offView: !!job.scope }, !!job.scope)) && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
        svInvWarmNext();
        return;
      }
      const f = glideRevWarmJob(() => svInvFrame(job.b, job.u, globe, job.scope, job.tail)), h = f && f.h;
      let next = 0;
      if (!f) {
        // (a frame the carried meshes draw, on the plane, the scope shown's and not the tail's: its programs started and looked
        // at again until they have linked, then the frame drawn once for its key and those programs)
        const m = !globe && !job.scope && !job.tail ? glideRevWarmJob(() => svMeshWarm(job.b, job.u)) : 'none';
        if (m === 'pending') next = SV_INV_WARM_AGAIN_MS;
        else {
          svInvJobs.shift();
          if (m === 'drawn' && GLR.gpuDone) { svInvFlushing = true; GLR.gpuDone().then(() => { svInvFlushing = false; svInvWarmNext(); }); return; }
        }
      } else if (!job.asked) { GLR.inverseWarmup(f.sts, { start: true }); job.asked = true; }
      else {
        const st = f.sts.map((x) => GLR.inverseState(x)), w = GLR.inverseWarmup(f.sts);
        if (st.includes('pending') || w.done < w.total) next = SV_INV_WARM_AGAIN_MS;
        else {
          svInvJobs.shift();
          // (the frame's commands flushed, and the next job only once the GPU has run them (GLR.gpuDone's fence, polled,
          // never waited on): left in the queue they would run in the first glide frame's copy to its pane)
          if (!globe && st.every((x) => x === 'ready')) {
            let drawn = false;
            const warmFrame = { open: false, offView: !!job.scope }, pane = h.paths.some((q) => q.inv && q.inv.nr) ? svWarmPane() : paneL;
            try { drawn = glideRevWarmJob(() => svDrawInverse(pane, h.list, h.paths, T, warmFrame, job.u, null, null, job.b)) === 'drawn'; } catch (e) { drawn = false; }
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
