#!/usr/bin/env node
'use strict';
// The GPU's time of each part of a steps-view glide frame (#2737): every entry point of the GPU layer (GLR.*) is wrapped in a
// 1-px readPixels before and after it, which waits for the GPU, so each call's time is its own GPU work (and its CPU). The
// frames are slowed by the waits; the shares between the parts are what it reads.
//
//   node tools/glide_attrib.js [--dist DIR | --url URL] [--scenes a,b,...] [--dpr N] [--surf plane|land] [--setup EXPR]
//                             [--draws] [--vs-only] [--out FILE]
//
// --dist, --url, --scenes, --dpr, --setup: as tools/glide_perf.js (its scenes). --surf: the
// steps view's surface (default plane). Per scene, after a warm glide there and back, one glide 0 -> last -> 0 is read: for each
// GLR call, its ms and its calls per frame on the move, largest first; drawInverse is split by pass: .colour (the carried
// colour), .edge (a region's band or boundary: outlines, regions of later planes pulled back), .fill (a region's fill).
// --draws: also each WebGL draw inside a call, waited for alone (a readPixels before and after it), under its call's name
// and the GPU layer's functions that made it (the call stack's first four, e.g. drawLandscape > marked<stencilPatches<
// patched<relief: the carried box's surface); a transform-feedback draw (rasterizer discard) is marked TF with its vertex
// shader's size in thousands of characters (one program's passes apart from another's), a draw into a framebuffer object
// fbo; per draw: its ms and calls per frame and the vertices it runs (count x instances) per frame; and per frame the
// draws and vertices, median. --vs-only (with --draws): each draw into colour, depth or stencil runs once more first,
// scissored to one pixel with every write off, and that run's time is the draw's vertex work (its vertex shading and
// primitive set-up, no fragments), the share of a draw that fewer vertices would save; a transform-feedback draw has no
// fragments, so all its time counts; a draw while a query or transform feedback is active is not run again (it would
// count or capture twice), and its row says how many calls were not. A draw of 6 vertices or fewer in all (a
// full-pane pass: its vertex work is nothing, and its duplicate's other write mask is another pipeline, whose build the
// one run would read) is not run again either: its row's vertex-only time is none ('-'; pane counts those calls). The
// JSON keeps per scene the half-resolution
// governor's state after the read glide (half, __cmwSteps().half without its log).
// Note: gl.finish() does not wait for the GPU in Chrome (it is a flush), so the waits are readPixels.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const P = require('./glide_perf.js');
const { PASS } = require('./glide_kit.js');

// the page's wait for the GPU, shared by WRAP and DRAWS: syncOf(g, px) reads one pixel of g's default framebuffer, which waits
// for the GPU's work so far (the read framebuffer and the pixel-pack buffer unbound for it, then bound again)
const SYNC = `const syncOf = (g, px) => {
    if (g.isContextLost()) return;
    const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING), pb = g.getParameter(g.PIXEL_PACK_BUFFER_BINDING);
    if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
    if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
    try { g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) {}
    if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb);
    if (pb) g.bindBuffer(g.PIXEL_PACK_BUFFER, pb);
  };`;

// the wrapper, installed in the page before the warm glide (its counts cleared after it, RESET): the GL contexts are
// inject.js's (__perf.gls)
const WRAP = `(() => {
  window.__at = { ms: {}, n: {}, frames: 0, on: true };
  ${PASS}
  const ctxs = window.__perf && __perf.gls ? __perf.gls : [];
  const px = new Uint8Array(4), depth = { d: 0 };
  ${SYNC}
  const sync = () => { for (const g of ctxs) syncOf(g, px); };
  for (const k of Object.keys(GLR)) {
    const f = GLR[k];
    if (typeof f !== 'function' || passSkip.test(k)) continue;
    GLR[k] = function (...a) {
      if (!__at.on || depth.d) return f.apply(this, a);
      const name = passName(k, a);
      sync(); const t0 = performance.now(); depth.d++; __at.pass = name;
      try { return f.apply(this, a); } finally { depth.d--; __at.pass = null; sync(); const d = performance.now() - t0; __at.ms[name] = (__at.ms[name] || 0) + d; __at.n[name] = (__at.n[name] || 0) + 1; }
    };
  }
  const raf = window.__rafOrig || requestAnimationFrame;
  const tick = () => { if (!__at.on) return; if (__cmwSteps().moving) __at.frames++; raf(tick); };
  raf(tick);
  return ctxs.length;
})()`;

