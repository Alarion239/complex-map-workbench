  // ---------------- regions on the GPU ----------------
  let clipWin = { x0: -4, x1: 4, y0: -4, y1: 4 };
  const kindType = (s) => Region.KINDS[s.kind].type;
  // (an external ray's angle, and whether its curve or an equipotential's is the full trace yet: Region
  // traces them in idle slices and asks for the redraw when one lands)
  const shapeKey = (s) => JSON.stringify([s.kind, s.p, s.a, s.b, s.c, s.m, s.r, s.r1, s.r2, s.t1, s.t2, s.pts, s.expr, s.complement, s.n, s.nc, s.nr, s.theta, Region.dhStamp(s)]);
  Region.dhAsync = { ready: () => requestRender('L', 'R') };
  const MESH_L = 4; // every base triangle is split into MESH_L^2 triangles on the GPU
  const fullRes = () => Math.max(10, Math.min(480, Math.round(S.meshN / MESH_L)));   // Max (1920): 480 base cells per side
  // The drag-time mesh cap (meshN 240 while a shape is moved or reshaped) applies only when the drag's frames would
  // leave the 60 fps budget (motion-vs-rest, minor finding: a capped mesh is a coarser look than the rest frame): when
  // the shape's last full-resolution mesh took more than DRAG_BUILD_MS to build (each drag frame rebuilds it), or once
  // two frames of this drag have run over the budget. The cap then holds until the drag ends (one look per gesture).
  const DRAG_BUILD_MS = 4, FRAME_BUDGET_MS = 14;   // compare_perf.py BUDGET60: a frame <= 14 ms
  function baseRes(s, r) {
    const full = fullRes();
    if (!(drag && (drag.mode === 'handle' || drag.mode === 'move'))) return full;
    const cap = Math.max(10, Math.round(240 / MESH_L));
    if (full <= cap) return full;
    if (!drag.capMesh && drag.shape === s && r && r.buildMs && r.buildMs[full] > DRAG_BUILD_MS) drag.capMesh = true;
    // (only the dragged shape: the others keep their meshes, and their looks, through the drag)
    return drag.capMesh && drag.shape === s ? cap : full;
  }
  const gpu = new Map(); // shape id -> {meshKey, mesh, meshRes, builds (of its mesh), lineKey, lineRes, polys, refKey, fix: {L, R}, hold, live}
  function destroyFix(r) {
    for (const k of Object.keys(r.fix || {})) { const f = r.fix[k]; if (f && f.extraRes) GLR.destroy(f.extraRes); }
    r.fix = {};
  }
  // ---- the (mesh, fix-up) pairs on screen (motion-vs-rest causes 2 and 3) ----
  // A forward-drawn mesh is never shown without its fix-up while a fixed pair of the same shape exists:
  // - r.hold: the last complete pair {mesh, meshRes, meshKey, fix, fadeBox, skey, lref}. It is drawn for a role in place
  //   of a newer mesh whose fix-up for that role has not landed yet, when it shows the same shape (a re-centred clipWin,
  //   another base resolution) or the shape is being dragged (its live fix-up then lands within a frame or two).
  // - the strokes go with the fill drawn: a pair (the hold, a live job's mesh) names in lref the lineKey of the strokes
  //   it was drawn with; when the strokes are rebuilt (a drag move, a re-centre) the old ones are kept in r.lpool while
  //   a pair names them, and a hold is drawn with them (the fill one position behind its outline in a drag).
  //   The new strokes are drawn once the current mesh is (fill and outline trail together, never apart).
  // - r.live: the dragged shape's fix-up job, advanced inside the motion frames (LIVE_SLICE ms per frame) instead of
  //   waiting for the pointer-up; a newer mesh does not cancel it: it finishes its own mesh, which becomes the hold,
  //   and the next job takes the newest mesh. After the pointer-up it runs on (r.liveTail) until the last mesh is fixed.
  // LIVE_SLICE ms per frame at least; more while the frame so far leaves room under LIVE_FRAME_MS (of the 14 ms 60 fps
  // budget), so a fix-up that fits lands in the frame that built its mesh and no hold frame is drawn
  const LIVE_SLICE = 4, LIVE_FRAME_MS = 9;
  let liveMsUsed = 0;   // the live fix-up time spent in this animation frame (frame() resets it)
  let frameStartT = -1e9;   // performance.now() at the start of the current animation frame
  const dragsShape = (s) => !!(drag && drag.shape === s && (drag.mode === 'move' || drag.mode === 'handle'));
  const liveOn = (s, r) => !!(r && (r.live || r.liveTail)) || dragsShape(s);
  function freePair(p) {
    if (!p) return;
    for (const k of Object.keys(p.fix || {})) { const f = p.fix[k]; if (f && f.extraRes) GLR.destroy(f.extraRes); }
    GLR.destroy(p.meshRes);
  }
  // the kept strokes no pair names any more are freed (all of them with all = true)
  function gcLines(r, all) {
    if (!r.lpool || !r.lpool.size) return;
    for (const [k, L] of [...r.lpool]) {
      if (!all && ((r.hold && r.hold.lref === k) || (r.live && r.live.lref === k))) continue;
      GLR.destroy(L.lineRes); r.lpool.delete(k);
    }
  }
  // the strokes to draw with the pair pm (from pairFor): the current ones, or the kept ones a hold was drawn with
  function linesOf(r, pm) {
    if (pm === r || !pm || pm.lref === undefined || pm.lref === r.lineKey) return r;
    const L = r.lpool && r.lpool.get(pm.lref);
    return L || r;
  }
  function dropHold(r) { const h = r.hold; r.hold = null; freePair(h); }
  function dropLive(r) {
    const j = r.live;
    r.live = null; r.liveTail = false;
    if (j && j.owned) freePair({ meshRes: j.meshRes, fix: j.fixDone });
  }
  // the current mesh is being replaced: keep it as the hold when it is complete, hand it to the live job that is fixing
  // it, or free it
  function retireMesh(r) {
    const job = r.live && !r.live.owned && r.live.meshKey === r.meshKey ? r.live : null;
    if (job) Object.assign(job, { owned: true, fixDone: r.fix, fadeBox: r.fadeBox, skey: r.skey });
    else if (r.meshRes && Object.values(r.fix || {}).some((f) => f && f.res && f.meshKey === r.meshKey)) {
      dropHold(r);
      r.hold = { mesh: r.mesh, meshRes: r.meshRes, meshKey: r.meshKey, fix: r.fix, fadeBox: r.fadeBox, skey: r.skey, lref: r.lineKey };
    } else { destroyFix(r); GLR.destroy(r.meshRes); }
    r.fix = {};
  }
  // the pair drawn for role: the current mesh with its fix-up, or the hold while the current one has none yet
  function pairFor(s, r, role) {
    const fx = role && r.fix[role] && r.fix[role].meshKey === r.meshKey ? r.fix[role] : null;
    const h = r.hold;
    if (fx || !role || !h || !h.fix[role] || !h.meshRes) return { p: r, fx };
    if (h.skey !== r.skey && !liveOn(s, r)) return { p: r, fx: null };
    // (a hold of another geometry whose strokes are gone is not drawn: a fill apart from its outline is worse)
    if (h.skey !== r.skey && h.lref !== r.lineKey && !(r.lpool && r.lpool.has(h.lref))) return { p: r, fx: null };
    return { p: h, fx: h.fix[role] };
  }
  // the roles whose fix-up of shape s is missing for its current mesh and map
  function liveNeeds(s, r) {
    const out = [];
    for (const tg of fixTargets()) {
      if (tg.need && !tg.need(s)) continue;
      const f = r.fix[tg.role];
      if (f && f.meshKey === r.meshKey && f.mapKey === tg.key) continue;
      out.push(tg);
    }
    return out;
  }
  function bindLive(r, job, res) {
    const make = (old) => {
      const fx = old && old.skip ? old : { meshKey: job.meshKey, skip: GLR.createSkip(job.meshRes, res.flags) };
      if (old && old.skip) GLR.setSkip(fx.skip, res.flags);
      if (fx.extraRes) GLR.destroy(fx.extraRes);
      fx.extraRes = res.extra.length ? GLR.createMesh(res.extra) : null;
      fx.mapKey = job.mapKey; fx.res = res;
      return fx;
    };
    if (!job.owned && job.meshKey === r.meshKey) {
      const old = r.fix[job.role];
      r.fix[job.role] = make(old && old.meshKey === r.meshKey ? old : null);
      // a hold that the current mesh now covers in every role it was drawn for is no longer needed
      if (r.hold && holdCovered(r)) dropHold(r);
    } else if (r.fix[job.role] && r.fix[job.role].meshKey === r.meshKey) {
      // the newest mesh already has its own fix-up for this role: the finished older pair is not needed
      freePair({ meshRes: job.meshRes, fix: job.fixDone });
    } else {
      // a newer mesh replaced the job's while it ran: the finished pair is the hold until the newest mesh has its own
      const fix = job.fixDone || {};
      const old = fix[job.role];
      fix[job.role] = make(old && old.meshKey === job.meshKey ? old : null);
      dropHold(r);
      r.hold = { mesh: job.mesh, meshRes: job.meshRes, meshKey: job.meshKey, fix, fadeBox: job.fadeBox || null, skey: job.skey, lref: job.lref };
    }
    gcLines(r);
    requestRender(job.role);
  }
  // advance the dragged shape's fix-up inside this frame (at most LIVE_SLICE ms per frame for all panes)
  function liveFix(s, r) {
    if (!GLR.ok || kindType(s) !== 'area') return;
    const dragging = dragsShape(s);
    if (dragging) r.liveTail = true;
    if (!r.liveTail && !r.live) return;
    const t0 = performance.now();
    for (;;) {
      if (!r.live) {
        const need = r.mesh && r.meshRes ? liveNeeds(s, r) : [];
        if (!need.length) { if (!dragging) r.liveTail = false; liveMsUsed += performance.now() - t0; return; }
        const tg = need[0];
        const budget = { ms: 0 };
        r.live = { role: tg.role, mapKey: tg.key, budget, gen: fixGen(r.mesh, tg.F, budget), mesh: r.mesh, meshRes: r.meshRes, meshKey: r.meshKey, skey: r.skey, lref: r.lineKey, owned: false };
      }
      const now = performance.now();
      const left = Math.max(LIVE_SLICE - liveMsUsed - (now - t0), LIVE_FRAME_MS - (now - frameStartT));
      if (left < 0.25) break;
      const job = r.live;
      job.budget.ms = left;
      let st;
      try { st = job.gen.next(); } catch (e) { console.error('live fix-up', e); dropLive(r); return; }
      job.ms = (job.ms || 0) + performance.now() - now; job.frames = (job.frames || 0) + 1;
      if (!st.done) break;
      r.liveStat = [+job.ms.toFixed(1), job.frames];
      r.live = null;
      bindLive(r, job, st.value);
    }
    liveMsUsed += performance.now() - t0;
    // not finished: the next frame goes on with it (also after the pointer-up, with no input to ask for frames)
    requestRender('L', 'R');
  }
  function dropShapeGPU(id) {
    lastPath.delete('R|' + id); lastPath.delete('L|' + id);
    smDropShape(id);
    const r = gpu.get(id);
    if (!r) return;
    destroyFix(r);
    dropHold(r); dropLive(r); gcLines(r, true);
    GLR.destroy(r.meshRes); GLR.destroy(r.lineRes); for (const k in r.rept || {}) if (r.rept[k]) GLR.destroy(r.rept[k].res);
    gpu.delete(id);
  }
  function dropAllGPU() { for (const id of [...gpu.keys()]) dropShapeGPU(id); }
  // o: curvesOf options ({reach: 'sphere'}: the settle-time refinement, SPEC 9.1; formula contours then carry the
  // stretched mesh's outer box, so the ones that end on it continue as rays)
  function sourceCurves(s, mesh, o) {
    let out = [];
    try { out = Region.curvesOf(s, clipWin, o); } catch (e) { out = []; }
    if (s.kind === 'formula' && mesh) {
      for (const c of mesh.contours) {
        const pc = Region.polyCurve(c.pts, false);
        if (pc && o && o.reach === 'sphere' && mesh.stretched && mesh.outer && !c.closed) Object.assign(pc, { outer: mesh.outer, openSides: mesh.open, cell: mesh.cell });
        if (pc) out.push(pc);
      }
    }
    return out;
  }
  // a usable meshing window: finite, positive size (a degenerate one, e.g. restored from a saved state, would
  // leave every unbounded shape without a mesh)
  const goodWin = (w) => !!w && w.x1 - w.x0 > 0 && w.y1 - w.y0 > 0 && Number.isFinite(w.x0 + w.x1 + w.y0 + w.y1);
  // (o.base: the mesh's base resolution, overriding the drawing's: the steps view's whole-plane carry mesh, which has
  // no edge to draw; each fragment's colour is its own point's exactly, the mesh only places it; o.win: the window its
  // mesh is cut to, overriding winOf(s): the steps view's outer ring of carried points, past clipWin; o.lines false: no
  // strokes, for a mesh only the carried colour draws: that ring; o.warm: a warm-up's shape, never shown, whose new
  // mesh schedules no fix-up pass: 19-steps-warm.js's svWarmLines)
  function shapeGPU(s, o) {
    if (!goodWin(clipWin)) { clipWin = viewBox(S.srcView); if (!goodWin(clipWin)) clipWin = { x0: -4, x1: 4, y0: -4, y1: 4 }; setOpt('clipWin', clipWin); }
    const win = (o && o.win) || winOf(s);
    let r = gpu.get(s.id);
    if (!r) { r = { fix: {} }; gpu.set(s.id, r); }
    const t = kindType(s);
    const sk = shapeKey(s);
    if (t === 'area') {
      const base = (o && o.base) || baseRes(s, r);
      let bb = null;
      try { bb = Region.bboxOf(s); } catch (e) { bb = null; }
      const ww = win.x1 - win.x0, wh = win.y1 - win.y0;
      const stretched = !bb || (bb.x1 - bb.x0) > 3 * ww || (bb.y1 - bb.y0) > 3 * wh;
      const key = sk + '|' + base + (stretched ? '|' + JSON.stringify(win) : '');
      if (r.meshKey !== key) {
        let mesh = null;
        const tb = performance.now();
        try { mesh = Region.buildMesh(s, win, base); s._err = null; } catch (err) { s._err = err.message; mesh = null; }
        // (the build time at each resolution: the drag-time cap reads the full-resolution one)
        (r.buildMs || (r.buildMs = {}))[base] = performance.now() - tb;
        retireMesh(r);
        r.builds = (r.builds || 0) + 1;
        r.mesh = mesh;
        r.meshKey = key;
        r.skey = sk;
        r.fadeBox = null;
        r.meshRes = mesh && mesh.tri.length && GLR.ok ? GLR.createMesh(Region.meshInstances(mesh)) : null;
        if (!(o && o.warm)) scheduleFix();
      }
      // a hold of another geometry is shown only while the shape's live fix-up runs
      if (r.hold && r.hold.skey !== sk && !liveOn(s, r)) dropHold(r);
    } else if (r.meshRes || r.mesh) {
      // a shape that is no longer an area (its id reused) gives back its mesh and map caches
      destroyFix(r); dropHold(r); dropLive(r); GLR.destroy(r.meshRes);
      r.meshRes = r.mesh = r.meshKey = null;
    }
    // a curve formula that does not classify as a curve (a saved state, a stricter parser) says why in its row
    if (s.kind === 'fcurve') { try { Region.curveDesc(s); s._err = null; } catch (e) { s._err = e.message; } }
    if (t !== 'point' && !(o && o.lines === false)) {
      const lkey = sk + '|' + JSON.stringify(win) + (s.kind === 'formula' ? '|' + r.meshKey : '');
      if (r.lineKey !== lkey) {
        // a pair still on screen (the hold) or on its way to it (the live job's mesh) keeps the strokes it was drawn
        // with: fill and strokes then change together, when the new mesh's fix-up lands (a re-centred clipWin, a drag)
        if (r.lineKey !== undefined && ((r.hold && r.hold.lref === r.lineKey) || (r.live && r.live.lref === r.lineKey)) && !(r.lpool && r.lpool.has(r.lineKey))) {
          (r.lpool || (r.lpool = new Map())).set(r.lineKey, { lineRes: r.lineRes, lineKey: r.lineKey, open: r.open, lpolys: r.lpolys, lorigin: r.lorigin, arcs: r.arcs });
          r.lineRes = null;
        }
        const polys = sourceCurves(s, r.mesh).map((c) => Region.sampleCurve(c, win)).filter((p) => p.length >= 4);
        // sent relative to the window centre (precision far from 0 and at deep zoom)
        const origin = [(win.x0 + win.x1) / 2, (win.y0 + win.y1) / 2];
        // the refined samples (SPEC 9.1) are built right here when they fit the frame's budget (a shape
        // drag, a new clipWin after a left-plane pan or zoom, an edit), so motion frames and rest frames draw the same
        // strokes. The unrefined samples are drawn only when the refinement does not fit (the settle job then swaps it in).
        // r.polys keeps the unrefined samples whatever is drawn: labels, chevrons, fits and hit tests read them (SPEC 9.1:
        // every other caller reads the same samples); r.lpolys holds the drawn ones (createLines order, dash arcs).
        // (a quick curve of a ray or an equipotential, c moving: not refined at every frame; the full trace
        // that lands at rest is, as the settle job refines the rest)
        const ref = Region.dhStamp(s) === 'q' ? null : refineNow(s, r, lkey, origin);
        const lp = ref ? ref.polys : polys;
        GLR.destroy(r.lineRes);
        r.lineRes = lp.length && GLR.ok ? GLR.createLines(lp, origin) : null;
        r.polys = polys; r.lpolys = lp; r.lorigin = origin;
        r.lineKey = lkey;
        r.lskey = sk;
        r.refKey = ref ? ref.key : undefined;
        r.arcs = null;
        r.open = t === 'area' && Region.isOpen(s);
        if (!ref) scheduleLines();
      }
    }
    gcLines(r);
    return r;
  }

  // ---------------- maps (what each view shows) ----------------
  const stageMap = (k) => ({ mode: 0, a: 0, b: k });
  // a shape drawn in an intermediate plane: s.stage = k (absent: the z-plane, stage 0). It is drawn in its own
  // plane and, forward only, in every later one: shapeMap turns a view's map of the z-plane's shapes ({mode 0, a 0,
  // b j}) into this shape's ({a k, b j}), or null where it is not drawn (j < k, a d/dz between, a homotopy)
  const shapeStage = (s) => (s && Number.isInteger(s.stage) && s.stage > 0 ? s.stage : 0);
  function shapeMap(s, map) {
    const k = shapeStage(s);
    if (!k) return map;
    if ((map.mode || 0) !== 0 || (map.a || 0) !== 0) return null;
    const b = map.b || 0;
    return k <= b && !derivIn(k, b) ? { mode: 0, a: k, b } : null;
  }
  // its CPU map into plane k, given F, the map of the z-plane's shapes into it (null: not drawn there; k undefined: a
  // homotopy, where only the z-plane's shapes are drawn)
  function shapeF(s, F, k) {
    const j = shapeStage(s);
    if (!j) return F;
    return Number.isInteger(k) && j <= k && !derivIn(j, k) ? rangeF(j, k) : null;
  }
  // the window a shape is meshed and sampled in: the z-plane's (clipWin) or its plane's (stageWins: X's view the last
  // time X showed that plane; before that the shape's own box, with room around it)
  const stageWins = new Map();
  function winOf(s) {
    const k = shapeStage(s);
    if (!k) return clipWin;
    const w = stageWins.get(k);
    if (w && goodWin(w)) return w;
    let bb = null;
    try { bb = Region.bboxOf(s); } catch (e) { bb = null; }
    if (bb && Number.isFinite(bb.x0) && Number.isFinite(bb.y1)) {
      const h = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0, 1e-3) * 1.5, cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
      return { x0: cx - h, x1: cx + h, y0: cy - h, y1: cy + h };
    }
    return clipWin;
  }
  // the window of plane k (the z-plane's for 0)
  const stageWin = (k) => (k > 0 ? stageWins.get(k) || viewBox(leftView()) : clipWin);
  // the shapes X edits: those of the plane it shows (the z-plane's at focus 0)
  const planeShapes = () => { const k = leftStage(); return S.shapes.filter((s) => shapeStage(s) === k); };
  // X shows plane k (> 0): its window follows X's view as clipWin follows it for the z-plane (rounded, kept while the
  // view stays within it)
  function noteStageWin(k, b) {
    if (!(k > 0)) return;
    const q = Math.max(b.x1 - b.x0, b.y1 - b.y0) * 1e-4;
    if (!(q > 0) || !Number.isFinite(q)) return;
    const nb = { x0: Math.floor(b.x0 / q) * q, x1: Math.ceil(b.x1 / q) * q, y0: Math.floor(b.y0 / q) * q, y1: Math.ceil(b.y1 / q) * q };
    if (!goodWin(nb)) return;
    const o = stageWins.get(k);
    if (o && goodWin(o)) {
      const ow = o.x1 - o.x0, nw = nb.x1 - nb.x0;
      const shift = Math.max(Math.abs((nb.x0 + nb.x1 - o.x0 - o.x1) / 2), Math.abs((nb.y0 + nb.y1 - o.y0 - o.y1) / 2));
      if (!(nw / ow > WIN_RETAKE_ZOOM || ow / nw > WIN_RETAKE_ZOOM || shift > WIN_RETAKE_SHIFT * Math.min(ow, nw))) return;
    }
    stageWins.set(k, nb);
  }
  // the focused map at t = end, on the left plane (a focused d/dz step's stage is a map of z)
  const endMap = () => (S.focus === 0 ? { mode: 0, a: 0, b: nSteps() } : focusDeriv() ? { mode: 0, a: 0, b: S.focus } : { mode: 0, a: S.focus - 1, b: S.focus });
  // the map the shown plane is coloured from: the map into the colour plane (19), or the classic core's map while it
  // draws a glide frame (svStillMap, 19-steps-classic.js: set for one still() call, which draws before it returns, so
  // no other draw reads it)
  const focusMap = () => svStillMap || svMap();
  // the map the Cauchy style is drawn of: the whole chain, whichever plane the steps view's thread is parked at (cauchyF is the same map as a function)
  const cauchyMap = () => endMap();
  // The deformation transport, for the renderer: null when closed. map/F: H_t as a map of the left plane (the plot
  // of Phase, Landscape and the phase sphere; map.base names that plane's stage when it is not the z-plane);
  // imageMap/imageF: H_t of the shapes' z-plane (Image, the regions sphere).
  // (the arithmetic is src/homrange.ts; these keep their names)
  const HR = HomRange.make({ n: () => S.steps.length, stepFn, isDeriv, stepActive, stageF, rangeF, built: () => built, C, sig: () => chainSig[nSteps()] + '|' + S.steps.map((st) => st.uid || '').join(',') });
  // the bracket a…b (S.sv.range) in its normal form, or null (absent, focus k, or no step outside it)
  const homRangeOk = () => HR.resolve(S);
  const rangeKey = () => { const r = homRangeOk(); return r ? `${r.a}-${r.b}` : ''; };
  // the bracket's pre and post: the active steps before a and after b (at focus 0 with a bracket)
  function rangeParts() { return partsOf(homRangeOk()); }
  function partsOf(r) {
    if (!r) return null;
    const pre = [], post = [];
    for (let k = 1; k < r.a; k++) if (stepActive(k)) pre.push(k);
    for (let k = r.b + 1; k <= nSteps(); k++) if (stepFn(k)) post.push(k);
    return { a: r.a, b: r.b, pre, post };
  }
  function morphRange() { return HR.range(S); }
  const morphOn = () => morph.open && morphRange().steps.length > 0;
  // the step glide's chain position, which the frame loop copies into morph.T while it owns T (glideStep, 09)
  const glide = HomRange.glider();
  // All at once (S.sv.all): H_t = h_{n,t} o ... o h_{1,t} with one t in [0, 1] for every step (map mode 3); offered
  // for two or more steps without a d/dz (a d/dz is an operator on the chain, not a map with a homotopy of its own).
  // morphLen: the end of the transport's time, m steps one after another, or 1.
  const allAtOnce = () => { const R = morphRange(); return HR.allAtOnce(S, R); };
  const morphLen = () => (allAtOnce() ? 1 : morphRange().steps.length);
  // the primes of a point's label under the deformation: the stages before the bracket, the bracketed steps begun (all
  // of them at once for t > 0) and the post (SPEC 3.2; at focus k and with no bracket)
  // (with a bracket the count is the stage reached, bypassed steps included, so the end reads n
  // primes as the static F-image does; with a live post the moving point Q(G_t(P(z₀))) is no stage of the chain
  // (H_0(z₀) = f_3(z₀) in a pullback is not w_1(z₀) = z₀′), so it reads Hₜ(z₀): -1, pointLabel)
  const morphPrimes = () => {
    const R = morphRange();
    if (!R.r) return R.lo + (allAtOnce() ? (morph.T > 0 ? R.steps.length : 0) : Math.ceil(morph.T)) + (R.p1 - R.b);
    const p = rangeParts();
    if (p && p.post.length) return -1;
    const m = R.steps.length, j = allAtOnce() ? (morph.T > 0 ? m : 0) : Math.min(m, Math.ceil(morph.T));
    return j >= m ? R.p1 : j > 0 ? R.steps[j - 1] : R.lo;
  };
  // the natural homotopy of step k at t, a map of its input plane (a straight line when the step has none: a constant
  // or a formula that is not recognisably a catalog map, funcs.js); the identity at t <= 0 and f at t >= 1 (D3)
  const homF = (k, t) => HR.homF(k, t);
  // GPU map spec, CPU function and a label for the current morph time. rel: the source points live in the plot's
  // own plane (the left plane, the input of a focused step: map.base = its stage) instead of the shapes' z-plane;
  // base: an explicit source stage (the merged plane's probe with a pre). A d/dz step deforms along the straight line
  // from G_{k−1} to G_k. With a bracket the steps after it act in full (map.post, map.b).
  function morphState(rel, base) {
    const s = HR.state(S, morph.T, rel, base), L = s.label;
    const rg = L.kind === 'all' && L.part ? homRangeOk() : null;
    const label = L.kind === 'none' ? $t('no active steps')
      : L.kind === 'all' ? (rg ? $t('steps {range} at once · t = {t}', { range: `${rg.a}–${rg.b}`, t: I18N.num(L.t.toFixed(2)) }) : $t('all steps · t = {t}', { t: I18N.num(L.t.toFixed(2)) }))
        : $t('step {k} · {name} · t = {t}', { k: L.k, name: built[L.k - 1] && built[L.k - 1].def ? built[L.k - 1].def.label : '', t: I18N.num(L.t.toFixed(2)) });
    return { map: s.map, F: s.F, label, key: s.key, H0F: s.H0F, H0Map: s.H0Map };
  }
  // the one setter of the bracket (SPEC 3.2): r = {a, b} or null (every step); normalised; the deformation starts over
  // at t = 0 as for a new focus (the play state is kept); saved unless a preview (a drag's snaps); not an undo step
  function setHomRange(r, opt = {}) {
    const before = rangeKey();
    if (r && Number.isInteger(r.a) && Number.isInteger(r.b)) { const nr = HR.normal(r.a, r.b); if (nr) HR.write(S, nr); else setDeform('range', null); } else setDeform('range', null);
    const after = rangeKey();
    if (before !== after || opt.force) {
      morph.T = 0; morph.seg = null; morph.u = 0;
      if (!opt.preview) scheduleFix();   // (a drag's fix-ups wait for the release)
      soundFunctionChanged();
      if (opt.preview) {
        // (a drag's snap: the planes only, a uniform change; the Inspector, the transport and the fit follow at the
        // release, setHomRange(…, {force}))
        requestRender('L', 'R');
      } else {
        requestRender('L', 'R', 'P');
        updateFocusUI();
      }
    }
    if (!opt.preview) save();
    return homRangeOk();
  }

  // ---------------- fix-ups: refine triangles that straddle cuts or touch poles ----------------
  // Runs on the CPU after interaction settles; a stale fix-up stays visually correct because the GPU
  // re-validates every refined triangle with the current map.
  const fixJob = { token: 0, timer: 0 };
  function scheduleFix() {
    clearTimeout(fixJob.timer);
    fixJob.token++;
    fixJob.timer = setTimeout(runFix, 160);
    scheduleLines();
  }
  // need(s): some visible consumer of the role draws shape s forward (SPEC 10.4: the flat pane and the globe of role
  // R, the left plane or the left globe of role L); a shape every consumer draws inverse (or is about to: pending)
  // needs no fix-up
  function fixTargets() {
    const out = [];
    const lk = leftStage();
    const needs = (map, role, kind) => (s) => pathOf(s, map, role, kind, { status: true }).path === 'forward';
    if (lk > 0) out.push({ role: 'L', F: stageF(lk), key: 'S' + chainSig[lk], need: needs(stageMap(lk), 'L', lGlobe() ? 'globe' : 'flat') });
    if (svFixWant) out.push(svFixWant);
    return out;
  }
  const yieldNow = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  // a yield between idle slices without the 4 ms clamp of nested setTimeout(0) (which held the SphereMesh driver at
  // about 40% duty: 3 ms of work per 7.6 ms): a background-priority task (scheduler.postTask: rendering and input run
  // first), else a MessageChannel message. Frames still render between slices.
  const yieldCh = new MessageChannel(), yieldQ = [];
  yieldCh.port1.onmessage = () => { const r = yieldQ.shift(); if (r) r(); };
  const yieldTask = () => (typeof scheduler !== 'undefined' && scheduler && typeof scheduler.postTask === 'function'
    ? scheduler.postTask(() => {}, { priority: 'background' })
    : new Promise((r) => { yieldQ.push(r); yieldCh.port2.postMessage(0); }));
  // fix-ups never compete with motion: a homotopy, a view or camera tween, a drag, or the steps view's
  // glide, scrub or play (svGliding: the left pane's plane follows the thread, and a fix-up of the plane it passes
  // would run its slices between the scrub's frames)
  const fixBusy = () => !!(tweens.length || camTweens.length || drag || svGliding());
  const FIX_SLICE = 5; // ms of work between yields (spec 8.3: idle slices of at most 6 ms)
  // fixGen's deepest subdivision of a failing triangle (FIX_DEPTH; a test hook's fixDepth makes a deeper reference)
  const FIX_DEPTH = 5;
  let fixMaxDepth = FIX_DEPTH;
  // the idle job: the fix-up of one mesh in FIX_SLICE ms slices, waiting out any motion between them (fixBusy); null
  // when the job went stale (fixJob.token moved on)
  async function computeFix(mesh, F, token, keepFailed, tol = null) {
    const g = fixGen(mesh, F, { ms: FIX_SLICE }, keepFailed, tol);
    for (;;) {
      const st = g.next();
      if (st.done) return st.value;
      // (the slices run, counted where a measurement sets __svPathStats)
      const ps = globalThis.__svPathStats;
      if (ps) ps.fixSlices = (ps.fixSlices || 0) + 1;
      await yieldNow();
      while (fixBusy() && token === fixJob.token) await yieldNow(60);
      if (token !== fixJob.token) return null;
    }
  }
  // The steps view's cap on the midpoint test's subdivision (fixGen's refine, with the view's tolerance tolV: its box, its
  // device pixel px, its chain's kind), so its extra mesh carries no pieces the view cannot tell apart (#3924). A piece
  // the midpoint test would split is kept whole when its seven samples' images (P: its corners and edges' midpoints
  // around it, z their sources, flat; wm its centroid's) either
  // (i) all lie outside the view's box widened by their own extent (nearView's rule): the piece draws no pixel of any
  //     view the fix-up serves, and a view past the box makes a new fix-up (svFixTol). The widening is what keeps a piece
  //     beside a pole split, whose image bends between its samples by up to its own extent; or
  // (ii) all fit within one device pixel, and the map has no critical point in or beside the piece, where a pixel's
  //     source swings across the piece and an unsplit one draws a speck: kind 'holo' (every step analytic), the
  //     difference quotients along its six edges' halves, f' there, turn by at most pi/2 a step and wind 0 times,
  //     and those from its centroid to its edges' midpoints are at least a quarter of the smallest of the six (a zero
  //     of f' just outside); kind 'smooth' (a step real-analytic in z and its conjugate, svFixKind), the Jacobian's
  //     determinant has one sign over the six triangles fanned from the centroid and the four the midpoints cut, and
  //     the middle one's at least a quarter of the smallest corner one's (a fold, where it changes sign).
  //     One device pixel (svFixTol's px, the pixel rounded down to a power of 2) is the bound by construction: a piece
  //     split inside one pixel moves where that pixel samples the map by less than the pixel, and with no critical
  //     point or fold beside it the colour does not swing across it. A wider threshold can read the same where a map
  //     is nearly linear over the piece; it is not the bound.
  // A piece split further still meets the same test; one that fails it is split as before. -> 1 kept by (i), 2 by (ii), 3
  // split by the kind's test though its image fits in a pixel, 0 split. (fixCapSlot: a test hook's {off}, the uncapped
  // fix-up; null on the published page)
  let fixCapSlot = null;
  function fixCapped(tv, z, P, wm) {
    const X = P.map((w) => w.re).concat(wm.re), Y = P.map((w) => w.im).concat(wm.im);
    if (!X.concat(Y).every(Number.isFinite)) return 0;
    const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), d = Math.max(x1 - x0, y1 - y0), b = tv.box;
    if (x1 < b.x0 - d || x0 > b.x1 + d || y1 < b.y0 - d || y0 > b.y1 + d) return 1;
    if (!(d < tv.px)) return 0;
    return fixNoCrit(tv.kind, z, P, wm) ? 2 : 3;
  }
  // (whether the map has no critical point (kind 'holo') or fold (kind 'smooth') in or beside the piece: fixCapped's (ii))
  function fixNoCrit(kind, z, P, wm) {
    const zc = [(z[0] + z[4] + z[8]) / 3, (z[1] + z[5] + z[9]) / 3];
    // (the quotient (w_j - w_i) / (z_j - z_i) of samples i and j, -1 the centroid)
    const q = (i, j) => {
      const wi = i < 0 ? wm : P[i], wj = j < 0 ? wm : P[j], zi = i < 0 ? zc : [z[2 * i], z[2 * i + 1]], zj = j < 0 ? zc : [z[2 * j], z[2 * j + 1]];
      const dx = zj[0] - zi[0], dy = zj[1] - zi[1], n = dx * dx + dy * dy, ur = wj.re - wi.re, ui = wj.im - wi.im;
      return [(ur * dx + ui * dy) / n, (ui * dx - ur * dy) / n];
    };
    if (kind === 'holo') {
      const E = [0, 1, 2, 3, 4, 5].map((i) => q(i, (i + 1) % 6)), mag = E.map((v) => Math.hypot(v[0], v[1])), lo = Math.min(...mag);
      if (!(lo > 0)) return false;
      let turn = 0;
      for (let i = 0; i < 6; i++) {
        const [a, c] = [E[i], E[(i + 1) % 6]], s = Math.atan2(a[0] * c[1] - a[1] * c[0], a[0] * c[0] + a[1] * c[1]);
        if (Math.abs(s) > Math.PI / 2) return false;
        turn += s;
      }
      return Math.abs(turn) < Math.PI && [1, 3, 5].every((i) => Math.hypot(...q(-1, i)) >= lo / 4);
    }
    // (kind 'smooth': the signed ratio of image to source area of the triangle on samples i, j, k)
    const det = (i, j, k) => {
      const pt = (n) => (n < 0 ? [zc, [wm.re, wm.im]] : [[z[2 * n], z[2 * n + 1]], [P[n].re, P[n].im]]), A = pt(i), B = pt(j), Cc = pt(k);
      const area = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (w[0] - u[0]) * (v[1] - u[1]);
      return area(A[1], B[1], Cc[1]) / area(A[0], B[0], Cc[0]);
    };
    const fan = [0, 1, 2, 3, 4, 5].map((i) => det(-1, i, (i + 1) % 6)), corner = [det(0, 1, 5), det(2, 3, 1), det(4, 5, 3)], mid = det(1, 3, 5), all = fan.concat(corner, [mid]);
    if (!(all.every((v) => v > 0) || all.every((v) => v < 0))) return false;
    return Math.abs(mid) >= Math.min(...corner.map(Math.abs)) / 4;
  }
  // The fix-up computation as a generator: it yields (to its driver) whenever it has run for slice ms since it was
  // last resumed, and returns {flags, extra, trouble, keepFailed}. Two drivers: computeFix (the idle job above) and liveFix (the shape
  // being dragged, advanced inside its motion frames, so its fix-up keeps up with the drag). tolV (the steps view's,
  // svFixTol): {t, box}, a cell the midpoint test passes whose image meets the box is refined, without cracks, while its
  // edges' or its centroid's images stray more than t from their chords' (the view's pixels: a colour's contour bends at
  // each piece's edges by about that much; tolCell below)
  function* fixGen(mesh, F0, slice, keepFailed = false, tolV = null) {
    let F = F0;
    // TEST-HOOK (dropped from the published page by build.py)
    // (the map's evaluations and the cap's decisions (kept whole by (i), by (ii), and those (ii) would keep that the
    // kind's test split), counted for __cmwSvFixStats: the result's evals and capped)
    let evals = 0;
    const capN = [0, 0, 0];
    F = (z) => (evals++, F0(z));
    // TEST-HOOK
    const tol = tolV ? tolV.t : 0, vb = tolV && tolV.box, cap = tolV && tolV.kind && !(fixCapSlot && fixCapSlot.off) ? tolV : null;
    // (an image within the box widened by its own size each way)
    const nearView = (w) => !vb || (w.re >= 2 * vb.x0 - vb.x1 && w.re <= 2 * vb.x1 - vb.x0 && w.im >= 2 * vb.y0 - vb.y1 && w.im <= 2 * vb.y1 - vb.y0);
    const inView = (xa, ya, xb, yb, xc, yc) => !vb || (Math.max(xa, xb, xc) >= vb.x0 && Math.min(xa, xb, xc) <= vb.x1 && Math.max(ya, yb, yc) >= vb.y0 && Math.min(ya, yb, yc) <= vb.y1);
    const SRC = mesh.src, T = mesh.tri, nv = SRC.length / 2, nt = T.length / 3;
    const W = new Float64Array(nv * 2);
    let t0 = performance.now();
    const due = () => performance.now() - t0 > slice.ms;
    for (let i = 0; i < nv; i++) {
      const w = F(C(SRC[2 * i], SRC[2 * i + 1]));
      W[2 * i] = w.re; W[2 * i + 1] = w.im;
      // (the clock after every image: one of a series summed to 4096 terms takes about a millisecond)
      if (due()) { yield; t0 = performance.now(); }
    }
    const LIM = 1e12;
    const ok = (x, y) => Math.abs(x) < LIM && Math.abs(y) < LIM;
    const flags = new Float32Array(nt);
    const extra = [];
    let budget = 200000, tolBudget = SV_FIX_BUDGET;
    const maxDepth = fixMaxDepth;
    // SPEC 8.1: trouble (the shape needs a SphereMesh): a vertex without a finite image, or a piece still failing the
    // midpoint test at the deepest subdivision, maxDepth (FIX_DEPTH; view-independent: the mesh and the map only)
    let trouble = false;
    // (the steps view's fix-up, with the view's box: whether a piece made for the cell being refined reaches across the
    // view, its images meeting the box with a corner beyond the box widened by its own size, nearView's; the cell's
    // refinement then stops there and the cell keeps its coarse cell, below. A piece the cap keeps whole, fixCapped's,
    // is not one: it draws no pixel of the box widened, or fits in one device pixel)
    let reach = false;
    const reaches = (wa, wb, wc) => inView(wa.re, wa.im, wb.re, wb.im, wc.re, wc.im) && !(nearView(wa) && nearView(wb) && nearView(wc));
    // depth-first subdivision of one bad triangle (up to 4^maxDepth pieces) on an explicit stack, so the time slice is
    // checked inside it too
    const stack = [];
    function* refine(ax0, ay0, bx0, by0, cx0, cy0, wa0, wb0, wc0) {
      stack.length = 0;
      stack.push([ax0, ay0, bx0, by0, cx0, cy0, wa0, wb0, wc0, 0]);
      while (stack.length) {
        const [ax, ay, bx, by, cx, cy, wa, wb, wc, depth] = stack.pop();
        let wm = null;
        if (ok(wa.re, wa.im) && ok(wb.re, wb.im) && ok(wc.re, wc.im)) {
          const e = Math.max(Math.hypot(wa.re - wb.re, wa.im - wb.im), Math.hypot(wb.re - wc.re, wb.im - wc.im), Math.hypot(wc.re - wa.re, wc.im - wa.im));
          wm = F(C((ax + bx + cx) / 3, (ay + by + cy) / 3));
          budget--;
          if (Math.hypot(wm.re - (wa.re + wb.re + wc.re) / 3, wm.im - (wa.im + wb.im + wc.im) / 3) <= 0.2 * e) {
            extra.push(ax, ay, bx, by, cx, cy);
            if (vb && svFixReach && reaches(wa, wb, wc)) { reach = true; return; }
            continue;
          }
        }
        // (a piece still failing at the last depth, or with the budget spent, is left out, the shape marked as trouble: the triangle
        // it came from is skipped and the area stays bare, which the strips along a cut's lips cover where there are any; with
        // keepFailed, where none are drawn, it is kept as it is, a coarse piece, as the cell was, so that the cut's image and
        // the branch point's are covered: #3059)
        if (depth >= maxDepth || budget <= 0) {
          trouble = true;
          if (keepFailed) {
            extra.push(ax, ay, bx, by, cx, cy);
            if (vb && svFixReach && ok(wa.re, wa.im) && ok(wb.re, wb.im) && ok(wc.re, wc.im) && reaches(wa, wb, wc)) { reach = true; return; }
          }
          continue;
        }
        const abx = (ax + bx) / 2, aby = (ay + by) / 2, bcx = (bx + cx) / 2, bcy = (by + cy) / 2, cax = (cx + ax) / 2, cay = (cy + ay) / 2;
        const wab = F(C(abx, aby)), wbc = F(C(bcx, bcy)), wca = F(C(cax, cay));
        budget -= 3;
        // (the steps view's cap, fixCapped: a piece that draws no pixel, or whose image fits in one, is kept whole)
        const kept = cap && wm ? fixCapped(cap, [ax, ay, abx, aby, bx, by, bcx, bcy, cx, cy, cax, cay], [wa, wab, wb, wbc, wc, wca], wm) : 0;
        // TEST-HOOK (dropped from the published page by build.py)
        if (kept) capN[kept === 3 ? 2 : kept - 1]++;
        // TEST-HOOK
        if (kept === 1 || kept === 2) { extra.push(ax, ay, bx, by, cx, cy); continue; }
        // pushed in reverse, so the pieces are visited in the same order as the recursive version
        stack.push([abx, aby, bcx, bcy, cax, cay, wab, wbc, wca, depth + 1]);
        stack.push([cax, cay, bcx, bcy, cx, cy, wca, wbc, wc, depth + 1]);
        stack.push([abx, aby, bx, by, bcx, bcy, wab, wb, wbc, depth + 1]);
        stack.push([ax, ay, abx, aby, cax, cay, wa, wab, wca, depth + 1]);
        if (due()) { yield; t0 = performance.now(); }
      }
    }
    // The view's tolerance (tolV), without cracks: a cell whose edges' or centroid's images stray more than tol from
    // their chords' is cut in four at its edges' midpoints, the points a neighbour left whole draws there too (its L 2
    // template's, mapped on the GPU), and below that an edge is split at its midpoint while the midpoint's image strays
    // more than tol from its chord's, decided once per edge (mids, keyed by its ends), so the two pieces that share an
    // edge split it alike and no crack opens between them; a piece of a mesh edge is split only when every cell on it is
    // refined (the cells refined are decided first, then cut). A piece with all three edges split is cut in four, with one or two
    // in two or three (the split edges' midpoints joined to the opposite corner, or to each other and a corner); with
    // none, it is fanned from its centroid in three while the centroid's image strays more than tol. A piece made at
    // depth d splits new edges while d < SV_FIX_DEPTH (a piece must still follow an edge split before). A point is [x, y,
    // w, id, E]: its source, its image, its number (a mesh vertex's index, then one past the last for each midpoint and
    // centroid) and the mesh edge it was made on (ekey), -1 for a vertex or a point inside a cell
    const mids = new Map();
    let nid = nv;
    const ekey = (i, j) => (i < j ? i * 67108864 + j : j * 67108864 + i);
    // (how far image w strays from the mean of the points' images)
    const strays = (w, ...pts) => Math.hypot(w.re - pts.reduce((a, x) => a + x[2].re, 0) / pts.length, w.im - pts.reduce((a, x) => a + x[2].im, 0) / pts.length);
    // (the cells refined, decided before any is cut: inR; cellsOf, a mesh edge's cells, by ekey)
    const inR = new Uint8Array(nt), cellsOf = new Map();
    // (whether point p lies on the mesh's edge E: a midpoint made on it, or one of its ends)
    const onE = (p, E) => p[4] === E || (p[3] < nv && (p[3] === Math.floor(E / 67108864) || p[3] === E % 67108864));
    const midOf = (p, q, lim) => {
      const key = ekey(p[3], q[3]);
      if (mids.has(key)) return mids.get(key);
      // (a piece of a mesh edge is split only when every cell on that edge is refined: a cell left whole draws it straight)
      const E = p[4] >= 0 && onE(q, p[4]) ? p[4] : q[4] >= 0 && onE(p, q[4]) ? q[4] : -1;
      let m = null;
      if (lim > 0 && tolBudget > 0 && (E < 0 || cellsOf.get(E).every((t) => inR[t]))) {
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, w = F(C(mx, my));
        tolBudget--;
        if (ok(w.re, w.im) && strays(w, p, q) > tol) m = [mx, my, w, nid++, E];
      }
      mids.set(key, m);
      return m;
    };
    // (a cell's own edge p q: its midpoint, null without a finite image, and whether that strays more than tol; kept in
    // mids0, as both cells on it ask)
    const mids0 = new Map();
    const edge0 = (p, q) => {
      const key = ekey(p[3], q[3]);
      let e = mids0.get(key);
      if (!e) {
        const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, w = F(C(mx, my));
        tolBudget--;
        const fin = ok(w.re, w.im);
        const dev = fin ? strays(w, p, q) : Infinity;
        e = { m: fin ? [mx, my, w, nid++, key] : null, far: dev > tol, near: fin && nearView(w) };
        mids0.set(key, e);
      }
      return e;
    };
    const rot = (a, k) => [a[k % 3], a[(k + 1) % 3], a[(k + 2) % 3]];
    // (whether cell P, Q, R is refined: one of its edges' midpoints, or its centroid (image wm), strays more than tol,
    // and each edge's midpoint's image lies within the view's box widened by its own size each way: a cell bent near a
    // pole, whose edge maps far off, is left as it is, else its pieces would reach across the view)
    const tolNeed = (P, Q, R, wm) => {
      const e = [edge0(P, Q), edge0(Q, R), edge0(R, P)];
      const far = ok(wm.re, wm.im) && strays(wm, P, Q, R) > tol;
      return (far || e.some((x) => x.far)) && e.every((x) => x.m && x.near);
    };
    // (refined cell P, Q, R's pieces into extra)
    const tstack = [];
    function* tolCell(P, Q, R) {
      tstack.length = 0;
      tstack.push([P, Q, R, 0, null]);
      while (tstack.length) {
        const [p, q, r, d, w0] = tstack.pop(), lim = SV_FIX_DEPTH - d;
        if (d === 0) {
          // (the cell itself: cut in four at its edges' midpoints, where a neighbour left whole has them too (its L 2
          // template's))
          const e = [edge0(p, q).m, edge0(q, r).m, edge0(r, p).m];
          tstack.push([p, e[0], e[2], 1, null], [e[0], q, e[1], 1, null], [e[2], e[1], r, 1, null], [e[0], e[1], e[2], 1, null]);
          continue;
        }
        let v = [p, q, r], m = [midOf(p, q, lim), midOf(q, r, lim), midOf(r, p, lim)];
        const n = (m[0] ? 1 : 0) + (m[1] ? 1 : 0) + (m[2] ? 1 : 0);
        if (n === 0) {
          const cx = (p[0] + q[0] + r[0]) / 3, cy = (p[1] + q[1] + r[1]) / 3;
          let w = w0, far = false;
          if (lim > 0 && tolBudget > 0) {
            if (!w) { w = F(C(cx, cy)); tolBudget--; }
            far = ok(w.re, w.im) && strays(w, p, q, r) > tol;
          }
          if (!far) { extra.push(p[0], p[1], q[0], q[1], r[0], r[1]); continue; }
          const c = [cx, cy, w, nid++];
          tstack.push([c, p, q, d + 1, null], [c, q, r, d + 1, null], [c, r, p, d + 1, null]);
        } else if (n === 3) {
          tstack.push([p, m[0], m[2], d + 1, null], [m[0], q, m[1], d + 1, null], [m[2], m[1], r, d + 1, null], [m[0], m[1], m[2], d + 1, null]);
        } else {
          // (turned so that the split edge is v0 v1, or the edge left whole is v2 v0)
          const k = n === 1 ? m.findIndex((x) => x) : (m.findIndex((x) => !x) + 1) % 3;
          v = rot(v, k); m = rot(m, k);
          if (n === 1) tstack.push([v[0], m[0], v[2], d + 1, null], [m[0], v[1], v[2], d + 1, null]);
          else tstack.push([v[0], m[0], m[1], d + 1, null], [m[0], v[1], m[1], d + 1, null], [v[0], m[1], v[2], d + 1, null]);
        }
        if (due()) { yield; t0 = performance.now(); }
      }
    }
    const pt = (i) => [SRC[2 * i], SRC[2 * i + 1], C(W[2 * i], W[2 * i + 1]), i, -1];
    const refined = [];
    // with the view's box, two passes: the cells whose image meets it, then the rest, so the budgets go first to what
    // the view shows
    for (let pass = vb ? 0 : 1; pass < 2; pass++) for (let t = 0; t < nt; t++) {
      const a = T[3 * t], b = T[3 * t + 1], c = T[3 * t + 2];
      const ax = W[2 * a], ay = W[2 * a + 1], bx = W[2 * b], by = W[2 * b + 1], cx = W[2 * c], cy = W[2 * c + 1];
      const seen = inView(ax, ay, bx, by, cx, cy);
      if (vb && (pass === 0) !== seen) continue;
      const nfin = (ok(ax, ay) ? 1 : 0) + (ok(bx, by) ? 1 : 0) + (ok(cx, cy) ? 1 : 0);
      let bad = nfin < 3;
      if (nfin < 3) trouble = true;
      if (nfin === 0) { flags[t] = 1; continue; } // entirely out of range: nothing to recover
      if (!bad) {
        const e = Math.max(Math.hypot(ax - bx, ay - by), Math.hypot(bx - cx, by - cy), Math.hypot(cx - ax, cy - ay));
        const wm = F(C((SRC[2 * a] + SRC[2 * b] + SRC[2 * c]) / 3, (SRC[2 * a + 1] + SRC[2 * b + 1] + SRC[2 * c + 1]) / 3));
        bad = !(Math.hypot(wm.re - (ax + bx + cx) / 3, wm.im - (ay + by + cy) / 3) <= 0.2 * e);
        // (a cell the midpoint test passes, in the view: the tolerance's, cut below once every such cell is decided)
        if (!bad && tol && seen && tolBudget > 0 && tolNeed(pt(a), pt(b), pt(c), wm)) { inR[t] = 1; refined.push(t); }
      }
      if (bad) {
        flags[t] = 1;
        // In the steps view's fix-up (the view's box), a bad cell with a corner without a finite image, or one whose
        // pieces reach across the view, keeps its coarse cell and none of its pieces: on a map of high degree (a
        // recurrence's iterate) those pieces are slivers over the whole view, drawn at a cost of seconds a frame, and
        // they are no closer to the map than the coarse cell. The first is not refined at all, the second only until
        // its first such piece (#3404; svFixReach: a test hook's to turn off)
        if (vb && svFixReach && nfin < 3) flags[t] = 0;
        else if (budget > 0) {
          const n0 = extra.length;
          reach = false;
          yield* refine(SRC[2 * a], SRC[2 * a + 1], SRC[2 * b], SRC[2 * b + 1], SRC[2 * c], SRC[2 * c + 1], C(ax, ay), C(bx, by), C(cx, cy));
          if (reach) { extra.length = n0; flags[t] = 0; }
        } else flags[t] = 0;
      }
      if (due()) { yield; t0 = performance.now(); }
    }
    if (refined.length) {
      for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const E = ekey(T[3 * t + k], T[3 * t + (k + 1) % 3]), l = cellsOf.get(E); if (l) l.push(t); else cellsOf.set(E, [t]); }
      for (const t of refined) { flags[t] = 1; yield* tolCell(pt(T[3 * t]), pt(T[3 * t + 1]), pt(T[3 * t + 2])); }
    }
    const res = { flags, extra: new Float32Array(extra), trouble, keepFailed };
    // TEST-HOOK (dropped from the published page by build.py)
    Object.assign(res, { evals, capped: { off: capN[0], sub: capN[1], kind: capN[2] } });
    // TEST-HOOK
    return res;
  }
  // a finished fix-up res of r's current mesh under the map keyed key, installed as r.fix[role]: the role's skip flags
  // (reused for the same mesh) and its extra mesh of refined pieces -> the fix-up
  function installFix(r, role, key, res) {
    const old = r.fix[role];
    let fx = old && old.meshKey === r.meshKey && old.skip ? old : null;
    if (!fx) fx = { meshKey: r.meshKey, skip: GLR.createSkip(r.meshRes, res.flags) };
    else GLR.setSkip(fx.skip, res.flags);
    if (fx.extraRes) GLR.destroy(fx.extraRes);
    fx.extraRes = res.extra.length ? GLR.createMesh(res.extra) : null;
    fx.mapKey = key; fx.res = res;
    r.fix[role] = fx;
    return fx;
  }
  // The steps view's fix-up target at rest or parked (role SV, drawn in the left pane): its shapes' meshes under its
  // map (F its CPU function), refined where the map bends a cell too much (near a pole of a branch's continuation), as
  // a region's are. The tiling's job runs it (fixTargets, runFixInner) once the view settles, waiting out the steps
  // view's glides; a new map or shape list restarts it (scheduleFix)
  // The steps view's fix-up is also held to the left pane's pixels: inside the view a quarter wider, a cell's edges and
  // centroid are split while their images stray more than SV_FIX_PX device px from their chords', down to SV_FIX_DEPTH,
  // from its own SV_FIX_BUDGET evaluations, so a colour's contours do not kink at the mesh's cells (#3124; fixGen's
  // tolCell); the pixel's size at the view's scale rounded up to a power of 2, and the box kept while the view stays in
  // it, so a small pan or a zoom in within the octave keeps the fix-up (svFixTol; svFixPx: SV_FIX_PX, a test hook's to
  // change; 0: none). The same rounded pixel, px, is the cap's device pixel (fixCapped's (ii))
  let svFixWant = null;
  const SV_FIX_PX = 0.5, SV_FIX_DEPTH = 3, SV_FIX_BUDGET = 100000;
  let svFixPx = SV_FIX_PX;
  let svFixReach = true;
  // the steps view's tolerance for fixGen: {t, px, box} in the left pane's image units (px: the device pixel rounded down
  // to a power of 2, t its share svFixPx), or null. The box is the view a quarter wider each way when it is made, and
  // kept (svFixKept) while the view stays inside it and t is the same, so a pan or zoom that keeps the view inside it
  // keeps the fix-up
  let svFixKept = null;
  const svFixTol = () => {
    if (!(svFixPx > 0) || !paneL) return null;
    const v = paneL.view, t = svFixPx / Math.pow(2, Math.ceil(Math.log2(v.s * paneL.dpr))), hw = 0.5 * paneL.w / v.s, hh = 0.5 * paneL.h / v.s, k = svFixKept;
    if (k && k.t === t && v.cx - hw >= k.box.x0 && v.cx + hw <= k.box.x1 && v.cy - hh >= k.box.y0 && v.cy + hh <= k.box.y1) return k;
    svFixKept = { t, px: t / svFixPx, box: { x0: v.cx - 1.25 * hw, x1: v.cx + 1.25 * hw, y0: v.cy - 1.25 * hh, y1: v.cy + 1.25 * hh } };
    return svFixKept;
  };
  function svWantFix(F, map, shapes, keepFailed) {
    const key = mapKeyOf(map), ids = shapes.map((x) => x.id).join(','), tolV = svFixTol(), tol = tolV ? tolV.t + '|' + Object.values(tolV.box).join(',') : 0;
    if (svFixWant && svFixWant.key === key && svFixWant.ids === ids && svFixWant.keepFailed === keepFailed && svFixWant.tol === tol) return;
    svFixWant = { role: 'SV', pane: 'L', F, key, ids, shapes, keepFailed, tol, tolV: tolV && Object.assign({ kind: svFixKind(map) }, tolV) };
    scheduleFix();
  }
  // the kind of map's chain for the fix-up's cap (fixCapped): 'holo', every step analytic; 'smooth', the others
  // real-analytic in z and its conjugate (conjugation, or a formula of analytic functions, z̄, Re and Im: no |.|, arg or
  // comparison); null otherwise, a homotopy's frame or a d/dz in range included (the cap is off)
  const FIX_SMOOTH_NOT = new Set(['abs', 'arg']);
  function svFixKind(map) {
    if ((map.mode || 0) !== 0) return null;
    let kind = 'holo';
    // (an expression's tree: no call of FIX_SMOOTH_NOT, no comparison, no variable but z)
    const smooth = (n) => {
      if (!n || typeof n !== 'object') return true;
      if (Array.isArray(n)) return n.every(smooth);
      if ((n.t === 'call' && FIX_SMOOTH_NOT.has(n.f)) || ['cmp', 'and', 'or', 'not'].includes(n.t) || (n.t === 'var' && n.n !== 'z')) return false;
      return Object.keys(n).every((k) => k === 't' || smooth(n[k]));
    };
    for (let k = (map.a || 0) + 1; k <= (map.b || 0); k++) {
      if (isDeriv(k)) return null;
      const b = stepFn(k) ? built[k - 1] : null;
      if (!b || (b.props && b.props.analytic)) continue;
      if ((b.def && b.def.id === 'conj') || (b.ast && smooth(b.ast))) kind = 'smooth';
      else return null;
    }
    return kind;
  }
  // shape s's steps-view fix-up under map for its current mesh, or null while it has none
  function carryFix(s, map) {
    const r = gpu.get(s.id), f = r && r.fix.SV;
    return f && f.meshKey === r.meshKey && f.mapKey === mapKeyOf(map) ? f : null;
  }
  // whether every shape of the steps view's target has its fix-up (true with none asked)
  function svFixDone() {
    if (!svFixWant) return true;
    return svFixWant.shapes.every((x) => { const r = gpu.get(x.id), f = r && r.fix.SV; return !r || !r.meshRes || (f && f.meshKey === r.meshKey && f.mapKey === svFixWant.key && !!f.res.keepFailed === !!svFixWant.keepFailed && (f.res.tolKey || 0) === svFixWant.tol); });
  }
  // every role a hold was drawn for has its own fix-up of the current mesh (the steps view's role is not one a hold
  // stands in for)
  const holdCovered = (r) => Object.keys(r.hold.fix).every((k) => k === 'SV' || (r.fix[k] && r.fix[k].meshKey === r.meshKey));
  async function runFix() {
    if (!GLR.ok) return;
    // started during motion: try again once it is over (the token stays, so the job is not lost)
    if (fixBusy()) { clearTimeout(fixJob.timer); fixJob.timer = setTimeout(runFix, 120); return; }
    const token = fixJob.token;
    fixJob.running = true; updateLeds();
    try { await runFixInner(token); } finally { if (token === fixJob.token) { fixJob.running = false; updateLeds(); } }
  }
  async function runFixInner(token) {
    for (const tg of fixTargets()) {
      for (const s of tg.shapes || S.shapes) {
        if (s.visible === false || kindType(s) !== 'area' || shapeStage(s)) continue;   // (a later plane's shapes: forward, no fix-ups)
        const r = gpu.get(s.id);
        if (!r || !r.mesh || !r.meshRes) continue;
        // the dragged shape's fix-ups are the live driver's (liveFix), also for the tail after the pointer-up
        if (r.live || r.liveTail) continue;
        if (tg.need && !tg.need(s)) continue;
        const old = r.fix[tg.role];
        if (old && old.mapKey === tg.key && old.meshKey === r.meshKey && !!old.res.keepFailed === !!tg.keepFailed && (old.res.tolKey || 0) === (tg.tol || 0)) continue;
        // the other plane may already have refined this mesh for the same map (after adding a step, the left
        // plane shows the stage the right one just refined)
        const twin = Object.values(r.fix).find((f) => f && f.res && f.mapKey === tg.key && f.meshKey === r.meshKey && !!f.res.keepFailed === !!tg.keepFailed && (f.res.tolKey || 0) === (tg.tol || 0));
        const res = twin ? twin.res : await computeFix(r.mesh, tg.F, token, tg.keepFailed, tg.tolV || null);
        if (res && !twin) res.tolKey = tg.tol || 0;
        if (!res || token !== fixJob.token || r.meshKey === undefined || !r.meshRes) return;
        installFix(r, tg.role, tg.key, res);
        // (an install that drops a hold draws at once; any other refines what the shape drew, refineAsk)
        if (askNote) askNote('fix install');
        if (r.hold && holdCovered(r)) { dropHold(r); requestRender(tg.pane || tg.role); }
        else { refineStats.installs++; refineAsk(tg.pane || tg.role); }
      }
    }
  }

  // ---------------- the forward fallback: SphereMesh (SPEC 8) ----------------
  // An area shape drawn forward (an ineligible chain or shape, one forced forward by the test hook, the cost guard's last resort, a morph
  // paused inside a step) that is unbounded or stretched (bboxOf null, or wider than 3 windows), or whose fix-up found
  // trouble (fixGen: a vertex without a finite image, or a piece still failing the midpoint test at its deepest subdivision, FIX_DEPTH; the
  // verdict depends on the shape, the map and the window, never on the right view), is drawn from a SphereMesh: the
  // sphere-native NVB mesher of src/sphere.js, refined on the CPU in the image metric, drawn as pre-mapped triangles
  // (GLR.createPreMesh / drawPreMapped). Playing homotopy frames (morph) keep the direct GPU path, and so
  // does a pending inverse compile (it may show an already published mesh of the same content).
  // Jobs: one per key (shape, role, view kind, map, window, K, pattern; view), run one at a time in SM_SLICE ms idle
  // slices that wait out any motion (fixBusy, interacting), with their own keys: scheduleFix's token does not cancel
  // them; LED busy. A job is built for the view where the interaction settled. A flat mesh stays valid while the view
  // lies inside its guard box (the view it was built for, enlarged SM_GUARD times) and its zoom within 2x; a globe mesh
  // while the globe's radius is within 2x. While a rebuild runs, the old mesh of the same content is drawn inside its
  // guard box and the direct GPU image (with its fix-ups) around it (8.8). K is that of the shape's alpha (not 8.8's
  // hover-dimmed alpha / 2: at alpha 0.85 that is K = 11 against 3, and exp(H) took 3.5x the work, 2.6 s against 0.74 s
  // at guard 1), so hovering the shape list reruns nothing and a dimmed infinitely-sheeted image may show its 4th and
  // later sheets faintly. The guard is 2 (8.8 says 3: the band's sheets cost 3.2x a guard-1 mesh, against 2.5x at 2).
  // Memory: one mesh per slot (shape, role, view kind) at rest: a slot's new mesh drops the slot's older ones (other
  // content, other views) when it publishes; SM_CPU_BYTES of published meshes (LRU) and GLR's preBytes (32 MB) only
  // bound the transients. Export meshes are dropped once the figure is drawn.
  // Budget (8.4, made deterministic): SphereMesh.APP's map evaluations (a stage-wise step probe counts 12) and nodes,
  // so the drawn mesh is the same whatever the machine's load; SM_MS_CAP CPU ms is a safety stop only. (The wall-clock
  // 1.5 s of 8.4 expires on a heavy scene, so the drawn meshes would be partial and change with the load.)
  const SM_APP = /** @type {any} */ (SphereMesh.APP || { maxWork: 250000, maxNodes: 300000, guard: 2 });
  const smWork = () => (SM_APP.workOf ? SM_APP.workOf(SphereMesh.kOf(S.alpha)) : SM_APP.maxWork);
  const SM_GUARD = SM_APP.guard, SM_SLICE = 5, SM_CPU_BYTES = 32 * 1024 * 1024, SM_LIVE_NODES = 1500000, SM_NODES = SM_APP.maxNodes, SM_MS_CAP = 10000;
  const sm = { entries: new Map(), jobs: new Map(), want: new Map(), running: false, kickT: 0, cpuBytes: 0, exportPartial: 0, exportGen: 0, stats: { built: 0, ms: 0, slices: 0, maxSlice: 0, cancelled: 0, partial: 0, deep: 0 } };
  const smOn = () => GLR.ok && !!GLR.createPreMesh;
  function smStretched(s) {
    let bb = null;
    try { bb = Region.bboxOf(s); } catch (e) { bb = null; }
    const ww = clipWin.x1 - clipWin.x0, wh = clipWin.y1 - clipWin.y0;
    return !bb || (bb.x1 - bb.x0) > 3 * ww || (bb.y1 - bb.y0) > 3 * wh;
  }
  // the built steps of a still map (stage-wise limits), or null (a homotopy frame or a d/dz in range: probes)
  function smSteps(m) {
    if ((m.mode || 0) !== 0) return null;
    const out = [];
    for (let k = (m.a || 0) + 1; k <= (m.b || 0); k++) {
      if (isDeriv(k)) return null;
      if (stepFn(k)) out.push(built[k - 1]);
    }
    return out;
  }
  function smInjective(m) {
    if ((m.mode || 0) !== 0) return false;
    const list = [];
    for (let k = (m.a || 0) + 1; k <= (m.b || 0); k++) { if (isDeriv(k)) list.push({ deriv: true }); else if (stepFn(k)) list.push(built[k - 1].props); }
    try { return !!Funcs.composeProps(list).injective; } catch (e) { return false; }
  }
  // a still map whose area programs have had nothing to draw this long (the chain's first version still
  // linking: seconds on Direct3D 11) is drawn from a SphereMesh meanwhile, the CPU-mapped mesh with programs that do
  // not carry the chain; not before, so a fast link never shows it
  // (a stand-in for seconds: a coarse mesh, SM_LINK_WORK map evaluations, kept apart from the full meshes by its key.
  // It ends on that budget with leaves still pending, the coarsest where the image stretches most, the guard band's far
  // side among them, which a zoom out brings into the pane: at the budget's expiry it draws those within SM_LINK_DEV px
  // of their chord (cfg.devExpiry), and, the whole plane's mesh, those farther where the pane is still bare
  // (cfg.fillPending: a far cell whose image bends more than that, a pane's corners past a pole's image; a mesh knows
  // its own leaves alone, and the whole plane's covers the pane, so another's far leaves would draw over it), so it is
  // coarse there, not missing. The steps view's finer one fills its far leaves too, drawn only outside its own view
  // (smFarClip): its view has none bare, and a pan or a zoom with the links held brings its guard band in. A full mesh
  // draws those within 2 px. Once it is drawn, a finer one (SM_LINK_FINE evaluations, within SM_LINK_FINE_DEV px) is
  // meshed in the idle slices and replaces it, so the first stand-in comes as soon as the coarse mesh can: past a
  // square root's cut at rest the coarse budget leaves far cells pending, the more the wider the pane, and on a phone
  // at scale 90 the finer mesh leaves a quarter of the bare pixels the coarse one does. A steps view's linking mesh
  // stands in while the pane's view lies inside its own view (smValid), not its guard box: its guard band's leaves are
  // the last its budget reaches, and past its view they would be drawn as long straight-edged spikes with the back
  // sheets between them (#3837), so a zoom out or a pan past it asks for the new view's once the view settles)
  const SM_LINKING_MS = 250, SM_LINK_WORK = 20000, SM_LINK_DEV = 16, SM_LINK_FINE = 40000, SM_LINK_FINE_DEV = 32;
  // (the finer linking mesh, once drawn, is taken up again (SphereMesh's pane pass, cfg.paneDev): its leaves in the
  // pane that a boundary crosses (between two sheets, or a region's edge) and that lie farther than SM_LINK_PANE_DEV CSS
  // px from their chords are refined on smPaneWork more evaluations, and it is drawn again. An expiry's leaf is placed
  // within its deviation, and the sheet key that orders the sheets is taken at its interpolated source point, so a
  // coarse leaf bends the boundary between two sheets into chords, notches and stair steps; within half a CSS px, the
  // full mesh's boundary tolerance, they do not show. The pass runs after every other mesh job (smPump), and goes with
  // the finer mesh when the links land (smDropFine))
  // (SM_LINK_PANE_WORK: 1.5 times the most the pass took on steps_standin_bare's scenes, 56,576 evaluations on the
  // desk at scale 90 and dpr 2, test/steps_standin_tie_cmd.js)
  // (SM_LINK_PANE_LATE_DEV: the pass's bound, CSS px, for a leaf no boundary crosses, by its own measure (vertices, edge
  // midpoints, centroid; sampled densely, its leaves reach 1.14 at dpr 2): its chord's error moves the colour and the
  // lines drawn across it, not an edge. Near 1 px no straight edge of a leaf shows, as one of the expiry's within 32 px
  // did, and a contour's chords bend less than at 2 px, which shows them as kinks at 1:1 (#3837, #3908))
  // (SM_LINK_PANE_MID_DEV: once every leaf the pass has left is within it, CSS px, the mesh is published and the pass
  // goes on (SphereMesh's paneResume): the picture without the expiry's wedges comes as soon as it would at 2 px, and
  // its chords at the pass's bound after it (#3837))
  const SM_LINK_PANE_DEV = 0.5, SM_LINK_PANE_LATE_DEV = 1, SM_LINK_PANE_MID_DEV = 2, SM_LINK_PANE_WORK = 85000;
  // (SM_LINK_PANE_LINE_DEV: the pass's bound, CSS px, on a line of the colour plane drawn across a leaf no boundary
  // crosses, Contours' and Grid's where the plane is the mesh's own source (smPaneLines): its offset from its true
  // place, the value's error over its gradient (SphereMesh's lineDev). A chord within SM_LINK_PANE_LATE_DEV still bends
  // such a line by up to that, which shows as corners at 1:1 (#3908); the leaves a line crosses are a tenth or so of
  // the pane's, and the pass takes them last, after its interim publication)
  const SM_LINK_PANE_LINE_DEV = 0.5;
  // the page's line style: Contours' sectors and Grid's step (smPaneLines's and the chords hook's)
  function smLineStyle() { return { style: S.dc, sectors: S.sectors || 12, grid: dcGridStep() }; }
  // the colour plane's lines a steps view's linking mesh of map m bounds in its pane pass (cfg.paneLines): Contours'
  // and Grid's, where the mesh's source plane is the colour plane, so they are lines of its source point; else null
  function smPaneLines(role, m) {
    if (role !== 'SV' || (m.a || 0) !== svT() || (S.dc !== 'modulus' && S.dc !== 'grid')) return null;
    return smLineStyle();
  }
  // (test hooks: the pane pass's budget in evaluations, __cmwSmPaneWork; the meshes' diagnostics, cfg.diag, __cmwSmDiag;
  // the finer meshes kept after their pane passes, by slot, __cmwSmKeep)
  let smPaneWork = SM_LINK_PANE_WORK, smDiag = false, smKeep = null;
  // (SphereMesh's FAR_BIT: a far leaf's triangle in a published mesh's cart, smFarClip)
  const SM_FAR_BIT = 4;
  // (the finer mesh's key: the coarse one's and this)
  const SM_LINK_FINE_KEY = '+';
  // SPEC 8.1: why shape s (drawn forward for role under the normalised map m) needs a SphereMesh, or null (role SV: the
  // steps view's carried colour in the left pane, its fix-ups r.fix.SV); linkOf: the map whose programs a 'linking'
  // mesh stands in for, when not m's (a glide frame's, whose stand-in is m's mesh at an end of the glide)
  // whether the live carried mesh has had nothing to draw map m with for over SM_LINKING_MS, as smNeed's area rule
  // waits (svCarryBare, the steps view's record of its frame at rest that found nothing to draw: svCarryBareAt), and
  // its programs, as the current carry style picks them, are still linking (GLR.carryState, which starts them and marks
  // the frame pending: the plain ones, not the layers' that write the sheet key, which a frame drops for the plain ones
  // when they have not linked); on the panes alone. The record is dropped on the first frame whose programs have linked,
  // the style's now: a style changed to programs that have linked ends the wait
  const smCarryLinking = (m) => {
    if (offRender || !svCarryBare || svCarryBare.k !== mapKeyOf(m)) { smLinkDone(); return false; }
    if (GLR.carryState(m, null, { cauchy: svCauchyCarry() }) !== 'pending') { svCarryBareDrop(); smLinkDone(); return false; }
    return smLinkDue(svCarryBare.t);
  };
  // the linking waits' clock (#3808, #3847): a wait asks for its stand-in on the first frame of the left pane drawn
  // past SM_LINKING_MS from its stamp, and a pane that drew nothing more would never ask (the steps view's bare frames
  // are quiet: glStatusNote does not run waitNotes, whose frames a waiting pane would get). So a wait still short of it
  // asks a frame of the pane for when it is due, its stamp's SM_LINKING_MS and 20 ms later. The waits kept, by key
  // (waits): the carried mesh's, 'carry', stamped svCarryBare.t; and the area rule's, a wait for each map it is read
  // for, keyed 'area|' and the map's key, stamped at the programs' birth (GLR.bareMs). One timer serves them all,
  // armed for the earliest stamp and moved only when that changes (a stamp read again within 1 ms is the same). A wait
  // that ends drops its stamp (smLinkDone); the timer's frame forgets the stamps it was due for, so a map left before
  // its wait came due costs one frame of the left pane more, which draws what it would anyway. The carried mesh's stamp
  // sets the timer as it is recorded (svCarryBareAt): the frame that records it asked smFor before it found nothing to
  // draw, and no other frame need come before the wait is due
  const smLink = { T: 0, at: NaN, waits: new Map() };
  // whether the wait since stamp is past SM_LINKING_MS; not yet: its frame is asked for when it is
  function smLinkDue(stamp, key = 'carry') {
    if (performance.now() - stamp > SM_LINKING_MS) { smLinkDone(key); return true; }
    const was = smLink.waits.get(key);
    if (was === undefined || Math.abs(was - stamp) > 1) { smLink.waits.set(key, stamp); smLinkArm(); }
    return false;
  }
  function smLinkDone(key = 'carry') { if (smLink.waits.delete(key)) smLinkArm(); }
  // (the timer for the earliest stamp kept, or none)
  function smLinkArm() {
    const at = smLink.waits.size ? Math.min(...smLink.waits.values()) + SM_LINKING_MS + 20 : NaN;
    if (at === smLink.at || (Number.isNaN(at) && Number.isNaN(smLink.at))) return;
    clearTimeout(smLink.T);
    smLink.T = 0; smLink.at = at;
    if (Number.isNaN(at)) return;
    smLink.T = setTimeout(() => {
      smLink.T = 0; smLink.at = NaN;
      for (const [k, t] of smLink.waits) if (performance.now() - t > SM_LINKING_MS) smLink.waits.delete(k);
      smLinkArm();
      requestRender('L');
    }, Math.max(0, at - performance.now()));
  }
  function smNeed(s, r, role, m, linkOf) {
    if (!smOn() || s._err || kindType(s) !== 'area' || (role !== 'R' && role !== 'L' && role !== 'SV')) return null;
    // (the left pane's waits keep the linking clock, smLinkDue: its frame comes past SM_LINKING_MS, whatever else
    // draws)
    if (!offRender && (m.mode || 0) === 0 && !isIdentMap(m) && GLR.bareMs) {
      const lm = linkOf || m, waited = GLR.bareMs(lm), key = 'area|' + mapKeyOf(lm);
      if (role !== 'R') { if (waited > 0) smLinkDue(performance.now() - waited, key); else smLinkDone(key); }
      if (waited > SM_LINKING_MS) return 'linking';
    }
    // (the steps view's still map with no inverse plan: no sheet key the mesher could keep its layers by, as the GPU
    // orders them, so the live carried mesh draws it, the mesh its glides end on (smRestPre), once the programs it draws
    // with have linked (smCarryLinking): until then the stand-in, as for the area programs above)
    if (role === 'SV' && (m.mode || 0) === 0 && !smRestPre(m)) return smCarryLinking(m) ? 'linking' : null;
    if ((m.mode || 0) !== 0) {
      // a homotopy frame: only when the shape is drawn forward at an end of the step
      // (a shape drawn exactly at both ends shows the direct GPU image while paused inside the step: the mesh changed
      // 0.00% of its pixels there, at 200 ms of CPU and a mesh per paused T)
      const ends = homEnds(m);
      // (an identity end draws the region itself: exact)
      if (!ends || ends.every((e) => isIdentMap(e) || pathOf(s, e, role, 'flat').path !== 'forward')) return null;
    }
    if (isIdentMap(m)) return null;
    if (smStretched(s)) return 'unbounded';
    const f = r && r.fix && r.fix[role];
    const fk = role === 'SV' ? (svFixWant && svFixWant.key) : (m.mode || 0) === 0 && !(m.a || 0) ? 'S' + chainSig[m.b || 0] : null;
    if (f && f.res && f.meshKey === r.meshKey && (!fk || f.mapKey === fk) && f.res.trouble) return 'trouble';
    return null;
  }
  // the two still maps a paused homotopy frame lies between (normalizeMap's ends), or null
  function homEnds(m) {
    const base = m.base || 0;
    if ((m.post || 0) > (m.mode === 1 ? m.b || m.hi || 0 : m.b || 0)) return null;   // (a bracket's post: no still ends)
    if (m.mode === 1) { const k = m.hi || 0; return [{ mode: 0, a: base, b: Math.max(base, k - 1) }, { mode: 0, a: base, b: k }]; }
    if (m.mode === 2 || m.mode === 3) return [{ mode: 0, a: base, b: m.a || 0 }, { mode: 0, a: base, b: m.b || 0 }];
    return null;
  }
  // the content of a mesh (everything but the view); with win false, without the meshing window (the stand-in rule)
  // the look a mesh is built for: the steps view's (role 'SV') is the regions' own, regionLook, also while its mask
  // draws them solid, so its carried colour and its mask share one mesh per region
  const smLookOf = (role) => (role === 'SV' ? regionLook() : S);
  function smContent(s, role, kind, m, win = true) {
    const lk = smLookOf(role), pid = (GLR.PATTERNS || {})[lk.pattern] ?? 1, K = SphereMesh.kOf(lk.alpha);
    return `${s.id}|${shapeKey(s)}|${role}|${kind}|${mapKeyOf(m)}|K${K}|p${pid}|${patternCell()}|${lk.lines ? 1 : 0}`
      + (win ? `|${winKey()}` : '');
  }
  // the meshing window as the mesher's source view: clipWin at a nominal SM_WIN_PX px across (it is the left pane's box
  // when it was last re-centred), so the source metric depends on clipWin alone (an export's scaled views share it)
  const SM_WIN_PX = 480;
  function smLeft() {
    const w = clipWin.x1 - clipWin.x0, h = clipWin.y1 - clipWin.y0, sv = SM_WIN_PX / Math.max(w, h);
    return { cx: (clipWin.x0 + clipWin.x1) / 2, cy: (clipWin.y0 + clipWin.y1) / 2, s: sv, W: w * sv, H: h * sv };
  }
  // the globe's radius on screen, device px (as sphereView's contact shadow)
  function globeRpx(pane, c, base) {
    const pc = GLR.camera(c, pane.w, pane.h), D = Math.hypot(...pc.eye);
    return D > 1 ? Math.tan(Math.asin(1 / D)) / Math.tan(base.fov / 2) * pane.h / 2 * pane.dpr : 0;
  }
  // the mesher's view of a pane: flat in device px, or the globe's radius
  function smView(kind, pane, R) {
    if (kind === 'globe') return R > 4 ? { kind: 'sphere', R } : null;
    return { kind: 'flat', cx: pane.view.cx, cy: pane.view.cy, s: pane.view.s * pane.dpr, W: pane.pw, H: pane.ph, guard: SM_GUARD, dpr: pane.dpr };
  }
  const smViewKey = (v) => (v.kind === 'sphere' ? `R${v.R.toFixed(2)}` : `${v.cx},${v.cy},${v.s},${v.W}x${v.H}`);
  // whether published mesh e may draw the view v: a scale within twice its own, and the view inside its guard box; a
  // steps view's linking mesh, inside its own view (its guard band's leaves are the last it refines)
  function smValid(e, v) {
    if (e.view.kind !== v.kind) return false;
    if (v.kind === 'sphere') return v.R <= 2 * e.view.R && e.view.R <= 2 * v.R;
    if (!(v.s <= 2 * e.view.s && e.view.s <= 2 * v.s)) return false;
    const m = e.view, own = e.why === 'linking' && e.role === 'SV';
    const g = own ? { x0: m.cx - m.W / 2 / m.s, x1: m.cx + m.W / 2 / m.s, y0: m.cy - m.H / 2 / m.s, y1: m.cy + m.H / 2 / m.s } : e.guardBox;
    const hw = v.W / 2 / v.s, hh = v.H / 2 / v.s;
    return !!g && v.cx - hw >= g.x0 && v.cx + hw <= g.x1 && v.cy - hh >= g.y0 && v.cy + hh <= g.y1;
  }
  // the far leaves of a steps view's finer linking mesh (e.farN of its first triangles, cfg.fillPending) are drawn only
  // where its own view did not reach: the frame's view at rest is that view, and they are drawn nowhere; a pan or a
  // zoom with the links held brings the guard band's far side into the pane, where its far leaves fill what its other
  // leaves leave bare (drawPreMapped's st.farClip: the box its view covered, in the plane; posed: a glide's frame,
  // whose positions the frame's map moved, draws none of them). null: draw the mesh whole, as its first publication
  // (e.passing): its own view has leaves the budget left far from their chords there, which its pane pass refines,
  // and until then its far leaves' grey fills them, behind every other leaf, not the paper
  function smFarClip(e, posed) {
    if (!e || !e.farN || !e.view || e.view.kind !== 'flat' || (e.passing && !posed)) return null;
    const v = e.view, hw = v.W / 2 / v.s, hh = v.H / 2 / v.s;
    return { n: e.farN, box: posed ? null : [v.cx - hw, v.cx + hw, v.cy - hh, v.cy + hh] };
  }
  // the GL buffers of a published mesh (uploaded at its first draw; again after an eviction or a context loss)
  function smRes(e) {
    if (!e.res || !e.res.n) e.res = e.data.n ? GLR.createPreMesh(e.data) : null;
    return e.res;
  }
  // the draw state of a pre-mapped mesh (the look of drawScene's forward draw)
  function smLook(s, pane, alpha, map) {
    const ink = shapeInk(s);
    return { view: pane.view, dpr: pane.dpr, color: GLR.hexRGB(ink.c0), color2: GLR.hexRGB(ink.alt), edge: GLR.hexRGB(ink.edge), ink: TH.inkRGB, alpha, pattern: S.pattern, cell: patternCell(), lines: S.lines, sphN: sphN(),
      stretch: { shrink: GLR.hexRGB(TH.stretchShrink), grow: GLR.hexRGB(TH.stretchGrow), mid: GLR.hexRGB(TH.stretchMid) }, key: map ? smKeyOf(map) : null };
  }
  // The sheet key's window for the map from plane a to plane b (#2190): clipWin, or clipWin moved so that its centre is the
  // point p the map F is rotation-symmetric about, F(p + ω (z − p)) = F(z) for ω a turn by 2π / n (n up to KEY_SNAP_N), where
  // p lies within KEY_SNAP of R (half clipWin's diagonal) of clipWin's centre. The key orders sheets by their distance to its
  // centre: a symmetric map's sheets are each other's turns about p, so with the centre a hair off p the hair decides which is
  // in front, which the exact pass and the carried meshes decide apart (the meshes' error in the key is larger than it), and a
  // pan by a hair turns the exact frame's front sheet over. With the centre at p the sheets tie exactly and both resolve the
  // tie by the tie order. The inverse pass (invPrep, invOwnPath) and the meshes (smKeyOf, svSheetKey) all take this window.
  // p: for each n, a point z₀ and the point z₁ with F(z₁) = F(z₀) that Newton's method reaches from z₀ turned about the
  // centre, so p = (z₁ − ω z₀) / (1 − ω); kept when F is unchanged by the turn about p at KEY_SNAP_PTS points (to KEY_SNAP_REL)
  // and p is not the centre itself (within 1e-12 of R: clipWin as it is). The test's floor, 1 + |F|, is svTies': zoomed in
  // near a zero of F it is absolute, so a map symmetric to within it there (z³ + z⁴ at R = 1e-4) snaps, as svTies takes its
  // sheets as tied. Memoized by the planes, the chain and clipWin
  const KEY_SNAP = 1e-3, KEY_SNAP_N = 8, KEY_SNAP_PTS = 7, KEY_SNAP_REL = 1e-9, keySnapMemo = new Map();
  function keyWinFor(a, b) {
    const w = clipWin, key = [a, b, chainSig[b], w.x0, w.x1, w.y0, w.y1].join('|');
    if (keySnapMemo.has(key)) return keySnapMemo.get(key);
    const p = b > a ? keySnapPoint(rangeF(a, b), w) : null;
    const out = p ? { x0: w.x0 + p.dx, x1: w.x1 + p.dx, y0: w.y0 + p.dy, y1: w.y1 + p.dy } : w;
    if (keySnapMemo.size >= 32) keySnapMemo.clear();
    keySnapMemo.set(key, out);
    return out;
  }
  // (the move {dx, dy} of window w's centre to the point F is rotation-symmetric about, or null: keyWinFor)
  function keySnapPoint(F, w) {
    const c = C((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2), R = Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 2, h = 1e-6 * R;
    const fin = (v) => !!v && CX.isFin(v);
    const z0 = CX.add(c, C(0.37 * R, 0.23 * R)), w0 = F(z0);
    if (!fin(w0)) return null;
    for (let n = KEY_SNAP_N; n >= 2; n--) {
      const e = C(Math.cos(2 * Math.PI / n), Math.sin(2 * Math.PI / n));
      let z = CX.add(c, CX.mul(e, CX.sub(z0, c)));
      for (let i = 0; i < 16 && z; i++) {
        const v = F(z), d = CX.div(CX.sub(F(CX.add(z, C(h, 0))), F(CX.sub(z, C(h, 0)))), C(2 * h, 0));
        if (!fin(v) || !fin(d) || CX.isZero(d)) { z = null; break; }
        const step = CX.div(CX.sub(v, w0), d);
        z = CX.sub(z, step);
        if (CX.abs(step) <= 1e-15 * (R + CX.abs(z))) break;
      }
      if (!z) continue;
      const p = CX.div(CX.sub(z, CX.mul(e, z0)), CX.sub(C(1, 0), e)), off = fin(p) ? CX.abs(CX.sub(p, c)) : Infinity;
      if (!(off <= KEY_SNAP * R)) continue;
      // (the points spread in angle by the golden angle and in radius over 0.2 .. 1 of R / 2, none on an axis, as svTies')
      let same = true;
      for (let i = 0; i < KEY_SNAP_PTS && same; i++) {
        const q = 0.2 + 0.8 * (i + 0.37) / KEY_SNAP_PTS, t = 2.399963 * i + 0.3, u = CX.add(p, C(0.5 * R * q * Math.cos(t), 0.5 * R * q * Math.sin(t)));
        const fu = F(u), fr = F(CX.add(p, CX.mul(e, CX.sub(u, p))));
        same = fin(fu) && fin(fr) && CX.abs(CX.sub(fr, fu)) <= KEY_SNAP_REL * (1 + CX.abs(fu));
      }
      if (!same) continue;
      return off <= 1e-12 * R ? null : { dx: p.re - c.re, dy: p.im - c.im };
    }
    return null;
  }
  // SPEC 5 for a flat forward mesh (gl.js drawPreMapped): the inverse path's sheet key D (the key's window, keyWinFor: clipWin
  // or its centre snapped to the map's centre of symmetry; its R and rs, the accumulation set P of the chain's plan) and its
  // tie rule, per sample, so the front sheet is the one the exact image shows; null for a chain with no inverse plan (the
  // mesh's own far-to-near leaf order, 8.6)
  // the saturation K of a mesh (SphereMesh's Kmax): keyed (the steps view's carried colour, opaque, orders its fragments
  // by the sheet key, and the mesher keeps the two layers that key puts in front), 2; a steps view's linking mesh with no
  // key, KCAP, none saturated: the draw orders the sheets by the window's key (svSheetKey's), which the mesher's own depth
  // is not, so a leaf behind in its order can be the one that key puts in front (#3837); any other, kOf of the alpha
  function smKMax(keyed, role, why, alpha) {
    return keyed ? 2 : role === 'SV' && why === 'linking' ? SphereMesh.KCAP : SphereMesh.kOf(alpha);
  }
  function smKeyOf(map) {
    const m = normalizeMap(map), plan = smPlan(m);
    if (!plan) return null;
    const R = Math.hypot(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0) / 2;
    return { win: keyWinFor(m.a || 0, m.b || 0), R, rs: R / 8, sing: invSing(plan), per: Inverse.keyPeriod(plan) };
  }
  // the sheet key of a still map with no inverse plan (smKeyOf's null): the window alone, as the steps view's carried
  // draws order that map's sheets by (svSheetKey's). A linking stand-in's finer mesh, made without a key, takes it for
  // its pane pass, whose tie test finds the leaves the boundary between two sheets crosses (where their keys tie)
  function smKeyBare(map) {
    const m = normalizeMap(map), R = Math.hypot(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0) / 2;
    return { win: keyWinFor(m.a || 0, m.b || 0), R, rs: R / 8, sing: [], per: null };
  }
  // the inverse plan of a still map m (normalised), or null: what keys a pre-mapped mesh's sheets (smKeyOf)
  function smPlan(m) {
    if ((m.mode || 0) !== 0 || isIdentMap(m)) return null;
    const plan = invPlan(m.a || 0, m.b || 0);
    return plan && plan.ok ? plan : null;
  }
  // whether the steps view's frame at rest under the still map takes pre-mapped meshes (smNeed): only with an inverse
  // plan, or under SV.restPre 1, a test hook's
  const smRestPre = (map) => SV.restPre === 1 || !!smPlan(normalizeMap(map));
  // whether a frame at rest on some plane the colour plane does not colour (svColoured: one past it, or one other than z
  // with a d/dz between it and the colour plane) takes them, so their programs are wanted (svPrestart's regionPKZ, and
  // svHolds' wait on it while it links)
  function svRestPremaps() {
    return svPlanes().some((a) => !svColoured(a) && smRestPre(stageMap(a)));
  }
  // SPEC 8.8: what to draw for forward shape s in a view -> null (the direct GPU path) | {e} (a published mesh valid for
  // the view: drawn alone) | {old} (the old mesh of the same content while its rebuild runs: inside its guard box, the
  // GPU image around it). allowJob: a job may be requested for this view (live panes; not a pending compile). linkOf:
  // smNeed's.
  // A job lives while its slot wants it: where the slot draws a published mesh and wants no job it is still making (a
  // linking stand-in's finer mesh, the deeper one), its job goes, whatever content it was for (another plane's, left
  // before its mesh was made), and a return to that content makes it again. The published meshes are not touched
  function smFor(s, r, role, kind, map, pane, R, allowJob, linkOf) {
    const m = normalizeMap(map);
    const why = smNeed(s, r, role, m, linkOf);
    // (no stand-in: a finer one still meshing for this shape is not needed now)
    if (!why) { if (!offRender) smDropFine(`${s.id}|${role}|${kind}`); return null; }
    const v = smView(kind, pane, R);
    if (!v) return null;
    const lk = why === 'linking' ? '|link' : '';
    const ck = smContent(s, role, kind, m) + lk, ck0 = smContent(s, role, kind, m, false) + lk;
    // (the stand-in during a rebuild may come from another meshing window: a left pan re-centred clipWin, which
    // changes the mesh's sheet order but not the image: still far nearer to it than the direct GPU draw)
    // (a linking stand-in's finer mesh, fk, replaces its coarse one once it can draw (carriedFineReady), and is asked
    // for once the coarse one is drawn; the parked whole plane's deeper mesh, dk, likewise: 02-sm-deep.js. fk names
    // the lines its pane pass bounds, smPaneLines)
    const pl = why === 'linking' && v.kind === 'flat' && smPaneLines(role, m);
    const plk = pl ? `|L${pl.style},${pl.sectors},${pl.grid}` : '';
    const fk = why === 'linking' ? ck + SM_LINK_FINE_KEY + plk : null, dk = smDeepKey(s, role, ck, why, linkOf);
    let best = null, fine = null, old = null;
    for (const e of sm.entries.values()) {
      if (e.ck0 !== ck0) continue;
      if ((e.ck === ck || (dk && e.ck === dk)) && smValid(e, v) && (!best || e.ck === dk)) best = e;
      if (fk && !fine && e.ck === fk && smValid(e, v)) fine = e;
      if (!old || (e.ck === ck) > (old.ck === ck) || ((e.ck === ck) === (old.ck === ck) && e.t > old.t)) old = e;
    }
    const slot = `${s.id}|${role}|${kind}`;
    if (fine || best) {
      const e = fine && (!best || carriedFineReady(fine, best)) ? fine : best;
      e.t = performance.now(); if (e === fine && best) smDrop(best);
      // (inPane: the drawn mesh's own job, on its pane pass: the finer mesh is asked for once it ends)
      const w = !offRender && sm.want.get(slot), j = w && sm.jobs.get(w), inPane = !!(j && j.pane && j.ck === e.ck);
      const making = j && (inPane || (!fine && fk && j.ck === fk) || (dk && j.ck === dk && e.ck !== dk));
      if (w && !making) { if (j) smCancel(j); sm.want.delete(slot); }
      if (!fine && fk && !offRender && !inPane) smRequest(slot, fk, s, role, kind, m, v, why, true); else if (smDeepWanted(e, dk)) smRequest(slot, dk, s, role, kind, m, v, why, 'deep');
      return { e, why };
    }
    // (a linking chain's stand-in is asked for whatever the exact path's state: its own program waits on the same links;
    // where the old one is a finer mesh, a view past it, its finer one for the new view, one job and no coarser picture)
    const refine = !!fk && !!old && old.ck === fk;
    if ((allowJob || why === 'linking') && !offRender) smRequest(slot, refine ? fk : ck, s, role, kind, m, v, why, refine);
    return old ? { old, why } : { why };
  }
  // the late mesh wanted for slot (smRequest's late: a linking stand-in's finer mesh, or the deeper one), cancelled
  function smDropFine(slot) {
    const w = sm.want.get(slot), j = w && sm.jobs.get(w);
    if (j && j.late) { smCancel(j); sm.want.delete(slot); }
  }
  function smCancel(job) {
    // (a pane pass cancelled: its mesh's last publication stays as drawn, its far leaves outside its view, smFarClip)
    const pe = job.pane && sm.entries.get(job.key);
    if (pe) pe.passing = false;
    if (job.mesh) job.mesh.dispose();
    job.mesh = null; job.cancelled = true;
    sm.jobs.delete(job.key);
    sm.stats.cancelled++;
  }
  // a job for (slot, content, view): requested by a draw; it starts once the interaction has settled. A draw that wants
  // the key its slot already wants goes on with that job; a slot that wants another key cancels its job first
  // (late: a job after every other: true, the finer mesh of a linking stand-in, smFor's fk; 'deep', the deeper mesh, dk)
  function smRequest(slot, ck, s, role, kind, m, v, why, late = /** @type {boolean|string} */ (false)) {
    if (interacting() || fixBusy()) { smKick(); return; }
    const key = ck + '|' + smViewKey(v);
    const prev = sm.want.get(slot);
    if (prev === key && sm.jobs.has(key)) return;
    if (prev && prev !== key) { const j = sm.jobs.get(prev); if (j) smCancel(j); }
    sm.want.set(slot, key);
    if (!sm.jobs.has(key)) {
      const F = cpuMap(m), steps = smSteps(m), [xw, xn] = smDeepScale(late), fine = late === true;
      const kp = role === 'SV' ? smKeyOf(m) : null, lk = smLookOf(role);
      const kMax = smKMax(!!kp, role, why, lk.alpha);
      // (the finer linking mesh of a still map with no inverse plan is meshed without a key, as its coarse one is; its pane
      // pass reads the key its carried draws order the sheets by, smKeyBare)
      const paneKey = role === 'SV' && fine && why === 'linking' && !kp ? smKeyBare(m) : null;
      const cfg = {
        steps, F, injective: smInjective(m), shape: JSON.parse(JSON.stringify(s)),
        left: smLeft(),
        view: v, Kmax: kMax, depth: kp ? (z) => Inverse.sheetKey(kp, z, null) : undefined,
        pattern: { id: (GLR.PATTERNS || {})[lk.pattern] ?? 1, cell: patternCell(), lines: !!lk.lines },
        maxWork: why === 'linking' ? Math.min(fine ? SM_LINK_FINE : SM_LINK_WORK, smWork()) : smWork() * xw,
        devExpiry: why === 'linking' ? (fine ? SM_LINK_FINE_DEV : SM_LINK_DEV) : undefined,
        fillPending: why === 'linking' && !!s.whole && (!fine || role === 'SV'),
        paneDev: why === 'linking' && v.kind === 'flat' ? SM_LINK_PANE_DEV * (v.dpr || 1) : undefined,
        paneLateDev: why === 'linking' && v.kind === 'flat' ? SM_LINK_PANE_LATE_DEV * (v.dpr || 1) : undefined,
        paneMidDev: why === 'linking' && v.kind === 'flat' ? SM_LINK_PANE_MID_DEV * (v.dpr || 1) : undefined,
        paneWork: why === 'linking' && fine ? smPaneWork : undefined, diag: smDiag,
        paneLines: why === 'linking' && fine && v.kind === 'flat' ? smPaneLines(role, m) : null,
        paneLineDev: SM_LINK_PANE_LINE_DEV * (v.dpr || 1),
        budgetMs: SM_MS_CAP * xw, maxNodes: SM_NODES * xn,
      };
      const ck0 = smContent(s, role, kind, m, false) + (why === 'linking' ? '|link' : '');
      sm.jobs.set(key, { key, ck, ck0, slot, role, kind, view: v, why, fine, late: !!late, deep: late === 'deep', cfg, paneKey, mesh: null, ms: 0, slices: 0,
        t0: performance.now() });
      if (late === 'deep') sm.stats.deep++;
      // TEST-HOOK (dropped from the published page by build.py)
      // (stats.asked: the jobs asked for since the page opened, each counted as it is made; kcap: those among them that
      // saturate no pixel, smKMax's KCAP)
      sm.stats.asked = (sm.stats.asked || 0) + 1;
      if (kMax === SphereMesh.KCAP) sm.stats.kcap = (sm.stats.kcap || 0) + 1;
      // TEST-HOOK
    }
    smPumpLater();
  }
  // a frame after the interaction settles requests the jobs the motion frames could not (sm.kickT: its timer, 0 once
  // that frame is asked for)
  // a render once the motion ends: holder h's timer (h.kickT), set again at each call, asks for one 160 ms after the last,
  // or waits on while the view moves or busy() holds (smKick's, and 03-exact-images' certKick)
  function quietKick(h, busy = () => false) {
    clearTimeout(h.kickT);
    h.kickT = setTimeout(() => { h.kickT = 0; if (interacting() || busy()) quietKick(h, busy); else requestRender('L', 'R'); }, 160);
  }
  function smKick() { quietKick(sm, fixBusy); }
  let smPumpT = 0;
  // Every SM_IDLE_EVERY ms of the pump's wall time, one yield goes through requestIdleCallback (SM_IDLE_WAIT ms at
  // most): the background tasks between slices leave the page no idle period, so without it every idle callback of the
  // page waits out its timeout while a job runs; queued before the pump's, they run first in that idle period. Only
  // from the steps chain's first ready on (svReady): before it the pump's time goes to the jobs that ready waits for,
  // which idle work let in between their slices would hold back on a first visit. A page with no steps chain (svReady
  // never ready) yields through tasks alone.
  // stats.idle: the idle yields made; stats.idleFrom: the pump's slices and idle yields when it first saw the steps
  // chain ready, and the time (__cmwSmReset zeroes the first, not the second)
  const SM_IDLE_EVERY = 100, SM_IDLE_WAIT = 50;
  const yieldIdle = () => new Promise((r) => { requestIdleCallback(r, { timeout: SM_IDLE_WAIT }); });
  const smIdleOk = () => !!sm.stats.idleFrom || (svReady(null, true).ready && !!(sm.stats.idleFrom = {
    at: Math.round(performance.now()), slices: sm.stats.slices, idle: sm.stats.idle || 0 }));
  function smPumpLater() { if (!smPumpT && !sm.running) smPumpT = setTimeout(() => { smPumpT = 0; smPump(); }, 0); }
  // the idle driver: one job at a time, SM_SLICE ms per slice, waiting out any motion between slices
  async function smPump() {
    if (sm.running) return;
    sm.running = true; updateLeds();
    let idleAt = performance.now();
    try {
      for (;;) {
        // (a late job, a stand-in's finer mesh or the deeper one, after every other wanted job: each shape's first
        // stand-in comes first; a pane pass, job.pane, after every other)
        let job = null;
        const rank = (j) => (j.pane ? 2 : j.late ? 1 : 0);
        for (const key of sm.want.values()) {
          const j = sm.jobs.get(key);
          if (j && !j.cancelled && (!job || rank(j) < rank(job))) job = j;
          if (job && !rank(job)) break;
        }
        if (!job) break;
        while ((fixBusy() || interacting()) && !job.cancelled && !smDeepStale(job)) await yieldNow(60);
        if (job.cancelled || sm.want.get(job.slot) !== job.key || smDeepStale(job)) { if (!job.cancelled) smCancel(job); continue; }
        // live nodes across the other jobs, each its slot's want (one runs at a time; SPEC 8.4: 1.5M live): past the bound,
        // the deeper meshes' jobs go
        let liveN = 0;
        for (const j of sm.jobs.values()) if (j.mesh && j !== job) liveN += j.mesh.nodes;
        if (liveN > SM_LIVE_NODES) for (const j of [...sm.jobs.values()]) if (j !== job && j.mesh && j.deep) smCancel(j);
        // (the pre-mapped programs link in the background while the job runs, not at the mesh's first draw; the steps view's
        // carried colour's is linked and first drawn then too, svSmWarm)
        if (!job.mesh && GLR.prestart) GLR.prestart(job.kind === 'globe' ? ['regionSP'] : ['regionP']);
        if (job.role === 'SV' && job.kind === 'flat' && job.why !== 'linking') svSmWarm();
        // TEST-HOOK (dropped from the published page by build.py)
        // (the page's JS heap before the slice, where the browser gives it: a slice over 6 ms takes it and the heap after
        // it into its stats.long entry, MB, so a suite tells a collection's pause inside a slice from the mesher's work,
        // and its job: its shape's slot, + a linking stand-in's finer mesh, ~ its coarse one)
        const pm = /** @type {any} */ (performance).memory;
        sm.stats.heap0 = pm ? pm.usedJSHeapSize : null;
        // TEST-HOOK
        const t0 = performance.now();
        // TEST-HOOK (dropped from the published page by build.py)
        // (the job's schedule: its slices by the mesher's phase at the slice's start (-1 the set-up, 0 the refinement, 1 on
        // the publication), and its yields, each the wait from its last slice's end to this one's start, ms: info.sched)
        const sc = job.sched || (job.sched = { phase: {}, yields: 0, waitMs: 0, end: 0 }), ph = job.mesh ? job.mesh.phase : -1;
        sc.phase[ph] = (sc.phase[ph] || 0) + 1;
        if (sc.end) { sc.yields++; sc.waitMs += t0 - sc.end; }
        // (sm.inPass: a pane pass's slice runs, for the WebGL calls counted inside one, __cmwSmPassGl)
        sm.inPass = !!job.pane;
        // TEST-HOOK
        let st;
        try {
          // (the mesher's set-up, its coverage grids, takes a slice of its own; a step aims at SM_SLICE - 2 ms, so a
          // long leaf at its end stays within the 6 ms of a slice)
          if (!job.mesh) { job.mesh = SphereMesh.create(job.cfg); st = { done: false }; }
          // (a pane pass's leaves' tests and refinements run past the deadline check by up to 3 ms, within twice SM_SLICE)
          else st = job.mesh.step(SM_SLICE - 2);
        } catch (err) { console.error('SphereMesh', err); st = { done: true, failed: true }; }
        const dt = performance.now() - t0;
        job.ms += dt;
        job.slices++;
        job.max = Math.max(job.max || 0, dt);
        // (the pane pass's slices: their number, those over 6 ms, the longest)
        if (job.pane) { const q = job.paneSl || (job.paneSl = { n: 0, over6: 0, max: 0 }); q.n++; q.over6 += +(dt > 6); q.max = Math.max(q.max, dt); }
        job.over = (job.over || 0) + +(dt > 2 * SM_SLICE);
        sm.stats.slices++; sm.stats.ms += dt; if (dt > sm.stats.maxSlice) sm.stats.maxSlice = dt;
        if (dt > 6) (sm.stats.long || (sm.stats.long = [])).push([+dt.toFixed(1), job.slices, job.mesh ? job.mesh.phase : -1]);
        // TEST-HOOK (dropped from the published page by build.py)
        job.sched.end = performance.now();
        // (each pass slice marked in the page's trace, named by its wall time dt, ms, its job (stats.long's: its shape's
        // slot, + a finer mesh, ~ a coarse one), the mesher's phase at its start, and its index among the job's slices and
        // among the pass's, from 1: a suite matches the mark to the task that ran the slice and reads that task's thread
        // time; the mark itself is cleared at once)
        sm.inPass = false;
        if (job.pane) { const mk = ['cmwPassSlice', dt, job.slot.split('|')[0] + (job.fine ? '+' : job.why === 'linking' ? '~' : ''), ph, job.slices, job.paneSl.n].join(' '); performance.mark(mk); performance.clearMarks(mk); }
        if (dt > 6 && sm.stats.heap0 != null) {
          const pm = /** @type {any} */ (performance).memory;
          sm.stats.long[sm.stats.long.length - 1].push(Math.round(sm.stats.heap0 / 1e6), Math.round(pm.usedJSHeapSize / 1e6),
            job.slot.split('|')[0] + (job.fine ? '+' : job.why === 'linking' ? '~' : ''));
        }
        // TEST-HOOK
        if (st.done) smFinish(job, st);
        const turn = performance.now() - idleAt >= SM_IDLE_EVERY;
        if (turn) idleAt = performance.now();
        if (turn && typeof requestIdleCallback === 'function' && smIdleOk()) {
          await yieldIdle(); idleAt = performance.now(); sm.stats.idle = (sm.stats.idle || 0) + 1;
        } else await yieldTask();
      }
    } finally { sm.running = false; updateLeds(); }
  }
  // (a linking mesh's first publication is drawn and its job goes on with the pane pass, job.pane, to its second, with
  // an interim one between where the pass has leaves left past SM_LINK_PANE_MID_DEV)
  function smFinish(job, st) {
    const stale = smDeepStale(job);
    const end = () => { sm.jobs.delete(job.key); if (sm.want.get(job.slot) === job.key) sm.want.delete(job.slot); };
    if (st.failed || !job.mesh || stale) { end(); if (job.mesh) job.mesh.dispose(); return; }
    const data = job.mesh.publish(), stats = job.mesh.stats(), peak = job.mesh.bytes();
    const pk = job.paneKey, depth = pk ? (z) => Inverse.sheetKey(pk, z, null) : null;
    // (passing: this is the first publication, and its pane pass follows, or the pass's interim one, job.midMs)
    let passing = job.why === 'linking' && !job.pane && !offRender && job.mesh.paneStart(depth);
    if (passing) job.pane = true;
    else if (job.pane && job.mesh.paneResume()) {
      passing = true;
      // TEST-HOOK (dropped from the published page by build.py)
      job.midMs = +(performance.now() - job.t0).toFixed(0);
      // TEST-HOOK
    } else {
      end();
      // TEST-HOOK (dropped from the published page by build.py)
      // (smKeep: a finer mesh whose pane pass ended stays undisposed, one a slot, for its chords, __cmwSmChords)
      if (smKeep && job.pane) { const o = smKeep.get(job.slot); if (o) o.mesh.dispose(); smKeep.set(job.slot, { key: job.key, mesh: job.mesh }); job.mesh = null; }
      // TEST-HOOK
      if (job.mesh) job.mesh.dispose();
    }
    if (job.deep && !smDeepFits(job, data, stats, peak)) return;
    const bytes = (data.pos ? data.pos.byteLength : 0) + (data.pos3 ? data.pos3.byteLength : 0) + data.attr.byteLength + data.tri.byteLength + (data.cart ? data.cart.byteLength : 0);
    // (farN: a finer linking mesh's far leaves' triangles, which come first, smFarClip)
    let farN = 0;
    if (job.fine && data.cart) while (farN < data.n && data.cart[farN] & SM_FAR_BIT) farN++;
    const e = { key: job.key, ck: job.ck, ck0: job.ck0, slot: job.slot, role: job.role, kind: job.kind, view: job.view, guardBox: data.guardBox, data, res: null, t: performance.now(), bytes, why: job.why, exp: !!job.exp, expGen: job.expGen || 0, farN, passing,
      info: { n: data.n, partial: !!data.partial, nodes: stats.nodes, work: stats.work, K: stats.K, filled: stats.counts.filled, devPane: stats.counts.devPane, pane: stats.pane, ms: +job.ms.toFixed(1), slices: job.slices, settleMs: +(performance.now() - job.t0).toFixed(0), budgetWhy: stats.budgetWhy, maxSlice: +(job.max || 0).toFixed(1), paneSlices: job.pane && job.paneSl ? { n: job.paneSl.n, over6: job.paneSl.over6, max: +job.paneSl.max.toFixed(1) } : undefined, over: job.over || 0, peak, bytes, deep: !!job.deep } };
    // TEST-HOOK (dropped from the published page by build.py)
    if (job.sched) e.info.sched = { phase: job.sched.phase, yields: job.sched.yields, waitMs: +job.sched.waitMs.toFixed(1) };
    e.info.midMs = job.midMs;
    // TEST-HOOK
    // (a mesh that replaces one drawn complete for its view refines the picture, refineAsk; any other fills it)
    const refines = smRefines(sm.entries.values(), e);
    // one mesh per slot: its older meshes (another content or view) go now, but a linking stand-in's coarse mesh,
    // kept until its finer one can draw (smFor); the new one is the stand-in of the slot's next rebuild
    for (const x of [...sm.entries.values()]) {
      if (x.slot === e.slot && !(job.fine && e.ck.startsWith(x.ck + SM_LINK_FINE_KEY))) smDrop(x);
    }
    sm.entries.set(e.key, e); sm.cpuBytes += bytes;
    sm.stats.built++; if (data.partial) sm.stats.partial++;
    // memory: the least recently drawn published meshes go first
    if (sm.cpuBytes > SM_CPU_BYTES) for (const x of [...sm.entries.values()].sort((a, b) => a.t - b.t)) { if (sm.cpuBytes <= SM_CPU_BYTES) break; if (x !== e) smDrop(x); }
    if (refines) { refineStats.meshes++; refineAsk(job.role === 'R' ? 'R' : 'L'); }
    else requestRender(job.role === 'R' ? 'R' : 'L');
  }
  // the export meshes, once the figure is drawn (or abandoned)
  function smDropExport(gen = null) { for (const e of [...sm.entries.values()]) if (e.exp && (gen == null || e.expGen === gen)) smDrop(e); }
  function smDrop(e) {
    if (sm.entries.get(e.key) === e) { sm.entries.delete(e.key); sm.cpuBytes -= e.bytes; }
    if (e.res) GLR.destroy(e.res);
    e.res = null;
  }
  // a shape removed (or every shape: a context loss drops the GL buffers only, the CPU data re-uploads)
  function smDropShape(id) {
    for (const e of [...sm.entries.values()]) if (e.slot.startsWith(id + '|')) smDrop(e);
    for (const j of [...sm.jobs.values()]) if (j.slot.startsWith(id + '|')) smCancel(j);
    for (const k of [...sm.want.keys()]) if (k.startsWith(id + '|')) sm.want.delete(k);
  }
  // SPEC 10.6: the meshes an export's flat panels draw with, at the export's resolution (prepareExport): every
  // forward shape that needs one, sliced and cancellable (alive), stored like the screen's (slot '...|x', flagged exp)
  // until the figure is drawn (smDropExport). Budget: 4x the screen's work and 2x its nodes (deterministic); a mesh
  // that still ends on a budget is reported (sm.exportPartial -> the figure's partial flag and the dialog's note).
  // Its slices count in sm.stats (maxSlice, long) like the screen's.
  async function smPrepareExport(panes, alive, gen = 0) {
    sm.exportPartial = 0; sm.lastExport = [];
    for (const { role, pane, map } of panes) {
      for (const s of S.shapes) {
        if (s.visible === false || kindType(s) !== 'area' || shapeStage(s)) continue;
        const r = gpu.get(s.id) || shapeGPU(s);
        if (pathOf(s, map, role, 'flat', { status: true }).path !== 'forward') continue;
        const m = normalizeMap(map);
        if (!smNeed(s, r, role, m)) continue;
        const v = smView('flat', pane, 0), ck = smContent(s, role, 'flat', m);
        const have = [...sm.entries.values()].find((e) => e.ck === ck && smValid(e, v));
        if (have) { if (have.exp) have.expGen = gen; continue; }
        const mesh = SphereMesh.create({
          steps: smSteps(m), F: cpuMap(m), injective: smInjective(m), shape: JSON.parse(JSON.stringify(s)),
          left: smLeft(),
          view: v, Kmax: SphereMesh.kOf(S.alpha), pattern: { id: (GLR.PATTERNS || {})[S.pattern] ?? 1, cell: patternCell(), lines: !!S.lines },
          maxWork: smWork() * 4, budgetMs: SM_MS_CAP * 3, maxNodes: SM_NODES * 2,
        });
        const t0 = performance.now();
        let cpu = 0, slices = 0, st;
        for (;;) {
          if (!alive()) { mesh.dispose(); return false; }
          const a = performance.now();
          st = mesh.step(SM_SLICE - 2);
          const dt = performance.now() - a;
          cpu += dt; slices++;
          sm.stats.slices++; sm.stats.ms += dt; if (dt > sm.stats.maxSlice) sm.stats.maxSlice = dt;
          if (dt > 6) (sm.stats.long || (sm.stats.long = [])).push([+dt.toFixed(1), slices, 'export']);
          if (st.done) break;
          await yieldTask();
        }
        if (st.partial) sm.exportPartial++;
        { const x = mesh.stats(); sm.lastExport.push({ n: mesh.publish().n, partial: !!st.partial, budgetWhy: x.budgetWhy, nodes: x.nodes, work: x.work, ms: +cpu.toFixed(1), slices, view: v }); }
        smFinish({ key: ck + '|' + smViewKey(v), ck, ck0: smContent(s, role, 'flat', m, false), slot: `${s.id}|${role}|flat|x`, role, kind: 'flat', view: v, why: 'export', exp: true, expGen: gen, mesh, ms: cpu, slices, t0 }, { done: true });
      }
    }
    return alive();
  }

  // ---------------- lines: reach and singular points, on settle only (SPEC 9.1) ----------------
  // Motion frames keep their lineKey and samples (a scrub never resamples, re-uploads or re-caches a line). Once the
  // interaction has settled (LINE_QUIET ms after the last input or change, nothing moving), this idle job builds each
  // line's refined samples (Region.Lines.refine: long curves reach expandBox(clipWin, 1e28) with their tails stopped
  // where the stage maps leave 1e19, samples toward the chain's singular points, formula contours continued as rays)
  // and swaps them in. A refinement is keyed by the line's own key (shape and clipWin), the drawn stages' structure and
  // the structural singular points (rounded to 1e-9 of the window size), so a small parameter change reuses it. It
  // stays drawn through later motion (its samples are fixed in the source plane like the unrefined ones). A new line key (the
  // shape or clipWin changed) is refined at once in shapeGPU when it fits the frame (refineNow); only a
  // shape whose refinement does not fit draws the unrefined samples until this job swaps the refined ones in.
  const lineJob = { token: 0, timer: 0, running: 0, refined: () => {} };     // (refined: called as a run ends)
  const LINE_QUIET = 150, LINE_SLICE = 5;
  function scheduleLines() {
    clearTimeout(lineJob.timer);
    lineJob.token++;
    lineJob.timer = setTimeout(runLines, 0);
  }
  const lineWait = () => {
    const now = performance.now();
    if (fixBusy() || interacting()) return 60;
    return Math.max(0, LINE_QUIET - (now - Math.max(motionInT, scrubT, lastChangeT)));
  };
  // the maps the lines of a shape of plane a, sampled in win, are drawn under: from plane a to the right plane's stage and
  // the left plane's when it shows one later than a (a > 0 where no d/dz lies between, shapeMap); {Fs, sing, key, win}, or null
  // where they are drawn under none. Their plan gives the singular points (a chain's later stages list every earlier op's points
  // too)
  function lineSpec(a = 0, win = clipWin) {
    const ks = [...new Set([rightStage(), lineStage()])].filter((k) => k > a && !(a && derivIn(a, k)) && !isIdentMap({ mode: 0, a, b: k })).sort((x, y) => x - y);
    if (!ks.length) return null;
    const top = ks[ks.length - 1];
    const plan = invPlan(a, top);
    const W = Math.max(win.x1 - win.x0, win.y1 - win.y0), q = 1e-9 * W;
    let sing = null, sk = 'scan|' + chainSig[top];
    if (plan.ok) {
      try { sing = Inverse.singular(plan, win, ['undef', 'branch', 'pole'], 16); } catch (e) { sing = []; }
    } else {
      // (a last step with no plan that names all of its singular points (ζ), after injective steps with
      // one: those points pulled back, so the lines need no jump scan, which evaluated the chain up to 2048 times per
      // curve on every pan or zoom; anything else still scans)
      const b = built[top - 1], st = S.steps[top - 1];
      if (b && !b.error && st && st.on !== false && typeof b.sing === 'function') {
        try { sing = Inverse.singularAfter(invPlan(a, top - 1), win, b.sing, 16); } catch (e) { sing = null; }
      }
    }
    if (sing) sk = sing.map((e) => e.kind[0] + Math.round(e.z.re / q) + ',' + Math.round(e.z.im / q)).join(';');
    const struct = (a ? a + '>' : '') + ks.map((k) => k + ':' + S.steps.slice(a, k).map((st) => (st.on === false ? '-' : st.type)).join(',')).join('/');
    return { Fs: ks.map((k) => rangeF(a, k)), sing, key: struct + '|' + sk + '|' + lineBendKey(), win, bend: lineBend(a, ks, { k: lineStage() }) };
  }
  // lineSpec() of shape s (its plane and the window it is sampled in, winOf) for the current stages and chain, kept per plane and
  // window (Inverse.singular is not free: a shape drag rebuilds its lines every frame with the same spec, and shapes of a plane
  // not yet shown each have a window of their own); all dropped when the stages or the chain change, and past LINE_SPECS
  const lineSpecC = new Map(), LINE_SPECS = 64;
  let lineSpecCtx = '';
  function lineSpecNow(s) {
    const a = shapeStage(s), win = winOf(s), bk = lineBendNow();
    const ctx = `${rightStage()}|${lineStage()}|${chainSig[nSteps()]}|${S.steps.map((st) => (st.on === false ? '-' : st.type)).join(',')}`;
    if (ctx !== lineSpecCtx || lineSpecC.size >= LINE_SPECS) { lineSpecC.clear(); lineSpecCtx = ctx; }
    const k = `${a}|${win.x0},${win.x1},${win.y0},${win.y1}|${bk}`;
    if (lineSpecC.has(k)) return lineSpecC.get(k);
    let spec = null;
    try { spec = lineSpec(a, win); } catch (e) { spec = null; }
    lineSpecC.set(k, spec);
    return spec;
  }
  // the refined polylines of shape s (every curve; the unrefined samples for a curve whose refinement throws)
  // (pc: a pacer, refineNow's frame budget: null when the refinement did not finish within it)
  function refinePolys(s, mesh, spec, origin, pc) {
    const polys = /** @type {any} */ (Object.assign([], { bend: bendTally() }));
    for (const c of sourceCurves(s, mesh, { reach: 'sphere' })) {
      let ps = [];
      try {
        const st = Region.Lines.refineGen([c], spec.Fs, spec.sing, { win: spec.win, origin, maxInsert: 8192, maxEval: 2048, pc, bend: spec.bend, tally: polys.bend }).next();
        if (!st.done) return null;
        ps = st.value;
      } catch (e) { console.error('line refinement', e); ps = [Region.sampleCurve(c, spec.win)]; }
      for (const p of ps) if (p.length >= 4) polys.push(p);
    }
    return polys;
  }
  // The synchronous refinement of a new line key (shapeGPU): {polys, key}, or null when there is nothing to refine or
  // it does not fit: LINE_CAP ms per frame during a drag, LINE_FRAME ms otherwise, judged by the shape's last cost
  // (force: no cap, the figure export)
  const LINE_CAP = 6, LINE_FRAME = 8;
  const lineBudget = { t: -1e9, ms: 0 };
  function refineNow(s, r, lkey, origin, force) {
    if (!GLR.ok || !Region.Lines) return null;
    const spec = lineSpecNow(s);
    if (!spec) return null;
    const now = performance.now();
    if (now - lineBudget.t > 12) { lineBudget.t = now; lineBudget.ms = 0; }
    const cap = drag ? LINE_CAP : LINE_FRAME;
    if (!force && lineBudget.ms + (r.refMs || 0) > cap) return null;
    // (judged by the last cost, a new key or a pan toward a pole could still cost a whole refinement in
    // one frame: it stops at the frame's budget instead, drawn unrefined, and the line job refines it, setting its cost)
    const left = cap - lineBudget.ms;
    const polys = refinePolys(s, r.mesh, spec, origin, force ? null : { due: () => performance.now() - now > left });
    const ms = performance.now() - now;
    lineBudget.ms += ms;
    if (!polys) { r.refMs = Infinity; return null; }
    r.refMs = ms;
    return { polys, key: lkey + '|' + spec.key };
  }
  // the figure export (prepareExport): every visible shape's lines refined for the current spec, one shape at a time,
  // yielding to the page between shapes once 8 ms have passed (SPEC 10.6: the export never blocks the dialog); alive():
  // false when the export was cancelled (an option changed, the dialog closed) -> false then
  async function refineAllNow(alive = () => true) {
    if (!GLR.ok || !Region.Lines) return true;
    let t0 = performance.now();
    for (const s of S.shapes) {
      if (!alive()) return false;
      if (s.visible === false || kindType(s) === 'point') continue;
      const spec = lineSpecNow(s);
      if (!spec) continue;
      const r = gpu.get(s.id);
      if (!r || !r.lineKey || r.refKey === r.lineKey + '|' + spec.key) continue;
      const origin = r.lorigin || [(spec.win.x0 + spec.win.x1) / 2, (spec.win.y0 + spec.win.y1) / 2];
      swapLines(r, refinePolys(s, r.mesh, spec, origin), origin);
      r.refKey = r.lineKey + '|' + spec.key;
      if (performance.now() - t0 > 8) { await new Promise((res) => setTimeout(res, 0)); t0 = performance.now(); }
    }
    return alive();
  }
  // swap in refined polylines (nothing uploaded when they equal the drawn ones, which take their splits' tally)
  function swapLines(r, polys, origin) {
    const old = r.lpolys || [];
    const same = old.length === polys.length && polys.every((p, i) => p.length === old[i].length && p.every((x, k) => x === old[i][k]));
    if (same) { /** @type {any} */ (old).bend = /** @type {any} */ (polys).bend; return; }
    const res = polys.length ? GLR.createLines(polys, origin) : null;
    GLR.destroy(r.lineRes);
    r.lineRes = res; r.lpolys = polys; r.lorigin = origin; r.arcs = null;
    requestRender('L', 'R');
  }
  async function runLines() {
    lineJob.timer = 0;
    if (!GLR.ok || !Region.Lines) return;
    const wait = lineWait();
    if (wait > 0) { lineJob.timer = setTimeout(runLines, Math.max(20, wait)); return; }
    const token = lineJob.token;
    // (each shape under the maps from its own plane: a later plane's shape too, so that a refinement that missed shapeGPU's
    // budget is made up here whatever its plane)
    const todo = [];
    for (const s of S.shapes) {
      if (s.visible === false || kindType(s) === 'point') continue;
      const spec = lineSpecNow(s), r = gpu.get(s.id);
      if (!spec || !r || !r.lineKey || r.refKey === r.lineKey + '|' + spec.key) continue;
      todo.push([s, r, spec]);
    }
    // TEST-HOOK (dropped from the published page by build.py)
    // (the passes that looked at every shape's lines against the spec, once the quiet moment came: __cmwLinesRun)
    lineJob.passes = (lineJob.passes || 0) + 1;
    // TEST-HOOK
    if (!todo.length) return;
    lineJob.running = token; updateLeds();
    let t0 = performance.now();
    // yield to the page, wait out any motion; true when this job went stale meanwhile
    // (a background task, not setTimeout(0): its 4 ms clamp would double a sliced curve's time)
    const rest = async () => {
      await yieldTask();
      while (lineWait() > 0 && token === lineJob.token) await yieldNow(40);
      t0 = performance.now();
      return token !== lineJob.token;
    };
    // (one curve's refinement is sliced too: refineGen yields once the slice is spent (a few map evaluations
    // apart, each asking the clock); the same polylines as Lines.refine)
    const pc = { due: () => performance.now() - t0 > LINE_SLICE };
    try {
      for (const [s, r, spec] of todo) {
        const origin = [(spec.win.x0 + spec.win.x1) / 2, (spec.win.y0 + spec.win.y1) / 2];
        const lkey = r.lineKey, key = lkey + '|' + spec.key;
        const curves = sourceCurves(s, r.mesh, { reach: 'sphere' });
        const polys = /** @type {any} */ (Object.assign([], { bend: bendTally() }));
        // (its refinement's own time, the slices summed: refineNow's estimate of it next time)
        let work = 0;
        for (const c of curves) {
          let ps = [];
          try {
            const g = Region.Lines.refineGen([c], spec.Fs, spec.sing, { win: spec.win, origin, maxInsert: 8192, maxEval: 2048, pc, bend: spec.bend, tally: polys.bend });
            for (;;) { const t = performance.now(), st = g.next(); work += performance.now() - t; if (st.done) { ps = st.value; break; } if (await rest()) return; }
          } catch (e) { console.error('line refinement', e); ps = [Region.sampleCurve(c, spec.win)]; }
          for (const p of ps) if (p.length >= 4) polys.push(p);
          if (performance.now() - t0 > LINE_SLICE && await rest()) return;
        }
        if (token !== lineJob.token) return;
        if (r.lineKey !== lkey || gpu.get(s.id) !== r) continue;     // rebuilt meanwhile: its own job follows
        // the same samples as drawn (bounded curves away from singular points): nothing to upload
        swapLines(r, polys, origin);
        r.refKey = key; r.refMs = work;
        if (performance.now() - t0 > LINE_SLICE && await rest()) return;
      }
    } finally {
      if (lineJob.running === token) { lineJob.running = 0; updateLeds(); lineJob.refined(); }
    }
  }

  // ---------------- drawing ----------------
  // Pattern cell size depends on the shapes (not the view), so it stays put while panning and zooming.
  let cellBase = 0, cellKey = '';
  let cellSay = false, cellSaid = false;   // an added shape may refit the cell: said once a session
  // a constructed region far larger than the window (a 3-point disc near collinear) counts as
  // unbounded, as its limit the half-plane does: the cell then stays continuous through the collinear case, never
  // "cell 1×10⁶" (the threshold is the M(R) one, Region.MR_RATIO window diagonals)
  const cmHuge = (s, b) => !!(s._g && b && Math.max(b.x1 - b.x0, b.y1 - b.y0) > (Region.MR_RATIO || 50) * Math.hypot(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0));
  function patternCell() {
    // (keyed on the regions alone, which are all it is fitted to: a curve, a point or a construction
    // added never refits it, which with no bounded region read the window of that moment)
    const key = S.shapes.filter((s) => kindType(s) === 'area').map((s) => { if (!s._g) return shapeKey(s); let b = null; try { b = Region.bboxOf(s); } catch (e) { b = null; } return shapeKey(s) + (cmHuge(s, b) ? '~' : ''); }).join('|');
    if (key !== cellKey || !cellBase) {
      cellKey = key;
      let size = 0;
      for (const s of S.shapes) {
        if (kindType(s) !== 'area') continue;
        let b = null;
        try { b = Region.bboxOf(s); } catch (e) { b = null; }
        if (b && !cmHuge(s, b)) size = Math.max(size, b.x1 - b.x0, b.y1 - b.y0);
      }
      if (!size) size = Math.max(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0);
      const was = cellBase;
      cellBase = Axes.niceStep(size / 10);
      // a shape the user just added refits the grid on everything: said once, with where to change it
      // (while the regions' grid lines are drawn, the one thing the cell changes: the look the regions are drawn with, a
      // mask's included, regionLook)
      if (cellSay && was && was !== cellBase && regionLook().lines) {
        const x = I18N.num(CX.fmtNum(cellBase * (S.patternScale || 1), 4).replace('-', '−'));
        setTimeout(() => toast($t('The grid step is now {x}, fitted to the shapes; Regions → Grid step changes it.', { x })), 0);
        cellSaid = true;
      }
      cellSay = false;
    }
    return cellBase * (S.patternScale || 1);
  }
  let hoverShape = null;
  // the strength of shape s's fill: the others are dimmed to 50 % while a row is hovered (SPEC 10)
  // a construction hovered (or, on touch, selected) keeps it, what it is built from and what is built on it, and
  // dims every other shape to 30 %
  let dimMemo = { id: null, t: -1, set: null };
  function cmFocusSet() {
    if (!S) return null;
    let tu = false;
    try { tu = touchUI(); } catch (e) { tu = false; }
    const id = hoverShape || (tu ? selected : null);
    if (!id) return null;
    const now = performance.now();
    if (dimMemo.id === id && now - dimMemo.t < 12) return dimMemo.set;
    let set = null;
    const sh = S.shapes.find((x) => x.id === id) || S.targets.find((x) => x.id === id);
    try { if (sh && (sh.def || sh.at || Constr.graph(S).users(id).size)) set = Construct.linked(id); } catch (e) { set = null; }
    dimMemo = { id, t: now, set };
    return set;
  }
  function dimK(s) {
    const f = cmFocusSet();
    if (f) return f.has(s.id) ? 1 : 0.3;
    return hoverShape && hoverShape !== s.id ? 0.5 : 1;
  }
  const mapKeyOf = (map) => `${map.mode}|${map.a || 0}|${map.b || 0}|${map.hi || 0}|${map.t || 0}|${map.base || 0}|${chainSig[Math.max(map.b || 0, map.hi || 0, map.post || 0)] || ''}|${map.post || 0}`;
  // the CPU twin of a GPU map spec (dash phases of mapped strokes follow its arc length); map.base: the stage of the
  // source plane of a homotopy (0, the z-plane, by default)
  function cpuMap(map) { return HR.cpuMap(map); }   // (with map.post, src/homrange.ts)
  // Per segment of r.lineRes (createLines order): the arc length of the curve under F at the segment start and the
  // segment's length, so dashes keep their rhythm along the mapped curve (cached per map key)
  function arcOf(r, F, key) {
    if (!r.arcs) r.arcs = new Map();
    let a = r.arcs.get(key);
    if (a) { r.arcs.delete(key); r.arcs.set(key, a); return a; }
    // anchored at each polyline's point nearest the clipWin centre (reach tails start up to 1e28 away,
    // where float32 does not resolve a dash period; the anchor is the same for the unrefined and the refined samples)
    const data = Region.Lines.arcs(r.lpolys || r.polys || [], F, r.lorigin || [(clipWin.x0 + clipWin.x1) / 2, (clipWin.y0 + clipWin.y1) / 2], Math.hypot(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0) / 2);
    a = { key: `${r.lineKey}|${key}`, data };
    r.arcs.set(key, a);
    if (r.arcs.size > 4) r.arcs.delete(r.arcs.keys().next().value);
    return a;
  }
  // the dash of an open set's outline (spec 6.8: 5 on, 3.5 off, along the curve under map; F: map's CPU twin when the
  // caller has one), as GLR.drawLines takes it; null for a closed set
  const OPEN_DASH = [5, 3.5];
  function openDash(r, map, F) { return r.open ? { dash: OPEN_DASH, arc: arcOf(r, F || cpuMap(map), mapKeyOf(map)) } : null; }
  // The polylines the inverse pass strokes a traced curve of a later plane by (GLR.packShapes' opts.trace: a freehand
  // curve, a formula curve, an external ray, an equipotential): its own samples at rest (shapeGPU's r.polys), each
  // simplified to within TRACE_TOL of its sampling window's diagonal (Calc.simplifyOpen, ends kept). When they don't
  // fit in the pass's GLR.INV_CURVE_MAX vertices, the tolerance doubles, at most TRACE_DOUBLINGS times; a shape still
  // over the limit after that is refused by GLR.packShapes, and the glide leaves it out as before. traces keeps, for
  // each r.polys array, {lines (arrays of [x, y]), tol (the tolerance used), base (TRACE_TOL's)}
  const TRACE_TOL = 1 / 8000, TRACE_DOUBLINGS = 24, traces = new WeakMap();
  function invTrace(s) {
    const r = shapeGPU(s), polys = r && r.polys;
    if (!polys || !polys.length) return null;
    let rec = traces.get(polys);
    if (!rec) {
      const w = winOf(s), base = TRACE_TOL * Math.hypot(w.x1 - w.x0, w.y1 - w.y0);
      let tol = base, lines = [];
      for (let k = 0; ; k++, tol *= 2) {
        lines = polys.map((p) => Calc.simplifyOpen(p, tol).map((z) => [z.re, z.im]));
        if (lines.reduce((n, p) => n + p.length, 0) <= GLR.INV_CURVE_MAX || k === TRACE_DOUBLINGS) break;
      }
      rec = { lines, tol, base };
      traces.set(polys, rec);
    }
    return rec.lines;
  }
  // The outline of an open region of a later plane as the inverse pass strokes it dashed (GLR.packShapes' opts.dash):
  // the polylines its plane draws it by at rest (r.lpolys), simplified as invTrace's are, each kept vertex [x, y, arc]
  // with its arc length under the map that plane draws it by at rest (arcOf's data, the rest dash's own: the identity
  // of plane k), so the pass dashes it by OPEN_DASH in step with the rest frame. dashTraces keeps, for each r.lpolys
  // array, {key (the arcs' key), lines}. Null: not an open region of a later plane, or no polylines
  const dashTraces = new WeakMap();
  function invDashTrace(s) {
    const k = shapeStage(s), r = k > 0 ? shapeGPU(s) : null, polys = r && r.open ? r.lpolys || r.polys : null;
    if (!polys || !polys.length) return null;
    const map = { mode: 0, a: k, b: k }, arc = arcOf(r, cpuMap(map), mapKeyOf(map));
    let rec = dashTraces.get(polys);
    if (!rec || rec.key !== arc.key) {
      // each polyline's vertex arcs from the segments' (arc at its start, length), in Region.Lines.arcs' order: the
      // polylines of two or more vertices, one entry per segment
      const full = [];
      let o = 0;
      for (const p of polys) {
        const m = p.length / 2;
        if (m < 2) continue;
        const v = [];
        for (let i = 0; i < m; i++) v.push([p[2 * i], p[2 * i + 1], i < m - 1 ? arc.data[2 * (o + i)] : arc.data[2 * (o + m - 2)] + arc.data[2 * (o + m - 2) + 1]]);
        o += m - 1;
        full.push(v);
      }
      const w = winOf(s), base = TRACE_TOL * Math.hypot(w.x1 - w.x0, w.y1 - w.y0);
      let lines = [];
      for (let t = 0, tol = base; ; t++, tol *= 2) {
        // (simplifyOpen keeps a subset of the vertices in order: each kept one takes its own arc)
        lines = full.map((v) => {
          const kept = Calc.simplifyOpen(v.map((q) => C(q[0], q[1])), tol), out = [];
          let j = 0;
          for (const z of kept) { while (j < v.length - 1 && (v[j][0] !== z.re || v[j][1] !== z.im)) j++; out.push(v[j]); j++; }
          return out;
        });
        if (lines.reduce((n, l) => n + l.length, 0) <= GLR.INV_CURVE_MAX || t === TRACE_DOUBLINGS) break;
      }
      rec = { key: arc.key, lines };
      dashTraces.set(polys, rec);
    }
    return rec.lines;
  }
  // whether a plane draws shape s's outline: a visible curve or region, every one with Outlines on, else the selected
  // one alone; all: every one whatever Outlines says
  const outlineShown = (s, all) => s.visible !== false && kindType(s) !== 'point' && (all || S.outline || s.id === selected);
