  // ---------------- a glide's table being built while the thread is parked: the wait (#2852, #2904) ----------------
  // A frame parked between plane z and the first step's plane, Inside regions, whose step's REV programs a table has
  // linked (revLinked), while the table for the view is built (a build takes about 0.1 s), for at most REV_AWAIT_MS from
  // the build's start, where the table in use does not serve the view (a zoom out, a pan, a zoom in past revStaleZoom;
  // zoomed in less, it draws the frames itself): in place of a colour layer drawn by Newton's method, which can take
  // seconds on a software renderer (Γ zoomed out: 4.5 s) and is then replaced by the table's, the colour layer of the
  // frame parked there before (glideRevKeep) is drawn again where the camera puts it, scaled and moved from its own view
  // to the view (a zoom or a pan during the wait moves it too; what it does not cover is the plane's paper), and the
  // frame's grid, outlines, cuts, paths, points and labels are drawn over it as every frame draws them, at the view
  // (svRenderMoving). Once the table lands, its frame takes over through the fade of a table taken in (glideRevFade),
  // whose strokes are where the wait's were. With no such layer (the thread moved to its place during the wait) the page
  // is kept as it is.
  // revAwait: {v (the layer's view, or null with none), t0} while waiting; revAwaitN: the frames so drawn (the test
  // hook's); revAwaitWhy: why the last parked frame on the page did not wait, or null (the test hook's). revHold, revHeld:
  // the test hook's held build, its message not sent and the wait unbounded until it is let go
  const REV_AWAIT_MS = 1500, REV_AWAIT_CAP = 3, REV_WAIT_SLOT = 'revWait';
  let revAwait = null, revAwaitN = 0, revHold = false, revHeld = null, revAwaitWhy = null, revAwaitCapped = false;
  // (a waiting frame asks for no next frame: the table taken in (revTakeIn), a move of the camera and the idle work the
  // wait leaves room for (the paths' choice for a new view) ask for theirs; revAwaitTimer asks for one when the wait's
  // bound or cap passes, and at least every REV_AWAIT_POLL_MS, for a build that ends without a table to take in)
  const REV_AWAIT_POLL_MS = 250;
  let revAwaitTimer = 0;
  // (revColV: the record {x (the thread's place), cx, cy, s (the view), pw, ph (the pane's size)} of this frame's colour
  // layer kept under REV_WAIT_SLOT, else null; revColLast: the frame before's, glideRevRest)
  let revColV = null, revColLast = null;
  // the first step of a frame of pane that may wait, parked between plane z and the first step's plane Inside regions
  // with the table's programs linked for it, or null; revAwaitWhy says why not when its programs are not linked
  function revWaitStep(pane) {
    if (pane !== paneL || SV.scope !== 'in' || !svParked() || revOff) return null;
    const g = svBetween(SV.g.x);
    if (g.a !== 0 || g.b !== 1) return null;
    const sk = invHomSkeleton(0, 1), st = sk && sk[0];
    if (!st || !st.def) return null;
    if (!revLinked.has(revLinkKey(st.def.id))) { revAwaitWhy = 'not linked'; return null; }
    return st;
  }
  // the colour layer of the frame open on the GPU (drawn: it is there, alone, inside the regions) kept for a wait, when the
  // frame is one that may wait (revWaitStep). Inside regions on the GPU it is kept after svMask's hatches, a repeat's and a
  // refused chain's, which would be scaled with it; neither is drawn for a chain whose glide has a table
  function glideRevKeep(pane, drawn) {
    if (!drawn || revAwait || !revWaitStep(pane) || !GLR.layerKeep(REV_WAIT_SLOT)) return;
    revColV = { x: SV.g.x, cx: S.srcView.cx, cy: S.srcView.cy, s: S.srcView.s, pw: pane.pw, ph: pane.ph };
  }
  // The table asked for here, before any plan (glideRevOf) -> false when the frame does not wait; true when it waits with
  // no layer (svRenderMoving draws nothing else); else {k, dx, dy}: the kept layer's device pixel (x, y) is at
  // (x k + dx, y k + dy) in this frame's (glideRevWaitDraw)
  function glideRevAwait(pane) {
    const on = (() => {
      const st = revWaitStep(pane);
      if (!st) return false;
      if (glideRevOf(st)) { revAwaitWhy = null; return false; }
      // (the build under way covers the view, or the one asked for after it does: a pan or a zoom during the wait)
      revAwaitWhy = !revBusy ? 'no build' : !(revHold || performance.now() - revBusy.t0 <= REV_AWAIT_MS) ? 'bound' : !(revViewIn(revBusy) || (!!revWant && revViewIn(revWant))) ? 'view' : null;
      return !revAwaitWhy;
    })();
    // (a wait that builds go on renewing, under a pan or a zoom that does not stop, ends REV_AWAIT_CAP times REV_AWAIT_MS
    // after its first frame: the frames are then drawn as they are until the wait's conditions end, revAwaitCapped; not the
    // test hook's held build, whose wait lasts until it is let go)
    if (!on) { revAwait = null; revAwaitCapped = false; return false; }
    if (!revHold && (revAwaitCapped || (revAwait && performance.now() - revAwait.t0 > REV_AWAIT_CAP * REV_AWAIT_MS))) { revAwaitWhy = 'cap'; revAwaitCapped = true; revAwait = null; return false; }
    if (!revAwait) {
      const P = revColLast;
      revAwait = { v: P && P.x === SV.g.x && P.pw === pane.pw && P.ph === pane.ph ? { cx: P.cx, cy: P.cy, s: P.s } : null, t0: performance.now() };
    }
    revAwaitN++;
    clearTimeout(revAwaitTimer);
    const end = revHold ? Infinity : Math.min(revBusy.t0 + REV_AWAIT_MS, revAwait.t0 + REV_AWAIT_CAP * REV_AWAIT_MS);
    revAwaitTimer = setTimeout(() => { revAwaitTimer = 0; requestRender('L'); }, Math.max(0, Math.min(REV_AWAIT_POLL_MS, end - performance.now() + 1)));
    // (no layer kept at the thread's place, as after a scrub to it: the page is kept as it is, and the table's frame
    // replaces it as a frame at a new place does)
    if (!revAwait.v) return true;
    // (a point at device pixel (x, y) of the layer, whose view is v0, is at (x k + dx, y k + dy) in the view's)
    const v0 = revAwait.v, v1 = S.srcView, k = v1.s / v0.s, w = pane.w, h = pane.h, d = pane.dpr;
    return { k, dx: (w / 2 - (w / 2) * k + (v0.cx - v1.cx) * v1.s) * d, dy: (h / 2 - (h / 2) * k - (v0.cy - v1.cy) * v1.s) * d };
  }
  // a waiting frame's colour layer (glideRevAwait's at) drawn into a GPU frame of its own (gl: svRenderMoving's frame), the
  // grid under it (grid(true), svRenderMoving's), then after() (the outlines over it), and the frame to the page -> true;
  // false, nothing drawn, when the layer cannot be drawn (a context lost and restored since it was kept): the frame is then
  // drawn as any other, and the rest of the wait keeps the page, as with no layer. Where the layer does not reach (a zoom
  // out, a pan), a frame drawn as a coloured plane is (no graph paper under its colour) gets the plane's graph paper there
  // (grid(true, true)), so that the paper left there reads as the plane's, not as a hole in its colour
  function glideRevWaitDraw(pane, at, gl, grid, after) {
    GLR.begin(pane.pw, pane.ph);
    if (!GLR.layerDraw(REV_WAIT_SLOT, false, 1, null, at)) { if (revAwait) revAwait.v = null; return false; }
    gl.open = true;
    grid(true);
    // (the frame's strips the layer leaves, in the GL frame's rows from its bottom)
    const W = pane.pw, H = pane.ph, x0 = Math.max(0, Math.ceil(at.dx)), x1 = Math.min(W, Math.floor(at.dx + W * at.k));
    const y0 = Math.max(0, Math.ceil(H - H * at.k - at.dy)), y1 = Math.min(H, Math.floor(H - at.dy));
    const strips = x1 <= x0 || y1 <= y0 ? [[0, 0, W, H]] : [[0, 0, x0, H], [x1, 0, W - x1, H], [x0, 0, x1 - x0, y0], [x0, y1, x1 - x0, H - y1]].filter((r) => r[2] > 0 && r[3] > 0);
    if (strips.length) GLR.scissored(strips, () => grid(true, true));
    after();
    GLR.blit(pane.ctx);
    gl.open = false;
    return true;
  }
