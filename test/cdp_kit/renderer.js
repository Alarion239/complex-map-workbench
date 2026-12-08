'use strict';
// The renderer a local run draws WebGL2 with: Chrome's ANGLE back end, the Chrome flags it needs and the environment it runs in.
// The browser suites' Chrome launcher reads it (test/cdp_kit/cdpd.js), and ci/browser.js prints it, so a report says which renderer a
// result came from. The GLSL, Quality and Perf jobs of CI draw with SwiftShader on Linux (not lavapipe), so their launcher
// (test/regress/perf/cdp.js) keeps the platform's defaults and does not read this.
//   resolveRenderer({ env, platform, arch, fsx }) -> { angle, args, env, source, warning }
// - angle: the value of --use-angle; args: flags the choice needs, put before CMW_CHROME_ARGS; env: variables to set in Chrome's
//   environment: the cap on the instructions llvmpipe emits and the Vulkan loader's ICD file (the lavapipe one, so that a GPU's ICD in
//   the same package does not draw instead), neither when the caller set it; and, when lavapipe is chosen, a container Chrome wrapper's
//   CHROMIUM_WEBGL_RENDERER or CHROMIUM_WEBGL_RENDERER_FIRST that the caller set to a value moving the loader off lavapipe, handed
//   back empty (wrapperOff); source: what chose it ('CMW_ANGLE', 'platform', 'lavapipe' or 'swiftshader');
//   warning: one line for the log when a Linux machine falls back to SwiftShader, or when VK_DRIVER_FILES points Chrome's Vulkan loader
//   away from lavapipe, else null. drawnAway says, once the first probe has answered, when a container's Chrome wrapper did.
// CI's browser jobs draw with Mesa's lavapipe through ANGLE's Vulkan back end (CMW_ANGLE=vulkan, GALLIUM_OVERRIDE_CPU_CAPS=avx, the
// Vulkan flags: .github/workflows/gate.yml). A local run on Linux draws the same way when the machine has lavapipe (its Vulkan ICD
// and library), so that a red here is the red CI sees; else with SwiftShader, which CI does not use and which is slower, and says so.
// CMW_ANGLE overrides the choice (CMW_ANGLE=swiftshader opts out of lavapipe). CMW_ANGLE=vulkan on Linux with lavapipe is completed to
// lavapipe's setup where the caller left a part out (vulkanByHand): set alone, Chrome's ANGLE would draw with its own SwiftShader.
const fs = require('fs');
const os = require('os');
const path = require('path');

// where the Vulkan loader looks for ICD files, and for the libraries they name that are not an absolute path
const ICD_DIRS = ['/usr/share/vulkan/icd.d', '/etc/vulkan/icd.d', '/usr/local/share/vulkan/icd.d'];
// where lavapipe is looked for: the loader's folders (the package mesa-vulkan-drivers), then /opt/lavapipe, where some containers keep
// a lavapipe of their own (its ICD file with the library beside it) that the loader does not search; last, so the package's is chosen
// wherever both are
const LAVAPIPE_DIRS = [...ICD_DIRS, '/opt/lavapipe'];
const LIB_ARCH = { x64: 'x86_64', arm64: 'aarch64', ia32: 'i386' };
const libDirs = (arch) => [`/usr/lib/${LIB_ARCH[arch] || arch}-linux-gnu`, `/lib/${LIB_ARCH[arch] || arch}-linux-gnu`, '/usr/lib64', '/usr/lib', '/usr/local/lib'];
// the Vulkan flags of CI's browser jobs, and the cap on the instructions llvmpipe emits (LLVM 21 on AMD Zen 4/5 went wrong: ci/README.md)
const VULKAN_FLAGS = ['--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface'];
const LLVMPIPE_CAPS = 'avx';

// the lavapipe ICD file whose library exists, or null
function lavapipeIcd(fsx, arch) {
  for (const dir of LAVAPIPE_DIRS) {
    let names;
    try { names = fsx.readdirSync(dir); } catch (e) { continue; }
    for (const name of names.filter((n) => /^lvp_icd.*\.json$/.test(n)).sort()) {
      let lib;
      try { lib = JSON.parse(fsx.readFileSync(path.join(dir, name), 'utf8')).ICD.library_path; } catch (e) { continue; }
      if (typeof lib !== 'string') continue;
      const found = path.isAbsolute(lib) ? fsx.existsSync(lib) : libDirs(arch).some((d) => fsx.existsSync(path.join(d, lib)));
      if (found) return path.join(dir, name);
    }
  }
  return null;
}

// a container's Chrome wrapper (the full Chromium's, which /usr/bin/google-chrome may start) reads CHROMIUM_WEBGL_RENDERER and
// CHROMIUM_WEBGL_RENDERER_FIRST: swiftshader-llvm-fast points the Vulkan loader at its SwiftShader whatever is pinned, and lavapipe
// sets up the container's own (/opt/lavapipe) with switches of its own. WRAPPER_VARS: those of them set to a value that moves the
// loader off lavapipe (not none, nor the wrapper's lavapipe)
const WRAPPER_VARS = (env) => ['CHROMIUM_WEBGL_RENDERER', 'CHROMIUM_WEBGL_RENDERER_FIRST'].filter((k) => env[k] && !/^(none|lavapipe.*)$/.test(env[k]));
// what Chrome is handed when the kit chose lavapipe: each such variable empty, so the wrapper takes no branch of its own and the
// kit's pin and flags hold (CI sets neither, so its launch gets nothing)
const wrapperOff = (env) => Object.fromEntries(WRAPPER_VARS(env).map((k) => [k, '']));

