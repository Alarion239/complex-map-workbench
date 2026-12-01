  // ---------------- the steps view's glide frames near arrival: the departure plane's no-value colour fades out ----------------
  // Between two planes a pixel no point of the glide reaches shows plane b's picture with the departure plane's no-value colour over
  // it (plane a's NaN hatch where its map has no value at the pixel's point), which shrinks as the points arrive. Where no point ever
  // arrives (the Douady–Hubbard map's unit disc: the map sends the outside of the set to the outside of the disc) the hatch would hold
  // to the last glide frame and vanish at once at rest, plane b's own picture taking its place: a pop over a large part of the pane.
  // So its opacity falls from 1 to 0 over the glide's last SV_NOVALUE_FADE of u (smoothstep), and the frame at rest follows a frame
  // that already shows plane b's picture there. Its own frames' u alone sets it: the same at every zoom. SV.noValueFade 0 (a test
  // hook's) keeps it at 1, for the suites that read where the points arrive by the hatch.
  // The plots with the colour at opacity f are the mix of two pictures: f of plane b's picture with the colour over it (the plots'
  // kept layer, SV_PLOTS) and 1 - f of plane b's picture alone (SV_PLOTS_B, kept beside it under the same key), by GLR.layerMix. So
  // the frames of the glide's last stretch draw them back from the layers too.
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
  // the plots under a glide frame's carried colour, as svPlotsUnder draws and keeps them (plot: svRenderMoving's), with plane b's
  // picture kept alone as it is drawn into the frame (SV_PLOTS_B under the plots' key; a frame that draws the plots itself keeps it
  // in SV_PLOTS_NOW_B) and, at f under 1, mixed back in for 1 - f of the frame. Where plane b's picture cannot be kept, the colour is
  // drawn at f over it
  function svPlotsUnderFaded(pane, fr, a, b, u, plot) {
    const f = svNoValueA(u), key = fr.open ? null : svPlotsKeyOf(pane, a, b), slot = key === null ? SV_PLOTS_NOW_B : SV_PLOTS_B;
    // (a kept layer with no plane b's picture of its key beside it is drawn anew)
    if (f < 1 && key !== null && svPlotsKeyB !== key) svPlotsKey = null;
    let keptB = key !== null && svPlotsKeyB === key;
    svPlotsUnder(pane, fr, a, b, () => {
      // (the frame begun first: plane b's picture may draw nothing, and the frame kept is then the fresh one)
      if (!fr.open) { GLR.begin(pane.pw, pane.ph); fr.open = true; }
      if (SV.restPaint !== 0) plot(b, 1);
      keptB = GLR.layerKeep(slot);
      if (key !== null) svPlotsKeyB = keptB ? key : null;
      plot(a, keptB ? 1 : f, true);
    });
    if (f < 1 && keptB) GLR.layerMix(slot, 1 - f);
  }
  // the plots drawn into the layer `into`, for a frame that draws them under its copies (layerInto: that frame starts empty), plane
  // b's picture first into `bOnly` and kept there, and at f under 1 mixed back in for 1 - f -> true; false when a layer cannot be drawn
  function svPlotsInto(plot, a, b, f, into, bOnly) {
    if (!GLR.layerInto(bOnly)) return false;
    try {
      if (SV.restPaint !== 0) plot(b, 1);
      GLR.layerInto(into);
      GLR.layerMix(bOnly, 1);
      plot(a, 1, true);
      if (f < 1) GLR.layerMix(bOnly, 1 - f);
    } finally { GLR.layerInto(null); }
    return true;
  }
  // the layer that holds the plots with the colour at f, from the kept layers (svPlotsInto's at f 1): SV_PLOTS itself at f 1, else
  // their mix in SV_PLOTS_NOW -> its slot; null when it cannot be drawn
  function svPlotsFaded(f) {
    if (f >= 1) return SV_PLOTS;
    if (!GLR.layerInto(SV_PLOTS_NOW)) return null;
    let ok = false;
    try { ok = GLR.layerMix(SV_PLOTS, 1) && GLR.layerMix(SV_PLOTS_B, 1 - f); } finally { GLR.layerInto(null); }
    return ok ? SV_PLOTS_NOW : null;
  }
  // the plots under a frame's copies, drawn now (with no kept layer of their key): into layers of their own and under what the frame
  // holds (layerDraw's under), as the kept layers are drawn; where that cannot be, under the frame one by one, the colour only at f 1
  function svPlotsUnderNow(plot, a, b, u) {
    const f = svNoValueA(u);
    if (svPlotsInto(plot, a, b, f, SV_PLOTS_NOW, SV_PLOTS_NOW_B) && GLR.layerDraw(SV_PLOTS_NOW, true)) return;
    if (f >= 1) plot(a, 1, true, true);
    if (SV.restPaint !== 0) plot(b, 1, false, true);
  }
  // A glide whose step is a NEWT op seeded by an external ray with rim 1 (the Douady–Hubbard map's: NewtRay.rimOf) carries the
  // colour onto the outside of the rim, H_u of the domain's edge, which becomes plane b's |w| = 1 line at rest. Its colour's
  // |w| = 1 line is then the range's rim: drawn wholly outside it, at the rest line's width (iso0lr's rim 1), where the pixels
  // are covered, and plane b's picture under the glide's colour leaves its own |w| = 1 line out (rim -1), a second circle where
  // no point has arrived yet. Where the rim may lie within about a pixel of that circle, the glide's last frames at any zoom,
  // the colour's line moves onto the rim and plane b's comes back under it (svRimOut falls from 1 to 0), so the one line the
  // glide draws becomes plane b's at rest with no step; those frames draw the plots anew (svPlotsUse.rim counts them). SV_RIM_D bounds the rim's distance from the circle over 1 - u, in units
  // of w: |z - f(z)| on the domain's edge, at most 3 for the Mandelbrot set and for Julia sets of |c| <= 2 (|z| <= 2, |f| = 1)
  const SV_RIM_D = 3;
  // the plan's ops end at the |w| = 1 rim: a ray-seeded NEWT op's, rim 1
  const svRimPlan = (plan) => !!plan && plan.ops.some((o) => o.kind === 'NEWT' && !!o.p && o.p.rim === 1);
  // the glide frame between planes b - 1 and b at u is drawn by such a plan, and coloured by plane b (the colour plane: its
  // |w| = 1 line is then the rim's image at rest)
  function svRimGlide(b, u) {
    const bs = built[b - 1];
    if (b !== svT() || !bs || !bs.identitySeed || (bs.dh && bs.dh.rho > 1)) return false;
    const h = svHomPaths(b, u, null).h;
    return !!h && h.paths.some((p) => svRimPlan(p.plan));
  }
  // the colour's line's share of its way outside the rim in pane's frame at u: 1 where the rim may lie 1.5 device px or more
  // from plane b's circle, 0 within 0.5 (smoothstep)
  function svRimOut(pane, u) {
    const t = Math.min(1, Math.max(0, (1 - u) * SV_RIM_D * pane.view.s * pane.dpr - 0.5));
    return t * t * (3 - 2 * t);
  }
  // plane b's |w| = 1 line under the frame's colour (the plots' rim: iso0lr's, -svRimOut in such a glide, else 0), for the
  // frame drawn now (svRimUnderAt sets it; the plots' kept layer's key reads it)
  let svRimUnder = 0;
  function svRimUnderAt(pane, b, u, still) {
    svRimUnder = !still && svColoured(b) && svRimGlide(b, u) ? -svRimOut(pane, u) : 0;
    return svRimUnder;
  }
  // the plots' kept layers dropped (at rest): svPlotsDrop's and these
  function svGlidePlotsDrop() {
    svPlotsDrop();
    if (svPlotsKeyB === null) return;
    svPlotsKeyB = null;
    for (const s of [SV_PLOTS_B, SV_PLOTS_NOW, SV_PLOTS_NOW_B]) GLR.layerDrop(s);
  }
