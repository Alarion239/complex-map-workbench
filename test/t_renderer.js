// The renderer a local run picks (test/cdp_kit/renderer.js): CI's lavapipe through ANGLE/Vulkan where the machine has it, else
// SwiftShader with a warning; CMW_ANGLE overrides; macOS and Windows keep their own back ends. Checked on a made-up file system (a
// map of path -> file text), so the result does not depend on this machine. And the two Chrome launchers take the choice from it,
// with no table of their own. Run: node test/t_renderer.js
const fs = require('fs');
const path = require('path');
const { resolveRenderer, lavapipeIcd, drawnAway } = require('./cdp_kit/renderer.js');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, info === '' ? '' : JSON.stringify(info)); } };
// a file system of `files` (path -> text; a directory is any prefix of a path)
const fake = (files) => ({
  readdirSync: (d) => { const kids = Object.keys(files).filter((f) => path.dirname(f) === d).map((f) => path.basename(f)); if (!kids.length) throw new Error('ENOENT'); return kids; },
  readFileSync: (f) => { if (!(f in files)) throw new Error('ENOENT'); return files[f]; },
  existsSync: (f) => f in files,
});
const ICD = '/usr/share/vulkan/icd.d/lvp_icd.json', LIB = '/usr/lib/x86_64-linux-gnu/libvulkan_lvp.so';
const icd = (lib) => JSON.stringify({ file_format_version: '1.0.1', ICD: { library_path: lib, api_version: '1.4.318' } });
const withLvp = fake({ [ICD]: icd('libvulkan_lvp.so'), [LIB]: '' });
const linux = (extra = {}) => resolveRenderer(Object.assign({ env: {}, platform: 'linux', arch: 'x64', fsx: withLvp }, extra));

// Linux with lavapipe: CI's renderer
let r = linux();
check('Linux with lavapipe: ANGLE Vulkan', r.angle === 'vulkan' && r.source === 'lavapipe', r);
check('… with the three Vulkan flags of CI\'s browser jobs', JSON.stringify(r.args) === JSON.stringify(['--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface']), r.args);
check('… and llvmpipe capped to AVX, as CI does', r.env.GALLIUM_OVERRIDE_CPU_CAPS === 'avx', r.env);
check('… with no warning', r.warning === null, r);
check('… and the Vulkan loader is pinned to the lavapipe ICD found (the package also ships the GPU drivers\' ICDs)', r.env.VK_ICD_FILENAMES === ICD && r.env.VK_DRIVER_FILES === ICD, r.env);
r = linux({ env: { VK_ICD_FILENAMES: '/opt/gpu/icd.json' } });
check('an ICD the caller set is left alone', r.angle === 'vulkan' && !('VK_ICD_FILENAMES' in r.env) && !('VK_DRIVER_FILES' in r.env), r.env);
r = linux({ env: { VK_DRIVER_FILES: '/opt/gpu/icd.json' } });
check('so is one set through VK_DRIVER_FILES', !('VK_ICD_FILENAMES' in r.env) && !('VK_DRIVER_FILES' in r.env), r.env);
r = linux({ fsx: fake({}) });
check('no ICD is pinned where there is no lavapipe', !('VK_ICD_FILENAMES' in r.env) && !('VK_DRIVER_FILES' in r.env), r.env);
r = linux({ env: { CMW_ANGLE: 'swiftshader' } });
check('nor with CMW_ANGLE set', !('VK_ICD_FILENAMES' in r.env), r.env);
r = linux({ env: { GALLIUM_OVERRIDE_CPU_CAPS: 'avx2' } });
check('a cap the caller set is left alone', r.angle === 'vulkan' && !('GALLIUM_OVERRIDE_CPU_CAPS' in r.env), r.env);
check('an ICD whose library is an absolute path is found', !!lavapipeIcd(fake({ [ICD]: icd('/opt/lvp/libvulkan_lvp.so'), '/opt/lvp/libvulkan_lvp.so': '' }), 'x64'));
check('on arm64 the library is looked for in the aarch64 folder', !!lavapipeIcd(fake({ [ICD]: icd('libvulkan_lvp.so'), '/usr/lib/aarch64-linux-gnu/libvulkan_lvp.so': '' }), 'arm64') && !lavapipeIcd(withLvp, 'arm64'));

