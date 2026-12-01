'use strict';
// The smoothness check of tools/glide_perf.js --frames (#2826): per scene and srcView scale, a glide 0 -> last plane and back
// at a fixed glide clock (1/60 s of glide a frame, so every machine draws the same places), the left pane read after each
// draw, and the frames judged by analyse(): the breaks the eye sees (#2737, Alexander's bar: no hard breaks, the same
// smoothness at every zoom). No timing is read; lavapipe is as good as a GPU for it.
//
// A frame's change: the mean absolute change of the pane's pixels (half size, r, g and b) from the frame before, 0..255. Its
// place: the one the picture was drawn at (placeOf(): the glide record's b - 1 + u when the frame drew a new one, the last place
// when the app drew nothing new), so a picture is never paired with a place the app has moved on to. A frame is judged when it moved and changed by over JUDGE.
// analyse(frames) -> { pops, still, strobe, half, specksMax, verdict, ... }:
//   pop     a run of at most 3 judged frames whose change per unit of x moved is over POP times the median of the 6 judged
//           frames about them (a spike of one to three frames; the glide's easing and a step boundary, where the rate changes
//           and stays, are not pops); its frame is the run's peak
//   still   a frame whose picture changed by over STILL with x unchanged: a switch of renderer or of a layer at the glide's
//           ends (rest picture <-> glide picture), or a frame redrawn differently while held
//   strobe  the longest run of judged frames whose rate goes up or down by over POP from the frame before, or of more than 3
//           spiked frames: the motion of a frame crosses more than a cell of the colouring's pattern (zoomed far in)
//   half    the frames where the half-resolution governor (#2801) switches between half and full. Under the fixed glide clock
//           the governor is off unless its readings are pinned (check()'s o.half: __cmwSteps({ halfMs }))
//   specks  the most specks on a frame: pixels whose hue stands apart, by over SPECK_HUE degrees, from all four neighbours',
//           each of the five coloured (chroma over SPECK_CHROMA of 255): the speckle of a front sheet that flips pixel by pixel
//   verdict 'breaks' (a pop, a still change over 1, or a strobe run of 2 or more), 'steps' (still changes of STILL..1 only),
//           'smooth', or 'too little change' (no frame judged: the glide did not move the picture enough to read)
const fs = require('fs');
const path = require('path');

const POP = 2, STILL = 0.25, JUDGE = 0.3, SPECK_HUE = 45, SPECK_CHROMA = 40;

// a frame's place (the page side's): while moving, the glide record's b - 1 + u when the frame drew a new record (fresh); a frame
// with no new record whose picture did not change (the app drew nothing since the last read) keeps the last place, so a repeated
// picture is never paired with a place the app has moved on to; any other frame (a plane's own, at rest) the hook's x
function placeOf(moving, fresh, rec, x, changed, last) {
  if (moving && fresh) return rec.b - 1 + rec.u;
  if (moving && !changed && last != null) return last;
  return x;
}

