# CI: the gate

The gate that every version passes (unit tests, GLSL tests, the image-quality suite, the perf suite with its 60 fps
budgets: [test/regress/README.md](../test/regress/README.md)) runs **on our own machines**, in one command:
`node ci/gate.js` ([The gate on this machine](#the-gate-on-this-machine)). A pull request's gate is its tier run there
(`node ci/gate.js --tier`), and a wave's full gate is the whole gate run on Alexander's orchestrator's machine
(CLAUDE.md, sections 3 and 4).

The workflows below run **only by hand**, and only Alexander starts one (#2379: the Gate used about 1.03M of GitHub's
shared hosted runner-minutes in a month). Their files keep the tiers and the jobs, so that `ci/gate.js` and a run by
hand do the same work:

| workflow | where | when | what it can tell |
|---|---|---|---|
| **Gate** (`.github/workflows/gate.yml`) | GitHub's machines: Linux, Windows, macOS | by hand (Alexander) | correctness everywhere: unit tests, shader conformance on Direct3D 11 and Metal, image quality; until the GPU machines are registered, also the perf suite's checks (its timings only reported) |
| **Lint** (`.github/workflows/lint.yml`) | GitHub's machines: Linux | by hand (Alexander) | ESLint, tsc and ruff (`ci/gate.js`'s lint step) |
| **GPU gate** (`.github/workflows/gpu-gate.yml`) | our Mac, and on request our Windows desktop ([RUNNERS.md](RUNNERS.md), #169) | by hand (Alexander; the desktop with *machines* `windows` or `both`); each run after an approval | speed with the suite's own tolerances on real GPUs (desktop and the emulated phone), and the same correctness checks there; by hand with mode `suites` and the input `suites` (a regex as `ci/browser.js --only`): only those browser suites, at the dispatched ref |

Both are split into many jobs (a GitHub job may run for 6 hours; the GPU machines' jobs for 5 days, but short jobs
show results sooner and can be re-run alone).

### How long it takes (GitHub's machines, measured)

| job | time |
|---|---|
| Unit tests | 5–7 min |
| Quality, each of the 9 shards | 3–6 min |
| GLSL on macOS, each page | 2–5 min |
| GLSL on Windows (software rendering) | `glsl` 1/8: 8–24 min; `inverse`, whole: 34–35 min; `adv`: `direct,keys,compile` 34 min, its chains 2 min a quarter (see below) |
| GLSL on Linux (SwiftShader, core tier, both sides) | `glsl` 1/2: 7–8 min, 2/2: 4–6 min; `adv` 3 min; `inverse` 2.5–3 min; `dh` (outright, one side) under a minute |
| Perf on Windows, each shard | 5–21 min; up to 36 when a unit is re-run |
| Browser, each of the 35 shards (Linux, lavapipe) | 7–16 min: a minute of setup and 6–15 min of suites (each suite's time is in `ci/browser_shards.js`) |

The `adv` page splits only its chains (`main`) into parts; its other sections (`direct`, `keys`, `compile`: 12-step
chains and the largest shaders) run whole, so in parts they ran once per part (a quarter of the page took 33–48 min,
an eighth 34–61). On Windows the Gate runs `adv` as two jobs (`--sections`): those sections, and the chains.

The whole Gate took 48, 61 and 34 minutes on its first three complete runs (every GLSL page ran, and the perf suite;
the last with `adv` in sections). A pull request that touches no shader code or GLSL test skips the GLSL pages and,
once the GPU machines are registered, the perf suite: unit tests and quality, about 7 minutes. One that does is held
by two 34-minute jobs on Windows: the `inverse` page (one seeded sequence, not split) and `adv`'s sections.

## CI tiers

Agents' pull requests merge in **waves**: each goes into an integration branch, and one wave pull request from that
branch into `main` gets the whole gate. So a pull request runs only what it can affect: `node ci/gate.js --tier`
diffs it against the integration branch, and `ci/impact.js` reads the files changed since that reference and picks
the jobs. A run of the Gate workflow by hand runs them all (T3, a run by hand); its plan job's **Tier** step is the
same `ci/impact.js`:

| tier | for | what runs |
|---|---|---|
| **T0** | every change (docs, unit tests, dev tooling alone) | the plan and the unit tests (lint: `.github/workflows/lint.yml`) |
| **T1 UI** | layout, CSS, strings, menus, the tour, the phone, a browser suite, the CI scripts | T0, the browser shards of the areas touched, and the `smoke` shard (`test/smoke_cmd.js`: English and Russian, 1440 and 390 px, the chain, the planes, the view switch; under a minute) |
| **T2 core** | the renderer or the maths (`cx`, `parse`, `funcs`, `homrange`, `inverse`, `critical`, `pieces`, `recognize`, `calc`, `region`, `curves`, `sphere`, `glsl` and `glslroots`, `palette`, the parts of `src/gl/`, and the app's regions, exact images, preimages and render parts), a GLSL, quality or perf test | T0, the GLSL pages whose inputs changed, quality (Linux only), the perf suite's checks, the `images`, `exact`, `deform` and `formulas` shards, and `smoke` |
| **T3** | the whole gate (`node ci/gate.js`, a wave's gate; a run of the Gate workflow by hand), `src/app/wrap.js`, `src/gl/wrap.js`, the app's core and start-up parts (`src/app/01-core.js`, `18-params.js`, `20-init.js`, `22-start.js`), `build.py`, `tools/src_parts.py`, or **any path the map does not know** | everything; quality on Linux, Windows and macOS |

- **The map** is one table in `ci/impact.js` (`MAP`, a comment per row; the shards of each area are `AREAS`): the
  first row whose pattern matches a path decides what it selects. A test helper or fixture selects the suites and
  unit tests whose source names it; a path nothing matches is T3 (fail safe). The app's test hooks
  (`src/app/21-test-hooks.js`, `window.__cmw*`) select the shards of the suites that call a hook the diff changes,
  read from the diff (#385); a changed line outside every hook, a hook something other than the browser suites and
  unit tests calls (the app, the quality and perf runners, `ci/`), or no diff to read (`--files`) is T3. `init()`
  (`20-init.js`) keeps only the start-up: an area's wiring is in that area's part (`19-shell.js` the header, menus and
  panels; `19-phone.js` the phone layout's adapter), so a change to it runs that area's shards (#385). A row can also
  select by the diff's lines: `src/page.html`'s export dialog CSS (`.xf-…`, `.modal.xf`, `#xf…`) runs the export shards
  too (`lines`; with no diff to read, they run). The draft chip runs the suites that read it, wherever they are (the
  area `chip`: the shards of the suites whose source names one of its classes, `CHIP`, its box's, its forms' and its
  parts'): its overlay (`src/construct/04-chip-overlay.js`) always, and a line that names one in its CSS, markup or
  layout (`src/page.html`, `src/phone.css`, `src/desk.css`, `src/construct/05-rows-inspector.js`, `06-export-keys.js`,
  `src/app/05-panes-rulers.js`, `09-pane-titles.js`, `10-tools-menus.js`). A line of a `src/gl/` part that declares,
  numbers or sets a uniform (`GL_UNIFORM`: a GLSL `uniform`, `SAMPLER_UNITS`, a setter such as `u1i(` or `gl.uniform4fv(`) runs the suites
  that read the programs' sources (the area `glsrc`: the shards of the suites whose source names `GLR._src`, such as
  `gl_uniform_units`). A suite file runs the shard it is in, a new one the catch-all `new`. `ci/suite_views.js` runs the shards of the suites whose entry differs from the reference's (a pin flip, a note; `suites`; with no diff to read, every suite's). Every GLSL page whose inputs
  (`ci/glsl.js`: its builder, its test file, the sources it reads) include a changed path runs, on both platforms.
- **The same build:** when a change touches the app (`src/`, `build.py`, `tools/src_parts.py`), the plan builds the reference and this
  change; when both `dist/` files are byte for byte the same (a move, a refactor that keeps the concatenated sources),
  the app's paths select nothing, so such a change costs T0.
- **A/A runs:** a paired job (quality, perf) chosen by a path outside the app (its runner, its scenes, `ci/quality.js`,
  `ci/perf_shard.js`) runs with `--force` when the app is unchanged, the same app on both sides, so the changed suite
  runs instead of reporting "nothing to compare" (the plan's outputs `quality_force`, `perf_force`).
- **Which pages a quality run compared:** each side stamps the hash of the `test.html` its server served
  (`app_sha1`, `app_sha1_source: served`; `checkout` only when the body could not be read), and the summary prints
  both. Different builds show different hashes. The same hash on a run that was not forced warns: both servers served
  one build, so the comparison compared nothing (#254).
- **Settle times on GPU laptops:** on a real D3D11 laptop (Iris Xe) the same scene's settle time swings from about
  1.4 s to 93 s, depending on which shader programs the driver is still compiling (#72, #238). A scene that does not
  settle within `run_quality.js --timeout-ms` (30 s) fails, and the second render on both sides usually clears it as
  noise. A runner that times out often can raise the limit with `CMW_QUALITY_TIMEOUT_MS` (suggested: 120000 on the GPU
  laptops), which `ci/quality.js` passes on; the hosted runners and the Mac keep 30 s.
- **The summary** of the plan job shows the tier, each changed path with the row that matched and what it selected,
  the jobs that run, and what was skipped. The **Gate** job passes when every job the plan chose passed and the rest
  were skipped.
- **No run reuses or waits for another** (#2379, `test/t_gate_workflow.js`): the **Gate** job is a verdict over its
  own run's jobs, it reads no other run, and no step polls or sleeps. A second run on the same branch waits for the
  first (the concurrency group) and does not cancel it.
- **The plan's outputs** `tier`, `why` (one line: the reason of the whole gate, or what each path selected) and
  `browser` (the shards) are also in the **Gate** job's summary.

Before pushing, see the tier and run it locally (the browser shards need the environment of the browser jobs: Locally,
below):

```sh
node ci/impact.js --base origin/claude/funny-darwin-l5uis3 --print   # what would run for this branch
node ci/impact.js --files src/tour.js,README.md    # ... for a hypothetical change
node ci/gate.js --tier                             # all of it, here (ci/gate.js: The gate on this machine)
```

**A train's floor and the report before a wave's gate (#3557).**
- **The floor:** a train's check runs every browser suite its diff reaches, as a floor beneath the suites picked for
  it. `node ci/impact.js --ref <train base> --head <train head> --suites` prints them, one a line: the suites of the
  plan's shards, smoke's included. The steps view's suites are in the views area's shards (`views-1` to `-4`,
  `formulas`, `misc-1`, `misc-2`, and `new`, which holds every suite no shard lists). `test/t_impact.js` checks that
  every shard with suites is in an area, and that each of the five changes behind #3557's unrun reds reaches its suite.
- **Named suites:** a row can name suites beside its shards (`named`), when a file's own suites sit in a shard too
  large to take whole. The plan lists them (`browser suites` in `--print`, `suites=` in `--github`), and `ci/gate.js`
  and `--run` run them in one `ci/browser.js --only` step. The maths rows (`src/{cx,…,glsl}.js`) name four sentinel
  glides, 427 s in all on lavapipe (drawn by `ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe …))`, 4 cores, #3577). The inverse
  pass's files (`src/{inverse,invops,invrept,invpatterns,glslroots}.js`) also name `steps_glide_inverse`, and the series
  reversion's (`src/{reversion,revworker,glslrev}.js` and `src/app/03-glide-rev*.js`) `steps_glide_rev`.
- **The suite map:** `ci/suite_reach.json` lists, for each part of the app and the GL (`src/app/NN-*.js`,
  `src/gl/NN-*.js`), the views suites that reach it: a function of that file ran in the suite, under V8's precise
  coverage, beyond the functions a plain load of the page runs (`test/suite_reach_load_cmd.js`). A module's body, a
  split file's closure and a function spanning two files don't count. `ci/impact.js` runs those suites by name for a
  change to the file. A file only the load reaches is `load`, one more than 60 suites reach `broad`; each gets its
  row's areas only, as does a file with no entry. `--print` says which.
  `node ci/suite_reach.js build` remakes the map (about 7 h on lavapipe, a suite at a time; a failed run leaves no coverage, so a failed suite writes no map), or in steps:
  `prep`, `run --only <expr>` per part (`--missing` for the suites with no coverage yet), `derive`. Its suites take the
  page's CDN files from `vendor/` (`CMW_VENDOR=1`), so it needs no network. `derive --unrun a_cmd.js,…` names suites
  that cannot run on the machine; the map lists them as `unrun`. `node ci/suite_reach.js check` checks its files, suites
  and head.
  It is rebuilt once a wave, as a pull request.
- **The report:** `node ci/reach_report.js <records> --base <wave base> --head <wave head>` lists the suites that no
  train ran after a change in their reach. For each it gives the last train that ran it and the changes since. The
  records file holds one train a line, `<train> <landed sha> <suite> …`, with the landed sha at least 7 characters and
  suites written without `_cmd.js`, as `test/fixtures/train_records.txt` shows. A suite no record lists counts as not
  run since the base. A change's reach is its plan without `--suites`' same-build check, so a comment-only change
  still counts.

## What runs

| job | what |
|---|---|
| **Unit tests** (Linux) | every `test/t_*.js`, and the gates' own tests (`test/regress/test_compare.py`) |
| **Browser** (Linux, in shards) | the functional browser suites (`test/*_cmd.js`: the tour, constructions, touch, phone layouts, the i18n walks, export, sound, ...), each in its own headless Chrome against this build, at most 8 shards of a run at a time (`max-parallel`: the runners are shared by every open pull request); their correctness checks gate, their timing checks are reported (see [Browser suites](#browser-suites)) |
| **GLSL** (Windows: the core tier in 6 jobs, every chain in 11; macOS 3 pages; Linux: the core tier in 5 jobs) | the GLSL pages on each platform's shader compiler (Direct3D 11's, Metal's, SwiftShader's): the GPU-vs-CPU conformance pages (`test/glsl_test.js`, `glsl_test_adv.js`, `glsl_inverse_test.js`), paired: this change fails only where it is worse than the reference on the same machine; and on Linux the `dh` page (`test/glsl_dh_orbit_test.js`, `glsl_dh_stop_test.js`), the Douady–Hubbard / Böttcher orbit's shader against other forms of itself on the same GPU (its orbit in an array, the full orbit without the early stop), which holds on any renderer, so it passes outright and has no reference side. A page whose shader code and tests did not change (the files its builder reads) is not run. Which chains: [GLSL tiers](#glsl-tiers) |
| **Quality** (3 shards × 3 systems) | the image-quality suite, paired |
| **Perf** (10 shards, Windows) | the perf suite, paired: desktop units and the **emulated phone**; its checks gate, its timings are reported (see below); only while the GPU machines are not registered (`GPU_RUNNERS`), or by hand (then macOS too) |
| **Gate** | passes only when every job the plan chose passed (perf: when it ran): make it the required check |

### GLSL tiers

Each platform's job is there for its own shader compiler:

- **Windows** (Direct3D 11 behind ANGLE, WARP on GitHub's machines): FXC, which inlines every call and unrolls
  loops. One link on WARP takes from seconds to minutes, and which program runs past the inverse page's wait
  (`WAIT_MS`, 120 s) changes from run to run: up to three such cases were not compared, and the job names them in its
  line and summary row and leaves them out of the verdict (`settlePending` in `ci/glsl.js`). More than three, the clip
  test or the REPT certificate (one program each for a whole check), or such a case on any other renderer, is an error
  each.
- **macOS** (Metal behind ANGLE, a virtual GPU): Apple's compiler, and a GPU's last bits in `exp`, `sin` and `cos`.
- **Linux** (Chrome's own SwiftShader, no `CMW_ANGLE`; a local browser-suite run uses lavapipe instead where it is installed, below): CPU WebGL2. Headless Chrome falls back to it without a
  usable GPU, and the figure exports render on it. Its built-in `sin` and `cos` keep only Vulkan's minimum accuracy
  (#1739), and it has corner cases of its own (`atan(−0, x)`, #1709). The Linux browser jobs render with lavapipe
  instead, which is not SwiftShader.

Windows compiles every shader program on the CPU (Direct3D 11's compiler), so all the chains of the GLSL pages take
hours there; macOS takes minutes; SwiftShader compiles a program on one core of the GPU process, so its core tier of
the `glsl` page takes about 6 minutes a side. The chains are in two tiers (`test/glsl_tiers.js`, by name, so adding a
chain moves no other):

- **core**: every hand-written chain (catalog defaults, natural paths, regressions, errors, d/dz, the special
  functions, series, recurrences, repeats, ...) and a fixed eighth of each random family; on the `adv` page its
  chains and the `keys` section.
- **deep**: the rest of the random families, the `adv` page's `direct` and `compile` sections, and the chains in
  `SLOW` (the slowest on Windows).

The Gate (`gate.yml`, GitHub's machines):

| run | Windows | macOS | Linux (SwiftShader) |
|---|---|---|---|
| a run by hand (the only one: #2379), *glsl* input `all` (the default) | all | all | core |
| a run by hand, *glsl* input `core` | core | all | core |

On Linux the `glsl` page runs in halves (`--part 1/2`, `2/2`), `adv`, `inverse` and `dh` whole: five jobs, about 20 minutes
of machine time together. `GLSLTiers.SWIFTSHADER_HANG` (`test/glsl_tiers.js`) names chains whose program SwiftShader does not
finish (minutes of one core, then the GPU process is lost and every later chain errors): `GLSLTiers.keep` leaves them out when
the page's renderer is SwiftShader, and the job summary names each with its reason ("not run on SwiftShader"); Windows and
macOS run them. A chain's cost there is its first draw (SwiftShader makes the pipeline then, from SPIR-V, with
every call inlined; compile and link take milliseconds), and it grows faster than the shader's size with the number of call
sites of the big functions, so the generated GLSL calls `cxs0_sraw` and the inner `cxs0_sg<p>` from one site per level
(`test/t_glsl_sheet_calls.js` counts them). A reference whose `test/glsl_tiers.js` has no such set (one from before it) has its
pages built with this change's `test/glsl_tiers.js` (`ci/glsl.js`), so both sides run the same chains and the `glsl` page is
compared on Linux too.
`GLSLTiers.LAVAPIPE_CRASH` is the same for lavapipe on LLVM 20 or older (Mesa's llvmpipe on Vulkan, a Linux machine's software
renderer when it has no GPU; Mesa 25): `sheets sqrt d d` crashes the GPU process in its draw whatever runs before it, which made
every later chain of a long run error; `GLSLTiers.keep` leaves it out there. The Gate's browser job (Ubuntu 26.04, Mesa 26, LLVM
21) runs that chain once, in its `smoke` shard (`node ci/glsl.js --only glsl --filter 'sheets sqrt d d' --expect-compared 7172`), so a Mesa that crashes
on it again shows there. `--expect-compared N` fails a page that compared fewer than N values: on a lavapipe that leaves the chain
out (LLVM 20 or older, which the Mesa cache could fall back to) the page passes with none; #1835 lifts the entry when no Mesa in use crashes. Both sets are in `GLSLTiers.NOT_ON`, and the page's line in
the summary names each chain left out, with its reason ("not run on lavapipe (#1815): …").

The GPU gate (`gpu-gate.yml`, our machines). Its events run the Mac alone; the Windows desktop runs on request, by hand
with *machines* `windows` or `both` (#169). Windows compiles on one core (FXC): the glsl page alone took over 170
minutes a side on the laptop on the nightly run of 2026-10-29, which its single job never finished. So every chain
runs there in ten jobs, the glsl page in eighths (`--part i/8`) and adv and inverse whole:

| run | Windows | macOS |
|---|---|---|
| a run by hand, *machines* `mac` (the default) | not run | all |
| a run by hand, *machines* `windows` | all, ten jobs | not run |
| a run by hand, *machines* `both` | all, ten jobs | all |

A page whose shader code and tests are the same as the reference's is not run unless forced (the *force* input), so
a run covers every chain only with *force*. The cold cost
of adv and inverse on the laptop is not measured yet (inverse cannot be split): a red inverse job on the first by-hand
run with *machines* `windows` or `both` is that cost first, not a regression.

**A release tag** needs its wave's full gate green: Alexander's orchestrator runs it on its own machine on the wave
PR's head (`node ci/gate.js`, [The gate on this machine](#the-gate-on-this-machine)) and puts its summary table in the
wave PR; the wave merges into `main` when the gate is green, and Alexander then pushes the tag (CLAUDE.md, section 4). A GPU gate run (every chain with *force*; *machines*
`both` for a Windows result) is by hand, when Alexander asks for one.

**The release table of program-text hashes** (`ci/program_hashes.json`, #4047): the hashes of the prestart and first-glide program texts, built offline
by `tools/prog_hashes.js`, which returning visitors' shader caches are keyed by. `test/t_program_hashes.js` fails when the table's `head` differs from the
source; an edit that is meant to change those texts runs `node tools/prog_hashes.js --write` and commits the table. When the wave is merged, before the tag,
`node tools/prog_hashes.js --release TAG` records the head under the release, with the rows that changed since the release before; the test
prints when `GLChain.LIB` or the inverse program's shared text changed since the last recorded release.

`ci/glsl.js --tier core|deep|all` runs one tier locally. A page whose browser uses no CPU for `CMW_GLSL_STALL_MIN`
minutes (the GPU gate: 20) is stuck (a lost GPU, a hung driver): it fails as *stalled* then, not at the job's
timeout. The Gate (`gate.yml`) runs on GitHub's machines only and never waits for one of ours; the GPU gate's pull
request and by-hand runs replace the one before them on the same branch.

### Paired gates

GitHub's machines differ from run to run and render in software, so a stored baseline means nothing there. The
quality and perf jobs are **paired**: they build the **reference** app (a pull request's base commit; for a push to
`main`, the previous `main`; by hand, any commit) in a git worktree under `.ci/`, then run every scene or unit on the
reference and on this change back to back, on the same machine, and gate this change against the reference with the
suites' own tolerances (`compare_perf.py --paired` with its 60 fps budget and `perf/accepted.json`;
`compare_quality.py`, the bounded controls' golden diff taken against the reference's renders). A failure is re-run.
A failing perf unit runs twice more on both sides, with the sides swapped (on some machines the side measured second
is slower), and a metric fails only when the medians of the 3 attempts fail and most attempts, each against its own
reference, fail too. A failing quality run renders once more and fails only if it fails twice. A perf check or
absolute limit that fails on the reference too (a software renderer misses the 250 ms first draw of an inverse
program, or a 6 ms mesh slice, whatever the change) is listed as such and does not fail. When a change does not touch
the app (`src/`, `build.py`, `tools/src_parts.py`), the paired jobs report "nothing to compare" and pass.

GitHub's machines are virtual and shared, and their timings say little about this app's speed. Measured on changes
that did not touch rendering: single settle times from −90 % to +300 %; on macOS, within one attempt, wheel zoom
47–77 % faster and pans 47–156 % slower; on Windows, one input's CPU time 3.8 ms on one attempt of the reference and
14.8 ms on the next. No tolerance separates a regression from that. So the Gate's perf jobs are **advisory** for
timings and memory (`--advisory`, with 3-fold allowances, `--tol-scale 3`): what got worse is listed in the summary and
raises a warning, and does not fail the Gate. Their checks still gate: a view that does not move, a shader compile
during a hover, a missing value or a timeout, a page error. Speed is gated with the suite's own tolerances (1.15 × a
frame, 0.90 × the frames per second) on our own machines, in the GPU gate.

On the Mac with a GPU, quality is also gated against the committed baseline (`--absolute`), recorded on a Mac GPU: that
check reuses this run's metrics, whose bounded controls' golden diff was taken against the reference's renders, so
it reads only `test/regress/quality/baseline.json`'s metrics; the committed `quality/golden/*.png` are not diffed in
CI (they serve `test/regress/quality/run.sh` by hand). The GLSL pages `glsl` and `inverse` must also pass outright (`--absolute glsl,inverse`).
`adv` is paired only: it fails 304 values on the Mac, in 10 chains near removable singularities ((e^z − 1)/z,
(1 − cos z)/z², a cancelled rational, twelve#0–2), as every release since v14 did.

### The phone

The perf shard `phone` emulates a phone in the same headless Chrome: a 390 × 844 mobile viewport at device pixel
ratio 3 (the app's phone layout), touch input, and the page's main thread slowed 4× (DevTools' mid-tier mobile; the
GPU stays the machine's). Units: opening the app, one-finger pans, Landscape orbits, loading examples
(`test/regress/perf/run.js`, `phone.*`). It runs on every machine of both workflows. It is an approximation of a
phone, not a phone.

## Browser suites

The functional suites in `test/*_cmd.js` (command files for the headless-Chrome daemon of `test/cdp_kit`) run in the
**Browser** jobs on GitHub's Linux machines (every shard, in a run by hand) and in `ci/gate.js` here (the shards a change can affect with `--tier`: [CI tiers](#ci-tiers)). `ci/browser.js` builds
the app, serves `dist/` on a free port, and runs each suite in a fresh copy of the daemon (its own Chrome and profile)
pointed at that server (the kit's port in the copy's `cdpd.js`, and `CMW_PORT` / `CMW_BASE` for the suites that read
them). It reads each suite's verdict from its result (`{ pass, fails }`, `{ pass, of }`), writes one summary row per
suite, an error annotation per failing suite, and the results (JSON; a failing suite's screenshots) as the job's
artifact.

- **New suites run with no edit:** every `test/*_cmd.js` runs unless `ci/browser_suites.js` excludes it (each with
  its reason: benchmarks, recorders and screenshot writers that give no verdict, suites another job runs, superseded
  release smokes, and suites that need the GPU machines). One not listed in `ci/browser_shards.js` runs in the shard
  `new`; move it to a shard once its time is known. The plan job checks that every suite is in exactly one shard.
- **Timing is reported, not gated.** Speed is gated by the perf suite on our GPU machines; GitHub's machines render
  WebGL in software (the browser jobs use Mesa's lavapipe, ANGLE's Vulkan back end on llvmpipe, which drew the app
  2-4 times faster there than Chrome's own SwiftShader: frames of 0.15-0.6 s at 1440 x 900). A suite's timing checks
  (BUDGET60 frame budgets, long tasks, the tour's 3 s advance to ±150 ms, …: `TIMING` in `ci/browser_suites.js`) are
  listed with their numbers in the summary and a warning, and do not fail the job. Where one condition also asserts
  something else (the drag drew frames, the step did advance), the check counts as timing only when that part held.
  Every other check gates.
- **Rows that made no check** (`noCheck` in a suite's result, `ci/browser_no_check.js`): a suite that cannot test a row when the
  runner is late (tour_auto's 400 ms spike rows when the poll came too late for them) passes it and lists it in `noCheck`.
  The log, the head line (`, N no check`) and the summary show those rows, and a warning names them; they do not fail the job.
  (Not `skipped`: tour_phone and tour_audit return that for the tour's "step skipped" log lines, which a normal run has.)
- **Software-renderer failures** (`SOFTWARE` in `ci/browser_suites.js`): a few correctness checks need several frames
  in a short window (a voice update in each of 60 frames, a Loop that moves t within 1 s, a ring drawn 450 ms after
  a layer opens). Each is listed with its reason and a predicate on the check's own detail that holds only for that
  cause (no frame missed, t still moving, the program still compiling), is printed in the summary, and does not fail
  the job; the GPU machines run the suites at full speed.
- **Mesa's lavapipe** (`ci/lavapipe.sh`, the step *Mesa's Vulkan drivers*): each job installs `mesa-vulkan-drivers`.
  It downloads the files the image lacks from Ubuntu's mirrors with the image's own package lists (no refresh: seconds;
  on the 26.04 image two files, the package and `libdisplay-info3`, both `amd64v3` builds) and installs them with `dpkg`. Those files are kept in an Actions cache,
  keyed by the runner's Ubuntu release (`ImageOS`) and the package's version in the image's lists, what the files
  depend on: a new image of the same release with the same version finds them (GitHub's images change weekly, the
  package seldom). When the key has no entry, the restore takes the newest entry of the release (`restore-keys`, the key
  up to the version). A job that installed from a mirror saves the files when the key had no entry and the version
  installed is the key's (`dpkg-query`, the step outputs `version`); a pull request's run restores what it saved
  itself or what main's runs saved. GitHub evicts an entry after 7 days unused.
  - **When Ubuntu's mirrors cannot be reached**, cached files of the key's version are installed after that first
    download fails. With
    none, or when they do not install, the same version comes from a fallback mirror on another domain:
    kernel.org's mirror of Ubuntu's archive (`https://mirrors.edge.kernel.org/ubuntu`), which a DNS failure of
    `*.ubuntu.com` leaves reachable. Ubuntu's list of archive mirrors has kernel.org's once, as "Kernel.org" at
    `mirrors.us.kernel.org`, for http, ftp and rsync; `mirrors.edge.kernel.org` is kernel.org's HTTPS front for its
    mirrors and is not on the list. What keeps the files intact is apt's check of the mirror against Ubuntu's archive
    keyring, as for Ubuntu's own mirrors. The fallback has a sources file and package lists of its own (the runner's
    are untouched). Then come 2 more downloads from Ubuntu's mirrors, each after a wait (10, then 20 s) and a refresh
    of the lists.
  - **After a Mesa update**, until GitHub's image has it: each pocket's package list names only its newest version,
    so the fallback fails (apt: `Version '…' was not found`) unless the image's version is still published in the
    security pocket (an older version can stay there after the updates pocket has moved on: 25.2.8-0ubuntu0.24.04.2
    stayed in noble-security after …04.3 replaced it in noble-updates). The downloads with refreshed lists install the
    newer version, which the job does not save under the key that names the image's.
  - **Last, an older version from the cache:** when no mirror gave the key's version and the restore matched the
    release prefix alone, the cached files of that other version are installed. `dpkg` checks their dependencies, so a
    copy that does not fit the image fails at its install, and the job does not save them.
  - **Time limits:** each apt call is stopped after 15 s for a download and 25 s for a refresh of the lists (apt does
    not retry by itself), and an attempt whose refresh got no answer downloads nothing. With no mirror answering and no
    cache, the step fails within 2 minutes when SIGTERM stops apt, and within 140 s when apt has to be killed
    (`timeout -k 5` sends SIGKILL 5 s after SIGTERM).
  - **It fails loudly:** a job that ends the step without the package installed (`dpkg -s`) or without lavapipe's ICD
    file (the `lvp_icd*.json` the package lists) fails there, with the annotation *Mesa (lavapipe)* naming the cause:
    the time limits when every apt call was stopped at its limit; otherwise how many calls ended with an error (apt's
    errors are in the log), got no answer, ended without an error but downloaded no files, or were refreshes of the
    lists that ended without an error (apt exits 0 even when it could not fetch, e.g. in a fast DNS failure: its
    "Failed to fetch" warnings are in the log); and whether the cache had a copy for the release. Without
    lavapipe Chrome has no Vulkan driver and no WebGL2. Each part's time is in the step's log.
- **The image:** the browser jobs run on `ubuntu-26.04`, by name, not `ubuntu-latest`. The layout gate takes the
  baseline entry of the renderer it runs on, and the baseline holds no entry for 26.04's lavapipe (`Vulkan 1.4.335`,
  LLVM 21.1.8), so a job on this image fails the layout shards until that renderer has an entry
  ([Layout invariants](#layout-invariants-and-visual-inspection-470)); and while `ubuntu-latest` moves from one
  image to the next, the jobs of one run land on either. The other Linux jobs draw nothing with lavapipe and run on
  `ubuntu-latest` (Quality's Linux row and the Linux GLSL jobs draw with SwiftShader, and pair both sides on one
  machine).
- **llvmpipe emits AVX code only** (`GALLIUM_OVERRIDE_CPU_CAPS: avx` in the browser job's env, #1507): LLVM 21, in Mesa
  26.0.8's lavapipe, miscompiles sin∘√'s glide through sin's step (mode 1, the root in full, then sin's path) on
  GitHub's AMD Zen 4/5 machines (EPYC 9V74, 9V45): NaN at every point, while their Zen 3 (EPYC 7763) and Intel
  (Xeon 6975P-C) machines compute it. Each job gets one of these machines at random; without the setting,
  `deform_range_gl_cmd.js` and `deform_range_cmd.js` fail on the Zen 4/5 ones, and `test/t_lavapipe.js` checks that
  every job that draws with lavapipe has it. Without AVX2, FMA and AVX-512 the four slowest shards took 1 to 8 % longer
  (each run twice on one machine: views-2 2300 → 2484 s, export-4 1470 → 1556 s, views-3 1652 → 1726 s, tour
  1158 → 1169 s). Users on llvmpipe with such a CPU still meet the fault: #1735.
- **A fresh Chrome per suite:** each suite starts on `about:blank` in a new profile (on a development machine one
  long-lived daemon runs many suites). A suite opens the app before it calls into it, and its first look at the console
  sees everything since Chrome started (`dist/favicon.ico` exists for that reason).
- **Extra pages:** the v16.2 and v16.3 test pages some suites compare with are built from their release commits
  (`ci/reference.js`), and the published page is wrapped as a host serves it (`smk_pub.html`, the release smoke).
- **Known failures** (`KNOWN` in `ci/browser_suites.js`): app bugs and open questions, each with its reason (and a
  predicate where the check's name covers more than the bug), are printed in the summary and do not fail the job.
  Fix the app, and remove the entry.

### Layout invariants and visual inspection (#470)

**`test/layout_invariants_cmd.js`** checks the page's boxes with no one looking, through `test/lib/layout.js`:
- no two visible controls or text boxes overlap, except across a layer meant to sit on top (a menu, a sheet, the tour);
- the topmost element at each control's centre is that control;
- the boxes declared centred are centred, within 1 px;
- no text is cut by a box that can't scroll, except a declared ellipsis;
- no control's text shows past the control's own box (a label wider than its button, with nothing to clip it);
- a desktop toast covers no control; placed, it is centred on its place (in the chain head, inside it, with Clear chain
  stepped aside); unplaced, it covers no plane;
- no horizontal page scroll, and nothing visible is cut by the viewport's edge;
- targets are at least 24 px with a mouse and 44 px on touch, or spaced as WCAG 2.2's 2.5.8 allows;
- a control focused from the keyboard shows it, and its ring isn't cut;
- the boxes declared whole (`INTENT.whole`: the open key of Look down and the Stack on a phone) show all they hold: no content past their own box, so no scroll to reach it (`scroll-cut`, #2418);
- the rows declared even (`INTENT.rows`: the segmented controls of three members or more, the steps view's track, the phone's tool rail, in landscape a column) are evenly spaced, within 1 px; a row that wraps onto a second line is skipped; `test/layout_rows_cmd.js` moves one member of each by 3 px and expects the check to report it.

It runs over the matrix of `test/lib/layout_matrix.js`:
- **sizes:** phones 360, 390 and 412 portrait, 740×360 and 915×412 landscape; desktops 1024, 1280 and 1440;
- **themes:** light and dark;
- **states:** the start, the Landscape and the Sphere, the menus, the Inspector, the tour strip, the export dialog and the
  phone's sheets; the Line integral popover on an open and on a closed curve (phone, #2191); the open Look down / Stack key on its own page load, seeded with M3 and a disc on w₁, at 360, 568×320, 600×320 and 740×360 (phone, steps view, #2418); and, on a phone at 360 px, each tour chapter's longest step (its lead, text and task, in the language shown;
  `tour longest <chapter>`, #565).

There is one run per language (`en`, `ru` and `it`). Its result's `report` lists each violation once, keyed by its
boxes' structure rather than their words, with the number of points it was seen at, where, and a marked screenshot of
its first point (`shots/`, kept in the job's artifact although the suite passes: `keepShots` in `ci/browser_suites.js`).
- **The gate** (on, `mode: 'gate'` in `ci/browser_suites.js`): `ci/layout_baseline.json` holds, per run, one entry per
  renderer (`test/lib/layout_baseline.js`), and a run is gated against the entry of the renderer it runs on. A row
  whose key that entry lacks fails the job, and so does a state that opened for the entry and doesn't now. The
  entry: our machines' lavapipe (Ubuntu 24.04's `mesa-vulkan-drivers` 25.2.8: Vulkan 1.4.318, LLVM 20.1.2), made
  locally. Another matrix, a renderer with no entry (a machine's new Mesa or LLVM, or GitHub's `ubuntu-26.04` image),
  or one that could not be read (no WebGL2) fails too. A run by hand on GitHub's image needs
  `node ci/layout_ratchet.js update --init` on its results first, and the Gate workflow must first be enabled in the
  repository settings.
- **Which lavapipe the local gate uses:** Ubuntu 24.04's `mesa-vulkan-drivers` 25.2.8, through its ICD file. The
  first line of `ci/browser.js`'s output names what drew; it must read `Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits)`.
  Any other lavapipe has no entry and fails, by design. For example, a container whose `VK_ICD_FILENAMES` points at
  `/opt/lavapipe` draws with `Vulkan 1.4.335 (llvmpipe (LLVM 20.1.2 …`. Set the variable to the package's file, as
  below.

  ```sh
  sudo apt-get install mesa-vulkan-drivers        # 25.2.8-0ubuntu0.24.04.5 on Ubuntu 24.04
  python3 build.py
  export GALLIUM_OVERRIDE_CPU_CAPS=avx CMW_ANGLE=vulkan VK_ICD_FILENAMES=/usr/share/vulkan/icd.d/lvp_icd.json CMW_VENDOR=1 \
    CMW_CHROME_ARGS='--no-sandbox --enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface'
  node ci/browser.js --no-build --shard layout-1   # en, and the rows and ground suites
  node ci/browser.js --no-build --shard layout-2   # ru and it
  ```
- **A new renderer's entry** is made at a head whose matrix is the other entries' (a head the gate passed on), never
  on whatever head is at hand. Each run's result is `.ci/browser/layout_invariants_cmd.js_<label>_.json`; copy the
  three out between shards, since each `ci/browser.js` run clears `.ci/browser/`.
  1. `node ci/layout_ratchet.js check <the three results>` names, per run, the renderers that have entries and every
     difference from them: `NEW <key>` (the run has it, they don't), `GONE <key>`, `skipped: <state>`, `opened: <state>`.
  2. Look at each difference on the row's screenshot (`shots/`). Only one that is the renderer's own (a font's
     metrics, a pixel's rounding) may go in; a layout change is fixed.
  3. Write the entry: `node ci/layout_ratchet.js update --init [--own '<difference>'… --why '<reason>'] <the three results>`.
     It refuses a run over another matrix than the other entries', and any difference not named with `--own`; the
     named ones and the reason are kept in the entry (`own`). It adds or replaces only that renderer's entry; the
     others stay as they are.
  4. A renderer that could not be read (none, or `unknown`: Chrome with no WebGL2) never gets an entry, and its runs
     always fail.

  The local entry was made this way at b3b0b5e0d: each run's keys, states and point counts were CI's, with no
  difference to name.
- **The baseline only goes down**, as with the lint ratchet. When a PR fixes rows, the job's summary lists them, and
  `node ci/layout_ratchet.js update <the saved job logs, or .ci/browser/layout_invariants_cmd.js_<run>_.json>` lowers
  it. It reads the `LAYOUT-RESULT` line of a job's log, so no artifact download is needed.
- **New rows:** a new violation is fixed, or, when it is meant, declared in the suite's `DECLARED` with its reason (ux
  reviews it). `update --init` takes in only a run with no entry for its renderer, or one over another matrix. A PR that
  changes the checks themselves (`test/lib/layout.js`, `DECLARED`) takes their new keys in with `update --rules`; its
  diff shows why. The baseline holds only real, known violations, each one meant to be fixed, most with an issue.
- The points a row is seen at are reported, not gated.
- **Which PRs run it:** a change to the suite or its libraries; the shell (`19-shell.js`) and the phone's files run
  `layout-1` (en), the languages' tables `layout-2` (ru, it); every T3 runs both.
- **The design intent** is declared in `INTENT` (`test/lib/layout.js`) or on the element: `data-layer` (sits on top),
  `data-center="x|y|both"`, `data-ellipsis`.
- **The violations that are meant** are declared in the suite's `DECLARED`, each with its reason.
- **One state by hand:** `LAYOUT_CFG` in a preamble narrows the matrix, e.g.
  `const LAYOUT_CFG = { langs: ['en'], sizes: ['390'], states: ['sheet edit'] };`.

**`tools/inspect.js`** renders two builds over the same matrix and writes an HTML gallery. Each point shows the base and
the head side by side with their difference, the share of pixels that changed, and the checks' results: new at the
head, gone, or kept.
- **Cloud sandbox:** use the sandbox's settings (above).
- **Alexander's Mac:** use Chrome with the real GPU (ANGLE Metal). This is the one command:

```sh
npm ci && node tools/inspect.js --base origin/claude/funny-darwin-l5uis3 --head origin/<the PR's branch>
# --full for every language and size; --sizes 390,1280 --states 'start,sheet edit' --langs ru to narrow it
# the gallery: .ci/inspect/<base>-<head>/index.html (publish it as a private Artifact; never commit the pictures)
```

### Standards check

`node ci/standards.js --ref REV` (the Plan job runs it against the paired gates' reference) reads the lines a change
adds to `src/`, `ci/`, `test/` and `tools/` (generated files excluded) and reports what CONTRIBUTING.md's Code rules
let a script see: history words and version, wave or changelog labels in a comment (`history`), plan labels such as an
item of an issue or a plan's phase, `(P3b)` or `phase P13`, outside `test/` (`plan`), and a test file (`test/t_*.js`, `test/*_cmd.js`) whose diff removes more assertions than it adds
(`asserts`; assertions moved into a test file the diff creates, a split, are not counted as dropped), and a line of code in
`test/` that builds a `keydown` without `cancelable` (`keydown`: in the page it is then not cancelable, so a handler's
`preventDefault` is lost on it, #3664; the kit's `key()` and `escIn(css)` press keys as a person does, and a dispatch meant to be
non-cancelable says `cancelable: false`). The words `was`, `now` and
`no longer` count only beside a verb of change, so a comment that describes the code as it is stays clean. It reports in the job summary and as warning annotations on the lines; with
`--block`, as the Plan job runs it, it exits 1 when it finds anything, so a finding fails the Gate. A version inside a path or a file name
(`notes/constructions-v16/`) is a name, not a label. An added line opts out with `standards-ok: <reason>` in its comment (a
test file opts out of the assertion count with the marker on any line it adds); a marker with no reason is a finding.
A deleted suite carries no added line, so it is retired instead (`retired`): the change names it in the ledger
`ci/retired_suites.js`, one line with the reason it goes and what covers it, and drops it from what runs (from
`ci/suite_views.js` and `ci/browser_shards.js`, or from `ci/browser_suites.js`' EXCLUDED); its assertions then do not count
as dropped. A suite that no shard line named at the base ran in the catch-all shard, so it has no shard line to drop; a unit
test (`test/t_*.js`) runs because it exists, so its ledger line alone retires it. A ledger line for a file the change does
not delete is a finding.
The word lists are `HISTORY` and `PLAN` in the script.

### Perf on a loaded machine

A reading taken while something else runs on the machine says nothing about the code. The paired perf shards on our own
machines (`ci/perf_shard.js` without `--advisory`; GitHub's machines are never idle and are not guarded) therefore:
1. wait, before each measured pass, up to 5 minutes for the 1-minute load to fall under `max(4, 0.45 x cores)` (4.5 on
   `mac-gpu`), and log the load before and after and the busiest processes (`ci/perf_busy.js`), so the log shows whether
   the load is ours (the two `build.py` runs) or not;
2. pass that limit and `--load-wait 60` to `run.js`, whose `meta.busyUnits` then lists every unit that started busy (the pair
   still runs: both halves see the same machine);
3. mark a FAIL of such a unit **BUSY** in `compare_perf.py`: reported, never counted, and the unit is run again with the
   units that failed. A unit that started busy in any pass counts as red only with 2 passes that started quiet
   (`merge_runs.py` records `meta.passBusy` and `meta.passUnits` per pass). When no metric counts as failed but some FAIL was
   BUSY, `compare_perf.py` and the shard exit **3**, "invalid: machine busy": no verdict either way; run again on a
   quiet machine.

The browser suites that time a section (`standin_clock_cmd.js`, `steps_fix_cap_cmd.js`, `steps_hue_fade_cmd.js`,
`steps_pan_peel_cmd.js`, `steps_staged_skip_cmd.js`, `steps_standin_bare_cmd.js`, `steps_standin_tie_cmd.js`,
`steps_standin_zoom_cmd.js`, `steps_strip_recheck_cmd.js`) judge it with `ci/perf_busy.js`'s guard: `guardWait` waits for a
quiet machine and starts the section, and `sectionGuard` reads it at the end, sampled every second in between. Which
guard judges is the platform's, and every noCheck line names it:
- **The foreign-CPU guard, where `/proc` is (Linux, the llvmpipe runners).** On 4 cores a quiet run's own llvmpipe threads
  lift the 1-minute load to 2.4–3.1, so the load cannot tell quiet from disturbed (#4068). The guard reads the CPU spent
  outside the suite's own process tree over the section, in cores: `/proc/stat`'s busy jiffies (user, nice, system, irq,
  softirq; not idle, iowait or steal) less the tree's (the daemon, Chrome and every descendant, walked again by ppid at
  every sample; a child reaped mid-section counts through its parent's cutime and cstime), over the wall time and HZ.
  The tree's own share of irq and softirq reads as foreign, a slight overestimate that is not corrected. A section is
  quiet under `FOREIGN_MAX` foreign cores, calibrated below. The 1-minute load stays in each row's info beside the
  foreign reading, so the two can be compared across trains.
- **The load guard, where there is no `/proc` (`mac-gpu`, Windows).** The 1-minute load under `max(4, 0.45 x cores)` (4.5
  on `mac-gpu`), at the start and at every sample up to the end (#3970). The Windows runner's guard is Pietro's call.

A suite returns its guard's tally as `guard` (`guardTally`: each timed reading with its foreign cores and load). A suite
whose every timed row went to noCheck tested nothing: `ci/browser.js` reports it **not judged**, never as a pass, and exits
3 when nothing failed, so the flake ladder runs it again (`ci/browser_no_check.js`'s `notJudged`). A row whose bar does
not hold on the renderer (another than llvmpipe) is not a timed reading.

**`FOREIGN_MAX` (calibration, #4068).** On the 4-core llvmpipe runner (Vulkan 1.4.318), with the probe suites
`standin_clock_cmd.js` and `steps_strip_recheck_cmd.js` (their four timed rows), every row judged:

| burners (k) | runs per suite | foreign cores | 1-min load | rows over their bar | noCheck at 0.25 | noCheck under the load guard (4) |
|---|---|---|---|---|---|---|
| 0 | 6 | -0.12 to 0.15 | 1.46 to 3.70 | 1 of 24 (standin_clock's pending first, 407.7 ms, foreign 0.00) | 0 of 24 | 0 of 24 |
| 1 | 4 | 0.91 to 1.07 | 2.12 to 3.03 | 1 of 16 (strip_recheck, 2,637 ms, foreign 0.96) | 16 of 16 | 0 of 16 |
| 2 | 4 | 1.91 to 2.03 | 1.52 to 3.84 | 5 of 16 | 16 of 16 | 0 of 16 |
| 3 | 4 | 2.32 to 2.77 | 2.13 to 4.86 | 6 of 16 | 16 of 16 | 10 of 16 |

The burners are `node -e 'for(;;){}'`, outside the suite's tree. The quiet set (k = 0) gives Q = 0.15 (its largest) and
SD = 0.060; the drift onset D is the smallest foreign reading at which a row went over its bar under a burner, 0.96 (k = 1's
smallest reading is 0.91; the one quiet row over its bar read 0.00, a breach of that bar, not drift). The limit is
min(Q + 2 SD, (Q + D) / 2) = min(0.27, 0.55), rounded down to 0.05: **0.25**. A negative reading is a short section's
rounding: `/proc/stat` counts whole ticks, a process's times are scaled from its run time.

`test/t_perf_busy.js` (the wait and the section's watch with a fake load source and timer, the mutant that reads the two
ends only, and the foreign-CPU guard on a fake `/proc`: the tree walk, a late fork, a child reaped mid-section, a burner,
the platform switch, the tally and `notJudged`) and `test/regress/test_compare.py` (BUSY, the two clean passes, exit 3) test it.

### The glide-work ratchet (#2785)

A glide's frame times on software GL swing by more than any tolerance, so the perf suite only reports them. The work a
glide frame does is the same on every run of a build, so `ci/glide_ratchet.js` counts it and gates it, as the
lint and layout ratchets do: it may not grow beyond `ci/glide_baseline.json`, and the baseline only goes down.

- **How it measures:** over the glide scenes of `tools/glide_perf.js` (`poly`, `rat`, `def`, `defin`, `pull`, `land`,
  `gamma` and `zeta`), with the glide's clock fixed (`__cmwSteps({ clock: 50 })`: the same frames at
  the same places on any machine), render-ahead held live, the colour layer at full resolution and the background jobs
  held during the measured glides. `tools/glide_kit.js`'s `WORK` counts each frame on the move: WebGL draws, vertices,
  the pixels the draws' viewports cover, draws that cover the whole drawing buffer, uniform calls, the synchronous calls
  to the GPU process (`getParameter` reads, `gp`: the names Chrome answers in the page, `PAGE_SIDE_PARAMS`, and the
  timer poll's `GPU_DISJOINT_EXT`, read as often as timing results arrive, are not counted; `getError` calls, `err`;
  `checkFramebufferStatus` calls, `fbs`), and per GPU-layer pass (`GLR.*`) its calls and the draws inside it.
  `isEnabled` is answered in the page for every cap, so it is counted by `tools/glide_perf.js`, not gated. Which names
  and caps are page-side was measured on Chrome 153 (#3301, #3323): when the CI Chrome's major version changes, measure
  them again (the timing tables are in those PRs).
- **What fails:** any rise above the renderer's entry, with no tolerance: the frames per run (either way), the median
  and mean draws, the full-buffer draws, vertices, pixels, uniforms, the GPU-process calls (an entry without `gp`, `err`
  or `fbs` has 0), and each drawing pass's calls and draws. While the clock is fixed, the scratch evaluations' sweep
  is held (#2799), so these counts repeat exactly from run to run; the means are kept to 4 decimals, so one count more
  in a glide shows. A pass the entry lacks is a rise from 0, and a pass that makes no draw (a CPU step) is reported,
  not gated. A renderer with no entry fails, and so does one whose name could not be read.
- **Where it runs:** in the gate on this machine (`ci/gate.js`, step `glide`), on the build, wherever lavapipe is
  installed, and so in a wave's gate. No job on GitHub runs it: tests run on our own machines (#2379).
- **Run it** with the layout shards' lavapipe environment (Layout invariants, above), after `python3 build.py`:

  ```sh
  node ci/glide_ratchet.js run --check          # measure this checkout's dist/ and check it (about 6 minutes on lavapipe)
  node ci/glide_ratchet.js run --scenes pull,def --out .ci/glide/r.json && node ci/glide_ratchet.js check .ci/glide/r.json
  ```
- **When a PR makes a glide lighter**, the check lists `lower the baseline: …`, and
  `node ci/glide_ratchet.js update .ci/glide/result.json` writes the lower numbers in the same PR. `update` stores each
  metric at the lower of the entry and the result.
- **When more work is meant** (a new pass a feature needs), the check fails and the PR says why:
  `node ci/glide_ratchet.js update <result> --raise '<scene> <metric>'… --why '<reason>'` names each rise, stored as
  measured, and the entry keeps them (`raised`), for review. A rise not named is refused.
- **A new renderer** gets its entry with `update --init`. The work is the app's, the same on any renderer, so the result
  is held to the lowest of the other renderers' entries over the same clock and reps, as `update` holds a result to its
  own entry: a rise needs `--raise` and `--why`. Every other entry stays as it was.
- **When the measurement's setup changes** (`CLOCK`, `REPS`, or `PLACES`, the decimals the means are kept to), every
  entry is out of date and `check` fails. Make each entry again on its own renderer with
  `update <result> --init --why '<reason>'`; the entry keeps the reason and the old setup (`setup`).
- **Red first:** checked against a baseline made on beta.22 (9df8dbac0), beta.24 (ca68253c4) fails on the pull-back and
  poly glides: `drawColorPlot` 0 → 1.94 calls per frame, median draws 7 → 10, full-buffer draws 17.11 → 19.44.

### The rational ops' cost bars (#2558)

The rationals of degree 13 to 16 glide by Aberth's roots (`InvOps.NEWT_RAT_MAX`), whose sweep at each pixel costs about
n². `tools/rat_bars.js`, run by hand, measures `tools/glide_perf.js`'s scenes `rat`, `rat12` and `rat16` on lavapipe, at
dpr 1 with `--sync 1`: six rounds, the order alternating, each scene alone in a fresh browser profile. A round runs the
three scenes warm, on a `MESA_SHADER_CACHE_DIR` filled first, and rat12 and rat16 cold, each on an empty one.

A run counts when the half-resolution governor drew most of its frames at half size. A run it left at full size, or a
`glide_perf` failure, is a miss: it is kept beside the round's files as `<run>.miss<N>.json` and the run is tried again,
three tries in all. When they run out the tool exits 2 and prints the command that resumes it (the same `--out`), which
keeps the counted runs and the misses. A directory from before miss-keeping has no `misses.kept` marker (a resume into it
leaves it unmarked), and the verdict says its misses are not recorded rather than counting none.

The verdict takes exactly six rounds, or twelve pooled (`--judge DIR,DIR2`); any other count exits 2. It exits 1 when a
bar fails:
- row 4, rat16's GPU p50 over rat12's, warm: the median of 6 rounds at most 1.70. A round over 1.78 is reported on #2558;
  the largest round plus 2 SD is printed as a record;
- the cold press, the ratio of medians: the median of rat16's cold first waits over the median of rat12's. At most 1.70 is
  green, up to 2.0 lands with a report on #2558, over 2.0 is not ready (one re-measure of six more rounds, judged on the
  twelve pooled). Both medians print beside the last pair posted on #2558, and rat16's over 4475 ms is reported there.
  The press verdict prints "provisional" until the spread of rat16's cold first wait is explained;
- the anchor, rat12's GPU p50 over `rat`'s, warm: the median at most 6.80;
- the governor's misses (#3966): any. The count prints as "governor misses: n of N runs", each miss with its reason, and
  each counted run with more than 2 full-size frames.

A bar on the median of n rounds is the median + 3 × the median's spread (1.2533 × SD / √n), rounded up to 0.01; the
verdict prints that bound for row 4 and the anchor. The anchor's 6.80 is #2558's six rounds by that rule.

Run it for a change to the RAT ops (`InvOps.opRatN`, GLSLRoots' `RAT<n>`), Aberth's sweep (`aberthFns`) or
`NEWT_ABERTH_IT`, on an otherwise idle machine. A bar is re-pinned only with a measurement posted on #2558. A change that
makes rat12 faster may raise row 4's ratio when rat16 did not slow, by a paired check: at least 5 alternating pairs of
rat16 on both builds, the median difference at most 0.

## Reading the results

Open the run (*Actions*, or the checks of a pull request), then a job: its **summary** lists every metric that got
worse (reference → this change, with the rule it broke), what improved, and the renderer it ran on. The raw results
(perf JSON, quality renders and maps) are the run's **artifacts**, kept 14 days (GPU gate: 30).

## Approvals and safety

- A pull request from someone outside the repository runs no workflow until a maintainer approves it (*Settings →
  Actions → General → Approval for running fork pull request workflows from contributors: Require approval for all
  external contributors*; [RUNNERS.md](RUNNERS.md) section 1).
- The GPU gate never runs a fork's pull request, and each of its runs waits for an approval in the `gpu-runners`
  environment.
- To make the gate binding: *Settings → Branches → Add branch ruleset* (or *Add rule*) for `main` → *Require status
  checks to pass* → add **Gate**.

## Perf shards and their parts

The perf suite's units (`node test/regress/perf/run.js --list`; each opens the steps view and stands where it measures through `__cmwSteps`, `ci/steps_scenes.js`) are cut into shards (`ci/perf_shards.js`, each one CI job; every unit is in exactly one). The larger shards (`steps`, `pointer`, `phone`, `views`, `interaction`) also have named **parts**, a scene or a map each, whose units split their shard's exactly (the plan job's check fails when a unit is in no part or in two): `steps-first`, `steps-default`, `steps-zeta`, `steps-king`, `steps-globe`, `steps-land`, `steps-cold`, `steps-long`; `pointer-hover`, `pointer-drag`; `phone-open`, `phone-motion`; `views-phase`, `views-landscape`, `views-sphere`; `interaction-mesh`, `interaction-hover`. A part is only a unit regex: rows, kinds, limits and tolerances live in `run.js` (and the unit modules beside it) and `compare_perf.py`, so no row is dropped and no threshold moves.

- **On GitHub's machines** (the Gate) every shard is one job, as before the parts; a by-hand run's *shards* input also takes part ids.
- **On the GPU gate** (`gpu-gate.yml`, `--leaves`) the `steps` shard stands for its eight parts, one job each (its *leaves*): a run is about 3 minutes for `steps-first`, 4 for `steps-default` and `steps-zeta`, 5–6 for `steps-king` (`steps-globe`, about 2 on lavapipe, `steps-land`, `steps-cold` and `steps-long` are not timed yet; each unit's limit is 15 minutes), plus about a minute a job for the build and the quiet wait. The *shards* input takes shard ids, part ids and two groups: `all` (or nothing) is every shard (the wave sweep), `classic` the shards that are not split; `steps` is its eight parts. A part named beside its own whole shard is covered by it; an unknown id fails the plan. The loaded-Mac guard runs once per job, and a unit's reference and current runs are in the same job.
- **A probe** has no units of its own: it is a dispatch of one part (e.g. `steps-king`) with the *reps* input (default 3; a probe uses 6).
- **The verdict of each shard** is one log line, `PERF <leaf> <head8> vs <ref8>: PASS|FAIL|BOTH|INVALID (exit n), FAIL k BOTH k PASS k, passes n, <s> s`, and `verdict.json` in the shard's artifact. A shard whose job throws (a stalled unit, run.js exit 4 or 5, a failed build) writes `INVALID (exit 2)` with the error, and one with no change to compare writes `SKIPPED`. The run's final job collects them into one table (`ci/perf_verdicts.js`): shard, verdict, failing rows; a shard the plan chose that wrote no verdict at all (its job never started) is a row `no verdict` and counts as not passing. *skip* names ids the way *only* does: a shard's id leaves out its parts too. `node ci/perf_shard.js --shard steps-king` runs one part locally.

## Running a job by hand

*Actions → Gate (or GPU gate) → Run workflow*: choose the branch, optionally the reference (a commit or branch), only
some perf shards or parts of them (e.g. `views,phone` or `steps-king,pointer-drag`; [Perf shards and their parts](#perf-shards-and-their-parts)), the GPU gate also how many *reps*, and *force* to run the paired gates when the app did not change (an A/A run of
the same app on both sides shows the noise). The GPU gate's *glsl* input, `skip`, leaves out the GLSL and quality jobs
so that the perf shards start at once: by hand the Windows GLSL tier is ten jobs, about 7 hours, ahead of perf (a
measurement then, not the full gate). The Gate's *perf* box runs the perf suite on GitHub's machines (Windows,
and macOS advisory) even when the GPU machines gate speed, e.g. while one of them is away.

## The gate on this machine

`ci/gate.js` runs the Gate's jobs and the Lint workflow's checks here, one after another, from the same plan as the
Gate's plan job (`ci/impact.js`):

```sh
node ci/gate.js                         # the whole gate against the merge base with origin/main (a wave's gate)
node ci/gate.js --tier                  # what this branch's change can affect, against the merge base with the
                                        #   integration branch (a pull request's gate; --base REF for another)
node ci/gate.js --print                 # the steps and their commands, nothing run
node ci/gate.js --ref <sha> --perf      # another reference; also the paired perf shards (--perf-args "--reps 3")
node ci/gate.js --only '^(unit|glsl:)'  # some steps only (ids: lint, standards, shards, unit, build, browser:<shard>,
                                        #   glsl:<page>, glsl:lavapipe-chain, glide, quality, perf:<shard>)
```

`--only` in `ci/gate.js`, `ci/browser.js` and `ci/unit.js` is a regular expression over the step ids, the suite files and the
test files. A comma at its top level separates alternatives (`--only '^unit$,^shards$'`, `--only 'a_cmd.js,b_cmd.js'`). A comma
inside `()`, `[]` or `{}`, or escaped, belongs to the expression (`ci/lib.js` `onlyRe`). `ci/glsl.js --only` takes page ids, with
commas between several. In all four, an `--only` that selects nothing exits 1 with a line naming the pattern and how many there
were to choose from: a run that ran nothing never passes. A `--shard` with no suites is still a success (the shard matrix leaves
those out).

- **The steps:** lint (ESLint and tsc against `ci/lint_baseline.json`, ruff), the standards check (`--block`), the
  perf and browser shard checks, the unit tests (with the snapshots and `test/regress/test_compare.py`), one build,
  each browser shard the plan chose, each GLSL page it chose once (paired with the reference), quality (every shard in
  one run), and perf only with `--perf` (speed is gated on the GPU machines). The smoke shard's GLSL chain that crashed
  Mesa 25's lavapipe runs where lavapipe is installed (Linux), and so does the glide-work ratchet (`glide`: [The
  glide-work ratchet](#the-glide-work-ratchet-2785), measured on the build and checked; its baseline is lavapipe's).
- **The GLSL tier** (`--glsl core|deep|all`): every chain on macOS, as the Gate's macOS jobs; the core tier elsewhere,
  as its Windows and Linux jobs on a pull request; on Windows the whole gate runs the deep tier.
- **The result:** every step runs (`--bail` stops at the first failure); the table of steps, pass or fail and minutes,
  ends the output and is in `.ci/gate/summary.md`. Exit 0 when every step passed, 1 when one failed, 2 when no plan
  could be made. A wave's Ready message gives the head, the reference and that table.
- **The renderer** is the machine's: lavapipe or SwiftShader on Linux (Locally, below), Metal on a Mac, Direct3D 11
  on Windows. A Linux machine with no sandbox for Chrome needs `CMW_CHROME_ARGS=--no-sandbox`, as the Gate's Linux
  jobs set it.

### Judging a red: the flake ladder and the harness set

A red on a trial is judged by the flake rule in [CLAUDE.md](../CLAUDE.md) §4: solo runs of the red suite on the runner
where it went red, base and trial interleaved (`git checkout -q --detach <sha> && npm run -s build` at each switch, then
`node ci/browser.js --no-build --only '^<suite>$'`), 3 each, extended by 3 each at 6 and 9 while the trial's fails
exceed the base's by 2 or 3, to at most 12 each. The runner reports each run's result and measured values; the
orchestrator applies the thresholds.

**The harness set** is what decides how a row is run and timed without being part of the page or the suite itself. A
PR that touches it never passes by construction:
- `ci/browser.js`, `ci/browser_suites.js`, `ci/browser_shards.js`, `ci/browser_no_check.js` (the runner, the suites'
  variants, the shards and their order, the rows that make no check);
- `ci/perf_busy.js` (the guard: foreign CPU, or the load) and `ci/run_lock.js`;
- every `test/lib/` helper the red suite imports.

## Locally

The same scripts run on a developer machine (Chrome, Node 22, Python 3):

```sh
node ci/gate.js                                    # the whole gate here, every step below that it needs (above)
node ci/snapshots.js && node ci/unit.js            # unit tests (snapshots: old versions some tests compare with)
node ci/glsl.js                                    # GLSL conformance in headless Chrome
node ci/quality.js --ref origin/main               # image quality, paired against main (--shard 1/3 for a part)
node ci/perf_shard.js --shard views --ref origin/main   # one perf shard, paired against main
node ci/glprof.js                                  # shader link times, cold and warm (issue #72; GPU gate mode glprof)
node ci/glprof.js --ref origin/main --rounds 2    # the same, this build and main's in turn (on a Mac add --clear-metal-cache)
node tools/first_draw.js --page pub --rounds 3   # a first visit up to its first WebGL draw call, cold and warm: script compile, init, getContext, the first frame (#3079)
node tools/probes/gl_trace.js --runs 4 --fences   # the warm jobs' GPU fences and the gaps between them, each draw state's first use, per job and over the runs; --press-delay MS clicks Play that long after rest (#3692, #3065)
node ci/fxc_size.js --ref origin/main --json f.json   # each linked program's size with every call inlined, as Windows' FXC compiles it (#1545): fails on a new program over 100 KB, or +20 % on one over 40 KB
node ci/newt_ab.js --base origin/claude/funny-darwin-l5uis3   # the NEWT ops' GPU output against the base's, bit for bit, with a negative control (#1365)
node ci/skip_ab.js --base origin/claude/funny-darwin-l5uis3   # the staged exclusion's frame with it on, base against head, 5 pairs (#3745)
CMW_PROF_FILE=/tmp/prof.jsonl node ci/browser.js --only '^perp_cmd'   # where a browser suite's time goes: each kit call (go, ev, settled, sleep, ...) by name, in seconds and calls, a line of JSON per command file
node ci/browser.js --only '^steps_glide_look_cmd' # browser suites by file name; on the Mac's GPU: GPU gate by hand, mode suites, input suites (run it on two refs to compare)
node ci/perf_shards.js matrix                      # the shards; check: every perf unit is in exactly one
node ci/browser.js --only '^tour_cmd' --port 9950   # browser suites (--shard ID for a shard; a free port by default)
CMW_VENDOR=1 node ci/browser.js --only '^custom_show_cmd'   # ... on a machine with no route to the CDNs (#444, below)
CMW_VIEW=steps node ci/browser.js --only '^warm_bar_cmd'   # ... with every page in the steps view (#620; CI sets it for a suite tagged steps({ pin: true }) in ci/suite_views.js)
node ci/browser.js --wait --only '^smoke_cmd'     # one run per worktree (a lock, .ci/browser.lock: a run rewrites test/ci_cdp, .ci/browser and dist/): a second refuses and names the holder, --wait waits; a killed run's lock and daemon are swept by the next (ci/run_lock.js, #2163)
node ci/standards.js --ref origin/main            # the standards check on this branch's added lines (add --block to fail on a finding, as the Gate does)
node ci/browser_shards.js check                    # every browser suite in exactly one shard, with its view (ci/suite_views.js, #620)
node ci/impact.js --base origin/claude/funny-darwin-l5uis3 --print   # the tier of this branch (CI tiers)
node ci/gpu_probe.js                               # the renderer headless Chrome gets here
```

### In a cloud sandbox (a Claude Code session on the web)

The sandbox has no `google-chrome` and no route to the CDNs, and its GL is software only. What works there:

```sh
export CHROME_BIN=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux64/chrome | head -1)   # Playwright's Chromium; the browser suites look for google-chrome
export CMW_CHROME_ARGS="--no-sandbox"                                                 # the renderer is chosen by default: lavapipe where installed, else SwiftShader (below)
node ci/browser.js --only '^key_popup_cmd' --port 9950                                   # a suite; --no-build skips build.py
CMW_VENDOR=1 node ci/browser.js --only '^custom_show_cmd'                                # the same with MathJax and the faces from vendor/ (no CDN here; see "No network" below)
node ci/snapshots.js && node ci/unit.js                                                  # unit tests (see the clone note below)
npm run -s typecheck                                                                     # runs tools/join_src.js, then tsc
```

- **The browser suites pick their renderer themselves** (`test/cdp_kit/renderer.js`): lavapipe through ANGLE's Vulkan back end, as the browser jobs, when the machine has it (the Vulkan ICD `lvp_icd.json` and its library: the package `mesa-vulkan-drivers`, or, where the package is not installed, a container's own lavapipe in `/opt/lavapipe`, whose Vulkan 1.4.335 has no layout or glide baseline entry), with `GALLIUM_OVERRIDE_CPU_CAPS=avx` and CI's Vulkan flags; else SwiftShader, with a warning line. The first line of `ci/browser.js`'s output says which one drew (`renderer: …; drawn by: …`). The Vulkan loader is pointed at the lavapipe ICD found (`VK_ICD_FILENAMES`, unless you set it), because the package also ships the GPU drivers' ICDs and a machine with a GPU would draw on that. If Chrome has no WebGL2 through lavapipe here (the colour keys hidden and every picture blank), the run goes on with SwiftShader and says so. `CMW_ANGLE=swiftshader`, as above, opts out. `CMW_ANGLE=vulkan` set on its own is completed to lavapipe's setup (the Vulkan flags, the cap and the ICD pin the caller left out; CI's browser jobs pass all but the pin, which their loader does not need, and get nothing added), since by itself it drew with SwiftShader, or with no WebGL2 where lavapipe is only in `/opt/lavapipe`. A container's Chrome wrapper reads `CHROMIUM_WEBGL_RENDERER` (and `_FIRST`) and, set to `swiftshader-llvm-fast`, moves the Vulkan loader to its SwiftShader whatever is pinned: when the kit chooses lavapipe, Chrome gets such a variable empty, so the kit's pin and flags hold (CI never sets it). A warning line names a `VK_DRIVER_FILES` that is not lavapipe's, and, when lavapipe was chosen but another renderer drew, such a variable if it is set. `ci/browser.js --expect-renderer llvmpipe` stops a run before any suite when another renderer answers. A red on SwiftShader that CI does not show (`steps_chain`, `steps_strip_layout`: #2025) is checked with lavapipe first. The GLSL, Quality and Perf runs keep SwiftShader on Linux, as their CI jobs do. A bare `npx tsc` needs `node tools/join_src.js` first; `npm run typecheck` does both.
- **A shallow clone** lacks the old commits that `ci/snapshots.js` restores. It fetches them, and the six tests that read the snapshots fail with a line saying what is missing (never skip).
- **Keep your own scripts' output out of the repository:** screenshots and measurements go to a scratch folder (a script run from the repository's root once left a `shots/` folder in it).
- **The lint ratchet** is the same as in CI: `npx eslint -f json . > es.json; npm run -s typecheck > tsc.txt; node ci/lint_ratchet.js check es.json tsc.txt`.

**Failures that happen in a sandbox and not in CI** (as reported on the PRs; check one on `main` before you suspect your change):
- **No network, so no MathJax or faces from their CDNs:** formulas stay raw TeX, and the typeset checks fail. **`CMW_VENDOR=1`** (#457, below) makes the suites get MathJax, jsPDF and the fonts from `vendor/` (the fonts from `vendor/LOCK.json`'s faces) and passes everything else through. It fixes `custom_show_cmd` (`show: typeset`, `show: whole, at 70 %`) and takes `tour_cmd` from 81–84 to 89 of 95 checks, as tiers measured on #457 (SwiftShader, no CDN). It does not fix the timing and software-GL failures below. `seasong_cmd`'s `net::ERR_TUNNEL_CONNECTION_FAILED` console errors (reported on #319) were not part of #457's measurements.
- **Timing, on a shared CPU with software GL:** `t_constr`'s speed checks (`perpForm`, `touchForm` and `tangentForm`), the frame-count checks in `sound_cmd`, and `land_release_cmd`'s "leaving Landscape frees the refinement".
- **The tour suites:** `tour_auto_cmd`, `tour_cmd` and `ux165_learn_cmd` failed on `main` in a sandbox while CI ran them green (with `CMW_VENDOR=1` `tour_cmd` passes 89 of 95, and `tour_auto`, `ux165_learn`, `v15_desktop`, `v15_phone`, `sound` and `land_release` still fail on timing and software GL, as tiers measured on #457); `ux165_learn_cmd` has thrown `Cannot read properties of null (reading 'l')` and failed with other checks on different runs. `repeat_cmd`'s "Write by zeros and poles" failed in one container and passed in another with the flags above.

**No network (#444).** The test page loads MathJax, the PDF library and the Google Fonts from their CDNs, as the live
page does. On a machine with no route to them (a cloud sandbox), formulas stay raw TeX and the checks that read typeset
output fail. `CMW_VENDOR=1` makes the browser daemon (test/cdp_kit/cdpd.js) answer exactly those CDN files from
`vendor/` (test/cdp_kit/vendor.js; the fonts as @font-face rules over the vendored faces, as the offline page has them)
and lets every other request through. It is opt-in and never set in CI, which keeps testing the CDN path;
test/t_vendor_serve.js checks that every CDN URL in src/ and build.py is answered. What it does not fix: in a sandbox
on SwiftShader (`CMW_ANGLE=swiftshader`, or a sandbox without lavapipe; the browser jobs draw with lavapipe), `tour_cmd` passes 89 of 95 with it (81–84 without: the strip's
holes, the welcome, the palette's Try line are typeset checks) and `custom_show_cmd` passes, but `tour_auto`,
`ux165_learn`, `v15_desktop`, `v15_phone`, `sound` and `land_release` still fail there on timing and software-GL
checks that pass in CI (30 Oct, f4e601a).

### The Landscape walls suite, by hand

`test/landscape_walls_cmd.js` stays in `EXCLUDED` (`ci/browser_suites.js`): its speckle, cold-open and perf parts need
`r1/` and `base/` builds (the base is v16.3.1, `ci/reference.js` builds it) and a GPU, and the whole suite takes about
25 min on a Mac GPU. Its mesh and motion parts read the Landscape grid back through the hooks in `src/gl/`
(`GLR.landMesh`, `GLR.landRefine`, `GLR._lw`, `GLR._lwLog`), which sit in `// TEST-HOOK` blocks (`tools/hook_marker.js`) that
the build strips from the published page, so `dist/test.html` has them and `dist/complex-map-workbench.html` has not. The mesh part
and the motion part (on this build only) run on lavapipe:

```sh
python3 build.py
LW_PARTS=mesh node ci/browser.js --no-build --only landscape_walls_cmd --include-excluded        # 12 cases, 4 pages each (~7 min)
LW_PARTS=mesh LW_ONLY=sqrt-im,log-im node ci/browser.js --no-build --only landscape_walls_cmd --include-excluded
LW_PARTS=motion LW_MOTION=240:0.006,240:0.026 node ci/browser.js --no-build --only landscape_walls_cmd --include-excluded   # mesh:T step
```

`--include-excluded` runs the `EXCLUDED` files that `--only` names; `LW_PARTS` is a list of `mesh`, `speck`, `cold`, `perf`,
`motion`, `LW_ONLY` the mesh cases, `LW_MOTION` the motion part's `mesh:dT` pairs (default: the full set, up to the 1920 mesh).
The result is `.ci/browser/landscape_walls_cmd.js.json`. `GLR._lwT` and `GLR._lwF` were hooks of round 3 whose code and use
are not in the repository; they are not restored.

Settings (environment variables):

| variable | meaning |
|---|---|
| `CMW_ANGLE` | Chrome's ANGLE back end: `metal` (macOS default), `d3d11` (Windows default), `vulkan` with Mesa's lavapipe (`mesa-vulkan-drivers`) for the browser suites on Linux when it is installed, else `swiftshader` (CPU rendering, with a warning); the browser jobs use `vulkan` with lavapipe. `CMW_ANGLE=swiftshader` opts out of lavapipe; `CMW_ANGLE=vulkan` alone is completed to lavapipe's flags, cap and ICD pin (`test/cdp_kit/renderer.js`) |
| `CMW_CHROME_ARGS` | extra Chrome flags, space-separated (CI on Linux: `--no-sandbox`; the browser jobs add `--enable-features=Vulkan --use-vulkan=native --disable-vulkan-surface`) |
| `CMW_DPR` | the device pixel ratio the browser daemon's `view()` emulates (default 1; `steps_glide_look_cmd.js` runs at 1 and at 2, ci/browser_suites.js) |
| `CHROME_BIN` / `CHROME` | Chrome's path for the perf / quality runners, when it is not in the usual place |
| `CMW_GLSL_CACHE` | a folder kept between runs for `ci/glsl.js`'s Chrome profile, with the GPU program cache on: a shader program compiled before (same source) is not compiled again. The GPU gate sets it on its machines ([RUNNERS.md](RUNNERS.md)); delete the folder to start cold |
| `CMW_GLSL_STALL_MIN` | minutes without CPU in the browser after which `ci/glsl.js` closes it and reports the page as stalled (default: never; the GPU gate sets 20) |
| `CMW_GLSL_PROGRESS_S` | seconds between `ci/glsl.js`'s progress lines while a page runs (default 60): the minutes so far, and how busy the GPU process and the page were |
| `CMW_SPEED_SCALE` | scales the construction tests' remaining absolute speed limits (the four in `t_constr.js`; set on the development Mac); CI uses 3. The other construction limits (`constr_perp_tests.js`, `constr_touch_tests.js`, `constr_seg_tests.js`, the 50-dependent drag of `constr_core_tests.js`) are ratios to a reference operation measured in the same run (`test/lib/speed_ref.js`), so they need no scale |
| `CMW_PORT`, `CMW_BASE` | the server some browser suites open (`ci/browser.js` sets both to its own) |
| `CMW_STSKIP_BUSY` | test-only, set by hand: `steps_staged_skip_cmd.js` reads every section as busy, whichever guard judges it (`ci/perf_busy.js`'s `sectionGuard`, `busy`), to check its noCheck path: every ratio row makes no check, which the run shows as `noCheck` (head line, log and summary) and as not judged, never as a pass. ci/ never sets it |
| `CMW_RR_ORDER` | test-only, set by hand: `fixed` makes `steps_rest_reach_cmd.js` time each cost round's slices a side at a time (on, on, off, off) in place of on, off, off, on, to check its order row, which then fails. ci/ never sets it |
| `CMW_RR_WORK` | test-only, set by hand, to check the work rows of `steps_rest_reach_cmd.js`: `extra` makes the staged rest frame draw one full-screen pass more (a draw with colour writes off), which fails the draw, full-screen and megapixel rows; `uni` makes it call uniforms ten times more with no draw more, which fails the uniform-call row alone. ci/ never sets it |
| `PYTHON` | the Python the scripts call (default `python3`; `python` on Windows) |

## Files

| file | |
|---|---|
| `ci/lavapipe.sh` | Mesa's Vulkan drivers for the browser jobs, with the Actions cache of their package files and a fallback mirror (Browser suites); `test/t_lavapipe.js` tests it |
| `ci/standards.js` | the standards check on a change's added lines (Standards check); `test/t_standards.js` tests it |
| `ci/retired_suites.js` | the ledger of test files deleted on purpose, each with its reason (Standards check) |
| `ci/impact.js` | the tier and the jobs a change can affect (CI tiers), and a train's floor of suites (`--suites`); `test/t_impact.js` tests it |
| `ci/reach_report.js` | before a wave's gate: the suites no train ran after a change in their reach, from the trains' records (CI tiers, #3557); `test/t_reach_report.js` tests it |
| `ci/suite_reach.js` | the suite map, `ci/suite_reach.json`: the views suites that reach each part of the app and the GL, from coverage (`build`, `prep`, `run`, `derive`, `check`); `test/t_suite_reach.js` tests it |
| `ci/gate.js` | the gate on this machine in one command: every job of a plan of `ci/impact.js`, the Lint workflow's checks, a table of the steps (The gate on this machine); `test/t_gate_local.js` tests it |
| `ci/unit.js` | all unit tests, one summary row each |
| `ci/browser.js`, `ci/browser_shards.js`, `ci/browser_suites.js` | the browser suites, one summary row each; the shards; what the runner knows about some suites (excluded files, runs, extra pages, timing checks, software-renderer failures, known failures) |
| `ci/snapshots.js` | the old source snapshots some unit tests compare with (v13, v16.2, v16.3), from the git history (a shallow clone: it fetches each commit by itself, #427); a test whose snapshot is missing fails with what to run |
| `ci/glsl.js` | the GLSL conformance pages |
| `ci/glsl_failures.js` | a failing GLSL page's failures as short text (a few lines per row, the counts, the rows left out) for the log and the job summary; `test/t_glsl_failures.js` tests it |
| `ci/quality.js` | the paired image-quality gate |
| `ci/perf_shard.js`, `ci/perf_shards.js`, `ci/perf_busy.js`, `ci/perf_verdicts.js` | one paired perf shard or part; the shards and their parts (Perf shards and their parts); its loaded-machine guard (Perf on a loaded machine); `test/t_perf_shards.js`, `test/t_perf_verdicts.js` and `test/t_perf_busy.js` test them |
| `ci/glprof.js` | the app's shader link times (`?glprof`) through a walk of the app, cold then warm (issue #72) |
| `tools/first_draw.js` | a first visit up to its first WebGL draw call, cold then warm (#3079, Part of #3065): the page's arrival, the app script's V8 parse and compile, the init handler's wall and CPU time, getContext and the canvas size setters, the first frame up to the draw, the WebGL time before it, and the CPU profile's top functions; the test page (with the left pane's first frame drawn, #3065's first-visit row's "first picture drawn") or the published page (`--page pub`); `--links`: every call that can wait on a compile or a link up to the left pane's first frame, with its wait, the parameter it reads, its call site and its program |
| `tools/probes/gl_trace.js`, `tools/lib/gl_trace_inject.js`, `tools/lib/gl_trace_stats.js`, `tools/lib/press_timing.js` | what the page's warm jobs ask of the GPU before and after the rest event (#3692, #3065): each `GLR.gpuDone()` fence, and each `GLR.warmFence()` and `GLR.warmVariant()` fence where the page has them (#3684, #3698; a `fence: false` call makes none) (submit, resolve, caller, and whether it settled at gpuDone's cap), the gap between a fence's resolve and the next one's submit (negative: an overlap), each draw state's first use with its fragment shader's hash and length, the queue's jobs and the calls that wait on the GPU; per job and over `--runs`. The statistics and the click's delay summary (`press_timing.js`) are pure (`test/t_gl_trace.js`) |
| `ci/fxc_size.js` | every program the app links over a walk of it (the default example, each example's first frame, typed formulas; glides, the globe, Landscape), sized with every call inlined, as Windows' FXC compiles it (#1545): the largest, their top functions and flagged loops; `--ref` fails on a new program over 100 KB or +20 % on one over 40 KB; `test/t_fxc_size.js` tests it |
| `ci/glsl_inline.js` | a GLSL stage as FXC sees it: its own `#if`s resolved, the inlined size of `main`, each function's copies, the constant-bound loops that call into the chain; for `ci/fxc_size.js` and unit tests (`test/t_inverse_size.js` holds the inlined size of a few standard inverse programs, built offline, within 1 % of the size it records, either way: a program that grows past it fails, and so does one that shrinks below it until its row is lowered); `test/t_fxc_size.js` tests it |
| `ci/newt_ab.js` | the NEWT ops' GPU output, this build's against a base's bit for bit (#1365): both built in worktrees, `test/newt_ab_cmd.js` records every float target of its scenes (zeta, the series, the inverse Joukowski map, a polynomial, the Douady-Hubbard map under Everywhere, and that map zoomed onto the rim of its range, `dhrim`), the inverse pass's own draw into the canvas (where the members are applied and cover their pixels by their levels, the rim's among them) and the settled canvas as hashes (two runs of its places in the Gate, the series' and the others', each in a shard of its own, newt-ab and newt-ab-2 (#2678); here both run in one go, the file gets both runs' records); a third build, the control, with the Newton kit's forward-difference step moved to the next float32 and the dual op's step derivative scaled by 1 + 2⁻²² (the Douady-Hubbard map's step, which takes no step h), must differ in at least a quarter of the targets both records hold (and they must hold at least one), one of them the Douady-Hubbard scene's when the record has that scene, and its own recording must pass; `test/t_newt_ab_verdict.js` tests that rule |
| `ci/skip_ab.js` | the frame with the staged exclusion on, a base build's against this checkout's (#3745): `test/steps_staged_skip_cmd.js` in each by turns, the base first, 5 pairs on one host, its ratio rows' frames' ms (`info.ms`); per place (the ratio rows', and ∛z then exp at x 1.25, dpr 2) the median of (head − base) of the on frame at most 75 ms over at least 5 pairs (12 for that exp place), a pair either run made no check of (its load guard) left out; `--out` and `--in` keep and pool the pairs across runs; `test/t_skip_ab_verdict.js` tests that rule |
| `ci/reference.js` | builds the reference app in a worktree under `.ci/` |
| `ci/equiv.js` | is the app the reference's? (#20 phase 4: the ES-module bundle against the concatenation) The page outside the app script and i18n.js at its head byte for byte; in one Chrome (the test page in the steps view, its scenes from `ci/steps_scenes.js`, as `ci/glprof.js`'s walks), every shader source, the audio worklet's source, each scene's picture (pixel for pixel, `--limit`, 0.01 % by default), exceptions and the globals; the published page runs scenes of its own (the default, two examples, sound on) and keeps every global it set on window. `node ci/equiv.js --ref <commit>` |
| `ci/gpu_probe.js` | the renderer; `--require-hardware` on our GPU machines; `--fallback` on GitHub's |
| `test/lib/software_gl.js` | the one list of software GL renderers (llvmpipe, lavapipe, softpipe, SwiftShader, WARP, the Microsoft Basic Render Driver), tested on renderer and vendor: `ci/browser.js`, `ci/gpu_probe.js` and `test/lib/gpu_probe.js`'s `rendererSource` take it from there (`test/t_software_gl.js`) |
| `ci/lib.js` | a static server, the job summary, running commands |
| `test/lib/layout.js`, `test/lib/layout_matrix.js` | the layout checks and their matrix (#470): `test/layout_invariants_cmd.js` and `tools/inspect.js` |
| `ci/glide_ratchet.js`, `ci/glide_baseline.json`, `tools/glide_kit.js` | the glide-work ratchet: a steps-view glide frame's draws, pixels and passes per scene, at a fixed clock, only go down (#2785); `test/t_glide_ratchet.js` tests it |
| `tools/glide_attrib.js` | the GPU's time of each part of a steps-view glide frame (#2737): each GLR call waited for alone, ms and calls per frame on the move; `--draws` each WebGL draw inside a call too, under the GPU layer's functions that made it, with its vertices per frame, and `--vs-only` its vertex work (the draw again, scissored to one pixel with every write off; a transform-feedback draw's whole time; not while a query or transform feedback is active) (#2963) |
| `tools/vertex_reuse.js` | whether the GPU reuses a shaded vertex across triangles (#2963): a grid drawn as six vertices a cell (drawArrays) and with shared indices, row by row and in column strips 8, 16 or 32 cells wide, its vertex work and full draw timed |
| `tools/glide_held.js` | do two builds draw the same held glide frames? Per scene, view and glide place, each side's left pane hashed (FNV-1a) once two reads agree, and its colour pass timed; for a change meant to keep every pixel (#2901): `node tools/glide_held.js --ref <base> --views "x1@-0.5,0,90;x10@0,0.5,900"`, exit 1 when a frame differs or never settles |
| `ci/layout_ratchet.js`, `ci/layout_baseline.json`, `test/lib/layout_baseline.js` | the layout suite's ratchet: its violation keys per run and renderer only go down (#470); one entry per renderer, chosen by the renderer a run draws with; `test/t_layout_ratchet.js` tests it |
| `tools/rest_cost_bars.js` | the bars of `steps_rest_reach_cmd.js`'s cost rows (#4093): from at least 6 quiet runs' rounds (each run's result file, `.ci/browser/steps_rest_reach_cmd.js.json`, copied before the next run, or a log with its `REST-COST` line), the median row's largest run median + 2 × the SD of the run medians and the tail row's largest round + 2 × the SD of the pooled rounds (as ratios judged once a run, `CONTRIBUTING.md`, Test bars and rows), each against the suite's bar, and the halfway check: `node tools/rest_cost_bars.js FILE...`; `test/t_rest_cost_bars.js` tests it |
| `tools/part_move.js` | is a split of a file into parts a pure move? the joined file at two commits, tokenised: one run moved, the rest the same token for token, and the lines that differ as a multiset, and no top-level statement runs before a const, let, class or var it reads (`node tools/part_move.js <old> <new>`; Review checklist in `CONTRIBUTING.md`); `tools/part_move_order.js` reads that order; `test/t_part_move.js` tests both |
| `tools/inspect.js` | the visual inspection of a design change: two builds over the layout matrix, an HTML gallery side by side (#470) |
| `tools/rev_tables.js` | do two versions of `src/reversion.js` build the same tables? Γ's series-reversion tables for four requests (Everywhere and Inside a disc, at s 90 and ×10), built as the worker builds them and compared byte for byte, with each build's ms, and `Reversion.drift` over each (the page's first blend bound) compared exactly; for a change to the build meant to keep every table (#3022): `node tools/rev_tables.js --ref <base>`, exit 1 when a table or its drift differs |
| `ci/RUNNERS.md` | setting up our Mac and, for runs on request, a Windows desktop (#169) as runners |
