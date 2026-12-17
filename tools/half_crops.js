#!/usr/bin/env node
'use strict';
// One glide frame drawn at full resolution and the same frame drawn by the half-resolution governor (#2410, #3336): the
// steps view's colour layer at half the pane's device pixels, scaled up (src/app/19-steps-half.js), against the frame
// at full resolution, so the two can be looked at side by side and their difference counted.
//
//   node tools/half_crops.js [--dist DIR | --url URL] [--scene pull] [--dpr 2] [--at 0.5] [--crop 360x240] [--out DIR]
//
// --dist / --url  the page, as tools/glide_perf.js serves it (default the checkout's dist/: python3 build.py first)
// --scene         a scene of tools/glide_perf.js's RUNS on the flat plane (default pull: the perf suite's stages3)
// --dpr           the device pixel ratio (default 2: the Retina screen the question is about)
// --at            the frame kept: the first one drawn at or past this share of the glide from plane 0 to the last plane
//                 (default 0.5)
// --crop          the crops' size in CSS px (default 360x240)
// --out           where the PNGs and report.json go (default .ci/half_crops/<scene>-dpr<dpr>/)
//
// The glide runs four times on the steps view's fixed glide clock (__cmwSteps({ clock }): 1/60 s of glide a frame, so
// the runs draw the same places): once to warm up, kept nowhere (a first glide can draw before the scene's lines and
// paths are ready, so its frame lacks them); then with the governor forced to full resolution
// (__cmwSteps({ half: false })), forced to half (half: true), and at full resolution again, the control (under the
// fixed clock the governor is off unless forced). Each kept run keeps the full-size left pane (canvasL) at the first
// frame at or past --at, with its place and whether the governor drew it at half resolution
// (__cmwSteps().half.frames.half grew on it). Written:
//   full.png, half.png    the two frames, whole
//   diff.png              each pixel's largest channel difference, x4, as grey (white: 64 apart or more)
//   crop-centre-{full,half}.png   the pane's centre, --crop CSS px
//   crop-most-{full,half}.png     the --crop window where the two differ the most (the sum of the channel differences)
//   report.json           the places, the half flags, and the counts (test/lib/pixel_diff.js's pixelDiff): pixels
//                         compared, changed (any channel apart), over 8 and over 32 (largest channel difference), the
//                         largest channel difference, the mean of the largest channel difference, and the crops'
//                         windows in device px; control: the same counts for the full-resolution frame against the
//                         control's (all 0 when the two runs drew the same frame)
// The browser is the perf suite's (test/regress/perf/cdp.js: Chrome, with CMW_ANGLE and CMW_CHROME_ARGS as there),
// 1440 x 900; on Linux without them it draws with SwiftShader, so a Linux run sets the full llvmpipe env.
// report.renderer names what drew. No timing is read.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');
const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
// (the frame suites' pixel compare, test/lib/pixel_diff.js: its SCRIPT defines window.__pxDiff in the page)
const PD = eval(fs.readFileSync(path.join(ROOT, 'test', 'lib', 'pixel_diff.js'), 'utf8'));

// the page side: window.__hc keeps the full-size canvasL at the first frame of the glide at or past AT, read on the
// page's own animation frames after the app's draw
const CAP = (at) => `(() => {
  const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const H = window.__hc = { on: true, kept: null, last: __cmwSteps().planes.length - 1, rec0: __cmwSteps().glide };
  const tick = () => {
    if (!H.on) return;
    const s = __cmwSteps(), g = s.glide, place = g && g.b != null && g.u != null && !g.all ? g.b - 1 + g.u : s.x;
    // (a frame of this glide: its record is a new one, not the last glide's still held by the page)
    if (!H.kept && s.moving && g && g !== H.rec0 && place / H.last >= ${at}) {
      const c = document.getElementById('canvasL');
      H.kept = { url: c.toDataURL('image/png'), w: c.width, h: c.height, place, half: s.half && s.half.frames ? s.half.frames.half : null, frames: s.half && s.half.frames ? Object.assign({}, s.half.frames) : null, ahead: s.play || null, dpr: window.devicePixelRatio };
      H.halfBefore = H.halfPrev;
    }
    H.halfPrev = s.half && s.half.frames ? s.half.frames.half : null;
    raf(tick);
  };
  H.halfPrev = __cmwSteps().half && __cmwSteps().half.frames ? __cmwSteps().half.frames.half : null;
  raf(tick);
  return 1;
})()`;