// Linux without lavapipe: SwiftShader, and the log says so
r = linux({ fsx: fake({}) });
check('Linux with no Vulkan ICD: SwiftShader, flags and environment as before', r.angle === 'swiftshader' && r.source === 'swiftshader' && r.args.length === 0 && Object.keys(r.env).length === 0, r);
check('… with a one-line warning that names the package', typeof r.warning === 'string' && /mesa-vulkan-drivers/.test(r.warning) && !/\n/.test(r.warning), r.warning);
r = linux({ fsx: fake({ [ICD]: icd('libvulkan_lvp.so') }) });
check('an ICD file whose library is missing does not count', r.angle === 'swiftshader' && !!r.warning, r);
r = linux({ fsx: fake({ '/usr/share/vulkan/icd.d/intel_icd.json': icd('libvulkan_intel.so'), '/usr/lib/x86_64-linux-gnu/libvulkan_intel.so': '' }) });
check('another Vulkan driver is not lavapipe', r.angle === 'swiftshader', r);

// overrides and the other platforms
r = linux({ env: { CMW_ANGLE: 'swiftshader' } });
check('CMW_ANGLE=swiftshader opts out of lavapipe, with no warning', r.angle === 'swiftshader' && r.source === 'CMW_ANGLE' && r.warning === null && r.args.length === 0, r);
// CMW_ANGLE=vulkan: CI's browser jobs set it with the caps and the three Vulkan flags in CMW_CHROME_ARGS, and the loader finds the
// package's ICD itself; that setup is returned as it was. Set alone, it is completed to lavapipe's (flags, caps, the ICD pin), where
// Chrome would otherwise draw with its own SwiftShader
const CI_VK = { CMW_ANGLE: 'vulkan', GALLIUM_OVERRIDE_CPU_CAPS: 'avx', CMW_CHROME_ARGS: '--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface' };
r = linux({ env: CI_VK });
check('CMW_ANGLE=vulkan as CI\'s browser jobs set it: no flag, cap or pin added, no warning', r.angle === 'vulkan' && r.source === 'CMW_ANGLE' && r.args.length === 0 && Object.keys(r.env).length === 0 && r.warning === null, r);
r = linux({ env: { CMW_ANGLE: 'vulkan' } });
check('CMW_ANGLE=vulkan alone, with lavapipe: CI\'s three Vulkan flags, the AVX cap and the ICD pin are added', r.angle === 'vulkan' && JSON.stringify(r.args) === JSON.stringify(['--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface']) && r.env.GALLIUM_OVERRIDE_CPU_CAPS === 'avx' && r.env.VK_ICD_FILENAMES === ICD && r.env.VK_DRIVER_FILES === ICD && r.warning === null, r);
r = linux({ env: { CMW_ANGLE: 'vulkan', CMW_CHROME_ARGS: '--no-sandbox --use-vulkan=native' } });
check('… only the flags the caller did not pass', JSON.stringify(r.args) === JSON.stringify(['--enable-features=Vulkan', '--disable-vulkan-surface']), r.args);
r = linux({ env: { CMW_ANGLE: 'vulkan', VK_ICD_FILENAMES: '/x/lvp_icd.json', GALLIUM_OVERRIDE_CPU_CAPS: 'avx2' } });
check('… and the caller\'s own ICD and cap are left alone', r.args.length === 3 && !('VK_ICD_FILENAMES' in r.env) && !('VK_DRIVER_FILES' in r.env) && !('GALLIUM_OVERRIDE_CPU_CAPS' in r.env), r);
r = linux({ env: { CMW_ANGLE: 'vulkan' }, fsx: fake({}) });
check('CMW_ANGLE=vulkan with no lavapipe: nothing added, and a one-line warning that Chrome draws with SwiftShader', r.angle === 'vulkan' && r.args.length === 0 && Object.keys(r.env).length === 0 && typeof r.warning === 'string' && /SwiftShader/.test(r.warning) && !/\n/.test(r.warning), r);
r = resolveRenderer({ env: { CMW_ANGLE: 'vulkan' }, platform: 'darwin', fsx: withLvp });
check('CMW_ANGLE=vulkan elsewhere than Linux: as set', r.angle === 'vulkan' && r.args.length === 0 && Object.keys(r.env).length === 0 && r.warning === null, r);

