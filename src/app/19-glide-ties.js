  // ---------------- a glide's sheet copies where sheets k and −k overlap (a part of the steps view) ----------------
  // Mid-glide the copies of two sheet combos that are each other's negation (svGlideSheets' combos c and −c: sheets k
  // and −k) can overlap, and the copy drawn in front would win the whole overlap. Neither sign is favoured: above the
  // real axis of the plane drawn (Im w > 0) the combo svGlideSheets lists first (+k) is in front, below it its negation
  // (−k), so a map that commutes with conjugation keeps its picture symmetric across the axis mid-glide.
  // svTieHalves(pane, sheets) -> the halves the copies are drawn in, [{list, scissor}]: list, the copies front first;
  // scissor, the half of the pane ([x, y, w, h] device px, bottom-left origin), or null for the whole pane, which is
  // the case with no such pair or with the axis outside the pane (one draw, as without pairs). svTieLast: the last
  // frame's split, {pairs, row} (row: the axis in device px from the pane's bottom; null where it is outside the pane)
  let svTieLast = null;
  function svTieHalves(pane, sheets) {
    const key = (offs) => offs.join(','), at = new Map(sheets.map((v, i) => [key(v.offs), i]));
    const below = sheets.slice();
    let pairs = 0;
    sheets.forEach((v, i) => {
      const j = at.get(key(v.offs.map((o) => (o === 0 ? 0 : -o))));
      if (j != null && j > i) { below[i] = sheets[j]; below[j] = v; pairs++; }
    });
    if (!pairs) { svTieLast = { pairs, row: null }; return [{ list: sheets, scissor: null }]; }
    const v = pane.view, row = Math.round(pane.ph - (pane.h / 2 + v.cy * v.s) * (pane.ph / pane.h));
    svTieLast = { pairs, row: row > 0 && row < pane.ph ? row : null };
    if (row <= 0) return [{ list: sheets, scissor: null }];
    if (row >= pane.ph) return [{ list: below, scissor: null }];
    return [{ list: sheets, scissor: [0, row, pane.pw, pane.ph - row] }, { list: below, scissor: [0, 0, pane.pw, row] }];
  }
  // draw(v) for each copy of a half h (svTieHalves'), front first, or back first for painter's order (back), inside the
  // half's scissor on the GL state (GLR.scissored), so that a copy's inverse pass and its carried mesh alike keep to it;
  // into pane's frame, opened first (a frame's begin clears the scissor) -> whether every draw answered true
  function svTieDraw(pane, frame, h, draw, back = false) {
    if (!frame.open) { GLR.begin(pane.pw, pane.ph); frame.open = true; }
    let all = true;
    GLR.scissored(h.scissor ? [h.scissor] : null, () => { all = (back ? h.list.slice().reverse() : h.list).every(draw); });
    return all;
  }
  // ---------------- the sheet window of a glide's copies (a part of the steps view) ----------------
  // svSheetWins(b, win) -> W(e, st): the sheets on each side of the principal one that svGlideSheets copies for an
  // infinitely sheeted piece e (Funcs.sheetSteps') of step st: the Landscape's "sheets ±" (sheetWOf(S.sheetW)), and with
  // win (the Landscape's box, landBox) for a log whose plane is b, at least the sheets win shows on plane b: sheet j of a
  // log cut at θ holds Im w in (θ − 2π + 2πj, θ + 2πj], so the window's Im range [y0, y1] lies on sheets
  // ceil((y0 − θ)/2π) … ceil((y1 − θ)/2π), offsets from the step's own sheet k. At most SV_SHEET_WIN_MAX: svGlideSheets keeps
  // SV_GLIDE_SHEETS_MAX − 1 copies, nearest the principal sheet first, so a wider window would add no copy of one log.
  // W.sig: the windows, for svGlideSheets' memo key (a pan or zoom that keeps them keeps the copies); W.max: step b's
  const SV_SHEET_WIN_MAX = 4;
  function svSheetWins(b, win) {
    const W0 = sheetWOf(S.sheetW), st = S.steps[b - 1], TAU = 2 * Math.PI;
    let wb = W0;
    if (win && st && st.type === 'log') {
      const th = svCut(st) * Math.PI / 180, k = st.params.k || 0, sheet = (y) => Math.ceil((y - th) / TAU) - k;
      wb = Math.max(W0, Math.min(SV_SHEET_WIN_MAX, Math.max(Math.abs(sheet(win.y0)), Math.abs(sheet(win.y1)))));
    }
    const W = (e, s) => (e.k === b && s && s.type === 'log' ? wb : W0);
    return Object.assign(W, { sig: `${W0},${wb}`, max: wb });
  }
