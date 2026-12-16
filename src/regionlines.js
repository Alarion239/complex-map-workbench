// @ts-check
'use strict';
// The settle-time line refinement of the regions (SPEC 9.1: Region.Lines), a factory region.js calls, with the names
// of region.js it reads (each declared before that point); region.js takes Lines and defaultsFor back.
const RegionLines = (host) => {
  const { NOPACE, REACH, REF_RATIO, TAIL_LIM, clipLine, drain, expandBox, sampleCurveGen } = host;
  const { C } = CX;

  // ---------- settle-time line refinement (SPEC 9.1) ----------
  // Lines.refine(curves, F, sing, caps) -> polylines (Float64Array [x0, y0, x1, y1, ...] in source space), for the
  // line renderer (createLines), built on settle only; motion frames keep sampleCurve's samples.
  // - F: the CPU stage map(s) the lines are drawn under (one function or a list). Long curves with c.reach (curvesOf
  //   with {reach: 'sphere'}) continue their tails until every map leaves TAIL_LIM or every image stops moving (float32
  //   resolution); formula contours with c.outer that
  //   end on an open side of the stretched mesh's outer box continue as rays along their last segment (same reach).
  // - sing: [{z}] the chain's singular points (Inverse.singular, nearest the window first), or null: then the curve is
  //   scanned under F[0] (float64, at most caps.maxEval evaluations): a non-finite value or a jump (midpoint deviation
  //   over 0.25 x chord) is located by 40 bisection steps and becomes a singular point.
  // - A singular point p within one sample step of a curve segment gets samples at distances d_k = step * REF_RATIO^-k on
  //   both sides along the curve, down to 1e-30 R (R: the window's half-diagonal; on a straight curve computed from
  //   p's foot, so far below the coordinates' own size near 0; also not below float32 resolution of the GPU's
  //   origin-relative positions, caps.origin). p itself is excluded: a curve through p is split there (its two sides
  //   map to different places: two circles of z^i, a pole's two ends at infinity), one off p keeps its samples down to
  //   a tenth of its distance. At most caps.maxInsert samples per curve, in the order of sing (distance to the window).
  // caps: {win, origin: [x, y], maxInsert (8192), maxEval (2048)}
  const Lines = (() => {
    const RATIO = REF_RATIO, LN_R = Math.log(RATIO), EPS = 2.220446049250313e-16;
    const add = (a, b) => C(a.re + b.re, a.im + b.im);
    const boxDist = (b, z) => Math.hypot(Math.max(b.x0 - z.re, 0, z.re - b.x1), Math.max(b.y0 - z.im, 0, z.im - b.y1));
    const fin = (w) => !!w && Number.isFinite(w.re) && Number.isFinite(w.im);
    // A fresh run stop: fed the samples of a run in order (a tail past FAR toward the reach end, or the
    // samples inserted toward a singular point), it returns true once every map is done with the run (the sample just
    // fed is kept as the run's last). A map is done for good once
    // - its image left TAIL_LIM (float32 drops the pieces) or is not finite;
    // - its image has stopped moving (3 steps in a row under float32 resolution of the image: a Mobius map toward the
    //   image of infinity, exp toward 0);
    // - its image has wrapped: the image chords have turned by more than WRAP since the run began (z^i along a ray
    //   traces |w| = const once per 2 pi of ln|z|: later turns only draw the same circle again).
    // seed: the run's starting point (the FAR end of a tail), so the first step is judged too.
    const WRAP = 2.5 * Math.PI;
    const runStop = (Fs) => (seed) => {
      const st = Fs.map(() => ({ w: null, dir: NaN, turn: 0, still: 0, done: false }));
      const feed = (z) => {
        let all = true;
        Fs.forEach((F, i) => {
          const m = st[i];
          if (m.done) return;
          const w = F(z);
          if (!fin(w) || !(Math.abs(w.re) <= TAIL_LIM && Math.abs(w.im) <= TAIL_LIM)) { m.done = true; return; }
          const p = m.w;
          if (p) {
            const dx = w.re - p.re, dy = w.im - p.im, ch = Math.hypot(dx, dy);
            m.still = ch <= 1.2e-7 * Math.max(Math.hypot(w.re, w.im), 1e-12) ? m.still + 1 : 0;
            if (ch > 0) {
              const dir = Math.atan2(dy, dx);
              if (dir === dir && m.dir === m.dir) { let a = dir - m.dir; a -= 2 * Math.PI * Math.round(a / (2 * Math.PI)); m.turn += Math.abs(a); }
              m.dir = dir;
            }
          }
          m.w = w;
          if (m.still >= 3 || m.turn > WRAP) m.done = true;
          else all = false;
        });
        return all;
      };
      if (seed) feed(seed);
      return feed;
    };
    const tailStop = runStop;
    // the image of the segment za-zb under F is not resolved by its two ends: the midpoint's image is off the chord's
    // midpoint by more than 0.25 x chord (the jump scan's test); a non-finite image counts as resolved here (a pole or
    // an overflow is the other stops' business)
    function unresolved(F, za, zb) {
      const wa = F(za), wb = F(zb), wm = F(C((za.re + zb.re) / 2, (za.im + zb.im) / 2));
      if (!fin(wa) || !fin(wb) || !fin(wm)) return false;
      const ch = Math.hypot(wb.re - wa.re, wb.im - wa.im), dev = Math.hypot(wm.re - (wa.re + wb.re) / 2, wm.im - (wa.im + wb.im) / 2);
      return dev > 0.25 * ch && dev > 1e-9 * Math.max(Math.hypot(wa.re, wa.im), Math.hypot(wb.re, wb.im), Math.hypot(wm.re, wm.im));
    }
    // A long curve (line, ray, half-plane boundary) whose image is not resolved by its samples far out (exp of a
    // vertical line, sin and cos: the samples land at unrelated angles of a periodic image and draw chords across it)
    // ends where the run of unresolved segments begins: walking out from the window, the first 3 segments in a row
    // that are unresolved under every map, both ends outside expandBox(win, CUT_BOX). A single unresolved segment (a
    // pole crossed far out: the image continues on the other side) is kept.
    const CUT_BOX = 4;
    function* cutUnresolved(pts, Fs, win, pc) {
      const n = pts.length / 2;
      if (!Fs.length || n < 4) return pts;
      const box = expandBox(win, CUT_BOX), cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2;
      const P = (i) => C(pts[2 * i], pts[2 * i + 1]);
      const out = (i) => { const x = pts[2 * i], y = pts[2 * i + 1]; return x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1; };
      let m = 0, best = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.hypot(pts[2 * i] - cx, pts[2 * i + 1] - cy); if (d < best) { best = d; m = i; } }
      const bad = (i, j) => out(i) && out(j) && Fs.every((F) => unresolved(F, P(i), P(j)));
      // the last kept index walking from m in direction sgn
      const walk = function* (sgn) {
        let run = 0;
        for (let i = m; sgn > 0 ? i + 1 < n : i > 0; i += sgn) {
          if (bad(i, i + sgn)) { if (++run >= 3) return i - sgn * 2; } else run = 0;
          if (pc.due()) yield;
        }
        return sgn > 0 ? n - 1 : 0;
      };
      const hi = yield* walk(1), lo = yield* walk(-1);
      if (lo === 0 && hi === n - 1) return pts;
      return pts.slice(2 * lo, 2 * hi + 2);
    }
    // A kept segment with an end outside the window whose image bends within it is halved until, under every
    // map, each piece's image midpoint is within BEND of its chord: the GPU draws a segment as 8 straight pieces, so a
    // geometric tail step of exp along a vertical line (up to 1.8 rad of the unit circle) drew chords up to 1 px inside
    // the circle at 150 px per unit (curves exp_imag_axis). Only segments the cut test calls resolved under
    // every map are halved (one it keeps unresolved is a pole crossed far out); at most FAR_DEPTH halvings per segment
    // and FAR_EVAL map evaluations per curve. Inside the window today's samples (diag / 700) are kept as they are.
    const BEND = 1 / 32, FAR_DEPTH = 6, FAR_EVAL = 8192;
    function* resolveFar(pts0, Fs, win, pc) {
      if (!Fs.length || pts0.length < 4) return pts0;
      const pts = yield* wrapCut(pts0, Fs, win, pc), n = pts.length / 2;
      let ev = 0;
      const img = (x, y) => { ev += Fs.length; const z = C(x, y); return Fs.map((F) => F(z)); };
      const inWin = (x, y) => x >= win.x0 && x <= win.x1 && y >= win.y0 && y <= win.y1;
      // 1: halve, 0: drawn as it is
      const bent = (A, B, M) => {
        let any = false;
        for (let i = 0; i < A.length; i++) {
          const a = A[i], b = B[i], m = M[i];
          if (!fin(a) || !fin(b) || !fin(m)) return false;
          const ch = Math.hypot(b.re - a.re, b.im - a.im), dev = Math.hypot(m.re - (a.re + b.re) / 2, m.im - (a.im + b.im) / 2);
          if (dev > 0.25 * ch) return false;
          if (dev > BEND * ch && dev > 1e-9 * Math.max(Math.hypot(a.re, a.im), Math.hypot(b.re, b.im), Math.hypot(m.re, m.im))) any = true;
        }
        return any;
      };
      const out = [pts[0], pts[1]];
      let changed = false, Wa = img(pts[0], pts[1]);
      const split = function* (ax, ay, A, bx, by, B, depth) {
        if (depth < FAR_DEPTH && ev < FAR_EVAL) {
          const mx = (ax + bx) / 2, my = (ay + by) / 2, M = img(mx, my);
          if (pc.due()) yield;
          if (bent(A, B, M)) { changed = true; yield* split(ax, ay, A, mx, my, M, depth + 1); yield* split(mx, my, M, bx, by, B, depth + 1); return; }
        }
        out.push(bx, by);
      };
      for (let i = 0; i + 1 < n; i++) {
        const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2], by = pts[2 * i + 3];
        if (inWin(ax, ay) && inWin(bx, by)) { out.push(bx, by); Wa = null; continue; }
        const A = Wa || img(ax, ay), B = img(bx, by);
        yield* split(ax, ay, A, bx, by, B, 0);
        Wa = B;
        if (pc.due()) yield;
      }
      return changed ? new Float64Array(out) : pts;
    }
    // walking out of the window on each side, the samples end once the image has turned by WRAP under every map past
    // expandBox(win, CUT_BOX) (the run stop's rule: exp along a vertical line draws the unit circle again and again, 8 more turns in its
    // tails); what follows draws the same curve again
    function* wrapCut(pts, Fs, win, pc) {
      const n = pts.length / 2, box = expandBox(win, CUT_BOX);   // (never inside the cut test's box)
      const inWin = (i) => { const x = pts[2 * i], y = pts[2 * i + 1]; return x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1; };
      const cx = (win.x0 + win.x1) / 2, cy = (win.y0 + win.y1) / 2;
      let m = 0, best = Infinity;
      for (let i = 0; i < n; i++) { const d = Math.hypot(pts[2 * i] - cx, pts[2 * i + 1] - cy); if (d < best) { best = d; m = i; } }
      const walk = function* (sgn) {
        const st = Fs.map(() => ({ w: null, dir: NaN, turn: 0 }));
        for (let i = m; sgn > 0 ? i < n : i >= 0; i += sgn) {
          const z = C(pts[2 * i], pts[2 * i + 1]), out = !inWin(i);
          let all = true;
          Fs.forEach((F, k) => {
            const q = st[k], w = F(z);
            if (!fin(w)) { q.w = null; q.dir = NaN; all = false; return; }
            if (q.w && out) {
              const dx = w.re - q.w.re, dy = w.im - q.w.im;
              if (dx || dy) { const dir = Math.atan2(dy, dx); if (q.dir === q.dir) { let a = dir - q.dir; a -= 2 * Math.PI * Math.round(a / (2 * Math.PI)); q.turn += Math.abs(a); } q.dir = dir; }
            } else if (!out) { q.turn = 0; q.dir = NaN; }
            q.w = w;
            if (!(q.turn > WRAP)) all = false;
          });
          if (all) return i;
          if (pc.due()) yield;
        }
        return sgn > 0 ? n - 1 : 0;
      };
      const hi = yield* walk(1), lo = yield* walk(-1);
      return lo === 0 && hi === n - 1 ? pts : pts.slice(2 * lo, 2 * hi + 2);
    }
    // the smallest offset along u from q that float32 still separates from q in origin-relative GPU coordinates
    function f32Floor(q, u, o) {
      if (!o) return 0;
      let m = Infinity;
      const dx = Math.abs(q.re - o[0]), dy = Math.abs(q.im - o[1]);
      if (Math.abs(u.re) > 1e-12) m = Math.min(m, dx * 1.2e-7 / Math.abs(u.re));
      if (Math.abs(u.im) > 1e-12) m = Math.min(m, dy * 1.2e-7 / Math.abs(u.im));
      return Number.isFinite(m) ? m : 0;
    }
    // a formula contour that ends on an open side of the mesh's outer box continues as a ray (its last segment's
    // direction) toward the reach box, with geometric spacing and the tail stop
    function* rayEnds(pts, c, win, mk, pc) {
      const ob = c.outer, op = c.openSides || {}, tol = 2 * (c.cell || 0) + 1e-9 * Math.max(ob.x1 - ob.x0, ob.y1 - ob.y0);
      const onOpen = (z) => (op.x0 && Math.abs(z.re - ob.x0) <= tol) || (op.x1 && Math.abs(z.re - ob.x1) <= tol) || (op.y0 && Math.abs(z.im - ob.y0) <= tol) || (op.y1 && Math.abs(z.im - ob.y1) <= tol);
      const n = pts.length / 2;
      if (n < 2) return pts;
      const P = (i) => C(pts[2 * i], pts[2 * i + 1]);
      const ray = function* (e, prev) {
        const d = CX.sub(e, prev), h0 = CX.abs(d), stop = mk ? mk(e) : null;
        if (!(h0 > 0)) return [];
        const u = CX.scale(d, 1 / h0), cl = clipLine(e, u, expandBox(win, REACH), 0);
        if (!cl) return [];
        const tEnd = CX.abs(CX.sub(cl[1], e)), out = [];
        let t = 0, h = h0;
        for (let i = 0; i < 4000; i++) {
          h *= RATIO; t += h;
          if (t >= tEnd) { out.push(cl[1]); break; }
          const z = add(e, CX.scale(u, t));
          out.push(z);
          if (stop && stop(z)) break;
          if (pc.due()) yield;
        }
        return out;
      };
      const head = onOpen(P(0)) ? (yield* ray(P(0), P(1))).reverse() : [];
      const tailP = onOpen(P(n - 1)) ? yield* ray(P(n - 1), P(n - 2)) : [];
      if (!head.length && !tailP.length) return pts;
      const out = new Float64Array(pts.length + 2 * (head.length + tailP.length));
      let k = 0;
      for (const z of head) { out[k++] = z.re; out[k++] = z.im; }
      out.set(pts, k); k += pts.length;
      for (const z of tailP) { out[k++] = z.re; out[k++] = z.im; }
      return out;
    }
    // the jump scan of an ineligible chain: located singular points [{z, on: true, w (bracket width)}]
    const jumpScan = (pts, F, maxEval) => drain(jumpScanGen(pts, F, maxEval, NOPACE));
    function* jumpScanGen(pts, F, maxEval, pc) {
      const n = pts.length / 2;
      if (n < 2 || !F) return [];
      let ev = 0;
      const at = (u) => { const i = Math.min(n - 2, Math.max(0, Math.floor(u))), f = u - i; return C(pts[2 * i] + f * (pts[2 * i + 2] - pts[2 * i]), pts[2 * i + 1] + f * (pts[2 * i + 3] - pts[2 * i + 1])); };
      const Fz = (u) => { ev++; return F(at(u)); };
      const stride = Math.max(1, Math.ceil((n - 1) / Math.max(1, Math.floor(maxEval / 3))));
      const us = [];
      for (let u = 0; u < n - 1; u += stride) us.push(u);
      us.push(n - 1);
      const W = [];
      for (const u of us) { W.push(Fz(u)); if (pc.due()) yield; }
      const found = [];
      for (let k = 0; k + 1 < us.length && ev < maxEval; k++) {
        let u0 = us[k], u1 = us[k + 1], w0 = W[k], w1 = W[k + 1];
        const um = (u0 + u1) / 2, wm = Fz(um);
        let bad = !fin(w0) || !fin(w1) || !fin(wm);
        const chord = bad ? 0 : Math.hypot(w1.re - w0.re, w1.im - w0.im);
        if (!bad) bad = Math.hypot(wm.re - (w0.re + w1.re) / 2, wm.im - (w0.im + w1.im) / 2) > 0.25 * chord && chord > 0;
        if (pc.due()) yield;
        if (!bad || ev + 40 > maxEval) continue;
        // 40 bisection steps toward the half with the non-finite value or the larger change
        const big = (a, b) => (!fin(a) || !fin(b) ? Infinity : Math.hypot(b.re - a.re, b.im - a.im));
        let a0 = u0, a1 = u1, wa = w0, wb = w1;
        for (let it = 0; it < 40; it++) {
          const m = (a0 + a1) / 2, w = Fz(m);
          if (big(wa, w) >= big(w, wb)) { a1 = m; wb = w; } else { a0 = m; wa = w; }
          if (pc.due()) yield;
        }
        // a real jump keeps a large change (or a non-finite value) over the final bracket; a smooth bend does not
        const jump = big(wa, wb);
        if (!(jump > 0.25 * Math.max(chord, 1e-300)) && Number.isFinite(jump)) continue;
        const za = at(a0), zb = at(a1);
        found.push({ z: C((za.re + zb.re) / 2, (za.im + zb.im) / 2), on: true, w: Math.hypot(zb.re - za.re, zb.im - za.im) });
      }
      return found;
    }
    // insertion on a straight polyline (lines, rays, segments, polygons, formula contours): per segment, the inserted
    // points with their order keys (offset of p's foot in the segment, signed distance); breaks where a curve passes p
    function* insertStraight(pts, sps, caps) {
      const pc = caps.pc || NOPACE;
      const n = pts.length / 2;
      const P = (i) => C(pts[2 * i], pts[2 * i + 1]);
      const segs = [];
      for (let i = 0; i + 1 < n; i++) {
        const a = P(i), b = P(i + 1), d = CX.sub(b, a), h = CX.abs(d);
        segs.push({ a, b, h, u: h > 0 ? CX.scale(d, 1 / h) : C(1, 0) });
      }
      const ins = segs.map(() => []);
      const drop = new Uint8Array(n);
      let budget = caps.maxInsert;
      for (const sp of sps) {
        if (budget <= 1) break;
        const { j, p } = sp, sg = segs[j];
        let tq = (p.re - sg.a.re) * sg.u.re + (p.im - sg.a.im) * sg.u.im;
        const on = sp.on || sp.d <= 8 * EPS * (Math.abs(p.re) + Math.abs(p.im) + CX.abs(sg.a) + CX.abs(sg.b)) + 1e-300;
        const tol = 8 * EPS * (Math.abs(p.re) + Math.abs(p.im) + CX.abs(sg.a)) + 1e-300;
        let at = 0;                                   // 0 inside, 1 at the segment's start, 2 at its end
        if (tq <= tol) { tq = 0; at = 1; } else if (tq >= sg.h - tol) { tq = sg.h; at = 2; }
        const q = at === 1 ? sg.a : at === 2 ? sg.b : add(sg.a, CX.scale(sg.u, tq));
        const d0 = Math.min(sg.h, sp.lim);
        const lo = Math.max(1e-30 * caps.R, on ? (sp.w || 0) : sp.d / 10, f32Floor(q, sg.u, caps.origin));
        if (!(d0 > lo)) continue;
        const K = Math.min(Math.floor(Math.log(d0 / lo) / LN_R), Math.floor(budget / 2) - 1);
        if (K < 0) continue;
        budget -= 2 * (K + 1);
        if (on) {
          if (at === 1) drop[j] = 1; else if (at === 2) drop[j + 1] = 1;
          else ins[j].push({ tb: tq, sub: 0, brk: true });
        }
        for (const sgn of [-1, 1]) {
          // the run toward p ends once every map is done with it (its image wrapped, stopped moving or left TAIL_LIM)
          const stop = caps.stop ? caps.stop() : null;
          for (let k = 0, dk = d0; k <= K; k++, dk /= RATIO) {
            // inside segment j: keyed by p's foot and the signed distance (exact order however small dk is)
            const room = sgn < 0 ? tq : sg.h - tq;
            if (dk < room) {
              const z = add(q, CX.scale(sg.u, sgn * dk));
              ins[j].push({ tb: tq, sub: sgn * dk, z });
              if (stop && stop(z)) break;
              if (pc.due()) yield;
              continue;
            }
            if (dk === room) continue;               // the vertex itself
            // past it: walk the polyline (corners followed), keyed by the offset in that segment
            let rem = dk - room, i = j + sgn;
            while (i >= 0 && i < segs.length && rem > segs[i].h) { rem -= segs[i].h; i += sgn; }
            if (i < 0 || i >= segs.length || rem === segs[i].h) continue;
            const s2 = segs[i];
            const tb = sgn < 0 ? s2.h - rem : rem;
            const z = sgn < 0 ? add(s2.b, CX.scale(s2.u, -rem)) : add(s2.a, CX.scale(s2.u, rem));
            ins[i].push({ tb, sub: 0, z });
            if (stop && stop(z)) break;
            if (pc.due()) yield;
          }
        }
      }
      // assemble, with breaks
      const out = [];
      let cur = [];
      const flush = () => { if (cur.length >= 4) out.push(cur); cur = []; };
      const put = (z) => { const L = cur.length; if (L && cur[L - 2] === z.re && cur[L - 1] === z.im) return; cur.push(z.re, z.im); };
      for (let i = 0; i < n; i++) {
        if (drop[i]) flush(); else put(P(i));
        if (i < segs.length && ins[i].length) {
          ins[i].sort((x, y) => x.tb - y.tb || x.sub - y.sub);
          for (const e of ins[i]) { if (e.brk) flush(); else put(e.z); }
        }
      }
      flush();
      return out;
    }
    // insertion on a smooth parametric curve (circles, arcs): in its parameter, uniform samples i / n as today
    function* insertParam(c, n, sps, caps) {
      const pc = caps.pc || NOPACE;
      const ss = [];
      for (let i = 0; i <= n; i++) ss.push({ s: i / n });
      let budget = caps.maxInsert;
      const closed = !!c.closed;
      for (const sp of sps) {
        if (budget <= 1) break;
        const { j, p } = sp;
        // p's foot: a ternary search of |f(s) - p| around the nearest chord
        let s0 = (j - 1) / n, s1 = (j + 2) / n;
        if (!closed) { s0 = Math.max(0, s0); s1 = Math.min(1, s1); }
        const g = (s) => { const z = c.f(s); return Math.hypot(z.re - p.re, z.im - p.im); };
        for (let it = 0; it < 80; it++) { const m1 = s0 + (s1 - s0) / 3, m2 = s1 - (s1 - s0) / 3; if (g(m1) <= g(m2)) s1 = m2; else s0 = m1; }
        let sp0 = (s0 + s1) / 2;
        const dist0 = g(sp0), e = 1e-7 / n, z1 = c.f(sp0 + e), z0 = c.f(sp0 - e);
        const speed = Math.hypot(z1.re - z0.re, z1.im - z0.im) / (2 * e);
        if (!(speed > 0)) continue;
        const on = sp.on || dist0 <= 1e-12 * (CX.abs(p) + caps.R);
        const d0 = Math.min(sp.h, sp.lim);
        const lo = Math.max(1e-30 * caps.R, on ? (sp.w || 0) : dist0 / 10, 4 * EPS * (Math.abs(sp0) + 1) * speed);
        if (!(d0 > lo)) continue;
        const K = Math.min(Math.floor(Math.log(d0 / lo) / LN_R), Math.floor(budget / 2) - 1);
        if (K < 0) continue;
        budget -= 2 * (K + 1);
        if (closed) sp0 = ((sp0 % 1) + 1) % 1;
        // (inserted parameters of a closed curve wrap around; the regular samples keep 0 and 1)
        const wrap = (s) => (closed ? (s < 0 ? s + 1 : s > 1 ? s - 1 : s) : s);
        for (const sgn of [-1, 1]) {
          const stop = caps.stop ? caps.stop() : null;
          for (let k = 0, dk = d0; k <= K; k++, dk /= RATIO) {
            const s1 = wrap(sp0 + sgn * dk / speed);
            ss.push({ s: s1 });
            if (stop && stop(c.f(s1))) break;
            if (pc.due()) yield;
          }
        }
        if (on) ss.push({ s: sp0, brk: true });
      }
      const valid = ss.filter((e) => e.brk || (e.s >= 0 && e.s <= 1));
      valid.sort((x, y) => x.s - y.s || (x.brk ? 1 : 0) - (y.brk ? 1 : 0));
      // (each polyline carries its samples' parameters as .ss, for bendSplit)
      const out = [];
      let cur = /** @type {any} */ ([]), curS = [], lastS = NaN;
      const flush = () => { if (cur.length >= 4) { cur.ss = curS; out.push(cur); } cur = []; curS = []; lastS = NaN; };
      for (let i = 0; i < valid.length; i++) {
        const e = valid[i];
        if (e.brk) {
          // drop the samples at p itself, then split
          while (cur.length && lastS === e.s) { cur.length -= 2; curS.length -= 1; lastS = NaN; }
          flush();
          // skip samples equal to p's parameter after the break
          while (i + 1 < valid.length && valid[i + 1].s === e.s && !valid[i + 1].brk) i++;
          continue;
        }
        if (e.s === lastS) continue;
        const z = c.f(e.s);
        cur.push(z.re, z.im); curS.push(e.s); lastS = e.s;
      }
      flush();
      // a closed curve split somewhere: join its last piece to its first (they meet where the loop started)
      if (closed && out.length >= 2 && valid.some((e) => e.brk)) {
        const last = out.pop(), first = out.shift(), joined = last.concat(first.slice(2));
        joined.ss = last.ss.concat(first.ss.slice(1));
        out.unshift(joined);
      }
      return out;
    }
    // the singular points within one sample step of the polyline: [{p, j (nearest segment), d, h, lim}], in sing order
    function nearPoints(pts, sing, R) {
      const n = pts.length / 2, out = [];
      if (n < 2) return out;
      let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity, hmax = 0;
      for (let i = 0; i < n; i++) { const x = pts[2 * i], y = pts[2 * i + 1]; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
      for (let i = 0; i + 1 < n; i++) hmax = Math.max(hmax, Math.hypot(pts[2 * i + 2] - pts[2 * i], pts[2 * i + 3] - pts[2 * i + 1]));
      const seen = [];
      for (const e of sing) {
        const p = e.z;
        // one entry per location (a branch point that is also an accumulation point: z^i at 0)
        if (fin(p) && seen.some((q) => Math.hypot(q.re - p.re, q.im - p.im) <= 1e-12 * (1 + Math.abs(p.re) + Math.abs(p.im)))) continue;
        if (fin(p)) seen.push(p);
        if (!fin(p) || p.re < bx0 - hmax || p.re > bx1 + hmax || p.im < by0 - hmax || p.im > by1 + hmax) continue;
        let best = Infinity, bj = -1;
        for (let i = 0; i + 1 < n; i++) {
          const ax = pts[2 * i], ay = pts[2 * i + 1], bx = pts[2 * i + 2], by = pts[2 * i + 3];
          const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
          let t = L2 > 0 ? ((p.re - ax) * dx + (p.im - ay) * dy) / L2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const dd = Math.hypot(p.re - ax - t * dx, p.im - ay - t * dy);
          if (dd < best) { best = dd; bj = i; }
        }
        if (bj < 0) continue;
        const h = Math.hypot(pts[2 * bj + 2] - pts[2 * bj], pts[2 * bj + 3] - pts[2 * bj + 1]);
        if (!(best <= h) && !e.on) continue;
        out.push({ p, j: bj, d: best, h, on: !!e.on, w: e.w || 0, lim: Infinity });
      }
      // neighbouring points share the room between them (their sample runs do not overlap)
      for (const a of out) for (const b of out) if (a !== b) { const dd = Math.hypot(a.p.re - b.p.re, a.p.im - b.p.im); if (dd / 2 < a.lim) a.lim = dd / 2; }
      return out.filter((a) => a.lim > 0);
    }
    // Dash arc lengths for createLines' segment order: per segment, the arc length of the polyline's image
    // under F at the segment start and the segment's image length. A long polyline (a sample farther than LONG_R x R
    // from c: lines, rays, half-plane boundaries, formula contours to the mesh's outer box) is measured from an anchor
    // near the view, the point of the polyline nearest c (the window centre) in the source, not its first
    // sample: reach tails start up to 1e19 (image) or 1e28 (source) away, where float32 does not resolve a dash
    // period. The anchor is a source point, the same for today's samples and the refined ones (they agree near the
    // view), so the dash phase does not move when the refined samples are swapped in. A bounded polyline keeps today's
    // origin, its first sample. R: the window's half-diagonal. -> Float32Array [arc0, len0, arc1, len1, ...]
    const LONG_R = 50;
    function arcs(polys, F, c, R) {
      let n = 0;
      for (const p of polys) n += Math.max(0, p.length / 2 - 1);
      const data = new Float32Array(2 * n);
      let o = 0;
      for (const p of polys) {
        const m = p.length / 2;
        if (m < 2) continue;
        const acc = new Float64Array(m - 1), len = new Float64Array(m - 1);
        let pw = F(C(p[0], p[1]));
        if (!fin(pw)) pw = null;
        let bj = 0, bt = 0, best = Infinity;
        for (let i = 1; i < m; i++) {
          const w = F(C(p[2 * i], p[2 * i + 1])), ok = fin(w);
          len[i - 1] = ok && pw ? Math.hypot(w.re - pw.re, w.im - pw.im) : 0;
          pw = ok ? w : null;
          // the source point nearest c on this segment
          const ax = p[2 * i - 2], ay = p[2 * i - 1], dx = p[2 * i] - ax, dy = p[2 * i + 1] - ay, L2 = dx * dx + dy * dy;
          let t = L2 > 0 ? ((c[0] - ax) * dx + (c[1] - ay) * dy) / L2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = Math.hypot(c[0] - ax - t * dx, c[1] - ay - t * dy);
          if (d < best) { best = d; bj = i - 1; bt = t; }
        }
        let far = 0;
        for (let i = 0; i < m; i++) far = Math.max(far, Math.abs(p[2 * i] - c[0]), Math.abs(p[2 * i + 1] - c[1]));
        if (!(far > LONG_R * R)) { bj = 0; bt = 0; }
        // accumulated outward from the anchor (a sum from the far end would lose the view's lengths in float64 too)
        acc[bj] = -bt * len[bj];
        for (let i = bj + 1; i < m - 1; i++) acc[i] = acc[i - 1] + len[i - 1];
        for (let i = bj - 1; i >= 0; i--) acc[i] = acc[i + 1] - len[i];
        for (let i = 0; i < m - 1; i++) { data[o++] = acc[i]; data[o++] = len[i]; }
      }
      return data;
    }
    // ---------- stretch-adaptive splits ----------
    // A polyline's segment is drawn as caps.bend.M GPU pieces of its image under each map in Fs. Its stray, per map and
    // at that map's own scale, is the farthest the image at a piece's 1/4, 1/2 and 3/4 points lies from the piece's
    // chord, in device px of the pane the map is drawn on (caps.bend.views[i]: {px, dpr, x0, x1, y0, y1, cost, per}: px
    // per unit, the pane's device pixel ratio and window grown by a margin, the cost of one evaluation of the map and
    // of each pass of a formula's loops it runs; null for a map not judged), over the pieces with a finite point in the
    // window; the segment's stray is the largest over the maps. Where such a piece has a point of no finite image it is
    // infinite, and where the GPU drops the piece as a jump (GPU_JUMP) it is the gap that leaves on the pane, the
    // piece's chord within the window: there the drawn curve stops on the pane. The first pass looks at each segment in
    // stages: one whose image cannot reach the window (its ends and midpoint grown by caps.bend.bent and
    // caps.bend.segK, as outlineM grows them) is not walked, nor one whose image at its own 1/4, 1/2 and 3/4 points is
    // within FLAT_PX of its chord, nor one bent as a parabola is (its midpoint within BEND_PX x M^2 / 4 of the chord,
    // and with caps.bend.guard both quarter points on the same side and within a factor of 2 of 3/4 of it, and the
    // offsets' second differences at the quarter points within half of that bound, so an inflection, a lopsided bend
    // or one at an end is walked). A loop wholly between two quarter points of a segment that passes these is not
    // seen: aliasing at the segment's own scale. The rest are queued, ranked by the larger of their quarter points'
    // largest offset and twice their largest second difference as a parabola's stray, and walked as they come up.
    // bendSplit splits the segment of largest stray of all of a curve's polylines at its middle, worst first, while
    // one strays more than BEND_PX. It leaves a segment shorter than LEAST x (|z| + R) as it is (a pole on the curve,
    // past what float32 can place). The curve's budget is caps.bend.maxCost; near a singular point (bySing, or a
    // short segment, hasShort) twice its first pass where it is more, at most caps.bend.maxCap, else maxCost is its cap
    // too, so a smooth curve sampled too coarsely for a pass within it stays as sampled. It stops, and the curve
    // counts in tally.capped, once it has spent that (the evaluations' costs summed, the loops' passes counted by
    // caps.bend.work), its shape's pool, caps.bend.maxTotal, or near a singular point caps.bend.maxSing, a pool apart
    // (its tally, caps.tally, holds what the shape's curves before it spent, tally.singCost of it near one) or
    // caps.maxInsert new samples, or once its worst stray has not halved over the last quarter of the budget (a stall:
    // more work buys little). A curve met with the shape's total spent is left as sampled; so is one whose first pass
    // cannot fit its cap (its segments' least evaluations), at no cost, counted in tally.skipped. All of it is counted
    // in evaluations, so the same work on every machine. chains: the curve's polylines, [{nodes: [{s, z}], at}],
    // at(a, b, f) the curve's point at fraction f from node a to node b, and its parameter, {s, z}. Returns the
    // polylines' points, in order, as Float64Arrays.
    const BEND_PX = 0.5, FLAT_PX = BEND_PX / 4, BEND_Q = [0.25, 0.5, 0.75], LEAST = 1e-7;
    // (GLR.drawLines' jump test, LINE_VS: a piece is not drawn where its midpoint's image is off its chord's by more
    // than GPU_JUMP of its length and GPU_JUMP_PX device px at dpr 1)
    const GPU_JUMP = 0.3, GPU_JUMP_PX = 0.75;
    // (the cut pass's events (bd.cut.ends): a crossing of the cut left unpaired between two maps costs EVENT_GAP
    // segments in their drops' alignment, and a drifted crossing's segment is split toward its jump at most EVENT_DEPTH
    // times, its jump's piece then 1/16 of it)
    const EVENT_GAP = 8, EVENT_DEPTH = 4;
    // (a curve with a segment shorter than 1/NEAR_SHORT of its polylines' median segment, one its sampler shortened
    // where the image stretches (by a pole, a branch point, a log's zero just off the curve), is near a singular point)
    const NEAR_SHORT = 3;
    // (a dropped segment bisected once whose halves' chords are both under CUT_HALF of its own is continuous)
    const CUT_HALF = 0.6;
    // (how GLR.drawLines draws a piece whose ends' images are p0 and p1 and its midpoint's pm, at px a unit and device
    // pixel ratio dpr: 0, drawn; else dropped by its jump test, LINE_VS's, the midpoint's image off the chord's by more
    // than GPU_JUMP of its length and GPU_JUMP_PX device px at dpr 1: 1 where it is continuous, both halves' chords
    // under CUT_HALF of its own, 2 where it is a jump)
    const cutJump = (p0, pm, p1, px, dpr) => {
      const ch = Math.hypot(p1.re - p0.re, p1.im - p0.im) * px;
      const gap = Math.hypot(pm.re - (p0.re + p1.re) / 2, pm.im - (p0.im + p1.im) / 2) * px;
      if (gap <= GPU_JUMP * ch + GPU_JUMP_PX * dpr) return 0;
      const half = Math.max(Math.hypot(pm.re - p0.re, pm.im - p0.im), Math.hypot(p1.re - pm.re, p1.im - pm.im)) * px;
      return half < CUT_HALF * ch ? 1 : 2;
    };
    const hasShort = (chains) => {
      const hs = chains.flatMap(({ nodes }) => nodes.slice(1)
        .map((e, i) => Math.hypot(e.z.re - nodes[i].z.re, e.z.im - nodes[i].z.im)));
      const med = hs.slice().sort((x, y) => x - y)[hs.length >> 1];
      return med > 0 && hs.some((h) => h < med / NEAR_SHORT);
    };
    function* bendSplit(chains, Fs, caps, tally, bySing) {
      const bd = caps.bend, M = bd.M, P = BEND_Q.length + 1, K = P * M, pc = caps.pc || NOPACE, QUAD_PX = BEND_PX * M * M / 4;
      const inView = (v, w) => w.re >= v.x0 && w.re <= v.x1 && w.im >= v.y0 && w.im <= v.y1;
      // (the length of the chord a b within view v's window: Liang-Barsky)
      const clipped = (a, b, v) => {
        const dx = b.re - a.re, dy = b.im - a.im;
        let t0 = 0, t1 = 1;
        for (const [p, q] of [[-dx, a.re - v.x0], [dx, v.x1 - a.re], [-dy, a.im - v.y0], [dy, v.y1 - a.im]]) {
          if (p === 0) { if (q < 0) return 0; continue; }
          const r = q / p;
          if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
        }
        return t1 > t0 ? (t1 - t0) * Math.hypot(dx, dy) : 0;
      };
      // (node e's image under map i, kept on the node)
      const img = (e, i) => {
        const w = e.w || (e.w = []);
        if (!w[i]) { const k = bd.work(); w[i] = Fs[i](e.z); count(i, 1, k); }
        return w[i];
      };
      // (n evaluations under map i that began with the loops' count at k, into the tally)
      const count = (i, n, k) => { const v = bd.views[i]; tally.cost += n * v.cost + (bd.work() - k) * v.per; };
      // (the distance from w to the chord p q; side: the same, signed by the side of the line p q it is on)
      const off = (w, p, q) => {
        const dx = q.re - p.re, dy = q.im - p.im, d2 = dx * dx + dy * dy;
        const u = d2 > 0 ? Math.max(0, Math.min(1, ((w.re - p.re) * dx + (w.im - p.im) * dy) / d2)) : 0;
        return Math.hypot(w.re - p.re - u * dx, w.im - p.im - u * dy);
      };
      const side = (w, p, q) => {
        const dx = q.re - p.re, dy = q.im - p.im, d = Math.hypot(dx, dy);
        return d > 0 ? ((w.re - p.re) * dy - (w.im - p.im) * dx) / d : Math.hypot(w.re - p.re, w.im - p.im);
      };
      // (whether a segment's image, ends wa wb and midpoint wm, can reach view v: grown by its length)
      const near = (wa, wb, wm, v) => {
        if (!fin(wa) || !fin(wb) || !fin(wm)) return true;
        const c = Math.hypot(wb.re - wa.re, wb.im - wa.im), l = Math.hypot(wm.re - wa.re, wm.im - wa.im) + Math.hypot(wb.re - wm.re, wb.im - wm.im);
        const r = l > bd.bent * c ? l : bd.segK * c;
        return Math.max(wa.re, wb.re, wm.re) + r >= v.x0 && Math.min(wa.re, wb.re, wm.re) - r <= v.x1
          && Math.max(wa.im, wb.im, wm.im) + r >= v.y0 && Math.min(wa.im, wb.im, wm.im) - r <= v.y1;
      };
      // (a quarter point's deviation x consistent with a parabola's, given the midpoint's dm)
      const quad = (x, dm) => x * dm > 0 && Math.abs(x) >= 0.375 * Math.abs(dm) && Math.abs(x) <= 1.5 * Math.abs(dm);
      // (a queued segment walked, a.fail's maps: the stray of its M pieces, the quarter points' images a.wq's)
      const stray = (a) => {
        const b = a.next, zs = [];
        let worst = 0;
        for (const i of a.fail) {
          const v = bd.views[i], wq = a.wq[i], wa = img(a, i), wb = img(b, i);
          if (!zs.length) for (let j = 1; j < K; j++) zs[j] = j % M ? a.at(a, b, j / K).z : null;
          const k1 = bd.work(), ws = [wa];
          for (let j = 1; j < K; j++) ws.push(j % M ? Fs[i](zs[j]) : wq[j / M - 1]);
          ws.push(wb);
          count(i, K - 1 - BEND_Q.length, k1);
          for (let j = 0; j < K; j += P) {
            const p = ws.slice(j, j + P + 1);
            if (!p.some((w) => fin(w) && inView(v, w))) continue;
            // (a piece whose image leaves the pane for no finite value: infinite; one the GPU drops as a jump, its
            // midpoint's image off its chord's by more than GPU_JUMP of its length and GPU_JUMP_PX: its chord on the
            // pane)
            if (!p.every(fin)) { worst = Infinity; continue; }
            // (by a cut, a.maps, a dropped piece bisected once (cutJump): a jump left out as the GPU leaves it, a
            // continuous one judged as any other)
            const kind = cutJump(p[0], p[P / 2], p[P], v.px, v.dpr);
            if (kind && !a.maps) {
              worst = Math.max(worst, clipped(p[0], p[P], v) * v.px);
              continue;
            }
            if (kind === 2) continue;
            for (let q = 1; q < P; q++) worst = Math.max(worst, off(p[q], p[0], p[P]) * v.px);
          }
        }
        return worst;
      };
      // (a segment by a cut walked, a.maps: stray's judge, coarse to fine, the M pieces' ends first, then their
      // midpoints, then their quarter points, and done at the first point past BEND_PX)
      const strayCut = (a) => {
        const b = a.next, zs = [];
        let worst = 0;
        for (const i of a.fail) {
          const v = bd.views[i], ws = [], wq = a.wq[i];
          ws[0] = img(a, i); ws[K] = img(b, i);
          for (let t = 1; t < P; t++) ws[t * M] = wq[t - 1];
          const at = (j) => {
            if (!ws[j]) { const k1 = bd.work(); zs[j] = zs[j] || a.at(a, b, j / K).z; ws[j] = Fs[i](zs[j]); count(i, 1, k1); }
            return ws[j];
          };
          for (let j = P; j < K; j += P) at(j);
          const live = [];
          for (let j = 0; j < K; j += P) {
            const p0 = ws[j], p1 = ws[j + P], pm = at(j + P / 2);
            if (![p0, pm, p1].some((w) => fin(w) && inView(v, w))) continue;
            if (![p0, pm, p1].every(fin)) return Infinity;
            if (cutJump(p0, pm, p1, v.px, v.dpr) === 2) continue;
            worst = Math.max(worst, off(pm, p0, p1) * v.px);
            if (worst > BEND_PX) return worst;
            live.push(j);
          }
          for (const j of live) {
            for (const q of [1, 3]) {
              const w = at(j + q);
              if (!fin(w)) return Infinity;
              worst = Math.max(worst, off(w, ws[j], ws[j + P]) * v.px);
              if (worst > BEND_PX) return worst;
            }
          }
        }
        return worst;
      };
      const least = (a, b) => Math.hypot(b.z.re - a.z.re, b.z.im - a.z.im) <= LEAST * (Math.hypot(a.z.re, a.z.im) + caps.R);
      // (a max-heap of the segments to split, by stray: {a (its first node), w})
      const heap = [];
      const push = (e) => {
        heap.push(e);
        for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p].w >= heap[i].w) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
      };
      const pop = () => {
        const top = heap[0], end = heap.pop();
        if (heap.length) {
          heap[0] = end;
          for (let i = 0; ;) {
            const l = 2 * i + 1, r = l + 1;
            let m = i;
            if (l < heap.length && heap[l].w > heap[m].w) m = l;
            if (r < heap.length && heap[r].w > heap[m].w) m = r;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
          }
        }
        return top;
      };
      // (the staged look at segment a, the first pass's: under each judged map its image at the segment's 1/4, 1/2 and
      // 3/4 points (mid: the midpoint's images, where the split that made the segment knows them), kept on a as a.wq,
      // and the maps whose stages it fails, a.fail; queued unwalked where one does, ranked by the largest midpoint's
      // offset from the chord over them, d px, as d / M^2, the stray of M pieces of a parabola so bent (infinite where
      // an image is not finite))
      const glance = (a, mid) => {
        const b = a.next, zq = BEND_Q.map((f) => a.at(a, b, f).z);
        let w = -1;
        a.wq = []; a.fail = [];
        for (let i = 0; i < Fs.length; i++) {
          const v = bd.views[i];
          if (!v || (a.maps && !a.maps.has(i))) continue;
          const wa = img(a, i), wb = img(b, i), k0 = bd.work(), m = mid && mid[i];
          const wq = (a.wq[i] = zq.map((z, j) => (j === 1 && m ? m : Fs[i](z))));
          count(i, BEND_Q.length - (m ? 1 : 0), k0);
          if (!near(wa, wb, wq[1], v)) continue;
          let r = Infinity;
          if (fin(wa) && fin(wb) && wq.every(fin)) {
            const d = wq.map((x) => side(x, wa, wb) * v.px), dmax = Math.max(...d.map(Math.abs));
            // (a segment by a cut, .maps, is walked whatever its quarter points show: its image there turns too fast for them)
            if (!a.maps && dmax <= FLAT_PX) continue;
            // (the offsets' second differences at the quarter points, the ends' offsets 0: |f''| / 16 there, the
            // bend's local size, which a parabola holds at half its midpoint's offset all along)
            const dd = Math.max(Math.abs(d[1] - 2 * d[0]), Math.abs(d[0] - 2 * d[1] + d[2]), Math.abs(d[1] - 2 * d[2]));
            const bent = quad(d[0], d[1]) && quad(d[2], d[1]) && dd <= QUAD_PX / 2;
            if (!a.maps && Math.abs(d[1]) <= QUAD_PX && (!bd.guard || bent)) continue;
            r = Math.max(dmax, 2 * dd) / (M * M);
          }
          a.fail.push(i); w = Math.max(w, r);
        }
        if (w >= 0 && !least(a, b)) push({ a, w, judged: false });
      };
      // (a queued segment walked: back on the heap by its stray, to be split, when that is over BEND_PX)
      const judge = (a) => { const w = a.maps ? strayCut(a) : stray(a); if (w > BEND_PX) push({ a, w, judged: true }); };
      chains.forEach((ch, c) => ch.nodes.forEach((e, i) => { e.at = ch.at; e.c = c; e.next = ch.nodes[i + 1]; }));
      // (the polylines that took a split)
      const took = new Set();
      // (the curve's budget: bd.maxCost, or, near a singular point (counted in tally.sing), twice its first pass's least
      // cost (an end and the three quarter points of each segment, under every judged map) where that is more, at most
      // bd.maxCap; a first pass that cannot fit the curve's cap leaves it as sampled at no cost, tally.skipped)
      // (with bd.cut, its least is the scan's: an end of each segment under every judged map)
      const segs = chains.reduce((t, ch) => t + ch.nodes.length - 1, 0);
      const cost = bd.views.reduce((t, v) => t + (v ? v.cost : 0), 0);
      if (bySing) tally.sing++;
      const pass = (bd.cut ? 2 * Math.ceil(segs / (bd.cut.stride || 1)) + chains.length : segs * (1 + BEND_Q.length)) * cost;
      const cap = bySing ? bd.maxCap ?? bd.maxCost : bd.maxCost;
      if (pass > cap) {
        tally.skipped++;
        return emit(chains);
      }
      let maxCost = Math.min(cap, Math.max(bd.maxCost, 2 * pass));
      // (the shape's pools: its curves near a singular point spend tally.singCost of bd.maxSing, the others the rest of
      // tally.cost, of bd.maxTotal)
      const c0 = tally.cost, s0 = tally.singCost || 0;
      const sing = bd.maxSing ?? bd.maxTotal;
      const pool = () => (bySing ? s0 + tally.cost - c0 >= sing : tally.cost - s0 >= bd.maxTotal);
      const spent = () => tally.cost - c0 >= maxCost || pool();
      // (the stall check, over walked segments: last, the stray of the latest split, the worst walked one left; mark,
      // last at the last check, or the first split's; and the cost at the next; an infinite one never halves)
      let added = 0, capped = spent(), mark = -1, last = -1, next = tally.cost + maxCost / 4;
      // (the queued segments walked, and split while one strays more than BEND_PX, worst first, within the budget)
      const walk = function* () {
        while (heap.length && !capped) {
          if (spent() || added >= caps.maxInsert) { capped = true; break; }
          if (tally.cost >= next) {
            if (!bd.cut && last >= 0 && !(last < mark / 2)) { capped = true; break; }
            mark = last; next = tally.cost + maxCost / 4;
          }
          const { a, w: aw, judged } = pop();
          if (!judged) { judge(a); if (pc.due()) yield; continue; }
          last = aw; if (mark < 0) mark = aw;
          // (the halves' midpoints are a's quarter points, and m its midpoint: their images kept)
          const b = a.next, m = a.at(a, b, 0.5), wq = a.wq;
          m.at = a.at;
          m.c = a.c;
          m.next = b;
          m.maps = a.maps;
          a.next = m;
          added++;
          took.add(a.c);
          m.w = wq.map((q) => q[1]);
          glance(a, wq.map((q) => q[0])); glance(m, wq.map((q) => q[2]));
          if (pc.due()) yield;
        }
      };
      if (!bd.cut) {
        for (const { nodes } of chains) {
          for (let i = 0; i + 1 < nodes.length && !capped; i++) {
            glance(nodes[i]);
            capped = spent();
            if (pc.due()) yield;
          }
        }
        yield* walk();
      } else {
        // (bd.cut {bar, K, stride, rounds}: the pass looks only at the segments by a cut. A round scans one map,
        // rounds[r].i, for the segments whose image the GPU's jump test drops (GPU_JUMP: a midpoint's image off its
        // chord's), on runs of stride segments first, their middle node as the midpoint, and on a run's own segments where
        // the test drops the run or the run detours, its halves' chords more than twice its own and bar css px
        // (tally.cutSeeds: the segments; tally.cutDetour: the runs only the detour finds). Each is looked at under that
        // map, its .maps, and so are the next either side and those past them whose image's chord is over bar css px, up
        // to K a side (tally.cutK: the most reached). A segment is judged once under a map. Each round's segments within
        // one of their seed are walked before the next round; those farther wait for every round's (tally.cutMaps: the
        // rounds done, a budget spent leaving the later ones unjudged)
        const { bar, K } = bd.cut, st = bd.cut.stride || 1, h = Math.max(1, st >> 1);
        const chord = (wa, wb, v) => (fin(wa) && fin(wb)
          ? (inView(v, wa) || inView(v, wb) ? Math.hypot(wb.re - wa.re, wb.im - wa.im) * v.px : 0) : Infinity);
        const drops = (wa, wm, wb, v) => fin(wa) && fin(wb) && fin(wm) && Math.hypot(wm.re - (wa.re + wb.re) / 2,
          wm.im - (wa.im + wb.im) / 2) * v.px > GPU_JUMP * chord(wa, wb, v) + GPU_JUMP_PX * v.dpr;
        // (the current nodes of chain c, in order)
        const listOf = (c) => { const ns = []; for (let e = chains[c].nodes[0]; e; e = e.next) ns.push(e); return ns; };
        // (the segments k of nodes in [lo, hi) map i's image drops, a midpoint evaluated where the chord passes the
        // jump test's least)
        const dropsIn = (nodes, lo, hi, i) => {
          const v = bd.views[i], out = [];
          for (let k = Math.max(0, lo); k < Math.min(nodes.length - 1, hi); k++) {
            const a = nodes[k], b = nodes[k + 1], wa = img(a, i), wb = img(b, i);
            if (!(chord(wa, wb, v) > GPU_JUMP_PX * v.dpr)) continue;
            const k0 = bd.work(), wm = Fs[i](a.at(a, b, 0.5).z);
            count(i, 1, k0);
            if (drops(wa, wm, wb, v)) out.push(k);
          }
          return out;
        };
        // (seed k, and its neighbours as above, to be looked at under map i: e.fresh, e.sd its distance from a seed)
        const look = new Set();
        const lookNear = (nodes, k, i) => {
          const v = bd.views[i];
          const add = (q) => {
            const e = nodes[q];
            (e.fresh || (e.fresh = new Set())).add(i); look.add(e);
            e.sd = Math.min(e.sd ?? Infinity, Math.abs(q - k));
          };
          if (k >= 0 && k + 1 < nodes.length) add(k);
          for (const d of [-1, 1]) {
            let q = k + d, n = 0;
            const long = (x) => !(chord(img(nodes[x], i), img(nodes[x + 1], i), v) <= bar * v.dpr);
            for (; n < K && q >= 0 && q + 1 < nodes.length && (n === 0 || long(q)); q += d, n++) add(q);
            tally.cutK = Math.max(tally.cutK || 0, n);
          }
        };
        const later = [];
        // (segment e glanced under the maps of fresh it was not judged under before)
        const lookAt = function* (e, fresh) {
          if (capped || !e.next) return;
          const old = e.done || (e.done = new Set()), maps = [...fresh].filter((x) => !old.has(x));
          if (!maps.length) return;
          e.maps = new Set(maps);
          for (const x of maps) old.add(x);
          glance(e);
          capped = spent();
          if (pc.due()) yield;
        };
        // (the scan of a round, of map i over chain c's nodes: the segments its jump test drops, as above)
        const scan = function* (nodes, i) {
          const v = bd.views[i], ks = [];
          for (let r = 0; r + 1 < nodes.length; r += st) {
            if (spent()) { capped = true; break; }
            const e = Math.min(nodes.length - 1, r + st), m = Math.min(e, r + h);
            const wa = img(nodes[r], i), wm = img(nodes[m], i), wb = img(nodes[e], i);
            const hs = chord(wa, wm, v) + chord(wm, wb, v), cut = drops(wa, wm, wb, v);
            const detour = !(hs <= 2 * chord(wa, wb, v)) && !(hs <= bar * v.dpr);
            if (e - r >= 2 && !cut && !detour) continue;
            if (!cut && detour) tally.cutDetour = (tally.cutDetour || 0) + 1;
            ks.push(...dropsIn(nodes, r, e, i));
            if (pc.due()) yield;
          }
          return ks;
        };
        // (the crossings of the cut that appear or vanish between two maps: their drops ks and qs, sorted, aligned in
        // order, a pair costing their distance in segments and one left unpaired EVENT_GAP; the ones left unpaired)
        const unpaired = (ks, qs) => {
          const n = ks.length, m = qs.length, T = Array.from({ length: n + 1 }, (_, i) => new Float64Array(m + 1).fill(i * EVENT_GAP));
          for (let q = 1; q <= m; q++) T[0][q] = q * EVENT_GAP;
          for (let i = 1; i <= n; i++) {
            for (let q = 1; q <= m; q++) T[i][q] = Math.min(T[i - 1][q - 1] + Math.abs(ks[i - 1] - qs[q - 1]), Math.min(T[i - 1][q], T[i][q - 1]) + EVENT_GAP);
          }
          const out = [[], []];
          for (let i = n, q = m; i > 0 || q > 0;) {
            if (i > 0 && q > 0 && T[i][q] === T[i - 1][q - 1] + Math.abs(ks[i - 1] - qs[q - 1])) { i--; q--; } else if (i > 0 && T[i][q] === T[i - 1][q] + EVENT_GAP) out[0].push(ks[--i]); else out[1].push(qs[--q]);
          }
          return out;
        };
        // (a segment a by a cut under map i, its midpoint's image off its chord's as the GPU drops it: split toward the
        // jump, depth EVENT_DEPTH, while the continuous half beside it strays more than BEND_PX (a drifted crossing
        // whose segment is bent beside the jump), its quarter points' images the test; the splits made)
        const toJump = (a, i) => {
          const v = bd.views[i];
          let made = 0;
          for (let d = 0, b = a.next; d < EVENT_DEPTH && b; d++) {
            const m = a.at(a, b, 0.5), k0 = bd.work();
            const wa = img(a, i), wb = img(b, i), wm = Fs[i](m.z), q1 = Fs[i](a.at(a, m, 0.5).z), q3 = Fs[i](a.at(m, b, 0.5).z);
            count(i, 3, k0);
            if (![wa, wb, wm, q1, q3].every(fin)) break;
            const j1 = cutJump(wa, q1, wm, v.px, v.dpr), j3 = cutJump(wm, q3, wb, v.px, v.dpr);
            if (!j1 === !j3) break;
            const bent = j1 ? off(q3, wm, wb) * v.px : off(q1, wa, wm) * v.px;
            if (!(bent > BEND_PX)) break;
            Object.assign(m, { at: a.at, c: a.c, next: b, maps: a.maps, w: [] });
            m.w[i] = wm;
            a.next = m;
            added++; made++;
            took.add(a.c);
            if (j1) b = m; else { a = m; b = m.next; }
          }
          return made;
        };
        // (each chain end's maps in [lo, hi] (bd.cut.ends: {us, is, at}: the maps' u and their index in Fs, and at(u)
        // the map at u), and between two whose drops differ by a crossing that appears or vanishes, the map halfway
        // (at), the interval with the most first, until they agree, the interval is o.floor or less, or o.cap maps are
        // added to the end; then under each map, its crossings that appear or vanish against either neighbour looked
        // at as a round's seeds, and its others split toward their jump (toJump), within o.budget more of the budget
        // (tally.cutEvMaps, cutEvents, cutEvLeft (the events left at the cap or floor), cutEvSplits, cutEvCost)
        const events = function* (ends, o) {
          const ev0 = tally.cost, nViews = bd.views.length;
          maxCost = tally.cost - c0 + (o.budget ?? 0);
          capped = spent();
          for (const end of ends) {
            const maps = end.us.map((u, n) => ({ u, i: end.is[n] })).filter((x) => bd.views[x.i]);
            const dropsOf = function* (x) {
              x.ks = [];
              for (let c = 0; c < chains.length && !capped; c++) {
                const nodes = listOf(c), ks = yield* scan(nodes, x.i);
                x.ks.push(...ks.map((k) => ({ c, k, a: nodes[k] })));
              }
            };
            for (const x of maps) yield* dropsOf(x);
            const evOf = (x, y) => {
              let n = 0;
              for (let c = 0; c < chains.length; c++) {
                const [p, q] = unpaired(x.ks.filter((d) => d.c === c).map((d) => d.k), y.ks.filter((d) => d.c === c).map((d) => d.k));
                n += p.length + q.length;
              }
              return n;
            };
            const queue = [];
            for (let n = 0; n + 1 < maps.length; n++) { const e = evOf(maps[n], maps[n + 1]); if (e) queue.push({ x: maps[n], y: maps[n + 1], e }); }
            let added0 = 0;
            while (queue.length && added0 < o.cap && !capped) {
              queue.sort((p, q) => q.e - p.e);
              const it = queue.shift();
              if (it.y.u - it.x.u <= o.floor) continue;
              const F = end.at((it.x.u + it.y.u) / 2);
              if (!F) continue;
              Fs.push(F);
              bd.views.push(bd.views[it.x.i]);
              const z = { u: (it.x.u + it.y.u) / 2, i: Fs.length - 1 };
              added0++;
              maps.push(z);
              yield* dropsOf(z);
              for (const [x, y] of [[it.x, z], [z, it.y]]) { const e = evOf(x, y); if (e) queue.push({ x, y, e }); }
            }
            tally.cutEvMaps = (tally.cutEvMaps || 0) + added0;
            tally.cutEvLeft = (tally.cutEvLeft || 0) + queue.filter((it) => it.y.u - it.x.u > o.floor).reduce((t, it) => t + it.e, 0);
            maps.sort((p, q) => p.u - q.u);
            for (let n = 0; n < maps.length && !capped; n++) {
              const x = maps[n], ev = new Set();
              for (const y of [maps[n - 1], maps[n + 1]]) {
                if (!y) continue;
                for (let c = 0; c < chains.length; c++) {
                  const [p] = unpaired(x.ks.filter((d) => d.c === c).map((d) => d.k), y.ks.filter((d) => d.c === c).map((d) => d.k));
                  for (const k of p) ev.add(x.ks.find((d) => d.c === c && d.k === k));
                }
              }
              tally.cutEvents = (tally.cutEvents || 0) + ev.size;
              for (const d of x.ks) {
                if (ev.has(d)) continue;
                tally.cutEvSplits = (tally.cutEvSplits || 0) + toJump(d.a, x.i);
                if (pc.due()) yield;
              }
              for (let c = 0; c < chains.length; c++) {
                const nodes = listOf(c), at = new Map(nodes.map((e, k) => [e, k]));
                for (const d of ev) if (d.c === c && at.has(d.a)) lookNear(nodes, at.get(d.a), x.i);
              }
              mark = -1; last = -1; next = tally.cost + maxCost / 4;
              for (const e of look) { yield* lookAt(e, e.fresh); e.fresh = null; }
              look.clear();
              yield* walk();
            }
          }
          tally.cutEvCost = (tally.cutEvCost || 0) + tally.cost - ev0;
          bd.views.length = nViews;
        };
        tally.cutMaps = 0;
        for (const { i } of bd.cut.rounds) {
          const v = bd.views[i];
          if (capped || !v) break;
          for (let c = 0; c < chains.length && !capped; c++) {
            const nodes = listOf(c), ks = yield* scan(nodes, i);
            tally.cutSeeds = (tally.cutSeeds || 0) + ks.length;
            for (const k of ks) lookNear(nodes, k, i);
          }
          mark = -1; last = -1; next = tally.cost + maxCost / 4;
          for (const e of look) {
            if (e.sd > 1) later.push([e, e.fresh]); else yield* lookAt(e, e.fresh);
            e.fresh = null;
          }
          look.clear();
          yield* walk();
          if (!capped) tally.cutMaps++;
        }
        mark = -1; last = -1; next = tally.cost + maxCost / 4;
        for (const [e, fresh] of later) yield* lookAt(e, fresh);
        yield* walk();
        if (bd.cut.ends) yield* events(bd.cut.ends, bd.cut.events || {});
      }
      if (capped) tally.capped++;
      if (bySing) tally.singCost = s0 + tally.cost - c0;
      tally.added += added; tally.spread += took.size;
      return emit(chains);
    }
    // (a chain's polyline, its nodes in order, with their parameters (.ss) and the chain's at (.at): what bendPolys
    // splits further; its nodes linked by bendSplit (.next), else in their array's order)
    const emit = (chains) => chains.map(({ nodes, at }) => {
      let list = nodes;
      if (nodes.length > 1 && nodes[0].next) { list = []; for (let e = nodes[0]; e; e = e.next) list.push(e); }
      const p = /** @type {any} */ (new Float64Array(2 * list.length));
      list.forEach((e, i) => { p[2 * i] = e.z.re; p[2 * i + 1] = e.z.im; });
      p.ss = list.map((e) => e.s); p.at = at;
      return p;
    });
    // (a point at fraction f along the chord from node a to node b: a polyline's own split, with no curve)
    const lerp = (a, b, f) => ({ z: C(a.z.re + (b.z.re - a.z.re) * f, a.z.im + (b.z.im - a.z.im) * f) });
    // The stretch-adaptive splits alone, under Fs, of polylines Lines.refine made: each split along its own curve
    // where it kept one (.ss and .at, as emit gives them), else along its chords; caps {bend, tally, R, maxInsert,
    // pc} as refineGen's. Only splits are added, so every polyline returned holds all of the given one's points
    function* bendPolysGen(polys, F, caps = {}) {
      const Fs = (Array.isArray(F) ? F : F ? [F] : []).filter((f) => typeof f === 'function');
      const tally = caps.tally
        || { capped: 0, skipped: 0, sing: 0, cost: 0, singCost: 0, added: 0, curve: 0, spread: 0 };
      const chains = polys.map((p) => {
        const nodes = [];
        for (let i = 0; i + 1 < p.length; i += 2) nodes.push({ s: p.ss ? p.ss[i / 2] : 0, z: C(p[i], p[i + 1]) });
        return { nodes, at: p.at || lerp };
      });
      const bp = { R: caps.R, maxInsert: caps.maxInsert ?? 8192, pc: caps.pc || NOPACE };
      const c0 = tally.cost;
      const out = /** @type {any} */ (chains.length && caps.bend
        ? yield* bendSplit(chains, Fs, Object.assign(bp, { bend: caps.bend }), tally, false) : emit(chains));
      tally.curve = Math.max(tally.curve, tally.cost - c0);
      out.bend = tally;
      return out;
    }
    // caps.pc: a pacer (refineGen yields where pc.due()); refine runs it through
    const refine = (curves, F, sing, caps = {}) => drain(refineGen(curves, F, sing, caps));
    function* refineGen(curves, F, sing, caps = {}) {
      const win = caps.win, pc = caps.pc || NOPACE;
      const Fs = (Array.isArray(F) ? F : F ? [F] : []).filter((f) => typeof f === 'function');
      const stop = Fs.length ? tailStop(Fs) : null;
      const R = Math.hypot(win.x1 - win.x0, win.y1 - win.y0) / 2;
      const cp = { R, origin: caps.origin || null, maxInsert: caps.maxInsert ?? 8192, stop, pc };
      const maxEval = caps.maxEval ?? 2048;
      const out = /** @type {any} */ ([]);
      // (caps.bend: the stretch-adaptive splits, bendSplit, under Fs; their tally, out.bend: caps.tally, the shape's,
      // which its curves refined before these added to, else a new one)
      const bend = caps.bend && caps.bend.views.some(Boolean) ? caps.bend : null;
      const tally = caps.tally
        || { capped: 0, skipped: 0, sing: 0, cost: 0, singCost: 0, added: 0, curve: 0, spread: 0 };
      const bp = Object.assign({}, cp, { bend });
      // (a curve's polylines, split together; a polyline of points along its chords, a parametric one (.ss) along the
      // curve c, when given)
      const split = function* (qs, c, bySing = false) {
        const at = (a, b, f) => {
          let s = a.s + ((c.closed && b.s < a.s ? b.s + 1 : b.s) - a.s) * f;
          if (s > 1) s -= 1;
          return { s, z: c.f(s) };
        };
        const chain = (q) => {
          const nodes = [];
          for (let i = 0; i < q.length; i += 2) nodes.push({ s: c && q.ss ? q.ss[i / 2] : 0, z: C(q[i], q[i + 1]) });
          return { nodes, at: c && q.ss ? at : lerp };
        };
        const cs = qs.map(chain);
        return bend ? yield* bendSplit(cs, Fs, bp, tally, bySing || hasShort(cs)) : emit(cs);
      };
      for (const c of curves) {
        if (!c) continue;
        let pts = yield* sampleCurveGen(c, win, { tail: stop, pc });
        if (c.long && c.reach) pts = yield* resolveFar(yield* cutUnresolved(pts, Fs, win, pc), Fs, win, pc);
        if (c.pts && c.outer && !c.closed) pts = yield* rayEnds(pts, c, win, stop, pc);
        if (pts.length < 4) continue;
        let list = sing ? sing.slice().sort((a, b) => boxDist(win, a.z) - boxDist(win, b.z)) : yield* jumpScanGen(pts, Fs[0], maxEval, pc);
        const sps = nearPoints(pts, list, R);
        const straight = !!(c.long || c.pts || (c.a && c.b)), n = pts.length / 2 - 1;
        // (a curve sampled uniformly in its parameter, sampleCurve's, is split along the curve)
        const param = !straight && !c.gsamp && typeof c.f === 'function';
        const c0 = tally.cost;
        // (a parametric curve's uniform samples, sampleCurve's i / n, keep their parameters)
        if (param && !pts.ss) /** @type {any} */ (pts).ss = Array.from({ length: n + 1 }, (_, i) => i / n);
        const ps = !sps.length && !(bend && param) ? yield* split([pts], param ? c : null)
          : straight ? yield* split(yield* insertStraight(pts, sps, cp), null, sps.length > 0)
            : yield* split(yield* insertParam(c, n, sps, cp), c, sps.length > 0);
        // (each polyline names its curve, .cv: bendPolys's callers split a curve's polylines under one budget)
        for (const p of ps) { /** @type {any} */ (p).cv = c; out.push(p); }
        tally.curve = Math.max(tally.curve, tally.cost - c0);
      }
      out.bend = tally;
      return out;
    }
    const bendPolys = (polys, F, caps) => drain(bendPolysGen(polys, F, caps));
    return { refine, refineGen, bendPolys, bendPolysGen, REACH, TAIL_LIM, jumpScan, arcs, unresolved, GPU_JUMP,
      GPU_JUMP_PX, CUT_HALF, cutJump, hasShort };
  })();

  function defaultsFor(kind, z0, z1) {
    const a = [z0.re, z0.im], b = [z1.re, z1.im];
    const r = Math.hypot(z1.re - z0.re, z1.im - z0.im);
    switch (kind) {
      case 'point': return { p: a };
      case 'segment': case 'line': case 'ray': case 'halfplane': case 'rect': case 'cgrid': return { a, b, ...(kind === 'cgrid' ? { n: 8 } : {}) };
      case 'circle': case 'disc': return { c: a, r };
      case 'pgrid': return { c: a, r, nc: 6, nr: 12 };
      case 'annulus': return { c: a, r1: r / 2, r2: r };
      case 'sector': return { c: a, r, t1: 0, t2: 60 };
      case 'arc': {
        const mid = [(z0.re + z1.re) / 2 - (z1.im - z0.im) * 0.35, (z0.im + z1.im) / 2 + (z1.re - z0.re) * 0.35];
        return { a, m: mid, b };
      }
    }
    return {};
  }

  return { Lines, defaultsFor };
};
import { CX } from './cx.js';
export { RegionLines };