// --draws: every draw call of the page's contexts inside a GLR call on a moving frame (WRAP's __at.pass), waited for alone.
// With vsOnly, a draw into colour, depth or stencil runs once more first, scissored to one pixel with every write off: that
// run's time is its vertex work. A transform-feedback draw (rasterizer discard) has no fragments: all its time is vertex
// work. A draw is not run again while a query is active (an occlusion query would count its samples twice, a timer its
// time) or while transform feedback is (it would capture twice): its vertex work is not read (row.skip counts those calls)
const DRAWS = (vsOnly) => `(() => {
  const D = window.__atd = { rows: {}, frames: [], vs: ${vsOnly ? 'true' : 'false'} };
  const ctxs = window.__perf && __perf.gls ? __perf.gls : [];
  const px = new Uint8Array(4);
  ${SYNC}
  let fDraws = 0, fVerts = 0;
  const DRAW = /^(drawArrays|drawElements|drawArraysInstanced|drawElementsInstanced|drawRangeElements)$/;
  // (the GPU layer's functions that led to the draw: the stack's first four names past this wrapper, none repeated)
  const site = () => {
    const names = [];
    for (const l of (new Error().stack || '').split('\\n').slice(3, 16)) {
      const m = /at (?:[\\w$]+\\.)*([\\w$]+) \\(/.exec(l);
      if (!m || DRAW.test(m[1]) || names.includes(m[1])) continue;
      names.push(m[1]);
      if (names.length === 4) break;
    }
    return names.join('<');
  };
  for (const g of ctxs) {
    const sync = () => syncOf(g, px);
    const tq = g.getExtension('EXT_disjoint_timer_query_webgl2');
    // (a query active on g, or transform feedback: the draw is not to run twice)
    const busy = () => !!(g.getQuery(g.ANY_SAMPLES_PASSED, g.CURRENT_QUERY) || g.getQuery(g.ANY_SAMPLES_PASSED_CONSERVATIVE, g.CURRENT_QUERY)
      || (tq && g.getQuery(tq.TIME_ELAPSED_EXT, g.CURRENT_QUERY)) || g.getParameter(g.TRANSFORM_FEEDBACK_ACTIVE));
    let cur = null;
    const vsLen = new Map();
    const use = g.useProgram.bind(g);
    g.useProgram = (p) => { cur = p; return use(p); };
    const vsK = () => {
      if (!cur) return 0;
      if (!vsLen.has(cur)) vsLen.set(cur, ((g.getAttachedShaders(cur) || []).map((x) => g.getShaderSource(x) || '').find((t) => /gl_Position/.test(t)) || '').length);
      return Math.round(vsLen.get(cur) / 1000);
    };
    for (const fn of Object.getOwnPropertyNames(Object.getPrototypeOf(g)).filter((k) => DRAW.test(k))) {
      const o = g[fn].bind(g);
      g[fn] = (...a) => {
        if (!__at.on || !__at.pass || !__cmwSteps().moving) return o(...a);
        const where = site(), tf = g.isEnabled(g.RASTERIZER_DISCARD);
        let vs = 0;
        const inst = fn === 'drawArraysInstanced' ? a[3] : fn === 'drawElementsInstanced' ? a[4] : 1;
        const per = fn === 'drawArrays' || fn === 'drawArraysInstanced' ? a[2] : fn === 'drawRangeElements' ? a[3] : a[1];
        const pane = per * inst <= 6, again = D.vs && !tf && !pane && !busy();
        if (again) {
          const sc = g.isEnabled(g.SCISSOR_TEST), box = g.getParameter(g.SCISSOR_BOX), cm = g.getParameter(g.COLOR_WRITEMASK), dm = g.getParameter(g.DEPTH_WRITEMASK);
          const sf = g.getParameter(g.STENCIL_WRITEMASK), sb = g.getParameter(g.STENCIL_BACK_WRITEMASK);
          g.enable(g.SCISSOR_TEST); g.scissor(0, 0, 1, 1); g.colorMask(false, false, false, false); g.depthMask(false); g.stencilMask(0);
          sync(); const v0 = performance.now(); o(...a); sync(); vs = performance.now() - v0;
          if (!sc) g.disable(g.SCISSOR_TEST);
          g.scissor(box[0], box[1], box[2], box[3]); g.colorMask(cm[0], cm[1], cm[2], cm[3]); g.depthMask(dm);
          g.stencilMaskSeparate(g.FRONT, sf); g.stencilMaskSeparate(g.BACK, sb);
        }
        sync(); const t0 = performance.now(); const r = o(...a); sync(); const ms = performance.now() - t0;
        if (D.vs && tf) vs = ms;
        const verts = per * inst;
        const k = __at.pass + ' > ' + (tf ? 'TF[vs ' + vsK() + 'k] ' : g.getParameter(g.DRAW_FRAMEBUFFER_BINDING) ? 'fbo ' : '') + where;
        const e = D.rows[k] || (D.rows[k] = { n: 0, ms: 0, vs: 0, verts: 0, skip: 0, pane: 0 });
        e.n++; e.ms += ms; e.vs += vs; e.verts += verts; fDraws++; fVerts += verts;
        if (D.vs && !tf && pane) e.pane++;
        else if (D.vs && !tf && !again) e.skip++;
        return r;
      };
    }
  }
  const raf = window.__rafOrig || requestAnimationFrame;
  const tick = () => { if (!__at.on) return; if (__cmwSteps().moving && fDraws) D.frames.push([fDraws, fVerts]); fDraws = 0; fVerts = 0; raf(tick); };
  raf(tick);
  return 1;
})()`;

