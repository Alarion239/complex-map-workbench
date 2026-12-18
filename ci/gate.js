'use strict';
// The gate on this machine, in one command (#2379): every check of .github/workflows/gate.yml and lint.yml, one after
// another, here. A wave's full gate runs this way on our own machine; the workflows run only by hand (CLAUDE.md,
// section 3). Which jobs run is ci/impact.js's plan, the same as the Gate's plan job: the whole gate by default, the
// branch's tier with --tier.
//   node ci/gate.js [--base REF | --ref SHA] [--tier] [--glsl core|deep|all] [--perf] [--no-lint] [--only REGEX]
//                   [--bail] [--print]
// --base: the reference is the merge base with REF; by default origin/main for the whole gate (a wave: the integration
// branch against main) and the integration branch for --tier (a pull request into it). --ref: SHA itself.
// --tier: only what ci/impact.js selects for the change since that reference, not the whole gate.
// --glsl: the GLSL pages' tier (ci/glsl.js --tier); by default every chain on macOS (as the Gate's macOS jobs) and the
// core tier elsewhere (as its Windows and Linux jobs on a pull request), deep with the whole gate on Windows.
// --perf: also the paired perf shards (speed is gated on the GPU machines: gpu-gate.yml), with --perf-args "..."
// passed to each. --no-lint: leave out ESLint, tsc and ruff. --only REGEX: only the steps whose id matches (ids: lint,
// standards, shards, unit, build, browser:<shard>, glsl:<page>, glsl:lavapipe-chain, glide, quality, perf:<shard>).
// --bail: stop at the first failure (by default every step runs and the table lists each). --print: the steps and
// their commands, nothing run.
// Each step's output goes to the terminal; the table of steps (pass or fail, minutes) to the terminal and to
// .ci/gate/summary.md. Exit 0 when every step passed, 1 when one failed, 2 when the plan could not be made.
// The glide-work ratchet (ci/glide_ratchet.js, #2785) runs on the build where lavapipe is installed, the renderer its
// baseline holds: it measures the glide scenes and fails on a gated rise.
// The browser suites draw with lavapipe where it is installed, else SwiftShader (ci/README.md, Locally); on Linux
// without a sandbox for Chrome set CMW_CHROME_ARGS=--no-sandbox, as the Gate's Linux jobs do.
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { ROOT, PY, onlyRe, noneSelected } = require('./lib');

const NODE = process.execPath;
// the branch agents' pull requests go into (CLAUDE.md, section 2): --tier's reference by default
const INTEGRATION = 'origin/claude/funny-darwin-l5uis3';
// the reference a run diffs against when neither --ref nor --base is given
const defaultBase = (full) => (full ? 'origin/main' : INTEGRATION);

