// The inverse programs of the glides a press starts are part of svReady() (#1157): those of the glides Play plays from the
// plane shown and of the glide into it, each part (the warm-up's jobs, svInvGlides), and of the planes Play lands on,
// counted once they have linked. A command file for a CDP daemon:  <runner> test/svready_inverse_cmd.js
// - on the last plane: the gauge's inverse part counts the jobs' glides, every one a glide into that plane, and ready
//   reads true once they have linked;
// - the Landscape draws no frames between planes: it has no inverse programs to wait for; back on the plane they are
//   counted again, and ready reads true;
// - a new opacity, which picks the programs' B class: the gauge counts the programs of the new look (not those of the look
//   it counted before, which no job asks for any more), and ready reads true once they have linked;
// - Play from plane 0 of the default page once ready reads true (#3072): it links no inverse program (GLR.profile(),
//   ?glprof), the glides to the last plane and the planes it lands on having been counted; and › pressed on a cold page
//   waits for its own glide and landing alone (svReady's G): its glide starts while Play's gauge is not yet full; ▶
//   pressed there waits for every glide it plays (svPlay's G, #4216): its glide starts with Play's gauge full, any later
//   link after a frame with ▶ in the wait look, and it plays to the end;
// - ▶ pressed on a cold page as soon as it is up, on a chain past the jobs' cap (the default page and three steps more:
//   six planes, Play's glides more than SV_INV_WARM_MAX jobs): control: the jobs fill the cap and a glide Play plays is
//   past it, and an inverse program links after the motion starts (the hold of a glide past the cap, svLinkHold); each
//   of those links comes after a frame with ▶ in the wait look, and is said; it plays to the last plane. Info
//   (info.capCold): the press to the first motion, whether the wait ended with no input, and whether the 10 s message
//   ("Still preparing the glide…") showed;
// - ‹ from plane 1 of four once ready reads true: the glide back is made ready before Play's later glides fill the jobs'
//   cap, so it links no inverse program;
// - a page opened parked on plane 1, an example loaded (its view puts the thread on plane 0), its warm-up done there, then
//   the thread taken to plane 1: the warm-up of plane 1's glides starts on arriving, and ready reads true;
// - on a fresh page whose links land LATE_MS late (test/lib/late_links.js): ▶ pressed on plane 0 as soon as the page is
//   up waits while the chain's programs link, and then the glide's inverse programs, which together take longer than a
//   warm-up's tries would last if each try spent on a pending link counted; ready never reads false for READY_AFTER_MS
//   with no link pending (watched in the page every animation frame), it reads true, and the glide starts, with no
//   Retry; a control on a ready page holds its ready flag false and checks that this assertion then fails.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const GO_LAST = 99, VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000;
const LATE_MS = 40000, READY_AFTER_MS = 10000, PLAY_MS = 120000;
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
await view(VIEW_W, VIEW_H, false);
const ns = 'svi' + Date.now();
await load(ns, {});
await ev('(__cmwExample(1), 1)');
const base = await ev('location.origin');
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on';
// the late-links row's watch and wait, and its assertion, which the control below runs too: in the page, every
// animation frame, the longest time ready read false with no link pending, and when it first read true (readyAt); the
// wait stamps readyAt as well, from the page's own ready flag read in that same evaluate
const quietWatch = (q) => `(() => { const q = window.${q} = { since: 0, longest: 0, readyAt: 0 }; const t = () => { const now = performance.now(), rd = __cmwSteps().ready.ready; if (rd) { if (!q.readyAt) q.readyAt = now; q.since = 0; } else if (GLR.pendingLinks === 0) { if (!q.since) q.since = now; q.longest = Math.max(q.longest, now - q.since); } else q.since = 0; if (!q.readyAt) requestAnimationFrame(t); }; requestAnimationFrame(t); return 1; })()`;
const readyWait = (q, max) => settled({ max, only: true, until: `(__cmwSteps().ready.ready === true && (window.${q}.readyAt ||= performance.now())) || window.${q}.longest > ${READY_AFTER_MS}` });
const readsReady = (wait, q) => wait.ok && q.readyAt > 0 && q.longest <= READY_AFTER_MS;
await nav(`${base}/test.html?ns=${ns}&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev(`(__cmwSteps({ go: ${GO_LAST}, now: true }), 1)`);
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const rel = await ev('(() => { const s = __cmwSteps(); return { ready: s.ready, planes: s.planes, x: s.x, glides: s.invGlides || [] }; })()');
info.last = rel;
const inv = rel.ready && rel.ready.parts && rel.ready.parts.inverse, P = rel.planes || [], j = Math.round(rel.x);
ok('the gauge counts the press\'s glides\' inverse programs', inv && inv.total > 0 && rel.glides.length > 0, rel);
ok('on the last plane every glide counted is the glide into it', rel.glides.every(([b]) => b === P[j]), rel);
ok('ready: every one of them linked', inv && inv.done === inv.total, inv);
// control for the late-links row's wait: with the page's ready flag held false (__cmwSteps wrapped), the wait never
// stamps readyAt and the row's assertion fails; let go, the same wait stamps it and the assertion holds
await ev('(() => { const real = window.__sviReal = __cmwSteps; window.__sviHold = true; window.__cmwSteps = (o) => { const s = real(o); return window.__sviHold ? new Proxy(s, { get: (t, k) => (k === "ready" ? { ...t.ready, ready: false } : t[k]) }) : s; }; return 1; })()');
await ev(quietWatch('__sviHoldQ'));
const heldWait = await readyWait('__sviHoldQ', 3000), heldQ = await ev('({ ...window.__sviHoldQ })');
await ev('(window.__sviHold = false, 1)');
const letWait = await readyWait('__sviHoldQ', READY_MS), letQ = await ev('({ ...window.__sviHoldQ })');
await ev('(window.__cmwSteps = window.__sviReal, 1)');
info.held = { heldWait, heldQ, letWait, letQ };
ok('ready held false (control): the late-links wait stamps no readyAt and its assertion fails; let go, it holds', !readsReady(heldWait, heldQ) && heldQ.readyAt === 0 && readsReady(letWait, letQ), info.held);
await ev('(__cmwSteps({ surf: "land" }), 1)');
const land = await ev('__cmwSteps().ready.parts.inverse');
ok('Landscape: the gauge has no inverse programs', land && land.total === 0, land);
await ev('(__cmwSteps({ surf: "plane" }), 1)');
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const back = await ev('__cmwSteps().ready.parts.inverse');
ok('back on the plane: the inverse programs are counted, and linked', back && back.total > 0 && back.done === back.total, back);
// a new opacity in another B class (GLR's invB): on the Joukowski airfoil (its airfoil Inside regions, whose glide frames
// draw at the slider's opacity), from its own opacity to 1 as soon as the example's page settles: the gauge counts the
// programs of the new look, and ready reads true once they link
const names = [...fs.readFileSync(DIR + '/../../src/app/15-examples-guide.js', 'utf8').matchAll(/\bname: \$t\('((?:[^'\\]|\\.)*)'\)/g)].map((m) => m[1].replace(/\\'/g, "'"));
await nav(`${base}/test.html?ns=${ns}x&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev(`(__cmwExample(${names.indexOf('Joukowski airfoil')}), 1)`);
// (the opacity set as the example's page settles, as a suite or a hand sets it straight after a load: the gauge has
// counted the example's programs by then)
await settled({ max: LOAD_MS });
const a0 = await ev('__cmwKeys().alpha'), counted = await ev('__cmwSteps().ready.parts.inverse');
await ev("(__cmwSet('alpha', 1), 1)");
const relook = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const look = await ev('__cmwSteps().ready.parts.inverse');
ok('a new opacity: ready reads true once the programs of the new look have linked', a0 < 0.999 && relook.ok && look && look.total > 0 && look.done === look.total, { a0, counted, look, ready: await ev('__cmwSteps().ready') });
// a page opened parked on plane 1, then an example loaded: the example's view puts the thread on plane 0, and the arrival
// at plane 1 that follows starts that plane's warm-up
await nav(`${base}/test.html?ns=${ns}p&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev('(__cmwSteps({ go: 1, now: true }), 1)');
await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
await nav(`${base}/test.html?ns=${ns}p&view=steps`);
await settled({ max: LOAD_MS, until: up });
const opened = await ev('__cmwSteps().x');
await ev('(__cmwExample(1), 1)');
const atZero = await settled({ max: READY_MS, only: true, until: '__cmwSteps().x === 0 && __cmwSteps().ready.ready === true' });
await ev('(__cmwSteps({ go: 1, now: true }), 1)');
const arrived = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const onOne = await ev('(() => { const s = __cmwSteps(); return { x: s.x, inverse: s.ready.parts.inverse, invWarm: s.invWarm }; })()');
info.reopened = { opened, atZero, arrived, onOne };
ok('a page opened on plane 1 (control)', opened === 1, opened);
ok('an example loaded there puts the thread on plane 0, and ready reads true (control)', atZero.ok, atZero);
ok('taken from there to plane 1: the warm-up of its glides starts, and ready reads true', arrived.ok && onOne.x === 1 && onOne.inverse && onOne.inverse.total > 0 && onOne.inverse.done === onOne.inverse.total, onOne);
// Play from plane 0 of the default page (exp, then a Möbius map: three planes) once ready reads true: every inverse
// program it draws, its glides' and its landings', was counted, so none links after the press
await nav(`${base}/test.html?ns=${ns}g&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
await ev('(__cmwSteps({ go: 0, now: true }), 1)');
const full = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const nPlanes = await ev('__cmwSteps().planes.length'), pressAt = await ev('performance.now()');
const atPress = await ev('(() => { const q = __cmwSteps(); return { planes: q.planes, glides: q.invGlides, inv: q.ready.parts.inverse }; })()');
await ev(`(__cmwSteps({ go: ${GO_LAST} }), 1)`);
const played = await settled({ max: PLAY_MS, only: true, until: `!__cmwSteps().moving && __cmwSteps().x === ${nPlanes - 1}` });
const linked = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${pressAt}).map((x) => x.key)`), linkedAt = await ev(`GLR.profile().filter((x) => x.inv).map((x) => [Math.round(x.t0 - ${pressAt}), Math.round(x.ms), x.fs])`);
const before = await ev(`GLR.profile().filter((x) => x.inv && x.t0 <= ${pressAt}).length`);
info.play = { full, played, nPlanes, linked, linkedAt, before, atPress };
ok('Play from plane 0 once ready reads true: inverse programs were linked before the press (control)', before > 0, info.play);
ok('Play from plane 0 once ready reads true links no inverse program', full.ok && played.ok && nPlanes >= 3 && linked.length === 0, info.play);
// › pressed on a cold page as soon as it is up: the press waits for its own glide and the plane it lands on, not for
// the programs of Play's later glides (svReady's G), so its glide starts while Play's gauge still counts programs not linked
await nav(`${base}/test.html?ns=${ns}n&view=steps`);
await settled({ max: LOAD_MS, until: up });
// (Play's gauge, svReady with no G, as last read before the glide moved: a glide under way has no inverse part)
await ev(`(() => { const w = window.__sviNext = { inv: null, moved: false }; const t = () => { const q = __cmwSteps(); if (q.x > 0) { w.moved = true; return; } w.inv = q.ready.parts.inverse || w.inv; requestAnimationFrame(t); }; requestAnimationFrame(t); __cmwSteps({ go: 1 }); return 1; })()`);
const stepped = await settled({ max: PLAY_MS, only: true, until: 'window.__sviNext.moved' });
const atMotion = await ev('window.__sviNext.inv');
info.next = { stepped, atMotion };
ok('› on a cold page starts its glide before Play\'s later glides\' programs have linked', stepped.ok && !!atMotion && atMotion.total > 0 && atMotion.done < atMotion.total, info.next);
// ▶ pressed on a cold page as soon as it is up: the press waits for every glide and landing it plays (svPlay's G,
// #4216), so its glide starts with Play's gauge full: none of its glides links or first draws a program in motion. A
// glide past the jobs' cap would wait at its start in svLinkHold's hold: each inverse link begun after the motion
// started comes after a frame drawn with ▶ in the wait look (data-wait), so the hold's cue is on the screen before a
// link that blocks the page (svHoldStart), and the live region said "Preparing the glide…"
await nav(`${base}/test.html?ns=${ns}np&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
// (every animation frame from the press: Play's gauge until the glide moves (moved, its time); then whether ▶ is in the
// wait look, and the live region's words, until the play stops on the last plane)
await ev(`(() => { const w = window.__sviNext = { inv: null, moved: 0, cue: [], said: [], last: __cmwSteps().planes.length - 1 }, live = document.querySelector('.sr-only[aria-live]'); const t = () => { const q = __cmwSteps(), now = performance.now(); if (q.x > 0 && !w.moved) w.moved = now; if (!w.moved) w.inv = q.ready.parts.inverse || w.inv; else if (document.querySelector('[data-wait]')) w.cue.push(now); const s = live && live.textContent; if (s && s !== w.said[w.said.length - 1]) w.said.push(s); if (!w.moved || q.moving || q.x !== w.last) requestAnimationFrame(t); }; requestAnimationFrame(t); __cmwSteps({ play: true }); return 1; })()`);
const playStepped = await settled({ max: PLAY_MS, only: true, until: 'window.__sviNext.moved > 0' });
const playLast = await ev('window.__sviNext.last');
const playEnded = await settled({ max: PLAY_MS, only: true, until: `!__cmwSteps().moving && __cmwSteps().x === ${playLast}` });
const cue = await ev('window.__sviNext'), playAtMotion = cue.inv;
const heldLinks = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${cue.moved}).map((x) => Math.round(x.t0 - ${cue.moved}))`);
const cued = heldLinks.map((t, k) => cue.cue.some((c) => c - cue.moved < t && (k === 0 || c - cue.moved > heldLinks[k - 1])));
info.playCold = { playStepped, playAtMotion, playEnded, heldLinks, cued, said: cue.said.slice(0, 8) };
ok('▶ on a cold page starts its glide once every glide it plays has its programs linked (Play\'s gauge full), and plays to the last plane', playStepped.ok && !!playAtMotion && playAtMotion.total > 0 && playAtMotion.done === playAtMotion.total && playEnded.ok, info.playCold);
ok('▶ on a cold page: each inverse link after the motion starts comes after a frame with the hold\'s cue up, and is said', cued.every(Boolean) && (!heldLinks.length || cue.said.some((w) => /Preparing the glide/.test(w))), info.playCold);
// ▶ pressed on a cold page as soon as it is up, on a chain past the jobs' cap: the gate waits for the jobs' glides
// alone (svInvGlides, at most SV_INV_WARM_MAX), so a later glide waits at its start in svLinkHold's hold, and the cue
// row above is read where its links are real. The chain: the default page's, then z², a Möbius map and z³, saved under
// a namespace of its own, opened cold. Every animation frame from the press, as above, and whether the 10 s message
// is on the screen (#toastHost's toast with the gate's words)
const CAP = +/const SV_INV_WARM_MAX = (\d+)/.exec(fs.readFileSync(DIR + '/../../src/app/19-steps-warm.js', 'utf8'))[1];
await nav(`${base}/test.html?ns=${ns}cap&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev("(__cmwAddStep('pown', { n: 2 }), __cmwAddStep('mobius', {}), __cmwAddStep('pown', { n: 3 }), 1)");
await settled({ max: LOAD_MS, only: true, until: `(JSON.parse(localStorage.getItem('complex-map-workbench-v1:${ns}cap') || '{}').steps || []).length === 5` });
await nav(`${base}/test.html?ns=${ns}cap&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
const capAt = await ev(`(() => { const q = __cmwSteps(), P = q.planes, G = q.invGlides; return { planes: P, glides: G, t: performance.now(), past: P.slice(1).filter((b) => !G.some(([g]) => g === b)) }; })()`);
await ev(`(() => { const w = window.__sviNext = { t0: performance.now(), inv: null, moved: 0, cue: [], said: [], toast: [], last: __cmwSteps().planes.length - 1 }, live = document.querySelector('.sr-only[aria-live]'); const t = () => { const q = __cmwSteps(), now = performance.now(); if (q.x > 0 && !w.moved) w.moved = now; if (!w.moved) w.inv = q.ready.parts.inverse || w.inv; else if (document.querySelector('[data-wait]')) w.cue.push(now); const s = live && live.textContent; if (s && s !== w.said[w.said.length - 1]) w.said.push(s); const m = document.querySelector('#toastHost .toast'); if (m && /Still preparing/.test(m.textContent)) w.toast.push(Math.round(now - w.t0)); if (!w.moved || q.moving || q.x !== w.last) requestAnimationFrame(t); }; requestAnimationFrame(t); __cmwSteps({ play: true }); return 1; })()`);
const capStepped = await settled({ max: PLAY_MS, only: true, until: 'window.__sviNext.moved > 0' });
const capLast = await ev('window.__sviNext.last');
const capEnded = await settled({ max: PLAY_MS, only: true, until: `!__cmwSteps().moving && __cmwSteps().x === ${capLast}` });
const capCue = await ev('window.__sviNext');
const capLinks = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${capCue.moved}).map((x) => Math.round(x.t0 - ${capCue.moved}))`);
const capCued = capLinks.map((t, k) => capCue.cue.some((c) => c - capCue.moved < t && (k === 0 || c - capCue.moved > capLinks[k - 1])));
info.capCold = { cap: CAP, at: capAt, stepped: capStepped, ended: capEnded, firstMotion: capCue.moved ? Math.round(capCue.moved - capCue.t0) : null, links: capLinks, cued: capCued,
  said: capCue.said.slice(0, 8), message: capCue.toast.length ? { first: capCue.toast[0], frames: capCue.toast.length } : null };
