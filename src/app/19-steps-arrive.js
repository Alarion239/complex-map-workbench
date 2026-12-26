  // ---------------- the steps view's glide frames near arrival: the departure plane's no-value colour fades out ----------------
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
  // the ms before the glide or Play under way comes to rest on its plane, by its clock (svElapsed); Infinity where no end is
  // known (a scrub, a swipe): the carried colour's layers fade back in over its last ms (GLR.carryLayers' left)
  function svGlideLeft() {
    const A = SV.anim || (SV.play && !SV.play.slide ? SV.play : null);
    return A && A.ms > 0 ? Math.max(0, A.ms - svElapsed(A)) : Infinity;
  }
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
  // ---------------- the hand-over at a glide's end: the carried picture fades into the plane's ----------------
  // A glide drawn by the carried meshes (its record's path 'mesh') places the colour by the meshes' triangles, so its band
  // edges and facets lie off the exact pass's on the plane it ends on: the first frame on the plane would change the
  // picture at once (Γ and ζ, zoomed ×¼ to ×4: up to 30 % of the pane's pixels by 8 levels or more, by up to 98). So the
  // last frame off the plane, still on canvasL as the first frame on the plane begins, is kept (svHandCv: canvasL alone;
  // the handles and labels of overlayL are drawn on their own), and the frames on the plane draw it over their own at
  // weight 1 - smoothstep(s). s starts at 0 on the first frame on the plane, which so shows the carried frame as it was,
  // and follows the time from that frame over SV_HAND_FADE_MS, but rises by at most SV_HAND_S_STEP a frame: the weight
  // falls by at most SV_HAND_STEP a frame (smoothstep's steepest slope is 3/2), so no frame moves a pixel by more than
  // 1/16 of the two pictures' difference there, under 8 levels wherever they differ by under 128. That holds for the
  // jumps measured, 98 at most (steps_glide_handover prints each scene's); a jump past 128 would show steps of 8 or more.
  // The fade so takes 400 ms or 24 frames, whichever is longer. The plane's own picture under it is drawn on the fade's
  // first frame and kept (svHandPlane: canvasL right after draw(), before the fade paints over it): each later fade frame
  // puts it back in place of drawing the plane, so the fade's frames cost two 2D copies even where the plane's frame at
  // rest is slow (#3641: over half a second on a software renderer). The plane is drawn and kept again after a landing
  // (GLR.onReady's svRedrawDue: a program the picture waited for) and whenever the fade's key changes (the view, the
  // pane's size and DPR among it). A frame drawn while the motion is still under way (svGliding: a glide's last frame
  // within SV_REST_U of the plane, which the fade starts on and the carried meshes draw) is not kept: the next frame, the
  // plane's at rest, draws it and is kept. What else asks for the left pane meanwhile (renderAsks: a preimage grid made
  // ahead, a refinement) waits for the fade's end, whose next frame draws the plane anew; a fade nothing else asked over
  // ends without drawing the plane again. On the left pane over the flat
  // plane alone, on the plane the motion was going to (svHandTo); any change of the picture it covers ends it
  // (svHandKey: the plane, so a move off it; the camera, the pane, the chain, the style, the opacity, the scope;
  // svAheadKey's inputs). Under a test's fixed glide clock (SV.clock) its time advances that many ms a frame, as the
  // glide's does.
  const SV_HAND_FADE_MS = 400, SV_HAND_STEP = 1 / 16, SV_HAND_S_STEP = SV_HAND_STEP / 1.5;
  // svHandOff: the last frame drawn was a carried glide frame off a plane, the plane its motion was going to, else null;
  // svHand: the fade under way, { key, t: when its first frame began, n: its frames drawn, s, lt: when its last frame began,
  // dt: the ms between its last two frames' starts, the first's from the glide frame before it }, or null; svHandAlphas:
  // the weights the fade since the last glide frame drew, in order (the test hook's); svHandPrev: when the pane's last
  // frame on the screen began
  let svHandOff = null, svHand = null, svHandCv = null, svHandPrev = null;
  // svHandPlane: the plane's picture the fade is drawn over, kept, and svHandAsks: renderAsks after the fade's own ask
  // (svHand.late: something else asked meanwhile)
  let svHandPlane = null, svHandAsks = -1;
  const svHandAlphas = [];
  // whether a hand-over fade is under way (idle work, svAheadProbe's, waits for its end): its last frame began within
  // SV_HAND_STALL_MS, or within twice the time between its last two frames when that is longer, so a fade on a renderer
  // slow to draw a frame is under way between its frames, up to SV_HAND_HOLD_MAX_MS. A fade that draws no more frames
  // holds nothing after that: a draw that throws mid-fade leaves svHand set, and the idle work waits for it no longer.
  // (The first frame's time is from the glide frame before it, which a long gap makes long, a thread held still or a
  // hidden tab: the ceiling keeps a throw then from holding the idle work for twice that gap)
  const SV_HAND_STALL_MS = 500, SV_HAND_HOLD_MAX_MS = 2000;
  // (the Landscape's fade of the patches chosen again at rest holds it as well, svLandFading)
  const svHandFading = () => svLandFading() || (!!svHand
    && performance.now() - svHand.lt <= Math.max(SV_HAND_STALL_MS, Math.min(2 * svHand.dt, SV_HAND_HOLD_MAX_MS)));
  // (on a plane, within SV_REST_U, the plane: a landing that settles over more than a frame keeps the fade)
  const svHandKey = (pane) => { const x = SV.g.x, n = Math.round(x); return svAheadKey(pane, null) + '|' + (Math.abs(x - n) <= SV_REST_U ? 'p' + n : x); };
  // the plane the motion under way goes to: a glide's, a play's, else the one nearest the thread's target (a scrub, which
  // let go within 1/8 of a plane snaps onto it, svLetGo)
  const svHandTo = () => (SV.anim ? SV.anim.to : SV.play ? SV.play.to : Math.round(SV.g.target));
  // the left pane's frame drawn by draw() (renderLeft's svDrawPlane), with the carried picture faded over it when the frame
  // is on the plane a carried glide frame was going to. A frame drawn off the screen (an export, renderOff; a visit,
  // SV.offscreen) is drawn alone: the fade and its state are the screen's
  // svHandPlane put on the pane in place of its pixels
  function svHandPut(pane) {
    const c = pane.ctx;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'copy'; c.drawImage(svHandPlane, 0, 0); c.restore();
  }
  function svHandOver(pane, draw) {
    if (offRender || SV.offscreen) { draw(); return; }
    const now = performance.now(), onPlane = Math.abs(SV.g.x - Math.round(SV.g.x)) <= SV_REST_U, prev = svHandPrev;
    svHandPrev = now;
    if (svHandOff !== null && onPlane && Math.round(SV.g.x) === svHandOff) {
      svHandCv = svCanvas(svHandCv, pane);
      svHandCv.getContext('2d').drawImage(pane.ctx.canvas, 0, 0);
      svHand = { key: svHandKey(pane), t: now, n: 0, s: 0, lt: now, dt: prev == null ? 0 : now - prev };
      svHandPlane = null;
    }
    // (the plane's picture kept from an earlier fade frame, else drawn and kept)
    if (svHand && svHand.n > 0 && renderAsks !== svHandAsks) svHand.late = true;
    if (svHand && svHandPlane && !svRedrawDue && svHand.key === svHandKey(pane)) svHandPut(pane);
    else {
      draw();
      if (svHand && svGliding()) svHandPlane = null;
      else if (svHand) {
        svHandPlane = svCanvas(svHandPlane, pane);
        svHandPlane.getContext('2d').drawImage(pane.ctx.canvas, 0, 0);
      }
    }
    const off = svGliding() && !onPlane;
    if (off) svHandAlphas.length = 0;
    svHandOff = off && SV.core === 'carry' && svFlatSurf() && lFlat() && !!svGlideRec && svGlideRec.path === 'mesh' ? svHandTo() : null;
    if (!svHand) return;
    const h = svHand, el = SV.clock ? h.n * SV.clock : now - h.t;
    h.s = Math.min(el / SV_HAND_FADE_MS, h.s + SV_HAND_S_STEP);
    if (h.n++ > 0) h.dt = now - h.lt;
    h.lt = now;
    if (h.s >= 1 || h.key !== svHandKey(pane)) {
      svHand = null; svHandCv = null; svHandPlane = null;
      if (h.late) requestRender('L');
      return;
    }
    const a = 1 - smoothstep(0, 1, h.s);
    svFadeOver(pane, svHandCv, a);
    svHandAlphas.push(a);
    requestRender('L');
    svHandAsks = renderAsks;
  }
