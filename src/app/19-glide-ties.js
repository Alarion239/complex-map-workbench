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
  // svSheetWins(b, win) -> W(e, st): the sheets on each side of the principal one that svGlideSheets reads for an
  // infinitely sheeted piece e (Funcs.sheetSteps') of step st, the Landscape's "sheets ±" (sheetWOf(S.sheetW)); and
  // W.has(e, st, o), whether it copies offset o. With win (the Landscape's box, landBox), a log whose plane is b copies
  // the range lo … hi of the sheets win shows on plane b, at least the "sheets ±" choice each side: sheet j of a log cut
  // at θ holds Im w in (θ − 2π + 2πj, θ + 2πj], so the window's Im range [y0, y1] lies on sheets ceil((y0 − θ)/2π) …
  // ceil((y1 − θ)/2π), offsets from the step's own sheet k (a view panned off the real axis has its own sheets, not a
  // symmetric window). Those in the choice, −W … W, are drawn for the whole glide; those past it are late (W.late(e, st,
  // o)): the Landscape draws them only over the glide's last part, fading in by svLateFade, so the plane the glide
  // arrives at has its sheets when it lands and the rest of the glide costs what the choice's copies do (#3410, #3413).
  // W.cap: the copies svGlideSheets keeps, SV_LATE_SHEETS_MAX where a log has late copies, else SV_GLIDE_SHEETS_MAX − 1,
  // of which at most SV_GLIDE_SHEETS_MAX − 1 are not late (another multivalued step's sheets, with the log's in the
  // choice); W.full(list, late): whether list, the copies kept so far, has no room for one more, late or not; a wider
  // range is trimmed at its farther end, or at both ends where they are as far, so a window centred on the axis keeps
  // its copies symmetric. W.sig: the range and the cap, for svGlideSheets' memo key (a pan or zoom that keeps them keeps
  // the copies; the Plane's list, cap 7, is not the Landscape's); W.max: the farther end of step b's
  const SV_LATE_SHEETS_MAX = 12;
  // svLateFade(u): the late copies' alpha at the glide's place u, by the glide's clock (the arrows' eased time,
  // HomRange.ease3inv), from SV_LATE_V0 to SV_LATE_V1 of it: about 13 of a 54-frame arrow glide's frames (0.11 of alpha a
  // frame at most) and 0 before u = ease3(SV_LATE_V0), about 0.64; whole from u about 0.97. The choice's copies are whole
  // from SV_FADE_END (½), before the late ones start, so a frame fades one tier at a time: #3414's half grid, taken while
  // every fading copy is under its alpha, sees the late tier alone. ease3inv reads the arrows' plain ease: a glide with a
  // departure pace warp (#2820, svDepartMotion's warp) plays its own places, so the 13 frames are nominal there, and
  // the frames a glide plays (steps_land_sheet_win's played walk) are what bound the alpha a frame
  const SV_LATE_V0 = 0.55, SV_LATE_V1 = 0.8;
  const svLateFade = (u) => smoothstep(SV_LATE_V0, SV_LATE_V1, HomRange.ease3inv(u));
  function svSheetWins(b, win) {
    const W0 = sheetWOf(S.sheetW), st = S.steps[b - 1], isLog = !!win && !!st && st.type === 'log';
    const cap = isLog ? SV_LATE_SHEETS_MAX : SV_GLIDE_SHEETS_MAX - 1;
    let kLo = -W0, kHi = W0;
    if (isLog) {
      const th = svCut(st) * Math.PI / 180, k = st.params.k || 0, sheet = (y) => Math.ceil((y - th) / (2 * Math.PI)) - k;
      kLo = Math.min(-W0, sheet(win.y0)); kHi = Math.max(W0, sheet(win.y1));
      while (kHi - kLo > cap) { const a = -kLo, c = kHi; if (a >= c) kLo++; if (c >= a) kHi--; }
    }
    const log = (e, s) => e.k === b && !!s && s.type === 'log' && !!win;
    const W = (e, s) => (log(e, s) ? Math.max(-kLo, kHi) : W0);
    return Object.assign(W, { sig: `${W0}|${kLo},${kHi}|${cap}`, max: Math.max(-kLo, kHi), cap,
      has: (e, s, o) => !log(e, s) || (o >= kLo && o <= kHi), late: (e, s, o) => log(e, s) && (o < -W0 || o > W0),
      full: (list, late) => list.length >= cap || (!late && list.filter((v) => !v.late).length >= SV_GLIDE_SHEETS_MAX - 1) });
  }
  // svCopiesOf(seams, sheets, band, u): a Landscape glide's carry.copies at its place u, from svGlideSheets' copies
  // (sheets) and svGlideSeams' (seams: the principal sheet's first, then one for each copy, in order), the seams first:
  // drawLandscape draws the opaque copies in this order, then the principal surface over them, then the translucent
  // ones. Each is { draw, band, cut, seam, alpha, offs, late }: band, the seams' (svSeamCut's angle, or null); cut, that
  // angle on every copy, seams or none, for the surfaces' band at the cut (GLR.drawLandscape's carryCut); seam, a seam,
  // its cuts turned; alpha: the copies and seams fade in, none at plane a and whole from u = SV_FADE_END, so the frame
  // leaves plane a as parked and has plane b's sheets before it parks, and the late ones (W.late) with their seams are
  // not drawn while svLateFade is 0 and fade in by it; the principal sheet's seam is its own surface and stays opaque;
  // offs (a seam's, its sheet's) and late: for the tests. SV.glideFade: a test's fixed alpha, for both tiers
  function svCopiesOf(seams, sheets, band, u) {
    const fade = SV.glideFade != null ? SV.glideFade : smoothstep(0, SV_FADE_END, u);
    const late = SV.glideFade != null ? SV.glideFade : svLateFade(u);
    const drawn = sheets.filter((v) => !v.late || late > 0);
    const copy = (v, w, seam) => ({
      draw: (f) => svOnSheets(v, f), band: seam ? band : null, cut: band, seam,
      alpha: !w ? 1 : w.late ? late : fade, offs: w ? w.offs : null, late: !!(w && w.late),
    });
    const ownSeam = seams.length ? [copy(seams[0], null, true)] : [];
    const sheetSeams = seams.length ? drawn.map((w) => copy(seams[sheets.indexOf(w) + 1], w, true)) : [];
    return [...ownSeam, ...sheetSeams, ...drawn.map((w) => copy(w, w, false))];
  }