ok(`▶ on a cold page past the jobs' cap: control: the jobs fill the cap (${CAP}) and a glide Play plays is past it`, capAt.planes.length >= 6 && capAt.glides.length === CAP && capAt.past.length > 0, info.capCold);
ok('▶ on a cold page past the jobs\' cap: control: an inverse program links after the motion starts (a glide past the cap held)', capStepped.ok && capLinks.length > 0, info.capCold);
ok('▶ on a cold page past the jobs\' cap: each inverse link after the motion starts comes after a frame with the hold\'s cue up, and is said, and it plays to the last plane', capCued.every(Boolean) && capCue.said.some((w) => /Preparing the glide/.test(w)) && capEnded.ok, info.capCold);
// ‹ from a middle plane with two planes ahead (the default page with a Möbius step added: four planes, on plane 1) once
// ready reads true: Play's glides ahead fill the jobs' cap, and the glide back, which ‹ plays, is still counted and
// linked before the press, so none links after it
await nav(`${base}/test.html?ns=${ns}b&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
await ev("(__cmwAddStep('mobius', {}), 1)");
await settled({ max: READY_MS, only: true, until: '__cmwSteps().planes.length >= 4' });
await ev('(__cmwSteps({ go: 1, now: true }), 1)');
const midReady = await settled({ max: READY_MS, only: true, until: '__cmwSteps().x === 1 && __cmwSteps().ready.ready === true' });
const midPlanes = await ev('__cmwSteps().planes.length'), backAt = await ev('performance.now()');
await ev('(__cmwSteps({ go: 0 }), 1)');
const wentBack = await settled({ max: PLAY_MS, only: true, until: '!__cmwSteps().moving && __cmwSteps().x === 0' });
const backLinked = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${backAt}).map((x) => x.key)`);
info.back = { midReady, midPlanes, wentBack, backLinked };
ok('‹ from plane 1 with two planes ahead once ready reads true links no inverse program', midReady.ok && wentBack.ok && midPlanes >= 4 && backLinked.length === 0, info.back);
let exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
// links that land late: ▶ waits for the chain's programs and the glide's inverse programs, and starts once they have landed
const inj = await installLateLinks(send, LATE_MS);
try {
  await nav(`${base}/test.html?ns=${ns}&view=steps`);
  await settled({ max: LOAD_MS, only: true, until: up });
  await ev('(__cmwSteps({ go: 0, now: true }), __cmwSteps({ play: true }), 1)');
  await ev(quietWatch('__sviQuiet'));
  const held = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.parts.inverse && __cmwSteps().ready.parts.inverse.total > 0 && GLR.pendingLinks > 0' });
  const pressed = await ev('(() => { const s = __cmwSteps(); return { inverse: s.ready.parts.inverse, pending: GLR.pendingLinks, x: s.x, waiting: s.moving && !s.play }; })()');
  ok(`links ${LATE_MS} ms late: ▶ waits while the programs link`, held.ok && pressed.inverse.done < pressed.inverse.total && pressed.x === 0 && pressed.waiting, pressed);
  // (the chain's programs land first, and the glide's inverse programs, asked for once the rest is ready, after them; a
  // program a frame asks for after a landing links LATE_MS more. A landing shows only when a status poll asks for it,
  // and svReady's poll in this wait may be the first: the wait stamps readyAt then, as the frame's poll does)
  const ready = await readyWait('__sviQuiet', 3 * LATE_MS + PLAY_MS);
  // (quiet.readyAt: the first poll that read ready true; the glide may start at once, and the next plane's glides link)
  const after = await ev('(() => { const s = __cmwSteps(); return { ready: s.ready, quiet: window.__sviQuiet, pending: GLR.pendingLinks, links: window.__lateLinks }; })()');
  ok(`links ${LATE_MS} ms late: ready never reads false for ${READY_AFTER_MS} ms with no link pending, and reads true`, readsReady(ready, after.quiet), after);
  const went = await settled({ max: PLAY_MS, only: true, until: '__cmwSteps().x > 0' });
  const fin = await ev('(() => { const s = __cmwSteps(); return { x: s.x, play: s.play }; })()');
  ok(`links ${LATE_MS} ms late: the glide pressed for starts, with no Retry`, went.ok && fin.x > 0, fin);
  info.late = { pressed, wait: ready, after, fin };
  exc = exc.concat((await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || '')));
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
