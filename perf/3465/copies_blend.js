#!/usr/bin/env node
'use strict';
// #3465 / PR #3485 Mac row: the fading copies' cover on the GPU the page runs on. steps_land_glide_copies' scene (Im
// heights; srcView s 900) held at u = 0.25, where the copies' alpha is 1/2: the square root's glide from plane z and the
// cube root's, keyed (a carry from plane z holds the sheet key: uKeyOn 1, the depth fdep's arithmetic), and z³ − 3z then
// the square root's glide from plane 1, unkeyed (the depth gl_FragCoord.z: the control). Each with the copies' depth
// pass drawn by the depth-only program (landCarryZ, the default) and by the colour program (GLR._lw.copyDepthFull,
// both passes one program). Per case:
// - blend: where the copy shows (the frames with the copies opaque, glideFade 1, and without them, glideFade 0, over 48
//   levels apart in a channel), the pixels of the frame as drawn more than 2 and more than 24 levels from their mean;
//   interior: the same, more than 3 px from a fragment the box covers in part (clipShow's magenta), where a copy's depth
//   pass and colour pass disagreeing would show;
// - flat: the same frame with each copy drawn flat (GLR._lw.copyFlat: a copy's colour pass zeroes channels of its own),
//   against copyDepthFull's: the pixels apart, where a copy's colour pass found its depth pass's depth (EQUAL) in fewer
//   samples or more than the one program does;
// - ms: the held frame's median time over 6 redraws (the draw and a 1 px read back), the depth pass's cost;
// - a 120×90 crop where the frame by cover and without it (noClipCov) differ most, ×4: without | by cover | clipShow.
// Prints the renderer, the canvas's MSAA samples and context attributes; writes OUT/<case>.json and the crops' PNGs.
// Writes nothing else: the page is served from --dist, Chrome runs on a temporary profile the perf kit removes.
//   node perf/3465/copies_blend.js ROOT --dist D --dpr 1 --out DIR
const path = require('path');
const fs = require('fs');
const zlib = require('zlib');
const ROOT = path.resolve(process.argv[2]);
const argv = process.argv.slice(3);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require(path.join(ROOT, 'tools', 'glide_perf.js'));
const { BASE } = require(path.join(ROOT, 'test', 'regress', 'perf', 'scenes.js'));

const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOTSTEP = step('root', { n: 2, cut: 180 }), CUBIC = step('custom', { expr: 'z^3-3z', cut: 180 });
// [name, steps, the plane the glide leaves]
const CHAINS = [['sqrt', [ROOTSTEP], 0], ['cbrt', [step('root', { n: 3, cut: 180 })], 0], ['cubic_sqrt', [CUBIC, ROOTSTEP], 1]];
const SCALE = 900, U = 0.25, W = 1440, H = 900;

