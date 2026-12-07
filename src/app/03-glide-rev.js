  // ---------------- glides by series reversion (#1937): the tables of local inverses a glide's REV op reads ----------------
  // A step whose glide is a generic zoom (Γ: Funcs' gzoom, H_t = A_t ∘ f ∘ B_t) glides by a table of f's local inverses
  // (Reversion; the REV op that Inverse.homOps gives with revOf) once one covers the view, else by Newton's method (its
  // NEWT op), as before. The table is built in a web worker (src/revworker.js, whose text the bundle holds as
  // globalThis.CMW_REV_WORKER), never on the main thread; with no worker there is none.
  // - Its boxes: every plane shares the camera (S.srcView), so the window W = viewBox(S.srcView) is a frame's and its
  //   plane's. It is grown REV_GUARD times about its centre (Wg). S is the box of the zoom's centre p and the visible
  //   regions' box grown (revGrow: REV_EDGE times about its centre, and by at least a pixel's preimage spread): Inside
  //   regions a frame's preimages are the regions' points, so f's are the points t u + (1 − t) p, u in a region (the margin
  //   holds the points just outside one, whose coverage shades its edge). It is not the window's: far left of Γ's poles,
  //   and far from the real axis, its values crowd about 0, and their cells fill an index leaf. V is the box of A_t⁻¹(Wg) over REV_TS values of t from the zoom's t0 to 1 (A_t is
  //   affine: a box's corners bound its image), widened by the largest step of a corner's image between two of them. A
  //   region with no box (a complement) has no table: its glides keep Newton's method; with no region there is none.
  // - Its tolerance: REV_TOL px (the plane's pixel) times max(REV_T0, |z − p| / D), D the diagonal of S (the zoom path's:
  //   an error in a frame's z′ is divided by t, and t >= |z − p| / D where a frame's preimages reach z).
  // - It covers the view while W lies inside its Wg, the visible regions' grown box inside its S, and the view has not
  //   zoomed in past REV_ZOOM times its scale; while one for the view is built, it serves a view zoomed in up to
  //   revStaleZoom times its scale (REV_STALE_ZOOM, a table's error grows with the zoom): crisp lines, a little off. The
  //   steps view's key of the glides it makes ready names the table they take
  //   (svInvKey, glideRevKey), so a view that leaves or enters a table's cover plans them again (glideRevRest), and that
  //   asks for a table.
  // - One build at a time; a view that moves during one is built for when it lands.
  // - A table that lands is warmed before any glide uses it (revWarm): its number joins the steps view's key of the
  //   glides it makes ready (svInvKey, glideRevWarmKey), and those jobs alone (glideRevWarmJob) plan with it, so its
  //   program links and draws at an idle moment. The glides, and the Play gate that waits on their programs, go on with
  //   the table in use (revCur) or Newton's method meanwhile, so a press never waits on its link. Once the jobs are done
  //   and no glide is under way, it is taken into use (glideRevWarmed); with the thread parked between two planes the
  //   frame it replaces fades out over the new one (glideRevFade).
  // - Everywhere keeps the carried mesh: only the glides Inside regions ask for a table (invHomPath), and only the chain's
  //   first step's (whose input plane, z, holds the regions; a later step's glide keeps Newton's method).
  // glideRevOf(b) -> the table for built step b's glide, or null (and a build asked for); glideRevKey() -> the number of
  // that table while it covers the view, else 0 (the glide plans' caches name it, so a view that leaves the table plans
  // by Newton's method again)
  const REV_GUARD = 1.5, REV_EDGE = 1.5, REV_ZOOM = 2, REV_STALE_ZOOM = 100, REV_STALE_PX = 2, REV_TOL = 0.5, REV_T0 = 0.05, REV_TS = 1024, REV_K = 10, REV_STEPS = new Set(['gamma']);
  // (revFailed: the requests whose build failed or whose table does not fit the GPU, not asked for again)
  let revWorker = null, revCur = null, revWarm = null, revBusy = null, revWant = null, revSeq = 0, revWarming = false;
  const revFailed = new Set();
  // (the steps whose REV programs a warmed table has linked, each with what its glide's programs depend on besides the
  // table: the chain, the surface, the scope, the slider's T and the colour style, revLinkKey)
  const revLinked = new Set();
  const revLinkKey = (step) => [step, chainSig[nSteps()], SV.surf, SV.scope, svT(), S.dc].join('|');
  // (revOff: the test hook's switch, every glide by Newton's method as before; revLands, revTakes: the last tables landed
  // and taken into use, [id, whether a glide, a play or a scrub was under way], for the test hook)
  let revOff = false, revNoPrune = false;
  const revLands = [], revTakes = [];
  const revLog = (a, id) => { a.push([id, svGliding()]); if (a.length > 8) a.shift(); };
  // (whether box a, or no box, lies inside box B; the box of boxes bs, null ones left out)
  const revIn = (a, B) => !a || (a.x0 >= B.x0 && a.x1 <= B.x1 && a.y0 >= B.y0 && a.y1 <= B.y1);
  const revHull = (bs) => bs.reduce((h, b) => (!b ? h : !h ? Object.assign({}, b) : { x0: Math.min(h.x0, b.x0), x1: Math.max(h.x1, b.x1), y0: Math.min(h.y0, b.y0), y1: Math.max(h.y1, b.y1) }), null);
  // the box of the visible regions (null with none), or false where one has no box or lies in a later plane than z (the
  // table is of the chain's first step, whose input plane is z); kept for the same regions (revAreasLast: their shapeKeys)
  let revAreasLast = null;
  function revAreas() {
    const xs = visibleAreas(), sig = xs.map((x) => `${shapeKey(x)}${shapeStage(x)}`).join('|');
    if (revAreasLast && revAreasLast.sig === sig) return revAreasLast.box;
    const bs = [];
    let box = null;
    for (const x of xs) {
      let b = null;
      try { b = shapeStage(x) ? null : Region.bboxOf(x); } catch (e) { b = null; }
      if (!b) { box = false; break; }
      bs.push(b);
    }
    if (box !== false) box = revHull(bs);
    revAreasLast = { sig, box };
    return box;
  }
  // (box A grown for a table at scale s: REV_EDGE times about its centre, and by at least a pixel's preimage spread at a
  // fold of f, √(2 px / |f″|) with |f″| about 1, and a few pixels: the points just outside a region whose coverage shades
  // its edge)
  const revGrow = (A, s) => {
    const m = Math.sqrt(2 / s) + 4 / s, ex = Math.max(((A.x1 - A.x0) / 2) * (REV_EDGE - 1), m), ey = Math.max(((A.y1 - A.y0) / 2) * (REV_EDGE - 1), m);
    return { x0: A.x0 - ex, x1: A.x1 + ex, y0: A.y0 - ey, y1: A.y1 + ey };
  };
  const revViewIn = (r, zoom = REV_ZOOM) => { const A = revAreas(); return revIn(viewBox(S.srcView), r.Wg) && S.srcView.s <= r.scale * zoom && A !== false && (!A || revIn(revGrow(A, S.srcView.s), r.S)); };
  // (the table a plan takes at the moment it is made: the warming one inside the warm jobs, else the one in use, while it
  // covers the view)
  const revFor = () => {
    if (revOff || !S.srcView || !(S.srcView.s > 0)) return null;
    if (revWarming && revWarm && revViewIn(revWarm)) return revWarm;
    if (revCur && revViewIn(revCur)) return revCur;
    // (a view zoomed in past the table's cover, a table for it asked for and not yet in: the table in use draws the frames
    // meanwhile, lines crisp and a little off, in the place of the colour layer scaled up, whose lines are soft)
    return revCur && (revBusy || revWant) && revViewIn(revCur, revStaleZoom(revCur)) ? revCur : null;
  };
  // the zoom, in times its scale, that the table in use serves while one for the view is built, never under REV_ZOOM: at most
  // REV_STALE_ZOOM, fewer where either of two errors would pass REV_STALE_PX px at the zoom (one constant for both): the
  // table's largest checked error (maxErr of its tolerance, REV_TOL px at its own scale, Reversion.build's stats; its check
  // points sample each cell, so it estimates the error and does not bound it) and the blend's below the zoom's t0 (revBlend:
  // its bound grows with the zoom too). REV_ZOOM while the blend or the error is not yet known (a plan sets the first).
  // REV_STALE_ZOOM is held by 'held at u = 0.9 and zoomed in 100 times at the disc's rim' (steps_glide_rev_cmd.js)
  const revStaleZoom = (r) => {
    if (r.tab.blend === undefined || !(r.maxErr >= 0)) return REV_ZOOM;
    let z = Math.min(REV_STALE_ZOOM, REV_STALE_PX / (REV_TOL * r.maxErr));
    if (r.tab.blend) z = Math.min(z, REV_STALE_PX / (0.25 * r.drift.dp * r.drift.d * r.scale));
    return Math.max(REV_ZOOM, z);
  };
  const glideRevKey = () => { const r = revFor(); return r ? r.id : 0; };
  // (whether a table for the view is being built: a frame drawn now would be drawn without it)
  const glideRevPending = () => !revOff && !!revBusy && revViewIn(revBusy);
  // (the warming table's number, else the one in use's, marked where it does not cover the view)
  const glideRevWarmKey = () => { const r = revOff ? null : revWarm || revCur; return r ? `${r.id}${revViewIn(r) ? '' : '~'}` : 0; };
  // f() run as a warm job of the steps view's: its plans take the warming table
  const glideRevWarmJob = (f) => { revWarming = true; try { return f(); } finally { revWarming = false; } };
  function revWorkerOf() {
    if (revWorker !== null) return revWorker;
    const src = /** @type {any} */ (globalThis).CMW_REV_WORKER;
    try { revWorker = typeof src === 'string' && typeof Worker === 'function' ? new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) : false; } catch (e) { revWorker = false; }
    if (revWorker) revWorker.onmessage = revLanded;
    return revWorker;
  }
  // the view's request for step b: {step, W, Wg, A (the regions' box), Ae (A grown, revGrow), scale, S, V, tol, key}, or
  // null (no region, or one with no box); the last one is kept for the same step, view and regions (revAskLast)
  let revAskLast = null;
  function revAsk(b) {
    const A = revAreas();
    if (!A) return null;
    const W = viewBox(S.srcView), s = S.srcView.s, nd = b.natData, p = nd.p, fp = nd.fp;
    const memo = [W.x0, W.x1, W.y0, W.y1, s, A.x0, A.x1, A.y0, A.y1].join('|');
    if (revAskLast && revAskLast.b === b && revAskLast.memo === memo) return revAskLast.q;
    const cx = (W.x0 + W.x1) / 2, cy = (W.y0 + W.y1) / 2, hw = ((W.x1 - W.x0) / 2) * REV_GUARD, hh = ((W.y1 - W.y0) / 2) * REV_GUARD;
    const Wg = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
    const Ae = revGrow(A, s), Sb = revHull([Ae, { x0: p.re, x1: p.re, y0: p.im, y1: p.im }]);
    const V = Object.assign({}, Wg), corners = [[Wg.x0, Wg.y0], [Wg.x1, Wg.y0], [Wg.x0, Wg.y1], [Wg.x1, Wg.y1]], last = [];
    let stride = 0;
    for (let i = 0; i < REV_TS; i++) {
      // (t from t0 to 1, closer together near t0, where A_t⁻¹ moves fastest)
      const t = nd.t0 * Math.pow(1 / nd.t0, i / (REV_TS - 1)), k = CX.scale(CX.exp(CX.scale(nd.ll, t - 1)), 1 / t), c = CX.add(CX.scale(p, 1 - t), CX.scale(fp, t));
      corners.forEach(([x, y], j) => {
        const v = CX.add(fp, CX.div(CX.sub(CX.C(x, y), c), k));
        V.x0 = Math.min(V.x0, v.re); V.x1 = Math.max(V.x1, v.re); V.y0 = Math.min(V.y0, v.im); V.y1 = Math.max(V.y1, v.im);
        if (last[j]) stride = Math.max(stride, CX.abs(CX.sub(v, last[j])));
        last[j] = v;
      });
    }
    V.x0 -= stride; V.x1 += stride; V.y0 -= stride; V.y1 += stride;
    const tol = { px: REV_TOL / s, p: [p.re, p.im], D: Math.hypot(Sb.x1 - Sb.x0, Sb.y1 - Sb.y0), t0: REV_T0 };
    const key = [b.def.id, Wg.x0, Wg.x1, Wg.y0, Wg.y1, s, A.x0, A.x1, A.y0, A.y1].join('|');
    const q = { step: b.def.id, W, Wg, A, Ae, scale: s, S: Sb, V, tol, key };
    revAskLast = { b, memo, q };
    return q;
  }
  const revCovers = (r, q, zoom = REV_ZOOM) => !!r && r.step === q.step && revIn(q.W, r.Wg) && revIn(q.Ae, r.S) && q.scale <= r.scale * zoom;
  function revStart(q) {
    const w = revWorkerOf();
    if (!w) return;
    revBusy = Object.assign({ id: ++revSeq, t0: performance.now() }, q);
    const m = { id: revBusy.id, step: q.step, S: q.S, V: q.V, tol: q.tol, K: REV_K, prune: !revNoPrune };
    if (revHold) revHeld = m;
    else w.postMessage(m);
  }
  function revLanded(e) {
    const d = e.data, q = revBusy;
    if (!q || d.id !== q.id) return;
    revBusy = null;
    if (d.error || d.failed) revFailed.add(q.key);
    else {
      revLog(revLands, q.id);
      const tab = Reversion.fromPacked(d.packed);
      tab.gpu = d.gpu;
      if (revWarm) { GLR.revFree(revWarm.tab); revWarm = null; }
      const r = Object.assign({ tab, ms: d.ms, cells: d.cells, maxErr: d.maxErr }, q);
      // (a step whose REV programs a table has linked, in this chain and look, takes the next at once: they read a table
      // through their uniforms and its two textures alone, so the programs are the same. Else the steps view's warm jobs
      // are queued again, svInvKey naming the warming table; with none to run it is taken at once)
      // (under a glide, a play or a scrub it waits as the warming table, taken in at the next frame with nothing moving:
      // glideRevRest)
      if (revLinked.has(revLinkKey(q.step)) && !svGliding()) revTakeIn(r);
      else { revWarm = r; if (!revLinked.has(revLinkKey(q.step))) svPrestartInv(); }
    }
    if (revWant) { const n = revWant; revWant = null; if (!revCovers(revWarm || revCur, n)) revStart(n); }
  }
  // table r taken into use; parked between two planes, the frame on the page, drawn without it at the thread's place and
  // the view (revPageKey), fades out over its (glideRevFade)
  function revTakeIn(r) {
    revLog(revTakes, r.id);
    if (revCur) GLR.revFree(revCur.tab);
    revCur = r;
    if (svParked() && paneL && paneL.pw && revPageKey === revFadeKey(paneL)) {
      revFadeCv = svCanvas(revFadeCv, paneL);
      revFadeCv.getContext('2d').drawImage(paneL.ctx.canvas, 0, 0);
      revFade = { id: r.id, key: revFadeKey(paneL), t0: null, alphas: [] };
    }
    requestRender('L');
  }
  // the warming table taken into use, once the steps view's warm jobs for it are done and no glide, play or scrub is under
  // way; its step's REV programs are then linked (revLinked)
  function glideRevWarmed() {
    if (!revWarm || svGliding() || svInvWarmKey !== svInvKey() || svInvJobs.length || svInvFlushing) return;
    const r = revWarm;
    revWarm = null;
    revLinked.add(revLinkKey(r.step));
    revTakeIn(r);
    // (the jobs just run planned with it: the glides the key now names are the ones made ready)
    svInvWarmKey = svInvKey();
  }
  // A table taken into use while the thread is parked between two planes changes the frame there at once (Newton's method
  // drew it, missing preimages where the table finds them): the frame it replaces fades out over REV_FADE_MS above the
  // new one's colour and outlines, under its points and labels (svRenderMoving), while the thread, the camera and the
  // pane stay as they were; only on the page's pane (paneL), not on a frame drawn off the page (svProxy's: the render-ahead
  // frames and their probes, a d/dz glide's ends). revFade: {id (the table taken into use), key, t0 (its first frame's
  // time), alphas (the opacities drawn, as drawn, for the test hook)}; the copy (revFadeCv) is let go when it ends
  const REV_FADE_MS = 400;
  // (revPageKey: the thread's place, the view and the pane of the frame on the page when it is one parked between two
  // planes, else null)
  let revFade = null, revFadeCv = null, revFadeLast = null, revPageKey = null;
  const revFadeKey = (pane) => [SV.g.x, S.srcView.cx, S.srcView.cy, S.srcView.s, pane.pw, pane.ph].join('|');
  function glideRevFade(pane) {
    if (pane !== paneL) return;
    revPageKey = svParked() ? revFadeKey(pane) : null;
    const f = revFade;
    if (!f) return;
    const now = performance.now();
    if (f.t0 === null) f.t0 = now;
    const a = 1 - (now - f.t0) / REV_FADE_MS;
    if (a <= 0 || f.key !== revFadeKey(pane) || !svParked()) { revFadeLast = { id: f.id, alphas: f.alphas }; revFade = null; revFadeCv = null; return; }
    svFadeOver(pane, revFadeCv, a);
    f.alphas.push(a);
    requestRender('L');
  }
  // canvas cv (svCanvas's, the pane's size in device pixels) drawn over the pane at opacity alpha: the frame a table
  // replaces faded over its (glideRevFade), and plane b's picture over plane a's in the steps view's jump (svJump)
  function svFadeOver(pane, cv, alpha) {
    pane.ctx.save(); pane.ctx.setTransform(1, 0, 0, 1, 0, 0); pane.ctx.globalAlpha = alpha; pane.ctx.drawImage(cv, 0, 0); pane.ctx.restore();
  }
  // (each frame of the steps view's: on the page's pane, the last frame's colour layer's record kept as revColLast for
  // glideRevAwait and made again by this frame (glideRevKeep); a linked step's table that landed while something moved
  // taken in once nothing does; Inside regions, at rest with the glides made ready under another key, as after a view
  // that leaves or enters a table's cover, they are made ready again, and their plans ask for a table)
  function glideRevRest(pane) {
    if (pane === paneL) { revColLast = revColV; revColV = null; revPageKey = null; }
    if (revWarm && revLinked.has(revLinkKey(revWarm.step)) && !svGliding()) { const r = revWarm; revWarm = null; revTakeIn(r); }
    if (SV.scope !== 'in' || svMoving() || svInvJobs.length || svInvFlushing || svInvWarmKey === null || svInvWarmKey === svInvKey()) return;
    svPrestartInv();
  }
  // whether built step b's glide is one REV draws: a step REV_STEPS names whose homotopy is a zoom (with REV off, the
  // hook's, Newton's method draws it instead, as REV's reference)
  const revStep = (b) => !!(b && b.def && REV_STEPS.has(b.def.id) && b.nat && b.nat.kind === 'gzoom');
  // whether the glide from plane a into plane k is REV's to draw once its table is there: Inside regions, z to plane 1,
  // through a step revStep takes (skel: the glide's skeleton, invHomSkeleton(a, k), when the caller has it). Its plans
  // ask glideRevOf for the table, and its frames are REV's or wait for the table (glideRevAwait); Newton's with REV off
  const glideRevServes = (a, k, skel) => SV.scope === 'in' && a === 0 && k === 1
    && revStep((skel || invHomSkeleton(a, k) || [])[0]);
  // whether a frame of the glide into plane k keeps the carried mesh, its reason put in why.r: its inverse paths
  // (paths, svInvPaths') hold a Newton op with neither seeds nor every root (invUnseeded: no walks back from the step's
  // own exact ops at t = 1, no root count), which finds two of H_t's points over w, not the front one of all that
  // Everywhere asks for (all) nor every one of a region's; but a step's glide that REV draws once its table is there
  // keeps its path, which waits for the table (glideRevServes). span: an All-at-once glide's, which REV never draws
  function glideMeshWhy(k, paths, all, span, why) {
    if (!paths.some(invUnseeded) || (!all && !span && glideRevServes(k - 1, k))) return false;
    why.r = `${all ? 'Everywhere' : 'a region'} under a Newton inverse with neither seeds nor every root`;
    return true;
  }
  function glideRevOf(b) {
    if (revOff || !revStep(b) || !b.natData || !S.srcView || !(S.srcView.s > 0)) return null;
    const q = revAsk(b);
    if (!q) return null;
    if (!revCovers(revCur, q) && !revCovers(revWarm, q) && !revFailed.has(q.key)) {
      if (!revBusy) revStart(q);
      else if (!revCovers(revBusy, q)) revWant = q;
    }
    const r = revFor();
    if (r && r.tab.blend === undefined) r.tab.blend = revBlend(r, b);
    return r && revCovers(r, q, revStaleZoom(r)) ? r.tab : null;
  }
  // Whether table r draws the frames of step b's glide below its zoom's t0 (InvOps.opBlend, Inverse.homOps), {box: its
  // S, d, dp: the bounds below} or null (Newton's method draws them): there the path is H_t = (1 − s) id + s G, G the
  // zoom at t0 and s = t / t0, and the blend's member is within s (1 − s) |d′| |d| ≤ ¼ |d′| |d| of H_t's, d = G − id.
  // Reversion.drift bounds |d| and |d′| over the preimages in S (whose values lie within |d| of it: a bound D0 that the
  // bound found keeps); with |d′| < 1 there is at most one there, H_t's own. The table blends where that is at most
  // REV_BLEND_PX px at the most it is zoomed in (REV_ZOOM times its scale)
  const REV_BLEND_PX = 0.25;
  function revBlend(r, b) {
    const { p, fp, ll, t0 } = b.natData, Y = r.tab.S, k = CX.scale(CX.exp(CX.scale(ll, t0 - 1)), 1 / t0), c0 = CX.sub(CX.add(CX.scale(p, 1 - t0), CX.scale(fp, t0)), CX.mul(k, fp));
    const yc = CX.C((Y.x0 + Y.x1) / 2, (Y.y0 + Y.y1) / 2), hd = Math.hypot(Y.x1 - Y.x0, Y.y1 - Y.y0) / 2;
    let D0 = hd / 16, dr = null;
    for (let i = 0; i < 4 && !(dr && dr.d <= D0); i++) {
      if (dr) D0 = 1.25 * dr.d;
      dr = Reversion.drift(r.tab.packed, { alpha: k, beta: c0, gamma: 1 / t0, delta: CX.scale(p, 1 - 1 / t0), q: CX.div(CX.sub(yc, c0), k), rq: (hd + D0) / CX.abs(k), Y });
      if (!dr) return null;
    }
    r.drift = dr;
    return dr.d <= D0 && dr.dp < 1 && 0.25 * dr.dp * dr.d * r.scale * REV_ZOOM <= REV_BLEND_PX ? { box: Y, d: dr.d, dp: dr.dp } : null;
  }
  // the test hook's view: {key (glideRevKey), cur and warm ({id, step, ms, cells, S}: the table in use and one being warmed),
  // busy (a build under way), failed (the requests not asked for again), off, fading (a fade under way, glideRevFade),
  // fade ({id: the table it led to, alphas: the opacities drawn}, the one under way or the last one's), awaiting (a parked
  // frame waiting while its table is built, glideRevAwait), awaitN (the frames so drawn) and jobs (the
  // steps view's warm jobs: warm, made ready under the key in force, and left, still queued), lands and takes (revLands,
  // revTakes)}; o.off: every
  // glide by Newton's method; o.hold: a build asked for is held, its message not sent, until o.hold is false; o.prune: false,
  // the tables built from then on keep their index unpruned (Reversion's prune), the ones in use and warming let go; o.maxErr:
  // the table in use's checked error set (cur.maxErr, and cur.staleZoom, the zoom it serves, follow)
  function glideRevHook(o) {
    if (o && 'off' in o) { revOff = !!o.off; requestRender('L'); }
    if (o && 'prune' in o) { revNoPrune = !o.prune; for (const r of [revCur, revWarm]) if (r) GLR.revFree(r.tab); revCur = revWarm = null; requestRender('L'); }
    // (the table in use's checked error set, to see the zoom it serves follow it)
    if (o && 'maxErr' in o && revCur) { revCur.maxErr = o.maxErr; requestRender('L'); }
    // (a held build let go starts then: the wait's bound and its cap count from it)
    if (o && 'hold' in o) { revHold = !!o.hold; if (!revHold && revHeld && revWorker) { if (revBusy) revBusy.t0 = performance.now(); if (revAwait) revAwait.t0 = performance.now(); revWorker.postMessage(revHeld); revHeld = null; } }
    const sum = (r) => (r ? { id: r.id, step: r.step, ms: Math.round(r.ms), cells: r.cells, refs: r.tab.packed.refs.length, S: r.S, blend: r.tab.blend === undefined ? null : !!r.tab.blend, drift: r.drift || null, scale: r.scale, maxErr: r.maxErr === undefined ? null : r.maxErr, staleZoom: revStaleZoom(r) } : null);
    return { key: glideRevKey(), cur: sum(revCur), warm: sum(revWarm), busy: !!revBusy, failed: [...revFailed], off: revOff, fading: !!revFade, fade: revFade ? { id: revFade.id, alphas: revFade.alphas } : revFadeLast, awaiting: !!revAwait, awaitN: revAwaitN, jobs: { warm: svInvWarmKey === svInvKey(), left: svInvJobs.length }, lands: revLands.slice(), takes: revTakes.slice(), awaitWhy: revAwaitWhy };
  }
