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
  // svCopySheets(on, a, b) -> the copies a glide frame from plane a to plane b draws (svGlideSheets', or none when not on),
  // and svSecAll, whether they are every combo of the sheets (none left out by the cap or as another's duplicate,
  // svSheetMemo.full) and hold every sheet of each root (0 … n − 1 with the chain's own): then every copy of a root's
  // sector (InvPatterns.sectorSpec) that the frame's whole-plane colour draws has each of its partners, and the copies
  // add up to the one walk over all its sectors; else each copy is drawn alone and covers by its own share (svInvArg's
  // secAll), and svSecCopies, whether it draws any copies (svInvArg's secAll for a shape's band and tint). svSecAll and
  // svSecCopies are frame state, set as a side effect of the frame's svCopySheets and valid for that frame's draws
  // only: a draw outside a frame (the warm draws, svInvWarm, the gate's ready parts) reads the last frame's, harmlessly,
  // as uIxSecAlone is a uniform that neither the program nor its pass data keys on
  let svSecAll = false, svSecCopies = false;
  function svCopySheets(on, a, b) {
    const list = on ? svGlideSheets(a, b) : [], R = list.length ? svSheetMemo.radix : [];
    const every = (d, i) => !(d.n > 0) || new Set([0, ...list.map((v) => v.offs[i])]).size >= d.n;
    svSecAll = list.length > 0 && svSheetMemo.full && R.every(every);
    // (svSecCopies: the frame draws copies, every one of the root's sectors or not: a shape's band and tint, drawn once,
    // then stand for each copy's, unshared, svInvArg's secAll)
    svSecCopies = list.length > 0;
    return list;
  }
  // ---------------- the sheet window of a glide's copies (a part of the steps view) ----------------
  // svSheetWins(b, win) -> W(e, st): the sheets on each side of the principal one that svGlideSheets reads for an
  // infinitely sheeted piece e (Funcs.sheetSteps') of step st, the Landscape's "sheets ±" (sheetWOf(S.sheetW)); and
  // W.has(e, st, o), whether it copies offset o. With win (the Landscape's box, landBox), a log whose plane is b copies the
  // range lo … hi of the sheets win shows on plane b, at least the "sheets ±" choice each side: sheet j of a log cut at
  // θ holds Im w in (θ − 2π + 2πj, θ + 2πj], so the window's Im range [y0, y1] lies on sheets ceil((y0 − θ)/2π) …
  // ceil((y1 − θ)/2π), offsets from the step's own sheet k (a view panned off the real axis has its own sheets, not a
  // symmetric window). svGlideSheets keeps SV_GLIDE_SHEETS_MAX − 1 copies, so a wider range is trimmed at its farther
  // end, or at both ends where they are as far, and a window centred on the axis keeps its copies symmetric
  // (sheets −3 … 3, not +4 without −4). W.sig: the range, for svGlideSheets' memo key (a pan or zoom that keeps it keeps
  // the copies); W.max: the farther end of step b's
  function svSheetWins(b, win) {
    const W0 = sheetWOf(S.sheetW), st = S.steps[b - 1], cap = (SV.sheetsMax || SV_GLIDE_SHEETS_MAX) - 1;
    let kLo = -W0, kHi = W0;
    if (win && st && st.type === 'log') {
      const th = svCut(st) * Math.PI / 180, k = st.params.k || 0, sheet = (y) => Math.ceil((y - th) / (2 * Math.PI)) - k;
      kLo = Math.min(-W0, sheet(win.y0)); kHi = Math.max(W0, sheet(win.y1));
      while (kHi - kLo > cap) { const a = -kLo, c = kHi; if (a >= c) kLo++; if (c >= a) kHi--; }
    }
    const log = (e, s) => e.k === b && !!s && s.type === 'log' && !!win;
    const W = (e, s) => (log(e, s) ? Math.max(-kLo, kHi) : W0);
    return Object.assign(W, { sig: `${W0}|${kLo},${kHi}`, max: Math.max(-kLo, kHi), has: (e, s, o) => !log(e, s) || (o >= kLo && o <= kHi) });
  }
