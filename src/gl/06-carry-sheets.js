  // ---------------- the carried All sheets' far patches (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // The far patches of sheetPatches (each sheet's far rings, drawn by drawPatch with the sheets' program Lp, the polygon
  // offset and the stencil of the box's cells and the pole patches on) as the single surface's are drawn (drawFarRings):
  // where the stencil is clear, then, where their ring is alone (svLandFar: the principal carry's places have no period),
  // the inner ring again by depth over what the box and the pole patches drew, leaving out each triangle with a corner in
  // the box's rectangle in plane s (uSrc) or in a pole patch's disc (LAND_SHEET_VS, CARRY_ALONE). A ring point of one
  // sheet is then drawn where it is nearer than another sheet's box. Each sheet is one branch over the same points of
  // plane s, so a ring point and a box point share a place only where two branches agree; a map whose places repeat
  // keeps the stencil, as the single surface does. The outer ring is left to the stencil, as the single surface's is: the
  // inner ring's pass adds a fifth to a sheeted frame on lavapipe, both rings a third (#2698, a cheaper pass)
  function drawSheetFar(Lp, st, box, sheetPatches, drawPatch, dbg) {
    const sb = st.carry.src || box;
    u4f(Lp, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
    drawFarRings(Lp, st, sheetPatches.filter((p) => p.far), drawPatch, dbg);
  }
