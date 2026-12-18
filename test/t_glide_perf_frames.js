// glide_perf's per-frame record (tools/glide_perf.js perFrame, #2976), on made-up glides as main() collects them:
// (a) each glide keeps its shown intervals (vint) and its drawn-frame intervals (ints), one by one, to 0.1 ms;
// (b) the half-resolution governor's readings (__cmwSteps().half.log) are kept as read: int and gpu to 0.1 ms, a reading the
//     guard took without one of them keeps it null, its verdict (over, under) and levels (lv, level) unchanged, and t counted
//     from the glide's first reading;
// (c) a glide read from a build without the log keeps reads null, and one with no reading an empty list;
// (d) each glide keeps the glide's place (x) at each frame whose place moved, to 0.001, so a NEWT glide's stage per frame
//     reads from it (#3101), and the scene dh is the Douady–Hubbard map's glide (steps_glide_warm's), Everywhere on the Plane.
// (e) the scene cbexp is steps_glide_sector_alone's ∛z then exp (the root n 3, cut 180, branch 0, then exp; a disc of plane 2
//     at 1 + 0.5i, radius 0.4), and its run cbexpin glides it Inside regions on the Plane (#3514).
// (f) the scenes sqexp and cbsin are steps_glide_sector_alone's √z then exp (the disc of cbexp) and ∛z then sin (a disc
//     at 0.5 + 0.3i, radius 0.4), and their runs sqexpin and cbsinin glide them Inside regions on the Plane.
// (g) --core still (#3441): the classic core's frames over the measured glides are the hook's counts after them less
//     its counts before (__cmwSteps().classic: drawn, fell by reason), the reasons with no frame left out; a build
//     without the hook reads an error.
// Run: node test/t_glide_perf_frames.js
const { perFrame, SC, RUNS, classicCount } = require('../tools/glide_perf.js');
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

const G = [
  { vint: [16.66, 33.34, 16.71], ints: [16.68, 33.31], xs: [0.01234, 0.25001, 0.5, 1], reads: [
    { t: 1000.04, int: 16.66, gpu: null, over: false, under: true, lv: 0, level: 0 },
    { t: 1033.38, int: 33.34, gpu: null, over: true, under: false, lv: 0, level: 0 },
    { t: 1050.02, int: null, gpu: 40, over: true, under: false, lv: 0, level: 1 },
  ] },
  { vint: [16.7], ints: [], xs: [0.5, 0.9996], reads: null },
  { vint: [], ints: [], xs: [], reads: [] },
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
// (d)
check('(d) the place at each shown frame, to 0.001', JSON.stringify(out[0].xs) === '[0.012,0.25,0.5,1]' && JSON.stringify(out[1].xs) === '[0.5,1]' && out[2].xs.length === 0, out.map((g) => g.xs));
check('(d) the scene dh: the Douady–Hubbard map, N 64, Everywhere on the Plane', !!RUNS.dh && RUNS.dh.join() === 'dh,plane,all' && SC.dh && SC.dh.steps.length === 1 && SC.dh.steps[0].type === 'dh' && SC.dh.steps[0].params.N === 64, RUNS.dh);
// (e)
const cb = SC.cbexp, cbs = cb ? cb.steps : [], cbd = cb ? cb.shapes : [];
check('(e) the scene cbexp: ∛z (n 3, cut 180, k 0) then exp', cbs.length === 2 && cbs[0].type === 'root' && JSON.stringify(cbs[0].params) === '{"n":3,"cut":180,"k":0}' && cbs[1].type === 'exp', cbs);
check('(e) its disc: plane 2, centre 1 + 0.5i, radius 0.4', cbd.length === 1 && cbd[0].kind === 'disc' && cbd[0].stage === 2 && JSON.stringify(cbd[0].c) === '[1,0.5]' && cbd[0].r === 0.4, cbd);
check('(e) the run cbexpin: cbexp Inside regions on the Plane', !!RUNS.cbexpin && RUNS.cbexpin.join() === 'cbexp,plane,in', RUNS.cbexpin);
// (f)
for (const [k, n, f, c] of [['sqexp', 2, 'exp', [1, 0.5]], ['cbsin', 3, 'sin', [0.5, 0.3]]]) {
  const sc = SC[k], st = sc ? sc.steps : [], sh = sc ? sc.shapes : [];
  check(`(f) the scene ${k}: z^(1/${n}) (cut 180, k 0) then ${f}`, st.length === 2 && st[0].type === 'root' && JSON.stringify(st[0].params) === JSON.stringify({ n, cut: 180, k: 0 }) && st[1].type === f, st);
  check(`(f) ${k}'s disc: plane 2, centre ${c[0]} + ${c[1]}i, radius 0.4`, sh.length === 1 && sh[0].kind === 'disc' && sh[0].stage === 2 && JSON.stringify(sh[0].c) === JSON.stringify(c) && sh[0].r === 0.4, sh);
  check(`(f) the run ${k}in: ${k} Inside regions on the Plane`, !!RUNS[k + 'in'] && RUNS[k + 'in'].join() === `${k},plane,in`, RUNS[k + 'in']);
}

// (g)
{
  const c = classicCount ? classicCount({ drawn: 10, fell: { 'push plane': 4 } }, { drawn: 130, fell: { 'push plane': 34, 'the Landscape': 0 } }) : null;
  check('(g) the classic counts are the measured glides\' alone, reasons with no frame left out', !!c && c.drawn === 120 && JSON.stringify(c.fell) === '{"push plane":30}', c);
  const n = classicCount ? classicCount(null, null) : null;
  check('(g) a build without the hook reads an error', !!n && /no classic core hook/.test(n.error || ''), n);
}

console.log(`t_glide_perf_frames: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
