  // ---------------- the preimage grids (a part of the steps view: the frames between planes, svCarryRegions, draw them) ----------------
  // Everywhere, a glide frame drawn from the carried meshes shows the points of its source plane that the frame's map sends
  // into the view. Where those lie past clipWin (zoomed in on a far image: √'s cut lip at x100, #2949; a homotopy that shrinks
  // far points into the view, #2907), only the whole plane's stretched cells and the outer ring reach them, cells that can
  // span many of the view's pixels, and a cell across a cut takes one branch whole. A preimage grid holds them finely:
  // - the frame's map at the glide's twentieth q, sampled on a log-polar grid about clipWin's centre (SV_PRE_NT angles a
  //   turn, SV_PRE_PER rings an octave, from clipWin's inscribed circle out SV_PRE_OCT octaves);
  // - the samples that land in the view (a quarter wider each way), joined into clusters by their grid neighbours;
  // - for each cluster outside clipWin where the whole plane's mesh carries, of its samples past clipWin that land in the
  //   view itself, the one nearest the cluster's middle or either of the two farthest apart along the box's longer side
  //   in a cell that lands SV_PRE_PX or more across in the view and spans SV_PRE_RATIO of the grid's own cells, the box of
  //   its samples, a sample cell wider: at most SV_PRE_MAX, the largest;
  // - each box meshed as the whole plane is (SV_PRE_BASE cells a side), its triangles past the box and wholly inside
  //   clipWin left out, drawn behind the whole plane's mesh and in front of the outer ring (svCarryRegions). Below full
  //   opacity its share of the layers is clipWin's alone (SV_PRE_OWN): past clipWin its fragments are copies, dropped
  //   where the layer before holds the same point, so a sheet both draw composites once, the whole plane's in front as
  //   at full opacity, and the grid's where the whole plane's leaves it out.
  // The boxes of a glide's twentieths (svPreMemo, as the ring sizes are kept) and their meshes are made by the idle job
  // (svPreAhead): first those a frame asked for (svPreWant, each under the chain it was drawn under, a sheet's copy's own),
  // then those of the glides near the thread that the carried meshes draw (no inverse plan), these only while svPreRes
  // has room and a twentieth's boxes cost at most SV_PRE_AHEAD_MS (svPreSlow: past it, that glide's are left to its
  // frames); svReady waits for the frames' alone. A frame draws only the grids made and built: it makes and builds none.
  // A frame's wants for another view or pane are dropped when it asks (only the view on the screen is served). The built
  // grids are kept by id in svPreRes, most recently drawn last, at most SV_PRE_GPU (the bound on the grids in GPU
  // memory): past it the first is dropped. A frame asks for at most the bound's grids, its sheets' copies (drawn first)
  // for at most half of it, so its own grids, the most recently drawn, are never dropped for each other
  const SV_PRE_NT = 96, SV_PRE_PER = 8, SV_PRE_OCT = 10, SV_PRE_BASE = 80, SV_PRE_MAX = 4, SV_PRE_PX = 12, SV_PRE_RATIO = 8, SV_PRE_KEEP = 256, SV_PRE_GPU = 48;
  // (the grid's share of the layers, keyUniforms' own: clipWin alone, every point past it farther than r from its centre)
  const SV_PRE_OWN = { side: 1, r: 1e30 }, SV_PRE_BAND = 0.03;
  const svPreRes = new Set(), svPreSlow = new Set(), SV_PRE_AHEAD_MS = 200;
  // (svPreFail: the builds of a grid that came to no mesh, by id; after SV_PRE_TRIES it is asked for no more)
  const svPreFail = new Map(), SV_PRE_TRIES = 3, svPreFailed = (id) => (svPreFail.get(id) || 0) >= SV_PRE_TRIES;
  const svPreFailSet = (id, n) => { if (svPreFail.size >= SV_PRE_KEEP) svPreFail.clear(); svPreFail.set(id, n); };
  // (svPreGpu: the bound, SV_PRE_GPU unless a test hook set another, svPreGpuSet; svPreLast: the grids the last frame drew
  // and asked for, the test hooks' record)
  let svPreGpu = SV_PRE_GPU, svPreLast = 0;
  function svPreGpuSet(n) { svPreGpu = n > 0 ? n : SV_PRE_GPU; requestRender('L'); }
  // (the glide g read on plane src under the chain as it is: svPreSlow's key)
  const svPreSlowKey = (g, src) => [src, g.b, chainSig[nSteps()]].join('|');
  const SV_PRE = { id: '__svPre', kind: 'disc', c: [1e9, 0], r: 1e-6, complement: true, visible: true };
  const svPreMemo = new Map();
  // (svPreWant: the twentieths frames asked for, by key, each with the chain it was drawn under: a sheet's copy is drawn
  // under its own, svOnSheets, and its points come from elsewhere)
  const svPreWant = new Map();
  let svPreJob = null;
  // the key of glide g's twentieth q (its frames read on plane src) at view v in a pw x ph pane
  const svPreKey = (g, q, v, pw, ph, src) => {
    const w = clipWin;
    return [src, g.b, q, w.x0, w.x1, w.y0, w.y1, v.cx, v.cy, v.s, pw, ph, chainSig[nSteps()]].join('|');
  };
  // the boxes of glide g's twentieth q: a generator that pauses every 64 evaluations of the map
  function* svPreBoxes(g, q, v, pw, ph, src) {
    const w = clipWin, t = Math.min(1 - 1e-6, Math.max(1e-6, q / SV_RING_Q)), F = cpuMap({ mode: 1, base: src, hi: g.b, t });
    const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, r0 = Math.min(w.x1 - w.x0, w.y1 - w.y0) / 2;
    const vw = 0.5 * pw / v.s, vh = 0.5 * ph / v.s, hw = 1.25 * vw, hh = 1.25 * vh, NR = SV_PRE_PER * SV_PRE_OCT, NT = SV_PRE_NT, dl = Math.LN2 / SV_PRE_PER;
    const at = (i, j) => { const r = r0 * Math.exp(i * dl), a = 2 * Math.PI * j / NT; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const f = (x, y) => { try { const p = F(C(x, y)); return p && CX.isFin(p) ? p : null; } catch (e) { return null; } };
    const hit = new Uint8Array((NR + 1) * NT);
    for (let i = 0, n = 0; i <= NR; i++) for (let j = 0; j < NT; j++, n++) {
      const [x, y] = at(i, j), p = f(x, y);
      // (1: in the view a quarter wider each way, which joins the clusters; 2: in the view itself)
      if (p && Math.abs(p.re - v.cx) <= hw && Math.abs(p.im - v.cy) <= hh) hit[i * NT + j] = Math.abs(p.re - v.cx) <= vw && Math.abs(p.im - v.cy) <= vh ? 2 : 1;
      if (n % 64 === 63) yield;
    }
    // (clusters by flood fill over the grid's neighbours, the angle wrapping)
    const seen = new Uint8Array(hit.length), boxes = [];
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
        // (the cell about the sample, a step of the grid each way, so the box holds the cluster's edge)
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
      // (a cluster wholly inside clipWin: the whole plane's mesh holds it)
      if (x0 >= w.x0 && x1 <= w.x1 && y0 >= w.y0 && y1 <= w.y1) continue;
      // (the samples the gate reads, of those past clipWin that land in the view itself (a cluster with none is the
      // margin's alone): the one nearest the middle, which a bent or wrapped cluster's middle may lie off, and the two
      // farthest apart along the box's longer side, for a cluster coarse at one end)
      if (!pts.length) continue;
      const mx = sx / n, my = sy / n, ax = x1 - x0 >= y1 - y0 ? 0 : 1;
      let near = pts[0], first = pts[0], last = pts[0];
      for (const p of pts) {
        if (Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(near[0] - mx, near[1] - my)) near = p;
        if (p[ax] < first[ax]) first = p;
        if (p[ax] > last[ax]) last = p;
      }
      boxes.push({ x0, x1, y0, y1, n, gate: [near, first, last] });
    }
    boxes.sort((p, q2) => q2.n - p.n);
    const out = [];
    for (const b of boxes.slice(0, SV_PRE_MAX)) {
      yield;
      const h = Math.max(b.x1 - b.x0, b.y1 - b.y0) / SV_PRE_BASE;
      if (b.gate.some((p) => svPreCoarse(p, f, v.s, h))) out.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1 });
    }
    return out;
  }
  // whether the whole plane's mesh carries the point p (on its source plane) in a cell that the map f lands SV_PRE_PX or
  // more across in a view of scale s and that spans SV_PRE_RATIO or more of a grid's cells of side h (on the source plane,
  // so the map's stretch is the same for both: a grid no finer than the whole plane's own cells there adds nothing): its
  // triangle about p, its corners mapped; true where it has no mesh or none about p
  function svPreCoarse(p, f, s, h) {
    const r = gpu.get(SV_ALL.id), m = r && r.mesh;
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
  const svPreShape = (b) => Object.assign({}, SV_PRE, { id: [SV_PRE.id, b.x0, b.x1, b.y0, b.y1].join('|'), pre: true, box: b });
  const svPreGPU = (x) => shapeGPU(x, { base: SV_PRE_BASE, lines: false, win: x.box });
  // the preimage grids a frame draws (svCarryRegions'): those of the glide's twentieth made and built. One not made is asked
  // of the idle job (svPreWant), the frame drawn without it
  function svPreFor(pane, src, frame = {}) {
    const g = svBetween();
    svPreCover = { all: 0, ring: 0 };
    if (g.all || !SV.preGrids || !paneL || pane.w !== paneL.w || pane.h !== paneL.h) return [];
    const v = pane.view, q = Math.round(g.u * SV_RING_Q), key = svPreKey(g, q, v, pane.w, pane.h, src), boxes = svPreMemo.get(key);
    // (the frame's room, frame.pre the grids each of its sheets took by key: a sheet's copy's at most half the bound, the
    // principal's, drawn last, the rest. A sheet drawn again in the frame, once per half of svTieHalves, takes the same)
    const took = frame.pre || (frame.pre = new Map()), again = took.get(key);
    if (again) return again.drawn;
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
    svPreLast = used + shapes.length;
    const n0 = svPreWant.get(key);
    if (n0) n0.room = room;
    else if (!boxes || drawn.length < shapes.length) {
      for (const [k, n] of svPreWant) if (n.v.cx !== v.cx || n.v.cy !== v.cy || n.v.s !== v.s || n.pw !== pane.w || n.ph !== pane.h) svPreWant.delete(k);
      svPreWant.set(key, { key, g, q, v: Object.assign({}, v), pw: pane.w, ph: pane.h, src, on: { steps: S.steps, built, sig: chainSig }, room });
      svPolesWatch();
    }
    return drawn;
  }
  // the first room of boxes whose grids have not failed (svPreFail)
  const svPreTake = (boxes, room) => (boxes || []).filter((b) => !svPreFailed(svPreShape(b).id)).slice(0, room);
  // (a test hook's: every built grid dropped from GPU memory, as svPreRes's bound drops the oldest)
  function svPreDropAll() { for (const id of svPreRes) dropShapeGPU(id); svPreRes.clear(); requestRender('L'); }
  // the next job of the idle job's: {key, g, q, v, pw, ph, src} (boxes to make) or {build: shape}, or null
  function svPreNext(wantsOnly = false) {
    if (!paneL) return null;
    const L = svCarryShapes();
    if (!L || !L.includes(SV_ALL)) return null;
    // (room: the grids the frame that asked has room for, svPreFor's)
    const unbuilt = (boxes, room = Infinity) => {
      for (const b of svPreTake(boxes, room)) { const x = svPreShape(b), r = gpu.get(x.id); if (!r || !r.meshRes || !svPreRes.has(x.id)) return { build: x }; }
      return null;
    };
    for (const [k, n] of svPreWant) { const m = svPreMemo.get(k); if (!m) return n; const u = unbuilt(m, n.room); if (u) return u; svPreWant.delete(k); }
    if (wantsOnly) return null;
    const v = S.srcView;
    for (const { j } of svGlidesNear()) {
      const g = svBetween(j + 0.5, null);
      if (g.all || svHomPaths(g.b, 0.5, null).h) continue;
      const src = svGlideSrc(g), slow = svPreSlowKey(g, src);
      if (svPreSlow.has(slow)) continue;
      for (let q = 0; q <= SV_RING_Q; q++) {
        const key = svPreKey(g, q, v, paneL.w, paneL.h, src), m = svPreMemo.get(key);
        if (!m) return { key, g, q, v: { cx: v.cx, cy: v.cy, s: v.s }, pw: paneL.w, ph: paneL.h, src, slow };
        const u = svPreRes.size < svPreGpu ? unbuilt(m) : null;
        if (u) return u;
      }
    }
    return null;
  }
  // (wantsOnly: the work frames asked for alone, what svReady waits for; the glides near the thread are made ahead when
  // the idle job has time, not waited for)
  const svPreLeft = (wantsOnly = false) => !!(svPreJob && (!wantsOnly || !svPreJob.slow)) || !!svPreNext(wantsOnly);
  // the idle job's share of the preimage grids for at most ms: a twentieth's boxes made, or a grid's mesh built with its
  // skip flags and the carried colour's scratch reserved. false when none is left
  function svPreAhead(ms) {
    const t0 = performance.now();
    if (!svPreJob) {
      const n = svPreNext();
      if (!n) return false;
      if (n.build) {
        // (room for it: the grids drawn longest ago dropped)
        const id = n.build.id;
        for (const o of svPreRes) { if (svPreRes.size < svPreGpu) break; dropShapeGPU(o); svPreRes.delete(o); }
        const r = svPreGPU(n.build);
        if (r && r.meshRes) { svPreRes.add(id); svPreFail.delete(id); } else svPreFailSet(id, (svPreFail.get(id) || 0) + 1);
        if (r && r.meshRes && GLR.carryReserve) GLR.carryReserve(r.meshRes, SV_CARRY_L, (svPreSkip(r, n.build.box, null) || {}).skip || null);
        // (the frame drawn without it, a parked one too, is drawn again with it)
        requestRender('L');
        return true;
      }
      svPreJob = { key: n.key, on: n.on || null, slow: n.slow || null, ms: 0, gen: svPreBoxes(n.g, n.q, n.v, n.pw, n.ph, n.src) };
    }
    for (;;) {
      // (under the chain the frame was drawn under: a sheet's copy's own)
      const job = svPreJob, t1 = performance.now(), r = job.on ? svOnSheets(job.on, () => job.gen.next()) : job.gen.next();
      job.ms += performance.now() - t1;
      // (a twentieth made ahead that costs more than SV_PRE_AHEAD_MS: that glide's map is made ahead no more, under this
      // chain; its frames ask for theirs)
      if (job.slow && job.ms > SV_PRE_AHEAD_MS) {
        if (svPreSlow.size >= SV_PRE_KEEP) svPreSlow.clear();
        svPreSlow.add(job.slow);
        svPreJob = null;
        return true;
      }
      if (r.done) {
        if (svPreMemo.size >= SV_PRE_KEEP) svPreMemo.clear();
        svPreMemo.set(svPreJob.key, r.value || []);
        svPreJob = null;
        requestRender('L');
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
  // ---------------- the carried meshes beside the preimage grids (svCarryRegions draws them) ----------------
  // The whole plane's mesh and the plain outer ring beside a frame's grids: their cells past clipWin are stretched cells
  // that span from the window out past the points the grids hold, and a fragment of one takes a source point between its
  // corners, nearer the key's centre than the grid's true one, so its sheet key puts it in front of the grid's (beside a
  // root's branch point at x700, a fan of both sheets across the cut's tip, #3016). Each leaves out a cell past clipWin
  // whose parts past clipWin (one a side of it) are each held: a grid holds the part (svPreHolds), or, for the ring, the
  // map sends it off the view. The ring's cells so tested are those about a branch point or a cut, where the map's
  // images of the cell's boundary samples jump (a step SV_PRE_JUMP times their least or more); elsewhere its cells are
  // the map's even stretch, which the whole plane's mesh meets along their shared edge. svPreCover records the cells left
  // out, a test hook's
  const SV_PRE_JUMP = 8, SV_PRE_OFF = 16;
  let svPreCover = { all: 0, ring: 0 };
  // the convex polygon q (points [x, y]) cut to the side sg of the line where coordinate ax is at: sg -1 below it, +1 above
  function svPreClip(q, ax, at, sg) {
    const out = [], inn = (p) => sg * (p[ax] - at) >= 0;
    for (let k = 0; k < q.length; k++) {
      const p = q[k], n = q[(k + 1) % q.length];
      if (inn(p)) out.push(p);
      if (inn(p) !== inn(n)) { const s = (at - p[ax]) / (n[ax] - p[ax]); out.push([p[0] + s * (n[0] - p[0]), p[1] + s * (n[1] - p[1])]); }
    }
    return out;
  }
  const svPreInWin = (x, y) => x >= clipWin.x0 && x <= clipWin.x1 && y >= clipWin.y0 && y <= clipWin.y1;
  // whether the triangle tri reaches past clipWin and each of its parts past it (one a side of clipWin) passes held
  const svPreParts = (tri, held) => !tri.every(([x, y]) => svPreInWin(x, y)) && [[0, clipWin.x0, -1], [0, clipWin.x1, 1], [1, clipWin.y0, -1], [1, clipWin.y1, 1]].every(([ax, at, sg]) => { const part = svPreClip(tri, ax, at, sg); return part.length < 3 || held(part); });
  // whether the grid of box b holds the convex polygon q: q inside the box and, below full opacity (the sheet key k
  // given), clear of the band about k's window whose cells svPreSkip leaves out, by SV_PRE_BAND k.R and two of the grid's
  // cells' diagonals (a cell it leaves out reaches a diagonal past the band's edge)
  function svPreHolds(b, q, k) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of q) { if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const kw = k && k.win, m = kw ? SV_PRE_BAND * k.R + 2 * Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / SV_PRE_BASE : 0;
    return !(kw && x1 >= kw.x0 - m && x0 <= kw.x1 + m && y1 >= kw.y0 - m && y0 <= kw.y1 + m);
  }
  // the carried mesh r's skip flags, kept in r[slot] while key0 and its fix-up fx stay: the triangles left(tri) leaves out
  // and those fx leaves out, and fx's refined pieces by the same test: {skip, extra (null without the pieces), left (the
  // triangles left out by the test)}
  function svPreCarrySkip(r, slot, key0, fx, left) {
    const base = fx && fx.res && fx.res.flags && fx.res.flags.length === r.mesh.tri.length / 3 ? fx.res.flags : null;
    const ex = fx && fx.extraRes && fx.res && fx.res.extra ? fx.res.extra : null, key = key0 + '|' + (base || ex ? fx.mapKey : '');
    let P = r[slot];
    if (P && P.key === key && P.res === r.meshRes && P.extraRes === (ex ? fx.extraRes : null)) return P;
    const T = r.mesh.tri, Q = r.mesh.src, n = T.length / 3, flags = base ? Float32Array.from(base) : new Float32Array(n);
    let nl = 0;
    for (let t = 0; t < n; t++) {
      const a = 2 * T[3 * t], b = 2 * T[3 * t + 1], d = 2 * T[3 * t + 2];
      if (!flags[t] && left([[Q[a], Q[a + 1]], [Q[b], Q[b + 1]], [Q[d], Q[d + 1]]])) { flags[t] = 1; nl++; }
    }
    if (!P || P.res !== r.meshRes) P = r[slot] = { res: r.meshRes, skip: null };
    const was = ex && P.extraRes === fx.extraRes ? P.extra : null;
    Object.assign(P, { skip: svSkipSet(P.skip, r.meshRes, flags), left: nl, extraRes: ex ? fx.extraRes : null, extra: null, key });
    if (ex) {
      const fe = new Float32Array(ex.length / 6);
      for (let t = 0; t < fe.length; t++) if (left([[ex[6 * t], ex[6 * t + 1]], [ex[6 * t + 2], ex[6 * t + 3]], [ex[6 * t + 4], ex[6 * t + 5]]])) fe[t] = 1;
      P.extra = svSkipSet(was, fx.extraRes, fe);
    }
    return P;
  }
  // the whole plane's mesh r beside the frame's grids pres (the sheet key k below full opacity): {skip, extra, left},
  // null with no grid. Kept per mesh (r.preAll)
  function svPreAll(r, pres, fx, k = null) {
    if (!pres.length || !r.mesh || !GLR.createSkip) return null;
    const w = clipWin, kw = k && k.win;
    const P = svPreCarrySkip(r, 'preAll', [r.meshKey, w.x0, w.x1, w.y0, w.y1, pres.map((x) => x.id).join(';'), kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|'), fx, (tri) => svPreParts(tri, (part) => pres.some((x) => svPreHolds(x.box, part, k))));
    svPreCover.all = P.left;
    return P;
  }
  // the plain ring's mesh r beside the frame's grids pres: as svPreAll's, its cells about a branch point or a cut alone,
  // a part past every grid held where none of SV_PRE_OFF samples of it (its corners, its edges' midpoints and points
  // halfway from its centroid) lands in the view a quarter wider (a sample with no image keeps the cell). The map is
  // the glide's at the grids' twentieth q (svPreBoxes'), in pane's view, read on plane src. Kept per mesh (r.preRing)
  function svPreRing(r, pres, fx, k, pane, src) {
    const g = svBetween();
    if (!pres.length || !r.mesh || !GLR.createSkip || g.all) return null;
    const v = pane.view, q = Math.round(g.u * SV_RING_Q), kw = k && k.win, F = cpuMap({ mode: 1, base: src, hi: g.b, t: Math.min(1 - 1e-6, Math.max(1e-6, q / SV_RING_Q)) });
    const f = (x, y) => { try { const p = F(C(x, y)); return p && CX.isFin(p) ? p : null; } catch (e) { return null; } };
    const hw = 0.625 * pane.w / v.s, hh = 0.625 * pane.h / v.s;
    // (the cell's boundary samples, corners and midpoints in order: whether their images jump, or one has none)
    const cut = (tri) => {
      const W = [];
      for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; W.push(f(a[0], a[1]), f((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)); }
      if (W.some((p) => !p)) return true;
      const d = W.map((p, i) => CX.abs(CX.sub(W[(i + 1) % W.length], p)));
      return Math.max(...d) >= SV_PRE_JUMP * Math.max(Math.min(...d), 1e-300);
    };
    const off = (part) => {
      const n = part.length, cx = part.reduce((t, p) => t + p[0], 0) / n, cy = part.reduce((t, p) => t + p[1], 0) / n, pts = [[cx, cy]];
      for (let i = 0; i < n; i++) { const a = part[i], b = part[(i + 1) % n]; pts.push(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(a[0] + cx) / 2, (a[1] + cy) / 2]); }
      return pts.slice(0, SV_PRE_OFF).every(([x, y]) => { const p = f(x, y); return !!p && (Math.abs(p.re - v.cx) > hw || Math.abs(p.im - v.cy) > hh); });
    };
    const P = svPreCarrySkip(r, 'preRing', [r.meshKey, svPreKey(g, q, v, pane.w, pane.h, src), pres.map((x) => x.id).join(';'), kw ? [kw.x0, kw.x1, kw.y0, kw.y1, k.R].join(',') : ''].join('|'), fx,
      (tri) => !tri.every(([x, y]) => svPreInWin(x, y)) && cut(tri) && svPreParts(tri, (part) => pres.some((x) => svPreHolds(x.box, part, k)) || off(part)));
    svPreCover.ring = P.left;
    return P;
  }
