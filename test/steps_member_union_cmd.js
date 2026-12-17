// A region of a later plane in a glide toward it, Inside regions, is the union of its members (the inverse pass's
// candidates, one for each preimage of its points under the glide's map): its outline is that union's boundary. On
// cbsinin (∛z, then sin; a disc of plane 2), held near the glide's end (x 1.9, 1.97, 1.995), the disc's members
// overlap round an ellipse, and none of their rims inside the union is stroked: the pane's ink in the union's
// interior (its pixels with no background within the band's reach) is at most INK_MAX device px per dpr², while the
// union's own boundary is stroked (ink within that reach). Controls: where the members do not overlap, at x 1.05 and
// 1.5 on cbsinin and on cbexpin (∛z, then exp), the interior holds no ink either way. Two members overlapping a
// little, on sqexpin (√z, then exp; the disc of cbexpin) at x 1.9, where neighbouring copies round the circle just
// overlap: the arc of each that lies inside its neighbour takes no ink, and the corners where their rims cross do.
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
const held = async (name, xs) => {
  const page = Object.assign({ srcView: { cx: 0, cy: 0, s: 240 } }, SCENES[name]);
  await loadView('steps', `mu-${name}-${Date.now()}`, page);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1`);
  await settled({ max: 90000, until: DRAWN });
  const dpr = await ev('devicePixelRatio'), out = {};
  for (const x of xs) {
    await ev(`__cmwSteps({ x: ${x} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
    const box = await ev(PANE);
    out[x] = Object.assign(inkOf(await img(box), dpr), { dpr });
  }
  return out;
};
await view(1200, 800, false, false);
const sin = await held('cbsin', [1.05, 1.5, 1.9, 1.97, 1.995]);
const exp = await held('cbexp', [1.5, 1.9]);
const sq = await held('sqexp', [1.9]);
info.cbsin = sin;
info.cbexp = exp;
info.sqexp = sq;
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
for (const [name, rows] of [['cbsinin', { 1.05: sin[1.05], 1.5: sin[1.5] }], ['cbexpin', exp]]) {
  for (const [x, r] of Object.entries(rows)) {
    ok(`control: ${name} held at x ${x}, members apart: no ink in the interior, the boundary stroked`,
      r.inside === 0 && r.ring > 0, r);
  }
}
return { pass: fails.length === 0, fails, info };
