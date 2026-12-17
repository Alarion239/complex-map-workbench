  // ---------------- the classic core's glide (#3441; a test hook's: __cmwSteps({ glideCore: 'still' })) ----------
  // The glide scoreboard's classic column (tools/glide_scoreboard.js) times a glide drawn as the classic Deformation
  // drew it: the pane keeps the window of the plane a the glide leaves, and each of its points is coloured by its image
  // under the glide's steps at t = 1 - u, then the steps after b on to the colour plane T (the map's post). At u = 0
  // that is the whole step, plane a's rest frame; at u = 1 the steps at t = 0 are the identity, so the frame is plane
  // b's rest frame, in the window the two planes share. The classic core has no inverse, so it draws only where the
  // pull-back colours plane b: b at or before T, no d/dz step from a on to T, on the flat plane. Elsewhere svGlideStill
  // draws nothing, the carry core draws the frame, and the reason is counted (svClassic.fell), which the scoreboard
  // shows as "n/a" with that reason.
  // The published page has no hooks, so there svGlideStill gives every glide frame to the carry core and svStillMap
  // stays null (focusMap answers svMap()): the two are all of this part it keeps, the call sites' names.
  // svStillMap: the map focusMap answers while the classic core draws a frame
  let svStillMap = null;
  // the core that draws a moving glide frame, set in SV.core: the classic core, which draws it here (still,
  // svDrawPlane's) and answers true, where the test page's flag is on and it can; else the carry core, false
  /** @type {(pane: any, still: (pane: any) => void) => boolean} */
  let svGlideStill = () => {
    SV.core = 'carry';
    return false;
  };
  // TEST-HOOK (dropped from the published page by build.py)
  // svClassic: the flag (on), the frames the classic core drew while it was on (drawn), the frames it left to the
  // carry core by reason (fell) and the map of its last frame (map)
  const svClassic = { on: false, drawn: 0, fell: {}, map: null };
  // the hook's switch: the flag set, its counts started afresh
  function svClassicSet(core) {
    Object.assign(svClassic, { on: core === 'still', drawn: 0, fell: {}, map: null });
  }
  // the classic map of a glide g (svBetween's) toward T, or the reason the classic core cannot draw it
  function svClassicOf(g, T = svT()) {
    if (SV.surf === 'land') return { why: 'the Landscape' };
    if (!svFlatSurf() || !lFlat()) return { why: 'not the flat plane' };
    if (g.b > T) return { why: 'push plane' };
    if (derivIn(g.a, T)) return { why: 'a d/dz step' };
    const t = 1 - g.u;
    return { map: g.all ? { mode: 3, a: g.a, b: g.b, t, base: g.a, post: T, stepT: g.stepT } : { mode: 1, base: g.a, hi: g.b, t, post: T } };
  }
  // (svStillMap is set for the length of the still() call alone, which draws the frame before it returns)
  svGlideStill = (pane, still) => {
    SV.core = 'carry';
    if (!svClassic.on) return false;
    const c = svClassicOf(svBetween());
    if (!c.map) {
      svClassic.fell[c.why] = (svClassic.fell[c.why] || 0) + 1;
      return false;
    }
    SV.core = 'still';
    svGlidePlotsDrop();
    svClassic.drawn++;
    svClassic.map = c.map;
    svStillMap = c.map;
    try {
      still(pane);
    } finally {
      svStillMap = null;
    }
    return true;
  };
  // TEST-HOOK
