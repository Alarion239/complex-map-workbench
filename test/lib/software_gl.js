'use strict';
// The software GL renderers: a WebGL renderer or vendor string that names one of these draws on the CPU (llvmpipe and its
// Vulkan driver lavapipe, softpipe, SwiftShader, Microsoft's Basic Render Driver, WARP, or one that calls itself software).
// One list for node (ci/browser.js and ci/gpu_probe.js: isSoftwareGL) and for page code (test/lib/gpu_probe.js's
// rendererSource, whose test is SOFTWARE_GL written into its source).
const SOFTWARE_GL_NAMES = ['swiftshader', 'llvmpipe', 'lavapipe', 'softpipe', 'basic render', 'warp', 'microsoft basic', 'software'];
const SOFTWARE_GL = new RegExp(SOFTWARE_GL_NAMES.join('|'), 'i');
// a renderer and its vendor -> whether either names a software renderer
const isSoftwareGL = (renderer, vendor = '') => SOFTWARE_GL.test(`${renderer} ${vendor}`);

module.exports = { SOFTWARE_GL_NAMES, SOFTWARE_GL, isSoftwareGL };
