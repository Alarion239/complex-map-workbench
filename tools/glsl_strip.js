'use strict';
// What a smaller inverse program could not change (#3065): the GLSL source of a big program with its comments and the functions its
// main() never reaches taken out, as an injected script for a page's shaderSource (read-only: no src change). The pictures it draws are
// the same bits (tools/frame_hashes.js says so), and the first-visit gauge on it (tools/first_visit_prof.js --strip) is the most a
// change of that kind could save: a source that has nothing but what main() reaches.
//   inject({ minKB })    the script, for launch({ inject })
//   strip(src)           the same on a string (node)
function strip(src, opt) {
  const o = Object.assign({ comments: true, unreached: true }, opt);
  const blank = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length));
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
  const seen = new Set(), todo = ['main'];
  while (todo.length) { const n = todo.pop(); if (seen.has(n) || !by.has(n)) continue; seen.add(n); for (const f of by.get(n)) for (const m of f.body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)) todo.push(m[1]); }
  if (!seen.has('main')) return src;
  let out = src;
  if (o.unreached) {
    // (back to front, so each cut leaves the earlier offsets alone; the function's own text only: a comment before it stays for the next pass)
    for (const f of fns.slice().reverse()) if (!seen.has(f.name)) out = out.slice(0, f.from) + out.slice(f.to);
  }
  if (o.comments) out = blank(out).replace(/[ \t]+$/gm, '');
  return out;
}
function inject(opt) {
  const o = Object.assign({ minKB: 40 }, opt);
  return `(() => {
    const strip = ${strip.toString()};
    window.__stripped = { n: 0, before: 0, after: 0 };
    for (const P of [WebGL2RenderingContext.prototype, WebGLRenderingContext.prototype]) {
      const o = P.shaderSource;
      P.shaderSource = function (sh, src) {
        if (src && src.length >= ${o.minKB * 1000}) { const s = strip(src, ${JSON.stringify(o)}); window.__stripped.n++; window.__stripped.before += src.length; window.__stripped.after += s.length; src = s; }
        return o.call(this, sh, src);
      };
    }
  })();`;
}
module.exports = { strip, inject };
