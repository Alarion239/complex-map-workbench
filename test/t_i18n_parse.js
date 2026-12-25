// node test/t_i18n_parse.js : the Russian names in the parser change no formula. Every string literal of the sources
// and the tests (the catalog's examples and presets, the tour, the examples menu, every test formula), every catalog
// step's TeX and menu TeX, and the TeX the parser prints back, parse to the same tree in the base parser
// (notes/gate-morph-zp-r1/src) and in src/parse.js, in English and in Russian; inputs the base refuses get the same
// English message. Then the Russian spellings evaluate as the English ones.
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASE = require('../ci/snapshots').snapshotDir('notes/gate-morph-zp-r1');   // (missing: says to run ci/snapshots.js)
function load(dir, files, lang) {
  const ctx = { console, performance: { now: () => 0 }, setTimeout, clearTimeout, Intl };
  vm.createContext(ctx);
  const NAMES = { cx: 'CX', symbolic: 'Symbolic', parse: 'Expr', derivs: 'Derivs', natpaths: 'NatPaths', sheets: 'Sheets', formulasteps: 'FormulaSteps', funcs: 'Funcs' };
  for (const f of files) {
    const p = path.join(dir, f + '.js');
    vm.runInContext(require('./src_text').source(f + '.js', dir, { esm: 'strip' }) + (NAMES[f] ? `\n;globalThis.${NAMES[f]} = ${NAMES[f]};` : ''), ctx, { filename: p });
    if (f === 'i18n_ru' && lang) vm.runInContext(`I18N._setLang(${JSON.stringify(lang)})`, ctx);
  }
  return ctx;
}
const base = load(BASE, ['cx', 'parse', 'funcs']);
const en = load(path.join(ROOT, 'src'), ['i18n', 'i18n_ru', 'cx', 'symbolic', 'parse', 'derivs', 'natpaths', 'sheets', 'formulasteps', 'funcs'], null);
const ru = load(path.join(ROOT, 'src'), ['i18n', 'i18n_ru', 'cx', 'symbolic', 'parse', 'derivs', 'natpaths', 'sheets', 'formulasteps', 'funcs'], 'ru');
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; if (fails < 40) console.log('FAIL', msg); } };

