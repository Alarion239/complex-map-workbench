  // ---------------- the steps view's frames near and at rest: a glide's ends led into the planes' pictures at rest, and the whole plane's front layer at rest ----------------
  // Between two planes a pixel no point of the glide reaches shows plane b's picture with the departure plane's no-value colour over
  // it (plane a's NaN hatch where its map has no value at the pixel's point), which shrinks as the points arrive. Where no point ever
  // arrives (the Douady–Hubbard map's unit disc: the map sends the outside of the set to the outside of the disc) the hatch would hold
  // to the last glide frame and vanish at once at rest, plane b's own picture taking its place: a pop over a large part of the pane.
  // So its opacity falls from 1 to 0 over the glide's last SV_NOVALUE_FADE of u (smoothstep), and the frame at rest follows a frame
  // that already shows plane b's picture there. Its own frames' u alone sets it: the same at every zoom. SV.noValueFade 0 (a test
  // hook's) keeps it at 1, for the suites that read where the points arrive by the hatch.
  // The plots with the colour at opacity f are the mix of two pictures: f of plane b's picture with the colour over it (the plots'
  // kept layer, SV_PLOTS) and 1 - f of plane b's picture alone (SV_PLOTS_B, kept beside it under the same key), drawn back as one
  // (GLR.layerDraw's mix): the frames of the glide's last stretch draw them from the layers too, in the one draw of the frames before
  // it. A frame that draws the plots itself draws them with the colour at 1, keeps that, and draws the same mix back over it.
  const SV_NOVALUE_FADE = 0.3;
  const SV_PLOTS_B = 'svPlotsB', SV_PLOTS_NOW = 'svPlotsNow', SV_PLOTS_NOW_B = 'svPlotsNowB';
  // (the key SV_PLOTS_B was kept under)
  let svPlotsKeyB = null;
  // plane a's no-value colour's opacity in the glide frame at u
  function svNoValueA(u) {
    if (SV.noValueFade === 0) return 1;
    const t = Math.min(1, Math.max(0, (1 - u) / SV_NOVALUE_FADE));
    return t * t * (3 - 2 * t);
  }
  // the mix that draws the plots with the colour at f from their layer and plane b's picture alone in slot (GLR.layerDraw's mix)
  const svFadeMix = (f, slot) => (f < 1 ? { slot, w: 1 - f } : null);
  // the plots under a glide frame's carried colour, as svPlotsUnder draws and keeps them (plot: svRenderMoving's), with plane b's
  // picture kept alone as it is drawn into the frame (SV_PLOTS_B under the plots' key; a frame that draws the plots itself keeps it
  // in SV_PLOTS_NOW_B) and, at f under 1, mixed in for 1 - f of the frame. Where plane b's picture cannot be kept, the colour is
  // drawn at f over it
  function svPlotsUnderFaded(pane, fr, a, b, u, plot) {
    const f = svNoValueA(u), key = fr.open ? null : svPlotsKeyOf(pane, a, b), slot = key === null ? SV_PLOTS_NOW_B : SV_PLOTS_B;
    // (a kept layer with no plane b's picture of its key beside it is drawn anew)
    if (f < 1 && key !== null && svPlotsKeyB !== key) svPlotsKey = null;
    let keptB = key !== null && svPlotsKeyB === key, drawn = false;
    svPlotsUnder(pane, fr, a, b, () => {
      drawn = true;
      // (the frame begun first: plane b's picture may draw nothing, and the frame kept is then the fresh one)
      if (!fr.open) { GLR.begin(pane.pw, pane.ph); fr.open = true; }
      if (SV.restPaint !== 0) plot(b, 1);
      keptB = GLR.layerKeep(slot);
      if (key !== null) svPlotsKeyB = keptB ? key : null;
      plot(a, keptB ? 1 : f, true);
    }, svFadeMix(f, slot));
    // (the frame drawn here: the plots' layer when svPlotsUnder kept it, else the frame kept as it is, mixed back over it)
    if (!drawn || !keptB || f >= 1) return;
    const own = key !== null && svPlotsKey === key ? SV_PLOTS : GLR.layerKeep(SV_PLOTS_NOW) ? SV_PLOTS_NOW : null;
    if (own !== null) GLR.layerDraw(own, false, 1, svFadeMix(f, slot));
  }
  // the plots drawn into the layer `into` with the colour at 1, for a frame that draws them under its copies (layerInto: that frame
  // starts empty), plane b's picture first into `bOnly` and kept there -> true; false when a layer cannot be drawn
  function svPlotsInto(plot, a, b, into, bOnly) {
    if (!GLR.layerInto(bOnly)) return false;
    try {
      if (SV.restPaint !== 0) plot(b, 1);
      GLR.layerInto(into);
      GLR.layerDraw(bOnly);
      plot(a, 1, true);
    } finally { GLR.layerInto(null); }
    return true;
  }
  // the plots under a frame's copies, drawn now (with no kept layer of their key): into layers of their own and under what the frame
  // holds (layerDraw's under, with the mix at f under 1), as the kept layers are drawn; where that cannot be, under the frame one by
  // one, the colour only at f 1
  function svPlotsUnderNow(plot, a, b, u) {
    const f = svNoValueA(u);
    if (svPlotsInto(plot, a, b, SV_PLOTS_NOW, SV_PLOTS_NOW_B) && GLR.layerDraw(SV_PLOTS_NOW, true, 1, svFadeMix(f, SV_PLOTS_NOW_B))) return;
    if (f >= 1) plot(a, 1, true, true);
    if (SV.restPaint !== 0) plot(b, 1, false, true);
  }
  // A glide whose step is a NEWT op seeded by an external ray with rim 1 (the Douady–Hubbard map's: NewtRay.rimOf) carries the
  // colour onto the outside of the rim, H_u of the domain's edge, which becomes plane b's |w| = 1 line at rest. Its colour's
  // |w| = 1 line is then the range's rim: drawn wholly outside it, at the rest line's width (iso0lr's rim 1), where the pixels
  // are covered, and plane b's picture under the glide's colour leaves its own |w| = 1 line out (rim -1), a second circle where
  // no point has arrived yet. Where the rim may lie within about a pixel of that circle (the glide's last frames, the later
  // the more zoomed in), the colour's line moves onto the rim and plane b's comes back under it (svRimOut falls from 1 to 0),
  // so the one line the glide draws becomes plane b's at rest; those frames draw the plots anew (svPlotsUse.rim counts them).
  // SV_RIM_D bounds the rim's distance from the circle over 1 - u, in units of w: max |z - f(z)| on the domain's edge, 0.98 for
  // the Douady–Hubbard map (N 24) and up to 1.21 for the Böttcher coordinate over c = -2, -1, -0.75, 0.25, 0.3, i and
  // -0.12 + 0.75i, each with a margin. A glide's last frame (1 - u about 0.001 at the normal speed's 900 ms) then shows no
  // step to rest up to about 400 device px a unit (×4 on a dpr 1 screen); more zoomed in, the frame's own last step,
  // (1 - u) |z - f(z)| s, is a pixel or more as well
  const SV_RIM_D = { dh: 1.05, ray: 1.3 };
  // the plan's ops end at the |w| = 1 rim: a ray-seeded NEWT op's, rim 1
  const svRimPlan = (plan) => !!plan && plan.ops.some((o) => o.kind === 'NEWT' && !!o.p && o.p.rim === 1);
  // step b is one-to-one onto |w| > 1 (its rim 1) and plane b colours the picture (the colour plane: its |w| = 1 line is
  // then the rim's image at rest)
  const svRimStep = (b) => { const bs = built[b - 1]; return b === svT() && !!bs && !!bs.identitySeed && !(bs.dh && bs.dh.rho > 1); };
  // the glide frame between planes b - 1 and b at u is drawn by such a step's plan
  function svRimGlide(b, u) {
    if (!svRimStep(b)) return false;
    const h = svHomPaths(b, u, null).h;
    return !!h && h.paths.some((p) => svRimPlan(p.plan));
  }
  // 1 where the rim of pane's frame at u between planes b - 1 and b may lie 1.5 device px or more from plane b's circle, 0
  // within 0.5 (smoothstep)
  function svRimOut(pane, b, u) {
    const bs = built[b - 1], d = bs && bs.dh ? SV_RIM_D.dh : SV_RIM_D.ray;
    const t = Math.min(1, Math.max(0, (1 - u) * d * pane.view.s * pane.dpr - 0.5));
    return t * t * (3 - 2 * t);
  }
  // plane b's |w| = 1 line under the frame's colour (the plots' rim: iso0lr's, -svRimOut in such a glide, else 0), for the
  // frame drawn now (svRimUnderAt sets it; the plots' kept layer's key reads it)
  let svRimUnder = 0;
  function svRimUnderAt(pane, b, u, still) {
    svRimUnder = !still && svColoured(b) && svRimGlide(b, u) ? -svRimOut(pane, b, u) : 0;
    return svRimUnder;
  }
  // the plots' kept layers dropped (at rest): svPlotsDrop's and these
  function svGlidePlotsDrop() {
    svPlotsDrop();
    if (svPlotsKeyB === null) return;
    svPlotsKeyB = null;
    for (const s of [SV_PLOTS_B, SV_PLOTS_NOW, SV_PLOTS_NOW_B]) GLR.layerDrop(s);
  }
  // The whole plane's carried meshes draw the front layer alone below full opacity (svCarryRegions), while a plane at rest that the
  // exact pass draws composites every layer at the slider's opacity. A glide between the two would lose the layers behind, or gain
  // them, in one frame over most of the pane. So over a glide's first and last SV_LAYERS_FADE of u, at an end whose plane at rest the
  // exact pass draws (svRestLayered), the meshes draw their layers too, the front one's opacity rising from the slider's at that end to
  // 1 (smoothstep), where the layers behind are gone. With two layers that is the cross-fade of the picture at rest into the front
  // layer alone. An end whose plane at rest the meshes draw, or a coloured plane (its own plot), shows no layer behind, and neither do
  // the glide's frames beside it.
  const SV_LAYERS_FADE = 0.1;
  // whether plane k at rest is drawn by the exact pass (svInvPaths at rest), with every layer at the slider's opacity. Each
  // plane's answer is kept in svRestLayeredMemo { key, on } while the chain, the shapes (lastChangeT, noteChange's), the
  // colour plane, the scope, the clip window, the camera and the shapes drawn forward (forceFwd) stay as they are, so a
  // glide's frames ask svInvPaths once an end
  const svRestLayeredMemo = { key: '', on: new Map() };
  function svRestLayered(k) {
    const v = V.left, w = clipWin;
    const key = `${lastChangeT}|${chainSig[nSteps()]}|${svT()}|${svScope()}|${w.x0},${w.x1},${w.y0},${w.y1}|${v.cx},${v.cy},${v.s}|${[...forceFwd]}`;
    if (svRestLayeredMemo.key !== key) Object.assign(svRestLayeredMemo, { key, on: new Map() });
    const on = svRestLayeredMemo.on;
    if (!on.has(k)) on.set(k, !svColoured(k) && !!svInvPaths(k, null, 'flat', { r: null }));
    return on.get(k);
  }
  // the opacity the whole plane's carried meshes draw their layers at in a frame of map (svBetween's) onto plane b: 1, the front
  // layer alone, except in a glide's first and last SV_LAYERS_FADE of u at an end that svRestLayered holds for
  function svAllLayersA(map, b) {
    const a = svOpacity(), u = map.t;
    if (a >= 0.999 || !(map.mode === 1 || map.mode === 3) || !(u > 0 && u < 1)) return 1;
    const end = u < SV_LAYERS_FADE ? (map.mode === 3 ? map.a : b - 1) : u > 1 - SV_LAYERS_FADE ? b : -1;
    return end >= 0 && svRestLayered(end) ? a + (1 - a) * smoothstep(0, SV_LAYERS_FADE, Math.min(u, 1 - u)) : 1;
  }
  // The whole plane's front layer at rest below full opacity (svCarryRegions' frame, done its draw's result; on: a frame at
  // rest that draws no layers), drawn over again inside the sheet: peeled one sample a pixel (GLR.carryLayers' front) and
  // drawn opaque where it and its four neighbours are covered whole. The canvas's own draw samples a pixel more than
  // once, so a gap between the front sheet's triangles narrower than a pixel shows the sheet behind in part, as specks
  // about a branch point (z² then z + 0.2 z̄ at ×20); along the sheet's edges and a cut's partly covered pixels that draw
  // stays, smoothed. A glide's frames keep their own draw. -> done
  function svSealFront(done, on, lay, sts, draw, ties) {
    if (!done || !on || svOpacity() >= 0.999 || !GLR.carryLayers) return done;
    for (let i = 0; i < sts.length; i++) {
      sts[i].peel = true;
      if (!lay[i].pre && (sts[i].prep = GLR.carryPrep(lay[i].res, sts[i])) === false) return done;
    }
    GLR.carryLayers(1, draw, ties ? svTieBand() : null, ties || 0, false, null, true);
    return done;
  }
