// ci/gate.js, the gate on this machine (#2379): the steps it runs for a plan of ci/impact.js, and their commands. Every
// job of gate.yml that the plan chose has a step: the unit tests, each browser shard, each GLSL page (once, whatever the
// operating systems the Gate ran it on), quality, and perf only when asked; and lint.yml's checks unless left out.
// Run: node test/t_gate_local.js
'use strict';
const { steps, glslTier, lavapipeEnv, table, defaultBase, INTEGRATION } = require('../ci/gate');

let pass = 0, fail = 0;
const ok = (name, cond, got) => { if (cond) pass++; else { fail++; console.log('FAIL ' + name + (got !== undefined ? ' ' + JSON.stringify(got) : '')); } };

const REF = 'a'.repeat(40);
const opts = (o = {}) => Object.assign({ ref: REF, lint: true, perf: false, force: false, perfArgs: [], perfShards: ['views', 'steps'], glslTier: 'core', lavapipe: false, only: null }, o);
const FULL = {
  tier: 'T3', browser: ['tour', 'smoke'], quality: ['ubuntu-latest', 'windows-latest', 'macos-latest'], perf: true, forceQuality: false, forcePerf: false,
  glsl: [{ os: 'windows-latest', page: 'glsl', part: '1/8', tier: 'core' }, { os: 'windows-latest', page: 'glsl', part: '2/8', tier: 'core' }, { os: 'macos-latest', page: 'glsl', part: '1/1' }, { os: 'ubuntu-latest', page: 'inverse', part: '1/1', tier: 'core' }],
};
const T0 = { tier: 'T0', browser: [], glsl: [], quality: [], perf: false, forceQuality: false, forcePerf: false };
const ids = (S) => S.map((s) => s.id);
const args = (S, id) => (S.find((s) => s.id === id) || { cmds: [] }).cmds.map(([, a]) => a.join(' '));

let S = steps(FULL, opts());
ok('the whole gate: lint, standards, the shard checks, unit, build, each shard, each page once, quality', JSON.stringify(ids(S)) === JSON.stringify(['lint', 'standards', 'shards', 'unit', 'build', 'browser:tour', 'browser:smoke', 'glsl:glsl', 'glsl:inverse', 'quality']), ids(S));
ok('unit: the snapshots, the unit tests and the gates\' own tests, as the Unit tests job', JSON.stringify(args(S, 'unit')) === JSON.stringify(['ci/snapshots.js', 'ci/unit.js', 'test/regress/test_compare.py']), args(S, 'unit'));
ok('standards: against the reference, blocking, as the plan job', args(S, 'standards')[0] === `ci/standards.js --ref ${REF} --block`);
ok('lint: ESLint and tsc to files, the ratchet over them, then ruff', /eslint\.js -f json -o \.ci\/gate\/eslint\.json/.test(args(S, 'lint')[0]) && args(S, 'lint').includes('ci/lint_ratchet.js check .ci/gate/eslint.json .ci/gate/tsc.txt') && args(S, 'lint').includes('check'), args(S, 'lint'));
ok('a browser shard runs on the one build', args(S, 'browser:tour')[0] === 'ci/browser.js --no-build --shard tour');
// (a plan's named suites, #3577: one step after the shards that runs exactly them, on the same build)
{
  const NAMED = Object.assign({}, T0, { tier: 'T1', suites: ['steps_glide_rev_cmd.js', 'steps_sphere_glide_cmd.js'] });
  const N = steps(NAMED, opts({ lint: false }));
  const only = args(N, 'browser:suites')[0] || '';
  ok('named suites: one step, on the build', ids(N).includes('build') && ids(N).includes('browser:suites') && /^ci\/browser\.js --no-build --only /.test(only), ids(N));
  const re = new RegExp(only.replace(/^ci\/browser\.js --no-build --only /, ''));
  ok('named suites: the --only expression takes each suite and its runs, nothing else', re.test('steps_glide_rev_cmd.js') && re.test('steps_sphere_glide_cmd.js#2') && !re.test('steps_glide_rev2_cmd.js') && !re.test('xsteps_glide_rev_cmd.js'));
  ok('no named suites: no step', !ids(steps(T0, opts({ lint: false }))).includes('browser:suites'));
}
ok('a GLSL page is paired with the reference, in the given tier', args(S, 'glsl:glsl')[0] === `ci/glsl.js --only glsl --tier core --ref ${REF}`, args(S, 'glsl:glsl'));
ok('quality is paired with the reference, every shard in one run', args(S, 'quality')[0] === `ci/quality.js --ref ${REF} --no-build`, args(S, 'quality'));
ok('perf is left out unless asked (the GPU machines gate speed)', !ids(S).some((id) => id.startsWith('perf')));
ok('the lavapipe chain only where lavapipe is', !ids(S).includes('glsl:lavapipe-chain'));
ok('the glide ratchet only where lavapipe is (its baseline is lavapipe\'s)', !ids(S).includes('glide'));

