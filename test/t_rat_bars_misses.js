'use strict';
// tools/rat_bars.js's verdict on rounds already made (--judge): exit 0 with no governor miss, exit 1 with one, and the
// miss and its reason printed either way (#3966).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const tool = path.join(__dirname, '..', 'tools', 'rat_bars.js');
const run = (extra) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rat_bars_t-'));
  try {
    fs.writeFileSync(path.join(dir, 'misses.kept'), '');
    const scene = (name, gpu50, half, full) => ({ [name]: { gpu50, wait50: gpu50, firstWait: gpu50 * 2, probe: { half: { frames: { half, full }, guard: { level: half ? 1 : 0, half: !!half } } } } });
    const put = (file, name, gpu50, half = 10, full = 0) => fs.writeFileSync(path.join(dir, file), JSON.stringify({ meta: { dpr: 1, sync: 1, renderer: 'test' }, ...scene(name, gpu50, half, full) }));
    for (let k = 1; k <= 6; k++) {
      put(`warm${k}_rat.json`, 'rat', 100);
      put(`warm${k}_rat12.json`, 'rat12', 500);
      put(`warm${k}_rat16.json`, 'rat16', 700);
      put(`cold${k}_rat12.json`, 'rat12', 500);
      put(`cold${k}_rat16.json`, 'rat16', 600);
    }
    if (extra) put('cold2_rat12.miss1.json', 'rat12', 900, 0, 16);
    const r = spawnSync(process.execPath, [tool, '--judge', dir], { encoding: 'utf8' });
    return { status: r.status, out: r.stdout + r.stderr };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

let bad = 0;
const check = (name, ok, detail) => { if (!ok) { bad++; console.log(`FAIL ${name}${detail ? `: ${detail}` : ''}`); } else console.log(`ok ${name}`); };
const none = run(false), miss = run(true);
check('no miss: exit 0', none.status === 0, none.out);
check('no miss: the line reads 0 of 30 runs', /governor misses: 0 of 30 runs \(#3966\)/.test(none.out), none.out);
check('a miss: exit 1', miss.status === 1, miss.out);
check('a miss: the count and its line are printed', /governor misses: 1 of 31 runs \(#3966\), over 0: FAIL/.test(miss.out) && /cold2 rat12, miss 1: governor did not engage/.test(miss.out), miss.out);
process.exit(bad ? 1 : 0);
