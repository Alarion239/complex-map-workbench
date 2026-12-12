// The tour's completion conditions and its auto-advance (notes/tour-r3/SPEC.md 7.6), with real CDP input, at
// 1440 × 900 (mouse, English) and 390 × 844 (touch, English), and the Sound chapter at 390 × 844 (touch, Russian) and
// 1440 (mouse laps round the zero and the pole). Each task: no advance without input; the tick within 300 ms of the
// event; the advance 1500 ± 150 ms after the event, whatever the pointer or keys do next (doors 700 ± 100); holds and cancels; the sound
// settings back after the chapter, after Esc and after a reload. It addresses steps by id: the pan task is Planes' first, the
// chapter's end with a task Edit a step.
// Run: test/<you>_cdp/q.sh test/tour_auto_cmd.js
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const U = `http://localhost:${PORT}/test.html`;
const R = [], noCheck = [];   // (the rows whose precondition the runner's lateness denied are made again, or made no check; the latter are listed in the result's noCheck)
const check = (name, pass, detail) => R.push([name, !!pass, detail]);
// (a step waits on the page's state, through waitOn: a wait that has not come true by its limit records a failure that names its
// condition, and the closing row 'no wait timed out' reports them. What stays a time is input timing (a gesture's steps and holds,
// the helpers' polls) and the controls that must wait for something not to happen (stays, the countdown's sampled labels))
const waitFails = [];
const { until: waitOn } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails: waitFails, only: true, max: 20000 });
// (the tour is not moving: no strip busy, no glide or fade of the lit patch running; or no tour)
const IDLE = `!Tour.isActive() || (!document.querySelector('.tour-strip[aria-busy]') && !!Tour.lit() && !Tour.lit().moving)`;
// (cond: what the page reports once the action has taken effect, and then the tour is not moving)
const settle = (cond) => waitOn(cond ? `(${cond}) && (${IDLE})` : IDLE);
// (the tour has ended: no tour on, no strip or shade left)
const ENDED = `!Tour.isActive() && !document.querySelector('.tour-root')`;
// (a frame drawn after the input: its handlers have run and the page has painted what they changed)
const frames = () => ev('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
const TOOL_ON = (t) => `!!document.querySelector('.tool.on[data-tool]') && document.querySelector('.tool.on[data-tool]').dataset.tool === ${JSON.stringify(t)}`;
const FORMULA_FOCUS = `!!document.activeElement && document.activeElement.matches('#secFormula input, #secFormula textarea, #secFormula [contenteditable]')`;
const SOUND_ON = `Sound.prefs().on === true && Sound.prefs().sonify === true`;
const cur = async () => { const c = await ev('Tour.current()'); return c ? c.chapter + '/' + c.id : null; };
const lit = () => ev('Tour.lit()');
logs();
const open = async (ns, w, h, dark, mobile, lang) => {
  await view(w, h, dark, mobile);
  await nav(U + '?ns=' + ns + (lang ? '&lang=' + lang : ''));
  await ev('Tour.dismissSuggestion()');
};
// a step by its 'chapter/id', its index read from the tour's chapters (which differ between the views)
const goStep = async (path) => {
  const [chapter, id] = path.split('/');
  const i = await ev(`(() => { const c = Tour._t.CHAPTERS.find((x) => x.id === ${JSON.stringify(chapter)}); return c ? c.steps.findIndex((s) => s.id === ${JSON.stringify(id)}) : -1; })()`);
  if (i < 0) throw new Error('no step ' + path);
  await ev(`Tour.start({ chapter: '${chapter}', step: ${i} })`);
  // (the tour is on the step, its shade is drawn and the page is quiet: the planes' frames done, no animation running)
  await settled({ max: 15000, until: `(() => { const c = Tour.current(), s = document.querySelector('.tour-shade'); return !!c && c.chapter === ${JSON.stringify(chapter)} && c.step === ${i} && !!s && !!s.getAttribute('d'); })()` });
};
// polls until f() (an expression) is truthy; returns the ms waited, or null after max ms
const until = async (expr, max = 8000, poll = 40) => { const r = await settled({ until: expr, max, only: true, poll }); return r.at >= 0 ? r.at : null; };
// waits for the step to change from id; returns ms since t0
const advancedAt = async (id, t0, max = 9000) => { while (Date.now() - t0 < max) { if ((await cur()) !== id) return Date.now() - t0; await sleep(25); } return null; };
// the moment the step shows done, polled from t0, and what the countdown then has left. The countdown runs from the step's
// done, which an action that compiles a formula or rebuilds the chain can precede by that work's time (a spike blocks the page,
// and the poll with it): the advance is measured from the poll and expected as the countdown's own `left`, which never exceeds CD_MS.
// A blocked main thread also fires the countdown's timer late, by up to the blocked time: the page's long tasks (PerformanceObserver,
// buffered) are summed over the wait, so the advance may be late by what was blocked and never early
// The page's own record of when it could not run anything: its long tasks, and a heartbeat (a 10 ms timer, whose beats also log the
// moment the tour's step changes): a gap between two beats is time the main thread was blocked or the machine took its core, which no
// long task records when the page was not running at all. The advance is timed from the beat that sees the step change, so the
// runner's own latency (a poll that a loaded machine delays) is not in it
const ltInstall = () => ev(`(() => {
  if (!window.__lt) { window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.startTime + e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch (e) { window.__lt = null; } }
  if (!window.__hb) {
    const h = window.__hb = { ticks: [], steps: [], id: undefined }, id = () => { const c = Tour.current(); return c ? c.chapter + '/' + c.id : null; };
    h.id = id();
    setInterval(() => { const p = performance.now(), i = id(); h.ticks.push(p); if (i !== h.id) { h.steps.push([p, h.id, i]); h.id = i; } if (h.ticks.length > 30000) h.ticks.splice(0, 15000); }, 10);
  }
  return !!window.__lt;
})()`);
const HB_GAP_MS = 60;   // a gap this long between two beats: the page ran nothing
const BUSY_MS = 300;   // a long task that ended less than this ago, or a program still linking: the page is busy
// (the 6 s is counted from the page's last busy moment: a formula's compile and link on a loaded runner take as long as they take,
// and the limit is on how long the page then takes to show done once it is idle. A step that is never done still gives up 6 s
// after the page goes quiet; the poll's own blocked wait ends in a long task, so it counts as busy)
const doneAt = async (t0, max = 6000) => {
  await ltInstall();
  let from = t0;
  for (const cap = t0 + 120000; Date.now() < cap;) {
    const L = await ev(`(() => { const l = Tour.lit(), T = window.__lt || [], p = performance.now(); return { left: l && l.done && l.countdown && l.countdown.left != null ? l.countdown.left : null, p, busy: (typeof GLR !== 'undefined' && GLR.pendingLinks > 0) || (T.length > 0 && p - T[T.length - 1][1] < ${BUSY_MS}) }; })()`);
    if (L.left != null) return { t: Date.now(), p: L.p, left: L.left, after: Date.now() - t0 };
    if (L.busy) from = Date.now();
    if (Date.now() - from >= max) return null;
    await sleep(15);
  }
  return null;
};
const leftOk = (d) => !!d && d.left != null && d.left <= CDMS + 20;
// the advance from a doneAt: the countdown's timer is due `left` ms after the poll. It fires at the end of any long task that covers
// that moment (a blocked main thread runs it late, never early), and the advance's own work (a chapter change) is a long task that
// starts at the due moment and shows when it ends. The advance must come between the due time and that end, within the poll's
// tolerance. Time is the page's clock, read in the poll that sees the advance. The page's blocked ms (long tasks) are reported
// The advance is read from the heartbeat's log of the step changes: the beat that first sees the step leave id after the poll that
// showed done. `stalls`: the page's long tasks and its beat gaps, merged, as the time it ran nothing; the timer is due at the poll's
// time + left, fires at the end of any stall that covers that moment, and the step's own change is a stall that starts there (within
// STALL_JOIN_MS of the end of the one before): exp is that moment, after the chain of them. judge(left) is the check against a due moment
// `left` ms after the poll: the advance at least left - tol after it, and at most exp + tol
// (a stall that starts up to STALL_JOIN_MS after the due moment is the step's own change. With the CPU slowed 4× it started 0–27 ms after the
// timer in 83 of 84 measured advances and 35 ms after in one; 60 ms is the next step up from that, not a general allowance)
const STALL_JOIN_MS = 60;
const stallEnd = (stalls, p, left) => { let f = p + left; for (const [a, b] of stalls) if (a <= f + STALL_JOIN_MS && f < b) f = b; return f - p; };
const advanceFrom = async (id, d, tol) => {
  let ch = null;
  for (const t1 = Date.now() + 9000; Date.now() < t1;) {
    ch = await ev(`(() => { const h = window.__hb; if (!h) return null; const s = h.steps.find(([p, from]) => from === ${JSON.stringify(id)} && p >= ${d ? d.p : 0}); return { p: s ? s[0] : null, now: performance.now() }; })()`);
    if (ch && ch.p != null) break;
    await sleep(25);
  }
  const p1 = ch ? (ch.p != null ? ch.p : ch.now) : 0;
  const stalls = d ? await ev(`(() => { const T = (window.__lt || []).map((x) => x.slice()), B = (window.__hb || { ticks: [] }).ticks; for (let i = 1; i < B.length; i++) if (B[i] - B[i - 1] > ${HB_GAP_MS}) T.push([B[i - 1], B[i]]);
    T.sort((x, y) => x[0] - y[0]); const m = []; for (const t of T) { if (t[1] <= ${d.p} || t[0] >= ${p1}) continue; if (m.length && t[0] <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], t[1]); else m.push(t.slice()); } return m; })()`) : [];
  const at = d ? Math.round(p1 - d.p) : null;
  const judge = (left, withStalls = true) => { const exp = Math.round(stallEnd(withStalls ? stalls : [], d.p, left)); return { exp, ok: at != null && at >= left - tol && at <= exp + tol }; };
  const j = d ? judge(d.left) : { exp: 0, ok: false }, blocked = d ? Math.round(stalls.reduce((sum, [a, b]) => sum + Math.max(0, Math.min(b, p1) - Math.max(a, d.p)), 0)) : 0;
  return { at, exp: j.exp, blocked, ok: leftOk(d) && j.ok, judge: d ? judge : null };
};
// an advance check on the page's clock: the moment done shows, polled from t0 (a step whose countdown is held has none until the hold
// ends), then the advance from it. The result is advanceFrom's with the doneAt as .d; no doneAt reads as not ok
const advanceAfter = async (id, t0, tol) => { const d = await doneAt(t0); const a = await advanceFrom(id, d, tol); a.d = d; return a; };
// a main-thread block of ms across the countdown's due moment (d from doneAt), from 100 ms before it: as a program link makes on a
// software GPU, so the timer fires late by the rest of the block
const blockAtDue = (d, ms = 400) => ev(`setTimeout(() => { const t0 = performance.now(); while (performance.now() - t0 < ${ms}); }, Math.max(0, ${d ? d.p + d.left : 1000} - 100 - performance.now())); 1`);
// an input sent when the page's clock is 1 s into the countdown (d from doneAt), whatever the runner's load: waits for that
// moment on the page's clock, sends it with send(), and returns the page's time when the event (evName) reached the page, or null.
// An event that reached the page after the countdown's due moment, because the page was blocked, proves nothing: the check
// compares it with d.p + d.left
const inputAtPlus1s = async (d, evName, send) => {
  await ev(`window.__inAt = null; window.addEventListener(${JSON.stringify(evName)}, () => { if (window.__inAt == null) window.__inAt = performance.now(); }, true); 1`);
  const due = d ? d.p + d.left - CDMS + 1000 : 0;
  while (d && (await ev('performance.now()')) < due) await sleep(10);
  await send();
  await until('window.__inAt != null', 3000, 10);
  return ev('window.__inAt');
};
const stays = async (id, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await cur()) !== id) return false; await sleep(200); } return true; };
// (a phone page polls slowly under software rendering: the phone checks allow the poll's own latency)
const CDMS = 1500;   // the countdown (Tour._t.CD_MS: Alexander's 1 to 2 s, #250)
// (a loaded runner can take the clicks' 250 ms waits past the 1.5 s countdown: the tour is then on the step after, which only done leads to)
const taskDone = (next) => `document.querySelector('.ts-l2').classList.contains('done') || (() => { const c = Tour.current(); return !!c && c.chapter + '/' + c.id === '${next}'; })()`;
const c3Done = taskDone('construct/follow');
const INPUT_ROOM_MS = 600, INPUT_TRIES = 3;   // an input 1 s into the countdown needs the poll that shows done to come 600 ms or more before it is due; a row is made again that often
const SPIKE_ROOM_MS = 300;   // the countdown's time left, at the poll that shows done, that a block across its due moment needs
const HELD_TRIES = 3;   // the formula field's hold: the sequence is run again when the countdown ran out before the text arrived (below)
const mdrag = async (x0, y0, x1, y1) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 }); for (let i = 1; i <= 10; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10, button: 'left', buttons: 1 }); await sleep(16); } await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 }); };
const T = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p[0], y: p[1], id: 1, radiusX: 4, radiusY: 4, force: 1 })) });
const tdrag = async (x0, y0, x1, y1, holdMs = 0) => { await T('touchStart', [[x0, y0]]); if (holdMs) await sleep(holdMs); for (let i = 1; i <= 10; i++) { await T('touchMove', [[x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10]]); await sleep(16); } await T('touchEnd', []); };
const tap = async (x, y) => { await T('touchStart', [[x, y]]); await sleep(50); await T('touchEnd', []); };
const paneBox = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; })()`);
const plane = async () => { await waitOn('!!(Tour.lit() && Tour.lit().anchor)'); const L = await lit(); if (L && L.anchor) return L.anchor; throw new Error('no anchor at ' + (await cur()) + ' active ' + (await ev('Tour.isActive()'))); };
const tickAfter = async (t0) => { const w = await until(`document.querySelector('.ts-l2').classList.contains('done')`, 3000, 20); return w == null ? null : w + (Date.now() - t0) - w; };

// ---------------- 1440 × 900, mouse, English
await open('au1', 1440, 900, false, false);
// the pan task (One plane at a time), and the chapter's end with a task (the chip f₁) with the chapter after it
const PAN = 'planes/plane';
const KEYSTEP = 'planes/step';
const AFTERKEY = 'playing/play';
const KEYCHIP = '#svStrip .sv-step[data-k="1"] .sv-fchip';
// X: no advance without input; a pan of empty space ticks it at once; CD_MS after the release it moves on
await goStep(PAN);
check('x: nothing advances in 3.5 s without input', await stays(PAN, 3500));
let a = await plane();
let x = a.l + 150, y = a.b - 90;
await mdrag(x, y, x + 60, y - 30);
let t0 = Date.now();
let tk = await until(`document.querySelector('.ts-l2').classList.contains('done')`, 2000, 15);
check('x: the tick within 300 ms of the pan', tk != null && tk <= 300, tk);
// (the advance is measured on the page's clock from the moment done shows, late only as far as the page was blocked: a 400 ms
// block across the due moment delays it, and the check still reads it as on time)
const dX = await doneAt(t0);
const spikesX = !!dX && dX.left >= SPIKE_ROOM_MS;
if (spikesX) await blockAtDue(dX);
const aX = await advanceFrom(PAN, dX, 150);
check('x: moves on 1500 ± 150 ms after the release', aX.ok, [aX, dX]);
if (!spikesX) noCheck.push('x: the 400 ms block (the poll saw done with less than ' + SPIKE_ROOM_MS + ' ms left)');
check('x: the long-task record sees the 400 ms block and the advance followed it', !spikesX || (aX.blocked >= 350 && aX.at >= dX.left + 200), [spikesX, aX]);
// Draw: the disc; an input at +1 s changes nothing: the advance stays at CD_MS after the event
const disc = await center('#tools > .tool[data-tool="disc"]', { shown: true });
const hd = await center('header .mark', { shown: true });
const drawAttempt = async () => {
  await goStep('basics/draw');
  await click(disc[0], disc[1]); await settle(TOOL_ON('disc'));
  a = await paneBox('#paneL');
  await mdrag(a.l + 120, a.b - 140, a.l + 170, a.b - 100);
  t0 = Date.now();
  const d = await doneAt(t0);
  if (d && d.left < INPUT_ROOM_MS) return { late: true, d };   // (the poll saw done after the moment of the input: made again)
  const at = await inputAtPlus1s(d, 'click', () => click(hd[0], hd[1]));
  if (at != null && at >= d.p + d.left) return { late: true, d, at };   // (the page was blocked, so the input reached it after the due moment, which proves nothing: made again)
  return { d, at, adv: await advanceFrom('basics/draw', d, 150) };
};
let rw = await drawAttempt();
for (let n = 1; n < INPUT_TRIES && rw.late; n++) rw = await drawAttempt();
check('draw: an input at +1 s changes nothing: CD_MS after the event', !rw.late && rw.adv.ok && rw.at != null && rw.at < rw.d.p + rw.d.left, rw);
// live region: the result line once, then "Next step in 1.5 s."
await goStep('basics/draw');
await click(disc[0], disc[1]); await settle(TOOL_ON('disc'));
await mdrag(a.l + 220, a.b - 140, a.l + 260, a.b - 110);
await until(`/^Done\\./.test(document.querySelector('.tour-sr[aria-live]:not(#tourSay)').textContent)`, 5000, 25);
let liveT = await ev(`document.querySelector('.tour-sr[aria-live]:not(#tourSay)').textContent`);
check('live region: "Done.", the result line and "Next step in 1.5 s."', /^Done\. The next plane shows its image under F\. Next step in 1\.5 s\.$/.test(liveT), liveT);
await advancedAt('basics/draw', Date.now());
// the chapter's last task: the chip f₁; an input at +1 s does not restart the countdown
await goStep(KEYSTEP);
// (the step opens the Inspector, which slides in: the chip is read once the tour's strip has stopped moving)
await until('!(Tour.lit() || {}).moving', 3000);
const kc = await center(KEYCHIP, { shown: true });
check('key: the chip f₁ is there', !!kc, kc);
if (kc) {
  await ltInstall();
  await click(kc[0], kc[1]);
  t0 = Date.now();
  tk = await until(`document.querySelector('.ts-l2').classList.contains('done')`, 2000, 15);
  check('key: ticked within 300 ms', tk != null && tk <= 300, tk);
  // (the countdown runs on the page's clock: the wheel comes when that clock is 1 s into it, and the advance is measured on it
  // too, late only as far as the page was blocked, as the formula step's is. A wheel that reached the page after the countdown's
  // due moment, because the page was blocked, proves nothing and fails the check)
  // (a poll that saw done with less than INPUT_ROOM_MS left, because the runner was late, is past the wheel's moment: the step cannot be done again
  // from here, so the wheel is not sent and the advance alone is judged, the wheel row being held to what it could test)
  const dK = await doneAt(t0), wheelLate = !!dK && dK.left < INPUT_ROOM_MS;
  const wheelAt = wheelLate ? null : await inputAtPlus1s(dK, 'wheel', () => send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 700, y: 400, deltaX: 0, deltaY: 40 }));
  const aK = await advanceFrom(KEYSTEP, dK, 300);
  if (wheelLate) noCheck.push('key: the wheel at +1 s (the poll saw done with less than ' + INPUT_ROOM_MS + ' ms left)');
  check('key: a wheel at +1 s changes nothing: CD_MS after the done, late only as far as the page was blocked', aK.ok && (wheelLate || (wheelAt != null && wheelAt < dK.p + dK.left)), [aK, dK, wheelAt, wheelLate]);
}
try {
// a hold: the palette left open 6 s (Palette and keys: its task is done when it opens)
await goStep('keys/palette');
await key('k', 4); t0 = Date.now();
check('palette: the palette opens and the task ticks', (await until(`document.querySelector('.ts-l2').classList.contains('done')`, 2000)) != null);
check('palette: no advance while it stays open (6 s)', await stays('keys/palette', 6000));
const hold = await lit();
check('palette: the countdown is held by the layer', hold && hold.countdown.state === 'held' && hold.countdown.held.includes('layer'), hold && hold.countdown);
// (no "Next step in 1.5 s" while held; said when the hold ends. The strip's own live region, not
// #tourSay, which a chapter's end creates)
const liveH = await ev(`document.querySelector('.tour-sr[aria-live]:not(#tourSay)').textContent`);
check('palette: while held the live region does not promise 1.5 s', !/1\.5 s/.test(liveH), liveH);
await key('Escape'); t0 = Date.now();
// (the hold ends and the countdown runs again from its full length: it is read from the poll that sees it run)
const dPal = await doneAt(t0);
await until(`document.querySelector('.tour-sr[aria-live]:not(#tourSay)').textContent === 'Next step in 1.5 s.'`, 1000, 20);
const liveR = await ev(`document.querySelector('.tour-sr[aria-live]:not(#tourSay)').textContent`);
check('palette: once it closes the live region says "Next step in 1.5 s."', liveR === 'Next step in 1.5 s.', liveR);
// (keys/palette is not the chapter's last step: it moves on CD_MS after the palette closes)
const aPal = await advanceFrom('keys/palette', dPal, 250);
check('palette: moves on CD_MS after it closes', aPal.ok, [aPal, dPal]);
} catch (e) { check('a hold: the palette left open 6 s' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// (r3 review regress-1) a set added with Enter: the app empties the field, which keeps the focus; an empty field holds
// nothing, so it moves on CD_MS after Enter. A field with text not yet sent holds it
await goStep('basics/formula');
const fi = await center('#secFormula input, #secFormula textarea, #secFormula [contenteditable]', { shown: true });
if (fi) {
  await click(fi[0], fi[1]); await settle(FORMULA_FOCUS);
  await ev(`(() => { const e = document.activeElement; e.value = ''; })()`);
  // (the countdown runs from the step's done, which follows Enter by the formula's compile: the advance is measured from
  // the moment done shows, and the countdown may fire late only as far as the page was blocked)
  await type('|z-1|<2'); await key('Enter'); t0 = Date.now();
  const dD = await doneAt(t0);
  check('formula: done by the formula field (via formula)', !!dD && dD.left != null, dD);
  // (a main-thread block across the countdown's due moment: the timer fires about 300 ms late)
  // (the block starts 100 ms before the due moment: a poll that saw done with less than SPIKE_ROOM_MS left, because the runner was late, cannot place
  // it across that moment, and then the record of the spike has nothing to see)
  const spikes = !!dD && dD.left >= SPIKE_ROOM_MS;
  if (spikes) await blockAtDue(dD);
  const aD = await advanceFrom('basics/formula', dD, 250);
  check('formula: added with Enter, the focus still in the emptied field: moves on CD_MS after it is done, late only as far as the page was blocked', aD.ok, [aD, dD, await ev('document.activeElement && document.activeElement.id')]);
  if (!spikes) noCheck.push('formula: the 400 ms spike (the poll saw done with less than ' + SPIKE_ROOM_MS + ' ms left)');
  check('formula: the long-task record sees the 400 ms spike and the advance followed it', !spikes || (aD.blocked >= 350 && aD.at >= dD.left + 200), [spikes, aD]);
  // (controls: the advance check keeps both its bounds. The same advance, judged against a due moment 0.5 s after the advance, came before it; against
  // one 1 s before it, with no stall counted, it came later than nothing explains: neither is ok, whatever the load of this run)
  check('formula: control: an advance 0.5 s before its due moment is not ok', !!aD.judge && !aD.judge(aD.at + 500).ok, aD.at);
  check('formula: control: an advance 1 s after its due moment, with no stall to explain it, is not ok', !!aD.judge && !aD.judge(aD.at - 1000, false).ok, aD.at);
  // (the text is typed within the countdown that Enter started. When the runner or the page was so late that the step had moved on before the text
  // reached the page, that countdown ran out with nothing held: the attempt tests no hold, and the sequence is run again, up to HELD_TRIES times;
  // a step that is still here when the text has arrived and then moves on in 5 s is the failure)
  let heldOk = false, heldInfo = null;
  for (let tries = 0; tries < HELD_TRIES && !heldOk; tries++) {
    await goStep('basics/formula');
    await click(fi[0], fi[1]); await settle(FORMULA_FOCUS);
    await ev(`(() => { const e = document.activeElement; e.value = ''; })()`);
    await type('|z|<1'); await key('Enter'); await settle(`document.querySelector('.ts-l2').classList.contains('done')`);
    await type('0<'); await frames();
    if ((await cur()) !== 'basics/formula') { heldInfo = ['the step moved on before the text reached the page, ' + (tries + 1) + ' tries', await lit()]; continue; }
    heldOk = await stays('basics/formula', 5000); heldInfo = await lit();
    break;
  }
  check('formula: held while the field holds text not yet sent (5 s)', heldOk, heldInfo);
  await key('Backspace'); await key('Backspace'); t0 = Date.now();
  const aF2 = await advanceAfter('basics/formula', t0, 250);
  check('formula: moves on CD_MS after that text is gone', aF2.ok, aF2);
} else check('formula: the field is there', false);
// doneAt's limit, on a step whose done is stubbed (Tour.lit replaced for the check, then restored): a page that stays busy (a 400 ms
// block each second, as a slow compile makes) and shows done after 8 s is waited for, because the 6 s is counted from the page's
// last busy moment; a step that is never done, on a page busy for 3 s, gives up 6 s after that, so the limit is not loosened
const stubLit = (doneAfter, busyFor) => ev(`(() => { window.__realLit = window.__realLit || Tour.lit; const t0 = performance.now(); Tour.lit = () => performance.now() - t0 < ${doneAfter} ? { done: false } : { done: true, countdown: { left: 1000 } }; window.__stubIv = setInterval(() => { const a = performance.now(); while (performance.now() - a < 400); if (performance.now() - t0 > ${busyFor}) clearInterval(window.__stubIv); }, 1000); return 1; })()`);
const unstubLit = () => ev(`(() => { clearInterval(window.__stubIv); if (window.__realLit) Tour.lit = window.__realLit; return 1; })()`);
try {
  await stubLit(8000, 7000);
  const tB = Date.now(), dB = await doneAt(tB), waitedB = Date.now() - tB;
  check('doneAt: a step that shows done after 8 s of a busy page is waited for (the 6 s counts from the last busy moment)', !!dB && dB.left === 1000 && waitedB >= 8000, { dB, waitedB });
  await unstubLit(); await stubLit(1e9, 3000);
  const tN = Date.now(), dN = await doneAt(tN), waitedN = Date.now() - tN;
  check('doneAt: a step that is never done gives up 6 s after the page is quiet (the limit is not loosened)', dN === null && waitedN >= 9000 && waitedN < 11500, { dN, waitedN });
} finally { await unstubLit(); }
} catch (e) { check('a focused text field holds it' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// a finger, here the mouse, held down does not hold it: it moves on CD_MS after the task's event
await goStep(PAN);
a = await plane(); x = a.l + 150; y = a.b - 90;
await mdrag(x, y, x + 50, y - 20); t0 = Date.now();
await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x + 50, y: y - 20, button: 'left', clickCount: 1 });
const aH = await advanceAfter(PAN, t0, 250);
check('held down: moves on CD_MS after the event all the same', aH.ok, aH);
await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 50, y: y - 20, button: 'left', clickCount: 1 });
} catch (e) { check('a finger, here the mouse, held down' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// the page hidden holds it (document.hidden and visibilitychange, as a switch of tabs gives them; a frozen page in
// headless Chrome stops its frames for good, so it is not used here)
await goStep(PAN);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
await ev(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); 1`);
check('a hidden page: no advance in 5 s', await stays(PAN, 5000), await lit());
await ev(`delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); 1`); t0 = Date.now();
const aV = await advanceAfter(PAN, t0, 200);
check('a hidden page: CD_MS after it shows again', aV.ok, aV);
} catch (e) { check('the page hidden (frozen) holds it' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// cancels: a press on the strip's text; Back; a step reached with Back; Move on by itself off
await goStep(PAN);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
const dT = await doneAt(Date.now());
await until(`(() => { const l = Tour.lit(); return !!l && l.done && !l.moving; })()`, 3000, 20);
const txt = await center('.ts-l1', { shown: true });
await click(txt[0], txt[1]);
const aT = await advanceFrom(PAN, dT, 700);
check('a laptop\'s strip text is plain: a press on it neither opens anything nor stops the advance', aT.ok && !(await ev(`!!document.querySelector('#tourWhy') && document.querySelector('#tourWhy').isConnected`)));
const bk = await center('.ts-back', { shown: true });
await click(bk[0], bk[1]); await settle(`!!Tour.current() && Tour.current().chapter + '/' + Tour.current().id === ${JSON.stringify(PAN)}`);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
check('a step reached with Back: tick, no advance in 6 s', await stays(PAN, 6000) && (await lit()).done);
await ev('Tour.auto(false)');
await goStep(PAN);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
check('Move on by itself off: tick and ring, no advance in 6 s', await stays(PAN, 6000) && (await ev(`document.querySelector('.ts-next').classList.contains('ready')`)));
await ev('Tour.auto(true)');
} catch (e) { check("cancels: a press on the strip's text" + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// a chapter's end with a task (the chip f₁): tick and
// result, then 3 s into the next chapter
await goStep(KEYSTEP);
const rectOf = (js) => ev(`(() => { const e = ${js}; if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
const keySel = `document.querySelector('${KEYCHIP}')`;
await until('!(Tour.lit() || {}).moving', 3000);
const st = await rectOf(keySel);
await click(st[0], st[1]);
t0 = Date.now();
const dP = await doneAt(t0);
await until(`(() => { const l = Tour.lit(); return !!l && !!l.countdown && l.countdown.state === 'running' && /Planes done ✓/.test(document.querySelector('#tourLead').textContent); })()`, 5000, 25);
// (the result line: the step's then, and the chapter done: "Planes done ✓" after Edit a step)
check('the chapter\'s last task: tick and result', /Planes done ✓/.test(await ev(`document.querySelector('#tourLead').textContent`)) && (await lit()).countdown.state === 'running', [await ev(`document.querySelector('#tourLead').textContent`), await lit()]);
const aP = await advanceFrom(KEYSTEP, dP, 250);
check(`the chapter's last task: moves on CD_MS after, into ${AFTERKEY} (late only as far as the page was blocked)`, aP.ok && (await cur()) === AFTERKEY, [aP, dP, await cur()]);
// once a task is done the spotlight steps aside: the shade fades and lets presses through
await goStep(PAN);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
await until(`(() => { const s = document.querySelector('.tour-root .tour-dim'); return !!s && +getComputedStyle(s).opacity < 0.05; })()`, 5000, 25);   // (the shade's fade, not a fixed time for it)
const qq = await ev(`(() => { const L = Tour.lit(), s = document.querySelector('.tour-root .tour-dim'); const e = document.elementFromPoint(innerWidth - 40, innerHeight - 40); return { quiet: L.quiet, op: getComputedStyle(s).opacity, hit: e && !e.closest('[data-tour]') }; })()`);
check('done: the spotlight steps aside (quiet, faded, presses reach the app)', qq.quiet && +qq.op < 0.05 && qq.hit, qq);
} catch (e) { check("a chapter's end with a task" + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// reduced motion: Next counts down "Next in 2 s", "Next in 1 s" (the seconds left of 1.5)
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await goStep(PAN);
a = await plane(); await mdrag(a.l + 150, a.b - 90, a.l + 200, a.b - 120);
const labels = [];
for (let i = 0; i < 14; i++) { labels.push(await ev(`document.querySelector('.ts-next') && document.querySelector('.ts-next').textContent`)); await sleep(250); }   // (a control: the countdown's labels are sampled over its seconds, four a second)
check('reduced motion: Next reads "Next in 2 s", "Next in 1 s"', ['Next in 2 s', 'Next in 1 s'].every((l) => labels.includes(l)), labels);
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
await ev('Tour.stop()'); await settle(ENDED);

} catch (e) { check('reduced motion: Next counts down' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- the Constructions chapter at 1440 (mouse): "Drag z2 across the line" is done by a disc turning into a
// half-plane or its outside, and the outside is only a complement flip (issue #34, T4)
await goStep('construct/c3');
const w2s = (x, y) => ev(`__cmwPlaneMenu().w2s('L', ${x}, ${y})`);
const c3b = await center('#constructTools .tool[data-tool="circle3"], #tools .tool[data-tool="circle3"]', { shown: true });
if (c3b) { await click(c3b[0], c3b[1]); await settle(TOOL_ON('circle3')); }
for (const p of [[-1.5, -0.5], [1, -1], [0.25, 1.25]]) { const q = await w2s(p[0], p[1]); await click(q[0], q[1]); await frames(); }
check('construct: the circle task is done', (await until(c3Done, 2500)) != null, [await cur(), await lit()]);
check('construct: the tour moves on to the family step', (await advancedAt('construct/c3', Date.now() - 200, 6000)) != null && (await cur()) === 'construct/follow', await cur());
const sel = await center('#tools .tool[data-tool="select"]', { shown: true });
if (sel) { await click(sel[0], sel[1]); await settle(TOOL_ON('select')); }
// (one drag from above the line to well below it: the disc turns into its outside in a step, never being a half-plane)
const z2a = await w2s(0.25, 1.25), z2c = await w2s(0.25, -2.2);
await mdrag(z2a[0], z2a[1], z2c[0], z2c[1]);
check('construct: dragging z2 across the line ticks the step (the disc becomes its outside)', (await until(taskDone('construct/meet'), 2500)) != null, [await cur(), await lit()]);
await ev('Tour.stop()'); await settle(ENDED);
} catch (e) { check('the Constructions chapter at 1440' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- the Sound chapter at 1440 (mouse): Grieg, the phase lines' laps, a loop; the settings come back
await ev(`Sound.set({ on: false, sonify: false }, { quiet: true }); 1`);
await goStep('sound/song');
// (the strip shows Listen once the song scene is in, 1.5 to 3 s after the start on a loaded machine)
await until(`[...document.querySelectorAll('.ts-act')].some((e) => e.getClientRects().length && e.offsetParent !== null)`, 6000);
await settled({ max: 15000 });   // (the song scene's frames and shader compiles are done before the press, so the playback is timed alone)
// (and until the chain is ready to glide (__cmwSteps().ready.ready): its programs linked, its carried colour's
// warm draw made (SV_WARM_IDLE_MS after the chain changed and after the last input) and its idle jobs done (the pole tracks, the outer ring, the meshes). Without
// a parallel compile the programs link one at a time in idle time; a link, and the warm draw, takes a second or more on a software
// renderer, which during the playback holds back the captions' timers until two fire in one task)
await settled({ max: 60000, until: `!(window.__cmwSteps && __cmwSteps().on) || __cmwSteps().ready.ready` });
const ab = await center('.ts-act', { shown: true });
await ltInstall();
// (the captions are logged in the page, with the page's clock, as they change: the tour's own timers set them, and a CDP
// poll over a loaded machine sees them seconds late or skips one)
await ev(`(() => { window.__caps = []; let last = null; const note = () => { const e = document.querySelector('#tourLead'), t = e ? e.textContent : null; if (t !== last) { last = t; window.__caps.push([performance.now(), t]); } }; note(); window.__capObs = new MutationObserver(note); window.__capObs.observe(document.body, { childList: true, characterData: true, subtree: true }); return 1; })()`);
await click(ab[0], ab[1]); t0 = Date.now(); const p0 = await ev('performance.now()');
let durMs = 0;
while (Date.now() - t0 < 30000) {
  // (the function's Listen along; its duration is the circle's length at the zoom, 250 px/s)
  if (!durMs) durMs = 1000 * ((await ev(`(() => { const s = __cmwSound(); return s.listenFn ? s.listenFn.dur : 0; })()`)) || 0);
  if ((await cur()) !== 'sound/song') break;
  await sleep(40);   // (the poll of the sound chapter's captions)
}
const caps = ((await ev('window.__caps.slice()')) || []).filter((c) => c[1] != null).map((c) => [c[0] - p0, c[1].slice(0, 24)]);
await ev('window.__capObs.disconnect(); 1');
const capAt = (re) => (caps.find((c) => re.test(c[1])) || [null])[0];
// (the Mountain King's F is costly, so Listen along samples it first (f181c88, "Preparing to listen along")
// and starts seconds after the press: the fractions are counted from the playback's start, its first caption)
const capT0 = capAt(/^Each note is/);
// (a caption shows when the page's timer runs: a blocked main thread, the page's long tasks, runs it late by what was blocked, never early)
const lts = await ev('(window.__lt || []).slice()');
// the judge: the caption `re` shows at `frac` of the `dur` ms playback, counted from the first caption, within CAP_TOL_MS early
// and CAP_TOL_MS late plus the long-task time (page clock, from the press `p0`) in the window it was due in
const CAP_TOL_MS = 300;
const capJudge = (cs, ls, p, dur, re, frac) => {
  const at = (r) => (cs.find((c) => r.test(c[1])) || [null])[0], t0c = at(/^Each note is/), t = at(re);
  if (t0c == null || t == null) return false;
  const obs = t - t0c, exp = frac * dur, lo = p + t0c + exp - CAP_TOL_MS, hi = p + t0c + obs;
  const blocked = (ls || []).reduce((n, [x, y]) => n + Math.max(0, Math.min(y, hi) - Math.max(x, lo)), 0);
  return obs >= exp - CAP_TOL_MS && obs <= exp + CAP_TOL_MS + blocked;
};
const capOn = (re, frac) => capJudge(caps, lts, p0, durMs, re, frac);
// (its controls, on a made-up log with a 10 s piece and the press at page time 1000: on time passes; a caption 900 ms late with no long task
// fails; the same one with a 700 ms long task over its due time passes, late only as far as the page was blocked; a caption 500 ms early
// fails; a missing caption fails)
const CAP_FAKE = (dt) => [[0, 'Each note is'], [2000 + dt, 'Each step is'], [2900, 'The crack is'], [5100, 'The second lap']];
const capCtl = [capJudge(CAP_FAKE(0), [], 1000, 10000, /^Each step is/, 0.2), !capJudge(CAP_FAKE(900), [], 1000, 10000, /^Each step is/, 0.2),
  capJudge(CAP_FAKE(900), [[3000, 3700]], 1000, 10000, /^Each step is/, 0.2), !capJudge(CAP_FAKE(-500), [], 1000, 10000, /^Each step is/, 0.2),
  !capJudge(CAP_FAKE(0).slice(0, 2), [], 1000, 10000, /^The crack is/, 0.29)];
check('Grieg: the caption judge passes on time and when blocked, fails late unblocked, early and missing', capCtl.every(Boolean), capCtl);
check('Grieg: captions change at 0.2, 0.29 and 0.51 of the playback (± 300 ms, from its start, late only as far as the page was blocked: the branch-point pairs, the second downbeat crack, the second lap)', durMs > 0 && capT0 != null && capOn(/^Each step is/, 0.2) && capOn(/^The crack is/, 0.29) && capOn(/^The second lap/, 0.51), [durMs, caps, lts]);
const endAt = capAt(/^Every note/);
check('Grieg: no move for the whole piece, then the result line', endAt != null && endAt > durMs - 300, [durMs, caps]);
check('Grieg: moves on CD_MS after the piece ends', (await cur()) === 'sound/strings' && caps.length >= 5, caps);
// the strings: Hear the function on (held), laps of radius 0.4 round 1 anticlockwise, then round -1
check('Strings: the tour holds Hear the function on', await ev(`Sound.prefs().sonify === true`));
const lap = async (cx) => { const pts = []; for (let i = 0; i <= 48; i++) { const th = -Math.PI / 2 + 2 * Math.PI * i / 48; pts.push(await ev(`__cmwPlaneMenu().w2s('L', ${cx + 0.4 * Math.cos(th)}, ${0.4 * Math.sin(th)})`)); } await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pts[0][0], y: pts[0][1] }); for (const p of pts) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1] }); await sleep(30); } };
await lap(1); await lap(-1);
t0 = Date.now();
check('Strings: two laps tick the task', (await until(`document.querySelector('.ts-l2').classList.contains('done')`, 1500)) != null, [await cur(), await ev('Sound.prefs()'), await ev('Sound.state().audio'), await ev('JSON.stringify(Sound.hear.state())')]);
// (the pointer rests: no hover travel, so CD_MS)
const aS = await advanceAfter('sound/strings', t0, 400);
check('Strings: moves on about CD_MS after the last lap', aS.ok, aS);
check('A loop: Hear the function back to the user\'s (off)', await ev(`Sound.prefs().sonify === false`));
if ((await cur()) === 'sound/strings') await ev('Tour.next()');
await until(`(() => { const c = Tour.current(), l = Tour.lit(), e = document.querySelector('.ts-act'); return !!c && c.chapter + '/' + c.id === 'sound/loop' && !!l && !l.moving && !!e && e.getClientRects().length > 0; })()`, 8000, 40);
const lb = await center('.ts-act', { shown: true });
await click(lb[0], lb[1]); t0 = Date.now();
const lp = await until(`document.querySelector('.ts-l2').classList.contains('done')`, 12000, 50);
check('A loop: Listen ends with W = 1, full: ticked', lp != null, lp);
const aL = await advanceAfter('sound/loop', Date.now(), 250);
check('A loop: moves on CD_MS after listen-ended', aL.ok, aL);
check('Sound settings: the last step of the chapter', (await cur()) === 'sound/settings');
// (r3 review user-6: Sound settings shows the user's own settings, not the tour's)
check('Sound settings: the sound given back there (off, as the user had it)', await ev(`Sound.prefs().on === false && Sound.prefs().sonify === false`), await ev('Sound.prefs()'));
await ev('Tour.next()'); await settle(`!Tour.isActive() || !Tour.current() || Tour.current().chapter !== 'sound'`);
check('after the chapter: sound and Hear the function off again (as the user had them)', await ev(`Sound.prefs().on === false && Sound.prefs().sonify === false`), await ev('Sound.prefs()'));
// Esc mid-chapter, and a reload mid-chapter, give them back too
await goStep('sound/strings');
const sb = await center('.ts-act', { shown: true });
if (sb) { await click(sb[0], sb[1]); await settle(SOUND_ON); }
check('Turn on sound: sound and Hear the function on', await ev(`Sound.prefs().on === true && Sound.prefs().sonify === true`));
await ev(`document.querySelector('.ts-next').focus()`); await key('Escape'); await settle(`!Tour.isActive() && Sound.prefs().on === false && Sound.prefs().sonify === false`);
check('after Esc: both off again', await ev(`!Tour.isActive() && Sound.prefs().on === false && Sound.prefs().sonify === false`), await ev('Sound.prefs()'));
await goStep('sound/strings');
const sb2 = await center('.ts-act', { shown: true });
if (sb2) { await click(sb2[0], sb2[1]); await settle(SOUND_ON); }
await nav(U + '?ns=au1');
check('after a reload mid-chapter: both off again', await ev(`Sound.prefs().on === false && Sound.prefs().sonify === false`), await ev('Sound.prefs()'));

} catch (e) { check('the Sound chapter at 1440' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- 390 × 844, touch, English
await open('au2', 390, 844, false, true);
await goStep(PAN);
check('phone x: nothing advances in 3.5 s', await stays(PAN, 3500));
a = await plane();
await tdrag(a.r - 60, a.t + 120, a.r - 140, a.t + 170); t0 = Date.now();
const aPX = await advanceAfter(PAN, t0, 600);
check('phone x: a touch pan, then 1500 ± 600 ms', aPX.ok, aPX);
await goStep('basics/draw');
const pd = await center('.ph-tile[data-tool="disc"], #tools > .tool[data-tool="disc"]', { shown: true });
await tap(pd[0], pd[1]); await settle(TOOL_ON('disc'));
a = await paneBox('#paneL');
await tdrag(a.r - 160, a.t + 100, a.r - 100, a.t + 160); t0 = Date.now();
const aPD = await advanceAfter('basics/draw', t0, 600);
check('phone draw: a touch disc, then 1500 ± 600 ms', aPD.ok, aPD);
// a finger held down does not hold it: CD_MS after the task's event
await goStep(PAN);
a = await plane();
await tdrag(a.r - 60, a.t + 120, a.r - 140, a.t + 170); t0 = Date.now();
await T('touchStart', [[a.r - 140, a.t + 170]]); await T('touchMove', [[a.r - 120, a.t + 190]]); await T('touchMove', [[a.r - 100, a.t + 210]]);
const aPH = await advanceAfter(PAN, t0, 600);
check('phone: a finger held down: CD_MS after the event all the same', aPH.ok, aPH);
await T('touchEnd', []);
// the Why panel holds it, and a touch in X folds it (and reaches the app)
await goStep(PAN);
const pt = await center('.ts-text', { shown: true });
await tap(pt[0], pt[1]); await settle(`!!document.querySelector('#tourWhy') && !document.querySelector('#tourWhy').hidden`);
const why = await ev(`(() => { const w = document.querySelector('#tourWhy'), b = w.getBoundingClientRect(); return { open: !w.hidden, h: b.height, max: innerHeight / 2 }; })()`);
check('phone: Why opens a panel at most half the screen', why.open && why.h > 40 && why.h <= why.max + 1, why);
// (the plane's keys are one column at the bottom right of a phone's plane: the pan starts left of it)
await tdrag(a.r - 160, a.b - 160, a.r - 240, a.b - 110);
check('phone: a touch in X folds Why and reaches the app (the pan ticks the task)', await ev(`document.querySelector('#tourWhy').hidden && document.querySelector('.ts-l2').classList.contains('done')`));
// the Constructions chapter by finger: "Drag z2 across the line" is done by a touch drag too (issue #34, T4)
await goStep('construct/c3');
const moreK = await center('#toolMore > summary', { shown: true });
if (moreK) { await tap(moreK[0], moreK[1]); await settle(`!![...document.querySelectorAll('.ph-tiles .ph-tile[data-tool="circle3"]')].find((e) => e.getClientRects().length)`); }
const c3t = await center('.ph-tiles .ph-tile[data-tool="circle3"]', { shown: true });
if (c3t) { await tap(c3t[0], c3t[1]); await settle(TOOL_ON('circle3')); }
const pb = await paneBox('#paneL'), cx = (pb.l + pb.r) / 2, cy = (pb.t + Math.min(pb.b, 560)) / 2;
for (const p of [[cx - 70, cy + 40], [cx + 70, cy + 40], [cx, cy - 70]]) { await tap(p[0], p[1]); await frames(); }
check('phone construct: the circle task is done', (await until(c3Done, 2500)) != null, [await cur(), await lit()]);
check('phone construct: the tour moves on to the family step', (await advancedAt('construct/c3', Date.now() - 200, 6000)) != null && (await cur()) === 'construct/follow', await cur());
const selK = await center('#secDraw .tool[data-tool="select"], #tools > .tool[data-tool="select"]', { shown: true });
if (selK) { await tap(selK[0], selK[1]); await settle(TOOL_ON('select')); }
await tdrag(cx, cy - 70, cx, cy + 130);
check('phone construct: a finger dragging z2 across the line ticks the step', (await until(taskDone('construct/meet'), 2500)) != null, [await cur(), await lit()]);
await ev('Tour.stop()'); await settle(ENDED);

} catch (e) { check('390 × 844, touch, English' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- the Sound chapter at 390 × 844, touch, Russian
await open('au3', 390, 844, true, true, 'ru');
await ev(`Sound.set({ on: false, sonify: false }, { quiet: true }); 1`);
await goStep('sound/song');
await until(`[...document.querySelectorAll('.ts-act')].some((e) => e.getClientRects().length && e.offsetParent !== null)`, 6000);
const ra = await center('.ts-act', { shown: true });
check('RU Grieg: the strip shows its Listen button', !!ra, await lit());
if (!ra) throw new Error('no Listen button on the phone strip');
// (the captions are logged in the page, with the page's clock and whether the playback had started, as they change: the tour's own timers
// set them, and a poll over a slow page sees the first one, which holds for 0.2 of the playback, late or not at all)
await ev(`(() => { window.__ruCaps = []; let last = null; const note = () => { const e = document.querySelector('#tourLead'), t = e ? e.textContent : null; if (t !== last) { last = t; const s = typeof __cmwSound === 'function' ? __cmwSound() : null; window.__ruCaps.push({ t: performance.now(), text: t, playing: !!(s && s.listenFn) }); } }; note(); window.__ruObs = new MutationObserver(note); window.__ruObs.observe(document.body, { childList: true, characterData: true, subtree: true }); return 1; })()`);
await tap(ra[0], ra[1]);
// (the Mountain King's F is costly: Listen along prepares its samples first, so the times count from the playback's
// start, which the function's own Listen along marks: __cmwSound().listenFn)
const ruWait = await until(`(() => { const s = __cmwSound(); return !!s.listenFn; })()`, 25000);
t0 = Date.now();
const ruDur = await ev(`(() => { const s = __cmwSound(); return s.listenFn ? s.listenFn.dur : null; })()`);
check('RU Grieg: the function plays within 25 s of the press', ruWait != null && ruDur > 0, [ruWait, ruDur, await lit()]);
// (the first caption shown once the playback has started is the first of the log's captions with `playing`: it holds for the first 0.2 of
// the playback (capFrac), 1.5 s of this phone's 7.5 s, and is read from the log, whenever the poll gets there)
await until(`window.__ruCaps.some((c) => c.playing)`, 8000);
const ruCaps = await ev('(window.__ruObs.disconnect(), window.__ruCaps)');
const ruCap = (ruCaps.find((c) => c.playing) || {}).text;
check('RU Grieg: the first caption in Russian', /Нота/.test(ruCap || ''), ruCaps);
const fit = await ev(`(() => { const e = document.querySelector('.ts-lead'); return e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1 && document.querySelector('.ts-l2').scrollHeight <= document.querySelector('.ts-l2').clientHeight + 1; })()`);
check('RU Grieg: the caption fits the strip', fit);
// stopped at 60 % of the piece (at most 10 s) from its start: listen-ended with heard >= min(9 s, 45 % of it) is done;
// then +CD_MS. The function's duration is the circle's length at the zoom, 250 px/s: 7.5 s on this phone
const stopAt = Math.min(10000, 600 * (ruDur || 10));
await sleep(Math.max(0, stopAt - (Date.now() - t0)));   // (input timing: the piece plays for stopAt ms, and the strip's Stop is read after it)
const sa = await center('.ts-act', { shown: true });
check('RU Grieg: the strip shows Stop while it plays', !!sa, await lit());
if (!sa) throw new Error('no Stop button on the phone strip');
await tap(sa[0], sa[1]); t0 = Date.now();
const dG = await doneAt(t0);
const aG = await advanceFrom('sound/song', dG, 600);
check(`RU Grieg: stopped at ${(stopAt / 1000).toFixed(1)} s counts: +CD_MS (late only as far as the page was blocked)`, aG.ok, [aG, dG, await lit(), await ev('document.activeElement && document.activeElement.outerHTML.slice(0, 80)')]);
await until(`(() => { const c = Tour.current(), l = Tour.lit(), e = document.querySelector('.ts-act'); return !!c && c.chapter + '/' + c.id === 'sound/strings' && !!l && !l.moving && !!e && e.getClientRects().length > 0 && /Удерживайте палец/.test(document.querySelector('#tourLead').textContent); })()`, 8000, 40);
check('RU strings: on the strings step, with its Russian task', (await cur()) === 'sound/strings' && /Удерживайте палец/.test(await ev(`document.querySelector('#tourLead').textContent`)), await ev(`document.querySelector('#tourLead').textContent`));
const rs = await center('.ts-act', { shown: true });
if (rs) { await tap(rs[0], rs[1]); await settle(SOUND_ON); }
// a hold near 1, then a slide round it, then round -1
// (the finger holds until the page's ring is full, test/lib/long_press_kit.js: the page's timer has fired by then, else the slide is a pan and not a probe)
const lp = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'long_press_kit.js'), 'utf8'))({ send, settled, sleep });
let ringMisses = 0;
const tlap = async (cx) => { const pts = []; for (let i = 0; i <= 40; i++) { const th = -Math.PI / 2 + 2 * Math.PI * i / 40; pts.push(await ev(`__cmwPlaneMenu().w2s('L', ${cx + 0.4 * Math.cos(th)}, ${0.4 * Math.sin(th)})`)); } await T('touchStart', [pts[0]]); if (!(await lp.ringFull())) ringMisses++; for (const p of pts) { await T('touchMove', [p]); await sleep(25); } await T('touchEnd', []); };
await tlap(1); await tlap(-1); t0 = Date.now();
check('RU strings: each long press filled its ring before the finger slid', ringMisses === 0, ringMisses);
check('RU strings: hold then slide round 1 and -1 ticks it', (await until(`document.querySelector('.ts-l2').classList.contains('done')`, 1500)) != null, await lit());
const aRS = await advanceAfter('sound/strings', t0, 600);
check('RU strings: then +CD_MS', aRS.ok, aRS);
await ev('Tour.stop()'); await settle(ENDED);
check('RU: the sound back off after the tour', await ev(`Sound.prefs().on === false && Sound.prefs().sonify === false`));
// (r3 review user-6: a change the user makes during the chapter is theirs: Hear the function turned on in the strings
// step stays on after the chapter)
await goStep('sound/strings');
const rs2 = await center('.ts-act', { shown: true });
if (rs2) { await tap(rs2[0], rs2[1]); await settle(SOUND_ON); }
await ev(`(() => { const c = document.querySelector('#sndSo'); c.checked = false; c.dispatchEvent(new Event('change')); c.checked = true; c.dispatchEvent(new Event('change')); return 1; })()`);
await ev('Tour.stop()'); await settle(ENDED);
check('RU: Hear the function, set by the user during the chapter, stays theirs after it', await ev(`Sound.prefs().sonify === true`), await ev('Sound.prefs()'));
await ev(`Sound.set({ on: false, sonify: false }, { quiet: true }); 1`);

} catch (e) { check('the Sound chapter at 390 × 844, touch, R' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- r3 review: the phone fixes at 390 × 844 and 360 × 740 (touch)
await open('au4', 390, 844, false, true);
// user-7: × and the chevron in the portrait row; Next an arrow named by its label
await goStep(PAN);
const row = await ev(`(() => { const s = document.querySelector('.tour-strip'), vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; const x = s.querySelector('.ts-x'), n = s.querySelector('.ts-next'); return { x: vis(x) && x.getBoundingClientRect().width >= 44, chev: vis(s.querySelector('.ts-chev svg')), next: n.getAttribute('aria-label'), w: n.getBoundingClientRect().width }; })()`);
check('phone: × End in the portrait row (44 px), a chevron after the count, Next an arrow named Next (Skip while a task is open)', row.x && row.chev && (row.next === 'Next' || row.next === 'Skip') && row.w >= 44, row);
// user-2: Sets from formulas asks its task on a phone too, and moves on
await goStep('basics/formula');
const fl = await ev(`document.querySelector('#tourLead').textContent`);
check('phone formula: the task shows (a ring), not a lead', /Type/.test(fl) && !(await ev(`document.querySelector('.ts-ring').hidden`)), fl);
const pf = await center('#formulaInput', { shown: true });
if (pf) {
  await tap(pf[0], pf[1]); await settle(FORMULA_FOCUS);
  await type('|z+1|<1');
  const add = await ev(`(() => { const e = [...document.querySelectorAll('#secFormula button')].find((x) => x.getClientRects().length && /Add/.test(x.textContent)); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
  if (add) await tap(add[0], add[1]); else await key('Enter');
  t0 = Date.now();
  const dF = await doneAt(t0);
  const aF = await advanceFrom('basics/formula', dF, 600);
  check('phone formula: Add ticks it and it moves on CD_MS after it is done (late only as far as the page was blocked)', aF.ok, [aF, dF, await lit()]);
} else check('phone formula: the field is there', false);
await ev('Tour.stop()'); await settle(ENDED);
// regress-7: the root has no style attribute after the tour (it had none before)
check('phone: no style left on the root after the tour', await ev(`document.documentElement.getAttribute('style') == null`), await ev(`document.documentElement.getAttribute('style')`));
// user-3: Russian at 360 px: every caption and the result fit, the strip three lines in the Sound chapter
await open('au5', 360, 740, true, true, 'ru');
await ev(`Sound.set({ on: false, sonify: false }, { quiet: true }); 1`);
await goStep('sound/song');
const need = await ev('Tour._t.needLines()');
check('RU 360: the Sound chapter needs at most 3 lines, and the strip has them', need <= 3 && (await lit()).lines === Math.max(2, need), [need, (await lit()).lines]);
const pa = await center('.ts-act', { shown: true });
// (the strip's captions are recorded in the page as they change, each with whether it is cut and whether the title sits above it: a poll from here would miss one that a loaded runner stretches the round trip over)
await ev(`(() => {
  const s = document.querySelector('.tour-strip'), rec = window.__capRec = { seen: [], cut: [] };
  let last = '';
  const look = () => { const l2 = s.querySelector('.ts-l2'), t = s.querySelector('.ts-text'), lead = document.querySelector('#tourLead').textContent; if (lead === last) return; last = lead; const g = { lead, cut: l2.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom + 0.5 || t.scrollHeight > t.clientHeight + 1, title: s.querySelector('.ts-title').getBoundingClientRect().top >= s.getBoundingClientRect().top - 0.5 }; rec.seen.push(lead.slice(0, 20)); if (g.cut || !g.title) rec.cut.push(g); };
  new MutationObserver(look).observe(s, { subtree: true, childList: true, characterData: true });
  look(); return 1;
})()`);
await tap(pa[0], pa[1]); t0 = Date.now();
// (the song's captions come at the page's pace, and a loaded runner stretches it: the wait ends when the step moves on, 60 s at the latest)
await until(`(() => { const c = Tour.current(); return !c || c.chapter + '/' + c.id !== 'sound/song'; })()`, 60000, 120);
const { seen: seenC, cut: cutC } = await ev('window.__capRec');
check('RU 360: four captions and the result, none cut, the title in place', seenC.length >= 5 && !cutC.length, { seenC, cutC });
await ev('Tour.isActive() && Tour.stop()'); await settle(ENDED);
// user-10: landscape Russian, Part of the chain (Playing the chain's): the strip takes the row under the header, its task not cut
{
await open('au6', 844, 390, true, true, 'ru');
await goStep('playing/range');
const lr = await ev(`(() => { const s = document.querySelector('.tour-strip'), l2 = s.querySelector('.ts-l2'), t = s.querySelector('.ts-text'); return { mode: s.dataset.mode, cut: l2.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom + 0.5 || t.scrollHeight > t.clientHeight + 1, lead: document.querySelector('#tourLead').textContent }; })()`);
check('RU landscape: Part of the chain\'s task not cut (the row under the header)', !lr.cut, lr);
await ev('Tour.isActive() && Tour.stop()'); await settle(ENDED);
}
} catch (e) { check('r3 review phone fixes' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// ---------------- a small laptop (1366 × 657): no sheet (a laptop's strip is one row); the panes keep their size
await open('au7', 1366, 657, false, false);
await goStep('analysis/integral');
const p0 = await paneBox('#panes');
const wt = await center('.ts-l1', { shown: true });
await click(wt[0], wt[1]); await frames(); await settle();
const p1 = await paneBox('#panes');
const wl = await lit();
check('1366 × 657: a press on the text opens no sheet, the panes keep their size', !wl.why && !wl.whyPanel && Math.abs((p1.b - p1.t) - (p0.b - p0.t)) < 1, { p0, p1, why: wl.why, panel: wl.whyPanel });
check('1366 × 657: the panes keep at least 330 px with the strip', p0.b - p0.t >= 330, p0);
await ev('Tour.stop()'); await settle(ENDED);
} catch (e) { check('a small laptop' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
try {
// the screen-reader line of the tour (class tour-sr, #tourSay) is out of the flow: at 1366 × 768 the page is not taller than the window
await open('au8', 1366, 768, false, false);
await goStep('analysis/integral'); await ev('Tour.stop()'); await until('!Tour.isActive()', 3000); // the tour's CSS is injected on first use
const sh = await ev(`(() => { const n = document.createElement('div'); n.className = 'tour-sr'; n.textContent = 'x'; document.body.append(n); const r = { sh: document.documentElement.scrollHeight, ih: innerHeight, top: Math.round(n.getBoundingClientRect().top) }; n.remove(); return r; })()`);
check('1366 × 768: a tour-sr line at the end of the body does not make the page taller than the window', sh.sh <= sh.ih, sh);
} catch (e) { check('1366 × 768 page height' + ': ran', false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
await view(1440, 900, false, false);
const L = logs().filter((l) => /EXC|\[tour\]/i.test(l.t + l.m)).slice(0, 12);
check('no exceptions or tour warnings', !L.length, L);
check('no wait timed out', waitFails.length === 0, waitFails);
return { pass: R.filter((r) => r[1]).length, of: R.length, fails: R.filter((r) => !r[1]), noCheck, logs: L };
