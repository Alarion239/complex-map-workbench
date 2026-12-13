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

// no other list of software renderers in the three users
const ROOT = path.join(__dirname, '..');
for (const f of ['ci/browser.js', 'ci/gpu_probe.js', 'test/lib/gpu_probe.js']) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  ok(`${f} keeps no list of its own`, !new RegExp(`(?:${SOFTWARE_GL.source})\\|(?:${SOFTWARE_GL.source})`, 'i').test(src) && /require\('[./a-z]*software_gl'\)/.test(src));
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
