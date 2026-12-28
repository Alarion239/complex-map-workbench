  // ---------------- the steps view's render-ahead frames (#1339): a slow glide's frames drawn while the gate waits ----------------
  // the render-ahead frames' key (#1339): every input a glide frame's pixels depend on but its place, and the motion M whose
  // places the frames are drawn at (HomRange.aheadPlaces' from, to, ms and ease, and the span it glides): the chain and its
  // order, the camera and the pane, the theme, the colour and display options, the view's scope, surface, colour plane and
  // look, the shapes, the targets, the selection and the language (the frames hold the labels), and, in the frames' key only, the
  // phase palette (a frame's cost does not depend on it). Frames drawn ahead under another key are dropped. With M null, the chain's
  // frames whatever the motion (svAheadCost's)
  function svAheadKey(pane, M) {
    return JSON.stringify([chainSig[nSteps()], svStepsSig(), homAll(), S.srcView, pane.w, pane.h, pane.dpr, TH,
      S.dc, S.sectors, S.dcGrid, S.pattern, S.unit, S.sheets, S.outline, svOpacity(), SV.scope, SV.surf, svT(), SV.bare,
      hideStrokes, selected, S.shapes, S.targets, I18N.lang].concat(M ? [GLR.palette(), M.from, M.to, M.ms, M.eased, M.span] : []));
  }
  // A glide or a play whose frames cost more than AHEAD_MS to draw is drawn ahead, while the gate waits (svGated): frame k
  // of its schedule (HomRange.aheadPlaces: the place k·AHEAD_DT ms in, eased as svFrame eases a glide, linear as
  // svPlayFrame plays) is drawn off-screen as the screen draws it there (svRenderMoving) and kept as an ImageBitmap, and the
  // motion then shows frame floor(elapsed / AHEAD_DT) (HomRange.aheadIndex), one drawImage a frame (svAheadShow). A frame
  // is kept only when it is the exact frame at its own place: no hold, and between two planes the inverse pass's at its u.
  // One that is not is drawn again, at most AHEAD_TRIES times. What a motion does is decided from its chain's frame cost,
  // measured (svAheadProbe): the first motion of a chain plays live at once, as it would without frames ahead, and
  // AHEAD_PROBE of its frames are drawn off-screen in idle moments after it ends, their median kept (svAheadCost). A later
  // motion of the chain then decides at once (svAheadPlan): at most AHEAD_MS it plays live; past AHEAD_WAIT_MAX_MS to draw
  // its frames, or past the memory budget to keep them, it plays live and says why once a chain and reason, with the next
  // words the view says (svAheadTail); else the gate waits while its frames are drawn. The fill times itself against the
  // same wall clock, from its start: from its AHEAD_EARLY-th frame on it projects its end as the time so far with the rest of
  // its frames at the rate it has kept since its first (the redraws of rejected frames counted as they fall) and plays the
  // motion live at once when the projection ends past AHEAD_WAIT_MAX_MS; no frame is started that would end past it. A fill
  // that kept AHEAD_EARLY frames raises its chain's cost to its rate, and one that ends cut to at least its projected time over
  // its frames (svAheadFeed), so the chain's next motion plans from what a frame costs the page while it fills. Only on the
  // flat plane (the Stack's floor included: its frames are drawn flat, and the Stack's camera maps the one shown, stackFloor), without
  // reduced motion, and only for a motion started from rest (svGo, svPlay): a press during a motion, a scrub, a speed
  // change, a Split and an edit play live
  // (AHEAD_WAIT_MAX_MS: a press is held half a second at most; a motion whose frames would take longer to draw plays live)
  const AHEAD_DT = 1000 / 60, AHEAD_MS = 14, AHEAD_PROBE = 3, AHEAD_TRIES = 3, AHEAD_WAIT_MAX_MS = 500, AHEAD_EARLY = 6;
  // the gate's ahead part short of done until the last frame is made (svAheadPart); the longest a probe frame's GPU fence is
  // polled (ms); an idle moment's wait at most, and a timer's delay where the browser has no idle callback (ms)
  const AHEAD_PART_MAX = 0.99, AHEAD_FENCE_MAX_MS = 1000, AHEAD_IDLE_TIMEOUT_MS = 2000, AHEAD_IDLE_FALLBACK_MS = 50;
  // (a test hook's { ms, waitMs, cap, fenceMs, pre }, each of the first four in place of AHEAD_MS, AHEAD_WAIT_MAX_MS,
  // aheadBudget's and AHEAD_FENCE_MAX_MS when not null, and pre: false has the probe draw the frames of a glide svAheadExact
  // finds not exact; null in the app: svAheadTune. Its cost is set once, as the chain's: svAheadCost)
  let svAheadTest = null;
  const aheadTest = (k) => (svAheadTest && svAheadTest[k] != null ? svAheadTest[k] : null);
  const aheadMs = () => (aheadTest('ms') != null ? aheadTest('ms') : AHEAD_MS);
  const aheadWaitMs = () => (aheadTest('waitMs') != null ? aheadTest('waitMs') : AHEAD_WAIT_MAX_MS);
  // (how long the probe waits for a frame's fence: AHEAD_FENCE_MAX_MS, or the test hook's fenceMs)
  const aheadFenceMs = () => (aheadTest('fenceMs') != null ? aheadTest('fenceMs') : AHEAD_FENCE_MAX_MS);
  // the memory budget of a motion's frames (bytes): 256 MB, 512 MB where the browser reports 8 GB or more
  const aheadBudget = () => (aheadTest('cap') != null ? aheadTest('cap') : (/** @type {any} */ (navigator).deviceMemory >= 8 ? 512 : 256) * 2 ** 20);
  // the frames of the motion the gate waits on or plays: { M (from, to, ms, eased, span), key (svAheadKey), xs (the places),
  // N (the frames shown, 0..N−1: the motion ends at N), slots (by k: { bm, mf, cm, rec }), n (slots made), kept (each
  // slot made's glide path, kept when the slots go), tries (of the frame drawn next), state ('fill', 'done' or
  // 'live'), why (the reason it plays live: 'time', 'memory' or 'exact'; none when its frames
  // are cheap), t0 (the fill's start), t1 (its end, once 'done' or 'live'), ends (when each slot made was done), ckey (the chain's key, svAheadKey with no
  // motion), cv (the scratch canvas), busy (a slice is posted), A (the motion record it shows,
  // once it shows one), paused ({el, x}: the play paused on it), shown, rejects, live (frames the screen drew while it
  // filled) }; or null
  let svAhead = null;
  // a chain's frame cost (ms, by svAheadKey with no motion): its probe's median, raised by a fill that kept more of its
  // frames at a higher rate (svAheadFeed); and the reasons to play live said
  const svAheadCost = new Map(), svAheadSaid = new Set();
  // what the measured cost of M's chain says of motion M: null (not measured), 'live' (cheap: it plays live, as without
  // frames ahead), 'ahead' (its frames are drawn ahead), or the reason it plays live ('time', 'memory'). So a chain is
  // measured once: a later motion of it waits on no probe
  function svAheadPlan(M) {
    const c = svAheadCost.get(svAheadKey(paneL, null));
    if (c == null) return null;
    const N = Math.max(1, Math.ceil(M.ms / AHEAD_DT));
    return c <= aheadMs() ? 'live' : c * N > aheadWaitMs() ? 'time' : N * paneL.pw * paneL.ph * 4 > aheadBudget() ? 'memory' : 'ahead';
  }
  // whether motion M can be drawn ahead: on the flat plane, the Stack's floor included (its frames are the floor's flat
  // picture, which the Stack's camera maps as it shows them, so the camera is no part of their key)
  const svAheadCan = (M) => !!M && M.ms > 0 && stackAsFlat(() => svFlatSurf() && lFlat()) && !!GLR.ok && typeof OffscreenCanvas === 'function' && typeof MessageChannel === 'function' && !svReduced();
  function svAheadDrop() {
    const R = svAhead;
    svAhead = null;
    if (R) for (const s of R.slots) if (s && s.bm) s.bm.close();
  }
  // Whether motion M's frames are the inverse pass's at its places, so a fill of them can keep them: its planned places
  // (HomRange.aheadPlaces) every AHEAD_EXACT_STRIDE-th, and its last, each between two planes (its frames at rest are judged
  // at rest) taking the inverse pass's paths there (svHomPaths: what the screen's frame draws by, svCarryExactHom). A motion
  // that does not is played live at once: a fill of it would draw its frames up to the first that is not exact and then
  // play live anyway (svAheadFrame's 'exact'). A glide known not to be exact (svAheadInexact: a probe drew its frames and gave
  // up, or this check found a place without the paths) is not checked again; a motion found exact is kept for its key
  // (svAheadKey), as the gate asks again every poll. A motion found not exact goes into svAheadInexact only once the chain is
  // prepared (svReady: its programs linked, its jobs done), as a GPU layer or a program not up yet answers no paths that a
  // later poll finds
  const AHEAD_EXACT_STRIDE = 6;
  // (the key, svAheadKey, of the last motion found exact)
  let svAheadExactMemo = null;
  function svAheadExact(M) {
    const gkey = svAheadGlideKey(M);
    if (svAheadInexact.has(gkey)) return false;
    const key = svAheadKey(paneL, M);
    if (svAheadExactMemo === key) return true;
    const xs = HomRange.aheadPlaces(M.from, M.to, M.ms, M.eased, AHEAD_DT, M.warp);
    const ks = [];
    for (let k = 0; k < xs.length; k += AHEAD_EXACT_STRIDE) ks.push(k);
    if (ks[ks.length - 1] !== xs.length - 1) ks.push(xs.length - 1);
    let ok = true;
    for (const k of ks) {
      if (!ok) break;
      const bt = svBetween(xs[k], M.span);
      if (bt.u <= SV_REST_U || bt.b === bt.a) continue;
      ok = (bt.map.mode === 1 || bt.map.mode === 3) && !isDeriv(bt.b) && !!svHomPaths(bt.b, bt.u, svSpanPaths(bt)).h;
    }
    if (ok) svAheadExactMemo = key;
    else if (svReady(null, true).ready) svAheadMarkInexact(gkey);
    return ok;
  }
  // the gate's part for motion M (svReady(M)), or null when M is played live without waiting on its frames (its frames would
  // not all be exact, svAheadExact)
  function svAheadPart(M) {
    if (!svAheadCan(M)) return null;
    if (svAheadPlan(M) !== 'ahead' || !svAheadExact(M)) return null;
    const R = svAhead;
    if (!R || R.key !== svAheadKey(paneL, M)) return { done: 0, total: 1 };
    return { done: R.state === 'done' || R.state === 'live' ? 1 : Math.min(AHEAD_PART_MAX, R.n / R.N), total: 1 };
  }
  // the frames of motion M made or going on: the fill's next slice posted, a frame a task through a MessageChannel, so the
  // gate's ring paints and Esc is read between two
  let svAheadCh = null;
  function svAheadRun(M) {
    const key = svAheadKey(paneL, M);
    if (!svAhead || svAhead.key !== key) {
      svAheadDrop();
      const xs = HomRange.aheadPlaces(M.from, M.to, M.ms, M.eased, AHEAD_DT, M.warp);
      svAhead = { M, key, ckey: svAheadKey(paneL, null), xs, N: xs.length - 1, slots: [], kept: [], ends: [], t1: null, n: 0, tries: 0, state: 'fill', why: null, t0: performance.now(), cv: null, busy: false, A: null, paused: null, shown: 0, rejects: 0, live: 0 };
    }
    const R = svAhead;
    if (R.state === 'fill' && !R.busy) {
      if (!svAheadCh) { svAheadCh = new MessageChannel(); svAheadCh.port1.onmessage = () => { svAheadSlice(); }; }
      R.busy = true;
      svAheadCh.port2.postMessage(0);
    }
  }
  // the frames given up: the motion plays live (why: the reason said, none when its frames are cheap)
  function svAheadLive(R, why) {
    R.state = 'live'; R.why = why; R.t1 = performance.now();
    for (const s of R.slots) if (s && s.bm) s.bm.close();
    R.slots = []; R.cv = null;
  }
  // one slice of the fill: frame R.n drawn, and the next slice posted until the frames are made or given up
  function svAheadSlice() {
    const R = svAhead;
    if (!R) return;
    let next = false;
    try { next = svAheadFrame(R); } finally { R.busy = false; }
    if (svAhead !== R) return;
    if (next) svAheadRun(R.M);
    else if (R.state === 'done' || R.state === 'live') svGateTick();
  }
  // the ms the fill of motion M has left before it ends: its frames left at its rate so far (or, before its second frame, at
  // its chain's cost), at most until the draw wait cuts it (aheadWaitMs from its start); null when no fill of M runs
  function svAheadLeftMs(M) {
    const R = svAhead;
    if (!R || R.state !== 'fill' || R.key !== svAheadKey(paneL, M)) return null;
    const rate = svAheadRate(R) || svAheadCost.get(R.ckey) || 0;
    return Math.max(0, Math.min(rate * (R.N - R.n), aheadWaitMs() - (performance.now() - R.t0)));
  }
  // the fill's rate: ms a kept frame, from its second kept frame on (the first one's one-time costs, the scratch canvas's,
  // are left out), the redraws of rejected frames between them counted; 0 before
  const svAheadRate = (R) => (R.n >= 2 ? (R.ends[R.n - 1] - R.ends[0]) / (R.n - 1) : 0);
  // a fill that kept AHEAD_EARLY frames says what a frame costs the page while it fills: its chain's cost is raised to its
  // rate, never lowered. A fill that ends cut (cut: true) feeds at least the projected time of all its frames over their number
  // (the first frame costs more than the rate, so the rate alone may leave the chain's plan at 'ahead'), so the chain then
  // plans 'time' at once
  function svAheadFeed(R, cut) {
    if (R.n < AHEAD_EARLY) return;
    const c = svAheadCost.get(R.ckey), rate = svAheadRate(R);
    const f = cut ? Math.max(rate, (performance.now() - R.t0 + rate * (R.N - R.n)) / R.N) : rate;
    if (c != null && f > c) svAheadCost.set(R.ckey, Math.ceil(f * 100) / 100);
  }
  // -> whether another frame is to be drawn. The fill is cut (the motion plays live, why 'time') before a frame that would end
  // past the draw wait at the rate so far, and after a kept frame from which the rest of the frames would end past it
  function svAheadFrame(R) {
    const g = SV.gate;
    // (cancelled, or the gate waits on another motion or an edited chain: svGateTick starts that one's)
    if (!g || !g.M || R.state === 'done' || R.state === 'live' || svAheadKey(paneL, g.M) !== R.key) return false;
    const wait = aheadWaitMs();
    if (performance.now() - R.t0 + svAheadRate(R) > wait) { svAheadFeed(R, true); svAheadLive(R, 'time'); return false; }
    const k = R.n, s = svAheadDraw(R, k);
    if (!s) {
      R.rejects++;
      if (++R.tries >= AHEAD_TRIES) { svAheadLive(R, 'exact'); return false; }
      return true;
    }
    R.tries = 0; R.slots[k] = s; R.n++; R.ends.push(performance.now()); R.kept.push(s.rec ? s.rec.path : null);
    if (R.ends[k] - R.t0 + (R.n >= AHEAD_EARLY ? svAheadRate(R) * (R.N - R.n) : 0) > wait) { svAheadFeed(R, true); svAheadLive(R, 'time'); }
    else if (R.n >= R.N) { R.state = 'done'; R.t1 = performance.now(); R.cv = null; svAheadFeed(R); }
    return R.state === 'fill';
  }
  // SV.offscreen up (d 1) or down (d -1), about a frame drawn off-screen (svAheadVisit, svAtPlane, svGlideArt): on the way
  // up from 0 the carried colour's peel state is kept and on the way back down to 0 put back (GLR.carryPeelSave,
  // carryPeelRestore), so the frames drawn off-screen leave the screen's next frame to fade its layers on from its own last one
  let svPeelKept = null;
  function svOffscreen(d) {
    if (d > 0 && SV.offscreen++ === 0 && GLR.carryPeelSave) svPeelKept = GLR.carryPeelSave();
    if (d < 0 && --SV.offscreen === 0 && svPeelKept) { GLR.carryPeelRestore(svPeelKept); svPeelKept = null; }
  }
  // draw() run as the screen draws motion M at k·AHEAD_DT ms, at place x: a copy of the motion record at that time is the
  // motion (so the frame is a glide's, with the glide's light points, and svLinkHold and svMotionDrawn write to the copy),
  // under SV.offscreen. Everything the frame writes is put back, the pane's pending frame (dirty.L) and renderAsks too, so a
  // visit asks for no live frame. -> draw(the copy)'s result
  function svAheadVisit(M, k, x, draw) {
    const keep = { x: SV.g.x, span: SV.span, anim: SV.anim, play: SV.play, mf: mfDrawn, cm: cutMarksL, ch: cutHandlesL, rec: svGlideRec, rest: svRestRec, held: svHeldOn, hb: svHoldB, dirty: dirty.L, asks: renderAsks };
    const A = { from: M.from, to: M.to, ms: M.ms, warp: M.warp, t0: 0, el: 0, held: null, drawn: null };
    svSetElapsed(A, k * AHEAD_DT);
    svOffscreen(1);
    try {
      SV.anim = A; SV.play = null; SV.span = M.span; SV.g.set(x);
      mfDrawn = null; cutMarksL = []; svGlideRec = null; svRestRec = null; svHeldOn = null; svCarryPreOff = 0;
      return draw(A);
    } finally {
      SV.anim = keep.anim; SV.play = keep.play; SV.span = keep.span; SV.g.set(keep.x);
      mfDrawn = keep.mf; cutMarksL = keep.cm; cutHandlesL = keep.ch; svGlideRec = keep.rec; svRestRec = keep.rest; svHeldOn = keep.held; svHoldB = keep.hb;
      dirty.L = keep.dirty; renderAsks = keep.asks;
      svOffscreen(-1);
    }
  }
  // frame k of R drawn off-screen (svAheadVisit) into R's scratch canvas through a proxy of the left pane, its labels
  // placed at once (on the Stack, the floor's flat picture: a glide frame's draw reads nothing of the Stack) -> { bm: the
  // frame, mf, cm: its moving paths and cuts' marks, rec: its glide record, pre: its pre-mapped meshes' draws
  // (svCarryPreOff) }, or null when it is not the exact frame at its place (R.reject says why). A frame drawn only to be
  // timed (timed: the probe's) is left in the GL drawing buffer, not copied out of it (GLR.blit, which would wait on the
  // main thread for the GPU to finish it), and has no bm: its time leaves that copy out. GLR.blit is a no-op for the
  // draw's span, which holds only because the draw (svAheadVisit and the frame in it) is synchronous: nothing else
  // draws until it returns
  function svAheadDraw(R, k, timed = false) {
    const pane = paneL, M = R.M, x = R.xs[k];
    if (!R.cv || R.cv.width !== pane.pw || R.cv.height !== pane.ph) R.cv = new OffscreenCanvas(pane.pw, pane.ph);
    const p = svProxy(pane, /** @type {any} */ (R.cv));
    p.labels = null;
    const blit = GLR.blit;
    if (timed) GLR.blit = () => {};
    // TEST-HOOK (dropped from the published page by build.py)
    const srcBack = svSrcAside();
    // TEST-HOOK
    try {
      return svAheadFrameAt(R, p, M, k, x, timed);
    } finally {
      GLR.blit = blit;
      // TEST-HOOK (dropped from the published page by build.py)
      srcBack();
      // TEST-HOOK
    }
  }
  // svAheadDraw's frame k of R at place x, drawn through proxy p
  function svAheadFrameAt(R, p, M, k, x, timed) {
    return svAheadVisit(M, k, x, (A) => {
      // (a hold is read as the screen's frame reads it, svDrawPlane on the flat plane: a frame that waits is drawn at the held
      // place and marks the copy held, A.held, so it is not kept)
      const asks = renderAsks, hold = svLinkHold();
      svRenderMoving(p, hold, asks);
      if (p.labels) flushLabels(p, p.labels);
      const bt = svBetween(x, M.span), still = bt.u <= SV_REST_U || bt.b === bt.a;
      // (R.reject: why the last frame was not kept: 'hold', a glide record's path and its reason ('mesh: <why the inverse pass
      // did not draw it>', 'none'), or 'place' (another frame's))
      R.reject = A.held ? 'hold' : still ? (!svRestRec || svRestRec.path === 'inverse' ? null : svRestRec.path)
        : !svGlideRec ? 'none' : svGlideRec.path !== 'inverse' ? `${svGlideRec.path}${svGlideRec.reason ? ': ' + svGlideRec.reason : ''}`
          : svGlideRec.b !== bt.b || svGlideRec.u !== bt.u ? 'place' : null;
      return R.reject ? null : { bm: timed ? null : R.cv.transferToImageBitmap(), mf: mfDrawn, cm: cutMarksL, rec: svGlideRec,
        pre: svCarryPreOff };
    });
  }
  // the motion under way is R's (its schedule, unremapped) -> the frame it shows now, or null
  function svAheadNow(pane) {
    const R = svAhead, A = svMotion();
    if (!R || R.state !== 'done' || !A || SV.offscreen || (SV.drag && SV.drag.moved)) return null;
    const M = R.M;
    if (A.from !== M.from || A.to !== M.to || A.ms !== M.ms || (A === SV.anim) !== M.eased || A.e0 || A.held) return null;
    if (svAheadKey(pane, M) !== R.key) { svAheadDrop(); return null; }
    R.A = A;
    return R.slots[HomRange.aheadIndex(svElapsed(A), AHEAD_DT, R.N - 1)] || null;
  }
  // the frame of the motion under way drawn ahead, shown on the pane: one copy, and the frame's records (its moving paths,
  // cuts' marks and glide record) as the frame drawn live leaves them. False when it has none
  function svAheadShow(pane) {
    const s = svAheadNow(pane);
    if (!s) return false;
    svHeldOn = null;
    pane.setView(S.srcView);
    pane.begin(TH.plane);
    pane.ctx.save(); pane.ctx.setTransform(1, 0, 0, 1, 0, 0); pane.ctx.drawImage(s.bm, 0, 0); pane.ctx.restore();
    pane.ctx.setTransform(pane.dpr, 0, 0, pane.dpr, 0, 0);
    mfDrawn = s.mf; cutMarksL = s.cm; cutHandlesL = []; svGlideRec = s.rec; svCarryPre = s.pre;
    svMotionDrawn(svMotion());
    svAhead.shown++;
    return true;
  }
  // motion M started: why it plays live is said once for a chain and reason, with the next words the view says (its
  // frames given up, svAheadLive's why; its frames not all exact, svAheadExact's 'exact'; or its chain's measured cost,
  // svAheadPlan's), and a chain whose cost is not known is measured once the motion ends (svAheadProbe), unless its glide is
  // known not to be exact (svAheadInexact): that motion plays live, as a fill of it would, and says so ('exact')
  let svAheadNote = null;
  function svAheadStart(M) {
    if (!M || !svAheadCan(M)) return;
    const R = svAhead, plan = svAheadPlan(M);
    // (a glide known not to be exact plays live for that reason whatever its cost: a probe that gave up on it measured none)
    const known = svAheadInexact.has(svAheadGlideKey(M));
    if (plan == null && !known) { svAheadProbeM = M; return; }
    const why = R && R.state === 'live' && R.key === svAheadKey(paneL, M) ? R.why : plan === 'time' || plan === 'memory' ? plan : known || (plan === 'ahead' && !svAheadExact(M)) ? 'exact' : null;
    // (once for the chain's steps and the reason: a move of the camera, a selection or an edit of a shape says nothing again)
    const said = chainSig[nSteps()] + '|' + why;
    if (!why || svAheadSaid.has(said)) return;
    svAheadSaid.add(said);
    svAheadNote = why === 'time' ? $t('The glide draws as it goes: its frames would take too long to prepare.') : why === 'memory' ? $t('The glide draws as it goes: its frames would not fit in memory.') : $t('The glide draws as it goes: a frame could not be prepared exactly.');
  }
  // words the view says, with the note of the motion that just started after them (m: the note, taken already)
  function svAheadTail(text, m = svAheadNote) {
    svAheadNote = null;
    return m ? `${text}. ${m}` : text;
  }
  // The chain's frame cost measured after motion svAheadProbeM ended: AHEAD_PROBE of its frames between its ends drawn
  // off-screen (svAheadDraw, timed only: no copy out of the GL drawing buffer, which their time leaves out), one an idle
  // moment, each timed to the GPU's finish (the fence is polled every few ms, so a frame near AHEAD_MS reads a little
  // high and is drawn ahead rather than played live), their median kept as the chain's cost. One frame that alone takes
  // longer than a press may wait (aheadWaitMs), or whose fence has not finished in AHEAD_FENCE_MAX_MS, ends it at once:
  // every motion of the chain plays live ('time'), so the chain's cost kept is that frame's ms, at least just past
  // aheadWaitMs (a fence not finished is no measurement). It draws only once the chain is ready (svReady: its programs
  // linked, its pole tracks and meshes made), so a frame is not held for them; it waits for that at most
  // AHEAD_PROBE_WAIT_MAX_MS. A glide whose places svAheadExact finds without the inverse pass's paths is given up then,
  // no frame drawn: its frames would not be exact. A frame that is not exact is not timed, and after AHEAD_TRIES of them
  // it gives up: when none of them was held (a hold passes once the programs link), the frames of a glide across those
  // steps are not exact, and the key of the chain and the steps (svAheadGlideKey) goes into svAheadInexact, so no later
  // motion across the same steps is probed (a motion across others still is: whether a frame is exact depends on the step
  // it crosses, a d/dz step's never is). A hand-over fade (svHandFading) holds it: its next frame waits for the fade's
  // end, so no frame of the fade waits for one of its frames. A motion, a wait or an edit stops it: the frames it timed
  // stay its chain's (svAheadTimed), and the next motion's end goes on from them, at the next place of its own motion. A
  // wait for readiness past its cap measures the chain again after the next motion.
  // svAheadProbeLog says how the last probe went
  const AHEAD_PROBE_WAIT_MAX_MS = 60000, AHEAD_INEXACT_MAX = 64;
  let svAheadProbeM = null, svAheadProbing = false;
  // the glides (svAheadGlideKey) whose frames are not all exact: a probe drew them and gave up, or svAheadExact's places found
  // one without the inverse pass's paths. The set holds the chains of the page's recent views: AHEAD_INEXACT_MAX at most,
  // then it starts again
  const svAheadInexact = new Set();
  const svAheadMarkInexact = (gkey) => { if (svAheadInexact.size >= AHEAD_INEXACT_MAX) svAheadInexact.clear(); svAheadInexact.add(gkey); };
  // a motion's chain and the steps it crosses, from the plane before its lower end to the plane after its upper end, and whether
  // it glides all at once (a span): what decides whether its frames are the inverse pass's
  const svAheadGlideKey = (M) => svAheadKey(paneL, null) + JSON.stringify([Math.floor(Math.min(M.from, M.to)), Math.ceil(Math.max(M.from, M.to)), !!M.span]);
  // the frames timed by a probe that was stopped: { key: its chain's, costs: ms each }, or null
  let svAheadTimed = null;
  // the probes' frames drawn on this page, kept or not (the test hook's count)
  let svAheadProbeDrawn = 0;
  // { state: 'waiting' (for the chain to be ready), 'drawing', 'done', 'gave up' (AHEAD_TRIES frames not exact, or the wait
  // past its cap: why), 'stopped' (a motion, a wait or an edit); frames: timed, the ones a stopped probe kept included;
  // kept: those it went on from; rejects: each frame not kept's reason (svAheadDraw's R.reject), waited: ms waiting for the
  // chain, cost: the median kept, inexact: it gave up and marked its glide (svAheadInexact), exact: svAheadExact's answer
  // once the chain was ready (null before), slow: it ended on one frame past aheadWaitMs ('time') or whose fence had not
  // finished ('fence') }, or null before the first
  let svAheadProbeLog = null;
  const svAheadIdle = (f) => (window.requestIdleCallback ? window.requestIdleCallback(() => f(), { timeout: AHEAD_IDLE_TIMEOUT_MS }) : setTimeout(f, AHEAD_IDLE_FALLBACK_MS));
  function svAheadProbe() {
    const M = svAheadProbeM;
    if (!M || svAheadProbing || aheadTest('probe') === false || !svAheadCan(M) || svAheadPlan(M) != null) { svAheadProbeM = null; return; }
    svAheadProbeM = null; svAheadProbing = true;
    const key = svAheadKey(paneL, null), gkey = svAheadGlideKey(M), xs = HomRange.aheadPlaces(M.from, M.to, M.ms, M.eased, AHEAD_DT, M.warp), N = xs.length - 1;
    // (its middle frame first, then the quarters': a probe that ends on one frame ends on the middle one)
    const R = { M, xs, N, cv: null, reject: null };
    const ks = [N >> 1, N >> 2, (3 * N) >> 2].map((k) => Math.max(1, Math.min(N - 1, k)));
    // (the frames a stopped probe of this chain timed: this one goes on from them)
    const costs = svAheadTimed && svAheadTimed.key === key ? svAheadTimed.costs : [];
    svAheadTimed = null;
    const t0 = performance.now(), log = svAheadProbeLog = { state: 'waiting', frames: costs.length, kept: costs.length,
      rejects: [], waited: 0, cost: null, why: null, inexact: false, exact: null, slow: null };
    const end = (state, why = null) => { svAheadProbing = false; log.state = state; log.why = why; };
    // (a motion, a wait or a drag under way: the probe stops, its frames timed kept for its chain)
    const busy = () => !!(SV.anim || SV.play || SV.gate || (SV.drag && SV.drag.moved));
    const stop = () => { if (costs.length && svAheadKey(paneL, null) === key) svAheadTimed = { key, costs }; end('stopped'); };
    // (a throw in a frame or in its fence ends the probe, so another can start after the next motion)
    const step = async () => {
      try { await stepOn(); } catch (e) { console.error('steps view render-ahead probe', e); end('gave up', 'error'); }
    };
    const stepOn = async () => {
      if (busy() || svAheadKey(paneL, null) !== key || !svAheadCan(M)) { stop(); return; }
      // (the hand-over fade under way, svHandOver's: its frames come first; the probe looks again once a frame, after the
      // next one is drawn, and goes on once the fade has ended)
      if (svHandFading()) { requestAnimationFrame(() => svAheadIdle(step)); return; }
      if (log.state === 'waiting') {
        log.waited = Math.round(performance.now() - t0);
        // (and while a series-reversion table for the view is built: its frames would be timed by Newton's method in its place)
        if (!svReady().ready || glideRevPending()) { if (log.waited > AHEAD_PROBE_WAIT_MAX_MS) end('gave up', 'not ready'); else svAheadIdle(step); return; }
        // (a glide whose places are not the inverse pass's: given up without a frame, svAheadExact marks it; pre: false,
        // the test hook's, draws its frames all the same)
        log.exact = svAheadExact(M);
        if (!log.exact && aheadTest('pre') !== false) {
          log.inexact = svAheadInexact.has(gkey);
          end('gave up', 'not exact');
          return;
        }
        log.state = 'drawing';
      }
      const t1 = performance.now(), f = svAheadDraw(R, ks[costs.length], true);
      svAheadProbeDrawn++;
      if (!f) {
        log.rejects.push(R.reject);
        if (log.rejects.length < AHEAD_TRIES) { svAheadIdle(step); return; }
        if (!log.rejects.includes('hold')) { svAheadMarkInexact(gkey); log.inexact = true; }
        end('gave up', 'not exact');
        return;
      }
      const fenced = await GLR.gpuDone(aheadFenceMs());
      // (a motion that started while the GPU finished the frame: its frames are in the time, so this one is not kept)
      if (busy()) { stop(); return; }
      const ms = performance.now() - t1;
      // (one frame past what a press may wait, or a fence not finished: the chain plays live, whatever its other frames)
      if (!fenced || ms > aheadWaitMs()) {
        if (svAheadKey(paneL, null) !== key) { end('stopped'); return; }
        log.frames = costs.length + 1; log.slow = fenced ? 'time' : 'fence';
        log.cost = +Math.max(ms, aheadWaitMs() + AHEAD_DT).toFixed(2);
        svAheadCost.set(key, log.cost);
        end('done');
        return;
      }
      costs.push(ms);
      log.frames = costs.length;
      if (costs.length < AHEAD_PROBE) { svAheadIdle(step); return; }
      if (svAheadKey(paneL, null) !== key) { end('stopped'); return; }
      log.cost = +costs.sort((a, b) => a - b)[costs.length >> 1].toFixed(2);
      svAheadCost.set(key, log.cost);
      end('done');
    };
    svAheadIdle(step);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // the frames' state: null, or { state, why, n, N, shown, rejects, live, recs: each slot made's glide path, slots: how many
  // are held, fillMs: the fill's time from its start to its end (null while it fills), rate: its rate so far (svAheadRate),
  // frameMs: the ms each slot made took, from the one before it, the first from the fill's start }; the chain's
  // frame cost (ms), null while it is not measured; the last probe's log (svAheadProbeLog); and svAheadTest set ({ ms,
  // waitMs, cap }, a key's null the app's own; cost: the chain's cost, set once)
  const svAheadCostNow = () => { const c = svAheadCost.get(svAheadKey(paneL, null)); return c == null ? null : +c.toFixed(2); };
  const svAheadHook = () => { const R = svAhead; return R && { state: R.state, why: R.why, n: R.n, N: R.N, shown: R.shown, rejects: R.rejects, live: R.live, recs: R.kept.slice(), slots: R.slots.filter(Boolean).length, fillMs: R.t1 == null ? null : +(R.t1 - R.t0).toFixed(1), rate: svAheadRate(R), frameMs: R.ends.map((t, i) => +(t - (i ? R.ends[i - 1] : R.t0)).toFixed(1)) }; };
  // (drawn: the probes' frames drawn on the page; timed: the frames a stopped probe of the chain kept)
  const svAheadProbeHook = () => svAheadProbeLog && Object.assign({}, svAheadProbeLog, { rejects: svAheadProbeLog.rejects.slice(), drawn: svAheadProbeDrawn,
    timed: svAheadTimed && svAheadTimed.key === svAheadKey(paneL, null) ? svAheadTimed.costs.length : 0 });
  // what svAheadPlan says of the chain's glides at each speed over one and over two planes (svGo's time: the speed's a plane times the planes), with the inputs
  // it reads: the chain's cost, the pane's frame size, the three limits; null while the cost is not measured
  const svAheadPlanHook = () => {
    const c = svAheadCost.get(svAheadKey(paneL, null));
    if (c == null) return null;
    const rows = [];
    for (const speed of Object.keys(SV_SPEEDS)) {
      for (const planes of [1, 2]) {
        const ms = SV_SPEEDS[speed] * planes, N = Math.max(1, Math.ceil(ms / AHEAD_DT));
        rows.push({ speed, planes, ms, N, plan: svAheadPlan({ ms }), fillMs: +(c * N).toFixed(1), bytes: N * paneL.pw * paneL.ph * 4 });
      }
    }
    return { cost: c, pw: paneL.pw, ph: paneL.ph, dpr: paneL.dpr, liveMs: aheadMs(), waitMs: aheadWaitMs(), budget: aheadBudget(), rows };
  };
  const svAheadTune = (o) => {
    // (a cost is the chain's, set once: it is no lasting override)
    const { cost, ...rest } = o;
    svAheadTest = Object.assign(svAheadTest || {}, rest);
    if (cost != null) svAheadCost.set(svAheadKey(paneL, null), cost);
  };
  // TEST-HOOK