// the page side: the two kept frames compared; diff and crops as data URLs
// (a, b: the kept frames' names, __hc<a> and __hc<b>)
const COMPARE = (cw, ch, a = 'Full', b = 'Half') => `(async () => {
  const cw = ${cw}, ch = ${ch};
  const load = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
  const [A, B] = await Promise.all([load(window.__hc${a}.url), load(window.__hc${b}.url)]);
  const W = A.width, H = A.height, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ca = cv(W, H), cb = cv(W, H); ca.getContext('2d').drawImage(A, 0, 0); cb.getContext('2d').drawImage(B, 0, 0);
  const a = ca.getContext('2d').getImageData(0, 0, W, H).data, b = cb.getContext('2d').getImageData(0, 0, W, H).data;
  // (the counts: __pxDiff's apart, over at tol 8 and at 32, max and mean)
  const d8 = __pxDiff(a, b, { W, H, tol: 8 }), d32 = __pxDiff(a, b, { W, H, tol: 32 });
  const changed = d8.apart, over8 = d8.over, over32 = d32.over, max = d8.max, sum = d8.mean * W * H;
  // (the difference image: each pixel's largest channel difference x 4; m, the summed channel differences, for the
  // crop)
  const dc = cv(W, H), dg = dc.getContext('2d'), di = dg.createImageData(W, H), m = new Float64Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 4) {
    const r = Math.abs(a[i] - b[i]), g1 = Math.abs(a[i + 1] - b[i + 1]), b1 = Math.abs(a[i + 2] - b[i + 2]);
    m[p] = r + g1 + b1;
    const g = Math.min(255, 4 * Math.max(r, g1, b1)); di.data[i] = di.data[i + 1] = di.data[i + 2] = g; di.data[i + 3] = 255;
  }
  dg.putImageData(di, 0, 0);
  // (the window of cw x ch device px where the two differ the most: a summed-area table of m, stepped every 8 px)
  const S = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += m[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + r; } }
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y + ch <= H; y += 8) for (let x = 0; x + cw <= W; x += 8) {
    const v = S[(y + ch) * (W + 1) + x + cw] - S[y * (W + 1) + x + cw] - S[(y + ch) * (W + 1) + x] + S[y * (W + 1) + x];
    if (v > best) { best = v; bx = x; by = y; }
  }
  const crop = (src, x, y) => { const c = cv(cw, ch); c.getContext('2d').drawImage(src, x, y, cw, ch, 0, 0, cw, ch); return c.toDataURL('image/png'); };
  const cx = Math.max(0, Math.round((W - cw) / 2)), cy = Math.max(0, Math.round((H - ch) / 2));
  return { W, H, n: W * H, changed, over8, over32, max, mean: +(sum / (W * H)).toFixed(3), diff: dc.toDataURL('image/png'),
    centre: { box: [cx, cy, cw, ch], full: crop(ca, cx, cy), half: crop(cb, cx, cy) },
    most: { box: [bx, by, cw, ch], full: crop(ca, bx, by), half: crop(cb, bx, by) } };
})()`;

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scene = opt('scene', 'pull'), dpr = +opt('dpr', '2'), at = +opt('at', '0.5');
  const [cwCss, chCss] = opt('crop', '360x240').split('x').map(Number);
  const out = path.resolve(opt('out', path.join(ROOT, '.ci', 'half_crops', `${scene}-dpr${dpr}`)));
  if (!P.RUNS[scene] || P.RUNS[scene][1] !== 'plane') throw new Error(`--scene: one of ${Object.keys(P.RUNS).filter((k) => P.RUNS[k][1] === 'plane').join(', ')}`);
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: opt('url', null) });
  const B = await launch({ inject: INJECT, dpr });
  const report = { scene, dpr, at, base, chrome: B.version.product };
  try {
    report.renderer = await B.ev('(() => { try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); } catch (e) { return null; } })()');
    const [, surf, scope] = P.RUNS[scene];
    await P.openRun(B, base, scene);
    // (the chain's render-ahead cost pinned under AHEAD_MS: its glides play live, frame by frame, where the governor
    // decides; a frame drawn ahead is always at full resolution)
    await B.ev(`(window.__perf && (__perf.sync = false), __cmwSteps({ surf: '${surf}', scope: '${scope}', ahead: { cost: 1 }, go: 0, now: true }), 1)`);
    await B.until('(() => { const s = __cmwSteps(); return !s.moving && (!s.ready || s.ready.ready); })()', 180000, 250).catch(() => {});
    await P.settle(B, 20000);
    for (const [name, half] of [['Warm', false], ['Full', false], ['Half', true], ['Again', false]]) {
      await B.ev(`(__cmwSteps({ half: ${half}, go: 0, now: true }), 1)`);
      await P.settle(B, 20000);
      await B.ev(CAP(at));
      await B.ev('(__cmwSteps({ clock: 1000 / 60, go: __cmwSteps().planes.length - 1 }), 1)');
      await B.until('!__cmwSteps().moving', 300000, 100);
      await B.ev('(__hc.on = false, __cmwSteps({ clock: 0 }), 1)');
      const k = await B.ev('(() => { const k = __hc.kept; if (!k) return null; return { w: k.w, h: k.h, place: k.place, dpr: k.dpr, half: k.half, halfBefore: __hc.halfBefore, frames: k.frames, end: __cmwSteps().half.frames }; })()');
      if (!k) throw new Error(`${name}: no frame was drawn at or past ${at} of the glide`);
      await B.ev(`(window.__hc${name} = __hc.kept, 1)`);
      if (name === 'Warm') continue;
      report[name.toLowerCase()] = Object.assign(k, { drawnHalf: k.half != null && k.halfBefore != null ? k.half > k.halfBefore : null });
    }
    await B.ev('(__cmwSteps({ half: null }), 1)');
    await B.ev(`${PD.SCRIPT}; 1`);
    const compare = async (v, a, b) => {
      await B.ev(`(${COMPARE(Math.round(cwCss * dpr), Math.round(chCss * dpr), a, b)}).then((r) => { window.${v} = r; }, (e) => { window.${v} = { err: String(e && e.stack || e) }; }), 1`);
      await B.until(`!!window.${v}`, 120000, 100);
      const err = await B.ev(`${v}.err || null`);
      if (err) throw new Error(`the comparison of ${a} and ${b}: ${err}`);
      return B.ev(`(({ W, H, n, changed, over8, over32, max, mean, centre, most }) => ({ W, H, n, changed, over8, over32, max, mean, centre: centre.box, most: most.box }))(${v})`);
    };
    const c = await compare('__hcC', 'Full', 'Again');
    report.control = { changed: c.changed, over8: c.over8, over32: c.over32, maxChannel: c.max, meanMaxChannel: c.mean };
    const r = await compare('__hcR', 'Full', 'Half');
    fs.mkdirSync(out, { recursive: true });
    // (a data URL of the page's, read in slices: a whole frame's at dpr 2 is more than one evaluation returns)
    const png = async (file, expr) => {
      const n = await B.ev(`${expr}.length`), SLICE = 1 << 20;
      let url = '';
      for (let i = 0; i < n; i += SLICE) url += await B.ev(`${expr}.slice(${i}, ${i + SLICE})`);
      fs.writeFileSync(path.join(out, file), Buffer.from(url.split(',')[1], 'base64'));
    };
    await png('full.png', '__hcFull.url'); await png('half.png', '__hcHalf.url'); await png('diff.png', '__hcR.diff');
    for (const k of ['centre', 'most']) { await png(`crop-${k}-full.png`, `__hcR.${k}.full`); await png(`crop-${k}-half.png`, `__hcR.${k}.half`); }
    Object.assign(report, { size: [r.W, r.H], pixels: r.n, changed: r.changed, over8: r.over8, over32: r.over32, maxChannel: r.max, meanMaxChannel: r.mean,
      crops: { centre: r.centre, most: r.most } });
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    console.log(`written to ${out}`);
  } finally {
    await B.close();
    close();
  }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