S = steps(FULL, opts({ perf: true, perfArgs: ['--reps', '3'], force: true, lavapipe: true, lint: false }));
ok('--perf: one step per shard, paired, with the extra arguments', args(S, 'perf:views')[0] === `ci/perf_shard.js --shard views --ref ${REF} --no-build --force --reps 3` && ids(S).includes('perf:steps'), args(S, 'perf:views'));
ok('--force reaches GLSL and quality', /--force$/.test(args(S, 'glsl:inverse')[0]) && /--force$/.test(args(S, 'quality')[0]));
ok('--no-lint leaves lint out', !ids(S).includes('lint'));
const chain = S.find((s) => s.id === 'glsl:lavapipe-chain');
ok('with smoke and lavapipe: the chain that crashed Mesa 25, as the smoke job runs it, on Vulkan', chain && chain.cmds[0][1].join(' ') === "ci/glsl.js --only glsl --filter sheets sqrt d d --expect-compared 7172" && chain.cmds[0][2].env.CMW_ANGLE === 'vulkan', chain);

S = steps(FULL, opts({ lavapipe: true, lavapipeEnv: { CMW_ANGLE: 'vulkan' } }));
const glide = S.find((s) => s.id === 'glide');
ok('with lavapipe: the glide ratchet after the build, measured in lavapipe\'s environment, then checked', !!glide && ids(S).indexOf('glide') > ids(S).indexOf('build') && JSON.stringify(args(S, 'glide')) === JSON.stringify(['ci/glide_ratchet.js run --out .ci/gate/glide.json', 'ci/glide_ratchet.js check .ci/gate/glide.json']) && glide.cmds[0][2].env.CMW_ANGLE === 'vulkan', args(S, 'glide'));
ok('no build, no glide ratchet (tier T0 with lavapipe)', !ids(steps(T0, opts({ lavapipe: true }))).includes('glide'));
const fake = ({ env }) => (env.CMW_ANGLE ? { angle: env.CMW_ANGLE, args: [], env: {} } : { angle: 'vulkan', args: ['--use-vulkan=native'], env: { VK_ICD_FILENAMES: '/x/lvp_icd.json' } });
const le = lavapipeEnv({ CMW_ANGLE: 'swiftshader', CMW_CHROME_ARGS: '--no-sandbox' }, fake);
ok('lavapipe\'s environment: the kit\'s choice with CMW_ANGLE left out, its flags before the caller\'s', le.CMW_ANGLE === 'vulkan' && le.CMW_CHROME_ARGS === '--use-vulkan=native --no-sandbox' && le.VK_ICD_FILENAMES === '/x/lvp_icd.json', le);
S = steps(T0, opts());
ok('tier T0: no build and no browser, GLSL or quality step', JSON.stringify(ids(S)) === JSON.stringify(['lint', 'standards', 'shards', 'unit']), ids(S));
S = steps(Object.assign({}, T0, { quality: ['ubuntu-latest'], forceQuality: true }), opts());
ok('an A/A quality run (the plan\'s quality_force) is forced', /--force$/.test(args(S, 'quality')[0]) && ids(S).includes('build'));
S = steps(FULL, opts({ only: /^(unit|glsl:)/ }));
ok('--only keeps the matching steps', JSON.stringify(ids(S)) === JSON.stringify(['unit', 'glsl:glsl', 'glsl:inverse']), ids(S));

ok('GLSL tier: every chain on macOS, deep on Windows for the whole gate, core otherwise', glslTier('darwin', false) === 'all' && glslTier('win32', true) === 'deep' && glslTier('win32', false) === 'core' && glslTier('linux', true) === 'core');
ok('the reference by default: main for the whole gate, the integration branch for --tier (a pull request into it)', defaultBase(true) === 'origin/main' && defaultBase(false) === INTEGRATION && INTEGRATION === 'origin/claude/funny-darwin-l5uis3');
ok('the table has a row per step', table([{ id: 'unit', result: 'pass', min: 5.04 }]).includes('| `unit` | pass | 5.0 |'));

console.log(`t_gate_local: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
