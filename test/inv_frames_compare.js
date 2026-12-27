'use strict';
// node test/inv_frames_compare.js <dir a> <dir b> : two builds' glide frames, as test/inv_frames_dump_cmd.js wrote them,
// compared byte for byte (#3630). Each frame of a: the same frame in b (its tag), at the same place of the glide (the
// frozen thread's x, path and half flag equal, the glide's u within U_EPS), and the same bytes. A frame whose bytes differ is
// described: the pixels with any channel apart, their share, the largest channel difference and the first such pixel.
// Prints one line a frame and the buffer classes it drew in each build; exit 0 when every frame is the same, 1 when not,
// 2 when a directory has no frames.json.
const fs = require('fs');
const path = require('path');
const [A, B] = process.argv.slice(2);
// (the frozen glide still moves FREEZE ms a frame: its u drifts about 1e-11 over a read, where a glide frame is GLIDE_MS apart, some 0.03)
const U_EPS = 1e-6;
const load = (d) => { try { return JSON.parse(fs.readFileSync(path.join(d, 'frames.json'), 'utf8')); } catch (e) { return null; } };
const a = A && load(A), b = B && load(B);
if (!a || !b) { console.log('usage: node test/inv_frames_compare.js <dir a> <dir b> (each with the frames.json the dump wrote)'); process.exit(2); }
console.log(`a: ${a.renderer}\nb: ${b.renderer}`);
const byTag = new Map(b.frames.map((f) => [f.tag, f]));
let bad = 0;
for (const fa of a.frames) {
  const fb = byTag.get(fa.tag);
  if (!fb) { bad++; console.log(`${fa.tag}: not in b`); continue; }
  const place = ['x', 'u', 'path', 'half'].filter((k) => (k === 'u' ? !(Math.abs(fa.u - fb.u) <= U_EPS) : fa[k] !== fb[k]));
  let line = `${fa.tag}: ${fa.path} u ${fa.u} half ${fa.half}`;
  if (place.length) line += ` PLACE DIFFERS (${place.map((k) => `${k} ${fa[k]} / ${fb[k]}`).join(', ')})`;
  if (fa.sha && fa.sha === fb.sha) line += ' same bytes';
  else {
    const pa = path.join(A, fa.tag + '.rgba'), pb = path.join(B, fb.tag + '.rgba');
    const da = fs.existsSync(pa) ? fs.readFileSync(pa) : null, db = fs.existsSync(pb) ? fs.readFileSync(pb) : null;
    if (!da || !db || da.length !== db.length) line += ' BYTES DIFFER (sizes)';
    else {
      let apart = 0, max = 0, first = -1;
      for (let i = 0; i < da.length; i += 4) {
        let m = 0;
        for (let c = 0; c < 4; c++) m = Math.max(m, Math.abs(da[i + c] - db[i + c]));
        if (m) { apart++; max = Math.max(max, m); if (first < 0) first = i / 4; }
      }
      const W = fa.size[0];
      line += ` BYTES DIFFER: ${apart} px (${(100 * apart / (da.length / 4)).toFixed(4)} %), max ${max}, first at (${first % W}, ${Math.floor(first / W)})`;
    }
  }
  if (place.length || fa.sha !== fb.sha) bad++;
  console.log(line + `\n    drawn a ${JSON.stringify(fa.drawn)} b ${JSON.stringify(fb.drawn)}`);
}
console.log(bad ? `${bad} of ${a.frames.length} frames differ` : `all ${a.frames.length} frames are the same, byte for byte`);
process.exit(bad ? 1 : 0);
