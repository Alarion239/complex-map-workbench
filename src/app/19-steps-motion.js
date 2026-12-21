  // ---------------- the steps view's look in a pan or zoom of the plane: a moving frame's layers (#3868) ----------------
  // A glide's frame peels the carried colour as a moving frame (GLR.carryLayers' moving: the layers PEEL_MOVE keeps,
  // the next one faded out at the press and the layers faded back in at rest over PEEL_FADE_MS). A pan or zoom of the
  // plane is motion too: its frames peel as a glide's do, and the frame at rest after it fades the layers back in.
  // svViewMoving: the left pane's view in motion, a pan's drag (drag.mode 'panL'), a view tween, or a pan or zoom of the
  // view (sourceViewChanged) less than its end window ago (viewEndMs: a wheel's is longer, its notches coming further
  // apart, so that its gaps start no fade back between them). The window runs from the later of the change and the end
  // of the frame that drew it (svViewDrawnT): a frame slower than the window (a software renderer's) does not end the
  // motion before the next change can come. A slider or a key is no view motion: an Opacity drag keeps the look at rest,
  // its layers.
  let svViewSeenT = 0, svViewDrawnT = 0;
  const svViewMoving = () => !!(drag && drag.mode === 'panL') || tweens.length > 0 || performance.now() - Math.max(viewMovedT, svViewDrawnT) < viewEndMs;
  // the moving flag a frame of the carried colour peels by (svCarryRegions): a frame that draws a change of the view not
  // drawn before stamps its end (a task after the frame's), and the flag is noted for the recheck below
  function svPeelMoving() {
    const moving = svGliding() || svViewMoving();
    if (viewMovedT > svViewSeenT) { svViewSeenT = viewMovedT; setTimeout(() => { svViewDrawnT = performance.now(); }, 0); }
    svViewRecheckNote(moving);
    return moving;
  }
  // a frame drawn as moving for the view's motion alone keeps one recheck, SV_VIEW_RECHECK_MS apart, which asks one frame
  // of the left pane once the motion has ended, so the layers fade back in with nothing else asking a frame (the end
  // window's end asks none); a frame drawn at rest, or a glide's, ends it. At most one is kept
  const SV_VIEW_RECHECK_MS = 50;
  let svViewRecheck = 0;
  // TEST-HOOK (dropped from the published page by build.py)
  // the frames the recheck asked (__cmwViewPeel)
  let svViewRecheckAsks = 0;
  // TEST-HOOK
  function svViewRecheckNote(moving) {
    if (!moving || svGliding()) { clearTimeout(svViewRecheck); svViewRecheck = 0; return; }
    if (svViewRecheck) return;
    const svViewRecheckTick = () => {
      if (svViewMoving()) { svViewRecheck = setTimeout(svViewRecheckTick, SV_VIEW_RECHECK_MS); return; }
      svViewRecheck = 0;
      // TEST-HOOK (dropped from the published page by build.py)
      svViewRecheckAsks++;
      // TEST-HOOK
      requestRender('L');
    };
    svViewRecheck = setTimeout(svViewRecheckTick, SV_VIEW_RECHECK_MS);
  }
