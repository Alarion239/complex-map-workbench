'use strict';
// What a smaller inverse program could not change (#3065): the GLSL source of a big program with its comments and the functions its
// main() never reaches taken out, as an injected script for a page's shaderSource (read-only: no src change). The pictures it draws are
// the same bits (tools/frame_hashes.js says so), and the first-visit gauge on it (tools/first_visit_prof.js --strip) is the most a
// change of that kind could save: a source that has nothing but what main() reaches.
// With stub names it also replaces the bodies of the functions a plan's options reach only through a uniform-gated branch (STUBS, below),
// and the functions they alone reach go with them: what a program compiled for a plan that excludes those options would save. A scene
// that uses an option draws differently with its stub, so tools/frame_hashes.js --stub says which scenes a stub is dead for.
//   inject({ minKB, stub })    the script, for launch({ inject }); stub: names of STUBS
//   options(names)             strip()'s options for names of STUBS
//   strip(src, { stub })       the same on a string (node); stub: { function name: replacement body }
//   STUBS                      name -> { function name: body }
// The stubs assume the program's source as the inverse pass writes it (src/gl/02-glsl-inverse.js, src/glslroots.js); a function that is not
// there, or whose body holds a #else or #elif (its braces cannot be matched), is left as it is and counted in window.__stripped.missed, as is a cut
// that found no block; window.__stripped also holds n (programs), before and after (characters) and cut (blocks cut).
const STUBS = {
  // the shape level's dispatch (ixKindLevel), taken down to the return a formula shape (uShape.x == 7) reaches: it has no branch of its own
  // in the function, so this is exact for kind 7 and wrong for every other kind
  kindlevel7: { ixKindLevel: 'return vec3(-1.0, 0.0, 0.0);' },
  // the range kinds: ixRangeAdd keeps the member index, and none of the clip, box and branch kinds
  rangekinds: {
    ixRangeAdd: 'lo = -IX_INF; hi = IX_INF; hlo = IX_INF; hhi = -IX_INF; vec2 ref = uIxRef[j]; ' +
      'ms = ixFin(ref) ? floor(cdiv(ref - base, p).x + 0.5) : 0.0; if (!(abs(ms) < 1e30)) ms = 0.0;'
  },
  // the box range kind of ixRangeAdd and ixRangeLog: their `else if (rk == 2)` blocks cut (a plan whose range kinds are {none, clip} never takes them)
  boxkind: { _cut: ['rk == 2'] },
  // the tie order of the buckets (data-dependent: dead only where no two buckets can tie)
  tieorder: { ixTieOrder: '' }
};
function strip(src, opt) {
  const o = Object.assign({ comments: true, unreached: true, stub: null, cut: null }, opt);
  // the cuts: each `else if (CONDITION) {` block taken out (CONDITION as written, e.g. "rk == 2"); the block before it keeps its closing brace
  if (o.cut) {
    for (const cond of o.cut) {
      const re = new RegExp('\\} else if \\(' + cond.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\) \\{', 'g');
      let n = 0;
      for (let m; (m = re.exec(src));) {
        let i = m.index + m[0].length, d = 1;
        while (d && i < src.length) { const c = src[i++]; if (c === '{') d++; else if (c === '}') d--; }
        src = src.slice(0, m.index) + '}' + src.slice(i); re.lastIndex = m.index; n++;
      }
      strip.cut = (strip.cut || 0) + n;
      if (!n) strip.missed = (strip.missed || []).concat('cut ' + cond);
    }
  }
  const blank = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
  // the stubs: the body of each named function (a definition, not a call: a type before its name, its braces matched on the text with the
  // comments blanked) replaced; none whose body holds a #else or #elif (the braces of its branches need not match)
  if (o.stub) {
    const missed = [];
    for (const [name, body] of Object.entries(o.stub)) {
      const code = blank(src), def = new RegExp('(^|\\n)[A-Za-z_][\\w ]*\\b' + name + '\\s*\\([^)]*\\)\\s*\\{').exec(code);
      let i = def ? def.index + def[0].length : 0, d = 1;
      while (def && i < code.length && d) { const c = code[i++]; if (c === '{') d++; else if (c === '}') d--; }
      if (!def || d || /(^|\n)\s*#\s*(else|elif)\b/.test(code.slice(def.index + def[0].length, i))) { missed.push(name); continue; }
      src = src.slice(0, def.index + def[0].length) + ' ' + body + ' ' + src.slice(i - 1);
    }
    if (missed.length) strip.missed = (strip.missed || []).concat(missed);
  }
  const code = blank(src), fns = [];
  let depth = 0, start = 0, head = 0;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '{') { if (depth === 0) head = i; depth++; } else if (c === '}') {
      depth--;
      if (depth === 0) {
        const sig = code.slice(start, head).trim(), m = /(\w+)\s*\(([^)]*)\)\s*$/.exec(sig);
        // (a function's text begins after the preprocessor lines before it: a cut that took an #ifdef along would leave its #else or #endif)
        let from = start;
        for (let d; (d = /^[ \t\r\n]*#[^\n]*(\n|$)/.exec(code.slice(from)));) from += d[0].length;
        if (m) fns.push({ name: m[1], from, to: i + 1, body: code.slice(head, i + 1) });
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) start = i + 1;
  }
  const by = new Map();
  for (const f of fns) (by.get(f.name) || by.set(f.name, []).get(f.name)).push(f);
  // (a call a macro hides, `#define CX_EXP_UNDER (cxKeepOn ? cx_keepexp(z) : vec2(0.0))`: a function that uses the macro reaches what its body names)
  const macros = new Map();
  for (const m of code.matchAll(/^[ \t]*#[ \t]*define[ \t]+(\w+)(?:\([^)\n]*\))?((?:[^\n\\]|\\\n)*)/gm)) macros.set(m[1], [...m[2].matchAll(/\b[A-Za-z_]\w*\b/g)].map((x) => x[0]));
  const expand = (name, vis = new Set()) => { if (vis.has(name)) return []; vis.add(name); return (macros.get(name) || []).flatMap((id) => [id, ...(macros.has(id) ? expand(id, vis) : [])]); };
  const seen = new Set(), todo = ['main'];
  while (todo.length) {
    const n = todo.pop(); if (seen.has(n) || !by.has(n)) continue; seen.add(n);
    for (const f of by.get(n)) {
      for (const m of f.body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) todo.push(m[1]);
      for (const m of f.body.matchAll(/\b[A-Za-z_]\w*\b/g)) if (macros.has(m[0])) todo.push(...expand(m[0]));
    }
  }
  if (!seen.has('main')) return src;
  let out = src;
  if (o.unreached) {
    // (back to front, so each cut leaves the earlier offsets alone; the function's own text only: a comment before it stays for the next pass)
    for (const f of fns.slice().reverse()) if (!seen.has(f.name)) out = out.slice(0, f.from) + out.slice(f.to);
  }
  if (o.comments) out = blank(out).replace(/[ \t]+$/gm, '');
  return out;
}
// the options strip() takes for stub names: { stub: function name -> body, cut: conditions } (null where there are none)
function options(names) {
  const stub = {}, cut = [];
  for (const n of names || []) {
    if (!STUBS[n]) throw new Error(`glsl_strip: no stub named ${n} (${Object.keys(STUBS).join(', ')})`);
    const { _cut: c, ...fns } = STUBS[n];
    Object.assign(stub, fns); if (c) cut.push(...c);
  }
  return { comments: true, unreached: true, stub: Object.keys(stub).length ? stub : null, cut: cut.length ? cut : null };
}
function inject(opt) {
  const o = Object.assign({ minKB: 40 }, opt);
  const so = options(o.stub);
  return `(() => {
    const strip = ${strip.toString()};
    window.__stripped = { n: 0, before: 0, after: 0, missed: 0, cut: 0 };
    for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const o = P.shaderSource;
      P.shaderSource = function (sh, src) {
        if (src && src.length >= ${o.minKB * 1000}) { strip.missed = []; strip.cut = 0; const s = strip(src, ${JSON.stringify(so)}); window.__stripped.n++; window.__stripped.cut += strip.cut; window.__stripped.missed += strip.missed.length; window.__stripped.before += src.length; window.__stripped.after += s.length; src = s; }
        return o.call(this, sh, src);
      };
    }
  })();`;
}
module.exports = { strip, inject, options, STUBS };
