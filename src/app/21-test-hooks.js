  // the zeros and poles of the step acting on X: handles in page coordinates, the selection, the step's parameters
  window.__cmwZp = () => { const r = paneL.ocanvas.getBoundingClientRect(), zs = zpStep(); return { k: zs ? zs.k : 0, sel: zpSel, params: zs ? Object.assign({}, zs.st.params) : null, handles: zpHandlesL.map((q) => ({ kind: q.kind, i: q.i, x: r.left + q.x, y: r.top + q.y })), pane: { left: r.left, top: r.top, w: paneL.w, h: paneL.h }, glKey: (() => { try { return String(GLChain.build(S.steps, built).key).length + ':' + String(GLChain.build(S.steps, built).key).slice(-80); } catch (e) { return null; } })() }; };
  window.__cmwTime = (n = 5) => {
    const t = (f, pane) => { f(); pane.ctx.getImageData(0, 0, 1, 1); const t0 = performance.now(); for (let i = 0; i < n; i++) { f(); pane.ctx.getImageData(0, 0, 1, 1); } return +((performance.now() - t0) / n).toFixed(2); };
    // (X's pane alone is drawn: Y's is not timed)
    return { left: t(renderLeft, paneL), right: null, overlay: t(() => renderOverlays(), paneL), view: Views.clean(S.view), meshN: S.meshN };
  };
  window.__cmwInfo = () => [...gpu.entries()].map(([id, r]) => ({ id, tris: r.meshRes && r.meshRes.n, segs: r.lineRes && r.lineRes.n, fixR: r.fix.R && r.fix.R.extraRes && r.fix.R.extraRes.n, fixL: r.fix.L && r.fix.L.extraRes && r.fix.L.extraRes.n, hold: !!r.hold, live: !!r.live, liveStat: r.liveStat, pool: r.lpool ? r.lpool.size : 0, base: r.meshKey ? +String(r.meshKey).split('|')[1] : null, buildMs: r.buildMs }));
  // per area shape and role: is a hold drawn, and do its strokes belong to another geometry than its fill
  window.__cmwHoldCheck = () => S.shapes.filter((s) => kindType(s) === 'area' && gpu.get(s.id)).flatMap((s) => ['L', 'R'].map((role) => {
    const r = gpu.get(s.id), pm = pairFor(s, r, role).p, L = linesOf(r, pm);
    const held = pm !== r;
    return { id: s.id, role, held, mismatch: held && pm.skey !== r.skey && L === r };
  }));
  window.__cmwGlideRev = (o) => glideRevHook(o);   // the glides by series reversion (03-glide-rev.js)
  window.__cmwFigureState = () => figureState();   // what a link or a scene file carries
  // o.keepClip (srcView): leave clipWin where it was; otherwise it follows the new view as after a pan or zoom. Wherever the
  // left pane shows V.left (a stage after z at rest: the steps view's plane, or the classic view's left stage; leftView),
  // srcView moves V.left too, as svKeepView leaves the two (#3248)
  window.__cmwSet = (k, v, o) => {
    // (the saved view fields are read by no code: a suite that sets one would test nothing, so it fails here)
    if (Views.LEGACY.includes(k)) throw new Error(`__cmwSet('${k}'): the views are __cmwSet('view', v), __cmwSetView or __cmwSetMain now`);
    if (k === 'view') { setOpt('view', Views.clean(v)); applyLayout(); viewChanged('L'); viewChanged('R'); return; }
    if (k === 'range' || k === 'all' || k === 'paths') { setDeform(k, v); requestRender('L', 'R'); return; }   // (the deformation's settings, in S.sv)
    // (their old top-level names are read by no code: a suite that sets one would test nothing, so it fails here)
    const NEW = { homRange: 'range', homAll: 'all', morphPaths: 'paths' };
    if (k in NEW) throw new Error(`__cmwSet('${k}'): the deformation's setting is __cmwSet('${NEW[k]}') now`);
    // (where the left pane shows V.left, V.left is set too)
    if (k === 'srcView' && leftView() === V.left) Object.assign(V.left, { cx: v.cx, cy: v.cy, s: v.s });
    S[k] = v; if (k === 'meshN') { dropAllGPU(); } requestRender('L', 'R');
    if (k === 'srcView' && !(o && o.keepClip)) { clearTimeout(sourceViewChanged.t); sourceViewChanged.pending = false; paneL.setView(leftView()); recentreClip(); }
  };
  // whether the views are still moving to where an action leaves them: X's meshing window still to re-centre (a pan or
  // zoom's sourceViewChanged, 200 ms after the last change, or at pointer-up), or a plane's or a globe camera's tween
  // running; a suite waits for it to be false instead of sleeping (test/lib/wait_kit.js viewsQuiet)
  window.__cmwViewsBusy = () => !!(sourceViewChanged.pending || tweens.length || camTweens.length);
  // the panes' views; setView(side, surf) and setPhase(on) as the controls and keys call them
  window.__cmwView = () => Views.clean(S.view);
  // (X's surface 'land' is the Landscape view; Plane or Sphere on X from the Landscape opens X → Y)
  window.__cmwSetView = (side, surf) => { if (side === 'L' && surf === 'land') return setMain('land'); if (side === 'L' && lLand()) setMain('xy'); return setView(side, surf); };
  window.__cmwSetPhase = (on) => setPhase(on);
  // merged views (merged-views.md): the top bar's view ('xy' | 'phase' | 'land') and the layout the panes are in
  window.__cmwSetMain = (m) => setMain(m);
  // a shape's own colour as its curve is drawn (its ink's edge), as a hex string
  /** @type {any} */ (window).__cmwInk = (id) => { const s = S.shapes.find((x) => x.id === id); return s ? shapeInk(s).edge : null; };
  /** @type {any} */ (window).__cmwToast = (msg, label, o) => toast(msg, label, () => {}, false, o);   // (a message with an optional action that does nothing)
  /** @type {any} */ (window).__cmwAddStep = (type, params, at) => { addStep(type, params, at); return S.steps.length; };   // (a step added as the palette adds it (at: addStep's): its toast "Added f₃ …  Show alone  Undo" shows; answers how many steps there are)
  // the slow-links path (GLR.slowLinks: a typed edit's prestart waits for its commit, the Landscape's warm-up for its
  // first draw) forced on (true) or off (false), or left to the renderer (null); no argument only reads it. Answers
  // whether the path is on, and the pause the colour plot's link waits for while a formula is typed there
  // ({ on, pauseMs: TYPED_LINK_PAUSE_MS })
  /** @type {any} */ (window).__cmwSlowLinks = (...a) => {
    if (a.length) GLR.forceSlowLinks(a[0]);
    return { on: GLR.slowLinks(), pauseMs: TYPED_LINK_PAUSE_MS };
  };
  // (walls tests) a step's parameter set as its field sets it (live, chainChanged(false)): a log's cut
  /** @type {any} */ (window).__cmwStepParam = (k, key, v) => { const st = S.steps[k]; if (!st) return false; st.params[key] = v; chainChanged(false); return true; };
  // the label pass's count and time, and what the last pass of the left plane placed ({ text, x, y, x1, y1, leader }: its box in the pane's px, and whether a leader joins it to a point that a control covers)
  /** @type {any} */ (window).__cmwLabelStats = { n: 0, ms: 0 };
  setLabelProbe((ms, curves) => { const s = /** @type {any} */ (window).__cmwLabelStats; s.n++; s.ms += ms; (s.list = s.list || []).push({ ms: +ms.toFixed(2), curves, mv: svMoving() ? 1 : 0 }); });
  /** @type {any} */ (window).__cmwLabelsPlaced = () => (paneL.labelsPlaced || []).map((q) => ({ text: q.text, x: Math.round(q.x0 * 10) / 10, y: Math.round(q.y0 * 10) / 10, x1: Math.round(q.x1 * 10) / 10, y1: Math.round(q.y1 * 10) / 10, leader: !!q.leader }));
  window.__cmwLayout = () => { const mg = Views.merged(S.view); return { main: S.view.main, deform: !!morph.open, merged: mg, shown: [solo()], wL: paneL.w }; };
  // (the z-plane's meshing window, the left pane's size and the source view it is the window of: tests compare them)
  // the preparations of two periodic families made again because the view left their grant's box (03-exact-images'
  // invCertHolds; at a gesture's end, never during it)
  window.__cmwCertRedone = () => invCertRedone;
  window.__cmwClipWin = () => ({ win: Object.assign({}, clipWin), pane: [paneL.w, paneL.h], srcView: Object.assign({}, S.srcView), pending: !!sourceViewChanged.pending, dflt: clipDefault });
  // exact images (SPEC 10.1): the path of every visible area shape in every visible view: [{id, role, viewKind, path, reason}]
  // (entries: each published mesh, its slot `<shape id>|<role>|<kind>`, when a draw last took it (usedT, the
  // performance clock, smFor's e.t: a draw of the left pane that ended after it, __cmwPaneStatus('L').t, drew it)
  // and what its job spent; end: why the job ended, 'done', 'work' or 'nodes' (its deterministic budgets) or
  // 'budgetMs' (the safety stop, cap ms of CPU: a partial mesh that depends on the machine's speed))
  window.__cmwSphere = () => ({ cap: SM_MS_CAP, entries: [...sm.entries.values()].map((e) => ({ key: e.key, slot: e.slot, why: e.why, view: e.view, guardBox: e.guardBox, gpu: !!(e.res && e.res.n), usedT: e.t, ...e.info, end: e.info.budgetWhy === 'time' ? 'budgetMs' : e.info.budgetWhy || 'done' })), jobs: [...sm.jobs.values()].map((j) => ({ key: j.key, slot: j.slot, why: j.why, ms: +j.ms.toFixed(1), slices: j.slices, nodes: j.mesh ? j.mesh.nodes : 0 })), want: [...sm.want.entries()], running: sm.running, kick: !!sm.kickT, stats: Object.assign({}, sm.stats), cpuBytes: sm.cpuBytes, preBytes: GLR.preBytes, lastExport: sm.lastExport || null });   // (kick: a frame is still due to ask for the jobs the motion frames could not, smKick)
  // the saturation K of a mesh by its key, role, why and alpha (smKMax)
  window.__cmwSmKMax = smKMax;
  // the SphereMesh verdict (SPEC 8.1) of every visible area shape for a role's map (SV: the steps view's shown plane's; L: X's)
  window.__cmwSmVerdict = (role = 'SV') => S.shapes.filter((s) => s.visible !== false && kindType(s) === 'area').map((s) => ({ id: s.id, why: smNeed(s, gpu.get(s.id), role, normalizeMap(stageMap(role === 'SV' ? svStage() : leftStage()))) }));
  window.__cmwSmPaneWork = (n) => { if (n != null) smPaneWork = n; return smPaneWork; };   // (the linking stand-in's pane pass budget, evaluations: 02-gpu-regions.js)
  // the steps view's finer linking meshes' published arrays, as drawn (sphere.js's publication: pos, attr, cart, origin, n) and
  // each one's view: test/lib/standin_sheets.js rasterizes them
  window.__cmwSmData = () => [...sm.entries.values()].filter((e) => /^__sv(All|Ring)\|/.test(e.slot) && e.key.includes('|link+|') && e.data && e.data.pos).map((e) => ({ slot: e.slot.split('|')[0], view: e.view, d: { pos: e.data.pos, attr: e.data.attr, cart: e.data.cart, origin: e.data.origin, n: e.data.n } }));
  window.__cmwSmDiag = (on) => { if (on != null) smDiag = !!on; return smDiag; };   // (the meshes' publish-time diagnostics, SphereMesh's cfg.diag: devPane, tie)
  // (the WebGL calls made inside a pane pass's slices (sm.inPass, the pump's): true wraps every method of the WebGL
  // contexts' prototypes with a counter, from zero; false puts them back. Answers the calls counted, by method)
  window.__cmwSmPassGl = (on) => {
    const G = sm.passGl || (sm.passGl = { n: {}, kept: [] });
    if (on === true && !G.kept.length) {
      G.n = {};
      for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) for (const k of Object.getOwnPropertyNames(P)) {
        const d = Object.getOwnPropertyDescriptor(P, k), f = d.value;
        if (typeof f !== 'function' || k === 'constructor') continue;
        G.kept.push([P, k, d]);
        P[k] = function (...a) { if (sm.inPass) G.n[k] = (G.n[k] || 0) + 1; return f.apply(this, a); };
      }
    }
    if (on === false) for (const [P, k, d] of G.kept.splice(0)) Object.defineProperty(P, k, d);
    return Object.assign({}, G.n);
  };
  // (the finer meshes kept after their pane passes, one a slot, smFinish: on keeps them; off disposes those kept)
  window.__cmwSmKeep = (on) => {
    if (on && !smKeep) smKeep = new Map();
    if (!on && smKeep) { for (const x of smKeep.values()) x.mesh.dispose(); smKeep = null; }
    return !!smKeep;
  };
  // the chords of the kept finer mesh drawn now for each slot matching re (SphereMesh's chords: crossed and other, n and
  // max, device px; with lines, the lines' offsets of the page's style, Contours or Grid, as the colour plane is z's
  // own); a slot whose kept mesh is not its published one reads null
  window.__cmwSmChords = (re, lines) => {
    const st = lines && (S.dc === 'modulus' || S.dc === 'grid');
    const ln = st ? smLineStyle() : null;
    return [...(smKeep || new Map()).entries()].filter(([slot]) => new RegExp(re).test(slot))
      .map(([slot, x]) => ({ slot, key: x.key, chords: sm.entries.has(x.key) ? x.mesh.chords(ln) : null }));
  };
  window.__cmwSmReset = () => { for (const e of [...sm.entries.values()]) smDrop(e); for (const j of [...sm.jobs.values()]) smCancel(j); sm.want.clear(); Object.assign(sm.stats, { built: 0, ms: 0, slices: 0, maxSlice: 0, cancelled: 0, partial: 0, idle: 0 }); requestRender('L', 'R'); return true; };
  // (issue #4134) plane b's frame at rest drawn by the inverse pass alone into a frame no pane shows, as the steps view's
  // warm job draws it (svRestWarmDraw), from a timer: outside any pane's frame. Its answer lands in __cmwRestWarmDrew:
  // { t (performance.now() after the draw), drawn, pending: the draw left GLR.frameStatus().pending set }
  window.__cmwRestWarmDraw = (b) => {
    window.__cmwRestWarmDrew = null;
    setTimeout(() => {
      const drawn = glideRevWarmJob(() => svRestWarmDraw(b, svRestWarmFrame(b), { open: false, offView: false }, true));
      window.__cmwRestWarmDrew = { t: performance.now(), drawn, pending: !!GLR.frameStatus().pending };
    }, 0);
    return true;
  };
  // (issue #72) a screen pane's own last GPU frame (glStatusNote): {pending, rept, compiling, error, exact, t}, null before one;
  // the left pane's also fading: a glide's hand-over fades the carried picture into the plane's (svHandOver), or the deeper mesh's swap fades in (smDeepFading)
  window.__cmwPaneStatus = (role = 'L') => (paneGl[role] ? Object.assign({}, paneGl[role], role === 'L' ? { fading: svHand !== null || smDeepFading() } : null) : null);
  window.__cmwSumRun = (role = 'L', work) => { if (work) { sumWork = work; sumRuns.clear(); requestRender('L', 'R'); } const r = sumRuns.get(paneL); return r ? { taken: r.view !== null, hit: r.hit, spent: r.spent, tried: r.tried } : null; };   // (the pane's last sample of infinite sums that do not converge, sumWatch; work: the terms a sample may evaluate from now on, and a new sample)
  // the glide tile (#1533): shown, its box and the plane's (page px), what it keeps clear of, the spot it takes for
  // its size now (svTileSpot), or null, and the morph it shows (#2409), or null
  // (sync: laid out at once, as svTileLater's job does; trace: true starts a record of each layout and typesetting, with
  // whether it was made where a layout may be (now) and when (t, performance.now()), false ends it; the record so far is the result's trace)
  window.__cmwTile = (sync, trace) => {
    if (trace != null) svTile.trace = trace ? [] : null;
    if (sync) svTileSync(true, true);
    const el = svTile.el, P = $('plotL').getBoundingClientRect(), r = el && !el.hidden ? el.getBoundingClientRect() : null;
    const box = (o) => [Math.round(o.left), Math.round(o.top), Math.round(o.right), Math.round(o.bottom)];
    const obs = svTileObstacles($('plotL'));
    return { shown: !!r && el.style.visibility !== 'hidden', box: r && box(r), plot: box(P), obstacles: obs.map(box), spot: el ? svTileSpot(P, el.offsetWidth, el.offsetHeight, obs) : null, key: svTile.key, fit: [svTile.a && !svTile.a.hidden, svTile.b && !svTile.b.hidden], offscreen: !!SV.offscreen, q: svTile.q, idle: svTile.idle, trace: svTile.trace ? svTile.trace.slice() : null, fits: [svTile.fitA, svTile.fitB],
      // (the morph shown: its glyph pairs and, for each part, its role (a pair, 'out' the first's alone, 'in' the second's,
      // 'nameOut' and 'nameIn' the name's index), its class, its affines at the two ends and now, its opacity now and its
      // box in the page's px)
      morph: svTile.m && !svTile.m.hidden && svTile.morph ? { pairs: svTile.morph.pairs, parts: svTile.morph.parts.map((p) => ({ role: p.role, k: p.k, a: p.a, b: p.b,
        now: (/matrix\(([^)]*)\)/.exec(p.el.getAttribute('transform') || '') || [0, ''])[1].split(' ').map(Number), op: +p.el.getAttribute('opacity'), box: box(p.el.getBoundingClientRect()) })) } : null };
  };
  window.__cmwNoteBox = () => { const b = paneL.noteBox; return b ? Object.assign({}, b) : null; };   // (the pane's note's box in its last frame, paneNote's, in the pane's CSS px)
  window.__cmwPointName = (id, primes) => { const s = S.shapes.find((x) => x.id === id); if (!s) return null; const keep = figMode; figMode = true; try { return pointLabel(s, 0, primes); } finally { figMode = keep; } };   // (a point's name as a figure writes it, shown primes maps further than the plane it lies on)
  window.__cmwCompileBox = () => (compileBox ? Object.assign({}, compileBox) : null);   // (the compiling note's box, in the pane's CSS px, where it was last drawn, and t: its frame's time, __cmwPaneStatus(role).t)
  // the colour plot's, the phase globe's or the Landscape's stand-in (colourStandIn, globeStandIn, landStandIn, and landCarryStandIn for
  // a carried frame at rest): the cell of its finest level done (css px; null before one; 0 on the globe and the Landscape, whose
  // levels have no cell), whether it is the globe's or the Landscape's, whether it is a carried frame's (carry), and its
  // nodes, its evaluations, CPU ms, slices, the first slice and the longest after it (ms) and why it stopped (null while
  // it runs); null when none
  // the level after which the stand-in's job stops ('stopped'; Infinity: none), for a frame of one level
  /** @type {any} */ (window).__cmwStandInStopAfter = (n) => { standInStopAfter = n == null ? Infinity : n; };
  /** @type {any} */ (window).__cmwStandIn = () => { const j = standInJob, g = j && j.grid; return j ? { first: j.first, cell: g ? g.cell : null, globe: !!j.globe, land: !!j.land, carry: !!j.H, nodes: g ? g.nx * g.ny : 0, n: j.n, ms: +j.ms.toFixed(1), slices: j.slices, firstSlice: +j.firstSlice.toFixed(1), maxSlice: +j.maxSlice.toFixed(1), end: j.end } : null; };
  /** @type {any} */ (window).__cmwCarryStandIn = (n = 9) => { const j = standInJob, g = j && j.H ? j.grid : null; if (!g) return null; const out = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const i = 2 * (Math.round(b * (g.ny - 1) / (n - 1)) * g.nx + Math.round(a * (g.nx - 1) / (n - 1))); out.push({ fx: Math.round(a * (g.nx - 1) / (n - 1)) / (g.nx - 1), fy: Math.round(b * (g.ny - 1) / (n - 1)) / (g.ny - 1), w: [g.w[i], g.w[i + 1]], q: [g.q[i], g.q[i + 1]] }); } return { box: j.land, nx: g.nx, nodes: out }; };   // (tests) the finest level done of a carried Landscape's stand-in, n x n of its nodes: the box's fractions, the value w and the place q
  // the carried colour's stand-in past T > 0 (carriedW): its latest mesh's job, the corners done of all, its evaluations,
  // CPU ms, slices, rests, the work as last costed (ms), why it stopped (null while it runs), whether it is dead (what
  // it was for is gone), pos (carriedPos's last: {n, ms}), lost (the jobs that stopped unfinished, carriedLost) and
  // ready (how many meshes have their points computed); null when none
  /** @type {any} */ (window).__cmwCarried = () => { const j = carriedJob; return j ? { k: j.k, of: j.w.length / 3, n: j.n, ms: +j.ms.toFixed(1), slices: j.slices, rests: j.rests, need: +j.need.toFixed(1), end: j.end, dead: j.dead, pos: carriedPosLast, lost: carriedLost, ready: [...sm.entries.values()].filter((e) => e.carryW && e.carryW.w).length } : null; };
  window.__cmwPaths = () => {
    const views = [], out = [];
    views.push(['L', SV.surf === 'sphere' ? 'globe' : 'flat', stageMap(leftStage())]);   // (the steps view has one plane, the shown one: role L, a globe on the Sphere surface)
    // (the steps view draws its regions solid, at full opacity: the program it needs is that one's)
    withSolidRegions(() => { for (const [role, viewKind, map] of views) for (const s of S.shapes) {
      if (s.visible === false || kindType(s) !== 'area') continue;
      const p = pathOf(s, map, role, viewKind, { status: true }); out.push({ id: s.id, role, viewKind, path: p.path, reason: p.reason || null });
    } });
    return out;
  };
  // shape ids that draw forward whatever their eligibility (mixed-path tests); [] clears
  window.__cmwHideStrokes = (on) => { hideStrokes = !!on; requestRender('L', 'R'); return hideStrokes; };
  window.__cmwHideStrokesGet = () => hideStrokes;   // the state __cmwHideStrokes set, read back
  window.__cmwForceForward = (ids) => { forceFwd.clear(); for (const id of ids || []) forceFwd.add(id); scheduleFix(); requestRender('L', 'R'); return [...forceFwd]; };
  // the level predictLevel would give X's pane's passes (13.14's estimate; not a floor)
  window.__cmwPredict = () => { const list = S.shapes.filter((x) => x.visible !== false); return predictLevel(list, stageMap(leftStage()), 'L', paneL, lastRecs); };
  // per shape: the line key, whether the settle-time refinement is in (SPEC 9.1), segments and pieces drawn
  // the outlines' glide polylines kept and the motion's choices of them (svGlideLinesHook)
  window.__cmwGlideLines = (o) => svGlideLinesHook(o);
  window.__cmwLines = () => [...gpu.entries()].map(([id, r]) => ({ id, refined: !!r.refKey && r.refKey.startsWith(r.lineKey + '|'), current: (() => { const sh = S.shapes.find((x) => x.id === id), sp = sh ? lineSpecNow(sh) : null; return !sp || r.refKey === r.lineKey + '|' + sp.key; })(), segs: r.lineRes ? r.lineRes.n : 0, pieces: r.lpolys ? r.lpolys.length : 0, refMs: r.refMs, running: !!lineJob.running,
    // (the drawn polylines' size and a weighted sum of their coordinates: a sliced refinement must give the same)
    pts: r.lpolys ? r.lpolys.reduce((n, p) => n + p.length, 0) : 0,
    sum: r.lpolys ? r.lpolys.reduce((a, p) => p.reduce((b, x, i) => b + x * ((i % 7) + 1), a), 0) : 0,
    // (the stretch-adaptive splits' tally, Lines.refine's: the curves capped, skipped and near a singular point, the
    // evaluations' cost, the samples added, the most one curve spent and the polylines that took a split)
    bend: (r.lpolys && r.lpolys.bend) || null,
    // (the line key's and the refinement's, as numbers: a hold between planes must leave both as they were)
    lineKeyId: r.lineKey == null ? 0 : [...String(r.lineKey)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0),
    refKeyId: r.refKey == null ? 0 : [...String(r.refKey)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0) }));
  // the settle job (the lines refined for the current spec) asked for, as a frame's change of the spec asks for it (go, by default), and the
  // passes it has made: each looks at every shape's lines once the quiet moment (lineWait) has come, and refines those that are not for the spec.
  // A caller waits for the count to pass the one read before it asked, whatever the load, then for no refinement running
  window.__cmwLinesRun = (go = true) => { const n = lineJob.passes || 0; if (go) scheduleLines(); return n; };
  // the cost guard per pane, the timer and the display interval estimate
  window.__cmwGuard = () => ({ R: guard ? guard.state('R') : null, L: guard ? guard.state('L') : null, timer: !!(GLR.timer && GLR.timer.available), inverseDraws: GLR.inverseDraws, log: guardLog.slice() });
  // a fresh cost guard with policy options (GLR.CostGuard opts, e.g. {budget: 1e9}: measure only), for measurements
  window.__cmwGuardOpts = (o) => { if (!GLR.CostGuard) return null; guard = GLR.CostGuard(Object.assign({}, GUARD_OPTS, o || {})); for (const g of Object.values(paneG)) { g.key = ''; g.reads = []; g.demoted = false; } guardLog.length = 0; requestRender('L', 'R'); return guard.state('R'); };
  // the look drawScene gives shape id (colours as hex), the pattern cell, X's view, clipWin and the plane colour
  // a traced curve of a later plane as the inverse pass strokes it (invTrace): {tol (used), base (TRACE_TOL's), n (its
  // vertices), samples (shapeGPU's r.polys, flat), lines (the simplified polylines)}, or null
  window.__cmwTrace = (id) => { const s = S.shapes.find((x) => x.id === id), lines = s && invTrace(s), rec = lines && traces.get(shapeGPU(s).polys); return rec ? { tol: rec.tol, base: rec.base, n: lines.reduce((k, p) => k + p.length, 0), samples: shapeGPU(s).polys.map((p) => Array.from(p)), lines } : null; };
  window.__cmwLook = (id) => { const s = S.shapes.find((x) => x.id === id); if (!s) return null; const k = shapeInk(s); return { color: k.c0, color2: k.alt, edge: k.edge, ink: TH.ink, alpha: S.alpha, pattern: S.pattern, cell: patternCell(), lines: S.lines, sphN: sphN(), plane: TH.plane, halo: TH.halo, haloA: TH.haloA, view: Object.assign({}, leftView()), win: Object.assign({}, clipWin), dpr: paneL.dpr, W: paneL.pw, H: paneL.ph, stage: leftStage() }; };
  // the globe's point under a pixel of X's pane (null off the globe), and a globe's camera set directly
  // the shapes and targets as stored; the CSS pixel of the plane point (x, y) on a side's globe (null behind it)
  window.__cmwShapes = () => JSON.parse(JSON.stringify({ shapes: S.shapes, targets: S.targets, selected }, noRuntime)); window.__cmwStroke = (id, opt) => { const s = S.shapes.concat(S.targets).find((q) => q.id === id); const k = s && shapeStroke(s, 1, opt || {}); return k && { width: k.width, alpha: k.alpha, casing: k.casing && k.casing.width, casingAlpha: k.casing && k.casing.alpha }; };
  window.__cmwGlobeXY = (side, x, y) => { const gc = globeCam(side); if (!gc) return null; const P = Number.isFinite(x) ? Region.Globe.lift(x, y) : [0, 0, 1]; return gScreen(gc, P); };
  window.__cmwGlobeSnap = (side, x, y, role) => { const gc = globeCam(side), g = side === 'L' ? pickGlobe(paneL, camOf(), x, y) : null; const r = g && gc ? globeSnap(gc, side, g, role) : null; gSnapMark = null; return r ? { z: r.z && [r.z.re, r.z.im], snapped: !!r.snapped, g: g.z && [g.z.re, g.z.im], R: gc.R } : null; };
  // the number of inked overlay pixels within r CSS px of the world point z = [re, im] on a pane's overlay (a drawn handle is ink)
  window.__cmwOverlayInk = (side, z, r = 8) => { const p = paneL, [x, y] = p.w2s({ re: z[0], im: z[1] }), k = p.ocanvas.width / p.w; const d = p.octx.getImageData(Math.max(0, Math.round((x - r) * k)), Math.max(0, Math.round((y - r) * k)), Math.round(2 * r * k), Math.round(2 * r * k)).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; };
  /** @type {any} */ (window).__cmwTeach = (mode) => { if (mode === 'fresh' || mode === 'gone') { probeTeachUntil = 0; try { sessionStorage.removeItem('cmw-probe-taught'); } catch (e) { /* storage refused */ } if (mode === 'gone') paneL.noteBox = null; } else probeTeachUntil = performance.now() + 60000; const lr = $('leftReadout'); lr.innerHTML = idleLeft(); return !!lr.querySelector('.rteach'); };   // (the phone's first idle readout of a session, with its teaching hint, as the page builds it; 'fresh': the session's first, the hint as the page starts it, held while a note stands beside the readout; 'gone': the same once the note has gone)
  /** @type {any} */ (window).__cmwPaneNote = (key, vars) => { paneNote(paneL, $t(key, vars)); return paneL.noteBox; };   // (a note drawn on the left plane, its box)
  window.__cmwSelect = (id) => { selected = id; if (id) zpSel = null; buildShapeList(); requestRender('L', 'R', 'OL', 'OR'); };
  window.__cmwGlobeHandles = (side) => { const gc = globeCam(side); const s = (side === 'R' ? S.targets : S.shapes).find((x) => x.id === selected); return s && gc ? globeHandles(s, gc).map(([k, P]) => [k, gScreen(gc, P)]) : []; };
  window.__cmwSphereWL = (x, y) => { const w = pickSphere(paneL, camOf(), x, y); return w ? [w.re, w.im] : null; };
  // (test/sv_globe_mask_cmd.js) the left pane's points under its pixels, on the globe or the flat plane: pane-local
  // CSS px, every step px from x0, y0 in a w × h block; a flat [re, im, …] list, NaN where no point (off the globe)
  window.__cmwLeftZ = (x0, y0, w, h, step = 1) => {
    const out = [], globe = lGlobe();
    if (!globe) paneL.setView(leftView());
    for (let y = y0; y < y0 + h; y += step) for (let x = x0; x < x0 + w; x += step) {
      const z = globe ? pickSphere(paneL, camOf(), x, y) : paneL.s2w(x, y);
      if (z && CX.isFin(z)) out.push(z.re, z.im); else out.push(NaN, NaN);
    }
    return out;
  };
  // the left pane's Landscape frame redrawn once as the relief alone on a transparent frame (the figure's coverage render, artRelief: no
  // floor, plate, marks or labels), the same carry, view and camera: the alpha plane of the pane's canvas kept as window.__cmwLandRelief.cov
  // (one byte a pixel, w x h; 255 where the relief covers the pixel), and the frame then drawn again as before. -> { w, h, n: covered pixels },
  // or null with no canvas
  window.__cmwLandRelief = () => {
    const cv = /** @type {any} */ (document.getElementById('canvasL'));
    if (!cv) return null;
    const keep = { artMode, artRelief };
    try {
      artMode = true; artRelief = true;
      // (the frame starts from a clear canvas: a transparent fill leaves what is drawn there)
      paneL.ctx.setTransform(1, 0, 0, 1, 0, 0); paneL.ctx.clearRect(0, 0, cv.width, cv.height);
      renderLeft();
      const q = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, cov = new Uint8Array(cv.width * cv.height);
      let n = 0;
      for (let i = 0; i < cov.length; i++) { cov[i] = q[4 * i + 3]; if (cov[i] > 0) n++; }
      Object.assign(window.__cmwLandRelief, { cov, w: cv.width, h: cv.height });
      return { w: cv.width, h: cv.height, n };
    } finally {
      artMode = keep.artMode; artRelief = keep.artRelief;
      renderLeft();
    }
  };
  window.__cmwCam = (side, o) => { const c = camOf(); if (o) { Object.assign(c, o, { vyaw: 0, vpitch: 0 }); requestRender(side); } return { yaw: c.yaw, pitch: c.pitch, dist: c.dist, tx: c.tx || 0, ty: c.ty || 0, tz: c.tz || 0, fov: c.fov }; };
  window.__cmwGlobeDisk = (side) => { const g = globeCam(side); return g ? { R: g.R, w: g.pane.w, h: g.pane.h } : null; };   // (a globe pane's silhouette radius R, and the pane's size, in CSS px: the app's own globeCam)
  // what the live panes last drew each shape with: {'R|s1': 'inverse' | 'pending' | 'forward', ...}
  window.__cmwDrawn = () => Object.fromEntries(lastPath);
  // the scissor w-box of shape id's image under X's map (SPEC 4.8; null: no scissor)
  window.__cmwInvBox = (id) => {
    const s = S.shapes.find((x) => x.id === id);
    if (!s) return null;
    const p = pathOf(s, stageMap(leftStage()), 'L', 'flat');
    return p.e ? invBox(p.e, p.plan, s) : null;
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // the arrival rows' mutants (svLookSliderTest, svLandOpaqueTest): o.look, a plane at or before T takes the slider in a glide
  // frame; o.land, the Landscape's glide frames draw opaque; none, both off -> the switches as set
  // every pane's cuts' curves (drawCutCurvesAt) left out (svCutsHiddenTest) where on, as drawn where off
  window.__cmwCutsHidden = (on) => { svCutsHiddenTest = !!on; requestRender('L', 'R'); return svCutsHiddenTest; };
  window.__cmwSvAlphaTest = (o) => { svLookSliderTest = !!(o && o.look); svLandOpaqueTest = !!(o && o.land); requestRender('L'); return { look: svLookSliderTest, land: svLandOpaqueTest }; };
  // (-> whether example i is now the current one: false past the last example)
  window.__cmwExample = (i) => { loadExample(i); return currentExample === i; };
  // the selection, the step shown alone, the temporary Inspector and X's view
  window.__cmwBusy = (on) => { fixJob.running = !!on; updateLeds(); return fixJob.running; };   // (the LEDs' busy state, as a running fix job sets it; false lets them rest)
  window.__cmwJobsBusy = () => jobsBusy();   // (whether a background job of the panes runs, as the LEDs read it: read only, unlike __cmwBusy)
  window.__cmwLedSay = (state, tip) => ledSay(state, tip);   // (what the LED's polite region is told: the words of an LED state, as setLed passes them)
  window.__cmwCards = () => ({ sel: selOf(), focus: S.focus, temp: tempInsp, main: { view: Object.assign({}, paneL.view), w: paneL.w, h: paneL.h, dpr: paneL.dpr } });
  // (#235: what the Cauchy style draws from, and a switch to draw the quadrature where the formula holds)
  // the Cauchy style's residue data as the carried colour takes it (plan, edges, part shown, chain length), or null
  /** @type {any} */ (window).__cmwCauchyCarry = () => svCauchyCarry();
  /** @type {any} */ (window).__cmwCauchy = () => { const cp = cauchyPlot(); return cp ? { name: cp.name, formula: !!(cp.plan && cp.plan.ok), fast: !!(cp.plan && cp.plan.fast), why: cp.plan && !cp.plan.ok ? cp.plan.why : null, poles: cp.plan && cp.plan.ok ? cp.plan.poles.map((q) => ({ z: [q.z.re, q.z.im], order: q.order, n: q.n })) : [] } : null; };
  /** @type {any} */ (window).__cmwCauchyQuad = (v) => { INT.setCauchyQuad(v); requestRender('L'); };
  // (the Cauchy style's draw time: n frames of the left pane, each read back so the GPU has finished; ms per frame)
  /** @type {any} */ (window).__cmwCauchyBench = (n) => { const g = GLR.gl, px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { renderColor(paneL); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };
  /** @type {any} */ (window).__cmwCauchyOpt = (show, plus) => { setOpt('cauchyShow', show); setOpt('cauchyPlus', !!plus); requestRender('L'); save(); };
  // (SPEC 10.6, 12.4 (h)) the figure export of X's panel (opt: {widthIn, caption, alive}), and X drawn off-screen at
  // print size (a PNG data URL)
  window.__cmwBuildFigure = (opt) => buildFigure(Object.assign({ widthIn: 7, caption: false }, opt || {}));
  // the deformation's range (__cmwMorph) and the screen's path selection
  // kind 'H' (the image side at T), 'H0', 'F' (the chain), 'cpuMap' (a map spec's
  // CPU twin; spec.sheet n > 0: on the nth of the other sheets' copies of the last glide frame, svGlideSheets, its steps
  // and its stage maps): pts [[x, y]] -> [[re, im]] (null for a non-finite value), or null for a copy the frame did not draw
  window.__cmwEval = (kind, specOrT, pts) => {
    const T0 = morph.T;
    const at = (F) => (F ? pts.map((q) => { const w = F(C(q[0], q[1])); return CX.isFin(w) ? [w.re, w.im] : null; }) : null);
    const v = kind === 'cpuMap' && specOrT && specOrT.sheet ? svSheetMemo.list[specOrT.sheet - 1] || {} : null;
    if (v) return v.steps ? svOnSheets(v, () => { const f0 = stageFns; stageFns = Funcs.stageFunctions(v.steps, v.built); try { return at(cpuMap(specOrT)); } finally { stageFns = f0; } }) : null;
    let F;
    try {
      if (kind === 'H') { if (specOrT != null) morph.T = specOrT; F = morphState(false).F; }
      else if (kind === 'H0') F = morphState(false).H0F;
      else if (kind === 'F') F = stageF(nSteps());
      else if (kind === 'cpuMap') F = cpuMap(specOrT);
    } finally { morph.T = T0; }
    return at(F);
  };
  window.__cmwRange = () => ({ stored: homRange() ? JSON.parse(JSON.stringify(homRange())) : null, ok: homRangeOk(), stops: HR.stops(S), start: rangeStart('text'), parts: rangeParts() });
  // the deformation's bracket (range: null is every step) and the time the steps view keeps in morph.T
  window.__cmwMorph = (o) => { if (o && 'range' in o) setHomRange(o.range, { preview: !!o.preview }); return { T: morph.T }; };
  // the step glide: press ‹ (d -1) or › (+1) as the phone's chain row does; read where it is
  /** @type {any} */ (window).__cmwGlide = (d) => { if (d) glideStep(d); return { open: morph.open, T: trans.glide ? glide.x : morph.T, x: glide.x, v: glide.v, target: glide.target, moving: glide.moving(), since: glide.since, max: morphLen(), playing: morph.playing, peek: trans.glide, at: trans.at, stage: rightStage(), yHtml: yHtml() }; };
  // paths-aesthetics (test/deform_nat_cmd.js): the screen's kept paths measured in its px. seg: the longest drawn
  // segment; jump: the largest distance of H at a segment's mid time from the segment's midpoint (segments over 3 px:
  // a jump across a cut would be about half the segment); ang: the largest angle between drawn segments over 0.3 px,
  // turn: that angle over the mean length of its two segments (rad/px; p99 and max), kink: the largest angle between
  // two segments both over 1.5 px (the trace refines a turn into short chords: a kink is a corner it left); sep: per
  // path, the share of its 3 px samples (away from the paths' ends, the transport and the legend) within 0.7 dTest of
  // another path, in the px it was chosen in (the worst path); heads: the last frame's moving points vs H_T(z) (px)
  window.__cmwPathsCheck = () => {
    // (measured as the paths were chosen: in the view of their pane then (mfCache.v0), under the homotopy they were
    // traced with (mfCache.src: the steps view's, whose T counts from its segment's first plane))
    const src = mfCache.src, v0 = mfCache.v0;
    const sel = mfCache.rsel && src && mfCache.rkey === mfScreenKey(paneL, src).key ? mfCache.rsel : mfCache.sel;
    if (!sel || !src || !v0) return null;
    const P = (w) => [v0.w / 2 + (w.re - v0.cx) * v0.s, v0.h / 2 - (w.im - v0.cy) * v0.s];
    const Fc = new Map(), Fat = (T) => { let f = Fc.get(T); if (!f) { f = src.Fat(T); Fc.set(T, f); } return f; };
    let seg = 0, jump = 0, ang = 0, kink = 0, nSeg = 0, kinkStep = 0;
    const turns = [], polys = [], nodeT = pathMarkTimes(sel.Tend || morphLen()).nodes;
    const g = SegGrid(6);
    for (const k of sel.kept) {
      const ls = [];
      for (const r of k.runs) {
        const l = r.map((q) => P(q.w));
        ls.push(r.map((q) => q.p));
        for (let i = 1; i < r.length; i++) g.add(r[i - 1].p, r[i].p, k);
        for (let i = 1; i < l.length; i++) {
          const a = l[i - 1], b = l[i], L = mDist(a, b);
          nSeg++; seg = Math.max(seg, L);
          if (L > 3) { const m = P(Fat(0.5 * (r[i - 1].T + r[i].T))(k.sp.z)); jump = Math.max(jump, mDist(m, [0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1])])); }
          if (i >= 2) {
            const o = l[i - 2], L0 = mDist(o, a);
            // (a step's end, one after another, is a corner of H itself: it is marked with a bar and counted apart)
            const atNode = nodeT.some((t) => Math.abs(r[i - 1].T - t) < 1e-9);
            if (L0 > 0.3 && L > 0.3) { const q = Math.acos(Math.max(-1, Math.min(1, ((a[0] - o[0]) * (b[0] - a[0]) + (a[1] - o[1]) * (b[1] - a[1])) / (L0 * L)))); if (atNode) { kinkStep = Math.max(kinkStep, q); continue; } ang = Math.max(ang, q); turns.push(q / (0.5 * (L0 + L))); if (L0 >= 1.5 && L >= 1.5) kink = Math.max(kink, q); }
          }
        }
      }
      polys.push({ k, ls });
    }
    const ex = 0.75 * PATHS.sep, d = 0.7 * PATHS.dTest;
    let sep = 0;
    // (only a path's own start and end are exempt, within ex: the review's measure; another path's end is not.
    // sepLong: the share within 2 dTest, for paths longer than longK dS)
    let sepLong = 0;
    for (const { k, ls } of polys) {
      if (!ls.length) continue;
      const lr = ls[ls.length - 1], ends = [ls[0][0], lr[lr.length - 1]];
      let n = 0, near = 0, far = 0;
      for (const l of ls) for (const p of resamplePx(l, 3)) {
        if (p[0] < 0 || p[1] < 0 || p[0] > v0.w || p[1] > v0.h - 8 || ends.some((q) => mDist(p, q) < ex)) continue;
        n++; if (g.near(p, d, k) < d) near++; if (g.near(p, PATHS.longD * PATHS.dTest, k) < PATHS.longD * PATHS.dTest) far++;
      }
      if (n) sep = Math.max(sep, near / n);
      if (n && (k.lenPx || 0) > PATHS.longK * PATHS.dS) sepLong = Math.max(sepLong, far / n);
    }
    // the review's other measures: the shortest path, the largest retrace share, an end dot's or a ring's nearest
    // other line, a ring's nearest other end, the turn at a step's end
    // (ownLine: a ring's or an end dot's distance from its own path's line beyond its first / before its last dS)
    let minLen = Infinity, retr = 0, endLine = Infinity, ringLine = Infinity, ringEnd = Infinity, ownLine = Infinity;
    for (const { k, ls } of polys) {
      if (!ls.length) continue;
      minLen = Math.min(minLen, k.lenPx || 0);
      {
        const q0 = ls[0][0], lq = ls[ls.length - 1], qe = k.runs[k.runs.length - 1].slice(-1)[0].T >= sel.Tend - 1e-9 ? lq[lq.length - 1] : null;
        let L = 0, acc = 0;
        for (const l of ls) for (let i = 1; i < l.length; i++) L += mDist(l[i], l[i - 1]);
        for (const l of ls) for (let i = 1; i < l.length; i++) { const a0 = acc; acc += mDist(l[i], l[i - 1]); if (a0 > PATHS.dS) ownLine = Math.min(ownLine, segD(q0, l[i - 1], l[i])); if (qe && acc < L - PATHS.dS) ownLine = Math.min(ownLine, segD(qe, l[i - 1], l[i])); }
      }
      retr = Math.max(retr, retraceShare(ls.flatMap((l) => resamplePx(l, 3)), 2, 6));
      const lr = ls[ls.length - 1], s0 = ls[0][0], e0 = k.runs[k.runs.length - 1].slice(-1)[0].T >= sel.Tend - 1e-9 ? lr[lr.length - 1] : null;
      for (const o of polys) {
        if (o.k === k || !o.ls.length) continue;
        for (const l of o.ls) for (let i = 1; i < l.length; i++) { if (e0) endLine = Math.min(endLine, segD(e0, l[i - 1], l[i])); ringLine = Math.min(ringLine, segD(s0, l[i - 1], l[i])); }
        const ol = o.ls[o.ls.length - 1];
        ringEnd = Math.min(ringEnd, mDist(s0, ol[ol.length - 1]));
      }
    }
    turns.sort((a, b) => a - b);
    let heads = 0;
    if (mfDrawn) for (const h of mfDrawn.heads) { const q = P(Fat(mfDrawn.T)(C(h[2], h[3]))); heads = Math.max(heads, mDist(q, h)); }
    return { ownLine, arrowMin: sel.arrowMin, kinkStep, minLen, retrace: retr, endLine, ringLine, ringEnd, sepLong, ink: sel.ink, cap: sel.budget, n: sel.kept.length, nSeg, seg, jump, ang, kink, turnP99: turns.length ? turns[Math.floor(0.99 * (turns.length - 1))] : 0, turnMax: turns.length ? turns[turns.length - 1] : 0, sep, heads, nHeads: mfDrawn ? mfDrawn.heads.length : 0, T: mfDrawn ? mfDrawn.T : null, kinds: sel.kept.reduce((a, q) => { a[q.sp.kind] = (a[q.sp.kind] || 0) + 1; return a; }, {}) };
  };
  // the segment buttons the segmented controls' ResizeObserver watches (segRO)
  window.__cmwSegObserved = () => segSeen.size;
  window.__cmwMorphCache = () => ({ job: !!mfCache.job, zs: mfCache.sel ? mfCache.sel.kept.map((k) => [k.sp.z.re, k.sp.z.im]) : null, rej: mfCache.sel ? mfCache.sel.rej : null, away: mfCache.sel ? mfCache.sel.away : null, prev: mfCache.prev ? mfCache.prev.sel.kept.length : 0 });
  window.__cmwLastFigure = () => Figure.last();
  window.__cmwFigPathsSel = () => (mfFigCache.sel ? { n: mfFigCache.sel.kept.length, nCands: mfFigCache.sel.nCands, cap: mfFigCache.sel.budget, rej: mfFigCache.sel.rej } : null);
  window.__cmwFig = Figure;
  window.__cmwTeX = TeX;
  /** @type {any} */ (window).__cmwCapParts = () => { const c = figCapParts(); return { Fname: c.Fname, raw: c.raw, formula: c.formula, mapTex: c.mapTex }; };
  // (side 'L': X's pane, the only one drawn)
  window.__cmwRenderOff = (side, w, h, dpr) => { if (side !== 'L') throw new Error('only X (side L) is drawn'); return renderOff(w, h, dpr).toDataURL('image/png'); };
  // client coordinates of plane point (re, im) in the left ('L') or right ('R') plane, as last drawn
  // (test/ux165_plane_cmd.js) the open draft, the handle size in use
  window.__cmwDraft = () => (draft ? { kind: draft.kind, pts: (draft.pts || []).map((p) => p.slice()) } : null);
  window.__cmwHandles = () => ({ size: fingerNow() ? 12 : 7, touch: ptrTouch });
  window.__cmwW2S = (side, re, im) => { if (side !== 'L') throw new Error('only X (side L) is drawn'); const p = paneL; const r = p.ocanvas.getBoundingClientRect(); const v = p.view; return [r.left + p.w / 2 + (re - v.cx) * v.s, r.top + p.h / 2 - (im - v.cy) * v.s]; };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // a Repeat chain's exact plane (#1472): o.nodes sets the GPU's node budget of a REPT search (GLR.setReptNodes; 0: its
  // own), o.poison a non-finite root at every first node ('nan' | 'inf'; null: none; GLR.setReptPoison), for the
  // unresolved hatch's controls; o.tiles the root solves of a REPT draw's tile (GLR.setReptTileSolves; 0: its own),
  // o.fast its first pass's budget (GLR.setReptFastNodes; 0: its own), o.holdB its second pass held (GLR.holdReptB);
  // o.tileStats: the tile account since the last read (GLR.reptTiles); o.lose: the GL context lost, then restored at
  // the next task (WEBGL_lose_context); o.ci: the first shape's colour index (a look change, the cache's control);
  // o.outline: the refinements of a Repeat's outlines run so far, and the last one's vertices (outlineRes);
  // o.land: the Landscape mask's unresolved pixels (null: no mask) and the mask's pixels marked no-value (opaque and
  // dark, svLandMask); o.ws [[re, im]]: the CPU twin of the left plane's REPT searches (Inverse.enumerate) at those plane
  // points, per shape drawn by a REPT plan: the most and the total root solves, the pruned children, the pixels covered, empty
  // and unresolved, and first: each point's first leaf that covers in full, in the search's order, as [re, im] (null: none)
  /** @type {any} */ (window).__cmwScene = (spec) => tourLoadScene(spec);   // a scene as the tour loads it (a spec of shapes, steps, params, view)
  /** @type {any} */ (window).__cmwDropTargets = () => { for (const t of S.targets.slice()) deleteShape(t.id); return S.targets.length === 0; };   // the w-plane targets deleted, as a user would
  // the Repeat of step k (1-based) set to N passes of its block (len steps, the block it has, else 1), as the Inspector's Repeat row does; N 0 ends it
  /** @type {any} */ (window).__cmwRepeat = (k, n) => { const st = S.steps[k - 1]; if (!st) return false; const len = st.repeat ? st.repeat.len : 1; setRepeat(k, n > 0 ? { n, len } : null); return true; };
  // (outlineM's call {F, ps, pane, M} against the dense pass o.outlineM reads; atMOn: atM over the pieces of a finite
  // image with a walked point on the pane, inf: the segments whose image is not finite, and loose: the places the
  // outline stops on the pane, a polyline's end or a vertex beside one of no finite image, whose own image is on it,
  // each its source point and its image's place on the pane in css px; drop: the pieces with a walked point on the pane
  // that GLR.drawLines' jump test does not draw, LINE_VS's: the midpoint's image off the chord's by more than
  // Lines.GPU_JUMP of its length and GPU_JUMP_PX device px at dpr 1 (this CPU copy reads the constants t_line_bend
  // holds equal to LINE_VS's, Lines.cutJump); atMDrawn: atMOn over the pieces drawn, those not dropped; dropCont: the
  // dropped pieces a bisection finds continuous, both halves' chords under Lines.CUT_HALF of its own)
  const outlineCheck = ({ F, ps, pane, M }) => {
    const v = pane.view, k = v.s * pane.dpr, hw = pane.w / 2 / v.s, hh = pane.h / 2 / v.s;
    const at = (p, i, f) => F(CX.C(p[i - 2] + (p[i] - p[i - 2]) * f, p[i - 1] + (p[i + 1] - p[i - 1]) * f));
    const inPane = (z) => Math.abs(z.re - v.cx) <= hw && Math.abs(z.im - v.cy) <= hh;
    // (the farthest a point of segment i's image is from the chord of its piece, the segment in m pieces, device px;
    // onWorst: the same over the pieces with a walked point on the pane)
    let onWorst = 0, drop = 0, drawnWorst = 0, dropCont = 0;
    const stray = (p, i, m, count) => {
      let worst = 0;
      onWorst = 0;
      drawnWorst = 0;
      for (let j = 0; j < m; j++) {
        const a = at(p, i, j / m), b = at(p, i, (j + 1) / m), dx = b.re - a.re, dy = b.im - a.im, d2 = dx * dx + dy * dy;
        if (!Number.isFinite(a.re + a.im + b.re + b.im)) return Infinity;
        let piece = 0, on = inPane(a) || inPane(b);
        for (let q = 1; q < 16; q++) {
          const z = at(p, i, (j + q / 16) / m), u = d2 > 0 ? Math.max(0, Math.min(1, ((z.re - a.re) * dx + (z.im - a.im) * dy) / d2)) : 0;
          piece = Math.max(piece, Math.hypot(z.re - a.re - u * dx, z.im - a.im - u * dy) * k);
          on = on || inPane(z);
        }
        worst = Math.max(worst, piece);
        if (on) onWorst = Math.max(onWorst, piece);
        const kind = on ? Region.Lines.cutJump(a, at(p, i, (j + 0.5) / m), b, k, pane.dpr) : 0;
        if (on && !kind) drawnWorst = Math.max(drawnWorst, piece);
        if (count && kind) drop++;
        if (count && kind === 1) dropCont++;
      }
      return worst;
    };
    let atM = 0, atMOn = 0, atMDrawn = 0, at8 = 0, onPane = false, segs = 0, inf = 0;
    const loose = [];
    for (const p of ps) {
      const w = (i) => (i >= 0 && i < p.length ? F(CX.C(p[i], p[i + 1])) : CX.C(NaN, NaN));
      for (let i = 0; i < p.length; i += 2) {
        const z = w(i);
        // (a closed polyline's two ends are one point, to rounding)
        const shut = Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) <= 1e-12 * (1 + Math.hypot(p[0], p[1]));
        const end = shut && (i === 0 || i === p.length - 2);
        if (CX.isFin(z) && inPane(z) && (!CX.isFin(w(i - 2)) || !CX.isFin(w(i + 2))) && !end) {
          loose.push({ z: [p[i], p[i + 1]], px: [Math.round((z.re - v.cx) * v.s + pane.w / 2), Math.round((v.cy - z.im) * v.s + pane.h / 2)] });
        }
      }
      for (let i = 2; i < p.length; i += 2) {
        segs++;
        if (M) {
          const w = stray(p, i, M, true);
          atM = Math.max(atM, w);
          if (w === Infinity) inf++;
          else {
            atMOn = Math.max(atMOn, onWorst);
            atMDrawn = Math.max(atMDrawn, drawnWorst);
          }
          at8 = Math.max(at8, stray(p, i, OUTLINE_M));
          continue;
        }
        for (let q = 0; q <= 16 && !onPane; q++) onPane = inPane(at(p, i, q / 16));
      }
    }
    return { M, atM: +atM.toFixed(3), atMOn: +atMOn.toFixed(3), atMDrawn: +atMDrawn.toFixed(3), at8: +at8.toFixed(3), onPane, segs, inf,
      loose, drop, dropCont };
  };
  window.__cmwRept = (o) => {
    if (o && o.tileStats) return GLR.reptTiles();
    if (o && o.lose) {
      const x = GLR.gl && GLR.gl.getExtension('WEBGL_lose_context');
      if (!x) return false;
      x.loseContext(); setTimeout(() => x.restoreContext(), 0);
      return true;
    }
    if (o && 'ci' in o) { setShapes(S.shapes.map((s, i) => (i === 0 ? Object.assign({}, s, { ci: o.ci }) : s))); requestRender('L', 'R'); return 1; }
    if (o && ('nodes' in o || 'poison' in o || 'tiles' in o || 'fast' in o || 'holdB' in o)) {
      if ('fast' in o) GLR.setReptFastNodes(o.fast);
      if ('holdB' in o) GLR.holdReptB(o.holdB);
      if ('nodes' in o) GLR.setReptNodes(o.nodes);
      if ('poison' in o) GLR.setReptPoison(o.poison);
      if ('tiles' in o) GLR.setReptTileSolves(o.tiles);
      svLandMaskC = null; requestRender('L', 'R');
    }
    if (o && o.outline) return { runs: reptOutlineRuns, verts: reptOutlineVerts };
    // o.bendBudget: the budget of the outlines' stretch-adaptive splits per curve (null: BEND_BUDGET); o.bendGuard:
    // their staged judge's parabola check on or off; the outlines are refined again under them
    if (o && ('bendBudget' in o || 'bendGuard' in o)) {
      if ('bendBudget' in o) bendBudget = o.bendBudget == null ? BEND_BUDGET : o.bendBudget;
      if ('bendGuard' in o) bendGuard = o.bendGuard !== false;
      scheduleLines(); requestRender('L');
      return { budget: bendBudget, guard: bendGuard };
    }
    // o.cutIm y: every shape's outline drawn without its source points of |Im z| over y and the pieces beside them, its
    // own polylines kept aside; the pieces left keep their dash phase on the left plane's map (their own arcs, arcOf's
    // over the whole outline). null puts the outline back (unless a refinement has replaced the cut one since). Returns
    // the points left out
    if (o && 'cutIm' in o) {
      const map0 = stageMap(leftStage());
      let cut = 0;
      for (const s of S.shapes) {
        const r = gpu.get(s.id), had = r && r.cutAway;
        if (had && r.lpolys !== had.cut) { GLR.destroy(had.lineRes); r.cutAway = null; continue; }
        if (o.cutIm == null) {
          if (!had) continue;
          GLR.destroy(r.lineRes);
          r.lineRes = had.lineRes; r.lpolys = had.lpolys; r.arcs = null; r.cutAway = null;
          continue;
        }
        if (!r || !r.lpolys) continue;
        const keep = had || { lpolys: r.lpolys, lineRes: r.lineRes }, ps = [], segs = [];
        let n = 0;
        for (const p of keep.lpolys) {
          let run = [];
          for (let i = 0; i + 1 < p.length; i += 2) {
            if (i > 0) n++;
            if (Math.abs(p[i + 1]) > o.cutIm) {
              cut++;
              if (run.length >= 4) ps.push(Float64Array.from(run));
              run = [];
              continue;
            }
            if (run.length) segs.push(n - 1);
            run.push(p[i], p[i + 1]);
          }
          if (run.length >= 4) ps.push(Float64Array.from(run));
        }
        const map = outlineShown(s, true) ? shapeMap(s, map0) : null, key = map && mapKeyOf(map);
        r.lpolys = keep.lpolys; r.arcs = null;
        const whole = map && r.open ? arcOf(r, cpuMap(map), key).data : null, arc = new Float32Array(2 * segs.length);
        if (whole) segs.forEach((j, k) => { arc[2 * k] = whole[2 * j]; arc[2 * k + 1] = whole[2 * j + 1]; });
        if (had) GLR.destroy(r.lineRes);
        r.lineRes = ps.length ? GLR.createLines(ps, r.lorigin) : null; r.lpolys = ps;
        r.arcs = whole ? new Map([[key, { key: `${r.lineKey}|${key}`, data: arc }]]) : null;
        r.cutAway = Object.assign(keep, { cut: ps });
      }
      requestRender('L', 'R');
      return cut;
    }
    // o.outlineM: outlineM's calls since the last read, each against a dense pass on the same CPU twin (every piece
    // walked at 16 points): the M it gave, the farthest the image strays from the pieces drawn at that M and at OUTLINE_M
    // (device px), and, for an outline it left out (M 0), whether a point of its image is on the pane. With
    // o.outlineM.pole {rho, p: [re, im], r, n, view: {cx, cy, s}, w, h}: the same for a Möbius rho / (z − p) with a weak
    // pole, on a circle of radius r about 0 in n segments that p lies off the middle of, on a pane w × h px at view
    const q = o && o.outlineM && o.outlineM.pole;
    if (q) {
      const P = CX.C(q.p[0], q.p[1]), F = (z) => CX.div(CX.C(q.rho, 0), CX.sub(z, P)), ps = [[]], at = Math.atan2(q.p[1], q.p[0]);
      for (let j = 0; j <= q.n; j++) ps[0].push(q.r * Math.cos(at + (2 * Math.PI * (j + 0.5)) / q.n), q.r * Math.sin(at + (2 * Math.PI * (j + 0.5)) / q.n));
      const pane = { view: q.view, w: q.w, h: q.h, dpr: 1 };
      return outlineCheck({ F, ps, pane, M: outlineMOf(F, ps, pane) });
    }
    if (o && o.outlineM) { const c = outlineCalls; outlineCalls = []; return c.map(outlineCheck); }
    // o.outlineRest: the same for the left plane's outlines as its rest frame draws them (renderLeft: the plane's map,
    // OUTLINE_M pieces), per shape drawn: {id, ...}
    if (o && o.outlineRest) {
      const map0 = stageMap(leftStage()), pane = { view: paneL.view, w: paneL.w, h: paneL.h, dpr: paneL.dpr }, out = [];
      for (const s of S.shapes) {
        const map = outlineShown(s) ? shapeMap(s, map0) : null, rec = map ? outlineRes(map, shapeGPU(s), paneL) : null;
        if (rec && rec.rec.lpolys) out.push(Object.assign({ id: s.id }, outlineCheck({ F: cpuMap(map), ps: rec.rec.lpolys, pane, M: OUTLINE_M })));
      }
      return out;
    }
    if (o && o.land) {
      if (!svLandMaskC) return { unresolved: null, marked: null };
      const cv = svLandMaskC.cv, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let marked = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 128 && d[i] < 128) marked++;
      return { unresolved: svLandMaskC.unres, marked };
    }
    if (!o || !o.ws) return null;
    const map0 = stageMap(leftStage()), pix = 1 / (paneL.view.s * paneL.dpr), out = [];
    for (const s of S.shapes) {
      const m = shapeMap(s, map0), p = m && pathOf(s, m, 'L');
      if (!p || p.path !== 'inverse' || !p.plan.ops.some((x) => x.kind === 'REPT')) continue;
      const r = { shape: s.id, nodesMax: 0, nodes: 0, pruned: 0, covered: 0, empty: 0, unresolved: 0, first: [] };
      for (const [re, im] of o.ws) {
        const E = Inverse.enumerate(p.plan, p.prep, C(re, im), pix, { leaves: true });
        const e = E.rept;
        const f = E.leaves.find((l) => l.cv >= 1);
        r.first.push(f ? [f.z.re, f.z.im] : null);
        r.nodesMax = Math.max(r.nodesMax, e.nodes); r.nodes += e.nodes; r.pruned += e.pruned;
        if (e.verdict > 0) r.covered++; else if (e.verdict === 0) r.empty++; else r.unresolved++;
      }
      out.push(r);
    }
    return out;
  };
  // sound (notes/sound): the app side of the engine, for test/sound_cmd.js
  window.__cmwSound = (o) => { if (o && o.zp) { zpSet(o.zp[0], o.zp[1], o.zp[2], C(o.zp[3], o.zp[4])); return 1; } if (o && o.hAt) { const F = sndFAt(o.hAt[0]), w = F(C(o.hAt[1], o.hAt[2])); return [w.re, w.im]; } if (o && o.pick) { const r = paneL.ocanvas.getBoundingClientRect(), z = lLand() ? pickLand(o.pick[0] - r.left, o.pick[1] - r.top) : null; return z ? [z.re, z.im] : null; } if (o && o.perEval) snd.perEval = o.perEval; if (o && o.pathT) { const [T0, T1] = o.pathT; morph.T = T1; snd.T = T1; requestRender('R'); soundFunctionChanged({ at: (u) => sndFAt(T0 + u * (T1 - T0)) }); return 1; } if (o && o.listen) sndListen(o.listen, o.closed !== false); if (o && o.loop) sndLoopDone(o.loop); if (o && o.lastLoop) snd.lastLoop = { pts: o.lastLoop, closed: true }; return { hear: SND && SND.hear ? SND.hear.state() : null, glide: SND ? !!SND.state().glide : false, rope: snd.rope ? [snd.rope.x, snd.rope.y, snd.rope.src] : null, ptype: snd.ptype, listenFn: snd.play && snd.play.fn ? { counts: snd.play.h.counts || null, dur: snd.play.dur, mode: snd.play.h.mode || '' } : null, sing: SND ? SND.singState() : null, cv: { on: snd.cv.on, W: snd.cv.W, T: snd.cv.T }, sang: snd.sang, listenHarp: snd.play && snd.play.h.harp ? { up: snd.play.h.harp.up, down: snd.play.h.harp.down, notes: snd.play.h.harp.notes, dur: snd.play.dur, piece: !!snd.play.piece } : null, phi: snd.phi, near: snd.near, gestT: snd.gestT, loop: snd.loop ? { phi: snd.loop.phi, k: snd.loop.k } : null, lastLoop: !!snd.lastLoop, play: !!snd.play, auto: snd.auto, morphArm: snd.morphArm, kz: snd.kz, kbd: snd.kbd, kloop: snd.kloop ? snd.kloop.length : 0, perEval: snd.perEval, tracker: snd.tracker, live: ($('sndLive') || {}).textContent || '', run: snd.run ? { phi: snd.run.phi, k: snd.run.k, jumps: snd.run.jumps } : null, rest: snd.rest ? { z: [snd.rest.z.re, snd.rest.z.im], src: snd.rest.src } : null, T: snd.T, fcN: snd.fcN, fcGen: snd.fcGen,  g: snd.g ? [snd.g.re, snd.g.im] : null }; };
  // constructions (CORE): the graph's order, the forms, the last recompute, the events; o.call runs a cm call,
  // o.state(...) replaces S's shapes / targets / steps through the load path (sanitizeState), o.anchor sets the GPU anchor
  window.__cmwC = (o) => {
    if (o && o.call) { const a = cmApi(); const r = a[o.call](...(o.args || [])); return r === undefined ? null : JSON.parse(JSON.stringify(r, noRuntime)); }
    if (o && o.anchor) { GLR.setFormAnchor(o.anchor); requestRender('L', 'R'); return 1; }
    const g = Constr.graph(S), all = S.shapes.concat(S.targets);
    const cms = /** @type {any} */ (cmSync), last = cms.last ? { ids: cms.last.ids, kindChanged: cms.last.kindChanged, undefChanged: cms.last.undefChanged } : null;
    return { order: g.order, cyclic: g.cyclic, last, forms: Object.fromEntries(all.filter((s) => s._g).map((s) => [s.id, s._g])), atInf: all.filter((s) => s._atInf).map((s) => s.id), events: Construct.events.map((e) => e.type), freed: /** @type {any} */ (cmLoad).freed || 0, steps: S.steps.map((st) => ({ uid: st.uid, zpIds: st.zpIds || null })), stats: Constr.lastRecompute };
  };
  // constructions (INTERFACE): the ring, the draft, the session's Curve | Region; o.fill sets it
  window.__cmwCI = (o) => { if (o && o.gs) { const [side, P] = o.gs, gc = globeCam(side), q = gc && gScreen(gc, P), r = paneL.ocanvas.getBoundingClientRect(); return q ? [r.left + q[0], r.top + q[1]] : null; } if (o && o.fill) Construct.fill = o.fill; if (o && o.snap) { const [side, x, y, opt] = o.snap; const t = Construct.snapAt(side, x, y, opt || {}); return t ? { cls: t.cls, z: t.z, ref: t.ref } : null; } if (o && o.names) return S.shapes.concat(S.targets).map((s) => ({ id: s.id, kind: s.kind, name: Construct.shapeLabel(s), def: Construct.defText(s), why: s.cundef ? Construct.reasonText(s.cundef) : null })); if (o && o.shapes) return { hi, n: hist.length, tool, selected, zeros: S.steps[0] ? S.steps[0].params.zeros : null, list: S.shapes.concat(S.targets).map((s) => Object.assign(JSON.parse(JSON.stringify(s, noRuntime)), { inf: !!s._atInf, A: s._g ? s._g.A : null })) }; return Construct.debug(); };
  // X's figure caption as text, or with 'listGen' its shapes' list in the genitive, the one a plane past the colour plane's
  // caption names ("the images of …")
  window.__cmwCapText = (part) => pcTidy(part === 'listGen' ? figCapParts().shapeListGen : part === 'listLetters' ? figCapParts({ letters: true }).shapeList : figureCaption()).map((x) => (x.t != null ? x.t : x.m != null ? `$${x.m}$` : x.b || '')).join('');
  // (#846) the steps view's carried landscape in the last frame: {u, s (plane a), mu, box}, or null for a surface at
  // rest; box: the last frame's block, carried or not
  // the last Landscape frame's height-axis labels, as their screen y (CSS px)
  window.__cmwLandTicks = () => (render3D.ticks || []).slice();
  // the last Landscape frame's axis names (the plane's Re and Im, the height's), as boxes [x, y, w, h] in CSS px of the pane's canvas
  window.__cmwLandNames = () => (render3D.names || []).map((r) => r.slice());
  // (the name the height ruler gives the height on the last frame, the F of |F|)
  window.__cmwLandHeight = () => render3D.hName || null;
  // the left key's kind and the caption it draws now (the key is drawn here, so a read never waits for a frame): the
  // caption's ink box in the key's px (capBox) and how much it is narrowed (capK, 1 for not at all; both null when the
  // caption is not drawn), the ring's −i label's box (labelBox, null with no ring or none drawn), and the carried key's
  // line: its lines, its room and its widest word in the font the key draws it in. Under the tall bar: the height the key
  // is drawn compact to (fitH, 0 for the full key), the carried key's compact lines, whether the caption is drawn
  // (capDrawn), the ring (geo), where its "1" ends (oneEnd), the strip's ink boxes (stripInk) and how much its word is
  // narrowed (wordK)
  const legendWidest = (side) => { const st = legendState[side], c = document.createElement('canvas').getContext('2d'); c.font = st.ui; return st.words ? Math.max(...st.words.map((w) => c.measureText(w).width)) : 0; };
  // the key's state; { asShown: true } reads it as the frames last drew it (caption, said, boxes) and forces no repaint; its kind is legendKind() as computed now
  window.__cmwLegend = (o) => { if (!(o && o.asShown)) drawLegend(); const st = legendState.L; return { kind: legendKind(), said: (st.say || []).join('; '), caption: st.caption || null, ring: st.ring, lines: st.lines || 0, room: st.room, widest: legendWidest('L'), capBox: st.capBox || null, capK: st.capK ?? null, labelBox: st.labelBox || null, fitH: st.fitH || 0, compactLines: st.fitH ? st.compactLines || null : null, capDrawn: !!st.capDrawn, geo: st.geo || null, oneEnd: st.oneEnd, stripInk: st.stripInk || null, wordK: st.wordK }; };
  // The camera of the steps view's Landscape (the source plane's view) and its mirror V.left: __cmwLandViews() answers { src, left } ({ cx, cy, s } each, a copy).
  // { zoom: f } runs the app's own zoom of the left plane (zoomPane, the wheel's), about its centre, so the steps view must be showing the plane (not the
  // Landscape); { leftScale } multiplies the mirror's s first (the control: the glide's box does not follow the mirror's history)
  window.__cmwLandViews = (o) => {
    if (o && o.leftScale) V.left.s *= o.leftScale;
    if (o && o.zoom) zoomPane(paneL, 'L', paneL.w / 2, paneL.h / 2, o.zoom);
    return { src: Object.assign({}, S.srcView), left: Object.assign({}, V.left) };
  };
  // the carried grid at k times the cells a side (render3D's cells, 256 at rest by default; 1: as the page draws it), and with all true, a patch
  // about every pole the search found (up to GLR.CARRY_POLES), or 'none', the nearest SV_LAND_KEPT alone, instead of those the mesh tears at; a frame of both panes asked for
  window.__cmwLandCells = (k, all = false) => { window.__cmwLandCellsX = k; window.__cmwLandAll = all; svLandPoleMemo.key = ''; requestRender('L', 'R'); };
  window.__cmwLandCarry = (box) => (box ? render3D.box || null : render3D.carried || null);
  // the seams svPatchSeam has measured (svLandPoleMemo.runs: a seam is measured again only for a new map or box, or a pole or
  // branch point that moved); with redraw, a frame of both panes is asked for first
  window.__cmwLandSeams = (redraw) => { if (redraw) requestRender('L', 'R'); return { runs: svLandPoleMemo.runs }; };
  // the last Landscape carry's pole search run again, once as svLandPatches runs it at rest (found) and once over the carried box alone (before:
  // svPolesIn, the poles of the search before svPolesAll), { src, cells, before: { poles: [[re, im]], ms }, found: { poles, ms, whole, next } }; null
  // with no carry. As a glide's frame runs it: ms, most (the extra search's time and starts, at most) and from (the start it takes up from, the
  // last call's next) given, and prev (the last frame's poles, [[re, im]]) followed first; whole says it was not cut short
  window.__cmwLandPoles = (ms, most, from, prev) => {
    const c = render3D.carried, F = c && c.map ? cpuMap(c.map) : null;
    if (!F || !c.src) return null;
    const run = (search, E = { n: 0, at: 0 }) => { const t0 = performance.now(), poles = svDrain(search(E)).map((p) => [p.re, p.im]); return { poles, ms: performance.now() - t0, whole: E.whole !== false, next: E.next || 0, starts: E.starts || 0 }; };
    return { src: Object.assign({}, c.src), cells: c.cells, all: (LAND_POLE_GRID - 1) ** 2, before: run((E) => svPolesIn(F, c.src, LAND_POLE_GRID, c.src, E, true)), found: run((E) => svLandPoles(F, c.src, c.cells, E, ms == null ? Infinity : ms, most == null ? Infinity : most, (prev || []).map((p) => C(p[0], p[1])), from || 0)) };
  };
  // svLandNearest on given poles, [[re, im, last]] (last: the last frame had a patch about it), the box centre c and the grown box: the poles it
  // takes, [[re, im]], of a map with a pole at each of them (z -> 1 / z has just the one: only the poles' own distances matter here)
  window.__cmwLandNearest = (poles, c, box) => svLandNearest((z) => z, poles.map(([re, im, last]) => Object.assign(C(re, im), { last })), c, { n: 0, at: 0 }, box).map((p) => [p.re, p.im]);
  // the pole search as svLandPatches keeps it: r1 (a patch's reach, in cells of the carry's mesh, LAND_PATCH_R1), whole (the search ran
  // to its end), pending (idle slices are searching on), took (the ms the last search took in a frame, after svPolesIn's), first (the
  // starts it made), searches (the searches made: a frame at a key already searched makes none), pool (the poles found so far,
  // [[re, im]])
  const landState = () => ({ r1: LAND_PATCH_R1, whole: svLandPoleMemo.whole, pending: !!svLandPoleMemo.job, took: svLandPoleMemo.took, first: svLandPoleMemo.first, searches: svLandPoleMemo.searches, pool: svLandPoleMemo.pool.map((p) => [p.re, p.im]) });
  window.__cmwLandPoleState = landState;
  // A landing frame's search of the last carry's map over its box moved by dx (capped at most starts, or at SV.landPoleMs with no most), the idle slices run
  // to their end (drained), then a search for another key (the box moved by 2 dx: capped as the first, with its slices pending) and a whole
  // one for a third (3 dx), then the slices again, all in one task (the idle job cannot run between): the state after each, { landing,
  // drained, capped, newer, end } (asks: the frames the slices asked for). A slice's search of an earlier key must not end into a later one's
  window.__cmwLandDrop = (most, dx) => {
    const c = render3D.carried;
    if (!c || !c.map || !c.src) return null;
    const keep = [SV.landPoleMs, SV.landPoleStarts], search = (d, ms, n) => {
      SV.landPoleMs = ms; SV.landPoleStarts = n;
      try { svLandPatches(c.map, Object.assign({}, c.src, { x0: c.src.x0 + d, x1: c.src.x1 + d }), c.cells); } finally { [SV.landPoleMs, SV.landPoleStarts] = keep; }
      return landState();
    }, drain = () => { const asks = renderAsks; while (svLandSliceAhead(1e9)); return Object.assign(landState(), { asks: renderAsks - asks }); };
    const ms = most ? Infinity : SV_LAND_POLE_MS, landing = search(dx, ms, most), drained = drain(), capped = search(2 * dx, ms, most), newer = search(3 * dx, Infinity, 0);
    return { landing, drained, capped, newer, end: drain() };
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // the gap column of a far ring with its copies' strip (ring.dup, svDupTheta) of n x n vertices: the cells between it and
  // the next span the strip and are left out (LAND_CARRY_VS); -1 for a ring without one
  const landGapCol = (ring, n) => (ring && ring.dup ? GLR.dupGap(n) : -1);
  // whether the plane point (x, y) lies in the disc of one of the carry c's pole patches ([x, y, r0, r1], out to r1), which
  // that patch covers
  const inPoleDisc = (c, x, y) => (c.polar || []).slice(0, c.patches || 0).some(([qx, qy, , q1]) => Math.hypot(x - qx, y - qy) < q1);
  // the seamed pole patches' discs of the carry c, [x, y, r] each, whose box triangles that patch draws (LAND_CARRY_VS's uDisc)
  const landSeamDiscs = (c) => (c.polar || []).filter((p) => p.seam).slice(0, GLR.CARRY_DISCS).map((p) => [p[0], p[1], GLR.CARRY_DISC_IN * p[3]]);
  // the place step of an n x n grid with images P (x at 2v, y at 2v + 1; NaN where not finite) along the edge from (i, j) to
  // (i + di, j + dj), as LAND_CARRY_NRM_VS's stepOf: -1 when either end is off the grid or not finite
  const landStep = (n, P) => {
    const fin = (i, j) => i >= 0 && j >= 0 && i < n && j < n && Number.isFinite(P[2 * (j * n + i)]);
    return (i, j, di, dj) => (fin(i, j) && fin(i + di, j + dj) ? Math.hypot(P[2 * ((j + dj) * n + i + di)] - P[2 * (j * n + i)], P[2 * ((j + dj) * n + i + di) + 1] - P[2 * (j * n + i) + 1]) : -1);
  };
  // the neighbours' step the jump rule of a carried grid compares the edge from (i, j) to (i + di, j + dj) with
  // (LAND_CARRY_NRM_VS's jumpOf), over the steps step: the larger of the edges before and after it along the same line, of
  // those on its own side of the copies' gap after column gap (-1: none), or of those across it when it has none there
  const landNeighbourStep = (step, gap) => (i, j, di, dj) => {
    const across = (a, b) => gap >= 0 && (a > gap) !== (b > gap), sp = step(i - di, j - dj, di, dj), sq = step(i + di, j + dj, di, dj);
    const gp = across(i - di, i), gq = across(i + di, i + 2 * di), own = Math.max(gp ? -1 : sp, gq ? -1 : sq);
    return own >= 0 ? own : Math.max(gp ? sp : -1, gq ? sq : -1);
  };
  // cut 2's jump rule (LAND_CARRY_NRM_VS's jumpOf) over the steps step(i, j, di, dj) (-1: none): the edge from (i, j) to
  // (i + di, j + dj) crosses a jump when its step is over w and over J times its neighbours' (landNeighbourStep, with the
  // copies' gap after column gap, -1: none; -1: no jump)
  const landJumpOf = (step, J, w, gap = -1) => {
    const mOf = landNeighbourStep(step, gap);
    return (i, j, di, dj) => { const s = step(i, j, di, dj), m = mOf(i, j, di, dj); return m >= 0 && s > w && s > J * m; };
  };
  // The jump bits of an n x n carried grid's vertices with images P (x at 2v, y at 2v + 1; NaN where not finite), as
  // LAND_CARRY_NRM_VS sets them (landJumpOf, with the copies' gap after column gap, -1: none): bit 1 for the edge
  // v -> v + (1, 0), 2 for v -> v + (0, 1), 4 for v -> v + (1, 1); all 0 with J 0
  const landJumpBits = (n, P, J, w, gap = -1) => {
    const B = new Uint8Array(n * n);
    if (!(J > 0)) return B;
    const jump = landJumpOf(landStep(n, P), J, w, gap);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) B[j * n + i] = (jump(i, j, 1, 0) ? 1 : 0) | (jump(i, j, 0, 1) ? 2 : 0) | (jump(i, j, 1, 1) ? 4 : 0);
    return B;
  };
  // the jump bits landJumpBits gives the n x n grid with images P ([x, y] per vertex, row by row; null where not finite), J,
  // w and the copies' gap after column gap (-1: none), as an array: the rule on a grid built for a test
  window.__cmwLandJumpBits = (n, P, J, w, gap = -1) => Array.from(landJumpBits(n, Float64Array.from(P.flatMap((q) => q || [NaN, NaN])), J, w, gap));
  // The triangles the last carried frame's draw keeps (LAND_CARRY_VS), on the CPU, grid by grid: the box ('box', cells x
  // cells vertices over src, less the triangles whose corners all lie in one seamed patch's disc, which that patch draws),
  // then as patches says (true: all; 'poles': no far ring; false: none) the pole patches ('pole' k) and the far rings
  // ('far' k, less the cells of the gap column of the ring's copies' strip, landGapCol), each n x n vertices
  // at svPatchZ, then the patches more ('more' k, [x, y, r0, r1], the same parametrisation, on the CPU only). A triangle is
  // kept when its corners' images under the carry's map F are finite and its edges are at most c.lim long; with step (the
  // heights' step limit, LAND_CARRY_VS's uStep: 0.3 H for Re F and Im F) and hgt (a plane point's drawn height), also when
  // its corners' heights are finite and span at most step; and, under the frame's jump rule (c.jump {J, w}), when none of
  // its edges crosses a jump (landJumpBits). visit(g, a, d, e) for each, with its corners' vertices a, d, e
  // (vertex v at grid place (v % n, floor(v / n))) and g {name, n, place, Z, P, Hv}: place (i, j) -> [x, y], fractional
  // places too; Z and P, the vertices' points and images (x at 2v, y at 2v + 1); Hv, their heights with hgt, or null.
  // A sheet's copy of a glide, as LAND_CARRY_VS draws it: discs false, its box's cells inside the seamed patches' discs
  // kept; share, its patches' points a side as a share of the principal surface's; boxJump false, its box drawn with
  // no jump rule (a seam's band); a ring's cols [first, last], the cells of those columns alone (uCol0 and uCol1).
  // stepped(g, a, d, e), if given, for each triangle left out by the step alone, after its grid's kept triangles
  const landKeptTris = (c, F, visit, { patches = /** @type {boolean | string} */ (true), more = [], step = Infinity, hgt = null, stepped = null, discs: withDiscs = true, share = 1, boxJump = true } = {}) => {
    const lim2 = c.lim * c.lim;
    const grid = (name, n, place, discs = [], ring = null, J = c.jump ? c.jump.J : 0) => {
      const P = new Float64Array(2 * n * n), Z = new Float64Array(2 * n * n), Hv = hgt ? new Float64Array(n * n) : null;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const z = place(i, j), zc = C(z[0], z[1]), w = F(zc), v = j * n + i;
        Z[2 * v] = z[0]; Z[2 * v + 1] = z[1];
        if (CX.isFin(w)) { P[2 * v] = w.re; P[2 * v + 1] = w.im; } else P[2 * v] = P[2 * v + 1] = NaN;
        if (Hv) Hv[v] = hgt(zc);
      }
      const gap = landGapCol(ring, n), cols = ring && ring.cols, g = { name, n, place, Z, P, Hv, gap }, B = landJumpBits(n, P, J, c.jump ? c.jump.w : Infinity, gap), out = [];
      const keep = (a, d, e, jumps) => {
        if (jumps) return;
        const o = [2 * a, 2 * d, 2 * e];
        if (discs.some(([x, y, r]) => o.every((k) => Math.hypot(Z[k] - x, Z[k + 1] - y) < r))) return;
        if (!o.every((k) => Number.isFinite(P[k]))) return;
        for (let m = 0; m < 3; m++) { const k = o[m], q = o[(m + 1) % 3]; if ((P[k] - P[q]) ** 2 + (P[k + 1] - P[q + 1]) ** 2 > lim2) return; }
        if (Hv && step < Infinity) {
          const hs = [Hv[a], Hv[d], Hv[e]];
          if (!hs.every(Number.isFinite)) return;
          if (Math.max(...hs) - Math.min(...hs) > step) { if (stepped) out.push([a, d, e]); return; }
        }
        visit(g, a, d, e);
      };
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
        if (i === gap || (cols && (cols[0] <= cols[1] ? i < cols[0] || i > cols[1] : i < cols[0] && i > cols[1]))) continue;
        const v = j * n + i;
        keep(v, v + 1, v + n + 1, (B[v] & 5) | (B[v + 1] & 2));
        keep(v, v + n + 1, v + n, (B[v] & 6) | (B[v + n] & 1));
      }
      for (const t of out) stepped(g, ...t);
    };
    const s = c.src, n = c.cells, discs = withDiscs ? landSeamDiscs(c) : [];
    grid('box', n, (i, j) => [s.x0 + (i / (n - 1)) * (s.x1 - s.x0), s.y0 + (j / (n - 1)) * (s.y1 - s.y0)], discs, null, boxJump && c.jump ? c.jump.J : 0);
    const ring = (name) => (p, k) => { const m = Math.round((p[4] || c.patchN || 96) * share); grid(name + k, m, (i, j) => svPatchZ(p, i, j, m), [], p.dup || p.cols ? p : null); };
    if (patches) (c.polar || []).slice(0, c.patches || 0).forEach(ring('pole'));
    if (patches && patches !== 'poles') (c.far || []).forEach(ring('far'));
    more.forEach(ring('more'));
  };
  // the last frame's carried landscape over its block, on the CPU: an nx x ny grid of points over the block, each covered
  // when it lies in the image of a triangle the draw keeps (landKeptTris, as patches and more say; the heights' step limit,
  // LAND_CARRY_VS's uStep, is left out: it drops cells only in Re F and Im F). where (x, y) -> boolean: the points counted
  // (all by default). copies: the other sheets' copies of a glide (carried.sheetCopies) count too, each with the map on
  // its own sheet combo: a sheet's box grid, none of it left to the discs, and, as the last frame drew them
  // (carried.copyPatches, at carried.copyPatch of the points a side), its own patches; a seam's grid over its box (its
  // band about the cut) and its far patches' columns about the cut, as the frame drew them (carried.seamFar). {n, bare:
  // the points no kept triangle covers, at: the first of them}, or null with no carry
  window.__cmwLandCover = (nx = 480, ny = 400, patches = /** @type {boolean | string} */ (true), more = [], where = null, copies = false) => {
    const c = render3D.carried;
    if (!c || !c.map || c.sheets) return null;
    const b = c.box, cov = new Uint8Array(nx * ny);
    const kx = (nx - 1) / (b.x1 - b.x0), ky = (ny - 1) / (b.y1 - b.y0);
    const fill = ({ P }, a, d, e) => {
      const ax = P[2 * a], ay = P[2 * a + 1], bx = P[2 * d], by = P[2 * d + 1], cx = P[2 * e], cy = P[2 * e + 1];
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - b.x0) * kx)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - b.x0) * kx));
      const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - b.y0) * ky)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - b.y0) * ky));
      const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (i0 > i1 || j0 > j1 || D === 0) return;
      const eps = -1e-9 * Math.abs(D);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = b.x0 + i / kx, y = b.y0 + j / ky;
        const u = ((bx - x) * (cy - y) - (cx - x) * (by - y)) * Math.sign(D), v = ((cx - x) * (ay - y) - (ax - x) * (cy - y)) * Math.sign(D), w = ((ax - x) * (by - y) - (bx - x) * (ay - y)) * Math.sign(D);
        if (u >= eps && v >= eps && w >= eps) cov[j * nx + i] = 1;
      }
    };
    landKeptTris(c, cpuMap(c.map), fill, { patches, more });
    if (copies) for (const [k, cp] of (c.sheetCopies || []).entries()) cp.draw(() => {
      const F = cpuMap(c.map);
      if (!cp.seam) landKeptTris(Object.assign({}, c, { patches: c.copyPatches }), F, fill, { patches, discs: false, share: c.copyPatch || 1 });
      else if (c.seamFar && c.seamFar[k]) {
        const sf = c.seamFar[k], far = sf.far.map((q) => Object.assign([...q.polar.slice(0, 4), q.N], { cols: q.cols, dup: q.polar.dup || null, walls: q.walls || null }));
        landKeptTris(Object.assign({}, c, { src: sf.box, cells: sf.n, patches: 0, far }), F, fill, { patches, boxJump: sf.jump });
      }
    });
    let bare = 0, counted = 0;
    const at = [];
    for (let k = 0; k < nx * ny; k++) {
      const x = b.x0 + (k % nx) / kx, y = b.y0 + Math.floor(k / nx) / ky;
      if (where && !where(x, y)) continue;
      counted++;
      if (!cov[k]) { bare++; if (at.length < 8) at.push([+x.toFixed(3), +y.toFixed(3)]); }
    }
    return { n: counted, bare, at };
  };
  // the height error of the last carried Landscape frame's far patches, on the CPU: each cell of a far patch outside the pole patches'
  // discs ([x, y, r0, r1]; with skipPatches false, whole) whose centre's image lies in the block, its four corners' heights L = ln(1 + |h(z)|) (h: the carry's height map, plane s into the colour plane) averaged, the
  // chord's height at the cell, against L at its centre; {cells, bad: the cells whose chord is off by more than tol, worst, at:
  // the worst cell's centre and corners' mean and exact L, copies and copiesBad: the cells the outer ring leaves out to the box
  // and the inner ring, its gap column's, which span the strip of its copies (landGapCol), and those of them off by more
  // than tol, not in cells or bad}, per patch of c.far (of 'polar': per pole patch, each at its own resolution, none left
  // out), each at its grid's points (svPatchZ), or null with no carry. (It reads only the height, at a cell's centre: not
  // where the cell stands in the block, nor its error on the screen, which __cmwLandChordPx reads)
  window.__cmwLandFarErr = (tol = 0.25, skipPatches = true, of = 'far') => {
    const c = render3D.carried;
    if (!c || !c.map || c.sheets || !c.far) return null;
    const F = cpuMap(c.map), h = cpuMap(c.hmap), b = c.box, L = (z) => { const v = h(z); return CX.isFin(v) ? Math.log(1 + CX.abs(v)) : NaN; };
    return (of === 'polar' ? (c.polar || []).slice(0, c.patches || 0).map((q) => [...q, c.patchN]) : c.far).map((ring) => {
      const m = (ring[4] || c.patchN || 96) - 1, at = (i, j) => { const z = svPatchZ(ring, i, j, m + 1); return C(z[0], z[1]); };
      const gap = of === 'polar' ? -1 : landGapCol(ring, m + 1);
      const out = { cells: 0, bad: 0, worst: 0, at: null, copies: 0, copiesBad: 0 }, V = new Float64Array((m + 1) * (m + 1));
      for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) V[j * (m + 1) + i] = L(at(i, j));
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
        const zc = at(i + 0.5, j + 0.5), w = F(zc);
        if (of === 'far' && skipPatches && inPoleDisc(c, zc.re, zc.im)) continue;
        if (!CX.isFin(w) || w.re < b.x0 || w.re > b.x1 || w.im < b.y0 || w.im > b.y1) continue;
        const a0 = V[j * (m + 1) + i], a1 = V[j * (m + 1) + i + 1], a2 = V[(j + 1) * (m + 1) + i], a3 = V[(j + 1) * (m + 1) + i + 1], Lc = L(zc);
        if (!Number.isFinite(a0 + a1 + a2 + a3 + Lc)) continue;
        const mean = (a0 + a1 + a2 + a3) / 4, e = Math.abs(mean - Lc);
        if (i === gap) { out.copies++; if (e > tol) out.copiesBad++; continue; }
        out.cells++;
        if (e > tol) out.bad++;
        if (e > out.worst) { out.worst = e; out.at = [+zc.re.toFixed(3), +zc.im.toFixed(3), +mean.toFixed(3), +Lc.toFixed(3)]; }
      }
      out.worst = +out.worst.toFixed(3);
      return out;
    });
  };
  // the last Landscape frame's Inside-regions mask at the point (x, y) of its plane: 0 to 1 (1: in the carried
  // region set), null outside its box or with no mask
  window.__cmwLandMask = (x, y) => landMaskAlpha(render3D.mask, x, y);
  // a Landscape frame's pane position (CSS px) of the place (x, y) of its box at height h: pk {box, info, w, h}
  const landWorldPx = (pk, x, y, h) => project(pk, pk.info.MVP, landWorld(pk, x, y, h));
  // a Landscape frame's world point of the place (x, y) of its box at height h: x and y over the box at its aspect
  function landWorld(pk, x, y, h) {
    const b = pk.box, [ax, ay] = pk.info.aspect;
    return [(2 * (x - b.x0) / (b.x1 - b.x0) - 1) * ax, (2 * (y - b.y0) / (b.y1 - b.y0) - 1) * ay, h];
  }
  // the last Landscape frame's pane position (CSS px) of the surface point over (x, y) of its plane, null with no pick data
  // or no surface there
  window.__cmwLandSurfacePx = (x, y) => {
    const pk = render3D.pick;
    if (!pk || !pk.info) return null;
    const w = pk.F(C(x, y));
    return w ? landWorldPx(pk, x, y, pk.info.heightOf(landValue(w))) : null;
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // The chord error of the last carried Landscape frame on the screen, on the CPU, per grid the draw keeps triangles of
  // (landKeptTris, with the draw's height step, c.step): each kept triangle whose centroid's image lies in the block is sampled
  // at its centroid and its three edges' midpoints, at the same fractional grid place (i, j); there the chord (its
  // corners' images and drawn heights, interpolated) and the exact surface point (F(z) at the height of h(z), z the
  // grid's point at that place) are each projected onto the pane (landWorldPx, the frame's floor camera). A triangle's
  // error is the largest distance between the two, in css px; placement and height, its parts: the exact point against
  // the chord's place at the exact height, and against the exact place at the chord's height. o {tol: px (3), where:
  // (x, y) -> boolean on the centroid's point of plane s, the triangles counted (all by default); refined: a cell the frame
  // drew refined (c.rf, carryRefine's levels as drawn) is read by its sub-triangles, 2^Lx x 2^Ly sub-cells of two, each
  // corner the exact point at its grid place (the draw's snapV moves a side's vertices onto the coarser of its two cells'
  // grids, which only drops points: not modelled), left out as the draw leaves one out (a corner not finite, an edge over
  // c.lim, heights over the step), and its error the largest of theirs (true by default; tris counts the base
  // triangles either way)}. Per grid name
  // ({box, pole k, far k}): {tris: the triangles counted, off: those over tol, worst: the largest error (px), at: its
  // centroid's image and point [w.re, w.im, z.re, z.im], atL: its cell's levels as drawn (Lx + 8 Ly, 0 unrefined), offL:
  // the off triangles by their cell's levels {base: unrefined, ref: refined below the cap, cap: at it, 4 both ways}, place
  // and height: the off triangles whose placement or height
  // part is over tol, inDisc: a far ring's kept triangles whose centroid lies in a pole patch's disc, which that patch
  // covers (not counted); geo: the cells off by more than tol on the screen from the exact surface, in the frame's world
  // space at each point's depth (landGeo), both ways: each triangle the cell draws (its sub-triangles when refined) against
  // the exact surface over it, and a triangle the height step left out (stepped: their count), the exact surface over it
  // against the grid's drawn triangles; geoWorst, geoAt: its centroid's [w.re, w.im, z.re, z.im]; geoCut: the left-out
  // triangles a jump of the height explains (landCutCell), counted apart from geo, their reading being the slit's width},
  // or null with no carried frame. A drawn triangle's geo is read when the samples above are over tol apart in 3D (the
  // chord's point and the exact one, at the larger of their points' stretches), the nearest point of the surface being no
  // farther than the one of the same z; between the samples the chord is taken to follow the surface. A chord across a
  // wall narrower than its cell is parametrically far from the points of the same z, and geometrically close to the
  // surface it draws. A left-out triangle is measured against its own grid's drawn triangles only: where another grid
  // draws its surface (the inner ring's overlap with the box, a pole patch's disc), it reads high
  window.__cmwLandChordPx = ({ tol = 3, where = null, refined = true } = {}) => {
    const c = render3D.carried, f = render3D.floor;
    if (!c || !c.map || c.sheets || !f) return null;
    const F = cpuMap(c.map), h = cpuMap(c.hmap), info = f.info, b = c.box;
    const hgt = (z) => { const v = h(z); return CX.isFin(v) ? info.heightOf(landValue(v)) : NaN; };
    // (the draw's own height step for the frame, carryStep: none for ln |F| and |F|)
    const step = c.step != null && c.step < 1e30 ? c.step : Infinity;
    const px = (x, y, ht) => landWorldPx(f, x, y, ht), d = (p, q) => (p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0);
    const out = {};
    const SAMPLES = [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]];
    // (a chord's error at the samples: its corners {ij: grid place, x, y: their images, h: their heights}; [e, its
    // placement part, its height part, the first sample's image])
    const errOf = (place, cor) => {
      let e = 0, ep = 0, eh = 0, atW = null;
      for (const k of SAMPLES) {
        const z = place(...[0, 1].map((m) => k[0] * cor[0].ij[m] + k[1] * cor[1].ij[m] + k[2] * cor[2].ij[m])), zz = C(z[0], z[1]), w = F(zz), hx = hgt(zz);
        if (!CX.isFin(w) || !Number.isFinite(hx)) continue;
        const cx = k[0] * cor[0].x + k[1] * cor[1].x + k[2] * cor[2].x, cy = k[0] * cor[0].y + k[1] * cor[1].y + k[2] * cor[2].y;
        const ch = k[0] * cor[0].h + k[1] * cor[1].h + k[2] * cor[2].h, q = px(w.re, w.im, hx);
        e = Math.max(e, d(px(cx, cy, ch), q)); ep = Math.max(ep, d(px(cx, cy, hx), q)); eh = Math.max(eh, d(px(w.re, w.im, ch), q));
        if (!atW) atW = [w.re, w.im];
      }
      return [e, ep, eh, atW];
    };
    // (a corner at grid place ij: its exact image and height, null when either is not finite)
    const cornerAt = (place, ij) => {
      const z = place(ij[0], ij[1]), zz = C(z[0], z[1]), w = F(zz), hx = hgt(zz);
      return CX.isFin(w) && Number.isFinite(hx) ? { ij, x: w.re, y: w.im, h: hx } : null;
    };
    // (the levels of a grid's cell in the last frame, Lx + 8 Ly: 0 unrefined)
    const rfs = (refined && c.rf) || {};
    const levelOf = (name, n, i, j) => {
      const g = rfs[name];
      if (!g || g.M !== n - 1) return 0;
      return g.lv[j * 4 * ((g.M + 3) >> 2) + i] | 0;
    };
    const lim = c.lim;
    const geo = landGeo(f, F, hgt), kept = {};
    const row = (name) => out[name] || (out[name] = { tris: 0, off: 0, worst: 0, at: null, atL: 0, offL: { base: 0, ref: 0, cap: 0 }, place: 0, height: 0, inDisc: 0, geo: 0, geoWorst: 0, geoAt: null, stepped: 0, geoCut: 0 });
    // (the triangles a refined cell draws, levels L, its first corner at grid place (i0, j0): its sub-cells' two triangles each,
    // left out as the draw leaves one out: a corner not finite, an edge over lim, heights over the step)
    const subTris = (place, L, i0, j0) => {
      const nx = 1 << (L & 7), ny = 1 << (L >> 3), out2 = [];
      for (let bb = 0; bb < ny; bb++) for (let a = 0; a < nx; a++) {
        const g = (da, db) => [i0 + (a + da) / nx, j0 + (bb + db) / ny];
        for (const tri of [[g(0, 0), g(1, 0), g(1, 1)], [g(0, 0), g(1, 1), g(0, 1)]]) {
          const cor = tri.map((t) => cornerAt(place, t));
          if (!cor.every(Boolean)) continue;
          if ([0, 1, 2].some((m) => Math.hypot(cor[m].x - cor[(m + 1) % 3].x, cor[m].y - cor[(m + 1) % 3].y) > lim)) continue;
          const hh = cor.map((q) => q.h);
          if (Math.max(...hh) - Math.min(...hh) > step) continue;
          out2.push(cor);
        }
      }
      return out2;
    };
    // (a drawn triangle's geometric reading, its corners cor: the samples' 3D distance gates landGeo's chord; 0 within tol)
    const geoOf = (place, cor, C3) => {
      const zAt = (k) => place(...[0, 1].map((m) => k[0] * cor[0].ij[m] + k[1] * cor[1].ij[m] + k[2] * cor[2].ij[m]));
      let e3 = 0;
      for (const k of SAMPLES) {
        const z = zAt(k), zz = C(z[0], z[1]), w = F(zz), hx = hgt(zz);
        if (!CX.isFin(w) || !Number.isFinite(hx)) continue;
        const c3 = [0, 1, 2].map((m) => k[0] * C3[0][m] + k[1] * C3[1][m] + k[2] * C3[2][m]), q3 = geo.world(w.re, w.im, hx);
        e3 = Math.max(e3, Math.hypot(c3[0] - q3[0], c3[1] - q3[1], c3[2] - q3[2]) * Math.max(geo.scale(c3), geo.scale(q3)));
      }
      return e3 > tol ? geo.chord(zAt, C3) : 0;
    };
    const geoRow = (r, g, at) => { if (g > tol) r.geo++; if (g > r.geoWorst) { r.geoWorst = g; r.geoAt = at.map((v) => +v.toFixed(3)); } };
    // a triangle's place in plane s (k: barycentric -> its point) and its centroid's, or null where it is not counted
    const cell = ({ name, n, place }, vs, r) => {
      const ij = vs.map((v) => [v % n, Math.floor(v / n)]), zAt = (k) => place(...[0, 1].map((m) => k[0] * ij[0][m] + k[1] * ij[1][m] + k[2] * ij[2][m]));
      const zc = zAt(SAMPLES[0]);
      if (name.startsWith('far') && inPoleDisc(c, zc[0], zc[1])) { r.inDisc++; return null; }
      return where && !where(zc[0], zc[1]) ? null : { ij, zAt, zc };
    };
    const visit = (gr, ...vs) => {
      const { name, n, place, P, Hv } = gr, r = row(name);
      const hs = vs.map((v) => Hv[v]);
      if (!hs.every(Number.isFinite)) return;
      const ij = vs.map((v) => [v % n, Math.floor(v / n)]), L = levelOf(name, n, ij[0][0], ij[0][1]);
      // (the triangles the frame drew for it: itself, or a refined cell's sub-triangles, read once with its first triangle)
      const tris = !L ? [vs.map((v, m) => ({ ij: ij[m], x: P[2 * v], y: P[2 * v + 1], h: hs[m] }))] : vs[1] === vs[0] + 1 ? subTris(place, L, ij[0][0], ij[0][1]) : [];
      const worlds = tris.map((t) => t.map((q) => geo.world(q.x, q.y, q.h)));
      for (const C3 of worlds) (kept[name] || (kept[name] = [])).push(geo.box(C3));
      const wx = (P[2 * vs[0]] + P[2 * vs[1]] + P[2 * vs[2]]) / 3, wy = (P[2 * vs[0] + 1] + P[2 * vs[1] + 1] + P[2 * vs[2] + 1]) / 3;
      if (wx < b.x0 || wx > b.x1 || wy < b.y0 || wy > b.y1) return;
      const cl = cell(gr, vs, r);
      if (!cl) return;
      let e = 0, ep = 0, eh = 0, atW = null, g = -1;
      tris.forEach((t, m) => {
        const [e1, ep1, eh1, at1] = errOf(place, t);
        if (!atW || e1 > e) atW = at1;
        e = Math.max(e, e1);
        ep = Math.max(ep, ep1); eh = Math.max(eh, eh1);
        g = Math.max(g, geoOf(place, t, worlds[m]));
      });
      r.tris++;
      if (e > tol) { r.off++; r.offL[!L ? 'base' : L === 36 ? 'cap' : 'ref']++; if (ep > tol) r.place++; if (eh > tol) r.height++; }
      if (g > 0) geoRow(r, g, [...(atW || [wx, wy]), ...cl.zc]);
      if (e > r.worst) { r.worst = e; r.at = [...(atW || [wx, wy]), ...cl.zc].map((v) => +v.toFixed(3)); r.atL = L; }
    };
    // a triangle the height step left out: across a jump of the height (geoCut), or the exact surface over it against the
    // grid's drawn triangles
    const stepped = (gr, ...vs) => {
      const r = row(gr.name), cl = cell(gr, vs, r);
      if (!cl) return;
      const pts = geo.exact(cl.zAt).filter(Boolean);
      if (!pts.length) return;
      const w = F(C(cl.zc[0], cl.zc[1]));
      r.stepped++;
      if (landCutCell(gr, vs, hgt, step)) { r.geoCut++; return; }
      geoRow(r, geo.toKept(pts, kept[gr.name] || []), [...(CX.isFin(w) ? [w.re, w.im] : [NaN, NaN]), ...cl.zc]);
    };
    landKeptTris(c, F, visit, { step, hgt, stepped });
    for (const r of Object.values(out)) { r.worst = +r.worst.toFixed(1); r.geoWorst = +r.geoWorst.toFixed(1); }
    return out;
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // __cmwLandChordPx's geometric reading, in css px, for the frame f (its floor camera; F, the carry's map; hgt, a plane
  // point's height): the frame's world space is its x, y over the box f.box at its aspect, and the height, and a distance
  // counts at the projection's largest stretch of a unit step at the point (scale: css px per world unit, its depth, the
  // largest singular value of the projection's Jacobian there, from its columns at GEO_EPS steps). The exact
  // surface over a triangle's place in plane s (zAt: barycentric k -> its point) is sampled on a GEO_G-step barycentric
  // grid (exact: its world points, null where F or the height is not finite), as a mesh of the grid's small triangles.
  // chord(zAt, corners): two-sided, the drawn triangle (its corners' world points) against that surface: the chord's points
  // on the same grid each to the mesh, and each exact point to the drawn triangle. toKept(pts, kept): each exact point to
  // the nearest of the kept triangles (box: a triangle with its bounding box), searched within GEO_NEAR css px. The largest
  // of them
  const GEO_G = 12, GEO_EPS = 1e-3, GEO_NEAR = 30;
  function landGeo(f, F, hgt) {
    const world = (x, y, ht) => landWorld(f, x, y, ht);
    const scr = (p) => project(f, f.info.MVP, p);
    const scale = (p) => {
      const q = scr(p);
      if (!q) return 0;
      let a = 0, bc = 0, d = 0;
      for (let k = 0; k < 3; k++) {
        const pk = p.slice(); pk[k] += GEO_EPS;
        const s = scr(pk);
        if (!s) return 0;
        const x = (s[0] - q[0]) / GEO_EPS, y = (s[1] - q[1]) / GEO_EPS;
        a += x * x; bc += x * y; d += y * y;
      }
      return Math.sqrt((a + d) / 2 + Math.hypot((a - d) / 2, bc));
    };
    const at = (a, bb) => a * (GEO_G + 1) - (a * (a - 1)) / 2 + bb, K = [];
    for (let a = 0; a <= GEO_G; a++) for (let bb = 0; a + bb <= GEO_G; bb++) K.push([a / GEO_G, bb / GEO_G, 1 - (a + bb) / GEO_G]);
    const mesh = [];
    for (let a = 0; a < GEO_G; a++) for (let bb = 0; a + bb < GEO_G; bb++) {
      mesh.push([at(a, bb), at(a + 1, bb), at(a, bb + 1)]);
      if (a + bb + 1 < GEO_G) mesh.push([at(a + 1, bb), at(a + 1, bb + 1), at(a, bb + 1)]);
    }
    const exact = (zAt) => K.map((k) => {
      const z = zAt(k), zz = C(z[0], z[1]), w = F(zz), ht = hgt(zz);
      return CX.isFin(w) && Number.isFinite(ht) ? world(w.re, w.im, ht) : null;
    });
    const chord = (zAt, C3) => {
      const E = exact(zAt), tris = mesh.filter((t) => t.every((i) => E[i])).map((t) => t.map((i) => E[i]));
      let g = 0;
      for (const k of K) {
        const p = [0, 1, 2].map((m) => k[0] * C3[0][m] + k[1] * C3[1][m] + k[2] * C3[2][m]);
        let m = Infinity;
        for (const t of tris) m = Math.min(m, ptTriDist(p, t));
        if (m < Infinity) g = Math.max(g, m * scale(p));
      }
      for (const p of E) if (p) g = Math.max(g, ptTriDist(p, C3) * scale(p));
      return g;
    };
    const box = (t) => ({ t, min: [0, 1, 2].map((m) => Math.min(t[0][m], t[1][m], t[2][m])), max: [0, 1, 2].map((m) => Math.max(t[0][m], t[1][m], t[2][m])) });
    const toKept = (pts, kept) => {
      let g = 0;
      for (const p of pts) {
        const sc = scale(p), r = sc > 0 ? GEO_NEAR / sc : Infinity;
        let m = r;
        for (const { t, min, max } of kept) {
          if ([0, 1, 2].some((k) => p[k] < min[k] - m || p[k] > max[k] + m)) continue;
          m = Math.min(m, ptTriDist(p, t));
        }
        g = Math.max(g, Math.min(m * sc, GEO_NEAR));
      }
      return g;
    };
    return { world, scale, exact, chord, box, toKept };
  }
  // whether the height jumps on the grid g's edge between vertices a and e: bisected along the edge (GEO_BISECT halvings,
  // keeping the half whose ends' heights hgt are farther apart), its ends still more than step / 2 apart. A steep wall's
  // ends come together; a cut's stay apart by the jump. A wrong turn, following a steeper wall past a smaller jump, ends
  // in no jump, so the cell stays in geo. An edge through a pole or zero of F (the height unbounded there) reads as a jump:
  // a singular point, not a chord; one passing at a distance well over its length's 2^-48 does not. 48 halvings stay above
  // the doubles' resolution of the place
  const GEO_BISECT = 48;
  function landHeightJump({ n, place }, a, e, hgt, step) {
    const pa = [a % n, Math.floor(a / n)], pe = [e % n, Math.floor(e / n)];
    const at = (t) => { const z = place(pa[0] + t * (pe[0] - pa[0]), pa[1] + t * (pe[1] - pa[1])); return hgt(C(z[0], z[1])); };
    let t0 = 0, t1 = 1, h0 = at(0), h1 = at(1);
    for (let i = 0; i < GEO_BISECT; i++) {
      const tm = (t0 + t1) / 2, hm = at(tm);
      if (!Number.isFinite(hm)) return true;
      if (Math.abs(hm - h0) >= Math.abs(h1 - hm)) { t1 = tm; h1 = hm; } else { t0 = tm; h0 = hm; }
    }
    return Math.abs(h1 - h0) > step / 2;
  }
  // whether a jump of the height explains why the step left out the grid g's triangle (vertices vs): every edge whose ends'
  // heights hgt are over step apart jumps (landHeightJump). A cut crosses two edges; a cell with a wall on its third reads
  // in geo
  function landCutCell(g, vs, hgt, step) {
    const hv = vs.map((v) => { const z = g.place(v % g.n, Math.floor(v / g.n)); return hgt(C(z[0], z[1])); });
    const edges = [[0, 1], [1, 2], [2, 0]].filter(([m, k]) => !(Math.abs(hv[m] - hv[k]) <= step));
    return edges.length > 0 && edges.every(([m, k]) => landHeightJump(g, vs[m], vs[k], hgt, step));
  }
  window.__cmwLandCutCell = landCutCell;
  // the distance in 3D from point p to triangle t ([a, b, c], each [x, y, z]): to its nearest point (Ericson's region test)
  function ptTriDist(p, [a, b, c]) {
    const minus = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    const ab = minus(b, a), ac = minus(c, a), ap = minus(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
    const to = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), along = (o, v, t) => [o[0] + v[0] * t, o[1] + v[1] * t, o[2] + v[2] * t];
    if (d1 <= 0 && d2 <= 0) return to(a);
    const bp = minus(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
    if (d3 >= 0 && d4 <= d3) return to(b);
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(along(a, ab, d1 / (d1 - d3)));
    const cp = minus(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
    if (d6 >= 0 && d5 <= d6) return to(c);
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(along(a, ac, d2 / (d2 - d6)));
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return to(along(b, minus(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
    return to([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
  }
  // The jump rule of the last carried Landscape frame's grids (landJumpBits, LAND_CARRY_NRM_VS) against the carry's map, on the
  // CPU. An edge's ratio is its step on the plane over the larger of its neighbours' along the same line. The box's edges
  // within a seamed patch's disc, which that patch draws, are not read. An edge over the
  // rule's floor c.jump.w with a ratio over RATIO_SURE (or no finite neighbour) is put to an oracle: the map sampled at
  // ORACLE_K points along the edge in plane s, then the widest step between neighbours halved ORACLE_HALVE times; the
  // edge crosses a jump of the map when that step is still over the floor (a continuous map's steps shrink to nothing).
  // An edge with a smaller ratio is taken as continuous. Per grid name: {edges: those over the floor, jumps: of them the
  // oracle's, flagged: those the rule flags, missed: jumps it does not flag, extra: flags on continuous edges, maxCont:
  // the largest ratio of a continuous edge, minJump: the smallest of a jump, across: the kept triangles (landKeptTris,
  // with the rule) with an edge across a jump}, or null with no carried frame. g: the grids read (all by default)
  window.__cmwLandJumps = (g = null) => {
    const c = render3D.carried;
    if (!c || !c.map || c.sheets || !c.jump) return null;
    const F = cpuMap(c.map), w = c.jump.w, out = {}, RATIO_SURE = 1.5, ORACLE_K = 16, ORACLE_HALVE = 24;
    const discs = landSeamDiscs(c);
    const at = (x0, y0, x1, y1, t) => F(C(x0 + t * (x1 - x0), y0 + t * (y1 - y0)));
    const jumpy = (Z, a, b) => {
      const [x0, y0, x1, y1] = [Z[2 * a], Z[2 * a + 1], Z[2 * b], Z[2 * b + 1]], d = (p, q) => (CX.isFin(p) && CX.isFin(q) ? CX.abs(CX.sub(p, q)) : Infinity);
      let lo = 0, hi = 1 / ORACLE_K, best = -1;
      for (let k = 0; k < ORACLE_K; k++) { const e = d(at(x0, y0, x1, y1, k / ORACLE_K), at(x0, y0, x1, y1, (k + 1) / ORACLE_K)); if (e > best) { best = e; lo = k / ORACLE_K; hi = (k + 1) / ORACLE_K; } }
      for (let k = 0; k < ORACLE_HALVE; k++) {
        const m = (lo + hi) / 2, fl = at(x0, y0, x1, y1, lo), fm = at(x0, y0, x1, y1, m), fh = at(x0, y0, x1, y1, hi);
        if (d(fl, fm) >= d(fm, fh)) hi = m; else lo = m;
      }
      return d(at(x0, y0, x1, y1, lo), at(x0, y0, x1, y1, hi)) > w;
    };
    const memo = new Map();
    landKeptTris(c, F, ({ name, n, Z, P: P64, gap }, ...vs) => {
      if (g && !g.includes(name)) return;
      let r = out[name];
      if (!r) {
        r = out[name] = { edges: 0, jumps: 0, flagged: 0, missed: 0, extra: 0, maxCont: 0, minJump: Infinity, across: 0 };
        // (the rule reads the grid's images as the draw's texture holds them: one out of float32's range is not finite)
        const P = Float64Array.from(P64), f32 = (x) => Number.isFinite(Math.fround(x));
        for (let v = 0; v < n * n; v++) if (!f32(P[2 * v]) || !f32(P[2 * v + 1])) P[2 * v] = P[2 * v + 1] = NaN;
        const B = landJumpBits(n, P, c.jump.J, w, gap), J = new Set();
        const step = landStep(n, P), mOf = landNeighbourStep(step, gap);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (const [di, dj, bit] of [[1, 0, 1], [0, 1, 2], [1, 1, 4]]) {
          const s = step(i, j, di, dj);
          if (!(s > w)) continue;
          const a0 = j * n + i, b0 = (j + dj) * n + i + di;
          if (name === 'box' && discs.some(([x, y, rr]) => [a0, b0].every((v) => Math.hypot(Z[2 * v] - x, Z[2 * v + 1] - y) < rr))) continue;
          const m = mOf(i, j, di, dj), ratio = m > 0 ? s / m : Infinity;
          const a = j * n + i, b = (j + dj) * n + i + di, jmp = ratio > RATIO_SURE ? jumpy(Z, a, b) : false, fl = !!(B[a] & bit);
          r.edges++;
          if (jmp) { r.jumps++; J.add(a * 8 + bit); if (Number.isFinite(ratio)) r.minJump = Math.min(r.minJump, ratio); if (!fl) r.missed++; } else { if (Number.isFinite(ratio)) r.maxCont = Math.max(r.maxCont, ratio); if (fl) r.extra++; }
          if (fl) r.flagged++;
        }
        memo.set(name, J);
      }
      // (the triangle's edges as (vertex, bit): v -> v + (1, 0) bit 1, v -> v + (0, 1) bit 2, v -> v + (1, 1) bit 4)
      const J = memo.get(name), [v0, v1, v2] = vs, hf0 = v1 === v0 + 1;
      const es = hf0 ? [v0 * 8 + 1, v1 * 8 + 2, v0 * 8 + 4] : [v0 * 8 + 4, v2 * 8 + 1, v0 * 8 + 2];
      if (es.some((e) => J.has(e))) r.across++;
    }, {});
    for (const r of Object.values(out)) { r.maxCont = +r.maxCont.toFixed(2); r.minJump = Number.isFinite(r.minJump) ? +r.minJump.toFixed(2) : null; }
    return out;
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // The carried All sheets' places read back with GLR._lw.cpDump (LAND_CARRY_PLACE_S_TF_VS: each sheet's cells' own four
  // corners), the box's and each patch's, against cut 2's jump rule (landJumpOf), an edge of a cell on a sheet (along x, y
  // or the diagonal) beside the same edges of the cells before and after it along that line on that sheet. Per slot (0
  // the box, i + 1 the patch i): {edges: the edges read (both corners finite), over: those the rule flags, maxRatio: the
  // largest ratio of an edge with a finite neighbour, J, w: the rule and its floor the frame drew with}, or null with no
  // read-back
  window.__cmwLandSheetStretch = () => (GLR._cpDump ? Object.fromEntries(Object.entries(GLR._cpDump).map(([slot, D]) => [slot, landSheetStretch(D)])) : null);
  // The carried All sheets' branch point patches (hole) as read back with GLR._lw.cpDump: how evenly each ring's places
  // run. On each sheet, ring j's points (the corner (i, j) of each cell i) step from column to column; the ring's
  // unevenness is its 90th percentile step over its median one (a step across a sheet's jump is one of a ring's few
  // largest), the most of any sheet's. The GPU places a point at uPolar.xy + r (cos θ, sin θ) in float32 (CARRY_ZIN), so
  // on a ring a few float32 spacings wide at the patch's point the points round onto the spacings' grid, out of their
  // even steps round it. Per patch: {slot, at: its point, r0, N, off: [j, r, unevenness] of each ring over tol, worst:
  // the most uneven ring's}; [] with no branch point patch read back; null with no read-back
  window.__cmwLandBranchPlaces = (tol = 1.5) => {
    const c = render3D.carried, D = GLR._cpDump;
    if (!c || !D) return null;
    return (c.polar || []).flatMap((p, k) => {
      const dump = p.hole && D[k + 1];
      if (!dump) return [];
      const { d, texW, N, K, tileC } = dump, M = N - 1, T = 2 * M, off = [];
      let worst = null;
      for (let j = 0; j < M; j++) {
        let un = 0;
        for (let s = 0; s < K; s++) {
          const at = (i) => { const o = 4 * ((Math.floor(s / tileC) * T + 2 * j) * texW + (s % tileC) * T + 2 * i); return d[o + 3] > 0.5 ? [d[o], d[o + 1]] : null; };
          const steps = [];
          for (let i = 0; i + 1 < M; i++) { const a = at(i), b = at(i + 1); if (a && b) steps.push(Math.hypot(b[0] - a[0], b[1] - a[1])); }
          if (!steps.length) continue;
          const o = [...steps].sort((x, y) => x - y), mid = o[o.length >> 1], top = o[Math.floor(0.9 * (o.length - 1))];
          un = Math.max(un, mid > 0 ? top / mid : top > 0 ? Infinity : 0);
        }
        const row = [j, +(p[2] * Math.pow(p[3] / p[2], j / M)).toPrecision(3), +un.toPrecision(3)];
        if (row[2] > tol) off.push(row);
        if (!worst || row[2] > worst[2]) worst = row;
      }
      return [{ slot: k + 1, at: [p[0], p[1]], r0: p[2], N, off, worst }];
    });
  };
  function landSheetStretch(D) {
    const { d, texW, N, K, tileC, J, w } = D, M = N - 1, T = 2 * M;
    const at = (k, i, j, ci, cj) => { const o = 4 * (((Math.floor(k / tileC) * T) + 2 * j + cj) * texW + (k % tileC) * T + 2 * i + ci); return d[o + 3] > 0.5 ? [d[o], d[o + 1]] : null; };
    const edge = (k, i, j, di, dj) => {
      if (i < 0 || j < 0 || i >= M || j >= M) return -1;
      const a = at(k, i, j, 0, 0), b = at(k, i, j, di, dj);
      return a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : -1;
    };
    let edges = 0, over = 0, maxRatio = 0;
    for (let k = 0; k < K; k++) {
      const step = (i, j, di, dj) => edge(k, i, j, di, dj), jump = landJumpOf(step, J, w);
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) for (const [di, dj] of [[1, 0], [0, 1], [1, 1]]) {
        const s = step(i, j, di, dj);
        if (s < 0) continue;
        edges++;
        const m = Math.max(step(i - di, j - dj, di, dj), step(i + di, j + dj, di, dj));
        if (m > 0) maxRatio = Math.max(maxRatio, s / m);
        if (jump(i, j, di, dj)) over++;
      }
    }
    return { edges, over, maxRatio: +maxRatio.toFixed(2), J, w };
  }
  // The jump rule beside the copies' gap of the last carried frame's far rings, the normals pass's against landJumpBits's run on
  // the very places that pass read (GLR.landCarryBits: float32, overflow and all), over the vertices of columns gap - 1 to
  // gap + 1, whose edges out along x and the diagonal (bits 1 and 4) reach across the gap or take a neighbour there. A vertex
  // whose bits differ only on an edge at a tie of the rule (its step within GAP_TIE of J times its neighbours' or of w) is a tie,
  // not a difference. Per ring with a gap: {n, gap, gpu, cpu: the bits set among them, apart, ties, at: the first few
  // differing [i, j, gpu, cpu]}; null with no carried frame
  // The places the GPU gave the last carried Landscape frame's far rings and pole patches (GLR.landCarryBits: float32, as
  // CARRY_ZIN and the chain's GLSL make them) against the carry's map on the CPU in float64 at the same grid points
  // (svPatchZ), both on the screen with the frame's camera at the CPU point's height: a far ring's or patch's reach set
  // past what float32 can place would show as places off or not finite (#3243). Only the points whose CPU place lies in
  // the frame's box count. Per grid (pole k, far k): {pts: those read, gaps: the ones whose GPU place is not finite,
  // off: those more than tol css px apart, worst (css px), at: the worst one's [z.re, z.im, w.re, w.im]}, or null with no
  // carried frame
  window.__cmwLandPlacePx = (tol = 1) => {
    const c = render3D.carried, f = render3D.floor;
    if (!c || !c.map || c.sheets || !f) return null;
    const F = cpuMap(c.map), h = cpuMap(c.hmap), b = c.box, info = f.info, g32 = GLR.landCarryBits(c.patches || 0, (c.far || []).length), out = {};
    const hgt = (z) => { const v = h(z); return CX.isFin(v) ? info.heightOf(landValue(v)) : NaN; };
    const grids = [...(c.polar || []).slice(0, c.patches || 0).map((q, k) => ['pole' + k, q]), ...(c.far || []).map((q, k) => ['far' + k, q])];
    for (const [name, ring] of grids) {
      const G = g32 && g32[name];
      if (!G) continue;
      const n = G.n, r = out[name] = { pts: 0, gaps: 0, off: 0, worst: 0, at: null };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const zz = svPatchZ(ring, i, j, n), z = C(zz[0], zz[1]), w = F(z), hx = hgt(z);
        if (!CX.isFin(w) || !Number.isFinite(hx) || w.re < b.x0 || w.re > b.x1 || w.im < b.y0 || w.im > b.y1) continue;
        r.pts++;
        const x = G.P[2 * (j * n + i)], y = G.P[2 * (j * n + i) + 1];
        if (!Number.isFinite(x) || !Number.isFinite(y)) { r.gaps++; continue; }
        const p = landWorldPx(f, x, y, hx), q = landWorldPx(f, w.re, w.im, hx), e = p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0;
        if (e > tol) r.off++;
        if (e > r.worst) { r.worst = +e.toFixed(3); r.at = [z.re, z.im, w.re, w.im].map((v) => +v.toPrecision(4)); }
      }
    }
    return out;
  };
  window.__cmwLandGapBits = () => {
    const c = render3D.carried;
    if (!c || !c.map || c.sheets || !c.jump) return null;
    const gpu = GLR.landCarryBits(c.patches || 0, (c.far || []).length), out = {}, AT_MAX = 6, GAP_TIE = 1e-5, { J, w } = c.jump;
    const tie = (x, y) => Math.abs(x - y) <= GAP_TIE * Math.max(Math.abs(x), Math.abs(y));
    (c.far || []).forEach((p, k) => {
      const G = gpu && gpu['far' + k], gap = G ? landGapCol(p.dup ? p : null, G.n) : -1;
      if (!G || !(gap >= 0)) return;
      const n = G.n, B = landJumpBits(n, G.P, J, w, gap), step = landStep(n, G.P), mOf = landNeighbourStep(step, gap);
      const r = out['far' + k] = { n, gap, gpu: 0, cpu: 0, apart: 0, ties: 0, at: [] };
      for (let j = 0; j < n; j++) for (let i = gap - 1; i <= gap + 1; i++) {
        const v = j * n + i, a = G.bits[v] & 5, b = B[v] & 5;
        if (a) r.gpu++;
        if (b) r.cpu++;
        if (a === b) continue;
        const atTie = [[1, 1, 0], [4, 1, 1]].every(([bit, di, dj]) => !((a ^ b) & bit) || tie(step(i, j, di, dj), J * mOf(i, j, di, dj)) || tie(step(i, j, di, dj), w));
        if (atTie) { r.ties++; continue; }
        r.apart++;
        if (r.at.length < AT_MAX) r.at.push([i, j, a, b]);
      }
    });
    return out;
  };
  // the value the last Landscape frame's height reads over the point (x, y) of its plane (the probe's: the image in the
  // colour plane of the point there, svLandPickF on a carried frame), [re, im], or null with no pick data or no surface there
  window.__cmwLandHeightAt = (x, y) => {
    const pk = render3D.pick, w = pk && pk.F ? pk.F(C(x, y)) : null;
    return w ? [w.re, w.im] : null;
  };
  // the last Landscape frame's pane position (CSS px) of the floor point under the place (x, y) of its box (the plane the
  // frame draws, carried or at rest), null when no frame is drawn
  window.__cmwLandFloorPx = (x, y) => {
    const f = render3D.floor;
    return f ? landWorldPx(f, x, y, f.info.floorZ) : null;
  };
  // whether the last Landscape frame drew its relief from the stand-in (landStandIn) while landTF and land link
  window.__cmwLandStandIn = () => !!(render3D.floor && render3D.floor.info.standIn);
  // whether it was the carried frame's stand-in (landCarryS: plane s's grid at the carried places while landCarryTF and landCarry link)
  window.__cmwLandCarryStand = () => !!(render3D.floor && render3D.floor.info.carryStand);
  window.__cmwLandSheets = () => ({ drawn: render3D.sheetsInfo || null, shown: sheetsShown(), linear: !!render3D.linear, title: paneTitles().left, layers: render3D.layers ?? null, layerFrames: GLR.landLayerFrames() });
  window.__cmwCutCurves = () => carriedCuts.map((c) => Object.assign({}, c));   // (test/sv_cut_curve_cmd.js)
  window.__cmwCutMarks = () => { const r = paneL.ocanvas.getBoundingClientRect(); return cutMarksL.map((hd) => ({ step: hd.step, x: r.left + hd.x, y: r.top + hd.y })); };   // (the handles a frame between two planes draws, which take no input; test/steps_glide_cut_cmd.js)
  window.__cmwCutHandles = () => { const r = paneL.ocanvas.getBoundingClientRect(); return cutHandlesL.map((hd) => ({ step: hd.step, x: r.left + hd.x, y: r.top + hd.y, deg: hd.deg, w: hd.F ? hd.F(hd.q) : null, carried: !!(hd.F || hd.fwd), wz: hd.q ? { re: hd.q.re, im: hd.q.im } : null })); };   // (test/ux165_chain_cmd.js)
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a block of their own, as t_publish caps a block's length)
  // The still carried frame's refinement (GLR.carryRfStats, carryRefine): {passes: the levels passes made since the page
  // opened, pending: the last carried frame is still and its refinement is not all built, trace: with a reset, the
  // passes since, each {u: the glide's place, N: its grid's points a side, polar: a patch's}, grids: the last frame's
  // refined grids, {name: {cells: refined, maxL: the largest level along x or y, drop: the levels the budget took off every
  // cell (rfPlan), want: the levels asked for, with their counts}}, held: the GL bytes the carried grids' refinement
  // holds (GLR.carryRfBytes)}. reset: a new trace
  window.__cmwLandRf = (reset = false) => {
    const rs = GLR.carryRfStats;
    if (reset) rs.trace = [];
    const g = (render3D.carried && render3D.carried.rf) || {};
    const grids = Object.fromEntries(Object.entries(g).map(([name, { lv, drop, want }]) => {
      let cells = 0, maxL = 0;
      for (const v of lv) if (v) { cells++; maxL = Math.max(maxL, v & 7, v >> 3); }
      return [name, { cells, maxL, drop, want }];
    }));
    return { passes: rs.passes, pending: !!rs.pending, trace: rs.trace ? rs.trace.slice() : null, grids, held: GLR.carryRfBytes() };
  };
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // (the test hooks go on: a second block, as t_publish caps a block's length)
  /** @type {any} */ (window).__cmwSvPreBoxes = (q, b = 1) => { const g = svBetween(b - 0.5, null), src = svGlideSrc(g), v = S.srcView, key = svPreKey(g, q, v, paneL.w, paneL.h, src), m = svPreMemo.get(key), gen = svPreBoxes(g, q, v, paneL.w, paneL.h, src); let r; do { r = gen.next(); } while (!r.done); const ids = (L) => (L ? L.map((x) => svPreShape(x).id) : null); return { made: ids(m), now: ids(r.value || []), from: key.split(SV_PRE_FROM)[1] || '', poles: svPreLpSing(b, svPreT(q), src).map((p) => [p.re, p.im]) }; };   // (the boxes of the twentieth q of the glide into plane b, at the view on the screen, as the idle job made them (svPreMemo at svPreKey; null: none made) and as they are made now (svPreBoxes), each by its grid's id)
  /** @type {any} */ (window).__cmwSvPoleSlices = (o) => {
    const f = /** @type {any} */ (window).__cmwSvPoleSlices;
    if (o && o.reset) { const c = f.c = { calm: { n: 0, max: 0 }, moving: { n: 0, max: 0 } }; svPoleSpy = (budget, calm) => { const x = calm ? c.calm : c.moving; x.n++; x.max = Math.max(x.max, budget); }; }
    if (o && o.fail && o.at) svIdleFault = { at: o.at, msg: o.fail };
    else if (o && o.fail) { const was = svPoleSpy; svPoleSpy = () => { svPoleSpy = was; throw new Error(o.fail); }; }
    return f.c || null;
  };   // (the idle job's slices since reset: how many the job made with nothing moving (calm) and while something moved, and the largest budget in ms either was given; fail: the job's next slice throws that message, once, at its start, or with at: 'in' in the step that makes pole tracks, 'after' in a step after it)
  /** @type {any} */ (window).__cmwSvIdle = (o) => { if (o && o.watch) svPolesWatch(); if (o && o.clearErr) svPoleErr = null; const e = svPoleErr; return { busy: svPoleBusy, mesh: !!svMeshNext(), left: svIdleLeft(), err: e && { n: e.n, message: String(e.err && e.err.message), stack: String(e.err && e.err.stack), tracks: e.tracks } }; };   // (the steps view's idle job: running, its meshes still to make (svMeshAhead, which reserves the glide's layered programs), and whether it has any work left (svIdleLeft), and the last error that ended it (err: null, or its count, message, stack and the pole tracks it was making; clearErr drops it); watch: started first where it has work left and is not running, as a frame of the view starts it (svPolesWatch), so a wait at rest, where no frame starts it, ends)
  /** @type {any} */ (window).__cmwSvPolarShare = (meshes) => { const of = new Map([...svRingSizes.values()].filter((m) => m && m.polar).map((m) => svRingShape(m)).map((g) => [g.id, g])), R = [...svPolarRes].map(([id, r]) => ({ r, g: of.get(id) || null })); return meshes ? R.map((x) => x.r.meshRes) : { box: Object.assign({}, svPolarKeptBox(clipWin)), h: svAllCell(), behind: SV_POLAR_BEHIND, rings: R.map(({ r, g }) => (g ? { c: g.c.slice(), r0: r.r0, dl: r.dl, NR: r.NR, NT: r.NT, rho: svPolarShare(g).rho } : null)) }; };   // (__cmwSvPolarShare: the polar rings' share of the plane (svPolarOwnSkip's): the box the whole plane's mesh keeps, its cell h, the rings' depth offset, and each kept polar mesh's cells (centre c, r0, dl, NR rings, NT a ring) and the radius rho it keeps about c, its ring found among the ring sizes by its id (null: none there); with meshes, the kept polar meshes, in the same order, for a page script to tell their draws in the source readback, GLR._srcRead.draws' res)
  /** @type {any} */ (window).__cmwSvRingMade = (j) => { const P = svPlanes(); let made = 0, left = 0, unbuilt = 0; for (let k = 0; k + 1 < P.length; k++) { if (j != null && k !== j) continue; for (const { key } of svGlideRingKeys(k)) { const m = svRingSizes.get(key); if (m === undefined) left++; else { made++; if (m && m.polar && !svPolarRes.has(svPolarId(m))) unbuilt++; } } } return { made, left, unbuilt, glides: Math.max(0, P.length - 1), polar: svPolarRes.size, sizes: svRingSizes.size }; };   // (__cmwSvRingMade: the ring sizes of every glide of the chain (of glide j alone, given j), made or left, and the made polar ones whose mesh is not built, at the view the frames between planes draw in; the polar meshes kept and the sizes kept)
  /** @type {any} */ (window).__cmwSvRing = (builds) => (builds ? [...gpu].reduce((n, [id, r]) => n + (id.startsWith(SV_RING.id) ? r.builds || 0 : 0), svPolarBuilds) : svRingMemo && svRingMemo.ring ? { m: svRingMemo.ring.polar ? svRingMemo.ring.id : svRingMemo.m, c: svRingMemo.ring.c.slice(), r1: svRingMemo.ring.r1, r2: svRingMemo.ring.r2 } : null); Object.defineProperty(window, '__svCarryProbe', { configurable: true, get: () => GLR.carryProbes(), set: (f) => { const was = !!(GLR.carryProbes() || {}).powOnePhase; GLR.carryProbes(f || null); Funcs.setOnePhase(!!(f && f.powOnePhase)); if (was !== !!(f && f.powOnePhase)) { dropAllGPU(); rebuild(); if (f && f.powOnePhase) chainSig = chainSig.map((x) => x + '|powOnePhase'); } requestRender('L'); } }); /** @type {any} */ (window).__svCarryProbeSettings = { base: {}, cacheOnly: { noFill: true, noKCDraw: true }, noCarry: { noCarry: true }, powOnePhase: { powOnePhase: true } };   // (__cmwSvRing: the steps view's outer ring of carried points, Everywhere (svRingFor): {m (a polar ring's: its id), c, r1, r2} or null; builds: its meshes' builds in all, the polar ones' too. the carry probes, perf's svq units: __svCarryProbe = one of the settings' flags, or null; GLR.carryProbes; powOnePhase: powa's one-phase glide for an exponent with a negative real part (Funcs.setOnePhase), the chain rebuilt, a control)
  // (the sheet key's points of an All-at-once glide's frame from plane a to plane b at u (stepT: its steps' times, as the
  // glide's), svSheetKeySpanAt's, its span's pole tracks made whole first (raw: as a frame's slices make them, the points
  // they found unpolished, the frame's own key refining those it reads): {path, reason, sing ([re, im, weight] each, or
  // null where the span's plan takes no key of its own), tracks ([re, im] of each track at u)})
  /** @type {any} */ (window).__cmwSvKeySpan = (a, b, u, stepT = null, raw = false) => { const span = { a, stepT }, k = svSheetKey(b), P = svPoleTracks(b, k.win, 0, span); svPoleMake(P, Infinity, raw ? 'frame' : null); let sing = null; const r = invSpanPath(SV_ALL, 0, a, b, u, stepT, (h) => (sing = svSheetKeySpanAt(span, b, u, h))); return { path: r.path, reason: r.reason || null, sing: sing && sing.map((p) => [p.re, p.im, Inverse.keyW(p)]), tracks: svTracksAt(P.tr, u).map((p) => [p.re, p.im]) }; };
  /** @type {any} */ (window).__cmwSvKeyReads = (b, t, n, src = 0) => { svKeyOpen(); const ps = globalThis.__svPathStats = globalThis.__svPathStats || {}, rows = []; for (let i = 0; i < n; i++) { const before = ps.poleSyncMs || 0, k = svSheetKeyAt(b, t, src); rows.push({ syncMs: (ps.poleSyncMs || 0) - before, key: JSON.stringify([k.sing, k.per]), pts: k.sing.map((p) => [p.re, p.im]) }); } return rows; };   // (n reads of plane b's key at t in one frame's scope (svKeyOpen: the memo lives to the end of this call's task): the pole search's time each read ran, and its key's points and period)
  /** @type {any} */ (window).__cmwSvKeyIds = (ids, rounds) => { svKeyOpen(); const ps = globalThis.__svPathStats = globalThis.__svPathStats || {}, rows = []; for (let r = 0; r < rounds; r++) for (const [b, t, src] of ids) { const before = ps.poleSyncMs || 0, k = svSheetKeyAt(b, t, src || 0); rows.push({ r, id: [b, t, src || 0].join('|'), syncMs: (ps.poleSyncMs || 0) - before, pts: k.sing.length }); } return rows; };   // (rounds of reads of the keys of ids [b, t, src] in one frame's scope, interleaved: the pole search's time each read ran, and its key's number of points)
  /** @type {any} */ (window).__cmwSvSeed = (b, j, src = 0) => { const P = svPoleTracks(b, src ? svSrcWin(b).win : svSheetKey(b).win, src), at = (p) => [p.re, p.im]; const seed = svDrain(svPolesNear(P.Ft(j / SV_POLE_K), P)); svPoleMake(P, Infinity, null); return { j, rho: P.E.rhoMax, seed: seed.map(at), tracks: svTracksAt(P.tr, j / SV_POLE_K).filter(Boolean).map(at), win: P.win, box: P.box, cz: at(P.cz), n: SV_POLE_GRID, rs: svSheetKeyAt(b, j / SV_POLE_K, src).rs, k: P.k }; };   // (plane b's seed step j's search (svPolesNear, run to its end) and the finished tracks' poles at that step: [re, im] each, with the merge distance of its points (rho: svPoleOne's E.rhoMax) and its boxes (win: the fine grid's, box: the coarse one's), the grid's n and the key's rs)
  // (the CPU twin's front member of step b's frame at u, Inverse.enumerate on the frame's own plan and key, down each
  // column x of xs: its point z at each row of the pane, [re, im], null where none covers; the straightness row of
  // #3939 compares the frame's sheet boundaries with the twin's, where its front point jumps)
  /** @type {any} */ (window).__cmwSvTwinCols = (b, u, xs) => {
    const kp = invHomPath(SV_ALL, 0, b, u, () => svSheetKeyAt(b, u).sing);
    if (!kp || !kp.prep || !kp.plan) return null;
    const v = S.srcView, W = paneL.w, H = paneL.h, pix = 1 / v.s, at = (x, y) => C(v.cx + (x + 0.5 - W / 2) / v.s, v.cy - (y + 0.5 - H / 2) / v.s);
    return xs.map((x) => Array.from({ length: H }, (_, y) => { const e = Inverse.enumerate(kp.plan, kp.prep, at(x, y), pix, { K: 1, B: 3, leaves: false, paths: true }).entries[0]; return e && e.z ? [e.z.re, e.z.im] : null; }));
  };
  // (the CPU twin's first two entries of step b's frame at u at the left pane's point w ([re, im]), as __cmwSvTwinCols
  // reads its front: e [{ z: [re, im] | null, D: the entry's key }], and tie: whether the two keys tie (Inverse.dTie))
  /** @type {any} */ (window).__cmwSvTwinAt = (b, u, w) => {
    const kp = invHomPath(SV_ALL, 0, b, u, () => svSheetKeyAt(b, u).sing);
    if (!kp || !kp.prep || !kp.plan) return null;
    const r = Inverse.enumerate(kp.plan, kp.prep, C(w[0], w[1]), 1 / S.srcView.s, { K: 2, B: 3, leaves: false });
    const E = r.entries.slice(0, 2);
    const e = E.map((q) => ({ z: q.z ? [q.z.re, q.z.im] : null, D: q.D }));
    return { e, tie: E.length === 2 && Inverse.dTie(E[0].D, E[1].D) };
  };
  /** @type {any} */ (window).__cmwSvKey = (b, t, whole, src = 0) => { const P = t == null ? null : svPoleTracks(b, src ? svSrcWin(b).win : svSheetKey(b).win, src); if (P && whole && !src) svPoleMake(P, Infinity, whole === 'raw' ? 'frame' : null); const k = t == null ? svSheetKey(b == null ? svStage() : b) : svSheetKeyAt(b, t, src); return { win: Object.assign({}, k.win), R: k.R, rs: k.rs, sing: (k.sing || []).map((p) => [p.re, p.im, Inverse.keyW(p)]), per: k.per ? [k.per.re, k.per.im] : null, tracks: P ? { k: P.k, of: SV_POLE_K + 1, seed: P.found ? P.found.j : null, raw: P.tr.reduce((n, r) => n + r.filter((p) => p && p.raw).length, 0) } : null, busy: svPoleBusy, read: svCarryRead }; };   // (the steps view's sheet key for plane b (default: shown), as svSheetKey (per: its period, [re, im] or null); with t, the glide's (svSheetKeyAt), tracks {k, of, seed, raw}: its pole tracks' next step of t (whole: made whole first; 'raw': as a frame's slice makes them, its points left for the idle job to polish) and the seed step a frame's search finished last; src: the key of the frames read on plane src (svCarrySrc), its tracks those of the glide's poles on that plane; busy: the idle job runs; read: the plane the last frame drawn from the carried meshes was read on, svCarrySrc's)
  /** @type {any} */ (window).__cmwViewPeel = () => ({ moving: svViewMoving(), armed: !!svViewRecheck, asks: svViewRecheckAsks });   // (the steps view's view motion, svViewMoving; its recheck kept, and the frames it asked so far)
  /** @type {any} */ (window).__cmwStripRecheck = () => ({ armed: !!svStripRecheck, arms: svStripRecheckArms, asks: svStripRecheckAsks });   // (the strips' recheck: one kept, and the rechecks armed and frames they asked so far)
  /** @type {any} */ (window).__cmwStripFrame = () => ({ fine: svStripFine, copies: svStripCopies, copyLips: svStripCopy, grids: svStripGrids.calls > 0 && svStripGrids.full, fixedAtDraw: svStripGrids.fixed, want: svPreWant.size, fixed: svFixDone(), ready: svReady(null, true) });
  /** @type {any} */ (window).__cmwSvFixed = () => svFixDone(); /** @type {any} */ (window).__cmwSvWarm = () => ({ sig: svWarmSig, at: svWarmAt, now: chainSig[nSteps()], lines: svWarmLinesDone(), linesAt: svWarmLinesAt, thrown: svWarmLinesThrown, retryMs: SV_WARM_RETRY_MS, log: svWarmLinesLog.slice(), pre: svSmWarmLog.slice() }); /** @type {any} */ (window).__cmwSvX = () => SV.g.x;   // (__cmwSvFixed: the carried colour has the tiling's fix-up under its parked map, true with none asked; __cmwSvWarm: svWarmCarry's chain its warm draw was last made for, and when, and whether svWarmLines' outline is made for the chain shown, and when, its throws, the warm draws' retry interval, the log of svWarmLines' steps and svSmWarm's specks; __cmwSvX: the thread's place alone, cheap enough for a per-frame poll)
  window.__cmwCpuAt = (how) => { const F = how === 'null' ? () => null : how === 'throw' ? () => { throw new Error('no value'); } : (z) => z; const w = cpuAt(F, C(0.5, 0.25)); return { re: w.re, im: w.im, nan: Number.isNaN(w.re) && Number.isNaN(w.im) }; };   // (cpuAt at 0.5 + 0.25i over a map that gives no value, throws, or is the identity; nan: both parts NaN, which JSON cannot carry)
  // (svWarmPlots: whether its warm draw was made for the place shown (done), and stage k's colour plot as the left pane
  // draws it, svPlotSt's st)
  window.__cmwSvWarmPlots = () => ({ done: svWarmPlotsSig === svWarmPlotsKey(), st: (k) => svPlotSt(paneL, svColourMap(k)) });
  window.__cmwStageBox = () => paneBox(paneL, leftView());
  // the Line integral popover of shape id, opened as the palette's item opens it (the layout matrix's state; true when it opened)
  window.__cmwIntegrate = (id) => !!integrateShape(id);
  // the steps view's globe: whether its last frame drew the carried colour and by which path ('inverse' or 'mesh'),
  // and where the point (re, im) of the glide's plane a is at the glide's u (H_u of svBetween; the point itself at
  // rest); H: that map ({re, im} -> {re, im}, the identity at rest); eye and key: the last frame's camera position and
  // key light direction (drawSphere's, world coordinates); meshWin: the window of the sheet key the last carried mesh
  // was built with (svGlobeMesh), and its singular points (meshSing, [re, im] each), and clipWin, the tiling's; sheets:
  // the sheet combos the last glide frame drew, the principal one counted (null: no carried colour)
  window.__cmwSvGlobe = (re, im) => {
    const g = svBetween(), z = C(re, im), w = g.H ? g.H(z) : z, si = leftSphereInfo;
    return { carried: !!(si && si.carried), path: (si && si.carryPath) || null, a: g.a, b: g.b, u: g.u, w: w && CX.isFin(w) ? [w.re, w.im] : null, H: g.H || ((q) => q), eye: si ? si.eye : null, key: si ? si.key : null, meshWin: svGlobeKeyRec ? Object.assign({}, svGlobeKeyRec.win) : null, meshSing: svGlobeKeyRec ? (svGlobeKeyRec.sing || []).map((p) => [p.re, p.im, Inverse.keyW(p)]) : null, clipWin: Object.assign({}, clipWin), sheets: svGlobeSheetsRec };
  };
  // the steps view's paths: Paths on, the deformation source (svPathsSource), the last frame's moving points (how many,
  // and how far in px the farthest is from H_T(z) of its start z; globeHeads: how many on a globe; globeEpoch: how many
  // times the globe's paths were chosen again for an orbit (mfGlobe.epoch); chosen: how many choices have landed (asked:
  // those that asked for a frame, quiet: those kept for a later one, the source not drawn when they landed);
  // keptZ: the kept starts z ([re, im]); globeError: what the globe's paths threw, or
  // null), the selection's size and whether it is this source's; ahead: how many
  // neighbouring segments' re-traces are made ahead for the selection (none while that job runs)
  const svPathsHook = () => {
    const src = svPathsSource(), d = mfDrawn;
    let err = 0;
    // (in the plane's own view, the one the paths are drawn in; the pane's view is put back as it was)
    if (src && d) {
      const v0 = paneL.view;
      paneL.setView(S.srcView);
      try {
        for (const q of d.heads) err = Math.max(err, mDist(paneL.w2s(src.Fat(d.T)(C(q[2], q[3]))), q));
      } finally { paneL.setView(v0); }
    }
    const src1 = src ? { T: src.T, Tend: src.Tend, startId: src.startId, seq: src.seq } : null;
    const ready = !!(src && mfCache.sel && mfCache.key === mfScreenKey(paneL, src).key);
    const kept = mfCache.sel ? mfCache.sel.kept.length : 0;
    const heads = d ? d.heads.length : 0;
    const globeHeads = mfGlobeDrawn ? mfGlobeDrawn.heads : 0, globeError = (mfGlobeDrawn && mfGlobeDrawn.error) || null;
    // (pending: the selection for the view is still to come: its job runs or its wait of 150 ms for stillness is armed)
    return { on: pathsOn(), pending: !!(mfCache.job || mfCache.timer), src: src1, T: d ? d.T : null, heads, globeHeads, globeEpoch: mfGlobe.epoch, chosen: mfCache.chosen || 0, asked: mfCache.asked, quiet: mfCache.quiet, keptZ: mfCache.sel ? mfCache.sel.kept.map((k) => [k.sp.z.re, k.sp.z.im]) : null, globeError, err, kept, ready, ahead: mfAhead.sel === mfCache.sel && !mfAhead.job ? mfAhead.done.size : 0 };
  };
  // the steps view's paths figure without the typesetting: the paths chosen for the shown plane's step at a figure's size,
  // and how far their ends are from the planes' images of their starts (the previous plane's, and the shown one's); keepIm:
  // only the paths starting below that imaginary part are kept and named
  /** @type {any} */ (window).__cmwSvPaths = async (keepIm) => {
    const f = svPathsFig();
    if (!f || f.i == null) return f;
    const P = svPlanes(), box = f.surf === 'sphere' ? srcWindowBox() : paneBox(paneL, leftView()), w = 600, h = w * (box.y1 - box.y0) / (box.x1 - box.x0);
    const r = await figMorphPaths({ src: f.src, z: f.z, end: f.end, box, w, h, lang: 'en', keep: keepIm == null ? undefined : (z) => z.im < keepIm });
    if (!r) return null;
    const F0 = rangeF(0, P[f.i - 1]), F1 = rangeF(0, P[f.i]), Fa = f.Fat(0), Fb = f.Fat(1);
    let e0 = 0, e1 = 0;
    for (const k of r.kept) {
      const z = C(k.z[0], k.z[1]), d = (a, b) => Math.hypot(a.re - b.re, a.im - b.im) / Math.max(1, Math.hypot(b.re, b.im));
      e0 = Math.max(e0, d(Fa(z), F0(z))); e1 = Math.max(e1, d(Fb(z), F1(z)));
    }
    return { i: f.i, n: r.kept.length, ims: r.kept.map((k) => k.z[1]).sort((a, b) => a - b), e0, e1, sentence: r.sentenceTex, caption: r.captionTex };
  };
  // the phase palette as its menu sets it (setPalette: the legend and both panes drawn again), or just read; -> the palette's id
  /** @type {any} */ (window).__cmwPalette = (id) => { if (id != null) setPalette(id); return GLR.palette(); };
  // the render-ahead frames (#1339) against the screen: frame k drawn ahead, and the left pane drawn live now as the screen
  // draws the motion's frame j (renderLeft in svAheadVisit, with no frame drawn ahead to show, its labels placed at once), its
  // pixels compared -> { n: bytes compared, diff: bytes that differ, first: the first one's index, rec: the live frame's glide
  // record }, or null without frame k
  /** @type {any} */ (window).__cmwAhead = (k, j = k) => {
    const R = svAhead;
    if (!R || !R.slots[k]) return null;
    const W = paneL.pw, H = paneL.ph, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const cx = c.getContext('2d');
    cx.drawImage(R.slots[k].bm, 0, 0);
    const A = cx.getImageData(0, 0, W, H).data;
    const live = svAheadVisit(R.M, j, R.xs[j], () => {
      svAhead = null;
      try {
        renderLeft();
        if (paneL.labels) flushLabels(paneL, paneL.labels);
        return { px: paneL.ctx.getImageData(0, 0, W, H).data, rec: svGlideRec && { path: svGlideRec.path, b: svGlideRec.b, u: svGlideRec.u } };
      } finally { svAhead = R; }
    });
    requestRender('L');
    const B = live.px;
    let diff = 0, first = -1;
    for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) { if (first < 0) first = i; diff++; }
    return { n: A.length === B.length ? A.length : 0, diff, first, rec: live.rec };
  };
  // the steps view: where it is, what it shows; o moves it (go: a glide to a plane; park: the thread let go at a place (svLetGo), which settles on the plane within 1/8 of one and stays between planes otherwise; x: the thread's place with no let-go, held where it is set, within 1/8 of a plane too: the view is moving at any place off a plane (svMoving), so a wait for the place is __cmwSvX() === x, never !moving, test/steps_park_snap_cmd.js; T,
  // scope, surf, play, loop, order, span, range; bare: the colour layer alone; strip: 0 draws no strips along a cut's lips (svCarryStrip), 2 on every lip of every sheet (svStripSides); preGrids: false draws a glide's frames without the preimage grids (svPreFor), true back on; fix: false draws the carried meshes without the tiling's fix-up and asks for none (svWantFix), as in motion, true back on; maskFix: false draws svMask's fills without the steps view's fix-up (svFix), as in motion, true back on; fixDepth: fixGen's deepest subdivision (fixMaxDepth; null: FIX_DEPTH), every fix-up dropped and made again; fixCap: false makes the steps view's fix-ups without their cap (fixCapped, fixCapSlot), true with it, every fix-up dropped and made again; fixPx: the fix-up's pixel tolerance in the view (svFixPx; 0 the midpoint test alone, null the page's SV_FIX_PX); preDrop: true drops every built preimage grid (svPreDropAll), 'all' the boxes made for them too; preGpu: n bounds the built grids at n (null: SV_PRE_GPU, svPreGpuSet), and pre reads the grids the last frame took, those built and the bound; pre: { stall, evals, dropMesh, again } sets the ahead grids' test hooks (svPreTest); peelMoving: true peels the carried colour's layers as a moving frame does at rest too, false as at rest when moving, null back (GLR.carryPeelMoving), peelFade: the ms the first moving frames fade a layer out over and the frames at rest after a moving one fade its left-out layers in over (null: PEEL_FADE_MS), and layerN reads the last layered frame's layers, layerMoved whether that frame moved, layerFading whether a fade is under way; clock: ms of glide time a frame, the fades' too (GLR.carryPeelMoving), 0 the wall
  // clock (set, the scratch sweep is held); holdJobs: true (the idle jobs of svReady) or a list of its part names count as unfinished ('draw': the warm-up's frame draws wait, svDrawHeld); holdWarm: its warm draw does; lateHold: the late tiers (svLateOk's jobs, twins and variants) are held while set; warmInv: false stops the warm-up of the glides at rest; seedRun: b runs step b's seed check to its end now (glideSeedStep, #3478); its answer is seedOf(b); seedOff: no seed check is made while set (the glides' paths as with none: seedCheck); frameStill: under a test clock, the next frame of the motion under way takes no time (its elapsed set back by one clock step), so it is drawn where the last one was, as a frame asked for during a hold by something other than the motion's tick is (the idle job's requestRender)
  // (svPrestartInv; true back on); prestartInv: n queues the warm-up n times in one task (svPrestartInv each; only the
  // last queue's chain goes on, svInvGen); gate: false switches the Play gate off (true back on); play: false
  // ends a wait of the gate too; moving counts a wait, gating is the wait alone, hand the weights the last hand-over at a glide's end drew (svHandOver); poleFrameMs: a frame's pole search budget; seedDrop: [re, im, r], a frame's seed search leaving out the poles within r of re + i im (null: none); seedHold: [b, n], plane b's glide's seed search waiting until a frame's own slice has made n of its tracks' steps, then ended in one call (null: none); keyShort: { why, k, seeded }, the reason the last held frame's key was not t's own (svKeyShort: 'none', 'seed', 'point'; false: it was), its tracks' steps made and whether t's seed step was done as its paths found it; dropTracks: every pole track forgotten; glideSheets: 1 draws a glide's chain as it is alone,
  // without the other sheets' copies (SV.glideSheets); sheetsMax: SV_GLIDE_SHEETS_MAX's place, the copies' cap (SV.sheetsMax, 0: the constant's); polarKept: 0 gives the polar ring's share by clipWin, not by the box the whole plane's mesh keeps (SV.polarKept, svPolarKeptBox); glideOrder: 'painter' draws a glide's copies in painter's order,
  // anything else front to back (SV.glideSat); glideSeams: 0 draws a Landscape glide's copies without their
  // seams (SV.glideSeams, svGlideSeams); restStaged: false draws the layer of later planes' regions at rest by drawPreimage
  // alone, Inside regions too, as on a plane that plane 0 reaches whole (svRestPullLayer's svRestStagedOff); restLayer (read):
  // the last rest frame's layer, svRestLayerRec, and warm, whether the plane shown's layer is warm (svRestLayerWarm); glideFade: the copies' alpha, fixed over the glide (SV.glideFade; null:
  // the fade over u); wallE: the walls' cell's half-width in a frame with copies (svLandWallE; null: LAND_WALL_E_COPIES); farCover: false sizes the carry's far rings by the box alone and draws them together (svLandFarCover); restPaint: 0 leaves out the arrival plane's picture under a glide's carried colour (SV.restPaint); restPre: true pre-maps a frame at rest with no inverse plan, as the other planes', and draws the plain ring, 2 the plain ring alone (SV.restPre); ringIn: the cells inside the inscribed circle the ring a tessellated whole plane's mesh meets starts at, in place of SV_RING_IN (null: SV_RING_IN; svRingIn);
  // plotsKeep: 0 draws a glide frame's plots under its carried colour every frame, never from the kept layer
  // (SV.plotsKeep); noValueFade: 0 keeps plane a's no-value colour at full opacity to the glide's end (SV.noValueFade, svNoValueA);
  // keyPoles: false keys a glide's frames without their fading poles of F_{b-1}, the no-fade frame (SV.keyPoles,
  // svPolesOn, #3267), 'start' draws the start key's front alone (svKeyShare's share 1); keyRamp: false switches the
  // end key's front hard where two keys cross (GLR.setFrontRamp, #3897), true ramps it; keyRamp (read): whether it ramps;
  // halt: the arrow's glide stops where it is, as a press on the thread stops it (SV.anim);
  // plots (read): the frames that drew them and that drew them back, and whether a layer is kept
  // half: true or false draws a moving glide frame's colour layer at half or full resolution in place of the governor's choice,
  // null gives it back (svHalfColour); halfMs: ms read as each moving frame's cost against the governor's budget, in place of the
  // frame's interval and a chain's measured cost (null: the app's readings); halfLog: true keeps the guard's readings from here on (an
  // empty log), false stops; half (read): { force, pin, frames: { half, full }, kept, size: the last half frame's device px, guard:
  // GLR.CostGuard's state, log: the readings kept (svHalf.log) or null }
  // (svPlotsUse);
  // landBranches: 0 draws the carried Landscape without its patches about the map's branch points (SV.landBranches,
  // svLandPatches); landPoleMs, landPoleStarts: the ms and the starts svLandPoles' extra search takes at most in a glide's frame
  // (SV.landPoleMs, SV.landPoleStarts); ahead: { ms, waitMs, cap, fenceMs, pre, cost }, the render-ahead frames' cost at most which a motion plays live, their
  // longest wait, their memory budget in bytes and the probe's fence wait, each null for the app's own, pre: false the probe drawing a
  // glide's frames it finds not exact, and the chain's frame cost, set once); glide: the last glide frame's record
  // (svGlideRec), ahead: the render-ahead frames' state (svAheadHook), aheadCost: the chain's frame cost (its probe's, raised by a fill)
  // (svAheadCostNow), aheadProbe: how its last probe went (svAheadProbeLog), aheadPlan: svAheadPlan's decision for the chain's glides at each speed with its inputs (svAheadPlanHook), the four read only when asked (getters: the
  // chain's key, svAheadKey, is long to make, and a suite may read the glide once a pixel), hold: the plane whose glide waits for its pole
  // tracks (svHoldB), rest: the last plane at rest's (svRestRec);
  // playRec: a play's schedule ({ from, to, ms, t0, el: its time since it started from from, at t0 }), null without a play or for a
  // slide; rebased: the schedule the last new speed set (svPlayRebase), with rebaseMinSpan, the least span it is timed over;
  // invWarm: the glides of the plane shown, and the planes a press lands on from it, made ready at rest (svPrestartInv's
  // jobs for it done; its other parts: invKeyOk, the queue's key is the page's, and invFlushing, a job's frame fence is pending);
  // invJobs: those jobs queued, a copy of the list; invGens: { gen: the current queue's
  // (svInvGen), steps: the last 200 idle steps' gens (svInvStepGens) }; prestartPending: a prestart to come; invGlides: those
  // glides ([b, u] each part, svInvGlides), at most invCap (the jobs' cap, SV_INV_WARM_MAX),
  // whose inverse programs svReady counts; fits: the head's fits so
  // far that ran past their key (SV.fits); keyMargin: the Height key's margin at the last fit, the room beside the bar with its
  // words (svKeyMarginSlot, which only these hooks set; negative where they do not fit, null with no key in the head); ready (svReady, peeked) and invGlides are read only when asked too (getters:
  // svReady's inverse part asks each glide's programs, and a suite may read the glide once a pixel); landWarm: the Landscape's
  // glide frame drawn at rest for the chain, place, order, look and pane shown (svWarmLand's svWarmLandSig)
  // the Play gate's 10 s message for a part (null: no part named), and the part it would name now
  /** @type {any} */ (window).__cmwGateStill = (part) => svGateStill(part);
  /** @type {any} */ (window).__cmwGateMissing = () => svGateMissing();
  // the Play gate's count for a press with no motion (svGateNeeded: svReady, not a peek, so it queues the jobs it finds not done, as
  // the gate's own count does)
  /** @type {any} */ (window).__cmwGateNeeded = () => svGateNeeded(null);
  // whether a frame of the left pane is still to be drawn: the animation frame asked for (raf, rafId; 0 for none) and
  // the pane marked changed (dirtyL); asks: the frames of it asked for so far (renderAsks)
  /** @type {any} */ (window).__cmwRenderQueued = () => ({ raf: rafId, dirtyL: dirty.L, asks: renderAsks });
  // the parts of the gauge the Play gate waits on (svReady for the gate's motion M and glides G, peeked), null when no gate waits
  /** @type {any} */ (window).__cmwGateParts = () => (SV.gate ? svReady(SV.gate.M, true, SV.gate.G).parts : null);
  // (#3937) the program ids the warm-up's mask jobs of the scope shown asked for, oldest first
  /** @type {any} */ (window).__cmwMaskAsked = () => svMaskAsked.slice();
  // the Play gate's message while it is up (svGateMessageUp: SV.gate's toast in the page), else null; and how long the gate
  // waits before it shows it, SV_GATE_HANG_MS
  /** @type {any} */ (window).__cmwGateToast = () => (svGateMessageUp() ? SV.gate.toast : null);
  /** @type {any} */ (window).__cmwGateHangMs = SV_GATE_HANG_MS;
  // (on: true, the steps view being the app's one view, for the suites that wait on it)
  // (x moves the thread's position and nothing else: SV.i stays. A frame held between planes is drawn with the source view, S.srcView, and its
  // scale and rulers read it (leftView); to read the other labels against the picture freeze a glide with clock, as steps_glide_labels does)
  svKeyMarginSlot = { v: null };   // (the fit writes the key's margin there: __cmwSteps().keyMargin)
  fixCapSlot = { off: false };   // (__cmwSteps({ fixCap: false }): the steps view's fix-up made without its cap, fixCapped)
  /** @type {any} */ (window).__cmwSvFixStats = () => { let pieces = 0, evals = 0, n = 0; const capped = { off: 0, sub: 0, kind: 0 }; for (const r of gpu.values()) { const f = r.fix && r.fix.SV; if (f && f.res) { n++; pieces += f.res.extra.length / 6; evals += f.res.evals || 0; for (const k of Object.keys(capped)) capped[k] += (f.res.capped || {})[k] || 0; } } return { n, pieces, evals, capped, cap: !fixCapSlot.off, kind: svFixWant && svFixWant.tolV ? svFixWant.tolV.kind : null }; };   // (__cmwSvFixStats: the steps view's fix-ups made: their extra mesh's pieces and the map's evaluations, the cap's decisions (fixCapped: kept by (i), by (ii), split by the kind's test), whether capped, and the chain's kind for the cap)
  /** @type {any} */ (window).__cmwSteps = (o) => { if (o && o.go != null) svGo(o.go, !!o.now); if (o && 'fixPx' in o) { svFixPx = o.fixPx == null ? SV_FIX_PX : o.fixPx; requestRender('L'); } if (o && 'fixReach' in o) { svFixReach = o.fixReach !== false; requestRender('L'); } if (o && 'coarsePx' in o) { SV.coarsePx = o.coarsePx; requestRender('L'); } if (o && 'poleFrameMs' in o) SV.poleFrameMs = o.poleFrameMs; if (o && 'seedDrop' in o) svSeedDrop = o.seedDrop || null; if (o && 'keyMemo' in o) svKeyMemoOn = o.keyMemo !== false; if (o && 'seedHold' in o) svSeedHold = o.seedHold ? { b: o.seedHold[0], n: o.seedHold[1], open: false } : null; if (o && o.dropTracks) svDropTracks(); if (o && o.x != null) { if (SV.ready && Math.abs(o.x - Math.round(o.x)) < SV_REST_U) svPlaceAt(o.x); else SV.g.set(o.x); requestRender('L'); } if (o && 'bare' in o) { SV.bare = !!o.bare; requestRender('L'); } if (o && 'strip' in o) { SV.strip = o.strip; requestRender('L'); } if (o && ('peelMoving' in o || 'peelFade' in o)) { GLR.carryPeelMoving('peelMoving' in o ? o.peelMoving : undefined, 'peelFade' in o ? o.peelFade : undefined); requestRender('L'); } if (o && 'preGrids' in o) { SV.preGrids = !!o.preGrids; requestRender('L'); } if (o && 'fix' in o) { SV.fix = !!o.fix; requestRender('L'); } if (o && 'maskFix' in o) { SV.maskFix = !!o.maskFix; requestRender('L'); } if (o && 'fixDepth' in o) { fixMaxDepth = o.fixDepth || FIX_DEPTH; for (const r of gpu.values()) destroyFix(r); scheduleFix(); requestRender('L'); } if (o && 'fixCap' in o) { fixCapSlot.off = o.fixCap === false; for (const r of gpu.values()) destroyFix(r); scheduleFix(); requestRender('L'); } if (o && o.preDrop) svPreDropAll(o.preDrop === 'all'); if (o && 'preGpu' in o) svPreGpuSet(o.preGpu); if (o && o.pre) svPreTest(o.pre); if (o && 'glideSheets' in o) { SV.glideSheets = o.glideSheets; requestRender('L'); } if (o && 'sheetsMax' in o) { SV.sheetsMax = o.sheetsMax || 0; requestRender('L'); } if (o && 'polarKept' in o) { SV.polarKept = o.polarKept; requestRender('L'); } if (o && 'glideOrder' in o) { SV.glideSat = o.glideOrder === 'painter' ? 0 : 1; requestRender('L'); } if (o && 'restPaint' in o) { SV.restPaint = o.restPaint; requestRender('L'); } if (o && 'restPre' in o) { SV.restPre = o.restPre === 2 ? 2 : o.restPre ? 1 : 0; requestRender('L'); } if (o && 'ringIn' in o) { svRingInTest = o.ringIn; svRingMemo = null; requestRender('L'); } if (o && 'plotsKeep' in o) { SV.plotsKeep = o.plotsKeep; requestRender('L'); } if (o && 'coarse' in o) { SV.coarse = o.coarse; requestRender('L'); } if (o && 'oneWalk' in o) { SV.oneWalk = o.oneWalk; requestRender('L'); } if (o && 'noValueFade' in o) { SV.noValueFade = o.noValueFade; requestRender('L'); } if (o && ['half', 'halfMs', 'halfLog', 'halfArrival', 'halfGross', 'halfArriveScrub', 'halfVisClear', 'halfBudget', 'halfMsOnce', 'halfGrossLone'].some((k) => k in o)) svHalfSet(o); if (o && 'glideSeams' in o) { SV.glideSeams = o.glideSeams; requestRender('L'); } if (o && 'restStaged' in o) { svRestStagedOff = o.restStaged === false; requestRender('L'); } if (o && 'landBranches' in o) { SV.landBranches = o.landBranches; requestRender('L'); } if (o && 'landPoleMs' in o) SV.landPoleMs = o.landPoleMs; if (o && 'landPoleStarts' in o) SV.landPoleStarts = o.landPoleStarts; if (o && 'glideFade' in o) { SV.glideFade = o.glideFade; requestRender('L'); } if (o && 'keyPoles' in o) { SV.keyPoles = o.keyPoles; requestRender('L'); } if (o && 'keyRamp' in o) { GLR.setFrontRamp(o.keyRamp !== false); requestRender('L'); } if (o && o.halt) { SV.anim = null; requestRender('L'); } if (o && 'glideCore' in o) { svClassicSet(o.glideCore); requestRender('L'); } if (o && 'wallE' in o) { svLandWallE = o.wallE == null ? LAND_WALL_E_COPIES : o.wallE; requestRender('L'); } if (o && 'farCover' in o) { svLandFarCover = !!o.farCover; requestRender('L'); } if (o && 'tieBand' in o) { svTieBandSet = o.tieBand; requestRender('L'); } if (o && 'tieGlide' in o) { svTieGlideOn = !!o.tieGlide; requestRender('L'); } if (o && 'clock' in o) { SV.clock = o.clock > 0 ? +o.clock : null; GLR.sweepHold(!!SV.clock); GLR.carryPeelMoving(undefined, undefined, SV.clock || 0); } if (o && o.park != null) { SV.g.set(o.park); svLetGo(); } if (o && o.T != null) svSetT(o.T); if (o && o.scope) { svChoose('scope', o.scope); svPrestartSoon(300); svSync(); requestRender('L'); } if (o && o.surf) { svChoose('surf', o.surf); svPrestartSoon(300); svApply(); } if (o && 'holdJobs' in o) svJobsHoldSet(o.holdJobs); if (o && 'holdWarm' in o) svWarmHoldSet(o.holdWarm); if (o && 'lateHold' in o) svLateTest = !!o.lateHold; if (o && 'warmMask' in o) svWarmMaskOff = o.warmMask === false; if (o && 'warmMaskAll' in o) svWarmMaskAll = !!o.warmMaskAll; if (o && 'invUpWarm' in o) svWarmUpOff = o.invUpWarm === false; if (o && 'warmInv' in o) svInvWarmOffSet(!o.warmInv); if (o && 'holdLayer' in o) svLayerHold = !!o.holdLayer; if (o && 'holdInvLast' in o) svInvLastHold = !!o.holdInvLast; if (o && 'warmLines' in o) svWarmLinesOff = o.warmLines === false; if (o && 'warmOutlines' in o) svWarmOutlinesOff = o.warmOutlines === false; if (o && 'preWarm' in o) svSmWarmOff = o.preWarm === false; if (o && 'scopeWait' in o) svScopeWait = o.scopeWait !== false; if (o && 'warmLinesThrow' in o) svWarmLinesThrow = !!o.warmLinesThrow; if (o && 'warmLinesDelay' in o) svWarmLinesDelay = +o.warmLinesDelay || 0; if (o && 'seedOff' in o) { seedOff = !!o.seedOff; seedGen++; requestRender('L'); } if (o && o.seedRun != null) { for (let i = 0; i < SEED_TS.length; i++) glideSeedStep(o.seedRun); requestRender('L'); } if (o && o.frameStill) { const A = svMotion(); if (A && SV.clock) A.el = (A.el || 0) - SV.clock; requestRender('L'); } if (o && o.prestartInv) for (let k = 0; k < o.prestartInv; k++) svPrestartInv(); if (o && 'ahead' in o) svAheadTune(o.ahead); if (o && 'gate' in o) svGateOffSet(!o.gate); if (o && o.play != null) { if (o.play) svPlay(); else { svGateEnd(); svPause(true); } } if (o && 'loop' in o) svSetLoop(!!o.loop); if (o && o.order) svSetOrder(o.order); if (o && 'span' in o) SV.span = o.span && svAllOk(o.span[0], o.span[1]) ? { x0: o.span[0], x1: o.span[1] } : null; if (o && 'range' in o) { if (o.range) svSetRange(o.range[0], o.range[1], false); else svClearRange(); } return { get ready() { return svReady(null, true); }, on: true, plots: { drawn: svPlotsUse.drawn, rim: svPlotsUse.rim, kept: svPlotsUse.kept, held: svPlotsKey !== null }, half: svHalfHook(), svSpeed: S.sv ? S.sv.speed : null, homRange: homRange() ? [homRange().a, homRange().b] : null, play: !SV.play ? null : SV.play.slide ? 'slide' : 'glide', playRec: SV.play && !SV.play.slide ? { from: SV.play.from, to: SV.play.to, ms: SV.play.ms, t0: SV.play.t0, el: svElapsed(SV.play) } : null, rebased: SV.rebased || null, rebaseMinSpan: SV_REBASE_MIN_SPAN, loop: SV.loop, range: svRange(), i: SV.i, x: SV.g.x, sel: S.sel, all: svBetween().all, between: svBetween().map, span: SV.span ? { x0: SV.span.x0, x1: SV.span.x1, stepT: SV.span.stepT || null } : null, restored: SV.restored || null, fits: SV.fits, keyMargin: svKeyMarginSlot.v, homAll: homAll(), moving: svMoving() || svGateWaiting(), gating: svGateWaiting(), hand: svHandAlphas.slice(), speed: SV.speed, anim: SV.anim, T: svT(), scope: SV.scope, surf: SV.surf, adopted: SV.sig === svSigNow(), planes: svPlanes(), stage: leftStage(), main: S.view.main, paint: svPaint(), core: SV.core, classic: { on: svClassic.on, drawn: svClassic.drawn, fell: Object.assign({}, svClassic.fell), map: svClassic.map }, lColor: lColor(), solo: solo(), focus: S.focus, map: focusMap(), label: svLabel(), names: { title: svTitleParts(), call: svMapCall('text'), key: svKeyName() }, note: paneL.noteBox || null, paths: svPathsHook(), glide: svGlideRec, get ahead() { return svAheadHook(); }, get aheadCost() { return svAheadCostNow(); }, get aheadPlan() { return svAheadPlanHook(); }, get aheadProbe() { return svAheadProbeHook(); }, hold: svHoldB, rest: svRestRec, tieBand: svTieBand(), keyRamp: GLR.frontRamp, tieGlide: (b, u) => svGlideTie(b, u), poleK: (b) => svPoleTracks(b, svSheetKey(b).win).k, carryPre: svCarryPre, fix: SV.fix, pre: { last: svPreLast, drawn: svPreDrawn, res: svPreRes.size, gpu: svPreGpu, lp: svGlideRec && svGlideRec.path === 'mesh' ? svPreLpLast : null }, layerN: GLR.carryLayerState ? GLR.carryLayerState().n : 0, layerFading: GLR.carryLayerState ? GLR.carryLayerState().fading : false, layerMoved: GLR.carryLayerState ? GLR.carryLayerState().moved : false, resolved: GLR.carryResolveFrames ? GLR.carryResolveFrames() : 0, invWarm: svInvWarmKey === svInvKey() && !svInvJobs.length && !svInvFlushing, firstReady: svFirstReadyAt, idleMs: SV_WARM_IDLE_MS, invFlushing: svInvFlushing, get scopeHeld() { return svScopeLater.jobs.slice(); }, invKeyOk: svInvWarmKey === svInvKey(), seedOf: (b) => glideSeedHook(b), get invJobs() { return svInvJobs.slice(); }, invGens: { gen: svInvGen, steps: svInvStepGens.slice() }, get prestartPending() { return !!svPrestartTimer; }, get invGlides() { return svInvGlides().map((g) => [g.b, g.u]); }, invCap: SV_INV_WARM_MAX, landWarm: svWarmLandSig === svWarmLandKey(), maskWarm: { key: svWarmMaskKey(), done: svWarmMaskDone(), up: svWarmUpDone(), upAsked: svWarmUpAsked }, keyShort: svKeyShortWhy, restLayer: Object.assign({ warm: svRestLayerWarm.has(svRestLayerKey(svStage())) }, svRestLayerRec), restU: SV_REST_U, restUMin: SV_REST_U_MIN, win: (() => { const v = leftView(); return [v.cx, v.cy, v.s]; })() }; };
  // the description, ring and state a waiting control takes for a gauge of v (a share, or null: unknown), or for gauges
  // vs one after another ([v0, v1, ...], one look each), on a button apart from the page (svWaitLook): the wait's words
  // for a screen reader at any gauge, the unknown one included -> the last look's { desc, fill, wait }
  /** @type {any} */ (window).__cmwWaitSay = (v) => { const b = document.createElement('button'), vs = Array.isArray(v) ? v : [v], w = { btn: b, gauge: () => vs[0], fill: 0 }; for (const x of vs) { w.gauge = () => x; svWaitLook(w); } return { desc: b.getAttribute('aria-description'), fill: +b.style.getPropertyValue('--wait'), wait: b.dataset.wait }; };
  // (steps_glide_root_stop_cmd.js) how far (device px) shape id, a region of a later plane, is grown where it is drawn as a
  // fill (pullGrow, drawInverse's grow), at the left pane's dpr
  /** @type {any} */ (window).__cmwPullGrow = (id) => pullGrow(S.shapes.find((q) => q.id === id), paneL.dpr);
  // (#3232) the glide's prepared sheet keys, as its frame prepares them (invHomPath with the glide's own singular points,
  // svSheetKeyAt): how many singular points each holds, the principal sheet's first, then each copy's (svGlideSheets); null
  // off a glide or where a plan is not the inverse pass's
  /** @type {any} */ (window).__cmwGlideSing = () => {
    const g = svBetween();
    if (g.all || !(g.u > 0 && g.u < 1)) return null;
    const one = () => {
      const p = invHomPath(SV_ALL, 0, g.b, g.u, () => svSheetKeyAt(g.b, g.u).sing);
      return p && p.prep ? p.prep.sing.length : null;
    };
    return [one(), ...svGlideSheets(g.a, g.b).map((v) => svOnSheets(v, one))];
  };
  // (#363) the regions' display: their fill (always the phase for the user), grid lines, their step, chevrons, opacity
  // the loaded settings and ids, read back plain (a getter: the suites that load a saved state with a key left out or set oddly read what the load made of it)
  /** @type {any} */ (window).__cmwKeys = () => ({ alpha: S.alpha, meshN: S.meshN, nextId: S.nextId, shapeIds: S.shapes.map((s) => s.id), targetIds: S.targets.map((t) => t.id), shapeCi: S.shapes.map((s) => s.ci), shapeColor: S.shapes.map((s) => s.color || null), v3: !!S.v3, v4: !!S.v4, v5: !!S.v5, v6: !!S.v6, focus: S.focus });
  window.__cmwRegions = () => ({ pattern: S.pattern, lines: !!S.lines, patternScale: S.patternScale, chev: !!S.chev, alpha: S.alpha });
  window.__cmwState = () => ({ cam: { yaw: cam.yaw, pitch: cam.pitch, d: cam.dist / CAM3.dist, tx: cam.tx, ty: cam.ty }, camL: { yaw: camL.yaw, pitch: camL.pitch, d: camL.dist / CAML.dist, tx: camL.tx, ty: camL.ty }, view: Views.clean(S.view), dc: S.dc, landPlain: !!S.landPlain, wKey: !!S.wKey, focus: S.focus, morph: { open: morph.open, T: morph.T, playing: morph.playing }, targets: S.targets.length, hov: hov.list ? hov.list.map((r) => [r.z.re, r.z.im, r.mult]) : null, intPop: intPop ? intPop.id : null, sheets: S.sheets, height: S.height, meshN: S.meshN }); // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py)
  // A probe of the members the steps view's NEWT roots pass computes (GLR.newtRoots). __cmwNewtProbe() puts it on: each
  // pass drawn on screen then keeps its frame's st: not a prestart job's pass in its stand-in pane (st.warm), nor a
  // frame drawn off-screen (SV.offscreen: ahead of a glide, or for an export). A frame drawn ahead is shown later from
  // its bitmap without a pass, so while a glide plays from frames drawn ahead the probe keeps the last pass drawn on
  // screen; a suite that probes a playing glide pins the frame cost under which it plays live (__cmwSteps({ ahead: {
  // cost } })). __cmwNewtProbe(pts) draws a pass of that st again with a main that writes member 0 of the NEWT op as
  // the op's _roots lists it (its k[0], r[0]: the program the page compiles, with the page's chain data), reads that
  // target back and gives, for each [fx, fy] (fractions of the pass's width and height from the left and bottom), the
  // pixel's w, the GPU's member 0 there and the CPU's, Inverse's op.pre(w) member 0 of the plan's NEWT op: [{w, gpu:
  // [re, im] | null, cpu: [re, im] | null, t}]; null while its program compiles, [] before a pass was seen. The extra
  // pass is keyed apart from the page's own, so a frame's pass never takes it for the previous frame's
  {
    let last = null, on = false;
    const NONE_MIN = 1e37;
    /** @type {any} */ (window).__cmwNewtProbe = (pts) => {
      const gl = GLR.gl;
      if (!on) {
        on = true;
        const orig = GLR.newtRoots;
        GLR.newtRoots = function (st) { const r = orig.apply(this, arguments); if (r && r.state === 'drawn' && !st.probe && !st.warm && !SV.offscreen) last = { st, orig }; return r; };
      }
      if (!pts) return null;
      if (!last) return [];
      const { st, orig } = last, nr = st.inv.nr, c = +/uInv\[(\d+)\]\.x/.exec(nr.main)[1], P = `ix${nr.j}`;
      const main = `
void main() {
  vec2 f = gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw;
  vec2 w = uCenter + (f * uInvScale + uCenterLo);
  ixPixW = w; ixNrTexel = ivec2(gl_FragCoord.xy - uVp.xy);
  ${P}_roots(w, uInv[${c}].x, -1);
  o = vec4(${P}_k[0] ? ${P}_r[0] : vec2(3.0e38), 0.0, 0.0);
}
`;
      const W = Math.round(st.pw), H = Math.round(st.ph), draw = gl.drawArrays;
      let buf = null;
      gl.drawArrays = function (...a) { draw.apply(this, a); gl.readBuffer(gl.COLOR_ATTACHMENT0); buf = new Float32Array(4 * W * H); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, buf); };
      let r;
      try { r = orig.call(GLR, Object.assign({}, st, { probe: true, inv: Object.assign({}, st.inv, { key: st.inv.key + '|probe', nr: { j: nr.j, targets: 1, main } }) })); } finally { gl.drawArrays = draw; }
      if (r.state === 'pending') return null;
      if (r.state !== 'drawn' || !buf) return [];
      const v = st.view, k = 1 / (v.s * st.dpr), op = st.plan.ops.find((o) => o.kind === 'NEWT');
      return pts.map(([fx, fy]) => {
        const i = Math.min(W - 1, Math.floor(fx * W)), j = Math.min(H - 1, Math.floor(fy * H)), q = 4 * (j * W + i);
        const w = { re: v.cx + (i + 0.5 - W / 2) * k, im: v.cy + (j + 0.5 - H / 2) * k };
        const m0 = op && op.pre(w).find((m) => m.m === 0);
        return { w: [w.re, w.im], gpu: Math.abs(buf[q]) < NONE_MIN ? [buf[q], buf[q + 1]] : null, cpu: m0 ? [m0.u.re, m0.u.im] : null, t: st.t };
      });
    };
  }
  // TEST-HOOK

  // TEST-HOOK (dropped from the published page by build.py): the hooks before the app has started. They are set as the
  // bundle runs, but the page state S stays null until init(), which waits for DOMContentLoaded; a suite polls them right
  // after a load. While S is null each answers not-ready instead of reading it: __cmwSteps() { ready: { ready: false } },
  // the others null. Every __cmw* hook set by now is wrapped here: this file's and the files' before it, which the bundle
  // has run by now
  {
    const W = /** @type {any} */ (window), notReady = { __cmwSteps: () => ({ ready: { ready: false } }) };
    for (const k of Object.keys(W)) {
      const f = W[k];
      if (!k.startsWith('__cmw') || typeof f !== 'function') continue;
      W[k] = Object.assign(function (...a) { return S ? f.apply(this, a) : notReady[k] ? notReady[k]() : null; }, f);
    }
  }
  // TEST-HOOK