// the steps of a plan (ci/impact.js --json): [{ id, cmds: [[cmd, args, env?], ...] }], in the order they run: the
// quick checks first, then the build and the browser, GLSL, quality and perf jobs
function steps(plan, o) {
  const ref = o.ref;
  const S = [];
  const add = (id, ...cmds) => S.push({ id, cmds });
  if (o.lint) {
    // (as lint.yml: ESLint's and tsc's errors go to files, and the ratchet holds them at the baseline; ruff fails on any)
    add('lint',
      [NODE, ['node_modules/eslint/bin/eslint.js', '-f', 'json', '-o', '.ci/gate/eslint.json'], { ok: [0, 1] }],
      [NODE, ['tools/join_src.js']],
      [NODE, ['node_modules/typescript/bin/tsc', '-p', 'tsconfig.json'], { ok: null, out: '.ci/gate/tsc.txt' }],
      [NODE, ['ci/lint_ratchet.js', 'check', '.ci/gate/eslint.json', '.ci/gate/tsc.txt']],
      ['ruff', ['check']]);
  }
  add('standards', [NODE, ['ci/standards.js', '--ref', ref, '--block']]);
  add('shards', [NODE, ['ci/perf_shards.js', 'check']], [NODE, ['ci/browser_shards.js', 'check']]);
  add('unit', [NODE, ['ci/snapshots.js']], [NODE, ['ci/unit.js']], [PY, ['test/regress/test_compare.py']]);
  const glslPages = [...new Set((plan.glsl || []).map((j) => j.page))];
  const named = plan.suites || [];
  const needsBuild = plan.browser.length || named.length || glslPages.length || plan.quality.length || (o.perf && plan.perf);
  if (needsBuild) add('build', [PY, ['build.py']]);
  for (const id of plan.browser) add(`browser:${id}`, [NODE, ['ci/browser.js', '--no-build', '--shard', id]]);
  // (the plan's named suites, outside its shards: one step that runs exactly them)
  if (named.length) add('browser:suites', [NODE, ['ci/browser.js', '--no-build', '--only', require('./browser_shards').onlyOf(named)]]);
  // (the smoke shard's GLSL chain that crashed Mesa 25's lavapipe: on lavapipe only, as the Gate's browser job runs it)
  if (plan.browser.includes('smoke') && o.lavapipe) {
    add('glsl:lavapipe-chain', [NODE, ['ci/glsl.js', '--only', 'glsl', '--filter', 'sheets sqrt d d', '--expect-compared', '7172'], { env: { CMW_ANGLE: 'vulkan' } }]);
  }
  // (the glide-work ratchet, #2785: the work of a steps-view glide frame at a fixed clock may not rise above
  // ci/glide_baseline.json, whose entries are lavapipe's; on the build, in lavapipe's environment, measured then checked)
  if (needsBuild && o.lavapipe) {
    add('glide',
      [NODE, ['ci/glide_ratchet.js', 'run', '--out', '.ci/gate/glide.json'], { env: o.lavapipeEnv }],
      [NODE, ['ci/glide_ratchet.js', 'check', '.ci/gate/glide.json']]);
  }
  const force = o.force ? ['--force'] : [];
  for (const page of glslPages) add(`glsl:${page}`, [NODE, ['ci/glsl.js', '--only', page, '--tier', o.glslTier, '--ref', ref, ...force]]);
  if (plan.quality.length) add('quality', [NODE, ['ci/quality.js', '--ref', ref, '--no-build', ...(o.force || plan.forceQuality ? ['--force'] : [])]]);
  if (o.perf && plan.perf) {
    for (const shard of o.perfShards) add(`perf:${shard}`, [NODE, ['ci/perf_shard.js', '--shard', shard, '--ref', ref, '--no-build', ...(o.force || plan.forcePerf ? ['--force'] : []), ...o.perfArgs]]);
  }
  return o.only ? S.filter((s) => o.only.test(s.id)) : S;
}

// lavapipe's environment for a launcher that reads only CMW_ANGLE and CMW_CHROME_ARGS (test/regress/perf/cdp.js, as the
// glide ratchet's): the renderer kit's choice for this machine with CMW_ANGLE left out, its flags before the caller's
function lavapipeEnv(env, resolveRenderer) {
  const r = resolveRenderer({ env: Object.assign({}, env, { CMW_ANGLE: '' }) });
  return Object.assign({ CMW_ANGLE: r.angle, CMW_CHROME_ARGS: [...r.args, env.CMW_CHROME_ARGS || ''].join(' ').trim() }, r.env);
}

// the GLSL tier by default: every chain on macOS; elsewhere the core tier, deep for the whole gate on Windows
function glslTier(platform, full) {
  if (platform === 'darwin') return 'all';
  return platform === 'win32' && full ? 'deep' : 'core';
}

