'use strict';
// tools/fv_marks.js (#3668): the first visit's "main thread free" mark. A block of the main thread that follows or precedes the page's first
// reading of the full gauge (a 1.4 s blit waiting for a cold pipeline) moves into marks.responsive and out of marks.gauge, so the two
// readings a poll's phase gives of one page (gauge at 8414 ms or at 10156 ms) are the same page, free at about 9.5 to 10.2 s.
//   node test/t_fv_marks.js
const { responsiveAt, tailLong } = require('../tools/fv_marks.js');
let fails = 0, rows = 0;
const eq = (name, got, want) => { rows++; if (JSON.stringify(got) !== JSON.stringify(want)) { fails++; console.log(`FAIL ${name}: ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };
// (the measured passes of #3668: the task starts 10 to 30 ms after the 3rd link, 1.4 to 1.55 s long)
eq('no long task: the reading itself', responsiveAt(8000, []), 8000);
eq('no reading: none', responsiveAt(null, [[100, 500]]), null);
eq('a 1.5 s block that starts just after the reading (the gauge read early): the end of the block', responsiveAt(8414, [[388, 1309], [8424, 1551]]), 9975);
eq('the same block, the reading made after it: the reading, which is the block\'s end', responsiveAt(10156, [[385, 1324], [8641, 1514]]), 10156);
eq('the two readings of one page differ by 1.7 s in the gauge and 0.2 s in responsive', Math.abs(responsiveAt(8414, [[8424, 1551]]) - responsiveAt(10156, [[8641, 1514]])), 181);
eq('a long task that ended well before the reading is not the reading\'s', responsiveAt(5000, [[100, 900], [2900, 1000]]), 5000);
eq('a chain: a second task starting within GAP of the first one\'s end is part of it', responsiveAt(8000, [[8010, 1000], [9100, 800]]), 9900);
eq('a task starting more than GAP after the chain\'s end is not', responsiveAt(8000, [[8010, 1000], [9400, 800]]), 9010);
eq('a task that starts before the reading and ends after it is the block the reading waited behind (impossible for a poll: ignored)', responsiveAt(9000, [[8000, 1500]]), 9000);
eq('a task starting within BACK before the reading belongs to it', responsiveAt(9000, [[8960, 600]]), 9560);
eq('unsorted tasks are read in time order', responsiveAt(8000, [[9100, 800], [8010, 1000]]), 9900);
// (rvC: a freeze more than GAP past the chain is not in responsive, and a column says so; tailLong's window ends at the press)
{
  const tasks = [[8010, 1000], [9310, 800]];   // the second starts 300 ms after the chain's end (9010)
  const resp = responsiveAt(8000, tasks);
  eq('a second long task 300 ms after the chain is not part of it', resp, 9010);
  eq('and the longest task in the 2 s after responsive is that one, over a 2 s window', tailLong(resp, tasks), { ms: 800, covered: 2000 });
  eq('no task after responsive: 0', tailLong(9010, [[8010, 1000]]), { ms: 0, covered: 2000 });
  eq('a task more than 2 s after responsive is not in the column', tailLong(9010, [[11100, 900]]), { ms: 0, covered: 2000 });
  eq('no reading: none', tailLong(null, tasks), { ms: null, covered: 0 });
  // (the tasks as the page had reported them when the start loop broke, and as it had once it rested 1.5 s: the observer reports them late)
  const atBreak = [[8010, 1000]], atPress = [[8010, 1000], [9310, 800]];
  eq('a task the observer had not reported at the break reads 0 from that list', tailLong(9010, atBreak, 10500).ms, 0);
  eq('and is in the column read from the list just before the press', tailLong(9010, atPress, 10500).ms, 800);
  eq('a task that starts after the press is not in the column, and the window ends at the press', tailLong(9010, [[10600, 900]], 10500), { ms: 0, covered: 1490 });
  eq('a press before responsive covers nothing', tailLong(9010, atPress, 9000), { ms: 0, covered: 0 });
}
console.log(`t_fv_marks: ${rows - fails} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
