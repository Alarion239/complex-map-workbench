// A region of a later plane in a glide toward it, Inside regions, is the union of its members (the inverse pass's
// candidates, one for each preimage of its points under the glide's map): its outline is that union's boundary. On
// cbsinin (∛z, then sin; a disc of plane 2), held near the glide's end (x 1.9, 1.97, 1.995), the disc's members
// overlap round an ellipse, and none of their rims inside the union is stroked: the pane's ink in the union's
// interior (its pixels with no background within the band's reach) is at most INK_MAX device px per dpr², while the
// union's own boundary is stroked (ink within that reach). Controls: where the members do not overlap, at x 1.05 and
// 1.5 on cbsinin and on cbexpin (∛z, then exp), the interior holds no ink either way. Two members overlapping a
// little, on sqexpin (√z, then exp; the disc of cbexpin) at x 1.9, where neighbouring copies round the circle just
// overlap: the arc of each that lies inside its neighbour takes no ink, and the corners where their rims cross do.
// The stroke has no specks: a pixel of the region's fill colour with the stroke's ink on both sides of it within
// SPECK_K device px per dpr (left and right, or above and below) is a speck. One within SEAM_R css px of the cut's line
// (its dashed red) is the seam's, counted apart. On cbsinin at x 1.02 and 1.05 at dpr 1, where two copies of the disc's
// rim lie a few px apart, the rest are ratcheted (LONE_RIM_SPECK_MAX, on the desk at both and on the phone at x 1.02;
// target 0); at every other x and at other dprs there are none. The fill has no holes: no background pixel has the fill's colour within FILL_K device px
// per dpr on all four sides. Guard: the band drawn from the kept walk's target (each pixel's nearest boundary and
// deepest level) is the same picture as the band the walk draws itself (GLR.setBandWalkTarget(false)), at x 1.02 and
// where genuine deeper members cover the rims, x 1.97: the fill a kept walk reads from the deepest level is the walk's
// own. Each held frame on the desk; cbsinin at x 1.02 and 1.05 on the phone too.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
// (device px per dpr² in the union's interior, the pixels with no background within REACH css px: on cbsinin at most
// INK_MAX, a few anti-aliasing pixels (2 measured); on sqexpin at x 1.9 at most TAIL_RATCHET, a ratchet on the
// corners' short tails, where a rim keeps its band until it lies deeper than the band reaches inside its neighbour
// (52 measured), its target TAIL_TARGET, the tails' own bound: about two band widths at each of a corner's two
// crossings; where the members do not overlap, none)
const INK_MAX = 8, TAIL_RATCHET = 56, REACH = 6;
// (specks off the seam at dpr 1, per frame, measured, by cause: rim, where the inner of two copies of the rim lies just
// deeper than the band reaches inside the outer one and drops its band pixel by pixel (desk x 1.02 4, x 1.05 4; phone
// x 1.02 3); stray, a linear leaf found at one pixel alone, whose level reads 18.8 px deep at the stroke's outer edge
// on the row where the fill turns to the next member's colour (desk x 1.02, 1). 0 on the base before the union rule,
// and 35 on the desk at x 1.02 before a bending candidate's level was capped. Target 0: #3776. SPECK_K, FILL_K device
// px per dpr; SEAM_R css px from the cut's line)
const LONE_RIM_SPECK_MAX = { desk: { 1.02: { rim: 4, stray: 1 }, 1.05: { rim: 4 } }, phone: { 1.02: { rim: 3 } } };
const SPECK_TARGET = '0 (#3776)';
const SPECK_K = 2, SEAM_R = 6, FILL_K = 3;
const GUARD_APART = 0;
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
const disc = (c, r) => ({ id: 's2', kind: 'disc', c, r, stage: 2 });
const ROOT = { type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true };
const SQRT = { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true };
const SCENES = {
  cbsin: { shapes: [disc([0.5, 0.3], 0.4)], steps: [ROOT, { type: 'sin', params: {}, on: true }] },
  cbexp: { shapes: [disc([1, 0.5], 0.4)], steps: [ROOT, { type: 'exp', params: {}, on: true }] },
  sqexp: { shapes: [disc([1, 0.5], 0.4)], steps: [SQRT, { type: 'exp', params: {}, on: true }] },
};
// (the pane's pixels: background, near white and grey; ink, the region's stroke, a saturated blue; the interior, the
// pixels with no background within the reach; inside, the ink there, and ring, the ink within the reach of it)
const inkOf = (im, dpr) => {
  const { w, h, ch, data } = im, n = w * h, R = Math.round(REACH * dpr);
  const bg = new Uint8Array(n);
  let inside = 0, ring = 0;
  for (let i = 0; i < n; i++) {
    const r = data[i * ch], g = data[i * ch + 1], b = data[i * ch + 2];
    bg[i] = Math.min(r, g, b) >= 225 && Math.max(r, g, b) - Math.min(r, g, b) <= 18 ? 1 : 0;
  }
  // (the background grown by R: a row pass, then a column pass, each a running count over the window)
  const grow = (src, len, step, lines, lstep) => {
    const out = new Uint8Array(n);
    for (let l = 0; l < lines; l++) {
      let c = 0;
      const at = (k) => l * lstep + k * step;
      for (let k = 0; k < Math.min(R, len); k++) c += src[at(k)];
      for (let k = 0; k < len; k++) {
        if (k + R < len) c += src[at(k + R)];
        if (k - R - 1 >= 0) c -= src[at(k - R - 1)];
        out[at(k)] = c > 0 ? 1 : 0;
      }
    }
    return out;
  };
  const near = grow(grow(bg, w, 1, h, w), h, w, w, 1);
  for (let i = 0; i < n; i++) {
    const r = data[i * ch], g = data[i * ch + 1], b = data[i * ch + 2];
    if (!(b >= 110 && b - r >= 60 && b - g >= 25)) continue;
    if (near[i]) ring++; else inside++;
  }
  return { inside, ring, px: n };
};
// (a pane's pixel at x, y as [r, g, b], or null off the pane; isBg: background, near white and grey; isInk: the
// stroke's saturated blue; isWarm: the region's fill colour; nearRed: a cut-line pixel, a saturated red (its dashes and
// its label), within S device px)
const rgb = (im, x, y) => {
  if (x < 0 || y < 0 || x >= im.w || y >= im.h) return null;
  const i = (y * im.w + x) * im.ch;
  return [im.data[i], im.data[i + 1], im.data[i + 2]];
};
const isBg = (c) => !!c && Math.min(...c) >= 225 && Math.max(...c) - Math.min(...c) <= 18;
const isInk = (c) => !!c && c[2] >= 110 && c[2] - c[0] >= 60 && c[2] - c[1] >= 25;
const isWarm = (c) => !!c && c[0] - c[2] >= 60;
const nearRed = (im, x, y, S) => {
  for (let v = Math.max(0, y - S); v <= Math.min(im.h - 1, y + S); v++) {
    for (let u = Math.max(0, x - S); u <= Math.min(im.w - 1, x + S); u++) {
      const c = rgb(im, u, v);
      if ((u - x) * (u - x) + (v - y) * (v - y) <= S * S && c[0] > 170 && c[1] < 110 && c[2] < 110) return true;
    }
  }
  return false;
};
// (whether test holds at a pixel within K device px of x, y, along dx, dy)
const side = (im, x, y, dx, dy, K, test) => {
  for (let k = 1; k <= K; k++) if (test(rgb(im, x + k * dx, y + k * dy))) return true;
  return false;
};
// (specks: a pixel of the fill's colour, neither ink nor background, with ink on both sides within SPECK_K device px
// per dpr; a seam's when the cut's line is within SEAM_R css px of it)
const specksOf = (im, dpr) => {
  const K = Math.round(SPECK_K * dpr), S = Math.round(SEAM_R * dpr);
  let rim = 0, seam = 0;
  const where = [];
  for (let y = 0; y < im.h; y++) {
    for (let x = 0; x < im.w; x++) {
      const c = rgb(im, x, y);
      if (!isWarm(c) || isInk(c) || isBg(c)) continue;
      const lr = side(im, x, y, -1, 0, K, isInk) && side(im, x, y, 1, 0, K, isInk);
      if (!lr && !(side(im, x, y, 0, -1, K, isInk) && side(im, x, y, 0, 1, K, isInk))) continue;
      if (nearRed(im, x, y, S)) seam++;
      else {
        rim++;
        if (where.length < 16) where.push([x, y]);
      }
    }
  }
  return { rim, seam, at: where };
};
// (fill holes: a background pixel with the fill's colour within FILL_K device px per dpr on each of its four sides,
// off the cut's line and its label, SEAM_R css px)
const fillHolesOf = (im, dpr) => {
  const K = Math.round(FILL_K * dpr), S = Math.round(SEAM_R * dpr);
  let n = 0;
  for (let y = 0; y < im.h; y++) {
    for (let x = 0; x < im.w; x++) {
      if (!isBg(rgb(im, x, y))) continue;
      const lr = side(im, x, y, -1, 0, K, isWarm) && side(im, x, y, 1, 0, K, isWarm);
      if (lr && side(im, x, y, 0, -1, K, isWarm) && side(im, x, y, 0, 1, K, isWarm) && !nearRed(im, x, y, S)) n++;
    }
  }
  return n;
};
// (the pixels of two pictures of the pane more than 8 apart in a channel)
const apartOf = (a, b) => {
  let n = 0;
  for (let i = 0; i < a.data.length; i += a.ch) {
    if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > 8) n++;
  }
  return n;
};
const at = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const held = async (name, xs, guard = []) => {
  const page = Object.assign({ srcView: { cx: 0, cy: 0, s: 240 } }, SCENES[name]);
  await loadView('steps', `mu-${name}-${Date.now()}`, page);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1`);
  await settled({ max: 90000, until: DRAWN });
  const dpr = await ev('devicePixelRatio'), out = {};
  for (const x of xs) {
    const w0 = await ev('GLR.bandWalks');
    await at(x);
    const w1 = await ev('GLR.bandWalks'), box = await ev(PANE), im = await img(box);
    out[x] = Object.assign(inkOf(im, dpr), { specks: specksOf(im, dpr), fillHoles: fillHolesOf(im, dpr), dpr, box });
    if (!guard.includes(x)) continue;
    // (the same frame drawn again with the walk's own band: a nudge of the thread and back)
    await ev('GLR.setBandWalkTarget(false); 1');
    await at(x + 1e-4);
    await at(x);
    const own = await img(box);
    await ev('GLR.setBandWalkTarget(true); 1');
    await at(x + 1e-4);
    await at(x);
    out[x].guard = { apart: apartOf(im, own), used: w1.used - w0.used };
  }
  return out;
};
await view(DEVICES[0].w, DEVICES[0].h, false, DEVICES[0].mobile);
const sin = await held('cbsin', [1.02, 1.05, 1.5, 1.9, 1.97, 1.995], [1.02, 1.97]);
const exp = await held('cbexp', [1.5, 1.9]);
const sq = await held('sqexp', [1.9]);
await view(DEVICES[1].w, DEVICES[1].h, false, DEVICES[1].mobile);
const phone = await held('cbsin', [1.02, 1.05]);
info.cbsin = sin;
info.cbexp = exp;
info.sqexp = sq;
info.phone = phone;
// (the tails' bound: two crossings a corner, each a tail of about two band widths (1.5 css px) along a rim of one
// band's width, per corner of the ring of copies, measured in device px per dpr²)
const TAIL_TARGET = 'two band widths a crossing';
ok(`ratchet: sqexpin held at x 1.9, neighbouring members just overlapping: the arcs inside a neighbour take no ink `
  + `but the corners' tails, at most ${TAIL_RATCHET} px per dpr² (target: ${TAIL_TARGET}), and the corners where the `
  + 'rims cross do', sq[1.9].inside <= TAIL_RATCHET * sq[1.9].dpr * sq[1.9].dpr && sq[1.9].ring > 0, sq[1.9]);
