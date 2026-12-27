  // ---------------- the outer ring's size (a part of the steps view: the frames between planes, svCarryRegions, draw it) ----------------
  // Everywhere, the points the view needs from past the whole plane's mesh (it covers clipWin, about the camera's
  // window): where the map pulls far points into the view (the edge of clipWin lands in it), a coarse annulus about
  // clipWin's centre, from its inscribed circle less SV_RING_IN of the whole plane's cells (svAllCell) out to m times its
  // half-diagonal: the least m of SV_RING_M whose circle the map sends past the view (a tenth wider), the largest when
  // none does, the least when the map cannot be sampled.
  // Its cells are coarser than the whole plane's (SV_RING_BASE a side over its box): the map is near the camera's
  // window's own there, and the cells beside a pole, where it is not, are the whole plane's. Where those do not hold the
  // view's points (a circle a whole-plane cell across about the singular point c of plane b's key nearest the window
  // lands in the view, as about a logarithm's branch point), or no ring does (the largest lands in it), a polar annulus
  // in place of the ring (svPolarGPU): about c (else clipWin's centre), out to the least R 2^k about it that lands past
  // the view and in to the least R 2^-k (without c, clipWin's inscribed circle less SV_RING_IN cells). Drawn in the same
  // depth under the same key, where it overlaps the whole plane's mesh (its corners, and an annulus SV_RING_IN cells
  // deep inside the inscribed circle, which reaches clipWin's edge where the circle touches it) it holds the same points
  // in the same colour: the map bends the chords of the mesh's edge cells, and a ring from the inscribed circle itself
  // would leave the points between those chords and the edge's image to no mesh where the circle touches the edge
  // (#3378). A parked map's ring (svRingFor) starts at the inscribed circle itself where the whole plane's pre-mapped
  // mesh draws the frame (svRingParked): that one covers twice clipWin, and where it ends on its budget short of a sheet
  // the ring's front sheet is what the pane shows, which an annulus inside the window would change. m is the glide's
  // at its nearest twentieth (svRingSize), kept while the planes, the window, the view and that twentieth stay
  // (svRingSizes): made ahead in idle moments for the glides into and out of the plane the thread is at (svRingAhead),
  // else in the frame. A number: the ring's size; null: none needed; {polar: true, c, k1, k2, ring}: the polar annulus
  // while gliding, the ring of size ring
  // (null: none) parked
  const SV_RING_M = [1.5, 2, 3, 4], SV_RING_N = 128, SV_RING_BASE = 40, SV_RING_IN = 2;
  // (the whole plane's mesh's base resolution over clipWin (svCarryGPU's), and svAllCell(), the width of its cells there
  // at most: clipWin's larger side over SV_ALL_BASE, the stretched mesh's cells being no wider)
  const SV_ALL_BASE = 80;
  const svAllCell = () => Math.max(clipWin.x1 - clipWin.x0, clipWin.y1 - clipWin.y0) / SV_ALL_BASE;
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_ring_overlap_cmd.js, __cmwSteps({ ringIn })) the cells the ring a tessellated whole plane's mesh meets
  // starts inside the inscribed circle, in place of SV_RING_IN; null: SV_RING_IN
  let svRingInTest = null;
  // TEST-HOOK
  // the cells the ring a tessellated whole plane's mesh meets starts inside the inscribed circle: SV_RING_IN
  function svRingIn() {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svRingInTest !== null) return svRingInTest;
    // TEST-HOOK
    return SV_RING_IN;
  }
  const SV_RING = { id: '__svRing', kind: 'annulus', c: [0, 0], r1: 1, r2: 2, visible: true };
  // (the sizes kept: SV_RING_Q + 1 a glide; the idle job makes those of every glide while the table is under half its
  // limit, so 400 holds those of a few views or windows; each is a number, and a full table is dropped whole)
  const SV_RING_SIZES_MAX = 400, SV_RING_Q = 20;
  const svRingSizes = new Map();
  let svRingMemo = null, svRingJob = null;
  // the key of m at the twentieth q of the glide g (svBetween's) for the view v of a pw x ph pane
  const svRingKey = (g, q, v, pw, ph, src = 0) => { const w = clipWin; return [src, g.a, g.b, g.all ? 1 : 0, svStepTKey(g.stepT), q, w.x0, w.x1, w.y0, w.y1, v.cx, v.cy, v.s, pw, ph, chainSig[nSteps()]].join('|'); };
  // m at the twentieth q of the glide g (null: no ring): a generator that pauses every 8 points
  // (src: the plane the ring's points are of, svCarrySrc's: its points carried by the step's homotopy alone, H)
  // (frame: made in a frame, which runs the plane-a pole search for a slice alone, svPolesSrcNow: until it ends, the size
  // is a stand-in, frame.partial set, which svRingFor does not keep)
  function* svRingSize(g, q, v, pw, ph, src = 0, frame = null) {
    const gq = svBetween(g.x0 + q / 20 * (g.x1 - g.x0), g.all ? { x0: g.x0, x1: g.x1, stepT: g.stepT } : null), w = clipWin;
    const hw = 0.55 * pw / v.s, hh = 0.55 * ph / v.s, fwd = src && gq.H ? gq.H : gq.F;
    const past = (z) => { const p = fwd(z); return !p || !CX.isFin(p) || Math.abs(p.re - v.cx) > hw || Math.abs(p.im - v.cy) > hh; };
    const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, ax = (w.x1 - w.x0) / 2, ay = (w.y1 - w.y0) / 2, R = Math.hypot(ax, ay);
    // (the edge of the box: 4 sides of SV_RING_N / 4 points; a circle of radius r: SV_RING_N points)
    const side = (i) => { const f4 = 4 * i / SV_RING_N, k = Math.floor(f4), f = 2 * (f4 - k) - 1; return k === 0 ? C(cx + ax * f, cy - ay) : k === 1 ? C(cx + ax, cy + ay * f) : k === 2 ? C(cx - ax * f, cy + ay) : C(cx - ax, cy - ay * f); };
    const about = (o, r) => (i) => C(o.re + r * Math.cos(2 * Math.PI * i / SV_RING_N), o.im + r * Math.sin(2 * Math.PI * i / SV_RING_N));
    const all = function* (fn) {
      for (let i = 0; i < SV_RING_N; i++) {
        if (!past(fn(i))) return false;
        if (i % 8 === 7) yield;
      }
      return true;
    };
    let m = null;
    try {
      // (the singular point of plane b's key nearest clipWin's centre, within R of its box: the polar mesh's centre)
      let c = null;
      const own = !src || svGlideEntire(g.b) ? [] : frame ? svPolesSrcNow(g.b, gq.u, src, frame) : yield* svPolesSrc(g.b, gq.u, src);
      for (const p of (src ? svSheetKeyAt(g.b, gq.u, src) : svSheetKey(g.b, src)).sing || []) if (p && CX.isFin(p) && p.re > w.x0 - R && p.re < w.x1 + R && p.im > w.y0 - R && p.im < w.y1 + R) { c = p; break; }
      // (the cells beside c are the whole plane's, a cell of its mesh across: they hold the view's points unless the
      // circle of that radius about c lands past the view)
      // (ring: the ring's size, which a parked map draws in place of the polar ring; fits: one of its sizes, or none,
      // does)
      let ring = null, fits = true;
      if (!(yield* all(side))) {
        ring = SV_RING_M[SV_RING_M.length - 1]; fits = false;
        for (const x of SV_RING_M) if (yield* all(about(C(cx, cy), x * R))) { ring = x; fits = true; break; }
      }
      // (read on plane src, c a pole of the step's homotopy, svPolesSrc's, always takes the polar ring: the view's points
      // beside it come from a few whole-plane cells about it however far the circle a cell across lands, t / (w - c)
      // spreading each over many pixels; a singular point of the key that is no pole, a critical point, does not)
      const pole = !!c && own.some((p) => CX.abs(CX.sub(p, c)) < 1e-6 * (1 + CX.abs(c)));
      const deep = c && (pole || !(yield* all(about(c, (w.x1 - w.x0) / 80))));
      if (!deep && fits) return ring;
      const o = c || C(cx, cy);
      // (outward: the least k with the circle of radius R 2^k about o past the view; inward from c: the least k with
      // that of R 2^-k, down to where float32 places the points relative to c; without c, the inscribed circle)
      // (each rounded out to a multiple of SV_POLAR_KQ, so a glide's twentieths share a few meshes)
      const kq = (k, K) => Math.min(K, Math.ceil(k / SV_POLAR_KQ) * SV_POLAR_KQ);
      const k2 = kq(yield* svLeastK((k) => all(about(o, R * Math.pow(2, k))), SV_POLAR_KOUT), SV_POLAR_KOUT);
      let k1 = null;
      if (c) {
        // (or where the circle's points land within a pixel of each other: the disc inside it is one point of the view,
        // as a power's about 0 is)
        const floor = Math.max(1e-36, 1e-6 * CX.abs(c));
        const inner = function* (k) {
          const fn = about(c, R * Math.pow(2, -k));
          let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, far = true;
          for (let i = 0; i < SV_RING_N; i++) {
            const p = fwd(fn(i));
            if (p && CX.isFin(p)) {
              x0 = Math.min(x0, p.re); x1 = Math.max(x1, p.re); y0 = Math.min(y0, p.im); y1 = Math.max(y1, p.im);
              if (Math.abs(p.re - v.cx) <= hw && Math.abs(p.im - v.cy) <= hh) far = false;
            }
            if (i % 8 === 7) yield;
          }
          return far || (x1 >= x0 && Math.max(x1 - x0, y1 - y0) * v.s < 1);
        };
        const K1 = Math.max(1, Math.floor(Math.log2(R / floor)));
        // (read on plane src, or where the deep test found the circle a whole-plane cell across about c lands in the view,
        // from the first ring circle no larger than that one in: a circle far larger can land past the view while the
        // disc inside it does not, a pole's on plane src or a logarithm's branch point beside clipWin's edge, so the test
        // does not hold from k = 0)
        const k0 = src || deep ? Math.min(K1, Math.max(0, Math.ceil(Math.log2(R / ((w.x1 - w.x0) / 80))))) : 0;
        k1 = kq(k0 + (yield* svLeastK((k) => inner(k0 + k), K1 - k0)), K1);
      }
      m = { polar: true, c: [o.re, o.im], k1, k2, ring };
    } catch (e) { m = SV_RING_M[0]; }
    return m;
  }
  // the least k in [0, K] whose test passes (a generator of the test's own), the tests taken to pass from some k on: by
  // doubling, then halving the last gap; K when none does
  function* svLeastK(test, K) {
    if (yield* test(0)) return 0;
    let no = 0, yes = 1;
    while (yes < K && !(yield* test(yes))) { no = yes; yes = Math.min(K, 2 * yes); }
    if (yes >= K && !(yield* test(K))) return K;
    while (yes - no > 1) { const mid = (no + yes) >> 1; if (yield* test(mid)) yes = mid; else no = mid; }
    return yes;
  }
  // (a full table drops the sizes no glide of the chain draws at the view the frames between planes draw in: other
  // chains', windows' and views'; whole when the chain's own fill it)
  function svRingSet(key, m) {
    if (svRingSizes.size >= SV_RING_SIZES_MAX) {
      const keep = new Set();
      for (const { j } of svGlidesNear()) for (const k of svGlideRingKeys(j)) keep.add(k.key);
      for (const k of svRingSizes.keys()) if (!keep.has(k)) svRingSizes.delete(k);
      if (svRingSizes.size >= SV_RING_SIZES_MAX) svRingSizes.clear();
    }
    svRingSizes.set(key, m);
  }
  // the steps view's frame at rest of map on plane b found none of the live carried mesh's programs, nor an earlier
  // version's, to draw: on a plane with no inverse paths, whose frame at rest the carried mesh is (not the inverse
  // pass), svCarryBare keeps map's key, when it was first found so, and cz, whether the frame's carry style draws the
  // Cauchy variants (its Cauchy data usable, as carryState's choice: GLR.cauchyUsable); made again when the map or cz
  // changes, so the wait (smCarryLinking, which asks about the current style's programs) starts afresh for them, its
  // frame asked for when it is due (smLinkDue: the frame that records it asked smFor before it found nothing to draw,
  // and a bare frame asks no other); svCarryBareDrop forgets it
  let svCarryBare = null;
  function svCarryBareAt(map, b, carry) {
    if (svInvPaths(b, null, 'flat', { r: null })) return;
    const k = mapKeyOf(map), cz = GLR.cauchyUsable(carry && carry.cauchy);
    if (svCarryBare && svCarryBare.k === k && svCarryBare.cz === cz) return;
    svCarryBare = { k, t: performance.now(), cz };
    if (!offRender) smLinkDue(svCarryBare.t);
  }
  function svCarryBareDrop() { svCarryBare = null; }
  function svRingFor(pane, map, src = 0, rest = false) {
    // (parked: a map at rest whose pre-mapped meshes refine the whole plane's mesh; with no inverse plan it has none,
    // smNeed, but the pane's own frame at rest (rest) while the carried mesh's programs link (smCarryLinking) has the
    // plain ring take the stand-in, as the polar ring has none; SV.restPre, a test hook's, parks it anyway)
    const parked = !map.mode && (SV.restPre > 0 || !!smKeyOf(map) || (rest && smCarryLinking(map)));
    const g = svBetween(), v = pane.view, q = Math.round(g.u * SV_RING_Q), sk = svRingKey(g, q, v, pane.w, pane.h, src), key = sk + '|' + (map.mode || 0) + '|' + parked;
    if (svRingMemo && svRingMemo.key === key) return svRingMemo.ring;
    let m = svRingSizes.get(sk);
    if (m === undefined) {
      const fr = { partial: false }, gen = svRingSize(g, q, { cx: v.cx, cy: v.cy, s: v.s }, pane.w, pane.h, src, fr);
      let r;
      do r = gen.next(); while (!r.done);
      m = r.value;
      // (a stand-in, its poles not yet found, is not kept: the frames after it, or the idle job, make the size)
      if (fr.partial) return svRingShape(m && m.polar && parked ? m.ring : m, parked);
      svRingSet(sk, m);
      const ps = globalThis.__svPathStats;
      if (ps) ps.ringFrame = (ps.ringFrame || 0) + 1;
    }
    // (a parked map draws the plain ring: its fix-ups and pre-mapped meshes refine the whole plane's mesh, not the polar
    // ring's; any other draws the polar ring, as the glides into it do)
    const ring = svRingShape(m && m.polar && parked ? m.ring : m, parked);
    svRingMemo = { key, ring, m };
    return ring;
  }
  // the outer ring of size m about clipWin, null for none (a shape of its own for each m: the rings of a glide's sizes
  // keep their meshes, not one rebuilt at each change); a polar size {polar: true, c, k1, k2}: the polar annulus about c from
  // R 2^-k1 (k1 null: clipWin's inscribed circle less SV_RING_IN cells, as the plain ring's) to R 2^k2, R clipWin's
  // half-diagonal (polar: true; sing: about a singular point, k1 not null; rg: its cells' anchor, svPolarGPU's, the
  // inscribed circle itself when k1 is null, so its cells past it are those of the ring from it); parked: a parked
  // map's plain ring, from the inscribed circle itself (parked: true, m its size)
  function svRingShape(m, parked = false) {
    const w = clipWin, cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, ax = (w.x1 - w.x0) / 2, ay = (w.y1 - w.y0) / 2, R = Math.hypot(ax, ay);
    const rIn = Math.max(0, Math.min(ax, ay) - (parked ? 0 : svRingIn() * svAllCell()));
    if (m && m.polar) {
      const r1 = m.k1 === null ? rIn : R * Math.pow(2, -m.k1);
      return Object.assign({}, SV_RING, { id: [SV_RING.id, 'polar', m.c[0], m.c[1], r1, m.k2, R].join('|'), polar: true, sing: m.k1 !== null, c: m.c.slice(), r1, r2: R * Math.pow(2, m.k2), rg: m.k1 === null ? Math.min(ax, ay) : r1 });
    }
    return m ? Object.assign({}, SV_RING, { id: SV_RING.id + '|' + m + (parked ? '|parked' : ''), c: [cx, cy], r1: rIn, r2: m * R }, parked ? { parked, m } : null) : null;
  }
  // the ring a frame of svCarryRegions draws in place of svRingFor's ring: a parked map's, from the inscribed circle,
  // where the whole plane's pre-mapped mesh draws the frame (smFor's, or its old mesh standing in); where its tessellated
  // mesh does (still false: the frame draws no pre-mapped mesh), the ring of the same size from SV_RING_IN cells inside
  // the circle, as a glide's, whose chords overlap that mesh's edge cells (#3378). That one is drawn tessellated (tess),
  // its pre-mapped mesh not asked for: the parked ring's is, in its place
  function svRingParked(ring, still, map, pane) {
    if (!ring || !ring.parked) return ring;
    const all = still ? smFor(SV_ALL, svCarryGPU(SV_ALL), 'SV', 'flat', map, pane, 0, true) : null;
    if (all && (all.e || all.old)) return ring;
    if (still) smFor(ring, svRingGPU(ring), 'SV', 'flat', map, pane, 0, true);
    return Object.assign(svRingShape(ring.m), { tess: true });
  }
  // the plane the frames of glide g (svBetween's) are read on, svCarrySrc's at the colour plane shown: the idle job makes
  // the ring sizes those frames draw (svRingKeys)
  const svGlideSrc = (g) => { const L = svCarryShapes(); return L && L.length && !g.all ? svCarrySrc({ mode: 1, hi: g.b }, svT(), L) : 0; };
  // The window of the key of the frames read on plane a (svSheetKeyAt with src), the window of their pole tracks too
  // (svPoleTracks: its memo is keyed by the window): the view's box when a frame of glide b keys first (svSrcKeyTake),
  // kept for the glide while the view's scale stays within WIN_RETAKE_ZOOM of it (a pan mid-glide would reorder its sheets
  // in one frame; a zoom past that changes the picture anyway), taken again after a frame at rest (the rest frame drops it)
  // or for another glide. svSrcWin reads it without keeping it (the idle job's ring sizes and pole searches, the hooks).
  // clipWin, plane z's key window, stays where a later plane was zoomed, so a key of it does not scale with the view: at x4
  // its distance term barely varies across the view, and the pole's term alone would order the sheets
  let svSrcKeyWin = null;
  function svSrcWin(b) {
    const vb = viewBox(S.srcView), R = Math.hypot(vb.x1 - vb.x0, vb.y1 - vb.y0) / 2, k = svSrcKeyWin;
    return k && k.b === b && Math.max(k.R / R, R / k.R) <= WIN_RETAKE_ZOOM ? k : { b, win: vb, R };
  }
  function svSrcKeyTake(b) { svSrcKeyWin = svSrcWin(b); }
  function svSrcKey(k, b) { const s = svSrcWin(b); return Object.assign({}, k, { win: s.win, R: s.R, rs: s.R * SV_KEY_RS }); }
