// test/lib/standin_outcome.js on the cases of steps_standin_tie_cmd.js's table (no browser): a known hash is judged by its outcome; an
// unknown hash in a bimodal case by the outcome whose off it matches, else by the lower mode (so a pass that regresses the lower mode's
// frame under a new hash is red); a one-mode case, and a renderer that is not llvmpipe, by the envelope.
//   node test/t_standin_outcome.js
const fs = require('fs');
const path = require('path');
let pass = 0, fail = 0;
const ok = (name, c, d) => { if (c) pass++; else { fail++; console.log('FAIL', name, d === undefined ? '' : JSON.stringify(d)); } };
const S = eval(fs.readFileSync(path.join(__dirname, 'lib', 'standin_outcome.js'), 'utf8'));
// desk, scale 90, dpr 2: far 5 and far 362; off (the stand-in before the pass against the linked frame) 3597 and 1200
const BI = { 2142939052: { far: 5, far16: 0, off: 3597 }, 334025908: { far: 362, far16: 0, off: 1200 } };
const ONE = { 3126803920: { far: 43, far16: 0, pop: 1643, off: 6869 } };
const MIX = { 4036127408: { far: 1206, far16: 0, pop: 6522, off: 39984 }, 271415666: { far: 1500, far16: 0, pop: 6865, off: 39842 } };
const pass_ = (R, got) => got.far <= R.far && got.far16 <= R.far16 && (R.pop === undefined || got.pop <= R.pop);
let j = S.judge(BI, 2142939052, 3597, true);
ok('a known hash is judged by its outcome', j.R === BI[2142939052] && j.by === 'its outcome', j);
ok('the case with far 5 and far 362 is bimodal; far 1206 and 1500 is not; one outcome is not', S.bimodal(BI) && !S.bimodal(MIX) && !S.bimodal(ONE));
j = S.judge(BI, 7, 3597, true);
ok('an unknown hash whose off matches the far-5 outcome is judged by it: a pass that leaves far 300 there is red (the envelope let it pass)',
  j.R.far === 5 && !pass_(j.R, { far: 300, far16: 0 }) && pass_(S.envelope(BI), { far: 300, far16: 0 }) && /the mode of 2142939052/.test(j.by), j);
j = S.judge(BI, 7, 1203, true);
ok('an unknown hash whose off is within 3 % of the far-362 outcome\'s gets that mode\'s ratchets', j.R.far === 362 && /the mode of 334025908/.test(j.by), j);
j = S.judge(BI, 7, 2000, true);
ok('an unknown hash whose off matches no outcome is judged by the lower mode, the least of each value: far 300 is red, far 5 passes', j.R.far === 5 && j.R.far16 === 0 && j.by === 'the lower mode' && !pass_(j.R, { far: 300, far16: 0 }) && pass_(j.R, { far: 5, far16: 0 }), j);
j = S.judge(BI, 7, 3597 * 1.04, true);
ok('an off 4 % from an outcome\'s is no match (OFF_TOL is 3 %)', j.by === 'the lower mode', j);
j = S.judge(BI, 7, undefined, true);
ok('a frame with no off is judged by the lower mode', j.by === 'the lower mode', j);
j = S.judge(MIX, 9, 39000, true);
ok('an unknown hash in a case with no lower mode is judged by the envelope, as before', j.by === 'the envelope' && j.R.far === 1500 && j.R.pop === 6865 && !('off' in j.R), j);
j = S.judge(ONE, 9, 6869, true);
ok('an unknown hash in a one-outcome case is judged by the envelope', j.by === 'the envelope' && j.R.far === 43, j);
j = S.judge(BI, 2142939052, 3597, false);
ok('a renderer that is not llvmpipe (hashed false) is judged by the envelope alone, even where the hash is known', j.by === 'the envelope' && j.R.far === 362, j);
ok('the envelope and the lowest leave off out', !('off' in S.envelope(BI)) && !('off' in S.lowest(BI)));
console.log(`t_standin_outcome: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
