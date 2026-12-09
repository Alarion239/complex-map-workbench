'use strict';
// The app's source files as build.py joins them (issue #20, phase 2), for the tests and tools that read them as text.
// src/app.js, src/gl.js, src/figure.js, src/sound.js, src/construct.js and src/tour.js are kept as ordered parts: src/<name>/wrap.js holds the closure's first and last lines
// around an "// @parts" line, and the parts src/<name>/NN-*.js take that line's place, joined in file name order. The
// joined text is one file's text, the parts' bytes in file name order. tools/src_parts.py does the same for build.py and the Python.
//   const { appText, glText, source, fnText, braced } = require('./src_text');
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '../src');
const PARTS_RE = /^ *\/\/ @parts\b[^\n]*\n/m;   // ([^\n], not ., which stops at the \r of a CRLF checkout)
// the files kept as parts
const SPLIT = ['app.js', 'gl.js', 'figure.js', 'sound.js', 'construct.js', 'tour.js'];

// the parts of a split file ('app.js' -> [.../src/app/01-core.js, ...]) in order, or null for a file kept whole;
// dir: another copy of src/ (a snapshot of an older version holds app.js and gl.js whole)
function parts(file, dir = SRC) {
  const d = path.join(dir, file.replace(/\.js$/, ''));
  if (!fs.existsSync(path.join(d, 'wrap.js'))) return null;
  return fs.readdirSync(d).filter((n) => /^\d\d-.*\.js$/.test(n)).sort().map((n) => path.join(d, n));
}

// What a module file (ES modules, phase 4 of issue #20) carries around its code, which a test that evaluates the text as a
// script must not see: `import ... from '...';` lines (plain, default, `* as`, multi-line, or bare `import '...';`) and
// `export { ... };` lines, each standing at the start of a line, wherever in the file they are (the codemod puts the block
// at the end of a file so that no line number above it changes). Both go; the rest is unchanged: an indented one, or
// `import(` as a call, stays. A file with neither is returned as it is.
const IMPORT_RE = /^import\s*(?:[\w$*{][^;'"]*?\bfrom\s*)?(['"])[^'"\n]+\1[ \t]*;?[ \t]*\r?\n?/gm;
const EXPORT_RE = /^export\s*\{[^}]*\}[ \t]*(?:from\s*['"][^'"\n]+['"][ \t]*)?;?[ \t]*\r?\n?/gm;
function stripEsm(text) {
  return text.replace(IMPORT_RE, '').replace(EXPORT_RE, '');
}

// the text of src/<file>: the file, or a split file's wrap.js with its parts joined in place of the // @parts line. A
// TypeScript file comes without its types (tools/ts_strip.js: the same lines and columns), and src/<x>.js names
// src/<x>.ts where only that exists, as the bundler resolves the modules' './<x>.js' imports.
//   source(file)                      the app's own src/
//   source(file, dir)                 another copy of src/ (a snapshot)
//   source(file, { esm: 'strip' })    without the import lines and export { } lines of a module file (a script's text, for
//                                     vm and new Function); also source(file, dir, { esm: 'strip' })
function source(file, a, b) {
  // (the options are b when it is an object, whatever a is: source(f, undefined, { esm: 'strip' }) too)
  const dir = typeof a === 'string' ? a : SRC, opt = (b && typeof b === 'object' ? b : a && typeof a === 'object' ? a : null) || {};
  const text = joined(file, dir);
  return opt.esm === 'strip' ? stripEsm(text) : text;
}
function joined(file, dir) {
  const p = parts(file, dir);
  if (!p) {
    const ts = /\.js$/.test(file) && !fs.existsSync(path.join(dir, file)) && fs.existsSync(path.join(dir, file.replace(/\.js$/, '.ts'))) ? file.replace(/\.js$/, '.ts') : file;
    const text = fs.readFileSync(path.join(dir, ts), 'utf8');
    return /\.ts$/.test(ts) ? require('../tools/ts_strip').strip(text, ts) : text;
  }
  const wrap = fs.readFileSync(path.join(dir, file.replace(/\.js$/, ''), 'wrap.js'), 'utf8');
  const m = PARTS_RE.exec(wrap);
  if (!m) throw new Error(`${file}: wrap.js has no // @parts line`);
  return wrap.slice(0, m.index) + p.map((f) => fs.readFileSync(f, 'utf8')).join('') + wrap.slice(m.index + m[0].length);
}

// the text from `at` (an index of text) to the brace that closes the first one after it (braces inside strings must balance)
function braced(text, at, what) {
  let d = 0;
  for (let k = text.indexOf('{', at); k < text.length; k++) { const c = text[k]; if (c === '{') d++; else if (c === '}' && --d === 0) return text.slice(at, k + 1); }
  throw new Error('unbalanced ' + what);
}
// a function of text by its name: from `function name(` to its closing brace. It is found as the app's closures nest it, behind
// opts.indent (two spaces); { indent: '' } finds it at any depth. Its body opens at the `) {` that ends the parameters, so a
// default `o = {}` does not start it. A name that is not there, or whose braces do not balance, throws; { soft: true } gives ''
// for it instead, for a test that checks the text with a regex.
function fnText(text, name, opts = {}) {
  const i = text.indexOf(`${opts.indent === undefined ? '  ' : opts.indent}function ${name}(`);
  try {
    if (i < 0) throw new Error('no function ' + name);
    const open = text.indexOf(') {', i) + 2;
    if (open < 2) throw new Error('no body for ' + name);
    return text.slice(i, open) + braced(text, open, name);
  } catch (e) {
    if (opts.soft) return '';
    throw e;
  }
}

// a split module for a unit test: its joined text run as a script in this context (its import and export lines dropped),
// once per process, and its top-level name's value; node sees src/<file>, a stand-in, without it
//   const { Tour } = loadSplit('tour.js', 'Tour');
const loaded = new Map();
function loadSplit(file, name) {
  if (!loaded.has(file)) {
    require('vm').runInThisContext(`${source(file, { esm: 'strip' })}\n;globalThis[${JSON.stringify(name)}] = ${name};`, { filename: file });
    loaded.set(file, globalThis[name]);
  }
  return { [name]: loaded.get(file) };
}

module.exports = { SRC, SPLIT, PARTS_RE, parts, source, stripEsm, braced, fnText, loadSplit, appText: () => source('app.js'), glText: () => source('gl.js') };
