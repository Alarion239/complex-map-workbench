  // ---------------- the Play gate (a part of the steps view: svGo and svPlay start the wait) ----------------
  // A glide (▶, or a step by the arrows) waits for the programs and the warm draw, so it never runs on programs still
  // linking or frames not yet drawn. SV.gate holds the wait: {btn, start, t0, timer, hung, shown, toast, keep, fill,
  // aheadFrom}; svCheck ends it when another chain is loaded under it (an edit on the thread, a Split or an undo, keeps
  // it); it polls every SV_GATE_POLL_MS and calls start when nothing is left to prepare. SV_GATE_HANG_MS is a hang guard
  // only: past it the wait shows a message with Retry and Cancel, and it never starts a glide that is not ready. Esc,
  // the button again or Cancel cancels; nothing starts afterwards. The carried colour's scratch is kept while the wait lasts (the
  // wait is not a rest: GLR.carryHold), its keep time counting from the moment the wait ends
  const SV_GATE_POLL_MS = 100, SV_GATE_HANG_MS = 10000, SV_GATE_SHOW_MS = 300;
  // the length, as a share of the ring, of the segment that turns round it while the gauge has no total yet (its unknown mode)
  const SV_GATE_UNKNOWN_FILL = 0.25;
  // the ring's share for what svReady counts but the frames drawn ahead, while a wait has them to make too: a half, as
  // neither part's time is known before it starts (the programs' links and the frames' cost vary by machine and chain),
  // so each is given the same room and neither part's progress is squeezed into a sliver of the ring
  const SV_GATE_PREP_SHARE = 0.5;
  // the steps, as a share of the ring, in which a waiting control's description gives the ring's fill (svWaitLook): it
  // changes at most 1 / SV_WAIT_SAY_STEP times a wait
  const SV_WAIT_SAY_STEP = 0.1;
  // What a glide needs before its first frame: the chain's programs linked, the carried colour's warm draw made and the idle
  // jobs of svReady (the pole tracks, the ring, the meshes) finished, so no frame is shown that a job would redraw. No GPU
  // layer, and a chain whose programs failed to compile (svReady's failed): nothing to prepare, as nothing more will come of them.
  // G: the steps of the glides it waits for (svReady's G; a Play's, svPlayG), null for all
  function svGateNeeded(M, G = null) {
    if (svGateOff || !GLR.ok || !GLR.progStatus) return false;
    const r = svReady(M, false, G);
    return !r.ready && !r.failed;
  }
  // a chain with a program that failed to compile: the gate never waits on it (svGateNeeded); where the pane shows the error too,
  // nothing can draw, so a press jumps (a plane a step, as under reduced motion) instead of gliding
  // (svNoGlideNow: the last answer, which the lines said after a jump read: the jump's own, as the call sites ask svNoGlide first)
  let svNoGlideNow = false;
  function svNoGlide() {
    svNoGlideNow = !svGateOff && !!(GLR.ok && GLR.progStatus) && svReady(null, true).failed && !!(GLR.frameStatus && GLR.frameStatus().error);
    return svNoGlideNow;
  }
  // the live region says so once: on the first press after the chain failed to compile, and again only once the chain has changed
  let svNoGlideFor = null;
  function svNoGlideOnce(words) {
    const sig = chainSig[nSteps()], live = SV.els && SV.els.live;
    if (svNoGlideFor === sig || !live) return false;
    svNoGlideFor = sig;
    live.textContent = words();
    return true;
  }
  // after a jump to a plane (now: a test hook's, which says nothing): the line with the place the thread is at, the words of every arrival
  const svNoGlideSay = (now) => !now && svNoGlideNow && svNoGlideOnce(() => $t('No glide: the drawing programs of this chain could not be compiled. {where}', { where: svLabel() }));
  // when a play starts: the line with the play's own words
  const svNoGlideSayPlay = (end) => svNoGlideNow && svNoGlideOnce(() => $t('No glide: the drawing programs of this chain could not be compiled. {play}', { play: svPlayWords(end) }));
  // the test hook's switch for suites that watch what follows the wait (the link-hold) without it
  let svGateOff = false;
  const svGateOffSet = (off) => { svGateOff = !!off; };
  // a press waits for the prestart (the test hook counts it as under way)
  const svGateWaiting = () => !!SV.gate;
  // the wait is on plane z with its colour (T = 0), on the flat plane: its frame is the glide's first, the late-link stand-in while the carried programs link
  const svGateDraws = () => !!SV.gate && svFlatSurf() && lFlat() && svT() === 0 && Math.round(SV.g.x) === 0 && Math.abs(SV.g.x) < SV_REST_U;
  // the steps a Play from q (svPlayFrom) waits for behind the gate, in motion M: every step it glides through to its end
  // (svGlideSteps), so each of its glides and landings is made ready before its first frame moves; null, for all, when
  // it plays All at once (M.span) or has no motion
  const svPlayG = (M, q) => (M && !M.span ? svGlideSteps(q.from, q.end) : null);
  // the colour plot of map m in pane as the steps view draws it (GLR.drawColorPlot's st), with more's fields
  const svPlotSt = (pane, m, more) => Object.assign({ map: m, view: pane.view, dpr: pane.dpr, style: S.dc, sectors: S.sectors || 12,
    grid: dcGridStep(), plane: TH.planeRGB, ink: TH.inkRGB, dark: TH.dark, cauchy: null, alpha: 1, exact: true }, more);
  // The colour plots of the planes a glide from the rest plane draws (the plane and the two next to it, those coloured),
  // drawn once in the state a glide draws them in, which the plane at rest draws its own plot in only Everywhere
  // (GLR.warmColorPlot: into one pixel of the GL canvas, which no pane shows until a frame copies it): a renderer that builds
  // a pipeline at its first draw in a state builds it then, not in the glide's first frame, whose copy would wait for it
  // (#3531). Made once GLR.gpuDone's fence has passed (svWarmPlotsSig; svWarmPlotsFlushing while it waits for it); once a
  // chain, place, colour plane, look and pane. Two ways, and svReady counts neither:
  // - with no press waiting, idle work in an idle moment as svWarmCarry's (svWarmPlots), once the page has read ready
  //   (svWarmPlotsReady), never while the view moves or a program links (the links ready waits for go first);
  // - a press waiting behind the gate when all else is ready draws it at once, and its glide starts once the fence has
  //   passed (svGatePlots): the build waits under the gate's ring, not in the glide's first frame. The idle way waits while
  //   a press waits (neither wait a try).
  // Either way only a state not drawn yet is drawn (svWarmPlotsDraw), so where the frame at rest has drawn them all there is
  // no draw and no fence, and a press goes when ready does
  let svWarmPlotsSig = null, svWarmPlotsReady = false, svWarmPlotsFlushing = null;
  const svWarmPlotsKey = () => JSON.stringify([chainSig[nSteps()], SV.g.x, svT(), S.dc, S.sectors, dcGridStep(), TH.dark,
    paneL ? [paneL.pw, paneL.ph, paneL.dpr] : 0]);
  // (still to make for the place shown)
  const svWarmPlotsLeft = () => SV.surf === 'plane' && GLR.ok && !!GLR.warmColorPlot && svWarmPlotsSig !== svWarmPlotsKey();
  function svWarmPlots(n, t0) {
    if (!svWarmPlotsLeft() || n > SV_WARM_TRIES) return;
    svWarmWhenIdle(svWarmPlots, n, t0, () => {
      if (svMoving() || GLR.pendingLinks > 0) return false;
      if (!svGateWaiting() && !svWarmPlotsReady) svWarmPlotsReady = svReady(null, true).ready;
      if (svGateWaiting() || !svWarmPlotsReady) { setTimeout(() => svWarmPlots(n, t0), SV_WARM_RETRY_MS); return true; }
      return svWarmPlotsDraw();
    });
  }
  // the warm draw for the place shown, now, of the plots whose program has a state still to draw in as a glide draws it
  // (GLR.colorPlotCold, the alpha not written under the regions' mask, svMaskOn; with PLOT_ONE_BLEND on, the frame at rest
  // draws the plain plot in the glide's state, so none): made at once with none to draw, else when its fence passes ->
  // true once drawn, or with nothing to draw; false while a plot's program links
  function svWarmPlotsDraw() {
    const key = svWarmPlotsKey(), P = svPlanes(), x = Math.round(SV.g.x);
    if (svWarmPlotsFlushing === key) return true;
    if (SV.surf !== 'plane' || !paneL || !paneL.view) return false;
    const sts = [P[x - 1], P[x], P[x + 1]].filter((k) => k !== undefined && svColoured(k)).map((k) => svPlotSt(paneL, svColourMap(k)));
    const cold = sts.map((st) => GLR.colorPlotCold(st, !svMaskOn()));
    if (cold.includes(null)) return false;
    const ks = sts.filter((st, i) => cold[i]);
    if (ks.length) GLR.begin(paneL.pw, paneL.ph);
    if (ks.length && !ks.map((st) => GLR.warmColorPlot(st)).every(Boolean)) return false;
    // (kick: made in a task of its own, the fence's, where a press waiting on it starts at once, not at the gate's next poll)
    const made = (kick) => {
      if (svWarmPlotsFlushing === key) svWarmPlotsFlushing = null;
      if (svWarmPlotsKey() === key) svWarmPlotsSig = key;
      if (kick && SV.gate) { clearTimeout(SV.gate.timer); svGateTick(); }
    };
    svWarmPlotsFlushing = key;
    if (ks.length && GLR.gpuDone) GLR.gpuDone().then(() => made(true), () => made(true)); else made(false);
    return true;
  }
  // A press's wait for the colour plots' warm draw once all else is ready (svGated, svGateTick): drawn now if still to make
  // -> true while its fence has not passed. A plot that does not draw (its program links) holds no glide: the glide's frame
  // draws it as it can. None with the gate off (the test hook's svGateOff), nor under reduced motion, which draws no glide
  // frame (a plane at a time)
  const svGatePlots = () => !svGateOff && !svReduced() && svWarmPlotsLeft() && svWarmPlotsDraw() && svWarmPlotsLeft();
  // start() now, or once the chain is prepared; btn is the control the wait shows on, M the motion start() starts from
  // rest (its frames drawn ahead, svAheadPart), or none; was: the wait this one starts again (Retry), whose ring it keeps
  // (svWaitLook's fill and said, and the frames' start, aheadFrom); G: the steps of the glides start() starts (svReady's
  // G; a Play's, svPlayG), null for all
  function svGated(btn, start, M, was = null, G = null) {
    if (SV.gate) return;
    if (!svGateNeeded(M, G) && !svGatePlots()) { start(); return; }
    SV.gate = { btn, start, M, G, t0: performance.now(), timer: 0, hung: false, shown: false, toast: null, keep: null };
    GLR.carryHold(true);
    if (was) Object.assign(SV.gate, { fill: was.fill, said: was.said, aheadFrom: was.aheadFrom });
    svPrestartSoon(0);
    if (svGateDraws()) requestRender('L');
    svGateTick();
  }
  // (restart: Retry keeps the ring shown, as far as it had filled, with no pause before it, and says the live region's
  // line again)
  function svGateRetry() {
    const g = SV.gate;
    if (!g) return;
    const { btn, start, M, G } = g;
    svGateEnd(true);
    svGated(btn, start, M, g, G);
    // (its line is said on the next poll, a task after svGateEnd emptied the live region, so the write is a change a screen
    // reader announces)
    if (SV.gate) { SV.gate.shown = true; SV.gate.sayAgain = true; svGateSync(); }
  }
  // (keep: the wait ends to start the motion, or to wait again (Retry), and the frames drawn ahead stay; else it is cancelled,
  // and they go)
  function svGateEnd(keep) {
    const g = SV.gate;
    if (!g) return;
    clearTimeout(g.timer);
    if (!keep) { svAheadDrop(); svGlidePicksDrop(); }
    // (the keyboard user who acted in the message goes back to the control the wait is on, not to the page)
    if (g.toast && g.toast.contains(document.activeElement)) g.btn.focus();
    if (g.toast) { const x = g.toast.querySelector('.toast-x'); if (x) x.click(); else g.toast.remove(); }
    SV.gate = null;
    svLedResume();
    GLR.carryHold(false);
    requestRender('L');
    // (the live region's "Preparing the glide…" goes with the wait: a cancelled wait leaves no stale line, and the next wait
    // on another control says the line again as a change, which a screen reader announces; anything else the region says stays)
    if (g.shown && SV.els && SV.els.live && SV.els.live.textContent === $t('Preparing the glide…')) SV.els.live.textContent = '';
    svWaitRestore(g);
  }
  // a press on a control while the wait runs: the wait ends, and the result is whether it was on btn, where the press only
  // cancels it; on another control the press goes on and waits instead
  function svGateSwitch(btn) {
    if (!SV.gate) return false;
    const same = SV.gate.btn === btn;
    svGateEnd();
    return same;
  }
  // The Play gate's gauge for its wait g: the share of what svReady(g.M) counts that is done, or null while it is not
  // measured: while svReady has no total, and while the counted parts (the programs, the pole tracks, the ring, the meshes) are done and only parts
  // with nothing counted inside them are left (svReady's whole parts: the warm draw, the landing's warm draws (arrive), a
  // REPT draw's tiles, a pane's redraw; on a REPT chain the warm draw's machine code takes seconds, and one unit of eighteen would stand the ring
  // at 94 %), besides the parts that start only once all else is ready (the inverse programs, svInvWarmNext; the frames
  // ahead), which wait on those. Unknown, the ring keeps its arc and shows the rest as unknown (svWaitLook). With frames
  // drawn ahead (the part ahead), which are made only once all else is ready, all else fills the ring up to
  // SV_GATE_PREP_SHARE and the frames fill what is left of it, from where it stood when they started (g.aheadFrom): from
  // 0 when all else was ready at once, so that the ring reads the share of the frames made
  function svGateFill(g) {
    const r = svReady(g.M, false, g.G), a = r.parts.ahead;
    if (!r.total) return null;
    let whole = 0, wholeDone = 0, counted = 0, countedDone = 0;
    for (const k in r.parts) {
      const p = r.parts[k];
      if (p.whole) { whole += p.total; wholeDone += p.done; } else if (k !== 'ahead' && k !== 'inverse') { counted += p.total; countedDone += p.done; }
      // (the regions' mask's link, not done: a whole part among the inverse programs, which with the rest of them done leaves the gauge unknown)
      if (k === 'inverse' && p.mask) { whole += p.mask; counted += p.total - p.mask; countedDone += p.done; }
    }
    if (wholeDone < whole && countedDone === counted) return null;
    if (!a) return r.done / r.total;
    const restT = r.total - a.total, restD = r.done - a.done;
    if (restD < restT) return SV_GATE_PREP_SHARE * restD / restT;
    if (g.aheadFrom == null) g.aheadFrom = g.fill || 0;
    return g.aheadFrom + (1 - g.aheadFrom) * a.done / a.total;
  }
  // The look of a control that waits for the programs (the Play gate's, and ▶ in a hold in the middle of a play): its
  // icon a cross in a ring that fills by its gauge (w.gauge, else the gate's), named Cancel and described "Preparing
  // the glide… 40 %", the largest share measured (w.said) in whole steps of SV_WAIT_SAY_STEP: the ring's progress for
  // a screen reader, read when the control has the focus or is asked for (a description, so a change of it is not
  // announced; the live region says "Preparing the glide…" once). While the gauge is unknown (null) the ring is in its
  // unknown mode (data-wait "unknown": a segment of SV_GATE_UNKNOWN_FILL of the ring turns round its track, the filled arc
  // fades out, desk.css), whatever w.fill holds, which is the largest share measured and drives the busy look only, and the
  // control is described "Preparing the glide…" alone. w: {btn, keep, fill, said,
  // gauge?, hung?} and, for the gate's, M and aheadFrom (svGateFill); kept so svWaitRestore gives the control back as
  // it was
  function svWaitLook(w) {
    const B = w.btn;
    if (!w.keep) {
      w.keep = { kids: Array.from(B.childNodes), attrs: ['aria-label', 'data-tip', 'aria-description', 'aria-pressed'].map((k) => [k, B.getAttribute(k)]) };
      B.replaceChildren();
      B.insertAdjacentHTML('beforeend', ICONS.close);
    }
    B.toggleAttribute('aria-busy', true);
    const v = w.gauge ? w.gauge() : svGateFill(w);
    B.dataset.wait = w.hung ? 'hung' : v == null ? 'unknown' : 'busy';
    if (v != null) { w.fill = Math.max(w.fill || 0, v); w.said = Math.max(w.said || 0, v); }
    B.style.setProperty('--wait', String(w.fill || 0));
    B.style.setProperty('--sv-unknown', String(SV_GATE_UNKNOWN_FILL));
    B.removeAttribute('aria-pressed');
    B.setAttribute('aria-label', $t('Cancel'));
    const p = Math.round(100 * SV_WAIT_SAY_STEP * Math.floor((w.said || 0) / SV_WAIT_SAY_STEP + 1e-9));
    B.setAttribute('aria-description', v == null ? $t('Preparing the glide…') : $t('Preparing the glide… {p} %', { p: I18N.num(p) }));
    B.setAttribute('data-tip', `${$t('Preparing the glide…')}  Esc`);
  }
  function svWaitRestore(w) {
    const B = w.btn;
    if (w.keep) {
      B.replaceChildren(...w.keep.kids);
      for (const [k, v] of w.keep.attrs) { if (v == null) B.removeAttribute(k); else B.setAttribute(k, v); }
    }
    B.toggleAttribute('aria-busy', false);
    delete B.dataset.wait;
    B.style.removeProperty('--wait');
    B.style.removeProperty('--sv-unknown');
    if (B === (SV.els && SV.els.play)) { delete B.dataset.on; svPlaySync(); }
  }
  // whether button B shows the wait look: the Play gate's (once shown) or a hold's
  // whether "Preparing the glide…" shows: the gate's or a hold's; with B, whether it shows on button B
  const svWaitOn = (B) => !!([SV.gate, SV.hold].some((w) => w && w.shown && (!B || w.btn === B)));
  const svWaitShown = () => svWaitOn();
  // the LEDs' words that waited for the wait to end are said now, once the state has stood LED_SAY_MS
  function svLedResume() {
    if (ledNow.L && ledNow.L.key !== ledSaidKey()) ledArm();
  }
  function svGateSync() {
    const g = SV.gate;
    if (!g || !g.shown) return;
    svWaitLook(g);
  }
  // A hold in the middle of a play (svLinkHold: the programs of a later glide still link, so the play's clock stands
  // still): past SV_GATE_SHOW_MS (at once where a link blocks the page: no parallel compile, and the hold's links then
  // begin a frame after the look is shown, svHoldStart) ▶ takes the gate's look and the live region says "Preparing the
  // glide…" once, and when the hold ends ▶ goes back to Pause and the live region says the play's words once. A shorter
  // hold shows nothing. Pressing ▶ (Cancel) or Esc pauses the play, as for any play
  function svHoldWaitBegin(A) {
    if (SV.hold && SV.hold.ending) svHoldWaitLeave(SV.hold);
    if (SV.hold) return;
    // (the ring is this hold's own, and of what the held glide waits for (svHoldLeft): the share that has gone since the hold began,
    // so it is full when the glide can go; svReady's gauge counts what was done before the play, so it would start high and never
    // fill. With nothing counted, the ring stands at the unknown fill)
    const w = SV.hold = { btn: SV.els.play, A, t0: performance.now(), timer: 0, shown: false, presented: false, keep: null, fill: 0, left0: svHoldLeft, ending: false,
      gauge: () => { w.left0 = Math.max(w.left0, svHoldLeft); return w.left0 > 0 ? 1 - Math.min(svHoldLeft, w.left0) / w.left0 : null; } };
    w.timer = setTimeout(svHoldWaitTick, GLR.parallelCompile ? SV_GATE_SHOW_MS : 0);
  }
  function svHoldWaitTick() {
    const w = SV.hold;
    if (!w || w.ending) return;
    if (SV.play !== w.A || !w.A.held) { svHoldWaitEnd(SV.play === w.A); return; }
    if (!w.shown) {
      w.shown = true;
      if (SV.els.live) SV.els.live.textContent = $t('Preparing the glide…');
      // (presented: the look has been painted, two animation frames on)
      requestAnimationFrame(() => requestAnimationFrame(() => { w.presented = true; }));
    }
    svWaitLook(w);
    w.timer = setTimeout(svHoldWaitTick, SV_GATE_POLL_MS);
  }
  // the hold's look given back, and the hold gone
  function svHoldWaitLeave(w) {
    if (SV.hold === w) SV.hold = null;
    svLedResume();
    svWaitRestore(w);
  }
  // the hold is over (say: the play goes on, so the ring is full, painted for two animation frames, and its words are said again; else, as
  // when ▶ pauses the play, ▶ is given back at once)
  function svHoldWaitEnd(say) {
    const w = SV.hold;
    if (!w) return;
    if (w.ending) { if (!say) svHoldWaitLeave(w); return; }
    clearTimeout(w.timer);
    if (!w.shown) { SV.hold = null; return; }
    if (!say) { svHoldWaitLeave(w); return; }
    w.ending = true;
    w.gauge = () => 1;
    svWaitLook(w);
    if (SV.els.live && SV.play === w.A) SV.els.live.textContent = svPlayWords(w.A.to);
    requestAnimationFrame(() => requestAnimationFrame(() => { if (SV.hold === w) svHoldWaitLeave(w); }));
  }
  // the 10 s message is on the screen
  const svGateMessageUp = () => !!(SV.gate && SV.gate.toast && SV.gate.toast.isConnected);
  // The first part of the gauge the gate waits on not done (svReady for its motion M, so the frames drawn ahead too, and its glides G),
  // in the gauge's order, or null; read as a peek, so the message starts no work
  function svGateMissing() {
    const g = SV.gate, parts = svReady(g ? g.M : null, true, g ? g.G : null).parts;
    for (const k in parts) if (parts[k].done < parts[k].total) return k;
    return null;
  }
  // The 10 s message: the sentence, then what is missing. One sentence per part, so each language puts its words in its own order
  function svGateStill(part) {
    switch (part) {
      case 'programs': return $t('Still preparing the glide: the drawing programs are not ready yet.');
      case 'warm': return $t('Still preparing the glide: its colouring is not ready yet.');
      case 'poles': return $t('Still preparing the glide: the paths of the poles are not computed yet.');
      case 'ring': return $t('Still preparing the glide: the outer part of the plane is not computed yet.');
      case 'meshes': return $t('Still preparing the glide: the regions are not meshed yet.');
      case 'redraw': return $t('Still preparing the glide: the first frame is not drawn yet.');
      default: return $t('Still preparing the glide.');
    }
  }
  function svGateTick() {
    const g = SV.gate;
    if (!g) return;
    if (svPlanes().length < 2) { svGateEnd(); return; }
    if (!svGateNeeded(g.M, g.G) && !svGatePlots()) { svGateEnd(true); g.start(); return; }
    // (all else ready: the motion's frames are drawn ahead)
    const fill = !!(g.M && svAheadPart(g.M) && svReady(null, false, g.G).ready);
    if (fill) svAheadRun(g.M);
    const t = performance.now() - g.t0;
    // (a wait for the frames alone takes the gate's look only while they have more than SV_GATE_SHOW_MS left to draw: a fill
    // that ends sooner, as one within the draw wait's cap does, would show the ring and say its words just before the glide)
    const left = fill ? svAheadLeftMs(g.M) : null;
    if (!g.shown && t >= SV_GATE_SHOW_MS && !(fill && (left == null || left <= SV_GATE_SHOW_MS))) {
      g.shown = true;
      if (SV.els.live) SV.els.live.textContent = $t('Preparing the glide…');
    } else if (g.sayAgain && SV.els.live) { g.sayAgain = false; SV.els.live.textContent = $t('Preparing the glide…'); }
    // (the message is gone without the wait ending. Closed or replaced by another, it stays gone and the plane's note
    // is drawn again; taken away by a dialog that opened (dropToasts), it is raised again once no dialog is open, since
    // it says what the wait is)
    if (g.toast && !g.toast.isConnected) {
      if (!g.toast.hasAttribute('data-dropped')) { g.toast = null; requestRender('L'); }
      else if (!document.querySelector('.modal-bg')) { g.toast = null; g.hung = false; }
    }
    if (!g.hung && t > SV_GATE_HANG_MS) {
      g.hung = true;
      g.toast = toast(svGateStill(svGateMissing()), $t('Retry'), () => { g.toast = null; svGateRetry(); }, false, { sticky: true, fit: true });
      if (g.toast) {
        g.toast.querySelector('.toast-act').after(h('button', { class: 'toast-act', onclick: () => svGateEnd() }, $t('Cancel')));
        // (Retry and the message's close button end the message, not the wait: the focus moves to the button before the message goes)
        const msg = g.toast, btn = g.btn;
        msg.addEventListener('click', () => { if (msg.contains(document.activeElement)) btn.focus(); }, true);
      }
      requestRender('L');   // (the plane's "Compiling…" note goes while the message names the programs)
    }
    // (the message names what is missing now: when a part is done while it is up, its words give way to the next part's)
    if (g.toast && g.toast.isConnected) { const words = g.toast.querySelector('span'), s = svGateStill(svGateMissing()); if (words && words.textContent !== s) words.textContent = s; }
    svGateSync();
    g.timer = setTimeout(svGateTick, SV_GATE_POLL_MS);
  }
  // At rest on plane a that is not coloured (svCarryExact) while the programs of its own frame link (h: its own paths,
  // svInvPaths at rest; Inside regions, the mask's fills too: the tiling's inverse program at opacity 1): the paths of
  // the glide into a at its end (svInvPaths' end), drawn with the program the glide's frames linked, when it is linked
  // (never begun here); else null. So a plane a glide lands on keeps the glide's last picture, exact, until its own
  // frame is, with no carried mesh between; like the glide's exact frames, it draws no mask from the regions' images.
  // Inside regions with a region of a later plane, the plane's own frame is the whole plane's colour kept inside that
  // mask (svCarryShapes: SV_ALL), which the end form cannot stand in for: null
  function svRestEnd(a, h) {
    if (svMaskOn() && h.list.includes(SV_ALL)) return null;
    if (!h.paths.some((p, i) => svInvState(h, i, a, null) === 'pending') && !(svMaskOn() && GLR.inverseStatus(1, 'flat') === 'pending')) return null;
    const e = svInvPaths(a, 1, 'flat', { r: null }, null, true);
    return e && e.paths.every((p, i) => svInvState(e, i, a, null, null, false) === 'ready') ? e : null;
  }
