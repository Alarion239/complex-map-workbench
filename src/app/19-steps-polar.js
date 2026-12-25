  // ---------------- the whole plane's share under a polar ring: the box its mesh keeps (#2943) ----------------
  // Under a polar ring the whole plane's mesh keeps its triangles wholly inside clipWin (svPolarSkip) and the ring leaves
  // out its cells within the whole plane's share less 2h (svPolarOwnSkip). The whole plane's cells are uniform, h across,
  // only in the middle of clipWin: towards its edge they stretch, a column up to 4h across where a pane's sides are
  // unequal, so the last column wholly inside can end more than 2h short of clipWin's edge, and the ring's cells there
  // were left out by both (a slit along the image of that column's edge: log at x4 in a 848 x 720 pane, Re w = 0.94).
  // The share the ring leaves to the whole plane is the box the whole plane's mesh keeps: the outermost of its points
  // inside clipWin on each side (its points lie on a grid of rows and columns, so the box is bounded by the grid lines
  // wholly inside), kept here for the window it was found for
  let svPolarKept = null;
  // the box (x0, x1, y0, y1) the whole plane's mesh r keeps inside window w (svPolarSkip's), kept on r per window
  function svPolarKeptOf(r, w) {
    const key = [w.x0, w.x1, w.y0, w.y1].join('|');
    if (r.polarKept && r.polarKept.key === key) return (svPolarKept = r.polarKept);
    const P = r.mesh.src, b = { key, x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (let i = 0; i < P.length; i += 2) {
      const x = P[i], y = P[i + 1];
      if (x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1) continue;
      b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
    }
    if (!(b.x1 > b.x0 && b.y1 > b.y0)) Object.assign(b, { x0: w.x0, x1: w.x1, y0: w.y0, y1: w.y1 });
    return (svPolarKept = r.polarKept = b);
  }
  // the whole plane's share for the ring's cells in window w: the box its mesh keeps there, else w itself (none found yet,
  // or found for another window; SV.polarKept 0, a test hook's)
  function svPolarKeptBox(w) {
    if (SV.polarKept === 0) return w;
    const key = [w.x0, w.x1, w.y0, w.y1].join('|');
    return svPolarKept && svPolarKept.key === key ? svPolarKept : w;
  }
  // the layers' share of the whole plane's mesh and the polar ring (keyUniforms' own, less its side): below full
  // opacity the two meshes both draw the points of the band where their shares meet (svPolarSkip, svPolarOwnSkip),
  // and each such point drawn twice is a layer twice over, the sheets behind it dimmed. The whole plane's mesh covers
  // out to the box it keeps, b, and the ring in to b shrunk by 2h; beside the ring's centre the whole plane's from
  // rho + sqrt(2) h (a cell's diagonal past rho), the ring's out to rho + 2h. The whole plane's share is b shrunk by
  // h, less the disc of radius rho + (1 + 1/sqrt(2)) h about the ring's centre (none without rho), the point i of
  // k's singular points within KEY_SAME (1 + |c|) of it (null, no share, where none is): each edge in the middle of
  // its band. ownIn insets the key k's window symmetrically about its centre: on each axis by the mean of b's two
  // gaps, + h, so each edge lies within half their difference of b - h; null (no share) where that difference is
  // more than h. (The key's window is clipWin moved by at most KEY_SNAP R, keySnapPoint's; b is clipWin's grid lines)
  function svPolarOwn(ring, k) {
    const w = k.win, a = svCarryGPU(SV_ALL), { h, rho } = svPolarShare(ring);
    const b = a && a.mesh ? svPolarKeptOf(a, clipWin) : svPolarKeptBox(clipWin);
    const gx = [w.x1 - b.x1, b.x0 - w.x0], gy = [w.y1 - b.y1, b.y0 - w.y0];
    if (Math.abs(gx[0] - gx[1]) > h || Math.abs(gy[0] - gy[1]) > h) return null;
    const [cx, cy] = ring.c, i = rho ? (k.sing || []).findIndex((p) => Math.hypot(p.re - cx, p.im - cy) <= Inverse.KEY_SAME * (1 + Math.hypot(cx, cy))) : -1;
    if (rho && i < 0) return null;
    return { r: 1e30, inset: [(gx[0] + gx[1]) / 2 + h, (gy[0] + gy[1]) / 2 + h], disc: rho ? { i, r: rho + (1 + Math.SQRT1_2) * h } : null };
  }
  // the layers' share of the whole plane's mesh and the frame's ring (svCarryRegions'; keyUniforms' own, less its
  // side): a polar ring's, svPolarOwn's (none without the key k); a plain ring's, past its outer radius less two cells
  const svLayerShare = (ring, k) => (!ring ? null : ring.polar ? k && svPolarOwn(ring, k) : { r: ring.r2 * (1 - 4 / SV_RING_BASE) });
  // svPolarShare: the radius rho about the polar ring's centre (0: none) within which the ring keeps its own cells, and
  // the whole plane's cell size h (19-steps-view.js: the shares of the whole plane's mesh and the polar ring)
  function svPolarShare(ring) {
    const h = svAllCell(), rho = h * SV_POLAR_NT / (2 * Math.PI) - h;
    return { h, rho: ring.sing && ring.r1 < rho - h ? rho : 0 };
  }
