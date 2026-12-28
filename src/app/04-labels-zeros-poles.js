  // ---- labels of points, roots, targets and curve ends: one placer per plane and frame ----
  // Callers queue their labels (placeLabels); once the frame's drawing is done (a microtask, before paint) they are
  // placed together, so a label avoids every other label, every marker, the selected shape's handles and the cut
  // handles, whichever was drawn first, and prefers spots off the curves. Labels at one point merge ("z₀ = z₁");
  // a label with no free spot is dropped rather than printed over another. pane.begin() discards a stale queue.
  function labelReg(pane) {
    if (!pane.labels) pane.labels = { items: [], marks: [], curves: [], view: Object.assign({}, pane.view), queued: false };
    return pane.labels;
  }
  // the curves drawn in this plane: shapes of 'list' under F (from drawPoints)
  function labelCurves(pane, F, list) { labelReg(pane).curves.push({ F, list }); }
  // the controls drawn over a pane's plane (its chips, key, options and view buttons), as boxes in the plane's css px
  function labelChrome(pane) {
    const cv = pane.canvas, host = cv && cv.parentElement;
    if (!host) return [];
    const o = cv.getBoundingClientRect(), out = [];
    for (const el of host.querySelectorAll(':scope > .chip, :scope > .legend-chip, :scope > .options, :scope > .viewstack, :scope > .empty-chip, :scope > .ld-key')) {
      if (el.hidden || el.offsetParent === null) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push({ x0: r.left - o.left, x1: r.right - o.left, y0: r.top - o.top, y1: r.bottom - o.top });
    }
    return out;
  }
  // labels: STIX italic for variables, the UI face for words. it: {x, y, text, word?, id?, rad? (marker radius), chrome?
  // (kept off labelChrome's controls), avoid? (boxes in css px the label keeps off where it can: each one a spot crosses
  // costs AVOID_COST), ink? (the text's colour, else the ink)}
  // the font of a label that is a word ("+2 more"), not a name in maths
  const wordFont = () => `500 12px ${TH.ui}`;
  function placeLabels(ctx, pane, items) {
    const r = labelReg(pane);
    for (const it of items) { r.items.push(it); r.marks.push([it.x, it.y, it.rad || 8]); }
    if (!r.queued) { r.queued = true; queueMicrotask(() => flushLabels(pane, r)); }
  }
  const lblPolys = new WeakMap(); // shape (not in the GPU cache, e.g. a target) -> {key, polys} in the target window
  function labelPolysOf(s) {
    const g = gpu.get(s.id);
    if (g && g.polys && S.shapes.includes(s)) return g.polys;
    const win = targetWin(), key = shapeKey(s) + JSON.stringify(win);
    let c = lblPolys.get(s);
    if (!c || c.key !== key) {
      let polys = [];
      try { polys = Region.curvesOf(s, win).map((cv) => Region.sampleCurve(cv, win)).filter((p) => p.length >= 4); } catch (e) { polys = []; }
      c = { key, polys }; lblPolys.set(s, c);
    }
    return c.polys;
  }
  function flushLabels(pane, r) {
    if (pane.labels !== r) return;   // the plane was redrawn since: its own queue follows
    pane.labels = null;
    if (!r.items.length) return;
    const v0 = pane.view; pane.view = r.view;
    // (the probe times the screen's panes' passes: a frame drawn off-screen, the steps view's frames drawn ahead, is none of them)
    const probe = labelProbe && pane === paneL ? labelProbe : null, t0 = probe ? performance.now() : 0;
    try { flushLabelsIn(pane, r); } finally { pane.view = v0; if (probe) probe(performance.now() - t0, r.curves.length); }
  }
  // (a probe for the time of a pass and the curves it keeps the labels off, set by the test page and the perf run: none in the
  // published page)
  let labelProbe = null;
  function setLabelProbe(f) { labelProbe = f; }
  // a point's label keeps the offset of its last full placement, per point id: on the move it is drawn there
  // (no re-pick, so no side flips). A full placement is a function of the view alone (the parked-frame rule), so the
  // offset it records is not carried into the next full placement: the stop may move a label that the moving frames held
  const labelSlots = new Map();
  const LABEL_DEFAULT = [7, -7];   // north-east of the point
  // (a point under a control has its label in the free part of the plane, level with the point or LEADER_ROWS rows above and below it, with a LEADER_COST penalty: a leader joins it to the point)
  const LEADER_ROWS = 3, LEADER_COST = 3;
  // (a point whose marker lies wholly under controls is not seen: its label stands where it would, with no leader, which would only point at the control. A plain dot's marker reaches 5 px from the point: its 3.5 px ring, the ring's stroke and halo; it is sampled at its centre and at eight points on the circle of MARKER_R px, on the disc's edge. test/label_controls_cmd.js samples the same nine points, its MARK_R matched to this by hand)
  const MARKER_R = 5;
  // (a label's halo, and the leader's ink line, in px)
  const HALO_W = 3, LEADER_W = 1;
  // (a spot's cost: the curves it touches count CURVE_COST_PER each, up to CURVE_COST_CAP; a label nearer another marker, AMBIGUOUS_COST)
  const CURVE_COST_CAP = 3, CURVE_COST_PER = 0.5, AMBIGUOUS_COST = 4, AVOID_COST = 1;
  // (the points that are gone, deleted or replaced with the chain, lose their offsets)
  function pruneLabelSlots() {
    if (!labelSlots.size) return;
    const live = new Set();
    for (const s of S.shapes) live.add(s.id);
    for (const s of S.targets || []) live.add(s.id);
    for (const id of labelSlots.keys()) if (!live.has(id)) labelSlots.delete(id);
  }
  // (each box grown by CTRL_PAD px, so that a label does not sit against a control's edge)
  const CTRL_PAD = 4;
  // the boxes of the controls over a plane's canvas, in the plane's pixels (what the labels' boxes are in): the plot's children that are not
  // canvases, shown and with a box. A label drawn under one is covered by it. Not the progress hairline along the top of the plots (it is no
  // control), nor the readout chip: its width follows the pointer, and a resting picture's labels do not depend on where the pointer was.
  // Called once for each full placement (a picture at rest or after a change), never for a frame of a drag, a glide or a scrub (lite)
  function controlBoxes(pane) {
    const plot = pane.ocanvas && pane.ocanvas.parentElement;
    if (!plot) return [];
    const pr = plot.getBoundingClientRect(), out = [];
    for (const c of plot.children) {
      if (c.tagName === 'CANVAS' || c.classList.contains('hairline') || c.classList.contains('readout')) continue;
      const r = c.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || getComputedStyle(c).visibility === 'hidden') continue;
      out.push({ x0: r.left - pr.left - CTRL_PAD, x1: r.right - pr.left + CTRL_PAD, y0: r.top - pr.top - CTRL_PAD, y1: r.bottom - pr.top + CTRL_PAD });
    }
    return out;
  }
  // whether a control of the plane is on top at every one of the marker's nine sample points: the marker is not seen. Nine hit tests, only for a point that a control covers and that has no free spot, once per labels pass
  function markerHidden(pane, x, y) {
    const plot = pane.ocanvas && pane.ocanvas.parentElement;
    if (!plot) return false;
    const pr = plot.getBoundingClientRect();
    const samples = [[0, 0]];
    for (let k = 0; k < 8; k++) samples.push([MARKER_R * Math.cos(k * Math.PI / 4), MARKER_R * Math.sin(k * Math.PI / 4)]);
    return samples.every(([dx, dy]) => {
      const e = document.elementFromPoint(pr.left + x + dx, pr.top + y + dy);
      return !!e && e !== plot && e.tagName !== 'CANVAS' && plot.contains(e);
    });
  }
  function flushLabelsIn(pane, r) {
    const ctx = pane.ctx, W = pane.w, H = pane.h;
    const lite = !!r.lite;
    // hard obstacles: markers (points, roots, curve ends), handles of the selected shape and the cut handles (a frame between two planes' marks too)
    const marks = r.marks;
    const hard = [];
    const sel = pane === paneL && lFlat() && leftStage() === 0 ? S.shapes.find((x) => x.id === selected) : null;
    if (sel) {
      try { for (const [, z] of Region.handlesOf(sel)) { const [x, y] = pane.w2s(z); hard.push({ x0: x - 7, x1: x + 7, y0: y - 7, y1: y + 7 }); } } catch (e) { /* no handles */ }
    }
    if (pane === paneL && lFlat()) for (const hd of cutHandlesL.concat(cutMarksL)) hard.push({ x0: hd.x - 8, x1: hd.x + 84, y0: hd.y - 11, y1: hd.y + 11 });
    // (the plane's own controls, over its canvas: the legend chips, the view buttons, the phone's button column. Read at a full
    // placement only: a pass on the move keeps the offsets of the last one)
    const ctrl = lite ? [] : controlBoxes(pane);
    hard.push(...ctrl);
    // soft obstacles: the curves, as a 4px occupancy grid
    const G = 4, gw = Math.ceil(W / G) + 2, gh = Math.ceil(H / G) + 2;
    let grid = null;
    const mark = (x0, y0, x1, y1) => {
      const n = Math.min(400, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2));
      for (let i = 0; i <= n; i++) {
        const u = n ? i / n : 0, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
        if (x < -G || y < -G || x > W + G || y > H + G) continue;
        grid[(Math.floor(y / G) + 1) * gw + Math.floor(x / G) + 1] = 1;
      }
    };
    const markXY = (xy) => {
      for (let i = 2; i + 1 < xy.length; i += 2) {
        const ax = xy[i - 2], ay = xy[i - 1], bx = xy[i], by = xy[i + 1];
        if (!Number.isFinite(ax + ay + bx + by)) continue;
        if (Math.abs(bx - ax) + Math.abs(by - ay) > 2 * (W + H)) continue;   // a jump across a cut, not a curve
        if ((ax < 0 && bx < 0) || (ay < 0 && by < 0) || (ax > W && bx > W) || (ay > H && by > H)) continue;
        mark(ax, ay, bx, by);
      }
    };
    for (const c of r.curves) {
      if (!grid) grid = new Uint8Array(gw * gh);
      if (c.xy) { markXY(c.xy); continue; }
      for (const s of c.list || []) {
        if (s.visible === false || kindType(s) === 'point') continue;
        for (const p of labelPolysOf(s)) {
          const n = p.length / 2, stride = Math.max(1, Math.floor(n / 600)), xy = [];
          for (let i = 0; i < n; i += stride) {
            const w = c.F(C(p[2 * i], p[2 * i + 1]));
            if (CX.isFin(w)) { const q = pane.w2s(w); xy.push(q[0], q[1]); } else xy.push(NaN, NaN);
          }
          if (stride > 1 && (n - 1) % stride) { const w = c.F(C(p[p.length - 2], p[p.length - 1])); if (CX.isFin(w)) xy.push(...pane.w2s(w)); }
          markXY(xy);
        }
      }
    }
    const curveCost = (x0, y0, x1, y1) => {
      if (!grid) return 0;
      let n = 0;
      const i0 = Math.max(0, Math.floor((x0 + 1) / G) + 1), i1 = Math.min(gw - 1, Math.floor((x1 - 1) / G) + 1);
      const j0 = Math.max(0, Math.floor((y0 + 1) / G) + 1), j1 = Math.min(gh - 1, Math.floor((y1 - 1) / G) + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) n += grid[j * gw + i];
      return n;
    };
    // merge labels at one point (a root on a shape point, a target on an image point)
    const groups = [];
    for (const it of r.items) {
      const g = groups.find((q) => Math.abs(q.x - it.x) < 2.5 && Math.abs(q.y - it.y) < 2.5);
      const word = /\s|[a-z]{3,}/i.test(it.text) && !/^[a-z][′″‴⁽]?/i.test(it.text.slice(0, 2)) ? true : !!it.word;
      if (g) { if (!g.texts.includes(it.text)) g.texts.push(it.text); g.word = g.word && word; g.chrome = g.chrome || !!it.chrome; g.avoid = g.avoid.concat(it.avoid || []); }
      else groups.push({ x: it.x, y: it.y, texts: [it.text], word, id: it.id, chrome: !!it.chrome, avoid: it.avoid || [], ink: it.ink });
    }
    // (an item with chrome set keeps off the controls drawn over the plane, labelChrome)
    const chrome = groups.some((g) => g.chrome) ? labelChrome(pane) : [];
    const placed = [];
    const th = 13;
    let mcx = 0, mcy = 0;
    for (const m of marks) { mcx += m[0] / marks.length; mcy += m[1] / marks.length; }
    ctx.save();
    ctx.setTransform(pane.dpr, 0, 0, pane.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round'; ctx.lineWidth = HALO_W;
    for (const g of groups) {
      const text = g.texts.join(' = ');
      ctx.font = g.word ? wordFont() : `italic 500 13px ${TH.math}`;
      const tw = ctx.measureText(text).width;
      // NE, NW, SE, SW; then E, W, N, S; then the diagonals one step further out
      const cands = [[7, -7, 0], [-7 - tw, -7, 0], [7, 7 + th, 0], [-7 - tw, 7 + th, 0],
        [10, th / 2 - 1, 0.6], [-10 - tw, th / 2 - 1, 0.6], [-tw / 2, -10, 0.6], [-tw / 2, 10 + th, 0.6],
        [13, -13, 2], [-13 - tw, -13, 2], [13, 13 + th, 2], [-13 - tw, 13 + th, 2]];
      // in a cluster (roots on a circle), straight out from the cluster's centre
      const ux = g.x - mcx, uy = g.y - mcy, ul = Math.hypot(ux, uy);
      if (marks.length > 2 && ul > 1) {
        for (const [d, pen] of [[9, 0.3], [16, 1.2]]) {
          const ax = g.x + d * ux / ul, ay = g.y + d * uy / ul;
          cands.splice(4, 0, [ax - g.x + (ux / ul - 1) * tw / 2, ay - g.y + (uy / ul + 1) * th / 2, pen]);
        }
      }
      // a candidate spot at offset (dx, dy) from the point, or null when a label, a marker or a handle is there
      const evalCand = (dx, dy, pen) => {
        const x0 = g.x + dx, y1 = g.y + dy, y0 = y1 - th, x1 = x0 + tw;
        if (x0 < 2 || x1 > W - 2 || y0 < 2 || y1 > H - 2) return null;
        const hit = (b) => x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0;
        if (placed.some(hit) || hard.some(hit) || (g.chrome && chrome.some(hit))) return null;
        if (marks.some(([mx, my, rad]) => (Math.abs(mx - g.x) >= 2.5 || Math.abs(my - g.y) >= 2.5) && x0 < mx + rad && x1 > mx - rad && y0 < my + rad && y1 > my - rad)) return null;
        // a label nearer another marker than its own reads as that marker's: allowed only as a last resort
        const bx = (x0 + x1) / 2, by = (y0 + y1) / 2, dOwn = Math.hypot(bx - g.x, by - g.y);
        const amb = marks.some(([mx, my]) => (Math.abs(mx - g.x) >= 2.5 || Math.abs(my - g.y) >= 2.5) && Math.hypot(bx - mx, by - my) < dOwn - 1);
        const cc = curveCost(x0, y0, x1, y1), av = g.avoid.filter(hit).length;
        return { x: x0, y: y1, cost: Math.min(CURVE_COST_CAP, CURVE_COST_PER * cc) + pen + (amb ? AMBIGUOUS_COST : 0) + AVOID_COST * av };
      };
      const slot = g.id !== undefined ? labelSlots.get(g.id) : undefined;
      let x, y, leader = false;
      if (lite && g.id !== undefined) {
        // on the move: the last full placement's offset, drawn as it is
        [x, y] = [g.x + (slot || LABEL_DEFAULT)[0], g.y + (slot || LABEL_DEFAULT)[1]];
        leader = !!(slot && slot[2]);
      } else {
        // at rest: the best candidate for the view alone, so a resting picture does not depend on the path taken to it
        let best = null, bestCost = Infinity;
        for (const [dx, dy, pen] of cands) {
          const e = evalCand(dx, dy, pen);
          if (e && e.cost < bestCost) { best = e; bestCost = e.cost; if (e.cost === 0) break; }
        }
        // a point under a control (the phone's key column rises over it): its label stands left of that control, joined to the point by a leader
        const cover = best ? null : ctrl.find((b) => g.x > b.x0 && g.x < b.x1 && g.y > b.y0 && g.y < b.y1);
        if (cover) {
          for (let k = 0; k <= LEADER_ROWS * 2 && !best; k++) {
            const row = k % 2 ? (k + 1) / 2 : -k / 2;
            best = evalCand(cover.x0 - tw - g.x, row * (th + 2), LEADER_COST);
          }
          leader = !!best && !markerHidden(pane, g.x, g.y);
        }
        if (!best) continue;   // no free spot: dropped, never printed over another label or a handle
        ({ x, y } = best);
        if (g.id !== undefined) labelSlots.set(g.id, leader ? [x - g.x, y - g.y, true] : [x - g.x, y - g.y]);
      }
      placed.push({ x0: x - 1, x1: x + tw + 1, y0: y - th - 1, y1: y + 2, text, leader });
      if (leader) {
        ctx.beginPath(); ctx.moveTo(x + tw + 1, y - th / 2 + 1); ctx.lineTo(g.x, g.y);
        ctx.strokeStyle = TH.halo; ctx.lineWidth = HALO_W; ctx.stroke();
        ctx.strokeStyle = g.ink || TH.ink; ctx.lineWidth = LEADER_W; ctx.stroke();
        ctx.lineWidth = HALO_W;
      }
      ctx.strokeStyle = TH.halo; ctx.strokeText(text, x, y);
      ctx.fillStyle = g.ink || TH.ink; ctx.fillText(text, x, y);
    }
    ctx.restore();
    if (!lite) pruneLabelSlots();
    if (labelProbe) pane.labelsPlaced = placed;   // (what the last pass put down, kept only where a probe is set: the suites compare it at rest and after a glide)
  }
  // (a point of plane s seen in plane k > s is its image under k − s steps: that many primes; Hₜ's marks (< 0)
  // as they are)
  const primesOf = (s, p) => (p > 0 ? Math.max(0, p - shapeStage(s)) : p || 0);
  function drawPoints(pane, F, opt = {}) {
    if (artMode) return;
    const ctx = pane.ctx;
    let pi = 0;
    const labels = [];
    // (opt.k: the plane drawn; a shape of a later plane is not, of an earlier one its image)
    const list = opt.list || S.shapes.filter((s) => !!shapeF(s, F, opt.k));
    // (opt.lite: a view on the move, a glide or a scrub, has no curves to keep the labels off: sampling every curve through the
    // plane's map costs up to 600 evaluations a curve. Its labels keep their last full placement's offsets, so they do not
    // re-pick; the full placement of the view at rest keeps the curves off)
    if (!opt.thin && !opt.lite) labelCurves(pane, F, list.filter((s) => !shapeStage(s)));   // labels keep off these curves
    for (const s of list) {
      if (s.visible === false || kindType(s) !== 'point') continue;
      const mk = Construct.pointMark(s);   // ('helper' | 'ring' | null)
      const idx = mk === 'helper' ? -1 : pi++;
      if (s._atInf) continue;
      const w = (opt.list ? F : shapeF(s, F, opt.k))(C(s.p[0], s.p[1]));
      if (!CX.isFin(w)) continue;
      const [x, y] = pane.w2s(w);
      if (x < -20 || y < -20 || x > pane.w + 20 || y > pane.h + 20) continue;
      const ink = shapeInk(s);
      if (mk) {
        // the same outer extent as a dot (r 4 and its halo reach 5 px): a 1.5 px ring at r 3.5
        // inside a 3.5 px halo (1 px each side of the ring), unfilled, so it reads hollow on any pattern
        const rr = mk === 'helper' ? (opt.thin ? 2 : 2.75) : (opt.thin ? 2.4 : 3.5);
        ctx.strokeStyle = TH.halo; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = ink.edge; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
        if (!opt.thin && s.id === selected && (opt.domain || (opt.editK > 0 && shapeStage(s) === opt.editK))) { ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke(); }
        if (!opt.thin && mk !== 'helper') labels.push({ x, y, id: s.id, text: opt.target ? targetLabel(s, idx) : pointLabel(s, idx, primesOf(s, opt.primes)), word: !!(s.label && (I18N.lang === 'en' ? /\s|[A-Za-z]{3,}/ : /\s|\p{L}{3,}/u).test(s.label)) });
        continue;
      }
      ctx.fillStyle = ink.edge;
      ctx.strokeStyle = TH.halo;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, opt.thin ? 2.6 : 4, 0, TAU); ctx.stroke(); ctx.fill();
      if (!opt.thin && s.id === selected && (opt.domain || (opt.editK > 0 && shapeStage(s) === opt.editK))) { ctx.strokeStyle = ink.edge; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.stroke(); }
      if (!opt.thin) labels.push({ x, y, id: s.id, text: opt.target ? targetLabel(s, idx) : pointLabel(s, idx, primesOf(s, opt.primes)), word:!!(s.label && (I18N.lang === 'en' ? /\s|[A-Za-z]{3,}/ : /\s|\p{L}{3,}/u).test(s.label)) });
    }
    if (labels.length) { labelReg(pane).lite = !!opt.lite; placeLabels(ctx, pane, labels); }
  }
  // branch cuts and poles of step k+1 live in the plane of stage k
  const offEdge = (pane, x, y, m) => x < m || y < m || x > pane.w - m || y > pane.h - m;
  // a chain the GPU refuses draws no plane, and the status card is the plane's: its cuts, their handles and θ chips are not drawn over the card's words
  const chainRefused = () => { const st = GLR.frameStatus ? GLR.frameStatus() : null; return !!(st && st.error); };
  function drawCuts(pane, k, editable, thin) {
    if (artMode) return [];
    if (chainRefused()) { carriedCuts = []; return []; }
    const handles = [];
    if (editable && !thin) drawCarriedCuts(pane, k, handles);
    const st = S.steps[k];
    const b = built[k];
    if (!st || st.on === false || !b || b.error) return handles;
    const ctx = pane.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    for (const [i, c] of b.cuts.entries()) {
      let x0, y0, x1, y1;
      if (c.kind === 'ray') {
        const d = C(Math.cos(c.ang), Math.sin(c.ang));
        const cl = Region.clipLine(c.p, d, Region.expandBox(pane.box(), 1.2), 0);
        if (!cl) continue;
        [x0, y0] = pane.w2s(cl[0]); [x1, y1] = pane.w2s(cl[1]);
        if (c.editable && editable) {
          const bx = pane.box();
          let R = Math.min(bx.x1 - bx.x0, bx.y1 - bx.y0) * 0.33;
          // (st.handleR: an example's own radius, clear of its curve, while that is in view and 20 px from the centre)
          if (st.handleR > 0) { const q = pane.w2s(CX.add(c.p, CX.scale(d, st.handleR))), o = pane.w2s(c.p); if (!offEdge(pane, q[0], q[1], 24) && Math.hypot(q[0] - o[0], q[1] - o[1]) >= 20) R = st.handleR; }
          const [hx, hy] = pane.w2s(CX.add(c.p, CX.scale(d, R)));
          handles.push({ x: hx, y: hy, step: k + 1, p: c.p, deg: st.params.cut ?? 180 });
        }
      } else if (c.kind === 'seg') {
        [x0, y0] = pane.w2s(c.a); [x1, y1] = pane.w2s(c.b);
      } else if (c.kind === 'circle' || c.kind === 'vline') {
        // a series' region of convergence: dashed, in the cut ink, over its halo
        ctx.setLineDash([6, 4]);
        for (const [style, w, a] of [[TH.halo, thin ? 2.5 : 3.5, TH.haloA], [TH.cut, thin ? 1.25 : 1.75, 1]]) {
          ctx.strokeStyle = style; ctx.lineWidth = w; ctx.globalAlpha = a;
          ctx.beginPath();
          if (c.kind === 'circle') { const [cx, cy] = pane.w2s(c.c), [ex] = pane.w2s(CX.add(c.c, C(c.r, 0))); ctx.arc(cx, cy, Math.abs(ex - cx), 0, TAU); } else { const bx = pane.box(), [px0, py0] = pane.w2s(C(c.x, bx.y0)), [px1, py1] = pane.w2s(C(c.x, bx.y1)); ctx.moveTo(px0, py0); ctx.lineTo(px1, py1); }
          ctx.stroke();
        }
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        continue;
      } else continue;
      cutSaid(pane, `own|${k}|${i}`, c, nearPane(pane, [x0, y0], [x1, y1], 0));
      ctx.strokeStyle = TH.halo; ctx.globalAlpha = TH.haloA; ctx.lineWidth = thin ? 2.5 : 3.5;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = TH.cut; ctx.lineWidth = thin ? 1.25 : 1.75;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      if (!thin && c.kind === 'ray') {
        // hatches on the closed side (the side whose values the cut takes: clockwise of the ray)
        const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
        const nx = -uy, ny = ux;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        for (let t = 8; t < L; t += 7) { const px = x0 + ux * t, py = y0 + uy * t; ctx.moveTo(px, py); ctx.lineTo(px + (nx - ux) * 3.54, py + (ny - uy) * 3.54); }
        ctx.stroke();
        branchDot(pane, c.p);
      }
    }
    const sc = thin ? 0.66 : 1;
    // a zeros-and-poles step: its handles draw them in its input plane (drawZpHandles); elsewhere (a figure, the
    // thumbnails) its zeros are dots in the zero ink beside the pole crosses
    if (b.def && b.def.id === 'zp') {
      if (editable && !figMode && lFlat()) { ctx.restore(); return handles; }
      for (const z of b.zp.zeros) {
        if (!CX.isFin(z)) continue;
        const [x, y] = pane.w2s(z);
        if (thin && offEdge(pane, x, y, 4 * sc + 2)) continue;   // (a card never shows half a mark)
        ctx.fillStyle = TH.zero; ctx.strokeStyle = TH.halo; ctx.lineWidth = 2.5 * sc;
        ctx.beginPath(); ctx.arc(x, y, 4 * sc, 0, TAU); ctx.stroke(); ctx.fill();
      }
    }
    for (const p of b.poles) {
      if (!CX.isFin(p)) continue;
      const [x, y] = pane.w2s(p);
      const r = 4.5 * sc;
      if (thin && offEdge(pane, x, y, r + 2)) continue;
      const cross = () => { ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); };
      ctx.strokeStyle = TH.halo; ctx.lineWidth = 4 * sc; cross();
      ctx.strokeStyle = TH.pole; ctx.lineWidth = 1.75 * sc; cross();
    }
    ctx.restore();
    return handles;
  }
  // The point z of the cut's plane (stage a) that lands on w in plane b, F = the map between them, on the branch of q0:
  // of the exact preimages of w (the inverse branches, whatever the cut), the one nearest q0; else reached from q0 by
  // moving the target from F(q0) to w in small steps, a Newton solve at each (the continuation keeps the drag on one
  // branch). Off the image of F's branch (the exact preimages are then none) the continuation runs on Fc, the same map
  // with its cut turned half a turn away (cutFree), so a drag leaves the image either way. Null where there is none.
  // With no plane b (F the picture of a frame between two planes, the glide's map at its u) the continuation alone
  function cutPull(F, w, q0, a, b, Fc) {
    const ex = b == null ? null : exactPre(a, b, [w.re, w.im]);
    if (ex && ex.zs.length) {
      let best = null, bd = Infinity;
      for (const z of ex.zs) { const d = CX.abs(CX.sub(z, q0)); if (d < bd) { bd = d; best = z; } }
      return best;
    }
    const G = Fc || F, w0 = G(q0), win = stageWin(a);
    return CX.isFin(w0) ? trackRoot(G, q0, 1, w0, w, Math.max(win.x1 - win.x0, win.y1 - win.y0), performance.now() + PRE_TRACK_MS) : null;
  }
  // The map from plane a to plane b of the cut handle's step j with its cut half a turn from the ray's, on the sheet that
  // agrees with the step's own values on the counter-clockwise side of the ray about p at q0 (there it is analytic, so a
  // pointer that leaves the image of the branch keeps a preimage). Null where the step has no sheet number to match
  // (CUT_SIDE: the turn, in radians, from the ray to the second point tested on its counter-clockwise side)
  const CUT_SIDE = 0.05;
  function cutFree(j, q0, p, a, b) {
    const st = S.steps[j - 1], bt = built[j - 1];
    if (!st || !bt || !bt.def || !bt.def.params.some((q) => q.key === 'k') || !Number.isFinite(Number(st.params.cut))) return null;
    const rel = CX.sub(q0, p), q1 = CX.add(p, CX.mul(rel, C(Math.cos(CUT_SIDE), Math.sin(CUT_SIDE))));
    const w0 = bt.f(q0), w1 = bt.f(q1), k0 = Math.round(+st.params.k || 0);
    // 1e-9 (relative): the candidate sheet must reproduce the step's own values at both samples, so a neighbouring sheet, whose values differ by far more, is rejected
    const near = (u, v) => CX.isFin(u) && CX.isFin(v) && CX.abs(CX.sub(u, v)) <= 1e-9 * (1 + CX.abs(v));
    for (const dk of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
      let f = null;
      try { f = Funcs.build({ type: st.type, params: Object.assign({}, st.params, { cut: Number(st.params.cut) + 180, k: k0 + dk }) }).f; } catch (e) { f = null; }
      if (typeof f !== 'function' || !near(f(q0), w0) || !near(f(q1), w1)) continue;
      const fs = [];
      for (let i = a + 1; i <= b; i++) { const g = i === j ? f : stepFn(i); if (g) fs.push(g); }
      return (z) => { for (const g of fs) z = g(z); return z; };
    }
    return null;
  }
  // The pieces of the screen curves that lie on no earlier part of their own path: a curve that winds round a circle (the
  // image of a cut under z^i or the logarithm) traces it many times, and a dash pattern laid over each turn from its own
  // phase fills the turns' gaps. A segment that lies within CUT_OVERLAP_PX of an earlier one (at least CUT_TURN_PX of the
  // path before it, with a direction within CUT_PARALLEL of it, either way round) is left out, and the pen lifts there.
  // Returns the polylines to stroke (null points break a polyline, as in the input)
  // (CUT_PARALLEL: the cosine of the angle between two segments that still count as one direction, 15°; CUT_JUMP: the share
  // of the pane's longer side that a step between two samples may span before the pen lifts)
  const CUT_OVERLAP_PX = 1.2, CUT_TURN_PX = 24, CUT_CELL_PX = 12, CUT_PARALLEL = 0.97, CUT_JUMP = 0.25;
  // (a grid cell's number: cell coordinates are far below 2^15 on a screen)
  const cutCellKey = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
  function distinctArcs(curves) {
    const out = [], grid = new Map();
    for (const pts of curves) {
      let pen = null, arc = 0, cur = null;
      const lift = () => { if (cur && cur.length > 1) out.push(cur); cur = null; };
      for (const q of pts) {
        if (!q) { lift(); pen = null; continue; }
        if (!pen) { pen = q; continue; }
        const dx = q[0] - pen[0], dy = q[1] - pen[1], len = Math.hypot(dx, dy);
        if (!(len > 0)) { pen = q; continue; }
        const ux = dx / len, uy = dy / len, mx = (q[0] + pen[0]) / 2, my = (q[1] + pen[1]) / 2;
        const cx = Math.floor(mx / CUT_CELL_PX), cy = Math.floor(my / CUT_CELL_PX);
        let seen = false;
        for (let i = -1; i <= 1 && !seen; i++) {
          for (let j = -1; j <= 1 && !seen; j++) {
            for (const g of grid.get(cutCellKey(cx + i, cy + j)) || []) {
              if (arc - g.arc < CUT_TURN_PX || Math.abs(ux * g.ux + uy * g.uy) < CUT_PARALLEL) continue;
              const rx = mx - g.mx, ry = my - g.my;
              if (Math.abs(rx * g.uy - ry * g.ux) < CUT_OVERLAP_PX && Math.abs(rx * g.ux + ry * g.uy) <= g.len / 2 + CUT_OVERLAP_PX) { seen = true; break; }
            }
          }
        }
        if (seen) lift();
        else {
          if (!cur) cur = [pen];
          cur.push(q);
          const key = cutCellKey(cx, cy);
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push({ mx, my, ux, uy, len, arc });
        }
        arc += len;
        pen = q;
      }
      lift();
    }
    return out;
  }
  // a curve given as screen points (null where there is none), stroked halo then cut ink, the pen lifted at a gap or a
  // jump of more than a quarter of the pane, and each distinct arc stroked once (distinctArcs); dash, the dash pattern, starts
  // dashOffset px into it on every arc (the offset holds for a bank drawn as one run: an arc after a pen lift starts at it too)
  function strokeCurves(pane, curves, dash, dashOffset = 0) {
    const ctx = pane.ctx;
    ctx.setLineDash(dash || []); ctx.lineDashOffset = dashOffset;
    const arcs = distinctArcs(curves.map((pts) => {
      let pen = null;
      return pts.flatMap((q) => {
        if (!q || Math.abs(q[0]) > 1e5 || Math.abs(q[1]) > 1e5) { pen = null; return [null]; }
        const jump = pen && Math.hypot(q[0] - pen[0], q[1] - pen[1]) > CUT_JUMP * Math.max(pane.w, pane.h);
        pen = q;
        return jump ? [null, q] : [q];
      });
    }));
    for (const [wd, al, col] of [[3.5, TH.haloA, TH.halo], [1.75, 1, TH.cut]]) {
      ctx.strokeStyle = col; ctx.globalAlpha = al; ctx.lineWidth = wd;
      ctx.beginPath();
      for (const pts of arcs) {
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.globalAlpha = 1;
  }
  // (CUT_FLAT: under the 1.75 px stroke's half width, so a split chord never shows; CUT_DEPTH: a turn between two samples
  // is under 1.5 rad and 2^6 pieces of it are under 0.03 rad, which a circle of 100 px keeps within CUT_FLAT; CUT_BEND: a
  // chord of c px along an arc that turns by t rad is off it by about c t / 8, so a pair is tested only where c t exceeds
  // 8 CUT_FLAT, t read off the neighbouring chords: a straight bank costs no sample beyond the base set; CUT_SHARP: the
  // turn (rad) at a thinned chord's end past which it takes the full set's samples whatever its length, as at a corner
  // of the image, where c t / 8 falls short. A chord across a right-angled corner (the strips of arcosh and arccos)
  // turns by 90° over its two ends, so by 45° at one of them at least: 20° takes it with room to spare; CUT_LONG_DEPTH: the
  // halvings of a long chord near the pane, 2^12 pieces, so a straight bank stays one line up to zooms where its samples
  // are 4096 jump spans apart)
  const CUT_FLAT = 0.75, CUT_DEPTH = 6, CUT_SAMPLES = 480, CUT_BEND = 8 * CUT_FLAT, CUT_SHARP = 0.35, CUT_LONG_DEPTH = 12;
  // the distance (px) of the point q from the segment a-b
  function segDist(q, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0;
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
  }
  // One bank of the ray c (side +1 the counter-clockwise one) under F: the exact image of each sample, as screen points (null
  // where there is none; proj lifts a point of the plane to the screen, as a globe's, null when hidden) and as the plane's
  // points [re, im]. The samples run along the ray quadratically over its first 5/6 and geometrically past it; every
  // `step`-th of the full set is taken (step 4: a quarter of them, the same radii), a glide's frames being drawn
  // many times a second. A step of two visible samples whose midpoint is more than CUT_FLAT px off the segment between
  // them is split there, down to CUT_DEPTH halvings: near a branch point the image winds round a circle in turns a
  // sample apart, and the chords would cut across it. Where a chord of the `step`-th samples bends (CUT_BEND,
  // CUT_SHARP), the full set's samples between its ends are taken too, and split as the full set splits them: where the
  // image bends, as at a corner of arcosh's half-strip, a glide frame's polyline is the full set's, its length past
  // the bend is the same, and the dashes laid along it (strokeCurves) keep their phase when the glide arrives on the
  // plane at rest. A visible chord longer than strokeCurves' jump (CUT_JUMP of the pane) that passes near the pane is
  // halved until it is not, down to CUT_LONG_DEPTH halvings, a split's flat pieces as well. wq: the plane's point of
  // each screen point, in pts' order
  function cutBank(pane, c, F, side, win, proj, step = 1) {
    const a = c.ang + side * 1e-7, Rm = 1.5 * Math.max(win.x1 - win.x0, win.y1 - win.y0) + CX.abs(c.p);
    const pts = [], ws = [], wq = [];
    const at = (i) => {
      const rr = i <= 400 ? Rm * Math.pow(i / 400, 2) : Rm * Math.pow(1e4, (i - 400) / 80);
      const w = F(C(c.p.re + rr * Math.cos(a), c.p.im + rr * Math.sin(a)));
      return { i, w, q: CX.isFin(w) ? (proj ? proj(w) : pane.w2s(w)) : null };
    };
    const put = (p) => { pts.push(p.q); wq.push(p.w); if (CX.isFin(p.w)) ws.push([p.w.re, p.w.im]); };
    // (a chord near the pane longer than the step strokeCurves takes for a jump is halved until it is not: a straight bank
    // seen at a high zoom, its samples hundreds of px apart, is one line, and a real jump stays a long chord at any depth)
    const jump = CUT_JUMP * Math.max(pane.w, pane.h);
    const long = (i0, p0, i1, p1, depth) => {
      if (depth >= CUT_LONG_DEPTH || !p0.q || !p1.q || Math.hypot(p1.q[0] - p0.q[0], p1.q[1] - p0.q[1]) <= jump || !nearPane(pane, p0.q, p1.q, jump)) return;
      const im = (i0 + i1) / 2, pm = at(im);
      long(i0, p0, im, pm, depth + 1); put(pm); long(im, pm, i1, p1, depth + 1);
    };
    // (a piece split leaves, flat or at the depth limit, is halved as a long chord is: flat pieces of a gently curved bank
    // at a high zoom are as long)
    const split = (i0, p0, i1, p1, depth) => {
      if (!p0.q || !p1.q) return;
      const im = (i0 + i1) / 2, pm = depth < CUT_DEPTH ? at(im) : null;
      if (!pm || !pm.q || segDist(pm.q, p0.q, p1.q) <= CUT_FLAT) { long(i0, p0, i1, p1, 0); return; }
      split(i0, p0, im, pm, depth + 1); put(pm); split(im, pm, i1, p1, depth + 1);
    };
    // (the direction of the chord k -> k + 1 of the samples s; null where either end is hidden or there is no chord)
    const dir = (s, k) => {
      const p = s[k], q = s[k + 1];
      return p && q && p.q && q.q ? Math.atan2(q.q[1] - p.q[1], q.q[0] - p.q[0]) : null;
    };
    const turn = (d0, d1) => (d0 == null || d1 == null ? 0 : Math.abs(Math.atan2(Math.sin(d1 - d0), Math.cos(d1 - d0))));
    // (the chord k - 1 -> k of s, both ends visible: its length and the larger turn at its ends; null otherwise)
    const bend = (s, k) => {
      if (!(k > 0 && s[k - 1].q && s[k].q)) return null;
      const d = dir(s, k - 1), len = Math.hypot(s[k].q[0] - s[k - 1].q[0], s[k].q[1] - s[k - 1].q[1]);
      return { len, t: Math.max(turn(dir(s, k - 2), d), turn(d, dir(s, k))) };
    };
    let base = [];
    for (let i = 0; i <= CUT_SAMPLES; i += step) base.push(at(i));
    if (step > 1) {
      const dense = [base[0]];
      for (let k = 1; k < base.length; k++) {
        const b = bend(base, k);
        if (b && (b.len * b.t > CUT_BEND || b.t > CUT_SHARP)) {
          for (let i = base[k - 1].i + 1; i < base[k].i; i++) dense.push(at(i));
        }
        dense.push(base[k]);
      }
      base = dense;
    }
    for (let k = 0; k < base.length; k++) {
      const b = bend(base, k);
      if (b && b.len * b.t > CUT_BEND) split(base[k - 1].i, base[k - 1], base[k].i, base[k], 0);
      else if (b && b.len > jump) long(base[k - 1].i, base[k - 1], base[k].i, base[k], 0);
      put(base[k]);
    }
    return { pts, ws, wq };
  }
  // whether the segment a-b of the screen comes within pad px of the pane (its parameter range inside the padded pane, by slabs)
  function nearPane(pane, a, b, pad) {
    let from = 0, to = 1;
    for (const [p0, d, size] of [[a[0], b[0] - a[0], pane.w], [a[1], b[1] - a[1], pane.h]]) {
      if (d === 0) { if (p0 < -pad || p0 > size + pad) return false; continue; }
      const t0 = (-pad - p0) / d, t1 = (size + pad - p0) / d;
      from = Math.max(from, Math.min(t0, t1)); to = Math.min(to, Math.max(t0, t1));
    }
    return to >= from;
  }
  // The cuts' image curves with no handle, in the picture mapFor describes: mapFor(j - 1) is the map from the plane the
  // cut of step j lives in to the picture (null: that cut has no image there); proj lifts a plane point to the screen (a
  // globe's), the plane's own scale without it; step thins the samples (cutBank). pre = { k, jMin, H, bt }: the cuts of the
  // steps from jMin on, which live in planes after the picture's, drawn as their preimages in plane k (the exact curves
  // the plane k at rest draws) carried by H (a map of plane k to the picture; none: the identity). The banks are stroked
  // as drawCarriedCuts draws them, and the picture's forced cuts after them (drawReptCuts: bt, a glide frame's, reptOpOf; their dots with look). look = { own, marks } makes the picture the cut's look at rest as well: with own(j0) true for the plane j0 a cut lives in, the hatches on the closed side of each
  // cut's solid bank and the dot at the image of its branch point (the marks of the plane the cut lives in); marks, an array (or null: no handles), takes the editable cuts' handles
  // ({ x, y, step, deg, p, q, F, from }, for drawCutHandles: the branch point p, the handle's point q on the ray, F and the cut's plane from, which a drag of the handle pulls the
  // pointer back through, cutPull)
  function drawCutCurvesAt(pane, mapFor, proj, pre, step = 1, look = null) {
    if (artMode) return;
    carriedCuts = [];
    if (chainRefused() || svCutsHiddenTest) return;
    pane.ctx.save();
    pane.ctx.lineCap = 'round'; pane.ctx.lineJoin = 'round';
    for (let j = 1; j <= S.steps.length; j++) {
      const st = S.steps[j - 1], b = built[j - 1], F = st && st.on !== false && b && !b.error ? mapFor(j - 1) : null;
      if (!F) continue;
      for (const [n, c] of b.cuts.entries()) {
        if (c.kind !== 'ray') continue;
        const win = stageWin(j - 1);
        // (the clockwise bank is dashed under the solid one: where the two coincide, as along the whole ray of a cut at the start of a glide, the dashes are left out, so the
        // line is the single one the plane at rest draws; the dashes after a run left out at the bank's start keep their phase from that start, as the plane at rest
        // draws them, by the run's length as the dash offset)
        const banks = [-1, 1].map((side) => cutBank(pane, c, F, side, win, proj, step)), solid = banks[1].pts;
        banks.forEach(({ pts, ws }, i) => {
          const side = i ? 1 : -1;
          carriedCuts.push({ step: j, solid: side > 0, w: ws, s: pts });
          if (side > 0) { strokeCurves(pane, [pts], []); } else {
            const kept = pts.map((q, k) => (q && solid[k] && Math.hypot(q[0] - solid[k][0], q[1] - solid[k][1]) < CUT_COINCIDE_PX ? null : q));
            let lead = 0;
            for (let k = 1; k < pts.length && !kept[k - 1] && pts[k - 1] && pts[k]; k++) lead += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
            strokeCurves(pane, [kept], [6, 4], lead);
          }
          if (look && look.own && look.own(j - 1) && side > 0) hatchCurve(pane, pts, hatchFrom(pane, c, F, proj, pts));
        });
        cutSaid(pane, `at|${j}|${n}`, banksRay(banks), cutInView(pane, banks.map((bk) => bk.pts)));
        if (look && look.own && look.own(j - 1)) branchDot(pane, F(c.p), proj);
        if (look && look.marks && c.editable) {
          const h = cutHandleAt(pane, F, c, st, win, proj, !!(look.own && look.own(j - 1)));
          if (h) look.marks.push({ x: h.s[0], y: h.s[1], step: j, deg: st.params.cut ?? 180, p: c.p, q: h.q, F, from: j - 1 });
        }
      }
    }
    if (pre) {
      for (let j = Math.max(pre.k + 2, pre.jMin); j <= S.steps.length; j++) {
        const st = S.steps[j - 1], b = built[j - 1];
        if (!st || st.on === false || !b || b.error || derivIn(pre.k, j - 1)) continue;
        for (const [i, c] of b.cuts.entries()) {
          if (c.kind !== 'ray') continue;
          const tracks = cutPreTracks(pre.k, j, c);
          const ws = tracks.map((t) => t.map((z) => (pre.H ? pre.H(z) : z)));
          const pts = ws.map((t) => t.map((w) => (CX.isFin(w) ? (proj ? proj(w) : pane.w2s(w)) : null)));
          strokeCurves(pane, pts);
          carriedCuts.push({ step: j, solid: true, pre: true, w: ws.map((t) => t.filter(CX.isFin).map((w) => [w.re, w.im])), s: pts });
          cutSaid(pane, `pre|${j}|${i}`, null, cutInView(pane, pts));
        }
      }
    }
    const op = reptOpOf(pre);
    drawReptCuts(pane, op, pre ? stageWin(pre.k) : null, proj, step, !!look, reptSeamOf(pre, op));
    pane.ctx.restore();
  }
  // the REPT op that draws the picture drawCutCurvesAt's pre describes, or null: at rest (no H) plane pre.k's from plane 0
  // (invPlan); a frame of one step's glide (pre.bt, svBetween's), the whole plane's path at its u (invHomPath). Only a
  // picture that carries a Repeat block (repeatIn) is planned for it
  function reptOpOf(pre) {
    const bt = pre && pre.H ? pre.bt : null;
    if (!pre || (pre.H && (!bt || bt.all)) || !repeatIn({ mode: 0, a: 0, b: bt ? bt.b : pre.k })) return null;
    const plan = bt ? invHomPath(SV_ALL, 0, bt.b, bt.u, () => svSheetKeyAt(bt.b, bt.u).sing).plan : invPlan(0, pre.k);
    return plan && plan.ok && plan.ops.length === 1 && plan.ops[0].kind === 'REPT' ? plan.ops[0] : null;
  }
  // A glide frame's test of whether its picture jumps across a forced cut (drawReptCuts): seam(w, d, pix), true when
  // the frame's first member that covers in full (Inverse.enumerate's search ends there) at w + d and at w - d differ,
  // by more than REPT_SEAM_K times their footprints (dz per pixel, pix the picture's units per pixel) carried over |d|,
  // for a region the frame draws (svCarryShapes, each by its own path; a region of a later plane by the whole plane's,
  // whose layer the region's test masks after). Under a head the root order's first root jumps across the head's rays
  // and R's carried by it, but where that root covers nothing the member shown is the next one on both sides, and the
  // picture is continuous there. null at rest (every ray of reptCuts a seam) and where no region is drawn by a REPT op
  const REPT_SEAM_K = 2;
  function reptSeamOf(pre, op) {
    const bt = pre && pre.H ? pre.bt : null;
    if (!bt || !op || !op.p.head) return null;
    const sing = () => svSheetKeyAt(bt.b, bt.u).sing, ps = [];
    for (const s of new Set((svCarryShapes(true) || [SV_ALL]).map((x) => (shapeStage(x) ? SV_ALL : x)))) {
      const p = invHomPath(s, 0, bt.b, bt.u, sing);
      if (p.path === 'inverse' && p.plan.ops.length === 1 && p.plan.ops[0].kind === 'REPT') ps.push(p);
    }
    if (!ps.length) return null;
    const first = (p, w, pix) => Inverse.enumerate(p.plan, p.prep, w, pix, { K: 1, B: 3 }).leaves
      .find((l) => l.cv >= 1);
    return (w, d, pix) => ps.some((p) => {
      const a = first(p, CX.add(w, d), pix), b = a && first(p, CX.sub(w, d), pix);
      return !!b && CX.abs(CX.sub(a.z, b.z)) > REPT_SEAM_K * (a.fp + b.fp) * CX.abs(d) / pix;
    });
  }
  // A glide frame's forced cut kept where its picture jumps across it (seam, reptSeamOf's): {pts, ws}, the bank's
  // screen points pts (cutBank's, wq their points of the picture) with those of the stretches where it does not jump
  // null, and the picture's points [re, im] of those kept. The line in the pane is read every REPT_SEAM_PX px of its
  // length (at most REPT_SEAM_MAX reads a cut), REPT_SEAM_OFF px either side. The points between two reads that agree
  // take their answer, those before the first read and past the last that read's; between two that differ the change is
  // found by halving the points between them, then REPT_SEAM_BISECT halvings of the chord left, and a point put there,
  // so the kept stretch ends within about a px of the seam's end. A cut with no point in the pane is kept as it is
  const REPT_SEAM_PX = 24, REPT_SEAM_MAX = 16, REPT_SEAM_OFF = 1, REPT_SEAM_BISECT = 3;
  function reptSeamClip(pane, pts, wq, seam) {
    const ok = (i) => !!pts[i] && CX.isFin(wq[i]), dpr = pane.dpr || 1;
    const ins = [];
    for (let i = 0; i < pts.length; i++) if (ok(i) && nearPane(pane, pts[i], pts[i], 0)) ins.push(i);
    if (!ins.length) return { pts, ws: wq.filter(CX.isFin).map((w) => [w.re, w.im]) };
    // (the read at the point q of the picture w, the line's direction there t (picture units) and its px per unit g)
    const read = (w, t, g) => {
      const n = CX.scale(C(-t.im, t.re), REPT_SEAM_OFF / (g * CX.abs(t)));
      return seam(w, n, 1 / (g * dpr));
    };
    // (the line's direction and px per unit at point i, from its neighbours)
    const local = (i) => {
      const j0 = ok(i - 1) ? i - 1 : i, j1 = ok(i + 1) ? i + 1 : i, t = CX.sub(wq[j1], wq[j0]);
      return { t, g: (j1 > j0 ? px(j0, j1) : 0) / (CX.abs(t) || 1) };
    };
    const px = (i, j) => Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
    let len = 0;
    for (let k = 1; k < ins.length; k++) len += px(ins[k - 1], ins[k]);
    const gap = Math.max(REPT_SEAM_PX, len / (REPT_SEAM_MAX - 1)), reads = [];
    let at = -Infinity, run = 0;
    for (let k = 0; k < ins.length; k++) {
      const i = ins[k];
      if (k) run += px(ins[k - 1], i);
      if (run - at < gap && k < ins.length - 1) continue;
      const { t, g } = local(i);
      reads.push({ i, on: read(wq[i], t, g) });
      at = run;
    }
    // (each change between two reads: halvings along the line between them, to its points i0 and i1 either side of it,
    // and a point of the chord i0-i1 put at its end)
    const put = [], on = new Array(pts.length).fill(reads[0].on);
    for (let k = 1; k < reads.length; k++) {
      const A = reads[k - 1], B = reads[k];
      let i0 = A.i, i1 = B.i;
      if (A.on !== B.on) {
        while (i1 - i0 > 1) {
          const m = (i0 + i1) >> 1;
          if (!ok(m)) break;
          const { t, g } = local(m);
          if (read(wq[m], t, g) === A.on) i0 = m; else i1 = m;
        }
        let f0 = 0, f1 = 1;
        const { t, g } = local(i0), wf = (f) => CX.add(wq[i0], CX.scale(CX.sub(wq[i1], wq[i0]), f));
        for (let h = 0; h < REPT_SEAM_BISECT && ok(i1); h++) {
          const f = (f0 + f1) / 2;
          if (read(wf(f), t, g) === A.on) f0 = f; else f1 = f;
        }
        const f = (f0 + f1) / 2, [x0, y0] = pts[i0], [x1, y1] = pts[i1];
        put.push({ after: i0, q: [x0 + f * (x1 - x0), y0 + f * (y1 - y0)], w: wf(f), keep: A.on });
      }
      const end = k === reads.length - 1 ? pts.length : B.i + 1;
      for (let i = A.i + 1; i < end; i++) on[i] = i <= i0 ? A.on : B.on;
    }
    const out = pts.map((q, i) => (on[i] ? q : null)), outW = wq.slice();
    // (the change points, in place: a kept stretch runs to them, the left-out one starts past them)
    for (let k = put.length - 1; k >= 0; k--) {
      const { after, q, w, keep } = put[k];
      out.splice(after + 1, 0, ...(keep ? [q, null] : [null, q]));
      outW.splice(after + 1, 0, ...(keep ? [w, null] : [null, w]));
    }
    return { pts: out, ws: outW.filter((w, i) => out[i] && CX.isFin(w)).map((w) => [w.re, w.im]) };
  }
  // The forced cuts of a Repeat chain's picture drawn by the REPT op op (Inverse.reptCuts: where the root order's first
  // root jumps, the colour's seams), each ray carried to the screen by its map (cutBank; win sizes the bank, step thins
  // its samples) and stroked as a carried cut's clockwise bank is, dashed, so the seam shows between the dashes; dot: the
  // dot at the image of its branch point too. seam (a glide frame's, reptSeamOf; null: none): each ray kept where the
  // picture jumps across it alone (reptSeamClip), and a ray kept nowhere is not drawn
  function drawReptCuts(pane, op, win, proj, step, dot, seam = null) {
    if (!op || svCutsHiddenTest) return;
    Inverse.reptCuts(op.p).forEach((c, i) => {
      const F = c.F || ((z) => z), bank = cutBank(pane, c, F, 1, win, proj, step);
      const { pts, ws } = seam ? reptSeamClip(pane, bank.pts, bank.wq, seam) : bank;
      if (!pts.some(Boolean)) return;
      strokeCurves(pane, [pts], [6, 4]);
      if (dot) branchDot(pane, F(c.p), proj);
      carriedCuts.push({ step: 0, rept: true, solid: false, w: ws, s: pts });
      cutSaid(pane, `rept|${i}`, banksRay([bank]), cutInView(pane, [pts]));
    });
  }
  let carriedCuts = [];
  // A plane's cuts in words, for its description (paneSay's 'cuts'), from what the frame draws: cutSaid(pane, key, cut,
  // seen) records a cut drawn in pane under key (its kind, step and place in its list: a cut drawn twice in a frame is
  // one) when it is stroked inside the pane (seen: cutInView of its screen polylines), as what it is in the picture's
  // plane: a straight ray { p, ang }, a segment { a, b }, or null (a curve, which a branch point and a direction cannot
  // name). Up to CUTS_NAMED cuts, none of them a curve, are named one by one ("Branch cuts: from ω outward at 120°; from ω²
  // outward at 240°."); more, or a curve among them, are counted ("7 branch cuts.")
  const CUTS_NAMED = 3;
  const cutsSaid = new WeakMap();   // pane → { begun: the frame (pane.begun), cuts: key → ray, segment or null }
  function cutSaid(pane, key, cut, seen) {
    if (!seen) return;
    let q = cutsSaid.get(pane);
    if (!q || q.begun !== pane.begun) cutsSaid.set(pane, (q = { begun: pane.begun, cuts: new Map() }));
    q.cuts.set(key, cut);
    const cuts = [...q.cuts.values()];
    paneSay(pane, 'cuts', cuts.length > CUTS_NAMED || !cuts.every(Boolean) ? $tn('{n} branch cut.', '{n} branch cuts.', cuts.length)
      : cuts.length === 1 ? $t('Branch cut: {list}.', { list: cutWords(cuts[0]) }) : $t('Branch cuts: {list}.', { list: cuts.map(cutWords).join('; ') }));
  }
  // whether a polyline of curves (screen points, null where it breaks) is stroked inside the pane: a point of it there, or a
  // step strokeCurves draws (one no longer than its jump) across it
  function cutInView(pane, curves) {
    const jump = CUT_JUMP * Math.max(pane.w, pane.h);
    return curves.some((pts) => pts.some((q, i) => q && nearPane(pane, pts[i - 1] && Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) <= jump ? pts[i - 1] : q, q, 0)));
  }
  // The straight ray of the picture's plane that a cut's banks (cutBank's { pts, ws }) all lie on, { p, ang } from the image
  // of its branch point (a bank's first sample), or null: a bank with a sample that has no image, or one whose direction from
  // the first sample is off that of the last by more than CUT_RAY_TOL (its cosine under 1 − CUT_RAY_TOL), or two banks on
  // different rays (CUT_RAY_TOL apart, relative)
  const CUT_RAY_TOL = 1e-9;
  function banksRay(banks) {
    const rays = banks.map(({ pts, ws }) => {
      if (ws.length < 2 || ws.length !== pts.length) return null;
      const [x0, y0] = ws[0], [x1, y1] = ws[ws.length - 1], L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
      const along = ws.every(([x, y]) => (x - x0) * ux + (y - y0) * uy >= (1 - CUT_RAY_TOL) * Math.hypot(x - x0, y - y0));
      return L > 0 && along ? { p: C(x0, y0), ang: Math.atan2(uy, ux) } : null;
    });
    const [r] = rays;
    return rays.every((s) => s && CX.abs(CX.sub(s.p, r.p)) <= CUT_RAY_TOL * (1 + CX.abs(r.p)) && Math.cos(s.ang - r.ang) >= 1 - CUT_RAY_TOL) ? r : null;
  }
  // A cut in words: a segment by its ends; a ray from 0 along a half-axis by that half-axis; another ray by its branch point
  // and its direction, degrees counter-clockwise from the positive real axis in [0, 360), to a tenth. A branch point is
  // named ω or ω² (e^(±2πi/3), CUT_POINT_NAMES) within CUT_NAME_TOL, else by its value to three decimals
  const CUT_POINT_NAMES = [['ω', C(-0.5, Math.sqrt(3) / 2)], ['ω²', C(-0.5, -Math.sqrt(3) / 2)]];
  const CUT_NAME_TOL = 1e-9;
  function cutWords(c) {
    if (c.a) return $t('along the segment from {a} to {b}', { a: cutPointWords(c.a), b: cutPointWords(c.b) });
    const deg = +((((c.ang * 180) / Math.PI) % 360) + 360).toFixed(1) % 360;
    const axis = CX.abs(c.p) < CUT_NAME_TOL ? { 0: $t('along the positive real axis'), 90: $t('along the positive imaginary axis'), 180: $t('along the negative real axis'), 270: $t('along the negative imaginary axis') }[deg] : null;
    return axis || $t('from {p} outward at {deg}°', { p: cutPointWords(c.p), deg: I18N.num(CX.fmtNum(deg, 1)) });
  }
  function cutPointWords(p) {
    const named = CUT_POINT_NAMES.find(([, z]) => CX.abs(CX.sub(p, z)) < CUT_NAME_TOL);
    return named ? named[0] : CX.fmt(p, 3).replace(/-/g, '−').replace(/\d+\.\d+/g, (s) => I18N.num(s));
  }
  const CUT_COINCIDE_PX = 1;   // screen px: samples of a cut's two banks this close are one point
  // the hatches of a cut's closed side along the screen polyline pts (null where it breaks), as drawCuts hatches a ray: a stroke every 7 px of arc length from 8 px on,
  // 5 px long, turned toward the clockwise side, at the arc lengths that differ from from + 8 by a multiple of 7. Only the stretch of each segment inside the pane and HATCH_PAD
  // px around it is stroked (a bank runs tens of thousands of px out), the strokes keeping their place on the arc
  const HATCH_PAD = 20;
  // where drawCuts starts the hatches of the ray c, carried to the screen polyline pts of its solid bank under F: the arc length along pts (from its start, or from
  // its last break) of the point nearest the image of the ray's entry into the pane's box widened 1.2 times, which drawCuts hatches from (the branch point itself
  // when it is in that box: 0); a frame between two planes keeps the strokes where the plane at rest draws them. 0 where the ray misses the box
  function hatchFrom(pane, c, F, proj, pts) {
    const cl = Region.clipLine(c.p, C(Math.cos(c.ang), Math.sin(c.ang)), Region.expandBox(pane.box(), 1.2), 0), w = cl ? F(cl[0]) : null;
    const q = CX.isFin(w) ? (proj ? proj(w) : pane.w2s(w)) : null;
    if (!q) return 0;
    let run = 0, best = Infinity, from = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (!a || !b) { run = 0; continue; }
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, L = Math.sqrt(l2);
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2)) : 0, d = Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
      if (d < best) { best = d; from = run + t * L; }
      run += L;
    }
    return from;
  }
  function hatchCurve(pane, pts, from = 0) {
    const h0 = 8 + (((from % 7) + 7) % 7);   // (the first stroke's arc length, 8 px or past it)
    const ctx = pane.ctx;
    ctx.save();
    ctx.strokeStyle = TH.cut; ctx.globalAlpha = 1; ctx.lineWidth = 1.25; ctx.setLineDash([]);
    ctx.beginPath();
    let run = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (!a || !b) { run = 0; continue; }
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (!(L > 0)) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      // (the parameter range of the segment inside the padded pane, by slabs)
      let lo = 0, hi = 1;
      for (const [p0, d, size] of [[a[0], dx, pane.w], [a[1], dy, pane.h]]) {
        if (d === 0) { if (p0 < -HATCH_PAD || p0 > size + HATCH_PAD) hi = -1; continue; }
        const t0 = (-HATCH_PAD - p0) / d, t1 = (size + HATCH_PAD - p0) / d;
        lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      }
      if (hi >= lo) {
        const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
        // (the first stroke at or after the visible stretch's start: the strokes are at arc lengths 8 + 7 n)
        for (let t = h0 + 7 * Math.max(0, Math.ceil((run + lo * L - h0) / 7)); t - run < hi * L; t += 7) {
          if (t - run < 0) continue;
          const k = t - run, px = a[0] + ux * k, py = a[1] + uy * k;
          ctx.moveTo(px, py); ctx.lineTo(px + (nx - ux) * 3.54, py + (ny - uy) * 3.54);
        }
      }
      run += L;
    }
    ctx.stroke();
    ctx.restore();
  }
  // the dot at a cut's branch point, drawn as drawCuts draws it
  function branchDot(pane, w, proj) {
    if (!CX.isFin(w)) return;
    const [x, y] = proj ? proj(w) || [NaN, NaN] : pane.w2s(w), ctx = pane.ctx;
    if (!Number.isFinite(x)) return;
    ctx.save();
    ctx.fillStyle = TH.halo; ctx.strokeStyle = TH.cut; ctx.lineWidth = 1.5; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // where the editable cut c of step st has its handle in the picture F draws, { s: [x, y] on the screen, q: its point on the ray } or null: on the plane the cut lives in (own), where drawCuts puts it (a third of the view's
  // smaller side along the solid bank from the branch point, st.handleR if the step has one that is in view and 20 px from it); on a later plane where drawCarriedCuts does (a third of the
  // plane's window, pulled in along the ray until it is in view and 20 px clear of the branch point's image)
  function cutHandleAt(pane, F, c, st, win, proj, own) {
    const d1 = C(Math.cos(c.ang + 1e-7), Math.sin(c.ang + 1e-7)), o = F(c.p);   // (d1: the ray's solid bank, the counter-clockwise one, on which the handle stays through the whole glide: it is the ray itself at the start and the plane's own solid bank at the end)
    const to = (w) => (CX.isFin(w) ? (proj ? proj(w) : pane.w2s(w)) : null);
    const at = (R) => { const q = CX.add(c.p, CX.scale(d1, R)), s = to(F(q)); return s ? { s, q } : null; };
    if (own) {
      const bx = pane.box();
      let R = Math.min(bx.x1 - bx.x0, bx.y1 - bx.y0) * 0.33;
      if (st.handleR > 0) { const h = at(st.handleR), p0 = to(o); if (h && p0 && !offEdge(pane, h.s[0], h.s[1], 24) && Math.hypot(h.s[0] - p0[0], h.s[1] - p0[1]) >= 20) R = st.handleR; }
      return at(R);
    }
    // (a branch point that lands at infinity, as log's: nothing to keep clear of)
    const p0 = to(o) || [Infinity, Infinity];
    let R = st.handleR > 0 ? st.handleR : Math.min(win.x1 - win.x0, win.y1 - win.y0) * 0.33;
    for (let tries = 0; tries < 14; tries++, R *= 0.7) {
      const h = at(R);
      if (!h || offEdge(pane, h.s[0], h.s[1], 24) || Math.hypot(h.s[0] - p0[0], h.s[1] - p0[1]) < 20) continue;
      return h;
    }
    return null;
  }
  // The cuts of the steps before plane k (each a ray in its own plane) in plane k, steps view: the image of each bank of the
  // ray under the steps between (the seam where the picture jumps), the counter-clockwise bank solid and the clockwise one
  // dashed, and for the editable cuts a handle on the solid curve (the ray's handle point carried the same way, pulled in
  // along the ray until it is in view and clear of the branch point's image). The handle is on that bank because a drag from
  // it into the picture, as the log's line Im w = θ − 2π moving up, stays inside the image where the pull-back exists; from
  // the other bank the same drag would leave the image. Pushes into handles. Then the forced cuts of plane k's REPT op
  // (drawReptCuts)
  function drawCarriedCuts(pane, k, handles) {
    carriedCuts = [];
    const ctx = pane.ctx;
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let j = 1; j <= k; j++) {
      const st = S.steps[j - 1], b = built[j - 1];
      if (!st || st.on === false || !b || b.error || derivIn(j - 1, k)) continue;
      const F = rangeF(j - 1, k);
      for (const [i, c] of b.cuts.entries()) {
        if (c.kind !== 'ray') continue;
        const win = stageWin(j - 1), banks = [-1, 1].map((side) => cutBank(pane, c, F, side, win));
        banks.forEach(({ pts, ws }, solid) => {
          carriedCuts.push({ step: j, solid: !!solid, w: ws, s: pts });
          strokeCurves(pane, [pts], solid ? [] : [6, 4]);
        });
        cutSaid(pane, `at|${j}|${i}`, banksRay(banks), cutInView(pane, banks.map((bk) => bk.pts)));
        if (!c.editable) continue;
        const h = cutHandleAt(pane, F, c, st, win, null, false);
        if (h) handles.push({ x: h.s[0], y: h.s[1], step: j, p: c.p, deg: st.params.cut ?? 180, F, q: h.q, from: j - 1, to: k });
      }
    }
    drawCutPreimages(pane, k, handles);
    drawReptCuts(pane, reptOpOf({ k }), stageWin(k), null, 1, true);
    ctx.restore();
  }
  // The exact preimages in plane k of the ray c of step j's cut (Inverse.pointPre; the samples of one branch joined to the
  // nearest of the next): a list of curves, each a list of points of plane k. Kept per chain, cut, plane and extent, so a
  // glide's frames carry the same curves
  const cutPreCache = new Map();
  function cutPreTracks(k, j, c) {
    const win = stageWin(j - 1), Rm = 1.5 * Math.max(win.x1 - win.x0, win.y1 - win.y0) + CX.abs(c.p), tr = [];
    const key = `${k}|${j}|${c.ang}|${c.p.re},${c.p.im}|${Rm}|${chainSig[S.steps.length]}`;
    let tracks = cutPreCache.get(key);
    if (tracks) return tracks;
    for (let i = 0; i <= 240; i++) {
      const rr = Rm * Math.pow(i / 240, 2), ex = exactPre(k, j - 1, [c.p.re + rr * Math.cos(c.ang), c.p.im + rr * Math.sin(c.ang)]);
      if (!ex) break;
      const free = ex.zs.slice();
      for (const t of tr) {
        if (t.done) continue;
        const l = t.pts[t.pts.length - 1];
        let bi = -1, bd = Infinity;
        free.forEach((z, q) => { const d = CX.abs(CX.sub(z, l)); if (d < bd) { bd = d; bi = q; } });
        if (bi >= 0) t.pts.push(free.splice(bi, 1)[0]); else t.done = true;
      }
      if (i === 0) for (const z of free) tr.push({ pts: [z] });
    }
    tracks = tr.map((t) => t.pts);
    cutPreCache.set(key, tracks);
    while (cutPreCache.size > 16) cutPreCache.delete(cutPreCache.keys().next().value);
    return tracks;
  }
  // The cuts of the steps after plane k in plane k, steps view: each ray's exact preimage curves under the steps between
  // (Inverse.pointPre, whatever the cut), the samples of one branch joined to the nearest of the next; a handle on the first
  // curve in view. A chain with no exact preimages draws none
  function drawCutPreimages(pane, k, handles) {
    const n = S.steps.length;
    for (let j = k + 2; j <= n; j++) {
      const st = S.steps[j - 1], b = built[j - 1];
      if (!st || st.on === false || !b || b.error || derivIn(k, j - 1)) continue;
      const F2 = rangeF(k, j - 1), win = stageWin(j - 1);
      for (const [i, c] of b.cuts.entries()) {
        if (c.kind !== 'ray') continue;
        const tracks = cutPreTracks(k, j, c);
        const scr = tracks.map((t) => t.map((z) => pane.w2s(z)));
        strokeCurves(pane, scr);
        carriedCuts.push({ step: j, solid: true, pre: true, w: tracks.map((t) => t.map((z) => [z.re, z.im])), s: scr });
        cutSaid(pane, `pre|${j}|${i}`, null, cutInView(pane, scr));
        if (!c.editable) continue;
        let R = st.handleR > 0 ? st.handleR : Math.min(win.x1 - win.x0, win.y1 - win.y0) * 0.33, done = false;
        for (let tries = 0; tries < 14 && !done; tries++, R *= 0.7) {
          const ex = exactPre(k, j - 1, [c.p.re + R * Math.cos(c.ang), c.p.im + R * Math.sin(c.ang)]);
          for (const z of ex ? ex.zs : []) {
            const [x, y] = pane.w2s(z);
            if (offEdge(pane, x, y, 24)) continue;
            handles.push({ x, y, step: j, p: c.p, deg: st.params.cut ?? 180, fwd: F2, q: z, from: k, to: j - 1 });
            done = true;
            break;
          }
        }
      }
    }
  }


  // orientation chevrons: at mid-length of open curves and at angle 0 of closed boundaries
  function drawChevrons(pane, F0, k) {
    if (artMode) return;
    if (!S.chev) return;
    const ctx = pane.ctx;
    for (const s of S.shapes) {
      if (s.visible === false || kindType(s) === 'point' || s.kind === 'cgrid' || s.kind === 'pgrid') continue;
      const F = shapeF(s, F0, k);   // (a later plane's shape: its image, from its own plane)
      if (!F) continue;
      const r = gpu.get(s.id);
      if (!r || !r.polys) continue;
      ctx.strokeStyle = shapeInk(s).edge; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
      for (const p of r.polys) {
        const n = p.length / 2;
        if (n < 3) continue;
        let i;
        const closed = Math.hypot(p[0] - p[2 * n - 2], p[1] - p[2 * n - 1]) < 1e-9;
        if (closed) {
          let cx = 0, cy = 0; for (let j = 0; j < n; j++) { cx += p[2 * j]; cy += p[2 * j + 1]; } cx /= n; cy /= n;
          let best = 1e9; i = 1;
          for (let j = 1; j < n - 1; j++) { const a = Math.abs(Math.atan2(p[2 * j + 1] - cy, p[2 * j] - cx)); if (a < best && p[2 * j] > cx) { best = a; i = j; } }
        } else {
          let total = 0; const acc = [0];
          for (let j = 1; j < n; j++) { total += Math.hypot(p[2 * j] - p[2 * j - 2], p[2 * j + 1] - p[2 * j - 1]); acc.push(total); }
          i = Math.max(1, Math.min(n - 2, acc.findIndex((v) => v >= total / 2)));
        }
        const z0 = C(p[2 * i - 2], p[2 * i - 1]), z1 = C(p[2 * i + 2], p[2 * i + 3]);
        const w0 = F(z0), w1 = F(z1), wm = F(C(p[2 * i], p[2 * i + 1]));
        if (!CX.isFin(w0) || !CX.isFin(w1) || !CX.isFin(wm)) continue;
        const [x, y] = pane.w2s(wm), [ax, ay] = pane.w2s(w0), [bx, by] = pane.w2s(w1);
        const L = Math.hypot(bx - ax, by - ay);
        if (!(L > 1e-6) || x < 0 || y < 0 || x > pane.w || y > pane.h) continue;
        const ux = (bx - ax) / L, uy = (by - ay) / L;
        ctx.beginPath();
        ctx.moveTo(x - ux * 3 - uy * 3.5, y - uy * 3 + ux * 3.5); ctx.lineTo(x + ux * 3, y + uy * 3); ctx.lineTo(x - ux * 3 + uy * 3.5, y - uy * 3 - ux * 3.5);
        ctx.stroke();
      }
    }
  }
  // overlay layer: cut handles, selection handles, drawing previews, probes
  function chip(ctx, x, y, text, color, border, font) {
    ctx.font = font || `11px ${TH.mono}`;
    const tw = ctx.measureText(text).width;
    const w = tw + 12, hgt = 20;
    ctx.fillStyle = withAlpha(TH.surface, 0.92); ctx.strokeStyle = border || TH.lineStrong; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y - hgt / 2, w, hgt, 3) : ctx.rect(x, y - hgt / 2, w, hgt); ctx.fill(); ctx.stroke();
    ctx.fillStyle = color || TH.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + 6, y + 0.5);
  }
  // the cut handles on pane's overlay; inert: marks that take no press (a frame between two planes'), never drawn hot
  function drawCutHandles(pane, handles, inert = false) {
    const ctx = pane.octx;
    for (const hd of handles) {
      const dragging = !inert && drag && drag.mode === 'cut' && drag.step === hd.step;
      const hot = (!inert && hoverCut === hd.step) || dragging;
      if (dragging && !hd.F && !hd.fwd) {
        const [bx, by] = pane.w2s(hd.p);
        const r = 40, ang = hd.deg * DEG;
        ctx.save();
        ctx.strokeStyle = TH.cut; ctx.lineWidth = 1; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.arc(bx, by, r, 0, -ang, ang > 0); ctx.stroke();
        ctx.beginPath();
        for (let q = 0; q < 24; q++) { const a = q * Math.PI / 12; const r2 = q % 3 === 0 ? r + 6 : r + 3.5; ctx.moveTo(bx + r * Math.cos(a), by - r * Math.sin(a)); ctx.lineTo(bx + r2 * Math.cos(a), by - r2 * Math.sin(a)); }
        ctx.stroke();
        ctx.globalAlpha = 0.85; ctx.fillStyle = TH.cut; ctx.font = `10px ${TH.mono}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; ctx.fillText(`${q * 45}`, bx + (r + 14) * Math.cos(a), by - (r + 14) * Math.sin(a)); }
        ctx.restore();
      }
      ctx.fillStyle = TH.halo; ctx.strokeStyle = TH.cut; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hd.x, hd.y, hot ? 7 : 6, 0, TAU); ctx.fill(); ctx.stroke();
      chip(ctx, hd.x + 14, hd.y, `θ${handles.length > 1 ? sub(hd.step) : ''} ${I18N.num(CX.fmtNum(hd.deg, 1).replace('-', '−'))}°`, TH.cut, TH.cut);
    }
  }
  // ---- zeros and poles of a 'zp' step, dragged in its input plane (notes/ui-design/zeros-poles.md) ----
  // A zero is a filled dot in the zero ink with a pip, a pole a cross in the pole colour, labelled ζ₁, ζ₂, … and p₁, p₂, …
  // as on the card (shape handles are white squares and circles; target roots are rings in the target's colour).
  const ZP_KINDS = ['zeros', 'poles'];
  // by its number, kept for life (Constr.zpNum: st.zpNums, else its place)
  const zpSym = (kind, i, st) => (kind === 'zeros' ? 'ζ' : 'p') + sub(Constr.zpNum(st, kind, i));
  // (the marks are drawn with every overlay frame: a field's text is parsed once)
  const zpParsed = new Map();
  const zpParse = (s) => {
    if (zpParsed.has(s)) return zpParsed.get(s);
    let v = null;
    try { v = Expr.constValue(s); if (!CX.isFin(v)) v = null; } catch (e) { v = null; }
    if (zpParsed.size > 512) zpParsed.clear();
    zpParsed.set(s, v);
    return v;
  };
  const zpSame = (a, k, kind, i) => !!a && a.k === k && a.kind === kind && a.i === i;
  const zpItems = (st, kind) => Funcs.splitList(st.params[kind]);
  // (a zero or pole field shows the true minus, U+2212, as the Parameters' value
  // fields do; the stored text keeps the ASCII hyphen, so a field's text is read back through zpRaw)
  const zpShow = (raw) => String(raw).replace(/-/g, '−');
  const numShow = zpShow;
  const zpRaw = (el) => el.value.replace(/−/g, '-');
  // the zeros-and-poles step that acts on the plane X shows (its input plane): step 1 at the whole chain, step k when
  // k is focused. {k, st, items: {zeros, poles}} (values; null where a field does not parse) or null
  function zpStep() {
    if (!S || !paneL || !lFlat()) return null;
    const j = leftStage(), st = S.steps[j];
    if (!st || st.type !== 'zp' || st.on === false) return null;
    const items = {};
    for (const kind of ZP_KINDS) items[kind] = zpItems(st, kind).map(zpParse);
    return { k: j + 1, st, items };
  }
  // (a finger gets a larger target)
  // (handles on one spot, a zero snapped onto a pole: a press takes the one not selected, so repeated clicks cycle)
  function zpHit(x, y, r = 11) {
    const near = zpHandlesL.map((hd) => ({ hd, d: Math.hypot(hd.x - x, hd.y - y) })).filter((q) => q.d < r).sort((a, b) => a.d - b.d);
    if (!near.length) return null;
    const tie = near.filter((q) => q.d - near[0].d < 1);
    const i = tie.findIndex((q) => zpSame(zpSel, q.hd.k, q.hd.kind, q.hd.i));
    return i >= 0 ? tie[(i + 1) % tie.length].hd : near[0].hd;
  }
  function drawZpHandles(pane) {
    const zs = zpStep();
    if (!zs) return;
    const ctx = pane.octx;
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const kind of ZP_KINDS) zs.items[kind].forEach((z, i) => {
      if (!z) return;
      const dr = drag && drag.mode === 'zp' && zpSame(drag, zs.k, kind, i) ? drag : null;
      let [x, y] = pane.w2s(z);
      // dragged off the plane: shown faded at the edge where the pointer is, with what a release does
      if (dr && dr.off) { x = Math.max(12, Math.min(pane.w - 12, dr.x)); y = Math.max(12, Math.min(pane.h - 12, dr.y)); }
      zpHandlesL.push({ x, y, k: zs.k, kind, i });
      if (x < -16 || y < -16 || x > pane.w + 16 || y > pane.h + 16) return;
      const hot = !!dr || zpSame(zpHover, zs.k, kind, i), sel = zpSame(zpSel, zs.k, kind, i);
      const col = kind === 'zeros' ? TH.zero : TH.pole, r = hot ? 6 : 5;
      ctx.globalAlpha = dr && dr.off ? 0.45 : 1;
      if (kind === 'zeros') {
        ctx.fillStyle = col; ctx.strokeStyle = TH.halo; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fill();
        ctx.fillStyle = TH.halo; ctx.beginPath(); ctx.arc(x, y, 1.75, 0, TAU); ctx.fill();
      } else {
        const cross = () => { ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); };
        ctx.strokeStyle = TH.halo; ctx.lineWidth = 6; cross();
        ctx.strokeStyle = col; ctx.lineWidth = 2.5; cross();
      }
      if (hot || sel) { ctx.strokeStyle = col; ctx.lineWidth = sel ? 1.5 : 1; ctx.beginPath(); ctx.arc(x, y, 10.5, 0, TAU); ctx.stroke(); }
      const t = zpSym(kind, i, S.steps[zs.k - 1]);
      // (no label where handles crowd: closer than 18 px to one drawn before, unless it is held or selected)
      const crowd = !hot && !sel && zpHandlesL.slice(0, -1).some((q) => Math.hypot(q.x - x, q.y - y) < 18);
      ctx.font = `italic 500 13px ${TH.math}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      if (!crowd) {
        ctx.lineWidth = 3; ctx.strokeStyle = TH.halo; ctx.strokeText(t, x + 9, y - 8);
        ctx.fillStyle = kind === 'zeros' ? TH.ink : TH.pole; ctx.fillText(t, x + 9, y - 8);
      }
      if (dr && dr.off) {
        ctx.globalAlpha = 1;
        const msg = Construct.zpOffNote(dr.k, dr.kind, dr.i) || $t('Release to remove {t}', { t });
        ctx.font = `11px ${TH.mono}`;
        const cw = ctx.measureText(msg).width + 12;
        chip(ctx, x + 14 + cw > pane.w - 4 ? x - 14 - cw : x + 14, Math.min(pane.h - 14, y + 18), msg, TH.error, TH.error);
      }
    });
    ctx.restore();
  }
  // a dragged value: to the decade below a pixel (never more than a pixel off; a snapped value stays as snapped)
  function zpRound(pane, z) {
    const q = Math.pow(10, Math.floor(Math.log10(1 / pane.view.s)));
    const r = (x) => +(Math.round(x / q) * q).toPrecision(12);
    return C(r(z.re), r(z.im));
  }
  function zpWrite(st, kind, list) { st.params[kind] = list.join(', '); }
  // the card fields of step k (its card and its compact popover) show the values of the step (a field being typed in
  // keeps its text)
  function syncZpFields(k) {
    const st = S.steps[k - 1];
    if (!st || st.type !== 'zp') return;
    const lists = { zeros: zpItems(st, 'zeros'), poles: zpItems(st, 'poles') };
    // (two columns while every value fits one, as zpFields lays them out)
    const wide = ZP_KINDS.some((kind) => lists[kind].some((raw) => raw.length > 8));
    for (const el of /** @type {NodeListOf<HTMLInputElement>} */ (document.querySelectorAll(`#propsPanel .insp-step[data-k="${k}"] input[data-zp]`))) {
      const row = el.closest('.zp-item');
      if (row) row.classList.toggle('wide1', wide);
      if (document.activeElement === el) continue;
      const [kind, i] = el.dataset.zp.split(':');
      const v = lists[kind][+i];
      if (v != null && el.value !== zpShow(v)) { el.value = zpShow(v); el.classList.remove('bad'); }
    }
  }
  // the Inspector's parameter fields of step k, rebuilt after a zero or pole is added or removed
  function refreshZpFields(k) {
    const st = S.steps[k - 1];
    if (!st || st.type !== 'zp') return;
    if (insp) insp.refreshParams(k);
  }
  function zpSet(k, kind, i, v) {
    const st = S.steps[k - 1];
    if (!st) return;
    const list = zpItems(st, kind);
    if (i >= list.length) return;
    const item = Funcs.zpItem(v);
    if (list[i] === item) return;
    list[i] = item;
    zpWrite(st, kind, list);
    chainChanged(false);
    syncZpFields(k);
  }
  // a free spot for a new zero or pole: the grid node nearest the centre of X's view (a 1-2-5 step of at least
  // 40 px) that is at least 22 px from every zero and pole, nearest first
  function zpFreeSpot(k, vIn) {
    const st = S.steps[k - 1];
    if (!vIn) paneL.setView(leftView());
    const v = vIn || leftView(), d0 = Math.pow(10, Math.floor(Math.log10(40 / v.s)));
    const step = [1, 2, 5, 10].map((m) => m * d0).find((x) => x * v.s >= 40) || 10 * d0;
    const have = ZP_KINDS.flatMap((kind) => zpItems(st, kind).map(zpParse)).filter(Boolean);
    const cx = Math.round(v.cx / step), cy = Math.round(v.cy / step), cands = [];
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) cands.push([cx + i, cy + j]);
    const r = (x) => +(x * step).toPrecision(12);
    cands.sort((p, q) => Math.hypot(p[0] * step - v.cx, p[1] * step - v.cy) - Math.hypot(q[0] * step - v.cx, q[1] * step - v.cy));
    for (const [i, j] of cands) {
      const z = C(r(i), r(j));
      if (have.every((q) => CX.abs(CX.sub(q, z)) * v.s > 22)) return z;
    }
    return zpRound(paneL, C(v.cx, v.cy));
  }
  // add a zero or a pole to step k (at v, else a free spot): its index. Not committed (the caller commits).
  function zpAdd(k, kind, v) {
    const st = S.steps[k - 1];
    if (!st || st.type !== 'zp') return -1;
    const list = zpItems(st, kind);
    if (list.length >= Funcs.ZP_MAX) { sndError(); toast(kind === 'zeros' ? $t('At most {zpMax} zeros (degree {zpMax}, as Write by zeros and poles allows).', { zpMax: Funcs.ZP_MAX }) : $t('At most {zpMax} poles (degree {zpMax}, as Write by zeros and poles allows).', { zpMax: Funcs.ZP_MAX })); return -1; }
    const z = v || zpFreeSpot(k);
    list.push(Funcs.zpItem(z));
    zpWrite(st, kind, list);
    zpSel = { k, kind, i: list.length - 1 };
    if (selected) { selected = null; buildShapeList(); }
    chainChanged(false);
    refreshZpFields(k);
    return list.length - 1;
  }
  // the Inspector's Add zero / Add pole (DESIGN.md 2.4): a new zero or pole at the visible centre of the step's
  // input (X when it shows that plane, else the view that plane would have), snapped to the grid; never Show alone
  function zpAddFromCard(k, kind) {
    const here = !!zpStep() && zpStep().k === k;
    const i = zpAdd(k, kind, here ? null : zpFreeSpot(k, fittedView(paneL, k - 1)));
    if (i < 0) return;
    commit();
    requestRender('OL');
    sndSay(kind === 'zeros' ? $t('Added zero {mark} of {f}.', { mark: zpSym(kind, i, S.steps[k - 1]), f: `f${sub(k)}` }) : $t('Added pole {mark} of {f}.', { mark: zpSym(kind, i, S.steps[k - 1]), f: `f${sub(k)}` }));
    const inp = document.querySelector(`#propsPanel .insp-step[data-k="${k}"] input[data-zp="${kind}:${i}"]`);
    if (inp) inp.scrollIntoView({ block: 'nearest' });
  }
  function zpRemove(k, kind, i) {
    const st = S.steps[k - 1];
    if (!st || st.type !== 'zp') return;
    const list = zpItems(st, kind);
    if (i < 0 || i >= list.length) return;
    cmZeroRemoved(k, kind, i);
    list.splice(i, 1);
    zpWrite(st, kind, list);
    if (zpSame(zpSel, k, kind, i)) zpSel = null;
    else if (zpSel && zpSel.k === k && zpSel.kind === kind && zpSel.i > i) zpSel.i--;
    zpHover = null;
    chainChanged(false);
    refreshZpFields(k);
    commit();
    requestRender('OL');
  }
  function paramField(st, k, q, pre = 'p') {
    const val = st.params[q.key] ?? q.def;
    // (the step in the chain at this moment: an Undo while the field is being typed puts new step objects in the chain, and the field follows them)
    const live = () => (S.steps.includes(st) ? st : S.steps[k - 1] && S.steps[k - 1].type === st.type ? S.steps[k - 1] : st);
    const upd = (v) => { live().params[q.key] = v; chainChanged(false); syncParam(k, q.key, pre); };
    let input, extra = null, before = null;
    const id = `${pre}${k}_${q.key}`;
    if (q.type === 'choice') {
      input = h('select', { class: 'inp', id, onchange: (e) => { upd(e.target.value); commit(); } }, ...q.choices.map(([v, l]) => h('option', { value: v }, l)));
      input.value = val;
    } else if (q.type === 'int' || q.type === 'angle') {
      input = h('input', { class: 'inp', id, type: 'number', step: '1', value: val, min: q.min });
      // an empty or unreadable field (Number('') is 0) is flagged and never applied; leaving it shows the value in use again
      const unread = () => input.value.trim() === '' || !!(input.validity && input.validity.badInput) || !Number.isFinite(Number(input.value));
      input.addEventListener('input', () => {
        if (unread()) {
          input.classList.add('bad'); input.setAttribute('aria-invalid', 'true');
          input.setAttribute('data-tip', $t('Enter a number; {label} stays {choice}', { label: q.label, choice: st.params[q.key] ?? q.def }));
          return;
        }
        const v = Number(input.value);
        const okInt = q.type !== 'int' || (Number.isInteger(v) && (q.min == null || v >= q.min));
        input.classList.toggle('bad', !okInt); input.setAttribute('aria-invalid', String(!okInt));
        if (!okInt) input.setAttribute('data-tip', $t('Uses {choice}: {label} must be a whole number{choice2}', { choice: Math.max(q.min ?? -Infinity, Math.round(v)), label: q.label, choice2: q.min != null ? ` ≥ ${q.min}` : '' })); else input.removeAttribute('data-tip');
        upd(q.type === 'int' ? Math.round(v) : v);
      });
      input.addEventListener('change', () => {
        if (unread()) input.value = st.params[q.key] ?? q.def;
        const v = Number(input.value);
        if (q.type === 'int' && Number.isFinite(v)) { const r = Math.min(q.max ?? Infinity, Math.max(q.min ?? -Infinity, Math.round(v))); if (r !== v) { input.value = r; upd(r); } }
        input.classList.remove('bad'); input.removeAttribute('data-tip'); input.removeAttribute('aria-invalid');
        commit();
        // (a sheet typed into the field, in the Inspector or on a card, as ‹ › below; Square root's Try line)
        if (q.key === 'k' && q.type === 'int') tourEmit('sheet-changed', { k, sheet: Math.round(Number(input.value)) || 0 });
      });
      if (q.key === 'cut' && pre === 'p') input.dataset.cutStep = k;
      // a step's sheet: "‹ 0 of 2 ›": ‹ › step through the sheets ("of n" for a root), and Show all sheets opens Landscape
      // with All sheets on, the one view that draws them
      if (q.key === 'k' && q.type === 'int') {
        const n = st.type === 'root' ? Math.max(2, Math.round(+st.params.n || 2)) : 0;
        const go = (d) => { let v = Math.round(Number(st.params.k) || 0) + d; if (n) v = ((v % n) + n) % n; input.value = v; upd(v); commit(); tourEmit('sheet-changed', { k, sheet: v }); };
        before = h('button', { class: 'icon-btn sh-prev', type: 'button', 'aria-label': $t('Previous sheet'), 'data-tip': $t('Previous sheet'), onclick: (e) => { e.preventDefault(); go(-1); } }, '‹');
        extra = h('div', { class: 'sheet-ctl' },
          n ? h('span', { class: 'sh-of' }, $t('of {n}', { n })) : null,
          h('button', { class: 'icon-btn sh-next', type: 'button', 'aria-label': $t('Next sheet'), 'data-tip': $t('Next sheet'), onclick: (e) => { e.preventDefault(); go(1); } }, '›'),
          h('button', { class: 'btn ghost small sh-all', type: 'button', 'data-tip': $t('Landscape draws every sheet of the map as one surface'), onclick: (e) => { e.preventDefault(); showAllSheets(); } }, $t('Show all sheets')));
      }
    } else {
      // (a number field (a complex value or a list of them) shows the true minus, U+2212, as the zero
      // and pole fields and the Parameters' value fields do; the stored text keeps the hyphen. A formula field is as typed.)
      const num = q.type === 'cx' || q.type === 'coeffs' || q.type === 'cxlist';
      const raw = () => (num ? input.value.replace(/−/g, '-') : input.value);
      input = h('input', { class: 'inp', id, value: num ? numShow(val) : val, spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', 'data-fx': '' });
      if (num) input.dataset.num = '1';
      // (the letters the field binds, a series' n, a recurrence's u: never offered as new numbers)
      if (q.bound) input.dataset.bound = q.bound.join(',');
      // (a series' a_n or a recurrence's rule, or a field of a chain whose last change took over 8 ms, is applied
      // after a pause of 4× that cost, 150 to 250 ms for a_n and the rule, at most 250 ms for the others: one rebuild
      // per pause, not per key; the text stays live, Enter and leaving the field apply it at once)
      // (the pause belongs to the step typed on: if an example or chain switch has replaced it by the time the pause ends,
      // the text is dropped, not given by live() to the new chain's step of the same type at k)
      let due = 0, typedOn = null;
      const apply = () => { if (due) { clearTimeout(due); due = 0; } const on = typedOn; typedOn = null; if (on && live() !== on) return; upd(raw()); };
      input.addEventListener('input', () => {
        // (the tour's event for the user's typing in a formula field, not for the text a rebuild writes back)
        if (q.type === 'expr' || q.type === 'seq') tourEmit('formula-edited', { k, key: q.key });
        if (q.type === 'cx') { try { Expr.constValue(raw()); input.classList.remove('bad'); } catch (e) { input.classList.add('bad'); } }
        if (q.type === 'coeffs' || q.type === 'cxlist') Funcs.typedList(live(), q.key, raw());
        const cost = chainCost();
        if (q.type !== 'seq' && cost <= 8) { apply(); return; }
        clearTimeout(due);
        typedOn = live();
        due = setTimeout(apply, Math.min(250, Math.max(q.type === 'seq' ? 150 : 0, 4 * cost)));
      });
      input.addEventListener('change', () => { if (due) apply(); if (num && input.value !== numShow(raw())) input.value = numShow(raw()); commit(); });
      if (q.type === 'cx') extra = h('button', { class: 'icon-btn argand', 'data-tip': $t('Pick on an Argand diagram'), 'aria-label': $t('Pick {label} on an Argand diagram', { label: q.label }), html: ICONS.argand, onclick: (e) => { e.preventDefault(); e.stopPropagation(); if (padEl) closePad(); else openArgandPad(e.currentTarget, input); } });
    }
    input.dataset.pkey = q.key;
    // (a label in subscripts, aₙ, uₖ₊₁: its name for a screen reader in letters, "u k+1")
    if (q.say) input.setAttribute('aria-label', q.say);
    const wide = q.type === 'expr' || q.type === 'coeffs' || q.type === 'seq';
    const sym = PSYM[q.key];
    const labelText = sym ? sym[0] : q.label;
    // (a word before the symbol, "Cut angle θ", "Sheet k", "Power n", so a phone, which has no tooltips,
    // says what the field is; the symbol keeps its own span, where a step's index goes)
    const word = paramWord(st, q);
    const lab = h('label', { class: 'pl' + (word ? ' worded' : ''), for: id, 'data-tip': sym ? sym[1] : q.tip || q.label }, ...(word ? [h('span', { class: 'pw' }, word), ' ', h('span', { class: 'ps' }, labelText)] : [labelText]));
    if (q.type === 'int' || q.type === 'angle') scrubbable(lab, input, 1, q.type === 'int');
    return h('div', { class: 'pf' + (wide ? ' wide' : '') + (q.type === 'cx' ? ' cx' : '') + (word ? ' worded' : '') }, lab, extra ? h('div', { class: 'pair' }, before, input, extra) : input);
  }
  // the parameter fields of a 'zp' card: a, the + zero / + pole buttons, then one field per zero and per pole
  function zpFields(st, k, pre) {
    const d = Funcs.DEFS.zp;
    const frag = document.createDocumentFragment();
    frag.append(paramField(st, k, d.params[0], pre));
    const n = { zeros: zpItems(st, 'zeros').length, poles: zpItems(st, 'poles').length }, MAX = Funcs.ZP_MAX;
    const addBtn = (kind) => {
      const full = n[kind] >= MAX, one = kind === 'zeros' ? $tx('zp', 'zero') : $tx('zp', 'pole');
      const b = h('button', { class: 'zp-add ' + kind, type: 'button',
        'data-tip': full ? (kind === 'zeros' ? $tn('At most {n} zeros', 'At most {n} zeros', MAX) : $tn('At most {n} poles', 'At most {n} poles', MAX)) : kind === 'zeros' ? $t('Add a zero (or Shift-click in the input plane)') : $t('Add a pole (or Shift-⌘-click in the input plane)'),
        'aria-label': kind === 'zeros' ? $t('Add a zero to f{k} ({x} now)', { k: sub(k), x: n[kind] }) : $t('Add a pole to f{k} ({x} now)', { k: sub(k), x: n[kind] }),
        onclick: (e) => { e.stopPropagation(); zpAddFromCard(k, kind); } },
      h('span', { class: 'zp-mark', 'aria-hidden': 'true' }), one, h('span', { class: 'zp-n', 'aria-hidden': 'true' }, String(n[kind])));
      if (full) b.disabled = true;
      return b;
    };
    frag.append(h('div', { class: 'pf zp-adds' }, addBtn('zeros'), addBtn('poles')));
    // two columns while every value fits one (8 characters), else one per row at full width
    const wide = ZP_KINDS.some((kind) => zpItems(st, kind).some((raw) => raw.length > 8));
    for (const kind of ZP_KINDS) zpItems(st, kind).forEach((raw, i) => { const el = zpItemField(st, k, kind, i, raw, pre); if (wide) el.classList.add('wide1'); frag.append(el); });
    return frag;
  }
  function zpItemField(st, k, kind, i, raw, pre) {
    const id = `${pre}${k}_${kind}${i}`, sym = zpSym(kind, i, st);
    const input = h('input', { class: 'inp', id, value: zpShow(raw), spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', 'data-fx': '' });
    input.dataset.zp = `${kind}:${i}`;
    // the list is rebuilt from this field set's own fields (an emptied field drops out until it is left)
    const fields = () => [...input.closest('.params').querySelectorAll(`input[data-zp^="${kind}:"]`)];
    input.addEventListener('input', () => {
      input.classList.toggle('bad', !zpParse(zpRaw(input)));
      st.params[kind] = fields().map((el) => zpRaw(el).trim()).filter((x) => x).join(', ');
      Funcs.typedList(st, kind, st.params[kind]);
      chainChanged(false);
      requestRender('OL');
    });
    // (a field emptied, or holding a list '0.5, 0.5i': the card again, one field per item, so fields and handles
    // keep their indices)
    input.addEventListener('change', () => {
      if (Funcs.splitList(input.value).filter((x) => x.trim()).length !== 1) { refreshZpFields(k); syncZpFields(k); }
      else if (input.value !== zpShow(zpRaw(input))) input.value = zpShow(zpRaw(input));
      commit();
    });
    input.addEventListener('paste', () => setTimeout(() => { if (Funcs.splitList(input.value).filter((x) => x.trim()).length > 1) { input.blur(); } }, 0));
    const del = h('button', { class: 'icon-btn zp-del', type: 'button', 'data-tip': $t('Remove {sym}', { sym }), 'aria-label': kind === 'zeros' ? $t('Remove zero {i} of f{k}', { i: Constr.zpNum(st, kind, i), k: sub(k) }) : $t('Remove pole {i} of f{k}', { i: Constr.zpNum(st, kind, i), k: sub(k) }), html: ICONS.close,
      onclick: (e) => { e.stopPropagation(); zpRemove(k, kind, i); } });
    const lab = h('label', { class: 'pl zp-sym ' + kind, for: id, 'data-tip': kind === 'zeros' ? $t('Zero {sym}: drag it in the input plane', { sym }) : $t('Pole {sym}: drag it in the input plane', { sym }) }, sym);
    // (every zero and pole row has its Argand button, named by the indexed symbol)
    const arg = h('button', { class: 'icon-btn argand', type: 'button', 'data-tip': $t('Pick on an Argand diagram'), 'aria-label': $t('Pick {label} on an Argand diagram', { label: sym }), html: ICONS.argand,
      onclick: (e) => { e.preventDefault(); e.stopPropagation(); if (padEl) closePad(); else openArgandPad(e.currentTarget, input); } });
    return h('div', { class: 'pf zp-item' }, lab, h('div', { class: 'pair' }, input, arg, del));
  }
  // "Write by zeros and poles" (a polynomial, rational or rational custom step) and back ("Write by coefficients")
  function convertZp(k, to) {
    const st = S.steps[k - 1];
    if (!st) return null;
    let r;
    try { r = to ? Funcs.toZerosPoles(st) : Funcs.fromZerosPoles(st); } catch (e) { r = { error: e.message || String(e) }; }
    if (!r || r.error || !r.step) { sndError(); toast(((r && r.error) || $t('This step cannot be rewritten.')).replace(/\.?$/, '.')); return null; }
    // (the same function written another way: a repeat it ends stays)
    setStepAt(k - 1, Object.assign({ type: r.step.type, params: Object.assign(Funcs.defaults(r.step.type), r.step.params), on: st.on !== false }, st.repeat ? { repeat: { ...st.repeat } } : {}));
    zpSel = null;
    chainChanged(true);
    setFocus(k);
    commit();
    undoToast(to ? $t('f{k} is now given by its zeros and poles ({note}): drag them in its input plane.', { k: sub(k), note: r.note }) : $t('f{x} is now given by its coefficients.', { x: sub(k) }));
    return null;
  }
  // a finger: handles drawn 12 px and grabbed within 22 px (the nearest wins), as zeros and poles are; a
  // mouse: 7 px marks grabbed within 8 px. Before any press, a coarse pointer counts as a finger
  const fingerNow = () => (ptrTouch != null ? ptrTouch : touchUI());
  function handleAt(pane, sel, x, y) {
    const finger = ptrTouch;
    let best = null, bd = Infinity;
    for (const [key, hz] of Region.handlesOf(sel)) {
      if (sel.def || sel.fixed || (sel.at && sel.at[key])) continue;   // (a bound handle is no handle; nor a fixed shape's)
      const [hx, hy] = pane.w2s(hz);
      if (finger) { const d = Math.hypot(hx - x, hy - y); if (d < 22 && d < bd) { bd = d; best = key; } }
      else if (Math.abs(hx - x) < 8 && Math.abs(hy - y) < 8) return key;
    }
    return best;
  }
  function drawHandles(pane, list) {
    const s = (list || S.shapes).find((x) => x.id === selected);
    if (!s) return;
    const k = shapeInk(s).edge;
    for (const [key, z] of Region.handlesOf(s)) {
      if (s.def || s.fixed || (s.at && s.at[key])) continue;   // (a fixed unit circle or axis)
      const [x, y] = pane.w2s(z);
      drawHandleMark(pane.octx, x, y, key === 'c' || key === 'm', k);
    }
  }
  // a shape's handle at (x, y) on ctx (css px): a disc (round, a centre's) or a square, filled with the surface and stroked
  // in ink, its half size larger for a finger (fingerNow); the Stack's glass draws the target's square with it
  function drawHandleMark(ctx, x, y, round, ink, lw = 1.5) {
    const hr = fingerNow() ? 6 : 3.5;
    ctx.fillStyle = TH.surface; ctx.strokeStyle = ink; ctx.lineWidth = lw;
    ctx.beginPath();
    if (round) ctx.arc(x, y, hr, 0, TAU); else ctx.rect(x - hr, y - hr, 2 * hr, 2 * hr);
    ctx.fill(); ctx.stroke();
  }
  function drawProbe(pane, z, color, casing) {
    if (!z || !CX.isFin(z)) return;
    let [x, y] = pane.w2s(z);
    const out = x < -10 || y < -10 || x > pane.w + 10 || y > pane.h + 10;
    const ctx = pane.octx;
    // a phone's inset (116 px) is too small for the cross: a dot, hollow and held at the edge when the point is off it
    if (pane.w <= 140 && pane.h <= 140) {
      x = Math.max(6, Math.min(pane.w - 6, x)); y = Math.max(6, Math.min(pane.h - 6, y));
      ctx.save();
      ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.lineWidth = 3.5; ctx.strokeStyle = casing || TH.halo; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = color;
      if (!out) { ctx.fillStyle = color; ctx.fill(); }
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (out) return;
    const arms = () => { ctx.beginPath(); ctx.moveTo(x - 11, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 11); ctx.stroke(); };
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3; ctx.strokeStyle = casing || TH.halo; arms();
    ctx.lineWidth = 1.25; ctx.strokeStyle = color; arms();
    ctx.restore();
  }

  function drawDraft(pane) {
    if (!draft) return;
    const ctx = pane.octx;
    const color = draft.shape ? shapeInk(draft.shape).edge : TH.c[S.shapes.length % 8].edge;
    ctx.save();
    if (draft.kind === 'polygon' && draft.pts) {
      ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
      ctx.beginPath();
      draft.pts.forEach((p, i) => { const [x, y] = pane.w2sxy(p[0], p[1]); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      if (draft.hover) ctx.lineTo(...pane.w2s(draft.hover));
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color;
      for (const p of draft.pts) { const [x, y] = pane.w2sxy(p[0], p[1]); ctx.fillRect(x - 3, y - 3, 6, 6); }
      ctx.restore();
      return;
    }
    const s = draft.shape;
    if (!s) { ctx.restore(); return; }
    let curves = [];
    try { curves = Region.curvesOf(s, pane.box()); } catch (e) { curves = []; }
    const area = kindType(s) === 'area';
    ctx.beginPath();
    for (const c of curves) {
      const n = Math.max(48, Math.min(400, c.n0 || 64));
      for (let i = 0; i <= n; i++) { const z = c.f(i / n); const [x, y] = pane.w2s(z); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    }
    if (area && !s.complement && s.kind !== 'halfplane' && !(s.kind === 'sector' && !(s.r > 0))) {
      ctx.globalAlpha = 0.35; ctx.fillStyle = shapeInk(s).c0; ctx.fill('evenodd'); ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
    // dimension chip
    if (draft.cursor) {
      let t = '';
      const P = (a) => C(a[0], a[1]);
      if (s.r != null && s.kind !== 'sector') t = `r = ${CX.fmtNum(s.r, 4)}`;
      if (s.kind === 'rect' || s.kind === 'cgrid') t = `${CX.fmtNum(Math.abs(s.b[0] - s.a[0]), 4)} × ${CX.fmtNum(Math.abs(s.b[1] - s.a[1]), 4)}`;
      if (['segment', 'line', 'ray', 'halfplane', 'arc'].includes(s.kind)) { const d = CX.sub(P(s.b), P(s.a)); t = `${CX.fmtNum(CX.abs(d), 4)} ∠ ${CX.fmtNum(Math.atan2(d.im, d.re) / DEG, 2)}°`; }
      if (s.kind === 'sector') t = `θ ${CX.fmtNum(s.t1, 1)}° → ${CX.fmtNum(s.t2, 1)}°`;
      if (s.kind === 'annulus') t = `r₁ ${CX.fmtNum(s.r1, 3)}  r₂ ${CX.fmtNum(s.r2, 3)}`;
      // display only: the decimal comma in Russian (GLOSSARY 2.3)
      if (t) { const [x, y] = pane.w2s(draft.cursor); chip(ctx, x + 14, y + 14, (I18N.lang === 'en' ? t : t.replace(/(\d)\.(\d)/g, '$1,$2')).replace(/-/g, '−')); }
    }
    ctx.restore();
  }
  // drawing crosshair while a drawing tool is active
  function drawCrosshair(pane, z) {
    if (!z) return;
    const ctx = pane.octx;
    const [x, y] = pane.w2s(z);
    ctx.save();
    ctx.strokeStyle = TH.accent; ctx.globalAlpha = TH.cursorA; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, pane.h); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(pane.w, Math.round(y) + 0.5); ctx.stroke();
    ctx.restore();
  }

