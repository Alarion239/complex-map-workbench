// The steps view's waits where programs link in the background and land late, as on a GPU machine (Apple's Metal): each
// program's link reads not complete for LINK_MS after it began (test/lib/late_links.js, installed before every page this
// suite opens), on any back end. A frame drawn while its program links is a stand-in, and every wait below must last
// until the frame drawn with the program:
// - the glide of the partial sums of the exponential (a NEWT step the inverse pass draws, Everywhere, sheets off) held at
//   u = 0.5: the first frame recorded there is the inverse pass's (the glide waits on its first plane for the program its
//   own frame draws with, svLinkHold, of the frame's B class), never the carried mesh's for "inverse pass pending";
// - colour plane 0, plane 1 parked: once __cmwSteps().ready, plane 1 is drawn by the inverse pass (ready counts the
//   chain's programs still linking, those started by a draw included, and the left pane's frame after one lands);
// - Newton's method for z³ − 1 repeated twenty times (a REPT plan, Inside regions), plane 1 parked: once the parked
//   settle is met (ready and the left pane's frame not pending), the REPT draw has composed its picture
//   (__cmwRept({ tileStats }): a composite) and no inverse pass threw (its query program links late too);
// - control: the links were late (__lateLinks: links made, and status polls answered not yet);
// - on a fresh page, colour plane 0, plane 1 parked at once and ready sampled in the page until plane 1 is the inverse
//   pass's: ready never reads true while plane 1 is the carried meshes' stand-in (ready counts the inverse program that
//   plane's frame asked for), nor before the left pane has drawn plane 1 again after a program landed; then at rest,
//   until the app's warm-up has gone through its groups and nothing links: ready stays true (the programs of views no
//   pane shows, the globes' and the Landscape's, are no part of it), no program links twice, and no Landscape program
//   is started in map mode 1 (no pane draws one). Twice: with the warm-up of the glides at rest off (__cmwSteps' warmInv),
//   so that plane 1's inverse program is first asked for by its own frame and lands after the park; and as shipped, the
//   park once that warm-up has linked the glide 0 -> 1's programs at rest: plane 1's first frame is then already the
//   inverse pass's;
// - on a fresh page, the Landscape shown while the warm-up links its programs: from the pane's first frame of it on,
//   they are the pane's (GLR.pending() reads none of them offView) and ready counts them (its programs part is never
//   complete while one of them links);
// - on a fresh page whose idle callbacks run only for their timeout, with no time left (as where every frame takes past
//   its deadline: a software renderer's frames under a held play), ▶ pressed at once from plane 1 of z + 3 then Γ (a
//   Newton step whose poles move with t, Inside regions; Γ the second step, so no table draws its glide): the play waits
//   on plane 1 for the glide's programs, then for its pole tracks, which no idle moment makes (svLinkHold); the frames
//   that hold it make them, so the play reaches plane 2, and every glide frame the inverse pass draws after the hold has
//   the whole tracks' key (none the poles a frame's own search found before them). Its place is polled in the page
//   (__cmwSvX) with no frame asked for; control: those frames made the tracks. Precondition: the seed check (#3478) finds
//   the disc's points at every t, and the glide is the inverse pass's;
// - the gallery's poles of the Gamma function (Γ its first step), ▶ at once on a fresh page with no idle moment: before
//   its table lands the seed check sends the glide to the carried meshes (no inverse frame, no frame making tracks), and
//   the play reaches plane 1; once its table has landed (at rest until it is in use), every glide frame is the table's;
// - on a fresh page with no idle moment for the app's jobs, ▶ pressed on z + 3 then Γ from plane 1 with a frame's pole
//   budget of a microsecond, so that the play stays held for its pole tracks: while nothing changes, the browser's idle
//   callbacks are given time and the left pane draws at most a tenth of the animation frames (the held frame stays on
//   the pane), the frame kept there is the one a frame asked for with no change draws afresh, and once the budget is
//   given back the play reaches plane 2;
// - z + 3 then Γ, its tracks dropped while a play at a fixed clock is past plane 1 with no idle moment, as the clock moves
//   and with the next frame taking no time (as a frame the idle job asks for during a hold): the play is held at a glide
//   frame, and the frame whose own slice makes the tracks whole again, drawn there, has their whole key, as every inverse
//   frame after it (that frame's paths prepared again from the tracks);
// - z + 1/z, then z⁴ + z, on a fresh page whose links land seconds late, ▶ pressed from plane 0: the play goes through the
//   first glide and is held a second time, for the programs of the glide into plane 2; while that hold lasts with
//   nothing changed (the play waiting where it is), the browser's idle callbacks are given time and the left pane draws
//   at most a tenth of the animation frames, and once the links land the play reaches plane 2; a glide from plane 2 to
//   plane 0 on such a page waits for its glides' programs, its thread never going back, and reaches plane 0; and a play
//   put on the globe half way through the first glide and back on the plane past plane 1 never goes back either;
// - exp(sin z) typed over z² + 1, the glide to plane 1 waiting half way for a program its later frames ask for (landing a
//   minute late): it waits where it is (its thread never goes back), the browser's idle callbacks are given time and the
//   left pane draws at most a tenth of the animation frames, › pressed then starts a glide from where it is in its stead
//   (its thread still never goes back), and it ends within seconds of the link landing;
// - the default example, colour plane 0, the glide's program linked, then › pressed with the links from then on landing
//   seconds late: from the landing until plane 1's own programs land, every frame at rest on plane 1 is the inverse
//   pass's by the glide's ops at its end (its last picture), never the carried meshes', then plane 1's own, and those two
//   are one picture within 3 levels; with a region of plane 2 as well, Inside regions (plane 1's own frame is the whole
//   plane's colour kept inside the regions' mask), no frame at rest on plane 1 is the glide's end form;
// - z + 1/z in the Cauchy style, colour plane 0, › pressed: every carried colour's program that links from the example's
//   load until plane 1's own frame is drawn is a Cauchy variant (the glides' warm-up at rest and the glide's wait ask
//   for the programs its frames draw with, and plane 1 at rest asks for its own);
// - on a fresh page, the Landscape shown and the warm-up run to its end: no landTF, land or floor of the chain in
//   another map mode than 0 (the steps view draws them in mode 0 only), and the programs the Landscape's glide draws with
//   linked before ▶;
// - a chain with sheets (z, Möbius, √), the Landscape shown with All sheets off and the warm-up run to its end, then All
//   sheets ticked by its check, or set as a tour step's look sets it: the program that places the sheets under the
//   glide's carry (landCarryPlace) linked before ▶;
// - z + 1/z, then z⁴ + z, on a fresh page whose links land 20 s late, with the Play gate on: ▶, then the main thread stalled
//   for longer than the play lasts in the same task (a link or compile blocking it): the gate starts no play, so the thread
//   stays on plane 0 through the stall, no live region says "Stopped at", and the play's first frame moves it only after the
//   chain has been ready; it reaches plane 2;
// - on a fresh page, the tour's chapter Planes at its step Colour, ready, then on to its step Past the colour plane (which sets
//   the colour plane alone, the plane shown staying): the prestart (svPrestart, read as GLR.prestartCarry calls) runs after the
//   placing, and the glide to plane 2 that the step invites links no inverse program (GLR.profile, the page opened with ?glprof).
// Every other leg switches the Play gate (svplay_gate_cmd.js) off (__cmwSteps({ gate: false })): it waits before any motion
// starts, and those legs watch the hold that follows one.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const names = exampleNames();
// ms a link reads not complete; the waits (ms) for a page, for the chain's programs, for a glide's frame, for a play to
// its end and for the parked plane
const LINK_MS = 2500, READY_MS = 60000, WARM_MS = 120000, FRAME_MS = 120000, PLAY_MS = 120000, PARKED_MS = 60000, TABLE_MS = 180000;
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
// where a hold's ring may start at most (a share of the full ring)
const RING_START_MAX = 0.5;
// the longest a hold's ring may stand full (animation frames): a frame or two (the full ring is painted before ▶ is given back)
const RING_FULL_FRAMES = 4;
const NEWT_EX = 'Partial sums of the exponential', POLES_EX = 'Poles of the Gamma function', GLIDE_U = 0.5;
const { PARKED_DRAWN, GALLERY: REPT_EX, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
// (z + 1/z)
const POLE_EX = 'Cauchy: one circle, three functions';
// a play held with nothing changed: a frame's pole budget (ms) that keeps it held for its tracks, the animation frames it
// is watched over, the idle callbacks given time in them, and the largest share of them the left pane may draw (the
// frames other code asks for: the pane's status notes, the labels once still; the held frames themselves draw none)
const HELD_POLE_MS = 0.001, HELD_TICKS = 60, HELD_IDLE = 20, HELD_SHARE = 0.1;
// the motion's time (ms) each frame adds where a play or a glide has to go through the glides frame by frame
// (__cmwSteps({ clock })), so that no frame of it lands on a plane exactly: only a hold puts the thread there
const PLAY_STEP_MS = 47;
// ms a link reads not complete where a play is to wait for a later glide's programs long enough to be watched, and
// where a glide is to wait half way for a program its later frames ask for
const SECOND_LINK_MS = 15000, LATER_LINK_MS = 60000;
// the gate leg: ms its links read not complete, and the main-thread stall after ▶ (longer than the play's 1800 ms)
const GATE_LINK_MS = 20000, STALL_MS = 2000, GATE_STEP_MS = 300;
// the animation frames in a row the thread of a held motion stays put, and the most ms from a held glide's last link
// landing to its end
const STILL_FRAMES = 3, ENDS_MS = 5000;
// the default example; ms a link reads not complete where the plane a glide lands on waits past the landing for its own
// programs (Direct3D's compiler takes tens of seconds for them, #845); two pictures are one when every channel is within
// LAND_LEVELS levels at all but LAND_SHARE of the pixels (ux's line on #845)
const DEF_EX = 'Strip to disc', LAND_LINK_MS = 10000, LAND_LEVELS = 3, LAND_SHARE = 0.005;
const loaded = 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR';
// (a page whose frames leave no idle moment: each idle callback runs for its timeout, at once when it has none, with no
// time left; the browser's own requestIdleCallback is kept as window.__browserIdle)
const NO_IDLE = 'window.__browserIdle = window.requestIdleCallback.bind(window); window.requestIdleCallback = (f, o) => setTimeout(() => f({ didTimeout: true, timeRemaining: () => 0 }), (o && o.timeout) || 0);';
// a fresh page (its storage namespace ns) with the example ex loaded, sheets off, in scope ('all': Everywhere)
// z + 3 then Γ, the disc of radius 0.9 (G2): on a fresh page, sheets off, the colour layer alone, Inside regions, the Play
// gate off, at rest on plane 1, its glide into plane 2's seed check run to its end there (#3478): that check's answer
// (__cmwSteps().seedOf(2)). SEED_TS_N: the t's the check looks at
const G2 = 'z + 3 then Γ', SEED_TS_N = 5, KEYED_CLOCK_MS = 50;
// (the memo row: the play's place past which plane 2's tracks are dropped, and the seed search's opening, at the tracks'
// steps a frame's slice has made: SV_POLE_K + 1, whole)
const MEMO_X = 1.25, MEMO_OPEN = 65;
const G2_STATE = { v3: true, v4: true, nextId: 50, focus: 0, shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'mobius', params: { a: '1', b: '3', c: '0', d: '1' }, on: true }, { type: 'gamma', params: {}, on: true }], srcView: { cx: 2.5, cy: 0, s: 90 } };
const gammaSecond = async (ns) => {
  await loadView('steps', ns + Date.now(), G2_STATE);
  await settled({ max: READY_MS, until: loaded });
  await adopted();
  await ev(`__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'in', gate: false }), __cmwSteps({ go: 1, now: true }), 1`);
  await settled({ only: true, max: READY_MS, until: '__cmwSvX() === 1 && !__cmwSteps().moving' });
  await ev('__cmwSteps({ seedRun: 2 }), 1');
  return ev('__cmwSteps().seedOf(2)');
};
const example = async (ns, ex, scope) => {
  await go(`${BASE}/test.html?ns=${ns}${Date.now()}&lang=en&view=steps`);
  await settled({ max: READY_MS, until: loaded });
  await ev(`__cmwExample(${names.indexOf(ex)}), 1`);
  await adopted();
  await ev(`__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: '${scope}', gate: false }), 1`);
};
// in the page, from now on: the animation frames, the left pane's frames drawn (GLR.blit into #canvasL), a chain of idle
// callbacks of `idle` (requestIdleCallback, or __browserIdle where NO_IDLE gives the app's none) each with the time it
// was given, and the thread's first places the frames see, counted while __llHeld.count is set; at every frame, the
// thread's moves up and down and the frames in a row it has stayed put (still); __llHeld.grab() reads the left pane
const record = (idle) => ev(`(() => {
  const s = window.__llHeld = { ticks: 0, drawn: 0, idle: 0, withTime: 0, count: false, xs: [], up: 0, down: 0, still: 0, last: __cmwSvX() };
  const blit = GLR.blit, ric = (f) => window.${idle}(f);
  GLR.blit = function (c) { if (s.count && c && c.canvas && c.canvas.id === 'canvasL') s.drawn++; return blit.apply(this, arguments); };
  const tick = () => {
    const x = __cmwSvX();
    if (x > s.last) s.up++; if (x < s.last) s.down++;
    s.still = x === s.last ? s.still + 1 : 0; s.last = x;
    if (s.count) { s.ticks++; if (s.xs.length < 8 && (!s.xs.length || s.xs[s.xs.length - 1] !== x)) s.xs.push(x); }
    if (!s.done) requestAnimationFrame(tick);
  };
  const each = (dl) => { if (s.count) { s.idle++; if (dl.timeRemaining() > 0) s.withTime++; } if (!s.done) ric(each); };
  requestAnimationFrame(tick); ric(each);
  s.grab = () => { const c = document.querySelector('#canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k.getContext('2d').getImageData(0, 0, k.width, k.height).data; };
  return 1; })()`);
