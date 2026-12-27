  // The carry's far rings (farPatches of the frame's carry st, each drawn by drawPatch with program P), after the box's
  // cells and the pole patches have marked the stencil: first where it is clear, where neither drew (dbg.farDepth, a
  // test's reference frame: everywhere, by depth alone). Then, for a carry with no period (its rings alone, svLandFar),
  // again over the pixels the box and the pole patches drew, by depth, leaving out each point of plane s in the box's
  // rectangle or in a pole patch's disc (CARRY_ALONE's triangles wholly there, CARRY_DRAWN's fragments of the triangles
  // across their edges): those points are drawn already, and the rest are points
  // nothing else draws, so they show where they are nearer than what was drawn there, past the box's edge or its back
  // (dbg.noAlone: not, for the frame without it). That pass draws the inner ring's base cells alone (drawPatch(p,
  // true)), the cells that lie beside the box: a still frame's refined cells cost it most of a frame again (on
  // lavapipe), and the outer ring's cells show in none of steps_land_chord's rows (xvii), (xviii) and (xx); the first
  // pass draws the refined cells where the stencil is clear. So the outer ring's points that lie in front of the box,
  // a tall wall or a pole's past four times the box's half size, stay hidden behind it, and where the inner ring shows
  // in front of the box it shows its base chords, not refined ones (#2698: a cheaper pass that could draw both). A
  // periodic carry's rings carry coarse copies of the box's points, which the stencil keeps behind it. A copy's far
  // patches are drawn so too (stencilPatches), without the alone pass
  function drawFarRings(P, st, farPatches, drawPatch, dbg) {
    gl.stencilMask(carryMark || 0xff); gl.stencilFunc(dbg.farDepth ? gl.ALWAYS : gl.EQUAL, carryMark, 0x7f); gl.stencilOp(gl.KEEP, gl.KEEP, carryMark ? gl.REPLACE : gl.KEEP);
    for (const p of farPatches) drawPatch(p);
    const alone = dbg.farDepth || dbg.noAlone ? [] : farPatches.slice(0, 1).filter((p) => p.polar.alone);
    if (!alone.length) return;
    const poles = (st.carry.polar || []).slice(0, CARRY_POLES), l = L_(P, 'uPole');
    gl.stencilFunc(gl.NOTEQUAL, carryMark, 0x7f);
    u1i(P, 'uAlone', 1); u1i(P, 'uPoleN', poles.length);
    if (l && poles.length) gl.uniform4fv(l, poles.flatMap((p) => [p[0], p[1], p[2], p[3]]));
    try { for (const p of alone) drawPatch(p, true); } finally { u1i(P, 'uAlone', 0); }
  }
