  // ---------------- a glide frame's pattern, faded while it moves too fast (#2824) ----------------
  // Zoomed far in, a glide frame's motion can carry the style's pattern (the Tiles' saws, the contour and grid lines,
  // Modulus's lines) across the pane faster than it can be followed: the pane, inside one or two cells, flashes from
  // one flat colour to the next. Each frame draws its pattern weighed by its motion (DCOLOR's glideFade, uGlide.y): 1
  // up to a quarter cell of change a frame, 0 from half a cell, each level by its own cells, so the finest fades first;
  // the colour under it stays. svPatMove is that motion, for the finest level:
  // - at a point of the pane (SV_PAT_PTS: shares of its width and height), the front preimage z on plane 0 and dz/dw
  //   there (J) are the CPU twin's (Inverse.enumerate on the frame's own inverse path, as the inverse pass draws it); a
  //   step of the glide moves z by d, so the point at the pixel moves by -J d and the colour plane's value c by that
  //   times its map's Jacobian (differences over h), whose change in the level's cells (svPatCells) is the point's
  //   change for that step;
  // - a cell is counted at most as wide as the pane: where the pane spans less than one cell (its width or height in
  //   cells at the point, by the same Jacobians), the change is taken in pane spans, since an edge then crosses the
  //   whole pane in a few frames whatever the cell's size, and the pane reads as one colour changing;
  // - the steps are the nominal frames (AHEAD_DT of the motion's clock, not the wall clock) j = -SV_PAT_WIN ..
  //   SV_PAT_WIN from the frame's own. The weight may change by at most 1 / SV_PAT_RAMP a frame, so a jump of the
  //   glide's pace (a homotopy's) fades the pattern over SV_PAT_RAMP frames, not in one, which would be a flash of its
  //   own: a point's change is the most over the steps of its step j's change, held to half a cell (past it the weight
  //   is 0 anyway), less |j| SV_PAT_SLOPE; and no more than a quarter cell within two steps of a step with no change
  //   (the motion's ends, a video's held frames), plus SV_PAT_SLOPE a step further, so the frames before a rest frame,
  //   which is exact, come to it gradually and the last of them is at full weight (the motion's end can fall inside the
  //   next step);
  // - svPatMove is the median of the points' changes, 0 where it is a quarter cell or less (the weight is 1 there).
  // So a frame drawn live, one drawn ahead and an export's frame (its places the video's own, svPatRunXs) at the same
  // place and pace weigh the pattern alike; a frame on a plane the motion passes through draws with the motion of the
  // glide frame before it (svPatMoveAt). Held, parked and rest frames, a scrub's, a frame the inverse pass does not
  // draw, the Phase and Cauchy styles, a frame whose plan has a Newton op (NEWT) and a frame whose points give no
  // change read 0: the exact picture.
  // SV_PAT_FADE: the fade's switch; false draws every frame exact, as at rest
  const SV_PAT_FADE = true;
  const SV_PAT_PTS = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  const SV_PAT_WIN = 8, SV_PAT_RAMP = 6, SV_PAT_SLOPE = 0.25 / SV_PAT_RAMP;
  // (svPatMove: the frame drawn now's, svCarryStyle's move and the plots' under it, back to 0 once the frame's
  // synchronous draw is done, so a draw outside it (a warm draw, the Landscape's frame, a frame after a switch of
  // surface) reads 0; svPatMs: the ms its estimate took, the glide record's patMs; svPatRunXs: an export's places
  // (svPatRun), while it draws a frame off-screen, svGlideArt)
  // (svPatOff: a test's, __cmwSteps({ patFade: false }): every frame reads 0, as at rest)
  // (svPatKept: the last glide frame's motion, { b: its plane b, sig: the chain's key, x: its place, m: its motion },
  // which a frame on a plane the motion passes reads, svPatMoveAt)
  let svPatMove = 0, svPatMs = 0, svPatRunXs = null, svPatOff = false, svPatKept = null;
  // the ease of a glide A at v, the share of its time gone: ease3 of its pace warp (HomRange.paceWarp) of v, and after
  // a Split (A.e0, the ease's value when it remapped the glide) going on from there, so the place has no jump
  function svEase(A, v) {
    const e0 = HomRange.ease3(A.warp ? A.warp(v) : v);
    return A.e0 ? (e0 - A.e0) / Math.max(1e-9, 1 - A.e0) : e0;
  }
  // the place of motion A el ms after its start: a glide's eased (svFrame), a play's linear (svPlayFrame); a frame
  // drawn ahead says which it is (A.eased)
  function svMotionPlace(A, el) {
    const v = Math.min(1, Math.max(0, el / A.ms));
    return A.from + (A.to - A.from) * ((A.eased ?? A === SV.anim) ? svEase(A, v) : v);
  }
  // the places the frame drawn now is weighed over, 2 SV_PAT_WIN + 2 of them, step j (j = -SV_PAT_WIN .. SV_PAT_WIN)
  // from place j + SV_PAT_WIN to the next: the motion's nominal frames about the time of its place (A.placeEl), or an
  // export's (svPatRunXs); none for a held frame (A.held, or drawn at the hold's place)
  function svPatPlaces(hold) {
    const A = svMotion();
    if (!A) return (SV.offscreen > 0 && svPatRunXs) || [];
    if (A.held || hold != null || !(A.ms > 0)) return [];
    const el = A.placeEl ?? svElapsed(A), out = [];
    for (let k = -SV_PAT_WIN; k <= SV_PAT_WIN + 1; k++) out.push(svMotionPlace(A, el + (k - 0.5) * AHEAD_DT));
    return out;
  }
  // an export's places for its frame i of the places xs (a video's, one a frame): the midpoints of its frames,
  // SV_PAT_WIN steps either side, as a motion's nominal frames (svPatPlaces); past the ends, its end places, no change
  function svPatRun(xs, i) {
    const at = (j) => xs[Math.max(0, Math.min(xs.length - 1, j))], out = [];
    for (let k = -SV_PAT_WIN; k <= SV_PAT_WIN + 1; k++) out.push((at(i + k - 1) + at(i + k)) / 2);
    return out;
  }
  // the change of the finest pattern level, in its cells, of a value c changed by dc in the style: the Tiles' and
  // Contours' (ln |c| and arg c in sectors), Modulus's (log2 |c|), Grid's (Re and Im over the grid step); null for a
  // style with no pattern to fade
  function svPatCells(c, dc) {
    const q = CX.div(dc, c), st = S.dc;
    if (st === 'enhanced' || st === 'modulus') {
      return Math.max(Math.abs(q.re), Math.abs(q.im)) * (S.sectors || 12) / (2 * Math.PI);
    }
    if (st === 'classic') return Math.abs(q.re) / Math.LN2;
    if (st === 'grid') return Math.max(Math.abs(dc.re), Math.abs(dc.im)) / dcGridStep();
    return null;
  }
  // svPatMove for the frame drawn now on pane at bt (svBetween's), drawn at the hold's place hold (or null)
  function svPatAt(pane, bt, hold) {
    const t0 = performance.now();
    svPatMove = 0;
    // (a throw leaves the frame exact, and the frame drawn: the error is logged)
    try { svPatMove = svPatMoveAt(pane, bt, hold); } catch (e) { console.error('steps view pattern fade', e); }
    svPatMs = performance.now() - t0;
    if (svPatMove) queueMicrotask(() => { svPatMove = 0; });
  }
  // the motion svPatAt sets: 0 for no fade. A frame on a plane the motion passes through (not the plane it stops at,
  // A.to) reads the motion of the glide frame drawn before it, svPatKept, one of the same chain on a step into that
  // plane or out of it, at a place between the frame's first place (xs[0]) and its own: so it weighs the pattern as the
  // glide frames either side of it do (its own steps, across the plane, read less where the glide turns there). With no
  // such frame (one drawn ahead out of order, the probe's timed frame), and on the plane the motion stops at, it reads
  // 0, as the frames before a rest frame come to 0 (the cap)
  function svPatMoveAt(pane, bt, hold) {
    const xs = svPatPlaces(hold), n = xs.length - 1;
    if (!SV_PAT_FADE || svPatOff) return 0;
    if (!xs.some((p, k) => k < n && p !== xs[k + 1]) || svPatCells(C(1, 0), C(0, 0)) === null) return 0;
    const rest = bt.u <= SV_REST_U || bt.b === bt.a, sig = chainSig[nSteps()];
    const x = SV.g.x, A = svMotion(), k0 = svPatKept;
    const passed = rest && !(A && Math.abs(x - A.to) <= SV_REST_U) && !!k0 && k0.sig === sig
      && (k0.b === bt.a || k0.b === bt.b) && (k0.x - xs[0]) * (x - k0.x) > 0;
    const out = !rest ? svPatPoints(pane, bt, xs) : passed ? [k0.m] : [];
    // (the steps with no change nearest the frame's, either way)
    const still = xs.slice(0, n).map((p, k) => (p === xs[k + 1] ? Math.abs(k - SV_PAT_WIN) : Infinity));
    // (under a quarter cell the weight is 1 whatever the motion: 0 then, so a slow frame sets no uniform of its own)
    const cap = 0.25 + Math.max(0, Math.min(...still) - 2) * SV_PAT_SLOPE;
    const m0 = out.length ? Math.min(out.sort((p, q) => p - q)[(out.length - 1) >> 1], cap) : 0, m = m0 > 0.25 ? m0 : 0;
    if (!rest) svPatKept = { b: bt.b, sig, x, m };
    return m;
  }
  // the changes of a glide frame's points (SV_PAT_PTS) over the steps of the places xs, each the most over the steps of
  // its step's change, less |j| SV_PAT_SLOPE; none for a frame the estimate cannot read
  function svPatPoints(pane, bt, xs) {
    const n = xs.length - 1;
    if (isDeriv(bt.b)) return [];
    // (the inverse paths the frame draws by, svHomPaths: kept for the frame, which its hold test read before it, so
    // reading them here changes nothing the frame draws; the first shape's, the whole plane's Everywhere)
    const hp = svHomPaths(bt.b, bt.u, svSpanPaths(bt)).h, kp = hp && hp.paths[0];
    // (a plan with a NEWT op: its roots are seeded by the GPU's roots pass, which the CPU twin does not have)
    if (!kp || !kp.plan || !kp.prep || kp.plan.ops.some((o) => o.kind === 'NEWT')) return [];
    // (each place's map once: the steps share their ends, and places past the motion's ends repeat)
    const byX = new Map(), Fs = xs.map((p) => byX.get(p) || byX.set(p, svBetween(p).F).get(p));
    const G = stageF(svT()), v = pane.view, pw = pane.w / v.s, ph = pane.h / v.s, out = [];
    for (const [fx, fy] of SV_PAT_PTS) {
      const at0 = C(v.cx + (fx - 0.5) * pw, v.cy - (fy - 0.5) * ph);
      const e = Inverse.enumerate(
        kp.plan, kp.prep, at0, 1 / (v.s * pane.dpr), { K: 1, B: 3, leaves: false }).entries[0];
      if (!e || !e.lf || !CX.isFin(e.z)) continue;
      // (Jw: dz for a change dw at the point; Gw: the colour value's change for dz)
      const z = e.z, J = e.lf.J, h = 1e-7 * (1 + CX.abs(z));
      const Jw = (q) => C(J[0] * q.re + J[1] * q.im, J[2] * q.re + J[3] * q.im);
      const c = G(z), gx = CX.sub(G(C(z.re + h, z.im)), c), gy = CX.sub(G(C(z.re, z.im + h)), c);
      const Gw = (q) => C((gx.re * q.re + gy.re * q.im) / h, (gx.im * q.re + gy.im * q.im) / h);
      const wide = Math.max(svPatCells(c, Gw(Jw(C(pw, 0)))), svPatCells(c, Gw(Jw(C(0, ph)))));
      if (!(wide > 0 && Number.isFinite(wide))) continue;
      const at = new Map(), Pz = Fs.map((F) => at.get(F) || at.set(F, F(z)).get(F));
      let most = 0;
      for (let k = 0; k < n; k++) {
        if (xs[k] === xs[k + 1]) continue;
        const m = svPatCells(c, Gw(Jw(CX.sub(Pz[k], Pz[k + 1])))) / Math.min(1, wide);
        if (Number.isFinite(m)) most = Math.max(most, Math.min(0.5, m) - Math.abs(k - SV_PAT_WIN) * SV_PAT_SLOPE);
      }
      out.push(most);
    }
    return out;
  }
