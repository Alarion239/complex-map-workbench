'use strict';
// tools/lib/press_timing.js (#3692): a real CDP click on the steps view's Play button, every input stamped with its send time, and where its
// delay went: send→input (the browser), input→handler (the page's main thread busy), input→moved (the first frame that moved).
//   const P = require('./press_timing.js');
//   await B.ev(P.ARM);                          // once the page is up: the watcher for the next pointerdown
//   await P.hover(B, 5, 5);                     // before the rest event: the pointer elsewhere
//   await P.hover(B, at.x, at.y);               // at rest: over the button
//   const press = await P.click(B, at, delayMs);   // { sentToInput, inputToHandler, inputToMoved } (ms, null where unknown)
// The watcher reads the page's own hooks, __cmwSvX() and __cmwSteps() (the test page).

const { sleep } = require('../../test/regress/perf/cdp.js');

// the watcher: the pointerdown's time stamp and the handler's now (the page's clock), then the first frame where the view moved
const ARM = `(() => { const w = window.__glPress = { origin: performance.timeOrigin, ts: null, t0: null, t1: null };
  const tick = () => {
    if (__cmwSvX() > 0.001 && !__cmwSteps().gating) { w.t1 = performance.now(); return; }
    if (performance.now() - w.t0 < 120000) requestAnimationFrame(tick);
  };
  addEventListener('pointerdown', (e) => { if (w.t0 === null) { w.t0 = performance.now(); w.ts = e.timeStamp; requestAnimationFrame(tick); } },
    { capture: true, once: true });
  return 1; })()`;

// w: the watcher's record; sent: the click's send time (Date.now()). The three delays, rounded to a ms; null where a time is missing.
function summarizePress(record, sent) {
  const w = record || {};
  const rel = (a, b) => (a == null || b == null ? null : Math.round(b - a));
  return {
    sentToInput: w.ts == null ? null : Math.round(w.origin + w.ts - sent),
    inputToHandler: rel(w.ts, w.t0),
    inputToMoved: rel(w.ts, w.t1),
  };
}

const hover = (B, x, y) => B.mouse('mouseMoved', x, y, { timestamp: Date.now() / 1000 });

// the click: the pointer over the button, delayMs of rest, then the press (stamped with its send time) and the release; waits for the first
// frame that moved (up to waitMs), and summarises what the watcher saw
async function click(B, at, delayMs, waitMs = 180000) {
  await hover(B, at.x, at.y);
  await sleep(delayMs);
  const sent = Date.now();
  await B.mouse('mousePressed', at.x, at.y, { button: 'left', buttons: 1, clickCount: 1, timestamp: sent / 1000 });
  await B.mouse('mouseReleased', at.x, at.y, { button: 'left', buttons: 0, clickCount: 1, timestamp: Date.now() / 1000 });
  const w = await B.until('window.__glPress && window.__glPress.t1 !== null && window.__glPress', waitMs, 50).catch(() => B.ev('window.__glPress'));
  return summarizePress(w, sent);
}

module.exports = { ARM, summarizePress, hover, click };
