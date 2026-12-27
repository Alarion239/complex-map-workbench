  // ---------------- the refinement gate (#3774) ----------------
  // A redraw of the left pane that only refines a picture already complete: a fix-up installed for a shape that drew
  // from its unrefined mesh (runFixInner), or a SphereMesh that replaces a complete mesh of the same content drawn for its
  // view (smFinish, smRefines).
  // Where a plane's redraw at rest is slow (refineSlow: the largest of the last REFINE_COST_N timed, svDrawPlane through
  // GLR.blit, which waits for the GPU on the main thread, at REFINE_SLOW_MS or more), such a redraw is held until
  // REFINE_GRACE_MS after the thread came to rest (refineAsk): those asked within the grace are drawn in one redraw at
  // its end, and each asked after it draws at once, with what is installed then (a refinement that shows first draws
  // first, as without the gate). A press in the
  // grace then meets no refinement frame in flight: motion drops the held redraw, and the glide's frames replace it. A
  // draw at rest meanwhile draws the refinement installed, in place of the held redraw. Where a redraw is fast, or none
  // has been timed yet, each asks at once. Anything else that asks for the pane (an edit, the view, a landing, a
  // stand-in's finer mesh, a mesh that fills a partial one or none, a new set of deformation paths) draws at once, with
  // whatever refinement is installed
  // REFINE_SLOW_MS: the extra wait a press may take after a glide's end (test/steps_refine_gate_cmd.js's R2 ceiling): a
  // refinement redraw shorter than that costs a press less than the bar allows, so holding it buys nothing, while it
  // keeps the unrefined picture on screen longer. REFINE_GRACE_MS: it covers a press made 0 s and 1 s after a glide's
  // end, the window #3774 measured. REFINE_COST_N: a plane's draws at rest alternate between frames
  // that redraw its layers (1-4 s on llvmpipe) and frames drawn from them (about 0.1 s), so the cost is the largest of
  // the last few, not the last
  const REFINE_SLOW_MS = 400, REFINE_GRACE_MS = 1500, REFINE_COST_N = 4;
  // refineRestMs: the last REFINE_COST_N full draws of the left plane at rest, ms; refineMovedAt: when the left pane
  // last drew a frame in motion or of a hand-over fade (svHand): the pane comes to rest after it; refineHeld: the panes
  // a held redraw asks for, and refineTimer its timer
  const refineRestMs = [];
  let refineMovedAt = -Infinity, refineTimer = 0, refineTestMs = null, refineTestGraceMs = null;
  // refineTestSmWait: the test hook's hold for a SphereMesh of the left plane under way (#3774's option (a), off by
  // default): at the grace's end, while such a job is wanted, the held redraw waits for its publication, which draws the
  // plane at once (and so draws the held refinement), for at most REFINE_SM_WAIT_MS past the grace; REFINE_SM_POLL_MS:
  // how often it looks again
  let refineTestSmWait = false;
  const REFINE_SM_WAIT_MS = 4000, REFINE_SM_POLL_MS = 100;
  // whether a SphereMesh job of the left pane is wanted and not cancelled
  function refineSmNear() {
    for (const key of sm.want.values()) {
      const j = sm.jobs.get(key);
      if (j && !j.cancelled && (j.role === 'SV' || j.role === 'L')) return true;
    }
    return false;
  }
  const refineHeld = new Set();
  const refineStats = { now: 0, held: 0, drawn: 0, drawnAt: null, firstAt: null, installs: 0, covered: 0, dropped: 0,
    meshes: 0, smHeld: 0 };
  // whether a refinement redraw waits (the test hook's cost in place of the timed one when set)
  const refineCost = () => (refineTestMs != null ? refineTestMs : refineRestMs.length ? Math.max(...refineRestMs) : null);
  const refineSlow = () => { const ms = refineCost(); return ms != null && ms >= REFINE_SLOW_MS; };
  // the grace after rest (the test hook's in place of REFINE_GRACE_MS when set)
  const refineGraceMs = () => (refineTestGraceMs != null ? refineTestGraceMs : REFINE_GRACE_MS);
  // a full draw of the left pane took ms (renderLeft's svDrawPlane, its blit included): at rest, the cost timed, and a
  // held redraw of the left pane drawn by it (with every refinement installed before it)
  function refineDrawn(ms) {
    if (askNote) askNote(svMoving() ? 'draw moving' : 'draw', Math.round(ms));
    if (svMoving()) return;
    refineRestMs.push(ms);
    if (refineRestMs.length > REFINE_COST_N) refineRestMs.shift();
    if (refineHeld.delete('L')) refineStats.covered++;
    refineUnheld();
  }
  // a frame of the left pane drawn (renderLeft): one in motion or of a fade marks the pane not yet at rest, and motion
  // drops a held redraw of the left pane (the plane it leaves; the plane it comes to rest on is drawn afresh)
  function refineFrame() {
    if (!svMoving() && !svHand) return;
    refineMovedAt = performance.now();
    if (svMoving() && refineHeld.delete('L')) { refineStats.dropped++; refineUnheld(); }
  }
  // (nothing left held: its timer stopped)
  function refineUnheld() {
    if (!refineHeld.size) { clearTimeout(refineTimer); refineTimer = 0; }
  }
  // whether SphereMesh e, about to be published, only refines the picture: its slot holds a complete mesh of the same
  // content (ck, ck0) that is drawn for e's view (its guard box holds the view, smValid, as smFor draws it). A mesh of
  // the same content made for another view (a camera that moved) is drawn only inside its own guard box, so e fills
  // what lies outside it
  function smRefines(entries, e) {
    for (const x of entries) {
      if (x.slot === e.slot && x.ck === e.ck && x.ck0 === e.ck0 && !x.info.partial && smValid(x, e.view)) return true;
    }
    return false;
  }
  // a redraw of pane (a role: 'L', 'R', 'SV') asked for by a refinement: at once where it is fast or the grace is over,
  // else held to the grace's end
  function refineAsk(pane) {
    const now = performance.now(), due = refineMovedAt + refineGraceMs();
    if (!refineSlow() || now >= due) {
      refineStats.now++; if (refineStats.firstAt == null) refineStats.firstAt = now;
      requestRender(pane === 'SV' ? 'L' : pane);
      return;
    }
    refineStats.held++;
    refineHeld.add(pane === 'SV' ? 'L' : pane);
    refineArm();
  }
  // the held redraws asked for at the grace's end, looked at again then: a pane drawn in motion or a fade since puts it on
  function refineArm() {
    clearTimeout(refineTimer);
    const fire = () => {
      refineTimer = 0;
      if (refineSlow() && performance.now() < refineMovedAt + refineGraceMs()) { refineArm(); return; }
      if (refineTestSmWait && refineSlow() && refineSmNear()
        && performance.now() < refineMovedAt + refineGraceMs() + REFINE_SM_WAIT_MS) {
        refineStats.smHeld++; refineTimer = setTimeout(fire, REFINE_SM_POLL_MS); return;
      }
      refineStats.drawn++; refineStats.drawnAt = performance.now();
      if (refineStats.firstAt == null) refineStats.firstAt = refineStats.drawnAt;
      const ps = [...refineHeld];
      refineHeld.clear();
      requestRender(...ps);
    };
    refineTimer = setTimeout(fire, Math.max(0, refineMovedAt + refineGraceMs() - performance.now()));
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_refine_gate_cmd.js) __cmwRefine(o): o.ms, a redraw's cost in place of the one timed (null: the timed
  // one); o.graceMs, the grace in place of REFINE_GRACE_MS (null: it); o.inGrace, the pane taken as just at rest for a
  // long while (its grace not over: every refinement held); o.smWait, the held redraw waits at the grace's end for a
  // SphereMesh of the left pane under way (refineTestSmWait); o.reset, the counts zeroed -> { restMs, ms (the cost
  // read), slow, movedAt, graceMs, slowMs, held (a redraw waiting), pending (its panes), stats: { now, held, drawn,
  // drawnAt: when a held redraw was last asked for, firstAt: the first refinement redraw asked for, installs: the
  // fix-up installs asked for as refinement, covered: held redraws a draw at rest made instead, dropped: those motion
  // dropped, meshes: the SphereMeshes taken as refinement }, fix: { running, done } (the fix-up job, svFixDone) }
  window.__cmwRefine = (o = {}) => {
    if ('ms' in o) refineTestMs = o.ms;
    if ('graceMs' in o) refineTestGraceMs = o.graceMs;
    if ('smWait' in o) refineTestSmWait = !!o.smWait;
    if (o.inGrace) refineMovedAt = performance.now() + 1e8;
    if (o.reset) {
      Object.assign(refineStats, { now: 0, held: 0, drawn: 0, drawnAt: null, firstAt: null, installs: 0, covered: 0,
        dropped: 0, meshes: 0, smHeld: 0 });
    }
    return { restMs: refineRestMs.slice(), ms: refineCost(), slow: refineSlow(), movedAt: refineMovedAt,
      graceMs: refineGraceMs(), slowMs: REFINE_SLOW_MS, held: !!refineTimer, pending: [...refineHeld],
      stats: Object.assign({}, refineStats),
      fix: { running: !!fixJob.running, done: svFixDone() } };
  };
  // TEST-HOOK
