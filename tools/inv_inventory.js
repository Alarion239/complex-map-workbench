#!/usr/bin/env node
'use strict';
// Inventory of the big (inverse) fragment programs (#3065): the GLSL source each scene compiles above a size, split into top-level
// functions, with the bytes of each, which of them main() reaches, and which are copies of one another (names and digits
// normalised away). Read-only: it drives the page and reads what the page hands to gl.shaderSource.
//
//   node tools/inv_inventory.js [--dist DIR] [--scenes a,b] [--min KB] [--out FILE] [--dump DIR]
// --dump writes each distinct source as DIR/<scene>_<n>.glsl.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const { launch } = require(path.join(ROOT, 'test', 'regress', 'perf', 'cdp.js'));
const { serve } = require(path.join(ROOT, 'ci', 'lib.js'));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const SCENES = {
  default: { example: 0, scope: null },
  sqrt: { example: 7, scope: 'all' },
  log: { example: 8, scope: 'all' },
  jouk: { example: 3, scope: null },
  rept: { example: 23, scope: null },
  masked: { example: 2, scope: 'in' }
};
const MIN = +opt('min', '40') * 1000;
const READY_MS = 240000;
const INJECT = `(() => {
  window.__big = [];
  for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
    const o = P.shaderSource;
    P.shaderSource = function (sh, src) { if (src && src.length >= ${MIN}) window.__big.push(src); return o.call(this, sh, src); };
  }
})();`;

