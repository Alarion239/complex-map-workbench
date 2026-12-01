// The smoothness check's judge (tools/glide_frames.js analyse(), #2826), on made-up glides: a frame's x and its change
// from the frame before, as the page side reads them.
// (a) a smooth glide: eased over 0 -> 2, the second step changing the picture 5 times as fast per unit of x (a step's
//     boundary is no pop), with the rest frames before and after it: smooth, no pop, no still change, no strobe;
// (b) one frame mid-glide changing 4 times as much as its neighbours: a pop at that frame;
// (c) the first frame at x = 0 changing by 5 before anything moved (the rest picture switching to the glide's): a still
//     change, and 'breaks'; one of 0.5: 'steps';
// (d) every other frame changing 6 times as much (zoomed far in): a strobe run, 'breaks';
// (e) the half-resolution count rising from frame 3 to the last moving frame: two switches, to half and back to full;
// (f) specks: the most on a frame, and where.
// Run: node test/t_glide_frames.js
const { analyse } = require('../tools/glide_frames.js');
let checks = 0, failed = 0;
const check = (name, cond, got) => { checks++; if (!cond) { failed++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };

// a glide of n frames over x 0 -> 2 (smoothstep easing), with two rest frames before and after; its change per unit of x:
// 4 on the first step, 20 on the second; f(fr, i) edits frame i
const glide = (edit) => {
  const n = 60, fr = [{ x: 0, d: null, specks: 0, path: null, halfN: 0 }, { x: 0, d: 0, specks: 0, path: null, halfN: 0 }];
  for (let k = 1; k <= n; k++) {
    const t = k / n, x = +(2 * t * t * (3 - 2 * t)).toFixed(4), p = fr[fr.length - 1].x;
    const d = +((Math.min(x, 1) - Math.min(p, 1)) * 4 + (Math.max(x, 1) - Math.max(p, 1)) * 20).toFixed(3);
    fr.push({ x, d, specks: 0, path: x <= 1 ? 'inverse' : 'mesh', halfN: 0 });
  }
  fr.push({ x: 2, d: 0, specks: 0, path: 'mesh', halfN: 0 }, { x: 2, d: 0, specks: 0, path: 'mesh', halfN: 0 });
  if (edit) edit(fr);
  return fr;
};

// (a)
const a = analyse(glide());
check('(a) a smooth glide is smooth', a.verdict === 'smooth', a);
check('(a) no pop across the step boundary (the rate changes and stays)', a.pops.length === 0, a.pops);
check('(a) no still change at the rest frames', a.still.length === 0, a.still);
check('(a) no strobe run', a.strobe < 2, a.strobe);
check('(a) both paths seen', a.paths.join('/') === 'inverse/mesh', a.paths);

// (b)
const b = analyse(glide((fr) => { fr[20].d = +(fr[20].d * 4).toFixed(3); }));
check('(b) a one-frame spike is a pop, at that frame', b.pops.length === 1 && b.pops[0].i === 20 && b.pops[0].spike > 3, b.pops);
check('(b) and the glide breaks', b.verdict === 'breaks', b.verdict);
// (the frames on either side of the spike are not pops: their rate is under their other neighbour's)
check('(b) its neighbours are not pops', !b.pops.some((p) => p.i === 19 || p.i === 21), b.pops);

// (c)
const c = analyse(glide((fr) => { fr[1].d = 5; }));
check('(c) a change of 5 with x unchanged is a still change, at x 0', c.still.length === 1 && c.still[0].i === 1 && c.still[0].x === 0, c.still);
check('(c) and breaks', c.verdict === 'breaks', c.verdict);
const c2 = analyse(glide((fr) => { fr[fr.length - 1].d = 0.5; }));
check('(c) a change of 0.5 at rest after the glide: a step, not a break', c2.verdict === 'steps' && c2.still.length === 1, c2);
const c3 = analyse(glide((fr) => { fr[1].d = 0.2; }));
check('(c) a change of 0.2 at rest is under the threshold', c3.verdict === 'smooth', c3);

// (d)
const d = analyse(glide((fr) => { for (let i = 20; i < 30; i += 2) fr[i].d = +(fr[i].d * 6).toFixed(3); }));
check('(d) every other frame 6 times as much: a strobe run of 2 or more', d.strobe >= 2, d.strobe);
check('(d) breaks', d.verdict === 'breaks', d.verdict);

// (e)
const e = analyse(glide((fr) => { let n = 0; for (let i = 0; i < fr.length; i++) { if (i >= 3 && i <= fr.length - 3) n++; fr[i].halfN = n; } }));
check('(e) two switches: to half, then back to full', e.half.length === 2 && e.half[0].to === 'half' && e.half[1].to === 'full', e.half);
check('(e) the first at frame 3', e.half[0] && e.half[0].i === 3, e.half);

// (f)
const f = analyse(glide((fr) => { fr[30].specks = 81; fr[31].specks = 12; }));
check('(f) the most specks and where', f.specksMax === 81 && f.specksAt === 30, { max: f.specksMax, at: f.specksAt });

console.log(`t_glide_frames: ${checks} checks, ${failed} failed`);
process.exit(failed ? 1 : 0);