// the counts over the next HELD_TICKS animation frames: { wait, got: { ticks, drawn, idle, withTime, xs, x } }
const recorded = async () => {
  await ev('window.__llHeld.count = true, 1');
  const wait = await settled({ only: true, max: PLAY_MS, until: `window.__llHeld.ticks >= ${HELD_TICKS}` });
  const got = await ev('(() => { const s = window.__llHeld; s.count = false; return { ticks: s.ticks, drawn: s.drawn, idle: s.idle, withTime: s.withTime, xs: s.xs, x: __cmwSvX() }; })()');
  return { wait, got };
};
const inj = await installLateLinks(send, LINK_MS);
try {
  await view(1440, 900, false, false);
  logs(true);
  // the partial sums: the glide's first frame at GLIDE_U, then plane 1 parked past colour plane 0
  {
    ok(`${NEWT_EX}, ${POLES_EX} and ${POLE_EX}: the examples are found`, [NEWT_EX, POLES_EX, POLE_EX].every((n) => names.indexOf(n) >= 0), names.length);
    await example('ll', NEWT_EX, 'all');
    const r0 = await settled({ max: WARM_MS, until: '__cmwSteps().ready.ready' });
    await ev('__cmwSteps({ park: 0 }), 1');
    await settled({ max: READY_MS, until: '__cmwSteps().x === 0 && __cmwSteps().ready.ready' });
    await ev(`__cmwSteps({ x: ${GLIDE_U} }), 1`);
    const r1 = await settled({ max: FRAME_MS, until: `(() => { const g = __cmwSteps().glide; return !!g && Math.abs(g.u - ${GLIDE_U}) < 1e-9; })()` });
    const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, reason: g.reason } : null; })()');
    ok(`${NEWT_EX} at u = ${GLIDE_U}: the first frame there is the inverse pass's, not a stand-in`, r1.ok && !!g && g.path === 'inverse' && g.b === 1, { g, wait: r1 });
    await ev('__cmwSteps({ T: 0 }), 1');
    await settled({ max: WARM_MS, until: '__cmwSteps().ready.ready' });
    await ev('__cmwSteps({ park: 1 }), 1');
    const r2 = await settled({ max: READY_MS, until: '__cmwSteps().x === 1 && __cmwSteps().ready.ready' });
    const rest = await ev('JSON.parse(JSON.stringify(__cmwSteps().rest))');
    ok(`${NEWT_EX}, colour plane 0: once ready, the parked plane 1 is drawn by the inverse pass`, r2.ok && !!rest && rest.a === 1 && rest.path === 'inverse', { rest, wait: r2 });
    info.newt = { ready: r0, glide: g, rest };
  }
  // the repeated Newton step, Inside regions, plane 1 parked
  {
    const ex = names.indexOf(REPT_EX);
    ok(`${REPT_EX}: the example is found`, ex >= 0, names.length);
    await go(`${BASE}/test.html?ns=lr${Date.now()}&lang=en&view=steps`);
    await settled({ max: READY_MS, until: loaded });
    await loadGallery(READY_MS);
    await ev('__cmwRept({ tileStats: true })');
    await parkInside(READY_MS);
    const st = await settled({ max: PARKED_MS, until: PARKED_DRAWN });
    const tiles = await ev('__cmwRept({ tileStats: true })');
    const threw = logs(false).map((l) => String(l.m || '')).filter((m) => /inverse pass failed/.test(m)).map((m) => m.slice(0, 200));
    ok(`${REPT_EX}, Inside regions: the parked settle is met within ${PARKED_MS} ms`, st.ok, st.busy);
    ok(`${REPT_EX}, Inside regions: once settled, the REPT draw has composed the parked plane`, !!tiles && tiles.composites >= 1, tiles);
    ok(`${REPT_EX}, Inside regions: no inverse pass threw`, threw.length === 0, threw);
    info.rept = { settle: st, tiles };
  }
  const late = await ev('window.__lateLinks || null');
  ok('control: the links were late (links made, and status polls that found one not complete)', !!late && late.links > 0 && late.early > 0, late);
  info.late = late;
  // the partial sums again on a fresh page, colour plane 0, plane 1 parked at once (its inverse program first asked for
  // by that plane's own frame): from just before the park until plane 1 is the inverse pass's and ready, __cmwSteps() is
  // sampled in the page on every animation frame, every few ms and right after each program of the main panes lands
  // (GLR.onReady, after the app's own handler). No sample may read ready while plane 1 is drawn by the carried meshes
  // (the stand-in while its inverse program links), nor while the left pane has drawn no frame of plane 1 since a
  // program landed (__cmwSteps().rest: the record of the last frame at rest, a new object for each such frame).
  // First with the warm-up of the glides at rest off: it links plane 1's inverse program, which the glide 0 -> 1 draws
  // with, while plane 0 rests, so no program would land after the park. Then as shipped, parked once that warm-up is done
  // (__cmwSteps().invWarm): plane 1's first frame is the inverse pass's (s.first), no stand-in before it
  for (const warm of [false, true]) {
    const tag = warm ? 'as shipped, the glides made ready at rest' : 'the warm-up of the glides off';
    await example('llr', NEWT_EX, 'all');
    if (!warm) await ev('__cmwSteps({ warmInv: false }), 1');
    await settled({ max: WARM_MS, until: '__cmwSteps().ready.ready' });
    await ev('__cmwSteps({ T: 0 }), __cmwSteps({ park: 0 }), 1');
    await settled({ max: READY_MS, until: '__cmwSteps().x === 0 && __cmwSteps().ready.ready' });
    const rw = warm ? await settled({ max: WARM_MS, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0' }) : null;
    if (warm) ok(`${NEWT_EX}, ${tag}: plane 0 rests with its glides made ready`, rw.ok, rw);
    await ev(`(() => {
      const s = window.__llSample = { n: 0, landed: 0, land: null, mesh: [], stale: [], on: true, rest: null, first: null, flips: [], seen: new Map(), relinked: [], twins: [] };
      // (at rest: each program linking is recorded; one that was linked or landed before, linking again, is a relink, and
      // a Landscape program of the chain in map mode 1 is another map mode of a view no pane shows)
      const links = () => {
        const now = new Set(GLR.pending().map((p) => p.id)), short = (id) => id.replace('|' + GLR.chainKey, '');
        for (const id of now) {
          if (s.seen.get(id) === 'linked' && s.relinked.length < 5) s.relinked.push(short(id));
          s.seen.set(id, 'linking');
          if (/^(landTF|land|floor)\\|/.test(id) && /\\|m1(\\||$)/.test(id) && !s.twins.includes(short(id))) s.twins.push(short(id));
        }
        for (const [id, st] of s.seen) if (st === 'linking' && !now.has(id)) s.seen.set(id, 'linked');
      };
      const look = () => {
        const q = __cmwSteps(), r = q.rest;
        s.n++;
        // (the first frame of plane 1 at rest after the park)
        if (!s.first && q.x === 1 && r && r.a === 1) s.first = { path: r.path, reason: r.reason || null };
        // (the rest: from the first sample where plane 1 is the inverse pass's and ready, every program the table holds)
        if (!s.rest && q.ready.ready && q.x === 1 && r && r.a === 1 && r.path === 'inverse') {
          s.rest = { t: performance.now(), links: window.__lateLinks.links };
          for (const p of GLR.landProgs()) s.seen.set(p.slice(0, p.lastIndexOf(' ')), p.endsWith(' pending') ? 'linking' : 'linked');
        }
        if (s.rest) {
          links();
          if (!q.ready.ready && s.flips.length < 5) s.flips.push({ t: Math.round(performance.now() - s.rest.t), parts: JSON.parse(JSON.stringify(q.ready.parts)) });
        }
        if (!q.ready.ready) return;
        const at = { t: Math.round(performance.now()), x: q.x, rest: r && Object.assign({}, r), parts: JSON.parse(JSON.stringify(q.ready.parts)) };
        if (q.x === 1 && r && r.a === 1 && r.path === 'mesh' && s.mesh.length < 5) s.mesh.push(at);
        if (s.land && r === s.land.rest && s.stale.length < 5) s.stale.push(Object.assign(at, { land: s.land.t }));
      };
      const frame = () => { if (s.on) { look(); requestAnimationFrame(frame); } };
      const onReady = GLR.onReady;
      GLR.onReady = (w) => { const r = onReady(w); if (s.on && (!w || w.main)) { s.landed++; const q = __cmwSteps(); s.land = q.x === 1 && q.rest && q.rest.a === 1 ? { t: Math.round(performance.now()), rest: q.rest } : null; look(); } return r; };
      s.timer = setInterval(() => { if (s.on) look(); }, 4);
      requestAnimationFrame(frame);
      return 1;
    })()`);
    await ev('__cmwSteps({ park: 1 }), 1');
    const r3 = await settled({ max: WARM_MS, until: '(() => { const q = __cmwSteps(); return q.x === 1 && q.ready.ready && !!q.rest && q.rest.a === 1 && q.rest.path === "inverse"; })()' });
    // (the rest goes on until the warm-up has gone through its groups and nothing links)
    const r4 = await settled({ max: WARM_MS, until: '__cmwWarm().phase === "done" && GLR.pendingLinks === 0' });
    const smp = await ev(`(() => { const s = window.__llSample; s.on = false; clearInterval(s.timer);
      return { n: s.n, landed: s.landed, mesh: s.mesh, stale: s.stale, rest: !!s.rest, first: s.first, flips: s.flips, relinked: s.relinked, twins: s.twins,
        restLinks: s.rest ? window.__lateLinks.links - s.rest.links : null, restMs: s.rest ? Math.round(performance.now() - s.rest.t) : null }; })()`);
    const got = { samples: smp && { n: smp.n, landed: smp.landed, first: smp.first }, wait: r3 };
    ok(`${NEWT_EX}, ${tag}, colour plane 0, plane 1 parked at once: ready never reads true while plane 1 is the carried meshes' stand-in`, r3.ok && !!smp && smp.n > 0 && smp.mesh.length === 0, Object.assign({ mesh: smp && smp.mesh }, got));
    if (!warm) ok(`${NEWT_EX}, ${tag}, colour plane 0, plane 1 parked at once: ready never reads true before the left pane has drawn a frame since a program landed`, r3.ok && !!smp && smp.landed > 0 && smp.stale.length === 0, Object.assign({ stale: smp && smp.stale }, got));
    else ok(`${NEWT_EX}, ${tag}, colour plane 0, plane 1 parked at once: plane 1's first frame is the inverse pass's, and ready never reads true before the left pane has drawn a frame since a program landed`, r3.ok && !!smp && !!smp.first && smp.first.path === 'inverse' && smp.stale.length === 0, Object.assign({ stale: smp && smp.stale }, got));
    const rested = { rest: smp && { links: smp.restLinks, ms: smp.restMs }, wait: r4 };
    ok(`${NEWT_EX}, ${tag}, plane 1 parked: at rest ready stays true while the warm-up links the programs of views no pane shows`, r3.ok && r4.ok && !!smp && smp.rest && smp.flips.length === 0, Object.assign({ flips: smp && smp.flips }, rested));
    ok(`${NEWT_EX}, ${tag}, plane 1 parked: at rest no program links twice`, r4.ok && !!smp && smp.rest && smp.relinked.length === 0, Object.assign({ relinked: smp && smp.relinked }, rested));
    ok(`${NEWT_EX}, ${tag}, plane 1 parked: at rest the warm-up starts no other map mode of the Landscape's programs, which no pane draws`, r4.ok && !!smp && smp.rest && smp.twins.length === 0, Object.assign({ twins: smp && smp.twins }, rested));
    info[warm ? 'parkWarm' : 'park'] = Object.assign({}, got.samples, rested.rest, warm ? { warm: rw } : {});
  }
  // the partial sums on a fresh page while the warm-up links its Landscape programs (a view no pane shows), then the
  // Landscape shown: from the left pane's first frame of it until its programs have landed and ready, sampled in the
  // page as above, no sample may find one of them that links (landTF, land, floor of the chain, in any map mode) set
  // aside as a view's no pane shows, nor ready's programs part complete while one links: they are the pane's now, and
  // what a glide there draws waits for them
  {
    const landLinking = '/^(landTF|land|floor)\\|/.test(p.id) && p.key === GLR.chainKey';
    await example('lll', NEWT_EX, 'all');
    const r5 = await settled({ max: WARM_MS, only: true, until: `GLR.pending().some((p) => ${landLinking})` });
    await ev(`(() => {
      const s = window.__llLand = { n: 0, linking: 0, bad: [], on: true, t0: __cmwPaneStatus('L') ? __cmwPaneStatus('L').t : -1 };
      // (a sample counts once the left pane has drawn since the switch: its frame has asked for the Landscape's programs)
      const look = () => {
        const st = __cmwPaneStatus('L');
        if (!st || !(st.t > s.t0)) return;
        s.n++;
        const linking = GLR.pending().filter((p) => ${landLinking}), land = linking.map((p) => p.id.split('|')[0] + (p.offView ? ' (offView)' : ''));
        if (land.length) s.linking++;
        const q = __cmwSteps(), pr = q.ready.parts.programs;
        if (land.length && (pr && pr.done === pr.total || linking.some((p) => p.offView)) && s.bad.length < 5) s.bad.push({ t: Math.round(performance.now()), land, parts: JSON.parse(JSON.stringify(q.ready.parts)) });
      };
      const frame = () => { if (s.on) { look(); requestAnimationFrame(frame); } };
      const onReady = GLR.onReady;
      GLR.onReady = (w) => { const r = onReady(w); if (s.on) look(); return r; };
      s.timer = setInterval(() => { if (s.on) look(); }, 4);
      requestAnimationFrame(frame);
      __cmwSteps({ surf: 'land' });
      return 1;
    })()`);
    const r6 = await settled({ max: WARM_MS, until: `window.__llLand.n > 0 && __cmwSteps().ready.ready && !GLR.pending().some((p) => ${landLinking})` });
    const smp = await ev('(() => { const s = window.__llLand; s.on = false; clearInterval(s.timer); return { n: s.n, linking: s.linking, bad: s.bad }; })()');
    ok(`${NEWT_EX}, the Landscape shown while the warm-up links its programs: they are the pane's, and ready counts them while one links`, r5.ok && r6.ok && !!smp && smp.linking > 0 && smp.bad.length === 0, { bad: smp && smp.bad, samples: smp && { n: smp.n, linking: smp.linking }, wait: [r5, r6] });
    info.land = smp && { n: smp.n, linking: smp.linking };
  }
  // the glide's inverse frames recorded with the key each was prepared with (prep.sing, GLR.drawInverse's argument) while
  // the thread is past plane a and short of a + 1, then compared, once the play is over, with the whole tracks' key at
  // its place (__cmwSvKey(a + 1, u)); the tracks' steps counted where they are made (__svPathStats: by a frame, by the
  // idle job): { r4, st, keys }. The play's time a frame is KEYED_CLOCK_MS (__cmwSteps({ clock })), so the glide draws
  // a frame at each of many places (17 on llvmpipe) rather than the one a software renderer's wall clock leaves it
  const playKeyed = async (a) => {
    await ev(`(() => { const draw = GLR.drawInverse, rec = window.__llKeys = [];
      GLR.drawInverse = function (o) { const x = __cmwSvX(); if (x > ${a} && x < ${a + 1}) rec.push({ x, sing: o && o.prep ? o.prep.sing.map((p) => [p.re, p.im]) : null }); return draw.apply(this, arguments); };
      return 1; })()`);
    await ev(`globalThis.__svPathStats = {}, __cmwSteps({ clock: ${KEYED_CLOCK_MS} }), __cmwSteps({ play: true }), 1`);
    const r4 = await settled({ only: true, max: PLAY_MS, until: `__cmwSvX() === ${a + 1}` });
    const st = await ev('(() => { const s = globalThis.__svPathStats || {}; globalThis.__svPathStats = null; return { frame: s.poleFrameSteps || 0, idle: s.poleIdleSteps || 0 }; })()');
    const keys = await ev(`(() => { const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) <= 1e-9 * (1 + Math.hypot(q[0], q[1]));
      const out = window.__llKeys.map((f) => { const k = __cmwSvKey(${a + 1}, f.x - ${a}); return { x: f.x, whole: k.tracks.k === k.tracks.of, same: !!f.sing && f.sing.length === k.sing.length && f.sing.every((p) => k.sing.some((q) => near(p, q))), used: f.sing, tracks: k.sing }; });
      return { n: out.length, off: out.filter((f) => !f.whole || !f.same).slice(0, 3) }; })()`);
    return { r4, st, keys };
  };
  // z + 3 then Γ (Γ the second step, a Newton step whose poles move with t, its glide Newton's: a table serves only a
  // chain's first step) on a fresh page with no idle moment, ▶ pressed at once from plane 1 (sheets off, Inside
  // regions): the play is held on plane 1 while the glide's programs link, then while its pole tracks are not made.
  // Precondition (#3478): the seed check, run to its end at rest (__cmwSteps({ seedRun })), finds the disc's points at
  // every t it looks at, and the glide is the inverse pass's, so a scene that drifts onto the carried meshes fails here
  {
    const noIdle = await send('Page.addScriptToEvaluateOnNewDocument', { source: NO_IDLE });
    try {
      const seed = await gammaSecond('llp');
      const { r4, st, keys } = await playKeyed(1);
      const got = { wait: r4, steps: st, x: await ev('__cmwSvX()'), keys, seed };
      ok(`${G2}, ▶ at once with no idle moment, precondition: the seed check finds the disc's points at every t (no miss), and the glide is the inverse pass's`, !!seed && seed.done && !seed.miss && seed.most === 0 && seed.n === SEED_TS_N && keys.n > 0, got);
      ok(`${G2}, ▶ at once with no idle moment: the play reaches plane 2 (the frames that hold it for its pole tracks make them)`, r4.ok, got);
      ok(`${G2}, ▶ at once with no idle moment, control: the frames that held the play made its pole tracks`, st.frame > 0, got);
      ok(`${G2}, ▶ at once with no idle moment: every glide frame the inverse pass draws after the hold has the whole tracks' key`, keys.n > 0 && keys.off.length === 0, got);
      info.play = got;
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noIdle.identifier });
    }
  }
  // z + 3 then Γ, its pole tracks made whole at rest on plane 1, ▶ with no idle moment at KEYED_CLOCK_MS a frame and a
  // frame's pole budget of HELD_POLE_MS; once the play is past MEMO_X its tracks are dropped (__cmwSteps({ dropTracks })),
  // so a frame holds the play at a glide place until frames' own slices make the tracks whole again, the frame's own seed
  // search held shut until then (__cmwSteps({ seedHold: [2, MEMO_OPEN] }): paths prepared before that have no stand-in
  // poles). Twice: as the clock moves (the hold begins a step past the last frame drawn, where the play is held), and with
  // the frame after the drop taking no time (__cmwSteps({ frameStill })), so the hold begins where the last frame was drawn,
  // as a frame the idle job asks for during a hold does: the paths the hold prepares there are the held frames' own, and
  // the frame whose own slice makes the tracks whole draws from them only once they are prepared again from the tracks
  // (71e05ee29's reset of svHomMemo). Either way that frame, at the held place, and every inverse frame after it have the
  // whole tracks' key at their place
  for (const still of [false, true]) {
    const noIdle = await send('Page.addScriptToEvaluateOnNewDocument', { source: NO_IDLE });
    try {
      await gammaSecond(still ? 'llms' : 'llm');
      await ev('__cmwSvKey(2, 0.5, true), 1');
      await ev(`(() => { const draw = GLR.drawInverse, rec = window.__llMemo = [];
        GLR.drawInverse = function (o) { const x = __cmwSvX(); if (window.__llDropped && x > 1 && x < 2) rec.push({ x, h: __cmwSteps().hold, sing: o && o.prep ? o.prep.sing.map((p) => [p.re, p.im]) : null }); return draw.apply(this, arguments); };
        return 1; })()`);
      await ev(`__cmwSteps({ clock: ${KEYED_CLOCK_MS}, poleFrameMs: ${HELD_POLE_MS} }), __cmwSteps({ play: true }), 1`);
      const w0 = await settled({ only: true, max: PLAY_MS, until: `__cmwSvX() > ${MEMO_X}` });
      await ev(`window.__llDropped = true, __cmwSteps({ seedHold: [2, ${MEMO_OPEN}], dropTracks: true${still ? ', frameStill: true' : ''} }), 1`);
      const w = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 2' });
      const f = await ev(`(() => { const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) <= 1e-9 * (1 + Math.hypot(q[0], q[1]));
        const out = window.__llMemo.map((f) => { const k = __cmwSvKey(2, f.x - 1); return { x: f.x, h: f.h, n: f.sing ? f.sing.length : -1, nk: k.sing.length, same: !!f.sing && f.sing.length === k.sing.length && f.sing.every((p) => k.sing.some((q) => near(p, q))) }; });
        const held = out.filter((q) => q.h), drawn = out.filter((q) => !q.h);
        return { held: held.length, at: held.length ? held[0].x : null, first: drawn[0] || null, n: drawn.length, off: drawn.filter((q) => !q.same).slice(0, 3) }; })()`);
      const got = { waits: { w0, w }, frames: f };
      ok(`${G2}, its tracks dropped mid-glide with no idle moment${still ? ', the next frame taking no time' : ''}: the play is held at a glide frame (u > 0), and the frame whose own slice makes them whole, drawn there, and every inverse frame after it have the whole tracks' key`, w0.ok && w.ok && f.held > 0 && f.at > 1 && !!f.first && f.first.x === f.at && f.off.length === 0, got);
      info[still ? 'memoStill' : 'memo'] = got;
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noIdle.identifier });
    }
  }
  // the poles of Γ (the gallery's example, Γ its first step) on a fresh page with no idle moment, ▶ pressed at once after
  // loading: before its table lands the seed check sends its glide to the carried meshes (Newton's op, seeded about the
  // region alone, misses its points, #3478), so no inverse frame is drawn and no frame makes pole tracks; the play
  // reaches plane 1
  {
    const noIdle = await send('Page.addScriptToEvaluateOnNewDocument', { source: NO_IDLE });
    try {
      await example('llq', POLES_EX, 'in');
      const { r4, st, keys } = await playKeyed(0);
      const got = { wait: r4, steps: st, x: await ev('__cmwSvX()'), keys };
      ok(`${POLES_EX}, ▶ at once with no idle moment, before its table: the carried meshes draw the glide (no inverse frame, no frame making pole tracks), and the play reaches plane 1`, r4.ok && keys.n === 0 && st.frame === 0, got);
      info.playExample = got;
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noIdle.identifier });
    }
  }
  // the poles of Γ once its table has landed: at rest on plane 0 until the view's table is in use and the glides are
  // made ready, then ▶ (the gate on): every frame of the glide is the table's (its REV op), and the play reaches plane 1
  {
    await example('llt', POLES_EX, 'in');
    await ev('__cmwSteps({ gate: true }), 1');
    const t = await settled({ max: TABLE_MS, until: '__cmwGlideRev().key > 0 && !__cmwGlideRev().fading && __cmwSteps().ready.ready && __cmwSteps().invWarm' });
    await ev(`(() => { const rec = window.__llOps = []; const tick = () => { const x = __cmwSvX(); if (x > 0 && x < 1) { const g = __cmwSteps().glide; rec.push(g ? (g.path === 'inverse' ? (g.ops || []).join(',') : g.path) : null); } if (x < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`);
    await ev('__cmwSteps({ play: true }), 1');
    const r = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 1' });
    const ops = await ev('window.__llOps.slice()');
    const got = { table: t, wait: r, n: ops.length, off: ops.filter((o) => !(o && /REV/.test(o))).slice(0, 5) };
    ok(`${POLES_EX}, ▶ once its table has landed: every glide frame is the table's (its REV op), and the play reaches plane 1`, t.ok && r.ok && ops.length > 0 && got.off.length === 0, got);
    info.playTable = got;
  }
  // z + 3 then Γ on a fresh page whose idle callbacks give the app's jobs no time (NO_IDLE), ▶ pressed from plane 1 with
  // a frame's pole budget of HELD_POLE_MS (__cmwSteps({ poleFrameMs })): the play waits on plane 1 for its pole tracks,
  // which each held frame advances by a step of the search, and nothing changes its picture. Counted (record) once the
  // hold is on, with the browser's own idle callbacks (__browserIdle); the pane is read before and after a frame asked for
  // with no change. Then the budget is given back: the play goes on
  {
    const noIdle = await send('Page.addScriptToEvaluateOnNewDocument', { source: NO_IDLE });
    try {
      await gammaSecond('llh');
      await record('__browserIdle');
      await ev(`__cmwSteps({ poleFrameMs: ${HELD_POLE_MS} }), __cmwSteps({ play: true }), 1`);
      const h0 = await settled({ only: true, max: PLAY_MS, until: '__cmwSteps().hold === 2' });
      const h1 = await recorded();
      const held = Object.assign(h1.got, await ev('(() => { window.__llHeld.kept = window.__llHeld.grab(); return { hold: __cmwSteps().hold }; })()'));
      // (a frame asked for with no change: the held frame drawn afresh, which the frames kept must show)
      await ev('window.__llHeld.count = true, window.__llHeld.drawn = 0, __cmwSteps({ bare: true }), 1');
      const h2 = await settled({ only: true, max: READY_MS, until: 'window.__llHeld.drawn > 0' });
      const same = await ev('(() => { const s = window.__llHeld, a = s.kept, b = s.grab(); s.count = false; let off = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) off++; return { n: a.length, off, hold: __cmwSteps().hold }; })()');
      await ev('__cmwSteps({ poleFrameMs: 0 }), 1');
      const h3 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 2' });
      await ev('window.__llHeld.done = true, 1');
      const got = { held, same, waits: { h0, h1: h1.wait, h2, h3 } }, still = h0.ok && h1.wait.ok && held.hold === 2;
      ok(`${G2}, ▶ held for its pole tracks with nothing changed: the browser's idle callbacks are given time (${HELD_IDLE} in ${HELD_TICKS} animation frames)`, still && held.withTime >= HELD_IDLE, got);
      ok(`${G2}, ▶ held for its pole tracks with nothing changed: the left pane draws at most ${HELD_SHARE} of the animation frames`, still && held.drawn <= HELD_SHARE * held.ticks, got);
      ok(`${G2}, ▶ held for its pole tracks: the frame kept on the pane is the one a frame asked for with no change draws afresh`, h2.ok && same.hold === 2 && same.off === 0, got);
      ok(`${G2}, ▶ held for its pole tracks, then the frames' pole budget given back: the play reaches plane 2`, h3.ok, got);
      info.held = got;
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noIdle.identifier });
    }
  }
  // z + 1/z, then z⁴ + z, on fresh pages whose links land SECOND_LINK_MS late (a second late_links.js over the suite's),
  // the motion's time a frame PLAY_STEP_MS (__cmwSteps({ clock })), so that its frames go through the glides step by step:
  // - ▶ pressed from plane 0: the play goes through the first glide, then waits where it is (the thread still for frames
  //   in a row, past the first glide's middle) for the programs of the glide into plane 2, counted (record) while it
  //   does; then the links land and the play reaches plane 2;
  // - a glide from plane 2 to plane 0 (the motion the other way): it waits for each glide's programs, its thread never
  //   going back, and reaches plane 0
  {
    const slow = await installLateLinks(send, SECOND_LINK_MS);
    const chain = async (ns) => {
      await example(ns, POLE_EX, 'all');
      await ev("__cmwAddStep('custom', { expr: 'z^4+z', cut: 180 }, 1), 1");
      await settled({ max: READY_MS, until: '__cmwSteps().planes.length === 3' });
    };
    try {
      await chain('llq');
      await record('requestIdleCallback');
      // (what ▶ and the live region say through the play: ▶'s aria-busy, name and description, and each text the steps view's
      // polite region gets: #stage's, not the page's other polite regions, such as the LEDs' #ledLive, which say other things)
      await ev(`(window.__playLog = [], window.__liveLog = [], window.__paintLog = [], (() => {
        const b = document.querySelector('.sv-play');
        new MutationObserver(() => window.__playLog.push({ busy: b.hasAttribute('aria-busy'), label: b.getAttribute('aria-label'), desc: b.getAttribute('aria-description') })).observe(b, { attributes: true, childList: true });
        // (what is painted of ▶'s ring, a frame at a time: its busy state and fill each time either changes, with the frame's number)
        window.__paintOn = true;
        let last = '', n = 0;
        const frame = () => {
          const k = (b.hasAttribute('aria-busy') ? 'b' : 'n') + (+getComputedStyle(b).getPropertyValue('--wait') || 0);
          if (k !== last) { last = k; window.__paintLog.push({ busy: k[0] === 'b', fill: +k.slice(1), n }); }
          n++;
          if (window.__paintOn) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        const sv = document.querySelector('#stage > .sr-only[aria-live]');
        new MutationObserver((ms) => { for (const m of ms) { const r = m.target.nodeType === 1 ? m.target : m.target.parentElement, l = r && r.closest('[aria-live]'); if (l && l === sv && l.textContent) window.__liveLog.push(l.textContent); } }).observe(document.body, { subtree: true, childList: true, characterData: true });
      })(), 1)`);
      await ev(`__cmwSteps({ clock: ${PLAY_STEP_MS} }), __cmwSteps({ play: true }), 1`);
      const q0 = await settled({ only: true, max: PLAY_MS, until: `window.__llHeld.still >= ${STILL_FRAMES} && __cmwSvX() > 0.5 && !!__cmwSteps().play` });
      // (the hold has gone past the gate's threshold: ▶ is the gate's Cancel, said once)
      // (the wait is for ▶'s busy state, ended by the play's own end: the play goes through its glides one after another, and a
      // hold shows on ▶ after the gate's 300 ms threshold, so how long it takes depends on how long the glides before it take on
      // the machine, which no fixed window of ours bounds; a play that ends with no hold shown fails the row below)
      const busyW = await settled({ only: true, max: PLAY_MS, until: '!!document.querySelector(".sv-play[aria-busy]") || !__cmwSteps().play' });
      // (control: the LEDs' polite region speaks in the middle of the hold, as ledSay does when a pane's LED settles; the steps
      // view's region is read alone, so it is not counted)
      await ev("(document.getElementById('ledLive') || {}).textContent = 'Up to date', 1");
      const busy = await ev(`(() => { const b = document.querySelector('.sv-play'); return { busy: b.hasAttribute('aria-busy'), label: b.getAttribute('aria-label'), desc: b.getAttribute('aria-description'), wait: b.dataset.wait, play: !!__cmwSteps().play }; })()`);
      const q1 = await recorded();
      const second = Object.assign(q1.got, await ev('({ links: GLR.pendingLinks })'));
      const q2 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 2' });
      const said = await ev('(window.__paintOn = false, { btn: window.__playLog, live: window.__liveLog, paint: window.__paintLog })');
      ok(`${POLE_EX}, then z⁴ + z: a hold in the middle of the play: ▶ is the gate's Cancel (busy, named Cancel, described "Preparing the glide… N %", its ring's fill in whole tens) while the play is still on`, busyW.ok && busy.busy && busy.label === 'Cancel' && /^Preparing the glide… \d+ %$/.test(busy.desc) && busy.play, { busyW, busy });
      // (each hold's ring, as painted: it starts below half, never goes back, and is full only as the glide can go: it stands full for a frame or
      // two (the frames' count, as software GL's take a second) before ▶ is given back, not for the rest of the hold)
      const holds = said.paint.reduce((rs, e, i, all) => { if (e.busy) { if (!rs.open) rs.all.push((rs.open = [])); rs.open.push({ fill: e.fill, n: e.n, end: (all[i + 1] || e).n }); } else rs.open = null; return rs; }, { all: [], open: null }).all;
      const preps = said.live.flatMap((t, i) => (t === 'Preparing the glide…' ? [i] : []));
      ok(`${POLE_EX}, then z⁴ + z: in each hold the painted ring starts below half, never goes back and is full only for the last ${RING_FULL_FRAMES} frames`, holds.length > 0 && holds.every((r) => r[0].fill < RING_START_MAX && r.every((e, i) => i === 0 || e.fill >= r[i - 1].fill) && r[r.length - 1].fill === 1 && r.filter((e) => e.fill === 1).reduce((fr, e) => fr + e.end - e.n, 0) <= RING_FULL_FRAMES), holds);
      ok(`${POLE_EX}, then z⁴ + z: the hold ends: ▶ is Pause again while the play goes on`, said.btn.some((e, i) => e.busy && said.btn.slice(i + 1).some((f) => !f.busy && f.label === 'Pause')), said.btn);
      // (the play meets more than one hold in this scene: the live region says "Preparing the glide…" once for each, counted among the raw
      // texts the region gets, and the next text after each is the play's words)
      ok(`${POLE_EX}, then z⁴ + z: the live region says "Preparing the glide…" once for each hold (${holds.length}), and the play's words ("Playing from …") the next time it is written`, holds.length > 0 && preps.length === holds.length && preps.every((i) => /^Playing from /.test(said.live[i + 1] || '')), said.live);
      // (the play's words are written when it starts and once when each shown hold ends: a hold's start leaves the region on the
      // held place's words, so it writes nothing, and a hold shorter than the gate's threshold writes nothing at all)
      const words = said.live.filter((t) => /^Playing from /.test(t));
      ok(`${POLE_EX}, then z⁴ + z: the play's words are written once at its start and once for each hold (${preps.length}), never again at a hold's start`, preps.length > 0 && words.length === preps.length + 1, said.live);
      await ev('window.__llHeld.done = true, 1');
      const got = { second, waits: { q0, q1: q1.wait, q2 } }, still = q0.ok && q1.wait.ok && second.xs.length === 1;
      ok(`${POLE_EX}, then z⁴ + z: ▶ held a second time, for the programs of the glide into plane 2: the play waits where it is`, still, got);
      ok(`${POLE_EX}, then z⁴ + z: ▶ held a second time: the browser's idle callbacks are given time (${HELD_IDLE} in ${HELD_TICKS} animation frames)`, still && second.withTime >= HELD_IDLE, got);
      ok(`${POLE_EX}, then z⁴ + z: ▶ held a second time: the left pane draws at most ${HELD_SHARE} of the animation frames`, still && second.drawn <= HELD_SHARE * second.ticks, got);
      ok(`${POLE_EX}, then z⁴ + z: ▶ held a second time, then the links land: the play reaches plane 2`, q2.ok, got);
      info.second = got;
      await chain('llv');
      await ev(`__cmwSteps({ go: 2, now: true }), 1`);
      await record('requestIdleCallback');
      await ev(`__cmwSteps({ clock: ${PLAY_STEP_MS} }), __cmwSteps({ go: 0 }), 1`);
      const v0 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 0 && !__cmwSteps().anim' });
      const back = await ev('(() => { const s = window.__llHeld; s.done = true; return { up: s.up, down: s.down }; })()');
      ok(`${POLE_EX}, then z⁴ + z: a glide from plane 2 to plane 0 waits for its glides' programs with its thread never going back, and reaches plane 0`, v0.ok && back.up === 0 && back.down > 0, { v0, back });
      info.back = { v0, back };
      // (▶ from plane 0, put on the globe half way through the first glide and back on the plane past plane 1: the
      // globe's frames move the play on, and the hold for the glide into plane 2 waits where the play is)
      await chain('llg');
      await record('requestIdleCallback');
      await ev(`__cmwSteps({ clock: ${PLAY_STEP_MS} }), __cmwSteps({ play: true }), 1`);
      const w0 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() >= 0.47' });
      await ev("__cmwSteps({ surf: 'sphere' }), 1");
      const w1 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() >= 1.3' });
      await ev("__cmwSteps({ surf: 'plane' }), 1");
      const w2 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 2' });
      const globe = await ev('(() => { const s = window.__llHeld; s.done = true; return { up: s.up, down: s.down }; })()');
      ok(`${POLE_EX}, then z⁴ + z: ▶ put on the globe and back on the plane mid-play: its thread never goes back, and it reaches plane 2`, w0.ok && w1.ok && w2.ok && globe.down === 0, { globe, waits: { w0, w1, w2 } });
      info.globe = { globe, waits: { w0, w1, w2 } };
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: slow.identifier });
    }
  }
  // z + 1/z, then z⁴ + z, on a fresh page whose links land GATE_LINK_MS late, the Play gate left on (the suite's others switch
  // it off): ▶ pressed, then the main thread stalled for STALL_MS (longer than the play lasts) in the same task, standing for
  // a link or compile that blocks it. The press starts no play (the gate waits for the programs: the first frame after the
  // stall finds no clock running), so while the links are pending the thread stays on plane 0, the live region never says
  // "Stopped at", and the play begins, with the chain ready, only once its links have landed, and reaches plane 2
  {
    const slow = await installLateLinks(send, GATE_LINK_MS);
    try {
      await go(`${BASE}/test.html?ns=llw${Date.now()}&lang=en&view=steps`);
      await settled({ max: READY_MS, until: loaded });
      await ev(`__cmwExample(${names.indexOf(POLE_EX)}), 1`);
      await adopted();
      await ev("__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'all' }), __cmwAddStep('custom', { expr: 'z^4+z', cut: 180 }, 1), 1");
      await settled({ only: true, max: READY_MS, until: '__cmwSteps().planes.length === 3' });
      await ev('__cmwSteps({ go: 0, now: true }), 1');
      // (at every animation frame: the thread's moves, whether the chain has been ready by its first, and whether a live region has said "Stopped at")
      await ev(`(() => { const s = window.__llGate = { stopped: 0, moved: 0, last: __cmwSvX(), done: false }; const t = () => { const x = __cmwSvX(); const rd = __cmwSteps().ready.ready; if (rd) s.everReady = true; if (x !== s.last) { s.moved++; if (!s.first) s.first = { ready: !!s.everReady, pending: GLR.pendingLinks }; } s.last = x; if ([...document.querySelectorAll('.sr-only[aria-live]')].some((e) => /Stopped at/.test(e.textContent))) s.stopped++; if (!s.done) requestAnimationFrame(t); }; requestAnimationFrame(t); return 1; })()`);
      // (the idle callbacks of a page whose frames are slow are given time, as in the legs above)
      await record('requestIdleCallback');
      const pending = await ev('GLR.pendingLinks');
      const stalled = await ev(`(() => { __cmwSteps({ clock: ${GATE_STEP_MS} }); __cmwSteps({ play: true }); const t0 = performance.now(); while (performance.now() - t0 < ${STALL_MS}); return { pending: GLR.pendingLinks, x: __cmwSvX() }; })()`);
      const settledOn = await settled({ only: true, max: PLAY_MS, until: 'GLR.pendingLinks === 0 || __cmwSvX() > 0' });
      const mid = await ev('({ x: __cmwSvX(), pending: GLR.pendingLinks, stopped: window.__llGate.stopped, busy: !!document.querySelector(".sv-play[aria-busy]"), play: __cmwSteps().play })');
      const reached = await settled({ only: true, max: 2 * PLAY_MS, until: '__cmwSvX() === 2 && !__cmwSteps().anim' });
      const fin = await ev('({ x: __cmwSvX(), pending: GLR.pendingLinks, moved: window.__llGate.moved, first: window.__llGate.first, stopped: window.__llGate.stopped, play: __cmwSteps().play })');
      await ev('window.__llGate.done = true, 1');
      const got = { pending, stalled, mid, fin, waits: { settledOn, reached } };
      ok(`${POLE_EX}, then z⁴ + z, links ${GATE_LINK_MS} ms late: ▶ then a ${STALL_MS} ms stall leaves the thread on plane 0 with the links pending`, pending > 0 && stalled.pending > 0 && stalled.x === 0, got);
      ok(`${POLE_EX}, then z⁴ + z, ▶ then a ${STALL_MS} ms stall: no live region says "Stopped at" while the play waits for the links`, mid.stopped === 0 && (mid.x === 0 || !mid.busy), got);
      ok(`${POLE_EX}, then z⁴ + z, ▶ then a ${STALL_MS} ms stall: the play begins only once the chain has been ready, and arrives at plane 2`, reached.ok && fin.x === 2 && !!fin.first && fin.first.ready === true, got);
      info.gateStall = got;
    } finally {
      await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: slow.identifier });
    }
  }
  // exp(sin z) typed over z² + 1 (a disc, Inside regions), on a fresh page whose links land late (the suite's), the glide
  // to plane 1 with its time a frame PLAY_STEP_MS; from its second frame on, the links it starts land LATER_LINK_MS late
  // (__lateLinkMs): the program its frames ask for past about two fifths of the way. While the glide waits for it
  // (the thread still for frames in a row, between the planes), counted (record); then the link lands and the glide ends
  {
    await loadView('steps', 'lls' + Date.now(), { v3: true, v4: true, shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: 'z^2+1', cut: 180 }, on: true }], nextId: 50, focus: 0 });
    await settled({ max: READY_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR && !!document.querySelector(\'input[data-pkey="expr"]\')' });
    await ev(`(() => { const i = document.querySelector('input[data-pkey="expr"]'); i.focus(); i.value = 'exp(sin(z))'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); return 1; })()`);
    await adopted();
    await ev('__cmwSteps({ gate: false }), 1');
    await settled({ only: true, max: WARM_MS, until: 'GLR.pendingLinks === 0' });
    await record('requestIdleCallback');
    await ev(`__cmwSteps({ clock: ${PLAY_STEP_MS} }), __cmwSteps({ go: 1 }), new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => { window.__lateLinkMs = ${LATER_LINK_MS}; r(1); })))`);
    const s0 = await settled({ only: true, max: PLAY_MS, until: `window.__llHeld.still >= ${STILL_FRAMES} && __cmwSvX() > 0 && __cmwSvX() < 1 && GLR.pendingLinks > 0` });
    const s1 = await recorded();
    // (› while it waits: a glide from where it is to the next plane in its place, with no hold record of its own)
    const k0 = await ev('window.__llAnim = __cmwSteps().anim, 1');
    await key('ArrowRight');
    const k1 = await ev('(() => { const a = __cmwSteps().anim; return { replaced: !!a && a !== window.__llAnim, to: a && a.to, x: __cmwSvX() }; })()');
    const s2 = await settled({ only: true, max: PLAY_MS, until: 'GLR.pendingLinks === 0' });
    const t2 = Date.now();
    const s3 = await settled({ only: true, max: PLAY_MS, until: '__cmwSvX() === 1 && !__cmwSteps().anim' });
    const moves = await ev('(() => { const s = window.__llHeld; s.done = true; return { up: s.up, down: s.down }; })()');
    const got = { held: s1.got, moves, step: { k0, k1 }, endMs: Date.now() - t2, waits: { s0, s1: s1.wait, s2, s3 } }, still = s0.ok && s1.wait.ok && s1.got.xs.length === 1;
    ok('exp(sin z), the glide waiting half way for a program its later frames ask for: it waits where it is, its thread never going back', still && moves.down === 0, got);
    ok(`exp(sin z), the glide waiting half way: the browser's idle callbacks are given time (${HELD_IDLE} in ${HELD_TICKS} animation frames)`, still && s1.got.withTime >= HELD_IDLE, got);
    ok(`exp(sin z), the glide waiting half way: the left pane draws at most ${HELD_SHARE} of the animation frames`, still && s1.got.drawn <= HELD_SHARE * s1.got.ticks, got);
    ok(`exp(sin z), the glide waiting half way, › pressed: the glide is replaced by one from where it is, and its thread still never goes back`, still && k1.replaced && k1.x >= s1.got.x && moves.down === 0, got);
    ok(`exp(sin z), the glide waiting half way: it ends within ${ENDS_MS} ms of the link landing`, s2.ok && s3.ok && got.endMs <= ENDS_MS, got);
    info.half = got;
  }
  // the default example (exp, then a Möbius map; a strip, Inside regions), colour plane 0, on a fresh page whose links land
  // late (the suite's), the glide's program linked first (parked half way to plane 1 until the inverse pass draws there,
  // then back at once); then the links started from › on land LAND_LINK_MS late, as Direct3D's compiler makes them, and
  // › pressed. In the page, at every animation frame, each new record of a frame at rest on plane 1 (__cmwSteps().rest),
  // and the pane read at the last one drawn by the glide's ops at its end (rest.end) and at the first one drawn by plane
  // 1's own. Then the same with a region of plane 2 as well
  {
    // (open(): the page and its chain; until: what the wait after › waits for, in the page; -> { land: { recs, n, cmp },
    // waits })
    const landing = async (open, until = '!!window.__llLand.own && GLR.pendingLinks === 0') => {
      await open();
      // (the warm-up off: it would link plane 1's own programs at rest, as Play's landing, before › is pressed)
      await ev("__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'in', warmInv: false }), __cmwSteps({ T: 0 }), 1");
      await settled({ max: WARM_MS, until: '__cmwSteps().ready.ready && __cmwSteps().x === 0' });
      await ev(`__cmwSteps({ park: ${GLIDE_U} }), 1`);
      const e0 = await settled({ only: true, max: FRAME_MS, until: `(() => { const g = __cmwSteps().glide; return !!g && g.u === ${GLIDE_U} && g.path === 'inverse'; })()` });
      await ev('__cmwSteps({ go: 0, now: true }), 1');
      const e1 = await settled({ max: READY_MS, until: '__cmwSteps().x === 0 && __cmwSteps().ready.ready && GLR.pendingLinks === 0' });
      await ev(`(() => {
        const s = window.__llLand = { recs: [], seen: null, end: null, own: null, done: false };
        const grab = () => { const c = document.querySelector('#canvasL'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); return k.getContext('2d').getImageData(0, 0, k.width, k.height).data; };
        const tick = () => {
          const q = __cmwSteps(), r = q.rest;
          if (r && r !== s.seen && q.x === 1 && !q.anim) {
            s.seen = r; s.recs.push({ path: r.path, end: !!r.end });
            if (r.path === 'inverse' && r.end) s.end = grab();
            if (r.path === 'inverse' && !r.end && !s.own) s.own = grab();
          }
          if (!s.done) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        window.__lateLinkMs = ${LAND_LINK_MS};
        __cmwSteps({ go: 1 });
        return 1; })()`);
      const e2 = await settled({ only: true, max: READY_MS, until });
      const land = await ev(`(() => { const s = window.__llLand; s.done = true;
        let cmp = null;
        if (s.end && s.own && s.end.length === s.own.length) {
          let off = 0, max = 0;
          for (let i = 0; i < s.end.length; i += 4) { const d = Math.max(Math.abs(s.end[i] - s.own[i]), Math.abs(s.end[i + 1] - s.own[i + 1]), Math.abs(s.end[i + 2] - s.own[i + 2])); if (d > ${LAND_LEVELS}) off++; max = Math.max(max, d); }
          cmp = { px: s.end.length / 4, off, max };
        }
        return { recs: s.recs.slice(0, 12), n: s.recs.length, cmp }; })()`);
      return { land, waits: { e0, e1, e2 } };
    };
    const got = await landing(() => example('lle', DEF_EX, 'in')), R = got.land.recs, own = R.findIndex((r) => !r.end);
    ok(`${DEF_EX}, plane 1's own programs linking ${LAND_LINK_MS} ms, › pressed: until they land, every frame at rest on plane 1 is the inverse pass's by the glide's ops at its end, never the carried meshes'; then plane 1's own`, names.indexOf(DEF_EX) >= 0 && got.waits.e2.ok && got.land.n > 0 && R.every((r) => r.path === 'inverse') && R[0].end && own > 0 && R.slice(own).every((r) => !r.end), got);
    ok(`${DEF_EX}: plane 1 drawn by the glide's ops at its end and by its own is one picture (within ${LAND_LEVELS} levels at ${100 * (1 - LAND_SHARE)} % of the pixels)`, !!got.land.cmp && got.land.cmp.off <= LAND_SHARE * got.land.cmp.px, got);
    info.land = got;
    // (the default example's chain and strip, and a disc of plane 2)
    const staged = await landing(async () => {
      await loadView('steps', 'lls2' + Date.now(), { v3: true, v4: true, nextId: 50, focus: 0,
        shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}', ci: 0, visible: true }, { id: 'd2', kind: 'disc', c: [0, 0], r: 0.4, ci: 2, visible: true, stage: 2 }],
        steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }] });
      await settled({ max: READY_MS, until: `${loaded} && __cmwSteps().planes.length === 3` });
      await adopted();
    }, 'window.__llLand.recs.length > 0 && GLR.pendingLinks === 0');
    ok(`${DEF_EX} with a region of plane 2, Inside regions, plane 1's own programs linking: no frame at rest on plane 1 is the glide's end form (it has no mask)`, staged.waits.e2.ok && staged.land.n > 0 && staged.land.recs.every((r) => !r.end), staged);
    info.landStaged = staged;
  }
  // z + 1/z with the circle about its pole in the Cauchy style (its carried colour is the Cauchy integral's, drawn by the
  // inverse programs' Cauchy variants), colour plane 0, on a fresh page whose links land late (the suite's), › pressed:
  // in the page at every animation frame, the carried colour's inverse programs linking, from the example's load until
  // plane 1's own frame is drawn. The glide's frames and the plane at rest draw with the Cauchy variants, so what the
  // glides' warm-up at rest asks for, what the glide waits on and what the plane at rest looks up are those too
  {
    await example('llcz', POLE_EX, 'all');
    await ev(`(() => {
      const s = window.__llCz = { ids: [], done: false };
      const tick = () => {
        const carried = /^inv\\|.*\\|carry(staged|whole)?(cz)?L?[|:]/;
        for (const p of GLR.pending()) if (carried.test(p.id) && !s.ids.includes(p.id)) s.ids.push(p.id);
        if (!s.done) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return 1; })()`);
    await ev('__cmwSteps({ T: 0 }), 1');
    const c0 = await settled({ max: WARM_MS, until: '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && __cmwSteps().x === 0' });
    await ev('__cmwSteps({ go: 1 }), 1');
    const c1 = await settled({ only: true, max: PLAY_MS, until: "(() => { const q = __cmwSteps(), r = q.rest; return q.x === 1 && !q.anim && GLR.pendingLinks === 0 && !!r && r.a === 1 && r.path === 'inverse' && !r.end; })()" });
    const ids = await ev('(() => { const s = window.__llCz; s.done = true; return s.ids; })()');
    const plain = ids.filter((id) => !/\|carry(staged|whole)?czL?[|:]/.test(id));
    ok(`${POLE_EX} in the Cauchy style, colour plane 0, › pressed: the carried colour's programs the glides' warm-up at rest asks for, the glide waits on and plane 1 at rest asks for are its Cauchy variants`, c0.ok && c1.ok && ids.length > 0 && plain.length === 0, { ids, plain, waits: { c0, c1 } });
    info.cauchyCarry = { ids: ids.length, plain };
  }
  // the partial sums with the Landscape shown in the steps view, the warm-up run to its end: the steps view draws
  // the Landscape's heights in map mode 0 only (at rest, and under a glide's carry), so the warm-up links no landTF, land
  // or floor of the chain in another map mode; and the programs the Landscape's glide draws with (landCarryTF and
  // landCarry in mode 1, landCarryNrm, and lineFC for the floor's outlines) are linked before ▶, from that idle time
  {
    const ex = names.indexOf(NEWT_EX), GLIDE_LAND = ['landCarryTF|m1', 'landCarry|m1', 'landCarryNrm|m0', 'lineFC|m0'];
    await go(`${BASE}/test.html?ns=llg${Date.now()}&lang=en&view=steps`);
    await settled({ max: READY_MS, until: loaded });
    await ev(`__cmwExample(${ex}), 1`);
    await adopted();
    await ev("__cmwSet('sheets', false), __cmwSteps({ bare: true, scope: 'all', surf: 'land' }), 1");
    const r7 = await settled({ max: WARM_MS, until: '__cmwWarm().phase === "done" && GLR.pendingLinks === 0 && __cmwSteps().ready.ready' });
    // (each program as name|mode and its state; the chain's own, and the programs of no chain)
    const progs = await ev(`(() => { const k = '|' + GLR.chainKey + '|m'; return GLR.landProgs().map((x) => {
      const sp = x.lastIndexOf(' '), id = x.slice(0, sp), st = x.slice(sp + 1), name = id.slice(0, id.indexOf('|')), at = id.indexOf(k);
      if (id.endsWith('|static')) return name + '|m0 ' + st;
      return at > 0 ? name + '|m' + id.slice(at + k.length).split('|')[0] + ' ' + st : null; }).filter(Boolean); })()`);
    const twins = progs.filter((x) => /^(landTF|land|floor)\|m[1-9]/.test(x));
    ok(`${NEWT_EX}, the Landscape shown in the steps view: the warm-up links no landTF, land or floor in another map mode than 0`, r7.ok && twins.length === 0, { twins, wait: r7 });
    const missing = GLIDE_LAND.filter((n) => !progs.includes(n + ' ready'));
    ok(`${NEWT_EX}, the Landscape shown in the steps view: the programs its glide draws with are linked before ▶`, r7.ok && missing.length === 0, { missing, wait: r7 });
    info.landGlide = { programs: progs.length, twins: twins.length, missing };
  }
  // a chain with sheets (z, Möbius, √) with the Landscape shown in the steps view, All sheets off, the warm-up run to its
  // end; All sheets then ticked, by its check (in the plane's options) or set as a tour step's look sets it (the option
  // alone, __cmwSet): the glide's carry places the sheets (landCarryPlace), linked from the idle time after the tick as
  // the glide's other programs are; control: the option is on
  info.landSheets = {};
  const TICK = {
    'by its check': `(() => {
      if (!document.getElementById('sheetsChk')) { const b = document.querySelector('#leftFoot .opts-btn:not(.pat-btn)'); if (b) b.click(); }
      const c = document.getElementById('sheetsChk'); if (!c) return false; c.click(); return c.checked; })()`,
    'as a tour step sets it': "(__cmwSet('sheets', true), __cmwFigureState().sheets === true)",
  };
  for (const [how, tick] of Object.entries(TICK)) {
    const CHAIN = [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true }, { type: 'root', params: { n: 2 }, on: true }];
    await loadView('steps', 'llsheets' + Date.now(), { shapes: [], steps: CHAIN, sheets: false, height: 'im' });
    await settled({ max: READY_MS, until: loaded });
    await adopted();
    await ev("__cmwSteps({ scope: 'all', surf: 'land' }), 1");
    const r8 = await settled({ max: WARM_MS, until: '__cmwWarm().phase === "done" && GLR.pendingLinks === 0 && __cmwSteps().ready.ready' });
    const ticked = await ev(tick);
    const r9 = await settled({ max: WARM_MS, until: 'GLR.pendingLinks === 0 && __cmwSteps().ready.ready' });
    const place = await ev(`GLR.landProgs().filter((x) => x.startsWith('landCarryPlace|') && x.includes('|' + GLR.chainKey + '|m1'))`);
    ok(`z, Möbius, √, the Landscape shown in the steps view, All sheets ticked after the warm-up ${how}, control: the option is on`, r8.ok && ticked, { ticked, wait: r8 });
    ok(`z, Möbius, √, the Landscape shown in the steps view, All sheets ticked after the warm-up ${how}: the sheets' places its glide draws with are linked before ▶`, ticked && r9.ok && place.some((x) => x.endsWith(' ready')), { place, wait: r9 });
    info.landSheets[how] = { ticked, place };
  }
  // the tour's chapter Planes: its step Colour (the colour plane at the last plane) settled and ready, then its step Past the
  // colour plane (plane 1 shown, the colour plane at plane 1: it sets the colour plane alone): the prestart runs after the
  // placing (svPrestart calls GLR.prestartCarry, counted from the step Colour on), and the glide to plane 2 that the step
  // invites, once those programs have landed, links no inverse program
  {
    await go(`${BASE}/test.html?ns=llt${Date.now()}&lang=en&view=steps&glprof`);
    await settled({ max: READY_MS, until: `${loaded} && typeof Tour === 'object'` });
    await ev('(Tour.dismissSuggestion(), Tour.auto(false), __cmwSteps({ gate: false }), 1)');
    await ev("Tour.start({ chapter: 'planes', step: 3 }), 1");
    const t0 = await settled({ max: WARM_MS, until: `Tour.current() && Tour.current().id === 'colour' && __cmwWarm().phase === 'done' && GLR.pendingLinks === 0 && __cmwSteps().ready.ready` });
    await ev('(window.__started = 0, GLR.prestartCarry = ((f) => function () { window.__started++; return f.apply(this, arguments); })(GLR.prestartCarry), 1)');
    await ev('Tour.next(), 1');
    const t1 = await settled({ max: READY_MS, until: "Tour.current() && Tour.current().id === 'carried' && __cmwSteps().x === 1 && __cmwSteps().T === 1" });
    const t2 = await settled({ only: true, max: READY_MS, until: 'window.__started > 0' });
    const t3 = await settled({ max: WARM_MS, until: 'GLR.pendingLinks === 0 && __cmwSteps().ready.ready && __cmwSteps().invWarm && __cmwWarm().phase === "done"' });
    const inverse = () => ev('GLR.profile().filter((p) => p.inv).length');
    const placed = await inverse();
    await ev('__cmwSteps({ go: 2 }), 1');
    const t4 = await settled({ only: true, max: WARM_MS, until: '!__cmwSteps().moving && __cmwSteps().x === 2' });
    const after = await inverse();
    ok('the tour: the steps Colour and Past the colour plane are reached (plane 1 shown, the colour plane at plane 1) and the glide to plane 2 ends (control)', t0.ok && t1.ok && t3.ok && t4.ok, { t0, t1, t3, t4 });
    ok('the tour, Past the colour plane: the prestart runs after the step\'s placing', t2.ok, { t2, started: await ev('window.__started') });
    ok('the tour, Past the colour plane: the glide to plane 2 links no inverse program', after === placed, { placed, after });
    info.tourColour = { placed, after, started: await ev('window.__started') };
  }
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
return { pass: fails.length === 0, fails, info };
