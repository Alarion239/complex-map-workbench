  // ---------------- the steps view's glide frames' kept layers: the plots, and the half-resolution colour layer ----------------
  // The plots under a glide's carried colour (plane b's picture at rest, plane a's no-value colour over it) read nothing
  // of u: every frame of a glide draws the same picture there. Drawn into a fresh frame once, it is kept (GLR.layerKeep)
  // under the key of what the plots read, and drawn back from there while the key holds; at rest it is dropped. A frame
  // already open (the regions' mask under the colour) draws the plots itself, and so does a frame of another device
  // size than the left pane's or its half-resolution pane's (svHalfPane; an export's: the layer serves the screen and the
  // frames drawn ahead for it, through a proxy of the pane). svPlotsUse: the frames that drew them, of those the ones in a rim's handover (svRimOut), and
  // that drew them back (the tests read it); SV.plotsKeep 0 (a test hook's) draws them every frame
  const SV_PLOTS = 'svPlots';
  let svPlotsKey = null;
  const svPlotsUse = { drawn: 0, rim: 0, kept: 0 };
  const svPlotsDrawn = () => { svPlotsUse.drawn++; if (svRimUnder > -1 && svRimUnder < 0) svPlotsUse.rim++; };
  // (the key of what the plots read, or null when this frame draws them itself: a frame of another size than the left
  // pane's or, at half resolution, its half pane's, or SV.plotsKeep 0)
  function svPlotsKeyOf(pane, a, b) {
    if (SV.plotsKeep === 0 || pane.pw !== (pane.half ? Math.ceil(paneL.pw / 2) : paneL.pw) || pane.ph !== (pane.half ? Math.ceil(paneL.ph / 2) : paneL.ph)) return null;
    return [a, b, pane.pw, pane.ph, pane.dpr, JSON.stringify(pane.view), chainSig[nSteps()], svT(), S.dc, S.sectors || 12, dcGridStep(),
      GLR.palette(), TH.planeRGB, TH.inkRGB, TH.dark, SV.restPaint, svColoured(a), svColoured(b), svRimUnder].join('|');
  }
  // (mix: GLR.layerDraw's, for the layer drawn back)
  function svPlotsUnder(pane, frame, a, b, draw, mix = null) {
    const key = frame.open ? null : svPlotsKeyOf(pane, a, b);
    if (key === null) { draw(); return; }
    GLR.begin(pane.pw, pane.ph);
    frame.open = true;
    if (key === svPlotsKey && GLR.layerDraw(SV_PLOTS, false, 1, mix)) { svPlotsUse.kept++; return; }
    draw();
    svPlotsDrawn();
    // (a plot whose program still links drew a stand-in or nothing: not a picture to keep)
    svPlotsKey = !GLR.frameStatus().pending && GLR.layerKeep(SV_PLOTS) ? key : null;
  }
  function svPlotsDrop() {
    if (svPlotsKey === null) return;
    svPlotsKey = null;
    GLR.layerDrop(SV_PLOTS);
  }
  // A moving glide frame on the flat plane that would miss its budget draws its colour layer, the planes' plots, the carried colour
  // and, at a device pixel ratio of SV_HALF_EDGES_DPR or more, the regions pulled back over it (under it they are drawn at full
  // resolution over the scaled-up layer), at half the pane's device pixels and scales it up (as the Image view's cost guard does in
  // motion); the grid, the outlines, the points and the labels over it stay at full resolution.
  // A frame at rest (on a plane, parked between two, or a scrub held still for SV_HALF_SETTLE ms) is always drawn at full resolution,
  // and so is a frame drawn ahead (svAheadDraw) or for an export (a proxy of the pane), on the globe, the Stack or the Landscape, or
  // while a test's fixed glide clock runs (SV.clock) unless the test forces it or pins the readings. The decision is GLR.CostGuard's,
  // with its hysteresis: STREAK readings over budget halve the resolution, and a later motion probes full resolution again. A reading
  // is the interval since the motion's last frame (the guard's frame-lag thresholds: over 1.5 frames of 60 Hz is over budget, at most
  // one frame is under its exit), the first SV_HALF_GRACE frames of a motion not counted (its first frame's interval spans the rest
  // before it), nor a frame drawn while a program linked (its stand-in's cost is not the frame's; the count of readings over budget
  // carries from one motion to the next, so a slow chain's short glides, a few frames each, still add up to STREAK); and a chain whose
  // measured frame cost (svAheadCost, a fenced frame's) is over the render-ahead line AHEAD_MS starts its motions at half resolution
  // (the guard's floor). A reading over SV_HALF_GROSS counts as STREAK of them at once only while no earlier reading of the same
  // motion was under budget: after one that was, a gross reading counts as one reading over budget toward STREAK (a lone
  // hitch among a chain's good frames is no cost the chain has: svHalfReading). svHalf: { force (a test hook's: true or false in place of the guard; null in the app), pin (a
  // test hook's: ms read as each frame's GPU time against the budget, AHEAD_MS, in place of the interval and the floor;
  // null in the app), pinA (the pin when the motion's readings began), A (the motion the readings are of), good (a
  // reading of it was under budget), n (its frames drawn), t (the last one's time), lv (the level it was drawn at), x and xt (the thread's place and when it
  // last changed), settleAt (a test hook's: when a frame past a scrub's settle line, SV_HALF_SETTLE ms of stillness,
  // was last drawn; 0 in the app), settle (the timer of a scrub's frame at full resolution), kept (the half layer is
  // kept), size (the last half frame's device px), frames: { half, full } (the moving frames drawn at each, for the
  // tests), log (a test hook's: null, or the guard's own record of each reading it took, { t, int, gpu, over, under,
  // lv: the level it was read at, level: the level the frame is drawn at, after the reading and the floor }, at most
  // SV_HALF_LOG of them) }
  const SV_HALF = 'svHalf', SV_HALF_GRACE = 1, SV_HALF_SETTLE = 45, SV_HALF_LOG = 4096, SV_HALF_GROSS = 167;
  // (test switches, __cmwSteps' halfArrival: false, halfGross: false and halfGrossLone: false leave the arrival's reading, the
  // gross rule and the gross rule's limit to a motion with no reading under budget out)
  let svHalfArrivalOff = false, svHalfGrossOff = false, svHalfLoneOff = false;
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_half_engage_cmd.js: halfArriveScrub reads a scrub's settle frame as an arrival; halfVisClear: false keeps
  // svHalf.t through a hidden document; halfBudget: ms, the guard's budget for a reading in place of AHEAD_MS, each
  // reading given to it scaled by AHEAD_MS / halfBudget as a GPU time, the gross line with it; halfMsOnce: ms read as the
  // next arrival reading taken in place of its interval, once, a hitch in its motion's last moving frame: svHalfOnce)
  let svHalfArriveScrub = false, svHalfVisKeep = false, svHalfBudget = 0, svHalfOnce = null;
  // TEST-HOOK
  // (the regions pulled back over the colour are thin strokes: at half resolution a pane drawn at a device pixel ratio under
  // SV_HALF_EDGES_DPR shows them 2 CSS px wide and soft, so there they are drawn after the scale-up, at full resolution; from it
  // on, half resolution softens them by under one CSS px and they stay in the half frame)
  const SV_HALF_EDGES_DPR = 2;
  // (a probe of full resolution waits SV_HALF_PROBE_MS after the last change, twice as long after each probe that failed, up to
  // SV_HALF_PROBE_MAX: a machine that needs half resolution reads a probe's frames at full resolution only now and then, where a
  // glide may be a few frames long)
  const SV_HALF_PROBE_MS = 16000, SV_HALF_PROBE_MAX = 128000;
  const svHalfGuard = GLR.CostGuard ? GLR.CostGuard({ budget: AHEAD_MS, exit: 8, maxLevel: 1, probeMs: SV_HALF_PROBE_MS, probeMax: SV_HALF_PROBE_MAX }) : null;
  const svHalf = { force: null, pin: null, pinA: null, A: null, good: false, n: 0, t: 0, lv: 0, x: null, xt: 0, settleAt: 0, settle: 0, kept: false, size: null, frames: { half: 0, full: 0 }, log: null };
  // (a hidden document draws no frame: the interval after it is no frame's cost, so the next frame takes no reading)
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svHalfVisKeep) return;
    // TEST-HOOK
    svHalf.t = 0;
  });
  // whether the frame of pane draws its colour layer at half resolution (still: the frame is at rest, on a plane or parked between
  // two: never); feeds the guard the reading of the frame before
  function svHalfOn(pane, still) {
    const st = svHalf;
    const off = pane !== paneL || SV.offscreen || SV.surf !== 'plane' || !lFlat() || !GLR.layerKeep;
    if (still || off) {
      if (!off) svHalfArrive(pane, performance.now());
      if (still && st.kept) { st.kept = false; GLR.layerDrop(SV_HALF); }
      return false;
    }
    // (in motion: a glide or a play under way, or a scrub whose place changed within SV_HALF_SETTLE ms. A thread held still is at
    // rest: once it stops, the frame is drawn again at full resolution, svHalfColour)
    const A = svMotion(), now = performance.now();
    if (SV.g.x !== st.x) { st.x = SV.g.x; st.xt = now; }
    if (!A) svHalfArrive(pane, now);
    if (!A && now - st.xt >= SV_HALF_SETTLE) {
      // TEST-HOOK (dropped from the published page by build.py)
      st.settleAt = now;
      // TEST-HOOK
      return false;
    }
    if (st.force !== null) return st.force;
    if (!svHalfGuard || (SV.clock && st.pin === null)) return false;
    const key = svHalfKey(pane);
    if (A !== st.A) { st.A = A; st.n = 0; st.good = false; st.pinA = st.pin; if (A) svHalfGuard.burst(SV_HALF, now); }
    // (a frame drawn while a program linked, its stand-in's or nothing, says nothing of the cost: GL's status of the frame before;
    // nor one after a hidden document, st.t cleared: its interval spans the time the page was not drawn. The grace is the
    // motion's first frame's own interval alone, which spans the rest before it; the next frame's reads the first one's cost,
    // and with it the pipelines that frame built at their first use, so it is no gross reading: svHalfReading's gross; nor is
    // one after a reading of the motion under budget, st.good)
    const read = A && st.n >= SV_HALF_GRACE && st.t > 0 && !GLR.frameStatus().pending;
    const r = svHalfGuard.frame(SV_HALF, read ? svHalfReading(key, now, now - st.t, undefined, st.n > SV_HALF_GRACE && (svHalfLoneOff || !st.good)) : { key });
    if (r.over === false) st.good = true;
    const l = st.log && r.over !== null && st.log.length < SV_HALF_LOG ? svHalfGuard.state(SV_HALF).last : null;
    st.n++; st.t = now;
    const c = svAheadCost.get(svAheadKey(pane, null));
    svHalfGuard.setFloor(SV_HALF, st.pin === null && c != null && c > aheadMs() ? 1 : 0, now);
    const s = svHalfGuard.state(SV_HALF);
    st.lv = s.level;
    if (l) st.log.push({ t: now, int: l.intervalMs, gpu: l.gpuMs, over: l.over, under: l.under, lv: l.level, level: s.level });
    return s.half;
  }
  // (the guard's key: what a frame's cost is made of, so that the readings of one chain's glides add up from one motion to the next)
  const svHalfKey = (pane) => [chainSig[nSteps()], pane.pw, pane.ph, pane.dpr, SV.scope, svOpacity()].join('|');
  // a reading of a moving frame's cost for the guard, taken at time t: the pinned GPU time (st.pin, a test hook's) or the
  // interval since that frame (int); level: the level it was drawn at (a reading of another level than the guard's is
  // ignored). One over SV_HALF_GROSS, ten frames of 60 Hz, raises the level at once (gross: false for the motion's first
  // moving-frame reading, whose frame built its pipelines, and for a reading after one of the same motion under budget,
  // which then counts as one reading over budget toward STREAK: a lone hitch among good frames is no cost of the chain's):
  // no hitch of a few vsyncs reads so, and a glide that does is one a user waits through, where STREAK of them take a
  // glide of their own each
  const svHalfReading = (key, t, int, level, gross = true) => {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svHalfBudget > 0) { const k = AHEAD_MS / svHalfBudget; return { key, motion: true, inverse: true, t, level, gross: svHalfGrossOff || !gross ? null : SV_HALF_GROSS * k, gpuMs: (svHalf.pin ?? int) * k, intervalMs: int }; }
    // TEST-HOOK
    return Object.assign({ key, motion: true, inverse: true, t, level, gross: svHalfGrossOff || !gross ? null : SV_HALF_GROSS },
      svHalf.pin !== null ? { gpuMs: svHalf.pin } : { gpuMs: null, intervalMs: int });
  };
  // the left pane's frame at rest on the flat plane, whichever path draws it (renderLeft calls this before its draw): a
  // glide's or a Play's arrival is read there (svHalfArrive), as svHalfOn reads it in the frames svRenderMoving draws at rest
  const svHalfRest = (pane) => { if (pane === paneL && !SV.offscreen && SV.surf === 'plane' && lFlat() && !svMotion()) svHalfArrive(pane, performance.now()); };
  // The arrival of a glide or a Play (a motion svMotion() has ended; a scrub has none, so its settle frame, SV_HALF_SETTLE ms
  // of stillness after its last move, reads nothing): the interval from the motion's last moving frame to this frame is that
  // frame's cost, which the moving frames read for the frame before them. A glide whose frames outlast it has no other
  // reading (its first frame's interval is the grace's), so without this one its readings never add up to STREAK and only
  // the render-ahead probe's floor engages the guard (#3966). Read at the level that frame was drawn at, and passed over
  // when it was drawn while a link was pending (GLR.frameStatus of the frame before), after a hidden document, under a
  // fixed glide clock with no pin, or with a pin other than the one the motion's readings began with (st.pinA, a test hook's). It keeps the gross line while no reading of its
  // motion was under budget (st.good), which the motion's first moving-frame reading does not (svHalfReading): so a glide of one or two moving frames can still read its first frame's pipeline builds here as
  // gross, a mild case: one probe interval at half resolution, after which the probe returns the level to 0
  function svHalfArrive(pane, now) {
    const st = svHalf, A0 = st.A, n = st.n;
    // TEST-HOOK (dropped from the published page by build.py)
    if (svHalfArriveScrub && !A0 && n > 0 && st.t > 0 && now - st.xt >= SV_HALF_SETTLE && svHalfGuard) { st.n = 0; svHalfGuard.frame(SV_HALF, svHalfReading(svHalfKey(pane), now, now - st.t, st.lv)); return; }
    // TEST-HOOK
    if (!A0) return;
    st.A = null; st.n = 0;
    if (svHalfArrivalOff || !svHalfGuard || n < 1 || !(st.t > 0) || (SV.clock && st.pin === null) || st.pin !== st.pinA || st.force !== null || GLR.frameStatus().pending) return;
    let int = now - st.t;
    // TEST-HOOK (dropped from the published page by build.py)
    if (svHalfOnce != null) { int = svHalfOnce; svHalfOnce = null; }
    // TEST-HOOK
    svHalfGuard.frame(SV_HALF, svHalfReading(svHalfKey(pane), now, int, st.lv, svHalfLoneOff || !st.good));
    const l = svHalfGuard.state(SV_HALF);
    if (st.log && l.last && st.log.length < SV_HALF_LOG) st.log.push({ t: now, int: l.last.intervalMs, gpu: l.last.gpuMs, over: l.last.over, under: l.last.under, lv: l.last.level, level: l.level, arrival: true });
  }
  // the half-resolution pane of pane: half its device px (rounded up) at half its dpr, its view's centre moved by half a device px
  // of the pane where its size is odd, so that the half frame's texel (x, y) lies over the pane's pixels [2x, 2x + 2) x [2y, 2y + 2)
  // (GLR.layerDraw's k = 2)
  function svHalfPane(pane) {
    const hw = Math.ceil(pane.pw / 2), hh = Math.ceil(pane.ph / 2), d = pane.dpr / 2, k = pane.view.s * pane.dpr, v = pane.view;
    const p = Object.create(pane);
    Object.defineProperties(p, { pw: { value: hw }, ph: { value: hh } });
    Object.assign(p, { half: true, dpr: d, w: hw / d, h: hh / d, view: Object.assign({}, v, { cx: v.cx + (hw - pane.pw / 2) / k, cy: v.cy + (hh - pane.ph / 2) / k }) });
    return p;
  }
  // svRenderMoving's colour layer of pane's moving frame (colour(), then pull(): the regions pulled back over it, at a device pixel
  // ratio of SV_HALF_EDGES_DPR or more) drawn at half resolution when svHalfOn says so: drawn with the half pane (swap(p) makes p
  // the pane they draw on) into a frame of its size, kept with its samples resolved (GLR.layerKeep), and the pane's frame begun
  // with it scaled up in place of its colour layer, open for the grid under it and the outlines over it -> 2 (the pulled-back
  // regions drawn too), 1 (not: the frame draws them over it, at full resolution), or 0 when the frame draws the colour layer at
  // full resolution (frame is then as it was: closed, nothing drawn)
  function svHalfColour(pane, frame, still, swap, colour, pull) {
    const on = svHalfOn(pane, still);
    if (!still) svHalf.frames[on ? 'half' : 'full']++;
    if (!on) return 0;
    const hp = svHalfPane(pane), rec = svGlideRec, edges = pane.dpr >= SV_HALF_EDGES_DPR;
    svHalf.size = [hp.pw, hp.ph];
    swap(hp);
    try {
      colour();
      if (!frame.open) { GLR.begin(hp.pw, hp.ph); frame.open = true; }
      if (edges) pull();
    } finally { swap(pane); }
    // (the glide's record says what the pane shows: its own view and size, at half resolution)
    if (svGlideRec && svGlideRec !== rec) Object.assign(svGlideRec, { view: Object.assign({}, pane.view), w: pane.w, h: pane.h, half: true });
    const kept = GLR.layerKeep(SV_HALF);
    GLR.begin(pane.pw, pane.ph, undefined, true);
    frame.open = true;
    svHalf.kept = svHalf.kept || kept;
    if (kept && GLR.layerDraw(SV_HALF, false, 2)) {
      // (a scrub's half frame: drawn again at full resolution once the thread has been still for SV_HALF_SETTLE ms)
      if (!svMotion()) { clearTimeout(svHalf.settle); svHalf.settle = setTimeout(() => requestRender('L'), SV_HALF_SETTLE + 5); }
      return edges ? 2 : 1;
    }
    // (a lost context: the frame drawn again at full resolution)
    frame.open = false;
    svHalf.frames.half--; svHalf.frames.full++;
    return 0;
  }
  // (a test hook's: { half: true | false | null (forced at half or full resolution, or the guard's), halfMs: ms | null (svHalf.pin) })
  function svHalfSet(o) {
    if ('half' in o) svHalf.force = o.half == null ? null : !!o.half;
    if ('halfLog' in o) svHalf.log = o.halfLog ? [] : null;
    if ('halfMs' in o) svHalf.pin = o.halfMs == null ? null : +o.halfMs;
    if ('halfArrival' in o) svHalfArrivalOff = o.halfArrival === false;
    if ('halfGross' in o) svHalfGrossOff = o.halfGross === false;
    if ('halfGrossLone' in o) svHalfLoneOff = o.halfGrossLone === false;
    // TEST-HOOK (dropped from the published page by build.py)
    if ('halfArriveScrub' in o) svHalfArriveScrub = !!o.halfArriveScrub;
    if ('halfVisClear' in o) svHalfVisKeep = o.halfVisClear === false;
    if ('halfBudget' in o) svHalfBudget = +o.halfBudget || 0;
    if ('halfMsOnce' in o) svHalfOnce = o.halfMsOnce == null ? null : +o.halfMsOnce;
    // TEST-HOOK
    if (o.half === null && svHalfGuard) svHalfGuard.reset(SV_HALF);
    requestRender('L');
  }
  const svHalfHook = () => ({ force: svHalf.force, pin: svHalf.pin, frames: Object.assign({}, svHalf.frames), xt: svHalf.xt, settleAt: svHalf.settleAt, settleMs: SV_HALF_SETTLE, kept: svHalf.kept, size: svHalf.size, guard: svHalfGuard ? svHalfGuard.state(SV_HALF) : null, log: svHalf.log && svHalf.log.slice() });
