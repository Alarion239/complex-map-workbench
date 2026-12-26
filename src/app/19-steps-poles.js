  // ---------------- the glide's pole tracks (a part of the steps view: the sheet key mid-glide, svSheetKeyAt, reads them) ----------------
  // The poles are tracked once per glide (the plane and the chain up to it, the windows), in idle moments: SV_POLE_K
  // steps of t, found on a grid over the camera's window (a quarter wider each side, SV_POLE_GRID cells a side) and on a
  // coarser one over the key's window widened by three times its size on each side, at t = 0 and every SV_POLE_SEED
  // steps; each followed from step to step by Newton's method on 1/F (or, where it leaves through a cut, by svPeakAt
  // while the points beside it go past 4 R), within a hop bound predicted from its last move (svTrackStep), ended with a
  // fade where it cannot be (svTracksAt), and read between two steps by linear interpolation, so the key moves
  // continuously with t. The search is a generator that pauses every SV_POLE_CHUNK evaluations of the map, so a slice of
  // it stops at SV_POLE_BUDGET ms whatever step it is in
  const SV_POLE_K = 64, SV_POLE_SEED = 8, SV_POLE_GRID = 24, SV_POLE_MAX = 8, SV_POLE_TOP = 8;
  const SV_POLE_CHUNK = 16, SV_POLE_BUDGET = 2, SV_POLE_CALM = 8;
  const svPoleMemo = new Map(), svPoleLast = new Map();
  // a pause of a search: once SV_POLE_CHUNK evaluations (E.n, counted by the map P.Ft gives) ran since the last. The
  // searches may pause at the start of each Newton or peak climb and of each grid, after each of their iterations and
  // every 8 points of a grid, so at most SV_POLE_CHUNK - 1 plus a peak climb's first 9 evaluations run between two
  // pauses: a slice ends within a few evaluations of its time (a map such as zeta's takes tens of µs each)
  function* svPoleTick(E) {
    if (E.n - E.at >= SV_POLE_CHUNK) { E.at = E.n; yield; }
  }
  // a search run to its end at once, through all its pauses: its result
  function svDrain(gen) {
    let r;
    do r = gen.next(); while (!r.done);
    return r.value;
  }
  // Newton's method on h = 1/F from z: a pole of F (h(z) = 0, |F| past 1e8) or null (it left the box or did not settle), in at
  // most SV_POLE_ITERS steps: at a pole of order m it closes by 1 - 1/m a step (a glide's map has a pole of the step's
  // degree there: order 5 for z^5 - 2z + 1), so at order 5 a start a grid cell off needs 20 or more
  const SV_POLE_ITERS = 40;
  function* svPoleAt(F, z, box, E) {
    const h = (p) => { const w = F(p); return w && CX.isFin(w) && !CX.isZero(w) ? CX.inv(w) : null; };
    yield* svPoleTick(E);
    for (let i = 0; i < SV_POLE_ITERS; i++) {
      const e = 1e-6 * (1 + CX.abs(z)), h0 = h(z);
      if (!h0) return null;
      if (CX.abs(h0) < 1e-8) return z;
      const hp = h(CX.add(z, C(e, 0))), hm = h(CX.sub(z, C(e, 0)));
      if (!hp || !hm) return null;
      const d = CX.div(CX.sub(hp, hm), C(2 * e, 0));
      if (!CX.isFin(d) || CX.isZero(d)) return null;
      z = CX.sub(z, CX.div(h0, d));
      if (!CX.isFin(z) || z.re < box.x0 || z.re > box.x1 || z.im < box.y0 || z.im > box.y1) return null;
      yield* svPoleTick(E);
    }
    return null;
  }
  // A pole svPoleAt found, refined (#3186): its test |1/F| < 1e-8 holds out to (1e-8 |c|)^(1/m) from a pole of order m
  // (F about c / (z - p)^m), so it stops anywhere in that disc. From there Newton's method on u = h / h' (h = 1/F),
  // z <- z - h h' / (h'^2 - h h''), which converges quadratically at a root of h of any order (and at a pole of h, a
  // zero of F: the result is kept only where |h| < 1e-8 still holds), with h' and h'' central
  // differences along the real axis a step of 1e-3 |u| (about the way to the pole), until the step is under
  // 1e-12 (1 + |z|), grows (the rounding floor of a multiple root: the last z kept) or 4 steps are made. It has
  // converged where the step went under that bound, or its last step that shrank is at most 1 / SV_REFINE_CONVERGED of
  // its first (quadratic convergence: about the first step's square); a run that has not keeps z, with m 1 and rho 0
  // (where |F| only grows, past the search's 1e8 with no pole there, as cos(z^3) does away from the axes or Γ along the
  // positive axis, a step of the way's size and then a larger one, or steps that shrink slowly). The result
  // carries m, the order read at the last step whose step shrank (h'^2 / (h'^2 - h h''), kept where within 0.2 of an
  // integer from 1 to 12, else 1), and rho, the way within which another point is this pole: m |u| at the last point,
  // or the root's conditioning (eps |c|)^(1/m) where larger, eps the evaluation noise of h there (|h| at the stall, at
  // least 2.2e-16) and |c| = (m |u|)^m / |h| at the step m was read; |u| alone where the order read is no integer (a
  // point between poles of different orders, or noise in h''), and at most E.rhoMax: svPoleTracks' half the key window's
  // diagonal over SV_KEY_ONE, the span key's own merge distance, so no point merges further than the key resolves (an
  // order misread at a pole of another order, m 2 to 8 about the no-plan span's poles of order 5, gives a conditioning
  // from 0.15 past 1e20; with no E.rhoMax, 0). A refine that moves more than twice the stop disc (m |u| at z), or out
  // of the search's box (towards a pole at infinity, where |F| grows past 1e8 at the box's edge), keeps z, with m 1 and
  // rho 0: it never takes a track to another pole
  const SV_REFINE_CONVERGED = 16;
  function* svPoleRefine(F, z, box, E, steps = 4) {
    const h = (p) => { const w = F(p); return w && CX.isFin(w) && !CX.isZero(w) ? CX.inv(w) : null; };
    const z0 = z, keep = Object.assign(C(z.re, z.im), { m: 1, rho: 0 });
    let read = null, last = Infinity, u = null, lim = Infinity, hz = null, first = null, tol = false;
    for (let i = 0; i < steps; i++) {
      yield* svPoleTick(E);
      const h0 = h(z);
      if (!h0) return keep;
      const dl = Math.max(1e-3 * (u ? CX.abs(u) : 1e-3 * (1 + CX.abs(z))), 1e-9 * (1 + CX.abs(z)));
      const hp = h(CX.add(z, C(dl, 0))), hm = h(CX.sub(z, C(dl, 0)));
      if (!hp || !hm) return keep;
      const d1 = CX.div(CX.sub(hp, hm), C(2 * dl, 0)), d2 = CX.div(CX.add(CX.sub(hp, CX.mul(C(2, 0), h0)), hm), C(dl * dl, 0));
      const den = CX.sub(CX.mul(d1, d1), CX.mul(h0, d2));
      if (!CX.isFin(d1) || CX.isZero(d1) || !CX.isFin(den) || CX.isZero(den)) return keep;
      u = CX.div(h0, d1);
      hz = h0;
      const dz = CX.div(CX.mul(h0, d1), den), sz = CX.abs(dz), m = CX.abs(CX.div(CX.mul(d1, d1), den));
      if (i === 0) lim = 2 * Math.max(1, m) * CX.abs(u);
      if (!(sz < last)) break;
      if (first === null) first = sz;
      read = { m, u: CX.abs(u), h: CX.abs(h0) };
      last = sz;
      z = CX.sub(z, dz);
      if (!CX.isFin(z) || CX.abs(CX.sub(z, z0)) > lim || z.re < box.x0 || z.re > box.x1 || z.im < box.y0 || z.im > box.y1) return keep;
      if (sz <= 1e-12 * (1 + CX.abs(z))) { tol = true; break; }
    }
    if (!read || !(tol || last <= first / SV_REFINE_CONVERGED)) return keep;
    // (Newton on u also goes to F's zeros, h's poles: the point is a pole only where the search's test still holds)
    const hf = h(z);
    if (!hf || CX.abs(hf) >= 1e-8) return keep;
    const mr = Math.round(read.m), whole = mr >= 1 && mr <= 12 && Math.abs(read.m - mr) < 0.2, m = whole ? mr : 1;
    const c = (m * read.u) ** m / read.h, eps = Math.max(2.2e-16, hz ? CX.abs(hz) : 0), at = u ? CX.abs(u) : 0;
    return Object.assign(C(z.re, z.im), { m, rho: Math.min(E.rhoMax || 0, whole ? Math.max(m * at, (eps * c) ** (1 / m)) : at) });
  }
  // whether p and q are one pole: within 1e-6 (1 + |p|), or within either one's rho (svPoleRefine's)
  const svSamePole = (p, q) => CX.abs(CX.sub(p, q)) <= Math.max(1e-6 * (1 + CX.abs(p)), p.rho || 0, q.rho || 0);
  // whether a and b lie in one stop region of F, where svPoleAt's test |1/F| < 1e-8 holds: it holds at the points 1/4,
  // 1/2 and 3/4 of the way between them (F not finite there: a pole, inside). Two poles have |F| fall between them,
  // unless they are so close that the search could not tell them apart either
  function svOneStop(F, a, b) {
    for (let i = 1; i < 4; i++) {
      let w = null;
      try { w = F(CX.add(a, CX.mul(C(i / 4, 0), CX.sub(b, a)))); } catch (e) { return false; }
      if (w && !CX.isFin(w)) continue;
      if (!w || CX.isZero(w) || !(CX.abs(CX.inv(w)) < 1e-8)) return false;
    }
    return true;
  }
  // whether q is p's pole: svSamePole, within E.rhoMax (the span key's own merge distance), or in one stop region with it
  // within a quarter of 1 + |p| (svOneStop): the search stops anywhere in a pole's stop region, wide where its refine does
  // not converge (an order-5 pole's refined points differ by their conditioning, 1e-6 and more)
  const svPoleOne = (F, q, p, E) => {
    const d = CX.abs(CX.sub(q, p));
    return svSamePole(q, p) || d < E.rhoMax || (d < 0.25 * (1 + CX.abs(p)) && svOneStop(F, q, p));
  };
  // a pole found from z (svPoleAt, then svPoleRefine), or null. In a frame's slice (E.idle false) it is not refined
  // here: marked raw, and svPoleGen refines it in an idle slice. A frame's seed search (svPolesNear) does refine the
  // raw points it finds, in svPolesIn before its growth test (svPoleGrows), so the frames that make a seed step's
  // search pay for it: about 13 evaluations a point (3 a step, at most 4 steps, one more to check), 10 to 20 points
  // a search, about 0.3 ms on llvmpipe, in the slice's own budget (svPoleTick pauses it)
  function* svPoleFound(F, z, box, E) {
    const p = yield* svPoleAt(F, z, box, E);
    if (!p) return null;
    return E.idle ? yield* svPoleRefine(F, p, box, E) : Object.assign(C(p.re, p.im), { raw: true, box });
  }
  // what svPoleGen yields where only an idle slice may go on (svPoleRun ends a frame's slice there)
  const SV_IDLE_ONLY = {};
  // where a pole leaves through a cut (the map continues past it on another branch): from z, the nearest local maximum
  // of |F| (climbing over 8 points about it, its step shrinking), while |F| there is past big; null otherwise. A
  // pole's track continues through it while the points beside it still go far, so the key does not lose it a step of
  // t before it reaches the cut (or gain it a step after)
  function* svPeakAt(F, z, big, E) {
    const m = (p) => { try { const w = F(p); return w && CX.isFin(w) ? CX.abs(w) : Infinity; } catch (e) { return 0; } };
    yield* svPoleTick(E);
    let v = m(z), h = 0.05 * (1 + CX.abs(z));
    for (let i = 0; i < 40 && h > 1e-7 * (1 + CX.abs(z)); i++) {
      let best = null, bv = v;
      for (let a = 0; a < 8; a++) { const p = CX.add(z, C(h * Math.cos(a * Math.PI / 4), h * Math.sin(a * Math.PI / 4))), u = m(p); if (u > bv) { bv = u; best = p; } }
      if (best) { z = best; v = bv; } else h /= 2;
      yield* svPoleTick(E);
    }
    return v > big && v < Infinity ? z : null;
  }
  // a point where F is unbounded without being a pole (the logarithm at 0, a root at a pole of its Möbius step: Newton's
  // method on 1/F reflects about it or crawls): z itself when F is not finite there, else the nearest peak of |F| from z
  // when it is past big and within box; null otherwise (a map that only grows, exp's, has its peak climbed out of the box)
  function* svSingularAt(F, z, big, E, box) {
    let w = null;
    try { w = F(z); } catch (e) { w = null; }
    if (!w || !CX.isFin(w)) return z;
    const p = yield* svPeakAt(F, z, big, E);
    return p && p.re >= box.x0 && p.re <= box.x1 && p.im >= box.y0 && p.im <= box.y1 ? p : null;
  }
  const SV_SING_BIG = 10;
  // svSingNewton's limits: at most SV_SING_ITERS Newton steps, each reading u again at most SV_SING_REREAD times; a
  // point is kept only where |F| at SV_SING_R (1 + |z|) from it is past big at each of four points, and grows towards it
  // by more than SV_SING_GROW from ten times as far (|F| ~ r^-a grows by 10^a: a root's a is at least about 0.2 where |F|
  // at that distance is past SV_SING_BIG, and a bounded branch point, 20 + √z at 0, does not grow); the four points are
  // turned SV_SING_TURN from the axes, so that a cut along an axis does not take one
  const SV_SING_ITERS = 16, SV_SING_R = 1e-6, SV_SING_GROW = 10 ** 0.1, SV_SING_TURN = 0.3, SV_SING_REREAD = 4;
  // svPolesIn's start for svSingNewton, and where its off re-reads a grid point where F is not finite: this share of
  // a cell off the grid point, on neither line
  const SV_SING_OFF = [0.27, 0.31];
  // a point where F is unbounded without being a pole, from z, by Newton's method on u = h/h' (h = 1/F): u has a simple
  // zero where h has a zero of any order, a pole's (order 1) or a root's (|F| ~ |z - p|^-a, 0 < a < 1, where Newton's
  // method on h reflects about p or crawls). It is the point Newton's method settles on (u or its step under 1e-12 or
  // 1e-11 of 1 + |z|), within box, where |F| next to it is past big and grows towards it; null otherwise: a start that
  // does not settle (Newton on u reflects where u's zero is not simple, as exp(√z)'s u = -2√z sends z to -z), that
  // leaves the box, or that settles on no such point (a zero of h' alone)
  function* svSingNewton(F, z, box, big, E) {
    const h = (p) => { let w = null; try { w = F(p); } catch (e) { w = null; } return !w ? null : CX.isFin(w) ? (CX.isZero(w) ? null : CX.inv(w)) : C(0, 0); };
    const u = (p, e) => {
      const h0 = h(p), hp = h(CX.add(p, C(e, 0))), hm = h(CX.sub(p, C(e, 0)));
      if (!h0 || !hp || !hm) return null;
      const d = CX.div(CX.sub(hp, hm), C(2 * e, 0));
      return CX.isZero(h0) ? C(0, 0) : CX.isFin(d) && !CX.isZero(d) ? CX.div(h0, d) : null;
    };
    yield* svPoleTick(E);
    let gap = Infinity, settled = false;
    for (let i = 0; i < SV_SING_ITERS && !settled; i++) {
      // (the differences' step: a hundredth of the distance u gives, at most 1e-6 (1 + |z|) and at least 1e-14 (1 + |z|),
      // where float64 differences still resolve: steps that straddle the point, or the cut through it, would read the
      // difference across it. It is first the last step's distance; where u read with it says the point is nearer than
      // that (a Newton step lands much nearer the point, and so nearer its cut, than the step before was long), u is read
      // again with steps of a hundredth of its own distance, up to SV_SING_REREAD times, until they are)
      const s = CX.abs(z), lo = 1e-14 * (1 + s);
      let e = Math.max(lo, Math.min(1e-6 * (1 + s), gap / 100)), u0 = u(z, e);
      for (let k = 0; k < SV_SING_REREAD && u0 && CX.abs(u0) / 100 < e && e > lo; k++) { e = Math.max(lo, CX.abs(u0) / 100); u0 = u(z, e); }
      if (!u0) return null;
      if (CX.abs(u0) < 1e-12 * (1 + s)) { settled = true; break; }
      // (a step more than twice the last: Newton's method moving away from the zero, not towards it)
      if (CX.abs(u0) > 2 * gap) return null;
      gap = CX.abs(u0);
      const up = u(CX.add(z, C(e, 0)), e), um = u(CX.sub(z, C(e, 0)), e);
      if (!up || !um) return null;
      const d = CX.div(CX.sub(up, um), C(2 * e, 0));
      if (!CX.isFin(d) || CX.isZero(d)) return null;
      const step = CX.div(u0, d);
      z = CX.sub(z, step);
      if (!CX.isFin(z) || z.re < box.x0 || z.re > box.x1 || z.im < box.y0 || z.im > box.y1) return null;
      yield* svPoleTick(E);
      if (CX.abs(step) < 1e-11 * (1 + s)) settled = true;
    }
    return settled && svSingGrows(F, z, big) ? z : null;
  }
  // whether |F| grows towards z as it does towards a singular point: at r = SV_SING_R (1 + |z|) from z, in four
  // directions turned SV_SING_TURN from the axes, |F| is past big and grows from 10 r either by more than the factor
  // SV_SING_GROW (a pole's or a root's power of the distance) or by more than SV_SING_LOG (a logarithm's ln 10 a decade,
  // a factor of 1.2 at r). A read that is not finite at r counts only where the read at 10 r is finite (a pole on its
  // line); where both are not, F overflows there, and that is no singular point. A finite peak of |F| (svPeakAt's) that
  // fails it lies on a cut: |F| has no local maximum where F is analytic
  const SV_SING_LOG = Math.LN10 / 2;
  // |F(z)|: Infinity where F has no finite value there, NaN where it throws (svCutIn's walk, svTrackLog's reads)
  const svAbsAt = (F, z) => {
    try { const w = F(z); return w && CX.isFin(w) ? CX.abs(w) : Infinity; } catch (e) { return NaN; }
  };
  function svSingGrows(F, z, big) {
    const m = (p) => { let w = null; try { w = F(p); } catch (e) { w = null; } return !w ? null : CX.isFin(w) ? CX.abs(w) : Infinity; };
    const r = SV_SING_R * (1 + CX.abs(z));
    for (let a = 0; a < 4; a++) {
      const c = Math.cos(a * Math.PI / 2 + SV_SING_TURN), sn = Math.sin(a * Math.PI / 2 + SV_SING_TURN);
      const near = m(CX.add(z, C(r * c, r * sn))), far = m(CX.add(z, C(10 * r * c, 10 * r * sn)));
      if (near == null || far == null || !(near > big) || !(far < Infinity)) return false;
      if (near < Infinity && !(near > SV_SING_GROW * far || near - far > SV_SING_LOG)) return false;
    }
    return true;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (svSingGrows for a test's map F: z -> C or null, at z, past big)
  /** @type {any} */ (globalThis).__cmwSvGrows = (F, z, big) => svSingGrows(F, z, big);
  // TEST-HOOK
  // the poles of F in box: the local maxima of |F| on an n x n grid over it, each refined (kept while within lim); with
  // sing, a start Newton's method does not settle on is refined to its singular point: where |F| there is past
  // SV_SING_BIG, by its nearest peak of |F|; else (and where that finds none) by svSingNewton, which finds a root's
  // point (√ of a Möbius step at its pole) from a grid whose |F| next to it is small. With off, a grid point where F is not
  // finite (a pole or a removable singularity on the point, as 0 under a Joukowski step, whose 1 / z a Möbius step after it
  // takes to a finite value) is read again SV_SING_OFF of a cell off it, and a start there begins at that point: the
  // infinite |F| of the point would otherwise stop each of its eight neighbours from being a maximum, and start no search
  // With lap, two points are one pole by svPoleOne (svSamePole, within E.rhoMax, or in one stop region): the refined
  // points of one pole from different starts differ by their conditioning, which svSamePole alone does not cover
  function* svPolesIn(F, box, n, lim, E, sing = false, lap = false, off = false) {
    const dx = (box.x1 - box.x0) / n, dy = (box.y1 - box.y0) / n, M = [], moved = new Map();
    const read = (z) => {
      try {
        const w = F(z);
        return w && CX.isFin(w) ? CX.abs(w) : Infinity;
      } catch (e) {
        return Infinity;
      }
    };
    yield* svPoleTick(E);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const z = C(box.x0 + i * dx, box.y0 + j * dy);
        let m = read(z);
        if (off && m === Infinity) {
          const o = C(z.re + SV_SING_OFF[0] * dx, z.im + SV_SING_OFF[1] * dy), mo = read(o);
          if (mo < Infinity) { m = mo; moved.set(j * (n + 1) + i, o); }
        }
        M.push(m);
        if (i % 8 === 7) yield* svPoleTick(E);
      }
      yield* svPoleTick(E);
    }
    // (the starts: the grid's local maxima of |F|, and its SV_POLE_TOP points of the largest |F| / (1 + |z - c|), c the
    // box's centre: a map that grows like z far out hides a pole's maximum from a coarse grid, not its ratio)
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, at = (i, j) => moved.get(j * (n + 1) + i) || C(box.x0 + i * dx, box.y0 + j * dy);
    const starts = [], ratio = [];
    for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) {
      const m = M[j * (n + 1) + i];
      ratio.push([m / (1 + Math.hypot(box.x0 + i * dx - cx, box.y0 + j * dy - cy)), i, j]);
      let top = true;
      for (let b = -1; b <= 1 && top; b++) for (let a = -1; a <= 1; a++) if ((a || b) && M[(j + b) * (n + 1) + i + a] > m) { top = false; break; }
      if (top) starts.push([i, j]);
    }
    ratio.sort((u, v) => v[0] - u[0]);
    for (const [, i, j] of ratio.slice(0, SV_POLE_TOP)) if (!starts.some(([a, b]) => a === i && b === j)) starts.push([i, j]);
    // (lap: and the SV_POLE_TOP points where log |F| is most below its four neighbours' mean, its discrete Laplacian: log |F|
    // is harmonic away from F's zeros and poles, so a pole stands out there even where |F| grows faster beside it, as
    // zeta's does towards Re z -> -infinity, which no maximum of |F| or of its ratio shows)
    if (lap) {
      const L = (i, j) => Math.log(M[j * (n + 1) + i]), dips = [];
      for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) {
        const d = L(i - 1, j) + L(i + 1, j) + L(i, j - 1) + L(i, j + 1) - 4 * L(i, j);
        if (Number.isFinite(d)) dips.push([d, i, j]);
      }
      dips.sort((u, v) => u[0] - v[0]);
      for (const [d, i, j] of dips.slice(0, SV_POLE_TOP)) if (d < 0 && !starts.some(([a, b]) => a === i && b === j)) starts.push([i, j]);
    }
    const out = [];
    for (const [i, j] of starts) {
      let p = yield* svPoleFound(F, at(i, j), lim, E);
      if (!p && sing && !(M[j * (n + 1) + i] < SV_SING_BIG)) p = yield* svSingularAt(F, at(i, j), SV_SING_BIG, E, lim);
      // (svSingNewton starts SV_SING_OFF of a cell off the grid's point: a root's cut through a Möbius step's pole runs
      // along a grid line where the pole is on an axis (the dipole's), and a start on it reads differences across it)
      if (!p && sing) p = yield* svSingNewton(F, C(box.x0 + (i + SV_SING_OFF[0]) * dx, box.y0 + (j + SV_SING_OFF[1]) * dy), lim, SV_SING_BIG, E);
      // (a point a frame's slice found is raw: refined here before the test, which reads |F| 1e-4 off the point and sees no
      // growth where the point is 0.01 off a pole of order 5, as the search's stop allows, svPoleAt)
      if (p && lap) {
        if (p.raw) p = yield* svPoleRefine(F, p, box, E);
        if (!(yield* svPoleGrows(F, p, E))) continue;
      }
      if (p && !out.some((q) => (lap ? svPoleOne(F, q, p, E) : svSamePole(p, q)))) out.push(p);
    }
    return out;
  }
  // The poles of F in box that a Newton start at each interior point of an n x n grid over it finds (svPoleFound, kept within lim),
  // nearest the box's centre first, for a pole the starts of svPolesIn miss: its starts are the grid's maxima, dips and its largest
  // SV_POLE_TOP ratios, which a grid coarser than the poles' spacing (period 2 pi, a cell 4.2) leaves without one beside half of
  // them. A find counts only within SV_POLE_HOP cells of its start (Newton's method on 1 / F is not local: from a start between the
  // poles of a map with many it hops to another's), and not if it is one of known's or out's (svPoleOne: Newton's method ends
  // anywhere in the stop region of a multiple pole, so its finds from different starts differ). Its finds go to out as they come,
  // and the search stops when known and out are SV_POLE_ALL poles (a map with hundreds, a series' natural boundary, costs about
  // 100 ms otherwise, for a carry that draws a patch about the SV_LAND_KEPT of them nearest the box's centre, svLandNearest)
  const SV_POLE_HOP = 1.5, SV_POLE_ALL = 16;
  function* svPolesAll(F, box, n, lim, E, known, out, from = 0) {
    const dx = (box.x1 - box.x0) / n, dy = (box.y1 - box.y0) / n, cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2, starts = [];
    for (let j = 1; j < n; j++) for (let i = 1; i < n; i++) starts.push([Math.hypot(box.x0 + i * dx - cx, box.y0 + j * dy - cy), C(box.x0 + i * dx, box.y0 + j * dy)]);
    starts.sort((u, v) => u[0] - v[0]);
    for (let k = 0; k < starts.length && known.length + out.length < SV_POLE_ALL; k++) {
      const at = (from + k) % starts.length, z = starts[at][1];
      E.next = at;
      E.starts = (E.starts || 0) + 1;
      const p = yield* svPoleFound(F, z, lim, E);
      E.next = (at + 1) % starts.length;
      if (!p || CX.abs(CX.sub(p, z)) > SV_POLE_HOP * Math.max(dx, dy)) continue;
      if (!known.some((q) => svPoleOne(F, q, p, E)) && !out.some((q) => svPoleOne(F, q, p, E))) out.push(p);
    }
  }
  // The poles of a carry's map F from plane s, for svLandPatches: those svPolesIn finds in plane s's carried box src, on a grid of
  // LAND_POLE_GRID cells a side, and those svPolesAll finds over svLandPoleBox. The extra search of a frame stops after ms (the time
  // is read once per SV_POLE_CHUNK of map evaluations, so it overshoots by up to one chunk) or after most starts, but it always
  // finishes its first start, so each call advances by at least one. E.whole says whether it ran whole or is cut short; a cut
  // search is paused in E.rest (with its finds, E.more), and E.took is the ms the call took after the svPolesIn search. In a glide's
  // frames, and in the first frame after one, the last frame's poles prev, those it had a patch about, are followed by Newton's
  // method first (not time-checked), so that the frame that ends a glide keeps the patches it had (svLandNearest). In motion the
  // extra search starts at the start from where the last frame's stopped (E.next, for the next call's from): its starts are taken nearest the box's
  // centre first, so what a few frames' cut-short searches cover together is every start, and a pole the box's far edge has is not
  // left to the last.
  // The patch about a pole reaches LAND_PATCH_R1 cells of the box's N x N grid, so a pole just outside src still draws over it.
  // SV_POLE_ALL is more than the 4 poles svLandPatches keeps, the nearest to the box's centre, so those are chosen from the poles
  // found over the whole grown box
  const LAND_PATCH_R1 = 8, LAND_POLE_GRID = 16, SV_LAND_POLE_MS = 2;
  function svLandPoleBox(src, N) {
    const g = (LAND_PATCH_R1 * Math.max(src.x1 - src.x0, src.y1 - src.y0)) / (N - 1);
    return { x0: src.x0 - g, x1: src.x1 + g, y0: src.y0 - g, y1: src.y1 + g };
  }
  function* svLandPoles(F, src, N, E, ms = Infinity, most = Infinity, prev = [], from = 0) {
    const out = yield* svPolesIn(F, src, LAND_POLE_GRID, src, E, true), box = svLandPoleBox(src, N), more = [], t0 = performance.now();
    for (const p of prev) {
      const q = yield* svPoleAt(F, p, box, E);
      if (!q) continue;
      let o = out.find((r) => svPoleOne(F, r, q, E));
      if (!o) out.push(o = q);
      o.last = true;
    }
    // (E counts the map's evaluations, which pause a search every SV_POLE_CHUNK of them: the time is read at a pause, once the first
    // start of the call is done, so that each call goes on from where the last one's stopped by at least one start)
    const counted = (z) => { E.n++; return F(z); };
    const step = svPolesAll(counted, box, LAND_POLE_GRID, box, E, out, more, from);
    for (let r = step.next(); !r.done; r = step.next()) {
      if (E.starts > 1 && (performance.now() - t0 > ms || E.starts >= most)) {
        E.whole = false;
        E.rest = step;
        E.more = more;
        break;
      }
    }
    E.took = performance.now() - t0;
    return out.concat(more);
  }
  // The search a frame cut short is the memo's job: the paused svPolesAll (E.rest), with the poles found so far (pool) and how many
  // of the search's finds those hold (seen). It goes on in idle slices (svLandSliceAhead, one of the idle job's, svPolesAhead) at
  // rest; while a glide moves they wait (each frame's key replaces the job), and the one the glide ends on goes on. A slice's finds
  // join the pool, the nearest SV_LAND_KEPT to the box's centre c are the ones svLandPatches draws a patch about, and a frame is
  // asked for. The memo's whole turns true when the job ends. A new key replaces the job (svLandKeep), so a search for another
  // map never ends into the frame of a newer one; a frame at the same key (a hit) leaves it, and the memo's searches count says how
  // many searches were made
  const SV_LAND_KEPT = 4;
  // the poles that svLandPatches draws a patch about: the SV_LAND_KEPT nearest, and past them (torn(p): the carried mesh tears at p,
  // svLandTorn) the torn ones nearest first, cap in all, one patch for each pole: a find in another's stop region (svPoleOne) is its
  // copy, which Newton's method leaves anywhere in the region of a multiple pole, and does not take a patch from a pole of its own.
  // Nearest the point c first; but in a glide, and in the frame that ends one, a pole the last frame had a patch about (the following
  // of it, marked last) keeps its slot while it lies in box, the carried box grown by a patch's reach, where its patch is drawn: the new
  // finds take the free slots, so a search that has not reached every pole yet, or the arrival, does not move a patch off the sheet it
  // covers when it reaches an inner pole (those marked last keep theirs up to cap, the torn ones among them, nearest first, so that
  // where they are every pole the order is a new key's). At rest a new memo or a new key has none marked, and selection is nearest first
  function svLandNearest(F, poles, c, E, box, torn, cap = SV_LAND_KEPT) {
    const near = [], take = (p, n = SV_LAND_KEPT) => { if (near.length < n && !near.some((q) => svPoleOne(F, q, p, E))) near.push(p); };
    const sorted = poles.slice().sort((a, b) => svLandCloser(a, b, c));
    for (const p of sorted) if (box && p.last && p.re >= box.x0 && p.re <= box.x1 && p.im >= box.y0 && p.im <= box.y1) take(p, cap);
    for (const p of sorted) take(p);
    if (torn) for (const p of sorted) if (near.length < cap && !near.includes(p) && torn(p)) take(p, cap);
    return near;
  }
  // The poles svLandPatches draws a patch about, of the search's finds pool: svLandNearest's, the torn ones (svLandTorn over the box's grid
  // src of N points a side, tear limit lim) past the nearest SV_LAND_KEPT, with nBranch branch points GLR.CARRY_POLES patches at most
  function svLandPick(F, pool, c, E, box, src, N, lim, nBranch) {
    let torn = (p) => svLandTorn(F, p, src, N, lim);
    // TEST-HOOK (dropped from the published page by build.py)
    // (a test's reference frame, __cmwLandCells' all: true, a patch about every pole found, up to the cap; 'none', the nearest SV_LAND_KEPT alone)
    if (window.__cmwLandAll) torn = () => window.__cmwLandAll !== 'none';
    // TEST-HOOK
    return svLandNearest(F, pool, c, E, box, torn, Math.max(SV_LAND_KEPT, GLR.CARRY_POLES - nBranch));
  }
  // Whether the carried mesh tears at pole p: an edge of the box's grid (src, N points a side) within the cells about p is left
  // out of the draw as LAND_CARRY_NRM and the draw leave it out: its step |F(b) - F(a)| on the plane is over lim (the carry's
  // tear limit, stretched by a pole or a fold), or over GLR.CARRY_JUMP_J times the larger of its neighbours' along the same line
  // (a jump, jumpOf; a neighbour off the grid or not finite has none). The draw's floor of CARRY_JUMP_PX css px for a jump is not
  // applied: a step that small is no visible tear. A pole outside src is not in the grid, and its far patch draws it
  function svLandTorn(F, p, src, N, lim) {
    const dx = (src.x1 - src.x0) / (N - 1), dy = (src.y1 - src.y0) / (N - 1), J = GLR.CARRY_JUMP_J;
    if (!(p.re >= src.x0 && p.re <= src.x1 && p.im >= src.y0 && p.im <= src.y1)) return false;
    const i0 = Math.min(N - 2, Math.floor((p.re - src.x0) / dx)), j0 = Math.min(N - 2, Math.floor((p.im - src.y0) / dy)), memo = new Map();
    const at = (i, j) => {
      if (i < 0 || j < 0 || i >= N || j >= N) return null;
      const k = j * N + i;
      if (!memo.has(k)) { let w = null; try { w = F(C(src.x0 + i * dx, src.y0 + j * dy)); } catch (e) { w = null; } memo.set(k, w && CX.isFin(w) ? w : null); }
      return memo.get(k);
    };
    const step = (i, j, ex, ey) => { const a = at(i, j), b = at(i + ex, j + ey); return a && b ? CX.abs(CX.sub(b, a)) : -1; };
    for (let j = j0 - 1; j <= j0 + 2; j++) for (let i = i0 - 1; i <= i0 + 2; i++) for (const [ex, ey] of [[1, 0], [0, 1], [1, 1]]) {
      const s = step(i, j, ex, ey), m = Math.max(step(i - ex, j - ey, ex, ey), step(i + ex, j + ey, ex, ey));
      if (s > lim || (s >= 0 && m >= 0 && s > J * m)) return true;
    }
    return false;
  }
  // whether pole a is nearer the point c than b, as a number for sort: by distance, two distances 1e-9 (1 + d) apart or less being
  // equal (the finds are Newton iterates: poles at one distance from c differ in the last bits), then by the angle about c in
  // [0, 2 pi), then by im, then by re, so that the poles taken for a fresh key do not depend on the order they were found in
  function svLandCloser(a, b, c) {
    const da = Math.hypot(a.re - c[0], a.im - c[1]), db = Math.hypot(b.re - c[0], b.im - c[1]);
    if (Math.abs(da - db) > 1e-9 * (1 + Math.max(da, db))) return da - db;
    const angle = (p) => { const t = Math.atan2(p.im - c[1], p.re - c[0]); return t < 0 ? t + 2 * Math.PI : t; };
    return angle(a) - angle(b) || a.im - b.im || a.re - b.re;
  }
  // The frame on the page that ends a glide (the arrival: the memo's glide, now at rest) keeps the glide's patches, and its job is the search a new
  // key at rest makes (svLandFresh) in place of the rest of its own: once it ends, the poles are chosen from its finds as a new key's
  // are (svLandRepick), so the picture at rest is the one a reload or a shared link draws, whatever path the glide took (#3899)
  function svLandKeep(F, key, E, poles, c, near, seams, box, pick, src, N) {
    const M = svLandPoleMemo, arrive = M.glide && !svGliding() && svLandRepickOn && !offRender && !SV.offscreen;
    svLandFadeDrawn(key);
    if (E.took === undefined) return Object.assign(M, { key, poles: near, seams, glide: svGliding() });
    const job = arrive ? { fresh: svLandFresh(F, src, N), F, E: { n: 0, at: 0 }, pick } : E.rest ? { step: E.rest, more: E.more, seen: E.more.length, c, F, E, box, pick } : null;
    Object.assign(M, { key, whole: E.whole !== false && !arrive, turn: E.next || 0, poles: near, seams, job, pool: poles.slice() });
    Object.assign(M, { took: E.took, first: E.starts || 0, searches: M.searches + 1, glide: svGliding() });
    if (job) svPolesWatch();
  }
  // svLandPoles' search as a new key at rest makes it (no poles followed, from the first start, uncapped), in idle slices: the poles
  // of F found in the carried box src of N points a side and within a patch's reach of it
  function* svLandFresh(F, src, N) {
    const E = { n: 0, at: 0 }, counted = (z) => { E.n++; return F(z); }, box = svLandPoleBox(src, N), more = [];
    const out = yield* svPolesIn(counted, src, LAND_POLE_GRID, src, E, true);
    yield* svPolesAll(counted, box, LAND_POLE_GRID, box, E, out, more, 0);
    return out.concat(more);
  }
  // The arrival's search at rest (svLandKeep's job, J.fresh) once it has ended waits, in the idle job, until the steps view is calm
  // (svLandCalm: ready, svReady, with no redraw due, no program linking and no inverse warm-up job left) or SV_LAND_REPICK_WAIT_MS have
  // passed, so that its fade is not drawn among the warm-up's frames after an arrival, whose links take seconds on a software renderer
  const SV_LAND_REPICK_WAIT_MS = 10000;
  const svLandCalm = () => !svRedrawDue && !GLR.pendingLinks && !svInvJobs.length && !svInvFlushing && svReady(null, true).ready;
  // the end of the arrival's search at rest (svLandKeep), its finds pool: the poles chosen from them, as a new key's are. Where they
  // are the poles the patches are about, in their order (the order the patches are drawn in), or a Play waits or runs (it moves the
  // patches on), nothing is drawn again; else the patches move to them, and the frame that draws them fades in
  // over the one before (svLandFadeKeep)
  function svLandRepick(M, J, pool) {
    const near = J.pick(pool), same = near.length === M.poles.length && near.every((p, i) => svPoleOne(J.F, M.poles[i], p, J.E));
    M.pool = pool;
    svLandFadeRec.picks++;
    if (same || SV.gate || SV.play) return;
    M.poles = near;
    svLandFadeKeep(M.key);
    requestRender('L');
  }
  const svLandSliceLeft = () => !!svLandPoleMemo.job && !svGliding();
  function svLandSliceAhead(ms) {
    const M = svLandPoleMemo, J = M.job;
    if (!J || svGliding()) return false;
    const t0 = performance.now();
    if (J.fresh) {
      if (J.pool) {
        if (!(t0 - J.ended > SV_LAND_REPICK_WAIT_MS || svLandCalm())) return false;
        M.job = null; M.whole = true;
        svLandRepick(M, J, J.pool);
        return true;
      }
      let r = { done: false, value: null };
      try {
        do r = J.fresh.next(); while (!r.done && performance.now() - t0 < ms);
      } catch (e) { r = { done: true, value: null }; }
      if (r.done && r.value) Object.assign(J, { pool: r.value, ended: performance.now() });
      else if (r.done) { M.job = null; M.whole = true; }
      return true;
    }
    try {
      let r;
      do r = J.step.next(); while (!r.done && performance.now() - t0 < ms);
      if (r.done) { M.job = null; M.whole = true; }
    } catch (e) { M.job = null; M.whole = true; }
    if (J.more.length > J.seen) {
      M.pool.push(...J.more.slice(J.seen));
      J.seen = J.more.length;
      M.poles = J.pick(M.pool);
      requestRender('L');
    }
    return true;
  }
  // how many of the four directions along the axes |F| grows towards p from as a pole's does: at least 3 times from 10 d to
  // d off it (a simple pole's 10 times)
  function* svPoleGrowDirs(F, p, E, d) {
    yield* svPoleTick(E);
    const at = (r, u) => { try { const w = F(CX.add(p, CX.mul(C(r, 0), u))); return w && CX.isFin(w) ? CX.abs(w) : Infinity; } catch (e) { return NaN; } };
    return [C(1, 0), C(-1, 0), C(0, 1), C(0, -1)].filter((u) => { const a = at(d, u), b = at(10 * d, u); return a === Infinity || a > 3 * b; }).length;
  }
  // the steps d of svPoleGrows' reads, as shares of 1 + |p|, the widest first: a pole's |F| falls away only within the
  // distance to the next feature of the map (a zero beside it, as in (z - delta) / z, or the next pole: tan(z^3) at |z| 10
  // has them 0.01 apart, and the widest step, 1.1e-3 there, puts the read at 10 d on the next one)
  const SV_GROW_D = [1e-4, 1e-5, 1e-6, 1e-7];
  // whether |F| grows towards p as a pole's does, from at least three of the four directions at one of the steps
  // SV_GROW_D. A pole's |F| falls away on every side, but a step of d may cross a branch cut beside it (the pole of
  // 1 / (sqrt z - w0) 2e-5 off the negative axis), onto a branch with no pole there, so one direction may fail. Where |F| is
  // huge and smooth (zeta's towards Re z -> -infinity, cos(z^3) past |F| = 1e8 away from the axes), log |F| is near
  // linear at every step, so |F| grows towards p from one side of each axis at most, and 2 directions pass at most:
  // 1 / F is under Newton's tolerance there with no pole
  function* svPoleGrows(F, p, E) {
    for (const k of SV_GROW_D) if ((yield* svPoleGrowDirs(F, p, E, k * (1 + CX.abs(p)))) >= 3) return true;
    return false;
  }
  // a seed step's search for P's map F: svPolesIn over the camera's window and the coarse box, the SV_POLE_MAX nearest
  // the key's window's centre. Its grids start searches at the dips of log |F| too, and read a point where F is not
  // finite again beside it: a pole next to a stronger one (a glide's pole of the step's degree, 1 / z^5 about infinity
  // for z^5 - 2z + 1) is no maximum of |F|, and one next to a point where F fails (0 under a Joukowski step) is the
  // maximum of no start. A cell of the base grid is at most about rs across (its 24 cells over the camera's window,
  // rs the key's radius, R / 8: a share of the key window's half diagonal, both follow the view's scale; E.rhoMax, the
  // merge distance, is rs / 32) and the key tells two points apart at rs / 4, so two poles in one cell share one maximum
  // and one start, and the key would have told them apart: the grid is read again over the window shrunk to
  // 1 / SV_POLE_INNER about the key window's centre, a cell of rs / SV_POLE_INNER. That inner window is where nearby
  // pairs get the finer cells; a pair outside it keeps the base resolution
  const SV_POLE_INNER = 4;
  function* svPolesNear(F, P) {
    const fine = yield* svPolesIn(F, P.win, SV_POLE_GRID, P.box, P.E, false, true, true), coarse = yield* svPolesIn(F, P.box, SV_POLE_GRID / 2, P.box, P.E, false, true, true);
    const sh = (a0, a1, c) => [c + (a0 - c) / SV_POLE_INNER, c + (a1 - c) / SV_POLE_INNER];
    const [ix0, ix1] = sh(P.win.x0, P.win.x1, P.cz.re), [iy0, iy1] = sh(P.win.y0, P.win.y1, P.cz.im);
    const inner = yield* svPolesIn(F, { x0: ix0, x1: ix1, y0: iy0, y1: iy1 }, SV_POLE_GRID, P.box, P.E, false, true, true);
    // (read on the plane before the step (P.src = b - 1): and Newton's method from beside each pole the step declares (its
    // map's own, on that plane), so a pole next to a zero is found whatever the grid: a straight line's poles are its
    // map's at every t > 0, a zoom path's start there and move. Wherever it is, not only in the grids' box: the frame
    // reads the whole plane's stretched cells out to infinity, so a pole's term in the key never comes in with a jump as
    // the box moves past it)
    // (a zoom path's pole moves with t: it is followed from where a seed step found it last, P.ownAt, then from the declared
    // place; each start's Newton stays within a tenth of 1 + |start| of it)
    const own = [], bk = P.src && P.src >= P.b - 1 ? built[P.b - 1] : null, at = P.ownAt || (P.ownAt = new Map());
    for (const q of (bk && bk.poles) || []) {
      if (!q || !CX.isFin(q)) continue;
      const k = q.re + ',' + q.im;
      let p = null;
      for (const z of at.has(k) ? [at.get(k), q] : [q]) {
        const e = 1e-3 * (1 + CX.abs(z)), B = { x0: z.re - 100 * e, x1: z.re + 100 * e, y0: z.im - 100 * e, y1: z.im + 100 * e };
        if ((p = yield* svPoleFound(F, CX.add(z, C(e, e)), B, P.E))) break;
      }
      if (!p) continue;
      // (where it is the declared pole, that pole itself: Newton's few ulps from it change with t, and with them the
      // polar ring's id, so each seed step would build its own polar mesh)
      p = CX.abs(CX.sub(p, q)) < 1e-6 * (1 + CX.abs(q)) ? q : p;
      at.set(k, p);
      own.push(p);
    }
    return own.concat(fine, coarse, inner).filter((p, i, a) => a.findIndex((q) => svPoleOne(F, q, p, P.E)) === i)
      .sort((p, q) => CX.abs(CX.sub(p, P.cz)) - CX.abs(CX.sub(q, P.cz))).slice(0, SV_POLE_MAX);
  }
  // P, noted as read by the running svSheetKeyRun (svKeyDeps)
  const svKeyDep = (P) => { if (svKeyDeps) svKeyDeps.add(P); return P; };
  // the tracks of the glide's poles to plane b for the window w: {tr: [[z or null] x (SV_POLE_K + 1)], k: the next
  // step of t to make}, made by svPoleGen. Keyed by the chain up to plane b (the glide's map is h_{b,t} after the steps
  // before b): an edit after plane b keeps them. span ({a, stepT}, an All-at-once glide's, from plane z only): the tracks
  // of the span's map at u (cpuMap of map mode 3, each step at its own time), keyed by the span too
  function svPoleTracks(b, w, src = 0, span = null) {
    // (the fine grid over the camera's window, what the view shows, a quarter wider each side: clipWin, kept while the
    // view stays inside it, can be many times larger after a zoom out and back, and its grid's cells too coarse to have
    // a point by a pole that has just come out of a cut)
    const v = S.srcView, hw = 0.75 * paneL.w / v.s, hh = 0.75 * paneL.h / v.s, cam = { x0: v.cx - hw, x1: v.cx + hw, y0: v.cy - hh, y1: v.cy + hh };
    const key = [src, b, chainSig[b], w.x0, w.x1, w.y0, w.y1, cam.x0, cam.x1, cam.y0, cam.y1, span ? `${span.a}:${svStepTKey(span.stepT)}` : ''].join('|');
    if (svPoleMemo.has(key)) return svKeyDep(svPoleMemo.get(key));
    const ex = (f) => ({ x0: w.x0 - f * (w.x1 - w.x0), x1: w.x1 + f * (w.x1 - w.x0), y0: w.y0 - f * (w.y1 - w.y0), y1: w.y1 + f * (w.y1 - w.y0) });
    const Fp = !src ? stageF(b - 1) : src >= b - 1 ? (z) => z : rangeF(src, b - 1), E = { n: 0, at: 0, ver: 0, rhoMax: Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 2 / SV_KEY_ONE };
    // (hop: svTrackStep's least hop bound, a quarter of the key's rs, the distance at which the key tells two points
    // apart)
    const P = { key, b, src, span, sig: chainSig[b], tr: [], k: 0, rev: 0, gen: null, found: null, seek: null, E, box: ex(3), win: cam, big: 4 * Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 2, cz: C((w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2),
      hop: Math.hypot(w.x1 - w.x0, w.y1 - w.y0) / 2 * SV_KEY_RS / 4,
      Ft: span ? (t) => { const F = cpuMap({ mode: 3, a: span.a, b, t, stepT: span.stepT }); return (z) => { E.n++; return F(z); }; }
        : (t) => { const H = homF(b, t); return (z) => { E.n++; return H(Fp(z)); }; } };
    if (svPoleMemo.size >= 16) svPoleMemo.clear();
    svPoleMemo.set(key, P);
    return svKeyDep(P);
  }
  // A track's point at step k, followed from its point at step k - dir (dir 1 along t, -1 back): by Newton's method on
  // 1/F (svTrackNewton), else by the peak of |F| beside it (svPeakAt) where |F| grows towards that peak (svSingGrows: a
  // peak where it does not lies on a cut). It must lie within the hop bound of the point before: twice the track's last
  // move (over the step before, a sub-step's share of it), at least P.hop. A real pole moves continuously in t, while
  // Newton's method, which is not local, can settle on another pole: on Γ(z)^6's glide (#3423's scene), from -14, a pole
  // at t = 8/64, it settles at 9/64 on -8.67, the pole another track follows from -10. Where the point is past the bound,
  // the step is followed through its halves, up to SV_HOP_HALVE times: a fast real pole keeps within each sub-step's
  // bound, a jump to another pole does not. [point, why, cut]: point null where the track ends; why the reason of the
  // last level of halving whose failing sub-step found something, 'hop' (a point past the bound) or 'cut' (a peak that
  // fails the growth test), a level whose failing sub-step finds nothing leaving the one before's; 'lost' where the full
  // step finds nothing; cut the full step's peak where it fails the growth test. A back-track takes svCutIn only with why
  // 'cut': where a sub-step of a halving then finds a point past the bound, the reason is 'hop' and the step does not end
  // on the cut's peak
  const SV_HOP_HALVE = 3, SV_HOP_PROBE = 1 / 16;
  function* svTrackStep(P, r, k, dir) {
    const a = r[k - dir], b = r[k - 2 * dir];
    let v0 = a && b ? CX.sub(a, b) : C(0, 0), why = 'lost';
    // (a track's first step has no last move: it is read from two steps SV_HOP_PROBE as long, kept where the second
    // repeats the first within half its length (a pole moves near linearly over such a step, a jump to another pole does
    // not), so a pole coming in from far, tens of units a step, is followed from its seed)
    if (a && !b) {
      const at = (f) => P.Ft((k - dir + dir * f) / SV_POLE_K), q1 = yield* svTrackNewton(P, at(SV_HOP_PROBE), a, null);
      const d1 = q1 && CX.sub(q1, a), q2 = q1 && (yield* svTrackNewton(P, at(2 * SV_HOP_PROBE), q1, d1));
      if (q2 && CX.abs(CX.sub(CX.sub(q2, q1), d1)) <= 0.5 * CX.abs(d1) + SV_HOP_PROBE * P.hop) v0 = CX.mul(C(1 / SV_HOP_PROBE, 0), d1);
    }
    const last = CX.abs(v0);
    let cut = null;
    for (let h = 0; h <= SV_HOP_HALVE; h++) {
      const n = 2 ** h;
      let z = a, v = CX.mul(C(1 / n, 0), v0), move = last / n, ok = true;
      for (let s = 1; s <= n && ok; s++) {
        const F = P.Ft((k - dir + dir * s / n) / SV_POLE_K);
        let p = yield* svTrackNewton(P, F, z, last ? v : null);
        if (!p) {
          p = yield* svPeakAt(F, z, P.big, P.E);
          if (p && !svSingGrows(F, p, P.big)) { if (!h) cut = p; p = null; why = 'cut'; }
        }
        const d = p ? CX.abs(CX.sub(p, z)) : Infinity;
        if (p && !(d <= Math.max(2 * move, P.hop))) why = 'hop';
        if (d <= Math.max(2 * move, P.hop)) { v = CX.sub(p, z); move = d; z = p; } else ok = false;
      }
      if (ok) { if (h) svTrackNote('poleHalve'); return [z, null]; }
      if (why === 'lost') break;
    }
    return [null, why, cut];
  }
  // svTrackStep's pole of F from z: Newton's method on 1 / F from where the track's last move v carries it (v null:
  // none), then from z: from z itself it can settle on the next pole along, past the one the track follows, and still be
  // within the bound. Then 1e-3 (1 + |z|) off z, as svPolesNear starts beside a declared pole, and svSingNewton: on a
  // pole the step reached exactly F is not finite, and a step of t later |F| there can be small (Γ's -7 at t = 63/64),
  // where Newton's method on 1 / F does not settle
  function* svTrackNewton(P, F, z, v) {
    const e = 1e-3 * (1 + CX.abs(z)), s = v ? CX.add(z, v) : z;
    return (v && (yield* svPoleFound(F, s, P.box, P.E))) || (yield* svPoleFound(F, z, P.box, P.E))
      || (yield* svPoleFound(F, CX.add(z, C(e, e)), P.box, P.E)) || (yield* svSingNewton(F, s, P.box, SV_SING_BIG, P.E));
  }
  // a track that the rules of svTrackStep or a second track on its pole end at step k (dir 1), or whose back-track they
  // stop at k (dir -1): it fades out over the step before k (fades in over the step after), svTracksAt
  function svTrackEnd(P, r, k, dir, why) {
    if (dir > 0) r.endK = k; else r.startK = k;
    svTrackNote(why === 'hop' ? 'poleEndHop' : why === 'cut' ? 'poleEndCut' : 'poleEndDup');
    // TEST-HOOK (dropped from the published page by build.py)
    if (Array.isArray(globalThis.__svTrackEnds)) svTrackLog(P, r, k, dir, why);
    // TEST-HOOK
  }
  // A back-track that a peak of |F| on a cut stops at step j, the peak within the track's hop bound of its first point
  // (at j + 1): the pole comes out of that cut between the two steps, and a preimage beside the cut's end comes out with
  // it, one that would be in front until the pole's term is in the key. The key takes a term for it (r.cutIn): from k0,
  // the earliest step at which the peak, followed back within the bound, still lies on the cut (svSingGrows fails there),
  // it sits on the cut's end and moves on a line to the track's first point, its weight 1 - (1 - s)^2 of the share s of
  // the way, 0 at k0 and 1 there, in place of the track's own fade-in (svTracksAt). A key term only: svTracksAt marks it
  // keyOnly, so it is no pole for the rest of the view (svPreLpSing) and no candidate
  // SV_CUT_IN_K: the most steps of t the term reaches back. Each step further back makes it heavier at every step
  // before the track's first point: from k0 = 0 it would be near 1 a step after the cut's peak is first read, a pole's
  // weight before the pole is there. Joukowski's glide needs 5: the preimages beside the cut's end come out of it over
  // its steps 17 to 20 (the pane's bottom rows first) and the pole's first point is at 22; with 4 they show at
  // t = 0.3025 to 0.3075 (26 of a 40 x 25 grid's pixels), with 3 at the flick point's t = 0.3125 and 0.315
  const SV_CUT_IN_K = 5;
  function* svCutIn(P, r, j, c) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (a test's mutant: no term, globalThis.__svCutInOff)
    if (globalThis.__svCutInOff) return;
    // TEST-HOOK
    const a = r[j + 1], b = r[j + 2], bound = Math.max(b ? 2 * CX.abs(CX.sub(a, b)) : 0, P.hop);
    if (CX.abs(CX.sub(c, a)) > bound) return;
    // (back while the peak stays on the cut and |F| there falls step by step, with no floor on |F| (the peak of
    // Joukowski's glide at -i is 20 a step before the pole comes out, under P.big), and at most SV_CUT_IN_K steps; the
    // growth test against P.big still holds the floorless walk on the cut: a peak that grows as a pole does ends it)
    let lo = j + 1 - SV_CUT_IN_K, floor = 0;
    // TEST-HOOK (dropped from the published page by build.py)
    // (a test's mutants: no cap, globalThis.__svCutInNoCap; the floor P.big on |F|, globalThis.__svCutInFloor)
    if (globalThis.__svCutInNoCap) lo = 0;
    if (globalThis.__svCutInFloor) floor = P.big;
    // TEST-HOOK
    let k0 = j, at = c, v = svAbsAt(P.Ft(j / SV_POLE_K), c);
    for (let i = j - 1; i >= Math.max(0, lo); i--) {
      const G = P.Ft(i / SV_POLE_K), q = yield* svPeakAt(G, at, floor, P.E), u = q && svAbsAt(G, q);
      if (!q || svSingGrows(G, q, P.big) || CX.abs(CX.sub(q, at)) > bound || !(u < v)) break;
      k0 = i; at = q; v = u;
    }
    r.cutIn = { k0, c: at };
    svTrackNote('poleCutIn');
    // TEST-HOOK (dropped from the published page by build.py)
    if (Array.isArray(globalThis.__svCutIns)) {
      globalThis.__svCutIns.push({ b: P.b, src: P.src, k0, startK: r.startK, cut: [at.re, at.im], first: [a.re, a.im] });
    }
    // TEST-HOOK
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (the glide's key into plane b at t, read on plane src: [re, im, weight, keyOnly] per point, keyOnly a cut's entry
  // term, svCutIn)
  /** @type {any} */ (globalThis).__cmwSvKeyPts = (b, t, src = 0) => svSheetKeyAt(b, t, src).sing.map((p) => [p.re, p.im, Inverse.keyW(p), !!p.keyOnly]);
  // (svCutIn on a test's glide map Ft(t) -> F, with a track whose first points are a (at step j + 1) and b (at j + 2)
  // and a peak on a cut at c at step j: the step k0 it reaches back to)
  /** @type {any} */ (globalThis).__cmwSvCutIn = (Ft, j, c, a, b, hop, big) => {
    const P = { Ft, hop, big, E: { n: 0, at: 0, idle: true, rhoMax: hop }, b: 0, src: 0 }, r = /** @type {any} */ ([]);
    r[j + 1] = a; r[j + 2] = b; r.startK = j + 1;
    svDrain(svCutIn(P, r, j, c));
    return r.cutIn ? r.cutIn.k0 : null;
  };
  // (a test's log of the ends svTrackEnd makes, into globalThis.__svTrackEnds: the glide's plane, the step, the rule, the
  // track's last point and where its last move carries it; |F| r and 10 r from that point (r = SV_SING_R (1 + |p|)); and
  // the pole Newton's method or svSingNewton finds from there at the step, with whether it is within the hop bound and
  // held by no other track: a confirmed pole the track should have followed)
  function svTrackLog(P, r, k, dir, why) {
    // (the step that failed: k along t, k - 1 back from a back-track's first point at k)
    const st = dir > 0 ? k : k - 1, a = r[st - dir], b = r[st - 2 * dir], F = P.Ft(st / SV_POLE_K);
    const E = { n: 0, at: 0, idle: true, rhoMax: P.E.rhoMax };
    if (!a) return;
    const pred = b ? CX.add(a, CX.sub(a, b)) : a, bound = Math.max(b ? 2 * CX.abs(CX.sub(a, b)) : 0, P.hop);
    const rr = SV_SING_R * (1 + CX.abs(a)), at = (z) => z && [+z.re.toFixed(4), +z.im.toFixed(4)];
    const q = svDrain(svPoleFound(F, pred, P.box, E)) || svDrain(svSingNewton(F, pred, P.box, SV_SING_BIG, E));
    const held = q && P.tr.some((o) => o !== r && o[st] && svPoleOne(F, o[st], q, E));
    const near = svAbsAt(F, CX.add(a, C(rr, 0))), far = svAbsAt(F, CX.add(a, C(10 * rr, 0)));
    globalThis.__svTrackEnds.push({ b: P.b, src: P.src, k, dir, why, last: at(a), pred: at(pred), near, far,
      found: at(q), bound, confirmed: !!q && !held && CX.abs(CX.sub(q, a)) <= bound });
  }
  // TEST-HOOK
  // (the counts of svTrackStep's halvings and of the ends it makes, in the path stats a test reads)
  const svTrackNote = (k) => { const ps = globalThis.__svPathStats; if (ps) ps[k] = (ps[k] || 0) + 1; };
  // the second of two tracks on one pole at step k (the one that moved further to it) ends there
  function svTrackDups(P, tr, k, F, E) {
    const on = tr.filter((r) => r[k]), mv = (r) => (r[k - 1] ? CX.abs(CX.sub(r[k], r[k - 1])) : Infinity);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const A = on[i], B = on[j];
      if (!A[k] || !B[k] || !svPoleOne(F, A[k], B[k], E)) continue;
      const X = mv(A) > mv(B) ? A : B;
      X[k] = null; svTrackEnd(P, X, k, 1, 'dup');
    }
  }
  // P's tracks, step by step of t: each track followed from the step before (svTrackStep), the second of two on one pole
  // ended (svTrackDups); at a seed step the poles found there, each new one back-tracked, and a track lost near one
  // bridged to it. A seed step can find a pole the grid missed before (a grid has no point near one that has just come
  // out of a cut), and its back-track changes earlier steps: the tracks are final only once every step is made (P.k past
  // SV_POLE_K). A map that throws leaves no tracks
  function* svPoleGen(P) {
    const { tr, box, Ft, E } = P;
    try {
      for (let k = P.k; k <= SV_POLE_K; k++) {
        const F = Ft(k / SV_POLE_K);
        for (const r of tr) {
          if (!r[k - 1]) { r[k] = null; continue; }
          const [p, why] = yield* svTrackStep(P, r, k, 1);
          r[k] = p;
          if (!p && why !== 'lost') svTrackEnd(P, r, k, 1, why);
        }
        svTrackDups(P, tr, k, F, E);
        if (k % SV_POLE_SEED === 0) {
          const near = yield* svPolesNear(F, P);
          for (const p of near) {
            // (p is the pole of a track whose point here is within E.rhoMax of it, the span key's own merge distance,
            // or in one stop region with it (svOneStop, within the bridging distance below): the search stops
            // anywhere in a pole's stop region, wide where its refine does not converge and keeps the search's point
            // (svPoleRefine), and a second track there, whose back-track can fail where the first's goes on, would
            // enter the key whole over the step before, as svTracksAt's one-sided point. Two poles closer than
            // E.rhoMax at a seed step are one track until they part: a later seed step finds the second and
            // back-tracks it, so the key read at a u before then changes once it does)
            const same = (q) => svPoleOne(F, q, p, E);
            if (tr.some((r) => r[k] && same(r[k]))) continue;
            // (a track lost near p is p's: the steps between are bridged on the line from there to p, so the key keeps the
            // pole through them, never dropping it for a step and taking it back)
            const last = (r) => r.findLastIndex((q, i) => q && i < k);
            // (a track svTrackStep or a second track on its pole ended is not bridged: it has faded out)
            const old = tr.find((r) => { if (r[k] || r.endK) return false; const j = last(r); return j >= 0 && CX.abs(CX.sub(r[j], p)) < 0.25 * (1 + CX.abs(p)); });
            if (old) {
              const j = last(old);
              for (let i = j + 1; i <= k; i++) old[i] = CX.add(old[j], CX.mul(C((i - j) / (k - j), 0), CX.sub(p, old[j])));
              continue;
            }
            const r = new Array(SV_POLE_K + 1).fill(null);
            r[k] = p;
            // (and back to where it came into the box, or out of a cut: a pole a seed step finds has its track at the
            // steps before it too, by svTrackStep's rules run backwards. Where they stop it, or it reaches a pole another
            // track holds, the track starts at the step after and fades in over the step before it)
            for (let j = k - 1; j >= 0 && r[j + 1]; j--) {
              const [q, why, cut] = yield* svTrackStep(P, r, j, -1), G = Ft(j / SV_POLE_K);
              r[j] = q && !tr.some((o) => o[j] && svPoleOne(G, o[j], q, E)) ? q : null;
              if (!r[j] && (q || why !== 'lost')) svTrackEnd(P, r, j + 1, -1, q ? 'dup' : why);
              if (!q && why === 'cut' && cut) yield* svCutIn(P, r, j, cut);
            }
            tr.push(r);
          }
        }
        P.k = k + 1;
      }
      // (then the points a frame's slice found, refined in place in idle slices: P.polished once none is left; P.rev
      // counts the points changed in place, here and by a frame's key (svPolesOn), so what is made from the tracks keys
      // them by it, svPreFrom)
      for (let k = 0; k <= SV_POLE_K; k++) {
        for (const r of tr) {
          while (r[k] && r[k].raw && !E.idle) yield SV_IDLE_ONLY;
          if (r[k] && r[k].raw) { r[k] = yield* svPoleRefine(Ft(k / SV_POLE_K), r[k], r[k].box || box, E); P.rev++; }
        }
      }
      P.polished = true;
    } catch (e) { tr.length = 0; P.k = SV_POLE_K + 1; P.polished = true; P.rev++; }
  }
  // gen run for at most ms (checked at its pauses): its last result ({done, value}). kind 'idle' or 'frame': counted in
  // __svPathStats where a measurement sets that object (the slices, the longest slice's ms, the most evaluations
  // between two pauses, and the idle slices' steps of t made)
  function svPoleRun(gen, E, ms, kind, P) {
    const t0 = performance.now(), k0 = P ? P.k : 0;
    let r, most = 0;
    E.idle = kind !== 'frame';
    for (;;) {
      const n0 = E.n;
      r = gen.next();
      most = Math.max(most, E.n - n0);
      if (r.done || r.value === SV_IDLE_ONLY || performance.now() - t0 >= ms) break;
    }
    const ps = globalThis.__svPathStats, dt = performance.now() - t0;
    if (ps && kind) {
      const K = kind === 'idle' ? 'poleIdle' : 'poleFrame';
      ps[K] = (ps[K] || 0) + 1;
      ps[K + 'Max'] = Math.max(ps[K + 'Max'] || 0, dt);
      if (P) ps[K + 'Steps'] = (ps[K + 'Steps'] || 0) + P.k - k0;
      ps.poleChunk = Math.max(ps.poleChunk || 0, most);
    }
    E.ver++;
    return r;
  }
  // the poles at t of the tracks tr (SV_POLE_K + 1 steps of t each): each track's point at t, between its two steps
  // beside t, or the one of them it has. d: how far that point may lie off the track's own pole at t, twice the chord's
  // departure from a pole moving with t (that departure is f (1 - f) |p''| h^2 / 2, h the step; |p''| h^2 is the larger
  // second difference beside the step, or the step's whole travel where a step beyond it is missing): 0 at the steps.
  // A track with one of the two steps beside t: that step's point, d its travel over the step before (or after) it, as
  // far as the pole can have moved since, or 0 where the track has no such step
  function svTracksAt(tr, t) {
    const s = t * SV_POLE_K, i = Math.min(SV_POLE_K - 1, Math.floor(s)), f = s - i, out = [];
    const d2 = (x, y, z) => (x && y && z ? CX.abs(CX.add(CX.sub(x, CX.mul(C(2, 0), y)), z)) : Infinity);
    for (const r of tr) {
      const a = r[i], b = r[i + 1], ci = r.cutIn;
      // (a cut's entry term, svCutIn: from the cut's end at k0 on a line to the track's first point at startK, s of the
      // way, its weight 1 - (1 - s)^2: rising from 0 with slope 2 / SV_CUT_IN_K a step, faster than s at first, as the
      // preimages beside the cut's end come out, and reaching 1 at startK with slope 0, where the track's own point
      // takes over)
      if (ci && !a && i >= ci.k0 && i < r.startK) {
        const sh = (i + f - ci.k0) / (r.startK - ci.k0);
        out.push(Object.assign(CX.add(ci.c, CX.mul(C(sh, 0), CX.sub(r[r.startK], ci.c))), { d: 0, m: 1, rho: 0, raw: false, kw: 1 - (1 - sh) * (1 - sh), keyOnly: true }));
        continue;
      }
      if (!a || !b) {
        const p = a || b, q = a ? r[i - 1] : r[i + 2];
        // (kw: the share of the key's weight of a track svPoleGen ended at step i + 1, 1 - smoothstep over the step
        // before, or started there after a stopped back-track, smoothstep: it fades out or in, never dropped in a frame)
        const kw = a && r.endK === i + 1 ? 1 - smoothstep(0, 1, f) : b && r.startK === i + 1 ? smoothstep(0, 1, f) : 1;
        if (p) out.push(Object.assign(C(p.re, p.im), { d: q ? CX.abs(CX.sub(p, q)) : 0, m: p.m || 1, rho: p.rho || 0, raw: !!p.raw, box: p.box, kw }));
        continue;
      }
      // TEST-HOOK (dropped from the published page by build.py)
      // (a test's mutant: the first track's point between two steps marked as a cut's entry term, keyOnly)
      if (globalThis.__svKeyOnlyMutant && !out.some((q) => q.mutant)) {
        const q = CX.add(a, CX.mul(C(f, 0), CX.sub(b, a)));
        out.push(Object.assign(q, { d: 0, m: a.m || 1, rho: 0, raw: false, keyOnly: true, mutant: true }));
        continue;
      }
      // TEST-HOOK
      const e = Math.min(CX.abs(CX.sub(b, a)), Math.max(d2(r[i - 1], a, b), d2(a, b, r[i + 2])));
      out.push(Object.assign(CX.add(a, CX.mul(C(f, 0), CX.sub(b, a))), { d: f * (1 - f) * e, m: (f < 0.5 ? a.m : b.m) || 1, rho: (1 - f) * (a.rho || 0) + f * (b.rho || 0), raw: !!(a.raw || b.raw), box: a.box || b.box }));
    }
    return out;
  }
  // every glide's pole tracks forgotten, as right after load (a test hook's)
  function svDropTracks() { svPoleMemo.clear(); svPoleLast.clear(); svPoleVer++; svPolesWatch(); }
  // One glide key per frame (#3451). svSheetKeyAt is read about five times a frame (svInvPaths' singAt, once for each shape
  // and form), and a read that finds the pole tracks not whole runs a slice of their search (about 2 ms): each read would
  // run one of its own and the reads of a frame would differ. Inside a frame (svKeyOpen, before svFrame; the memo lasts
  // until the frame's task ends) the first read of (b, t, src) runs svSheetKeyRun, and a later read of it gives that key
  // while nothing the key read has changed since the first read ended: each pole tracks it read (E.ver: every slice of its
  // search; rev: every refinement of its points), the drop of all tracks (svPoleVer), plane b's chain signature, the view
  // and the key window a glide took (svSrcKeyWin). A slice of one glide's tracks leaves the entries of the others valid, so
  // a frame runs one slice for each tracks it reads and keys all its passes alike. A frame's first read also runs the seed
  // step's search to its end (svSeedAll), so the one key every pass reads has the poles that search finds, not the points a
  // slice reached. A tracks object the pole memo evicts in mid-frame leaves its entries valid: they give the key made from
  // the old tracks object, which is consistent for that frame. A read given poles (svKeyShort's) or outside a frame (the
  // idle job, the hooks) is not memoised
  let svPoleVer = 0, svKeyLive = false, svKeyFirst = false, svSeedAll = false, svKeyDeps = null;   // (svKeyDeps: the tracks the running svSheetKeyRun has read)
  // TEST-HOOK (dropped from the published page by build.py)
  // (a test's, __cmwSteps({ keyMemo }): false reads every key as before the memo, for the identity of the frames)
  let svKeyMemoOn = true;
  // TEST-HOOK
  const svKeyMemo = new Map();
  function svKeyOpen() {
    svKeyMemo.clear();
    if (!svKeyLive) queueMicrotask(() => { svKeyLive = false; svKeyMemo.clear(); });
    svKeyLive = true;
    svKeyFirst = true;
  }
  const svKeyStamp = (b) => [chainSig[b], S.srcView.cx, S.srcView.cy, S.srcView.s, clipWin.x0, clipWin.x1, clipWin.y0, clipWin.y1, paneL.w, paneL.h].join();
  const svTracksVer = (P) => P.E.ver + '.' + P.rev;
  function svSheetKeyAt(b, t, src = 0, given = null) {
    if (given || !svKeyLive) return svSheetKeyRun(b, t, src, given);
    // TEST-HOOK (dropped from the published page by build.py)
    if (!svKeyMemoOn) return svSheetKeyRun(b, t, src, null);
    // TEST-HOOK
    const id = b + '|' + t + '|' + src, m = svKeyMemo.get(id);
    if (m && m.drop === svPoleVer && m.stamp === svKeyStamp(b) && m.win === svSrcKeyWin && m.deps.every(([P, v]) => svTracksVer(P) === v)) return m.key;
    svSeedAll = svKeyFirst; svKeyFirst = false;
    const outer = svKeyDeps, deps = svKeyDeps = new Set();
    let key;
    try { key = svSheetKeyRun(b, t, src, null); } finally { svSeedAll = false; svKeyDeps = outer; }
    if (outer) for (const P of deps) outer.add(P);
    svKeyMemo.set(id, { drop: svPoleVer, stamp: svKeyStamp(b), win: svSrcKeyWin, deps: [...deps].map((P) => [P, svTracksVer(P)]), key });
    return key;
  }
  // P's tracks made for at most ms; once whole, they are plane b's last whole tracks (svPoleLast)
  function svPoleMake(P, ms, kind) {
    if (P.polished || (P.k > SV_POLE_K && (kind === 'frame' || !P.gen))) return;
    if (!P.gen) P.gen = svPoleGen(P);
    svPoleRun(P.gen, P.E, ms, kind, P);
    // TEST-HOOK (dropped from the published page by build.py)
    // (svSeedHold: a frame's own slice that leaves plane b's tracks with n steps or more opens its seed search)
    if (svSeedHold && kind === 'frame' && P.b === svSeedHold.b && !P.src && P.k >= svSeedHold.n) svSeedHold.open = true;
    // TEST-HOOK
    if (P.k > SV_POLE_K && !P.src && !P.span) svPoleLast.set(P.b, P);
    // (whole in a frame's slice with points left to refine: the idle job takes them, svPolesLeft)
    if (kind === 'frame' && P.k > SV_POLE_K && !P.polished) svPolesWatch();
  }
  // the poles svPolesNow(P, t) gives for the glide into plane b read on plane src (svCarrySrc's), its search run to its
  // end through its pauses: a ring size's search (svRingSize) makes them, so the frame's key finds them made
  function* svPolesSrc(b, t, src) {
    const P = svPoleTracks(b, svSrcWin(b).win, src), j = Math.min(SV_POLE_K, Math.round(t * SV_POLE_K / SV_POLE_SEED) * SV_POLE_SEED);
    if (P.foundAt && P.foundAt.has(j)) return P.foundAt.get(j);
    let poles = [];
    try { poles = yield* svPolesNear(P.Ft(j / SV_POLE_K), P); } catch (e) { poles = []; }
    P.found = { j, poles }; P.seek = null; P.E.ver++;
    (P.foundAt || (P.foundAt = new Map())).set(j, poles);
    return poles;
  }
  // svPolesSrc's poles in a frame: those made, else svPolesNow's slice of the search (fr.partial set while it has not ended)
  function svPolesSrcNow(b, t, src, fr) {
    const P = svPoleTracks(b, svSrcWin(b).win, src), j = Math.min(SV_POLE_K, Math.round(t * SV_POLE_K / SV_POLE_SEED) * SV_POLE_SEED);
    if (P.foundAt && P.foundAt.has(j)) return P.foundAt.get(j);
    const poles = svPolesNow(P, t);
    if (P.found && P.found.j === j) { (P.foundAt || (P.foundAt = new Map())).set(j, poles); return poles; }
    fr.partial = true;
    return poles;
  }
  // the poles svPolesSeed gives a frame (under a test's seedDrop, those within its r of its point left out)
  function svPolesNow(P, t) {
    let out = svPolesSeed(P, t);
    // TEST-HOOK (dropped from the published page by build.py)
    // (svSeedDrop, __cmwSteps({ seedDrop }): the poles within r of re + i im left out; the tracks keep them)
    if (svSeedDrop) out = out.filter((p) => CX.abs(CX.sub(p, C(svSeedDrop[0], svSeedDrop[1]))) > svSeedDrop[2]);
    // TEST-HOOK
    return out;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (a test's) [re, im, r]: a frame's seed search leaves out the poles within r of re + i im, and the tracks keep them;
  // or null
  let svSeedDrop = null;
  // (a test's) { b, n, open }: plane b's glide's seed search waits until a frame's own slice has made n of its tracks'
  // steps (open); or null
  let svSeedHold = null;
  // TEST-HOOK
  // the tracks' seed step nearest t (a step of SV_POLE_K a glide, a multiple of SV_POLE_SEED)
  const svSeedStep = (t) => Math.min(SV_POLE_K, Math.round(t * SV_POLE_K / SV_POLE_SEED) * SV_POLE_SEED);
  // the poles near t of P's map while its tracks are not whole: a seed step's search at the tracks' seed step nearest t
  // (at most SV_POLE_K / SV_POLE_SEED + 1 searches a glide, those the whole tracks make anyway), SV_POLE_BUDGET ms of it
  // a frame, kept while t stays nearest it; until it is done, the last one done (none at first). Its frames' time is
  // counted in __svPathStats.poleSyncMs, its searches in poleSync, where a measurement sets that object
  function svPolesSeed(P, t) {
    const j = svSeedStep(t);
    if (P.found && P.found.j === j) return P.found.poles;
    // (the seed steps svPolesSrc made, each kept: a glide's ring sizes make them a twentieth after another)
    if (P.foundAt && P.foundAt.has(j)) return P.foundAt.get(j);
    const ps = globalThis.__svPathStats, t0 = performance.now();
    if (!P.seek || P.seek.j !== j) {
      P.seek = { j, gen: (function* () { try { return yield* svPolesNear(P.Ft(j / SV_POLE_K), P); } catch (e) { return []; } })() };
      if (ps) ps.poleSync = (ps.poleSync || 0) + 1;
    }
    let ms = SV.poleFrameMs || (svSeedAll ? Infinity : SV_POLE_BUDGET), kind = 'frame';
    // TEST-HOOK (dropped from the published page by build.py)
    // (svSeedHold, __cmwSteps({ seedHold: [b, n] }): plane b's glide's search waits until a frame's own slice has made
    // n of its tracks' steps (svPoleMake; the idle job's steps open nothing), then ends in the first call after)
    if (svSeedHold && P.b === svSeedHold.b && !P.src) { if (!svSeedHold.open) return P.found ? P.found.poles : []; ms = Infinity; kind = 'idle'; }
    // TEST-HOOK
    const r = svPoleRun(P.seek.gen, P.E, ms, kind, null);
    if (r.done) { P.found = { j, poles: r.value }; P.seek = null; }
    if (ps) ps.poleSyncMs = (ps.poleSyncMs || 0) + performance.now() - t0;
    return P.found ? P.found.poles : [];
  }
  // svHoldB: plane b when the left pane's last frame held the glide into b for its missing tracks (svLinkHold), else 0: each
  // frame starts it at 0 (svDrawPlane), so a frame at rest, on the globe or of the classic core leaves no hold behind;
  // the idle job (svPolesAhead) asks for a frame at each step of plane b's tracks it makes, and sets it to 0 once they
  // are whole
  let svHoldB = 0;
  // the tracks the held glide waits for (svHolds sets it with svHoldB; read only while svHoldB is its plane)
  let svHoldP = null;
  // how many things the last frame svHolds tested waits for: its inverse paths still linking, the carried meshes, the Cauchy style's
  // carried programs, and the pole tracks (one); 0 when the frame need not wait. A hold's ring is the share of it that has gone
  let svHoldLeft = 0;
  // the first glide whose tracks for the current windows are not whole, null when all are (the key's window is clipWin,
  // as svSheetKey gives it, without its singular points)
  // (the glide held by svLinkHold for its missing tracks comes first: svHoldP, its tracks, a span's too)
  function svPolesLeft() {
    const n = nSteps();
    if (svHoldB && svHoldP && svHoldP.b === svHoldB && svHoldP.k <= SV_POLE_K && svHoldB <= n) return svHoldP;
    for (const b of svHoldB ? [svHoldB] : []) if (b <= n && !derivIn(b - 1, b)) { const P = svPoleTracks(b, clipWin); if (P.k <= SV_POLE_K) return P; }
    for (let b = 1; b <= n; b++) {
      if (derivIn(b - 1, b) || svGlideEntire(b)) continue;
      const P = svPoleTracks(b, clipWin);
      if (P.k <= SV_POLE_K) return P;
    }
    // (last, whole tracks whose points a frame's slice found, to refine: svPoleGen)
    for (const P of svPoleMemo.values()) if (P.gen && P.k > SV_POLE_K && !P.polished) return P;
    return null;
  }
  // The inverse pass's ties on a frame of the glide into plane b at u (GLR.drawInverse's tieW and tieRot, #2883): where
  // plane b's map has a rotation (svTies: its order n about the key's centre, the rest resolve's own test) that the steps
  // before it lack, as cos(z³)'s order 6 over z³'s order 3, its sheets z and -z tie at rest and the tie order decides,
  // while the glide's map, not yet symmetric, sets their keys c (1 - u) apart and the key decides: on arrival the front
  // sheet would change at once over a region. The frame ties the rotation's partners instead (Inverse.order's orbit): keys
  // within the keep band SV_TIE_GLIDE_W s(u) of each other, angles within tau of a multiple of 2 pi / n and distances from
  // the centre within the factor e^tau of each other, tau = min(SV_TIE_GLIDE_TAU s(u), SV_TIE_GLIDE_K sqrt(1 - u)), s the
  // smoothstep from u = 1/2 to 1 (0 up to 1/2: the frames from the departure are unchanged). Two errors are left, both
  // shrinking as 1 - u, so none snaps on arrival: what stays untied, where the steps before b have a small derivative
  // (|z|³ below pi (1 - u) / (3 tau) about z³'s 0, its image as small), and the next layer tied as partners near a
  // critical value of the map, where its preimages meet the front's at the partners' angles (cos's -1: z³ = a and
  // -(2 pi - a), distances within e^tau where |pi - a| is under about 3 pi tau / 2). The tolerance's sqrt(1 - u) keeps
  // both under a pixel at u = 0.999 at the default scale. Null elsewhere (TIE_D's band, no orbit)
  // (svTieGlideOn: false for a test's frames with TIE_D's band throughout, __cmwSteps({ tieGlide: false }))
  const SV_TIE_GLIDE_W = 0.05, SV_TIE_GLIDE_TAU = 0.1, SV_TIE_GLIDE_K = 0.5;
  let svTieGlideOn = true;
  function svGlideTie(b, u) {
    if (!svTieGlideOn || !(u > 0.5 && u < 1)) return null;
    const k = svSheetKey(b), n = svTies({ mode: 0 }, b, k);
    if (!(n > svTies({ mode: 1 }, b, k))) return null;
    const x = 2 * u - 1, s = x * x * (3 - 2 * x), w = k.win;
    return { tieW: SV_TIE_GLIDE_W * s, tieRot: [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2, n, Math.min(SV_TIE_GLIDE_TAU * s, SV_TIE_GLIDE_K * Math.sqrt(1 - u))] };
  }
  // The ties the carried meshes resolve on a frame of map under the sheet key k (GLR.carryResolve's and carryLayers'
  // ord): on a frame of a step's glide that has the inverse pass's ties (svGlideTie), those, { n, w, tau }: the
  // rotation's order, the keep band w and Inverse.orbit's tolerance tau, so the meshes tie the partners the exact pass
  // ties; else svTies' order (0: none)
  function svCarryTies(map, b, k) {
    const g = map.mode === 1 ? svGlideTie(b, map.t) : null;
    return g ? { n: g.tieRot[2], w: g.tieW, tau: g.tieRot[3] } : svTies(map, b, k);
  }
  // Whether the glide into plane b moves through entire maps alone, so its map h_{b,t} after the steps before b has no
  // pole at any t: step b is a polynomial step, whose homotopy has none (Inverse.polyHom: a root power, a zoom, or a
  // polynomial in u inverted by every root, NEWT with deg), and each active step before b is entire. Its frames' key then takes no pole tracks (svSheetKeyAt),
  // none are made for it (svPolesLeft), and its glide never waits for them (svTracksMissing)
  function svGlideEntire(b) {
    if (isDeriv(b) || !Inverse.polyHom(built[b - 1])) return false;
    for (let k = 1; k < b; k++) if (stepActive(k) && (isDeriv(k) || !(built[k - 1] && built[k - 1].props && built[k - 1].props.entire))) return false;
    return true;
  }
  // whether an All-at-once span's Newton step k has no poles for tracks to find: its homotopy a polynomial's
  // (Inverse.polyHom, as svGlideEntire's) or the step entire
  const svSpanEntire = (k) => !!Inverse.polyHom(built[k - 1]) || !!(built[k - 1] && built[k - 1].props && built[k - 1].props.entire);
  // (two of a key's track poles within R / SV_KEY_ONE of each other are one: svSheetKeySpanAt)
  const SV_KEY_ONE = 256;
  // The weight at t of a glide's own key points, into a plane whose key's plan is plan: 1 where it has one (at t = 1 they
  // are its points); where it has none, its key is the window alone, so they weigh 1 − smoothstep(0, 1, t) (Inverse.keyW):
  // 1 at t = 0, exactly 0 at t = 1, where that key takes over (#3097)
  const svKeyFade = (plan, t) => (plan && plan.ok ? 1 : 1 - smoothstep(0, 1, t));
  // The poles on the tracks P at t (between its steps of t; at, while they are not whole: the poles a seed step's search
  // found, svPolesNow, exact at t: no d), for a key whose plan is plan, weighted by svKeyFade (each keeps its d,
  // svTracksAt's). The glide's own poles alone: plane b's accumulation and poles keep theirs (svSheetKeyAt). With
  // refine (a frame's key), every point it reads that a frame's slice found and left raw is refined here, in place (the
  // tracks' steps on either side of t, or at's), SV_KEY_REFINE_STEPS steps of svPoleRefine each: the frame keys by
  // refined poles, and the tracks keep them, so the idle slices' polish takes them as they are and a frame held at t
  // keys the same before and after it. A point is raw until its first refine, so each is paid for once (counted in
  // __svPathStats where a measurement sets that object: the calls that refined, the points, and the longest call's ms);
  // each counts in the tracks' revision (P.rev), as the polish's do
  const SV_KEY_REFINE_STEPS = 2;
  // Whether a glide's pole p is a pole of the map up to its source plane, F_{b-1} (#3267): a zero of 1 / F_{b-1} within
  // 1e-6 (1 + |p|) of p, by its Newton step there. Such a point of a frame keys the start key alone, at its track's
  // weight (ks; Inverse.sheetKey's start), and the frame mixes that key's front into its end key's picture by the start
  // share, svKeyShare, 0 from u = SV_KEY_START_T on, where the point leaves the inverse pass's key (the consultant's
  // decision on #3267): no weight moves an edge. The meshes keep its term in z at the glide's weight. None for a span's
  // or another plane's tracks, past a d/dz step, or from plane 0
  const SV_KEY_START_T = 0.25;
  // The start share of step b's frame at u (rvC 7886900524, 7886908501): 1 - smoothstep(0, SV_KEY_START_T, max(u, t)),
  // t the motion's own time from the step's u = 0 end: u itself under Play; under an arrow's glide that leaves plane
  // b - 1 the ease's argument tau at the frame's place (ease3's inverse of its share of the glide, after a Split's e0),
  // 1 - tau for one that ends there, 0 for any other. A frame that is not moving keeps the share the frame drawn last
  // at the same place used (svGlideRec's start): a pause does not pop. Elsewhere it reads u alone; 1 at a plane
  function svKeyShare(b, u) {
    // TEST-HOOK (dropped from the published page by build.py) (__cmwSteps({ keyPoles: 'start' }): its front alone)
    if (SV.keyPoles === 'start') return 1;
    // TEST-HOOK
    const ss = (x) => { const y = Math.min(1, Math.max(0, x / SV_KEY_START_T)); return 1 - y * y * (3 - 2 * y); };
    const A = SV.anim;
    if (SV.play) return ss(u);
    if (!A || A.held) { const r = svGlideRec; return r && r.b === b && r.u === u && r.start != null ? r.start : ss(u); }
    const f = A.to === A.from ? 1 : (b - 1 + u - A.from) / (A.to - A.from), e = A.e0 ? A.e0 + f * (1 - A.e0) : f;
    const tau = e < 0.5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2;
    return ss(Math.max(u, A.from === b - 1 && A.to > A.from ? tau : A.to === b - 1 && A.from > A.to ? 1 - tau : 0));
  }
  function svKeyPole(P, p) {
    const b = P.b;
    if (P.span || P.src || !(b >= 2) || derivIn(0, b - 1)) return false;
    const F = stageF(b - 1), G = (z) => { const v = F(z); return CX.isFin(v) ? CX.div(C(1, 0), v) : C(0, 0); };
    const g = G(p), h = C(1e-7 * (1 + CX.abs(p)), 0), dg = CX.div(CX.sub(G(CX.add(p, h)), g), h);
    return CX.isFin(g) && CX.isFin(dg) && CX.abs(g) <= 1e-6 * (1 + CX.abs(p)) * CX.abs(dg);
  }
  function svPolesOn(P, at, t, plan, refine = false) {
    const fw = svKeyFade(plan, t);
    if (refine && P.Ft) {
      const E = { n: 0, at: 0, idle: false, rhoMax: P.E.rhoMax }, t0 = performance.now();
      let done = 0;
      const fix = (list, i, k) => { const p = list[i]; if (p && p.raw) { done++; P.rev++; try { list[i] = svDrain(svPoleRefine(P.Ft(k / SV_POLE_K), p, p.box || P.box, E, SV_KEY_REFINE_STEPS)); } catch (e) { list[i] = Object.assign(C(p.re, p.im), { m: 1, rho: 0 }); } } };
      if (at) {
        const j = Math.min(SV_POLE_K, Math.round(t * SV_POLE_K / SV_POLE_SEED) * SV_POLE_SEED);
        at.forEach((p, i) => fix(at, i, j));
      } else {
        const s = t * SV_POLE_K, i = Math.min(SV_POLE_K - 1, Math.floor(s));
        for (const r of P.tr) { fix(r, i, i); fix(r, i + 1, i + 1); }
      }
      const ps = globalThis.__svPathStats;
      if (ps && done) { ps.keyRefine = (ps.keyRefine || 0) + 1; ps.keyRefinePts = (ps.keyRefinePts || 0) + done; ps.keyRefineMax = Math.max(ps.keyRefineMax || 0, performance.now() - t0); }
    }
    // TEST-HOOK (dropped from the published page by build.py) (__cmwSteps({ keyPoles: false }): the frame keyed without
    // its fading poles of F_{b-1}, the no-fade frame the start share's rows compare with)
    if (SV.keyPoles === false) return (at || svTracksAt(P.tr, t)).filter((p) => p && !(p.kw <= 0) && !(fw * (p.kw ?? 1) < 1 && svKeyPole(P, p)));
    // TEST-HOOK
    // (a track's fade, svTracksAt's kw, scales the glide's weight; a point at weight 0 is left out)
    return (at || svTracksAt(P.tr, t)).filter((p) => p && !(p.kw <= 0)).map((p) => {
      const w = fw * (p.kw ?? 1);
      return w < 1 ? Object.assign(C(p.re, p.im), { w, d: p.d, m: p.m, rho: p.rho, keyOnly: p.keyOnly }, fw < 1 && svKeyPole(P, p) ? { fade: svKeyShare(P.b, t), ks: p.kw ?? 1 } : null) : p;
    });
  }
  // The sheet key's points on a frame of an All-at-once span ({a, stepT}) into plane b at u through a Newton op, h its
  // plan (invSpanPath's: own, as svSheetKeyAt's points are a step's). Into a plane with an inverse plan of its own: the
  // span plan's own points, each step's weighing its time (Inverse.keySing over clipWin with h.wOf, as invOwnPath's and
  // plane b's own, invSing: plane a's key at u = 0, plane b's at u = 1, in both directions), then the poles of the
  // span's map at u that no op of the plan names (its Newton step's own: Γ's, ζ's), from the span's pole tracks
  // (svPoleTracks of its map; until they are whole, a seed step's search, svPolesNow), weighted as a step's glide weighs
  // its own (svPolesOn); none where that step is entire (svSpanEntire). Into a plane with none (DH's, Γ's, a polynomial's
  // of degree 5 or more), whose key is the window alone: the poles of the span's map alone, from its tracks, fading by
  // svKeyFade to that key at u = 1, as a step's glide into that plane is keyed (svSheetKeyAt). The plan's points name
  // each op's own poles, and an op's pole past a later step that sends it to a finite point (Joukowski's at 0, past
  // Cayley) is no pole of the span's map: fading at the window's centre, it would swap the front sheet over most of the
  // pane. One pole counts once, all the way between two steps of the tracks: tracks within R / SV_KEY_ONE (or 1e-6
  // (1 + |p|), or either one's rho, svSamePole's) of each other are one, R the key window's radius, half clipWin's
  // diagonal (a pixel or two of the pane at the default view, more where clipWin is wider than the view): one of Γ's
  // poles found from more than one seed. A pole of order m, F about c / (z - p)^m, is found by seeds stopped anywhere
  // within (1e-8 |c|)^(1/m) of it, where the search's test |1/F| < 1e-8 already holds (an order-5 pole past Cayley's
  // up to 0.3 from it), which svPoleRefine takes to within its conditioning of it, so it counts once. Each of the
  // plan's points is the one track nearest it within
  // that track's reading's own error (a pole the plan names, as an earlier step's homotopy moves it, and the track
  // that finds it): at the tracks' steps, the search's, which stops 1e-8 times the pole's residue off it, a residue
  // that grows as |p|^2 for a pole pulled back from far off (Cayley's past Joukowski: 1.9e-4 off at |p| = 150), so
  // 1e-7 (1 + |p|)^2 or 1e-6 (1 + |p|); between them, its d too (svTracksAt's); all of it at most half the way to the
  // nearest other track or plan point (or 1e-6 (1 + |p|)), so that a plan point with no track of its own (an
  // accumulation point, a pole outside the tracks' box) takes no other pole's track. A plan with an op marked glideKey
  // (Joukowski's exact chain, whose poles are its Cayley map's) takes plane b's key (svSheetKey)
  function svSheetKeySpanAt(span, b, u, h) {
    const k = svSheetKey(b), rest = invPlan(0, b);
    if (h.plan.ops.some((o) => o.glideKey)) return k.sing;
    const own = !(rest && rest.ok);   // (plane b has no inverse plan: the map's own poles alone)
    let pts = [];
    if (!own) try { pts = Inverse.keySing(h.plan, clipWin, h.per, h.wOf); } catch (e) { pts = []; }
    const nt = h.plan.ops.find((o) => o.kind === 'NEWT');
    if (nt && (own || !svSpanEntire(nt.step))) {
      const P = svPoleTracks(b, k.win, 0, span), cz = C((k.win.x0 + k.win.x1) / 2, (k.win.y0 + k.win.y1) / 2);
      const gap = (p, q) => CX.abs(CX.sub(p, q)), tol = (p) => 1e-6 * (1 + CX.abs(p)), px = k.R / SV_KEY_ONE;
      const far = (p) => Math.max(tol(p), 1e-7 * (1 + CX.abs(p)) ** 2);
      const near = (p, ps) => Math.min(Infinity, ...ps.map((q) => gap(p, q)));
      if (P.k <= SV_POLE_K) svPolesWatch();
      // (svPolesOn weighs them by svKeyFade already; nearest the window's centre first)
      const add = [], on = svPolesOn(P, P.k <= SV_POLE_K ? svPolesNow(P, u) : null, u, rest, true).sort((p, q) => gap(p, cz) - gap(q, cz));
      for (const p of on) if (!add.some((q) => gap(p, q) <= Math.max(tol(p), px) || svSamePole(p, q))) add.push(p);
      for (const q of pts) {
        let j = -1;
        add.forEach((p, i) => {
          const cap = near(p, add.filter((o) => o !== p).concat(pts.filter((o) => o !== q))) / 2;
          if (gap(p, q) <= Math.min(far(p) + (p.d || 0), Math.max(tol(p), cap)) && (j < 0 || gap(p, q) < gap(add[j], q))) j = i;
        });
        if (j >= 0) add.splice(j, 1);
      }
      pts = pts.concat(add);
    }
    return Inverse.keyClasses(pts.filter((p) => Inverse.keyW(p) > 0), h.per).slice(0, 4);
  }
  // An All-at-once span's whole-plane inverse path into plane b at u (invSpanPath of SV_ALL from plane z), keyed by its
  // span's key at u (svSheetKeySpanAt): the path the Plane's frame records, svStagedCurves pulls through, and the
  // Landscape's span key reads (svLandSpanKeyed)
  const svSpanWhole = (span, b, u) => invSpanPath(SV_ALL, 0, span.a, b, u, span.stepT, (h) => svSheetKeySpanAt(span, b, u, h));
  // Whether the key of the glide frame at place x on P's glide (into plane P.b), drawn while P's tracks are not whole
  // (svSheetKeyAt: plane b's points and the seed search's poles at t), would not be t's own -> the reason, or false:
  // - 'none': no step of the tracks is made (no pole known);
  // - 'seed': t is past the tracks made and the seed search of t's seed step was not done when the frame's paths took
  //   their key. That key holds the tracks' last poles, made before t (the first step's at t 0), not t's, and the
  //   tracks' choice below would agree with it;
  // - 'point': the key's own choice of points (svSheetKeyAt with the tracks' poles at t, or at their last step made
  //   before t) has one farther than a quarter of the key's rs from each point of the frame's key. The seed search's
  //   grid can miss a pole a track has followed (at a quarter of the scale its cells are four times as wide).
  // A frame keyed so is another picture
  function svKeyShort(P, x) {
    if (!P || P.k <= 0) return svKeyWhy('none', P, null);
    // (the seed's state as the frame's paths found it: they take the key before this test, svHolds, so a search this
    // test's own key would end leaves them keyed without it)
    const t = x - P.b + 1, j = svSeedStep(t), seeded = !!(P.found && P.found.j === j) || !!(P.foundAt && P.foundAt.has(j));
    if ((P.k - 1) / SV_POLE_K < t && !seeded) return svKeyWhy('seed', P, seeded);
    const key = svSheetKeyAt(P.b, t), pick = svSheetKeyAt(P.b, t, 0, svPolesOn(P, null, Math.min(t, (P.k - 1) / SV_POLE_K), invPlan(0, P.b)));
    return svKeyWhy(pick.sing.some((p) => !key.sing.some((q) => CX.abs(CX.sub(p, q)) <= key.rs / 4)) && 'point', P, seeded);
  }
  // (svKeyShort's reason, kept for a test with the tracks' steps made and the seed's state it read, svKeyShortWhy) -> it
  function svKeyWhy(why, P, seeded) {
    // TEST-HOOK (dropped from the published page by build.py)
    svKeyShortWhy = { why, k: P ? P.k : 0, seeded };
    // TEST-HOOK
    return why;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // what svKeyShort gave last (__cmwSteps().keyShort): { why: 'none' | 'seed' | 'point' | false, k: the tracks' steps
  // made, seeded: whether t's seed step's search was done as the frame's paths found it (null: no step made) }; null
  // before any
  let svKeyShortWhy = null;
  // TEST-HOOK
  // The pole tracks the frames of the glide into plane b are drawn from, while they are not made (null otherwise): its
  // inverse paths h have a Newton member (the poles it needs are plane b's tracks') and neither these tracks nor plane b's
  // last whole ones (svSheetKeyAt) exist. A glide through entire maps alone has none to wait for (svGlideEntire). span:
  // an All-at-once glide's, whose own tracks its key takes (svSheetKeySpanAt): none where its Newton step is entire and
  // plane b has an inverse plan of its own
  function svTracksMissing(b, h, span = null) {
    const nt = h && h.paths.length ? (h.paths[0].plan.ops.find((o) => o.kind === 'NEWT') || null) : null;
    if (span) {
      const P = nt && (!svSpanEntire(nt.step) || !invPlan(0, b).ok) ? svPoleTracks(b, svSheetKey(b).win, 0, span) : null;
      return P && P.k <= SV_POLE_K ? P : null;
    }
    if (svGlideEntire(b) || !(h && h.paths.some((p) => p.plan.ops.some((o) => o.kind === 'NEWT')))) return null;
    const P = svPoleTracks(b, svSheetKey(b).win), L = svPoleLast.get(b);
    return P.k <= SV_POLE_K && !(L && L.sig === chainSig[b]) ? P : null;
  }
  // The idle job: every glide's pole tracks for the current windows, then the outer ring's sizes of the glides beside
  // the plane and of the chain's other glides, nearest first, with their meshes, as far as the caches take them
  // (svRingAhead, svRingNext), and the outlines' glide polylines of the glides into and out of the plane
  // (svGlideLinesAhead), SV_POLE_BUDGET ms an idle moment at most (SV_POLE_CALM while nothing moves: svPoleCalm),
  // so a glide finds them made. One job at a time (svPoleJob, its token: a new one ends the one before); it reads
  // its inputs (the chain, clipWin, the camera) afresh each slice, and svPolesWatch starts it again once they
  // change after it ended. An error ends the job: a map that cannot be evaluated has nothing more to make
  let svPoleJob = 0, svPoleSpy = null, svPoleBusy = false;
  // TEST-HOOK (dropped from the published page by build.py)
  // (the last error that ended the job, svPoleErr, with its count and the pole tracks the step that threw was making (null: a step
  // of another kind), for a test to read, __cmwSvIdle; svPoleDoing, the tracks the step under way makes; svIdleFault, an error a
  // test plants in a step, { at: 'in' (the tracks' step) | 'after' (a step later), msg })
  let svPoleErr = null, svPoleDoing = null, svIdleFault = null;
  // TEST-HOOK
  // whether nothing moves: no glide, scrub or swipe under way (the Play gate's wait is none), and no wheel, drag
  // or held key for 300 ms. Idle callbacks come a frame apart (16 ms), so a slice of 2 ms leaves the job an eighth
  // of the time; where nothing is drawn that is paid for with the first glide's wait for its tracks, which the
  // Play gate holds for
  const svPoleCalm = () => (!svMoving() || svGateWaiting()) && performance.now() - motionInT > 300;
  function svPolesAhead() {
    const tok = ++svPoleJob;
    svPoleBusy = true;
    const ric = window.requestIdleCallback, idle = (f) => (ric ? ric.call(window, f, { timeout: 2000 }) : setTimeout(() => f(null), 100));
    const next = (dl) => {
      if (tok !== svPoleJob) return;
      const t0 = performance.now(), calm = svPoleCalm(), budget = calm ? SV_POLE_CALM : SV_POLE_BUDGET;
      // (a callback the browser ran for its timeout, not in an idle moment, has no time remaining and still runs one slice)
      const left = () => Math.min(budget - (performance.now() - t0), dl && !dl.didTimeout ? dl.timeRemaining() : budget);
      try {
        if (svPoleSpy) svPoleSpy(budget, calm);
        while (left() > 0) {
          // TEST-HOOK (dropped from the published page by build.py)
          svPoleDoing = null;
          // TEST-HOOK
          const P = svPolesLeft();
          // TEST-HOOK (dropped from the published page by build.py)
          svPoleDoing = P ? { b: P.b, k: P.k } : null;
          if (svIdleFault && svIdleFault.at === 'in') { const m = svIdleFault.msg; svIdleFault = null; throw new Error(m); }
          // TEST-HOOK
          // (a frame held for these tracks is drawn again at each step made: a held scrub follows the tracks made so
          // far)
          if (P) { const k0 = P.k; svPoleMake(P, left(), 'idle'); if (svHoldB === P.b && P.k !== k0) { if (P.k > SV_POLE_K) svHoldB = 0; requestRender('L'); } }
          else if (!svLandSliceAhead(left()) && !svRingAhead(left()) && (svMeshHeld() || !svMeshAhead(left())) && !svPreAhead(left()) && !svGlideLinesAhead(left())) break;
          // TEST-HOOK (dropped from the published page by build.py)
          svPoleDoing = null;
          if (svIdleFault && svIdleFault.at === 'after') { const m = svIdleFault.msg; svIdleFault = null; throw new Error(m); }
          // TEST-HOOK
        }
        if (svPolesLeft() || svLandSliceLeft() || svRingLeft() || (svMeshNext() && !(typingHold() > 0)) || svPreLeft() || svGlideLinesLeft()) { idle(next); return; }
      } catch (e) {
        // TEST-HOOK (dropped from the published page by build.py)
        svPoleErr = { n: (svPoleErr ? svPoleErr.n : 0) + 1, err: e, tracks: svPoleDoing };
        svPoleDoing = null;
        // TEST-HOOK
      }
      svPoleBusy = false;
    };
    idle(next);
  }
  // whether the idle job has work left: pole tracks, ring sizes, meshes, preimage grids or glide polylines to make
  const svIdleLeft = () => !!(svPolesLeft() || svLandSliceLeft() || svRingLeft() || svMeshNext() || svPreLeft() || svGlideLinesLeft());
  // the idle job started again where its inputs changed since it ended (a frame of the view calls it)
  function svPolesWatch() {
    if (!svPoleBusy && svIdleLeft()) svPolesAhead();
  }
  // Where links are slow, the idle job's meshes (svMeshAhead, which reserves the glide's programs of the chain:
  // carryLayersReserve) wait while a formula is being typed (typingHold), and the commit starts the job again
  // (svTypedCommit). Meanwhile the layers' own program, one for every chain, links, so the reserve after the commit finds
  // it ready. -> whether they wait
  function svMeshHeld() {
    if (!(typingHold() > 0) || !svMeshNext()) return false;
    if (svOpacity() < 0.999 && GLR.prestart) GLR.prestart(['carryLayers']);
    return true;
  }
  // (a typed edit committed: a prestart still to come starts now, and the idle job's meshes that waited, svMeshHeld)
  function svTypedCommit() { if (svPrestartTimer) svPrestartSoon(0); svPolesWatch(); }
