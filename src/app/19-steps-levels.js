  // ---------------- the carried meshes' template levels while gliding (#3481; GLR's 04-levels.js) ----------------
  // A glide's frames draw the carried meshes with the template levels GLR made for that glide before it set out. The
  // glide's snapshot (svLv) holds the levels' sequence number and ε at the view's scale when it set out, so levels made,
  // or a zoom, part of the way through a glide change none of its frames. At rest, parked, and in the warm draws, the
  // frames draw every point of L 2's template. Only the whole plane's mesh takes levels: every frame of the glide draws
  // it, where a ring's or a preimage grid's mesh is drawn for a twentieth of it, which would not repay its passes.
  // svLevelsFor(pane, res) -> the snapshot for svCarryRegions' draw of mesh res, or null
  let svLv = null;
  function svLevelsFor(pane, res) {
    if (!svGliding() || !GLR.levelsSeq) { svLv = null; return null; }
    const a = gpu.get(SV_ALL.id);
    if (!a || a.meshRes !== res) return null;
    if (!svLv) svLv = { since: GLR.levelsSeq(), eps: GLR.levelsEps(pane.view.s, pane.dpr) };
    return svLv;
  }
  // the levels of the whole plane's mesh for each glide between the view's planes (its map spec as svCarryRegions draws
  // it: the step into b, read on plane svCarrySrc's), asked for so the idle job makes them before the glides play
  // (svLvLinking: how many of them wait for their program to link, which keeps the idle job going)
  let svLvLinking = 0;
  function svLevelsWant() {
    svLvLinking = 0;
    const a = GLR.levelsWant ? gpu.get(SV_ALL.id) : null, P = svPlanes(), L = svCarryShapes();
    if (!a || !a.meshRes || !L || !L.includes(SV_ALL)) return;
    for (let j = 0; j + 1 < P.length; j++) {
      if (isDeriv(P[j + 1])) continue;
      const m0 = { mode: 1, hi: P[j + 1], t: 0 }, src = svCarrySrc(m0, svT(), L);
      if (GLR.levelsWant(a.meshRes, src ? Object.assign({}, m0, { base: src }) : m0) === undefined) svLvLinking++;
    }
  }
  // the idle job's share: the levels' passes for at most ms, never while a glide moves -> whether it made any; and
  // whether any are left to make, asked for afresh (so a view at rest starts the idle job for them)
  const svLevelsAhead = (ms) => !svGliding() && !!GLR.levelsWork && (svLevelsWant(), GLR.levelsWork(ms));
  const svLevelsLeft = () => !svGliding() && !!GLR.levelsLeft && (svLevelsWant(), GLR.levelsLeft() || svLvLinking > 0);
