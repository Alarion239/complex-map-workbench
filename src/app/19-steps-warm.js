  // ---------------- the warm-up at rest (a part of the steps view: svPrestart queues its jobs, svReady counts its glides) ----------------
  // The glides out of and into the plane shown made ready at rest, on the plane and the globe, so the first glide links
  // no inverse program and builds no pipeline inside its first frame: on a renderer that links in the main thread and
  // makes a draw's machine code at its first use (SwiftShader, llvmpipe) those hold a first frame 0.5-2.7 s. Each job
  // is one part of a glide (svGlideParts) and takes an idle moment of its own: it asks for the inverse programs of its
  // frame (svInvPaths: the programs svCarryExactHom and svGlobeCarryInv draw with, and the NEWT roots pass of a frame whose
  // first op is a NEWT op; with KHR_parallel_shader_compile they link in the background, and a later moment looks again),
  // then, on the plane, draws that frame once into the GL canvas, which no pane shows until a frame copies it (svWarmCarry's
  // way). A NEWT frame is drawn SV_WARM_NR_PX square (svWarmPane): its roots pass writes float targets of the frame's size,
  // and the machine code of both its programs is the same at any size. The jobs start
  // once the rest's own work is done (svReady) and SV_WARM_IDLE_MS have passed since that, since the jobs were queued and
  // since the last input, so a loaded example, an edit or a plane's first frame gets its programs first. The glide on
  // comes first, then the glide back; at most SV_INV_WARM_MAX glide jobs a rest, so a long chain links nothing more
  // there. Any input puts the job off; anything svInvKey names changing drops the rest, and svPrestart, which runs after
  // such a change, queues them again.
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
  // Last, the scope not shown (svOtherScopeJobs), whose carried colour has programs of its own (Everywhere's tests no
  // shape: GLR.packShapes' whole): the plane shown at rest, then each part of the first glide, so a switch of scope at
  // rest links none of the programs its first frames draw with. Those jobs are no part of svReady either
  const SV_INV_WARM_MAX = 4;
  // (the left pane's stand-in for a NEWT frame's warm draw, the pane itself (its prototype, so its methods) but SV_WARM_NR_PX
  // device px square; warm: its roots pass
  // keeps to targets of its own, GLR.newtRoots' st.warm, and leaves the glide frames' roots as they were)
  const SV_WARM_NR_PX = 16;
  const svWarmPane = () => Object.create(paneL, { pw: { value: SV_WARM_NR_PX }, ph: { value: SV_WARM_NR_PX }, warm: { value: true } });
  // (the jobs left [{b, u, asked, scope, mask}], u null for a plane's frame at rest (svRestWarmPlanes), mask for the
  // regions' mask's program (svMaskJobs) and scope set for the scope not shown (svOtherScopeJobs), for what svInvWarmKey
  // names: the chain, the surface, the scope, the colour plane, the colour style and the plane shown; svInvFlushing: a
  // job's frame is still running on the GPU; read by the test hooks; svInvQueuedAt, svInvReadyAt: when the jobs were
  // queued, and since when svReady has read ready, 0 while it does not)
  let svInvJobs = [], svInvWarmKey = null, svInvFlushing = false, svInvQueuedAt = 0, svInvReadyAt = 0;
  // (test hook: no jobs queued while set, and those left dropped; svReady's inverse part, which counts the jobs' glides,
  // built again)
  let svInvWarmOff = false;
  const svInvWarmOffSet = (on) => { svInvWarmOff = !!on; svInvStates = null; if (on) { svInvJobs = []; svCarryRelease(); } };
  const svInvKey = () => `${chainSig[nSteps()]}|${SV.surf}|${SV.scope}|${svT()}|${S.dc}|${Math.round(SV.g.x)}|${glideRevWarmKey()}:${glideRevKey()}`;
  // the glides the jobs make ready, [{b, u}]: each part of the glide on and of the glide back, at most SV_INV_WARM_MAX;
  // [] where there are no jobs (the Landscape, which draws no frames between planes: a program linking there would
  // redraw its pane after the pane settled; no inverse programs; the test hook's warmInv: false)
  function svInvGlides() {
    const globe = SV.surf === 'sphere', out = [];
    if (svInvWarmOff || (!globe && !svFlatSurf(true)) || !paneL || !GLR.inverseState || nSteps() < 1) return out;
    const P = svPlanes(), j = Math.max(0, Math.min(P.length - 1, Math.round(SV.g.x)));
    for (const b of new Set([P[Math.min(P.length - 1, j + 1)], P[j]])) {
      if (b && !isDeriv(b)) for (const u of svGlideParts(b)) out.push({ b, u });
    }
    return out.slice(0, SV_INV_WARM_MAX);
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
    svInvJobs = /** @type {any[]} */ (svInvGlides().map((g) => ({ b: g.b, u: g.u, asked: false }))).concat(svMaskJobs(), svRestWarmPlanes().map((k) => ({ b: k, u: null, asked: false })), svOtherScopeJobs());
    svInvQueuedAt = performance.now();
    svInvReadyAt = 0;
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
    // (the glides' jobs and the regions' mask's of the scope shown done: the carried meshes held back for them start)
    if (!svInvJobs.some((j) => (j.u != null || j.mask) && !j.scope)) svCarryRelease();
    if (!svInvJobs.length) { glideRevWarmed(); return; }
    const key = svInvWarmKey;
    svIdle(() => {
      if (key !== svInvWarmKey || !svInvJobs.length) return;
      if (key !== svInvKey()) { svInvJobs = []; requestRender('L'); return; }
      if (interacting() || svGliding() || typingHold() > 0) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      const now = performance.now();
      if (!svReady(null, false, svNextSteps()).rest) { svInvReadyAt = 0; setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
      if (!svInvReadyAt) svInvReadyAt = now;
      const wait = SV.gate ? 0 : Math.max(svInvQueuedAt, svInvReadyAt, lastInputT) + SV_WARM_IDLE_MS - now;
      if (wait > 0) { setTimeout(svInvWarmNext, Math.max(wait, SV_INV_WARM_AGAIN_MS)); return; }
      const job = svInvJobs[0], globe = SV.surf === 'sphere', T = svT();
      // (a plane's frame at rest, the mask's program and the scope not shown's jobs are put off while a press waits behind
      // the gate)
      if (SV.gate && (job.u == null || job.scope)) { setTimeout(svInvWarmNext, SV_INV_WARM_AGAIN_MS); return; }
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
      const f = glideRevWarmJob(() => svInvFrame(job.b, job.u, globe, job.scope)), h = f && f.h;
      let next = 0;
      if (!f) svInvJobs.shift();
      else if (!job.asked) { GLR.inverseWarmup(f.sts, { start: true }); job.asked = true; }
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
  // ---------------- where links are slow: the glides' own programs before the carried meshes' ----------------
  // Where links are slow (GLR.slowLinks: Direct3D's FXC links each program on the CPU, and links running at once slow
  // each other), a glide whose every frame the inverse pass draws draws no carried mesh: neither the carried meshes'
  // programs (GLR.prestartCarry's) nor their warm draw (svWarmCarry) is any part of what a press of it waits for
  // (svReady's G), and the prestart holds both back while the glides on and back from the plane shown are such glides
  // (svCarryHold), until those glides' jobs here, and the regions' mask's that their landings draw with (svMaskJobs),
  // are done (svCarryRelease, from svInvWarmNext), so the glides' own programs and the mask's link first. They are
  // counted as not started meanwhile (prestartNames' later), so a wait for every program (a Play's) still waits for
  // them, and such a wait, or one for a glide that may draw them, starts them (svGated). On any other renderer nothing
  // is held and every wait counts them
  // the steps a glide from place x0 to x1 goes through: the stage b of each plane it reaches past its first one, so the
  // glide from the plane before it into b (svBetween's), one step at a time
  function svGlideSteps(x0, x1) {
    const P = svPlanes(), out = [];
    const k0 = Math.max(0, Math.floor(Math.min(x0, x1) + SV_REST_U)), k1 = Math.min(P.length - 1, Math.ceil(Math.max(x0, x1) - SV_REST_U));
    for (let k = k0 + 1; k <= k1; k++) out.push(P[k]);
    return out;
  }
  // the steps of the glides on and back from the plane the thread is at (the next press's either way)
  const svNextSteps = () => { const j = Math.round(SV.g.x); return svGlideSteps(j - 1, j + 1); };
  // whether the glides through steps G draw no carried mesh, where links are slow: on the flat plane, one step at a time
  // (not All at once), each step's frames drawn by the inverse pass (svInvPaths, as svCarryExactHom draws a glide's
  // frame) at svNoCarryPlaces, none of whose programs failed to link (a frame whose pass fails draws the carried meshes
  // instead). The places are samples: a step whose frames may draw the carried meshes where they do not look counts as
  // drawing them: one with a visible area of its plane or a later one (svStagedOf's regions, whose pass may refuse past
  // some place, and whose frames go through the regions' mask), and one whose frames draw other sheets' copies
  // (svGlideSheets: each copy runs the chain on its own sheets, and falls back to the carried meshes on its own). False
  // for no steps, elsewhere and on any other renderer. The paths are kept for what svInvListKey names
  let svNoCarryMemo = { key: '', h: new Map() };
  function svGlideNoCarry(G) {
    if (!G || !G.length || !GLR.slowLinks || !GLR.slowLinks() || !GLR.inverseState || SV.surf !== 'plane' || !lFlat() || homAll()) return false;
    try {
      const key = svInvListKey();
      if (svNoCarryMemo.key !== key) svNoCarryMemo = { key, h: new Map() };
      const memo = svNoCarryMemo.h, areas = visibleAreas();
      const drawn = (b, u) => {
        if (!memo.has(b + '|' + u)) memo.set(b + '|' + u, svInvPaths(b, u, 'flat', { r: null }));
        const h = memo.get(b + '|' + u);
        return !!h && h.paths.every((p, i) => svInvState(h, i, b, u, undefined, false) !== 'error');
      };
      return G.every((b) => b > 0 && !isDeriv(b) && !areas.some((x) => shapeStage(x) >= b) && !svMaySheet(b) && svNoCarryPlaces(b).every((u) => drawn(b, u)));
    } catch (e) { return false; }
  }
  // the places svGlideNoCarry looks at in step b's glide: in each part of it (svGlideParts' parts, which split the glide
  // evenly) its middle and SV_NO_CARRY_END from either end
  const SV_NO_CARRY_END = 1 / 64;
  function svNoCarryPlaces(b) {
    const n = svGlideParts(b).length;
    return [...Array(n).keys()].flatMap((i) => [i / n + SV_NO_CARRY_END, (i + 0.5) / n, (i + 1) / n - SV_NO_CARRY_END]);
  }
  // whether a frame of step b's glide on the plane may draw other sheets' copies (svGlideSheets, as its colour asks for
  // them): a multivalued step up to b whose sheets the glide draws
  const svMaySheet = (b) => svColoured(b) && !svMaskOn() && SV.glideSheets !== 1
    && Funcs.sheetSteps(S.steps, built).some((e) => e.k <= b && SV_SHEET_STEPS.includes(S.steps[e.k - 1].type));
  // (the prestart has held the carried meshes back)
  let svCarryHeld = false;
  // whether the prestart holds them back now: the glides on and back from the plane shown draw no carried mesh, the jobs
  // that link those glides' programs run (svInvWarmOff stops them), and no wait is on that may draw them
  function svCarryHold() {
    svCarryHeld = !svInvWarmOff && !(SV.gate && !svGlideNoCarry(SV.gate.G)) && svGlideNoCarry(svNextSteps());
    return svCarryHeld;
  }
  // the carried meshes held back by the prestart started: their programs, then their warm draw
  function svCarryRelease() {
    if (!svCarryHeld) return;
    svCarryHeld = false;
    if (GLR.prestartCarry) GLR.prestartCarry(false);
    svWarmCarry(0);
  }