for (const x of [1.9, 1.97, 1.995]) {
  const r = sin[x];
  ok(`cbsinin held at x ${x}: no member's rim inside the union is stroked (interior ink at most ${INK_MAX} px `
    + 'per dpr²)',
    r.inside <= INK_MAX * r.dpr * r.dpr, r);
  ok(`cbsinin held at x ${x}: the union's boundary is stroked`, r.ring > 0, r);
}
// (the frames: the desk's of every scene, then the phone's)
const frames = [['desk', 'cbsinin', sin], ['desk', 'cbexpin', exp], ['desk', 'sqexpin', sq], ['phone', 'cbsinin', phone]];
for (const [dev, name, rows] of frames) {
  for (const [x, r] of Object.entries(rows)) {
    const max = name === 'cbsinin' && r.dpr === 1 ? LONE_RIM_SPECK_MAX[dev][x] : null;
    const lone = max ? Object.values(max).reduce((a, n) => a + n, 0) : 0;
    const tag = lone ? `ratchet: ${dev}, ${name} held at x ${x} at dpr 1, two copies of the rim a few px apart: at most ${lone} (${JSON.stringify(max)})`
      : `${dev}, ${name} held at x ${x}: no`;
    ok(`${tag} specks in the stroke off the cut's seam (target: ${SPECK_TARGET}; the seam's counted apart)`,
      r.specks.rim <= lone, r);
    ok(`${dev}, ${name} held at x ${x}: no holes in the fill`, r.fillHoles === 0, r);
  }
}
for (const x of [1.02, 1.97]) {
  const g = sin[x].guard;
  ok(`guard: cbsinin held at x ${x}: the band drawn from the kept walk is the walk's own (at most ${GUARD_APART} px `
    + 'apart), and the kept walk was used', !!g && g.apart <= GUARD_APART && g.used > 0, sin[x]);
}
for (const [x, r] of Object.entries(exp)) {
  ok(`control: cbexpin held at x ${x}, members apart: no specks in the stroke, nor on a seam`, r.specks.rim === 0 && r.specks.seam === 0, r);
}
for (const [name, rows] of [['cbsinin', { 1.05: sin[1.05], 1.5: sin[1.5] }], ['cbexpin', exp]]) {
  for (const [x, r] of Object.entries(rows)) {
    ok(`control: ${name} held at x ${x}, members apart: no ink in the interior, the boundary stroked`,
      r.inside === 0 && r.ring > 0, r);
  }
}
return { pass: fails.length === 0, fails, info };