// the page side: window.__gf, its frames read on the page's own animation frames after the app's draw
const CAP = `(() => {
  if (window.__gf) return 1;
  const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const placeOf = ${placeOf.toString()};
  const F = window.__gf = { on: false, fr: [], imgs: [], prev: null, sm: document.createElement('canvas') };
  const specks = (b, W, H) => {
    const hue = (i) => { const r = b[i], g = b[i + 1], bl = b[i + 2], mx = Math.max(r, g, bl), mn = Math.min(r, g, bl); if (mx - mn <= ${SPECK_CHROMA}) return null;
      const h = mx === r ? (g - bl) / (mx - mn) : mx === g ? 2 + (bl - r) / (mx - mn) : 4 + (r - g) / (mx - mn); return (h * 60 + 360) % 360; };
    const apart = (a, q) => { const d = Math.abs(a - q) % 360; return Math.min(d, 360 - d) > ${SPECK_HUE}; };
    let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = 4 * (y * W + x), h = hue(i); if (h == null) continue;
      if ([i - 4, i + 4, i - 4 * W, i + 4 * W].every((j) => { const q = hue(j); return q != null && apart(h, q); })) n++; }
    return n;
  };
  F.grab = (keep) => {
    const c = document.getElementById('canvasL'); if (!c || !c.width) return;
    const full = c.getContext('2d').getImageData(0, 0, c.width, c.height);
    const w = c.width >> 1, h = c.height >> 1; F.sm.width = w; F.sm.height = h;
    const sx = F.sm.getContext('2d', { willReadFrequently: true }); sx.drawImage(c, 0, 0, w, h);
    const d = sx.getImageData(0, 0, w, h).data;
    let sum = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
    if (F.prev && F.prev.length === d.length) for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const e = Math.abs(d[i] - F.prev[i]) + Math.abs(d[i + 1] - F.prev[i + 1]) + Math.abs(d[i + 2] - F.prev[i + 2]); sum += e;
      if (e > 96) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const s = __cmwSteps(), g = s.glide, hf = s.half;
    // (the record is a new object for each glide frame drawn; a frame drawn otherwise, on a plane, keeps the last one)
    const fresh = g && g !== F.rec && !g.all && g.b != null && g.u != null;
    const x = placeOf(s.moving, fresh, g, s.x, sum > 0, F.fr.length ? F.fr[F.fr.length - 1].x : null);
    F.rec = g;
    F.fr.push({ x: +x.toFixed(4), d: F.prev ? +(sum / (3 * w * h)).toFixed(3) : null, box: x1 >= 0 ? [x0 * 2, y0 * 2, x1 * 2, y1 * 2] : null,
      specks: specks(full.data, c.width, c.height), path: g ? g.path : null, halfN: hf && hf.frames ? hf.frames.half : null });
    if (keep) F.imgs.push(F.sm.toDataURL('image/png'));
    F.prev = d;
  };
  const tick = () => { if (!F.on) return; try { F.grab(F.keep); } catch (e) { F.err = String(e); } raf(tick); };
  F.start = (keep) => { F.fr = []; F.imgs = []; F.prev = null; F.keep = !!keep; F.grab(F.keep); F.on = true; raf(tick); return 1; };
  F.stop = () => { F.on = false; F.grab(F.keep); return 1; };
  return 1;
})()`;

// a glide's frames ({ x, d, box, specks, path, halfN }, in order; d null on the first) judged, as the header says
function analyse(fr) {
  const r = fr.map((f, i) => Object.assign({ i, dx: i ? Math.abs(f.x - fr[i - 1].x) : 0 }, f));
  for (const f of r) f.rate = f.d != null && f.dx > 0 && f.d > JUDGE ? f.d / f.dx : null;
  const J = r.filter((f) => f.rate != null), still = [], half = [];
  // (pops: each judged frame against the median of the 6 judged frames about it; runs of spiked frames)
  const med = (a) => { const q = a.slice().sort((u, v) => u - v), m = q.length >> 1; return q.length % 2 ? q[m] : (q[m - 1] + q[m]) / 2; };
  const spiked = J.map((f, k) => { const nb = J.slice(Math.max(0, k - 3), k).concat(J.slice(k + 1, k + 4)).map((n) => n.rate); return nb.length >= 2 && f.rate > POP * med(nb) ? f.rate / med(nb) : 0; });
  const pops = [];
  let strobe = 0;
  for (let k = 0; k < J.length;) {
    if (!spiked[k]) { k++; continue; }
    let e = k;
    while (e + 1 < J.length && spiked[e + 1] && J[e + 1].i === J[e].i + 1) e++;
    if (e - k + 1 <= 3) { let m = k; for (let j = k; j <= e; j++) if (spiked[j] > spiked[m]) m = j; const f = J[m]; pops.push({ i: f.i, frames: e - k + 1, spike: +spiked[m].toFixed(2), d: f.d, x: f.x, box: f.box, path: f.path }); }
    else strobe = Math.max(strobe, e - k + 1);
    k = e + 1;
  }
  // (strobe: the rate up or down by over POP from the judged frame just before; a frame not judged ends the run)
  let alt = 0;
  for (let k = 1; k < J.length; k++) {
    const f = J[k], a = J[k - 1];
    if (a.i === f.i - 1 && (f.rate / a.rate > POP || a.rate / f.rate > POP)) strobe = Math.max(strobe, ++alt);
    else alt = 0;
  }
  for (let i = 1; i < r.length; i++) {
    const f = r[i], a = r[i - 1];
    // (a frame drawn at half resolution raises the governor's count of half frames)
    f.isHalf = a.halfN != null && f.halfN != null && f.halfN > a.halfN;
    if (i >= 2 && f.isHalf !== !!a.isHalf && f.d != null) half.push({ i, to: f.isHalf ? 'half' : 'full', d: f.d, x: f.x });
    if (f.d != null && f.d > STILL && f.dx === 0) still.push({ i, d: f.d, x: f.x, box: f.box, path: f.path });
  }
  const verdict = pops.length || still.some((v) => v.d > 1) || strobe >= 2 ? 'breaks' : still.length ? 'steps' : J.length ? 'smooth' : 'too little change';
  return { frames: fr.length, judged: J.length, verdict, pops: pops.sort((p, q) => q.spike - p.spike), still, strobe, half,
    specksMax: Math.max(0, ...fr.map((f) => f.specks || 0)), specksAt: fr.reduce((m, f, i) => ((f.specks || 0) > (fr[m].specks || 0) ? i : m), 0),
    paths: [...new Set(fr.map((f) => f.path).filter(Boolean))] };
}

