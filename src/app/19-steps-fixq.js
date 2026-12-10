  // The steps view's fix-ups for a glide's frames in motion: the whole plane's carried mesh, its cells refined where the
  // view's tolerance asks (the fix-up at rest, fixGen's tolerance pass), at the twentieths of the glide (SV_RING_Q, as the
  // preimage grids') made ahead by the idle job. A frame in motion draws the nearest twentieth's fix-up, whose refined cells
  // are source triangles that the GPU maps under the frame's own u, so no frame waits for one and none is made in a frame: a
  // frame whose twentieth has none yet is drawn without, as before. A cell that fails the midpoint test, or has a corner
  // without a finite image, is left whole (fixGen's motion). Only glides whose frames the whole plane's mesh alone draws
  // (no plane src, no homography, not all at once: ζ alone, Γ alone). SV.fix 'motion' (a test hook's) draws a parked frame
  // the same way, from the nearest twentieth's fix-up and not the exact one at its u.
  const svFixQSpec = (b, q) => ({ mode: 1, hi: b, t: svPreT(q) });
  // the twentieths' tolerance (fixGen's tolV): SV_FIX_PX_MOTION px nominal (the rest fix-up's SV_FIX_PX is 0.5; the octave
  // rounding makes either 0.5 to 1 times that many device px), and the pane's own box (a few px over), not the rest fix-up's
  // 1.25 times it, which keeps the rest fix-up over a pan: a glide does not move the view, and a pan makes the twentieths
  // again in the idle job. 0.6 is the most that holds the rows at the quiet places, Γ x4 at u 0.9 (64 px from the finer frame; 518
  // at 0.7, which draws no fix-up there) and Γ x1 at u 0.1 (101 px; 409 at 0.85); 1 px does not, and costs those places their fix-up
  const SV_FIX_PX_MOTION = 0.6, SV_FIX_QBOX = 4;
  function svFixQTol() {
    if (!(svFixPx > 0) || !paneL) return null;
    const v = paneL.view, hw = 0.5 * paneL.w / v.s + SV_FIX_QBOX / v.s, hh = 0.5 * paneL.h / v.s + SV_FIX_QBOX / v.s;
    return { t: SV_FIX_PX_MOTION / Math.pow(2, Math.ceil(Math.log2(v.s * paneL.dpr))), box: { x0: v.cx - hw, x1: v.cx + hw, y0: v.cy - hh, y1: v.cy + hh } };
  }
  const svFixQTolKey = () => { const k = svFixQTol(); return k ? k.t + '|' + Object.values(k.box).join(',') : 0; };
  // the whole plane's fix-up at twentieth q of glide b for the view kept now, or null
  function carryFixQ(b, q) {
    const r = gpu.get(SV_ALL.id), f = r && r.fix['Q' + q];
    return f && f.meshKey === r.meshKey && f.mapKey === mapKeyOf(svFixQSpec(b, q)) && f.tolKey === svFixQTolKey() ? f : null;
  }
  // x's fix-up for a frame in motion under map (svCarryRegions'), or null; what it asked of is kept for svFixQHeld
  function svFixQFor(x, map, src) {
    if (src || !SV.fix || !(svFixPx > 0) || x !== SV_ALL || map.mode !== 1) return null;
    const q = SV.fixKey != null ? SV.fixKey : Math.round(map.t * SV_RING_Q), fx = carryFixQ(map.hi, q);
    SV.fixQAsk = fx ? null : q;
    return fx;
  }
  // (a test hook's) the twentieths held for the current mesh, and whether the last frame had what it asked for
  const svFixQKeys = () => { const r = gpu.get(SV_ALL.id); return r ? Object.keys(r.fix).filter((k) => k[0] === 'Q' && r.fix[k].meshKey === r.meshKey).length : 0; };
  const svFixQPieces = () => { const r = gpu.get(SV_ALL.id); return r ? Object.keys(r.fix).filter((k) => k[0] === 'Q').reduce((n, k) => n + (r.fix[k].res ? r.fix[k].res.extra.length / 6 : 0), 0) : 0; };
  const svFixQHeld = () => SV.fix !== 'motion' || SV.fixQAsk == null;
  // the next twentieth of glide g that the whole plane's mesh lacks the fix-up of, or null (the idle job's, svPreNext)
  function svFixQNext(g, q, src) {
    if (src || !SV.fix || !(svFixPx > 0) || !paneL) return null;
    const r = gpu.get(SV_ALL.id);
    if (!r || !r.mesh || !r.meshRes) return null;
    const tolV = svFixQTol();
    return carryFixQ(g.b, q) ? null : { fixq: { b: g.b, q, tolV } };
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
    r.fix[role] = fx;
    // (a frame shows a twentieth's fix-up only while a glide moves)
    if (svMoving()) requestRender('L');
  }
