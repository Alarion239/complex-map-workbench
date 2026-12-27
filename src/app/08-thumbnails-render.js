  // ---------------- render scheduling ----------------
  const dirty = { L: false, R: false, OL: false, OR: false, P: false, G: false }; // G: the legend chip
  // renderAsks: how many times a frame of the left pane has been asked for by a change (requestRender, a view tween, a
  // motion remapped onto an edited chain); the frames a held glide draws over and over count only through their place,
  // the view and the chain (svRenderMoving keeps the held frame on the pane while none of these changed)
  let rafId = 0, renderAsks = 0;
  // askNote(tag, ms): while a test keeps the asker ring (__cmwAskRing, the test hook), notes each ask for the left pane
  // ('ask', 'changed') and each full draw of it; null otherwise
  let askNote = null;
  function requestRender(...which) {
    for (const w of which.length ? which : ['L', 'R']) if (w) { dirty[w] = true; if (w === 'L') renderAsks++; }
    if (askNote && (!which.length || which.includes('L'))) askNote('ask');
    if (!rafId) { rafId = requestAnimationFrame(frame); rafReqT = performance.now(); }
  }
  // the left pane's picture changed in the frame under way: drawn in it, and counted (renderAsks) so that a held frame
  // is not kept over it. Every direct write of dirty.L that changes what the pane shows goes through here
  function leftChanged() { dirty.L = true; renderAsks++; if (askNote) askNote('changed'); }
  let lastInputT = 0, motionInT = 0;
  // motionInT: the last CONTINUOUS input (a wheel, a pointer moved with a button down, a range slider's input, a held
  // key); a hover or a single click is not motion (interacting(): a ready inverse program is not held back for it)
  for (const ev of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'input']) window.addEventListener(ev, (/** @type {any} */ e) => {
    const t = performance.now();
    lastInputT = t;
    if (ev === 'wheel' || (ev === 'pointermove' && e.buttons) || (ev === 'input' && e.target && e.target.type === 'range') || (ev === 'keydown' && e.repeat)) motionInT = t;
    if (ev === 'input' && typedField(e.target)) { typedEl = e.target; typedT = t; }
  }, { passive: true, capture: true });
  // A formula typed into a field (a step's, a parameter's) is applied at each keystroke, and the plane drawn follows
  // it. Where links are slow (GLR.slowLinks), the programs started ahead of their use wait until the edit is committed:
  // Enter or leaving the field (its change or focusout, typedCommit), or TYPED_COMMIT_MS without a keystroke. Those are
  // the steps view's prestart (svPrestartSoon), its idle job's meshes (svMeshHeld), its warm-up at rest (svInvWarmNext)
  // and the warm-up's groups (the init part's warmNext). Each would otherwise link programs for every prefix of the
  // formula, which on FXC queues seconds of links for formulas no one draws. TYPED_COMMIT_MS is shorter than the 2 s
  // after which a glide must find its programs linked, and longer than a pause between two keystrokes. A commit starts
  // what waited at once (svTypedCommit); the time-out has no event of its own, so what waited starts when it next
  // looks: the prestart's timer, armed again for the time left, the polls of warmNext and svInvWarmNext, and the idle
  // job, which the prestart starts again (svPolesWatch).
  // Any text field counts (typedField): the fields whose typing changes the chain or its shapes (a step's parameters,
  // the thread's own editor, a shape's fields) share no mark, and one left out would link for every prefix again.
  // Typing in another field (a name, a search) holds what waits for a commit all the same, for at most TYPED_COMMIT_MS:
  // a prestart an earlier chain edit armed, the idle job's meshes, the warm-up at rest, and the warm-up's groups, which
  // wait a second after any input anyway (lastInputT).
  // (The warm-up at rest also waits for the rest of svReady, which the held prestart keeps from being ready, and then
  // SV_WARM_IDLE_MS after the last input, or, for the jobs ready waits for, after the last continuing input or keystroke
  // in a field (typedT); its own hold does not rest on those two.)
  // typedEl: the field typed in, until the edit is committed; typedT: its last keystroke; typingHold() -> the ms left to
  // wait (0: nothing held)
  const TYPED_COMMIT_MS = 1000;
  let typedEl = null, typedT = 0;
  const typedField = (t) => !!t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|number)$/.test(t.type)) || !!t.isContentEditable);
  const slowNow = () => !!(GLR.slowLinks && GLR.slowLinks());
  function typingHold() {
    if (!typedEl) return 0;
    const left = TYPED_COMMIT_MS - (performance.now() - typedT);
    if (left <= 0 || document.activeElement !== typedEl || !slowNow()) { typedEl = null; return 0; }
    return left;
  }
  // The colour plot's own program, which the plane drawn needs, waits for a pause in the typing as well where links are
  // slow: TYPED_LINK_PAUSE_MS without a keystroke, or a commit, links it (GLR's hold, api.colourHold; #2910). Each prefix
  // linked would queue its link on FXC ahead of the formula the user wants; meanwhile the plane draws the CPU stand-in of
  // the formula as typed (colourStandIn), not an earlier prefix's picture. The pause is longer than the 450 ms between
  // two keystrokes of a paced typing (test/typed_links_cmd.js), so a formula typed at that pace links once, and shorter
  // than TYPED_COMMIT_MS. typedLinkHold(id) -> the ms left of the hold of program id (0: none); at the first ask for an
  // id it asks for the next frame of the left pane, which starts the stand-in, and at a keystroke's first ask one at the
  // hold's end (typedLinkT), which starts the link; a commit asks for one at once
  const TYPED_LINK_PAUSE_MS = 600;
  let typedLinkT = 0, typedLinkAt = 0, typedLinkId = '';
  function typedLinkHold(id) {
    if (!typedEl || document.activeElement !== typedEl || !slowNow()) return 0;
    const left = TYPED_LINK_PAUSE_MS - (performance.now() - typedT);
    if (left <= 0) return 0;
    if (id !== typedLinkId) {
      typedLinkId = id;
      // (the next frame: the plane's stand-in starts from the ask GLR records now, heldAt)
      setTimeout(() => requestRender('L'), 0);
    }
    if (typedLinkAt !== typedT) {
      typedLinkAt = typedT;
      clearTimeout(typedLinkT);
      typedLinkT = setTimeout(() => requestRender('L'), left + 5);
    }
    return left;
  }
  // (committed: what waited starts now. Whether anything waited is read from the time since the last keystroke, not from
  // typingHold: when focus leaves the field, the page's focus has already moved by its change and focusout)
  const typedCommit = (/** @type {any} */ e) => {
    if (!typedEl || e.target !== typedEl) return;
    const held = performance.now() - typedT < TYPED_COMMIT_MS && slowNow();
    typedEl = null;
    if (held) { svTypedCommit(); requestRender('L'); }
  };
  window.addEventListener('change', typedCommit, true);
  window.addEventListener('focusout', typedCommit, true);
  // (a text field focused where links are slow: the stand-in's program, which the hold's first frames draw with, links
  // ahead of the first keystroke, as a view's no pane shows yet: GLR.prestart's offView)
  window.addEventListener('focusin', (/** @type {any} */ e) => { if (typedField(e.target) && slowNow() && GLR.prestart) GLR.prestart(['colorStandIn'], true); }, true);
  // ---------------- the start-up bar ----------------
  // A thin bar at the top of the page while the programs of the first frames and of the background warm-up (WARM, in
  // the init part) are still linking: counted from the GPU layer's own program lists (GLR.warmStatus), never from
  // timers. It shows only when work is still pending 300 ms after it began (GLR.warmBarStep), so a warm program cache
  // shows nothing, and it never takes input. warmDriver: set by the init part, {finished(), phase()}.
  let warmDriver = null, warmS = null, warmBarT = 0, warmLast = '';
  function warmCounts() {
    const st = GLR.warmStatus(homAll() ? [3] : [1]);
    // (every warm-up group started and nothing compiling: a program that is still not linked never will be, e.g. one
    // the chain cannot have; the bar must not wait for it)
    const fin = !!(warmDriver && warmDriver.finished()) && !st.pending;
    if (fin) st.done = st.total;
    // (the total is unknown while the chain's programs are not listed yet and something is compiling: the sweep, not a number)
    st.unknown = !st.known && st.pending > 0;
    st.phase = !st.known ? 'first' : warmDriver ? warmDriver.phase() : 'first';
    return st;
  }
  function warmUpdate() {
    warmBarT = 0;
    const el = $('warmBar');
    if (!el || !GLR.ok || !GLR.warmStatus) return;
    const st = warmCounts();
    warmS = GLR.warmBarStep(warmS, st, performance.now());
    const pct = Math.round(warmS.frac * 100);
    const sig = `${warmS.visible}|${warmS.indet}|${pct}|${st.done}|${st.total}|${I18N.lang}`;
    if (sig !== warmLast) {
      warmLast = sig;
      el.hidden = !warmS.visible;
      el.classList.toggle('indet', warmS.indet);
      el.style.setProperty('--warm', warmS.frac.toFixed(3));
      el.setAttribute('aria-label', $t('Preparing the page'));
      if (warmS.indet) { el.removeAttribute('aria-valuenow'); el.removeAttribute('aria-valuetext'); }
      else { el.setAttribute('aria-valuenow', String(pct)); el.setAttribute('aria-valuetext', $t('Preparing {done} of {total} shaders, first time only', { done: st.done, total: st.total })); }
    }
    // (it ticks while there is work or the bar is up; a frame that waits for a program, or a program that lands, starts it again)
    if (warmS.visible || st.total > st.done || st.unknown) warmBarT = setTimeout(warmUpdate, 150);
  }
  function warmKick() { if (!warmBarT) warmBarT = setTimeout(warmUpdate, 0); }
  // TEST-HOOK (dropped from the published page by build.py)
  // test hook: __cmwAskRing(on): true starts the asker ring afresh, false stops it -> its entries (null when off): the
  // latest 400 { t, tag, ms }, an ask's tag its callers, nearest first ('changed<' before them for leftChanged's)
  let askRing = null;
  /** @type {any} */ (window).__cmwAskRing = (on) => {
    const r = askRing;
    if (on === true) {
      askRing = [];
      askNote = (tag, ms) => {
        const who = tag === 'ask' || tag === 'changed' ? (new Error().stack || '').split('\n').slice(3, 6)
          .map((x) => (/at (\S+)/.exec(x) || [])[1]).filter(Boolean).join('<') : '';
        if (askRing.length >= 400) askRing.shift();
        const t = Math.round(performance.now());
        askRing.push({ t, tag: tag === 'ask' ? who : tag === 'changed' ? 'changed<' + who : tag, ms });
      };
    } else if (on === false) { askRing = null; askNote = null; }
    return r && r.slice();
  };
  // test hook: the counts, the phase, whether the bar shows and how far it is
  /** @type {any} */ (window).__cmwWarm = () => {
    if (!GLR.ok || !GLR.warmStatus) return { done: 0, total: 0, pending: 0, visible: false, phase: 'none', frac: 0 };
    const st = warmCounts();
    return { done: st.done, total: st.total, pending: st.pending, visible: !!(warmS && warmS.visible), phase: st.phase, frac: warmS ? warmS.frac : 0, indet: !!(warmS && warmS.indet), groups: st.groups };
  };
  // TEST-HOOK
  // cameras: 28° telephoto. dist is the fit distance for the bounding sphere at the pane's aspect; render3D and
  // renderSphereLeft refit it every frame (refitCam), so zoom limits (0.4–4 × dist) and resets stay relative to the fit.
  const CAM3 = { yaw: -38 * DEG, pitch: 30 * DEG, dist: 1.77 / Math.sin(14 * DEG) * 1.05, tx: 0, ty: 0, tz: -0.04, fov: 28 * DEG };
  const cam = Object.assign({ vyaw: 0, vpitch: 0 }, CAM3);
  const camTweens = [];
  // a new fit distance (pane resized, box aspect or height scale changed) rescales the user's zoom with it
  // the Landscape camera's fitted distance. The block's bounding sphere fits the pane's narrower side; on a
  // portrait phone that fit leaves the surface a small picture in the middle (about 230 × 330 px of a 412 × 680 plane). There
  // the block's own corners, as the default camera sees them, are fitted to the width and to the height, never farther
  // than the sphere's fit. Every other pane keeps the sphere's fit.
  function landFitDist(geo, pane) {
    const sph = GLR.fitDist(geo.radius, CAM3.fov, pane.w, pane.h, 1.05);
    if (!(Phone.isOn && Phone.isOn()) || !(pane.w > 0 && pane.h > pane.w * 1.05)) return sph;
    const y = CAM3.yaw, p = CAM3.pitch;
    const u = [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)];   // from the target to the eye
    const rl = Math.hypot(u[0], u[1]) || 1, r = [-u[1] / rl, u[0] / rl, 0];        // the screen's right (f × z, f = -u)
    const up = [-r[1] * u[2], r[0] * u[2], r[1] * u[0] - r[0] * u[1]];               // the screen's up (r × f)
    const tv = Math.tan(CAM3.fov / 2), th = tv * pane.w / pane.h, m = 1.02;          // (the plate holds the labels)
    let d = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const z of [geo.floorZ, geo.H]) {
      const q = [sx * geo.ext[0], sy * geo.ext[1], z - geo.center[2]];
      const dot = (a) => a[0] * q[0] + a[1] * q[1] + a[2] * q[2];
      d = Math.max(d, dot(u) + Math.abs(dot(r)) * m / th, dot(u) + Math.abs(dot(up)) * m / tv);
    }
    return d > 0 && isFinite(d) ? Math.min(sph, d) : sph;
  }
  function refitCam(c, base, fit) {
    if (!(fit > 0 && fit < 1e6) || Math.abs(fit - base.dist) <= 1e-9 * fit) return;   // (a collapsed pane gives no fit)
    const k = fit / base.dist;
    c.dist *= k;
    for (const tw of camTweens) if (tw.c === c) { tw.from.dist *= k; tw.to.dist *= k; }
    base.dist = fit;
  }
  function tweenCam(c, target) {
    for (let i = camTweens.length - 1; i >= 0; i--) if (camTweens[i].c === c) camTweens.splice(i, 1);
    const to = Object.assign({}, { yaw: c.yaw, pitch: c.pitch, dist: c.dist, tx: c.tx, ty: c.ty }, target);
    c.vyaw = c.vpitch = 0;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(c, to); requestRender('L'); return; }
    // take the short way round in yaw
    let dy = (to.yaw - c.yaw) % TAU; if (dy > Math.PI) dy -= TAU; if (dy < -Math.PI) dy += TAU;
    camTweens.push({ c, from: { yaw: c.yaw, pitch: c.pitch, dist: c.dist, tx: c.tx, ty: c.ty }, to: Object.assign(to, { yaw: c.yaw + dy }), t0: performance.now(), ms: 400 });
    requestRender('L');
  }
  // A camera let go while it turns keeps turning on its momentum: vyaw and vpitch are its turn in a step of 1/60 s, and each step
  // takes 0.9 of the last one's, until both are under SPIN_END (camSpin). Time sets the steps, not the frames: a frame that covers k
  // steps (its time over SPIN_STEP_MS, 1 at 60 fps) turns the camera by their sum, a geometric series, and shrinks the turn by
  // 0.9^k. The spin takes about 0.85 s and ends in the same place at any frame rate; at k = 1 it is the one step, exactly
  const SPIN_DECAY = 0.9, SPIN_STEP_MS = 1000 / 60, SPIN_END = 1e-4;
  // A drag's release speed is the last move's turn scaled from the time the move took to a step: a finger of one speed lets go with the same spin
  // whether the pointer reports 30, 60 or 120 moves a second. The time is clamped to SPIN_MOVE_MS: a move under 4 ms (coalesced events, not a
  // finger's pace) is read as 4, and one over 250 ms (a frame of a weak phone, or a pause) as 250, so that a move after a long gap gives its
  // small speed and not a larger one; no time of its own (none since the last move, or none before) is one step
  const SPIN_MOVE_MS = [4, 250];
  const spinMoveScale = (dt) => (dt > 0 ? SPIN_STEP_MS / Math.max(SPIN_MOVE_MS[0], Math.min(SPIN_MOVE_MS[1], dt)) : 1);
  let spinT = null;   // (the time of the last frame that turned the camera on its momentum; null: it was not turning)
  function spinStep(c, k) {
    const f = Math.pow(SPIN_DECAY, k);
    c.yaw += c.vyaw * ((1 - f) / (1 - SPIN_DECAY));
    c.pitch = Math.max(pitchMin(c), Math.min(88 * DEG, c.pitch + c.vpitch * ((1 - f) / (1 - SPIN_DECAY))));
    c.vyaw *= f; c.vpitch *= f;
  }
  function frame(ts) {
    rafId = 0;
    let again = false;
    liveMsUsed = 0;
    const frameT0 = performance.now();
    frameStartT = frameT0;
    // (the time from the request to this callback: the rAF timestamp is the frame's begin time, which can precede the
    // request)
    frameLag = Math.max(0, performance.now() - rafReqT);
    prepMs = 0;
    // camera tweens and inertia in 3D views
    for (let i = camTweens.length - 1; i >= 0; i--) {
      const tw = camTweens[i];
      const u = Math.min(1, (performance.now() - tw.t0) / tw.ms), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      for (const k of ['yaw', 'pitch', 'dist', 'tx', 'ty']) tw.c[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      if (u >= 1) camTweens.splice(i, 1);
      dirty.L = true;
      again = true;
    }
    // (the landscape and the z-globe orbit in X: a frame turns the camera by the time it covers, spinStep)
    const cc = lLand() ? cam : lGlobe() ? leftCam() : null;
    if (cc && !drag && (Math.abs(cc.vyaw) > SPIN_END || Math.abs(cc.vpitch) > SPIN_END)) {
      // (the first frame of a spin is one step; the next ones cover the time since the frame before)
      spinStep(cc, spinT == null ? 1 : Math.max(0, (ts - spinT) / SPIN_STEP_MS));
      spinT = ts;
      // (the turn has died away: one rest frame once nothing else moves, camSpin)
      if (!(Math.abs(cc.vyaw) > SPIN_END || Math.abs(cc.vpitch) > SPIN_END)) { cc.vyaw = cc.vpitch = 0; setTimeout(() => { if (!interacting()) requestRender('L'); }, 170); }
      dirty.L = true;
      again = true;
    } else spinT = null;
    if (tweens.length) { stepTweens(ts); again = true; }
    svKeyOpen();
    if (svFrame(ts)) again = true;
    if (trans.glide && stepPeek(ts)) again = true;
    // overlays and marker rulers once per frame, after whichever planes were redrawn
    const ov = dirty.L || dirty.R || dirty.OL || dirty.OR;
    // (the steps view's keys change with leftStage(), at x = n + ½ of a glide: the key is repainted on the frame where its words change)
    let leg = dirty.G || dirty.R; // the legend repaints only when its key or the needle changed
    if (!leg && legendKeySig() !== legendState.L.sig) leg = true;
    dirty.G = false;
    // (each plane drawn says, after it, what its canvas shows only in words: paneSays … paneSaid)
    // (the carried colour's layers count the frames that draw the left pane: a moving frame's cut fades in on the next)
    if (dirty.L && lLand()) viewSegFollow();   // (the Landscape's View row follows its camera)
    if (dirty.L) { dirty.L = false; if (GLR.carryPeelFrames) GLR.carryPeelFrames(); paneSays(paneL); try { renderLeft(); } catch (e) { console.error(e); } paneSaid(paneL); }
    ledFirstFrame();
    dirty.R = false;
    dirty.OL = dirty.OR = false;
    if (invPaneQ.drew.L && invPaneQ.drew.R) for (const k of ['L', 'R']) if (invPaneQ[k]) invPaneQ[k].share = 0.5;
    invPaneQ.L = invPaneQ.R = null; invPaneQ.drew.L = invPaneQ.drew.R = false;
    if (ov) try { renderOverlays(); } catch (e) { console.error(e); }
    sndFrame();   // (sound: a re-pick under a still pointer waits for a frame drawn at the new layout)
    if (leg) try { drawLegend(); } catch (e) { console.error(e); }
    idleReadouts();
    if (dirty.P) { dirty.P = false; renderProps(); }
    // a shape drag whose frames run over the 60 fps budget twice takes the drag-time mesh cap (baseRes)
    if (drag && (drag.mode === 'handle' || drag.mode === 'move') && !drag.capMesh && performance.now() - frameT0 + frameLag > FRAME_BUDGET_MS + 2) {
      if ((drag.slow = (drag.slow || 0) + 1) >= 2) { drag.capMesh = true; dirty.L = dirty.R = true; again = true; }
    }
    // (a requestRender during this frame may already have asked for the next one: never two frame chains at once)
    if (again && !rafId) { rafId = requestAnimationFrame(frame); rafReqT = performance.now(); }
  }
  // (glide: ‹ › on a phone's chain row step the stage that rightStage() names (the chain row's chip, the exports, the
  // variable's name) from one step's plane to the next; nothing is drawn for it, and the panes stay as they are. glide,
  // the spring, is the position x in steps; trans.at the stage it rests on between two steps, -1 while it moves and when
  // it rests on F as ever)
  const trans = { glide: false, at: -1 };
  // the active steps of the chain when the deformation's range is all of it, one after another: the planes ‹ › step between
  function peekSteps() {
    const all = [];
    for (let k = 1; k <= nSteps(); k++) if (stepActive(k)) all.push(k);
    const r = morphRange();
    return all.length && !allAtOnce() && r.steps.length === all.length && r.steps.every((k, i) => k === all[i]) ? all : null;
  }
  // the glide ends: Y rests on F again
  function endPeek() {
    if (!trans.glide) return;
    trans.glide = false; trans.at = -1; glide.set(0);
    updateFocusUI(); scheduleFix(); requestRender('R');
  }
  // one frame of the glide; true while it moves
  function stepPeek(ts) {
    const L = S.view.main === 'xy' && peekSteps();
    if (!L) { endPeek(); return false; }
    if (glide.target > L.length) glide.to(L.length, L.length);
    if (glide.moving()) {
      const dt = glide.last ? (ts - glide.last) / 1000 : 1 / 60;
      glide.last = ts;
      glide.step(dt);
    }
    if (glide.moving()) { trans.at = -1; dirty.R = true; return true; }
    glide.last = 0;
    if (glide.x >= L.length - 1e-6) { endPeek(); return false; }
    const j = Math.round(glide.x), at = j === 0 ? L[0] - 1 : L[j - 1];
    if (trans.at !== at) { trans.at = at; dirty.R = true; updateFocusUI(); scheduleFix(); }
    return false;
  }

  // smooth view transitions
  const tweens = [];
  function tweenView(view, target, ms = 260, onDone) {
    for (let i = tweens.length - 1; i >= 0; i--) if (tweens[i].view === view) tweens.splice(i, 1);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { Object.assign(view, target); if (onDone) onDone(); requestRender('L', 'R'); return; }
    tweens.push({ view, from: { cx: view.cx, cy: view.cy, s: view.s }, to: target, t0: performance.now(), ms, onDone });
    requestRender();
  }
  // a view switch lands the plane tweens of X's view at once (they would move the next view's plane otherwise)
  function cancelTweens() {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      if (tw.view !== S.srcView && tw.view !== V.left) continue;
      Object.assign(tw.view, tw.to); tweens.splice(i, 1); if (tw.onDone) tw.onDone();
    }
  }
  function stepTweens(ts) {
    const now = performance.now();
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const u = Math.min(1, (now - tw.t0) / tw.ms);
      const e = 1 - Math.pow(1 - u, 3);
      // (a zoom about the point the start and end views share, Pane.tweenAt; a plain pan when the scale stays)
      const v = Pane.tweenAt(tw.from, tw.to, e);
      tw.view.cx = v.cx; tw.view.cy = v.cy; tw.view.s = v.s;
      if (u >= 1) { tweens.splice(i, 1); if (tw.onDone) tw.onDone(); }
    }
    leftChanged(); dirty.R = true;
  }
  // compute a fitted view for a pane without applying it
  function fittedView(pane, k, extraKs, F) {
    const saved = pane.view;
    const tmp = { cx: saved.cx, cy: saved.cy, s: saved.s };
    pane.setView(tmp);
    fitPane(pane, k, extraKs, F);
    pane.setView(saved);
    return tmp;
  }

  // change notifications
  let lastLeftSig = '';
  // a change that follows another within 150 ms, or comes from a drag, is part of a scrub: MathJax waits for a pause
  let lastChangeT = 0, scrubT = 0;
  function noteChange() {
    const now = performance.now();
    if (drag || now - lastChangeT < 150) { TeX.hush(); scrubT = now; }
    lastChangeT = now;
  }
  // (what the last chain change cost, ms, all of it and the fit of X's view in it (a series' fit samples it on the
  // CPU): a live change (a slider dragged) of a chain whose fit costs more than FIT_LIVE_MS keeps the view until the
  // drag ends, whose change at rest fits it; a field and a slider of a costly chain wait for a pause or the next frame
  // (paramField, onParamChange))
  let chainMs = 0, fitMs = 0;
  const FIT_LIVE_MS = 12;
  const chainCost = () => chainMs;
  function chainChanged(structural, o) {
    const t0 = performance.now();
    noteChange();
    rebuild();
    cmChain();   // (step uids, zero ids, constructions on f1's zeros and F(z0))
    soundFunctionChanged();
    if (structural) chainRebuilt();
    const fit = !(o && o.live && fitMs > FIT_LIVE_MS), tf = performance.now();
    const ls = leftStage() + ':' + chainSig[leftStage()];
    if (fit && leftStage() > 0 && leftAuto && ls !== lastLeftSig) { paneL.setView(V.left); fitPane(paneL, leftStage()); }
    if (fit) lastLeftSig = ls;
    if (fit) fitMs = performance.now() - tf;
    endPeek();
    svChainChanged();
    scheduleFix();
    updateLeds();
    refreshIntPop();
    if (Params.syncUnused) Params.syncUnused();   // ("Not used yet" follows the chain)
    requestRender('L', 'R', 'P');
    chainMs = performance.now() - t0;
  }
  function shapesChangedAll(structural) { shapesChanged(structural); }
  function shapesChanged(structural) {
    if (cmShapes()) structural = true;
    if (numberPoints()) structural = true;
    noteChange();
    if (structural) {
      updateFocusUI();
      buildShapeList();
    } else updateShapeList();
    scheduleFix();
    refreshIntPop();
    // (a selected disc's readout card, 19-readout.js, follows its edits)
    if (readoutOn(findShape(selected))) requestRender('L', 'R', 'P'); else requestRender('L', 'R');
  }
  // the view of a pane that frames box b (a margin of 7%; the square ±2 when b cannot be framed), not applied
  function boxView(pane, b) {
    const saved = pane.view, tmp = { cx: saved.cx, cy: saved.cy, s: saved.s };
    pane.setView(tmp);
    if (!pane.fitBox(b, 0.07)) pane.fitBox({ x0: -2, x1: 2, y0: -2, y1: 2 });
    pane.setView(saved);
    return tmp;
  }
  function setFocus(k) {
    endPeek();
    setFocusStep(k);
    if (k > 0) setSel(k);   // (showing a step alone selects it)
    leftAuto = true;
    if (leftStage() > 0) { paneL.setView(V.left); fitPane(paneL, leftStage()); lastLeftSig = leftStage() + ':' + chainSig[leftStage()]; }
    // T starts over for the new focus
    morph.T = 0;
    updateFocusUI();
    // the target group's heading and formulas name Y's variable (wₖ with step k focused)
    if (S.targets && S.targets.length) buildShapeList();
    scheduleFix();
    refreshIntPop();
    requestRender('L', 'R', 'P');
    save();
  }

