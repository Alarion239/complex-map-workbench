'use strict';
// The programs the app starts ahead of their first draw (GLR.prestartNames, GLR.prestart, GLR.prestartCarry) are named
// by string, and a name the GL layer's DEFS does not have is skipped without a word, so a renamed program would quietly
// go back to linking in its first frame. Every program name given to them in src/gl/ and src/app/ must be a key of DEFS
// (src/gl/04-programs-resources.js's literal, and the `DEFS.name =` assignments of every file in src/gl/, as
// 06-carry-cull.js's). The test reads:
//   - the quoted names in every array literal in a call's argument list, so `GLR.carryNames(false, true).concat(['regionPKZ'])`
//     and `cond ? ['regionSP'] : ['regionP']` are read;
//   - the quoted names in the array literal a call's bare argument names, when it is a constant (`PRESTART_2D`,
//     `GLR.GLOBE_PROGS`; a name in capitals, defined as `const X = [`, `GLR.X = [` or `X: [`);
//   - the quoted names in the array literals of carryNames's body, the names prestartCarry starts.
// It does not read a quoted string outside an array literal (a condition's operand, `S.height === 're'`), an argument
// that is a variable or a function's parameter, or a name built at run time (`n + 'P'`).
// Run: node test/t_prestart_names.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const defsSrc = read('src/gl/04-programs-resources.js');
const d0 = defsSrc.indexOf('const DEFS = {');
if (d0 < 0) { console.log('FAIL DEFS not found'); process.exit(1); }
// (the keys at DEFS's own indent, four spaces: `name: {`, and the programs added after the literal as `DEFS.name = …`
// in any file of src/gl/)
const glSrcs = fs.readdirSync(path.join(ROOT, 'src/gl')).filter((f) => f.endsWith('.js')).map((f) => read('src/gl/' + f));
const keys = new Set([
  ...defsSrc.slice(d0).split('\n  };')[0].matchAll(/^ {4}(\w+): \{/gm),
  ...glSrcs.flatMap((t) => [...t.matchAll(/^\s*DEFS\.(\w+) =(?!=)/gm)]),
].map((m) => m[1]));

// The arguments of the call whose parenthesis opens at s[open - 1], split at the commas of its own level, with each
// comment blanked. A parenthesis, comma or comment marker inside a quoted string does not count.
function callArguments(s, open) {
  const args = [];
  let depth = 1, quote = '', arg = '';
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      arg += c;
      if (c === '\\') arg += s[++i]; else if (c === quote) quote = '';
    } else if (c === '/' && s[i + 1] === '/') {
      while (i < s.length && s[i] !== '\n') i++;
      arg += '\n';
    } else if (c === '/' && s[i + 1] === '*') {
      i = s.indexOf('*/', i + 2) + 1 || s.length;
      arg += ' ';
    } else if (c === "'" || c === '"' || c === '`') { quote = c; arg += c; }
    else if (c === '(' || c === '[' || c === '{') { depth++; arg += c; }
    else if (c === ')' || c === ']' || c === '}') {
      if (--depth === 0) break;
      arg += c;
    } else if (c === ',' && depth === 1) { args.push(arg); arg = ''; }
    else arg += c;
  }
  args.push(arg);
  return args;
}
const arrayLiterals = (text) => [...text.matchAll(/\[[^\]]*\]/g)].map((m) => m[0]);

const files = [
  ...fs.readdirSync(path.join(ROOT, 'src/gl')).filter((f) => f.endsWith('.js')).map((f) => 'src/gl/' + f),
  ...fs.readdirSync(path.join(ROOT, 'src/app')).filter((f) => f.endsWith('.js')).map((f) => 'src/app/' + f),
];
const sources = files.map((f) => ({ f, s: read(f) }));
// (the array literals that define a constant: `const X = [`, `GLR.X = [` or an object property `X: [`)
function constantLists(name) {
  const re = new RegExp(`(?:\\b(?:const|let|var)\\s+|\\bGLR\\.|[{,]\\s*)${name}\\s*[=:]\\s*(\\[[^\\]]*\\])`, 'g');
  return sources.flatMap(({ f, s }) => [...s.matchAll(re)].map((m) => ({ f, list: m[1] })));
}
let checks = 0, failed = 0;
function checkList(f, list) {
  for (const m of list.matchAll(/'(\w+)'/g)) {
    checks++;
    if (!keys.has(m[1])) { failed++; console.log(`FAIL ${f}: '${m[1]}' is not a program in DEFS`); }
  }
}
const constants = new Set();
for (const { f, s } of sources) {
  for (const call of s.matchAll(/\bprestart(?:Names)?\(/g)) {
    for (const arg of callArguments(s, call.index + call[0].length)) {
      for (const list of arrayLiterals(arg)) checkList(f, list);
      const bare = arg.trim().match(/^(?:GLR\.)?([A-Z][A-Z0-9_]*)$/);
      if (bare) constants.add(bare[1]);
    }
  }
  for (const pc of ['function carryNames('].map((n) => s.indexOf(n)).filter((i) => i >= 0)) {
    let i = s.indexOf('{', pc), depth = 0;
    const b0 = i;
    for (; i < s.length; i++) { if (s[i] === '{') depth++; else if (s[i] === '}' && --depth === 0) break; }
    // (its name lists, the array literals in it)
    for (const list of arrayLiterals(s.slice(b0, i))) checkList(f, list);
  }
}
for (const name of constants) {
  const defs = constantLists(name);
  if (!defs.length) { failed++; console.log(`FAIL ${name} is passed to a prestart call and no array literal defines it`); }
  for (const { f, list } of defs) checkList(f, list);
}
if (keys.size < 20 || checks < 10) { failed++; console.log(`FAIL too few found: ${keys.size} DEFS keys, ${checks} names`); }
console.log(`${checks} checks, ${failed} failed (${keys.size} DEFS keys, ${constants.size} constants)`);
process.exit(failed ? 1 : 0);
