// The steps view's glide of Γ by its series-reversion table (#1937, build plan PR 4b; 03-glide-rev.js), which replaces
// Newton's method (NEWT) for the glides Inside regions; Everywhere keeps the carried mesh:
// - Γ alone, Everywhere, at a window 9.4 × 8 about −0.5: no table is asked for, none is warmed or in use, and the
//   glide's frames at u = 0.25, 0.5 and 0.75 take the carried mesh, as before (Everywhere under a Newton inverse);
// - Γ with a disc (r 0.9 about 0, steps_glide_inverse_cmd's Γ scene), Inside regions: a table is built in the worker,
//   warmed, and taken into use (__cmwGlideRev: one in use, nothing failed); the frames at u = 0.25, 0.5 and 0.75 match
//   the CPU reference (test/lib/held_frames.js's GI_REF: at a grid of pixels w the front point z of plane z with H_u(z)
//   = w, by Newton's method from seeds over the window, coloured as plane z's parked frame colours z) away from the
//   colour lines, more than 6 levels off in a channel on at most 0.2 % of the pixels (the exact images' tolerance,
//   steps_glide_inverse_cmd); the frames at u = 0.25 and 0.5 are drawn by the inverse pass with Γ's REV op between its
//   two affine maps (AFF, REV, AFF), and with REV off (__cmwGlideRev({ off: true })) by what the seed check chooses
//   (#3478): Newton's op, seeded about the disc alone, misses the disc's points from t 0.6, so the carried meshes,
//   the same as REV's within that tolerance;
// - zoomed in ten times to a window 0.94 × 0.8 about 0.5i, which the disc reaches past: the table built for it holds
//   the disc's box in S (Inside regions a frame's preimages are the disc's points, wherever they lie), and its frames
//   at u = 0.9 and 0.99 are REV's, matching the CPU reference within that tolerance (plane z parked at a view that
//   holds the disc colours it); with REV off they are the carried meshes', as the seed check chooses (Newton's
//   method misses the disc's points at t 0.75 and 0.9 there);
// - zoomed out four times, past the table's guard: the table in use no longer covers the view, and one for the new view
//   is asked for, which fits the GPU (its S is the disc's box and the zoom's centre, not the window's) and is taken into use
//   at once (Γ's REV programs are linked): the frame held at u = 0.5 is the table's, with no frame by Newton's method
//   before it, and matches the CPU reference within that tolerance;
// - held at u = 0.9 while the view's table is built (the build held by the hook), zoomed out to s 30 and zoomed in to s 13500
//   (150 times, past what the table in use serves), each followed by a pan of 30 px, zoomed out 3 times by the wheel over
//   the plane, and zoomed out and panned past the guard of the build under way (the wait goes on with the one asked for
//   after it): the frame drawn meanwhile is the colour layer of the frame from before the zoom where the camera puts it,
//   its shapes within it where the table's frame draws them (paper or colour, within 2 px: at most 2 % otherwise, where
//   that frame left unmoved reads at least 8 %); no NEWT roots pass is drawn from the zoom to the end of the hand-over, a
//   fade over at least two falling frames;
//   zoomed in 10 times (and 100 times at the disc's rim), no wait: the table in use draws the frames while the view's is
//   built, so the colouring's lines are as crisp as the table's frame has them (#2921: no pixel of the frame but at most
//   0.05 % differs from the table's by more than 6 levels, where the colour layer scaled up 10 times differs on 1.1 %),
//   with the grid, the outlines, the cuts and the points (#2904) where the table's frame draws them (within 2 px: at most
//   2 % otherwise, where the whole frame from before the zoom scaled to the camera reads at least 30 %); the table in use
//   reports its largest checked error (a share of its tolerance, Reversion's stats.maxErr), the zoom it serves follows (#3053:
//   REV_STALE_PX px of it at most), and with it set to 1 it serves 4 times its scale, so a zoom in 10 times waits; and a table
//   that lands while a glide runs is taken into use once the glide has ended, not under it;
// - the table's index pruned (Reversion's prune, #2901): at s 90 and s 22.5, at u = 0.1 and 0.9, the frame drawn by the
//   pruned table is the unpruned table's (__cmwGlideRev({ prune: false })), byte for byte, both by REV, and the two
//   tables' indexes list different numbers of references (the switch reached the worker: the prune drops cells from
//   leaves and its splits copy lists into new ones, so the number goes either way);
// - a disc of radius 0.05 at s 30, held at u = 0.5 from the page's start, before the seed check is done: the carried
//   meshes draw the frame until the first table, warmed, is taken into use, and that frame fades out over the table's
//   over at least two frames (no one-frame
//   swap); the table's S holds the disc's box grown by at least a pixel's preimage spread (√(2/s) + 4/s), not a share of
//   the disc, so its rim keeps its coverage, and the glide is REV's; with REV off, Newton's (its seeds find the disc's
//   points: the seed check keeps its path, #3478);
// - z + 3 then Γ, with the disc, Inside regions: Γ is the second step, whose input plane is not z, where the regions'
//   box is: its glide keeps Newton's method (its seeds find the disc's points: the seed check, #3478), and no table is
//   asked for; pressed before that check is done (the warm-up at rest off), its glide is the carried meshes', and stays
//   so to its end once the check ends mid-glide (__cmwSteps({ seedRun })); pressed again after, Newton's method;
// - Γ with the disc of radius 0.9, Inside regions, on a page of its own: the first glide after the page's load (its
//   table in use) and the first after a zoom in 10 times about 0.5i (pressed as the view changes: the press waits for
//   the view's table) each draw at least two frames strictly between the planes, none taking more than FIRST_FRAME_MS
//   (its GLR.blit, which waits for the GPU's frame), and no NEWT roots pass, the table in use blending below the zoom's
//   t0 (its hook's blend): below t0 its frames are the table's, through the BLEND, so the press compiles no program of
//   Newton's method, whose compile in a frame would hold the page past the glide's time: z, then w₁ (#2901).
// Each wait is for a condition: a frame drawn (its programs ready, none linking or pending), the plane at rest with its
// glides made ready (invWarm), a table landed or asked for.
// The thread is set directly (__cmwSteps({ x })). A command file for a CDP daemon (test/cdp_kit README); CI runs it in
// the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { GI_REF } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ready = () => settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" && !!window.GLR && !!document.querySelector("#svStrip")' });
const HELP = `window.__gi = window.__gi || {};
window.__giGrab = () => { const cv = document.querySelector('#canvasL'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const g = c.getContext('2d'); g.drawImage(cv, 0, 0); return { W: c.width, H: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; };
window.__giDiffN = (A, B, tol) => { let n = 0; for (let i = 0; i < A.d.length; i += 4) for (let c = 0; c < 3; c++) if (Math.abs(A.d[i + c] - B.d[i + c]) > tol) { n++; break; } return n; };
window.__giSmooth = (A, B) => { const q = __pxDiff(A.d, B.d, { W: A.W, H: A.H, tol: 6, step: 3, edge: [3, 3], away: 12 }); return { n: q.n, over: +q.frac.toFixed(5) }; };
${GI_REF}
1`;
// (a frame drawn: its programs linked and warm, none linking or pending; a held frame keeps moving true, test/cdp_kit README)
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
// the frame at thread place x once one was drawn there by the inverse pass, and its record (ops: the kinds inverted)
const at = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9 && g.path === 'inverse'; })() && ${DRAWN}` });
  return ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops } : null; })()');
};
// the frame at thread place x, held, once one was drawn there by whichever path (the carried meshes' with their fix-up,
// __cmwSvFixed), and its record
const held = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(${Math.floor(x)} + g.u - ${x}) < 1e-9; })() && __cmwSvFixed() && ${DRAWN}` });
  return ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops } : null; })()');
};
const park = async (k) => {
  await ev(`__cmwSteps({ park: ${k} }), 1`);
  await settled({ max: 120000, until: `__cmwSteps().x === ${k} && !__cmwSteps().moving && __cmwSteps().invWarm && ${DRAWN}` });
};
// the REV frames at thread places us, then REV off: the frames the seed check chooses there (the carried meshes'), each
// the same as REV's away from the lines
// (the seed check's reasons, #3478: its answer, and a press before it was known)
const SEED_MISS = /^a region whose points the Newton op's seeds miss/, SEED_WAIT = /^a region whose points the Newton op's seeds are not yet checked/;
const revNewt = async (tag, us) => {
  const rev = {};
  for (const u of us) {
    const g = await at(u);
    await ev(`window.__gi.rev[${JSON.stringify(tag + u)}] = __giGrab(), 1`);
    rev[u] = g;
    ok(`${tag} at u = ${u}: drawn by the inverse pass with Γ's REV op between its affine maps`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
  }
  await ev('__cmwGlideRev({ off: true }), 1');
  await park(0);
  for (const u of us) {
    const g = await held(u);
    const d = await ev(`__giSmooth(window.__gi.rev[${JSON.stringify(tag + u)}], __giGrab())`);
    info[`${tag} u ${u}`] = { rev: rev[u], off: g, d };
    ok(`${tag} and REV off, at u = ${u}: the carried meshes, as the seed check chooses (#3478)`, !!g && g.path === 'mesh' && SEED_MISS.test(g.reason || ''), g);
    ok(`${tag} at u = ${u}: the REV frame is the carried meshes' frame away from the lines (> 6 on <= 0.2 %)`, d.n > 10000 && d.over <= 0.002, d);
  }
  await ev('__cmwGlideRev({ off: false }), 1');
  await park(0);
};
// (Γ's REV op between its affine maps, after the BLEND that mixes its preimage with the pixel below the zoom's t0: the
// identity from t0 on, #2901)
const REV_OPS = 'BLEND,AFF,REV,AFF';
// (the NEWT roots passes drawn for a frame on the page or ahead of it, not a warm job's: window.__newtN, counted from
// GLR.newtRoots once per page)
const NEWT_COUNT = `(() => { if (!GLR.__newtWrapped) { const o = GLR.newtRoots; GLR.newtRoots = function (st) { const r = o.apply(this, arguments); if (r && r.state === 'drawn' && !(st && st.warm)) window.__newtN = (window.__newtN || 0) + 1; return r; }; GLR.__newtWrapped = true; } window.__newtN = 0; return 1; })()`;

await view(1440, 900, false, false);
// ---- Γ alone, Everywhere: the carried mesh, as before, and no table ----
{
  const ns = 'grevA' + Date.now();
  await loadView('steps', ns, { shapes: [], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(`__cmwSteps({ bare: true, scope: 'all' }), 1`);
  await park(0);
  for (const u of [0.25, 0.5, 0.75]) {
    await ev(`__cmwSteps({ x: ${u} }), 1`);
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${u}) < 1e-9; })()` });
    const g = info[`all u ${u}`] = await ev('(() => { const g = __cmwSteps().glide; return g ? { path: g.path, reason: g.reason, ops: g.ops } : null; })()');
    ok(`Γ Everywhere at u = ${u}: the carried mesh, as before`, !!g && g.path === 'mesh', g);
  }
  await park(0);
  const t = info.allTable = await ev('__cmwGlideRev()');
  ok('Γ Everywhere: no table is asked for, warmed or in use', !t.cur && !t.warm && !t.busy && !t.failed.length, t);
}
// ---- Γ with a disc: REV, and NEWT with REV off ----
{
  const ns = 'grevD' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ bare: true, scope: 'in' }), 1`);
  await park(0); await ev('window.__gi.p0 = __giGrab(), window.__gi.rev = {}, 1');
  // (the table: asked for by the glides the view makes ready at rest, built in the worker, warmed, then taken into use)
  await settled({ max: 180000, until: '__cmwGlideRev().key > 0' });
  const tab = info.discTable = await ev('__cmwGlideRev()');
  ok('Γ with a disc: a table is built in the worker, warmed and taken into use, and no build failed', tab.key > 0 && !!tab.cur && tab.cur.cells > 100 && !tab.failed.length, tab);
  // (at u = 0.75 the front roots spread past the default seeds' reach: a 16 × 12 grid of seeds, every 6th pixel)
  for (const [u, seeds, step] of [[0.25, null, 3], [0.5, null, 3], [0.75, [16, 12], 6]]) {
    await at(u);
    const r = info[`disc ref u ${u}`] = await ev(`window.__giSeeds = ${JSON.stringify(seeds)}, __giRef(window.__gi.p0, __giGrab(), 6, ${step})`, 300000);
    ok(`Γ with a disc at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 400 && r.over <= 0.002, r);
  }
  await park(0);
  await revNewt('Γ with a disc', [0.25, 0.5]);
  // (zoomed in ten times about 0.5i: the disc reaches past the window's guard, and a table that holds it is built. Its
  // frames' preimages lie across the disc, past the window: their reference colours them from plane z parked at a view
  // that holds the disc, P.v, from seeds over it, and by 1/H_u too, Γ's pole 0 being in the disc)
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: 300 }), 1`);
  await park(0);
  await ev('window.__gi.pw = Object.assign(__giGrab(), { v: { cx: 0, cy: 0, s: 300 } }), 1');
  // (the table before the zoom, read before the view moves, once none is being built or warmed: the park below waits for
  // the glides made ready, which can include the new table landing, warming and being taken into use, and one for this
  // view still landing would end the wait for it)
  await settled({ max: 180000, until: '(() => { const k = __cmwGlideRev(); return !k.busy && !k.warm; })()' });
  const kz = (await ev('__cmwGlideRev()')).key;
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0.5, s: 900 }), 1`);
  await park(0);
  await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${kz} || k.failed.length > 0; })()` });
  await park(0);
  const zt = info.zoomInTable = await ev('__cmwGlideRev()');
  const S = zt.cur && zt.cur.S;
  ok('zoomed in about 0.5i: a table for the view is taken into use, its S holding the disc\'s box', zt.key > 0 && !zt.failed.length && !!S && S.x0 <= -0.9 && S.x1 >= 0.9 && S.y0 <= -0.9 && S.y1 >= 0.9, zt);
  for (const u of [0.9, 0.99]) {
    const g = await at(u);
    const r = await ev(`window.__giSeeds = [16, 12], window.__giRecip = true, __giRef(window.__gi.pw, __giGrab(), 6, 6)`, 300000);
    info[`zoomed in, u ${u}`] = { g, r };
    ok(`Γ with a disc, zoomed in about 0.5i, at u = ${u}: drawn by the inverse pass with Γ's REV op between its affine maps`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
    ok(`Γ with a disc, zoomed in about 0.5i, at u = ${u}: the CPU reference's colours away from the lines (> 6 on <= 0.2 %)`, r.n > 400 && r.over <= 0.002, r);
  }
  // (REV off: the frames the seed check chooses there, the carried meshes', #3478)
  await ev('__cmwGlideRev({ off: true }), 1');
  await park(0);
  for (const u of [0.9, 0.99]) {
    const g = info[`zoomed in, REV off, u ${u}`] = await held(u);
    ok(`Γ with a disc, zoomed in about 0.5i, REV off, at u = ${u}: the carried meshes, as the seed check chooses`, !!g && g.path === 'mesh' && SEED_MISS.test(g.reason || ''), g);
  }
  await ev('window.__giSeeds = null, window.__giRecip = false, __cmwGlideRev({ off: false }), 1');
  await ev(`__cmwSet('srcView', { cx: -0.5, cy: 0, s: 90 }), 1`);
  await park(0);
  await settled({ max: 180000, until: '__cmwGlideRev().key > 0' });
  await park(0);
  // (zoomed out four times: the view leaves the table's guard. Γ's REV programs are linked, so the frame held at u = 0.5
  // keeps the page's while the view's table is built (glideRevAwait), and its first frame is the table's: no frame by
  // Newton's method, which takes seconds there on a software renderer, before it. Each frame's record is noted from the
  // page as it is drawn)
  const k0 = (await ev('__cmwGlideRev()')).key;
  await ev(NEWT_COUNT);
  await ev(`(() => { window.__frs = []; let last = ''; window.__frI = setInterval(() => { const g = __cmwSteps().glide; const k = g ? (g.ops || []).join(',') + '@' + g.u + '@' + g.view.s : '-'; if (k !== last) { window.__frs.push(k); last = k; } }, 10); return 1; })()`);
  const tz = Date.now();
  await ev(`__cmwSet('srcView', { cx: -0.5, cy: 0, s: 22.5 }), 1`);
  const g = await at(0.5);
  const ms = Date.now() - tz, seen = await ev('clearInterval(window.__frI), window.__frs.filter((k) => k.endsWith("@22.5"))'), newt = await ev('window.__newtN');
  const k1 = await ev('__cmwGlideRev()');
  info.zoomOut = { k0, k1, g, seen, newt, ms };
  ok('zoomed out past the guard: a table for the new view is built and taken into use, and the frame held at u = 0.5 is the table\'s, with no NEWT roots pass drawn before it', k0 > 0 && k1.key > 0 && k1.key !== k0 && !k1.failed.length && !!g && (g.ops || []).join(',') === REV_OPS && seen.length > 0 && !seen.some((k) => k.includes('NEWT')) && newt === 0, info.zoomOut);
  await park(0);
  const ko = info.zoomOutTable = await ev('__cmwGlideRev()');
  ok('zoomed out four times: the table for the view is built, fits the GPU and is taken into use, and at rest the glides are made ready again under it (none left queued)', ko.key > 0 && ko.key !== k0 && !ko.failed.length && !!ko.jobs && ko.jobs.warm && ko.jobs.left === 0, ko);
  const go = await at(0.5);
  const ro = await ev(`window.__giSeeds = [16, 12], window.__giRecip = true, __giRef(window.__gi.pw, __giGrab(), 6, 6)`, 300000);
  info['zoomed out, u 0.5'] = { g: go, r: ro };
  ok('Γ with a disc, zoomed out four times, at u = 0.5: drawn by the inverse pass with Γ\'s REV op between its affine maps', !!go && go.path === 'inverse' && (go.ops || []).join(',') === REV_OPS, go);
  ok('Γ with a disc, zoomed out four times, at u = 0.5: the CPU reference\'s colours away from the lines (> 6 on <= 0.2 %)', ro.n > 400 && ro.over <= 0.002, ro);
  await ev('window.__giSeeds = null, window.__giRecip = false, 1');
}
// ---- held at u = 0.9 while the view's table is built, zoomed out and zoomed in: the frame follows the camera ----
// (the build held, __cmwGlideRev({ hold }), so the wait lasts: a zoom, then a pan of 30 px; the frame drawn meanwhile is
// the colour layer of the frame from before the zoom where the camera puts it, which within it matches the table's frame
// once the build is let go, away from the colour lines; that frame takes over through the fade)
{
  const ns = 'grevW' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ bare: true, scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: '__cmwGlideRev().key > 0' });
  await park(0);
  // (within the copy's area of frame A (view a) in frame B (view b), where the shapes lie: each pixel read as the paper
  // (every channel above 236) or as colour, the share of pixels whose reading in one frame has no pixel within 2 px of it
  // that reads the same in the other. The colours themselves are not compared: the carried colour is drawn from the
  // colour plane's view, which follows the camera, so a copy keeps its shapes and not its shading)
  const COPYDIFF = `window.__giCopyDiff = (A, B, a, b) => { const g = __cmwSteps().glide, w = g.w, h = g.h, d = A.W / w, k = b.s / a.s;
    const dx = (w / 2 - (w / 2) * k + (a.cx - b.cx) * b.s) * d, dy = (h / 2 - (h / 2) * k - (a.cy - b.cy) * b.s) * d;
    const x0 = Math.max(4, Math.ceil(dx) + 4), y0 = Math.max(4, Math.ceil(dy) + 4), x1 = Math.min(B.W - 4, Math.floor(dx + B.W * k) - 4), y1 = Math.min(B.H - 4, Math.floor(dy + B.H * k) - 4);
    const paper = (D, x, y) => { const i = 4 * (y * D.W + x); return D.d[i] > 236 && D.d[i + 1] > 236 && D.d[i + 2] > 236; };
    const near = (D, x, y, v) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (paper(D, x + i, y + j) === v) return true; return false; };
    let n = 0, over = 0;
    for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { n++; if (!near(B, x, y, paper(A, x, y)) || !near(A, x, y, paper(B, x, y))) over++; }
    return { n, over: +(over / Math.max(1, n)).toFixed(4) }; }; 1`;
  await ev(COPYDIFF);
  // (the camera moved by the app's view, then a pan; or by the wheel over the plane, a gesture, zooming out 3 times)
  // (and a pan past the guard of the build under way, 0.6 of the window's width: the wait goes on with the build asked for
  // after it; its copy is mostly off the pane, so it is not compared)
  // (each case's bounds [copy at most, frame left unmoved at least]: 2 % and 8 %, read 0 %; zoomed in 150 times, past the 100 the
  // table in use serves (REV_STALE_ZOOM), the wait is the same, its copy not compared: a frame 150 times scaled up reads
  // otherwise on most of its pixels)
  for (const [tag, to, pan, bound] of [['zoomed out', { cx: -0.5, cy: 0, s: 30 }, 30, [0.02, 0.08]], ['zoomed in 150 times', { cx: 1.0686, cy: 0, s: 13500 }, 30, null], ['zoomed out by the wheel', null, 0, [0.02, 0.08]], ['zoomed out and panned past the guard', { cx: -0.5, cy: 0, s: 30 }, 864, null]]) {
    await at(0.9);
    const v0 = await ev('(() => { const v = __cmwSteps().glide.view; return { cx: v.cx, cy: v.cy, s: v.s }; })()');
    const k0 = (await ev('__cmwGlideRev()')).key;
    await ev('window.__gi.before = __giGrab(), 1');
    await ev(NEWT_COUNT);
    await ev('__cmwGlideRev({ hold: true }), 1');
    if (to) await ev(`__cmwSet('srcView', ${JSON.stringify(to)}), 1`);
    else {
      const b = await ev('(() => { const r = document.querySelector("#canvasL").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b[0], y: b[1] });
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b[0], y: b[1], deltaX: 0, deltaY: Math.log(3) / 0.0016 });
    }
    const w1 = await settled({ only: true, max: 60000, until: '__cmwGlideRev().awaiting && __cmwGlideRev().awaitN > 0' });
    let w2 = { ok: true };
    if (to) {
      // (the pan and the count of the waiting frames read in one evaluation: with the build held, the wait draws a frame every
      // 250 ms of its own (revAwaitTimer), so a count read before the pan can be passed by a frame still at the zoom's camera;
      // a frame counted after this one is drawn at the panned camera)
      const n1 = await ev(`__cmwSet('srcView', ${JSON.stringify({ cx: to.cx + pan / to.s, cy: to.cy, s: to.s })}), __cmwGlideRev().awaitN`);
      w2 = await settled({ only: true, max: 60000, until: `__cmwGlideRev().awaiting && __cmwGlideRev().awaitN > ${n1}` });
    }
    await ev('window.__gi.wait = __giGrab(), 1');
    await ev('__cmwGlideRev({ hold: false }), 1');
    await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${k0} && !k.fading && !k.awaiting; })() && ${DRAWN}` });
    // (the camera of the frame grabbed in the wait, the same as the table's frame's: nothing moved it since)
    const panned = await ev('(() => { const v = __cmwSteps().glide.view; return { cx: v.cx, cy: v.cy, s: v.s }; })()');
    const fin = await ev('window.__gi.fin = __giGrab(), 1');
    const r = await ev(`__giCopyDiff(window.__gi.wait, window.__gi.fin, ${JSON.stringify(v0)}, ${JSON.stringify(panned)})`);
    // (the same measure for the frame from before the zoom left where it was: the reading a frame that did not follow the
    // camera gives, which the measure tells apart)
    const still = await ev(`__giCopyDiff(window.__gi.before, window.__gi.fin, ${JSON.stringify(v0)}, ${JSON.stringify(panned)})`);
    const kf = await ev('__cmwGlideRev()'), g = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: g.u, ops: g.ops, s: g.view.s } : null; })()'), newt = await ev('window.__newtN');
    const fa = kf.fade && kf.fade.alphas;
    info[`waiting, ${tag}`] = { v0, to: panned, waits: [w1.ok, w2.ok], r, still, bound, newt, kf, g };
    ok(`held at u = 0.9 and ${tag} while the view's table is built: the frame drawn meanwhile (the first counted after the last camera move) follows the camera, a pan too: within the kept layer its shapes lie where the table's frame draws them, where the frame left unmoved's do not${bound ? ` (<= ${bound[0] * 100} % and >= ${bound[1] * 100} % read otherwise)` : ''}`, w1.ok && w2.ok && (!bound || (r.n > 400 && r.over <= bound[0] && still.over >= bound[1])), info[`waiting, ${tag}`]);
    ok(`held at u = 0.9 and ${tag}: no NEWT roots pass is drawn from the zoom to the end of the hand-over, and the table's frame takes over through the fade, over at least two falling frames`, newt === 0 && !!g && (g.ops || []).join(',') === REV_OPS && !!kf.fade && kf.fade.id === kf.cur.id && Array.isArray(fa) && fa.length >= 2 && fa[0] >= 0.9 && fa.every((a, i) => a > 0 && a <= 1 && (i === 0 || a < fa[i - 1])), info[`waiting, ${tag}`]);
  }
  // (a table that lands while a glide runs waits until it has ended: the build held, a zoom at rest asks for one, a press
  // on ▶ starts the glide to w₁ and the build is let go once it is under way; the table in use is noted from the page
  // every 10 ms)
  await park(0);
  const kg = (await ev('__cmwGlideRev()')).cur.id;
  await ev('__cmwGlideRev({ hold: true }), 1');
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0.3, s: 1200 }), 1`);
  const wb = await settled({ only: true, max: 60000, until: '__cmwGlideRev().busy' });
  await ev(`(() => { window.__tbl = []; window.__tblI = setInterval(() => { const s = __cmwSteps(), k = __cmwGlideRev(); window.__tbl.push([s.moving && s.x > 0 && s.x < 1 ? 1 : 0, k.cur && k.cur.id]); }, 10); return 1; })()`);
  // (the Play gate off for the press: it would wait on the glides made ready, which wait on the held table; the test clock
  // on, 60 ms a frame, so the glide lasts its 7 or so frames whatever they cost, the table in use's (40 times past its
  // scale, REV_STALE_ZOOM) until it ends, and the table lands under it)
  await ev('__cmwSteps({ gate: false, clock: 60 }), __cmwSteps({ go: 1 }); const t = setInterval(() => { const s = __cmwSteps(); if (s.moving && s.x > 0) { clearInterval(t); __cmwGlideRev({ hold: false }); } }, 5); 1');
  await settled({ max: 180000, until: '__cmwSteps().x === 1 && !__cmwSteps().moving' });
  await ev('__cmwSteps({ gate: true, clock: 0 }), 1');
  await settled({ max: 60000, until: `__cmwGlideRev().cur.id !== ${kg}` });
  const tbl = await ev('clearInterval(window.__tblI), window.__tbl'), kl = await ev('__cmwGlideRev()');
  const under = tbl.filter((t) => t[0] === 1), changed = under.filter((t) => t[1] !== under[0][1]).length, id = kl.cur.id;
  // (the hook's own record: the table landed with the glide under way, and was taken in with nothing moving)
  const land = kl.lands.find((x) => x[0] === id), take = kl.takes.find((x) => x[0] === id);
  info.glideLand = { kg, wb: wb.ok, frames: under.length, changed, id, land, take };
  ok('a table that lands while a glide runs is taken into use once the glide has ended, not under it', wb.ok && id !== kg && !!land && land[1] === true && !!take && take[1] === false && changed === 0, info.glideLand);
}
// ---- the fade's record: each frame's opacity as it was drawn ----
// (the page's clock held: the fade's first frame at its start, then one at 399.9 ms of its 400, drawn at an opacity of
// 0.00025, which the record keeps as drawn: a frame in the fade's last 0.2 ms keeps a positive opacity, under 0.0005)
{
  const ns = 'grevF' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ bare: true, scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: '__cmwGlideRev().key > 0' });
  await park(0);
  await at(0.9);
  const k0 = (await ev('__cmwGlideRev()')).key;
  await ev('__cmwGlideRev({ hold: true }), 1');
  await ev(`__cmwSet('srcView', ${JSON.stringify({ cx: -0.5, cy: 0, s: 30 })}), 1`);
  await settled({ only: true, max: 60000, until: '__cmwGlideRev().awaiting && __cmwGlideRev().awaitN > 0' });
  let t0, n1;
  try {
    t0 = await ev('(() => { window.__realNow = performance.now.bind(performance); window.__fake = window.__realNow(); performance.now = () => (window.__fake === null ? window.__realNow() : window.__fake); return window.__fake; })()');
    await ev('__cmwGlideRev({ hold: false }), 1');
    await settled({ only: true, max: 120000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${k0} && !!k.fading && k.fade.alphas.length >= 1; })()` });
    n1 = await ev(`window.__fake = ${t0} + 399.9, __cmwGlideRev().fade.alphas.length`);
    await settled({ only: true, max: 60000, until: `__cmwGlideRev().fade && __cmwGlideRev().fade.alphas.length > ${n1}` });
    await ev(`window.__fake = ${t0} + 500, 1`);
    await settled({ only: true, max: 60000, until: '!__cmwGlideRev().fading' });
  } finally {
    await ev('window.__realNow ? (performance.now = window.__realNow, window.__fake = null, 1) : 1');
  }
  const fade = (await ev('__cmwGlideRev()')).fade, tail = fade ? fade.alphas.slice(n1) : [];
  info.fadeRecord = { n1, fade };
  ok('the fade of the table taking over records the opacity of a frame drawn in its last 0.2 ms as drawn, above 0 (0.00025)', !!fade && tail.length >= 1 && tail.every((a) => a > 0 && a < 0.0005), info.fadeRecord);
}
// ---- held at u = 0.9 and zoomed in 10 times while the view's table is built: the table in use draws it (#2921) ----
// (a page of its own: the pointer never over the pane, so no point's path shows for a hover)
{
  // (held at u = 0.9 and zoomed in 10 times about 0.5i, with the grid, the outlines, the cuts and the points: the table in
  // use, 10 times past its own scale, draws the frame meanwhile, no wait, so the colouring's lines and the strokes lie where
  // the table's frame has them, the strokes within 2 px; the whole frame from before the zoom scaled to the camera, strokes
  // and all (a copy of the page), is the control the measure tells apart. A frame's strokes: the pixels where it differs
  // from the same frame drawn bare)
  const ns = 'grevS' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: `__cmwGlideRev().key > 0 && !__cmwGlideRev().busy && __cmwSteps().invWarm && ${DRAWN}` });
  await ev(`window.__giStrokes = (A, B) => { const m = new Uint8Array(A.W * A.H); for (let i = 0; i < m.length; i++) for (let c = 0; c < 3; c++) if (Math.abs(A.d[4 * i + c] - B.d[4 * i + c]) > 16) { m[i] = 1; break; } return { W: A.W, H: A.H, m }; };
    window.__giScaled = (M, k, dx, dy) => { const m = new Uint8Array(M.W * M.H); for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) { const X = Math.floor((x + 0.5 - dx) / k), Y = Math.floor((y + 0.5 - dy) / k); if (X >= 0 && Y >= 0 && X < M.W && Y < M.H) m[y * M.W + x] = M.m[Y * M.W + X]; } return { W: M.W, H: M.H, m }; };
    window.__giStrokeDiff = (A, B) => { const W = A.W, H = A.H, hit = (M, x, y) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && M.m[Y * W + X]) return true; } return false; };
      let n = 0, over = 0; for (let y = 24; y < H - 24; y++) for (let x = 24; x < W - 24; x++) { const a = A.m[y * W + x], b = B.m[y * W + x]; if (!a && !b) continue; n++; if ((a && !hit(B, x, y)) || (b && !hit(A, x, y))) over++; }
      return { n, over: +(over / Math.max(1, n)).toFixed(4) }; }; 1`);
  // (a frame's strokes, the frame on the page and the same frame drawn bare: wait, the condition a frame drawn after the
  // switch meets) -> whether both switches' frames were drawn
  const strokes = async (name, wait) => {
    await ev(`window.__gi[${JSON.stringify(name + '1')}] = __giGrab(), 1`);
    const n = (await ev('__cmwGlideRev()')).awaitN;
    await ev('__cmwSteps({ bare: true }), 1');
    const a = await settled({ max: 60000, until: wait(n) });
    await ev(`window.__gi[${JSON.stringify(name + '0')}] = __giGrab(), 1`);
    const m = (await ev('__cmwGlideRev()')).awaitN;
    await ev('__cmwSteps({ bare: false }), 1');
    const b = await settled({ max: 60000, until: wait(m) });
    await ev(`window.__gi[${JSON.stringify(name)}] = __giStrokes(window.__gi[${JSON.stringify(name + '1')}], window.__gi[${JSON.stringify(name + '0')}]), 1`);
    return a.ok && b.ok;
  };
  {
    await at(0.9);
    const v0 = await ev('(() => { const v = __cmwSteps().glide.view; return { cx: v.cx, cy: v.cy, s: v.s }; })()');
    const k0 = (await ev('__cmwGlideRev()')).key;
    const sb = await strokes('sb', () => DRAWN);
    await ev(NEWT_COUNT);
    await ev('__cmwGlideRev({ hold: true }), 1');
    const to = { cx: 0, cy: 0.5, s: 900 };
    const c0 = (await ev('__cmwSteps().paths')).chosen;
    await ev(`__cmwSet('srcView', ${JSON.stringify(to)}), 1`);
    // (and the points' paths chosen again for the view, which the wait leaves the page room for, and cross-faded in)
    const w1 = await settled({ only: true, max: 60000, until: `__cmwSteps().glide.view.s === ${to.s} && __cmwSteps().paths.chosen > ${c0} && ${DRAWN}` });
    const fade = await settled({ only: true, max: 60000, until: `__cmwMorphCache().prev === 0 && ${DRAWN}` });
    const sw = await strokes('sw', () => DRAWN);
    const kw = await ev('__cmwGlideRev()');
    await ev('__cmwGlideRev({ hold: false }), 1');
    const landed = await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${k0} && !k.fading && !k.awaiting; })() && ${DRAWN}` });
    const sf = await strokes('sf', () => DRAWN);
    const v1 = await ev('(() => { const v = __cmwSteps().glide.view; return { cx: v.cx, cy: v.cy, s: v.s }; })()');
    const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: g.u, ops: g.ops, w: g.w, h: g.h } : null; })()');
    const live = await ev('__giStrokeDiff(window.__gi.sw, window.__gi.sf)');
    const copy = await ev(`(() => { const a = ${JSON.stringify(v0)}, b = ${JSON.stringify(v1)}, M = window.__gi.sb, d = M.W / ${g.w}, k = b.s / a.s, w = ${g.w}, h = ${g.h};
      return __giStrokeDiff(__giScaled(M, k, (w / 2 - (w / 2) * k + (a.cx - b.cx) * b.s) * d, (h / 2 - (h / 2) * k - (a.cy - b.cy) * b.s) * d), window.__gi.sf); })()`);
    const kf = await ev('__cmwGlideRev()'), newt = await ev('window.__newtN');
    // (every wait met: the frames each grab and the bare switches asked for, and the view's own table, not k0's, landed)
    const waits = { w1: w1.ok, fade: fade.ok, sb, sw, landed: landed.ok, sf, newKey: kf.key > 0 && kf.key !== k0 };
    // (the frame drawn meanwhile and the table's, strokes included, differing by more than 6 levels in a channel: the
    // colouring's lines, as soft or as crisp as the layer or the table draws them)
    const nd = await ev('(() => { const A = window.__gi.sw1, B = window.__gi.sf1; return { n: __giDiffN(A, B, 6), of: A.W * A.H }; })()');
    info['waiting with strokes, zoomed in'] = { v0, v1, waits, kw: { key: kw.key, busy: kw.busy, awaiting: kw.awaiting, awaitN: kw.awaitN, awaitWhy: kw.awaitWhy }, k0, live, copy, nd, newt, fade: kf.fade, g };
    ok('held at u = 0.9 and zoomed in 10 times while the view\'s table is built: no wait, the table in use draws the frames, leave the page room to choose the paths of the points for the view, draw no NEWT roots pass, and hand over through the fade', Object.values(waits).every(Boolean) && !kw.awaiting && kw.awaitN === 0 && kw.key === k0 && kw.busy && newt === 0 && !!kf.fade && kf.fade.id === kf.cur.id && !!g && (g.ops || []).join(',') === REV_OPS, info['waiting with strokes, zoomed in']);
    ok('held at u = 0.9 and zoomed in 10 times: the frame drawn meanwhile has the colouring\'s lines as crisp as the table\'s frame has them (#2921: at most 0.05 % of its pixels differ from the table\'s by more than 6 levels, where the colour layer scaled up reads 1.1 %)', nd.of > 100000 && nd.n <= 0.0005 * nd.of, info['waiting with strokes, zoomed in']);
    ok('held at u = 0.9 and zoomed in 10 times, with the strokes: the frame drawn meanwhile has its strokes where the table\'s frame has them (<= 2 % without one within 2 px), where the page\'s frame from before the zoom scaled to the camera reads at least 30 %', Object.values(waits).every(Boolean) && live.n > 2000 && live.over <= 0.02 && copy.over >= 0.3, info['waiting with strokes, zoomed in']);
  }
}
// ---- held at u = 0.9 and zoomed in 100 times at the disc's rim: the most the table in use serves (#2921) ----
{
  const ns = 'grevZ' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: `__cmwGlideRev().key > 0 && !__cmwGlideRev().busy && __cmwSteps().invWarm && ${DRAWN}` });
  await at(0.9);
  const k0 = (await ev('__cmwGlideRev()')).key;
  // (the table in use reports its largest checked error, and the zoom it serves follows: at most REV_STALE_ZOOM, and REV_STALE_PX
  // px of that error at the zoom; the 100 times below are within it)
  const cur0 = (await ev('__cmwGlideRev()')).cur;
  info['table in use, checked error'] = cur0;
  ok('Γ\'s table in use reports its largest checked error, above 0 and at most 1 of its tolerance, and serves 100 times its scale', !!cur0 && cur0.maxErr > 0 && cur0.maxErr <= 1 && cur0.staleZoom >= 100 && 9000 <= cur0.scale * cur0.staleZoom, cur0);
  await ev('__cmwGlideRev({ hold: true }), 1');
  // (the view centred on w = Γ(0.9), 1.0686, where the disc's rim and the colouring's lines cross the window)
  await ev(`__cmwSet('srcView', { cx: 1.0686, cy: 0, s: 9000 }), 1`);
  const w = await settled({ only: true, max: 120000, until: `__cmwSteps().glide.view.s === 9000 && ${DRAWN}` });
  const kw = await ev('__cmwGlideRev()');
  await ev('window.__gi.zs = __giGrab(), 1');
  await ev('__cmwGlideRev({ hold: false }), 1');
  const landed = await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${k0} && !k.fading && !k.awaiting; })() && ${DRAWN}` });
  const nd = await ev('(() => { const A = window.__gi.zs, B = __giGrab(); return { n: __giDiffN(A, B, 6), of: A.W * A.H }; })()');
  info['zoomed in 100 times, at the rim'] = { k0, w: w.ok, landed: landed.ok, kw: { key: kw.key, busy: kw.busy, awaiting: kw.awaiting }, nd };
  ok('held at u = 0.9 and zoomed in 100 times at the disc\'s rim: no wait, the table in use draws the frame, which differs from the landed table\'s by more than 6 levels on at most 0.05 % of its pixels', w.ok && landed.ok && !kw.awaiting && kw.key === k0 && kw.busy && nd.of > 100000 && nd.n <= 0.0005 * nd.of, info['zoomed in 100 times, at the rim']);
}
// ---- a table whose checked error is at its tolerance serves little zoom while the view's table is built (#3053) ----
{
  const ns = 'grevM' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(HELP);
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: `__cmwGlideRev().key > 0 && !__cmwGlideRev().busy && __cmwSteps().invWarm && ${DRAWN}` });
  await at(0.9);
  const k0 = (await ev('__cmwGlideRev()')).key;
  // (the checked error set to 1, a cell at its tolerance: the table serves 4 times its scale, REV_STALE_PX / REV_TOL, so a zoom in
  // 10 times, which the table of error 0.04 serves, waits on the kept layer)
  const set = (await ev('__cmwGlideRev({ maxErr: 1, hold: true }).cur')).staleZoom;
  await ev(`__cmwSet('srcView', { cx: 0, cy: 0.5, s: 900 }), 1`);
  const w = await settled({ only: true, max: 60000, until: '__cmwGlideRev().awaiting && __cmwGlideRev().awaitN > 0' });
  const kw = await ev('__cmwGlideRev()');
  await ev('__cmwGlideRev({ hold: false }), 1');
  const landed = await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && k.key !== ${k0} && !k.fading && !k.awaiting; })() && ${DRAWN}` });
  info['checked error at the tolerance'] = { k0, set, w: w.ok, landed: landed.ok, awaiting: kw.awaiting, awaitN: kw.awaitN, key: kw.key };
  ok('a table whose checked error is at its tolerance (maxErr 1) serves 4 times its scale: zoomed in 10 times while the view\'s table is built, the frame waits on the kept layer, and the view\'s table lands', set === 4 && w.ok && kw.awaiting && landed.ok, info['checked error at the tolerance']);
}
// ---- the table's index pruned (#2901): the frames are the unpruned index's, byte for byte ----
// (the frame to hash: DRAWN reads the programs and the frame's status, not the paths figure, whose selection for the view is
// chosen after the frame (its job or its 150 ms wait for stillness, the paths hook's pending) and drawn by the next one, nor a frame
// still queued; a hash read before them is of the frame before)
const IDLE = '(() => { const p = __cmwSteps().paths, q = __cmwRenderQueued(); return (!p.on || (p.ready && !p.pending)) && !q.raf && !q.dirtyL; })()';
// (each index leaf lists only the cells that can hold its values' preimages, Reversion's prune: every value finds the same
// preimages in the same order, so a frame drawn by the pruned table is the one the unpruned table draws. Held at the scene's
// view and zoomed out 4 times, early in the zoom (u = 0.1, where every pixel's value crowds about Γ(2)) and late (u = 0.9))
{
  const ns = 'grevP' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  const hash = () => ev(`(async () => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].map((b) => b.toString(16).padStart(2, '0')).join(''); })()`);
  const got = {};
  for (const [tag, v] of [['s 90', { cx: -0.5, cy: 0, s: 90 }], ['s 22.5', { cx: -0.5, cy: 0, s: 22.5 }]]) {
    for (const prune of [true, false]) {
      await park(0);
      await ev(`__cmwSet('srcView', ${JSON.stringify(v)}), __cmwGlideRev({ prune: ${prune} }), 1`);
      const t = await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && !!k.cur && !k.busy && !k.warm; })() && __cmwSteps().invWarm && ${DRAWN}` });
      for (const u of [0.1, 0.9]) {
        // (the frame at u once nothing is fading in and it is drawn again where it is: a nudge of the thread and back)
        await at(u);
        await at(u + 1e-7);
        const g = await at(u), f = await settled({ max: 60000, until: `!__cmwGlideRev().fading && ${DRAWN} && ${IDLE}` });
        got[`${tag} u ${u} ${prune ? 'pruned' : 'unpruned'}`] = { ok: t.ok && f.ok, asks: (await ev('__cmwRenderQueued().asks')), hash: await hash(), ops: g && (g.ops || []).join(','), refs: (await ev('__cmwGlideRev().cur')).refs };
      }
    }
  }
  await ev('__cmwGlideRev({ prune: true }), 1');
  info.pruned = got;
  for (const tag of ['s 90', 's 22.5']) for (const u of [0.1, 0.9]) {
    const a = got[`${tag} u ${u} pruned`], b = got[`${tag} u ${u} unpruned`];
    ok(`Γ with a disc at ${tag}, u = ${u}: the frame drawn by the table with its index pruned (its index's references are not the unpruned one's in number: the switch reached the worker) is the unpruned table's, byte for byte, both by REV`, a.ok && b.ok && a.ops === REV_OPS && b.ops === REV_OPS && a.refs !== b.refs && a.hash === b.hash, { a, b });
  }
}
// ---- a small disc zoomed out: the table's margin is at least a pixel's preimage spread, not a share of the disc ----
{
  const ns = 'grevE' + Date.now(), c = [0.5, 0.3], r = 0.05, s = 30, m = Math.sqrt(2 / s) + 4 / s;
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c, r, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s } });
  await ready();
  await ev(`__cmwSteps({ bare: true, scope: 'in' }), 1`);
  // (held at u = 0.5 before the page has a table, and before its seed check is done: the carried meshes draw it, #3478.
  // The page's first table, warmed before it is used, is taken into use while the thread is held, and the frame the
  // meshes drew there fades out over the table's over a few frames, not replaced in one)
  const gn = info['small disc first frame'] = await held(0.5);
  await settled({ max: 180000, until: '(() => { const k = __cmwGlideRev(); return (k.key > 0 && !k.fading) || k.failed.length > 0; })()' });
  const kf = info.smallFade = await ev('__cmwGlideRev()'), fz = kf.fade && kf.fade.alphas;
  ok('held at u = 0.5 when the page\'s first table is taken into use: the frame drawn without it fades out over the table\'s, over at least two frames', !!gn && gn.path === 'mesh' && SEED_WAIT.test(gn.reason || '') && !!kf.cur && !!kf.fade && kf.fade.id === kf.cur.id && Array.isArray(fz) && fz.length >= 2 && fz[0] >= 0.9 && fz.every((a, i) => a > 0 && a <= 1 && (i === 0 || a < fz[i - 1])), { gn, kf });
  await park(0);
  const t = info.smallTable = await ev('__cmwGlideRev()');
  const S = t.cur && t.cur.S;
  ok(`a disc of radius ${r} at s ${s}: a table is built and taken into use, its S holding the disc's box grown by √(2/s) + 4/s`, t.key > 0 && !t.failed.length && !!S && S.x0 <= c[0] - r - m && S.x1 >= c[0] + r + m && S.y0 <= c[1] - r - m && S.y1 >= c[1] + r + m, { t, m });
  const g = info['small disc u 0.5'] = await at(0.5);
  ok(`a disc of radius ${r} at s ${s}, at u = 0.5: drawn by the inverse pass with Γ's REV op between its affine maps`, !!g && g.path === 'inverse' && (g.ops || []).join(',') === REV_OPS, g);
  // (REV off: Newton's op, whose seeds find this disc's points at every t the seed check looks at, keeps the glide, #3478)
  await ev('__cmwGlideRev({ off: true }), 1');
  await park(0);
  const gq = info['small disc REV off u 0.5'] = await at(0.5);
  ok(`a disc of radius ${r} at s ${s}, REV off, at u = 0.5: Newton's method (a NEWT op), as the seed check finds its seeds reach the disc`, !!gq && gq.path === 'inverse' && (gq.ops || []).includes('NEWT'), gq);
  await ev('__cmwGlideRev({ off: false }), 1');
}
// ---- z + 3 then Γ, with the disc: Γ is the second step, whose input plane is not z: Newton's method, no table ----
{
  const ns = 'grevS' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'mobius', params: { a: '1', b: '3', c: '0', d: '1' }, on: true }, { type: 'gamma', params: {}, on: true }], srcView: { cx: 2.5, cy: 0, s: 90 } });
  await ready();
  await ev(`__cmwSteps({ bare: true, scope: 'in' }), 1`);
  await park(1);
  for (const x of [1.5, 1.9]) {
    const g = info[`second step x ${x}`] = await at(x);
    ok(`z + 3 then Γ, Γ's glide at u = ${x - 1}: Newton's method (a NEWT op), as before`, !!g && g.b === 2 && g.path === 'inverse' && (g.ops || []).includes('NEWT') && !(g.ops || []).includes('REV'), g);
  }
  await park(1);
  const t = info.secondTable = await ev('__cmwGlideRev()');
  ok('z + 3 then Γ: no table is asked for, warmed or in use', !t.cur && !t.warm && !t.busy && !t.failed.length, t);
}
// ---- z + 3 then Γ, pressed before its seed check is done: the carried meshes through the whole glide (#3478) ----
{
  const ns = 'grevP' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'mobius', params: { a: '1', b: '3', c: '0', d: '1' }, on: true }, { type: 'gamma', params: {}, on: true }], srcView: { cx: 2.5, cy: 0, s: 90 } });
  await ready();
  // (the warm-up at rest off: no job makes the glide ready, its seed check among them)
  await ev(`__cmwSteps({ bare: true, scope: 'in', warmInv: false }), 1`);
  await ev(`__cmwSteps({ park: 1 }), 1`);
  await settled({ max: 120000, until: `__cmwSteps().x === 1 && !__cmwSteps().moving && ${DRAWN}` });
  const wait = (g) => !!g && g.b === 2 && g.path === 'mesh' && SEED_WAIT.test(g.reason || '');
  const a = info['pressed early x 1.5'] = await held(1.5);
  ok('z + 3 then Γ, pressed before its seed check is done, at u = 0.5: the carried meshes, with the reason', wait(a), a);
  // (the check run to its end while the glide is held: its answer, Newton's method, waits for the thread to rest)
  await ev(`__cmwSteps({ seedRun: 2 }), 1`);
  const b = info['pressed early x 1.9'] = await held(1.9);
  ok('z + 3 then Γ, the same glide at u = 0.9 after its check ended: still the carried meshes (no change of path inside one glide)', wait(b), b);
  // (the warm-up on again, and its jobs queued: switching it on queues none)
  await ev(`__cmwSteps({ warmInv: true, prestartInv: 1 }), 1`);
  await park(1);
  const c = info['pressed after x 1.5'] = await at(1.5);
  ok('z + 3 then Γ, pressed again once its check is done: Newton\'s method (a NEWT op)', !!c && c.b === 2 && c.path === 'inverse' && (c.ops || []).includes('NEWT'), c);
}
// ---- the first glide after the page's load and after a zoom in 10 times: frames between the planes, none held long ----
{
  const FIRST_FRAME_MS = 600, ns = 'grevG' + Date.now();
  await loadView('steps', ns, { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
  await ready();
  await ev(`__cmwSteps({ scope: 'in' }), 1`);
  await park(0);
  await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && !k.busy && !k.warm; })() && __cmwSteps().invWarm && ${DRAWN}` });
  await ev(NEWT_COUNT);
  // (the frames drawn from the press to the glide's end: each GLR.blit's end, the thread's place and the blit's own time)
  await ev(`(() => { const o = GLR.blit; window.__fb = null; GLR.blit = function () { const t0 = performance.now(), r = o.apply(this, arguments); if (window.__fb) __fb.push([performance.now(), __cmwSteps().x, performance.now() - t0]); return r; }; return 1; })()`);
  const glide = async (tag, before) => {
    await ev(`(window.__fb = [], window.__newtN = 0, ${before}, __cmwSteps({ go: 1 }), 1)`);
    await settled({ max: 120000, until: '__cmwSteps().x === 1 && !__cmwSteps().moving' });
    const r = info[`first glide, ${tag}`] = await ev(`(() => { const f = __fb, mid = f.filter((q) => q[1] > 0 && q[1] < 1), i0 = f.findIndex((q) => q[1] > 0), gaps = []; for (let i = Math.max(1, i0); i < f.length; i++) gaps.push(f[i][0] - f[i - 1][0]); window.__fb = null; return { frames: f.length, at: f.map((q) => [Math.round(q[0] - f[0][0]), +q[1].toExponential(2), Math.round(q[2])]), mid: mid.length, xs: mid.map((q) => +q[1].toFixed(3)), gap: Math.round(Math.max(0, ...gaps)), long: Math.round(Math.max(0, ...f.map((q) => q[2]))), newt: window.__newtN, ops: (__cmwSteps().glide || {}).ops, blend: (__cmwGlideRev().cur || {}).blend }; })()`);
    ok(`Γ with a disc, the first glide ${tag}: at least two frames strictly between the planes, none taking more than ${FIRST_FRAME_MS} ms, and no NEWT roots pass, the table blending below t0`, r.blend === true && r.mid >= 2 && r.long <= FIRST_FRAME_MS && r.newt === 0, r);
    await park(0);
  };
  await glide('after the page\'s load', '1');
  await glide('after a zoom in 10 times about 0.5i', `__cmwSet('srcView', { cx: 0, cy: 0.5, s: 900 })`);
}
return { pass: !fails.length, fails, info };
