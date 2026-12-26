  // ---------------- a glide's sheet copies where sheets k and −k overlap (a part of the steps view) ----------------
  // Mid-glide the copies of two sheet combos that are each other's negation (svGlideSheets' combos c and −c: sheets k
  // and −k) can overlap, and the copy drawn in front would win the whole overlap. Neither sign is favoured: above the
  // real axis of the plane drawn (Im w > 0) the combo svGlideSheets lists first (+k) is in front, below it its negation
  // (−k), so a map that commutes with conjugation keeps its picture symmetric across the axis mid-glide.
  // svTieHalves(pane, sheets) -> the halves the copies are drawn in, [{list, scissor}]: list, the copies front first;
  // scissor, the half of the pane ([x, y, w, h] device px, bottom-left origin), or null for the whole pane, which is
  // the case with no such pair or with the axis outside the pane (one draw, as without pairs). svTieLast: the last
  // frame's split, {pairs, row} (row: the axis in device px from the pane's bottom; null where it is outside the pane)
  let svTieLast = null;
  function svTieHalves(pane, sheets) {
    const key = (offs) => offs.join(','), at = new Map(sheets.map((v, i) => [key(v.offs), i]));
    const below = sheets.slice();
    let pairs = 0;
    sheets.forEach((v, i) => {
      const j = at.get(key(v.offs.map((o) => (o === 0 ? 0 : -o))));
      if (j != null && j > i) { below[i] = sheets[j]; below[j] = v; pairs++; }
    });
    if (!pairs) { svTieLast = { pairs, row: null }; return [{ list: sheets, scissor: null }]; }
    const v = pane.view, row = Math.round(pane.ph - (pane.h / 2 + v.cy * v.s) * (pane.ph / pane.h));
    svTieLast = { pairs, row: row > 0 && row < pane.ph ? row : null };
    if (row <= 0) return [{ list: sheets, scissor: null }];
    if (row >= pane.ph) return [{ list: below, scissor: null }];
    return [{ list: sheets, scissor: [0, row, pane.pw, pane.ph - row] }, { list: below, scissor: [0, 0, pane.pw, row] }];
  }
  // draw(v) for each copy of a half h (svTieHalves'), front first, or back first for painter's order (back), inside the
  // half's scissor on the GL state (GLR.scissored), so that a copy's inverse pass and its carried mesh alike keep to it;
  // into pane's frame, opened first (a frame's begin clears the scissor) -> whether every draw answered true
  function svTieDraw(pane, frame, h, draw, back = false) {
    if (!frame.open) { GLR.begin(pane.pw, pane.ph); frame.open = true; }
    let all = true;
    GLR.scissored(h.scissor ? [h.scissor] : null, () => { all = (back ? h.list.slice().reverse() : h.list).every(draw); });
    return all;
  }
  // svCopySheets(on, a, b) -> the copies a glide frame from plane a to plane b draws (svGlideSheets', or none when not on),
  // and svSecAll, whether they are every combo of the sheets (none left out by the cap or as another's duplicate,
  // svSheetMemo.full) and hold every sheet of each root (0 … n − 1 with the chain's own): then every copy of a root's
  // sector (InvPatterns.sectorSpec) that the frame's whole-plane colour draws has each of its partners, and the copies
  // add up to the one walk over all its sectors; else each copy is drawn alone and covers by its own share (svInvArg's
  // secAll), and svSecCopies, whether it draws any copies (svInvArg's secAll for a shape's band and tint). svSecAll and
  // svSecCopies are frame state, set as a side effect of the frame's svCopySheets and valid for that frame's draws
  // only: a draw outside a frame (the warm draws, svInvWarm, the gate's ready parts) reads the last frame's, harmlessly,
  // as uIxSecAlone is a uniform that neither the program nor its pass data keys on
  let svSecAll = false, svSecCopies = false;
  function svCopySheets(on, a, b) {
    const list = on ? svGlideSheets(a, b) : [], R = list.length ? svSheetMemo.radix : [];
    const every = (d, i) => !(d.n > 0) || new Set([0, ...list.map((v) => v.offs[i])]).size >= d.n;
    svSecAll = list.length > 0 && svSheetMemo.full && R.every(every);
    // (svSecCopies: the frame draws copies, every one of the root's sectors or not: a shape's band and tint, drawn once,
    // then stand for each copy's, unshared, svInvArg's secAll)
    svSecCopies = list.length > 0;
    return list;
  }
  // ---------------- the layer of later planes' regions at rest, Inside regions (a part of the steps view) ----------------
  // svRestPullLayer(pane, a, inFrame): at rest on plane a, the layer of the regions of later planes over the colour (the
  // frame's pull layer, into the open frame when inFrame). Inside regions a glide frame draws the principal sheet's image
  // alone (svCopySheets is off), so on a plane the chain reaches only in part (svReachPart) the layer is the inverse
  // pass's as the glide into a draws it at its end (svRestLayerDraw): a region's fill and band only where plane 0
  // reaches, the picture both glides beside the rest frame come to (#3734). That draw waits for its programs' first draw
  // in a frame no pane shows (svRestLayerWarm: by svRestLayerSoon, or by the plane's job at rest, svRestLayerJob), as a
  // cold program's first draw is never a live frame's: until then the layer is drawPreimage's (stagePullbacks), the
  // regions pulled back through the later steps alone, and the pane switches once, crossfaded (svRestFadeKeep).
  // Everywhere (whose glides draw the other sheets' copies), and where the pass cannot draw, it is drawPreimage's
  // (svRestStagedOff, a test hook's, __cmwSteps({ restStaged: false }): drawPreimage's layer on every plane;
  // svRestLayerRec: the last rest frame's layer, { a, path: 'staged' | 'preimage', first: the path of the first rest frame
  // of its key, n: how often its path changed while its key did not, drawn: the rest frames' layers drawn so far, at: when
  // the last was drawn and sw: the first by the inverse pass of its key (performance.now), warm: the warm draw's start, its
  // own time and its time to its fence, ms, fade: the switch's crossfade, { t0, end (performance.now), or null if it was
  // ended early or snapped, old: the kept frame's alpha in each frame it drew })
  let svRestStagedOff = false, svRestLayerT = 0, svRestLayerRec = { a: null, key: null, path: null, first: null, n: 0, drawn: 0, at: 0, sw: null, warm: null, fade: null };
  const svRestLayerWarm = new Set(), SV_REST_LAYER_WARM_MAX = 64;
  // (the key of plane a's layer programs: the chain, the surface, scope and colour plane, the opacity, the sheets and the
  // shapes, as svInvListKey's but for the plane shown, which a job of another plane's warms them from)
  const svRestLayerKey = (a) => `${svStepsSig()}|${SV.surf}|${SV.scope}|${svT()}|${svOpacity()}|${S.sheets ? 1 : 0}|${S.shapes.map((x) => `${x.id}:${x.kind}:${x.expr || ''}:${x.visible === false ? 0 : 1}:${shapeStage(x)}`).join(',')}|${a}`;
  // whether plane a's rest frame draws its layer by the inverse pass once warm (scope: the scope it is drawn in)
  const svRestLayerWants = (a, scope) => svMaskOn(scope) && !svRestStagedOff && svPlanes().indexOf(a) > 0 && svReachPart(a);
  function svRestPullLayer(pane, a, inFrame) {
    const key = svRestLayerKey(a);
    let path = 'preimage';
    if (svRestLayerWants(a)) {
      const f = { open: inFrame };
      if (!svRestLayerWarm.has(key)) svRestLayerSoon(a);
      else if (svRestLayerDraw(pane, a, f) === 'drawn') { path = 'staged'; if (f.open && !inFrame) GLR.blit(pane.ctx); }
    }
    const r = svRestLayerRec;
    const same = r.key === key;
    const at = performance.now(), sw = (same && r.sw) || (path === 'staged' ? at : null);
    svRestLayerRec = { a, key, path, first: same ? r.first : path, n: same ? r.n + (r.path !== path ? 1 : 0) : 0, drawn: r.drawn + 1, at, sw, warm: r.warm, fade: same ? r.fade : null };
    if (path === 'preimage') stagePullbacks(pane, a, inFrame, true);
    const f = svRestFade;
    if (f && (f.key !== key || pane !== paneL)) svRestFade = null;
    else if (f && f.t0) { svRestFade = null; f.fade.cut = at; }
    else if (f && !f.t0 && same && r.path === 'preimage' && path === 'staged') queueMicrotask(() => svRestFadeStart(f));
  }
  // The switch from drawPreimage's layer to the inverse pass's at rest, crossfaded over SV_REST_FADE_MS (snapped under
  // reduced motion), so the band past the reach fades out rather than going in one frame: the pane's frame by
  // drawPreimage's layer is kept when the warm draw is done (svRestFadeKeep), and once the first frame by the inverse
  // pass's is drawn (a microtask after it, before the page paints), the pane shows it with the kept frame over it at
  // alpha 1 - t, one animation frame at a time, t advancing at most SV_REST_FADE_STEP_MS a frame (a slow frame does not
  // jump). An input, motion, another plane or key, or a new size of the pane ends it and the pane is drawn again; a later
  // frame of the pane at rest (a redraw or a new view) ends it as drawn (fade.cut) (svRestFade: { key, a, old, nu (the two
  // frames), at, t0, t, prev (the last frame's time), fade (svRestLayerRec's) })
  const SV_REST_FADE_MS = 200, SV_REST_FADE_STEP_MS = 33;
  let svRestFade = null;
  // a copy of canvas c, its 2D context made with options o (getContext's: { willReadFrequently: true } for a copy read
  // back on the CPU)
  const svCanvasCopy = (c, o) => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; /** @type {CanvasRenderingContext2D} */ (k.getContext('2d', o)).drawImage(c, 0, 0); return k; };
  function svRestFadeKeep(a, key) {
    const r = svRestLayerRec;
    svRestFade = !svReduced() && paneL && r.key === key && r.path === 'preimage' && svStage() === a && !svMoving()
      ? { key, a, old: svCanvasCopy(paneL.ctx.canvas), nu: null, at: performance.now(), t0: 0, fade: null } : null;
  }
  function svRestFadeStart(f) {
    if (svRestFade !== f) return;
    const c = paneL.ctx.canvas;
    if (c.width !== f.old.width || c.height !== f.old.height) { svRestFade = null; return; }
    f.nu = svCanvasCopy(c); f.t0 = f.prev = f.quiet = performance.now(); f.t = 0;
    f.fade = svRestLayerRec.fade = { t0: f.t0, end: null, cut: null, old: [] };
    svRestFadeTick(f, f.t0);
  }
  function svRestFadeTick(f, now) {
    if (svRestFade !== f) return;
    const c = paneL.ctx.canvas;
    if (lastInputT > f.at || svMoving() || svStage() !== f.a || svRestLayerKey(f.a) !== f.key || c.width !== f.nu.width || c.height !== f.nu.height) {
      svRestFade = null; requestRender('L'); return;
    }
    const t = svFadeStep(f, now, SV_REST_FADE_MS);
    f.fade.old.push(+(1 - t).toFixed(3));
    if (t < 1) requestAnimationFrame((n) => svRestFadeTick(f, n));
    else { f.fade.end = now; svRestFade = null; }
  }
  // a step of crossfade f on the page's pane, at the animation frame's time now (ms) -> f.t: f.t (0 to 1) goes on by the
  // ms since f.prev, at most SV_REST_FADE_STEP_MS of them, over ms, so a slow frame does not jump; frame f.nu is drawn,
  // and f.old over it at alpha 1 - f.t while f.t < 1 (f.nu and f.old: copies of the pane, its size in device pixels).
  // svRestFadeTick's, and the deeper mesh's swap's (smDeepFadeTick)
  function svFadeStep(f, now, ms) {
    const t = f.t = Math.min(1, f.t + Math.max(0, Math.min(SV_REST_FADE_STEP_MS, now - f.prev)) / ms);
    f.prev = Math.max(f.prev, now);
    svFadeOver(paneL, f.nu, 1);
    if (t < 1) svFadeOver(paneL, f.old, 1 - t);
    return t;
  }
  // The Landscape's patches chosen again at rest after a glide (svLandRepick), when the choice differs from the glide's: the pane's
  // frame is kept (svLandFadeKeep) and a frame asked for; once that frame, which draws the new patches, is drawn (a microtask after
  // svLandKeep, which its draw calls), the pane shows it with the kept frame over it at alpha 1 - t, one animation frame at a time
  // over SV_LAND_FADE_MS (svFadeStep: two 2D copies a frame, no draw), from t1: until then, while a program the new patches need
  // links or has just landed (GLR.pendingLinks, svRedrawDue: its frames are drawn) and SV_LAND_QUIET_MS after the last frame drawn
  // (quiet), for at most SV_LAND_SETTLE_MS, the kept frame shows whole, so the steps are not spread over those frames, which take
  // seconds on a software renderer. An input (a Play press among them), motion or a Play's wait (SV.gate), a new key, the
  // Landscape left or a new size of the pane ends it at once, the new frame put back in place of the step drawn; a later frame of
  // the pane at the same key is kept as the new frame and the step drawn over it again (svLandFadeRedraw), and one asked for by
  // something else than an input waits for its end (svLandFadeHolds), as the idle work does (svHandFading). Snapped under reduced
  // motion (svLandFade: { key, old, nu, at, t, prev, t0, quiet, t1 }; svLandFadeRec: picks, the searches at rest that ended, fades,
  // the fades begun, and the last's { t0, end, cut, old: the kept frame's alpha in each step, at: each step's ms from t0, wait:
  // t1 - t0, held: the frames it held, redraws: the frames drawn during it }, for the test hooks)
  const SV_LAND_FADE_MS = 200, SV_LAND_QUIET_MS = 100, SV_LAND_SETTLE_MS = 5000;
  let svLandFade = null, svLandRepickOn = true;
  const svLandFadeRec = { picks: 0, fades: 0, last: null };
  // whether that fade is under way, for the idle work that waits for it (svHandFading): begun, and for at most SV_HAND_HOLD_MAX_MS
  // after its steps began (t1)
  const svLandFading = () => !!svLandFade && !!svLandFade.t0 && performance.now() - (svLandFade.t1 || svLandFade.t0) <= SV_HAND_HOLD_MAX_MS;
  function svLandFadeKeep(key) {
    svLandFade = !svReduced() && paneL && lLand() && !offRender && !SV.offscreen
      ? { key, old: svCanvasCopy(paneL.ctx.canvas), nu: null, at: performance.now(), t: 0, prev: 0, t0: 0 } : null;
  }
  // whether the left pane's frame waits for the fade under way (renderLeft): a frame something other than an input, motion or a
  // program that landed (svRedrawDue, which svReady waits for) asks for meanwhile (a refinement, an idle job's) is drawn once it
  // ends (f.late), so its steps are the 2D copies alone
  function svLandFadeHolds(pane) {
    const f = svLandFade;
    if (!f || !f.t0 || pane !== paneL || lastInputT > f.at || svMoving() || SV.gate || svRedrawDue || offRender || SV.offscreen) return false;
    f.late = true;
    svLandFadeRec.last.held++;
    return true;
  }
  function svLandFadeEnd(f, how) {
    if (svLandFade !== f) return;
    svLandFade = null;
    if (f.late) requestRender('L');
    if (svLandFadeRec.last && f.t0) svLandFadeRec.last[how] = performance.now();
  }
  function svLandFadeDrawn(key) {
    const f = svLandFade;
    if (!f || offRender || SV.offscreen) return;
    if (f.key !== key) svLandFadeEnd(f, 'cut');
    else queueMicrotask(() => (f.t0 ? svLandFadeRedraw(f) : svLandFadeStart(f)));
  }
  // a frame of the pane drawn during fade f, once drawn: kept as its nu, and the fade's step drawn over it again
  function svLandFadeRedraw(f) {
    const c = paneL.ctx.canvas;
    if (svLandFade !== f || c.width !== f.nu.width || c.height !== f.nu.height) return;
    f.nu = svCanvas(f.nu, paneL);
    f.nu.getContext('2d').drawImage(c, 0, 0);
    f.quiet = performance.now();
    svFadeStep(f, f.prev, SV_LAND_FADE_MS);
    svLandFadeRec.last.redraws++;
  }
  function svLandFadeStart(f) {
    const c = paneL.ctx.canvas;
    if (svLandFade !== f || f.t0) return;
    if (c.width !== f.old.width || c.height !== f.old.height) { svLandFade = null; return; }
    f.nu = svCanvasCopy(c); f.t0 = f.prev = f.quiet = performance.now();
    svLandFadeRec.fades++;
    svLandFadeRec.last = { t0: f.t0, end: null, cut: null, old: [], at: [], held: 0, redraws: 0 };
    svLandFadeTick(f, f.t0);
  }
  function svLandFadeTick(f, now) {
    if (svLandFade !== f) return;
    const c = paneL.ctx.canvas, same = c.width === f.nu.width && c.height === f.nu.height;
    if (lastInputT > f.at || svMoving() || SV.gate || !lLand() || svLandPoleMemo.key !== f.key || !same) {
      if (same) svFadeOver(paneL, f.nu, 1);
      else requestRender('L');
      svLandFadeEnd(f, 'cut');
      return;
    }
    // (the new frame settles first: while a program links or lands and its frames are drawn, the kept frame shows whole)
    if (!f.t1 && (svRedrawDue || GLR.pendingLinks || now - f.quiet < SV_LAND_QUIET_MS) && now - f.t0 < SV_LAND_SETTLE_MS) {
      f.prev = Math.max(f.prev, now);
      svFadeStep(f, f.prev, SV_LAND_FADE_MS);
      requestAnimationFrame((n) => svLandFadeTick(f, n));
      return;
    }
    if (!f.t1) { f.t1 = f.prev = now; svLandFadeRec.last.wait = Math.round(now - f.t0); }
    const t = svFadeStep(f, now, SV_LAND_FADE_MS);
    svLandFadeRec.last.old.push(+(1 - t).toFixed(3));
    svLandFadeRec.last.at.push(Math.round(now - f.t0));
    if (t < 1) requestAnimationFrame((n) => svLandFadeTick(f, n));
    else svLandFadeEnd(f, 'end');
  }
  // the layer of plane a's regions of later planes as the glide into a draws it at its end (svStagedLayer at u = 1), into
  // the frame gl -> svStagedLayer's answer. The shape records are packed with the later planes' regions first, as the
  // glide's paths pack them (svInvPaths): the rest frame's own paths pack them without
  function svRestLayerDraw(pane, a, gl) {
    const j = svPlanes().indexOf(a), g = Object.assign(svBetween(j - 0.5, null), { u: 1, map: { mode: 1, hi: a, t: 1 }, H: homF(a, 1), near: a });
    packRecs([], true);
    return svStagedLayer(pane, gl, g);
  }
  // plane a's layer warmed for its key: drawn into a frame no pane shows (a warm job's, glideRevWarmJob) -> 'pending'
  // while a program links, else then (f) once the GPU has run it (GLR.gpuDone): the key kept as warm and the pane
  // asked for again
  function svRestLayerJob(a, f = () => {}) {
    const key = svRestLayerKey(a);
    if (svRestLayerWarm.has(key)) return f();
    const t0 = performance.now(), r = glideRevWarmJob(() => svRestLayerDraw(paneL, a, { open: false, offView: false })), t1 = performance.now();
    if (r === 'pending') return 'pending';
    const fin = () => {
      svRestLayerRec.warm = [t0, t1 - t0, performance.now() - t0];
      if (svRestLayerWarm.size >= SV_REST_LAYER_WARM_MAX) svRestLayerWarm.delete(svRestLayerWarm.values().next().value);
      svRestLayerWarm.add(key);
      svRestFadeKeep(a, key);
      requestRender('L');
      f();
    };
    if (GLR.gpuDone) GLR.gpuDone().then(fin); else fin();
  }
  // the warm job of plane a's layer when the pane rests there cold (a page opened on it, or a jump the jobs had not
  // made ready), at a quiet moment as the jobs at rest are (svInvWarmNext): in an idle callback, SV_WARM_IDLE_MS after the
  // last input, once the view's idle work (svIdleLeft: the frames it asks for) and the jobs' queue (their draws into
  // frames no pane shows) are done, so nothing on the page waits on the program's first draw: drawn beside the jobs' own
  // draws, it held the main thread 0.9 to 1.3 s on lavapipe; looked at again every SV_INV_WARM_AGAIN_MS until then and while a program links; dropped once
  // the pane leaves the plane or the key changes (the next rest frame asks again)
  function svRestLayerSoon(a) {
    if (svRestLayerT) return;
    const key = svRestLayerKey(a);
    svRestLayerT = setTimeout(() => svIdle(() => {
      svRestLayerT = 0;
      if (svMoving() || svStage() !== a || svRestLayerKey(a) !== key) return;
      if (interacting() || svIdleLeft() || svInvJobs.length || svInvFlushing || performance.now() - lastInputT < SV_WARM_IDLE_MS) { svRestLayerSoon(a); return; }
      if (svRestLayerJob(a) === 'pending') svRestLayerSoon(a);
    }), SV_INV_WARM_AGAIN_MS);
  }
  // the inverse ops whose image is the whole plane (bar a point or two): any other (a root's sector, a logarithm's strip,
  // IJOUK's half, a table's or a blend's unknown reach) leaves part of the next plane unreached; ROOTPOW is whole only
  // as a positive whole power
  const SV_REACH_WHOLE = new Set(['AFF', 'MOB', 'IPOW', 'EXP', 'EXPC', 'EXPM1', 'JOUK', 'CONJ', 'QUAD', 'NEWT', 'REPT']);
  const svOpWhole = (o) => SV_REACH_WHOLE.has(o.kind) || /^RAT\d+$/.test(o.kind)
    || (o.kind === 'ROOTPOW' && o.p.s.im === 0 && o.p.s.re >= 1 && Math.abs(o.p.s.re - Math.round(o.p.s.re)) < 1e-12);
  // svReachPart(a): whether plane 0 reaches plane a only in part, by the ops of plane a's inverse paths at rest (kept for
  // the chain's key and a: svInvPaths packs the shapes again)
  let svReachMemo = null;
  function svReachPart(a) {
    const key = `${svInvKey()}|${a}`;
    if (svReachMemo && svReachMemo.key === key) return svReachMemo.v;
    const h = svInvPaths(a, null, 'flat', { r: null });
    svReachMemo = { key, v: !!h && h.paths.some((p) => p.plan.ops.some((o) => !svOpWhole(o))) };
    return svReachMemo.v;
  }
  // ---------------- the sheet window of a glide's copies (a part of the steps view) ----------------
  // svSheetWins(b, win) -> W(e, st): the sheets on each side of the principal one that svGlideSheets reads for an
  // infinitely sheeted piece e (Funcs.sheetSteps') of step st, the Landscape's "sheets ±" (sheetWOf(S.sheetW)); and
  // W.has(e, st, o), whether it copies offset o. With win (the Landscape's box, landBox), a log whose plane is b copies the
  // range lo … hi of the sheets win shows on plane b, at least the "sheets ±" choice each side: sheet j of a log cut at
  // θ holds Im w in (θ − 2π + 2πj, θ + 2πj], so the window's Im range [y0, y1] lies on sheets ceil((y0 − θ)/2π) …
  // ceil((y1 − θ)/2π), offsets from the step's own sheet k (a view panned off the real axis has its own sheets, not a
  // symmetric window). svGlideSheets keeps SV_GLIDE_SHEETS_MAX − 1 copies, so a wider range is trimmed at its farther
  // end, or at both ends where they are as far, and a window centred on the axis keeps its copies symmetric
  // (sheets −3 … 3, not +4 without −4). W.sig: the range, for svGlideSheets' memo key (a pan or zoom that keeps it keeps
  // the copies); W.max: the farther end of step b's
  function svSheetWins(b, win) {
    const W0 = sheetWOf(S.sheetW), st = S.steps[b - 1], cap = (SV.sheetsMax || SV_GLIDE_SHEETS_MAX) - 1;
    let kLo = -W0, kHi = W0;
    if (win && st && st.type === 'log') {
      const th = svCut(st) * Math.PI / 180, k = st.params.k || 0, sheet = (y) => Math.ceil((y - th) / (2 * Math.PI)) - k;
      kLo = Math.min(-W0, sheet(win.y0)); kHi = Math.max(W0, sheet(win.y1));
      while (kHi - kLo > cap) { const a = -kLo, c = kHi; if (a >= c) kLo++; if (c >= a) kHi--; }
    }
    const log = (e, s) => e.k === b && !!s && s.type === 'log' && !!win;
    const W = (e, s) => (log(e, s) ? Math.max(-kLo, kHi) : W0);
    return Object.assign(W, { sig: `${W0}|${kLo},${kHi}`, max: Math.max(-kLo, kHi), has: (e, s, o) => !log(e, s) || (o >= kLo && o <= kHi) });
  }