// ---- GLSL split: top-level function definitions with their byte sizes (comments included, as the driver is sent them)
function strip(s) { return s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length)); }
function split(src) {
  const code = strip(src), fns = [];
  let depth = 0, start = 0, head = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '{') { if (depth === 0) head = i; depth++; }
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        const sig = code.slice(start, head).trim(), m = /(\w+)\s*\(([^)]*)\)\s*$/.exec(sig);
        if (m) fns.push({ name: m[1], from: start, to: i + 1, body: code.slice(head, i + 1), sig });
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) start = i + 1;
  }
  return { code, fns };
}
function analyse(src) {
  const { fns } = split(src), by = new Map();
  for (const f of fns) { f.bytes = Buffer.byteLength(src.slice(f.from, f.to)); (by.get(f.name) || by.set(f.name, []).get(f.name)).push(f); }
  const calls = (f) => { const out = new Set(); for (const m of f.body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) if (by.has(m[1])) out.add(m[1]); return out; };
  const seen = new Set(), todo = ['main'];
  while (todo.length) { const n = todo.pop(); if (seen.has(n) || !by.has(n)) continue; seen.add(n); for (const f of by.get(n)) for (const c of calls(f)) todo.push(c); }
  const norm = (f) => f.body.replace(/\b[A-Za-z_]\w*\b/g, 'i').replace(/\d+(\.\d*)?(e[+-]?\d+)?/gi, '0').replace(/\s+/g, '');
  const groups = new Map();
  for (const f of fns) { const h = crypto.createHash('sha1').update(norm(f)).digest('hex').slice(0, 10); (groups.get(h) || groups.set(h, []).get(h)).push(f); }
  const total = Buffer.byteLength(src), inFns = fns.reduce((s, f) => s + f.bytes, 0);
  // sections: a function's family is its name's lower-case prefix (ix, cx, inv, dcolor, ...), reached or not
  const fam = new Map();
  for (const f of fns) { const k = (/^([a-z]+)/.exec(f.name) || /^([A-Za-z]+)/.exec(f.name) || [0, f.name])[1], e = fam.get(k) || fam.set(k, { n: 0, kB: 0, deadKB: 0 }).get(k); e.n++; e.kB += f.bytes / 1000; if (!seen.has(f.name)) e.deadKB += f.bytes / 1000; }
  const sections = [...fam.entries()].map(([k, e]) => [k, e.n, +e.kB.toFixed(1), +e.deadKB.toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 14);
  // text the compiler discards before it parses: comments, indentation, and preprocessor-excluded blocks (#if 0 / #ifdef of an undefined name are counted as blocks)
  const commentB = Buffer.byteLength(src) - Buffer.byteLength(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, ''));
  const indentB = (src.match(/^[ \t]+/gm) || []).reduce((n, m) => n + m.length, 0);
  const pp = { ifs: (src.match(/^\s*#\s*if/gm) || []).length, defines: (src.match(/^\s*#\s*define/gm) || []).length, uniforms: (src.match(/^\s*uniform\b/gm) || []).length };
  const dead = fns.filter((f) => !seen.has(f.name)), dup = [...groups.values()].filter((g) => g.length > 1 && g[0].bytes > 200);
  return {
    kB: +(total / 1000).toFixed(1), fnKB: +(inFns / 1000).toFixed(1), otherKB: +((total - inFns) / 1000).toFixed(1), fns: fns.length,
    deadKB: +(dead.reduce((s, f) => s + f.bytes, 0) / 1000).toFixed(1), dead: dead.map((f) => [f.name, f.bytes]).sort((a, b) => b[1] - a[1]).slice(0, 25),
    dupKB: +(dup.reduce((s, g) => s + g.slice(1).reduce((t, f) => t + f.bytes, 0), 0) / 1000).toFixed(1),
    dups: dup.map((g) => ({ n: g.length, bytes: g[0].bytes, names: g.map((f) => f.name).slice(0, 6) })).sort((a, b) => b.bytes * b.n - a.bytes * a.n).slice(0, 15),
    sections, commentKB: +(commentB / 1000).toFixed(1), indentKB: +(indentB / 1000).toFixed(1), pp,
    top: fns.map((f) => [f.name, f.bytes, seen.has(f.name) ? 1 : 0]).sort((a, b) => b[1] - a[1]).slice(0, 25)
  };
}

(async () => {
  const dist = path.resolve(opt('dist', path.join(ROOT, 'dist')));
  const out = path.resolve(opt('out', path.join(ROOT, '.ci', 'inv_inventory.json')));
  const dump = opt('dump', '');
  const names = (opt('scenes', '') || Object.keys(SCENES).join(',')).split(',');
  const { server, base } = await serve(dist);
  const res = { min: MIN, scenes: {} };
  try {
    for (const scene of names) {
      const S = SCENES[scene], B = await launch({ width: 1440, height: 900, dpr: 1, inject: INJECT });
      try {
        await B.nav(`${base}test.html?view=steps&ns=inv${scene}${Date.now()}`);
        await B.until('typeof __cmwSteps === "function" && !!window.GLR', READY_MS, 100);
        if (S.example) { await B.ev(`__cmwExample(${S.example}), 1`); await B.until('__cmwSteps().adopted', READY_MS, 100); }
        if (S.scope) await B.ev(`__cmwSteps({ scope: ${JSON.stringify(S.scope)} }), 1`);
        try { await B.until('!__cmwSteps().moving && __cmwSvFixed() && __cmwSteps().ready.ready && GLR.pendingLinks === 0', READY_MS, 200); } catch (e) { res.scenes[scene] = { notReady: true }; }
        const srcs = JSON.parse(await B.ev('JSON.stringify(window.__big)'));
        const prof = JSON.parse(await B.ev('JSON.stringify(GLR.profile().filter((x) => x.vs + x.fs >= ' + MIN + ').map((x) => [x.name, x.inv ? 1 : 0, x.vs + x.fs]))'));
        const seen = new Map();
        for (const s of srcs) { const h = crypto.createHash('sha1').update(s).digest('hex').slice(0, 10); if (!seen.has(h)) seen.set(h, s); }
        const progs = [...seen.entries()].map(([h, s], n) => { if (dump) { fs.mkdirSync(dump, { recursive: true }); fs.writeFileSync(path.join(dump, `${scene}_${n}.glsl`), s); } return Object.assign({ id: h }, analyse(s)); });
        res.scenes[scene] = Object.assign(res.scenes[scene] || {}, { programs: prof, distinct: progs });
        console.log(`[inv_inventory] ${scene}: ${progs.map((p) => `${p.kB} kB (fn ${p.fnKB}, unreached ${p.deadKB}, copies ${p.dupKB})`).join(' | ') || 'no program over ' + MIN / 1000 + ' kB'}`);
      } catch (e) { res.scenes[scene] = { error: String(e.message || e).slice(0, 200) }; console.log(`[inv_inventory] ${scene}: ${res.scenes[scene].error}`); }
      finally { await B.close(); }
    }
  } finally { server.close(); }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(`[inv_inventory] wrote ${out}`);
})().catch((e) => { console.error(e); process.exit(1); });