// the corpus: every string literal in the sources and tests
const corpus = new Set();
const files = [];
const walk = (d) => { for (const n of fs.readdirSync(d)) { const p = path.join(d, n); const st = fs.statSync(p); if (st.isDirectory()) { if (!/_cdp$|node_modules|shots|fixtures/.test(n)) walk(p); } else if (/\.(js|html)$/.test(n) && st.size < 2e6 && !/^i18n_ru\.js$/.test(n)) files.push(p); } };
walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'test')); walk(BASE);
for (const f of files) {
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\$]|\\.|\$(?!\{))*)`/g)) {
    const raw = m[0];
    if (raw.length > 400) continue;
    try { const v = vm.runInNewContext(raw); if (typeof v === 'string' && v.trim() && v.length < 300) corpus.add(v); } catch (e) { /* not a plain literal */ }
  }
}
// the catalog: menu TeX, each step's TeX with its defaults, domains
for (const d of Object.values(base.Funcs.DEFS)) {
  corpus.add(d.menuTex);
  const b = base.Funcs.build({ type: d.id, params: base.Funcs.defaults(d.id) });
  if (b && !b.error && typeof b.tex === 'function') { try { corpus.add(b.tex({ s: 'z', p: 4 }).s); corpus.add(b.tex({ s: '(z+1)', p: 4 }).s); } catch (e) { /* d/dz needs a chain */ } }
  if (b && b.domain) corpus.add(b.domain('z'));
}
const tree = (E, s, o) => { try { return JSON.stringify(E.parse(s, o)); } catch (e) { return 'ERR ' + e.message + ' @' + e.pos; } };
// a refused formula that the current code parses is written with a Russian form: a Russian name as a whole word, a decimal comma, or
// a Russian connective; or a Russian name at the start of a run of letters ("three" reads tanh(r e e), "she" sinh(e)), which counts
// when the base reads the same literal with the name spelled in English ("tanhree") as the current code reads it
const RU_NAME = { tg: 'tan', ctg: 'cot', cth: 'coth', sh: 'sinh', ch: 'cosh', th: 'tanh', arctg: 'arctan', arsh: 'asinh', arch: 'acosh', arth: 'atanh', cosec: 'csc', Ln: 'log' };
const RU_WORD = /\b(tg|ctg|cth|sh|ch|th|arctg|arsh|arch|arth|cosec|Ln)\b|\{,\}|\\text\{(или|и|не)\}/;
const inEnglish = (s) => s.replace(/(^|[^A-Za-z])(arctg|arsh|arch|arth|cosec|ctg|cth|tg|sh|ch|th|Ln)/g, (m, before, name) => before + RU_NAME[name]);
const ruExplains = (s, o, now) => RU_WORD.test(s) || (inEnglish(s) !== s && !now.startsWith('ERR') && tree(base.Expr, inEnglish(s), o) === now);
let parsed = 0, refused = 0;
const newly = new Set();   // refused by the base, parsed by the current code: written with a Russian form
const round = new Set();
for (const s of corpus) {
  for (const o of [undefined, { allowRel: true }]) {
    const a = tree(base.Expr, s, o), b = tree(en.Expr, s, o), c = tree(ru.Expr, s, o);
    if (a.startsWith('ERR')) {
      refused++;
      // a refused formula keeps its English message, unless it is written with a Russian form and parses
      const ruForm = ruExplains(s, o, b);
      // (issue #4: Γ, ζ, ψ; issue #5: sums, products, n!, binom; issue #6: iter: new syntax, so their messages are new too)
      const special = /Γ|ζ|\\Gamma|\\zeta|Gamma|gamma|zeta|digamma|\\psi|\\sum|\\prod|[Σ∑∏]|\\binom|\b(?:sum|prod|binom|iter)\s*\(|\\operatorname\{iter\}|[\w)}]!/.test(s);
      ok(b === a || (ruForm && !b.startsWith('ERR')) || special, `English message for ${JSON.stringify(s)}: base ${a}, now ${b}${inEnglish(s) !== s ? `; its Russian name spelled in English, ${JSON.stringify(inEnglish(s))}, reads ${tree(base.Expr, inEnglish(s), o)} in the base` : ''}`);
      if (ruForm && !b.startsWith('ERR')) newly.add(s);
      ok(c.startsWith('ERR') === b.startsWith('ERR') && (!b.startsWith('ERR') || c === tree(ru.Expr, s, o)), `Russian refuses what English refuses: ${JSON.stringify(s)}: ${c}`);
    } else {
      parsed++;
      ok(b === a, `same tree in English for ${JSON.stringify(s)}`);
      ok(c === a, `same tree in Russian for ${JSON.stringify(s)}`);
      try { round.add(base.Expr.toTex(base.Expr.parse(s, o)).s); } catch (e) { /* toTex of a bare boolean */ }
    }
  }
}
// the TeX the parser prints back (what the app writes into captions and copies)
for (const s of round) for (const o of [undefined, { allowRel: true }]) {
  const a = tree(base.Expr, s, o), b = tree(en.Expr, s, o);
  ok(b === a, `printed TeX ${JSON.stringify(s)}`);
}
// a plain word that starts with a Russian name is no formula of the tests, and is no failure: the base refuses it, the current code reads
// its Russian name and what follows as arguments, and that is the base's reading of the name spelled in English (#3798)
for (const w of ['three', 'there', 'she', 'charge', 'cherry', 'thr', 'tgx', 'shx', 'chx', 'thx']) {
  const a = tree(base.Expr, w), b = tree(en.Expr, w);
  ok(a.startsWith('ERR') && !b.startsWith('ERR') && !RU_WORD.test(w) && ruExplains(w, undefined, b), `${JSON.stringify(w)}: refused by the base, read now through its Russian name, as ${JSON.stringify(inEnglish(w))} reads in the base`);
}
// and a reading that is not the English spelling's is still caught: a changed tree, and a word the current code refuses like the base
ok(!ruExplains('three', undefined, tree(en.Expr, 'x')), 'a changed reading of "three" is not explained by its Russian name');
ok(!ruExplains('this', undefined, tree(en.Expr, 'this')), '"this" (refused now as in the base) is not explained by a Russian name');
ok(!ruExplains('four', undefined, tree(en.Expr, '2')), 'a word with no Russian name is not explained by one');
console.log('refused by the base, read now (Russian forms):', [...newly].map((x) => JSON.stringify(x)).join(' '));
ok(parsed > 800 && refused > 1000, `corpus: ${corpus.size} literals, ${parsed} parses, ${refused} refusals, ${round.size} printed`);
// the Russian spellings, in either language, evaluate as the English ones
const C = en.CX.C, z0 = C(0.3, 0.7);
const val = (E, s, o) => en.CX.fmt(E.compile(E.parse(s, o))(z0), 9);
const pairs = [['tg z', 'tan z'], ['ctg z', 'cot z'], ['sh z', 'sinh z'], ['ch z', 'cosh z'], ['th z', 'tanh z'], ['cth z', 'coth z'],
  ['arctg z', 'arctan z'], ['arsh z', 'asinh z'], ['arch(z+2)', 'acosh(z+2)'], ['arth z', 'atanh z'], ['cosec z', 'csc z'], ['Ln z', 'log z'],
  ['\\tg z', '\\tan z'], ['\\sh^2 z-\\ch^2 z', '-1'], ['\\operatorname{arsh} z', '\\operatorname{arsinh} z'], ['\\operatorname{Ln}(z+1)', '\\log(z+1)'],
  ['\\arctg\\frac{z}{2}', '\\arctan\\frac{z}{2}'], ['0{,}25z^{1{,}5}', '0.25z^{1.5}']];
for (const [a, b] of pairs) for (const E of [en.Expr, ru.Expr]) {
  try { ok(val(E, a) === val(base.Expr, b), `${a} = ${b}`); } catch (e) { ok(false, `${a}: ${e.message}`); }
}
// an unfinished formula in Russian notation: in Russian the message of the pass that read the Russian forms (not
// "unknown symbol t"); in English the base's message, as before
const errOf = (E, s, o) => { try { E.parse(s, o); return null; } catch (e) { return e.message; } };
for (const [s, want, o] of [['tg(z', 'Ожидалось «)»'], ['\\tg', 'После tg не хватает выражения'],
  ['\\operatorname{tg}', 'После tg не хватает выражения'], ['Ln(', 'Выражение не закончено'], ['0{,}5+', 'Выражение не закончено'],
  ['|z|<1 \\text{или}', 'Выражение не закончено', { allowRel: true }], ['sh(z', 'Ожидалось «)»']]) {
  ok(errOf(ru.Expr, s, o) === want, `Russian message for ${JSON.stringify(s)}: ${errOf(ru.Expr, s, o)}`);
  ok(errOf(en.Expr, s, o) === errOf(base.Expr, s, o), `English message for ${JSON.stringify(s)}: ${errOf(en.Expr, s, o)}`);
}
ok(tree(ru.Expr, 'cosecot z') === tree(base.Expr, 'cosecot z'), 'cosecot z reads as in the base, in Russian');
console.log(fails ? `${fails} of ${checks} checks FAILED` : `all ${checks} checks pass (${corpus.size} literals, ${parsed} parse, ${refused} refused, ${round.size} printed back)`);
process.exit(fails ? 1 : 0);
