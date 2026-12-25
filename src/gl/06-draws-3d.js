  // ---------------- 3D ----------------
  const M4 = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k];
        o[i * 4 + j] = s;
      }
      return o;
    },
    persp(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    },
    lookAt(eye, at, up) {
      const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
      const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const z = norm(sub(eye, at)), x = norm(crs(up, z)), y = crs(z, x);
      return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
    },
    apply(m, p) {
      const x = p[0], y = p[1], z = p[2];
      return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
    },
  };
  function camera(cam, pw, ph, nearOf) {
    const D = Math.PI / 180;
    cam = Object.assign({ yaw: -38 * D, pitch: 30 * D, dist: 8, tx: 0, ty: 0, tz: 0, fov: 28 * D }, cam);
    const eye = [
      cam.tx + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw),
      cam.ty + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw),
      cam.tz + cam.dist * Math.sin(cam.pitch),
    ];
    const V = M4.lookAt(eye, [cam.tx, cam.ty, cam.tz], [0, 0, 1]);
    const Pm = M4.persp(cam.fov || 28 * Math.PI / 180, pw / ph, Math.max(0.02, nearOf ? nearOf(eye, cam.dist) : cam.dist * 0.02), cam.dist * 30);
    return { MVP: M4.mul(Pm, V), eye };
  }
  // The unit sphere's outline (its limb) seen from the eye, as a polygon of toPt's points (toPt maps a point of space to a place in
  // the caller's units, null when it is behind the camera): the sphere's points p with p . eye / |eye| = 1 / |eye|. Null when toPt
  // fails on one.
  const LIMB_STEPS = 72;
  function globeLimb(eye, toPt) {
    const d = Math.hypot(...eye), e = eye.map((v) => v / d), rad = Math.sqrt(Math.max(0, 1 - 1 / (d * d)));
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const side = cross(e, Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]), len = Math.hypot(...side), u = side.map((v) => v / len), w = cross(e, u);
    const poly = [];
    for (let i = 0; i < LIMB_STEPS; i++) {
      const a = 2 * Math.PI * i / LIMB_STEPS, q = toPt(e.map((v, j) => v / d + rad * (Math.cos(a) * u[j] + Math.sin(a) * w[j])));
      if (!q) return null;
      poly.push(q);
    }
    return poly;
  }
  const inPolygon = (q, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if ((poly[i][1] > q[1]) !== (poly[j][1] > q[1]) && q[0] < (poly[j][0] - poly[i][0]) * (q[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]) inside = !inside;
    }
    return inside;
  };
  // Whether box b, grown by air, has some of its corners and edge midpoints inside the polygon and some outside: it crosses it.
  const crossesPolygon = (b, poly, air) => {
    const xs = [b.x0 - air, (b.x0 + b.x1) / 2, b.x1 + air], ys = [b.y0 - air, (b.y0 + b.y1) / 2, b.y1 + air];
    const marks = xs.flatMap((px) => ys.map((py) => inPolygon([px, py], poly)));
    return marks.some(Boolean) && !marks.every(Boolean);
  };
  // A sphere's mark kept off the globe's outline (limb: globeLimb's polygon; centre: the globe's centre in the same units;
  // boxAt(q): the mark's box when it is placed at q): its box, grown by LIMB_AIR, must not cross the outline. A mark that would
  // is moved out from the centre in LIMB_NUDGE_STEP steps, by at most LIMB_NUDGE_MAX. Returns its place, or null when it
  // still crosses. The distances are in the caller's units (pt in a figure, px on a pane).
  const LIMB_AIR = 1.5, LIMB_NUDGE_STEP = 0.5, LIMB_NUDGE_MAX = 6;
  function clearOfLimb(q, boxAt, limb, centre) {
    if (!limb || !centre) return q;
    const away = Math.hypot(q[0] - centre[0], q[1] - centre[1]) || 1, ux = (q[0] - centre[0]) / away, uy = (q[1] - centre[1]) / away;
    let at = q;
    for (let moved = 0; moved < LIMB_NUDGE_MAX && crossesPolygon(boxAt(at), limb, LIMB_AIR); moved += LIMB_NUDGE_STEP) at = [at[0] + ux * LIMB_NUDGE_STEP, at[1] + uy * LIMB_NUDGE_STEP];
    return crossesPolygon(boxAt(at), limb, LIMB_AIR) ? null : at;
  }
  // Light rig, fixed in the world (spec 6.9): key azimuth 135 deg elevation 50 deg, fill azimuth -45 deg elevation
  // 20 deg. The azimuths are bearings (clockwise from +y, the hillshade convention), i.e. math angles -45 and 135:
  // with the default cameras (yaw -38 / -60) the key sits high over the viewer's shoulder and the fill rakes from
  // behind. Read as math angles the key would backlight every default view and leave the faces we look at in shade.
  const dirOf = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; };
  const bearing = (b) => 90 - b;
  const KEY_DIR = dirOf(bearing(135), 50), FILL_DIR = dirOf(bearing(-45), 20);
  // The globe's key light (SHADE_GLOBE in 01-state-glsl-2d.js): it follows the camera, 25 deg above and
  // 20 deg to the left of the line of sight in the camera's own frame (lookAt's: world z up), so the face we look at
  // is lit the same from every side. cam: the drawSphere camera ({yaw, pitch, tx, ty, tz}, camera()'s defaults).
  const GLOBE_KEY_EL = 25 * Math.PI / 180, GLOBE_KEY_AZ = 20 * Math.PI / 180;
  function globeKey(cam) {
    const c = Object.assign({ yaw: -38 * Math.PI / 180, pitch: 30 * Math.PI / 180 }, cam);
    const z = [Math.cos(c.pitch) * Math.cos(c.yaw), Math.cos(c.pitch) * Math.sin(c.yaw), Math.sin(c.pitch)];   // toward the eye
    let x = [-z[1], z[0], 0];                                                                                   // up x z: screen right
    const xl = Math.hypot(x[0], x[1]);
    x = xl > 1e-9 ? [x[0] / xl, x[1] / xl, 0] : [1, 0, 0];
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];               // z x x: screen up
    const ce = Math.cos(GLOBE_KEY_EL), se = Math.sin(GLOBE_KEY_EL), ca = Math.cos(GLOBE_KEY_AZ), sa = Math.sin(GLOBE_KEY_AZ);
    return [0, 1, 2].map((k) => ce * ca * z[k] + se * y[k] - ce * sa * x[k]);
  }
  // the graticule of a program with SPHERE_LINES: net ('cart', 'polar', else the plain one), the lattice's tiers in the
  // grid colour (its coverage is what the shader uses)
  function sphereNetUniforms(P, net, gridMajor) {
    u1i(P, 'uNet', net === 'cart' ? 1 : net === 'polar' ? 0 : 2);
    u3(P, 'uMinor', gridMajor); u3(P, 'uMed', gridMajor); u3(P, 'uMajor', gridMajor);
  }
  // the light of a program that draws on the globe (its uKeyDir; sph: drawSphere's {MVP, eye, key})
  const globeLight = (P, sph) => u3(P, 'uKeyDir', (sph && sph.key) || globeKey(null));
  function lightUniforms(P, lt, specK, specE, rimK) {
    u3(P, 'uKeyDir', KEY_DIR);
    u3(P, 'uFillDir', FILL_DIR);
    u3(P, 'uSky', lt.sky);
    u3(P, 'uGround', lt.ground);
    u1f(P, 'uSpecK', specK);
    u1f(P, 'uSpecE', specE);
    u1f(P, 'uRimK', rimK);
  }

  // Landscape colours (sRGB) with theme defaults derived from the background when the app omits them
  function landColors(st) {
    const c = st.colors || {};
    const bg = col3(st.bg, null);
    const dark = c.landBottom ? lum(col3(c.landBottom)) < 0.18 : (bg ? lum(bg) < 0.18 : false);
    const D = dark ? {
      floor: '#10181D', box: '#36474F', modLine: '#05090B', argLine: '#FFFFFF', plaster: '#C9CFD2', shadow: '#000000', shadowA: 0.55,
      hemiSky: '#9FB2C0', hemiGround: '#3A3F44', accent: '#52B7D3', minor: '#14212A', medium: '#1A2D38', major: '#21404F', landBottom: '#0A1013', cut: '#FF6B3D', probe: '#E3EAEE',
      under: '#5D6E78',
    } : {
      floor: '#FAFCFC', box: '#B3BEC4', modLine: '#18232A', argLine: '#FFFFFF', plaster: '#ECEEEC', shadow: '#2E3D47', shadowA: 0.30,
      hemiSky: '#E6EEF4', hemiGround: '#8C9296', accent: '#0A6A87', minor: '#E2EEF2', medium: '#D3E6ED', major: '#B5D4E0', landBottom: '#DCE4E7', cut: '#CC3311', probe: '#121A20',
      under: '#8A9AA4',
    };
    const o = { dark };
    for (const k of Object.keys(D)) o[k] = k === 'shadowA' ? (c.shadowA ?? D.shadowA) : col3(c[k], D[k]);
    return o;
  }
  // height pass cache: (chain, parameters, map, box, N, height mode, H, mu) -> textures
  const lands = new Map();
  let lastLand = null;
  // How the real discontinuities of the principal surface are found (LAND_EDGE_VS uCutMode), from the steps the map
  // applies (GLChain cutKinds): 0 none (no cut: the map is continuous away from its poles, no edge
  // pass), 1 by the continuation of the chain's sheets (roots, powers, log, z^n's path), 2 by bisection (cuts the
  // sheets cannot continue: an inverse trig or Joukowski step, arg in a formula, a formula's path through its branch
  // points, a d/dz after a cut, the straight-line map mode 2). A step's path counts only while it runs, 0 < t < 1.
  function cutModeOf(info, map) {
    if (!info || !Array.isArray(info.cutKinds)) return 0;
    const m = map || {}, mode = m.mode || 0, t = +m.t || 0;
    let other = false, cut = false;
    for (const c of info.cutKinds) {
      const hw = stepHow(c.k, m);
      if (!hw) continue;
      const kind = hw === 2 ? (t <= 0 ? 'none' : t >= 1 ? c.f : c.h) : c.f;
      if (kind === 'deriv') { if (cut) other = true; continue; }
      if (kind === 'other') other = true;
      if (kind !== 'none') cut = true;
    }
    if (!cut) return 0;
    return other || mode === 2 ? 2 : 1;
  }
  const edgeName = (cm) => (cm === 2 ? 'landEdge2' : 'landEdgeS');
  // landTF of chain version ch in map mode `mode` runs the edge pass of cut mode cm itself (uPass 3): then
  // no edge program is compiled or first drawn for it
  const ownEdge = (ch, mode, cm) => cm === 1 && tfKind(ch, mode) === 'S';
  function landHeights(st, N, mode, H, mu, aspect, rf) {
    const b = st.box;
    const P1 = program('landTF', st.map), P2 = program('landNrm');
    // (one cache per grid size: the stage cards' small landscapes do not evict the pane's)
    let land = lands.get(N) || null;
    if (!P1 || !P2) return land;   // compiling: keep the last heights
    // (the map P1 draws: a deformation's start while its own mode compiles, mapIn)
    const em = mapIn(P1, st.map) || {};
    const cm = cutModeOf(P1.ch.info, em);
    // the edge pass must be of the same chain version and map mode as the heights. While it compiles (a new chain), the
    // surface is drawn at once by the fallback rule (a triangle across a height step over 0.3 H left out: cuts -1), and
    // with its real cuts when the pass is ready (the block would stay empty for seconds otherwise)
    // (once it has settled; a figure, a film or an export takes it as soon as it has compiled)
    // (never first drawn while something moves: an edge pass's first draw held a frame 90 to 250 ms; at rest then)
    // (a deformation's map, modes 1 and 3, has no edge program: its surface keeps the fallback rule)
    const own = ownEdge(P1.ch, P1.mode, cm), defo = em.mode === 1 || em.mode === 3;
    const P3r = cm && !own && !defo ? program(edgeName(cm), em) : null;
    const P3 = own ? P1 : P3r && (rf && rf.full || (settled(P3r) && (P3r.used1 || !(st.motion && !st.full)))) ? P3r : null;
    if (P3r && !P3 && st.motion) rfLater();
    const cuts = cm && (!P3 || P3.ch !== P1.ch || P3.mode !== P1.mode) ? -1 : cm;
    const key = [P1.ch.key, P1.ch.hash, mapKeyOf(mapIn(P1, st.map)), b.x0, b.x1, b.y0, b.y1, N, mode, H, mu, landHComp, cuts].join('|');
    if (land && land.key === key) { lastLand = land; landRefine(st, land, P1, N, mode, H, mu, aspect, rf); return land; }
    if (!land) {
      // (the pane's grid and the stage cards' (64) are kept, one each: another pane size is freed)
      for (const [k, l] of lands) {
        if ((k === 64) !== (N === 64)) continue;
        rfFree(l);
        for (const t of [l.tex1, l.tex2, ...l.edges]) gl.deleteTexture(t);
        lands.delete(k);
        if (lastLand === l) lastLand = null;
      }
      land = { N, tex1: floatTex(), tex2: floatTex(), edges: [floatTex(), floatTex(), floatTex()] };
      lands.set(N, land);
    }
    lastLand = land;
    const bytes = N * N * 16;
    use(P1, st.map);
    u1i(P1, 'uN', N);
    u4f(P1, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    heightUniforms(P1, mode, mu, H); u1i(P1, 'uPass', 0);
    // (landTF built on the stages' sheets: its heights are the continuation at each point's own centre over
    // the stages the map applies, a..b)
    if (tfKind(P1.ch, P1.mode) === 'S') { const m0 = mapIn(P1, st.map) || {}; u1i(P1, 'uSheetA', m0.a || 0); u1i(P1, 'uSheetB', m0.b || 0); }
    runTF(P1, empty(), gl.POINTS, N * N, 0, bytes, land.tex1, N, N, gl.RGBA32F, gl.RGBA);
    // the real jumps across the grid's edges (+x, +y, the diagonal)
    if (cuts > 0) {
      const m = mapIn(P3, st.map) || {};
      use(P3, st.map);
      u1i(P3, 'uN', N);
      u4f(P3, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      heightUniforms(P3, mode, mu, H);
      // (bisection steps: the cut to 2^-14 of an edge in mode 1, the step's shrinking over 12 halvings in mode 2)
      u1i(P3, 'uSteps', 13); u1i(P3, 'uTwo', 2);
      if (P3 === P1) u1i(P3, 'uPass', 3);   // (landTF's own edge pass)
      u1i(P3, 'uSheetA', m.a || 0); u1i(P3, 'uSheetB', m.b || 0); u1i(P3, 'uSheetW', 0);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, land.tex1);
      for (let d = 0; d < 3; d++) {
        u1i(P3, 'uDir', d);
        // (runTF binds its target on the active unit: a spare one, so unit 2 keeps the heights)
        gl.activeTexture(gl.TEXTURE15);
        runTF(P3, empty(), gl.POINTS, N * N, 0, bytes, land.edges[d], N, N, gl.RGBA32F, gl.RGBA);
      }
    }
    land.cuts = cuts; land.P3 = P3;
    use(P2);
    u1i(P2, 'uN', N);
    u2f(P2, 'uAspect', aspect[0], aspect[1]);
    u1f(P2, 'uH', H);
    u1i(P2, 'uCuts', cuts);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, land.tex1);
    for (let d = 0; d < 2; d++) { gl.activeTexture(gl.TEXTURE5 + d); gl.bindTexture(gl.TEXTURE_2D, land.edges[d]); }
    gl.activeTexture(gl.TEXTURE15);
    runTF(P2, empty(), gl.POINTS, N * N, 0, bytes, land.tex2, N, N, gl.RGBA32F, gl.RGBA);
    land.key = key;
    land.rkey = null;
    landRefine(st, land, P1, N, mode, H, mu, aspect, rf);
    return land;
  }
  // The steps view's carried landscape (st.carry {map, s, T, hT, u, lim, src, key}): plane s's grid over its box src
  // (default the block's, st.box) moved by the glide's map (mapPoint of map, from plane s) into the block over st.box,
  // each vertex at the height of the stages (s, hT] at its point (hT default T), and coloured by G = the stages (s, T]
  // (LAND_CARRY_TF_VS), then the normals of the moved points (LAND_CARRY_NRM_VS). Both passes run every frame (the
  // places change with the glide, and the scale with them); no edge passes and no refinement: those are the rest
  // frame's, when the glide arrives
  let landC = null;
  // the height step over which a carried triangle is left out (LAND_CARRY_VS): 0.3 H for Re F and Im F (modes 2 to 7) when
  // the carry c's height can cut (cutModeOf over its stages (s, hT] in the chain info of the program drawing it), where Re F
  // and Im F step; none otherwise, as at rest: a height without a cut is continuous, and its steep walls are drawn
  const carryStep = (mode, H, info, c) => (mode >= 2 && cutModeOf(info, { mode: 0, a: c.s, b: c.hT == null ? c.T : c.hT }) !== 0 ? 0.3 * H : 3e38);
  const carryReady = (map) => !!(carryHProg(map) && carryNrmProg() && program('landCarry', map));
  // (polar [x, y, r0, r1]: a patch about a pole (CARRY_Z), into the textures of o, else the box's grid into o when
  // given (another sheet's copy, landCopies), else into landC); jump: the jump rule its normals' pass flags edges by
  // (LAND_CARRY_NRM_VS: the frame's, or CARRY_NO_JUMP); part: the passes run, 1 the heights', 2 the normals' (a copy's piece
  // the cull leaves out has its heights alone, 06-carry-cull.js), 3 both
  function carryHeights(st, N, mode, H, mu, aspect, polar, o, jump, part = 3) {
    const c = st.carry, b = st.box, sb = c.src || b;
    const P1 = carryHProg(c.map), P2 = carryNrmProg();
    if (!o && (!landC || landC.N !== N)) {
      if (landC) { for (const t of [landC.tex1, landC.tex2]) gl.deleteTexture(t); rfFree(landC); freeScratch(landC); }
      landC = { N, tex1: floatTex(), tex2: floatTex() };
    }
    const out = o || landC;
    if (o && out.N !== N) { if (out.tex1) { for (const t of [out.tex1, out.tex2]) gl.deleteTexture(t); rfFree(out); freeScratch(out); } Object.assign(out, { N, tex1: floatTex(), tex2: floatTex() }); }
    if (part & 1) {
      use(P1, c.map);
      u1i(P1, 'uN', N);
      u4f(P1, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
      polarUniforms(P1, polar, true); wallUniforms(P1, polar, N); u4f(P1, 'uDup', ...((polar && polar.dup) || [0, 0, 0, 0])); u1i(P1, 'uGap', gapOf(polar, N));
      heightUniforms(P1, mode, mu, H);
      u1i(P1, 'uGs', c.s); u1i(P1, 'uGt', c.hT == null ? c.T : c.hT);
      carryGridPass(P1, out.tex1, N);
    }
    if (!(part & 2)) return out;
    use(P2);
    u1i(P2, 'uN', N);
    u4f(P2, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    u2f(P2, 'uAspect', aspect[0], aspect[1]);
    u1f(P2, 'uStep', carryStep(mode, H, P1.ch.info, c)); u1f(P2, 'uLim', c.lim); u1f(P2, 'uPatch', polar ? 1 : 0); u1i(P2, 'uGap', gapOf(polar, N));
    u1f(P2, 'uJump', jump.J); u1f(P2, 'uJumpW', jump.w);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, out.tex1);
    gl.activeTexture(gl.TEXTURE15);
    carryGridPass(P2, out.tex2, N);
    return out;
  }
  // the carried All sheets' places, bound to unit 11 (uCP) for the sheets' draw and run every frame, as the places
  // change with the glide; the box's in landCP[0], a patch's in slot i + 1. sh ({sp: the sheets' plan, tileC: their
  // heights' tiles a row}): each sheet's cells' corners at their image under the glide's map on that sheet, in the
  // tiles of its heights (LAND_CARRY_PLACE_S_TF_VS), so each sheet stands over its own image; 2. Without sh, or until
  // that program has compiled: the grid of N points a side over the box src, or a pole's patch (polar, CARRY_Z), at its
  // image on the principal sheet, where every sheet stands (LAND_CARRY_PLACE_TF_VS); 1. 0 when neither program is ready
  // (CP_NONE, CP_PRINCIPAL, CP_SHEETS)
  const landCP = [], CP_NONE = 0, CP_PRINCIPAL = 1, CP_SHEETS = 2;
  // linear heights on a carried glide: the share of the compressed height in them (HEIGHT's uHComp, st.heightComp), set
  // by drawLandscape for the frame's height passes and their caches
  let landHComp = 0;
  // the height uniforms every height pass and relief program reads (HEIGHT): the mode, mu, the compressed share and,
  // when given, the height H
  const heightUniforms = (P, mode, mu, H) => {
    u1i(P, 'uHMode', mode); u1f(P, 'uMu', mu); u1f(P, 'uHComp', landHComp);
    if (H != null) u1f(P, 'uH', H);
  };
  // a grid's patch uniforms (CARRY_ZIN): uPolar, and the seam along the glide map's cut (polar.seam, svPatchSeam) with
  // seam; the box's grid (polar null) and the sheets' patches (their cuts are the sheets') take none
  function polarUniforms(P, polar, seam) {
    u4f(P, 'uPolar', ...(polar || [0, 0, 0, 0]));
    const s = seam && polar && polar.seam;
    u1i(P, 'uSeamOn', s ? 1 : 0);
    if (s) { u1fv(P, 'uSeam', s); u1f(P, 'uSeamEnd', s.end); }
    colUniforms(P, polar);   // (polar.cols [first, last]: the patch's columns drawn)
  }
  // the carried surface's tie share (LAND_FS's carry, uKeyTie): folded points with one sheet key are ordered by its tie order
  // by this share of the distance from the eye, enough that z^-2's glide at u = 0.25 shows no specks at three yaws
  // (steps_land_specks); 3 % of the key's own share (uKeyEps, 0.1)
  const LAND_KEY_TIE = 3e-3;
  // the box's draw (LAND_CARRY_VS): the discs of the seamed patches of polar (at most CARRY_DISCS), each CARRY_DISC_IN of its
  // radius, inside which the box's triangles are left to the patch; the patch reaches past them, so no crack opens
  const CARRY_DISC_IN = 0.98;
  function discUniforms(P, polar) {
    const D = (polar || []).filter((p) => p.seam).slice(0, CARRY_DISCS);
    u1i(P, 'uDiscN', D.length);
    const l = L_(P, 'uDisc');
    if (l && D.length) gl.uniform3fv(l, D.flatMap((p) => [p[0], p[1], CARRY_DISC_IN * p[3]]));
  }
  function carryPlaces(st, N, polar, slot = 0, sh = null) {
    const c = st.carry, sb = c.src || st.box, PS = sh ? program('landCarryPlaceS', c.map) : null;
    if (!landCP[slot]) landCP[slot] = floatTex();
    if (PS && hasSheets(PS.ch.info)) {
      const sp = sh.sp, M = N - 1, texW = sh.tileC * 2 * M, texH = Math.ceil(sp.K / sh.tileC) * 2 * M;
      use(PS, c.map);
      u1i(PS, 'uN', N);
      u4f(PS, 'uBox', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
      polarUniforms(PS, polar, false);
      u1i(PS, 'uSheetA', sp.a); u1i(PS, 'uSheetB', sp.b); u1i(PS, 'uSheetK', sp.K); u1i(PS, 'uSheetW', sp.W); u1i(PS, 'uTileC', sh.tileC); u1i(PS, 'uTexW', texW); u1iv(PS, 'uSheetMap', sp.map);
      gl.activeTexture(gl.TEXTURE15);
      runTF(PS, empty(), gl.POINTS, texW * texH, 0, texW * texH * 16, landCP[slot], texW, texH, gl.RGBA32F, gl.RGBA);
      // TEST-HOOK (dropped from the published page by build.py)
      // (sheets tests) api._lw.cpDump: the places read back, the box's (slot 0) and each patch's, api._cpDump[slot]
      // {d: (x, y, 0, finite) per texel, texW, N, K, tileC, J, w: the jump rule and its floor, carryJump}
      // (test/sv_land_sin_sheets_cmd.js)
      if (api._lw && api._lw.cpDump) {
        const d = new Float32Array(texW * texH * 4);
        gl.bindBuffer(gl.COPY_READ_BUFFER, scratch); gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, d); gl.bindBuffer(gl.COPY_READ_BUFFER, null);
        (api._cpDump || (api._cpDump = {}))[slot] = { d, texW, N, K: sp.K, tileC: sh.tileC, J: CARRY_JUMP_J, w: carryJump.w };
      }
      // TEST-HOOK
      gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, landCP[slot]);
      return CP_SHEETS;
    }
    const P = program('landCarryPlace', c.map);
    if (!P) return CP_NONE;
    use(P, c.map);
    u1i(P, 'uN', N);
    u4f(P, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
    polarUniforms(P, polar, false);
    runTF(P, empty(), gl.POINTS, N * N, 0, N * N * 16, landCP[slot], N, N, gl.RGBA32F, gl.RGBA);
    gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, landCP[slot]);
    return CP_PRINCIPAL;
  }
  // the carry's pole patches (st.carry.polar [[x, y, r0, r1]], at most CARRY_POLES; CARRY_Z; hole: a branch point's, drawn
  // only where the others leave a hole) and its far patches (st.carry.far, the slot after them): their textures, kept
  // between frames
  const CARRY_POLE_N = 96, CARRY_FAR_N = [128, 96], landPP = [];
  // (the carried grids' jump rule for this frame, LAND_CARRY_NRM_VS: J, CARRY_JUMP_J or 0 for none, and w, CARRY_JUMP_PX at the
  // fitted scale in plane units; set by drawLandscape before its height passes)
  let carryJump = { J: CARRY_JUMP_J, w: Infinity };
  const CARRY_NO_JUMP = { J: 0, w: Infinity };
  // the carried heights of the other sheets' copies (st.carry.copies), one set of textures each (copyHeights: box, pp)
  const landCopies = [];
  // (the steps view's Inside regions) st.mask {cv, key, box, cut}: a canvas over box (plane coordinates), opaque on the
  // carried region set, uploaded once per key to unit 15 (uMask), rebound at each program's setup (unit 15 is the
  // passes' scratch unit); outside it the surface is plain (LAND_FS), or with cut not drawn; null: the colour everywhere
  let maskTex = null, maskKey = null;
  function maskUniforms(P, m) {
    u1f(P, 'uMaskOn', m ? 1 : 0);
    u1f(P, 'uMaskCut', m && m.cut ? 1 : 0);
    if (!m || !P.loc.uMask) return;
    gl.activeTexture(gl.TEXTURE15);
    if (!maskTex) maskTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    if (maskKey !== m.key) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      maskKey = m.key;
    }
    u4f(P, 'uMaskBox', m.box.x0, m.box.y0, m.box.x1 - m.box.x0, m.box.y1 - m.box.y0);
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (walls tests; test/landscape_walls_cmd.js) a float RGBA texture of w x h texels, read back
  function lwRead(tex, w, h) {
    if (!tex || !(w > 0) || !(h > 0)) return null;
    const fb = gl.createFramebuffer(), out = new Float32Array(4 * w * h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const done = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    if (done) gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, out);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fb);
    return done ? out : null;
  }
  // GLR.landMesh(n): the n x n grid's last heights: {key (landHeights' key), h (per vertex x, y, height, finite), e (the
  // edge passes' jump data for +x, +y and the diagonal, null without cuts)}, or null before the surface has been drawn
  function lwMesh(n) {
    const land = lands.get(n);
    if (!ok || !land || !land.key) return null;
    return { key: land.key, h: lwRead(land.tex1, n, n), e: land.cuts > 0 ? land.edges.map((t) => lwRead(t, n, n)) : null, cuts: land.cuts };
  }
  // GLR.landHeld(): the bytes of the landscape textures held now, by kind (the scratch textures of a pass, freed at rest,
  // are counted apart by number)
  function lwHeld() {
    const by = { heights: 0, edges: 0, levels: 0, list: 0, refined: 0, sheets: 0 }, scratch = { n: 0 };
    const own = (o, sheet) => {
      if (!o) return;
      const N = o.N || 0;
      if (o.tex1) by[sheet ? 'sheets' : 'heights'] += N * N * 16 * (o.tex2 ? 2 : 1);
      if (o.edges) for (const t of o.edges) if (t) by.edges += N * N * 16;
      if (o.lvTex && o.lvDim) by.levels += ((o.lvDim + 3) >> 2) * o.lvDim * 16;
      if (o.lstTex && o.lstRows) by.list += 1024 * o.lstRows * 4;
      if (o.rfTex && o.rfRows) by.refined += RF_W * o.rfRows * 16;
      for (const k of ['latTex', 'ptsTex', 'evTex', 'lvTmp']) if (o[k]) scratch.n++;
      if (o.nb) own(o.nb, sheet);
    };
    for (const [n, l] of lands) if (n !== 64) own(l, false);   // (the stage cards' small grid is not the pane's)
    own(landS, true);
    const total = Object.values(by).reduce((a, b) => a + b, 0);
    return { total, by, scratch: scratch.n };
  }
  // GLR.landRefine(read, n): {land} of the n grid's refinement, null before one is built; read: with the vertex
  // records, the levels (a quarter of a float per cell, in lv) and the heights (h) read back
  function lwRefine(read, n) {
    const land = lands.get(n);
    if (!ok || !land || !land.rf || !land.lvRaw) return { land: null };
    const r = land.rf, L = { N: n, entries: r.entries, groups: r.groups, rows: r.rows, capped: r.capped, partial: !!r.partial, key: land.key };
    if (read) {
      // (a code of 64 or more marks a cell that holds a jump: the refinement leaves it at level 0, as rfPlan does)
      L.lv = land.lvRaw.map((v) => ((v | 0) >= 64 ? 0 : v)); L.h = lwRead(land.tex1, n, n);
      L.rf = r.rows > 0 ? lwRead(land.rfTex, RF_W, r.rows) : new Float32Array(0);
    }
    return { land: L };
  }
  // TEST-HOOK
  // ---- All sheets ----
  const SHEET_MAX = 24;
  // The sheet combinations of the current chain for map (mode 0: the steps in (a, b] from the w_a-plane) and window W
  // (sheets on each side of the principal one for log and irrational powers): {K (surfaces drawn, at most 24), total,
  // a, b, W, infinite (a log or irrational power among the steps), steps}; null when the map has no multivalued step
  // in (a, b], cannot be drawn as sheets (a homotopy, or a d/dz in (a, b] with a > 0) or the chain has no
  // chainSheetRange (GLChain). Combos 0..K-1 go to chainSheetRange as they are (it decodes them, steps in chain order).
  // The drawn surfaces as combos: uniq (the combos that are distinct sheets of the map's values, in order, from the app)
  // when it lists some of the K combos, else all K. {K: surfaces drawn, map: Int32Array(SHEET_MAX) surface -> combo}
  function surfaceMap(uniq, K) {
    const map = new Int32Array(SHEET_MAX);
    const list = Array.isArray(uniq) && uniq.length && uniq.length <= K && uniq.every((c) => Number.isInteger(c) && c >= 0 && c < K) ? uniq : null;
    for (let i = 0; i < SHEET_MAX; i++) map[i] = list ? (list[i] ?? 0) : i;
    return { K: list ? list.length : K, map };
  }
  function sheetPlan(map, W, end, uniq) {
    const info = cur.info;
    if (!info || !hasSheets(info) || !info.sheets || !Array.isArray(info.sheets.steps)) return null;
    const m = map || {};
    // a deformation (modes 1 and 3): H_t on the sheets that become F's (chainSheetHom; notes/v16-user5/SHEETS-DESIGN.md),
    // the pieces of the steps the map applies; a = the source stage, b = the last stage applied. end > 0 (F's last step): F's pieces and digits throughout (b = end, chainSheetHom's end): surface c is F's surface c
    // at every t, a step not begun keeps its digits, and the count is F's
    if (m.mode === 1 || m.mode === 3) {
      end = Math.max(0, Math.floor(+end || 0));
      let ps = null;
      try { ps = typeof info.sheets.mapPieces === 'function' ? info.sheets.mapPieces(m, end) : null; } catch (e) { ps = null; }
      if (!ps || !ps.length) return null;
      W = clamp(Math.round(W) || 2, 1, 4);
      let total = 1;
      for (const s of ps) total *= s.n > 0 ? s.n : 2 * W + 1;
      const K = Math.min(SHEET_MAX, total), sm = surfaceMap(uniq, K);
      if (sm.K < 2) return null;
      return { K: sm.K, map: sm.map, total, a: m.base || 0, b: end > 0 ? end : Math.max(m.mode === 1 ? m.hi || 0 : m.b || 0, m.post || 0), W, infinite: ps.some((s) => !(s.n > 0)), steps: ps, hom: true };
    }
    if ((m.mode || 0) !== 0) return null;
    // a > 0: the steps in (a, b] from points of the w_a-plane (chainSheetRange); never across a d/dz (its input is a
    // function of z, not a point: chainSheetRange gives NaN there)
    const a = Math.max(0, m.a || 0), b = m.b || 0;
    if (a > 0 && (info.derivs || []).some((d) => d > a && d <= b)) return null;
    const all = info.sheets.steps.filter((s) => s && s.k >= 1);
    const steps = all.filter((s) => s.k > a && s.k <= b).sort((p, q) => p.k - q.k);
    if (!steps.length) return null;
    W = clamp(Math.round(W) || 2, 1, 4);
    // GLChain's counts for the stages in (a, b] (combos capped at 24, total not), else the product over the pieces
    let K = 1;
    for (const s of steps) K *= s.n > 0 ? s.n : 2 * W + 1;
    let total = K;
    try {
      if (typeof info.sheets.total === 'function') { const t = Math.floor(+info.sheets.total(W, b, a)); if (t > 0) total = t; }
      if (typeof info.sheets.combos === 'function') { const c = Math.floor(+info.sheets.combos(W, b, a)); if (c > 0) K = c; }
    } catch (e) { /* keep the product */ }
    const sm = surfaceMap(uniq, Math.min(SHEET_MAX, K));
    K = sm.K;
    if (K < 2) return null;
    return { K, map: sm.map, total: Math.max(total, K), a, b, W, infinite: steps.some((s) => !(s.n > 0)), steps };
  }
  // per-cell sheet heights (LAND_SHEET_TF_VS): cache keyed like landHeights, plus the stage, window and combos
  let landS = null;
  // the sheets' heights over the grid of M x M cells (box b, or a pole's patch about polar, CARRY_Z), each cell's four
  // corners a texel, a tile of the texture a sheet's
  function sheetCellsTF(st, sp, P1, b, polar, M, tileC, tileR, mode, H, mu, aspect, tex) {
    const texW = tileC * 2 * M, texH = tileR * 2 * M;
    use(P1, sp.hom ? st.map : null);
    u1i(P1, 'uN', M + 1);
    u4f(P1, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    polarUniforms(P1, polar, false);
    u2f(P1, 'uAspect', aspect[0], aspect[1]);
    u1i(P1, 'uSheetA', sp.a); u1i(P1, 'uSheetB', sp.b); u1i(P1, 'uSheetK', sp.K); u1i(P1, 'uSheetW', sp.W); u1i(P1, 'uTileC', tileC); u1i(P1, 'uTexW', texW); u1iv(P1, 'uSheetMap', sp.map);
    heightUniforms(P1, mode, mu, H);
    // linear heights run on past the block (LAND_SHEET_VS clips the surface there exactly)
    u1f(P1, 'uHClip', mode === 4 || mode === 5 ? 1e4 : 0);
    u1i(P1, 'uPass', 0);
    gl.activeTexture(gl.TEXTURE15);
    runTF(P1, empty(), gl.POINTS, texW * texH, 0, texW * texH * 16, tex, texW, texH, gl.RGBA32F, gl.RGBA);
  }
  // a carried pole's patch's sheets' heights (about polar, N points a side at most), in slot i of landSP; kept while its
  // chain, sheets and polar stand. null until the heights' program has compiled
  const landSP = [];
  function sheetPatchHeights(st, sp, polar, N, slot, mode, H, mu, aspect) {
    const P1 = program('landSheetTF', sp.hom ? st.map : null);
    if (!P1 || !hasSheets(P1.ch.info)) return null;
    const K = sp.K, tileC = Math.ceil(Math.sqrt(K)), tileR = Math.ceil(K / tileC);
    const M = Math.max(8, Math.min(N - 1, Math.floor(maxTex / (2 * tileC)), Math.floor(maxTex / (2 * tileR))));
    const b = st.carry.src || st.box;
    const key = [P1.ch.key, P1.ch.hash, sp.a, sp.b, sp.W, K, sp.map.join(','), polar.join(','), M, mode, H, mu, landHComp, sp.hom ? mapKeyOf(mapIn(P1, st.map)) : '0'].join('|');
    const o = landSP[slot] || (landSP[slot] = { tex1: floatTex() });
    if (o.key !== key) {
      sheetCellsTF(st, sp, P1, b, polar, M, tileC, tileR, mode, H, mu, aspect, o.tex1);
      o.key = key;
    }
    return { polar, N: M + 1, tex1: o.tex1, tileC, slot: slot + 1 };
  }
  function sheetHeights(st, sp, N, mode, H, mu, aspect, rf) {
    const P1 = program('landSheetTF', sp.hom ? st.map : null);
    if (!P1 || !hasSheets(P1.ch.info)) return landS && landS.want === N && landS.K === sp.K ? landS : null;
    // cells per side: about the plain landscape's cell count in all, at least 96 per side
    const K = sp.K, tileC = Math.ceil(Math.sqrt(K)), tileR = Math.ceil(K / tileC);
    let M = Math.max(Math.min(N - 1, 96), Math.floor(Math.sqrt(2 * (N - 1) * (N - 1) / K)));
    M = Math.max(8, Math.min(M, N - 1, Math.floor(maxTex / (2 * tileC)), Math.floor(maxTex / (2 * tileR))));
    const b = st.box;
    // (the map's key too: a deformation's surfaces change with t)
    const key = [P1.ch.key, P1.ch.hash, sp.a, sp.b, sp.W, K, sp.map.join(','), b.x0, b.x1, b.y0, b.y1, M, mode, H, mu, landHComp, sp.hom ? mapKeyOf(mapIn(P1, st.map)) : '0'].join('|');
    if (landS && landS.key === key) { sheetRefine(st, sp, landS, P1, mode, H, mu, aspect, rf); return landS; }
    if (!landS) landS = { tex1: floatTex() };
    sheetCellsTF(st, sp, P1, b, null, M, tileC, tileR, mode, H, mu, aspect, landS.tex1);
    Object.assign(landS, { key, N: M + 1, want: N, K, tileC, a: sp.a, b: sp.b, W: sp.W, sheet: true, rkey: null });
    sheetRefine(st, sp, landS, P1, mode, H, mu, aspect, rf);
    return landS;
  }
  // All sheets' refinement passes (landSheetRF, the chain program of heights ch): started once the surface has been
  // drawn, and taken into use RF_LATE ms after its link has landed. A chain program's first draw completes its Metal
  // side in the GPU process, and drawn at once after its link it held every frame of the page for 0.4 to 1 s; drawn
  // later, that work has mostly been done in the background (0.6 s later, the stalls fall to a quarter).
  // A figure, a film or an export waits for it (the link read at once)
  const RF_LATE = 900;
  let rfLateT = 0;
  // a chain program that has not run yet counts as ready RF_LATE ms after its link landed (false meanwhile; the page
  // redraws when the time is up)
  function settled(P) {
    if (!P || P.used1) return !!P;
    const now = performance.now();
    if (!P.settleT) P.settleT = now;
    if (now - P.settleT >= RF_LATE) return true;
    if (!rfLateT && typeof setTimeout === 'function') rfLateT = setTimeout(() => { rfLateT = 0; if (api.onReady) api.onReady({ main: true }); }, RF_LATE - (now - P.settleT) + 8);
    frameRefining = true;
    return false;
  }
  // (P0 is the heights' program; the passes' program is of its chain version and map mode)
  function sheetRF(rf, P0) {
    const ch = P0.ch, mm = { mode: P0.mode };
    if (!rf.full && !(rf.Ls && rf.Ls.drawnOnce)) { rfPoll(); return null; }
    let P = getProg('landSheetRF', ch, ch === cur, mm);
    if (!P && rf.full) {
      const e = progs.get(progId('landSheetRF', ch, mm));
      if (e && e.state === 'pending') { finishLink(e); P = e.state === 'ready' ? e : null; }
    }
    if (!P) {   // (compiling: the poll redraws when it lands)
      const e = progs.get(progId('landSheetRF', ch, mm));
      if (e && e.state === 'pending') frameRefining = true;
      return null;
    }
    return rf.full || settled(P) ? P : null;
  }
  // All sheets' refinement: one pair of levels per cell for every sheet; a refined sub-cell is a block of 4 x 2 texels
  // per sheet (its corners: heights and normals, then values and positions), 512 blocks per two rows
  function sheetRefine(st, sp, o, P0, mode, H, mu, aspect, rf) {
    const M = o.N - 1, Mq = (M + 3) >> 2, K = o.K, b = st.box;
    if (!rf) { o.rf = null; return; }
    // (the refinement's passes: their own program, once it has settled; until then the mesh built for
    // these heights stays, else the surface is unrefined)
    const P1 = sheetRF(rf, P0);
    if (!P1) { if (o.rfFor !== o.key) o.rf = null; return; }
    const rkey = o.key + '|' + rf.pxW.toPrecision(3) + '|' + rf.minPx;
    const move = rf.motion && !rf.full;
    // (moving: the levels from the midpoints and the centre, capped to the budget; at rest the lattice's, in full: a
    // mesh built while moving is rebuilt when it stops, rfLater)
    const lat = !move, lk = rkey + (lat ? '|L' : '|c');
    // (moving with a mesh over 256 cells: the sheets' base pass alone takes the frame's GPU time at Max, and a read
    // of the levels then waits for it; the base mesh while moving, refined when it stops)
    if (move && !rf.full && (o.want || 0) - 1 > 256) { if (o.rfFor !== o.key) o.rf = null; rfLater(); return; }
    if (o.rkey === rkey && o.rf && (move || !o.rf.partial)) return;
    if (move && o.rf && !o.rf.partial && o.rfFor === o.key) return;
    use(P1, sp.hom ? st.map : null);
    u1i(P1, 'uN', M + 1); u1i(P1, 'uM', M);
    u4f(P1, 'uBox', b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
    u2f(P1, 'uAspect', aspect[0], aspect[1]);
    u1i(P1, 'uSheetA', sp.a); u1i(P1, 'uSheetB', sp.b); u1i(P1, 'uSheetK', K); u1i(P1, 'uSheetW', sp.W); u1i(P1, 'uTileC', o.tileC); u1iv(P1, 'uSheetMap', sp.map);
    heightUniforms(P1, mode, mu, H);
    u1f(P1, 'uHClip', mode === 4 || mode === 5 ? 1e4 : 0);
    u1f(P1, 'uPxW', rf.pxW); u1f(P1, 'uCellW', 2 * Math.max(aspect[0], aspect[1]) / M); u1f(P1, 'uMinPx', rf.minPx);
    u1i(P1, 'uLat', move ? 0 : 1);
    // (the textures are made before the heights are bound: floatTex binds its new texture on the active unit, and the
    // first level pass then read an empty uT1, every cell 'not finite', level 4 everywhere, and kept it)
    if (!o.lvTex) { gl.activeTexture(gl.TEXTURE15); o.lvTex = floatTex(); o.lstTex = floatTex(); o.rfTex = floatTex(); }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, o.tex1);
    if (o.lvKey !== lk) {
      // (as landRefine: while something moves the fenced levels of an earlier key stand in, never a synchronous read)
      const got = lvReady(o, move ? null : lk);
      // (a read of another grid's levels is dropped: All sheets' M follows the sheets' count, which changes between the
      // steps of a deformation, and the levels of another M uploaded at the new size would fail every frame)
      if (got && got.length === Mq * M * 4) { o.lvRaw = got; o.lvKey = o.rbGot; o.lvM = M; }
      if (o.lvKey !== lk && move && o.rbFence && o.lvRaw && o.lvM === M) { /* one read in flight: the earlier levels */ }
      else if (o.lvKey !== lk) {
        // (pending, or a read of other levels in flight, read first (rbOf): the mesh built for these heights stays, else
        // unrefined meanwhile)
        if (o.rbFence && !rf.full) { if (o.rfFor !== o.key) o.rf = null; return; }
        u1i(P1, 'uPass', 1);
        gl.activeTexture(gl.TEXTURE15);
        if (!o.lvTmp) o.lvTmp = floatTex();
        runTF(P1, empty(), gl.POINTS, Mq * M, 0, Mq * M * 16, o.lvTmp, Mq, M, gl.RGBA32F, gl.RGBA);
        const lv = lvFetch(o, lk, Mq * M * 4, rf.full, [P1]);
        if (lv) { o.lvRaw = lv; o.lvKey = lk; o.lvM = M; }
        else if (!(move && o.lvRaw && o.lvM === M)) { if (o.rfFor !== o.key) o.rf = null; return; }
      }
    }
    const nb = (lx, ly) => K << (lx + ly);
    // (blocks of 8 texels, groups on whole pairs of rows: 512 blocks per pair, 24 evaluations each)
    const cost = (lx, ly) => 24 * nb(lx, ly), rowsOf = (lx, ly, n) => 2 * Math.ceil(n * nb(lx, ly) / 512);
    // the sub-cells' passes of t's groups from group t.gi, row t.row on, up to budget evaluations (a group's rows in
    // chunks of whole pairs); -> true when every group is built
    const passes = (t, budget) => {
      const r = t.r;
      u1i(P1, 'uPass', 2);
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, t.lvTex);
      gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, t.lstTex);
      let spent = 0;
      while (t.gi < r.groups.length) {
        const g = r.groups[t.gi], blocks = g.n * nb(g.L[0], g.L[1]), gr = 2 * Math.ceil(blocks / 512);
        const can = Math.max(2, 2 * Math.floor((budget - spent) / (2 * 256 * 24)));
        if (spent > 0 && spent + can * 256 * 24 > budget) break;
        const r1 = Math.min(gr, t.row + can);
        u2i(P1, 'uL', g.L[0], g.L[1]); u1i(P1, 'uGE', g.E); u1i(P1, 'uTot', blocks); u1i(P1, 'uRow0', t.row);
        runTFRows(P1, RF_W * (r1 - t.row), t.rfTex, RF_W, g.y0 + t.row);
        spent += (r1 - t.row) * 256 * 24;
        g.B = g.y0 / 2 * 512;   // (its first block)
        if (r1 >= gr) { t.gi++; t.row = 0; } else { t.row = r1; break; }
      }
      return t.gi >= r.groups.length;
    };
    if (move || rf.full) {
      // moving (the moving budget) or a figure, a film, an export (in full): one frame
      if (o.nb) { rfFree(o.nb); o.nb = null; }
      // (moving, with the levels it was built from: the list stands, its sub-cells are evaluated again, as landRefine)
      const cap = move ? rfMove(o.want) : RF_REST_S;
      const keep = move && o.rf && o.rfRaw === o.lvRaw && o.rfCap === cap;
      const t = { r: keep ? o.rf : rfBuild(o, o.lvRaw, M, cost, rowsOf, cap, !move), gi: 0, row: 0, lvTex: o.lvTex, lstTex: o.lstTex, rfTex: o.rfTex };
      o.rfRaw = o.lvRaw; o.rfCap = cap;
      passes(t, Infinity);
      const r = t.r;
      r.partial = move && (r.capped || !lat);
      o.rf = r; o.rkey = rkey; o.rfFor = o.key;
      if (r.partial) rfLater();
      return;
    }
    // At rest: built over several frames, at most RF_FRAME evaluations each, into textures of its own, and swapped in
    // when complete; meanwhile the mesh drawn is kept when it is of these heights (built while moving), else the
    // surface is drawn unrefined. The budget at rest is the user's case in full
    if (!o.nb || o.nb.rkey !== rkey) {
      if (o.nb) rfFree(o.nb);
      o.nb = { rkey, gi: 0, row: 0, raw: o.lvRaw };
      o.nb.r = rfBuild(o.nb, o.lvRaw, M, cost, rowsOf, RF_REST_S, true);
    }
    if (o.rfFor !== o.key) o.rf = null;
    if (!passes(o.nb, RF_FRAME)) { rfPoll(); return; }
    for (const k of ['lvTex', 'lstTex', 'rfTex']) { if (o[k]) gl.deleteTexture(o[k]); o[k] = o.nb[k]; }
    o.rfRows = o.nb.rfRows; o.lvDim = o.nb.lvDim; o.lstRows = o.nb.lstRows;
    o.rf = o.nb.r; o.rf.partial = false; o.rkey = rkey; o.rfFor = o.key;
    o.rfRaw = o.nb.raw; o.rfCap = RF_REST_S;
    o.nb = null;
    freeScratch(o);
  }
  const MATERIALS = { phase: 0, tiles: 1, plaster: 2 };
  // Geometry of the landscape block for a domain box and height scale (world units: the longer side spans [-1, 1]).
  // center / radius: the bounding sphere of the block with its floor plate, for camera fitting.
  function landGeom(box, scale) {
    const BW = box.x1 - box.x0, BH = box.y1 - box.y0, Mx = Math.max(BW, BH) || 1;
    const aspect = [BW / Mx, BH / Mx];
    const H = 0.55 * clamp(scale ?? 1, 0.05, 8);
    const floorZ = -H - 0.08;
    const ext = [aspect[0] + 0.16, aspect[1] + 0.16];
    return { aspect, H, floorZ, ext, Mx, center: [0, 0, 0.5 * (H + floorZ)], radius: Math.hypot(ext[0], ext[1], 0.5 * (H - floorZ)) };
  }
  // Camera distance at which a sphere of radius r fits a pw x ph frame (vertical fov) with a margin factor.
  function fitDist(r, fov, pw, ph, margin) {
    const asp = pw > 0 && ph > 0 ? Math.min(1, pw / ph) : 1;
    const half = Math.atan(Math.tan(0.5 * (fov || 28 * Math.PI / 180)) * Math.max(0.05, asp));
    return r / Math.sin(half) * (margin || 1.05);
  }
  // st: {map, box:{x0,x1,y0,y1}, cam, heightMode, scale, mu, material, unitLevel, sectors, cells, dpr, colors:{...},
  //      outlines:[{res, color, map, cacheKey}] (map: into the plane of the box), probe:{x, y},
  //      sheets:{W} (All sheets: every surface of the map's multivalued steps, see sheetPlan; info.sheets says what
  //      was drawn: {K, total, W, N, infinite}, null for the principal branch)}
  // map may be a homotopy (mode 1 / 2 at t): its heights are cached per t like any other map
  // the pane's last Landscape (t: when one was last asked for; key: the chain whose own surface it drew), for the cards
  // (the pane's last draw and chain; per card chain, the start of its wait and whether it has drawn)
  const landPane = { t: -1e9, key: null, wait: new Map(), drawn: new Set(), first: -1e9 };
  let landPollT = 0;
  function landPoll() {
    if (landPollT || typeof setTimeout !== 'function') return;
    landPollT = setTimeout(() => { landPollT = 0; if (api.onReady) api.onReady({ main: true }); }, 120);
  }
  // ---- the Landscape relief's layers (opacity below 1) ----
  // At opacity a < 1 each surface of the relief lets the ones behind it show through, as the plane's layers do
  // (carryLayers): draw(lay) draws the relief once per pass. The passes into a target of the canvas's size (the frame's
  // viewport and scissor): the front surface's depth; the layers behind it, peeled in turn, each keeping the fragments
  // behind the one before it (LAND_PEEL); the farthest surface behind them (its depth cleared to 0 and compared GREATER).
  // LAND_LAYERS_FS lays the layers behind the front one into the frame, each at a over the ones behind it, the farthest
  // opaque, and writes the nearest one's depth. Then the front surface is drawn into the frame itself, multisampled as
  // at opacity 1, at a where a layer lies behind it and opaque where it covers the point alone (LAND_PEEL_DECL's
  // frontA); compared LESS, only its fragments in front of the layers behind it are drawn. A pixel with more surfaces
  // than the passes shows the front ones and the farthest.
  // Depth (with the stencil the carried patches use): the front surface's in texture 0, the second layer's in 1, kept for
  // the composite, the others alternating in 2 and 0 (free once the second layer is peeled). The colour layers are carryLayers' (peelTarget; the two never draw in one frame), on unit LAND_PEEL_UNIT + 1
  // while the layers are composited and the front surface drawn
  const LAND_ALPHA_MIN = 0.01;
  const LAND_PEEL_UNIT = SAMPLER_UNITS.uPeelD;   // (uBehind: the next unit; LAND_PEEL_FRONT: 03-glsl-3d.js)
  let landPeel = null, landPeelBad = false;
  let landLayerFrames = 0;   // the frames landLayers composited (the tests read it: landLayerFrames)
  function landPeelFree() {
    if (!landPeel) return;
    gl.deleteFramebuffer(landPeel.fbo); landPeel.dep.forEach((t) => gl.deleteTexture(t));
    landPeel = null;
  }
  // -> {W, H, fbo, dep (3 DEPTH32F_STENCIL8)}, or null when the target is not complete
  function landPeelTarget(col) {
    const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    if (landPeel && landPeel.W === W && landPeel.H === H) return landPeel;
    landPeelFree();
    gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT);
    const dep = [0, 1, 2].map(() => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH32F_STENCIL8, W, H);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    gl.bindTexture(gl.TEXTURE_2D, null);
    const fbo = gl.createFramebuffer();
    landPeel = { W, H, fbo, dep };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, col, 0, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, dep[0], 0);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (good) return landPeel;
    landPeelBad = true; landPeelFree();
    return null;
  }
  // n layers (2 to LAND_PEEL_FRONT + 1, the front surface the first) at opacity alpha; slope: LAND_PEEL's margin
  // factor. -> whether the relief was drawn (false: nothing was drawn, the caller draws the relief opaque: no target, or
  // the compositing program has not compiled yet)
  function landLayers(n, alpha, slope, draw) {
    if (!ok || landPeelBad) return false;
    const Q = program('landLayers'), C = Q ? peelTarget(n) : null, T = C ? landPeelTarget(C.col) : null;
    if (!T) return false;
    gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT + 1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo);
    try {
      for (let j = 0; j < n; j++) {
        // (the depth this pass writes and the one it reads: dw(j), dr(j) = dw(j - 1))
        const far = j === n - 1, dw = (k) => (k < 2 ? k : k & 1 ? 0 : 2), dr = j === 0 ? -1 : dw(j - 1);
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, C.col, 0, j);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, T.dep[dw(j)], 0);
        gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT); gl.bindTexture(gl.TEXTURE_2D, dr < 0 ? null : T.dep[dr]);
        gl.clearColor(0, 0, 0, 0); gl.clearDepth(far ? 0 : 1); gl.clearStencil(0); gl.depthMask(true); gl.stencilMask(0xff);
        colorMask(true, true, true, true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        gl.depthFunc(far ? gl.GREATER : gl.LEQUAL);
        // (the front surface's pass writes its depth alone)
        colorMask(j > 0, j > 0, j > 0, j > 0);
        draw({ on: j > 0 ? 1 : 0, s: slope, far, front: 0, a: 1, mark: true, cm: [j > 0, j > 0, j > 0, j > 0], df: far ? gl.GREATER : gl.LEQUAL });
      }
    } finally {
      gl.clearDepth(1); gl.depthFunc(gl.LEQUAL);
      gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      colorMask(maskRGB, maskRGB, maskRGB, maskA);
    }
    landLayerFrames++;
    // the layers behind the front surface
    use(Q);
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS); gl.depthMask(false);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT + 1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, C.col);
    u1i(Q, 'uL', LAND_PEEL_UNIT + 1); u1i(Q, 'uN', n); u1f(Q, 'uA', alpha);
    gl.bindVertexArray(empty());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
    // the front surface over them (the colour layers stay on unit LAND_PEEL_UNIT + 1 for frontA, layer 1's depth on
    // LAND_PEEL_UNIT for the front pass's own test)
    gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT); gl.bindTexture(gl.TEXTURE_2D, T.dep[1]);
    gl.depthFunc(gl.LESS);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    try { draw({ on: 2, s: slope, far: false, front: 1, a: alpha, mark: true, cm: [maskRGB, maskRGB, maskRGB, maskA], df: gl.LESS }); } finally {
      gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.activeTexture(gl.TEXTURE0 + LAND_PEEL_UNIT + 1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);
      gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    return true;
  }
  function drawLandscape(st) {
    if (!ok) return null;
    // (the Landscape's warm-up may start from now on, landWarmOk; a side chain's draw is not the user's view)
    if (!sideMode) landDrawn = true;
    // TEST-HOOK (dropped from the published page by build.py)
    // (walls tests) api._lw.motion: the frame is drawn on the moving path (its levels, budget and list) while
    // the scene stands still, as the motion part measures it
    if (api._lw && api._lw.motion) st = Object.assign({}, st, { motion: true, full: false });
    // TEST-HOOK
    lvCollect();
    // the carried landscape while its programs compile: the stand-in of its carried frame (carryStandSurface), where the CPU has one
    // (at rest), drawn first, whether or not plane s's own surface (st.map) has programs or heights to draw; else plane s's own surface
    const carryWait = st.carry && !carryReady(st.carry.map) ? st.carry : null;
    if (carryWait) st = Object.assign({}, st, { carry: null });
    const box = st.box, geom = landGeom(box, st.scale);
    const { MVP, eye } = camera(st.cam, fw, fh, (e, d) => landNear(e, d, geom));
    const BW = box.x1 - box.x0, BH = box.y1 - box.y0;
    const { aspect, H, floorZ, Mx } = geom;
    const modeName = st.heightMode || 'log';
    const mode = { log: 0, abs: 1, re: 2, im: 3, reLin: 4, imLin: 5, reKnee: 6, imKnee: 7 }[modeName] ?? 0;
    const mu = st.mu > 0 ? st.mu : 1;
    landHComp = mode === 4 || mode === 5 ? clamp(+st.heightComp || 0, 0, 1) : 0;
    const hComp = landHComp;
    const N = clamp(Math.round(st.cells || 256), 32, 512);
    const dpr = st.dpr || Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    const C = landColors(st);
    const material = MATERIALS[st.material] ?? (st.style === 'classic' ? 0 : 0);
    const lt = { sky: toLin3(C.hemiSky), ground: toLin3(C.hemiGround) };
    // (the relief programs' light: the material's specular strength and exponent, the rim)
    const landLight = (P) => lightUniforms(P, lt, material === 2 ? 0.05 : 0.16, material === 2 ? 12 : 48, 0.10);
    const heightOf = (v) => {
      if (mode === 0) return H * (2 / Math.PI) * Math.atan(Math.log(Math.max(v, 1e-300)) / 1.4);
      if (mode === 1) return H * ((4 / Math.PI) * Math.atan(v / mu) - 1);
      if (mode >= 6) { const x = v / mu, a = Math.abs(x), c = 0.5 / Math.PI; return H * Math.sign(x) * (a <= 1 ? a : 1 + c * Math.atan((a - 1) / c)); }
      if (mode >= 4) { const l = Math.max(-1.25, Math.min(1.25, v / mu)); return H * (hComp > 0 ? l + (Math.atan(v / mu) * 2 / Math.PI - l) * hComp : l); }
      return H * (2 / Math.PI) * Math.atan(v / mu);
    };
    const info = { MVP, eye, aspect, floorZ, top: H, H, hs: H, heightOf, sheets: null };
    // All sheets (st.sheets: {W}): the covering surface, when the chain and the map allow it (else the principal
    // branch, info.sheets null); while its programs compile the principal branch stands in
    const sp = st.sheets && (!st.carry || program('landCarryPlace', st.carry.map)) ? sheetPlan(st.map, st.sheets.W, st.sheets.end, st.sheets.uniq) : null;
    // A step card's Landscape (st.card) waits for the pane's: its programs start once the pane has drawn this chain's
    // surface, and are taken into use once they have settled (compiled alongside the pane's All sheets, they would slow
    // its link, and their first draws in later frames would stall the GPU process again)
    const now = performance.now();
    if (!st.card) landPane.t = now;
    else if (cur.info && !sideMode) {
      // (at most 3 s from a card's first wait for its chain: a long play or orbit does not keep the cards empty. The start is kept per card's chain: with one start for all, two cards would reset each other's every
      // frame and stay empty through a play started early)
      let w0 = landPane.wait.get(cur.key);
      if (w0 == null) {
        landPane.wait.set(cur.key, w0 = now);
        if (landPane.wait.size > 64) landPane.wait.delete(landPane.wait.keys().next().value);
      }
      if (landPane.key !== cur.key && now - landPane.t < 1500 && now - w0 < 3000) { framePending = true; landPoll(); return info; }
      if (!settled(program('landTF', st.map)) || !settled(program('land', st.map))) { framePending = true; return info; }
      // (a card's first draw of its chain's surface, the one that may stall the GPU process, waits for 2 frames after
      // another card's: cards released together do not stall one moving frame)
      if (!landPane.drawn.has(cur.key) && now - landPane.first < 34) { framePending = true; return info; }
    }
    // (the surface's programs start compiling together; they are taken into use together, groupDone. All sheets: the
    // sheets' programs and the floor; the principal branch's start with a view that draws it)
    if (cur.info && !sideMode) for (const n of sp ? ['landSheetTF', 'landSheet', 'floor'] : GROUPS[0]) getProg(n, cur, true, st.map);
    const Ls = sp ? program('landSheet', st.map) : null;   // (both sheet programs start compiling here)
    // the refinement's scale: px per world unit at the camera's fitted distance for this frame's size (not the orbit's
    // or the zoom's, so orbiting never rebuilds the mesh), quantized to quarter octaves (a resize by a few px keeps it)
    const fitD = fitDist(landGeom(box, st.scale).radius, (st.cam && st.cam.fov) || 28 * Math.PI / 180, fw, fh, 1.05);
    const pxW0 = fh / (2 * Math.tan(0.5 * ((st.cam && st.cam.fov) || 28 * Math.PI / 180)) * fitD);
    const dbg = {};
    // TEST-HOOK (dropped from the published page by build.py)
    // (walls tests) api._lw: { noRef: the refinement off, minPx: its smallest triangle in px; farN: the carry's far rings
    // at these points a side, [inner, outer], for a reference frame (test/steps_land_chord_cmd.js); noJump: no jump rule
    // (J 0): the carried grids keep their triangles across a jump; noCarryRf: a still carried frame is not refined; farDepth:
    // the far rings by depth alone, without the stencil, and noAlone: without their second pass (steps_land_chord_cmd);
    // farX: each far ring at this many times its own points a side (steps_land_far_copies_cmd); copyDepthFull: the fading
    // copies' depth pass draws with landCarry, not its depth-only program landCarryZ (steps_land_copy_depth_cmd); cull: the
    // copies' cull, 'read' or 'off' in place of 'flag' (06-carry-cull.js); copyFaintAlpha: COPY_FAINT_ALPHA's value, 0 for
    // the fading copies drawn in full at every alpha (steps_land_copy_faint_cmd); copyCoarseAlpha: COPY_COARSE_ALPHA's, 0
    // for their full grid over COPY_FAINT_ALPHA; copyFlat: the fading copies' colour pass drawn flat, the k-th copy zeroing
    // the channels of id k % 7 + 1 (bit 0 red, 1 green, 2 blue) where it is the nearest copy, so that a frame shows which
    // copy covers each pixel and none of their colour (steps_land_copy_coarse_cmd);
    // noClipCov: the carried draws keep or drop a fragment at the box's sides, not drawn by its cover, and clipShow: they
    // draw magenta where a fragment's cover by the box is under 1, else black (steps_land_clip_edge) }
    Object.assign(dbg, api._lw || {});
    // TEST-HOOK
    // (the carry's far ring k's points a side: CARRY_FAR_N, or its own (polar p's fifth entry: svLandCoverRing); a test's
    // reference counts, or a multiple of those)
    const farN = (k, p) => (dbg.farN && dbg.farN[k]) || (dbg.farX || 1) * ((p && p[4]) || CARRY_FAR_N[k]);
    // (the jump rule's floor: CARRY_JUMP_PX css px at the fitted scale, in plane units of the block; a test's noJump: none)
    carryJump = { J: dbg.noJump ? 0 : CARRY_JUMP_J, w: (CARRY_JUMP_PX / pxW0) * (BW / (2 * aspect[0])) };
    // At rest (and in figures, films and exports) the scale is the camera's at the block's nearest point, when that is
    // nearer than the fitted distance (zoomed in, or the near side of the block in perspective): a finished zoom or
    // orbit rebuilds once. While something moves the fitted scale stands, and a mesh built at rest for the same heights
    // is kept (orbiting and zooming never rebuild)
    let pxS = pxW0;
    if (!st.motion || st.full) {
      const ga = landGeom(box, st.scale);
      const q = [clamp(eye[0], -ga.ext[0], ga.ext[0]), clamp(eye[1], -ga.ext[1], ga.ext[1]), clamp(eye[2], ga.floorZ, ga.H)];
      const dN = Math.max(Math.hypot(eye[0] - q[0], eye[1] - q[1], eye[2] - q[2]), 0.15 * fitD);
      pxS = Math.max(pxW0, fh / (2 * Math.tan(0.5 * ((st.cam && st.cam.fov) || 28 * Math.PI / 180)) * dN));
    }
    const rf = st.refine === false || dbg.noRef ? null : { pxW: Math.pow(2, Math.round(4 * Math.log2(Math.max(pxS, 1))) / 4), motion: !!st.motion, full: !!st.full, minPx: dbg.minPx || 0.1, Lp: getProg('land', cur, false, st.map), Ls };
    // (carried, the sheets' cells are plane s's, over its box src, and the sheets are not refined)
    let hs = sp ? sheetHeights(st.carry ? Object.assign({}, st, { box: st.carry.src || st.box }) : st, sp, N, mode, H, mu, aspect, st.carry ? null : rf) : null;
    if (!Ls) hs = null;
    // (while the sheets' programs compile, the principal branch stands in only with programs that have run before, an
    // earlier version of the chain's: a formula's first All-sheets Landscape drawing its principal branch with programs of
    // its own first would stall the GPU process once for them and once more for the sheets'; with none, the CPU stand-in's)
    const warm = (name) => { const P = readyProg(name, st.map); return !!(P && P.used1); };
    const cStand = carryWait && !hs ? carryStandSurface(st, carryWait, mode, H, aspect, heightOf, carryJump) : null;
    let hd = cStand || (st.carry && !hs ? carryHeights(st, N, mode, H, mu, aspect, null, null, carryJump) : hs || (sp && !Ls && !(warm('land') && warm('landTF')) ? null : landHeights(st, N, mode, H, mu, aspect, rf)));
    // (nothing to draw from yet, the principal surface's programs still linking: the stand-in's relief)
    if (!hd && !st.carry) hd = landStandSurface(st, mode, H, mu, aspect, heightOf);
    else if (hd && !hd.standIn) { landStandRelease(); carryStandRelease(); }
    // (the carry's pole patches, made before the draw: each a TF pass of its own)
    const pp = [];
    const farPatches = [];
    if (st.carry && !hs && hd) for (const polar of (st.carry.polar || []).slice(0, CARRY_POLES)) {
      const o = landPP[pp.length] || (landPP[pp.length] = {});
      pp.push({ polar, N: polar[4] || CARRY_POLE_N, o: carryHeights(st, polar[4] || CARRY_POLE_N, mode, H, mu, aspect, polar, o, carryJump) });
    }
    // (the far patches, the last: their own textures)
    if (st.carry && !hs && hd) for (const [k, polar] of (st.carry.far || []).slice(0, CARRY_FAR_N.length).entries()) farPatches.push({ polar, N: farN(k, polar), o: carryHeights(st, farN(k, polar), mode, H, mu, aspect, polar, landPP[CARRY_POLES + k] || (landPP[CARRY_POLES + k] = {}), carryJump) });
    // (a still carried frame's grids refined, carryRefineFrame; else on the screen the carried refinement goes)
    if (st.carry && !hs && hd) info.carriedRf = carryRefineFrame(st, rf, hd, farPatches, pp, { N, mode, H, mu, aspect, box, off: !!dbg.noCarryRf });
    else if (!st.full && !st.card) carryRfDrop();
    if (!hd) return info;
    // (the pane's other surface keeps its heights, not its refinement: toggling All sheets would hold both)
    if (!st.card) {
      if (hs) { const lp = lands.get(N); if (lp && lp.lvTex) { rfFree(lp); freeScratch(lp); } }
      else if (landS && landS.lvTex) { rfFree(landS); freeScratch(landS); }
    }
    if (hs) info.sheets = { K: hs.K, total: sp.total, W: sp.W, N: hs.N, infinite: sp.infinite, hom: !!sp.hom };
    const ext = [aspect[0] + 0.16, aspect[1] + 0.16];
    const camD = Math.hypot(eye[0] - (st.cam.tx || 0), eye[1] - (st.cam.ty || 0), eye[2] - (st.cam.tz || 0));
    const fogNear = Math.max(0.01, camD - 1.6), fogFar = camD + 1.6;
    // the relief's pass (landLayers): on 1 while peeling (LAND_PEEL), s its margin's slope factor, far for the farthest
    // surface's pass, front 1 for the front surface over the layers behind it at opacity a (frontA); mark: a pass of the
    // layers, its colour mask cm and depth function df
    const LAY0 = { on: 0, s: 0, far: false, front: 0, a: 1, mark: false, cm: [true, true, true, true], df: gl.LEQUAL };
    let lay = LAY0;
    const common = (P) => {
      uM4(P, 'uMVP', MVP);
      u3(P, 'uEye', eye);
      u1f(P, 'uDpr', dpr);
      u1i(P, 'uN', hd.N);
      u4f(P, 'uBox', box.x0, box.y0, BW, BH);
      u2f(P, 'uAspect', aspect[0], aspect[1]);
      u1f(P, 'uH', H);
      u1f(P, 'uFloorZ', floorZ);
      u1i(P, 'uMaterial', material);
      u3(P, 'uPlaster', C.plaster);
      u3(P, 'uModLine', C.modLine);
      u3(P, 'uArgLine', C.argLine);
      // TEST-HOOK (dropped from the published page by build.py)
      // (a test's colour for the argument lines: GLR._argLine = [r, g, b] in 0..1, then draw again; two frames that differ only in it
      // differ where the lines are drawn)
      if (api._argLine) u3(P, 'uArgLine', api._argLine);
      // TEST-HOOK
      // (the figure's art layer: no white sea-level line, |F| = 1 is an ordinary contour of the ln|F| family)
      u1f(P, 'uSea', st.seaLine === false ? 0 : 1);
      u3(P, 'uFogCol', C.landBottom);
      u1f(P, 'uFogNear', fogNear);
      u1f(P, 'uFogFar', fogFar);
      dcUniforms(P, { style: 'enhanced', sectors: st.sectors || 12, dark: C.dark }, dpr);
      maskUniforms(P, st.mask);
      u1i(P, 'uPeelOn', lay.on); u1f(P, 'uPeelS', lay.s); u1i(P, 'uPlain', lay.mark && !lay.front ? 1 : 0); u1i(P, 'uPeelD', LAND_PEEL_UNIT);
      u1i(P, 'uFront', lay.front); u1f(P, 'uFrontA', lay.a); u1i(P, 'uBehind', LAND_PEEL_UNIT + 1);
      u1i(P, 'uSheetK', hs ? hs.K : 0); u1i(P, 'uTileC', hs ? hs.tileC : 1);
      // (carried sheets: the heights are of the stages (s, hT], the colour of the same surface over (s, T], the combo's
      // digits up to T: uCarryCol 1 when the two differ, so the fragments take that colour as it is)
      const colT = st.carry ? st.carry.T : null, colB = hs && colT != null && colT < hs.b ? colT : hs ? hs.b : 0;
      if (hs) { u1i(P, 'uSheetA', hs.a); u1i(P, 'uSheetB', colB); u1i(P, 'uSheetW', hs.W); u1i(P, 'uCarryCol', hs && colB !== hs.b ? 1 : 0); u1iv(P, 'uSheetMap', sp.map); }
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, hd.tex1);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, hs ? hd.tex1 : hd.tex2);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.bindVertexArray(empty());
    // floor plate: faint graph paper, phase print, contact shading. Seen from above it lies under the surface; seen
    // from below the plate (the camera under it) it is drawn last, as a light veil, so the underside stays visible.
    const below = eye[2] < floorZ;
    const floorPass = (alpha) => {
      // (the stand-in's frame draws the plate (floorS) until floor, which prints the chain's map, has linked: F's print from the
      // stand-in's grid; the carried stand-in's grid holds places, not F, so its plate has the paper and the shading, no print)
      const Fl = program('floor', st.map), Fp = Fl || (hd && hd.standIn ? program('floorS') : null);
      if (!Fp) return;
      use(Fp, st.map);
      common(Fp);
      u2f(Fp, 'uExt', ext[0], ext[1]);
      u3(Fp, 'uFloorCol', C.floor); u3(Fp, 'uMinor', C.minor); u3(Fp, 'uMed', C.medium); u3(Fp, 'uMajor', C.major);
      u3(Fp, 'uShadow', C.shadow); u1f(Fp, 'uShadowA', C.shadowA);
      u1f(Fp, 'uPrint', material === 2 || st.floorPrint === false || (!Fl && hd.carried) ? 0 : 1);
      u1f(Fp, 'uPlateA', alpha);
      // (the shadow's cut, where the mask is over the floor's own block)
      const fm = st.mask && st.mask.cut && st.mask.box.x0 === box.x0 && st.mask.box.x1 === box.x1 && st.mask.box.y0 === box.y0 && st.mask.box.y1 === box.y1 ? st.mask : null;
      maskUniforms(Fp, fm);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    // (st.reliefOnly: the figure's coverage render, the relief alone on a transparent frame)
    if (!below && !st.reliefOnly) floorPass(0.8);
    gl.disable(gl.BLEND);
    // relief: an open sheet, both sides drawn (no skirt walls, no block)
    const Lp = (st.carry && !hs) || hd.carried ? null : hs ? (mode === 4 || mode === 5 ? program('landSheetC', st.map) : Ls) : program('land', st.map);
    // (asked for before Lp is bound: a program that finishes its link here binds itself)
    const LR = Lp && hd.rf && hd.rf.groups.length && !hs ? program('landR') : null;
    // (moving, the principal surface: its steep base triangles by landB, once the refinement's programs have run, STEEP;
    // not while the mesh built at rest for these heights stands, an orbit or a zoom: its walls are refined)
    const LB = Lp && !hs && rf && st.motion && !st.full && rfWarmAll && !(hd.rf && !hd.rf.partial && hd.rfFor === hd.key) ? program('landB') : null;
    // (its pass is run before the sheets' program is set up: it makes its own program current)
    // (the carry's pole patches and far patches, each sheet at its own height: their places first, the box's grid's last,
    // which stays on unit 11)
    const sheetPatches = [];
    if (st.carry && hs) {
      const polar = (st.carry.polar || []).slice(0, CARRY_POLES), far = (st.carry.far || []).slice(0, CARRY_FAR_N.length);
      [...polar.map((p) => [p, p[4] || CARRY_POLE_N]), ...far.map((p, k) => [p, farN(k, p)])].forEach(([p, n], i) => {
        const h = sheetPatchHeights(st, sp, p, n, i, mode, H, mu, aspect);
        const cp = h ? carryPlaces(st, h.N, p, h.slot, { sp, tileC: h.tileC }) : CP_NONE;
        if (cp !== CP_NONE) sheetPatches.push(Object.assign(h, { far: i >= polar.length, cps: cp === CP_SHEETS ? 1 : 0 }));
      });
    }
    const cpBox = st.carry && hs ? carryPlaces(st, hs.N, null, 0, { sp, tileC: hs.tileC }) : CP_NONE, carried = cpBox !== CP_NONE;
    // (the copies' heights, once a frame: the relief's layers draw the copies once each)
    const copyH = [];
    // (the copies' pieces past the block, culled once a frame before the first copy draws: cullFrame)
    let copyCull = false;
    landCull.mode = dbg.cull || 'flag';
    // the whole relief (the carried surface and its copies, or the sheets or the principal surface, their patches and
    // the refinement), drawn once, or once per pass of landLayers at opacity below 1: one function, so that every pass
    // draws the same surface
    // (the carried surface's program uniforms that need no chain, landCarry's and its stand-in's: c the carry, sb the box of plane s it
    // draws, info the chain info carryStep reads: of the program drawing it, or the current chain's for the stand-in)
    // (how the carried draws end at the box's sides, uClipCov in LAND_FS's carry forms: 1 in the relief at opacity 1 on
    // a canvas with a stencil (carryCover), where a fragment's cover by the box is its alpha and alpha to coverage draws it in that
    // share of the pixel's samples, each kept or not by its own depth, as the surface at rest's own edge is drawn; the
    // stencil's bit 7 (carryMark) marks those samples, and carryOpaqueA sets their alpha to 1 after the relief, as the
    // canvas is premultiplied. The fading copies, when the relief drew by cover and they have a depth pass: 1 in it,
    // with alpha to coverage, so a copy's depth is in the share of a pixel's samples it covers; 3 in their colour pass,
    // depth EQUAL, which blends each copy in the samples whose depth is its own, once: a copy at alpha a is a times the
    // same copy opaque, at its edge too, and a copy behind another's edge shows in the samples that edge leaves.
    // 0, a fragment kept or dropped, in the front surface's pass over the peeled layers at opacity below 1 (a blended
    // edge over a part of the surface drawn after it would leave the background showing), the peeled layers' own, the
    // other depth passes, the faint copies (no depth pass), and on a canvas with no stencil.
    // info.stencil, info.clipCover, info.opaqueRect: the canvas's stencil, whether the relief drew by cover, and the
    // alpha pass's rect (carryOpaqueA), for the tests. A test's _lw.noClipCov: 0 throughout; _lw.clipShow: 2 in the
    // relief and the fading copies, the fragments the box covers in part)
    let clipCov = 0;
    const carryUniforms = (P, c, sb, info) => {
      common(P);
      landLight(P);
      u3(P, 'uCut', C.cut);
      u1f(P, 'uLim', c.lim); u1f(P, 'uStep', carryStep(mode, H, info, c));
      u2f(P, 'uClipA', aspect[0], aspect[1]); u1i(P, 'uClipCov', clipCov);
      u4f(P, 'uSrc', sb.x0, sb.y0, sb.x1 - sb.x0, sb.y1 - sb.y0);
      polarUniforms(P, null, false);
    };
    // (the fading copies' depth and colour passes, which relief sets and drawLandscape draws: seen from above, last,
    // after the plate's marks and outlines, the unit level and the probe needle, so that the copies' depth hides none of
    // them and they show through a copy as through its alpha (a level or needle, in front of a copy or behind it, is
    // under its blend, a channel moved by at most 255 alpha); seen from below, where the plate is in front, at once)
    let fadeCopies = null;
    const relief = () => {
      // (the patches lie a little behind the box's cells; nearer in the farthest surface's pass, which keeps the
      // fragments farthest away)
      const po = lay.far ? -1 : 1;
      // (the far patches draw where the box's cells and the pole patches cover nothing, which the stencil marks. In a pass
      // of the layers those drop the fragments the pass does not keep, so f, their draw, runs first for the stencil alone:
      // every pixel they cover is marked, kept or not, as at opacity 1)
      const marked = (P, f) => {
        if (lay.mark) {
          u1i(P, 'uPeelOn', 0); colorMask(false, false, false, false); gl.depthMask(false); gl.depthFunc(gl.ALWAYS);
          f();
          u1i(P, 'uPeelOn', lay.on); colorMask(...lay.cm); gl.depthMask(true); gl.depthFunc(lay.df);
        }
        f();
      };
      if (st.carry && !hs) {
        const Pc = program('landCarry', st.carry.map), sb = st.carry.src || box;
        // (the carried surface's draws with program P: landCarry, or the fading copies' depth pass's landCarryZ, which
        // takes the same uniforms but those of the colour; the copies' cull flags (uCullAt) are set on P, so both read them)
        const kitOf = (P) => {
          // (the program and uniforms, with the chain the GPU holds; over the box sb, discs: its cells in the seamed
          // patches' discs left to them)
          const setUp = (sb, discs = true) => {
            use(P, st.carry.map);
            carryUniforms(P, st.carry, sb, Pc.ch.info);
            u1i(P, 'uGs', st.carry.s); u1i(P, 'uGt', st.carry.T);
            // (where the places fold, the sheet key orders the points on one spot: LAND_FS's carry; 10 % of the
            // distance)
            keyUniforms(P, st.carry.key || null); u1f(P, 'uKeyEps', 1e-1); u1f(P, 'uKeyTie', LAND_KEY_TIE);
            // (keyUniforms set the 2D carried colour's layer (off, its unit): the relief's layer is the pass's)
            u1i(P, 'uPeelOn', lay.on); u1i(P, 'uPeelD', LAND_PEEL_UNIT);
            discUniforms(P, discs ? st.carry.polar : null);
            u1i(P, 'uRef', 0); u1i(P, 'uRefOn', 0); u1i(P, 'uCullAt', 0);
          };
          // (a grid's refined cells, drawn with its base cells: carryRefDraw)
          const { refOn, drawRefined } = carryRefDraw(P);
          // (a patch about a pole or branch point of the glide's map (CARRY_Z), or a far patch; base: its base cells
          // alone, unrefined)
          const drawPatch = (p, base = false) => {
            if (p.o.culled) return;
            u1i(P, 'uCullAt', p.o.cullAt || 0);
            polarUniforms(P, p.polar, true); wallUniforms(P, p.polar, p.N); u1i(P, 'uN', p.N); u4f(P, 'uDup', ...(p.polar.dup || [0, 0, 0, 0])); u1i(P, 'uGap', gapOf(p.polar, p.N));
            gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, p.o.tex1);
            gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, p.o.tex2);
            refOn(base ? {} : p.o, p.N);
            gl.drawArrays(gl.TRIANGLES, 0, 6 * (p.N - 1) * (p.N - 1));
            drawRefined(base ? {} : p.o);
          };
          // (one surface, its patches in the stencil's order: stencilPatches; far, its far rings' draw)
          const patched = (cells, ps, fs, f, u, far) => stencilPatches(marked, P, drawPatch, cells, ps, fs, f, u, far, lay.s > 0);
          return { P, setUp, refOn, drawRefined, drawPatch, patched };
        };
        const kit = kitOf(Pc), { setUp, refOn, drawRefined, drawPatch, patched } = kit;
        // (the other sheets' copies first (st.carry.copies: {draw, band, seam}, draw running its function with the GPU's
        // chain on that sheet's combo, then putting the chain back): each its own heights over the box's grid, placed and
        // coloured on its sheet, with the patches the principal surface has, at the same points of plane s, each on the
        // copy's combo; with band (an angle, degrees), over seamBand's box about that ray from 0 alone, on a grid of
        // SEAM_N points a side. A seam (seam: its cuts turned half a turn, so it is continuous where the sheets meet) has
        // no pole or branch point patches: each sheet's patch reaches the cut on its side, and the seam leaves its box's
        // cells inside the seamed patches' discs to them. Past the box it draws the far patches' cells about the cut's
        // ray (seamCols), where the sheets' far patches tear. A sheet's copy keeps those cells, so its patches draw only
        // in the holes they leave (the stencil), not over the whole disc, which costs far more. The principal surface is
        // drawn after them, and every pass of a copy a little behind its depth (COPY_OFF, further than the pole patches'
        // offset), so the principal surface is the one shown where a copy meets it or nearly coincides with it: under |F|
        // a root's other sheet has the principal's height, and early in a glide its copy lies in the principal surface's
        // place on triangles of its own, which a tie in depth would show pixel by pixel. A seam is twice as far behind: it
        // fills the slit the surfaces leave along the cut's image, and where it meets them there, on their steep walls, its
        // finer triangles about the turned cut would come out in front at a copy's offset and draw a translucent band down
        // the cut. A copy's patches lie the patches' offset behind its cells, at COPY_PATCH of the principal surface's
        // points a side. In a pass of the relief's layers (lay.s above 0) its patches and its seams lie at its cells'
        // offset, inside LAND_PEEL's margin, so where they lie in the principal surface's place they are one layer with it
        // as its cells are (#2747): their own offsets, past the margin, would peel them into a layer of their own)
        // A copy's alpha: one draws it opaque before the principal surface. Under one it is drawn after the
        // principal surface and its patches: first every such copy's depth alone, then each one's colour blended over
        // what is drawn, with LEQUAL and a stencil that takes one blend a pixel, so a pixel shows the nearest translucent
        // surface once, also where a copy folds over itself or its seam's surface lies on it; its patches then blend only
        // where its cells did not, as the stencil has them do at full alpha. Under copyAlphaMin it draws nothing.
        // In a pass of the relief's layers (opacity below 1) a copy with an alpha of copyAlphaMin or more is drawn
        // opaque, a layer like the others, which the layers already let show through
        info.copies = 0; info.copyFaint = false; info.copyCoarse = false; info.copyN = null; info.copyPatches = 0; info.copyPatch = COPY_PATCH; info.seamFar = [];
        const copies = st.carry.copies || [], aMin = copyAlphaMin(copies.length);
        const alphaOf = (cp) => (cp.alpha == null ? 1 : lay.mark && cp.alpha >= aMin ? 1 : cp.alpha);
        // (copy i's band and grids, with its combo's chain the GPU holds; part: the passes its first making runs, copyHeights;
        // coarse: its box's grid at half its points a side, under COPY_COARSE_ALPHA)
        const copyGrids = (cp, i, part = 3, coarse = false) => {
          if (!carryReady(st.carry.map)) return null;
          const band = cp.band == null ? null : seamBand(sb, cp.band, N);
          if (cp.band != null && !band) return null;
          const n = band ? SEAM_N : coarse ? ((N - 1) >> 1) + 1 : N, sc = band ? Object.assign({}, st, { carry: Object.assign({}, st.carry, { src: band }) }) : st;
          return { band, n, h: copyH[i] || (copyH[i] = copyHeights(st, sc, cp, i, n, band, pp, farPatches, mode, H, mu, aspect, part)) };
        };
        // (pass: 'opaque', 'depth' or 'colour', drawn with the kit K; coarse: as copyGrids'. A copy's heights and its
        // patches' are made once a frame, copyH, by the cull or the first pass that draws it, on the grid the copy is drawn
        // on: its depth pass and its colour pass are both given coarse, or the colour pass would draw the depth pass's
        // grid, and a pass given another grid would test its depth against a different surface; info.copyN: the grid
        // each fading pass drew, for the tests)
        const drawCopy = (cp, i, pass, K = kit, coarse = false) => cp.draw(() => {
          const g = copyGrids(cp, i, 3, coarse);
          if (!g) return;
          const { band, n, h } = g;
          K.setUp(band || sb, cp.seam);
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, h.o.tex1);
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, h.o.tex2);
          u1i(K.P, 'uN', h.o.N);
          if (info.copyN && pass !== 'opaque') info.copyN[pass].push(h.o.N);
          const lay1 = lay.s > 0, k = band && !lay1 ? 2 : 1, of = k * COPY_OFF[0], ou = k * COPY_OFF[1], pf = lay1 ? of : of + 2 * po, pu = lay1 ? ou : ou + 8 * po;
          const cells = () => { if (!h.o.culled) { u1i(K.P, 'uCullAt', h.o.cullAt || 0); gl.drawArrays(gl.TRIANGLES, 0, 6 * (h.o.N - 1) * (h.o.N - 1)); } };
          const surface = () => copySurface(pass, K.patched, K.drawPatch, cells, h, pf, pu);
          gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(of, ou);
          if (pass === 'depth') {
            colorMask(false, false, false, false);
            surface();
            colorMask(...lay.cm);
          } else {
            if (pass === 'colour') u1f(Pc, 'uFade', 1 - alphaOf(cp));
            surface();
            if (pass === 'colour') u1f(Pc, 'uFade', 0);
            info.copies++;
            if (!cp.seam) info.copyPatches = h.pp.length;
            else info.seamFar[i] = { box: Object.assign({}, band || sb), n, jump: !band, far: h.far.map((p) => ({ polar: [...p.polar], N: p.N, cols: p.polar.cols, walls: p.polar.walls || null })) };
          }
          gl.disable(gl.POLYGON_OFFSET_FILL);
        });
        // (the fading copies, at copyAlphaMin or more and under 1; faint: every one under COPY_FAINT_ALPHA, drawn without
        // the depth pass and on the coarser grid; coarse: every one under COPY_COARSE_ALPHA, or faint, both its passes on
        // the coarser grid)
        const fading = copies.map((cp, i) => [cp, i]).filter(([cp]) => alphaOf(cp) >= aMin && alphaOf(cp) < 1);
        const under = (a, d) => fading.length > 0 && fading.every(([cp]) => alphaOf(cp) < (d != null ? d : a));
        const faint = under(COPY_FAINT_ALPHA, dbg.copyFaintAlpha), coarse = faint || under(COPY_COARSE_ALPHA, dbg.copyCoarseAlpha);
        // (the cull tests the copies drawn: those at copyAlphaMin or more, on the grids they are drawn on)
        if (!copyCull) { copyCull = true; info.cull = cullFrame(copies, (cp) => (alphaOf(cp) >= aMin ? alphaOf(cp) : 0), (cp, i, part) => copyGrids(cp, i, part, coarse && alphaOf(cp) < 1), [box.x0, box.y0, BW, BH], aspect); }
        const Qa = lay === LAY0 && carryCover() && !dbg.noClipCov && !dbg.clipShow ? program('landOpaqueA') : null;
        clipCov = dbg.clipShow ? 2 : Qa ? 1 : 0;
        info.stencil = canvasStencil(); info.clipCover = !!Qa;
        if (Qa) { carryMark = 0x80; gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); }
        copies.forEach((cp, i) => { if (alphaOf(cp) >= 1) drawCopy(cp, i, 'opaque'); });
        setUp(sb);
        u1i(Pc, 'uN', hd.N);
        // (the principal surface's patches a little behind its box's cells, so a patch shows only where they leave a hole)
        patched(() => { refOn(hd, hd.N); gl.drawArrays(gl.TRIANGLES, 0, 6 * (hd.N - 1) * (hd.N - 1)); drawRefined(hd); }, pp, farPatches, 2 * po, 8 * po, () => drawFarRings(Pc, st, farPatches, drawPatch, dbg));
        if (Qa) { gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); info.opaqueRect = carryOpaqueA(Qa, MVP, aspect, H); carryMark = 0; }
        clipCov = 0;
        // (the translucent copies, over the principal surface; info.copyAlpha: the least alpha drawn, for the tests.
        // The depth pass draws with the depth-only program once it has linked (warmed with the Landscape's static
        // programs), with landCarry until then and when the copies draw by cover with the sheet key on (their colour
        // pass's depth EQUAL then reads the depth landCarry itself wrote, as the key's arithmetic in two programs need
        // not agree to the ulp; unkeyed, the depth is gl_FragCoord.z in both), and none while they are faint;
        // info.copyDepth: the program it drew with, or 'none', info.copyFaint and info.copyCoarse, for the tests)
        info.copyDepth = null;
        if (fading.length) {
          const Pz = dbg.copyDepthFull || (Qa && !faint && st.carry.key) ? null : getProg('landCarryZ', cur, true);
          const kz = Pz ? kitOf(Pz) : kit;
          info.copyDepth = faint ? 'none' : Pz ? 'landCarryZ' : 'landCarry';
          info.copyFaint = faint; info.copyCoarse = coarse; info.copyN = { depth: [], colour: [] };
          const fadeCov = dbg.clipShow ? 2 : Qa && !faint ? 3 : 0;
          fadeCopies = () => {
            clipCov = fadeCov === 3 ? 1 : fadeCov;
            if (fadeCov === 3) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            if (!faint) for (const [cp, i] of fading) drawCopy(cp, i, 'depth', kz, coarse);
            gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
            clipCov = fadeCov;
            if (fadeCov === 3) gl.depthFunc(gl.EQUAL);
            gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
            gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
            // (clipShow: added, so that a copy's black keeps the marks of the relief seen through it)
            gl.depthMask(false); gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, fadeCov === 2 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
            fading.forEach(([cp, i], k) => {
              if (dbg.copyFlat) { const id = (k % 7) + 1; gl.blendFunc(gl.ZERO, gl.ZERO); colorMask(id & 1, id & 2, id & 4, false); }
              drawCopy(cp, i, 'colour', kit, coarse);
            });
            if (dbg.copyFlat) colorMask(...lay.cm);
            gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.STENCIL_TEST); gl.depthFunc(gl.LEQUAL);
            clipCov = 0;
          };
        }
        info.copyAlpha = copies.length ? Math.min(...copies.map((cp) => (cp.alpha == null ? 1 : cp.alpha))) : null;
        info.refine = null;
        info.carried = true; info.patches = pp.length; info.patchN = CARRY_POLE_N; info.far = farPatches.map((p) => Object.assign([...p.polar.slice(0, 4), p.N], { dup: p.polar.dup || null, walls: p.polar.walls || null, alone: !!p.polar.alone })); info.step = carryStep(mode, H, Pc.ch.info, st.carry); info.jump = Object.assign({}, carryJump);
      }
      if (Lp) {
        use(Lp, st.map);
        common(Lp);
        landLight(Lp);
        u3(Lp, 'uCut', C.cut);
        // (principal: up to 3 triangles where a real cut splits one; All sheets with linear heights: the triangle
        // clipped at the block, up to 3)
        heightUniforms(Lp, mode, mu);
        u2f(Lp, 'uAspect', aspect[0], aspect[1]);
        const clip = !!hs && (mode === 4 || mode === 5);
        if (hs) {
          u1i(Lp, 'uClip', clip ? 1 : 0);
          // the per-sheet cue (notes/landscape-walls/USER-ADDENDUM.md): strongest where a deformation's surfaces nearly
          // coincide (t near 0), faint at t = 1 and for a map's sheets at rest
          const cm = st.map && (st.map.mode === 1 || st.map.mode === 3) ? clamp(+st.map.t || 0, 0, 1) : 1;
          const cue = dbg.cue || st.sheetCue || 'tint';
          // (OKLab lightness x (1 +- uCue): +-14 % at t = 0, +-4 % at t = 1 and for a map's sheets)
          u1f(Lp, 'uCue', cue === 'none' ? 0 : 0.14 - 0.10 * cm * cm * (3 - 2 * cm));
          u1i(Lp, 'uCueK', hs.K);
          u1f(Lp, 'uZBias', 4e-6);
          u1i(Lp, 'uSheetK', hs.K); u1iv(Lp, 'uSheetMap', sp.map);
          u1i(Lp, 'uCarry', carried ? 1 : 0);
          u2f(Lp, 'uClipA', aspect[0], aspect[1]);
          u1i(Lp, 'uCPS', cpBox === CP_SHEETS ? 1 : 0);
          if (carried) { info.carried = true; info.sheetPlaces = cpBox === CP_SHEETS; u4f(Lp, 'uCBox', box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); u1f(Lp, 'uCLim', st.carry.lim * (N - 1) / (hs.N - 1)); }
        } else {
          u1i(Lp, 'uCuts', hd.cuts || 0);
          for (let d = 0; d < 3; d++) { gl.activeTexture(gl.TEXTURE5 + d); gl.bindTexture(gl.TEXTURE_2D, hd.edges[d]); }
        }
        // the base cells, then each group's sub-cells (REFINE). All sheets: the same program, sub-cells under about a
        // pixel taking F from their corners (uVW) on screen; the principal surface: a program without the chain (landR,
        // F from the vertices), drawn once it has compiled (until then the cells are drawn unrefined)
        const R = hd.rf && hd.rf.groups.length && (hs || LR) ? hd.rf : null;
        u1i(Lp, 'uM', hd.N - 1); u1i(Lp, 'uRef', 0); u1i(Lp, 'uRefOn', R ? 1 : 0); u1i(Lp, 'uVW', 0); u1i(Lp, 'uSteep', LB ? 1 : 0);
        if (R) {
          gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, hd.lvTex);
          gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, hd.lstTex);
          gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, hd.rfTex);
        }
        // (carried: the stencil marks the pixels the box's cells and the pole patches drew, so a far patch draws where they
        // left a hole, and a ring alone again by depth over them, drawSheetFar)
        const patched = carried && sheetPatches.length > 0;
        if (patched) { gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); }
        const cells = () => gl.drawArraysInstanced(gl.TRIANGLES, 0, !hs || clip ? 9 : 3, (hs ? hs.K : 1) * 2 * (hd.N - 1) * (hd.N - 1));
        if (patched) marked(Lp, cells); else cells();
        if (patched) {
          // (a little behind the box's cells, so a patch shows only where they leave a hole)
          gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2 * po, 8 * po);
          u1i(Lp, 'uPatch', 1); u1i(Lp, 'uRefOn', 0); u1f(Lp, 'uCLim', st.carry.lim);
          const drawPatch = (p) => {
            u1i(Lp, 'uN', p.N); polarUniforms(Lp, p.polar, false); u1i(Lp, 'uCPS', p.cps);
            gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, p.tex1);
            gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, landCP[p.slot]);
            gl.drawArraysInstanced(gl.TRIANGLES, 0, clip ? 9 : 3, hs.K * 2 * (p.N - 1) * (p.N - 1));
          };
          for (const p of sheetPatches) if (!p.far) marked(Lp, () => drawPatch(p));
          drawSheetFar(Lp, st, box, sheetPatches, drawPatch, dbg);
          gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST);
          u1i(Lp, 'uPatch', 0); u1i(Lp, 'uN', hd.N); polarUniforms(Lp, null, false); u1i(Lp, 'uCPS', cpBox === CP_SHEETS ? 1 : 0);
          gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, hd.tex1);
          gl.activeTexture(gl.TEXTURE11); gl.bindTexture(gl.TEXTURE_2D, landCP[0]);
          info.patches = sheetPatches.filter((p) => !p.far).length; info.patchN = CARRY_POLE_N; info.far = sheetPatches.filter((p) => p.far).map((p) => Object.assign([...p.polar.slice(0, 4), p.N], { alone: !!p.polar.alone }));
        }
        const cellPx = rf ? rf.pxW * 2 * Math.max(aspect[0], aspect[1]) / (hd.N - 1) : 0;
        if (LB) {
          use(LB);
          common(LB);
          landLight(LB);
          u3(LB, 'uCut', C.cut); heightUniforms(LB, mode, mu); u2f(LB, 'uAspect', aspect[0], aspect[1]);
          u1i(LB, 'uM', hd.N - 1); u1i(LB, 'uVW', 1); u1i(LB, 'uCuts', hd.cuts || 0); u1i(LB, 'uRefOn', R ? 1 : 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6 * (hd.N - 1) * (hd.N - 1));
        }
        if (R && LR) {
          use(LR);
          common(LR);
          landLight(LR);
          u3(LR, 'uCut', C.cut); heightUniforms(LR, mode, mu); u2f(LR, 'uAspect', aspect[0], aspect[1]);
          u1i(LR, 'uM', hd.N - 1); u1i(LR, 'uVW', 1); u1i(LR, 'uCuts', hd.cuts || 0);
        }
        const PR = LR || Lp;
        if (R) drawGroups(PR, R.groups, { t: hs ? 256 : RF_W, verts: clip ? 9 : 3, copies: hs ? hs.K : 1, each: hs ? (g) => u1i(PR, 'uVW', !st.full && !clip && cellPx / (1 << Math.min(g.L[0], g.L[1])) < 1.5 ? 1 : 0) : null });
        info.refine = R ? { groups: R.groups.map((g) => [g.L[0], g.L[1], g.n]), capped: R.capped, Lc: R.Lc, pxW: rf && rf.pxW } : null;
        Lp.drawnOnce = true;
        if (hs && Ls) Ls.drawnOnce = true;
        if (!st.card && Lp.ch === cur) landPane.key = cur.key;
        else if (st.card && !landPane.drawn.has(cur.key)) {
          landPane.drawn.add(cur.key); landPane.first = now;
          if (landPane.drawn.size > 64) landPane.drawn.delete(landPane.drawn.values().next().value);
        }
        lvTailMark();
      } else if (hd.carried) {
        // (the carried frame's stand-in: the box's grid at the CPU's places and heights, the colour from the nodes' values; a triangle
        // across a jump or over uLim or uStep is left out as landCarry leaves it out)
        const LC = program('landCarryS'), sb = carryWait.src || box;
        if (LC) {
          use(LC);
          carryUniforms(LC, carryWait, sb, cur && cur.info);
          discUniforms(LC, null); u4f(LC, 'uDup', 0, 0, 0, 0); u1i(LC, 'uRef', 0); u1i(LC, 'uRefOn', 0);
          // (the sheet key orders the folded places as landCarry's does; keyUniforms set the 2D layer, the relief's is the pass's)
          keyUniforms(LC, carryWait.key || null); u1f(LC, 'uKeyEps', 1e-1); u1f(LC, 'uKeyTie', LAND_KEY_TIE);
          u1i(LC, 'uPeelOn', lay.on); u1i(LC, 'uPeelD', LAND_PEEL_UNIT);
          gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, hd.tex3);
          gl.drawArrays(gl.TRIANGLES, 0, 6 * (hd.N - 1) * (hd.N - 1));
          info.standIn = true; info.carried = true; info.carryStand = true;
        }
      } else if (hd.standIn) {
        // (the stand-in: every base triangle, F from the corners, no cut: the heights' step rule leaves a wall out)
        const LS = program('landS');
        if (LS) {
          use(LS);
          common(LS);
          landLight(LS);
          u3(LS, 'uCut', C.cut); u1i(LS, 'uHMode', mode); u1f(LS, 'uMu', mu); u2f(LS, 'uAspect', aspect[0], aspect[1]);
          u1i(LS, 'uM', hd.N - 1); u1i(LS, 'uVW', 1); u1i(LS, 'uCuts', -1); u1i(LS, 'uRefOn', 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6 * (hd.N - 1) * (hd.N - 1));
          info.standIn = true;
        }
      }
    };
    // opacity below 1 (st.opacity): each surface lets the ones behind it show through (landLayers), else the relief opaque
    // (the layers: as many as the colour behind them still shows through by a level of 255 or more, (1 - a)^n >= 1/255, from
    // the front and the farthest, 2, to LAND_PEEL_FRONT nearest and the farthest; a at least LAND_ALPHA_MIN, where that
    // count is finite. A carried frame's margin: LAND_PEEL_SLOPE)
    const alpha = st.opacity >= 0 && st.opacity < 1 ? Math.max(st.opacity, LAND_ALPHA_MIN) : 1;
    const nL = alpha < 1 ? Math.min(LAND_PEEL_FRONT + 1, Math.max(2, Math.ceil(Math.log(1 / 255) / Math.log(1 - alpha)))) : 1;
    info.layers = nL > 1 && landLayers(nL, alpha, st.carry ? LAND_PEEL_SLOPE : 0, (l) => { lay = l; relief(); }) ? nL : 1;
    lay = LAY0;
    if (info.layers === 1) relief();
    if (fadeCopies && below) { fadeCopies(); fadeCopies = null; }
    if (below && !st.reliefOnly) {
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      floorPass(0.22);
      gl.depthMask(true);
    }
    gl.enable(gl.BLEND);
    gl.bindVertexArray(null);
    // the domain's footprint on the plate (a faint rectangle; the surface itself has no sides)
    const ax = aspect[0], ay = aspect[1];
    const cs = [[-ax, -ay], [ax, -ay], [ax, ay], [-ax, ay]];
    let far = 0, fd = -1;
    cs.forEach((p, i) => { const d = Math.hypot(p[0] - eye[0], p[1] - eye[1]); if (d > fd) { fd = d; far = i; } });
    const boxM = [];
    for (let i = 0; i < 4; i++) boxM.push(segM([cs[i][0], cs[i][1], floorZ], [cs[(i + 1) % 4][0], cs[(i + 1) % 4][1], floorZ], 0.5 * dpr));
    gl.depthMask(false);
    if (!st.reliefOnly) drawMarks(MVP, boxM, C.box, below ? 0.4 : 0.8, { zBias: 0.0002 });
    info.backCorner = [cs[far][0], cs[far][1]];
    // source outlines printed on the floor plate: clipped to the plate, fading with its outer rim, and hidden
    // wherever the surface covers them (plain depth test: never drawn through the relief)
    const mg = 0.08 * Mx;
    const plate = { x0: box.x0 - mg, y0: box.y0 - mg, x1: box.x1 + mg, y1: box.y1 + mg, w: 0.9 * mg };
    gl.depthFunc(gl.LEQUAL);
    for (const o of st.outlines || []) {
      if (!o || !o.res) continue;
      drawLines(o.res, { map: o.map || null, cacheKey: o.cacheKey || null, cpu: o.cpu, dpr, M: 4, width: (o.width || 1.25) * dpr, color: col3(o.color, C.modLine), alpha: below ? 0.45 : 1, fade: plate, floor: { MVP, box, aspect, floorZ, clip: plate } });
    }
    // unit level: the plane h(|F| = 1)
    if (st.unitLevel) {
      const Up = program('ulevel');
      if (Up) {
        use(Up);
        uM4(Up, 'uMVP', MVP);
        u2f(Up, 'uAspect', ax, ay);
        u1f(Up, 'uZ', heightOf(1));
        u3(Up, 'uColor', C.accent);
        u1f(Up, 'uDpr', dpr);
        gl.bindVertexArray(empty());
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindVertexArray(null);
      }
    }
    // probe needle from the floor to (z, h(z))
    if (st.probe) {
      const Pp = program(hs ? 'probeSheet' : 'probe', st.map);
      if (Pp) {
        use(Pp, st.map);
        if (hs) { u1i(Pp, 'uSheetA', hs.a); u1i(Pp, 'uSheetB', hs.b); u1i(Pp, 'uSheetW', hs.W); u1iv(Pp, 'uSheetMap', sp.map); }
        uM4(Pp, 'uMVP', MVP);
        u2f(Pp, 'uPx', fw, fh);
        u1f(Pp, 'uZBias', 0);
        u2f(Pp, 'uProbe', st.probe.x ?? st.probe.re ?? st.probe[0], st.probe.y ?? st.probe.im ?? st.probe[1]);
        u1f(Pp, 'uFlat', st.probe.flat ? 1 : 0);
        u4f(Pp, 'uBox', box.x0, box.y0, BW, BH);
        u2f(Pp, 'uAspect', ax, ay);
        u1f(Pp, 'uFloorZ', floorZ);
        u1f(Pp, 'uDpr', dpr);
        heightUniforms(Pp, mode, mu, H);
        u3(Pp, 'uColor', C.probe);
        gl.bindVertexArray(empty());
        // inside the block the needle is hidden: shown ghosted, so the ring on the surface leads
        const nI = hs ? hs.K : 1;
        gl.depthFunc(gl.GREATER); u1f(Pp, 'uAlpha', 0.2); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, nI);
        gl.depthFunc(gl.LEQUAL); u1f(Pp, 'uAlpha', 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, nI);
        gl.bindVertexArray(null);
      }
    }
    if (fadeCopies) {
      gl.bindVertexArray(empty()); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
      fadeCopies();
      gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(null);
    }
    resetState();
    return info;
  }

  // a w-box {x0, x1, y0, y1} -> its scissor [x, y, w, h] in device px of the current frame (bottom-left origin), padded
  // by pad device px; null when it covers the frame; [0, 0, 0, 0] when it misses the frame
  function scissorOf(b, view, dpr = 1, pad = 4) {
    if (!b || !view || ![b.x0, b.x1, b.y0, b.y1].every(Number.isFinite)) return null;
    const k = view.s * dpr;
    const x0 = Math.floor(fw / 2 + (b.x0 - view.cx) * k) - pad, x1 = Math.ceil(fw / 2 + (b.x1 - view.cx) * k) + pad;
    const y0 = Math.floor(fh / 2 + (b.y0 - view.cy) * k) - pad, y1 = Math.ceil(fh / 2 + (b.y1 - view.cy) * k) + pad;
    const cx0 = Math.max(0, x0), cy0 = Math.max(0, y0), cx1 = Math.min(fw, x1), cy1 = Math.min(fh, y1);
    if (cx1 <= cx0 || cy1 <= cy0) return [0, 0, 0, 0];
    if (cx0 <= 0 && cy0 <= 0 && cx1 >= fw && cy1 >= fh) return null;
    return [cx0, cy0, cx1 - cx0, cy1 - cy0];
  }
  function scissorAround(sc) {
    const [x, y, w, h] = sc;
    return [[0, 0, fw, y], [0, y + h, fw, fh - y - h], [0, y, x, h], [x + w, y, fw - x - w, h]].filter((q) => q[2] > 0 && q[3] > 0);
  }
  function standInOf(b, view, dpr = 1) {
    const sc = scissorOf(b, view, dpr, 0);
    if (sc === null) return 'whole';
    return sc[2] > 0 ? { sc, around: scissorAround(sc) } : null;
  }

  // SPEC 4.8 on a globe: the scissor [x, y, w, h] (device px of the current pane, bottom-left origin, padded by pad)
  // of the image on the sphere of a w-box b, seen through MVP from eye; null when no scissor can be promised (the
  // image may reach the far side or the silhouette) or none is needed (it covers the pane); [0, 0, 0, 0] when it misses
  // the pane. The box's four sides (circles on the sphere, under the conjugate lift) are lifted and projected,
  // subdivided until consecutive screen points are under 2 px apart. Every boundary point must face the eye (by a
  // margin), and the sphere's point farthest from the eye must lie outside the box: then the box's image is a disc
  // inside the visible hemisphere, whose projection is bounded by its projected boundary
  function globeScissorOf(b, MVP, eye, pad = 4) {
    if (!b || ![b.x0, b.x1, b.y0, b.y1].every(Number.isFinite) || b.x1 < b.x0 || b.y1 < b.y0) return null;
    const E = Math.hypot(eye[0], eye[1], eye[2]);
    if (!(E > 1.0001)) return null;
    const F = [-eye[0] / E, -eye[1] / E, -eye[2] / E];
    if (F[2] < 1 - 1e-9) {
      const fx = F[0] / (1 - F[2]), fy = -F[1] / (1 - F[2]);
      if (fx >= b.x0 && fx <= b.x1 && fy >= b.y0 && fy <= b.y1) return null;
    }
    const lift = (x, y) => {
      const q = x * x + y * y;
      if (q > 1) { const iq = 1 / q; return [2 * x * iq / (1 + iq), -2 * y * iq / (1 + iq), (1 - iq) / (1 + iq)]; }
      return [2 * x / (q + 1), -2 * y / (q + 1), (q - 1) / (q + 1)];
    };
    const at = (x, y) => {
      const p = lift(x, y), v = [eye[0] - p[0], eye[1] - p[1], eye[2] - p[2]];
      if (!((v[0] * p[0] + v[1] * p[1] + v[2] * p[2]) > 0.02 * Math.hypot(v[0], v[1], v[2]))) return null;
      const c = M4.apply(MVP, p);
      if (!(c[3] > 1e-6)) return null;
      return [(c[0] / c[3] * 0.5 + 0.5) * fw, (c[1] / c[3] * 0.5 + 0.5) * fh];
    };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, n = 0;
    const add = (q) => { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; };
    for (const [ax, ay, bx, by] of [[b.x0, b.y0, b.x1, b.y0], [b.x1, b.y0, b.x1, b.y1], [b.x1, b.y1, b.x0, b.y1], [b.x0, b.y1, b.x0, b.y0]]) {
      const P = (t) => at(ax + (bx - ax) * t, ay + (by - ay) * t);
      const qa = P(0), qb = P(1);
      if (!qa || !qb) return null;
      add(qa); add(qb);
      const stack = /** @type {any[][]} */ ([[0, 1, qa, qb, 0]]);
      while (stack.length) {
        const [ta, tb, sa, sb, d] = stack.pop();
        if (Math.hypot(sb[0] - sa[0], sb[1] - sa[1]) <= 2 || d >= 14) continue;
        if (++n > 4096) return null;
        const tm = 0.5 * (ta + tb), sm = P(tm);
        if (!sm) return null;
        add(sm);
        stack.push([ta, tm, sa, sm, d + 1], [tm, tb, sm, sb, d + 1]);
      }
    }
    const cx0 = Math.max(0, Math.floor(x0) - pad), cy0 = Math.max(0, Math.floor(y0) - pad);
    const cx1 = Math.min(fw, Math.ceil(x1) + pad), cy1 = Math.min(fh, Math.ceil(y1) + pad);
    if (cx1 <= cx0 || cy1 <= cy0) return [0, 0, 0, 0];
    if (cx0 <= 0 && cy0 <= 0 && cx1 >= fw && cy1 >= fh) return null;
    return [cx0, cy0, cx1 - cx0, cy1 - cy0];
  }
  // st: {map, mode ('image'|'color'), cam, style, sectors, grid, colors:{plane, gridMajor, axis, ink, accent?},
  //      regions:[{res, st} | {inv, fwd: [{res, st}], onResult}], lines:[{res, st}], plane:bool, probe:{w}, dpr,
  //      pre:{map, targets, halo?, haloA?, wGrid?} (drawPreimage over the globe)}
  // A region entry with inv is an exact image (SPEC 4.6, 10.3): drawInverse's st (viewKind 'globe' and this frame's
  // camera are added here, and the scissor of inv.globeBox, a w-box of the image, when one can be promised), drawn at
  // its place in the list, so inverse and forward shapes interleave in list order; when it is not drawn ('pending',
  // 'error') its forward draws fwd stand in, at the same place. onResult(res) reports the outcome to the app.
  // map, and the maps of regions and lines, may be homotopies (mode 1 / 2 at t; without a cacheKey they are evaluated
  // into per-resource scratch textures, so playback adds no cache entries)
  function drawSphere(st) {
    if (!ok) return null;
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_depth_cmd.js) api._depthAgain.frames counts the globe's frames, apart from the passes below
    if (api._depthAgain) api._depthAgain.frames = (api._depthAgain.frames || 0) + 1;
    // TEST-HOOK
    const { MVP, eye } = camera(st.cam, fw, fh);
    // (every pass on the globe gets this frame's camera and its key light: globeLight)
    const sph = { MVP, eye, key: globeKey(st.cam) };
    const c = st.colors || {};
    const plane = col3(c.plane, col3(st.shell, '#FCFDFD'));
    const dark = lum(plane) < 0.18;
    const gridMajor = col3(c.gridMajor, dark ? '#21404F' : '#B5D4E0');
    const axis = col3(c.axis, col3(st.ink, dark ? '#94A8B3' : '#2E3D47'));
    const accent = col3(c.accent, dark ? '#52B7D3' : '#0A6A87');
    const dpr = st.dpr || Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    const phase = st.mode === 'color';
    // (st.standIn: the colour globe's stand-in while sphereP links, {nx, ny, w}: standInTexture's grid, over longitude and latitude)
    let P = program(phase ? 'sphereP' : 'sphere', st.map);
    const standIn = !P && phase && !!st.standIn && !!(P = program('sphereStandIn'));
    if (phase && P && !standIn) standInRelease();
    // st.maskRegions: the steps view's Inside regions on the globe, in this frame: the globe's depth alone, then
    // these regions write the frame's alpha (and st.maskPre's passes, the regions of later planes pulled back: drawPreimage's
    // st without view, their fills opaque), then the globe draws its colour alone over them, kept where the alpha is;
    // st.maskOver's passes (their layer: the band, under Inside regions) are drawn over the colour kept
    const masked = !!(P && st.maskRegions && keepInAlpha(true));
    // (a mask that cannot draw yet draws nothing: never the colour over the whole globe)
    if (st.maskRegions && !masked) { resetState(); return null; }
    if (masked) {
      colorMask(false, false, false, false);
      use(P, st.map); uM4(P, 'uMVP', MVP); u3(P, 'uEye', eye);
      const g = sphere();
      gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
      writeMask(false, true);
      gl.depthMask(false);
      sphereRegions(st.maskRegions, sph, MVP, eye);
      for (const pr of st.maskPre || []) drawPreimage(Object.assign({}, pr, { sphere: sph, dpr, view: null }));
      gl.depthMask(true);
      writeMask(true, false);
    }
    if (P) {
      use(P, st.map);
      uM4(P, 'uMVP', MVP);
      u3(P, 'uEye', eye);
      dcUniforms(P, { style: st.style, sectors: st.sectors, grid: st.grid, plane, ink: c.ink, dark }, dpr);
      if (standIn) standInTexture(st.standIn);
      u3(P, 'uPlaneCol', plane);
      u3(P, 'uGridMaj', gridMajor);
      u3(P, 'uAxisCol', axis);
      sphereNetUniforms(P, st.net, gridMajor);
      globeLight(P, sph);
      const g = sphere();
      gl.disable(gl.BLEND);
      gl.bindVertexArray(g.vao);
      gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
      gl.enable(gl.BLEND);
    }
    // st.carried: the steps view's carried colour over the globe (drawCarriedGlobe's st), in the same mask; then
    // the globe's depth again, which the passes below are tested against. st.carriedCopies, before it: [{carried,
    // around(draw)}], the other sheets' carried colour, each drawn inside its around (the chain on that copy's sheets,
    // svOnSheets), a later one over an earlier one and st.carried over them all (each draw clears the depth). A copy
    // leaves out the pixels st.carried covers (copyCover, 06-carry-globe-mask.js)
    const cm = st.carried ? cmNow : null;
    let copies = P && st.carried ? st.carriedCopies || [] : [], cut = null;
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_carried_mac_cmd.js) api._carriedCopies = {off, scissor, drawn: 0}: off leaves the copies out;
    // scissor draws them in a 1 px scissor, so their vertex stage runs and almost no fragment does; drawn counts the
    // copies the frames drew
    if (api._carriedCopies) {
      if (api._carriedCopies.off) copies = [];
      if (api._carriedCopies.scissor && copies.length) cut = { on: gl.isEnabled(gl.SCISSOR_TEST), box: scissorBox().slice() };
      api._carriedCopies.drawn += copies.length;
    }
    if (cut) { gl.enable(gl.SCISSOR_TEST); setScissor(0, 0, 1, 1); }
    // TEST-HOOK
    const cover = copies.length ? copyCover(st.carried, sph) : null;
    for (const cp of copies) cp.around(() => drawCarriedGlobe(Object.assign({ dpr, net: st.net, gridMajor, cover }, cp.carried), sph));
    // TEST-HOOK (dropped from the published page by build.py)
    if (cut) { setScissor(...cut.box); if (!cut.on) gl.disable(gl.SCISSOR_TEST); }
    // TEST-HOOK
    const carried = !!(P && st.carried && drawCarriedGlobe(Object.assign({ dpr, net: st.net, gridMajor }, st.carried), sph));
    // (the globe's depth again by its depth-only program, sphereDepth: the same vertex stage as P and no colour; P with
    // its colour writes off while that program links, which a frame does not wait for)
    if (carried) {
      let D = getProg('sphereDepth', cur, true) || P;
      // TEST-HOOK (dropped from the published page by build.py)
      // (test/steps_sphere_depth_cmd.js) api._depthAgain = {P, skip, twice, depth: 0, colour: 0, skipped: 0}: P draws the pass
      // with P, skip leaves it out (a control: the passes after it are then tested against the carried colour's depth); depth,
      // colour and skipped count the passes drawn by sphereDepth, drawn by P and left out; twice counts the frame's pass
      // twice, as a pass drawn twice in one frame (a control for the suite's one pass a frame)
      if (api._depthAgain) { if (api._depthAgain.P) D = P; if (api._depthAgain.skip) D = null; const k = !D ? 'skipped' : D === P ? 'colour' : 'depth'; api._depthAgain[k] += api._depthAgain.twice ? 2 : 1; }
      // TEST-HOOK
      if (D) {
        colorMask(false, false, false, false);
        use(D, st.map); uM4(D, 'uMVP', MVP);
        gl.depthFunc(gl.LEQUAL);
        const g = sphere();
        gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
        colorMask(cm[0], cm[1], cm[2], cm[3]);
      }
    }
    // st.pre: target preimages over the globe (drawPreimage's st without view: {map, targets, halo, haloA, wGrid}), or a
    // list of them, one per map (the shapes of each later plane)
    if (P) for (const pr of Array.isArray(st.pre) ? st.pre : st.pre ? [st.pre] : []) drawPreimage(Object.assign({}, pr, { sphere: sph, dpr, view: null }));
    // lifted regions and their edges: tested against the globe, never against each other (a casing written to
    // depth would otherwise hide parts of its own stroke)
    gl.depthMask(false);
    sphereRegions(st.regions || [], sph, MVP, eye);
    for (const l of st.lines || []) drawLines(l.res, Object.assign({}, l.st, { sphere: sph }));
    // st.post: drawPreimage passes over everything drawn so far (the targets on the w-globe and a draft, each
    // exact per pixel through the identity map)
    for (const q of st.post || []) if (q && P) drawPreimage(Object.assign({}, q, { sphere: sph, dpr, view: null }));
    // equatorial plane, depth-clipped so the sphere sits half through it
    if (st.plane) {
      const Dp = program('disc');
      if (Dp) {
        use(Dp);
        uM4(Dp, 'uMVP', MVP);
        u1f(Dp, 'uR', 2.4);
        u1f(Dp, 'uDpr', dpr);
        u3(Dp, 'uPlaneCol', plane);
        u3(Dp, 'uAxisCol', axis);
        u3(Dp, 'uMinor', gridMajor); u3(Dp, 'uMed', gridMajor); u3(Dp, 'uMajor', gridMajor);
        gl.bindVertexArray(empty());
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindVertexArray(null);
      }
      // projection ray N -> sphere point -> plane point
      const pw = st.probe && st.probe.w;
      if (pw) {
        const x = pw[0] ?? pw.re ?? pw.x, y = pw[1] ?? pw.im ?? pw.y;
        if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x, y) < 1e6) {
          const q = x * x + y * y;
          // (the conjugate lift: the plane point of the projection ray is (x, -y, 0))
          const S = [2 * x / (q + 1), -2 * y / (q + 1), (q - 1) / (q + 1)], N = [0, 0, 1], Pl = [x, -y, 0];
          const hw = 0.5 * dpr;
          // N, S and Pl are collinear: one segment from N to the farther of the two
          const far = q < 1 ? S : Pl;
          drawMarks(MVP, [segM(N, far, hw), dotM(N, 2.5 * dpr), dotM(S, 2.5 * dpr), dotM(Pl, 2.5 * dpr)], accent, 1, { xray: true });
        }
      }
    }
    // (Inside regions: the colour is kept inside the mask first, so the silhouette over it is drawn at the mask's alpha:
    // inside the regions it lies over the colour, as in a frame with no mask, and outside them it is the regions' globe's)
    if (masked) { writeMask(true, true); keepInAlpha(); for (const pr of st.maskOver || []) drawPreimage(Object.assign({}, pr, { sphere: sph, dpr, view: null })); }
    // silhouette: the circle of tangency seen from the eye, 1.25 px axis at 50%
    const D2 = eye[0] * eye[0] + eye[1] * eye[1] + eye[2] * eye[2];
    if (D2 > 1.0001) {
      const D = Math.sqrt(D2), e = eye.map((x) => x / D);
      const ctr = eye.map((x) => x / D2), rho = Math.sqrt(1 - 1 / D2);
      const up = Math.abs(e[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      let u = [up[1] * e[2] - up[2] * e[1], up[2] * e[0] - up[0] * e[2], up[0] * e[1] - up[1] * e[0]];
      const ul = Math.hypot(...u); u = u.map((x) => x / ul);
      const w = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
      const pt = (t) => [0, 1, 2].map((k) => ctr[k] + rho * (Math.cos(t) * u[k] + Math.sin(t) * w[k]));
      const sil = [];
      for (let i = 0; i < 160; i++) sil.push(segM(pt(2 * Math.PI * i / 160), pt(2 * Math.PI * (i + 1) / 160), 0.625 * dpr));
      if (masked) gl.blendFuncSeparate(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
      drawMarks(MVP, sil, axis, 0.5, { once: true });   // last: it writes depth
      if (masked) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    resetState();
    return { MVP, eye, key: sph.key, carried };
  }
  // lifted regions on the globe (drawSphere's st.regions, or its mask's): an exact image's inverse pass over the globe's
  // triangles, or its forward meshes while that pass cannot draw; tested against the globe's depth, never written. A
  // region with around(draw) is drawn inside it (the steps view's sheet copies: the chain on that copy's sheets while
  // its pass draws, svOnSheets); a later region is drawn over an earlier one
  function sphereRegions(list, sph, MVP, eye) {
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_holes_cmd.js) api._holes.probe: the frame's list drawn by holesProbe, the mask's way and
    // painter's, not on the canvas
    if (api._holes && api._holes.probe && !holesProbing) {
      holesProbing = true;
      const on = api.globeHoles;
      holesProbe(api._holes.probe, () => sphereHoles(list, sph, MVP, eye), () => { api.globeHoles = false; sphereRegions(list, sph, MVP, eye); api.globeHoles = on; });
      holesProbing = false;
      return;
    }
    // TEST-HOOK
    if (sphereHoles(list, sph, MVP, eye)) return;
    for (const r of list) {
      if (r.around) { r.around(() => sphereRegions([Object.assign({}, r, { around: null })], sph, MVP, eye)); continue; }
      if (r.inv) {
        const res = sphereInv(r, sph, MVP, eye);
        gl.depthMask(false);
        if (r.onResult) r.onResult(res);
        if (res === 'drawn') continue;
        for (const f of r.fwd || []) { if (f.pre) drawPreMapped(f.pre, Object.assign({}, f.st, { sphere: sph })); else drawRegion(f.res, Object.assign({}, f.st, { sphere: sph })); }
        continue;
      }
      if (r.pre) { drawPreMapped(r.pre, Object.assign({}, r.st, { sphere: sph })); continue; }
      drawRegion(r.res, Object.assign({}, r.st, { sphere: sph }));
    }
  }
  // a region record's inverse pass over the globe (drawInverse's result; 'error' when it threw, told to r.onError)
  function sphereInv(r, sph, MVP, eye) {
    try {
      const sc = r.inv.globeBox ? globeScissorOf(r.inv.globeBox, MVP, eye, 4) : null;
      return drawInverse(Object.assign({}, r.inv, { viewKind: 'globe', sphere: sph, scissor: sc }));
    } catch (err) { if (r.onError) r.onError(err); return 'error'; }
  }
  // The hole mask (#3501), behind api.globeHoles (off: llvmpipe runs the stencil test after the shader, where it is
  // slower): the steps view's sheet copies (records with around) under the principal sheet's record (the one without),
  // all drawn by the inverse pass, are shaded only where the principal sheet is not opaque, the picture of the list in
  // order:
  //  1. the principal sheet's pass into a pane-sized target with the globe's depth, unblended, cleared to (1, 0, 0, 0),
  //     which no pass writes (a pixel left so is one the pass does not rasterise);
  //  2. the stencil 1 where every texel within HOLE_ERODE px is opaque (alpha 1, at least 254.5 / 255: a translucent
  //     pixel shows the copies through it, so a layer under full opacity marks nothing), by the globe's own triangles
  //     tested as the pass is, one value a pixel to all its samples (alpha-to-coverage and the sample coverage off: they
  //     would mask the stencil's writes per sample);
  //  3. the copies where the stencil is not 1. Their programs neither discard nor write depth, so a driver may run the
  //     test before the shader: a copy then costs its pixels under the principal sheet's holes alone;
  //  4. the principal sheet's own pass over them, as in the list's order (a composite of the target would miss the
  //     pixels the canvas shades once per triangle).
  // It draws the principal sheet twice: it pays where the copies cost more than that pass. Not taken (false: the caller
  // draws the list in order), and holesWhy says why: 'off' (the switch), 'list' (no copies, another principal record or
  // a record without an inverse pass), 'rept' (a record with a REPT op: its walk discards), 'mask' (a write mask on),
  // 'stencil' (the stencil test on: the mask clears the stencil), 'programs' (the mask's or the depth's program not
  // linked), 'target' (its target not complete), 'pending' (the principal sheet's pass did not draw). What it changes for
  // the target and the mask is set again as the caller held it (holeState, holeBack) before the copies, so that the
  // copies' and the principal sheet's passes start from the state painter's order gives them.
  // (HOLE_ERODE: the canvas's samples are covered fully only one pixel inside the single-sample target's silhouette of
  // the principal sheet: a pixel the target holds opaque at its edge, or where two of the globe's triangles shade it,
  // can have samples the principal sheet does not cover, which must show the copies under it as painter's order does)
  const HOLE_ERODE = 1;
  let holesWhy = null;
  function sphereHoles(list, sph, MVP, eye) {
    const own = list.filter((r) => !r.around);
    holesWhy = !api.globeHoles ? 'off' : own.length !== 1 || own.length === list.length || !list.every((r) => r.inv && r.inv.plan) ? 'list'
      : list.some((r) => r.inv.plan.ops.some((o) => o.kind === 'REPT')) ? 'rept' : cmNow.some((c) => !c) ? 'mask'
      : gl.isEnabled(gl.STENCIL_TEST) ? 'stencil' : null;
    if (holesWhy) return false;
    const H = program('sphereHole'), D = getProg('sphereDepth', cur, true);
    if (!H || !D) { holesWhy = 'programs'; return false; }
    const prior = holeState(), T = holeTarget(fw, fh, prior.fb);
    if (!T) { holeBack(prior); holesWhy = 'target'; return false; }
    const r0 = own[0], x0 = vpX, y0 = vpY, g = sphere();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo); gl.viewport(0, 0, fw, fh); gl.disable(gl.SCISSOR_TEST);
    vpX = 0; vpY = 0;
    gl.clearColor(1, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    colorMask(false, false, false, false);
    use(D); uM4(D, 'uMVP', MVP);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
    colorMask(true, true, true, true);
    gl.depthMask(false); gl.disable(gl.BLEND);
    const res = sphereInv(r0, sph, MVP, eye);
    vpX = x0; vpY = y0;
    holeBack(prior);
    if (res !== 'drawn') { holesWhy = 'pending'; return false; }
    // (the mask: the globe's triangles over the pane, tested against the globe's depth as drawInverse's globe pass is)
    gl.clearStencil(0); gl.stencilMask(0xff); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    colorMask(false, false, false, false);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.disable(gl.SAMPLE_COVERAGE);
    let erode = HOLE_ERODE;
    // TEST-HOOK (dropped from the published page by build.py)
    // (test/steps_sphere_holes_cmd.js) api._holes: all, every pixel marked (the copies left out wholly), or erode, another
    // erosion (0: the seam's control); count, the pixels the mask marks (marked: read back from the target, the erosion
    // applied as the pass applies it); a2c, whether alpha-to-coverage or the sample coverage was on as the mask was marked
    if (api._holes) {
      if (api._holes.all) erode = -1; else if (api._holes.erode != null) erode = api._holes.erode;
      api._holes.a2c = gl.isEnabled(gl.SAMPLE_ALPHA_TO_COVERAGE) || gl.isEnabled(gl.SAMPLE_COVERAGE);
      if (api._holes.count) api._holes.marked = holeMarked(T, erode, prior.fb);
    }
    // TEST-HOOK
    use(H); uM4(H, 'uMVP', MVP); u2f(H, 'uHoleOff', prior.view[0], prior.view[1]); u1i(H, 'uHoleErode', erode);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, T.tex); u1i(H, 'uHole', 7);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    colorMask(true, true, true, true);
    holeBack(prior);
    for (const r of list) {
      if (r === r0) continue;
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.NOTEQUAL, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      r.around(() => {
        const rc = sphereInv(r, sph, MVP, eye);
        gl.depthMask(false);
        if (r.onResult) r.onResult(rc);
        if (rc !== 'drawn') for (const f of r.fwd || []) { if (f.pre) drawPreMapped(f.pre, Object.assign({}, f.st, { sphere: sph })); else drawRegion(f.res, Object.assign({}, f.st, { sphere: sph })); }
      });
      // TEST-HOOK (dropped from the published page by build.py)
      // (test/steps_sphere_holes_cmd.js) api._holes = {drawn, lost}: the frames the mask drew, and the copies after which
      // the stencil test was found off
      if (api._holes && !gl.isEnabled(gl.STENCIL_TEST)) api._holes.lost++;
      // TEST-HOOK
    }
    gl.disable(gl.STENCIL_TEST);
    const own0 = sphereInv(r0, sph, MVP, eye);
    gl.depthMask(false);
    if (r0.onResult) r0.onResult(own0);
    // TEST-HOOK (dropped from the published page by build.py)
    if (api._holes) api._holes.drawn++;
    // TEST-HOOK
    return true;
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // the pixels sphereHoles' mask marks in its target T at erosion e (read back: the suite's count, never a frame's); fb,
  // the framebuffer bound again after it
  function holeMarked(T, e, fb) {
    const px = new Uint8Array(T.w * T.h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbo); gl.readPixels(0, 0, T.w, T.h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const full = (x, y) => { const i = 4 * (Math.min(T.h - 1, Math.max(0, y)) * T.w + Math.min(T.w - 1, Math.max(0, x))); return !(px[i] === 255 && px[i + 3] === 0) && px[i + 3] >= 255; };
    let n = 0;
    for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
      let all = true;
      for (let j = -e; j <= e && all; j++) for (let i = -e; i <= e && all; i++) all = full(x + i, y + j);
      if (all) n++;
    }
    return n;
  }
  // holesProbe(P, f, g): f, sphereHoles, then g, the list in painter's order, each called with a state no frame holds:
  // a framebuffer of the pane's size (and 3 x 5 more) with depth and stencil, the viewport moved by (3, 5), the scissor
  // on, the blend off, alpha-to-coverage and the sample coverage on, unit 3 active and a texture on unit 7. P.took and
  // P.why: what f returned and holesWhy; P.set: the parts of the state the probe changed from the caller's; P.moved: the
  // parts f left otherwise than g does. The caller's state is set again after them
  let holesProbing = false;
  function holesProbe(P, f, g) {
    const snap = holeState;
    const differ = (A, B) => Object.keys(A).filter((k) => (k === 'fb' || k === 'tex7' ? A[k] !== B[k] : JSON.stringify(A[k]) !== JSON.stringify(B[k])));
    const was = snap(), x = vpX, y = vpY;
    const fbo = gl.createFramebuffer(), rc = gl.createRenderbuffer(), rd = gl.createRenderbuffer(), tex = gl.createTexture();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, fw + 3, fh + 5);
    gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, fw + 3, fh + 5);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rd);
    const oddState = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clearStencil(0); gl.depthMask(true); gl.stencilMask(0xff);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.viewport(3, 5, fw, fh); vpX = 3; vpY = 5;
      gl.enable(gl.SCISSOR_TEST); setScissor(4, 6, fw - 2, fh - 2);
      gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.SAMPLE_COVERAGE);
      gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE3);
      return snap();
    };
    const odd = oddState();
    P.took = f(); P.why = holesWhy;
    const masked = snap();
    oddState(); g();
    P.set = differ(was, odd); P.moved = differ(masked, snap());
    gl.bindFramebuffer(gl.FRAMEBUFFER, was.fb); gl.viewport(...was.view); vpX = x; vpY = y;
    if (was.sc) { gl.enable(gl.SCISSOR_TEST); setScissor(...was.sc); } else gl.disable(gl.SCISSOR_TEST);
    for (const [cap, v] of [[gl.BLEND, was.blend], [gl.SAMPLE_ALPHA_TO_COVERAGE, was.a2c], [gl.SAMPLE_COVERAGE, was.cov], [gl.STENCIL_TEST, false]]) if (v) gl.enable(cap); else gl.disable(cap);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, was.tex7); gl.activeTexture(was.at);
    gl.deleteFramebuffer(fbo); gl.deleteRenderbuffer(rc); gl.deleteRenderbuffer(rd); gl.deleteTexture(tex);
  }
  // TEST-HOOK
  // the state sphereHoles changes, as the caller holds it, and holeBack, which sets it so again: the framebuffer and
  // viewport, the scissor, the blend (its function the mask leaves as it is), alpha-to-coverage and the sample coverage,
  // the active texture unit and unit 7's texture. All of them are read from the client's own state, without waiting on
  // the GPU process (the scissor box as setScissor last set it: a read of SCISSOR_BOX waits, as BLEND_SRC_RGB does)
  function holeState() {
    const at = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE7);
    const tex7 = gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.activeTexture(at);
    return {
      fb: gl.getParameter(gl.FRAMEBUFFER_BINDING), view: Array.from(gl.getParameter(gl.VIEWPORT)), sc: gl.isEnabled(gl.SCISSOR_TEST) ? scissorBox().slice() : null,
      blend: gl.isEnabled(gl.BLEND), a2c: gl.isEnabled(gl.SAMPLE_ALPHA_TO_COVERAGE), cov: gl.isEnabled(gl.SAMPLE_COVERAGE), at, tex7,
    };
  }
  function holeBack(s) {
    const on = (cap, v) => (v ? gl.enable(cap) : gl.disable(cap));
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fb); gl.viewport(s.view[0], s.view[1], s.view[2], s.view[3]);
    on(gl.SCISSOR_TEST, !!s.sc); if (s.sc) setScissor(s.sc[0], s.sc[1], s.sc[2], s.sc[3]);
    on(gl.BLEND, s.blend); on(gl.SAMPLE_ALPHA_TO_COVERAGE, s.a2c); on(gl.SAMPLE_COVERAGE, s.cov);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, s.tex7); gl.activeTexture(s.at);
  }
  // sphereHoles' target: the pane's size, RGBA8 with a depth buffer (the globe's, for the principal sheet's pass), or
  // null when it is not complete (holeT.bad: not made again at that size); fb, the framebuffer bound again after it
  let holeT = null;
  function holeTarget(w, h, fb) {
    if (holeT && holeT.w === w && holeT.h === h) return holeT.bad ? null : holeT;
    if (holeT && !holeT.bad) { gl.deleteTexture(holeT.tex); gl.deleteRenderbuffer(holeT.rb); gl.deleteFramebuffer(holeT.fbo); }
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const rb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    const good = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (!good) { gl.deleteTexture(tex); gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(fbo); holeT = { bad: true, w, h }; return null; }
    holeT = { tex, rb, fbo, w, h };
    return holeT;
  }

  // =================================================================================================================
  // Exact images: the inverse renderer (SPEC 4.2-4.5, 4.7, 4.8, 10.12)
  // =================================================================================================================