const show = (cmd, args) => [path.basename(cmd), ...args.map((a) => (/[\s'"$]/.test(a) ? `'${a}'` : a))].join(' ');

function table(rows) {
  const L = ['| step | result | minutes |', '|---|---|---|'];
  for (const r of rows) L.push(`| \`${r.id}\` | ${r.result} | ${r.min.toFixed(1)} |`);
  return L.join('\n') + '\n';
}

function main(argv) {
  const opt = (k, d) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : d);
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  const full = !argv.includes('--tier');
  const ref = opt('--ref') ? git('rev-parse', '--verify', `${opt('--ref')}^{commit}`) : git('merge-base', opt('--base', defaultBase(full)), 'HEAD');
  const a = [path.join(__dirname, 'impact.js'), '--ref', ref, '--json'];
  if (full) a.push('--full', 'the gate on this machine (ci/gate.js)');
  if (full && process.platform === 'win32') a.push('--glsl-deep', 'the gate on this machine (ci/gate.js)');
  const p = spawnSync(NODE, a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  let plan;
  try { plan = JSON.parse(p.stdout); } catch { console.error('ci/impact.js gave no plan'); return 2; }
  const { lavapipeIcd, resolveRenderer } = require('../test/cdp_kit/renderer');
  const perfShards = JSON.parse(execFileSync(NODE, [path.join(__dirname, 'perf_shards.js'), 'matrix'], { cwd: ROOT, encoding: 'utf8' }));
  const o = {
    ref, lint: !argv.includes('--no-lint'), perf: argv.includes('--perf'), force: argv.includes('--force'),
    perfArgs: (opt('--perf-args', '') || '').split(/\s+/).filter(Boolean), perfShards,
    glslTier: opt('--glsl', glslTier(process.platform, full)),
    lavapipe: process.platform === 'linux' && !!lavapipeIcd(fs, require('os').arch()),
    only: opt('--only') ? onlyRe(opt('--only')) : null,
  };
  // (lavapipe's environment: only where lavapipe is, for the steps that draw with it)
  if (o.lavapipe) o.lavapipeEnv = lavapipeEnv(process.env, resolveRenderer);
  const S = steps(plan, o);
  if (o.only && !S.length) return noneSelected('ci/gate.js', opt('--only'), steps(plan, Object.assign({}, o, { only: null })).length, 'steps');
  console.log(`the gate on this machine: ${full ? 'the whole gate' : `tier ${plan.tier}`}, reference ${ref.slice(0, 12)}, ${S.length} steps`);
  if (argv.includes('--print')) {
    for (const s of S) console.log(`${s.id}\n${s.cmds.map(([c, args]) => `  ${show(c, args)}`).join('\n')}`);
    return 0;
  }
  fs.mkdirSync(path.join(ROOT, '.ci', 'gate'), { recursive: true });
  const rows = [];
  let bad = false;
  for (const s of S) {
    const t0 = Date.now();
    let ok = true;
    for (const [c, args, extra = {}] of s.cmds) {
      console.log(`\n== ${s.id}: ${show(c, args)}`);
      // (extra.out: the command's output to that file as well; extra.ok: the exit codes that pass, null for any)
      const r = spawnSync(c, args, { cwd: ROOT, stdio: ['ignore', extra.out ? 'pipe' : 'inherit', 'inherit'], encoding: 'utf8', env: Object.assign({}, process.env, extra.env || {}) });
      if (extra.out) { fs.writeFileSync(path.join(ROOT, extra.out), r.stdout || ''); process.stdout.write(r.stdout || ''); }
      if (r.error || (extra.ok !== null && !(extra.ok || [0]).includes(r.status))) { ok = false; console.log(`== ${s.id}: exit ${r.error ? r.error.message : r.status}`); }
    }
    rows.push({ id: s.id, result: ok ? 'pass' : '**FAIL**', min: (Date.now() - t0) / 60000 });
    if (!ok) { bad = true; if (argv.includes('--bail')) break; }
  }
  const md = `### The gate on this machine: ${bad ? 'FAIL' : 'pass'}\n\nreference \`${ref}\`, head \`${git('rev-parse', 'HEAD')}\`\n\n${table(rows)}`;
  fs.writeFileSync(path.join(ROOT, '.ci', 'gate', 'summary.md'), md);
  console.log(`\n${md}\n(.ci/gate/summary.md)`);
  return bad ? 1 : 0;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { steps, glslTier, lavapipeEnv, table, defaultBase, INTEGRATION };
