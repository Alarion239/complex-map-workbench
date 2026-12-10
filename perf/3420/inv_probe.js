#!/usr/bin/env node
'use strict';
// #2987 probe: each drawInverse colour call (st.carry) of a steps-view glide 0 -> last -> 0, timed alone (1-px readPixels
// before and after), keyed by its B class, ties, saturate, half, plan ops; per moving frame. Also every other GLR call's total.
//   node inv_probe.js ROOT --dist D --dpr 1 --scene def [--setup EXPR] [--json OUT]
const path = require('path');
const fs = require('fs');
const ROOT = path.resolve(process.argv[2]);
const argv = process.argv.slice(3);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require(path.join(ROOT, 'tools', 'glide_perf.js'));
const WRAP = `(() => {
  window.__ip = { rows: {}, other: {}, frames: 0, on: true, seg: {}, perFrame: [], cur: 0 };
  const ctxs = window.__perf && __perf.gls ? __perf.gls : [];
  const px = new Uint8Array(4), depth = { d: 0 };
  const sync = () => { for (const g of ctxs) { if (g.isContextLost()) continue; const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb); } };
  const invB = (a) => (a >= 0.999 ? 3 : a >= 0.5 ? 5 : 8);
  for (const k of Object.keys(GLR)) {
    const f = GLR[k];
    if (typeof f !== 'function' || /^(ok|palette|hexRGB)$|Status$|State$|Frames$|Ord$/.test(k)) continue;
    GLR[k] = function (...a) {
      if (!__ip.on || depth.d || !__cmwSteps().moving) return f.apply(this, a);
      const st = a[0];
      let key;
      if (k === 'drawInverse' && st && st.carry && !st.edge) {
        const look = st.look || {}, aOwn = look.alphaOwn ?? look.alpha ?? 1;
        const B = st.tieW > 0 ? 8 : invB(aOwn);
        const ops = st.plan && st.plan.ops ? st.plan.ops.map((o) => o.kind).join('+') : '?';
        key = 'seg' + (Math.floor(__cmwSteps().x) + 1) + ' B' + B + (st.tieW > 0 ? ' tie' : '') + (st.saturate ? ' sat' : '') + (st.half ? ' half' : '') + ' a=' + (+aOwn).toFixed(2) + ' ops=' + ops + (st.scissor ? ' sc=' + st.scissor[2] + 'x' + st.scissor[3] : '');
      } else key = null;
      sync(); const t0 = performance.now(); depth.d++;
      let r;
      try { r = f.apply(this, a); return r; } finally {
        depth.d--; sync(); const d = performance.now() - t0;
        if (key) { const e = __ip.rows[key] || (__ip.rows[key] = { n: 0, ms: 0, res: {} }); e.n++; e.ms += d; e.res[r] = (e.res[r] || 0) + 1; __ip.cur += d;
          if (window.__ipSnap && e.n % 4 === 1) { for (const g of ctxs) { if (g.isContextLost()) continue; const vpv = g.getParameter(g.VIEWPORT), fb = g.getParameter(g.DRAW_FRAMEBUFFER_BINDING), rb = g.getParameter(g.READ_FRAMEBUFFER_BINDING);
            g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); const buf = new Uint8Array(vpv[2] * vpv[3] * 4); g.readPixels(vpv[0], vpv[1], vpv[2], vpv[3], g.RGBA, g.UNSIGNED_BYTE, buf); g.bindFramebuffer(g.READ_FRAMEBUFFER, rb);
            let any = 0; for (let i = 0; i < buf.length; i += 4) any += buf[i] + buf[i + 1] + buf[i + 2]; if (!any) continue;
            let bin = ''; for (let i = 0; i < buf.length; i += 8192) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
            (window.__ipSnaps = window.__ipSnaps || []).push({ x: +__cmwSteps().x.toFixed(4), seg: key.split(' ')[0], w: vpv[2], h: vpv[3], b64: btoa(bin) }); } }
          if (window.__ipHist && e.n % 4 === 1) { for (const g of ctxs) { if (g.isContextLost()) continue; const vpv = g.getParameter(g.VIEWPORT), fb = g.getParameter(g.DRAW_FRAMEBUFFER_BINDING), rb = g.getParameter(g.READ_FRAMEBUFFER_BINDING);
            g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); const buf = new Uint8Array(vpv[2] * vpv[3] * 4); g.readPixels(vpv[0], vpv[1], vpv[2], vpv[3], g.RGBA, g.UNSIGNED_BYTE, buf); g.bindFramebuffer(g.READ_FRAMEBUFFER, rb);
            let any = 0; for (let i = 0; i < buf.length; i += 4) any += buf[i]; if (!any) continue;
            const h = e.hist || (e.hist = { leaf: {}, cov: {}, it: {}, px: 0, vp: vpv[2] + 'x' + vpv[3] }); for (let i = 0; i < buf.length; i += 4) { h.leaf[buf[i]] = (h.leaf[buf[i]] || 0) + 1; h.cov[buf[i + 1]] = (h.cov[buf[i + 1]] || 0) + 1; h.it[buf[i + 2]] = (h.it[buf[i + 2]] || 0) + 1; h.px++; } } } }
        else { const nm = k === 'drawInverse' && st ? k + (st.edge ? '.edge' : st.carry ? '.colour' : '.fill') : k; const e = __ip.other[nm] || (__ip.other[nm] = { n: 0, ms: 0 }); e.n++; e.ms += d; }
      }
    };
  }
  const raf = window.__rafOrig || requestAnimationFrame;
  const tick = () => { if (!__ip.on) return; if (__cmwSteps().moving) { __ip.frames++; const sg = 'seg' + (Math.floor(__cmwSteps().x) + 1); __ip.seg[sg] = (__ip.seg[sg] || 0) + 1; __ip.perFrame.push(+__ip.cur.toFixed(2)); __ip.cur = 0; } raf(tick); };
  raf(tick);
  return 1;
})()`;
(async () => {
  const DPR = +opt('dpr', '1'), key = opt('scene', 'def'), SETUP = opt('setup', ''), OUT = opt('json', null);
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: null });
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR });
  const RW = opt('rewrite', null);
  const rules = RW ? fs.readFileSync(RW, 'utf8') : '[]';
  await B.addInit(`(() => { window.__ixSrc = []; window.__ixRules = ${rules}; const G = WebGL2RenderingContext.prototype, o = G.shaderSource;
    G.shaderSource = function (sh, src) { window.__ixAll = (window.__ixAll || 0) + 1; if (/invLeaf/.test(src)) { let s2 = src; window.__ixRules.forEach(([a, b, f]) => { const re = new RegExp(a, f || 'g'); if (!re.test(s2)) window.__ixMiss = (window.__ixMiss || []).concat(a); s2 = s2.replace(new RegExp(a, f || 'g'), b); }); window.__ixSrc.push(s2); src = s2; } return o.call(this, sh, src); }; })()`);
  try {
    const rend = await B.ev('(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; })()');
    console.log('renderer:', rend);
    await P.openRun(B, base, key);
    await B.ev(`(__perf.sync = false, __cmwSteps({ surf: 'plane', scope: '${P.RUNS[key][2]}', go: 0, now: true }), 1)`);
    await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
    if (SETUP) await B.ev(SETUP);
    if (opt('hist', null)) await B.ev('window.__ipHist = true');
    if (opt('snap', null)) await B.ev('window.__ipSnap = true');
    await P.settle(B);
    const glide = async (to) => { await B.ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`); await B.until('!__cmwSteps().moving', 300000, 50); await P.settle(B); };
    await glide('last'); await glide(0);
    await B.ev(WRAP);
    await glide('last'); await glide(0);
    const r = await B.ev('(__ip.on = false, __ip)');
    const pane = await B.ev('(() => { const c = document.querySelector("#paneL canvas, canvas"); return c ? c.width + "x" + c.height : "?"; })()');
    console.log(`${key} dpr ${DPR} setup=${SETUP || '-'}: ${r.frames} moving frames ${JSON.stringify(r.seg)} pane ${pane}`);
    const rows = Object.entries(r.rows).sort((a, b) => b[1].ms - a[1].ms);
    let tot = 0;
    for (const [k, e] of rows) { const sg = k.split(' ')[0]; const fr = Math.max(1, r.seg[sg] || 1); tot += e.ms; console.log(`  ${(e.n / fr).toFixed(2).padStart(5)}x/f ${(e.ms / fr).toFixed(1).padStart(6)} ms/f ${(e.ms / e.n).toFixed(1).padStart(6)} ms/call  ${k}  ${JSON.stringify(e.res)}`); }
    for (const [k, e] of rows) if (e.hist) { const h = e.hist, st = (m) => { let s = 0; for (const [v, c] of Object.entries(m)) s += +v * c; const top = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([v, c]) => v + ':' + (100 * c / h.px).toFixed(0) + '%').join(' '); return (s / h.px).toFixed(2) + ' [' + top + ']'; };
      console.log(`  HIST ${k.split(' ')[0]} vp ${h.vp} px ${h.px}: leaves/px ${st(h.leaf)} | covering ${st(h.cov)} | walk trips ${st(h.it)}`); }
    console.log(`  colour total ${(tot / Math.max(1, r.frames)).toFixed(1)} ms/frame`);
    const oth = Object.entries(r.other).sort((a, b) => b[1].ms - a[1].ms).slice(0, 6);
    console.log('  others:', oth.map(([k, e]) => `${k} ${(e.ms / Math.max(1, r.frames)).toFixed(1)}ms ${(e.n / Math.max(1, r.frames)).toFixed(2)}x`).join(' | '));
    const miss = await B.ev('window.__ixMiss || []'); if (miss.length) console.log('  REWRITE MISSED:', JSON.stringify([...new Set(miss)]));
    const errs = B.logs().filter((x) => /error|EXC/i.test(x.t) || /ERROR|compile|link/i.test(String(x.m))).slice(0, 4); if (errs.length) console.log('  console:', errs.map((x) => String(x.m).slice(0, 200)).join(' || '));
    if (opt('dump', null)) { const srcs = await B.ev('window.__ixSrc'); fs.writeFileSync(opt('dump'), srcs.map((x, i) => '//////// PROGRAM ' + i + '\n' + x).join('\n')); console.log('  dumped', srcs.length, 'of', await B.ev('window.__ixAll || 0'), 'inverse fragment sources'); }
    // (--snap DIR: one file a kept frame, DIR/NNNN.json, so no one string holds them all: a frame at DPR 2 is about 11 MB of base64)
    if (opt('snap', null)) { const dir = opt('snap'); fs.mkdirSync(dir, { recursive: true }); const n = await B.ev('(window.__ipSnaps || []).length'); let bytes = 0; for (let i = 0; i < n; i++) { const s = JSON.stringify(await B.ev(`__ipSnaps[${i}]`)); bytes += s.length; fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.json'), s); } console.log('  snaps', n, 'in', dir, (bytes / 1e6).toFixed(1), 'MB'); }
    if (OUT) fs.writeFileSync(OUT, JSON.stringify({ key, DPR, SETUP, rend, pane, ...r }, null, 1));
  } finally { await B.close(); close(); }
})().catch((e) => { console.error(e); process.exit(1); });
