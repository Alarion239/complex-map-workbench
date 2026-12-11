// The glide scoreboard's table (tools/glide_scoreboard.js, #3434), from made-up glide_perf runs at three zooms:
// (a) one row per scene and zoom, scenes in #2737's order, zooms ascending;
// (b) the Landscape's row comes from the run at scale 1 alone: the other runs drew it at its own camera too;
// (c) the bar's verdict: "yes" at shown p95 <= 16.7 ms, "p95 over" when only p95 is over, "over" when p50 is;
// (d) a scene that failed keeps a row with its error;
// (e) the markdown names the head and the renderer the runs drew with, bolds each shown interval over the bar, and says the
//     classic core has no column yet (#3441);
// (f) runs drawn by a software renderer (llvmpipe, SwiftShader) are not judged against the bar, and the markdown says why.
// Run: node test/t_glide_scoreboard.js
const { rows, markdown, barOf } = require('../tools/glide_scoreboard.js');
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

const R = (vint50, vint95, scale) => ({ scale, vint50, vint95, cpu50: 5, cpu95: 9, gpu50: 0.4, gpu95: 0.8, frames: 90 });
const GPU = 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)';
const LVP = 'ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits)), llvmpipe)';
const run = (scale, extra = {}, renderer = GPU) => Object.assign({
  meta: { scale, dpr: 1, sync: true, reps: 3, chrome: 'Chrome/1', renderer },
  poly: R(16.7, 16.7, scale), rat: R(16.6, 33.3, scale), def: R(33.3, 50, scale), pull: R(10, 12, scale), land: R(20, 30, 1), defin: R(16, 16.7, scale),
}, extra);
const runs = [run(4), run(1), run(0.25, { pull: { error: 'Error: timed out | waiting' } })];
const T = rows(runs);

// (a)
check('(a) 5 scenes at 3 zooms and the Landscape once: 16 rows', T.length === 16, T.length);
check('(a) scenes in #2737 order', [...new Set(T.map((r) => r.scene))].join() === 'poly,rat,def,pull,land,defin', [...new Set(T.map((r) => r.scene))]);
check('(a) zooms ascending within a scene', T.filter((r) => r.scene === 'poly').map((r) => r.scale).join() === '0.25,1,4', T.filter((r) => r.scene === 'poly').map((r) => r.scale));
// (b)
const land = T.filter((r) => r.scene === 'land');
check('(b) the Landscape has one row, at scale 1', land.length === 1 && land[0].scale === 1, land);
// (c)
check('(c) p95 at the bar is under it', barOf(16.7, 16.7) === 'yes');
check('(c) p95 over the bar alone', barOf(16.6, 33.3) === 'p95 over');
check('(c) p50 over the bar', barOf(33.3, 50) === 'over');
check('(c) the rows carry the verdict', T.find((r) => r.scene === 'def').bar === 'over' && T.find((r) => r.scene === 'poly').bar === 'yes', T.slice(0, 7));
// (d)
const err = T.find((r) => r.scene === 'pull' && r.scale === 0.25);
check('(d) a failed scene keeps its row with the error', err && /timed out/.test(err.error) && err.vint50 === undefined, err);
// (e)
const md = markdown(runs, T, 'fcab52388');
check('(e) the head is named', md.includes('`fcab52388`'));
check('(e) the renderer heads the table', md.includes(`drawn by: ${GPU}`));
check('(e) an interval over the bar is bold, one at it is not', md.includes('| **33.3** | **50** |') && md.includes('| 16.7 | 16.7 |'), md);
check('(e) an error row keeps the table\'s columns', md.split('\n').filter((l) => l.startsWith('| pull | ×0.25 |'))[0].split('|').length === 11, md);
check('(e) the classic core has no column yet, pointing at #3441', md.includes('none yet') && md.includes('cannot draw a glide frame yet (#3441)'));
check('(e) a GPU run has no software-GL note', !md.includes('Software GL'));
// (f)
const soft = [run(1, {}, LVP), run(4, {}, LVP)], S = rows(soft), smd = markdown(soft, S, 'fcab52388');
check('(f) llvmpipe rows are not judged', S.every((r) => r.bar === 'not judged (software GL)'), S.map((r) => r.bar));
check('(f) SwiftShader rows are not judged', rows([run(1, {}, 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')]).every((r) => r.bar === 'not judged (software GL)'));
check('(f) the markdown says why, naming the renderer', smd.includes(`Software GL (${LVP})`) && smd.includes('not judged against the bar'), smd);

console.log(`t_glide_scoreboard: ${checks - failed}/${checks} passed`);
process.exit(failed ? 1 : 0);