// lavapipe outside the package: some containers have it only in /opt/lavapipe (its own ICD file, the library beside it), which the
// Vulkan loader does not search; it is looked for there last, so the package's is chosen wherever both are (CI's machines have only
// the package's)
const OPT = '/opt/lavapipe/lvp_icd.json', OPTLIB = '/opt/lavapipe/libvulkan_lvp.so';
const optOnly = fake({ [OPT]: icd(OPTLIB), [OPTLIB]: '' });
r = linux({ fsx: optOnly });
check('lavapipe only in /opt/lavapipe: found, and the loader pinned to it', r.angle === 'vulkan' && r.source === 'lavapipe' && r.env.VK_ICD_FILENAMES === OPT && r.env.VK_DRIVER_FILES === OPT, r);
check('the package\'s lavapipe is chosen over /opt/lavapipe\'s', lavapipeIcd(fake({ [ICD]: icd('libvulkan_lvp.so'), [LIB]: '', [OPT]: icd(OPTLIB), [OPTLIB]: '' }), 'x64') === ICD);
r = linux({ env: CI_VK, fsx: optOnly });
check('CI\'s setup on a machine with only /opt/lavapipe: the pin is added (the loader does not look there), nothing else', r.args.length === 0 && r.env.VK_ICD_FILENAMES === OPT && r.env.VK_DRIVER_FILES === OPT && !('GALLIUM_OVERRIDE_CPU_CAPS' in r.env), r);

