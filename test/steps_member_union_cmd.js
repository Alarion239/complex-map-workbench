// A region of a later plane in a glide toward it, Inside regions, is the union of its members (the inverse pass's
// candidates, one for each preimage of its points under the glide's map): its outline is that union's boundary alone
// (#3733's decision, option C). On cbsinin (∛z, then sin; a disc of plane 2) the disc's members overlap round an
// ellipse near the glide's end (x 1.9, 1.97, 1.995) and form a lattice of many copies at x 1.06 to 1.09: no member's
// rim inside the union is stroked, so the pane's ink in the union's interior (its pixels with no background within
// REACH css px) is none, but at x 1.9, 1.97 and 1.995 a few anti-aliasing pixels where the rims cross (INK_AA), and an
// interior rim is never partly drawn (a partly drawn rim is interior ink: the interior rows at x 1.06 to 1.09 judge
// it), held and moving, on the desk and the phone, while the union's own boundary is stroked (ink within that reach).
// The union's outline has no gaps: no background pixel next to the region's fill lacks the stroke's ink within GAP_K
// css px, away from the cut's line (its drawn width and anti-aliasing, CUT_R css px) and its label's box (LABEL_PAD css
// px about it), whose pixels the row reports apart, at x 1.02 to 1.09. Controls: where the members lie apart (cbsinin
// at x 1.05 and 1.5, cbexpin (∛z, then exp) at x 1.5 and 1.9) the interior holds no ink, and the union's outline is
// each member's own rim: those frames (and cbsinin's at x 1.02, the phone's at x 1.02 and 1.05) are pinned (APART_PINS,
// a hash of the pane per dpr), judged on llvmpipe or a renderer name that cannot be read (elsewhere returned in noCheck
// with the name). Two members overlapping a little, on sqexpin (√z, then exp; the disc of cbexpin) at x 1.9: the arc of
// each inside its neighbour takes no ink, but the corners' short tails, at most TAILS at each dpr. A speck is a pixel
// of the region's fill colour with the stroke's ink on both sides of it within SPECK_K device px per dpr (left and
// right, or above and below); one within SEAM_R css px of the cut's line is the seam's, counted apart. Off the seam a
// frame has none. The fill has no holes: no background pixel has the fill's colour within FILL_K device px per dpr on
// all four sides. Guard: the band drawn from the kept walk's target (each pixel's nearest boundary and deepest level)
// is the same picture as the band the walk draws itself (GLR.setBandWalkTarget(false)), at x 1.02 and 1.97. Moving: the
// first frame after each step of 0.01 from x 1 to 1.1. Run at dpr 1 and 2 (ci/browser_suites.js).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
// (device px per dpr² in the union's interior: none, but at cbsinin x 1.9, 1.97 and 1.995 at most INK_AA, the share
// rule's max(L + 2 SD, 2 L) on its 2 anti-aliasing px measured; on sqexpin at x 1.9 at most TAILS[dpr] device px, the
// corners' tails, where a rim keeps its band until it lies deeper than the band reaches inside its neighbour, the
// measures themselves, the same in every run)
const INK_AA = 4, REACH = 6;
const TAILS = { 1: 52, 2: 74 };
const SPECK_AT_MAX = 16;
const SPECK_K = 2, SEAM_R = 6, FILL_K = 3, GAP_K = 2, CUT_R = 2, LABEL_PAD = 2, LABEL_MIN = 10, FILL_MIN = 2000;
// (the frames whose members lie apart: a hash of the pane, by dpr, then device, scene and x)
const APART_PINS = {
  dpr1: {
    'desk cbsinin 1.02': '93305e7b', 'desk cbsinin 1.05': 'b4851bb4', 'desk cbsinin 1.5': '634dd86a',
    'desk cbexpin 1.5': 'f110abfa', 'desk cbexpin 1.9': '98d74025', 'phone cbsinin 1.02': '2a647e9d',
    'phone cbsinin 1.05': '96a02460',
  },
  dpr2: {
    'desk cbsinin 1.02': '50fe78f7', 'desk cbsinin 1.05': '2a2a8b27', 'desk cbsinin 1.5': '40da4bb0',
    'desk cbexpin 1.5': '1b582d2d', 'desk cbexpin 1.9': '3ffea791', 'phone cbsinin 1.02': '024955ee',
    'phone cbsinin 1.05': '36c9735a',
  },
};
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
        if (where.length < SPECK_AT_MAX) where.push([x, y]);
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
    const d = [0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k]));
    if (Math.max(...d) > 8) n++;
  }
  return n;
};
// (the cut's red: its line, its handle and its label; isRed; the label's and the handle's boxes, a connected red
// component at least LABEL_MIN css px across both ways, LABEL_PAD css px about it, and the line's width, CUT_R css px
// about any red pixel: marked out)
const isRed = (c) => !!c && c[0] > 170 && c[1] < 110 && c[2] < 110;
const cutOut = (im, dpr) => {
  const { w, h } = im, red = new Uint8Array(w * h), out = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) red[y * w + x] = isRed(rgb(im, x, y)) ? 1 : 0;
  const mark = (x0, y0, x1, y1) => {
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) {
      for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) out[y * w + x] = 1;
    }
  };
  const R = Math.round(CUT_R * dpr), P = Math.round(LABEL_PAD * dpr), M = LABEL_MIN * dpr;
  for (let i = 0; i < w * h; i++) {
    if (!red[i]) continue;
    const x = i % w, y = (i - x) / w;
    mark(x - R, y - R, x + R, y + R);
    if (seen[i]) continue;
    // (the red pixel's component, 8-connected)
    let x0 = x, y0 = y, x1 = x, y1 = y;
    const stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), jx = j % w, jy = (j - jx) / w;
      x0 = Math.min(x0, jx); x1 = Math.max(x1, jx); y0 = Math.min(y0, jy); y1 = Math.max(y1, jy);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const u = jx + dx, v = jy + dy, k = v * w + u;
          if (u < 0 || v < 0 || u >= w || v >= h || seen[k] || !red[k]) continue;
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    if (x1 - x0 + 1 >= M && y1 - y0 + 1 >= M) mark(x0 - P, y0 - P, x1 + P, y1 + P);
  }
  return out;
};
// (the region's fill: the fill's colour, not the cut's red, in a connected piece of at least FILL_MIN css px², so
// that the colour legend's ring and the cut's label, small pieces of the same hues, are not the region)
const fillOf = (im, dpr) => {
  const { w, h } = im, warm = new Uint8Array(w * h), out = new Uint8Array(w * h), seen = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = rgb(im, x, y);
      warm[y * w + x] = isWarm(c) && !isRed(c) && !isInk(c) ? 1 : 0;
    }
  }
  for (let i = 0; i < w * h; i++) {
    if (!warm[i] || seen[i]) continue;
    const piece = [i];
    seen[i] = 1;
    for (let q = 0; q < piece.length; q++) {
      const j = piece[q], jx = j % w, jy = (j - jx) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const u = jx + dx, v = jy + dy, k = v * w + u;
        if (u < 0 || v < 0 || u >= w || v >= h || seen[k] || !warm[k]) continue;
        seen[k] = 1;
        piece.push(k);
      }
    }
    if (piece.length >= FILL_MIN * dpr * dpr) for (const j of piece) out[j] = 1;
  }
  return out;
};
// (gaps in the union's outline: a background pixel with the region's fill next to it, 4-connected, and no ink within
// GAP_K css px, off the cut's marks; the pixels the marks take, reported apart)
const gapsOf = (im, dpr) => {
  const K = Math.round(GAP_K * dpr), cut = cutOut(im, dpr), fill = fillOf(im, dpr);
  const isFill = (x, y) => x >= 0 && y >= 0 && x < im.w && y < im.h && fill[y * im.w + x] === 1;
  let gaps = 0, excluded = 0;
  const where = [];
  for (let y = 0; y < im.h; y++) {
    for (let x = 0; x < im.w; x++) {
      if (!isBg(rgb(im, x, y))) continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isFill(x + dx, y + dy))) continue;
      let inked = false;
      for (let v = y - K; v <= y + K && !inked; v++) {
        for (let u = x - K; u <= x + K && !inked; u++) inked = isInk(rgb(im, u, v));
      }
      if (inked) continue;
      if (cut[y * im.w + x]) excluded++;
      else {
        gaps++;
        if (where.length < 16) where.push([x, y]);
      }
    }
  }
  return { gaps, excluded, at: where };
};
// (a hash of the pane's pixels, FNV-1a over their red, green and blue)
const hashOf = (im) => {
  let hsh = 0x811c9dc5;
  for (let i = 0; i < im.data.length; i += im.ch) {
    for (let k = 0; k < 3; k++) hsh = Math.imul(hsh ^ im.data[i + k], 16777619) >>> 0;
  }
  return hsh.toString(16).padStart(8, '0');
};
const at = async (x) => {
  await ev(`__cmwSteps({ x: ${x} }), 1`);
  await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
// (two frames of the page drawn: the first frame after a step of the thread, as while it is dragged)
const TWO = 'new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))';
// (a frame's measures: its ink, specks, fill holes, outline gaps and hash)
const look = (im, dpr, box) => Object.assign(inkOf(im, dpr), {
  specks: specksOf(im, dpr), fillHoles: fillHolesOf(im, dpr), gaps: gapsOf(im, dpr), hash: hashOf(im), dpr, box,
});
const held = async (name, xs, guard = [], moves = []) => {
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
    out[x] = look(im, dpr, box);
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
  // (moving: from the thread at rest at its first x, a step to each of moves, the frame drawn just after it)
  if (moves.length) {
    await at(moves[0]);
    for (const x of moves.slice(1)) {
      await ev(`__cmwSteps({ x: ${x} }), 1`);
      await ev(TWO);
      const box = await ev(PANE), im = await img(box);
      out[`moving ${x}`] = look(im, dpr, box);
    }
  }
  return out;
};
await view(DEVICES[0].w, DEVICES[0].h, false, DEVICES[0].mobile);
const renderer = String(await ev(RENDERER));
const judged = !renderer || /llvmpipe/.test(renderer);
info.renderer = renderer;
const MOVES = [1, 1.01, 1.02, 1.03, 1.04, 1.05, 1.06, 1.07, 1.08, 1.09, 1.1];
const LATTICE = [1.06, 1.07, 1.08, 1.09];
const sin = await held('cbsin', [1.02, 1.05, ...LATTICE, 1.5, 1.9, 1.97, 1.995], [1.02, 1.97], MOVES);
const exp = await held('cbexp', [1.5, 1.9]);
const sq = await held('sqexp', [1.9]);
await view(DEVICES[1].w, DEVICES[1].h, false, DEVICES[1].mobile);
const phone = await held('cbsin', [1.02, 1.05, 1.07, 1.09]);
info.cbsin = sin;
info.cbexp = exp;
info.sqexp = sq;
info.phone = phone;
const per = (r, n) => n * r.dpr * r.dpr;
const tails = TAILS[sq[1.9].dpr];
ok(`sqexpin held at x 1.9, neighbouring members just overlapping: the arcs inside a neighbour take no ink but the `
  + `corners' tails, at most ${tails} px at dpr ${sq[1.9].dpr}, and the corners where the rims cross do`,
!!tails && sq[1.9].inside <= tails && sq[1.9].ring > 0, sq[1.9]);
// (the union's interior: none but x 1.9's anti-aliasing; at x 1.06 to 1.09, held and moving, the row that judges a
// partly drawn interior rim)
const interior = [
  ...[1.9, 1.97, 1.995].map((x) => ['desk', `held ${x}`, sin[x], INK_AA]),
  ...LATTICE.map((x) => ['desk', `held ${x}`, sin[x], 0]),
  ...LATTICE.map((x) => ['desk', `moving ${x}`, sin[`moving ${x}`], 0]),
  ...[1.07, 1.09].map((x) => ['phone', `held ${x}`, phone[x], 0]),
];
for (const [dev, at, r, n] of interior) {
  ok(`${dev}, cbsinin ${at}: no member's rim inside the union is stroked, none partly drawn (interior ink at most ${n} `
    + 'px per dpr²)', r.inside <= per(r, n), r);
  ok(`${dev}, cbsinin ${at}: the union's boundary is stroked`, r.ring > 0, r);
}
// (the union's outline: no gaps at x 1.02 to 1.09, held and moving, on the desk and the phone)
const outline = [
  ...[1.02, 1.05, ...LATTICE].map((x) => ['desk', `held ${x}`, sin[x]]),
  ...MOVES.slice(1, 10).map((x) => ['desk', `moving ${x}`, sin[`moving ${x}`]]),
  ...[1.02, 1.05, 1.07, 1.09].map((x) => ['phone', `held ${x}`, phone[x]]),
];
for (const [dev, at, r] of outline) {
  ok(`${dev}, cbsinin ${at}: the union's outline has no gaps (the cut's line and label set apart: `
    + `${r.gaps.excluded} px)`,
    r.gaps.gaps === 0, r);
}
// (the frames: the desk's of every scene, held and moving, then the phone's; a frame's speck places, each listed)
const frames = [
  ['desk', 'cbsinin', sin], ['desk', 'cbexpin', exp], ['desk', 'sqexpin', sq], ['phone', 'cbsinin', phone],
];
for (const [dev, name, rows] of frames) {
  for (const [x, r] of Object.entries(rows)) {
    ok(`${dev}, ${name} ${x}: no specks in the stroke off the cut's seam (the seam's counted apart)`,
      r.specks.rim === 0, r);
    ok(`${dev}, ${name} ${x}: no holes in the fill`, r.fillHoles === 0, r);
  }
}
for (const x of [1.02, 1.97]) {
  const g = sin[x].guard;
  ok(`guard: cbsinin held at x ${x}: the band drawn from the kept walk is the walk's own (at most ${GUARD_APART} px `
    + 'apart), and the kept walk was used', !!g && g.apart <= GUARD_APART && g.used > 0, sin[x]);
}
for (const [x, r] of Object.entries(exp)) {
  ok(`control: cbexpin held at x ${x}, members apart: no specks in the stroke, nor on a seam`,
    r.specks.rim === 0 && r.specks.seam === 0, r);
}
for (const [name, rows] of [['cbsinin', { 1.05: sin[1.05], 1.5: sin[1.5] }], ['cbexpin', exp]]) {
  for (const [x, r] of Object.entries(rows)) {
    ok(`control: ${name} held at x ${x}, members apart: no ink in the interior, the boundary stroked`,
      r.inside === 0 && r.ring > 0, r);
  }
}
// (the frames whose members lie apart, pinned: judged on llvmpipe or a renderer name that cannot be read)
const apart = [
  ...[1.02, 1.05, 1.5].map((x) => ['desk', 'cbsinin', x, sin[x]]),
  ...[1.5, 1.9].map((x) => ['desk', 'cbexpin', x, exp[x]]),
  ...[1.02, 1.05].map((x) => ['phone', 'cbsinin', x, phone[x]]),
];
for (const [dev, name, x, r] of apart) {
  const pin = (APART_PINS[`dpr${r.dpr}`] || {})[`${dev} ${name} ${x}`];
  const row = `control: ${dev}, ${name} held at x ${x} at dpr ${r.dpr}, members apart: the frame is the pinned one `
    + `(${pin})`;
  if (judged) ok(row, r.hash === pin, { hash: r.hash, pin });
  else noCheck.push({ name: row, renderer, got: r.hash });
}
return { pass: fails.length === 0, fails, info, noCheck };
