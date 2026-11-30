  // ---------------- glides by series reversion (#1937): the tables of local inverses a glide's REV op reads ----------------
  // A step whose glide is a generic zoom (Γ: Funcs' gzoom, H_t = A_t ∘ f ∘ B_t) glides by a table of f's local inverses
  // (Reversion; the REV op that Inverse.homOps gives with revOf) once one covers the view, else by Newton's method (its
  // NEWT op), as before. The table is built in a web worker (src/revworker.js, whose text the bundle holds as
  // globalThis.CMW_REV_WORKER), never on the main thread; with no worker there is none.
  // - Its boxes: every plane shares the camera (S.srcView), so the window W = viewBox(S.srcView) is a frame's and its
  //   plane's. It is grown REV_GUARD times about its centre (Wg); S is the box of Wg and the zoom's centre p (a frame's
  //   points z = t u + (1 − t) p, u in Wg), V the box of A_t⁻¹(Wg) over REV_TS values of t from the zoom's t0 to 1 (A_t is
  //   affine: a box's corners bound its image).
  // - Its tolerance: REV_TOL px (the plane's pixel) times max(REV_T0, |z − p| / D), D the diagonal of S (the zoom path's:
  //   an error in a frame's z′ is divided by t, and t >= |z − p| / D where a frame's preimages reach z).
  // - It covers the view while W lies inside its Wg and the view has not zoomed in past REV_ZOOM times its scale.
  // - One build at a time; a view that moves during one is built for when it lands. A table that lands is taken at rest
  //   (no glide under way: a glide never changes its op mid-way), and its number joins the steps view's key of the
  //   glides it makes ready (svInvKey), so its program links and draws at an idle moment before a press uses it.
  // glideRevOf(b) -> the table for built step b's glide, or null (and a build asked for); glideRevKey() -> the number of
  // the table in use while it covers the view, else 0 (the glide plans' caches and svInvKey name it, so a view that leaves
  // the table plans by Newton's method again)
  const REV_GUARD = 1.5, REV_ZOOM = 2, REV_TOL = 0.5, REV_T0 = 0.05, REV_TS = 48, REV_K = 10, REV_STEPS = new Set(['gamma']);
  // (revFailed: the requests whose build failed or whose table does not fit the GPU, not asked for again)
  let revWorker = null, revCur = null, revNext = null, revBusy = null, revWant = null, revSeq = 0;
  const revFailed = new Set();
  // (revOff: the test hook's switch, every glide by Newton's method as before)
  let revOff = false;
  const revViewIn = (r) => { const W = viewBox(S.srcView); return W.x0 >= r.Wg.x0 && W.x1 <= r.Wg.x1 && W.y0 >= r.Wg.y0 && W.y1 <= r.Wg.y1 && S.srcView.s <= r.scale * REV_ZOOM; };
  const glideRevKey = () => (!revOff && revCur && S.srcView && S.srcView.s > 0 && revViewIn(revCur) ? revCur.id : 0);
  function revWorkerOf() {
    if (revWorker !== null) return revWorker;
    const src = /** @type {any} */ (globalThis).CMW_REV_WORKER;
    try { revWorker = typeof src === 'string' && typeof Worker === 'function' ? new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) : false; } catch (e) { revWorker = false; }
    if (revWorker) revWorker.onmessage = revLanded;
    return revWorker;
  }
  // the view's request for step b: {step, Wg, scale, S, V, tol, key}
  function revAsk(b) {
    const W = viewBox(S.srcView), s = S.srcView.s, nd = b.natData, p = nd.p, fp = nd.fp;
    const cx = (W.x0 + W.x1) / 2, cy = (W.y0 + W.y1) / 2, hw = ((W.x1 - W.x0) / 2) * REV_GUARD, hh = ((W.y1 - W.y0) / 2) * REV_GUARD;
    const Wg = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh };
    const Sb = { x0: Math.min(Wg.x0, p.re), x1: Math.max(Wg.x1, p.re), y0: Math.min(Wg.y0, p.im), y1: Math.max(Wg.y1, p.im) };
    const V = Object.assign({}, Wg), corners = [[Wg.x0, Wg.y0], [Wg.x1, Wg.y0], [Wg.x0, Wg.y1], [Wg.x1, Wg.y1]];
    for (let i = 0; i < REV_TS; i++) {
      // (t from t0 to 1, closer together near t0, where A_t⁻¹ moves fastest)
      const t = nd.t0 * Math.pow(1 / nd.t0, i / (REV_TS - 1)), k = CX.scale(CX.exp(CX.scale(nd.ll, t - 1)), 1 / t), c = CX.add(CX.scale(p, 1 - t), CX.scale(fp, t));
      for (const [x, y] of corners) {
        const v = CX.add(fp, CX.div(CX.sub(CX.C(x, y), c), k));
        V.x0 = Math.min(V.x0, v.re); V.x1 = Math.max(V.x1, v.re); V.y0 = Math.min(V.y0, v.im); V.y1 = Math.max(V.y1, v.im);
      }
    }
    const tol = { px: REV_TOL / s, p: [p.re, p.im], D: Math.hypot(Sb.x1 - Sb.x0, Sb.y1 - Sb.y0), t0: REV_T0 };
    return { step: b.def.id, W, Wg, scale: s, S: Sb, V, tol, key: [b.def.id, Wg.x0, Wg.x1, Wg.y0, Wg.y1, s].join('|') };
  }
  const revCovers = (r, q) => !!r && r.step === q.step && q.W.x0 >= r.Wg.x0 && q.W.x1 <= r.Wg.x1 && q.W.y0 >= r.Wg.y0 && q.W.y1 <= r.Wg.y1 && q.scale <= r.scale * REV_ZOOM;
  function revStart(q) {
    const w = revWorkerOf();
    if (!w) return;
    revBusy = Object.assign({ id: ++revSeq }, q);
    w.postMessage({ id: revBusy.id, step: q.step, S: q.S, V: q.V, tol: q.tol, K: REV_K });
  }
  function revLanded(e) {
    const d = e.data, q = revBusy;
    if (!q || d.id !== q.id) return;
    revBusy = null;
    if (d.error || d.failed) revFailed.add(q.key);
    else {
      const tab = Reversion.fromPacked(d.packed);
      tab.gpu = d.gpu;
      if (revNext && revNext.tab !== (revCur && revCur.tab)) GLR.revFree(revNext.tab);
      revNext = Object.assign({ tab, ms: d.ms, cells: d.cells }, q);
      // (taken now when no glide is under way; a glide's end, or the next call at rest, takes it otherwise)
      if (!SV.anim) revArm();
    }
    if (revWant) { const n = revWant; revWant = null; if (!revCovers(revNext || revCur, n)) revStart(n); }
  }
  // the landed table taken into use: the steps view's glides are made ready again with it (svInvKey names it)
  function revArm() {
    if (!revNext) return;
    if (revCur && revCur.tab !== revNext.tab) GLR.revFree(revCur.tab);
    revCur = revNext; revNext = null;
    requestRender('L');
  }
  function glideRevOf(b) {
    if (revOff || !b || !b.def || !REV_STEPS.has(b.def.id) || !b.nat || b.nat.kind !== 'gzoom' || !b.natData || !S.srcView || !(S.srcView.s > 0)) return null;
    if (revNext && !SV.anim) revArm();
    const q = revAsk(b);
    if (!revCovers(revCur, q) && !revCovers(revNext, q) && !revFailed.has(q.key)) {
      if (!revBusy) revStart(q);
      else if (!revCovers(revBusy, q)) revWant = q;
    }
    return revCovers(revCur, q) ? revCur.tab : null;
  }
  // the test hook's view: {key (glideRevKey), cur and next ({id, step, ms, cells}: the table in use and one waiting to be
  // taken), busy (a build under way), failed (the requests not asked for again), off}; o.off: every glide by Newton's method
  function glideRevHook(o) {
    if (o && 'off' in o) { revOff = !!o.off; requestRender('L'); }
    const sum = (r) => (r ? { id: r.id, step: r.step, ms: Math.round(r.ms), cells: r.cells } : null);
    return { key: glideRevKey(), cur: sum(revCur), next: sum(revNext), busy: !!revBusy, failed: [...revFailed], off: revOff };
  }
