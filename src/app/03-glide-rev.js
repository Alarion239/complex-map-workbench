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
  //   zoomed in past REV_ZOOM times its scale. The steps view's key of the glides it makes ready names the table they take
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
  const REV_GUARD = 1.5, REV_EDGE = 1.5, REV_ZOOM = 2, REV_TOL = 0.5, REV_T0 = 0.05, REV_TS = 1024, REV_K = 10, REV_STEPS = new Set(['gamma']);
  // (revFailed: the requests whose build failed or whose table does not fit the GPU, not asked for again)
  let revWorker = null, revCur = null, revWarm = null, revBusy = null, revWant = null, revSeq = 0, revWarming = false;
  const revFailed = new Set();
  // (the steps whose REV programs a warmed table has linked, each with what its glide's programs depend on besides the
  // table: the chain, the surface, the scope, the slider's T and the colour style, revLinkKey)
  const revLinked = new Set();
  const revLinkKey = (step) => [step, chainSig[nSteps()], SV.surf, SV.scope, svT(), S.dc].join('|');
  // (revOff: the test hook's switch, every glide by Newton's method as before; revLands, revTakes: the last tables landed
  // and taken into use, [id, whether a glide, a play or a scrub was under way], for the test hook)
  let revOff = false;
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
  const revViewIn = (r) => { const A = revAreas(); return revIn(viewBox(S.srcView), r.Wg) && S.srcView.s <= r.scale * REV_ZOOM && A !== false && (!A || revIn(revGrow(A, S.srcView.s), r.S)); };
  // (the table a plan takes at the moment it is made: the warming one inside the warm jobs, else the one in use, while it
  // covers the view)
  const revFor = () => {
    if (revOff || !S.srcView || !(S.srcView.s > 0)) return null;
    if (revWarming && revWarm && revViewIn(revWarm)) return revWarm;
    return revCur && revViewIn(revCur) ? revCur : null;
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
  const revCovers = (r, q) => !!r && r.step === q.step && revIn(q.W, r.Wg) && revIn(q.Ae, r.S) && q.scale <= r.scale * REV_ZOOM;
  function revStart(q) {
    const w = revWorkerOf();
    if (!w) return;
    revBusy = Object.assign({ id: ++revSeq, t0: performance.now() }, q);
    const m = { id: revBusy.id, step: q.step, S: q.S, V: q.V, tol: q.tol, K: REV_K };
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
      const r = Object.assign({ tab, ms: d.ms, cells: d.cells }, q);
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
  // time), alphas (the opacities drawn, for the test hook)}; the copy (revFadeCv) is let go when it ends
  const REV_FADE_MS = 400;
  // (revPageKey: the thread's place, the view and the pane of the frame on the page when it is one parked between two
  // planes, else null; revPageV the same as numbers {x, cx, cy, s, pw, ph}; revPageLast: the frame before's, as a frame is
  // drawn)
  let revFade = null, revFadeCv = null, revFadeLast = null, revPageKey = null, revPageV = null, revPageLast = null;
  const revFadeKey = (pane) => [SV.g.x, S.srcView.cx, S.srcView.cy, S.srcView.s, pane.pw, pane.ph].join('|');
  function glideRevFade(pane) {
    if (pane !== paneL) return;
    revPageKey = svParked() ? revFadeKey(pane) : null;
    revPageV = revPageKey && { x: SV.g.x, cx: S.srcView.cx, cy: S.srcView.cy, s: S.srcView.s, pw: pane.pw, ph: pane.ph };
    const f = revFade;
    if (!f) return;
    const now = performance.now();
    if (f.t0 === null) f.t0 = now;
    const a = 1 - (now - f.t0) / REV_FADE_MS;
    if (a <= 0 || f.key !== revFadeKey(pane) || !svParked()) { revFadeLast = { id: f.id, alphas: f.alphas }; revFade = null; revFadeCv = null; return; }
    svFadeOver(pane, revFadeCv, a);
    f.alphas.push(+a.toFixed(3));
    requestRender('L');
  }
  // A frame parked between plane z and the first step's plane, Inside regions, whose step's REV programs a table has
  // linked (revLinked), while the table for the view is built (a build takes about 0.1 s), for at most REV_AWAIT_MS from
  // the build's start: in place of a frame drawn by Newton's method, which can take seconds on a software renderer (Γ
  // zoomed out: 4.5 s) and is then replaced by the table's, the frame the page showed parked at the thread's place
  // (revPageV) is drawn again where the camera puts it, scaled and moved from its own view to the view (a zoom or a pan
  // during the wait moves it too; what it does not cover is the plane's paper), and its labels and points with it. Once
  // the table lands, its frame takes over through the fade of a table taken in (glideRevFade). With no such frame on the
  // page (the thread moved to its place during the wait) the page is kept as it is. The table asked for here, before any plan (glideRevOf) -> whether the
  // frame was drawn so (svRenderMoving draws nothing else). revAwait: {cv (the page's copy), v (its view)} while waiting;
  // revAwaitN: the frames so drawn (the test hook's). revHold, revHeld: the test hook's held build, its message not sent
  // and the wait unbounded until it is let go
  const REV_AWAIT_MS = 1500, REV_AWAIT_CAP = 3;
  let revAwait = null, revAwaitN = 0, revHold = false, revHeld = null, revAwaitWhy = null, revAwaitCapped = false;
  function glideRevAwait(pane) {
    // (revAwaitWhy, for the test hook: why the last parked frame on the page did not wait, or null)
    const on = (() => {
      if (pane !== paneL || SV.scope !== 'in' || !svParked() || revOff) return false;
      const g = svBetween(SV.g.x);
      if (g.a !== 0 || g.b !== 1) return false;
      const sk = invHomSkeleton(0, 1), st = sk && sk[0];
      if (!st || !st.def) return false;
      if (!revLinked.has(revLinkKey(st.def.id))) { revAwaitWhy = 'not linked'; return false; }
      if (glideRevOf(st)) { revAwaitWhy = null; return false; }
      // (the build under way covers the view, or the one asked for after it does: a pan or a zoom during the wait)
      revAwaitWhy = !revBusy ? 'no build' : !(revHold || performance.now() - revBusy.t0 <= REV_AWAIT_MS) ? 'bound' : !(revViewIn(revBusy) || (!!revWant && revViewIn(revWant))) ? 'view' : null;
      return !revAwaitWhy;
    })();
    // (a wait that builds go on renewing, under a pan or a zoom that does not stop, ends REV_AWAIT_CAP times REV_AWAIT_MS
    // after its first frame: the frames are then drawn as they are until the wait's conditions end, revAwaitCapped; not the
    // test hook's held build, whose wait lasts until it is let go)
    if (!on) { revAwait = null; revAwaitCapped = false; return false; }
    if (!revHold && (revAwaitCapped || (revAwait && performance.now() - revAwait.t0 > REV_AWAIT_CAP * REV_AWAIT_MS))) { revAwaitWhy = 'cap'; revAwaitCapped = true; revAwait = null; return false; }
    if (!revAwait) {
      const P = revPageLast;
      if (P && P.x === SV.g.x && P.pw === pane.pw && P.ph === pane.ph) {
        const cv = svCanvas(null, pane);
        cv.getContext('2d').drawImage(pane.ctx.canvas, 0, 0);
        revAwait = { cv, v: { cx: P.cx, cy: P.cy, s: P.s }, t0: performance.now() };
      } else revAwait = { cv: null, v: null, t0: performance.now() };
    }
    revAwaitN++;
    requestRender('L');
    // (no frame parked at the thread's place on the page, as after a scrub to it: the page is kept as it is, and the table's
    // frame replaces it as a frame at a new place does)
    if (!revAwait.cv) return true;
    // (a point at device pixel (x, y) of the copy, whose view is v0, is at (x k + dx, y k + dy) in the view's)
    const v0 = revAwait.v, v1 = S.srcView, k = v1.s / v0.s, w = pane.w, h = pane.h, d = pane.dpr;
    const dx = (w / 2 - (w / 2) * k + (v0.cx - v1.cx) * v1.s) * d, dy = (h / 2 - (h / 2) * k - (v0.cy - v1.cy) * v1.s) * d;
    pane.begin(TH.plane);
    pane.ctx.save(); pane.ctx.setTransform(1, 0, 0, 1, 0, 0);
    pane.ctx.drawImage(revAwait.cv, dx, dy, pane.pw * k, pane.ph * k);
    pane.ctx.restore();
    revPageKey = revFadeKey(pane);
    return true;
  }
  // (each frame of the steps view's: on the page's pane, the last frame's record kept as revPageLast for glideRevAwait and
  // made again by this frame; a linked step's table that landed while something moved taken in once nothing does;
  // Inside regions, at rest with the glides made ready under another key, as after a view that leaves or enters a
  // table's cover, they are made ready again, and their plans ask for a table)
  function glideRevRest(pane) {
    if (pane === paneL) { revPageLast = revPageV; revPageV = null; revPageKey = null; }
    if (revWarm && revLinked.has(revLinkKey(revWarm.step)) && !svGliding()) { const r = revWarm; revWarm = null; revTakeIn(r); }
    if (SV.scope !== 'in' || svMoving() || svInvJobs.length || svInvFlushing || svInvWarmKey === null || svInvWarmKey === svInvKey()) return;
    svPrestartInv();
  }
  function glideRevOf(b) {
    if (revOff || !b || !b.def || !REV_STEPS.has(b.def.id) || !b.nat || b.nat.kind !== 'gzoom' || !b.natData || !S.srcView || !(S.srcView.s > 0)) return null;
    const q = revAsk(b);
    if (!q) return null;
    if (!revCovers(revCur, q) && !revCovers(revWarm, q) && !revFailed.has(q.key)) {
      if (!revBusy) revStart(q);
      else if (!revCovers(revBusy, q)) revWant = q;
    }
    const r = revFor();
    return r && revCovers(r, q) ? r.tab : null;
  }
  // the test hook's view: {key (glideRevKey), cur and warm ({id, step, ms, cells, S}: the table in use and one being warmed),
  // busy (a build under way), failed (the requests not asked for again), off, fading (a fade under way, glideRevFade),
  // fade ({id: the table it led to, alphas: the opacities drawn}, the one under way or the last one's), awaiting (a parked
  // frame drawn from the page's while its table is built, glideRevAwait), awaitN (the frames so drawn) and jobs (the
  // steps view's warm jobs: warm, made ready under the key in force, and left, still queued), lands and takes (revLands,
  // revTakes)}; o.off: every
  // glide by Newton's method; o.hold: a build asked for is held, its message not sent, until o.hold is false
  function glideRevHook(o) {
    if (o && 'off' in o) { revOff = !!o.off; requestRender('L'); }
    // (a held build let go starts then: the wait's bound and its cap count from it)
    if (o && 'hold' in o) { revHold = !!o.hold; if (!revHold && revHeld && revWorker) { if (revBusy) revBusy.t0 = performance.now(); if (revAwait) revAwait.t0 = performance.now(); revWorker.postMessage(revHeld); revHeld = null; } }
    const sum = (r) => (r ? { id: r.id, step: r.step, ms: Math.round(r.ms), cells: r.cells, S: r.S } : null);
    return { key: glideRevKey(), cur: sum(revCur), warm: sum(revWarm), busy: !!revBusy, failed: [...revFailed], off: revOff, fading: !!revFade, fade: revFade ? { id: revFade.id, alphas: revFade.alphas } : revFadeLast, awaiting: !!revAwait, awaitN: revAwaitN, jobs: { warm: svInvWarmKey === svInvKey(), left: svInvJobs.length }, lands: revLands.slice(), takes: revTakes.slice(), awaitWhy: revAwaitWhy };
  }
