// ci/glsl_inline.js and ci/fxc_size.js's --ref check (issue #1545), on fixtures whose counts are known by hand:
// (a) a stage's inlined size is its functions' own texts, each once per copy, from main;
// (b) the copies of each function, with the stage's #if, #ifdef, #elif and #else resolved first: a branch the
//     preprocessor drops is not counted;
// (c) the loops flagged: a constant trip bound (a literal, a #define, a const) whose body reaches the chain; not one
//     guarded by a uniform, nor one that calls no chain function;
// (d) the preprocessor's rules (defined, an undefined name is 0, #undef, nesting) and its errors;
// (e) --ref: a program whose inlined size doubled is caught, so is a new one over 100 KB; an unchanged one, a new one
//     under 100 KB and growth under the limits are not. A program only this walk linked, of a name and a key the
//     reference's walk linked too, is listed apart and never failed;
// (f) the ids: the variants of an inverse program that share GLR.profile()'s 40 characters of key, and one chain key in
//     two scenes, are told apart; sources that share an id are one program at the larger size of each stage;
// (g) a stage is sized without the inverse program's SwiftShader-only define;
// (h) expanded(): a stage's tokens with every macro expanded as the compiler's preprocessor does (object-like, function-like
//     with nested uses and parentheses in an argument, in the branch of #ifdef, #ifndef and #else taken), a name that only
//     holds a macro's name, a function-like macro's name with no arguments and a macro's own name in its expansion left
//     as they are; one layout's and another's, and a comment's, the same; a use that runs onto the next line refused.
// Run: node test/t_fxc_size.js
const { preprocess, inline, expanded } = require('../ci/glsl_inline.js');
const { compare, programs, report, LIMITS } = require('../ci/fxc_size.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

// (a) three functions written out: main once, f once, g twice
{
  const G = 'float g(float x) { return x * 2.0; }', F = 'float f(float x) { return g(x) + g(x + 1.0); }', M = 'void main() { gl_FragColor = vec4(f(1.0)); }';
  const r = inline(['precision highp float;', G, '// g(1.0) in a comment is no call', F, M].join('\n'));
  eq(r.size, M.length + F.length + 2 * G.length, '(a) the inlined size is main, f and g twice');
  eq([...r.copies], [['main', 1], ['f', 1], ['g', 2]], '(a) copies');
}

// (b), (c): the copies of a stage with conditionals and loops, counted by hand
const STAGE = `#version 300 es
precision highp float;
#define N_STEPS 4
#define USE_EXTRA 1
const int K = 3;
uniform int uNoUnroll;
out vec4 o;
vec2 cdiv(vec2 a, vec2 b) { return vec2(dot(a, b), a.y * b.x - a.x * b.y) / dot(b, b); }
vec2 carg2(vec2 a) { return vec2(atan(a.y, a.x), 0.0); }
vec2 cxs1_f(vec2 z) { return cdiv(z, carg2(z)) + cdiv(z, z); }
vec2 chainRange(vec2 z, int a, int b) { return cxs1_f(cxs1_f(z)); }
#if USE_EXTRA && N_STEPS >= 4
vec2 extra(vec2 z) { return cdiv(z, z); }
#else
vec2 extra(vec2 z) { return chainRange(chainRange(chainRange(z, 0, 1), 0, 1), 0, 1); }
#endif
#ifdef MISSING
vec2 never(vec2 z) { return chainRange(z, 0, 1); }
#endif
void main() {
  vec2 z = gl_FragCoord.xy;
  for (int i = 0; i < N_STEPS; i++) z = chainRange(z, 0, 1);
  for (int i = 0; i < max(K, uNoUnroll); i++) { z = chainRange(z, 0, 1); }
  for (int i = 1; i <= K; i++) z = extra(z);
  /* chainRange(z, 0, 1) in a comment */
  z = extra(z);
  o = vec4(z, 0.0, 1.0);
}
`;
{
  const r = inline(STAGE);
  // main: chainRange 2 (one in each of two loops), extra 2; chainRange: cxs1_f 2 each; cxs1_f: cdiv 2, carg2 1 each;
  // extra: cdiv 1 each
  eq([...r.copies].sort(), [['carg2', 4], ['cdiv', 10], ['chainRange', 2], ['cxs1_f', 4], ['extra', 2], ['main', 1]], '(b) copies, with #if resolved');
  let sum = 0;
  for (const [fn, k] of r.copies) sum += k * r.own.get(fn);
  eq(r.size, sum, '(b) the inlined size is the sum of copies × own size');
  eq(r.loops.map((l) => [l.fn, l.bound, l.trip, l.copies, l.chain]), [['main', 'i < N_STEPS', 4, 1, ['chainRange']]], '(c) the one loop flagged');
  ok(r.loops[0].size > r.own.get('chainRange'), '(c) one trip holds the inlined chain');
}

// (d) the preprocessor
{
  const text = (src) => preprocess(src).text.split('\n').filter((l) => l.trim()).join(' ');
  eq(text('#define A 2\n#if A >= 2 && defined(A) && !defined(B)\nyes\n#else\nno\n#endif'), 'yes', '(d) #if with defined');
  eq(text('#if UNDEFINED\nno\n#elif 1\nyes\n#else\nno\n#endif'), 'yes', '(d) an undefined name is 0; #elif');
  eq(text('#define A\n#undef A\n#ifdef A\nno\n#endif\n#ifndef A\nyes\n#endif'), 'yes', '(d) #undef');
  eq(text('#if 0\n#if 1\nno\n#endif\n#elif 1\nyes\n#endif'), 'yes', '(d) an #if inside a dropped branch');
  eq(text('#if 1\nyes\n#elif (unsupported / 2)\nno\n#endif'), 'yes', '(d) an #elif after a branch taken is not evaluated');
  eq([...preprocess('#define N 3\n#define F(x) (x)').defines], [['N', '3'], ['F', null]], '(d) the defines');
  const throws = (src) => { try { preprocess(src); return false; } catch (e) { return true; } };
  ok(throws('#if 1\nx'), '(d) #if without #endif throws');
  ok(throws('#endif'), '(d) #endif without #if throws');
  ok(throws('#if 4 / 2\n#endif'), '(d) an #if it cannot evaluate throws');
}

// (e) --ref: the same program with its heavy function called twice instead of once
{
  const heavy = `float heavy(float x) {\n${'  x = x * 1.0001 + sin(x);\n'.repeat(1800)}  return x;\n}\n`;
  const prog = (calls) => `precision highp float;\n${heavy}void main() { float x = 1.0;${' x = heavy(x);'.repeat(calls)} gl_FragColor = vec4(x); }\n`;
  const row = (id, size, name = id, key = id) => ({ id, name, key, scene: 'fixture', vs: { size: 100 }, fs: { size } });
  const once = inline(prog(1)).size, twice = inline(prog(2)).size;
  const failed = (head, ref) => compare(head, ref).fails.map((f) => [f.id, f.stage, f.now, f.was]);
  ok(once > LIMITS.GROW_KB * 1024 && twice > 1.9 * once, `(e) the fixture: ${once} characters once, ${twice} twice`);
  eq(failed([row('p', twice)], [row('p', once)]), [['p', 'fs', twice, once]], '(e) a doubled program is caught');
  eq(failed([row('p', once)], [row('p', once)]), [], '(e) an unchanged program passes');
  eq(failed([row('p', once), row('q', 101 * 1024)], [row('p', once)]), [['q', 'fs', 101 * 1024, null]], '(e) a new program over 100 KB is caught');
  eq(failed([row('p', once), row('q', 99 * 1024)], [row('p', once)]), [], '(e) a new program under 100 KB passes');
  eq(failed([row('p', 30 * 1024)], [row('p', 15 * 1024)]), [], '(e) growth of a program under 40 KB passes');
  eq(failed([row('p', 1.15 * once)], [row('p', once)]), [], '(e) growth under 20 % passes');
  // (r: the name of p, the key of q, both linked by the reference's walk; s: a key that walk never linked)
  const v = compare([row('p', once), row('r', 300 * 1024, 'p', 'q'), row('s', 300 * 1024, 'p', 's')], [row('p', once), row('q', once)]);
  eq([v.fails.map((f) => f.id), v.walk.map((p) => p.id)], [['s'], ['r']], '(e) a program only this walk linked is listed apart; a new key fails');
}

// (f) the ids, from links as the walk records them
{
  const stageOf = (head) => `${head}\nvoid main() { o = vec4(0.0); }\n`;
  const link = (step, fs, key = 'inv|["inv2",[["AFF","SIN","AFF","EXP","AFF"]]]') => ({ step, name: 'inv', mode: 0, key, inv: true, vs: 'void main() { gl_Position = vec4(0.0); }', fs });
  const plain = stageOf('const int IX_B = 5;'), carried = stageOf('#define IX_CARRY 1\nconst int IX_B = 5;'), b3 = stageOf('const int IX_B = 3;');
  const longer = 'const int IX_B = 3;\nfloat pad() { return 1.0; }\nvoid main() { o = vec4(pad()); }\n';
  const P = programs([link('typed f: glide', carried), link('typed f: glide', plain), link('typed f: globe', b3), link('typed f: back', longer),
    link('typed g: glide', plain), link('typed g: glide', plain)]);
  const ids = P.map((p) => p.id).sort();
  const base = 'inv|m0|inv|["inv2",[["AFF","SIN","AFF","EXP","AFF"]]]';
  eq(ids, [`${base}|B3 @ typed f`, `${base}|B5 @ typed f`, `${base}|B5 @ typed g`, `${base}|carry,B5 @ typed f`], '(f) one id per variant and scene');
  const f3 = P.find((p) => p.id === `${base}|B3 @ typed f`), g5 = P.find((p) => p.id === `${base}|B5 @ typed g`);
  eq([f3.sources, f3.links, f3.fs.size, g5.sources, g5.links], [2, 2, inline(longer).size, 1, 2], '(f) two sources of one id: one program, the larger; one source linked twice: one source');
}

// (i) the lean (IX_LEAN) variant of a carried inverse program: its own id, held to its full variant's size
{
  const stageOf = (head) => `${head}\nvoid main() { o = vec4(0.0); }\n`;
  const key = 'inv|["inv2",[["AFF","SIN","AFF","EXP","AFF"]]]';
  const link = (fs) => ({ step: 'typed f: glide', name: 'inv', mode: 0, key, inv: true, vs: 'void main() { gl_Position = vec4(0.0); }', fs });
  const P = programs([link(stageOf('#define IX_CARRY 1\nconst int IX_B = 5;')), link(stageOf('#define IX_CARRY 1\n#define IX_LEAN 1\nconst int IX_B = 5;'))]);
  const base = `inv|m0|${key}`;
  eq(P.map((p) => p.id).sort(), [`${base}|carry,B5 @ typed f`, `${base}|carry,lean,B5 @ typed f`], '(i) the lean variant is a program of its own');
  const row = (id, size, variant) => ({ id, name: 'inv', key: 'k', variant, scene: 'fixture', vs: { size: 100 }, fs: { size } });
  const full = row('inv|k|carry,B5 @ s', 60 * 1024, 'carry,B5');
  const lean = (size) => row('inv|k|carry,lean,B5 @ s', size, 'carry,lean,B5');
  const run = (head, ref) => { const c = compare(head, ref); return [c.fails.map((f) => [f.id, f.stage, f.now, f.was]), c.walk.length]; };
  eq(run([lean(56 * 1024)], [full]), [[], 0], '(i) a lean program smaller than its full variant passes, and is not listed apart as only this walk\'s');
  eq(run([lean(75 * 1024)], [full]), [[['inv|k|carry,lean,B5 @ s', 'fs', 75 * 1024, 60 * 1024]], 0], '(i) a lean program over 40 KB and 20 % above its full variant fails');
}

// (j) the lazy-shaded (IX_LAZY, #3998) variant of a carried inverse program: sources that differ by that define alone are two programs, each its own
// id, not one at the larger size; its size is held to the eager program's of the same id, as a lean program's is to its full variant's
{
  const stageOf = (head) => `${head}\nvoid main() { o = vec4(0.0); }\n`;
  const key = 'inv|["inv2",[["AFF","SIN","AFF","EXP","AFF"]]]';
  const link = (fs) => ({ step: 'typed f: glide', name: 'inv', mode: 0, key, inv: true, vs: 'void main() { gl_Position = vec4(0.0); }', fs });
  const eager = stageOf('#define IX_CARRY 1\n#define IX_WHOLE 1\nconst int IX_B = 5;'), lazy = stageOf('#define IX_CARRY 1\n#define IX_LAZY 1\n#define IX_WHOLE 1\nconst int IX_B = 5;');
  const P = programs([link(eager), link(lazy)]);
  const base = `inv|m0|${key}`;
  eq(P.map((p) => p.id).sort(), [`${base}|carry,whole,B5 @ typed f`, `${base}|carry,whole,lazy,B5 @ typed f`], '(j) the lazy variant is a program of its own: two ids, not one');
  eq(P.map((p) => p.sources), [1, 1], '(j) each id holds its own source, not the larger of both');
  const row = (id, size, variant) => ({ id, name: 'inv', key: 'k', variant, scene: 'fixture', vs: { size: 100 }, fs: { size } });
  const full = row('inv|k|carry,whole,B5 @ s', 60 * 1024, 'carry,whole,B5');
  const lz = (size) => row('inv|k|carry,whole,lazy,B5 @ s', size, 'carry,whole,lazy,B5');
  const run = (head, ref) => { const c = compare(head, ref); return [c.fails.map((f) => [f.id, f.stage, f.now, f.was]), c.walk.length]; };
  eq(run([lz(61 * 1024)], [full]), [[], 0], '(j) a lazy program a little above its eager twin passes, and is not listed apart as only this walk\'s or new');
  eq(run([lz(75 * 1024)], [full]), [[['inv|k|carry,whole,lazy,B5 @ s', 'fs', 75 * 1024, 60 * 1024]], 0], '(j) a lazy program over 40 KB and 20 % above its eager twin fails');
}

// (k) the report lists the lazy programs each against its eager program (the reference's, else this build's)
{
  const row = (id, size, variant) => ({ id, name: 'inv', mode: 0, key: 'k', variant, scene: 'fixture', vs: { size: 100, src: 10, top: [], loops: [] }, fs: { size, src: 10, top: [], loops: [] } });
  const eager = row('inv|k|carry,whole,B5 @ s', 60 * 1024, 'carry,whole,B5'), lazy = row('inv|k|carry,whole,lazy,B5 @ s', 61 * 1024, 'carry,whole,lazy,B5');
  const mk = (programs) => ({ renderer: 'x', programs, links: [], steps: [], ms: 1, at: 1, memory: { peak: 1, start: 1 } });
  const text = report(mk([eager, lazy]), { sha: '0123456789abcdef', programs: [eager] }, { fails: [], walk: [] });
  ok((/The lazy \(IX_LAZY\) programs this walk linked, the 1 largest/.test(text)) && text.includes('| 60.0 | 61.0 | +1.7 % |'), '(k) the lazy table names its eager program\'s size and the change');
}

// (g) a stage is sized as Direct3D 11 gets it: without the inverse program's SwiftShader-only define (IX_CHAIN3_CALLS),
//     which a walk on SwiftShader picks up
{
  const body = 'const int IX_B = 5;\nfloat c(float x) { return x * x; }\n#ifdef IX_CHAIN3_CALLS\nfloat t(float x) { return c(x) + c(x + 1.0) + c(x + 2.0); }\n' +
    '#else\nfloat t(float x) { float s = 0.0; for (int k = 0; k < 3 * uOne; k++) s += c(x + float(k)); return s; }\n#endif\nvoid main() { o = vec4(t(1.0)); }\n';
  const link = (fs) => ({ step: 'typed f: glide', name: 'inv', mode: 0, key: 'inv|k', inv: true, vs: 'void main() { gl_Position = vec4(0.0); }', fs });
  const [sw] = programs([link('#define IX_CHAIN3_CALLS 1\n' + body)]), [gpu] = programs([link(body)]);
  eq([sw.fs.size, sw.fs.top.find((t) => t[0] === 'c')[1]], [gpu.fs.size, 1], '(g) the SwiftShader-only define is left out: c once, as without it');
}

// (h) expanded()
{
  const X = (src) => { try { return expanded(src); } catch (e) { return 'threw: ' + e.message; } };
  eq(X('#define B 3\nfloat f = B * 2.0;'), 'float f = 3 * 2.0 ;', '(h) an object-like macro');
  eq(X('#define B 3\n#define A(x, y) (x + y)\nfloat f = A(B, A((1 + 2), 3));'), 'float f = ( 3 + ( ( 1 + 2 ) + 3 ) ) ;',
    '(h) a function-like macro, its arguments expanded, a nested use and parentheses in an argument');
  const IFS = '#ifdef ON\n#define V 1\n#else\n#define V 2\n#endif\n'
    + '#ifndef ON\n#define W 3\n#else\n#define W 4\n#endif\nint a = V + W;';
  eq(X('#define ON\n' + IFS), 'int a = 1 + 4 ;', '(h) #ifdef and #ifndef with ON defined: the branches taken define V 1 and W 4');
  eq(X(IFS), 'int a = 2 + 3 ;', '(h) the same without ON: the #else branches');
  eq(X('#define B 3\n#define A(x) x\nfloat B2 = aB + B_x + B; float A = 1.0;'), 'float B2 = aB + B_x + 3 ; float A = 1.0 ;',
    '(h) a name that only holds a macro\'s name, and a function-like macro\'s name with no arguments, are left as they are');
  eq(X('#define E(i)\n#define X X + 1\nint a = X; E(q) int b;'), 'int a = X + 1 ; int b ;',
    '(h) an empty macro, and a macro\'s own name in its expansion');
  const READ = '#define IX_READ(i) i >= nb || T < 1.0 / 255.0\n'
    + '#define IX_TAIL nb > 0 && T >= 1.0 / 255.0 && (ixTr < 1.0 || ixTailInf)\n';
  eq(X(READ + 'if (IX_READ(i)) break;\nif (IX_TAIL) { C = c; }'),
    X('if (i >= nb || T < 1.0 / 255.0) break;\nif (nb > 0 && T >= 1.0 / 255.0 && (ixTr < 1.0 || ixTailInf)) { C = c; }'),
    '(h) the eager composite\'s IX_READ and IX_TAIL inside if (...): the text written without them');
  eq(X('int a; /* a\ncomment */ float  b =\n  1.0;   // more'), X('int a;\nfloat b = 1.0;'),
    '(h) a comment and a layout change nothing');
  ok(/^threw: the use of A runs past its line/.test(X('#define A(x) x\nfloat f = A(1,\n2);')),
    '(h) a use that runs onto the next line is refused');
}

console.log(`${n - fails} of ${n} checks pass`);
process.exit(fails ? 1 : 0);
