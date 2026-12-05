  // ---------------- a glide's sheet copies where sheets k and −k overlap (a part of the steps view) ----------------
  // Mid-glide the copies of two sheet combos that are each other's negation (svGlideSheets' combos c and −c: sheets k
  // and −k) can overlap, and the copy drawn in front would win the whole overlap. Neither sign is favoured: above the
  // real axis of the plane drawn (Im w > 0) the combo svGlideSheets lists first (+k) is in front, below it its negation
  // (−k), so a map that commutes with conjugation keeps its picture symmetric across the axis mid-glide.
  // svTieHalves(pane, sheets) -> the regions the copies are drawn in, [{list, scissor, sat}]: list, the copies front first;
  // scissor, a region of the pane ([x, y, w, h] device px, bottom-left origin, and for a row drawn by cover a fifth element
  // [coverage, invert], GLR.scissored's multisample coverage), or null for the whole pane, which is the case with no such
  // pair or with the axis outside the pane (one draw, as without pairs, and no sat). sat: the exact pass's two halves (true),
  // or the carried meshes' four regions (false: the rows above the axis' row, the rows below it, and the row itself in
  // each half's copy order); svTieDraw draws those of its frame's path (frame.sat). svTieLast: the last frame's split,
  // {pairs, row} (row: the axis in device px from the pane's bottom, rounded; null where it is outside the pane)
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
    const v = pane.view, e = pane.ph - (pane.h / 2 + v.cy * v.s) * (pane.ph / pane.h), row = Math.round(e);
    svTieLast = { pairs, row: row > 0 && row < pane.ph ? row : null };
    if (row <= 0) return [{ list: sheets, scissor: null }];
    if (row >= pane.ph) return [{ list: below, scissor: null }];
    // (sat: the halves of the exact pass, whose copies blend by SRC_ALPHA_SATURATE and give the pixel the axis crosses a share of
    // their own, drawn whole in one half; the others are the carried meshes': the pixel row r the axis crosses is drawn in both
    // halves' copy orders, each over the share of the row's samples that the axis leaves on its side (the multisample coverage),
    // so the row's colour is its cover, and the rows above and below it are whole)
    const r = Math.floor(e), up = r + 1 - e;
    return [{ list: sheets, scissor: [0, row, pane.pw, pane.ph - row], sat: true }, { list: below, scissor: [0, 0, pane.pw, row], sat: true },
      { list: sheets, scissor: [0, r + 1, pane.pw, pane.ph - r - 1], sat: false }, { list: below, scissor: [0, 0, pane.pw, r], sat: false },
      { list: sheets, scissor: [0, r, pane.pw, 1, [up, false]], sat: false }, { list: below, scissor: [0, r, pane.pw, 1, [up, true]], sat: false }];
  }
  // draw(v) for each copy of a half h (svTieHalves'), front first, or back first for painter's order (back), inside the
  // half's scissor on the GL state (GLR.scissored), so that a copy's inverse pass and its carried mesh alike keep to it;
  // into pane's frame, opened first (a frame's begin clears the scissor) -> whether every draw answered true
  function svTieDraw(pane, frame, h, draw, back = false) {
    if (h.sat !== undefined && h.sat !== !!frame.sat) return true;
    if (!frame.open) { GLR.begin(pane.pw, pane.ph); frame.open = true; }
    let all = true;
    GLR.scissored(h.scissor ? [h.scissor] : null, () => { all = (back ? h.list.slice().reverse() : h.list).every(draw); });
    return all;
  }
