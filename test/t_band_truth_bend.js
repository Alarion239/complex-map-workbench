// node test/t_band_truth_bend.js : band_truth.js's BEND, the second difference over a pixel's footprint past which its
// bendDeep counts a member as bending, is the shader's own bend test's, MAP_BEND (IX_BEND in the inverse pass).
'use strict';
const fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const map = /const MAP_BEND = ([0-9.e+-]+);/.exec(read('src/gl/01-state-glsl-2d.js'));
const bt = /\bBEND = ([0-9.e+-]+)[;,]/.exec(read('test/lib/band_truth.js'));
if (!map || !bt) { console.log(`FAIL a constant not found: MAP_BEND ${!!map}, band_truth's BEND ${!!bt}`); process.exit(1); }
if (Number(map[1]) !== Number(bt[1])) { console.log(`FAIL band_truth's BEND ${bt[1]} is not MAP_BEND ${map[1]}`); process.exit(1); }
console.log(`ok: band_truth's BEND is MAP_BEND (${map[1]})`);