// one line for a glide's analysis
const line = (g) => `${g.verdict}: pops ${g.pops.length ? g.pops.slice(0, 3).map((p) => `#${p.i} ${p.spike}x (change ${p.d}, x ${p.x})`).join(', ') : '-'}`
  + ` | still ${g.still.length ? g.still.slice(0, 3).map((s) => `#${s.i} ${s.d} at x ${s.x}`).join(', ') : '-'} | strobe ${g.strobe}`
  + ` | half ${g.halfOff ? 'off (fixed clock; --half MS pins it)' : `switches ${g.half.length}`} | specks max ${g.specksMax} | ${g.paths.join('/') || '-'}`
  + (g.err ? ` | ERROR ${g.err}` : '');

// the check for scene `key` at each srcView scale of scales (factors of the scene's own s; about centre [x, y], else the
// scene's centre), on browser B (glide_perf.js's launch); P: glide_perf.js's openRun, settle, stateOf, RUNS. o.setup: a page
// expression evaluated before each scale's glides; o.half: ms, the half-resolution governor's reading pinned at it (else the
// governor is off under the fixed clock); o.shots: a folder for the frames about each flagged one (PNG, half size).
// -> { [scale]: { last, 0: analyse()'s, with its frames } }
async function check(B, base, key, scales, P, o = {}) {
  const [, surf, scope] = P.RUNS[key];
  if (surf === 'classic') throw new Error(`--frames: ${key} is a classic-view scene`);
  await P.openRun(B, base, key);
  await B.ev(`(window.__perf && (__perf.sync = false), __cmwSteps({ surf: '${surf}', scope: '${scope}', go: 0, now: true }), 1)`);
  const v0 = P.stateOf(key).srcView, res = {};
  for (const f of surf === 'land' ? [1] : scales) {
    const v = { cx: o.centre ? o.centre[0] : v0.cx, cy: o.centre ? o.centre[1] : v0.cy, s: v0.s * f };
    await B.ev(`(__cmwSteps({ go: 0, now: true }), ${surf === 'land' ? '1' : `__cmwSet('srcView', ${JSON.stringify(v)})`}, 1)`);
    const ready = await B.until('(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()', 180000, 250).then(() => true, () => false);
    if (o.half) await B.ev(`(__cmwSteps({ halfMs: ${+o.half} }), 1)`);
    if (o.setup) await B.ev(o.setup);
    await P.settle(B, 20000);
    await B.ev(CAP);
    res[f] = {};
    for (const to of ['last', 0]) {
      await B.ev(`(__gf.start(${!!o.shots}), __cmwSteps({ clock: 1000 / 60, go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : 0} }), 1)`);
      const errs = [];
      await B.until('!__cmwSteps().moving', 300000, 100).catch(() => errs.push('the glide did not end within 300 s'));
      await P.settle(B, 15000);
      await B.ev('(__gf.stop(), __cmwSteps({ clock: 0 }), 1)');
      const fr = await B.ev('__gf.fr'), pe = await B.ev('__gf.err || null');
      if (pe) errs.push(pe);
      if (!ready) errs.push('the chain was not prepared within 180 s');
      const g = Object.assign(analyse(fr), { err: errs.join('; ') || null, halfOff: !o.half, fr });
      if (o.shots) {
        fs.mkdirSync(o.shots, { recursive: true });
        const want = new Set(g.pops.slice(0, 3).concat(g.still.slice(0, 3)).flatMap((p) => [p.i - 1, p.i, p.i + 1]).filter((i) => i >= 0 && i < fr.length));
        for (const i of want) { const u = await B.ev(`__gf.imgs[${i}]`); if (u) fs.writeFileSync(path.join(o.shots, `${key}.x${f}.${to}.${i}.png`), Buffer.from(u.split(',')[1], 'base64')); }
      }
      res[f][to] = g;
    }
  }
  return res;
}

module.exports = { analyse, placeOf, check, line, CAP, POP, STILL };
