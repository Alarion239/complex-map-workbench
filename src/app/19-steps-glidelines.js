  // ---------------- the outlines of a glide's frames (a part of the steps view) ----------------
  // A glide's frames draw a shape's outline from its own source polylines: the rest lines (Lines.refine's, r.lpolys) of
  // the plane the glide starts from, split further by Lines.bendPolys under the glide's maps at its twentieths
  // (SV_RING_Q + 1 of them, svBetween's at u = q / SV_RING_Q kept off the ends by svPreT), judged in the left pane at
  // the shared camera (S.srcView) as the rest lines are at rest (lineBend's window and px), at most GLIDE_BUDGET a
  // curve and GLIDE_POOL a shape, the same work on every machine. Only splits are added, worst first over the maps, so
  // under each of them the glide's polylines stray no more than the rest lines do. Made ahead by the idle job
  // (svGlideLinesAhead) for the glides into and out of the plane the thread rests at, once that plane's rest lines are
  // refined, and kept in svGlideLines (at most SV_GLIDE_LINES_MAX; the oldest is dropped with its lines' buffer; one
  // that adds no split keeps none and draws the rest lines). Chosen once a glide: a motion's first frame of a glide
  // takes them where they are made, and the motion keeps that choice to its end (svGlidePicks), so an outline never
  // switches lines mid-glide; a glide that finds them not made draws the rest lines throughout, and so does a glide All
  // at once
  const GLIDE_BUDGET = 1 << 20, GLIDE_POOL = 1 << 22, SV_GLIDE_LINES_MAX = 24;
  // (a test hook's: the curve's budget, the shape's pool its 4 times; off, the rest lines in every frame; hold, none
  // made; drawn, the frames' outlines drawn by glide polylines)
  let svGlideBudget = GLIDE_BUDGET, svGlideOff = false, svGlideHold = false, svGlideDrawn = 0;
  // (key -> {res, rec, bend, pts, base, bytes}, or null where the glide draws the shape under no map, oldest first)
  const svGlideLines = new Map();
  const svGlidePicks = new Map();
  let svGlideLinesJob = null;
  // (the key of shape s's polylines for glide j, from planes svPlanes()[j] to [j + 1]: its rest lines (r's keys), the
  // chain and the camera)
  const svGlideLineKey = (s, r, j) => {
    const v = S.srcView;
    const pane = [v.cx, v.cy, v.s, paneL.w, paneL.h, paneL.dpr];
    return [s.id, r.lineKey, r.refKey, j, chainSig[nSteps()], ...pane, svGlideBudget].join('|');
  };
  // the CPU twins of shape s's maps at glide j's twentieths, or null where a frame of it does not draw the shape
  function svGlideLineMaps(s, j) {
    const Fs = [];
    for (let q = 0; q <= SV_RING_Q; q++) {
      const m = svShapeMap(s, svBetween(j + svPreT(q), null).map);
      if (!m) return null;
      Fs.push(cpuMap(m));
    }
    return Fs;
  }
  // the splits' scale for shape s's glide j under maps Fs (lineBend's for the left pane at the shared camera)
  function svGlideBend(s, Fs, j) {
    const v = S.srcView, hw = (paneL.w / 2 + BEND_MARGIN_CSS) / v.s, hh = (paneL.h / 2 + BEND_MARGIN_CSS) / v.s;
    const win = { x0: v.cx - hw, x1: v.cx + hw, y0: v.cy - hh, y1: v.cy + hh };
    const cost = bendCostOf(shapeStage(s), svPlanes()[j + 1]);
    const view = Object.assign({ px: v.s * paneL.dpr, dpr: paneL.dpr }, win, cost);
    const pool = svGlideBudget === GLIDE_BUDGET ? GLIDE_POOL : 4 * svGlideBudget;
    return { M: OUTLINE_M, maxCost: svGlideBudget, maxCap: svGlideBudget, maxTotal: pool, maxSing: pool,
      guard: bendGuard, bent: OUTLINE_BENT, segK: OUTLINE_SEG_K, views: Fs.map(() => view),
      work: () => Expr.SUM_STAT.work };
  }
  // the next polylines to make: {s, r, j, key} for a glide into or out of the plane the thread rests at, of a shape
  // whose rest lines are refined for it; null when none is left (or the thread is not at rest)
  function svGlideLinesNext() {
    if (!paneL || !GLR.ok || svGlideHold || svMoving() || SV.anim || SV.drag) return null;
    // (not while the scale the rest lines are judged at moved since they were last refined for it: they are made again
    // first, and lineSpecNow would ask for that)
    if (Math.abs(SV.g.x - Math.round(SV.g.x)) > 1e-9 || lineBendKey() !== lineBendSeen) return null;
    const i = Math.round(SV.g.x), P = svPlanes();
    for (const j of [i, i - 1]) {
      if (j < 0 || j + 1 >= P.length) continue;
      for (const s of S.shapes) {
        if (!outlineShown(s, true)) continue;
        const r = gpu.get(s.id), spec = r && lineSpecNow(s);
        if (!spec || !r.lpolys || !r.lpolys.length || r.refKey !== r.lineKey + '|' + spec.key) continue;
        const key = svGlideLineKey(s, r, j);
        if (!svGlideLines.has(key)) return { s, r, j, key, win: spec.win };
      }
    }
    return null;
  }
  const svGlideLinesLeft = () => !!svGlideLinesJob || !!svGlideLinesNext();
  // (keep e under key, the oldest dropped past SV_GLIDE_LINES_MAX with its lines' buffer, except one a motion chose)
  function svGlideLinesSet(key, e) {
    svGlideLines.delete(key);
    svGlideLines.set(key, e);
    for (const [k, old] of svGlideLines) {
      if (svGlideLines.size <= SV_GLIDE_LINES_MAX) break;
      if ([...svGlidePicks.values()].includes(old)) continue;
      svGlideLines.delete(k);
      if (old && old.res) GLR.destroy(old.res);
    }
  }
  // the idle job's share: a glide's polylines made for at most ms (a curve's splits sliced: bendPolysGen yields once
  // the slice is spent); false when none is left to make
  function svGlideLinesAhead(ms) {
    if (!svGlideLinesJob) {
      const n = svGlideLinesNext();
      if (!n) return false;
      const Fs = svGlideLineMaps(n.s, n.j);
      if (!Fs) { svGlideLinesSet(n.key, null); return true; }
      // (a curve's polylines together, one budget for them, as at rest: Lines.refine's polylines carry their curve)
      const groups = new Map();
      for (const p of n.r.lpolys) { const k = p.cv || p; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
      const job = Object.assign(n, { t0: 0, ms: 0, tally: bendTally() });
      const bend = svGlideBend(n.s, Fs, n.j), R = Math.hypot(n.win.x1 - n.win.x0, n.win.y1 - n.win.y0) / 2;
      const pc = { due: () => performance.now() - job.t0 > job.ms };
      job.gen = (function* () {
        const out = [];
        const caps = { bend, tally: job.tally, R, maxInsert: 8192, pc };
        for (const g of groups.values()) out.push(...(yield* Region.Lines.bendPolysGen(g, Fs, caps)));
        return out;
      })();
      svGlideLinesJob = job;
    }
    const job = svGlideLinesJob;
    job.t0 = performance.now(); job.ms = ms;
    const st = job.gen.next();
    if (!st.done) return true;
    svGlideLinesJob = null;
    // (the rest lines changed meanwhile: made again for the new ones)
    if (gpu.get(job.s.id) !== job.r || svGlideLineKey(job.s, job.r, job.j) !== job.key) return true;
    const count = (ps) => ps.reduce((t, p) => t + p.length / 2, 0), polys = st.value;
    const pts = count(polys), base = count(job.r.lpolys);
    // (no split added: the rest lines themselves, with no buffer of their own)
    const res = polys.length && pts > base ? GLR.createLines(polys, job.r.lorigin) : null;
    const r = job.r, rec = { lpolys: polys, lineKey: r.lineKey + '|glide' + job.j, open: r.open, arcs: null,
      lorigin: r.lorigin };
    svGlideLinesSet(job.key, { res, rec, bend: job.tally, pts, base, bytes: res ? res.n * 40 : 0 });
    return true;
  }
  // The lines shape s's outline is drawn by in a frame of map map0 on pane (map: its own, svShapeMap's; r: its
  // shapeGPU record): outlineRes's, but in a frame of a glide from plane to plane (mode 1) in the left pane, its glide
  // polylines where the motion chose them (svGlidePicks); a frame at rest with nothing moving drops the choices
  function svGlideOutline(s, r, map, map0, pane) {
    const rest = outlineRes(map, r, pane), m = map0.mode || 0, moving = !!(SV.anim || SV.drag || SV.play);
    if (m !== 1 && m !== 3 && !moving && svGlidePicks.size) svGlidePicks.clear();
    if (m !== 1 || !rest || pane !== paneL || svGlideOff || repeatIn(map)) return rest;
    const j = svPlanes().indexOf(map0.hi) - 1, key = j >= 0 ? svGlideLineKey(s, r, j) : '';
    let e = null;
    if (moving && svGlidePicks.has(key)) e = svGlidePicks.get(key);
    else { e = svGlideLines.get(key) || null; if (moving) svGlidePicks.set(key, e); }
    if (!e || !e.res) return rest;
    svGlideDrawn++;
    return { res: e.res, rec: e.rec };
  }
  // (for the test hook: the glide polylines kept, {key, pts, base, bytes, bend} each, the motion's choices and the
  // frames' outlines drawn by glide polylines; o: {budget} (null: GLIDE_BUDGET), {off}, {hold}, {drop}: all dropped)
  const svGlideLinesHook = (o) => {
    if (o && 'budget' in o) svGlideBudget = o.budget == null ? GLIDE_BUDGET : o.budget;
    if (o && 'off' in o) { svGlideOff = !!o.off; requestRender('L'); }
    if (o && 'hold' in o) svGlideHold = !!o.hold;
    if (o && o.drop) {
      for (const e of svGlideLines.values()) if (e && e.res) GLR.destroy(e.res);
      svGlideLines.clear(); svGlidePicks.clear(); svGlideLinesJob = null;
    }
    if (o) svPolesWatch();
    return svGlideLinesNow();
  };
  const svGlideLinesNow = () => ({
    kept: [...svGlideLines].map(([key, e]) => (e ? { key, pts: e.pts, base: e.base, bytes: e.bytes, bend: e.bend }
      : { key, none: true })),
    picks: [...svGlidePicks].map(([key, e]) => ({ key, glide: !!e })), job: !!svGlideLinesJob, left: svGlideLinesLeft(),
    drawn: svGlideDrawn, max: SV_GLIDE_LINES_MAX,
  });
