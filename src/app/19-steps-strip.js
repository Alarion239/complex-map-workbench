  // ---------------- the carried colour's strips along a cut's lips (#1108; GLR.carryStrip, src/gl/03-carry-strip.js) ----------------
  // After a sheet's carried meshes (svCarryRegions, the chain as it is or a copy under svOnSheets), the strips along the
  // two lips of the source cut's image fill the sliver a pixel wide that the meshes' chords leave there. Drawn where
  // plane s, the glide's points, is step b's input plane and step b is a multivalued step whose sheet the GPU reads as
  // data (SV_SHEET_STEPS), its cut a ray from 0 at its angle (svCut); the lip's |z| over SV_STRIP_R times the pane's
  // half-diagonal in plane units, SV_STRIP_N segments a lip; a segment's place longer than SV_STRIP_LIM of the pane's
  // larger side is left out, as the meshes leave out a triangle the map sends far. Each sheet's strips are drawn right
  // after its own meshes, in their painter's order: a copy overlaps the chain as it is in a glide frame, so a copy's
  // strip drawn later would cover the chain's own points. SV.strip 0 (a test hook's) draws none. SV_STRIP_N: a segment
  // spans 8 % of |z|, its chord within a pixel of the lip's image across the pane; each segment's quads are drawn and
  // solved whole even where the map crowds many into a pixel, near a branch point, which is most of the strips' cost
  const SV_STRIP_N = 256, SV_STRIP_R = [1e-6, 1e3], SV_STRIP_LIM = 0.35;
  // (the chain as it is while svOnSheets draws a copy, null else; SV_STRIP_TURN: the sheet a lip's other side is on,
  // the copy's own offset of step b plus SV_STRIP_TURN times the lip's side)
  let svStripOwn = null;
  const SV_STRIP_TURN = -1;
  // the lips (1, -1: uStripSide) whose strips a sheet's meshes take: both for the chain as it is; for a copy the lips whose other
  // side is the chain as it is, the copy's side of the principal sheet's seam, and, in a frame that is not coarse and at rest (svStripFine),
  // its other lips too, which border copies: the sliver the meshes' chords leave there shows the sheet behind. A coarse
  // frame (the principal sheet's cells too coarse past clipWin, #2907) leaves holes that a copy's strip there would fill with the
  // copy's colour in front of the sheets that belong, so it draws the seam lips only. SV.strip 2 (a test hook's): every lip of
  // every sheet, whole, coarse frames included (kept for the steps, built forms, chain and b it was found for: a sheet's
  // draws ask it several times a frame)
  let svStripMemo = null;
  function svStripLips(b) {
    const m = svStripMemo;
    if (m && m.steps === S.steps && m.built === built && m.own === svStripOwn && m.b === b && m.strip === SV.strip) return m;
    let sides = [1, -1], chain = sides;
    if (svStripOwn && SV.strip !== 2) {
      const k = (st) => (st && st.params && st.params.k) || 0, j = b - 1;
      if (S.steps.some((st, i) => i !== j && k(st) !== k(svStripOwn[i]))) sides = chain = [];
      else {
        const e = Funcs.sheetSteps(S.steps, built).find((x) => x.k === b), n = e ? e.n : 0, d = k(S.steps[j]) - k(svStripOwn[j]);
        chain = sides.filter((s) => { const o = d + s * SV_STRIP_TURN; return n > 0 ? ((o % n) + n) % n === 0 : o === 0; });
      }
    }
    return (svStripMemo = { steps: S.steps, built, own: svStripOwn, b, strip: SV.strip, sides, chain });
  }
  // whether the frame being drawn is not coarse and nothing moves: its fix-up is in, its preimage grids are drawn, and the view
  // is not being dragged, zoomed or glided (each svCarryRegions call sets it before its draws; a call that draws no preimage
  // grids, a scope other than Everywhere, is fine). A frame of a motion is drawn as the coarse one, a lip's strips do not come
  // and go with the one fine frame between two coarse ones
  let svStripFine = true;
  // TEST-HOOK (dropped from the published page by build.py)
  // the frame whose copies are counted, how many sheets' strips it asked of copies, how many of those lips, bordering copies,
  // they drew, and what the frame drew of preimage grids: the calls of svPreFor, whether every call drew all the grids it
  // asked for, and svFixDone at the last (__cmwStripFrame)
  let svStripSeen = null, svStripCopies = 0, svStripCopy = 0, svStripGrids = { calls: 0, full: true, fixed: false };
  // TEST-HOOK
  // the preimage grids of a frame's sheet (svPreFor's, asked where the Everywhere scope's meshes are drawn: asked), and the gate set from the
  // state that leaves: the fix-up in and no grid asked of the idle job, as svReady waits for them, a frame that asks for none fine
  function svPreForStrip(pane, src, frame, asked) {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svStripSeen !== frame) { svStripSeen = frame; svStripCopies = svStripCopy = 0; svStripGrids = { calls: 0, full: true, fixed: false }; }
    // TEST-HOOK
    const pres = asked ? svPreFor(pane, src, frame) : [];
    // (built: the grids it asked for made, the fix-up in, no glide; then fine unless interacting(), and coarse for that alone
    // the frame keeps the recheck)
    const built = asked && SV.preGrids && svPreWant.size === 0 && svFixDone() && !svGliding();
    svStripFine = !asked || (built && !interacting());
    if (svStripFine) svStripRecheckStop();
    else if (built) svStripRecheckArm();
    // TEST-HOOK (dropped from the published page by build.py)
    svStripGrids.fixed = svFixDone();
    // TEST-HOOK
    return pres;
  }
  // the strips' recheck (#3862): a frame coarse for interacting() alone (a slider's input, a held key, a drag, inside their
  // 150 ms) is fine once that ends, but its end asks no frame of its own, and an input that changes no grid (the Opacity
  // slider) leaves nothing else to ask one. So that frame keeps one recheck, SV_STRIP_RECHECK_MS apart, which asks one frame
  // of the left pane once interacting() is false and ends; a fine frame ends it, and so does another plane or place of the
  // thread (key: svStripRecheckKey), without asking. At most one is kept: a frame that finds one for its key leaves it
  const SV_STRIP_RECHECK_MS = 100;
  let svStripRecheck = null;
  // TEST-HOOK (dropped from the published page by build.py)
  // the rechecks armed and the frames they asked (__cmwStripRecheck)
  let svStripRecheckArms = 0, svStripRecheckAsks = 0;
  // TEST-HOOK
  const svStripRecheckKey = () => `${svStage()}|${SV.g.x}`;
  function svStripRecheckStop() { if (svStripRecheck) { clearTimeout(svStripRecheck.T); svStripRecheck = null; } }
  function svStripRecheckArm() {
    const key = svStripRecheckKey();
    if (svStripRecheck && svStripRecheck.key === key) return;
    svStripRecheckStop();
    const r = svStripRecheck = { T: 0, key };
    // TEST-HOOK (dropped from the published page by build.py)
    svStripRecheckArms++;
    // TEST-HOOK
    const svStripRecheckTick = () => {
      if (svStripRecheck !== r) return;
      if (r.key !== svStripRecheckKey()) { svStripRecheck = null; return; }
      if (interacting()) { r.T = setTimeout(svStripRecheckTick, SV_STRIP_RECHECK_MS); return; }
      svStripRecheck = null;
      // TEST-HOOK (dropped from the published page by build.py)
      svStripRecheckAsks++;
      // TEST-HOOK
      requestRender('L');
    };
    r.T = setTimeout(svStripRecheckTick, SV_STRIP_RECHECK_MS);
  }
  function svStripSides(b) {
    const m = svStripLips(b);
    return !svStripOwn || svStripFine || SV.strip === 2 ? m.sides : m.chain;
  }
  // whether a sheet's carried meshes on map, to plane b, have strips: svCarryRegions then leaves the last of the meshes'
  // shared depth to them (svCarryStrip's depth, carryDraw's)
  function svStripOn(map, b) {
    const step = S.steps[b - 1];
    return SV.strip !== 0 && !!GLR.carryStrip && map.mode === 1 && (map.base || 0) === b - 1 && !!step && SV_SHEET_STEPS.includes(step.type) && svStripSides(b).length > 0;
  }
  // the strips of one sheet's meshes, in their depth, which ends after them, as the last mesh would have ended it (tail: an
  // old mesh drawn inside its guard box is the last draw, whose scissored clear cannot end it, svCarryRegions' lay: the
  // depth ends here all the same). A frame whose strips' program still links ends the depth too
  function svCarryStrip(pane, map, b, key, carry, tail) {
    // TEST-HOOK (dropped from the published page by build.py)
    if (svStripOwn) svStripCopies++;
    // TEST-HOOK
    if (!svStripOn(map, b)) { if (tail) GLR.carryDepthEnd(); return; }
    const depth = tail ? 'mid' : 'last';
    const step = S.steps[b - 1], R = Math.hypot(pane.w, pane.h) / 2 / pane.view.s;
    const sides = svStripSides(b);
    // TEST-HOOK (dropped from the published page by build.py)
    if (svStripOwn) svStripCopy += sides.length - svStripLips(b).chain.length;
    // TEST-HOOK
    const drew = sides.length ? GLR.carryStrip({ map, view: pane.view, dpr: pane.dpr, carry, key, depth, sides, aa: !svStripOwn, th: svCut(step) * Math.PI / 180, r: [SV_STRIP_R[0] * R, SV_STRIP_R[1] * R], n: SV_STRIP_N, lim: SV_STRIP_LIM * Math.max(pane.pw, pane.ph) }) : false;
    if (tail || !drew) GLR.carryDepthEnd();
  }
  // The seam by cover (#2916): the chain as it is is drawn last, over the copies, so its strips blend each pixel across a
  // lip's image by their cover of it over the copy already there (GLR.carryStrip's aa). Its meshes leave the strips the
  // pixels within SV_STRIP_YIELD_PX of the image (GLR's lip, LIP_YIELD_AT), and so do a copy's, on each lip it strips: past the
  // lip's chord a mesh reads its source point off, and the layers composite that fragment (a wrong colour) in front of the
  // strip's. A copy's strips draw its side whole, so that the blend over it is the exact pass's. -> the meshes' lip for map to
  // plane b, or null
  const SV_STRIP_YIELD_PX = 1;
  function svStripLip(map, b) {
    if (!svStripOn(map, b)) return null;
    const sides = svStripSides(b).reduce((m, s) => m | (s > 0 ? 1 : 2), 0);
    return sides ? { th: svCut(S.steps[b - 1]) * Math.PI / 180, sides, px: SV_STRIP_YIELD_PX } : null;
  }
