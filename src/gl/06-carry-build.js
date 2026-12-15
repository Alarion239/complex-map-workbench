  // ---- a still carried frame's refinement, built between frames (#3146) ----
  // Once a carried frame has stood still CARRY_STILL_MS (carryStill), its grids' refinement (the levels pass, read back
  // fenced, the plan, the vertex records, then the split, landCarrySplit) is built in idle tasks, a step a task, into a
  // build of each grid's own (o.bd: the refinement's objects, as rfFree frees them), while every frame meanwhile draws
  // what it drew before: the grid unrefined, or the refinement the carried state already holds. When every grid's
  // build is done, its objects take the place of the grid's own (carryBuildSwap) and one redraw follows, the first
  // frame that draws them, already split. A step makes at most CARRY_BUILD_K passes (levels or split, the box's grid
  // first, then the far rings, then the pole patches) and writes at most CARRY_BUILD_R rows of vertex records, so a
  // step's work is the same on every machine and under the test clock. When the wait is over a timer asks for the first
  // step at the next animation frame, after any frame the page has asked for, whose other state ends the build first (a
  // glide or a scrub whose frames are slower than the wait); the others are idle tasks with a timeout, or timers where
  // there are none, so a page that never idles still finishes; a step that has only reads to wait for asks for a
  // timer. A press on the pane (carryBuildInput), or a screen frame of another carried state or scale, or a moving one,
  // ends the build (carryBuildEnd); what each grid's build had made stays with it under its key, and a build of that
  // key later takes it up again (the levels; the plan and records while the grids before it hold theirs too, so each
  // grid's share of RF_REST is the one it had). carryRfStats.build:
  // the builds made and ended, and the last build's steps, [passes, rows] each, and its times (the tests' __cmwLandRf;
  // on the test page, when each step started too: starts)
  // (K: 2 of the land scene's 11 grids' levels passes, 181 ms in all on llvmpipe at x1; R: 64 of its 618 rows of
  // records at x1, 655 at x1/4, 0.8 ms a row there: a step about an eighth of an unrefined frame's 390 ms)
  const CARRY_BUILD_K = 2, CARRY_BUILD_R = 64;
  // (an idle task's latest start, as the split's; a read's poll; the chain's program looked for again while it links)
  const CARRY_BUILD_IDLE_MS = 500, CARRY_BUILD_POLL_MS = 24, CARRY_BUILD_LINK_MS = 48;
  // (the steps a grid's split may wait for its program to link: then the grid is swapped in without it, and its split
  // follows in idle tasks after the frame that draws it, carrySplitStep)
  const CARRY_BUILD_SPLIT_WAIT = 40;
  let cb = null, cbT = null;
  const BUILT = ['lvTex', 'lstTex', 'rfTex', 'lvDim', 'lstRows', 'rfRows', 'rf', 'rkey', 'rfLv', 'lvKey', 'lvRaw', 'lvTmp', 'rbBuf', 'rbBytes', 'rbFence', 'rbFor', 'rbN', 'rbProgs', 'rbT', 'rbData', 'rbDataFor', 'rbGot', 'sp'];
  // a screen frame's part (carryRefineFrame): still, its carried state and scale (state, the carried state alone, held
  // while it stands); at, when its still wait is over (null while moving); jobs, its grids not refined for this state
  // and scale, each {st, o, N, polar, mode, H, mu, aspect, rf, key: null while the wait is not over}
  function carryBuildFrame(still, state, at, jobs) {
    if (cb && (cb.still !== still || at == null)) carryBuildEnd();
    if (at == null || !jobs.length) return;
    frameRefining = true;
    if (cb) return;
    // (the redraw a moving frame asked for: the swap redraws)
    rfLaterDrop();
    cb = { still, state, jobs, cap: RF_REST, steps: [], wait: 0 };
    Object.assign(carryRfStats.build, { made: carryRfStats.build.made + 1, steps: cb.steps, at, t0: performance.now(), t1: 0, K: CARRY_BUILD_K, R: CARRY_BUILD_R });
    // TEST-HOOK (dropped from the published page by build.py)
    cb.starts = [];
    Object.assign(carryRfStats.build, { starts: cb.starts, press: 0, pressEnd: 0, pressFrame: 0, pressEnded: false, pressAsked: false });
    // TEST-HOOK
    buildLater(Math.max(0, at - performance.now()), false);
  }
  // the build ended before its swap: its step not taken, what its grids made kept with them (o.bd, under its key)
  function carryBuildEnd() {
    buildCancel();
    if (cb) carryRfStats.build.ended++;
    cb = null;
  }
  // A press on the pane: a build in progress ends at once, its next step not taken (what it made stays under its key),
  // before any frame of the press; true when one did, so the caller asks for the frame that shows the press
  function carryBuildInput() {
    if (!cb) return false;
    carryBuildEnd();
    return true;
  }
  // A restored context: the builds' objects went with the lost one, so they are forgotten, not deleted
  function carryBuildRestore() {
    buildCancel();
    cb = null;
    for (const o of [landC, ...landPP]) if (o) o.bd = null;
  }
  // (idle: an idle task; 'frame': the next animation frame, where there are frames; else a timer of ms)
  function buildLater(ms, idle) {
    if (cbT || typeof setTimeout !== 'function') return;
    if (idle === 'frame' && typeof requestAnimationFrame === 'function') cbT = { raf: true, id: requestAnimationFrame(carryBuildStep) };
    else if (idle === true && typeof requestIdleCallback === 'function') cbT = { idle: true, id: requestIdleCallback(carryBuildStep, { timeout: CARRY_BUILD_IDLE_MS }) };
    else cbT = { idle: false, id: setTimeout(carryBuildStep, ms) };
  }
  function buildCancel() {
    if (cbT && cbT.raf) cancelAnimationFrame(cbT.id);
    else if (cbT && cbT.idle) cancelIdleCallback(cbT.id);
    else if (cbT) clearTimeout(cbT.id);
    cbT = null;
  }
  // (the first step: the jobs' keys, in the chain's program, and the builds kept of those keys taken up; then the step)
  function buildStart(b) {
    const P = program('landCarryTFr', b.jobs[0].st.carry.map, true);
    if (!P) { buildLater(CARRY_BUILD_LINK_MS, false); return false; }
    b.P = P;
    let keep = true;
    b.list = b.jobs.filter((j) => {
      j.key = carryRfKey(j.st, j.N, j.mode, j.H, j.mu, j.aspect, j.polar, j.rf, P);
      return !(j.o.rkey === j.key && j.o.rf);
    });
    for (const j of b.list) {
      const o = j.o;
      if (o.bd && o.bd.key !== j.key) { rfFree(o.bd); o.bd = null; }
      if (!o.bd) o.bd = { key: j.key, stage: 'lv' };
      // (a plan is taken up only while every grid before it has its own: each grid's share of RF_REST is then as
      // before)
      const t = o.bd;
      if (t.stage !== 'lv' && keep) b.cap -= t.evals || 0;
      else if (t.stage !== 'lv') { carryBuildDrop(t); t.stage = 'lv'; }
      if (t.stage === 'lv') keep = false;
    }
    return true;
  }
  // (a build's plan and records dropped, its levels kept)
  function carryBuildDrop(t) {
    splitFree(t);
    t.rf = t.rkey = t.rfLv = null; t.evals = 0; t.at = null;
  }
  // grid j.o's uniforms and textures in the places' program P for a pass of the build t (1: the levels, 2: the records)
  function buildSetUp(P, j, t, pass) {
    const c = j.st.carry, M = j.N - 1, sb = c.src || j.st.box, b = j.st.box, polar = j.polar, rf = j.rf;
    use(P, c.map);
    u1i(P, 'uN', j.N);
    u4f(P, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
    polarUniforms(P, polar, true); wallUniforms(P, polar, j.N);
    heightUniforms(P, j.mode, j.mu, j.H);
    u1i(P, 'uGs', c.s); u1i(P, 'uGt', c.hT == null ? c.T : c.hT);
    u4f(P, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); u2f(P, 'uAspect', j.aspect[0], j.aspect[1]);
    u1f(P, 'uLim', c.lim); u1f(P, 'uStep', carryStep(j.mode, j.H, P.ch.info, c));
    discUniforms(P, c.polar); u4f(P, 'uDup', ...((polar && polar.dup) || [0, 0, 0, 0])); u1i(P, 'uGap', gapOf(polar, j.N));
    u1i(P, 'uM', M); u1i(P, 'uCuts', 0); u1f(P, 'uPxW', rf.pxW); u1f(P, 'uMinPx', rf.minPx); u1i(P, 'uLat', 1); u1i(P, 'uPass', pass);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, j.o.tex1);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, j.o.tex2);
    if (pass === 2) {
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, t.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t.lstTex);
    }
  }
  // (a vertex record is two texels; its normal takes 4 evaluations besides its own)
  const buildNv = (lx, ly) => ((1 << lx) + 1) * ((1 << ly) + 1);
  // a step of build b, in three phases so that its steps are the same whenever the reads come in: the grids' levels
  // passes, then, once every grid's levels are read, their plans in the grids' order (each within what the grids before
  // it left of RF_REST) and their records, then their splits' passes; a step that has only reads to wait for is a poll
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_land_build_cmd.js, __cmwLandRf().pressInStep(n)) a press in the n-th step of a build: as that step
  // starts, a pointerdown is dispatched in the page, at once, on the left pane's centre (the mouse's pointer, so the
  // pane may capture it), and carryRfStats.build stamps it (press), whether it ended the build (pressEnded) and asked
  // for a frame of the pane (pressAsked), the end of the step's task (pressEnd, a microtask) and the start of the next
  // animation frame, the one the press asks for (pressFrame: a callback asked for before the press's own, so it runs
  // first in that frame). The rest of that step runs on the build the press ended (its b, no longer cb), so n is never
  // a build's last step: a press there would let that step swap the ended build in
  let buildPress = null;
  function carryBuildPressInStep(n) {
    buildPress = n;
  }
  function buildPressNow() {
    buildPress = null;
    const el = typeof document !== 'undefined' ? document.getElementById('overlayL') : null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rec = carryRfStats.build;
    rec.press = performance.now();
    requestAnimationFrame(() => { rec.pressFrame = performance.now(); });
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }));
    rec.pressEnded = !cb;
    const q = typeof window.__cmwRenderQueued === 'function' ? window.__cmwRenderQueued() : null;
    rec.pressAsked = !!(q && q.raf && q.dirtyL);
    queueMicrotask(() => { rec.pressEnd = performance.now(); });
  }
  // TEST-HOOK
  function carryBuildStep() {
    cbT = null;
    const b = cb;
    if (!b || !gl || lost) return;
    // (the wait over: the first step at the next animation frame, after the frames already asked for)
    if (!b.list && !b.framed) { b.framed = true; buildLater(0, 'frame'); return; }
    // TEST-HOOK (dropped from the published page by build.py)
    b.starts.push(performance.now());
    if (buildPress === b.starts.length) buildPressNow();
    // TEST-HOOK
    if (!b.list && !buildStart(b)) return;
    const P = b.P, slots = new Set([landC, ...landPP]);
    if (!gl.isProgram(P.p) || b.list.some((j) => !slots.has(j.o) || !j.o.bd || j.o.bd.key !== j.key)) { carryBuildEnd(); return; }
    let passes = 0, rows = 0, todo = false, reads = false;
    const lv = b.list.filter((j) => j.o.bd.stage === 'lv');
    for (const j of lv) {
      const t = j.o.bd, M = j.N - 1, Mq = (M + 3) >> 2;
      lvTake(t);
      if (t.lvKey === j.key) continue;
      const got = t.rbData && t.rbDataFor === j.key ? lvReady(t, j.key) : null;
      if (got && got.length === Mq * M * 4) { t.lvRaw = got; t.lvKey = j.key; continue; }
      if (t.rbFor === j.key && t.rbFence) { reads = true; continue; }
      if (passes >= CARRY_BUILD_K) { todo = true; continue; }
      if (!t.lvTmp) { gl.activeTexture(gl.TEXTURE15); t.lvTmp = floatTex(); }
      buildSetUp(P, j, t, 1);
      gl.activeTexture(gl.TEXTURE15);
      runTF(P, empty(), gl.POINTS, Mq * M, 0, Mq * M * 16, t.lvTmp, Mq, M, gl.RGBA32F, gl.RGBA);
      lvFetch(t, j.key, Mq * M * 4, false, [P], false);
      passes++; reads = true;
      carryRfStats.passes++;
      if (carryRfStats.trace) carryRfStats.trace.push({ u: j.st.carry.u, N: j.N, polar: !!j.polar });
    }
    if (lv.length && lv.every((j) => j.o.bd.lvKey === j.key)) for (const j of lv) {
      const t = j.o.bd, M = j.N - 1;
      const plan = rfPlan(t.lvRaw, M, (lx, ly) => 6 * buildNv(lx, ly), (lx, ly, n) => Math.ceil(2 * n * buildNv(lx, ly) / RF_W), Math.max(b.cap, 0), true, 0);
      t.rf = rfApply(t, plan); t.rfLv = plan.lv; t.evals = t.rf.evals; b.cap -= t.evals;
      t.at = { g: 0, r: 0 }; t.stage = 'rec';
    }
    const recs = b.list.every((j) => j.o.bd.stage !== 'lv') ? b.list.filter((j) => j.o.bd.stage === 'rec') : [];
    for (const j of recs) {
      const t = j.o.bd, gs = t.rf.groups;
      while (t.at.g < gs.length && rows < CARRY_BUILD_R) {
        const g = gs[t.at.g], nvg = g.n * buildNv(g.L[0], g.L[1]), all = Math.ceil(2 * nvg / RF_W), k = Math.min(all - t.at.r, CARRY_BUILD_R - rows);
        buildSetUp(P, j, t, 2);
        u2i(P, 'uL', g.L[0], g.L[1]); u1i(P, 'uGE', g.E); u1i(P, 'uTot', nvg); u1i(P, 'uV0', t.at.r * RF_W);
        runTFRows(P, Math.min(k * RF_W, 2 * nvg - t.at.r * RF_W), t.rfTex, RF_W, g.y0 + t.at.r);
        rows += k; t.at.r += k;
        if (t.at.r >= all) { t.at.g++; t.at.r = 0; }
      }
      if (t.at.g < gs.length) { todo = true; continue; }
      t.rkey = j.key; t.stage = 'split'; t.wait = 0;
      const c = j.st.carry;
      splitFree(t);
      let split = gs.length > 0 && gs.length <= CARRY_SPLIT_GROUPS;
      // TEST-HOOK (dropped from the published page by build.py)
      if (api._lw && api._lw.noSplit) split = false;
      // TEST-HOOK
      if (split) t.sp = { key: t.rkey, lim: c.lim, step: carryStep(j.mode, j.H, P.ch.info, c), parts: null };
      else t.stage = 'done';
    }
    const splits = b.list.every((j) => j.o.bd.stage === 'split' || j.o.bd.stage === 'done') && !rows ? b.list.filter((j) => j.o.bd.stage === 'split') : [];
    for (const j of splits) {
      const t = j.o.bd, sp = t.sp;
      if (sp.rbFence) {
        if (lvTake(sp)) { splitMake(t, sp); t.stage = 'done'; } else reads = true;
      } else if (passes >= CARRY_BUILD_K) todo = true;
      else {
        // (no fence after it: its program still links, and it drew nothing)
        splitPass(t, sp);
        if (sp.rbFence) { passes++; reads = true; }
        else if (++t.wait > CARRY_BUILD_SPLIT_WAIT) t.stage = 'done';
        else todo = true;
      }
    }
    if (passes || rows) b.steps.push([passes, rows]); else b.polls = (b.polls || 0) + 1;
    if (b.list.every((j) => j.o.bd.stage === 'done')) { carryBuildSwap(b); return; }
    if (todo || (!reads && !passes && !rows)) buildLater(0, true); else buildLater(CARRY_BUILD_POLL_MS, false);
  }
  // every grid's build in place of its refinement, the state held, and the redraw that draws them
  function carryBuildSwap(b) {
    for (const j of b.list) {
      const o = j.o, t = o.bd;
      o.bd = null;
      rfFree(o);
      for (const k of BUILT) if (t[k] !== undefined) o[k] = t[k];
      o.rfStill = b.state;
      // (a split its program kept from: made as a refined frame's was)
      if (o.sp && !o.sp.parts && !o.sp.rbFence) splitLater(true);
    }
    cb = null;
    carryRfStats.build.t1 = performance.now();
    carryRfStats.build.swapped++;
    rfLater(0, true);
  }
