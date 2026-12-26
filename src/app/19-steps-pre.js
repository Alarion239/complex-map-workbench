  // ---------------- the preimage grids (a part of the steps view: the frames between planes, svCarryRegions, draw them) ----------------
  // Everywhere, a glide frame drawn from the carried meshes shows the points of its source plane that the frame's map sends
  // into the view. Where those lie past clipWin (zoomed in on a far image: √'s cut lip at x100, #2949; a homotopy that shrinks
  // far points into the view, #2907), only the whole plane's stretched cells and the outer ring reach them, cells that can
  // span many of the view's pixels, and a cell across a cut takes one branch whole. A preimage grid holds them finely:
  // - the frame's map at the glide's twentieth q, sampled on a log-polar grid about clipWin's centre (SV_PRE_NT angles a
  //   turn, SV_PRE_PER rings an octave, from clipWin's inscribed circle out SV_PRE_OCT octaves), and on one about each of
  //   the SV_PRE_MAX singular points of the map past clipWin nearest its centre (svPreLpSing's: SV_PRE_SING_PER rings an
  //   octave, from SV_PRE_SING_OCT octaves below its distance from the centre out to it), where the view's points may lie
  //   in a disc smaller than the first grid's steps;
  // - the samples that land in the view (a quarter wider each way), joined into clusters by their grid neighbours, a
  //   cluster two grids find joined into one box;
  // - for each cluster outside clipWin where the whole plane's mesh carries, of its samples past clipWin that land in the
  //   view itself, the one nearest the cluster's middle or either of the two farthest apart along the box's longer side
  //   in a cell that lands SV_PRE_PX or more across in the view and spans SV_PRE_RATIO of the grid's own cells, the box of
  //   its samples, a sample cell wider: at most SV_PRE_MAX, the largest;
  // - each box meshed as the whole plane is (SV_PRE_BASE cells a side), its triangles past the box and those wholly
  //   inside clipWin left out (svPreSkip), or, beside a singular point of the frame's map, log-polar about it (svPreLp),
  //   its cells wholly inside clipWin left out and below full opacity those by the key's window (svPreLpSkip), its
  //   sector reaching past the box; drawn behind the whole plane's mesh and in front of the outer ring (svCarryRegions).
  //   Below full opacity its share of the layers is clipWin's alone (SV_PRE_OWN): past clipWin its fragments are copies,
  //   dropped where the layer before holds the same point, so a sheet both draw composites once, the whole plane's in
  //   front as at full opacity, and the grid's where the whole plane's leaves it out.
  // The boxes of a glide's twentieths (svPreMemo, as the ring sizes are kept) and their meshes are made by the idle job
  // (svPreAhead): first those a frame asked for (svPreWant, each under the chain it was drawn under, a sheet's copy's own),
  // then those of the glides near the thread that the carried meshes draw (no inverse plan), these only while svPreRes
  // has room and once the whole plane's mesh is made (svPreCoarse's gate); a twentieth whose boxes cost more than
  // SV_PRE_AHEAD_EVALS evaluations of the map is made after the rest, from where it stopped (svPreLate: a count, not the
  // machine's time, so a twentieth is judged the same on any machine, and no glide's are left to its frames);
  // svReady waits for the frames' alone. A frame draws only the grids made and built: it makes and builds none.
  // A frame's wants for another view or pane are dropped when it asks (only the view on the screen is served). The built
  // grids are kept by id in svPreRes, most recently drawn last, at most SV_PRE_GPU (the bound on the grids in GPU
  // memory): past it the first is dropped. A frame asks for at most the bound's grids, its sheets' copies (drawn first)
  // for at most half of it, so its own grids, the most recently drawn, are never dropped for each other
  const SV_PRE_NT = 96, SV_PRE_PER = 8, SV_PRE_OCT = 10, SV_PRE_SING_PER = 2, SV_PRE_SING_OCT = 20, SV_PRE_SAME = 1e-5, SV_PRE_BASE = 80, SV_PRE_MAX = 4, SV_PRE_PX = 12, SV_PRE_RATIO = 8, SV_PRE_KEEP = 256, SV_PRE_GPU = 48;
  // (the grid's share of the layers, keyUniforms' own: clipWin alone, every point past it farther than r from its centre)
  const SV_PRE_OWN = { side: 1, r: 1e30 }, SV_PRE_BAND = 0.03;
  const svPreRes = new Set(), svPreLate = new Map(), SV_PRE_AHEAD_EVALS = 100000;
  // (SV_PRE_AHEAD_EVALS: the evaluations of a glide's map one twentieth's boxes made ahead may cost before they wait for the rest.
  // A twentieth's count depends on the chain and the view alone: 7,776 to 7,809 for the Mountain King and the glide ratchet's ζ
  // chain at x1 and x4, 7,782 to 21,852 for ζ alone, 11,712 to 37,202 for Γ alone, so the bound is more than twice the costliest
  // measured. An evaluation costs 0.8 to 1 µs of Γ's map on llvmpipe (medians; drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe
  // (LLVM 20.1.2 256 bits)))), 1.2 to 2.9 µs of ζ's and 8 to 11 µs of the Mountain King's (up to 23): the bound is about 0.1 s of
  // Γ's map and 1 s of the Mountain King's, made in the idle job's slices. svPreLate: the twentieths made ahead past it, by key,
  // each its job with its boxes' generator)
  // (svPreFail: the builds of a grid that came to no mesh, by id; after SV_PRE_TRIES it is asked for no more)
  const svPreFail = new Map(), SV_PRE_TRIES = 3, svPreFailed = (id) => (svPreFail.get(id) || 0) >= SV_PRE_TRIES;
  const svPreFailSet = (id, n) => { if (svPreFail.size >= SV_PRE_KEEP) svPreFail.clear(); svPreFail.set(id, n); };
  // (svPreGpu: the bound, SV_PRE_GPU unless a test hook set another, svPreGpuSet; svPreLast: the grids the last frame drew
  // and asked for, svPreDrawn those it drew, the test hooks' record; svPreEvals: the bound, SV_PRE_AHEAD_EVALS unless a test
  // hook set another; svPreSpy: a test hook's, called with a twentieth's boxes' job before each slice of its boxes ('slice')
  // and after it ('deferred', 'done' or 'sliced'))
  let svPreGpu = SV_PRE_GPU, svPreLast = 0, svPreDrawn = 0, svPreEvals = SV_PRE_AHEAD_EVALS, svPreSpy = null;
  function svPreGpuSet(n) { svPreGpu = n > 0 ? n : SV_PRE_GPU; requestRender('L'); }
  // TEST-HOOK (dropped from the published page by build.py): the ahead grids' test hooks, __cmwSteps({ pre }) and __cmwSvPre()
  // (svPreJobs: the boxes jobs svPreAhead ran, the last SV_PRE_JOBS: { q: the twentieth, evals: the evaluations of the map it cost,
  // ms: the time its slices took, ahead: made ahead, deferred, done: whether it made its boxes }; svPreStall: ms a stall holds the
  // next slice of a twentieth's boxes made ahead, once, as a collection pause or a busy thread would; svPreDeferred: the
  // twentieths deferred since the hooks' last again)
  const svPreJobs = [], SV_PRE_JOBS = 60;
  let svPreStall = 0, svPreDeferred = 0, svPreT1 = 0;
  svPreSpy = (what, job) => {
    if (what === 'slice') {
      svPreT1 = performance.now();
      if (svPreStall && job.ahead) { while (performance.now() - svPreT1 < svPreStall) { /* the stall */ } svPreStall = 0; }
      return;
    }
    job.ms = (job.ms || 0) + performance.now() - svPreT1;
    if (what === 'sliced') return;
    if (what === 'deferred') svPreDeferred++;
    svPreJobs.push({ q: +job.key.split('|')[2], evals: job.cnt.n, ms: Math.round(job.ms), ahead: job.ahead, deferred: what === 'deferred', done: what === 'done' });
    if (svPreJobs.length > SV_PRE_JOBS) svPreJobs.shift();
  };
  // the whole plane's mesh given back, as shapeGPU does for a shape no longer an area
  function svPreDropMesh() {
    const r = gpu.get(SV_ALL.id);
    if (!r) return;
    destroyFix(r); dropHold(r); dropLive(r); GLR.destroy(r.meshRes);
    r.meshRes = r.mesh = r.meshKey = null;
  }
  // stall: a stall for the next slice, ms; evals: the bound (0 or less: SV_PRE_AHEAD_EVALS); dropMesh; again: the boxes made left
  // only to be made again
  function svPreTest(o) {
    if ('stall' in o) svPreStall = o.stall;
    if ('evals' in o) svPreEvals = o.evals > 0 ? o.evals : SV_PRE_AHEAD_EVALS;
    if (o.dropMesh) svPreDropMesh();
    if (o.again) { svPreMemo.clear(); svPreLate.clear(); svPreDeferred = 0; requestRender('L'); }
  }
  // (the twentieths' boxes made, those deferred and waiting, the deferrals since again, the bound, the grids built, whether the
  // whole plane's mesh is made, each made twentieth's number of boxes [q, n], the jobs run, the job under way, the grids that
  // failed to build and, for ids, whether each is given up (svPreFailed), and the wants: what a failing check of the boxes made
  // ahead reads)
  /** @type {any} */ (window).__cmwSvPre = (ids = []) => ({ memo: svPreMemo.size, late: svPreLate.size, deferred: svPreDeferred, limit: svPreEvals, built: svPreRes.size, mesh: !!svPreMesh(), boxes: [...svPreMemo.entries()].map(([k, b]) => [+k.split('|')[2], b.length]).sort((x, y) => x[0] - y[0]), jobs: svPreJobs.slice(), job: svPreJob ? { q: +svPreJob.key.split('|')[2], evals: svPreJob.cnt.n, ahead: svPreJob.ahead, late: svPreJob.late } : null, failed: [...svPreFail], given: ids.map(svPreFailed), wants: svPreWant.size });
  // TEST-HOOK
  const SV_PRE = { id: '__svPre', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true };
  const svPreMemo = new Map();
  // (svPreWant: the twentieths frames asked for, by key, each with the chain it was drawn under: a sheet's copy is drawn
  // under its own, svOnSheets, and its points come from elsewhere)
  const svPreWant = new Map();
  let svPreJob = null;
  // the key of glide g's twentieth q (its frames read on plane src) at view v in a pw x ph pane, with what its boxes are
  // made from besides (svPreFrom, after SV_PRE_FROM), so boxes made before one of those changed are made again, not kept
  const SV_PRE_FROM = '\u0001';
  const svPreKey = (g, q, v, pw, ph, src) => {
    const w = clipWin;
    return [src, g.b, q, w.x0, w.x1, w.y0, w.y1, v.cx, v.cy, v.s, pw, ph, chainSig[nSteps()]].join('|') + SV_PRE_FROM + svPreFrom(g.b, src);
  };
  // (svPreStand: by a key without svPreFrom's part, the boxes made last under it, which a frame draws while those of
  // its whole key are made: when plane b's tracks land or are polished mid-glide, its grids stay until their boxes are
  // made again)
  const svPreStand = new Map(), svPreBase = (key) => key.split(SV_PRE_FROM)[0];
  // what glide b's boxes read on plane src are made from that the chain, clipWin and the view do not give: the singular
  // points' (svPreLpSing): plane b's whole pole tracks (svPoleLast, by their key, the windows they were made for, and
  // their revision, the points refined in place since, P.rev), and
  // read on a plane a, the window of its key (svSrcWin, taken from the view); and the whole plane's mesh, whose cells
  // say where a grid adds nothing (svPreCoarse)
  const svPreFrom = (b, src) => {
    const L = src ? null : svPoleLast.get(b), r = gpu.get(SV_ALL.id), sw = src ? svSrcWin(b).win : null;
    return [L && L.sig === chainSig[b] ? `${L.key}@${L.rev}` : '', sw ? [sw.x0, sw.x1, sw.y0, sw.y1].join(',') : '', r && r.mesh ? r.meshKey : ''].join('#');
  };
  // the glide's t at its twentieth q, kept inside (0, 1)
  const svPreT = (q) => Math.min(1 - 1e-6, Math.max(1e-6, q / SV_RING_Q));
  // glide g's map at its twentieth q from plane src, as a cpuMap spec, and as a function: (x, y) -> image, null where
  // it has none or no finite one
  const svPreSpec = (g, q, src) => ({ mode: 1, base: src, hi: g.b, t: svPreT(q) });
  const svPreMap = (g, q, src) => {
    const F = cpuMap(svPreSpec(g, q, src));
    return (x, y) => { try { const p = F(C(x, y)); return p && CX.isFin(p) ? p : null; } catch (e) { return null; } };
  };
  // whether the image p lands in view v of a pw x ph pane widened m times each way (1.25: the grids' quarter wider)
  const svPreIn = (p, v, pw, ph, m = 1.25) => !!p && Math.abs(p.re - v.cx) <= 0.5 * m * pw / v.s && Math.abs(p.im - v.cy) <= 0.5 * m * ph / v.s;
  // the boxes of glide g's twentieth q: a generator that pauses every 64 evaluations of the map, which it counts in cnt.n
  // (a count of its own when none is given)
  function* svPreBoxes(g, q, v, pw, ph, src, cnt = { n: 0 }) {
    const w = clipWin, t = svPreT(q), f0 = svPreMap(g, q, src), sing = svPreLpSing(g.b, t, src);
    const f = (x, y) => { cnt.n++; return f0(x, y); };
    const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, r0 = Math.min(w.x1 - w.x0, w.y1 - w.y0) / 2;
    // (the sampling grids: about clipWin's centre, and about each of the SV_PRE_MAX singular points past clipWin nearest
    // its centre (each point's copy nearest it modulo the map's period, svPerNear; points within SV_PRE_SAME of clipWin's
    // inscribed radius, or a tenth of it of their own size, are one: a multiple root's Newton steps settle that far apart),
    // SV_PRE_SING_PER rings an octave from SV_PRE_SING_OCT octaves below its distance from the centre out to that
    // distance, where the first grid's rings are as far apart as its own: zoomed in on a far image the points the view
    // shows lie beside such a point in a disc that falls between the first grid's samples (z^2, Joukowski and √ at x2800,
    // #3144). Such a grid finds a disc about the point, or one off it by up to a few of its radii (its rings an octave
    // apart: √'s critical value within about three half-widths of the view of its centre))
    const grid = (gx, gy, a, NR, per) => ({ NR, at: (i, j) => {
      const r = a * Math.exp(i * Math.LN2 / per), b = 2 * Math.PI * j / SV_PRE_NT;
      return [gx + r * Math.cos(b), gy + r * Math.sin(b)];
    } });
    const per = sing.per, near = [];
    const same = (p, o) => Math.hypot(o.re - p.re, o.im - p.im) <= Math.max(SV_PRE_SAME * r0, SV_PRE_SAME / 10 * (1 + CX.abs(p)));
    for (const p0 of sing) {
      if (!p0 || !CX.isFin(p0)) continue;
      const p = svPerNear(p0, per, cx, cy);
      if (!(p.re >= w.x0 && p.re <= w.x1 && p.im >= w.y0 && p.im <= w.y1) && !near.some((o) => same(p, o))) near.push(p);
    }
    near.sort((a, b) => Math.hypot(a.re - cx, a.im - cy) - Math.hypot(b.re - cx, b.im - cy));
    const grids = [grid(cx, cy, r0, SV_PRE_PER * SV_PRE_OCT, SV_PRE_PER)].concat(near.slice(0, SV_PRE_MAX).map((p) =>
      grid(p.re, p.im, Math.hypot(p.re - cx, p.im - cy) * Math.pow(2, -SV_PRE_SING_OCT), SV_PRE_SING_PER * SV_PRE_SING_OCT,
        SV_PRE_SING_PER)));
    let boxes = [];
    for (const G of grids) {
      const NT = SV_PRE_NT, hit = new Uint8Array((G.NR + 1) * NT);
      for (let i = 0, n = 0; i <= G.NR; i++) for (let j = 0; j < NT; j++, n++) {
        const [x, y] = G.at(i, j), p = f(x, y);
        // (1: in the view a quarter wider each way, which joins the clusters; 2: in the view itself)
        if (svPreIn(p, v, pw, ph)) hit[i * NT + j] = svPreIn(p, v, pw, ph, 1) ? 2 : 1;
        if (n % 64 === 63) yield;
      }
      boxes.push(...svPreClusters(G, hit, w));
    }
    // (a cluster two grids find is one box: boxes that overlap are joined, their gates together, one grid's own clusters
    // too, whose boxes, each a sample cell wider than its cluster, may overlap)
    for (let joined = true; joined;) {
      joined = false;
      for (let i = 0; i < boxes.length && !joined; i++) for (let k = i + 1; k < boxes.length && !joined; k++) {
        const a = boxes[i], b = boxes[k];
        if (a.x0 > b.x1 || b.x0 > a.x1 || a.y0 > b.y1 || b.y0 > a.y1) continue;
        boxes[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1),
          n: a.n + b.n, gate: a.gate.concat(b.gate) };
        boxes.splice(k, 1);
        joined = true;
      }
    }
    boxes = boxes.sort((p, q2) => q2.n - p.n);
    // (a box beside a singular point of the frame's map, a point of its sheet key, is meshed log-polar about it: svPreLp)
    const out = [];
    for (const b of boxes.slice(0, SV_PRE_MAX)) {
      yield;
      const h = Math.max(b.x1 - b.x0, b.y1 - b.y0) / SV_PRE_BASE;
      if (!b.gate.some((p) => svPreCoarse(p, f, v.s, h))) continue;
      out.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, lp: yield* svPreLp(b, f, v, pw, ph, sing) });
    }
    return out;
  }
  // the clusters of a sampling grid G ({NR, at(i, j)}: SV_PRE_NT angles a turn) whose samples hit (1: in the view a
  // quarter wider, 2: in the view itself) joins by their grid neighbours, each that reaches past the window w and has
  // samples past it in the view itself: its box (a step of the grid wider each way), its samples' count n, and gate,
  // the samples svPreCoarse reads (of those past w in the view itself: the one nearest the middle, which a bent or
  // wrapped cluster's middle may lie off, and the two farthest apart along the box's longer side, for a cluster coarse at
  // one end). A cluster wholly inside w is the whole plane's mesh's; one with no such sample, the margin's alone
  function svPreClusters(G, hit, w) {
    const NT = SV_PRE_NT, NR = G.NR, at = G.at, seen = new Uint8Array(hit.length), boxes = [];
    for (let k = 0; k < hit.length; k++) {
      if (!hit[k] || seen[k]) continue;
      const stack = [k];
      seen[k] = 1;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, n = 0, sx = 0, sy = 0;
      const pts = [];
      while (stack.length) {
        const m = stack.pop(), i = Math.floor(m / NT), j = m % NT, [px, py] = at(i, j);
        n++; sx += px; sy += py;
        if (hit[m] === 2 && !(px >= w.x0 && px <= w.x1 && py >= w.y0 && py <= w.y1)) pts.push([px, py]);
        for (const [di, dj] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
          const [x, y] = at(Math.max(0, i + di), j + dj);
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        for (const [di, dj] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const ii = i + di, jj = (j + dj + NT) % NT, mm = ii * NT + jj;
          if (ii < 0 || ii > NR || !hit[mm] || seen[mm]) continue;
          seen[mm] = 1;
          stack.push(mm);
        }
      }
      if ((x0 >= w.x0 && x1 <= w.x1 && y0 >= w.y0 && y1 <= w.y1) || !pts.length) continue;
      const mx = sx / n, my = sy / n, ax = x1 - x0 >= y1 - y0 ? 0 : 1;
      let near = pts[0], first = pts[0], last = pts[0];
      for (const p of pts) {
        if (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(near[0] - mx, near[1] - my)) near = p;
        if (p[ax] < first[ax]) first = p;
        if (p[ax] > last[ax]) last = p;
      }
      boxes.push({ x0, x1, y0, y1, n, gate: [near, first, last] });
    }
    return boxes;
  }
  // the whole plane's mesh (null while it is not made), and the id its builds' failures are counted under (svPreFail)
  const svPreMesh = () => { const r = gpu.get(SV_ALL.id); return r && r.mesh; }, SV_PRE_MESH_ID = '__svPreMesh';
  // whether the whole plane's mesh carries the point p (on its source plane) in a cell that the map f lands SV_PRE_PX or
  // more across in a view of scale s and that spans SV_PRE_RATIO or more of a grid's cells of side h (on the source plane,
  // so the map's stretch is the same for both: a grid no finer than the whole plane's own cells there adds nothing): its
  // triangle about p, its corners mapped; true where it has no mesh or none about p
  function svPreCoarse(p, f, s, h) {
    const m = svPreMesh();
    if (!m) return true;
    const T = m.tri, P0 = m.src, side = (ax, ay, bx, by) => (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
    for (let t = 0; t < T.length; t += 3) {
      const a = 2 * T[t], b = 2 * T[t + 1], c = 2 * T[t + 2];
      const d1 = side(P0[a], P0[a + 1], P0[b], P0[b + 1]), d2 = side(P0[b], P0[b + 1], P0[c], P0[c + 1]), d3 = side(P0[c], P0[c + 1], P0[a], P0[a + 1]);
      if ((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) continue;
      const W = [a, b, c].map((k) => f(P0[k], P0[k + 1]));
      if (W.some((q) => !q)) return true;
      const L = Math.max(CX.abs(CX.sub(W[0], W[1])), CX.abs(CX.sub(W[1], W[2])), CX.abs(CX.sub(W[2], W[0])));
      const D = Math.max(Math.hypot(P0[a] - P0[b], P0[a + 1] - P0[b + 1]), Math.hypot(P0[b] - P0[c], P0[b + 1] - P0[c + 1]), Math.hypot(P0[c] - P0[a], P0[c + 1] - P0[a + 1]));
      return L * s >= SV_PRE_PX && D >= SV_PRE_RATIO * h;
    }
    return true;
  }
  const svPreShape = (b) => Object.assign({}, SV_PRE, { id: [SV_PRE.id, b.x0, b.x1, b.y0, b.y1, b.lp ? svPreLpId(b.lp) : ''].join('|'), pre: true, box: b, lp: b.lp || null });
  const svPreGPU = (x) => (x.lp ? svPreLpGPU(x) : shapeGPU(x, { base: SV_PRE_BASE, lines: false, win: x.box }));
  // the preimage grids a frame draws (svCarryRegions'): those of the glide's twentieth made and built. One not made is asked
  // of the idle job (svPreWant), the frame drawn without it
  function svPreFor(pane, src, frame = {}) {
    const g = svBetween();
    svPreLpLast = svPreLpCount([]);
    if (g.all || !SV.preGrids || !paneL || pane.w !== paneL.w || pane.h !== paneL.h) return [];
    const v = pane.view, q = Math.round(g.u * SV_RING_Q), key = svPreKey(g, q, v, pane.w, pane.h, src), made = svPreMemo.get(key), lpMap = svPreSpec(g, q, src);
    // (boxes not made under the whole key: those made last under its part without svPreFrom stand in, still asked for)
    const boxes = made || svPreStand.get(svPreBase(key));
    // (the frame's room, frame.pre the grids each of its sheets took by key: a sheet's copy's at most half the bound, the
    // principal's, drawn last, the rest. A sheet drawn again in the frame, once per half of svTieHalves, takes the same)
    const took = frame.pre || (frame.pre = new Map()), again = took.get(key);
    if (again) { svPreLpLast = svPreLpCount(again.drawn, lpMap); return again.drawn; }
    let used = 0;
    for (const t of took.values()) used += t.n;
    const room = Math.max(0, (svStripOwn ? Math.floor(svPreGpu / 2) : svPreGpu) - used);
    // (the grids drawn, last in svPreRes; with boxes not made, or a grid not built or dropped from svPreRes, the twentieth
    // is asked for, for the frame's room, the wants of another view or pane, a moving view's earlier frames, dropped)
    const shapes = svPreTake(boxes, room).map(svPreShape), drawn = shapes.filter((x) => {
      const r = gpu.get(x.id);
      if (!(r && r.meshRes && svPreRes.has(x.id))) return false;
      svPreRes.delete(x.id); svPreRes.add(x.id);
      return true;
    });
    took.set(key, { n: shapes.length, drawn });
    // TEST-HOOK (dropped from the published page by build.py)
    svStripGrids.calls++; svStripGrids.full = svStripGrids.full && drawn.length === shapes.length && !!made;
    // TEST-HOOK
    svPreLpLast = svPreLpCount(drawn, lpMap);
    svPreLast = used + shapes.length;
    svPreDrawn = 0;
    for (const t of took.values()) svPreDrawn += t.drawn.length;
    const n0 = svPreWant.get(key);
    if (n0) n0.room = room;
    else if (!made || drawn.length < shapes.length) {
      for (const [k, n] of svPreWant) if (n.v.cx !== v.cx || n.v.cy !== v.cy || n.v.s !== v.s || n.pw !== pane.w || n.ph !== pane.h) svPreWant.delete(k);
      svPreWant.set(key, { key, g, q, v: Object.assign({}, v), pw: pane.w, ph: pane.h, src, on: { steps: S.steps, built, sig: chainSig }, room });
      svPolesWatch();
    }
    return drawn;
  }
  // the first room of boxes whose grids have not failed (svPreFail)
  const svPreTake = (boxes, room) => (boxes || []).filter((b) => !svPreFailed(svPreShape(b).id)).slice(0, room);
  // (a test hook's: every built grid dropped from GPU memory, as svPreRes's bound drops the oldest)
  // every built grid dropped; boxes: the boxes made for the twentieths (svPreMemo) too, to be made again from the pole
  // tracks and the whole plane's mesh as they are now
  function svPreDropAll(boxes = false) {
    for (const id of svPreRes) dropShapeGPU(id);
    svPreRes.clear();
    if (boxes) { svPreMemo.clear(); svPreStand.clear(); svPreLate.clear(); svPreJob = null; }
    requestRender('L');
  }
  // the next job of the idle job's: {key, g, q, v, pw, ph, src} (boxes to make), {build: shape}, {mesh: true} (the whole
  // plane's mesh to make) or {key, late: job} (a deferred twentieth's), or null; one a frame asked for (svPreWant) is a want
  // entry or a build with want
  function svPreNext(wantsOnly = false) {
    if (!paneL) return null;
    const L = svCarryShapes();
    if (!L || !L.includes(SV_ALL)) return null;
    // (room: the grids the frame that asked has room for, svPreFor's)
    const unbuilt = (boxes, room = Infinity) => {
      for (const b of svPreTake(boxes, room)) { const x = svPreShape(b), r = gpu.get(x.id); if (!r || !r.meshRes || !svPreRes.has(x.id)) return { build: x }; }
      return null;
    };
    for (const [k, n] of svPreWant) {
      const m = svPreMemo.get(k);
      if (!m) return n;
      const u = unbuilt(m, n.room);
      if (u) return Object.assign(u, { want: true });
      svPreWant.delete(k);
    }
    if (wantsOnly) return null;
    // (no twentieth is made ahead while the whole plane's mesh is not: svPreCoarse has nothing to gate its boxes by, and the
    // boxes it would keep are ones the gate drops once the mesh is there. The mesh is made first, as a frame would make it,
    // unless its builds have failed (svPreFail); a want is served as it is, the frame that asked having drawn the mesh)
    const meshed = !!svPreMesh(), v = S.srcView;
    let late = null;
    for (const { j } of svGlidesNear()) {
      const g = svBetween(j + 0.5, null);
      if (g.all || svHomPaths(g.b, 0.5, null).h) continue;
      const src = svGlideSrc(g);
      for (let q = 0; q <= SV_RING_Q; q++) {
        const key = svPreKey(g, q, v, paneL.w, paneL.h, src), m = svPreMemo.get(key);
        // (a twentieth past SV_PRE_AHEAD_EVALS is made after the rest, from where it stopped)
        if (!m && svPreLate.has(key)) { late = late || { key, late: svPreLate.get(key) }; continue; }
        if (!m && !meshed && !svPreFailed(SV_PRE_MESH_ID)) return { mesh: true };
        if (!m) return { key, g, q, v: { cx: v.cx, cy: v.cy, s: v.s }, pw: paneL.w, ph: paneL.h, src, ahead: true };
        const u = svPreRes.size < svPreGpu ? unbuilt(m) : null;
        if (u) return u;
      }
    }
    return late;
  }
  // (wantsOnly: the work frames asked for alone, what svReady waits for; the glides near the thread are made ahead when
  // the idle job has time, not waited for, a deferred twentieth's too)
  const svPreLeft = (wantsOnly = false) => !!(svPreJob && (!wantsOnly || !svPreJob.ahead)) || !!svPreNext(wantsOnly);
  // a job of svPreNext's (or the boxes it makes, svPreJob) is one the frame shown draws: one a frame asked for. A grid
  // the frame shown lacks, a parked one's too, is one it asks for (svPreFor); those made ahead for the glides near the
  // thread are drawn when their glide is reached
  const svPreShown = (n) => !!n.want || svPreWant.has(n.key);
  // the idle job's share of the preimage grids for at most ms: a twentieth's boxes made, or a grid's mesh built with its
  // skip flags and the carried colour's scratch reserved; a left frame asked for when the frame shown draws it
  // (svPreShown). false when none is left
  function svPreAhead(ms) {
    const t0 = performance.now();
    if (!svPreJob) {
      const n = svPreNext();
      if (!n) return false;
      if (n.mesh) {
        const r = svCarryGPU(SV_ALL);
        if (!(r && r.mesh)) svPreFailSet(SV_PRE_MESH_ID, (svPreFail.get(SV_PRE_MESH_ID) || 0) + 1);
        return true;
      }
      if (n.build) {
        // (room for it: the grids drawn longest ago dropped)
        const id = n.build.id;
        for (const o of svPreRes) { if (svPreRes.size < svPreGpu) break; dropShapeGPU(o); svPreRes.delete(o); }
        const r = svPreGPU(n.build);
        if (r && r.meshRes) { svPreRes.add(id); svPreFail.delete(id); } else svPreFailSet(id, (svPreFail.get(id) || 0) + 1);
        if (r && r.meshRes && GLR.carryReserve) GLR.carryReserve(r.meshRes, SV_CARRY_L, n.build.lp ? svPreLpSkip(r) : (svPreSkip(r, n.build.box, null) || {}).skip || null);
        // (the frame drawn without it, a parked one too, is drawn again with it)
        if (svPreShown(n)) requestRender('L');
        return true;
      }
      if (n.late) {
        // (a twentieth deferred for its cost, from where it stopped)
        svPreLate.delete(n.key);
        svPreJob = n.late;
      } else {
        const cnt = { n: 0 };
        svPreJob = { key: n.key, on: n.on || null, ahead: !!n.ahead, late: false, cnt, gen: svPreBoxes(n.g, n.q, n.v, n.pw, n.ph, n.src, cnt) };
      }
    }
    for (;;) {
      // (under the chain the frame was drawn under: a sheet's copy's own)
      const job = svPreJob;
      if (svPreSpy) svPreSpy('slice', job);
      const r = job.on ? svOnSheets(job.on, () => job.gen.next()) : job.gen.next();
      // (a twentieth made ahead that costs more than svPreEvals evaluations of the map is deferred: made after the others,
      // from where it stopped; its glide's frames ask for theirs meanwhile)
      const defer = job.ahead && !job.late && !r.done && job.cnt.n > svPreEvals;
      if (svPreSpy) svPreSpy(defer ? 'deferred' : r.done ? 'done' : 'sliced', job);
      if (defer) {
        if (svPreLate.size >= SV_PRE_KEEP) svPreLate.clear();
        job.late = true;
        svPreLate.set(job.key, job);
        svPreJob = null;
        return true;
      }
      if (r.done) {
        svPreLate.delete(job.key);
        if (svPreMemo.size >= SV_PRE_KEEP) { svPreMemo.clear(); svPreStand.clear(); }
        svPreMemo.set(svPreJob.key, r.value || []);
        svPreStand.set(svPreBase(svPreJob.key), r.value || []);
        if (svPreShown(job)) requestRender('L');
        svPreJob = null;
        return true;
      }
      if (performance.now() - t0 >= ms) return true;
    }
  }
  // a preimage grid's skip flags: {skip, extra}. skip: its triangles with a corner past its box (its stretched cells),
  // those wholly inside clipWin, and below full opacity, with the frame's sheet key k, those with a corner within
  // SV_PRE_BAND k.R and a cell of the key's window (where the layers' share, SV_PRE_OWN, does not yet make the grid's
  // fragments copies: the shader's OWN_BAND, 0.02, with a margin; the whole plane's mesh holds those points), with the
  // tiling's fix-up's (fx, carryFix's: the triangles its refined pieces replace). extra: the same flags of the fix-up's
  // refined pieces, by their own corners (null without them): a piece of a stretched cell past the box is as stretched,
  // drawn across a cut's image where no point maps (#3031). Kept per mesh (r.preSkip)
  function svPreSkip(r, box, fx, k = null) {
    if (!r.mesh || !GLR.createSkip) return null;
    const base = fx && fx.res && fx.res.flags && fx.res.flags.length === r.mesh.tri.length / 3 ? fx.res.flags : null;
    const ex = fx && fx.extraRes && fx.res && fx.res.extra ? fx.res.extra : null;
    // (the band grown by a cell's diagonal: a kept triangle lies within it of each of its corners)
    const kw = k && k.win, m = kw ? SV_PRE_BAND * k.R + Math.hypot(box.x1 - box.x0, box.y1 - box.y0) / SV_PRE_BASE : 0;
    const w = clipWin, key = [r.meshKey, w.x0, w.x1, w.y0, w.y1, base || ex ? fx.mapKey : '', kw ? [kw.x0, kw.x1, kw.y0, kw.y1, m].join(',') : ''].join('|');
    let P = r.preSkip;
    if (P && P.key === key && P.res === r.meshRes && P.extraRes === (ex ? fx.extraRes : null)) return P;
    // (whether the triangle with corners c[0..5] is left out)
    const out = (c) => {
      let inside = true, past = false;
      for (let i = 0; i < 6; i += 2) {
        const x = c[i], y = c[i + 1];
        inside = inside && x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1;
        past = past || x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1 || (!!kw && x >= kw.x0 - m && x <= kw.x1 + m && y >= kw.y0 - m && y <= kw.y1 + m);
      }
      return inside || past;
    };
    const T = r.mesh.tri, P0 = r.mesh.src, n = T.length / 3, flags = base ? Float32Array.from(base) : new Float32Array(n), c = new Float64Array(6);
    for (let t = 0; t < n; t++) {
      for (let i = 0; i < 3; i++) { c[2 * i] = P0[2 * T[3 * t + i]]; c[2 * i + 1] = P0[2 * T[3 * t + i] + 1]; }
      if (out(c)) flags[t] = 1;
    }
    if (!P || P.res !== r.meshRes) P = r.preSkip = { res: r.meshRes, skip: null };
    P.skip = svSkipSet(P.skip, r.meshRes, flags);
    // (the fix-up's pieces: [ax, ay, bx, by, cx, cy] a piece, on the plane, each inside its triangle; their skip made
    // for the same pieces set anew, not made again)
    const was = ex && P.extraRes === fx.extraRes ? P.extra : null;
    P.extraRes = ex ? fx.extraRes : null;
    P.extra = null;
    if (ex) {
      const m6 = ex.length / 6, fe = new Float32Array(m6);
      for (let t = 0; t < m6; t++) if (out(ex.subarray ? ex.subarray(6 * t, 6 * t + 6) : ex.slice(6 * t, 6 * t + 6))) fe[t] = 1;
      P.extra = svSkipSet(was, fx.extraRes, fe);
    }
    P.key = key;
    return P;
  }
