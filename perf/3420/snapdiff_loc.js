#!/usr/bin/env node
'use strict';
// #3420 Mac row: two inv_probe.js --snap directories (eager, lazy: the same glide's colour calls, every 4th, one file a
// frame, read a pair at a time) compared frame by
// frame: pixels apart, the largest channel difference (levels), a histogram, per segment; where the drift is (each frame's
// x, segment and the box of its differing pixels); and crops of the worst frame (128 x 128 px about its worst pixel) as one
// PNG: eager | lazy | the difference x 64.
//   node snapdiff_loc.js EAGER_DIR LAZY_DIR [--crop OUT.png]
const fs = require('fs');
const zlib = require('zlib');
const argv = process.argv.slice(2);
const [fa, fb] = argv.filter((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--crop');
const cropOut = argv.includes('--crop') ? argv[argv.indexOf('--crop') + 1] : null;
const path = require('path');
const files = (d) => fs.readdirSync(d).filter((f) => /^\d+\.json$/.test(f)).sort();
const fA = files(fa), fB = files(fb), n = Math.min(fA.length, fB.length);
const read = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
let tot = 0, apart = 0, max = 0, worst = null;
const hist = {}, perSeg = {}, frames = [];
for (let i = 0; i < n; i++) {
  const A = read(fa, fA[i]), B = read(fb, fB[i]);
  if (A.w !== B.w || A.h !== B.h || Math.abs(A.x - B.x) > 1e-3) { frames.push({ i, mismatch: [A.x, B.x] }); continue; }
  const pa = Buffer.from(A.b64, 'base64'), pb = Buffer.from(B.b64, 'base64');
  let fApart = 0, fMax = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, wp = -1;
  for (let p = 0; p < pa.length; p += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(pa[p + c] - pb[p + c]));
    tot++;
    if (!d) continue;
    apart++; fApart++; hist[d] = (hist[d] || 0) + 1;
    const px = (p / 4) % A.w, py = Math.floor(p / 4 / A.w);
    x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
    if (d > fMax) { fMax = d; wp = p / 4; }
  }
  const s = perSeg[A.seg] || (perSeg[A.seg] = { px: 0, apart: 0, max: 0 });
  s.px += pa.length / 4; s.apart += fApart; s.max = Math.max(s.max, fMax);
  if (fApart) frames.push({ i, x: A.x, seg: A.seg, apart: fApart, max: fMax, box: [x0, y0, x1, y1] });
  if (fMax > max || (fMax === max && worst && fApart > worst.apart)) { max = fMax; worst = { i, x: A.x, seg: A.seg, apart: fApart, wp, w: A.w, h: A.h, pa, pb }; }
}
console.log(`frames ${n} (eager ${fA.length}, lazy ${fB.length}); px ${tot}; apart ${apart}; max ${max} levels; hist ${JSON.stringify(hist)}; per seg ${JSON.stringify(perSeg)}`);
for (const f of frames) console.log('  ' + JSON.stringify(f));
// (a PNG of rows of RGBA bytes: filter 0 on every row)
const png = (w, h, rgba) => {
  const crcT = new Int32Array(256).map((_, k) => { let c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (buf) => { let c = -1; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};
if (cropOut && worst && max > 0) {
  const S = 128, cx = worst.wp % worst.w, cy = Math.floor(worst.wp / worst.w);
  const ox = Math.max(0, Math.min(worst.w - S, cx - S / 2)), oy = Math.max(0, Math.min(worst.h - S, cy - S / 2));
  const out = Buffer.alloc(S * 3 * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // (readPixels' rows run bottom up: the crop is turned the right way up)
    const src = ((oy + y) * worst.w + ox + x) * 4, row = (S - 1 - y) * S * 3 * 4;
    for (let c = 0; c < 4; c++) {
      out[row + x * 4 + c] = worst.pa[src + c];
      out[row + (S + x) * 4 + c] = worst.pb[src + c];
      out[row + (2 * S + x) * 4 + c] = c === 3 ? 255 : Math.min(255, 64 * Math.abs(worst.pa[src + c] - worst.pb[src + c]));
    }
  }
  fs.writeFileSync(cropOut, png(S * 3, S, out));
  console.log(`crop: frame ${worst.i} (x ${worst.x}, ${worst.seg}), the worst pixel at (${cx}, ${cy}) of ${worst.w} x ${worst.h}: ${cropOut}`);
}