// a VK_DRIVER_FILES at another driver than lavapipe's ICD (the loader prefers it to VK_ICD_FILENAMES), as a warning, or null
function loaderAway(env) {
  if (env.VK_DRIVER_FILES && !/lvp_icd/.test(env.VK_DRIVER_FILES)) return `VK_DRIVER_FILES=${env.VK_DRIVER_FILES} is not lavapipe's ICD: the Vulkan loader draws with that driver (unset it; the "drawn by:" line says which drew)`;
  return null;
}

// CMW_ANGLE=vulkan on Linux: lavapipe's setup, with what the caller left out added. Each of CI's Vulkan flags not in CMW_CHROME_ARGS,
// the AVX cap unless set, and the loader pinned to the lavapipe ICD found unless the caller pinned one, when a flag was missing or
// the ICD is outside the loader's folders. CI's browser jobs pass the flags and the cap, and the loader finds the package's ICD
// itself, so their setup is returned as it was. With no lavapipe, nothing is added and the warning says that Chrome draws with
// SwiftShader
function vulkanByHand(env, fsx, arch) {
  const icd = lavapipeIcd(fsx, arch);
  if (!icd) return { angle: 'vulkan', args: [], env: {}, source: 'CMW_ANGLE', warning: 'CMW_ANGLE=vulkan, but no lavapipe was found (the package mesa-vulkan-drivers, or /opt/lavapipe): Chrome draws with its own SwiftShader, which CI does not use' };
  const given = (env.CMW_CHROME_ARGS || '').split(/\s+/);
  const args = VULKAN_FLAGS.filter((f) => !given.includes(f));
  const pin = !(env.VK_ICD_FILENAMES || env.VK_DRIVER_FILES) && (args.length > 0 || !ICD_DIRS.includes(path.dirname(icd)));
  const add = Object.assign(env.GALLIUM_OVERRIDE_CPU_CAPS ? {} : { GALLIUM_OVERRIDE_CPU_CAPS: LLVMPIPE_CAPS }, pin ? { VK_ICD_FILENAMES: icd, VK_DRIVER_FILES: icd } : {}, wrapperOff(env));
  return { angle: 'vulkan', args, env: add, source: 'CMW_ANGLE', warning: loaderAway(env) };
}

// after the first probe: a run the kit set to draw with lavapipe (angle vulkan) that another renderer drew, with a wrapper variable
// set (WRAPPER_VARS; the kit hands it to Chrome empty, so a launcher that sets it again is what this names) -> a warning that names
// it, else null. drawnBy: the WebGL2 renderer, null for none
function drawnAway(env, angle, drawnBy) {
  if (angle !== 'vulkan' || /llvmpipe/.test(drawnBy || '')) return null;
  const set = WRAPPER_VARS(env).map((k) => `${k}=${env[k]}`);
  return set.length ? `drawn by ${drawnBy || 'no WebGL2'}, not lavapipe, with ${set.join(' and ')} set: a container's Chrome wrapper reads it and moves the Vulkan loader off lavapipe (unset it, and VK_DRIVER_FILES)` : null;
}

function resolveRenderer({ env = process.env, platform = process.platform, arch = os.arch(), fsx = fs } = {}) {
  if (env.CMW_ANGLE === 'vulkan' && platform === 'linux') return vulkanByHand(env, fsx, arch);
  if (env.CMW_ANGLE) return { angle: env.CMW_ANGLE, args: [], env: {}, source: 'CMW_ANGLE', warning: null };
  if (platform === 'win32') return { angle: 'd3d11', args: [], env: {}, source: 'platform', warning: null };
  if (platform === 'darwin') return { angle: 'metal', args: [], env: {}, source: 'platform', warning: null };
  const icd = lavapipeIcd(fsx, arch);
  if (icd) {
    // (the package mesa-vulkan-drivers also installs the GPU drivers' ICDs: a machine with a GPU would draw on it, not on lavapipe, so
    // the loader is pointed at the lavapipe ICD found, unless the caller points it somewhere)
    const pin = env.VK_ICD_FILENAMES || env.VK_DRIVER_FILES ? {} : { VK_ICD_FILENAMES: icd, VK_DRIVER_FILES: icd };
    return { angle: 'vulkan', args: VULKAN_FLAGS.slice(), env: Object.assign(env.GALLIUM_OVERRIDE_CPU_CAPS ? {} : { GALLIUM_OVERRIDE_CPU_CAPS: LLVMPIPE_CAPS }, pin, wrapperOff(env)), source: 'lavapipe', warning: loaderAway(env) };
  }
  return {
    angle: 'swiftshader', args: [], env: {}, source: 'swiftshader',
    warning: 'lavapipe (the package mesa-vulkan-drivers) is not installed: Chrome draws with SwiftShader, which CI does not use, so a suite that fails here may pass in CI (ci/README.md, Locally)',
  };
}

module.exports = { resolveRenderer, lavapipeIcd, drawnAway };
