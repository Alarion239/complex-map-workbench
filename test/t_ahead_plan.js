// The render-ahead frames' schedule (#1339, HomRange.aheadPlaces, aheadIndex): a motion's places, fixed when it starts. For the
// arrows' eased glide and Play's linear one, over the speeds' times a plane (450, 900, 2000, 4500 ms) and one to three planes:
// N = ceil(ms / dt); x_0 is the start and x_N the end exactly; the places never go back; the eased places are the live
// glide's (svFrame: HomRange.ease3 of the share of the time gone) at k dt, and the linear ones are evenly spaced but the last;
// aheadIndex is floor(el / dt), at least 0 and at most N. Control: a place one step later differs. A pace warp (HomRange.paceWarp, a
// glide's time h(v), #2820): h(0) = 0, h(1) = 1, increasing, its speed with only small steps and no cell above its limit; the front's time (tau of the place) moves by at most cap
// a frame at the nominal frame time, and the glide's length is the same (the places end at the end, N the same); aheadPlaces with it
// are the live glide's with it. Run: node test/t_ahead_plan.js
const HomRange = require('../src/homrange.ts');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info); } };
const DT = 1000 / 60;
for (const per of [450, 900, 2000, 4500]) for (const planes of [1, 2, 3]) for (const eased of [true, false]) for (const [from, to] of [[0, planes], [planes, 0]]) {
  const ms = per * planes, xs = HomRange.aheadPlaces(from, to, ms, eased, DT), N = xs.length - 1, tag = `${eased ? 'eased' : 'linear'} ${from}→${to} at ${per} ms a plane`;
  check(`${tag}: N = ceil(ms / dt)`, N === Math.ceil(ms / DT), N);
  check(`${tag}: starts at its start and ends at its end exactly`, xs[0] === from && xs[N] === to, [xs[0], xs[N]]);
  const dir = Math.sign(to - from);
  check(`${tag}: the places never go back`, xs.every((x, k) => k === 0 || (x - xs[k - 1]) * dir >= 0));
  const live = (k) => { const v = Math.min(1, (k * DT) / ms); return from + (to - from) * (eased ? HomRange.ease3(v) : v); };
  check(`${tag}: each place is the live glide's at k dt`, xs.every((x, k) => x === live(k)));
  if (!eased) { const d = (to - from) * DT / ms; check(`${tag}: evenly spaced but the last`, xs.slice(1, N).every((x, k) => Math.abs(x - xs[k] - d) <= 1e-12 * Math.max(1, Math.abs(to)))); }
  check(`${tag}: control: a place one step later differs`, xs[1] !== live(2));
  check(`${tag}: aheadIndex`, HomRange.aheadIndex(-5, DT, N) === 0 && HomRange.aheadIndex(0, DT, N) === 0 && HomRange.aheadIndex(DT * 2.5, DT, N) === 2 && HomRange.aheadIndex(ms * 10, DT, N) === N);
}
// the pace warp: a front whose time falls steeply through x in [0.1, 0.3] (tau = ln(0.3 / x) there, 0 before, capped at ln 10 after)
{
  const tau = (x) => (x <= 0.1 ? 0 : Math.min(Math.log(10), Math.log(x / 0.1))), ms = 900, frames = ms / DT, cap = 0.12;
  const w = HomRange.paceWarp(tau, frames, cap);
  check('a pace warp is made where the ease goes too fast', !!w && w.c > 1, w && w.c);
  if (w) {
    const h = w.h, N = 2000;
    check('the warp: h(0) = 0 and h(1) = 1', h(0) === 0 && h(1) === 1 && h(-1) === 0 && h(2) === 1);
    let up = true, worst = 0, jump = 0, prev = 0;
    for (let i = 1; i <= N; i++) {
      const a = h((i - 1) / N), b = h(i / N);
      if (!(b > a)) up = false;
      const sp = (b - a) * N;
      if (i > 1) jump = Math.max(jump, Math.abs(sp - prev));
      prev = sp;
    }
    check('the warp increases', up);
    check('the warp has a speed with no step of more than 0.03 between neighbouring samples (the ease alone: speed 1)', jump <= 0.03, jump);
    check('each cell\'s speed is at most its limit min(c, L), and the limit is kept where the front starts and ends', w.speeds.every((sp, i) => sp <= Math.min(w.c, w.L[i]) * (1 + 1e-9)), w.speeds.map((sp, i) => sp / Math.min(w.c, w.L[i])).filter((q) => q > 1 + 1e-9).slice(0, 3));
    const xs = HomRange.aheadPlaces(0, 1, ms, true, DT, h), live = (k) => HomRange.ease3(h(Math.min(1, (k * DT) / ms)));
    check('the warp: the places are the live glide\'s, from 0 to 1 in N = ceil(ms / dt) frames, the same as without it', xs.length === Math.ceil(ms / DT) + 1 && xs[0] === 0 && xs[xs.length - 1] === 1 && xs.every((x, k) => x === live(k)), xs.length);
    for (let k = 1; k < xs.length; k++) worst = Math.max(worst, tau(xs[k]) - tau(xs[k - 1]));
    check(`the warp: the front's time moves by at most ${cap} a frame (ease alone: ${Math.max(...HomRange.aheadPlaces(0, 1, ms, true, DT).map((x, k, a) => (k ? tau(x) - tau(a[k - 1]) : 0))).toFixed(3)})`, worst <= cap * 1.05, worst);
    check('control: without the warp the same front moves by more than the cap', Math.max(...HomRange.aheadPlaces(0, 1, ms, true, DT).map((x, k, a) => (k ? tau(x) - tau(a[k - 1]) : 0))) > cap * 1.5);
  }
  check('no warp where the ease already keeps the pace', HomRange.paceWarp(() => 0, frames, cap).c === 1);
  check('no warp where it cannot be kept in the glide\'s time', HomRange.paceWarp((x) => 1e6 * x, frames, cap) === null);
}
check('ease3 at 0, 0.5 and 1', HomRange.ease3(0) === 0 && HomRange.ease3(0.5) === 0.5 && HomRange.ease3(1) === 1);
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
