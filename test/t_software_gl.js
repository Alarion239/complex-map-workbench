// test/lib/software_gl.js: the one list of software GL renderers. Real renderer and vendor strings of software ones (llvmpipe,
// lavapipe, softpipe, SwiftShader, Microsoft's Basic Render Driver and WARP) are software, GPU ones are not; ci/browser.js,
// ci/gpu_probe.js and test/lib/gpu_probe.js's rendererSource all take the list from it and keep no list of their own.
// Run: node test/t_software_gl.js
'use strict';
const fs = require('fs');
const path = require('path');
const { SOFTWARE_GL_NAMES, SOFTWARE_GL, isSoftwareGL } = require('./lib/software_gl');
const { rendererSource } = require('./lib/gpu_probe');
let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };

// [renderer, vendor, software]
const TABLE = [
  ['ANGLE (Mesa, llvmpipe (LLVM 19.1.7, 256 bits), OpenGL 4.5)', 'Google Inc. (Mesa)', true],
  ['ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe (LLVM 19.1.7, 256 bits) (0x00000000)), lavapipe)', 'Google Inc. (Mesa)', true],
  ['lavapipe', 'Mesa', true],
  ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'Google Inc. (Google)', true],
  ['Gallium 0.4 on softpipe', 'Mesa', true],
  ['ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Google Inc. (Microsoft)', true],
  ['ANGLE (Microsoft, WARP, D3D11)', 'Google Inc. (Microsoft)', true],
  ['some renderer', 'a software vendor', true],
  ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)', 'Google Inc. (Apple)', false],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 (0x00002786) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Google Inc. (NVIDIA)', false],
  ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'Google Inc. (Intel)', false],
];
for (const [renderer, vendor, software] of TABLE) ok(`${software ? 'software' : 'GPU'}: ${renderer}`, isSoftwareGL(renderer, vendor) === software);
ok('the vendor alone can name it', isSoftwareGL('Renderer', 'SwiftShader') && !isSoftwareGL('Renderer'));
ok('the pattern is the list, case-insensitive', SOFTWARE_GL.source === SOFTWARE_GL_NAMES.join('|') && SOFTWARE_GL.flags === 'i');
ok('every name is literal text (no regular-expression characters)', SOFTWARE_GL_NAMES.every((n) => /^[a-z ]+$/.test(n)), SOFTWARE_GL_NAMES);

// the page-side source carries the same pattern, and tests renderer and vendor
ok('rendererSource tests the list against renderer and vendor', rendererSource.includes(`${SOFTWARE_GL}.test(name + ' ' + vendor)`));
ok('rendererSource reads the unmasked vendor', /UNMASKED_VENDOR_WEBGL/.test(rendererSource));
const page = (renderer, vendor) => {
  const g = { RENDERER: 1, VENDOR: 2, getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 3, UNMASKED_VENDOR_WEBGL: 4 }), getParameter: (k) => ({ 3: renderer, 4: vendor })[k] };
  const document = { createElement: () => ({ getContext: () => g }) };
  return new Function('document', `return ${rendererSource};`)(document);
};
for (const [renderer, vendor, software] of TABLE) ok(`page: ${renderer}`, page(renderer, vendor).software === software, page(renderer, vendor));

// the users take the list from software_gl.js
const ROOT = path.join(__dirname, '..');
const USERS = ['ci/browser.js', 'ci/gpu_probe.js', 'test/lib/gpu_probe.js', 'test/regress/perf/run.js', 'tools/glide_scoreboard.js'];
for (const f of USERS) ok(`${f} requires software_gl`, /require\('[./a-z]*software_gl'\)/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));

// no other list of software renderers in src, ci, test or tools: a code line (comments left out) that names two of the names
// as a list, in any of the forms one is written: a regular expression's alternatives (a|b), an array of strings ('a', 'b'),
// or a test of each joined by || (/a/.test(r) || /b/.test(r), r.includes('a') || r.includes('b'))
const ALT = SOFTWARE_GL_NAMES.map((n) => n.replace(/ /g, '\\s')).join('|');
const LIST_FORMS = [
  new RegExp(`\\b(?:${ALT})\\s*\\|\\s*(?:${ALT})\\b`, 'i'),
  new RegExp(`['"\`](?:${ALT})['"\`]\\s*,\\s*['"\`](?:${ALT})['"\`]`, 'i'),
  new RegExp(`[/'"\`](?:${ALT})[/'"\`].*\\|\\|.*[/'"\`](?:${ALT})[/'"\`]`, 'i'),
];
// a line -> whether it holds a list of the names (its comment left out)
const listsNames = (line) => { const code = line.replace(/^\s*(\/\/|#|\*).*$/, '').replace(/\s\/\/\s.*$/, ''); return LIST_FORMS.some((f) => f.test(code)); };
ok('the scan sees each form', ['/swiftshader|llvmpipe/i', "['llvmpipe', 'lavapipe']", "/llvmpipe/i.test(r) || /SwiftShader/i.test(r)", "r.includes('softpipe') || r.includes('warp')", '/basic render|warp/'].every(listsNames));
ok('the scan passes one name, prose and comments', !['/llvmpipe/i.test(r)', "log('no WebGL2 through lavapipe; the suites run with SwiftShader')", '// llvmpipe|swiftshader', 'WARP_RE.test(r) || software'].some(listsNames));
const found = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) { if (!/^(node_modules|dist|\.git)$/.test(e.name)) walk(rel); continue; }
    if (!/\.(?:[cm]?js|py|sh|html)$/.test(e.name) || rel === 'test/lib/software_gl.js' || rel === 'test/t_software_gl.js') continue;
    fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').forEach((l, i) => { if (listsNames(l)) found.push(`${rel}:${i + 1}`); });
  }
};
for (const d of ['src', 'ci', 'test', 'tools']) if (fs.existsSync(path.join(ROOT, d))) walk(d);
ok('no list of software renderers outside test/lib/software_gl.js', found.length === 0, found);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
