  // ---------------- the colour plot's stand-in while its program links ----------------
  // While the colour plot's program links and nothing else can draw the plot (the chain's first version: a cold load, a
  // shared link, a reload), the plot is drawn from F's values on a grid of the pane: computed here on the CPU (cpuMap of
  // the plot's map) and coloured on the GPU as the plot is (GLR.drawColorPlot's st.standIn). The grid's nodes lie on the
  // pane's CSS pixels, every STANDIN_CELLS px, a level at a time: each level is drawn once it is complete, and the next,
  // twice as fine, takes the nodes it shares with it. The phase globe's program (sphereP) has the same stand-in over
  // a longitude-latitude grid (globeStandIn, GLOBE_STANDIN_NODES: drawSphere's st.standIn), and the Landscape's
  // (landTF and land; with All sheets, landSheetTF and landSheet: the principal branch stands in for the sheets) over a
  // grid of the block's box (landStandIn, LAND_STANDIN_NODES: drawLandscape's st.standIn), in the same job. The Landscape of a carried
  // plane at rest (landCarryStandIn) has the same over plane s's box: each node's place and its value, for the carried draw's programs
  // (landCarryTF, landCarry). A stand-in starts once the plot's program has had nothing to draw
  // for SM_LINKING_MS, so a quick link never computes one, and it runs in idle slices, none while anything moves: each
  // ends before an evaluation as long as the last would pass STANDIN_SLICE ms (the clock read after each), short of the
  // idle drivers' 6 ms by the collector's pause that the evaluations' garbage can bring into a slice. It spends
  // at most STANDIN_BUDGET ms, a budget that applies once the first level (the finest within STANDIN_FIRST_NODES,
  // below) is done (a slow or loaded machine still gets that level) and from the second slice on (the first one's
  // evaluations wait on the JIT, many times as long as later ones): at the end of each slice and before each level,
  // the work left is costed at the time per evaluation measured so far, and a stand-in whose work would not fit
  // stops there, its finest level done still drawn.
  // the plane's levels: the cell of each in CSS px, coarse to fine. The job starts at the finest whose nodes over the pane
  // number at most STANDIN_FIRST_NODES (standInFirst), so the first colour costs about that many evaluations on any pane
  // and a small pane starts finer: a coarse first level shows tile steps and wobbling band edges (against the finished
  // frame on the desk's 848 x 620: 5.4 % of the pixels over 24 levels off at cell 64, 1.6 % at 32, 0.37 % at 16)
  const STANDIN_CELLS = [128, 64, 32, 16, 8, 4], STANDIN_FIRST_NODES = 700;
  // (test hook: the level after which a job stops, __cmwStandInStopAfter)
  let standInStopAfter = Infinity;
  // the phase globe's levels: the nodes across (longitude, the seam's node twice) and up (latitude, pole to pole)
  const GLOBE_STANDIN_NODES = [[33, 17], [65, 33], [129, 65], [257, 129]];
  // the Landscape's levels: the nodes across and up the block's box
  const LAND_STANDIN_NODES = [[33, 33], [65, 65], [129, 129], [257, 257]];
  const STANDIN_SLICE = 3, STANDIN_BUDGET = 250, STANDIN_VISIBLE_SLICES = 12, STANDIN_YIELDS_KEPT = 16;
  // the stand-in of the plot's map in its view: {key, vkey, name (the plot's program; names: the programs the job waits on,
  // else [name]), map, F, globe (the globe's: no view in it), land (the Landscape's: the box), x0, y0, s, w, h, next (the level being evaluated), grid (the finest level done, drawn), prev (the same map's
  // grid in an earlier view, drawn until this one has a level), ms, n (evaluations), slices, firstSlice and maxSlice (ms:
  // the first slice, the longest after it), need (the work as last costed, ms: standInNeed), end (why it stopped:
  // 'done', 'budget', 'error', 'linked'), dead, check and slice (standInRun's)}; null when there is none
  let standInJob = null;
  // the stand-in GLR.drawColorPlot gets with pane's plot of map (renderColor), the plot drawn by program name (color, or
  // the Cauchy style's cauchyF or cauchy: GLR.colorProgName): the finest level done, or null when there is none to draw
  // (the plot's program draws, or has waited less than SM_LINKING_MS; not the screen's left pane). It also tells the LEDs
  // whether the left pane's plot is still waiting on its program (setColourWaiting)
  function colourStandIn(pane, map, name = 'color') {
    const waited = pane === paneL && !offRender && !artMode && !sideDraw ? GLR.bareMs(map, [name]) : 0;
    if (!(waited > SM_LINKING_MS)) { standInStop(); return leftAsked(pane, waited, null); }
    const v = pane.view, vkey = `${v.cx},${v.cy},${v.s},${pane.w},${pane.h}`;
    return leftAsked(pane, waited, standInOf({ vkey, name, map, x0: v.cx - pane.w / (2 * v.s), y0: v.cy - pane.h / (2 * v.s), s: v.s, w: pane.w, h: pane.h }));
  }
  // the stand-in GLR.drawSphere gets with the left pane's colour globe of map (sphereView), drawn by sphereP: as
  // colourStandIn's, over longitude and latitude, whatever the camera
  function globeStandIn(pane, map) {
    const waited = pane === paneL && !offRender && !artMode && !sideDraw ? GLR.bareMs(map, ['sphereP']) : 0;
    if (!(waited > SM_LINKING_MS)) { standInStop(); return null; }
    return standInOf({ vkey: 'globe', name: 'sphereP', map, globe: true });
  }
  // the stand-in GLR.drawLandscape gets with the left pane's Landscape of map over box (landscapeView), drawn by landTF and
  // land: F's values over the box, from which the relief and its colour are drawn while they link. With All sheets (sheeted)
  // it waits on the sheets' programs (landSheetTF, landSheet) and the principal branch stands in for the covering surface
  function landStandIn(pane, map, box, sheeted) {
    const names = sheeted ? ['landSheetTF', 'landSheet'] : ['landTF', 'land'], waited = pane === paneL && !offRender && !artMode && !sideDraw && (map.mode || 0) === 0 ? GLR.bareMs(map, names) : 0;
    if (!(waited > SM_LINKING_MS)) { standInStop(); return null; }
    return standInOf({ vkey: `land|${box.x0},${box.x1},${box.y0},${box.y1}`, name: 'land', names, map, land: box });
  }
  // the stand-in GLR.drawLandscape's carried frame of plane k at rest (carry, svLandRest) would draw while landCarryTF and
  // landCarry link: plane s's grid over its box src, each node's place (carry.map, the glide's map from plane s: q) and its value in
  // the height plane (carry.hmap: w, from which the heights and the colours are drawn), as the carried frame's passes make them
  // from the same maps; only a plane at rest (a glide's frames are held on their plane and the carry changes with every frame), and
  // not with All sheets or copies (their programs differ). The grid {nx, ny, w, q}: node (a, b) at 2 (b nx + a), the box's point
  // a / (nx - 1) across and b / (ny - 1) up; a node whose map is not finite is NaN
  function landCarryStandIn(pane, carry, src) {
    const names = ['landCarryTF', 'landCarry'], waited = pane === paneL && !offRender && !artMode && !sideDraw && carry.rest != null && !S.sheets && !(carry.copies && carry.copies.length) ? GLR.bareMs(carry.map, names) : 0;
    if (!(waited > SM_LINKING_MS)) { standInStop(); return null; }
    return standInOf({ vkey: `carry|${carry.s}|${carry.T}|${carry.hT}|${src.x0},${src.x1},${src.y0},${src.y1}`, name: 'landCarry', names, map: carry.map, hmap: carry.hmap, land: src });
  }
  // the job's grid for what a stand-in is of (key: standInKey, the map and a carried frame's height map; vkey: its view; the fields
  // colourStandIn, globeStandIn, landStandIn and landCarryStandIn give), started when there is none for it: -> the finest level done,
  // else the same map's from an earlier view
  // the key of the maps a job evaluates: the map, and with a carried frame's hmap the height map after it
  const standInKey = (o) => (o.hmap ? `${mapKeyOf(o.map)}|${mapKeyOf(o.hmap)}` : mapKeyOf(o.map));
  function standInOf(o) {
    const key = standInKey(o);
    let j = standInJob;
    if (!j || j.key !== key || j.vkey !== o.vkey || j.name !== o.name) {
      const prev = j && j.key === key && j.name === o.name ? j.grid || j.prev : null;
      standInStop();
      j = standInJob = Object.assign({ key, F: cpuMap(o.map), H: o.hmap ? cpuMap(o.hmap) : null, next: null, grid: null, prev, ms: 0, n: 0, slices: 0, firstSlice: 0, maxSlice: 0, end: null, dead: false,
        t0: performance.now(), firstMs: 0, yields: [], blank: () => !j.grid && !j.prev,
        check: () => (standInKey(o) !== key ? 'dead' : !(GLR.bareMs(o.map, o.names || [o.name]) > 0) ? 'linked' : null), slice: (t0) => standInSlice(j, t0) }, o);
      standInLevel(j, standInFirst(j));
      j.first = { cell: j.next.cell, nodes: j.next.nx * j.next.ny };
      standInRun(j);
    }
    return j.grid || j.prev;
  }
  // the left pane's ask for its plot recorded (colourAsks, colourBlank, the LEDs' colourWaiting) -> its stand-in r
  function leftAsked(pane, waited, r) {
    if (pane === paneL) { colourAsks++; colourBlank = waited > 0 && !r; setColourWaiting(waited > 0); }
    return r;
  }
  // whether the left pane's colour plot is still waiting on its program (the stand-in draws it meanwhile, or soon will): the
  // left LED stays amber until it is done; a change updates the LEDs
  let colourWaiting = false;
  // how many times the left pane's colour plot has asked for its program (colourStandIn), and whether at the last ask it
  // drew nothing (its program still waiting and no stand-in to draw yet): a frame that asked reads colourBlank as its own
  let colourAsks = 0, colourBlank = false;
  function setColourWaiting(on) {
    if (on === colourWaiting) return;
    colourWaiting = on;
    updateLeds();
  }
  const colourPending = () => colourWaiting && lColor();
  function standInStop() {
    if (standInJob) standInJob.dead = true;
    standInJob = null;
  }
  // level li of job j, to evaluate: its nodes over the pane (one past each edge), with those it shares with the level
  // before, every other node across and up, taken from it
  function standInLevel(j, li) {
    const cell = j.globe || j.land ? 0 : STANDIN_CELLS[li], [nx, ny] = standInDims(j, li);
    const w = new Float32Array(2 * nx * ny), q = j.H ? new Float32Array(2 * nx * ny) : null, g = j.grid;
    if (g) {
      for (let b = 0; b < g.ny && 2 * b < ny; b++) {
        for (let a = 0; a < g.nx && 2 * a < nx; a++) {
          const p = 4 * (b * nx + a), r = 2 * (b * g.nx + a);
          w[p] = g.w[r]; w[p + 1] = g.w[r + 1];
          if (q) { q[p] = g.q[r]; q[p + 1] = g.q[r + 1]; }
        }
      }
    }
    j.next = j.globe || j.land ? { nx, ny, w, q, li, cell, reuse: !!g, k: 0 } : { x0: j.x0, y0: j.y0, h: cell / j.s, nx, ny, w, li, cell, reuse: !!g, k: 0 };
  }
  // job j's levels' nodes ([across, up] each; none for the plane's, whose levels are cells of STANDIN_CELLS)
  const standInNodes = (j) => (j.globe ? GLOBE_STANDIN_NODES : j.land ? LAND_STANDIN_NODES : STANDIN_CELLS.map(() => null));
  // the nodes across and up of level li of job j: its list's, or its cells over the pane, one past each edge
  const standInDims = (j, li) => standInNodes(j)[li]
    || [Math.ceil(j.w / STANDIN_CELLS[li]) + 1, Math.ceil(j.h / STANDIN_CELLS[li]) + 1];
  // the level a job starts at: the plane's, the finest whose nodes over the pane (standInDims) are at most
  // STANDIN_FIRST_NODES, the coarsest if none is; the globe's and the Landscape's, the first of their own lists
  function standInFirst(j) {
    if (j.globe || j.land) return 0;
    let li = 0;
    STANDIN_CELLS.forEach((cell, i) => { const [nx, ny] = standInDims(j, i); if (nx * ny <= STANDIN_FIRST_NODES) li = i; });
    return li;
  }
  // the point of the plane that grid node (a, b) of level L is: on the pane, its pixel; on the Landscape, the box's point a / (nx - 1)
  // across and b / (ny - 1) up; on the globe, the point of longitude -pi + 2 pi a / (nx - 1) and latitude
  // -pi / 2 + pi b / (ny - 1), projected from the north pole as the globe's shader does (a node at the pole is far out on the plane)
  function standInPoint(j, L, a, b) {
    if (j.land) return C(j.land.x0 + (j.land.x1 - j.land.x0) * a / (L.nx - 1), j.land.y0 + (j.land.y1 - j.land.y0) * b / (L.ny - 1));
    if (!j.globe) return C(L.x0 + a * L.h, L.y0 + b * L.h);
    if (b === 0) return C(0, 0);
    if (b === L.ny - 1) return C(1e12, 0);
    const lon = -Math.PI + 2 * Math.PI * a / (L.nx - 1), lat = -Math.PI / 2 + Math.PI * b / (L.ny - 1), c = Math.cos(lat), d = 1 - Math.sin(lat);
    return C(c * Math.cos(lon) / d, -c * Math.sin(lon) / d);
  }
  // the nodes of level L still to evaluate from node k on: all of them on the first level, three in four on the others
  // (those that take every other node from the level before, L.reuse)
  const standInLeft = (L, k) => (L.nx * L.ny - k) * (L.reuse ? 0.75 : 1);
  // nothing moves: no interaction (a drag, a tween, a wheel, a slider), no fix-up's motion (fixBusy: the steps view's
  // glide, scrub or play among it), no parked or moving thread (svMoving) and no formula being typed (typingHold)
  const standInStill = () => !(interacting() || fixBusy() || svMoving() || typingHold() > 0);
  // a yield ahead of the background idle work but behind input and rendering (scheduler.postTask's 'user-visible'),
  // else yieldTask's
  const yieldVisible = () => (typeof scheduler !== 'undefined' && scheduler && typeof scheduler.postTask === 'function'
    ? scheduler.postTask(() => {}, { priority: 'user-visible' }) : yieldTask());
  // a stand-in job's idle driver: a slice at a time (j.slice(t0) -> why the job stops, null to go on, or 'rest' to go on
  // after j.rest ms), waiting out any motion between them; j.check() -> why it stops before its next slice ('linked', or
  // 'dead': what it was for is gone, the job then dead with no end), or null. While a colour stand-in's pane has nothing
  // to draw (j.blank: no level, none from an earlier view) and nothing moves, its slices wait at 'user-visible', the
  // first-tier work of a blank pane, so the first level does not queue behind the page's other idle work; at most
  // STANDIN_VISIBLE_SLICES of them, then, and once a level is drawn, at background (j.yields: the priorities, 'v' or 'b',
  // of the first STANDIN_YIELDS_KEPT)
  async function standInRun(j) {
    for (;;) {
      const visible = j.slices < STANDIN_VISIBLE_SLICES && !!j.blank && j.blank() && standInStill();
      if (j.yields && j.yields.length < STANDIN_YIELDS_KEPT) j.yields.push(visible ? 'v' : 'b');
      await (visible ? yieldVisible() : yieldTask());
      while (!j.dead && (interacting() || fixBusy())) await yieldNow(60);
      if (j.dead) return;
      const stop = j.check();
      if (stop === 'dead') { j.dead = true; return; }
      if (stop) { j.end = stop; return; }
      const t0 = performance.now();
      let end;
      try { end = j.slice(t0); } catch (e) { console.error('stand-in', e); end = 'error'; }
      const dt = performance.now() - t0;
      if (j.slices) j.maxSlice = Math.max(j.maxSlice, dt); else j.firstSlice = dt;
      j.ms += dt; j.slices++;
      if (end === 'rest') { j.rests++; await yieldNow(j.rest); continue; }
      if (end) { j.end = end; return; }
    }
  }
  // after an evaluation of job j that ended at t, last ms after the one before it, in a slice begun at t0, with left
  // evaluations still to cost: undefined to go on, else why the slice ends: null when the next evaluation, as long as the
  // last, would end past STANDIN_SLICE ms, 'budget' (from the second slice on) when the work left would not fit budget
  // (j.need: the job's whole work as costed, ms)
  function standInDue(j, t0, last, t, left, budget = STANDIN_BUDGET) {
    if (t - t0 + last < STANDIN_SLICE) return undefined;
    return j.slices && standInNeed(j, j.ms + t - t0, left) > budget ? 'budget' : null;
  }
  // job j's whole work as costed, after spent ms with left evaluations to go, at its time per evaluation so far (kept
  // as j.need)
  const standInNeed = (j, spent, left) => (j.need = spent + left * spent / j.n);
  // one slice of job j, begun at t0: the next level's nodes until standInDue ends it; -> why the job stops, or null to go
  // on. A level done is drawn from the next frame on. The budget (STANDIN_BUDGET) applies once the first level is done
  // (j.grid): the time per evaluation is measured in wall-clock time, so on a slow or loaded machine the first
  // evaluations project the whole work over the budget, which would end the job before its first level and leave the
  // pane with no stand-in at all, though that level costs at most about STANDIN_FIRST_NODES evaluations
  function standInSlice(j, t0) {
    let te = t0;
    for (;;) {
      const L = j.next, n = L.nx * L.ny;
      while (L.k < n) {
        const k = L.k++, a = k % L.nx, b = (k - a) / L.nx;
        if (L.reuse && a % 2 === 0 && b % 2 === 0) continue;
        const p = standInPoint(j, L, a, b);
        // (a carried frame's: the node's value in the height plane in w, its place in q)
        const z = j.H ? j.H(p) : j.F(p);
        L.w[2 * k] = z.re; L.w[2 * k + 1] = z.im;
        if (j.H) { const m = j.F(p); L.q[2 * k] = m.re; L.q[2 * k + 1] = m.im; }
        j.n++;
        const t = performance.now(), due = standInDue(j, t0, t - te, t, standInLeft(L, L.k), j.grid ? STANDIN_BUDGET : Infinity);
        te = t;
        if (due !== undefined) return due;
      }
      if (!j.grid) j.firstMs = performance.now() - j.t0;
      j.grid = L; j.prev = null;
      requestRender('L');
      if (L.li === standInNodes(j).length - 1) return 'done';
      if (L.li >= standInStopAfter) return 'stopped';
      const spent = j.ms + performance.now() - t0;
      standInLevel(j, L.li + 1);
      if (j.slices && standInNeed(j, spent, standInLeft(j.next, 0)) > STANDIN_BUDGET) return 'budget';
    }
  }
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/link_standin_slow_cmd.js) the colour stand-in job's times: t0 (its start, performance.now()), firstMs (from it to
  // its first level, 0 before) and yields (its slices' priorities, standInRun's j.yields)
  /** @type {any} */ (window).__cmwStandInTimes = () => (standInJob ? { t0: standInJob.t0, firstMs: standInJob.firstMs, yields: standInJob.yields.join('') } : null);
  // TEST-HOOK
  // ---------------- the carried colour's stand-in past a colour plane T > 0 ----------------
  // While the carried colour's programs link, a plane at rest past a colour plane T > 0 is drawn from its regions'
  // SphereMeshes (smNeed's 'linking'), each vertex coloured by its source point z's point of plane T, G(z) (cpuMap of the
  // stages 0 to T), as the colour plane colours it: G is computed here, a mesh at a time, in the colour plot's stand-in's
  // slices, and goes to the GPU with the mesh (GLR.setPreW). Nothing is drawn until every mesh has its points, so a mesh
  // whose work does not fit the budget (each mesh's) rests, and goes on once the time since it started, at
  // CARRIED_SHARE of the main thread, pays for the work left, costed again after each slice (a busy CPU, as
  // a driver compiling on every core, makes the costing grow, and a CPU that frees up makes it shrink). A mesh whose
  // work is costed past CARRIED_MAX ms once an eighth of its corners are done gets none (before that, the costing runs
  // far high: the first slice's evaluations wait on the JIT, and the first triangles bring the most new points). G is
  // per vertex, interpolated across each triangle in a form that stands for it there (carriedForm): its polar
  // coordinates, or about a zero or a pole of G, G itself or 1/G. A cut of G that the plane does not share is blurred
  // across its triangles
  // (carriedLost: the jobs that stopped unfinished because their mesh's entry went, test/link_standin_cmd.js's count)
  let carriedJob = null, carriedLost = 0;
  const PRE_ARG = 16 / TAU;   // (the meshes' polar coordinates: (ln |z|, arg z) * PRE_ARG, PAT_PRE's)
  // (a rest lasts until the work fits, at least CARRIED_REST[0] ms and at most CARRIED_REST[1], then a slice costs it again)
  const CARRIED_SHARE = 0.25, CARRIED_MAX = 4000, CARRIED_REST = [100, 2000];
  // (?glpace=ms, tests: the job rests that long after each slice, so a finer mesh is published while its job runs)
  const carriedPace = (() => { try { return Math.max(0, +new URLSearchParams(location.search).get('glpace') || 0); } catch (err) { return 0; } })();
  // whether SphereMesh entry e's mesh carries its points of plane T on the GPU; when not, its job starts (if none runs)
  // or goes on (e.carryW: {key, w, T, preZ, map, job}, set when the job starts with this call's arguments and job, w
  // the points once it is done, null while it runs and for good when it stopped first: past CARRIED_MAX, an error, the
  // program linked). preZ: the mesh keeps the source point itself, not its polar coordinates (graph paper's mesh); map:
  // the plane's map, whose carried colour's program the job ends at
  function carriedW(e, T, preZ, map) {
    const toT = { mode: 0, a: 0, b: T }, key = `${e.key}|${mapKeyOf(toT)}|${preZ ? 1 : 0}`;
    if (!e.res) return false;
    if (e.res.wKey === key) return true;
    if (e.carryW && e.carryW.key === key) return !!e.carryW.w && GLR.setPreW(e.res, e.carryW.w, key);
    const j = carriedJob;
    if (j && !j.end && !j.dead && sm.entries.get(j.e.key) === j.e) return false;
    const n3 = 3 * e.data.n, mapKey = mapKeyOf(toT);
    e.carryW = { key, w: null, T, preZ, map };
    const nj = carriedJob = { key, e, preZ, F: cpuMap(toT), w: new Float32Array(3 * n3), seen: new Map(), tri: [null, null, null], k: 0, n: 0, ms: 0, slices: 0, firstSlice: 0, maxSlice: 0, end: null, dead: false,
      t0: performance.now(), rests: 0, rest: 0, need: 0,
      check: () => {
        if (sm.entries.get(e.key) !== e) { carriedLost++; return 'dead'; }
        return mapKeyOf(toT) !== mapKey ? 'dead' : GLR.linked(['regionPK'], map) ? 'linked' : null;
      },
      slice: (t0) => carriedSlice(nj, t0) };
    e.carryW.job = nj;
    standInRun(nj);
    return false;
  }
  // whether linking SphereMesh entry fine, the finer mesh of coarse's slot (smFor), can take coarse's place: coarse
  // carries no points of a plane past z (none asked for, or its job stopped with none), or fine has its own, whose job
  // this starts (carriedW) once coarse's are done; while coarse's job runs, coarse stays. So the stand-in goes from the
  // coarse mesh to the finer one with no frame drawn without either, and coarse's points are not given up half made
  function carriedFineReady(fine, coarse) {
    const c = coarse.carryW;
    if (!c) return true;
    if (!c.w) return !!(c.job.end || c.job.dead);
    return !!smRes(fine) && carriedW(fine, c.T, c.preZ, c.map);
  }
  // the steps view's stand-in for the carried colour of a still frame while its programs link (lay: the frame's meshes, each {res,
  // pre, e}, sts: their draws' states, T: the colour plane, carry: svCarryStyle's, map: the plane's, ties: the count of sheet ties
  // at the frame's start): false unless every shape is drawn from its SphereMesh. Past the colour plane z (T > 0): the meshes in
  // their points of plane T (carriedW; false in the Cauchy style, whose carried colour has no chain-free program), through the
  // resolve of ties when the frame's sheets can tie, as the meshes' own programs are drawn. At T = 0 the meshes' own program
  // draws the colour itself, but the Cauchy style's carried colour has no chain-free program: its meshes are drawn in the phase
  // of their source points
  function carryStandIn(lay, sts, T, carry, map, ties) {
    if (!lay.length || !lay.every((d) => d.pre)) return false;
    if (T === 0) return !!carry.cauchy && lay.every((d, i) => GLR.drawPreMapped(d.res, Object.assign({}, sts[i], { carry: null, pattern: 'phase', sphN: 16 })));
    if (carry.cauchy || !lay.every((d, i) => d.e && carriedW(d.e, T, sts[i].preZ, map))) return false;
    return carryResolved(() => lay.every((d, i) => GLR.drawPreMapped(d.res, Object.assign({}, sts[i], { carry: Object.assign({}, carry, { w: true }) }))), ties);
  }
  // draw(): the stand-in's draws, through the layers when the opacity is below 1 and their program is linked (each covering sheet
  // composited, as the meshes' own programs are drawn; the stand-in starts no compile of its own) and the resolve of ties when the frame's sheets can tie (ties: their count at the frame's start)
  function carryResolved(draw, ties) {
    const a = svOpacity(), band = ties ? svTieBand() : null;
    let r = a < 0.999 && GLR.carryLayers ? GLR.carryLayers(a, draw, band, ties || 0, true) : null;
    if (r === null && ties) r = GLR.carryResolve(band, draw, ties);
    return r === null ? draw() : r;
  }
  // the source point of a pre-mapped mesh's polar coordinates (px, py) (PAT_PRE's, ln |z| clamped as PRE_SRC's)
  const preSrcOf = (px, py) => { const r = Math.exp(Math.max(-GLR.PRE_LN, Math.min(GLR.PRE_LN, px / PRE_ARG))); return C(r * Math.cos(py / PRE_ARG), r * Math.sin(py / PRE_ARG)); };
  // the source point z = 1/u of a triangle whose P is u (SphereMesh's cart 2: about z = infinity), as PRE_SRC's preInv does
  const preInvOf = (ux, uy) => { const q = ux * ux + uy * uy; return q > 1e-30 ? C(ux / q, -uy / q) : C(1e15, 0); };
  // corner k of a pre-mapped mesh's data D (SphereMesh.publish's), in its triangle t at corner c: its form cm of P (0 the polar
  // coordinates, 1 the source point itself: graph paper's mesh, preZ, and SphereMesh's cart 1 triangles, 2 its reciprocal u: cart 2),
  // id, its source point's key among the mesh's points, and z(), that point
  function preCorner(D, k, preZ) {
    const c = k % 3, t = (k - c) / 3, a = t * 12 + 4 * c, px = D.attr[a + 2], py = D.attr[a + 3], cm = preZ ? 1 : D.cart ? D.cart[t] : 0;
    return { c, t, cm, id: (cm === 2 ? 'u' : cm ? 'z' : 'p') + px + ',' + py, z: () => (cm === 2 ? preInvOf(px, py) : cm ? C(px, py) : preSrcOf(px, py)) };
  }
  // ---------------- the carried colour's stand-in on a glide frame past the colour plane ----------------
  // A glide frame's points move with u, so its stand-in is a linking SphereMesh of a plane at an end of the glide with
  // its source points mapped by the frame's map on the CPU, each once (the colour-plane points carriedW gives the mesh do
  // not depend on u): carriedPos puts them beside the mesh (GLR.setPrePos), once per frame map. A triangle the map
  // stretches past lim (the carried meshes' st.lim: a point the map sends far) is left out, as drawRegion leaves it out.
  // While the frame moves (moving), a mesh whose positions took over CARRIED_POS_MS to map keeps the ones it has (held
  // still until the frame rests). e.posMs: the time its last positions took; carriedPosLast: {n points, ms} of the last
  // positions mapped (the test hook's)
  const CARRIED_POS_MS = 12;
  let carriedPosLast = null;
  // the map F's value at z on the CPU, or NaN where F throws or gives no value (a corner the frame leaves out)
  function cpuAt(F, z) {
    try { return F(z) || C(NaN, NaN); } catch (err) { return C(NaN, NaN); }
  }
  function carriedPos(e, map, preZ, lim, moving) {
    const key = `${mapKeyOf(map)}|${preZ ? 1 : 0}|${lim}`;
    if (!e.res) return false;
    if (e.res.posKey === key || (moving && e.res.posKey && e.posMs > CARRIED_POS_MS)) return true;
    const D = e.data, n3 = 3 * D.n, F = cpuMap(map), pos = new Float32Array(2 * n3), seen = new Map(), o = e.res.org, t0 = performance.now();
    for (let k = 0; k < n3; k++) {
      const q = preCorner(D, k, preZ);
      let w = seen.get(q.id);
      if (!w) { w = cpuAt(F, q.z()); seen.set(q.id, w); }
      pos[2 * k] = w.re - o[0]; pos[2 * k + 1] = w.im - o[1];
      if (q.c !== 2) continue;
      const i = 2 * (k - 2), x0 = pos[i], y0 = pos[i + 1], x1 = pos[i + 2], y1 = pos[i + 3], x2 = pos[i + 4], y2 = pos[i + 5];
      const far = Math.max(Math.hypot(x1 - x0, y1 - y0), Math.hypot(x2 - x1, y2 - y1), Math.hypot(x0 - x2, y0 - y2));
      if (!(far <= lim)) pos.fill(NaN, i, i + 6);
    }
    e.posMs = performance.now() - t0;
    carriedPosLast = { n: seen.size, ms: +e.posMs.toFixed(1) };
    return GLR.setPrePos(e.res, pos, key);
  }
  // the steps view's stand-in for a glide frame past the colour plane while its programs link (shapes: the frame's; map,
  // still: its map and whether it rests at a plane; T: the colour plane; carry, key: svCarryStyle's and the sheet key's; pane;
  // moving: whether the frame is moving; ties: carryStandIn's): the linking SphereMeshes of the end of the glide it is nearer to (the other end when
  // that one is the identity), asked for while the frame's own programs link (smFor's linkOf), their source points mapped by
  // the frame's map (carriedPos) and coloured as a plane at rest is (carriedW: the points of the colour plane, z itself at
  // T = 0), with the program that carries no chain; false unless every shape but a preimage grid has its mesh and its points: a
  // grid not ready is left out and joins once it is. The polar ring has no SphereMesh: the pane's far corners stay bare. None in the Cauchy style, whose carried colour has no chain-free program.
  // Under Inside regions the draws write the frame's alpha too (the colour is kept where alpha is: the regions' mask is drawn by
  // programs that link as the colour's do, and the meshes are the regions' own images)
  function carryGlideStandIn(shapes, map, still, T, carry, key, pane, moving, ties) {
    const ends = still || !map.mode || carry.cauchy ? null : homEnds(normalizeMap(map));
    if (!ends) return false;
    const near = (map.t ?? 0.5) < 0.5 ? 0 : 1, end = isIdentMap(ends[near]) ? ends[1 - near] : ends[near];
    if (isIdentMap(end)) return false;
    const preZ = GLR.PATTERNS[S.pattern] === GLR.PATTERNS.grid, lim = 0.35 * Math.max(pane.w, pane.h) / pane.view.s, pre = [];
    for (const x of shapes) {
      if (x.polar) continue;
      const r = svCarryGPU(x), smd = r ? smFor(x, r, 'SV', 'flat', end, pane, 0, true, map) : null, res = smd && smd.e ? smRes(smd.e) : null;
      // (a preimage grid whose SphereMesh is not built yet is left out: the whole plane's mesh draws the frame as it did before the
      // grid was made, and the grid joins it once its mesh and points are there)
      if (!res) { if (x.pre) continue; return false; }
      pre.push({ x, e: smd.e, res });
    }
    // (the points of each mesh, one job at a time, and its positions: the required shapes' first, so that a preimage grid's job does not
    // hold theirs back; a grid not done yet is left out like its mesh. The meshes are drawn in the shapes' order)
    const ready = new Set();
    for (const d of [...pre.filter((q) => !q.x.pre), ...pre.filter((q) => q.x.pre)]) {
      if (carriedW(d.e, T, preZ, map) && carriedPos(d.e, map, preZ, lim, moving)) ready.add(d);
      else if (!d.x.pre) return false;
    }
    const drawn = pre.filter((d) => ready.has(d)), m = drawn.length;
    if (!m) return false;
    const was = svMaskOn() ? GLR.writeMask(true, true) : null;
    try {
      return carryResolved(() => drawn.every((d, i) => GLR.drawPreMapped(d.res, { map, view: pane.view, dpr: pane.dpr, alpha: 1, pattern: 'carry', cell: 1, lines: false, carry: Object.assign({}, carry, { w: true }), key, depth: m === 1 ? 'only' : i === 0 ? 'first' : i === m - 1 ? 'last' : 'mid', preZ, posed: true })), ties);
    } finally { if (was) GLR.writeMask(was[0], was[1]); }
  }
  // job j's G at source point z, an evaluation: [ln |G| * PRE_ARG, arg G * PRE_ARG, G's real and imaginary parts]; on a
  // pole, ln |G| at PRE_LN, arg 0 and the parts infinite
  function carriedG(j, z) {
    const w = cpuAt(j.F, z);
    j.n++;
    const r = Math.hypot(w.re, w.im);
    return Number.isNaN(r) ? [NaN, NaN, NaN, NaN] : !Number.isFinite(r) ? [GLR.PRE_LN * PRE_ARG, 0, Infinity, Infinity] : [Math.log(Math.max(r, 1e-300)) * PRE_ARG, Math.atan2(w.im, w.re) * PRE_ARG, w.re, w.im];
  }
  // one slice of job j, begun at t0: the mesh's corners in order, each new source point's G evaluated once (corners share
  // points), as (ln |G|, arg G) * PRE_ARG with arg continuous across each triangle, and at a triangle's last corner the
  // form it takes (carriedForm); -> why the job stops, or null to go on
  function carriedSlice(j, t0) {
    const D = j.e.data, n3 = 3 * D.n, turn = 2 * Math.PI * PRE_ARG;
    let te = t0;
    while (j.k < n3) {
      const k = j.k++, q = preCorner(D, k, j.preZ), c = q.c, t = q.t, cm = q.cm;
      let g = j.seen.get(q.id), due;
      if (!g) {
        g = carriedG(j, q.z());
        j.seen.set(q.id, g);
        const tn = performance.now();
        // (the work left at the rate of new points per corner so far, highest at the mesh's start, where a triangle brings
        // up to 3 new points against about 1 in 6 corners over a whole mesh: a mesh near the budget may rest first)
        due = standInDue(j, t0, tn - te, tn, (n3 - j.k) * j.n / j.k, Math.max(STANDIN_BUDGET, CARRIED_SHARE * (tn - j.t0)));
        te = tn;
        if (due === 'budget' && (j.need <= CARRIED_MAX || 8 * j.k < n3)) { j.rest = Math.min(CARRIED_REST[1], Math.max(CARRIED_REST[0], j.need / CARRIED_SHARE - (tn - j.t0))); due = 'rest'; }
        if (due === null && carriedPace) { j.rest = carriedPace; due = 'rest'; }
      }
      const a0 = c ? j.w[3 * (k - c) + 1] : g[1];
      j.w[3 * k] = g[0]; j.w[3 * k + 1] = g[1] + turn * Math.round((a0 - g[1]) / turn); j.w[3 * k + 2] = 0;
      j.tri[c] = g;
      if (c === 2) carriedForm(j, t, cm);
      if (due !== undefined) return due;
    }
    j.e.carryW.w = j.w;
    if (j.e.res) GLR.setPreW(j.e.res, j.w, j.key);
    j.seen = null;
    requestRender('L');
    return 'done';
  }
  // the form triangle t of job j's mesh takes (setPreW's third float), its corners' G in j.tri (carriedG's) and their
  // polar form in j.w: 0, the polar form, unless polar coordinates fail to stand for G across it (SphereMesh.polarMiss:
  // about a zero or a pole of G); then whichever of the polar form, 1 (G itself) and 2 (1/G) lands nearest, on the
  // Riemann sphere, to G at the source point its centroid shows (an evaluation more: the mesh's P interpolated, cm 1 its
  // source points themselves, cm 2 their reciprocals, as the linked program reads them); a corner on a pole of G, 2. Its corners are rewritten
  // in the form it takes
  function carriedForm(j, t, cm) {
    const g = j.tri, w = j.w, o = 9 * t;
    if (g.some((q) => Number.isNaN(q[2]))) return;
    let form = 2;
    if (g.every((q) => Number.isFinite(q[2]))) {
      const lr = (w[o] + w[o + 3] + w[o + 6]) / 3, ar = (w[o + 1] + w[o + 4] + w[o + 7]) / 3;
      if (!SphereMesh.polarMiss(g[0][2], g[0][3], g[1][2], g[1][3], g[2][2], g[2][3], lr, ar)) return;
      const A = j.e.data.attr, mx = (A[t * 12 + 2] + A[t * 12 + 6] + A[t * 12 + 10]) / 3, my = (A[t * 12 + 3] + A[t * 12 + 7] + A[t * 12 + 11]) / 3;
      const gc = carriedG(j, cm === 2 ? preInvOf(mx, my) : cm ? C(mx, my) : preSrcOf(mx, my));
      if (Number.isNaN(gc[2])) return;
      const L = SphereMesh.lift, at = L(gc[2], gc[3], [0, 0, 0]), q = [0, 0, 0];
      const far = (x, y) => { L(x, y, q); return Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]); };
      const pc = preSrcOf(lr, ar), dPolar = far(pc.re, pc.im), dG = far((g[0][2] + g[1][2] + g[2][2]) / 3, (g[0][3] + g[1][3] + g[2][3]) / 3);
      let dInv = Infinity;
      if (g.every((p) => p[2] !== 0 || p[3] !== 0)) {
        const u = g.map((p) => CX.inv(C(p[2], p[3]))), v = CX.inv(C((u[0].re + u[1].re + u[2].re) / 3, (u[0].im + u[1].im + u[2].im) / 3));
        dInv = far(v.re, v.im);
      }
      form = dG <= dInv ? (dG < dPolar ? 1 : 0) : (dInv < dPolar ? 2 : 0);
    }
    // (a triangle from a zero of G to a pole keeps its polar form)
    if (!form || (form === 2 && g.some((p) => p[2] === 0 && p[3] === 0))) return;
    for (let c = 0; c < 3; c++) {
      const p = g[c], r = form === 1 ? C(p[2], p[3]) : Number.isFinite(p[2]) ? CX.inv(C(p[2], p[3])) : C(0, 0);
      w[o + 3 * c] = r.re; w[o + 3 * c + 1] = r.im; w[o + 3 * c + 2] = form;
    }
  }