async function main() {
  const argv = process.argv.slice(2);
  const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  const scenes = opt('scenes', 'poly,def,pull').split(',');
  for (const s of scenes) if (!P.RUNS[s]) throw new Error(`no scene ${s}`);
  const DPR = +opt('dpr', '1'), SURF = opt('surf', 'plane'), SETUP = opt('setup', ''), OUT = opt('out', null);
  const DRAWN = argv.includes('--draws'), VS_ONLY = argv.includes('--vs-only');
  if (VS_ONLY && !DRAWN) throw new Error('--vs-only reads each draw: it needs --draws');
  const { base, close } = await P.pageBase({ dist: opt('dist', null), url: opt('url', null) });
  // (inject.js keeps the page's GL contexts, __perf.gls; its sync is turned off, so only the wrapper waits)
  const B = await launch({ inject: fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8'), dpr: DPR , kit: true });
  const out = { meta: { dpr: DPR, surf: SURF, setup: SETUP, draws: DRAWN, vsOnly: VS_ONLY, chrome: B.version.product } };
  try {
    for (const key of scenes) {
      await P.openRun(B, base, key);
      await B.ev(`(__perf.sync = false, __cmwSteps({ surf: '${SURF}', scope: '${P.RUNS[key][2]}', go: 0, now: true }), 1)`);
      await B.until('(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()', 90000, 250).catch(() => {});
      if (SETUP) await B.ev(SETUP);
      await P.settle(B);
      const glide = async (to) => { await B.ev(`__cmwSteps({ go: ${to === 'last' ? '__cmwSteps().planes.length - 1' : to} }), 1`); await B.until('!__cmwSteps().moving', 120000, 50); await P.settle(B, 10000); };
      // (the wrappers through the warm glide too, so its duplicate draws' pipelines are built before the read glide)
      await B.ev(WRAP);
      if (DRAWN) await B.ev(DRAWS(VS_ONLY));
      await glide('last'); await glide(0);
      await B.ev('(__at.ms = {}, __at.n = {}, __at.frames = 0, window.__atd && (__atd.rows = {}, __atd.frames = []), 1)');
      await glide('last'); await glide(0);
      const r = await B.ev('(__at.on = false, __at)');
      // (the half-resolution governor's state after the read glide, its log left out: the size the frames were drawn at)
      const half = await B.ev('(h => (h ? Object.assign({}, h, { log: undefined }) : null))(__cmwSteps().half)').catch(() => null);
      const rows = Object.keys(r.ms).map((k) => ({ call: k, ms: +(r.ms[k] / Math.max(1, r.frames)).toFixed(1), calls: +(r.n[k] / Math.max(1, r.frames)).toFixed(1) })).sort((a, b) => b.ms - a.ms);
      out[key] = { frames: r.frames, rows, half };
      console.log(`${key} (${SURF}, dpr ${DPR}): ${r.frames} frames on the move; GPU ms per frame and calls per frame:`);
      for (const x of rows) if (x.ms >= 0.3) console.log(`  ${String(x.ms).padStart(7)} ms  ${String(x.calls).padStart(5)}x  ${x.call}`);
      if (DRAWN) {
        const d = await B.ev('__atd'), f = Math.max(1, r.frames), med = (a) => { const v = a.slice().sort((x, y) => x - y); return v.length ? v[v.length >> 1] : 0; };
        const draws = Object.keys(d.rows).map((k) => {
          const e = d.rows[k];
          const vsMs = VS_ONLY && e.pane < e.n ? +(e.vs / f).toFixed(1) : null;
          return { draw: k, ms: +(e.ms / f).toFixed(1), vsMs, calls: +(e.n / f).toFixed(2), verts: Math.round(e.verts / f), skip: e.skip, pane: e.pane };
        }).sort((a, b) => b.ms - a.ms);
        out[key].draws = draws;
        out[key].perFrame = { draws: med(d.frames.map((x) => x[0])), verts: med(d.frames.map((x) => x[1])) };
        console.log(`  draws (median a frame: ${out[key].perFrame.draws} draws, ${out[key].perFrame.verts} vertices); ms${VS_ONLY ? ', vertex-only ms' : ''}, calls and vertices per frame:`);
        for (const x of draws) {
          if (x.ms < 0.3) continue;
          const vs = VS_ONLY ? ` ${String(x.vsMs == null ? '-' : x.vsMs).padStart(7)} vs` : '', skip = x.skip ? ` (${x.skip} calls not run again)` : '';
          console.log(`  ${String(x.ms).padStart(7)} ms${vs}  ${String(x.calls).padStart(5)}x ${String(x.verts).padStart(9)} v  ${x.draw}${skip}`);
        }
      }
    }
  } finally {
    await B.close();
    close();
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
