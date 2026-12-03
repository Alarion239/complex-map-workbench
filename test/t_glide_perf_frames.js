// glide_perf's per-frame record (tools/glide_perf.js perFrame, #2976), on made-up glides as main() collects them:
// (a) each glide keeps its shown intervals (vint) and its drawn-frame intervals (ints), one by one, to 0.1 ms;
// (b) the half-resolution governor's readings (__cmwSteps().half.log) are kept as read: int and gpu to 0.1 ms, a reading the
//     guard took without one of them keeps it null, its verdict (over, under) and levels (lv, level) unchanged, and t counted
//     from the glide's first reading;
// (c) a glide read from a build without the log keeps reads null, and one with no reading an empty list.
// Run: node test/t_glide_perf_frames.js
const { perFrame } = require('../tools/glide_perf.js');
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

const G = [
  { vint: [16.66, 33.34, 16.71], ints: [16.68, 33.31], reads: [
    { t: 1000.04, int: 16.66, gpu: null, over: false, under: true, lv: 0, level: 0 },
    { t: 1033.38, int: 33.34, gpu: null, over: true, under: false, lv: 0, level: 0 },
    { t: 1050.02, int: null, gpu: 40, over: true, under: false, lv: 0, level: 1 },
  ] },
  { vint: [16.7], ints: [], reads: null },
  { vint: [], ints: [], reads: [] },
];
const out = perFrame(G);
// (a)
check('(a) one record per glide', out.length === 3, out.length);
check('(a) shown intervals frame by frame, to 0.1 ms', JSON.stringify(out[0].vint) === '[16.7,33.3,16.7]', out[0].vint);
check('(a) drawn-frame intervals frame by frame, to 0.1 ms', JSON.stringify(out[0].ints) === '[16.7,33.3]', out[0].ints);
// (b)
const r = out[0].reads;
check('(b) every reading kept', r.length === 3, r);
check('(b) t from the glide\'s first reading', r[0].t === 0 && r[1].t === 33.3 && r[2].t === 50, r.map((x) => x.t));
check('(b) the interval read, to 0.1 ms', r[0].int === 16.7 && r[1].int === 33.3, r);
check('(b) a reading without an interval keeps it null, and its GPU ms', r[2].int === null && r[2].gpu === 40 && r[0].gpu === null, r[2]);
check('(b) the verdict and the levels as the guard gave them', r.map((x) => `${x.over}${x.under}${x.lv}${x.level}`).join(' ') === 'falsetrue00 truefalse00 truefalse01', r);
// (c)
check('(c) a build without the log: reads null', out[1].reads === null, out[1]);
check('(c) no reading: an empty list', Array.isArray(out[2].reads) && out[2].reads.length === 0, out[2]);

console.log(`t_glide_perf_frames: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
