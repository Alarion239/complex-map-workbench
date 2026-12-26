// The lean variant of the carried inverse programs and its full twins (#3065): a first visit draws the carried programs lean (a formula
// shape, clip range kinds), and once the page is ready its idle queue links the full twin of each, last, so that a plan that leaves the
// lean predicate finds its program linked:
// - the first visit's carried draws asked for the lean variant (GLR.leanStats: lean > 0, none refused for a range kind), and the
//   full twins of those programs are noted (twins.wanted > 0);
// - the idle queue links every twin and hands it to the cold-program warm-up within TWIN_MS of the gauge's being full, one link in flight at
//   a time (the programs pending, GLR.pendingLinks, never above 1 while it runs), with no glide or Play moving;
// - ready is unchanged by it: the gauge stays full, with the same parts counted, from the moment it first fills to the last twin's;
// - a plan that leaves the predicate (setLeanFull: every carried draw asks for its full program) draws the full programs without a link,
//   a program or a stand-in: no program pending, none more in the profile, and the glide's frame is the inverse pass's.
// - the twins wait while the page's own hold state is on (a pointer press held on the plane, a field typed in), past the wait for a link
//   that never lands, and one begins once nothing is held (the last section: the late tiers' holds, svLateOk's svLateHeld).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const RDY = '__cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const TWIN_MS = 120000;
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
// (every link lands LINK_MS after its linkProgram, as a GPU's background link does, so a link in flight is there to be seen)
const LINK_MS = 600;
await installLateLinks(send, LINK_MS);
await view(1200, 800, false, false);
// the page's own start (the steps view's default example and shape), in a fresh profile
await go(`http://localhost:${PORT}/test.html?glprof&ns=lw${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
// (a sample every 25 ms from the page's start of what stands ahead of the twins and of the thread: [twin links begun, gauge full, the carried
// colour's warm draw made, the colour plots' made, half pipelines cold, thread moving, programs linking]; read below)
const WATCH = `window.__lw = []; window.__lwTick = () => { try { const w = __cmwSvWarm(), q = __cmwSteps(); __lw.push([GLR.leanStats().starts.length, q.ready.ready, w.sig === w.now, __cmwSvWarmPlots().done, GLR.inverseHalfCold(), !!q.moving, GLR.pendingLinks]); } catch (e) { /* a page between states */ } }; window.__lwT = setInterval(__lwTick, 25); 1`;
// (read: the sampler stopped and one more sample taken, as a busy page may run its timer far apart)
const READ = '(clearInterval(window.__lwT), window.__lwTick(), window.__lw)';
await ev(WATCH);
// the gauge's first full moment, not after the twins
await settled({ max: 240000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
const gauge = () => ev(`(() => { const r = __cmwSteps().ready; return { ready: r.ready, done: r.done, total: r.total, parts: Object.keys(r.parts || {}).sort().join() }; })()`);
const g0 = await gauge(), t0 = Date.now(), s0 = await ev('GLR.leanStats()');
info.gauge = g0; info.statsAtReady = s0;
ok('the gauge is full', g0.ready === true, g0);
ok('the first visit asked for the lean variant of the carried programs', s0.lean > 0, s0);
ok('no first-visit draw was refused for a range kind', s0.refused.rk === 0 && s0.refused.none === 0, s0.refused);
// the twins link one at a time, with the gauge unchanged
let maxPending = 0, changed = null, s = s0;
for (;;) {
  s = await ev('GLR.leanStats()');
  const p = await ev('GLR.pendingLinks'), g = await gauge();
  maxPending = Math.max(maxPending, p);
  if (!changed && (!g.ready || g.done !== g0.done || g.total !== g0.total || g.parts !== g0.parts)) changed = g;
  if (s.twins.wanted > 0 && s.twins.handed === s.twins.wanted) break;
  if (Date.now() - t0 > TWIN_MS) break;
  await sleep(250);
}
info.twinsAfter = { ms: Date.now() - t0, stats: s, maxPending };
const lw = (await ev(READ)) || [];
const firstStart = lw.find((x) => x[0] > 0), firstReady = lw.findIndex((x) => x[1]);
ok('no twin link began before the gauge was first full (no full warm before ready)', firstReady >= 0 && lw.slice(0, firstReady).every((x) => x[0] === 0), { samples: lw.length, firstReady });
info.firstStart = firstStart || null;
ok('a twin link began, and the samples saw it', !!firstStart && (s.starts || []).length > 0, { samples: lw.length, starts: (s.starts || []).length });
ok('when the first twin link was seen, the gauge was full, the carried colour\'s warm draw and the colour plots\' were made, and no half pipeline was cold', !!firstStart && firstStart[1] === true && firstStart[2] === true && firstStart[3] === true && firstStart[4] === 0, firstStart);
ok('every twin link began with nothing ahead of it: no queue job or fence, no program linking (one svReady counts, or any other), no warm draw or probe frame to make, the gauge full (a moving thread: the sample row below, not this snapshot, which the holds of svLateOk precede)', (s.starts || []).length > 0 && (s.starts || []).every((q) => q && !q.jobs && !q.linking && !q.pending && !q.warm && !q.probe && q.ready === true), s.starts);
ok('the full twins of the lean programs were noted', s.twins.wanted > 0, s.twins);
ok(`every full twin linked and was handed to the warm-up within ${TWIN_MS / 1000} s of the gauge's being full`, s.twins.wanted > 0 && s.twins.handed === s.twins.wanted, s.twins);
const afterFirst = firstStart ? lw.slice(lw.indexOf(firstStart)) : [];
ok('at most one program was linking from the first twin link on (one link in flight, with each link landing LINK_MS late)', afterFirst.length > 0 && afterFirst.every((x) => x[6] <= 1), { maxPending, samples: afterFirst.length, most: Math.max(0, ...afterFirst.map((x) => x[6])) });
ok('a twin link was seen in flight (the rows above are not about links that land at once)', afterFirst.some((x) => x[6] === 1), { most: Math.max(0, ...afterFirst.map((x) => x[6])) });
ok('the gauge stayed full, with the same parts and counts, while the twins linked', changed === null, changed);
// the cold-program warm-up draws what was handed on: nothing is left waiting for its first draw
await settled({ max: 180000, until: `GLR.pendingLinks === 0 && !GLR.inverseColdWaiting` });
const idle = await ev('({ links: GLR.pendingLinks, cold: !!GLR.inverseColdWaiting })');
ok('the handed twins are drawn once by the warm-up: no program waits for its first draw', idle.links === 0 && idle.cold === false, idle);
// a plan that leaves the predicate: the full programs, already linked and drawn
const progs0 = await ev('GLR.profile().length'), before = await ev('GLR.leanStats()');
await ev(`GLR.setLeanFull(true); __cmwSteps({ x: 0.5 }); 1`);
await settled({ max: 120000, until: `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - 0.5) < 0.01 && __cmwSteps().moving` });
const after = await ev('GLR.leanStats()'), g = await ev(`(() => { const q = __cmwSteps().glide; return { path: q && q.path, links: GLR.pendingLinks, progs: GLR.profile().length }; })()`);
await ev('GLR.setLeanFull(false); 1');
info.forced = { before: before.full, after: after.full, g };
ok('the frames drew the full programs', after.full > before.full && after.refused.forced > before.refused.forced, { before: before.refused, after: after.refused });
ok('no program linked for them', g.links === 0 && g.progs === progs0, { progs0, g });
ok('the glide\'s frame is the inverse pass\'s, not a stand-in', g.path === 'inverse', g);
// a press before ready: a fresh page whose glide is asked for as soon as the renderer is up. The press waits for the gauge, and no twin link begins
// before it, nor while the glide moves
await go(`http://localhost:${PORT}/test.html?ns=lwp${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!__cmwSteps().ready` });
await ev(WATCH);
const stGate = await ev('({ ready: __cmwSteps().ready.ready })');
await ev(`__cmwSteps({ x: 0.5 }); 1`);
// (x 0.5 is a frozen glide frame: the thread stays between planes, moving)
await settled({ max: 240000, until: `Math.abs(__cmwSvX() - 0.5) < 0.01 && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && !!__cmwSteps().glide` });
const lp = (await ev(READ)) || [];
const mv = lp.map((x, i) => (x[5] ? i : -1)).filter((i) => i >= 0), fr = lp.findIndex((x) => x[1]);
info.press = { beforeReady: stGate.ready === false, samples: lp.length, firstReady: fr, moving: mv.length };
ok('the press came before the gauge was full', stGate.ready === false && fr > 0, info.press);
ok('no twin link began before the gauge was full, with the press waiting for it', fr > 0 && lp.slice(0, fr).every((x) => x[0] === 0), info.press);
ok('no twin link began while the thread was between planes (the glide frozen at x 0.5)', mv.length > 0 && lp.slice(mv[0], mv[mv.length - 1] + 1).every((x) => x[0] === lp[mv[0]][0]), info.press);
// a link that never lands (GLR.pendingLinks stubbed to 1): the full warm holds back for what the gauge does not count at most CAP_MS (the
// app's SV_FULL_WARM_WAIT_MS), then links the twins. The program svReady counts have all linked, as the gauge is full
const CAP_MS = 30000;
await go(`http://localhost:${PORT}/test.html?glprof&ns=lws${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
await ev(`Object.defineProperty(GLR, 'pendingLinks', { get: () => 1, configurable: true }); ${WATCH}`);
await settled({ max: 240000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving' });
const tR = Date.now();
await settled({ max: 4 * CAP_MS, until: 'GLR.leanStats().starts.length > 0' });
const tStart = Date.now() - tR, ls = (await ev(READ)) || [];
info.stuck = { ms: tStart, samples: ls.length, snap: (await ev('GLR.leanStats().starts[0]')) };
ok('with a link that never lands, no twin link began for most of the wait (CAP_MS less 5 s)', tStart >= CAP_MS - 5000, info.stuck);
ok('and it began once the wait was over, not later than CAP_MS and 15 s', tStart <= CAP_MS + 15000, info.stuck);
ok('what held it back at the start was the link and nothing else (the snapshot: pending, no job, no svReady program linking, the gauge full)', !!info.stuck.snap && info.stuck.snap.pending === true && !info.stuck.snap.jobs && !info.stuck.snap.linking && info.stuck.snap.ready === true, info.stuck.snap);
// the holds of the full warm (svLateOk's svLateHeld, the snapshot's busy): while the page's own hold state is on, the wait for a link that never lands does not
// run out, and no twin link begins; it begins once the hold has ended. The same page, with the links forced slow (the typed edit's hold,
// typingHold, counts only there: __cmwSlowLinks) and GLR.pendingLinks stubbed to 1, as above, so that the twins wait behind the cap.
// - a pointer press held on the plane (the page's drag: interacting()) for longer than the cap: none begins, the plane's cursor is the
//   grab's at every sample;
// - then a field typed in, a keystroke (an input event on the thread's formula field with its text unchanged: the chain stays) every
//   SAMPLE_MS, below the commit's wait, for longer than the cap: none begins, the field is focused at every sample;
// - then, with both let go, one begins, its snapshot not busy.
// (a hold lasts as long as the stuck-link row allows the first begin to take after the gauge is full: the cap and 15 s)
const HOLD_MS = CAP_MS + 15000, SAMPLE_MS = 250;
await go(`http://localhost:${PORT}/test.html?glprof&ns=lwb${Date.now()}&lang=en&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR` });
// (the page's own pendingLinks kept, put back at the end of the section)
await ev(`window.__lwLinks = Object.getOwnPropertyDescriptor(GLR, 'pendingLinks') || null; __cmwSlowLinks(true); Object.defineProperty(GLR, 'pendingLinks', { get: () => 1, configurable: true }); 1`);
// (the idle queue has ended, invWarm: the full warm is what runs, and its own gate is the one tried; the queue's steps wait for no input
// and no typing, which would hold the twins back before it ever ran)
await settled({ max: 240000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving && __cmwSteps().invWarm' });
const FIELD = 'document.getElementById("formulaInput")', GRAB = 'document.getElementById("overlayL").style.cursor === "grabbing"';
const wait0 = await ev(`(() => { const s = GLR.leanStats(); return { slow: __cmwSlowLinks().on, ready: __cmwSteps().ready.ready, queue: __cmwSteps().invWarm, links: GLR.pendingLinks, starts: s.starts.length, wanted: s.twins.wanted, handed: s.twins.handed, text: ${FIELD}.value }; })()`);
info.busyStart = wait0;
ok('the rows below are not vacuous: slow links on, the gauge full, the idle queue ended, a link pending, a full twin noted and none begun', wait0.slow === true && wait0.ready === true && wait0.queue === true && wait0.links === 1 && wait0.wanted > 0 && wait0.handed < wait0.wanted && wait0.starts === 0, wait0);
const rect = await ev('(() => { const r = document.getElementById("overlayL").getBoundingClientRect(); return { x: Math.round(r.left + r.width * 0.2), y: Math.round(r.top + r.height * 0.35) }; })()');
const mouse = (type, buttons) => send('Input.dispatchMouseEvent', { type, x: rect.x, y: rect.y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1, pointerType: 'mouse' });
const startsNow = () => ev('GLR.leanStats().starts.length');
// a hold for HOLD_MS: what `act` does every sample, and what each sample found: [twin links begun, the hold's mark]
const hold = async (act, mark) => {
  const seen = [], t = Date.now();
  while (Date.now() - t < HOLD_MS) { await act(); seen.push([await startsNow(), await ev(mark)]); await sleep(SAMPLE_MS); }
  return seen;
};
await mouse('mouseMoved', 0);
await mouse('mousePressed', 1);
const pressed = await hold(async () => {}, GRAB);
await mouse('mouseReleased', 0);
info.busyPress = { samples: pressed.length, starts: pressed.filter((x) => x[0] > 0).length, notHeld: pressed.filter((x) => x[1] !== true).length };
ok('the press was held for longer than the cap, the plane\'s cursor the grab\'s at every sample', pressed.length >= HOLD_MS / (4 * SAMPLE_MS) && info.busyPress.notHeld === 0, info.busyPress);
ok('no twin link began while the pointer was held down, past the cap', info.busyPress.starts === 0, info.busyPress);
const typedAt = await ev(`(() => { const i = ${FIELD}; i.focus(); window.__lwSig = __cmwSvWarm().now; return i.value; })()`);
const typing = await hold(() => ev(`(() => { const i = ${FIELD}; i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`), `document.activeElement === ${FIELD}`);
info.busyType = { samples: typing.length, starts: typing.filter((x) => x[0] > 0).length, notFocused: typing.filter((x) => x[1] !== true).length, text: typedAt };
const afterType = await ev(`({ same: __cmwSvWarm().now === window.__lwSig && ${FIELD}.value === ${JSON.stringify(typedAt)}, ready: __cmwSteps().ready.ready })`);
ok('the field kept the focus and its text (the chain unchanged, the gauge full) through the typing', info.busyType.notFocused === 0 && afterType.same && afterType.ready, { info: info.busyType, afterType });
ok('no twin link began while a field was being typed in, past the cap', info.busyType.starts === 0, info.busyType);
const tEnd = Date.now();
await settled({ max: CAP_MS + 15000, until: 'GLR.leanStats().starts.length > 0' });
const late = await ev('GLR.leanStats().starts[0] || null');
info.busyAfter = { ms: Date.now() - tEnd, snap: late };
ok("once nothing was held, a twin link began, within the cap and 15 s, its snapshot not busy and the gauge full", !!late && late.busy === false && late.ready === true && info.busyAfter.ms <= CAP_MS + 15000, info.busyAfter);
await ev(`__cmwSlowLinks(null); if (window.__lwLinks) Object.defineProperty(GLR, 'pendingLinks', window.__lwLinks); else delete GLR.pendingLinks; 1`);
// (a link in flight from the twin just begun may be pending: what is read is the property, not its value)
const restored = await ev(`(() => { const d = Object.getOwnPropertyDescriptor(GLR, 'pendingLinks'), w = window.__lwLinks; return { same: w ? !!d && d.get === w.get && d.value === w.value : !d }; })()`);
ok('the section puts back the page\'s own pendingLinks, which it had replaced', restored.same === true, restored);
return { pass: fails.length === 0, fails, info };
