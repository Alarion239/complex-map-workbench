'use strict';
// tools/strip_js.js (#2012) against parsers other than its own: the app's script, as the test page and the published
// page bundle it (tools/bundle.mjs, i18n.js at its head as build.py puts it), and a set of cases where a space decides
// how two tokens read, each stripped and compared with the same text whose GLSL templates alone are stripped
// (stripGlsl, found here from espree's tree):
// - espree's tokens (eslint's parser, its own token list): the same type, value and regex flags, token by token, each
//   with a line break before it exactly where the text has one;
// - esbuild's parser (Go, its own lexer): the program printed with its whitespace minified is the same text.
// The series-reversion worker's source is a string in the script (globalThis.CMW_REV_WORKER), the audio worklet's is
// built at run time from a function of the script (SND_LIB.toString()): both are tokens of it, compared with it.
//   node test/t_strip_js_cross.js
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const espree = require('espree'), esbuild = require('esbuild');
const { strip, stripGlsl } = require('../tools/strip_js');
const ROOT = path.join(__dirname, '..');
let fails = 0, n = 0;
const ok = (name, pass, detail) => { n++; if (!pass) { fails++; console.log('FAIL ' + name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)); } };
const OPTS = { ecmaVersion: 'latest', sourceType: 'script', range: true, loc: true };
// the text with its GLSL templates' strings stripped (stripGlsl) and nothing else changed
function glslOnly(text) {
  const cuts = [];
  const walk = (nd) => {
    if (!nd || typeof nd.type !== 'string') return;
    if (nd.type === 'TaggedTemplateExpression' && nd.tag.type === 'Identifier' && /^glsl\d*$/.test(nd.tag.name)) {
      // (a quasi's range covers its delimiters: ` or } before, ${ or ` after)
      for (const q of nd.quasi.quasis) cuts.push([q.range[0] + 1, q.range[1] - (q.tail ? 1 : 2), q.tail]);
    }
    for (const k in nd) {
      if (k === 'parent') continue;
      const v = nd[k];
      if (Array.isArray(v)) { for (const x of v) walk(x); } else if (v && typeof v.type === 'string') walk(v);
    }
  };
  walk(espree.parse(text, OPTS));
  let out = text;
  for (const [a, b, tail] of cuts.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + stripGlsl(text.slice(a, b), tail) + out.slice(b);
  return out;
}
// (each token: its type, value, regex flags, and whether a line break comes before it, which is what automatic semicolon
// insertion reads; the strip makes a run of line breaks one, so a token's line number is the stripped script's own)
const toks = (text) => espree.tokenize(text, { ecmaVersion: 'latest', sourceType: 'script', loc: true }).map((t, i, a) => [t.type, t.value, t.regex ? t.regex.flags : '', i > 0 && t.loc.start.line > a[i - 1].loc.end.line]);
const printed = (text) => esbuild.transformSync(text, { minifyWhitespace: true, legalComments: 'none', charset: 'utf8' }).code;
// the stripped text against the text with its GLSL alone stripped: espree's tokens, and esbuild's printed program
function cross(name, text) {
  const want = glslOnly(text), got = strip(text);
  // (a text either parser rejects reads as one token, its error: the stripped text must never be the one rejected)
  const safe = (f, x) => { try { return f(x); } catch (e) { return [['error', String(e.message).split('\n')[0], '', false]]; } };
  const a = safe(toks, want), b = safe(toks, got);
  let at = a.findIndex((t, i) => !b[i] || t.some((x, j) => x !== b[i][j]));
  if (at < 0 && a.length !== b.length) at = Math.min(a.length, b.length);
  ok(`${name}: espree reads the same tokens, regex flags and line breaks (${a.length} tokens)`, at < 0, at < 0 ? null : { at, want: a[at], got: b[at] });
  const pa = safe(printed, want).toString(), pb = safe(printed, got).toString();
  let d = 0;
  while (d < pa.length && pa[d] === pb[d]) d++;
  ok(`${name}: esbuild prints the same program`, pa === pb, pa === pb ? null : { at: d, want: pa.slice(d - 40, d + 40), got: pb.slice(d - 40, d + 40) });
  return got;
}
// ---- the cases where a space decides how two tokens read ----
const CASES = [
  ['unary minus after binary minus', 'var b = 2, a = 5 - -b;'],
  ['++ after binary plus', 'var b = 1, a = 3 + ++b;'],
  ['++ after a postfix ++', 'var b = 1, c = 2, a = b++ + c;'],
  ['a regex after a division', 'var x = 8, a = x / /re/.source.length;'],
  ['a regex divided', 'var a = /re/ / 2;'],
  ['a regex times a number', 'var a = /re/ * 2;'],
  ['a method of an integer', 'var a = 1 .toString() + 2 .toFixed(1);'],
  ['a method of a decimal', 'var a = 1.5 .toFixed(0);'],
  ['a conditional before a fraction', 'var c = true, a = c ? .5 : 2;'],
  ['optional chaining', 'var o = { p: 1 }, a = o ?. p;'],
  ['<!-- at a line\'s start (a comment)', 'var a = 1;\n<!-- not code\nvar b = 2;'],
  ['--> at a line\'s start (a comment)', 'var a = 1;\n--> not code\nvar b = 2;'],
  ['< before !', 'var b = 1, c = 0, a = b < !c;'],
  ['-- before >', 'var b = 3, c = 1, a = b-- > c;'],
  ['< before a regex', 'var b = 1, a = b < /script>/.source.length;'],
  ['in next to names and strings', 'var o = { p: 1 }, a = "p" in o, b = \'q\' in o, k = "p", c = k in o;'],
  ['instanceof next to names and strings', 'var a = "s" instanceof String, b = [] instanceof Array, c = a instanceof Object;'],
  ['typeof next to names and strings', 'var b, a = typeof b, c = typeof "s", d = typeof typeof b;'],
  ['void, delete, new, return and throw before operands', 'function f(o) { delete o.p; void 0; if (!o) throw new Error("x"); return -1; }'],
  ['a regex holding / in a class', 'var a = /[/]x[/\\]]/g.test("/x/");'],
  ['a regex with flags before a name', 'var a = /x/gi instanceof RegExp, b = /y/ in { "/y/": 1 };'],
  ['a regex ending in / before /*', 'var a = /x/ /* c */ * 2;'],
  ['a division before //', 'var b = 4, a = b / 2 // c\n;'],
  ['names past ASCII and escapes', 'var é = 1, \\u0061b = 2, ü = é + \\u0061b;'],
  ['a private name and static', 'class K { static #p = 1; static q() { return #p in K; } }'],
  ['a template, tagged and plain', 'var t = (s) => s.raw.join("|"), a = t `x${1}y`, b = `p ${ 2 } q`;'],
  ['async, await, yield and of', 'async function* g(xs) { for await (const x of xs) yield x; } var a = async () => await 1;'],
  ['a label, continue and break', 'L: for (var i = 0; i < 3; i++) { if (i) continue L; else break L; }'],
  ['a line break that ends a statement', 'var a = 1\nvar b = a\n++a\n'],
  ['return before a line break', 'function f() { return\n1; }'],
  ['a GLSL template', 'const glsl = (s, ...v) => s.reduce((a, x, i) => a + x + (i < v.length ? v[i] : ""), ""), t = "float";\nconst fs = glsl`\n  // a comment\n  ${t} x = 1.0; // trailing\n    #define N 4\n  x *= 2.0;\n`;'],
];
const run = (src) => { try { return JSON.stringify(vm.runInNewContext(src + '\n;[typeof a === "undefined" ? null : a, typeof b === "undefined" ? null : b, typeof c === "undefined" ? null : c, typeof d === "undefined" ? null : d]')); } catch (e) { return 'throws ' + e.name; } };
for (const [name, src] of CASES) {
  const got = cross(name, src);
  if (!/glsl|class K|async|<!--|-->/.test(src)) ok(`${name}: the same values when it runs`, run(src) === run(got), { before: run(src), after: run(got), stripped: got });
}
// ---- the app's script, as each page bundles it ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmw-strip-'));
try {
  const head = fs.readFileSync(path.join(ROOT, 'src', 'i18n.js'), 'utf8') + '\n';
  for (const mode of ['test', 'pub']) {
    const out = path.join(tmp, `bundle-${mode}.js`);
    execFileSync(process.execPath, [path.join(ROOT, 'tools', 'bundle.mjs'), '--mode', mode, '--out', out], { cwd: ROOT, stdio: 'pipe' });
    const text = head + fs.readFileSync(out, 'utf8');
    cross(`the app's script (${mode} bundle)`, text);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(fails ? `${fails} of ${n} checks FAILED` : `strip_js against espree and esbuild: ${n} checks passed`);
process.exit(fails ? 1 : 0);