// a PNG of an RGB buffer w × h
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => {
  const t = Buffer.from(type, 'ascii'), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
};
const png = (w, h, rgb) => {
  const raw = Buffer.alloc((3 * w + 1) * h);
  for (let y = 0; y < h; y++) rgb.copy(raw, y * (3 * w + 1) + 1, 3 * w * y, 3 * w * (y + 1));
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

(async () => {
  const DPR = +opt('dpr', '1'), OUT = path.resolve(opt('out', '.'));
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: null });
  const inject = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
  const B = await launch({ inject, dpr: DPR, width: W, height: H });
  const lines = [];
  const say = (...a) => { const s = a.join(' '); lines.push(s); console.log(s); };
  try {
    const rend = await B.ev(`(() => { const g = document.createElement("canvas").getContext("webgl2");
      const e = g && g.getExtension("WEBGL_debug_renderer_info");
      return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()`);
    say('renderer:', rend);
    for (const [name, steps, a] of CHAINS) {
      const x = a + U;
      const ns = `row3465_${process.pid}_${name}`;
      const st = Object.assign({}, BASE, { shapes: [], steps, sheets: false, srcView: { cx: 0, cy: 0, s: SCALE } });
      const seed = await B.addInit(`if (new URLSearchParams(location.search).get('ns') === ${JSON.stringify(ns)}) { try { localStorage.setItem(${JSON.stringify('complex-map-workbench-v1:' + ns)}, ${JSON.stringify(JSON.stringify(st))}); } catch (e) {} }`);
      await B.nav(`${base}test.html?ns=${ns}&view=steps&lang=en`);
      await B.removeInit(seed);
      await B.until('typeof __cmwSteps === "function" && !!window.GLR && __perf.draws > 0', 60000);
      // (the pane's words left out of canvasL, as held_frames' wordsOff: the frames compare the surface)
      await B.ev(`(() => { const p = CanvasRenderingContext2D.prototype; for (const k of ['fillText', 'strokeText']) { const g = p[k]; p[k] = function (...a) { if (this.canvas.id !== 'canvasL') return g.apply(this, a); }; } return 1; })()`);
      const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
      const rest = async () => { await P.settle(B, 60000); await B.until(`!__cmwSteps().moving && GLR.pendingLinks === 0 && ${DRAWN}`, 120000, 100); };
      await B.ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: ${a}, now: true }); 1`);
      await rest();
      await B.ev(`(document.querySelector('#heightSeg button[data-v="im"]') || {}).click?.(), __cmwSteps({ go: ${a}, now: true }), 1`);
      await rest();
      const gl = await B.ev(`(() => { const g = GLR.gl, c = g.getContextAttributes(); return { samples: g.getParameter(g.SAMPLES), antialias: c.antialias, stencil: c.stencil, premultipliedAlpha: c.premultipliedAlpha }; })()`);
      say(`${name} dpr ${DPR}: canvas`, JSON.stringify(gl));
      // the frame held at x with the hooks lw (GLR._lw's) and glideFade fade, kept in the page as tag: once a WebGL draw
      // has followed the request, the page has drawn nothing for 300 ms and two reads of canvasL agree
      const held = async (tag, lw, fade) => {
        const d0 = await B.ev('__perf.draws');
        await B.ev(`GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true, copyDepthFull: false, noClipCov: false, clipShow: false, copyFlat: false }, ${JSON.stringify(lw)}), __cmwSteps({ glideFade: ${JSON.stringify(fade)} }), __cmwSteps({ glideSheets: 0, x: ${x} }), (window.__rowPx || (window.__rowPx = {}))._prev = null, 1`);
        await B.until(`__perf.draws > ${d0} && performance.now() - __perf.lastDrawT > 300 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && !__cmwSteps().hold && GLR.pendingLinks === 0 && ${DRAWN}`, 120000, 100);
        for (let n = 0; n < 150; n++) {
          const same = await B.ev(`(() => { const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, g = window.__rowPx;
            const p = g._prev; g._prev = d; if (!p || p.length !== d.length) return false; for (let i = 0; i < d.length; i++) if (p[i] !== d[i]) return false;
            g[${JSON.stringify(tag)}] = d; return true; })()`);
          if (same) return B.ev('(() => { const c = __cmwLandCarry(); return c && { keyed: c.keyed, copies: c.copies, copyAlpha: c.copyAlpha, copyDepth: c.copyDepth, clipCover: c.clipCover }; })()');
          await sleep(100);
        }
        return null;
      };
      // the held frame's draw time: 6 redraws, each the draw and a 1 px read back, their median in ms
      const timed = async (lw) => {
        await B.ev(`(async () => {
          window.__rowMs = null;
          GLR._lw = Object.assign(GLR._lw || {}, { noCarryRf: true, copyDepthFull: false, noClipCov: false, clipShow: false, copyFlat: false }, ${JSON.stringify(lw)});
          const g = GLR.gl, px = new Uint8Array(4), ms = [];
          for (let k = 0; k < 7; k++) {
            const d0 = __perf.draws, t0 = performance.now();
            __cmwSteps({ x: ${x} + (k % 2 ? 1e-9 : 0) });
            while (__perf.draws === d0) await new Promise((r) => requestAnimationFrame(r));
            g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
            if (k) ms.push(performance.now() - t0);
          }
          ms.sort((p, q) => p - q);
          window.__rowMs = +((ms[2] + ms[3]) / 2).toFixed(1);
        })(), 1`);
        return B.until('window.__rowMs', 120000, 100).catch(() => null);
      };
      for (const [mode, lw] of [['default', {}], ['copyDepthFull', { copyDepthFull: true }]]) {
        const tag = `${name}.dpr${DPR}.${mode}`;
        const carry = await held('f', lw, null);
        const ok = carry && await held('a', lw, 1) && await held('p', lw, 0) && await held('n', Object.assign({ noClipCov: true }, lw), null) && await held('e', Object.assign({ clipShow: true }, lw), null);
        if (!ok) { say(`${tag}: a frame did not hold still`); continue; }
        await B.ev('__cmwSteps({ glideFade: null }), 1');
        const r = await B.ev(`(() => { const G = window.__rowPx, f = G.f, a = G.a, p = G.p, e = G.e, c = document.getElementById('canvasL'), w = c.width, h = c.height;
          const mag = new Uint8Array(w * h); for (let i = 0, q = 0; q < w * h; q++, i += 4) mag[q] = e[i] > 200 && e[i + 1] < 60 && e[i + 2] > 200 ? 1 : 0;
          const nearMag = (q) => { const x = q % w, y = (q - x) / w; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && mag[Y * w + X]) return true; } return false; };
          const o = { n: 0, off2: 0, off24: 0, max: 0, inner: 0, innerOff2: 0, innerOff24: 0, innerMax: 0, at: [] };
          for (let i = 0, q = 0; q < w * h; q++, i += 4) {
            let d = 0, dev = 0; for (let k = 0; k < 3; k++) { d = Math.max(d, Math.abs(a[i + k] - p[i + k])); dev = Math.max(dev, Math.abs(f[i + k] - (a[i + k] + p[i + k]) / 2)); }
            if (d <= 48) continue;
            o.n++; if (dev > 2) o.off2++; if (dev > 24) o.off24++; o.max = Math.max(o.max, dev);
            if (!nearMag(q)) { o.inner++; if (dev > 2) { o.innerOff2++; if (o.at.length < 6) o.at.push([q % w, (q - q % w) / w, +dev.toFixed(1)]); } if (dev > 24) o.innerOff24++; o.innerMax = Math.max(o.innerMax, dev); }
          }
          return o; })()`);
        const ms = await timed(lw);
        // (the copies drawn flat, here and with copyDepthFull: kept as flat.<mode>; compared once both are)
        const flat = await held(`flat.${mode}`, Object.assign({ copyFlat: true }, lw), null);
        let fl = null;
        if (flat && mode === 'copyDepthFull') {
          fl = await B.ev(`(() => { const A = window.__rowPx['flat.default'], F = window.__rowPx['flat.copyDepthFull']; if (!A || !F) return null;
            let n = 0, n8 = 0, max = 0; const at = []; const w = document.getElementById('canvasL').width;
            for (let i = 0; i < A.length; i += 4) { const d = Math.max(Math.abs(A[i] - F[i]), Math.abs(A[i + 1] - F[i + 1]), Math.abs(A[i + 2] - F[i + 2])); if (d > 0) { n++; if (at.length < 6) at.push([(i / 4) % w, Math.floor(i / 4 / w), d]); } if (d > 8) n8++; max = Math.max(max, d); }
            return { n, n8, max, at }; })()`);
        }
        say(`${tag}: keyed ${carry.keyed}, copies ${carry.copies}, alpha ${carry.copyAlpha}, depth by ${carry.copyDepth}, by cover ${carry.clipCover};`,
          `blend: ${r.n} px where the copy shows, ${r.off2} over 2 levels from the mean, ${r.off24} over 24, max ${r.max.toFixed(1)};`,
          `interior: ${r.inner} px, ${r.innerOff2} over 2, ${r.innerOff24} over 24, max ${r.innerMax.toFixed(1)}${r.at.length ? ' at ' + JSON.stringify(r.at) : ''};`,
          `held frame ${ms} ms${fl ? `; flat against default: ${fl.n} px apart, ${fl.n8} over 8 levels, max ${fl.max}${fl.at.length ? ' at ' + JSON.stringify(fl.at) : ''}` : ''}`);
        fs.writeFileSync(path.join(OUT, tag + '.json'), JSON.stringify({ rend, gl, carry, blend: r, ms, flat: fl }, null, 1));
        if (mode !== 'default') continue;
        // the crop where the frame by cover and without it differ most: without | by cover | clipShow, ×4
        const crop = await B.ev(`(() => { const G = window.__rowPx, A = G.f, N = G.n, E = G.e, c = document.getElementById('canvasL'), w = c.width, h = c.height, cw = 120, ch = 90;
          let best = [-1, 0, 0]; for (let y0 = 0; y0 + ch <= h; y0 += 30) for (let x0 = 0; x0 + cw <= w; x0 += 30) { let n = 0; for (let y = y0; y < y0 + ch; y += 2) for (let x = x0; x < x0 + cw; x += 2) { const i = 4 * (y * w + x); if (Math.max(Math.abs(A[i] - N[i]), Math.abs(A[i + 1] - N[i + 1]), Math.abs(A[i + 2] - N[i + 2])) > 16) n++; } if (n > best[0]) best = [n, x0, y0]; }
          const [, x0, y0] = best, px = (P) => { const o = []; for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) { const i = 4 * (y * w + x); o.push(P[i], P[i + 1], P[i + 2]); } return o; };
          return { x0, y0, cw, ch, panes: [px(N), px(A), px(E)] }; })()`);
        const Z = 4, gap = 8, cw = crop.cw, ch = crop.ch, ow = 3 * cw * Z + 2 * gap, oh = ch * Z, img = Buffer.alloc(3 * ow * oh, 255);
        crop.panes.forEach((pane, k) => {
          for (let y = 0; y < oh; y++) for (let x = 0; x < cw * Z; x++) {
            const s = 3 * (((y / Z) | 0) * cw + ((x / Z) | 0)), d = 3 * (y * ow + k * (cw * Z + gap) + x);
            img[d] = pane[s]; img[d + 1] = pane[s + 1]; img[d + 2] = pane[s + 2];
          }
        });
        fs.writeFileSync(path.join(OUT, `${name}.dpr${DPR}.crop.png`), png(ow, oh, img));
        say(`${name} dpr ${DPR}: crop at (${crop.x0}, ${crop.y0}) device px, ${cw}×${ch}, ×${Z}: without cover | by cover | clipShow`);
      }
    }
  } finally {
    fs.writeFileSync(path.join(OUT, `dpr${DPR}.txt`), lines.join('\n') + '\n');
    await B.close(); close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
