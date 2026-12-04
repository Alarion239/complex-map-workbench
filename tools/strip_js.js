'use strict';
// The published script without its comments and spare whitespace (#2012): every gap between two tokens (whitespace and
// comments only) becomes one line break when it holds one; else nothing where the two tokens read the same touching
// (apart()), and one space where they would not. The tokens are the parser's own (acorn, so a regex, a string and a
// template literal are tokens like any other, their text kept byte for byte), and a line break stays wherever there was
// one, so automatic semicolon insertion and every line of the program are as they were. The one change inside a token:
// the strings of a GLSL template (glsl`…`, src/glsl.js; glsl2`…` and so on as a bundler renames the tag) lose each
// line's `//` comment (#2037) and the indentation of each line after a line break. strip() checks its own output: the
// same tokens, a GLSL template's strings stripped so, each token with a line break before it exactly where the input
// had one, and no more `</script` or `<!--` than the input (where two tokens meet, either would end or upset the page's
// script element); anything else throws, and the build stops.
//   node tools/strip_js.js < in.js > out.js
const acorn = require('acorn');
const OPTS = { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true };
const BREAK = /[\n\r\u2028\u2029]/;
// a character that can continue a name, a keyword or a number (an escape's backslash, # of a private name, and any
// character past ASCII, which a name may hold)
const WORD = /[\w$\\#\u0080-\uffff]/;
// whether two tokens, the text a and then b (a of acorn's type ta), need a space between them: touching, they would read
// as other tokens (two names or numbers run together, + + as ++, a regex's flags, a number's fraction, a comment opened
// by / and / or *) or put a `<!--`, `-->` or `</` into the page's script element
function apart(a, b, ta) {
  const x = a[a.length - 1], y = b[0];
  if (WORD.test(x) && WORD.test(y)) return true;
  if ((x === '+' || x === '-') && y === x) return true;
  if (x === '/' && (y === '/' || y === '*')) return true;
  if (ta === 'regexp' && WORD.test(y)) return true;
  if (ta === 'num' && y === '.') return true;
  if (x === '<' && (y === '!' || y === '/')) return true;
  if (x === '-' && y === '>') return true;
  return false;
}
// the program's tokens: [start, end, type] of each, from a full parse (the tokenizer alone can misread / as a regex), and
// the strings of its GLSL templates: start -> whether it is the template's last
function parse(text) {
  const toks = [], glsl = new Map();
  const ast = acorn.parse(text, Object.assign({ onToken: (t) => { if (t.type !== acorn.tokTypes.eof) toks.push([t.start, t.end, t.type.label]); } }, OPTS));
  const walk = (n) => {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'TaggedTemplateExpression' && n.tag.type === 'Identifier' && /^glsl\d*$/.test(n.tag.name)) for (const q of n.quasi.quasis) glsl.set(q.start, q.tail);
    for (const k in n) {
      const v = n[k];
      if (Array.isArray(v)) { for (const x of v) walk(x); } else if (v && typeof v.type === 'string') walk(v);
    }
  };
  walk(ast);
  return { toks, glsl };
}
// a GLSL template's string (its raw text) without its comments and indentation: each line's `//` to the line's end goes,
// with the spaces before it, and each line after a line break loses its leading spaces and tabs (GLSL reads any run of
// them as one gap, and a directive's # may follow them); the line breaks stay. Kept as written: the string's first line
// (it may continue a line a value ${…} began), a line after one that ends in a backslash (the template's string, or the
// GLSL's line splice, joins the two, and its spaces part their tokens), the last line of a string the template continues
// after (the comment runs on into the value ${…} that follows), a comment that ends in a backslash (in a template it
// joins the next line to it), and a line whose text before its comment ends in a backslash (without the comment and the
// spaces before it, the backslash would end the line and join the next one to it)
function stripGlsl(raw, last) {
  const lines = raw.split('\n');
  return lines.map((l, i) => {
    if (i > 0 && !/\\$/.test(lines[i - 1])) l = l.replace(/^[ \t]+/, '');
    const k = l.indexOf('//');
    if (k < 0 || (i === lines.length - 1 && !last) || /\\$/.test(l)) return l;
    const before = l.slice(0, k).replace(/[ \t]+$/, '');
    return /\\$/.test(before) ? l : before;
  }).join('\n');
}
const textOf = (text, [a, b], glsl) => (glsl.has(a) ? stripGlsl(text.slice(a, b), glsl.get(a)) : text.slice(a, b));
// each token's text, a GLSL template's strings stripped, with '\n' before it when a line break precedes it (the parse's
// view of the program)
function shape(text) {
  const { toks, glsl } = parse(text);
  return toks.map((t, i) => (i && BREAK.test(text.slice(toks[i - 1][1], t[0])) ? '\n' : '') + textOf(text, t, glsl));
}
function strip(text) {
  const { toks, glsl } = parse(text);
  let out = '', prev = null;
  for (let i = 0; i < toks.length; i++) {
    const t = textOf(text, toks[i], glsl), gap = i ? text.slice(toks[i - 1][1], toks[i][0]) : '';
    if (gap && BREAK.test(gap)) out += '\n';
    else if (gap && apart(prev, t, toks[i - 1][2])) out += ' ';
    out += t;
    prev = t;
  }
  verify(text, out);
  return out + '\n';
}
const TAGS = /<\/script|<!--/gi;
// throws unless `after` is `before`'s program: the same tokens, a GLSL template's strings stripped, a line break before
// each exactly where `before` has one, and no more `</script` or `<!--` than `before`
function verify(before, after) {
  const was = shape(before), now = shape(after);
  let at = was.findIndex((t, i) => t !== now[i]);
  if (at < 0 && was.length !== now.length) at = Math.min(was.length, now.length);
  if (at >= 0) throw new Error(`strip_js: the stripped script's tokens differ at token ${at}: ${JSON.stringify(was[at])} became ${JSON.stringify(now[at])}`);
  const n = (s) => (s.match(TAGS) || []).length;
  if (n(after) > n(before)) throw new Error(`strip_js: the stripped script holds ${n(after)} of </script or <!--, the script ${n(before)}`);
}
module.exports = { strip, verify, stripGlsl, apart };
if (require.main === module) {
  let s = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { s += d; });
  process.stdin.on('end', () => { process.stdout.write(strip(s)); });
}
