  // The steps view's fix-ups for a glide's frames in motion: the whole plane's carried mesh, cut where its cells' linear
  // images stray from the map's (the fix-up at rest, fixGen), at the twentieths of the glide (SV_RING_Q, as the preimage
  // grids') made ahead by the idle job. A frame in motion draws the nearest twentieth's fix-up, whose cut cells are source
  // triangles that the GPU maps under the frame's own u, so no frame waits for one and none is made in a frame: a frame
  // whose twentieth has none yet is drawn without, as before. Only glides whose frames the whole plane's mesh alone draws
  // (no plane src, no homography, not all at once: ζ alone, Γ alone). SV.fix 'motion' (a test hook's) draws a parked frame
  // the same way, from the nearest twentieth's fix-up and not the exact one at its u.
  // (a twentieth's fix-up: the cells cut within SV_FIXQ_BUDGET midpoint tests down to SV_FIXQ_DEPTH, those with an image past
  // SV_FIXQ_LIM too, which the GPU's floats still hold; its tolerance the view's SV_FIXQ_TOL times, for a coarser cut)
  const SV_FIXQ_BUDGET = 3000000, SV_FIXQ_DEPTH = 9, SV_FIXQ_LIM = 1e30, SV_FIXQ_TOL = 1;
  const svFixQSpec = (b, q) => ({ mode: 1, hi: b, t: svPreT(q) });
  const svFixQTol = (k) => (k ? { t: k.t * SV_FIXQ_TOL, box: k.box } : null);
  const svFixQTolKey = () => { const k = svFixQTol(svFixKept); return k ? k.t + '|' + Object.values(k.box).join(',') : 0; };
  // the whole plane's fix-up at twentieth q of glide b for the view kept now, or null
  function carryFixQ(b, q) {
    const r = gpu.get(SV_ALL.id), f = r && r.fix['Q' + q];
    return f && f.meshKey === r.meshKey && f.mapKey === mapKeyOf(svFixQSpec(b, q)) && f.tolKey === svFixQTolKey() ? f : null;
  }
  // x's fix-up for a frame in motion under map (svCarryRegions'), or null; what it asked of is kept for svFixQHeld
  function svFixQFor(x, map, src) {
    if (src || !SV.fix || !(svFixPx > 0) || x !== SV_ALL || map.mode !== 1) return null;
    const q = Math.round(map.t * SV_RING_Q), fx = carryFixQ(map.hi, q);
    SV.fixQAsk = fx ? null : q;
    return fx;
  }
  // (a test hook's) the twentieths held for the current mesh, and whether the last frame had what it asked for
  const svFixQKeys = () => { const r = gpu.get(SV_ALL.id); return r ? Object.keys(r.fix).filter((k) => k[0] === 'Q' && r.fix[k].meshKey === r.meshKey).length : 0; };
  const svFixQHeld = () => SV.fix !== 'motion' || SV.fixQAsk == null;
  // the next twentieth of glide g that the whole plane's mesh lacks the fix-up of, or null (the idle job's, svPreNext)
  function svFixQNext(g, q, src) {
    if (src || !SV.fix || !(svFixPx > 0) || !paneL) return null;
    const r = gpu.get(SV_ALL.id);
    if (!r || !r.mesh || !r.meshRes) return null;
    const tolV = svFixTol();
    return carryFixQ(g.b, q) ? null : { fixq: { b: g.b, q, tolV: svFixQTol(tolV) } };
  }
  // the job for n.fixq (svPreAhead's): a generator of the cut, and what it was made for, to check at its end
  function svFixQJob(n) {
    const r = gpu.get(SV_ALL.id), spec = svFixQSpec(n.b, n.q);
    return { key: null, fixq: { q: n.q, spec, meshKey: r.meshKey, tolKey: svFixQTolKey() }, ms: 0, gen: fixGen(r.mesh, cpuMap(spec), { ms: 5 }, true, n.tolV, true) };
  }
  // a finished job's fix-up res installed, if the mesh and the view are still those it was made for: the role's skip flags
  // (one buffer a role, as long as the mesh stands) and its pieces' mesh
  function svFixQLand(f, res) {
    const r = gpu.get(SV_ALL.id), role = 'Q' + f.q;
    if (!r || !r.meshRes || r.meshKey !== f.meshKey || svFixQTolKey() !== f.tolKey) return;
    const old = r.fix[role], fx = old && old.meshKey === r.meshKey && old.skip ? old : { meshKey: r.meshKey, skip: GLR.createSkip(r.meshRes, res.flags) };
    if (fx === old) GLR.setSkip(fx.skip, res.flags);
    if (fx.extraRes) GLR.destroy(fx.extraRes);
    fx.extraRes = res.extra.length ? GLR.createMesh(res.extra) : null;
    fx.mapKey = mapKeyOf(f.spec); fx.res = res; fx.tolKey = f.tolKey;
    (SV.dbgLog = SV.dbgLog || []).push({ q: f.q, pieces: res.extra.length / 6, flagged: res.flags.reduce((n, c) => n + (c ? 1 : 0), 0) });
    r.fix[role] = fx;
    // (a frame shows a twentieth's fix-up only while a glide moves)
    if (svMoving()) requestRender('L');
  }
  // The cut of the cells fixGen found bad (roots: [source triangle, its corners' images], a glide's twentieth): level by
  // level, every piece of a level decided before any is split, so the budget runs out at one depth for all of them, and a
  // piece whose image misses the view box (vb) is kept as it is: a piece failing the midpoint test is split in four, one
  // that passes, or one still failing at the depth or with the budget spent, kept, the cell's image as coarse as it was
  function* svFixQRefine(level, F, { vb, lim, tol, extra, slice }) {
    const ok = (w) => Math.abs(w.re) < lim && Math.abs(w.im) < lim;
    let budget = SV_FIXQ_BUDGET, t0 = performance.now();
    for (let depth = 0; level.length; depth++) {
      const next = [];
      for (const [ax, ay, bx, by, cx, cy, wa, wb, wc] of level) {
        if (ok(wa) && ok(wb) && ok(wc)) {
          if (vb && (Math.max(wa.re, wb.re, wc.re) < vb.x0 || Math.min(wa.re, wb.re, wc.re) > vb.x1 || Math.max(wa.im, wb.im, wc.im) < vb.y0 || Math.min(wa.im, wb.im, wc.im) > vb.y1)) { extra.push(ax, ay, bx, by, cx, cy); continue; }
          const e = Math.max(Math.hypot(wa.re - wb.re, wa.im - wb.im), Math.hypot(wb.re - wc.re, wb.im - wc.im), Math.hypot(wc.re - wa.re, wc.im - wa.im));
          const wm = F(C((ax + bx + cx) / 3, (ay + by + cy) / 3));
          budget--;
          const dev = Math.hypot(wm.re - (wa.re + wb.re + wc.re) / 3, wm.im - (wa.im + wb.im + wc.im) / 3);
          if (dev <= 0.2 * e || dev <= tol) { extra.push(ax, ay, bx, by, cx, cy); continue; }
        }
        if (depth >= SV_FIXQ_DEPTH || budget <= 0) { extra.push(ax, ay, bx, by, cx, cy); continue; }
        const abx = (ax + bx) / 2, aby = (ay + by) / 2, bcx = (bx + cx) / 2, bcy = (by + cy) / 2, cax = (cx + ax) / 2, cay = (cy + ay) / 2;
        const wab = F(C(abx, aby)), wbc = F(C(bcx, bcy)), wca = F(C(cax, cay));
        budget -= 3;
        next.push([ax, ay, abx, aby, cax, cay, wa, wab, wca], [abx, aby, bx, by, bcx, bcy, wab, wb, wbc], [cax, cay, bcx, bcy, cx, cy, wca, wbc, wc], [abx, aby, bcx, bcy, cax, cay, wab, wbc, wca]);
        if (performance.now() - t0 > slice.ms) { yield; t0 = performance.now(); }
      }
      level = next;
    }
  }
