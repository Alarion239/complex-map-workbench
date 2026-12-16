  // ---------------- the outlines of a glide's frames (a part of the steps view) ----------------
  // A glide's frames draw a shape's outline from its own source polylines: the rest lines (Lines.refine's, r.lpolys) of
  // the plane the glide starts from, split further by Lines.bendPolys under the glide's maps at its twentieths
  // (SV_RING_Q + 1 of them, svBetween's at u = q / SV_RING_Q kept off the ends by svPreT), judged in the left pane at
  // the shared camera (S.srcView) as the rest lines are at rest (lineBend's), at most GLIDE_BUDGET a curve and
  // GLIDE_POOL times that a shape, the same work on every machine. Only splits are added, worst first over the maps, so
  // under each of them the glide's polylines stray no more than the rest lines do. Made ahead by the idle job
  // (svGlideLinesAhead) for the glides into and out of the plane the thread rests at, once that plane's rest lines are
  // refined, for at most SV_GLIDE_LINES_MAX of its glides and shapes (svGlideLinesWanted: a shape past them draws its
  // rest lines), and kept in svGlideLines (at most SV_GLIDE_LINES_MAX, the latest of a shape's glide; the oldest the
  // plane does not want, and those a shape's glide made before, are dropped with their lines' buffer; one that adds no
  // split keeps none and draws the rest lines). Chosen once a glide: a motion's first frame of a glide takes them where
  // they are made, and the motion keeps that choice to its end (svGlidePicks), so an outline never switches lines
  // mid-glide; a glide that finds them not made draws the rest lines throughout, and so does a glide All at once
  const GLIDE_BUDGET = 1 << 20, GLIDE_POOL = 4, SV_GLIDE_LINES_MAX = 24;
  // (a test hook's: the curve's budget, the shape's pool GLIDE_POOL times it; off, the rest lines in every frame; hold,
  // none made; drawn, the frames' outlines drawn by glide polylines; made, the polylines made)
  let svGlideBudget = GLIDE_BUDGET, svGlideOff = false, svGlideHold = false, svGlideDrawn = 0, svGlideMade = 0;
  // (key -> {res, rec, bend, pts, base, bytes}, or null where the glide draws the shape under no map, oldest first)
  const svGlideLines = new Map();
  const svGlidePicks = new Map();
  // (a shape's glide, `${s.id}|${j}`, -> the key of the polylines last made for it)
  const svGlideOwned = new Map();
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
  // (a glide of one step whose formula plays as n catalog steps in turn, Funcs' chain, step i on t in [i / n, (i + 1) /
  // n]: as one of them ends its homotopy can draw what neither ring map either side sees, and by a cut its pieces stray
  // where the ring maps' pass cannot fit. Shape s's ring maps ring and its maps just before each such end, i / n -
  // GLIDE_END_DT, and their splits' scale: a pass of its own over the segments by a cut (Lines' bd.cut: the jump test's
  // segments under a map and their neighbours whose chords pass GLIDE_CUT_CSS css px, at most GLIDE_CUT_K a side, found
  // on runs of GLIDE_CUT_STRIDE segments first), at most BEND_CAP / 2 a curve, a round a map: an end's map, then every
  // second ring map nearer that end than any other, nearest first, then the next end; null for any other glide)
  // (and about each end, between the even ring maps either side of it, maps added where a crossing of the cut appears
  // or vanishes (Lines' bd.cut.ends): at most GLIDE_EVENT_MAPS an end, none closer than GLIDE_EVENT_DU in u, within
  // GLIDE_EVENT_BUDGET more evaluations a curve)
  const GLIDE_END_DT = 0.005, GLIDE_CUT_CSS = 2, GLIDE_CUT_K = 16, GLIDE_CUT_STRIDE = 16;
  const GLIDE_EVENT_MAPS = 32, GLIDE_EVENT_DU = 1 / 2560, GLIDE_EVENT_BUDGET = 2500000;
  function svGlideEnds(s, j, ring) {
    const g = svBetween(j + 0.5, null), k = g.map.mode === 1 ? g.map.hi : 0, b = k ? built[k - 1] : null;
    const n = b && b.nat && b.nat.kind === 'chain' ? b.nat.n : 0;
    if (!(n > 1)) return null;
    const Fs = ring.slice(), ends = [];
    for (let i = 1; i < n; i++) {
      const m = svShapeMap(s, svBetween(j + i / n - GLIDE_END_DT, null).map);
      if (!m) return null;
      ends.push(i / n * SV_RING_Q);
      Fs.push(cpuMap(m));
    }
    // (each end's map, then the ring maps nearer it than any other end, nearest first; the next end's after)
    const qs = ring.map((F, q) => q).filter((q) => q % 2 === 0);
    const own = (q) => ends.reduce((c, e, i) => (Math.abs(q - e) < Math.abs(q - ends[c]) ? i : c), 0);
    const rounds = ends.flatMap((e, i) => [{ i: ring.length + i }]
      .concat(qs.filter((q) => own(q) === i).sort((x, y) => Math.abs(x - e) - Math.abs(y - e) || x - y).map((q) => ({ i: q }))));
    const P = svPlanes(), budget = BEND_CAP / 2;
    const bend = lineBend(shapeStage(s), Fs.map(() => P[j + 1]), { v: S.srcView, k: P[j + 1], budget, pool: GLIDE_POOL * budget });
    const at = (u) => { const m = svShapeMap(s, svBetween(j + u, null).map); return m ? cpuMap(m) : null; };
    const cutEnds = ends.map((e, i) => {
      const lo = Math.floor(e / 2) * 2 === e ? e - 2 : Math.floor(e / 2) * 2, hi = lo + 2 === e ? e + 2 : lo + 2;
      return { us: [svPreT(lo), (i + 1) / n - GLIDE_END_DT, svPreT(hi)], is: [lo, ring.length + i, hi], at };
    }).filter((x) => x.is[2] < ring.length);
    const events = { cap: GLIDE_EVENT_MAPS, floor: GLIDE_EVENT_DU, budget: GLIDE_EVENT_BUDGET };
    return { Fs, bend: Object.assign(bend, { cut: { bar: GLIDE_CUT_CSS, K: GLIDE_CUT_K, stride: GLIDE_CUT_STRIDE, rounds, ends: cutEnds, events } }) };
  }
  // the splits' scale for shape s's glide j under maps Fs (lineBend's for the left pane at the shared camera)
  function svGlideBend(s, Fs, j) {
    const b = svPlanes()[j + 1], pool = GLIDE_POOL * svGlideBudget;
    return lineBend(shapeStage(s), Fs.map(() => b), { v: S.srcView, k: b, budget: svGlideBudget, pool });
  }
  // the polylines the plane the thread rests at wants: {s, r, j, key, win} for the glides into and out of it, of the
  // shapes whose rest lines are refined for it, in that order, at most SV_GLIDE_LINES_MAX (a shape past them draws its
  // rest lines); none while the thread is not at rest
  function svGlideLinesWanted() {
    const out = [];
    if (!paneL || !GLR.ok || svGlideHold || svMoving() || SV.anim || SV.drag) return out;
    // (not while the scale the rest lines are judged at moved since they were last refined for it: they are made again
    // first, and lineSpecNow would ask for that)
    if (Math.abs(SV.g.x - Math.round(SV.g.x)) > 1e-9 || lineBendKey() !== lineBendSeen) return out;
    const i = Math.round(SV.g.x), P = svPlanes();
    for (const j of [i, i - 1]) {
      if (j < 0 || j + 1 >= P.length) continue;
      for (const s of S.shapes) {
        if (!outlineShown(s, true)) continue;
        const r = gpu.get(s.id), spec = r && lineSpecNow(s);
        if (!spec || !r.lpolys || !r.lpolys.length || r.refKey !== r.lineKey + '|' + spec.key) continue;
        out.push({ s, r, j, key: svGlideLineKey(s, r, j), win: spec.win });
        if (out.length >= SV_GLIDE_LINES_MAX) return out;
      }
    }
    return out;
  }
  // the next polylines to make (the first the plane wants and has not); null when none is left
  const svGlideLinesNext = () => svGlideLinesWanted().find((w) => !svGlideLines.has(w.key)) || null;
  const svGlideLinesLeft = () => !!svGlideLinesJob || !!svGlideLinesNext();
  // (the rest lines' refinement ran: the idle job looks again for the glide polylines that waited for it, since a
  // refinement to the same polylines asks for no frame, so no frame's svPolesWatch follows it)
  lineJob.refined = () => svPolesWatch();
  // (the polylines kept under key dropped with their lines' buffer)
  function svGlideLinesDrop(key) {
    const e = svGlideLines.get(key);
    svGlideLines.delete(key);
    if (e && e.res) GLR.destroy(e.res);
  }
  // (keep e under key, made for owner (a shape's glide): the ones made for it before are dropped with their lines'
  // buffer, and so is the oldest past SV_GLIDE_LINES_MAX, except one a motion chose or the plane wants)
  function svGlideLinesSet(key, e, owner) {
    svGlideMade++;
    const want = new Set(svGlideLinesWanted().map((w) => w.key));
    const picked = (x) => !!x && [...svGlidePicks.values()].includes(x), was = svGlideOwned.get(owner);
    if (was !== undefined && was !== key && !picked(svGlideLines.get(was))) svGlideLinesDrop(was);
    svGlideOwned.set(owner, key);
    svGlideLines.delete(key);
    svGlideLines.set(key, e);
    for (const [k, old] of svGlideLines) {
      if (svGlideLines.size <= SV_GLIDE_LINES_MAX) break;
      if (!picked(old) && !want.has(k)) svGlideLinesDrop(k);
    }
  }
  // the idle job's share: a glide's polylines made for at most ms (a curve's splits sliced: bendPolysGen yields once
  // the slice is spent); false when none is left to make
  function svGlideLinesAhead(ms) {
    if (!svGlideLinesJob) {
      const n = svGlideLinesNext();
      if (!n) return false;
      const Fs = svGlideLineMaps(n.s, n.j);
      if (!Fs) { svGlideLinesSet(n.key, null, n.s.id + '|' + n.j); return true; }
      // (a curve's polylines together, one budget for them, as at rest: Lines.refine's polylines carry their curve)
      const groups = new Map();
      for (const p of n.r.lpolys) { const k = p.cv || p; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
      const job = Object.assign(n, { t0: 0, ms: 0, tally: bendTally() });
      const bend = svGlideBend(n.s, Fs, n.j), R = Math.hypot(n.win.x1 - n.win.x0, n.win.y1 - n.win.y0) / 2;
      const pc = { due: () => performance.now() - job.t0 > job.ms };
      const ends = svGlideEnds(n.s, n.j, Fs);
      job.gen = (function* () {
        const out = [];
        const caps = { bend, tally: job.tally, R, maxInsert: 8192, pc };
        for (const g of groups.values()) {
          const ps = yield* Region.Lines.bendPolysGen(g, Fs, caps);
          out.push(...(ends ? yield* Region.Lines.bendPolysGen(ps, ends.Fs, Object.assign({}, caps, { bend: ends.bend })) : ps));
        }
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
    const e = { res, rec, bend: job.tally, pts, base, bytes: res ? res.n * 40 : 0 };
    svGlideLinesSet(job.key, e, job.s.id + '|' + job.j);
    return true;
  }
  // The lines shape s's outline is drawn by in a frame of map map0 on pane (map: its own, svShapeMap's; r: its
  // shapeGPU record): outlineRes's, but in a frame of a glide from plane to plane (mode 1) in the left pane, its glide
  // polylines where the motion chose them (svGlidePicks); a frame at rest with nothing moving and no motion at the gate
  // drops the choices. The left pane's proxy (svProxy: a frame drawn off-screen) is the left pane, so a frame drawn
  // ahead draws the glide's polylines as the live frame does. An off-screen frame chooses for the motion only while the
  // gate waits for it (its frames drawn ahead, after the gate's other parts, so the polylines made meanwhile are
  // chosen); one drawn at rest (a warm draw, a probe) takes the choice made, or the polylines made, and keeps no choice
  function svGlideOutline(s, r, map, map0, pane) {
    const rest = outlineRes(map, r, pane), m = map0.mode || 0, moving = !!(SV.anim || SV.drag || SV.play);
    if (m !== 1 && m !== 3 && !moving && !SV.gate && svGlidePicks.size) svGlidePicks.clear();
    const left = pane === paneL || Object.getPrototypeOf(pane) === paneL;
    if (m !== 1 || !rest || !left || svGlideOff || repeatIn(map)) return rest;
    const j = svPlanes().indexOf(map0.hi) - 1, key = j >= 0 ? svGlideLineKey(s, r, j) : '';
    const choose = moving && (!SV.offscreen || !!SV.gate);
    let e = null;
    if (moving && svGlidePicks.has(key)) e = svGlidePicks.get(key);
    else { e = svGlideLines.get(key) || null; if (choose) svGlidePicks.set(key, e); }
    if (!e || !e.res) return rest;
    svGlideDrawn++;
    return { res: e.res, rec: e.rec };
  }
  // (the motions' choices dropped: a wait the gate gave up (svGateEnd), whose frames drawn ahead chose them, leaves
  // none to the next motion)
  const svGlidePicksDrop = () => svGlidePicks.clear();
  // every glide polyline kept, chosen or being made forgotten, their buffers left alone (a restored context, whose
  // shapes' keys match the lost one's, has none of them)
  function svGlideLinesForget() {
    svGlideLines.clear();
    svGlidePicks.clear();
    svGlideOwned.clear();
    svGlideLinesJob = null;
  }
  // (for the test hook: the glide polylines kept, {key, pts, base, bytes, bend, live: its buffer of this context} each,
  // the motion's choices and the frames' outlines drawn by glide polylines; o: {budget} (null: GLIDE_BUDGET), {off},
  // {hold}, {drop}: all dropped, {stale}: the shapes' rest lines refined again, to the same polylines, no frame asked)
  const svGlideLinesHook = (o) => {
    if (o && 'budget' in o) svGlideBudget = o.budget == null ? GLIDE_BUDGET : o.budget;
    if (o && 'off' in o) { svGlideOff = !!o.off; requestRender('L'); }
    if (o && 'hold' in o) svGlideHold = !!o.hold;
    if (o && o.drop) {
      for (const e of svGlideLines.values()) if (e && e.res) GLR.destroy(e.res);
      svGlideLinesForget();
    }
    if (o && o.stale) {
      for (const s of S.shapes) if (gpu.get(s.id)) gpu.get(s.id).refKey = '';
      scheduleLines();
    }
    if (o) svPolesWatch();
    return svGlideLinesNow();
  };
  const svGlideLinesNow = () => ({
    kept: [...svGlideLines].map(([key, e]) => (e ? { key, pts: e.pts, base: e.base, bytes: e.bytes, bend: e.bend,
      live: !e.res || GLR.gl.isBuffer(e.res.buf) } : { key, none: true })),
    picks: [...svGlidePicks].map(([key, e]) => ({ key, glide: !!e })), job: !!svGlideLinesJob, left: svGlideLinesLeft(),
    drawn: svGlideDrawn, made: svGlideMade, max: SV_GLIDE_LINES_MAX,
  });