// a container's Chrome wrapper that moves the Vulkan loader away from lavapipe (CHROMIUM_WEBGL_RENDERER): named once the first probe
// says another renderer drew (drawnAway), as nothing here can undo it; the kit's choice is the same with it set
const SS = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', LVP = 'ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe)';
const WRAP = { CHROMIUM_WEBGL_RENDERER: 'swiftshader-llvm-fast' };
r = linux({ env: WRAP });
check('CHROMIUM_WEBGL_RENDERER set: the kit chooses lavapipe, and hands Chrome the variable empty (the wrapper then takes no SwiftShader branch)', r.angle === 'vulkan' && r.source === 'lavapipe' && r.warning === null && r.env.CHROMIUM_WEBGL_RENDERER === '' && !('CHROMIUM_WEBGL_RENDERER_FIRST' in r.env), r);
r = linux({ env: { CHROMIUM_WEBGL_RENDERER_FIRST: 'swiftshader-llvm-fast' } });
check('… CHROMIUM_WEBGL_RENDERER_FIRST too', r.env.CHROMIUM_WEBGL_RENDERER_FIRST === '' && !('CHROMIUM_WEBGL_RENDERER' in r.env), r.env);
r = linux({ env: Object.assign({ CMW_ANGLE: 'vulkan' }, CI_VK, WRAP) });
check('… and with CMW_ANGLE=vulkan as CI sets it (CI itself never sets the variable, so its launch gets nothing)', r.env.CHROMIUM_WEBGL_RENDERER === '' && Object.keys(r.env).length === 1 && r.args.length === 0, r);
r = linux({ env: { CHROMIUM_WEBGL_RENDERER: 'lavapipe', CHROMIUM_WEBGL_RENDERER_FIRST: 'none' } });
check('a value that does not move the loader (the wrapper\'s lavapipe, none) is left as it is', !('CHROMIUM_WEBGL_RENDERER' in r.env) && !('CHROMIUM_WEBGL_RENDERER_FIRST' in r.env), r.env);
r = linux({ env: Object.assign({ CMW_ANGLE: 'swiftshader' }, WRAP) });
check('SwiftShader chosen: the variable is left as it is', Object.keys(r.env).length === 0, r.env);
r = linux({ env: WRAP, fsx: fake({}) });
check('no lavapipe: left as it is', Object.keys(r.env).length === 0, r.env);
const away = drawnAway(WRAP, 'vulkan', SS);
check('drawn by SwiftShader with CHROMIUM_WEBGL_RENDERER set: a one-line warning that names it', typeof away === 'string' && /CHROMIUM_WEBGL_RENDERER=swiftshader-llvm-fast/.test(away) && /SwiftShader/.test(away) && !/\n/.test(away), away);
check('… and CHROMIUM_WEBGL_RENDERER_FIRST too', /CHROMIUM_WEBGL_RENDERER_FIRST=swiftshader-llvm-fast/.test(drawnAway({ CHROMIUM_WEBGL_RENDERER_FIRST: 'swiftshader-llvm-fast' }, 'vulkan', SS) || ''));
check('… and with no WebGL2', /no WebGL2/.test(drawnAway(WRAP, 'vulkan', null) || ''));
check('drawn by llvmpipe with it set: no warning', drawnAway(WRAP, 'vulkan', LVP) === null);
check('a value that does not move the loader (none, the wrapper\'s lavapipe) is not named', !/_FIRST/.test(drawnAway(Object.assign({ CHROMIUM_WEBGL_RENDERER_FIRST: 'none' }, WRAP), 'vulkan', SS) || '') && drawnAway({ CHROMIUM_WEBGL_RENDERER: 'lavapipe' }, 'vulkan', SS) === null);
check('drawn by SwiftShader with neither variable set: none from drawnAway (the kit\'s own warning says why)', drawnAway({}, 'vulkan', SS) === null);
check('SwiftShader chosen (CMW_ANGLE=swiftshader, or no lavapipe): none', drawnAway(WRAP, 'swiftshader', SS) === null);
r = linux({ env: { VK_DRIVER_FILES: '/opt/swiftshader-llvm-fast/vk_swiftshader_icd.json' } });
check('VK_DRIVER_FILES at another driver than lavapipe: a warning that names it', typeof r.warning === 'string' && /VK_DRIVER_FILES/.test(r.warning), r);
r = linux({ env: { VK_DRIVER_FILES: ICD } });
check('VK_DRIVER_FILES at lavapipe: no warning', r.warning === null, r);
r = resolveRenderer({ env: {}, platform: 'darwin', fsx: withLvp });
check('macOS: Metal, whatever the file system holds', r.angle === 'metal' && r.args.length === 0 && r.warning === null, r);
r = resolveRenderer({ env: {}, platform: 'win32', fsx: withLvp });
check('Windows: Direct3D 11', r.angle === 'd3d11' && r.args.length === 0 && r.warning === null, r);

