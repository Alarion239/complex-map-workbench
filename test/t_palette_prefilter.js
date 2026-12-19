// The Arb palettes' prefiltered levels (Palette.bakeLevels, #3863): level l of each row is the circular triangle mean of half-width 2^l
// columns (weight (w - |d|) / w^2 at the offsets d = -w + 1 .. w - 1, w = 2^l, wrapping at the ends), against a direct JS reference at every column of every level of
// every row, for every palette; level 0 is the baked texels and the top level is the row's mean in every column. The bake's time and
// the texture's bytes are printed. Run: node test/t_palette_prefilter.js
const P = require('../src/palette.ts');
let fails = 0, n = 0;
function check(name, ok, info = '') { n++; if (!ok) { fails++; console.log('FAIL', name, info); } }
const { W, H, LEVELS } = P;
check('ten levels, 512 x 256 texels', LEVELS === 10 && W === 512 && H === 256, [W, H, LEVELS]);
check('the top level is the whole row (2^(LEVELS-1) = W)', 1 << (LEVELS - 1) === W);
let bakeMs = 0, bytes = 0;
for (const [id] of P.LIST) {
  if (id === 'wheel') continue;
  const base = P.bake(id), t0 = Date.now(), d = P.bakeLevels(id);
  bakeMs = Math.max(bakeMs, Date.now() - t0); bytes = d.length;
  check(`${id}: ${LEVELS} planes of W x H texels`, d.length === LEVELS * W * H * 4, d.length);
  check(`${id}: level 0 is the baked texels`, base.every((v, i) => d[i] === v));
  let bad = 0, first = null;
  for (let l = 0; l < LEVELS - 1; l++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let k = 0; k < 4; k++) {
    const w = 1 << l;
    let s = 0;
    for (let c = -w + 1; c < w; c++) s += (w - Math.abs(c)) * base[4 * (j * W + ((((i + c) % W) + W) % W)) + k];
    const want = Math.round(s / (w * w)), got = d[4 * ((l * H + j) * W + i) + k];
    if (got !== want) { bad++; if (!first) first = { l, j, i, k, want, got }; }
  }
  check(`${id}: every level below the top is the circular triangle mean of half-width 2^l columns (including the wrap at column 0)`, bad === 0, first);
  let topBad = 0;
  for (let j = 0; j < H; j++) {
    for (let k = 0; k < 4; k++) {
      let s = 0; for (let i = 0; i < W; i++) s += base[4 * (j * W + i) + k];
      const m = Math.round(s / W);
      for (let i = 0; i < W; i++) if (d[4 * (((LEVELS - 1) * H + j) * W + i) + k] !== m) topBad++;
    }
  }
  check(`${id}: the top level is the row's mean in every column`, topBad === 0, topBad);
}
console.log(`t_palette_prefilter: ${n - fails} passed, ${fails} failed (the slowest bake ${bakeMs} ms, ${bytes} bytes a palette)`);
process.exit(fails ? 1 : 0);
