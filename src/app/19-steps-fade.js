  // The glide's ends, seen against the planes' pictures at rest (#2822). A frame of the glide is drawn by the carry core (the
  // carried colour by the inverse pass, the pulled-back layer over it), a plane at rest by the classic core, and where the
  // map varies faster than a pixel (zoomed out) the two estimate the colouring's pattern differently: the glide's first
  // frame has another texture than the rest picture it follows, and its arrival another than the rest picture that follows
  // it, whatever x they are at. So the glide's frames are drawn over by the rest pictures at the ends, at an alpha that
  // moves while x does: the picture the pane showed at rest (one copy of the canvas, made before the glide's first frame
  // draws) goes from 1 to 0 over the thread's first SV_FADE_X, and the picture of the plane the glide reaches (drawn once,
  // when the thread comes within SV_FADE_X of it, svRestAt) from 0 to 1 over its last: the first frame is the rest
  // picture it follows, the last the one that follows it, and the glide's own is between.
  const SV_FADE_X = 0.1;
  // from: the plane whose picture the pane showed at rest when this glide began (a canvas copy: fromShot), null once its
  // fade is over; to: the plane whose rest picture toShot holds (the glide's target), null if none is drawn or once its
  // fade is over; view: the camera, size and chain the shots were made for, which they are dropped from when it changes;
  // rest: the key of the picture the pane shows when it is a plane at rest (its plane and what it was drawn for), null
  // otherwise; x: the fade's reach, SV_FADE_X (the tests' __cmwSteps({ fade }) sets it, 0 for none: the render-ahead
  // suites compare the frames as the glide draws them)
  const svFade = { from: null, to: null, view: null, rest: null, fromShot: null, toShot: null, x: SV_FADE_X };
  const svFadeView = (pane) => [pane.pw, pane.ph, pane.dpr, S.srcView.cx, S.srcView.cy, S.srcView.s, chainSig[nSteps()], SV.surf].join('|');
  const svFadeKey = (pane) => Math.round(SV.g.x) + '|' + svFadeView(pane);
  // a copy of the pane's canvas in shot (made or reused)
  function svFadeCopy(pane, shot) {
    const cv = pane.ctx.canvas;
    shot = shot || document.createElement('canvas');
    shot.width = cv.width; shot.height = cv.height;
    shot.getContext('2d').drawImage(cv, 0, 0);
    return shot;
  }
  // plane j's rest picture drawn once, as svRestAt draws a waiting glide's, into toShot: the frame's records that it leaves
  // (the glide's, its moving paths, the cut handles, the held frame) are the glide's own again once it is drawn
  function svFadeRestAt(j, pane, still) {
    const keep = [svRestRec, cutHandlesL, cutMarksL, mfDrawn, svGlideRec, svCarryPre, svHeldOn];
    SV.core = 'still';
    svRestAt(j, pane, still);
    [svRestRec, cutHandlesL, cutMarksL, mfDrawn, svGlideRec, svCarryPre, svHeldOn] = keep;
    svFade.toShot = svFadeCopy(pane, svFade.toShot);
  }
  // -> pane's frame by svDrawPlane (drawLeft: its classic core's draw), faded at the glide's ends
  function svFadedPlane(pane, still) {
    const plane = SV.surf === 'plane' && pane.ctx.canvas.width > 0;
    if (!svMoving() || !plane) {
      svDrawPlane(pane, still);
      svFade.from = svFade.to = null;
      // (a plane the classic core drew: not a press's waiting frame or a push plane's, which the carry core draws)
      svFade.rest = plane && !svMoving() && SV.core === 'still' ? svFadeKey(pane) : null;
      return;
    }
    const view = svFadeView(pane);
    if (svFade.view !== view) { svFade.from = svFade.to = null; svFade.view = view; }
    // (the first frame of motion from a plane at rest: the pane still holds that picture, as drawn last)
    if (svFade.rest === svFadeKey(pane) && svFade.from === null && !svParked()) {
      svFade.fromShot = svFadeCopy(pane, svFade.fromShot);
      svFade.from = Math.round(SV.g.x);
    }
    svFade.rest = null;
    // (a glide that is about to arrive: the rest picture of its plane, drawn once)
    const x = SV.g.x, tgt = SV.anim ? SV.anim.to : null;
    if (svFade.to !== tgt) svFade.to = null;
    if (tgt !== null && Number.isInteger(tgt) && tgt !== svFade.from && svFade.to === null && Math.abs(tgt - x) < svFade.x) {
      svFadeRestAt(tgt, pane, still);
      svFade.to = tgt;
    }
    SV.core = 'carry';
    svDrawPlane(pane, still);
    const fa = svFade.from === null ? 0 : 1 - Math.abs(x - svFade.from) / svFade.x;
    if (fa > 0) svFadeOver(pane, svFade.fromShot, fa); else svFade.from = null;
    const ta = svFade.to === null ? 0 : 1 - Math.abs(svFade.to - x) / svFade.x;
    if (ta > 0) svFadeOver(pane, svFade.toShot, ta); else svFade.to = null;
  }
