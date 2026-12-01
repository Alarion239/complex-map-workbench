  // ---------------- the carried colour's strips along a cut's lips (#1108; GLR.carryStrip, src/gl/03-carry-strip.js) ----------------
  // After a sheet's carried meshes (svCarryRegions, the chain as it is or a copy under svOnSheets), the strips along the
  // two lips of the source cut's image fill the sliver a pixel wide that the meshes' chords leave there. Drawn where plane
  // s, the glide's points, is step b's input plane and step b is a multivalued step whose sheet the GPU reads as data
  // (SV_SHEET_STEPS), its cut a ray from 0 at its angle (svCut); the lip's |z| over SV_STRIP_R times the pane's
  // half-diagonal in plane units, SV_STRIP_N segments a lip; a segment's place longer than SV_STRIP_LIM of the pane's
  // larger side is left out, as the meshes leave out a triangle the map sends far. Each sheet's strips are drawn right
  // after its own meshes, in their painter's order: a copy overlaps the chain as it is in a glide frame, so a copy's strip
  // drawn later would cover the chain's own points. SV.strip 0 (a test hook's) draws none
  const SV_STRIP_N = 2048, SV_STRIP_R = [1e-6, 1e3], SV_STRIP_LIM = 0.35;
  function svCarryStrip(pane, map, b, key, carry) {
    if (SV.strip === 0 || !GLR.carryStrip || map.mode !== 1) return;
    const step = S.steps[b - 1];
    if ((map.base || 0) !== b - 1 || !step || !SV_SHEET_STEPS.includes(step.type)) return;
    const R = Math.hypot(pane.w, pane.h) / 2 / pane.view.s;
    GLR.carryStrip({ map, view: pane.view, dpr: pane.dpr, carry, key, th: svCut(step) * Math.PI / 180, r: [SV_STRIP_R[0] * R, SV_STRIP_R[1] * R], n: SV_STRIP_N, lim: SV_STRIP_LIM * Math.max(pane.pw, pane.ph) });
  }
