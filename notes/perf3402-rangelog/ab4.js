#!/usr/bin/env node
'use strict';
// scratch (#3402 read): ablations of the exact inverse colour pass (svDrawInverse<svCarryExactHom) at the parked frame:
// the pass's program rebuilt from its captured sources with a patch, drawn in its place with the same uniforms, timed
// between blocking 1x1 readPixels barriers; 'count' reads back per-pixel work counters (blend off for that draw)
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.resolve(process.env.DS_ROOT);
const GP = require(path.join(ROOT, 'tools', 'glide_perf.js'));
const { COUNT } = require(path.join(ROOT, 'tools', 'glide_kit.js'));
const { launch, sleep } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const BUSY = require(path.join(ROOT, 'ci', 'perf_busy.js'));
const INJECT = fs.readFileSync(path.join(ROOT, 'test', 'regress', 'perf', 'inject.js'), 'utf8');
const HOOK = `(() => { const P = WebGL2RenderingContext.prototype, ss = P.shaderSource, at = P.attachShader;
  P.shaderSource = function (s, src) { s.__src = src; return ss.call(this, s, src); };
  P.attachShader = function (p, s) { (p.__sh = p.__sh || []).push(s); return at.call(this, p, s); }; })();`;
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const DPR = +opt('dpr', '2'), SCENES = opt('scenes', 'rat').split(','), FRAMES = +opt('frames', '3'), OUT = opt('out', null);
const PARK = +opt('park', '0.5');
const VARS = opt('vars', 'orig,ctl,floor,nocol,noshape,count,ctl').split(',');
const med = (a) => { const s = a.filter((x) => x != null && Number.isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);

// the page side: window.__ab { name (the variant drawn: 'orig' draws the app's program), rec, stats }
const PAGE = String.raw`(() => {
  if (window.__ab) return 1;
  const gl = GLR.gl, A = window.__ab = { name: 'orig', on: false, rec: [], vars: new Map(), err: null };
  const bar = () => { const b = new Uint8Array(4); try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } catch (e) { /* none */ } };
  // the instrumentation of pull's family loops (t2: op 2's sheets; t0: op 0's, ixRangeLog's range), outputs outs
  const RL = (s, outs) => {
    const rep = (a, b) => { if (!a.test(s)) throw new Error('RL: no ' + a); s = s.replace(a, b); };
    rep(/(layout\(location = 0\) out vec4 o;)/, '$1\nint cT2 = 0, cT0 = 0, cLeaf0 = 0, cCov = 0, cAt0 = 0, cAt2 = 0, cTrail = 0, cEmpty = 0, cRange = 0, cStop = 0, cOpen = 0, cRun = 0, cInf = 0, cW = 0, cHull = 0, cLead = 0;');
    rep(/(if \(t2 >= nmax2 \|\| !\(aU2 \|\| aD2\) \|\| ixCapped\(act2\)\) break;)/, '$1 cT2++;');
    rep(/(if \(t0 >= nmax0 \|\| !\(aU0 \|\| aD0\) \|\| ixCapped\(act0\)\) break;)/, '$1 cT0++;');
    rep(/(if \(act2\) \{ if \(!ix2_at\(L3, m2, u02, st2, d02, L2\)\) \{)/, '$1 cAt2++;');
    rep(/(if \(ixAct\(2\) && !ix1_one\(L1\)\) )continue;/, '$1{ cAt2++; continue; }');
    rep(/(if \(act0\) \{ if \(!ix0_at\(L1, m0, u00, st0, d00, L0\)\) \{)/, '$1 cAt0++;');
    rep(/(int turn0 = 0, cU0 = 0, cD0 = 0, nmax0 = act0 \? uIxN\[0\] : 1;\n\s*bool goUp0 = true;)/,
      '$1\n        int tU0_ = 0, tD0_ = 0, nL0_ = 0, lead0_ = 0; bool hit0_ = false; float mlo_ = 1e30, mhi_ = -1e30; cRun++;'
      + '\n        if (act0) { if (lo0 <= -IX_INF || hi0 >= IX_INF) cInf++; else cW += int(min(hi0 - lo0 + 1.0, 255.0)); }');
    rep(/(invLeaf\(L0, cv_\);)/, '$1 cLeaf0++; nL0_++; if (cv_) { cCov++; hit0_ = true; mlo_ = min(mlo_, m0); mhi_ = max(mhi_, m0); if (goUp0) tU0_ = 0; else tD0_ = 0; }'
      + ' else { if (!hit0_) lead0_++; if (goUp0) tU0_++; else tD0_++; }');
    rep(/(if \(goUp0\) \{ up0 \+= 1\.0; if \(up0 >= hl0 && up0 <= hh0\) up0 = hh0 \+ 1\.0; if \(up0 > hi0\) )aU0 = false;/, '$1{ aU0 = false; cRange++; }');
    rep(/(else \{ dn0 -= 1\.0; if \(dn0 >= hl0 && dn0 <= hh0\) dn0 = hl0 - 1\.0; if \(dn0 < lo0\) )aD0 = false;/, '$1{ aD0 = false; cRange++; }');
    rep(/(if \(sk0 < 1e37 && ixStopLog\(0, st0, goUp0, sk0\)\) \{)/, '$1 if (goUp0 ? aU0 : aD0) cStop++;');
    rep(/(\n\s*)(if \(act0 && \(\(aU0 && cU0 >= 3\) \|\| \(aD0 && cD0 >= 3\)\)\) ixTailInf = true;)/,
      '$1if (hit0_) { cTrail += tU0_ + tD0_; cHull += int(mhi_ - mlo_ + 1.0); } else cEmpty += nL0_; cLead += hit0_ ? lead0_ : 0; if (aU0) cOpen++; if (aD0) cOpen++;$1$2');
    const ch = outs.split(', ').map((c) => 'float(min(' + c + ', 255))').join(', ');
    rep(/(\n  o = uStraight == 1 \? [^\n]*)/, '$1\n  o = vec4(' + ch + ') / 255.0;');
    return s;
  };
  // generic counters over any inverse program: ixRangeLog calls, those in mode 1, members ixApply rejects by their range
  // level, leaves
  const GEN = (s) => {
    const opt = (a, b) => { s = s.replace(a, b); };
    opt(/(struct Lf \{[^\n]*\};)/, '$1\nint cLog = 0, cM1 = 0, cRej = 0, cLeaf = 0;');
    opt(/if \(!\(lv >= -IX_RAMP\)\) return false;/, 'if (!(lv >= -IX_RAMP)) { cRej++; return false; }');
    opt(/(void ixRangeLog\([^)]*\) \{\n  lo = -IX_INF; hi = IX_INF; hlo = IX_INF; hhi = -IX_INF;\n  int mode = int\(Q\.y \+ 0\.5\);)/, '$1 cLog++; if (mode == 1) cM1++;');
    opt(/(float invLeaf\(Lf L, out bool cov\) \{)/, '$1 cLeaf++;');
    if (!/cLeaf\+\+/.test(s)) throw new Error('GEN: no invLeaf');
    s = s.replace(/(\n  o = uStraight == 1 \? [^\n]*)/, '$1\n  o = vec4(float(min(cLog, 255)), float(min(cM1, 255)), float(min(cRej, 255)), float(min(cLeaf, 255))) / 255.0;');
    return s;
  };
  const PATCH = {
    ctl: (s) => s,
    floor: (s) => s.replace(/void main\(\) \{/, 'void main() {\n  o = vec4(0.0); return;'),
    nocol: (s) => s.replace(/highp uint col = ixShadeAdm\([^;]*\);/, 'highp uint col = 8421504u;'),
    noshape: (s) => s.replace(/\} else if \(!done\) ixShapePx\(z, zf, dX, dY, L, dLX, dLY, s, n\);/, '} else if (!done) { s = 1e38; n = vec2(0.0); }'),
    count: (s) => s.replace(/(layout\(location = 0\) out vec4 o;)/, '$1\nint cLeaf = 0, cShade = 0, cTrip = 0;')
      .replace(/(float invLeaf\(Lf L, out bool cov\) \{)/, '$1\n  cLeaf++;')
      .replace(/(highp uint col = ixShadeAdm\()/, 'cShade++; $1')
      .replace(/(for \(int t\d = 0; t\d < 64; t\d\+\+\) \{)/g, '$1 cTrip++;')
      .replace(/(\n  o = uStraight == 1 \? [^\n]*)/, '$1\n  o = vec4(float(min(cLeaf, 255)), float(min(cShade, 255)), float(min(cTrip, 255)), float(nb)) / 255.0;'),
    tight: (s) => s.replace('lo = ceil(min(xa, xb)) - 1.0; hi = floor(max(xa, xb)) + 1.0;', 'lo = ceil(min(xa, xb)); hi = floor(max(xa, xb));'),
    exact: (s) => s.replace('lo = ceil(min(xa, xb)) - 1.0; hi = floor(max(xa, xb)) + 1.0;', 'float dl = 1.0;\n#ifndef IX_ANISO\n'
      + '    if (ixFin(L.J.xy) && ixFin(L.J.zw)) dl = 1.01 * IX_RAMP * ixFoot(L.J, vec2(0.0)) / (Q.x * cx_abs(L.u) * abs(S.y)) + 1e-3;\n#endif\n'
      + '#ifdef IX_SEC\n    if (uIxSecOp == j) dl = 1.0;\n#endif\n    if (!(dl < 1.0)) dl = 1.0;\n    lo = ceil(min(xa, xb) - dl); hi = floor(max(xa, xb) + dl);'),
    pxexact: (s) => PATCH.exact(s),
    pxctl: (s) => s.replace(/(void main\(\) \{)/, '$1\n  bool pxctl_ = true;'),
    pxtight: (s) => PATCH.tight(s),
    c5: (s) => RL(PATCH.exact(s), 'cT0, cAt0, cLeaf0, cCov'),
    c6: (s) => GEN(s),
    c7: (s) => GEN(PATCH.exact(s)),
    c1: (s) => RL(s, 'cT2, cT0, cLeaf0, cCov'),
    c2: (s) => RL(s, 'cAt0, cAt2, cTrail, cEmpty'),
    c3: (s) => RL(s, 'cRange, cStop, cOpen, cRun'),
    c4: (s) => RL(s, 'cInf, cW, cHull, cLead'),
    nofd: (s) => s.replace(/ixChain3\(z, dX, dY, uGs, uGt, an, 2, w, wx, wy, wbx, wby\);/, 'w = chainRange(z, uGs, uGt); wx = dX; wy = dY;'),
    nochain: (s) => s.replace(/ixChain3\(z, dX, dY, uGs, uGt, an, 2, w, wx, wy, wbx, wby\);/, 'w = z; wx = dX; wy = dY;'),
    lazy: (s) => s.replace(/(precision highp sampler2D;)/, '$1\n#define IX_LAZY 1'),
  };
  PATCH.lazycount = (s) => PATCH.count(PATCH.lazy(s));
  const T = { 0x1406: ['f', 1], 0x8B50: ['f', 2], 0x8B51: ['f', 3], 0x8B52: ['f', 4], 0x1404: ['i', 1], 0x8B53: ['i', 2], 0x8B54: ['i', 3], 0x8B55: ['i', 4],
    0x8B56: ['i', 1], 0x8B57: ['i', 2], 0x8B58: ['i', 3], 0x8B59: ['i', 4], 0x1405: ['u', 1], 0x8DC6: ['u', 2], 0x8DC7: ['u', 3], 0x8DC8: ['u', 4],
    0x8B5A: ['m', 2], 0x8B5B: ['m', 3], 0x8B5C: ['m', 4] };
  function build(P, name) {
    const sh = P.__sh || [], vs = sh.find((s) => /gl_Position/.test(s.__src || '')), fsS = sh.find((s) => s !== vs);
    const src = PATCH[name](fsS.__src);
    if (name !== 'ctl' && src === fsS.__src) throw new Error('patch ' + name + ' did not apply');
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(x).slice(0, 400)); return x; };
    const Q = gl.createProgram(); gl.attachShader(Q, mk(gl.VERTEX_SHADER, vs.__src)); gl.attachShader(Q, mk(gl.FRAGMENT_SHADER, src));
    const na = gl.getProgramParameter(P, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < na; i++) { const a = gl.getActiveAttrib(P, i); gl.bindAttribLocation(Q, gl.getAttribLocation(P, a.name), a.name); }
    gl.linkProgram(Q);
    if (!gl.getProgramParameter(Q, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(Q).slice(0, 400));
    const us = [], nu = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nu; i++) {
      const u = gl.getActiveUniform(P, i), base = u.name.replace(/\[0\]$/, ''), t = T[u.type] || ['i', 1];
      for (let k = 0; k < u.size; k++) {
        const nm = u.size > 1 ? base + '[' + k + ']' : u.name, lp = gl.getUniformLocation(P, nm), lq = gl.getUniformLocation(Q, nm);
        if (lp && lq) us.push({ lp, lq, t });
      }
    }
    return { Q, us };
  }
  function copy(P, V) {
    gl.useProgram(V.Q);
    for (const { lp, lq, t } of V.us) {
      let v = gl.getUniform(P, lp);
      if (typeof v === 'boolean' || typeof v === 'number') v = [Number(v)]; else v = Array.from(v, Number);
      const [k, n] = t;
      if (k === 'f') gl['uniform' + n + 'fv'](lq, v); else if (k === 'i') gl['uniform' + n + 'iv'](lq, v);
      else if (k === 'u') gl['uniform' + n + 'uiv'](lq, v); else gl['uniformMatrix' + n + 'fv'](lq, false, v);
    }
  }
  const o = gl.drawArrays.bind(gl);
  gl.drawArrays = function (...a) {
    if (!A.on || !/svCarryExactHom/.test(new Error().stack || '')) return o(...a);
    const P = gl.getParameter(gl.CURRENT_PROGRAM), vp = Array.from(gl.getParameter(gl.VIEWPORT)), fb0 = gl.getParameter(gl.FRAMEBUFFER_BINDING) === null;
    const r = { name: A.name, vp, fb0, ms: null, sc: gl.isEnabled(gl.SCISSOR_TEST) ? Array.from(gl.getParameter(gl.SCISSOR_BOX)) : null };
    if (!P.__uni) { const nu = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS), u = {}; for (let i = 0; i < nu; i++) { const x = gl.getActiveUniform(P, i); if (x.size > 4) continue; const v = gl.getUniform(P, gl.getUniformLocation(P, x.name)); u[x.name] = v && v.length ? Array.from(v, (t) => +(+t).toPrecision(5)) : v; } P.__uni = u; A.uni = u; }
    let V = null;
    try {
      if (A.name !== 'orig') {
        if (!P.__ab) P.__ab = new Map();
        if (!P.__ab.has(A.name)) { const t0 = performance.now(); P.__ab.set(A.name, build(P, A.name)); r.buildMs = performance.now() - t0; }
        V = P.__ab.get(A.name); copy(P, V);
      }
    } catch (e) { A.err = String(e); gl.useProgram(P); V = null; r.err = A.err; }
    const count = /count|^c\d|^px/.test(A.name) && V, blend = gl.isEnabled(gl.BLEND);
    if (count) gl.disable(gl.BLEND);
    bar(); const t0 = performance.now(); o(...a); bar(); r.ms = performance.now() - t0;
    if (count) {
      const w = vp[2], h = vp[3], px = new Uint8Array(w * h * 4);
      gl.readPixels(vp[0], vp[1], w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (blend) gl.enable(gl.BLEND);
      // means, maxima and the 4x4 and 8x4 blocks' mean of their max (the lanes' wait on the slowest of a block)
      const st = { n: w * h }, ch = ['leaf', 'shade', 'trip', 'nb'];
      for (let c = 0; c < 4; c++) {
        let s = 0, mx = 0; const hist = new Array(12).fill(0);
        for (let i = c; i < px.length; i += 4) { s += px[i]; mx = Math.max(mx, px[i]); hist[Math.min(11, px[i])]++; }
        const blk = (bw, bh) => { let sm = 0, nbk = 0; for (let y = 0; y + bh <= h; y += bh) for (let x = 0; x + bw <= w; x += bw) { let m = 0; for (let yy = 0; yy < bh; yy++) for (let xx = 0; xx < bw; xx++) m = Math.max(m, px[((y + yy) * w + x + xx) * 4 + c]); sm += m; nbk++; } return sm / nbk; };
        st[ch[c]] = { mean: s / (w * h), max: mx, hist, blk4x4: blk(4, 4), blk8x4: blk(8, 4) };
      }
      r.count = st;
      if (/^px/.test(A.name)) (A.px = A.px || {})[A.name] = px;
    }
    if (V) gl.useProgram(P);
    A.rec.push(r);
  };
  return 1;
})()`;

async function frame(B, name) {
  await B.ev(`(window.__ab.name = '${name}', window.__ab.rec = [], window.__ab.on = true, __cmwSteps({ frameStill: true }), 1)`);
  let n = -1, still = 0; const t0 = Date.now();
  for (;;) {
    const k = await B.ev('window.__ab.rec.length');
    if (k > 0 && k === n) { if (++still >= 8) break; } else still = 0;
    n = k;
    if (Date.now() - t0 > (k > 0 ? 180000 : 15000)) break;
    await sleep(50);
  }
  return B.ev('(() => { const A = window.__ab; A.on = false; const r = A.rec; A.rec = []; return r; })()');
}

async function main() {
  const { base, close } = await GP.pageBase({ dist: path.join(ROOT, 'dist') });
  const B = await launch({ inject: HOOK + '\n' + COUNT + '\n' + INJECT, dpr: DPR });
  const out = { meta: { dpr: DPR, frames: FRAMES, vars: VARS } };
  try {
    for (const key of SCENES) {
      const load = +(await BUSY.quietWait({ limit: BUSY.defaultLoadMax(os.cpus().length), maxWaitMs: 60000, pollMs: 1000, sleep, log: () => {} })).after.toFixed(2);
      await GP.stepsScene(B, base, key); await GP.settle(B);
      if (!out.meta.renderer) out.meta.renderer = await B.ev("(() => { const g = GLR.gl, x = g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; })()");
      await B.ev(`(__cmwSteps({ clock: 0 }), __cmwSteps({ park: ${PARK} }), 1)`);
      await B.until('!__cmwSteps().moving', 60000, 100).catch(() => {}); await GP.settle(B);
      await B.ev(PAGE);
      const res = out[key] = { load, canvas: await B.ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()"), v: [] };
      await frame(B, 'orig');   // (a warm frame)
      for (const v of VARS) {
        const F = [];
        const nF = /count|^c\d|^px/.test(v) ? 1 : FRAMES;
        for (let i = 0; i < nF; i++) F.push(await frame(B, v));
        const ms = F.map((rs) => rs.reduce((s, r) => s + r.ms, 0));
        const row = { v, draws: F[0].length, ms: r1(med(ms)), all: ms.map(r1), vp: F[0][0] && F[0][0].vp, fb0: F[0][0] && F[0][0].fb0, err: F.flat().map((r) => r.err).find(Boolean) || null,
          build: F.flat().map((r) => r.buildMs).filter(Boolean).map(r1) };
        if (/count|^c\d/.test(v)) row.count = F[0].map((r) => r.count);
        res.v.push(row);
        console.log(`${key} dpr ${DPR} ${v}: ${row.ms} ms (${row.all.join(', ')}), ${row.draws} draws vp ${row.vp}${row.err ? ' ERR ' + row.err.slice(0, 200) : ''}`);
        const NM = { c1: 'cT2 cT0 cLeaf0 cCov', c2: 'cAt0 cAt2 cTrail cEmpty', c3: 'cRange cStop cOpen cRun', c4: 'cInf cW cHull cLead', c5: 'cT0 cAt0 cLeaf0 cCov', c6: 'cLog cM1 cRej cLeaf', c7: 'cLog cM1 cRej cLeaf (exact)' }[v];
        if (row.count) for (const c of row.count) if (c) console.log('   ', (NM ? NM.split(' ') : []).join('/'), ['leaf', 'shade', 'trip', 'nb'].map((k) => `${k} mean ${c[k].mean.toFixed(2)} max ${c[k].max} b4x4 ${c[k].blk4x4.toFixed(2)} b8x4 ${c[k].blk8x4.toFixed(2)}`).join(' | '));
      }
      res.pxdiff = await B.ev(`(() => { const X = window.__ab.px || {}, a = X.pxctl, R = {}; if (!a) return null;
        for (const k of Object.keys(X)) { if (k === 'pxctl') continue; const b = X[k];
        let n = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(a[i + c] - b[i + c])); if (d) n++; if (d > mx) mx = d; }
        R[k] = { px: a.length / 4, apart: n, max: mx }; } return R; })()`);
      console.log(key, 'pxdiff vs ctl', JSON.stringify(res.pxdiff));
      res.uni = await B.ev('window.__ab.uni || null');
      res.load1 = +os.loadavg()[0].toFixed(2);
    }
  } finally { await B.close(); close(); }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
