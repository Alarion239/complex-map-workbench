  // ---------------- the steps view's glide departure: a pace that does not depend on the zoom (#2820) ----------------
  // A glide leaving a plane through a polynomial's zoom keeps each point's own root inside the zoom certificate's disc (InvOps.zoomCert),
  // a front that closes in on the pane as the glide goes. The disc falls like 1/u whatever the zoom, so where it crosses the pane's size the
  // front, the disc's share of the pane, falls by about half in one frame at Normal speed; zoomed in, the cap on the disc (the screen pane's
  // reach about p, falling with u) holds it to DEPART_CAP a frame by itself. Zoomed out no disc shrinks slower, so the glide's time is
  // warped there instead (HomRange.paceWarp): the place goes as the arrows' ease of h(v), v the share of the time gone, h slower
  // while the front falls (its time, the log of the pane's reach over the disc's radius, moving by at most DEPART_CAP a frame) and faster
  // elsewhere, so that the glide's length is the same. A function of the glide's chain, view and time alone: the frames drawn ahead
  // (HomRange.aheadPlaces) and the live ones are at the same places. The cap holds it to ln(1/ZOOM_PANE_FALL) / 2 = 0.131 of front time
  // a frame, under DEPART_CAP; the front time counts while the disc's radius is over DEPART_SHARE of the pane's reach (its area over
  // 0.05 of the pane's): past that the front has nearly gone and the glide is not held back
  const DEPART_CAP = 0.21, DEPART_SHARE = 0.22;
  const svDepartMemo = new Map();
  // the arrows' glide from plane `from` to plane `to` over ms as svGo's motion record (the render-ahead frames' schedule too), with its warp
  const svDepartMotion = (from, to, ms) => ({ from, to, ms, eased: !window.__probeLinear, span: svSpanOf(from, to), warp: window.__probeLinear ? null : svDepartWarp(from, to, ms) });   // (scratch #3415: a probe's linear glide)
  // the warp h of the glide from plane `from` to plane `to` over ms, or null where it holds to the ease (a glide of one plane through a
  // polynomial's zoom that has a certificate, at a pace the ease already keeps)
  function svDepartWarp(from, to, ms) {
    if (to !== from + 1 || from !== Math.floor(from)) return null;
    const bs = invHomSkeleton(0, to), b0 = bs && bs[to - 1];
    const rec = b0 && b0.nat && b0.nat.kind === 'chain' && b0.rec ? b0.rec.built : null, b = rec ? rec[0] : b0, n = rec ? rec.length : 1;
    if (!(b && !b.error && b.nat && b.nat.kind === 'ratzoom' && b.nat.dq === 0 && b.natData)) return null;
    const pane = departPane(), key = `${from}|${to}|${ms}|${chainSig[nSteps()]}|${pane.x0},${pane.x1},${pane.y0},${pane.y1}`;
    if (svDepartMemo.has(key)) return svDepartMemo.get(key);
    const reach = Inverse.paneReach(b.natData.p, pane);
    const tau = (x) => { const c = x * n < 1 ? Inverse.zoomCert(b, Math.max(x * n, 1e-9), pane) : null; return -Math.log(Math.min(1, Math.max(DEPART_SHARE, c ? c.Rw / reach : 0))); };
    const w = HomRange.paceWarp(tau, ms / AHEAD_DT, DEPART_CAP), h = w && w.c > 1 ? w.h : null;
    if (svDepartMemo.size >= 64) svDepartMemo.clear();
    svDepartMemo.set(key, h);
    return h;
  }
