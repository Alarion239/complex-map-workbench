  // The steps view's fix-ups for a glide's frames in motion: the whole plane's carried mesh, its cells refined where the
  // view's tolerance asks (the fix-up at rest, fixGen's tolerance pass), at the twentieths of the glide (SV_RING_Q, as the
  // preimage grids') made ahead by the idle job. A frame in motion draws the nearest twentieth's fix-up, whose refined cells
  // are source triangles that the GPU maps under the frame's own u, so no frame waits for one and none is made in a frame: a
  // frame whose twentieth has none yet is drawn without, as before. A cell that fails the midpoint test, or has a corner
  // without a finite image, is left whole (fixGen's motion). Only glides whose frames the whole plane's mesh reads on
  // plane z (no plane src, no homography): a step's (ζ alone, Γ alone) or an All at once span's. Each twentieth's cut also
  // refines where the frame's sheet key, interpolated across a cell, strays from its points' own beside another sheet's
  // (fixGen's key, svFixQKey). SV.fix 'motion' (a test hook's) draws a parked frame the same way, from the nearest
  // twentieth's fix-up and not the exact one at its u.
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
  // (the map of twentieth q of the glide whose frame's map is m: a step's (mode 1, plane hi) or an All at once span's
  // (mode 3, planes a to b), at u = q / SV_RING_Q)
  const svFixQSpec = (m, q) => (m.mode === 3 ? { mode: 3, a: m.a, b: m.b, t: svPreT(q), stepT: m.stepT || null } : { mode: 1, hi: m.hi, t: svPreT(q) });
  // (the glide's own name, which its twentieths' roles carry: 'Q' + it + '#' + q)
  const svFixQGlide = (m) => (m.mode === 3 ? 'S' + m.a + '-' + m.b : 'G' + m.hi);
  const svFixQRole = (m, q) => 'Q' + svFixQGlide(m) + '#' + q;
  // (its sheet key: a step's at u, a span's plane b's, as svCarryRegions keys their frames)
  const svFixQKey = (spec) => (spec.mode === 3 ? svSheetKey(spec.b) : svSheetKeyAt(spec.hi, spec.t));
  // the whole plane's fix-up at twentieth q of the glide of map m for the view kept now, or null
  function carryFixQ(m, q) {
    const r = gpu.get(SV_ALL.id), f = r && r.fix[svFixQRole(m, q)];
    return f && f.meshKey === r.meshKey && f.mapKey === mapKeyOf(svFixQSpec(m, q)) && f.tolKey === svFixQTolKey() ? f : null;
  }
  // x's fix-up for a frame in motion under map (svCarryRegions'), or null; what it asked of is kept for svFixQHeld
  function svFixQFor(x, map, src) {
    if (src || !SV.fix || !(svFixPx > 0) || x !== SV_ALL || (map.mode !== 1 && map.mode !== 3)) return null;
    const q = SV.fixKey != null ? SV.fixKey : Math.round(map.t * SV_RING_Q), fx = carryFixQ(map, q);
    SV.fixQAsk = fx ? null : q;
    return fx;
  }
  // (a test hook's) the twentieths held for the current mesh, and whether the last frame had what it asked for
  const svFixQKeys = () => { const r = gpu.get(SV_ALL.id); return r ? Object.keys(r.fix).filter((k) => k[0] === 'Q' && r.fix[k].meshKey === r.meshKey).length : 0; };
  const svFixQPieces = () => { const r = gpu.get(SV_ALL.id); return r ? Object.keys(r.fix).filter((k) => k[0] === 'Q').reduce((n, k) => n + (r.fix[k].res ? r.fix[k].res.extra.length / 6 : 0), 0) : 0; };
  const svFixQHeld = () => SV.fix !== 'motion' || SV.fixQAsk == null;
  // (a test hook's) what the key's part found in each twentieth's fix-up (fixKeyPlan: cells, ties, taken, pieces), by
  // twentieth, and in the fix-up at rest
  const svFixQKeyStats = () => { const r = gpu.get(SV_ALL.id); if (!r) return null; const q = {}; for (const k of Object.keys(r.fix)) if (k[0] === 'Q' && r.fix[k].res) q[k.slice(1)] = r.fix[k].res.key; return { q, rest: r.fix.SV && r.fix.SV.res ? r.fix.SV.res.key : null }; };
  // the All at once glides whose twentieths the idle job makes, as svBetween gives them: the one under way (SV.span), else
  // those a press from the plane at rest would start (svGo's svSpanOf), to the first plane and to the last
  function svFixQSpans() {
    if (SV.span) return [svBetween((SV.span.x0 + SV.span.x1) / 2, SV.span)];
    const n = svPlanes().length, x = Math.round(SV.g.x), out = [];
    for (const to of [0, n - 1]) { const span = svSpanOf(x, to); if (span) out.push(svBetween((span.x0 + span.x1) / 2, span)); }
    return out.filter((g) => g.all);
  }
  // the glides whose twentieths are made (svPreNext's, and kept, svFixQLand's): the spans first, then the steps nearest the
  // thread, those the whole plane's mesh reads on plane z with no homography, at most SV_FIXQ_GLIDES (each glide's
  // twentieths are as many meshes of pieces)
  const SV_FIXQ_GLIDES = 2;
  const svFixQGlides = () => svFixQSpans().concat(svGlidesNear().map(({ j }) => svBetween(j + 0.5, null))).filter((g) => !svHomPaths(g.b, 0.5, null).h && !(g.all ? 0 : svGlideSrc(g))).slice(0, SV_FIXQ_GLIDES);
  // the next twentieth of glide g that the whole plane's mesh lacks the fix-up of, or null (the idle job's, svPreNext)
  function svFixQNext(g, q, src) {
    if (src || !SV.fix || !(svFixPx > 0) || !paneL) return null;
    const r = gpu.get(SV_ALL.id);
    if (!r || !r.mesh || !r.meshRes) return null;
    const tolV = svFixQTol(), m = g.all ? g.map : { mode: 1, hi: g.b };
    return carryFixQ(m, q) ? null : { fixq: { m, q, tolV } };
  }
  // the job for n.fixq (svPreAhead's): a generator of the cut, and what it was made for, to check at its end
  function svFixQJob(n) {
    const r = gpu.get(SV_ALL.id), spec = svFixQSpec(n.m, n.q), tolV = n.tolV && Object.assign({}, n.tolV, { key: svFixQKey(spec) });
    return { key: null, fixq: { q: n.q, role: svFixQRole(n.m, n.q), spec, meshKey: r.meshKey, tolKey: svFixQTolKey() }, ms: 0, gen: fixGen(r.mesh, cpuMap(spec), { ms: 5 }, true, tolV, true) };
  }
  // a finished job's fix-up res installed, if the mesh and the view are still those it was made for: the role's skip flags
  // (one buffer a role, as long as the mesh stands) and its pieces' mesh
  function svFixQLand(f, res) {
    const r = gpu.get(SV_ALL.id), role = f.role;
    if (!r || !r.meshRes || r.meshKey !== f.meshKey || svFixQTolKey() !== f.tolKey) return;
    const old = r.fix[role], fx = old && old.meshKey === r.meshKey && old.skip ? old : { meshKey: r.meshKey, skip: GLR.createSkip(r.meshRes, res.flags) };
    if (fx === old) GLR.setSkip(fx.skip, res.flags);
    if (fx.extraRes) GLR.destroy(fx.extraRes);
    fx.extraRes = res.extra.length ? GLR.createMesh(res.extra) : null;
    fx.mapKey = mapKeyOf(f.spec); fx.res = res; fx.tolKey = f.tolKey;
    r.fix[role] = fx;
    // (the twentieths of glides the idle job no longer makes them for: their pieces' meshes dropped; a role's skip flags
    // stay with the mesh, as every role's do)
    const keep = new Set(svFixQGlides().map((g) => svFixQGlide(g.all ? g.map : { mode: 1, hi: g.b })));
    for (const k of Object.keys(r.fix)) if (k[0] === 'Q' && !keep.has(k.slice(1, k.indexOf('#')))) { if (r.fix[k].extraRes) GLR.destroy(r.fix[k].extraRes); delete r.fix[k]; }
    // (a frame shows a twentieth's fix-up only while a glide moves)
    if (svMoving()) requestRender('L');
  }
