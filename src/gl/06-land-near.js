  // ---------------- the Landscape camera's near plane (a part of the Landscape's draw, 06-draws-3d.js) ----------------
  // The near plane's distance for the Landscape's camera at eye (dist: the camera's distance from its target; g: the
  // block, landGeom): half the eye's height above (or depth below) the slab that all the Landscape draws lies in,
  // between dist / 50 and dist / 10 (a slab point in view lies at a view depth of its distance times the cosine of its
  // angle off the view's axis, over 0.75 in a pane's corner up to 3:1 at the 28° field of view, so it stays past the
  // near plane). The slab runs from the floor, or a linear height's clip at -1.25 H if that is lower, up to 1.25 H (the
  // block's top for linear heights; the others stay within H), and on across the plane, where the far rings and the
  // copies go. A 24-bit depth buffer resolves depth at distance d in steps of about d² / (near · 2²⁴): the larger near
  // plane keeps apart two nearly parallel sheets near the block's top, the inner far ring's copies, which at dist / 50
  // tie in a dither of lit and shaded pixels (#3094). Where the eye is in the slab (looking along it, low or panned off
  // the block) the near plane is dist / 50.
  const LAND_NEAR_MIN = 0.02, LAND_NEAR_MAX = 0.1, LAND_NEAR_PAD = 0.05;
  function landNear(eye, dist, g) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_land_near_cmd.js) api._lw.nearF: the near plane at that share of dist, the frame to compare with
    if (api._lw && api._lw.nearF) return api._lw.nearF * dist;
    // TEST-HOOK
    const top = 1.25 * g.H + LAND_NEAR_PAD, low = Math.min(g.floorZ, -1.25 * g.H) - LAND_NEAR_PAD, z = eye[2];
    const gap = z > top ? z - top : z < low ? low - z : 0;
    return Math.min(LAND_NEAR_MAX * dist, Math.max(LAND_NEAR_MIN * dist, 0.5 * gap));
  }