// the browser suites' launcher has no table of its own: the choice is made in one place. The GLSL, Quality and Perf launcher uses it only
// when asked (opts.kit): CI draws those with SwiftShader on Linux, not lavapipe
{
  const src = fs.readFileSync(path.join(__dirname, 'cdp_kit/cdpd.js'), 'utf8');
  check('cdp_kit/cdpd.js takes the renderer from renderer.js', /require\('[^']*renderer(\.js)?'\)/.test(src) && /resolveRenderer\(/.test(src));
  check('cdp_kit/cdpd.js has no platform table of its own', !/CMW_ANGLE \|\| \(WIN \?/.test(src));
  // the perf launcher (test/regress/perf/cdp.js): the platform's defaults without opts.kit, as CI's GLSL, Quality and Perf jobs run it
  // (SwiftShader on Linux); with it, the kit's choice, a container Chrome wrapper's variable included
  const { launchPlan, CHROME_FLAGS } = require('./regress/perf/cdp.js');
  const WRAP = { CHROMIUM_WEBGL_RENDERER: 'swiftshader-llvm-fast', CHROMIUM_WEBGL_RENDERER_FIRST: 'none' };
  const plan = (opts, extra) => launchPlan(opts, Object.assign({ env: Object.assign({ PATH: '/bin' }, WRAP), platform: 'linux', arch: 'x64', fsx: withLvp }, extra));
  const noKit = plan({});
  check('perf launcher without opts.kit: its own flags and no change of the environment (CI keeps SwiftShader), the wrapper variable set', noKit.kit === null && JSON.stringify(noKit.flags) === JSON.stringify(CHROME_FLAGS) && noKit.env.CHROMIUM_WEBGL_RENDERER === WRAP.CHROMIUM_WEBGL_RENDERER && noKit.env.PATH === '/bin', noKit);
  const kit = plan({ kit: true });
  check('perf launcher with opts.kit, lavapipe installed and the wrapper variable set: ANGLE Vulkan', kit.kit && kit.kit.angle === 'vulkan' && kit.flags.includes('--use-angle=vulkan') && !kit.flags.some((f) => /^--use-angle=(?!vulkan)/.test(f)), kit.flags);
  check('… with the three Vulkan flags and no SwiftShader flag', ['--enable-features=Vulkan', '--use-vulkan=native', '--disable-vulkan-surface'].every((f) => kit.flags.includes(f)) && !kit.flags.includes('--enable-unsafe-swiftshader'), kit.flags);
  check('… the wrapper\'s variable handed to Chrome empty, llvmpipe capped and the loader pinned to the lavapipe ICD', kit.env.CHROMIUM_WEBGL_RENDERER === '' && kit.env.GALLIUM_OVERRIDE_CPU_CAPS === 'avx' && kit.env.VK_ICD_FILENAMES === ICD, kit.env);
  check('… its flags before CMW_CHROME_ARGS, which stay last', kit.flags.indexOf('--use-vulkan=native') > kit.flags.indexOf('--hide-scrollbars=false') && (process.env.CMW_CHROME_ARGS || '').split(/\s+/).filter(Boolean).every((f) => kit.flags.lastIndexOf(f) > kit.flags.indexOf('--use-vulkan=native')), kit.flags);
  const angled = plan({ kit: true, angle: 'swiftshader' });
  check('perf launcher with opts.angle and opts.kit: that back end alone, with none of the kit\'s flags or environment', angled.kit === null && angled.flags.includes('--use-angle=swiftshader') && !('VK_ICD_FILENAMES' in angled.env) && !('GALLIUM_OVERRIDE_CPU_CAPS' in angled.env) && angled.env.CHROMIUM_WEBGL_RENDERER === WRAP.CHROMIUM_WEBGL_RENDERER, angled);
  const nolvp = plan({ kit: true }, { fsx: fake({}) });
  check('perf launcher with opts.kit and no lavapipe: SwiftShader, said in a warning', nolvp.kit.angle === 'swiftshader' && /SwiftShader/.test(nolvp.kit.warning) && nolvp.flags.includes('--enable-unsafe-swiftshader') && nolvp.flags.includes('--use-angle=swiftshader'), nolvp);
  const out = plan({ kit: true }, { env: Object.assign({ CMW_ANGLE: 'swiftshader' }, WRAP) });
  check('perf launcher with opts.kit and CMW_ANGLE=swiftshader: SwiftShader, as asked', out.kit.angle === 'swiftshader' && out.kit.source === 'CMW_ANGLE' && out.flags.includes('--enable-unsafe-swiftshader'), out.kit);
  for (const f of ['ci/glide_ratchet.js', 'tools/glide_perf.js']) check(`${f} reads the renderer through the launcher's B.renderer(), not an expression of its own`, /B\.renderer\(/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')) && !/UNMASKED_RENDERER_WEBGL/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')));
  for (const f of ['ci/glide_ratchet.js', 'tools/glide_perf.js', 'tools/glide_attrib.js', 'tools/glide_held.js']) {
    check(`${f} launches the perf browser with opts.kit (its numbers are lavapipe's, as the kit's)`, /launch\(\{[^}]*\bkit: true\b/.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')));
  }
}
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
