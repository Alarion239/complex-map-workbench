'use strict';
// The first visit's "Play ready" marks (#3668). marks.gauge is the first tick of the page's 50 ms poll that reads the ready gauge full; a
// block of the main thread that starts just after the gauge's data is full (a synchronous canvas blit waiting for a cold pipeline,
// 1.4 s on llvmpipe) lets that tick fall either before the block (the gauge is read ~1.5 s early) or after it, so the gauge mark alone
// is bimodal by the poll's phase. marks.responsive is the time the main thread is free of the blocks that belong to the reading:
//   responsiveAt(gauge, longTasks)   the end of the chain of long tasks that starts within BACK ms before the gauge's reading or
//                                    after it, each next one starting within GAP ms of the end of the one before; the gauge's reading
//                                    itself when no task belongs to it (a task that ended before the reading is the reason it was late)
// longTasks: [[start, ms], ...] (PerformanceObserver 'longtask', ms from the navigation's start).
const BACK = 50, GAP = 250;
function responsiveAt(gauge, longTasks, back = BACK, gap = GAP) {
  if (gauge == null) return null;
  let end = gauge;
  for (const [s, d] of longTasks.slice().sort((a, b) => a[0] - b[0])) {
    if (s + d <= end) continue;                 // over before the reading, or inside the chain already
    if (s < gauge - back && s + d > gauge) continue;   // a task the reading waited behind: the reading is its end, no chain from it
    if (s <= end + gap) end = Math.max(end, s + d);
  }
  return end;
}
// the longest long task that starts in the TAIL ms after t (responsive), and not after until (the press: its own stalls are not the first
// visit's): a block past the chain (more than GAP after it) is not in responsive and is still seen here -> { ms: 0 for none, covered: the
// length of the window, ms: it may be cut short by until, and is 0 when until is not past t }
const TAIL = 2000;
function tailLong(t, longTasks, until = Infinity, tail = TAIL) {
  if (t == null) return { ms: null, covered: 0 };
  const end = Math.min(t + tail, until);
  let m = 0;
  for (const [s, d] of longTasks) if (s > t && s <= end && d > m) m = d;
  return { ms: m, covered: Math.max(0, end - t) };
}
module.exports = { responsiveAt, tailLong, BACK, GAP, TAIL };
