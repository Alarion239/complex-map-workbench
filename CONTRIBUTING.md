# Contributing

## The one requirement

The app ships as **one standalone HTML file**. `python3 build.py` joins `src/` into `dist/complex-map-workbench.html`
(published) and `dist/test.html` (with the test hooks). Nothing may add separately served `.js` or `.css` files, or
need a server to run the page.

## Before you push

```bash
python3 build.py
```

```bash
npm ci
```

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run typecheck
```

```bash
ruff check
```

- `npm test` runs every unit test (`test/t_*.js`) through `ci/unit.js`. The gate runs on our own machines, not on
  GitHub (#2379): `node ci/gate.js --tier` runs what your change can affect (lint, the standards check, the unit
  tests, the browser shards, GLSL pages and quality the plan chooses), and `node ci/gate.js` the whole gate, as a
  wave's gate does (`ci/README.md`, The gate on this machine).
- A browser suite you run locally (`node ci/browser.js --only …`) draws with CI's lavapipe where `mesa-vulkan-drivers` is installed, else
  with SwiftShader and a warning; the run's first line names the renderer. Judge a red by it: a red on SwiftShader that CI does not show
  is not a regression (`ci/README.md`, Locally).
- `--only` (`ci/browser.js`, `ci/unit.js`, `ci/gate.js`) is a regular expression, and a comma at its top level separates
  alternatives: `--only 'a_cmd.js,b_cmd.js'` runs both. One that selects nothing fails, naming the pattern, so a run that ran nothing
  never passes (`ci/glsl.js --only` takes page ids, with commas between several).
- Run `node ci/snapshots.js` once before the unit tests: `t_constr`, `t_i18n_english` and `t_i18n_parse` compare with old
  versions it restores from the git history into `notes/*/src`. In a shallow clone it fetches the commits it needs; a
  test whose snapshot is missing fails and says so (#427).
- `lint`, `typecheck` and `ruff` fail the gate's lint step on any error (`ci/gate.js`, as `.github/workflows/lint.yml`): ESLint and tsc are at
  zero, and `ci/lint_baseline.json` holds them there (`node ci/lint_ratchet.js check eslint.json tsc.txt`). ESLint
  warnings are listed, not gated; clear the ones in the code you touch when it's cheap.

## Code

- **One subject per file, and keep files small.** Aim for under about 1,500 lines (ESLint's `max-lines` is an error above
  that; a file over it may not grow past its `SIZE_BUDGET` limit, below). A new feature gets its own file with an explicit API, like `Tour.init(api)` or `Inspector.create(...)`,
  rather than another section in `app.js` (whose ordered parts are `src/app/NN-subject.js`, joined by `build.py`).
- **An area's wiring lives in its area's part.** `init()` (`src/app/20-init.js`) is the start-up, and a change to it
  runs every CI shard: a new button, menu, key or observer goes in the part of its area as a `setup…()` that `init()`
  calls, so that a change to it runs that area's shards (#385; `test/t_init_wiring.js` checks it).
- **No new globals without a reason.** A file exposes one name (`const Tour = (() => { ... return api; })()`); the
  linter reads those names from `src/` itself. A file that also runs in the node unit tests exports itself with
  `module.exports` and is then listed in `types/globals.d.ts`.
- **A pure file of `src/` may be TypeScript** (`src/<name>.ts`, issue #20), with erasable syntax only: annotations,
  `type` and `interface`, `as`; no `enum`, `namespace` or parameter property. Its importers still name it
  `./<name>.js` (esbuild and tsc resolve it), tsc checks it, and ESLint, the unit tests and the test pages read it
  without its types (`tools/ts_strip.js`, node's own type stripping, which keeps every line and column).
- **Comments describe the code as it is now:** what it does, its contract (inputs, outputs, units, invariants) and,
  where the code can't show it, why it must be this way. Link a spec in `notes/` where it explains a decision.
- **A comment never tells the code's history.** No "was", "used to", "previously", "no longer", "now" or "instead of
  the old …"; no names of removed functions or earlier implementations; no version or wave labels (`// v15:`,
  `[v17 D5]`, "wave 13"); no PR or issue numbers as a changelog ("fixed in #552", "after #587"). How the code got
  here belongs in the commit message and the PR, and git keeps it. An issue number is fine in a `TODO(#N)` and when
  it points at an open bug or a spec.
- **An edit leaves no stale comment.** Rewrite or delete the comments your change makes wrong, and don't add a
  comment about the change itself.
- **Prefer clear code to a comment that explains it.** If a block needs a comment to be followed, simplify it first.
  Maths, numerics and regular expressions are the exception: there a comment saying what is computed helps.
- **Search before you write.** Before writing a new function, `git grep` its verb (draw, mask, solve, read,
  compare, key, …) and the names around it, and extend what you find with a parameter. For a test, look in
  `test/lib` and the CDP kit (`H.loadView`, `H.settled`) first; a prelude two suites need goes into a `test/lib`
  kit.
- **Solve today's problem.** No options, parameters, flags or generality that nothing uses yet, and no unused
  exports.
- **Names say what a thing is or does:** long enough to be clear, short enough to read, no abbreviation a newcomer
  couldn't expand, and consistent with the rest of the file.
- **Document an API where it is defined.** An exported function, or a module's `api`, gets a short comment: what it
  is for, how to call it, what it returns, and its units.
- **No dead or commented-out code, no `console.log` or debug flags, no `TODO` without an issue number, and no
  unexplained magic numbers** (name a constant instead).
- **Keep functions short.** A new function over about 80 lines needs a reason; split it where a split is natural.
- **Generated files are not edited by hand:** `src/i18n_ru.js`, `src/i18n_it.js`, `src/seasong.js`
  (each names its generator at the top). `node test/t_i18n_tables.js` fails a pull request whose ru or it table is not a
  fresh generation (a changed ru or it JSON, or a changed string): run the generator it
  names (`python3 tools/make_ru_table.py --strict`, `python3 tools/make_it_table.py`; `--check` writes nothing).
  The Russian of a string is edited in `tools/ru_extra.json`. The later tables of `notes/i18n/ru/` (phase 2b's and the
  versioned rounds') are history: to change a string one of them holds, put its key in `tools/ru_extra.json` and delete the
  table's entry; a key held by both fails `--strict` and `--check` (`IN BOTH`). `tools/ru_extra.json` overrides the base
  inventory tables (`chrome.json`, `math.json`, `guide-tour.json`) without an edit there.
- **`vendor/` is written by `tools/vendor.py`** (the offline page's MathJax and faces, issue #21, subset to the
  characters `src/` uses). A change that adds a character outside the subset fails `test/t_vendor.js`; run
  `python3 tools/vendor.py` again (it needs npm and `pip install fonttools brotli`) and commit `vendor/`. A character
  left out falls back to a system face.

## Tests, notes and evidence

- `test/` holds what CI runs: the unit tests (`t_*.js`), the browser suites (`*_cmd.js`) and `test/regress/`.
  One-off review scripts go to `notes/`, next to the work they review (the old `notes/review-archive/` is in git history at 099e5f1).
- `notes/` holds the Markdown specs and decisions, and nothing else that is large: no screenshots, PDFs, built pages or
  other large binaries in git. Attach evidence to the PR or issue instead, and link it from the spec if a decision
  rests on it. `test/` holds only what CI runs (above), never evidence or one-off scripts.
- The size budget is in `eslint.config.js`. `max-lines` is 1500 per file, an **error**: the lint ratchet fails a change that takes
  a file past it, so such a change moves code out in the same PR. Each file already over 1500 has
  its own limit in `SIZE_BUDGET`, and growing it past that limit is an **error** as well: the lint ratchet fails the change
  (ESLint errors are held at zero), so a PR that needs to add to such a file moves something out of it in the same
  PR (#2230). When a file shrinks, lower its number; never raise one (`test/t_size_budget.js` fails a raise against the
  PR's base); once the file is under 1500, drop it from the table. The one exception is the budget's reset to the
  files' sizes (`RESET` in `test/t_size_budget.js`, Alexander's decision on #2230): the test lets an entry rise to its
  `RESET` number only against a base that has no `RESET`, and fails any change to `RESET` itself.
  `src/app/` is joined from parts (`src/app/NN-*.js`): a part has its own entry, keyed by its path from the repository's root
  (`src/app/19-steps-view.js`), and `max-lines` measures the part, not the joined `app.js`; a part without an entry is
  measured against the 1500.
  `max-lines-per-function` is today's largest function, so a change that makes one bigger is flagged. Lower the limits
  when you split something; never raise them.

## Test bars and rows

A bar is derived from runs, never picked. Its comment, beside the constant, gives the form, the runs' values, the host, the date and the issue, so anyone can derive it again.

### Where runs come from
- **The standard host** is the gate machines: llvmpipe, Vulkan 1.4.318, a 4-core Xeon. That driver is Ubuntu's
  `mesa-vulkan-drivers` 25.2.8-0ubuntu0.24.04.5; a container that has only another lavapipe installs it
  (`apt-get install -y mesa-vulkan-drivers=25.2.8-0ubuntu0.24.04.5`), and the first line of `ci/browser.js` must say
  `drawn by: … Vulkan 1.4.318`.
- **Use at least 6 runs, on the head being landed.**
  - Every quiet run counts, including trial and bisect runs whose suite code is the same.
  - Never drop a run to get a lower bar.
- **A run is quiet when the suite judged it:**
  - the renderer is llvmpipe (or can't be read);
  - `ci/perf_busy.js`'s guard read the case quiet, from its start to its end: foreign CPU under `FOREIGN_MAX` where
    `/proc` is (Linux), else the 1-minute load under `defaultLoadMax`.
  - A quiet-wait before the run doesn't make it quiet.
- **Different conditions get separate bars:** cold cache vs warm, a run straight after a cold one, each dpr. Key them as `'mk@1'`.

### Forms
| Row | Bar |
|---|---|
| Frame-like ms (spread ≲ tens of ms) | largest + 75 ms, rounded down to 5 ms |
| Noisy ms (σ in the hundreds: ready, gate waits, first visit, cold) | largest + 2 SD, rounded down to 5 ms |
| Ratio of two scenes measured in the same run | largest + 2 SD, rounded up to 0.01 |
| Judged on the median of exactly n rounds | median + 3 × (1.2533 · SD / √n), rounded up to 0.01 |
| Pixel share or count | max(L + 2SD, 2L), rounded up (a deterministic frame: SD 0, so 2L) |
| "More is good" | min(L − 2SD, L / 2) |
| Deterministic work (calls, draws, uniforms per frame) | the measured value |
| Truth (specks, holes, first-drawn states, byte-identity) | 0, judged on every renderer |

- **Halfway check:** a bar sits at most halfway toward the must-fail's reading (for shares, at most half the smallest must-fail). A time bar that can't meet it stays as a regression ceiling, and its comment names the row (a pair or a deterministic row) that catches the mutant.

### Must-fails
- **Every row is red first,** on the base or on a mutant.
- **Mutants use the test-slot pattern:** a live value that the code only reads, set only inside a fenced TEST-HOOK (a GLSL uniform defaulting to 0 counts). A mutant run once by hand is recorded in the PR.
- **If no mutant can turn a row red,** the header says that the row's guard rests on how the code is built.
- **Prefer deterministic rows** (first-drawn keys, counts, queue order, who drew first) to timings wherever the property allows. Key them by what they are, not by when they happen, so no race decides them.
- **A keyed row with known exceptions** (the #3962 / #3977 pattern):
  - lists them by key, each naming its issue, in noCheck;
  - fails on any other key;
  - the issue's PR removes the list and shows the strict row green, and red with the fix reverted.
- **Never pass on an empty sample:** assert a non-empty control (swapped ≥ 1).

### noCheck
A row may be a noCheck only when:
- a host-bound (timing) row runs off llvmpipe: name the renderer;
- the load is over the guard: give the reading and both loads;
- a listed known key, naming its issue;
- the run lacks the row's condition, for example the cold rows in the `#warm` run, while another run in the shard judges it;
- no bar exists for this dpr: name the issue that owes it.

Every noCheck carries its reading. A missing value fails, and nothing is skipped without a line.
- **A runner-made condition fails when it doesn't hold.** If the runner made a fresh cache directory and it isn't cold, the suite fails rather than noChecks.
- **Precondition waits** (warm-up done, ready) aren't timed rows. They wait on progress: `wait_kit.warmed()` fails after 60 s with no progress, or at a 300 s backstop, naming the state.
- **A measure too unstable to gate** (bimodal by scheduling, or moved by unrelated PRs) goes to TIMING, naming its issue, and a deterministic row takes its place.

### Ratchets and raises
- **A ratchet** sits at the measured value, only goes down, names its issue, and is never written as met.
- **A raise** is any bar or ratchet value going up, including re-deriving it on another host or in another condition. It's attributed by `--raise … --why` for the glide ratchet, otherwise in the commit message, the PR body and the comment.
- **A quiet run over a bar** means re-deriving from all quiet runs, that one included. Never widen by hand, and never retry. When the runs derive lower, the bar is lowered.
- **Outcome tables** (hash → bars): an unknown hash is judged by the envelope and recorded in info; in a bimodal case, by the mode its linked-frame feature matches, else by the lower mode.

### Paired runs
- **The pair rule:** at least 5 alternating pairs (ABAB) of head against base, on one host, under the load guard. The statistic is the median of (head − base).
  - A fixed order or unmatched load is not evidence.
- **A perf claim** needs a median < 0.
- **A fix's cost** needs a median ≤ 2 × the SD of a recorded A/A run (base against base).
- **Trades:** glide smoothness outranks ready and first-visit time.
  - A cost moved into ready is judged by the ready ratchets, as an attributed raise.
  - Other trades go to the consultant (CLAUDE.md §0), with the pairs.
- **The flake rule:** a red that passes on a rerun is still red. PASS* only if the trial fails no more often than the base over 3 runs each; otherwise the red belongs to the PR.

### Per-machine rows
- **The gate machines' bars hold on the gate machines.** Other hosts get a noCheck naming the renderer, or a per-machine row of their own; a per-core widening factor applies only off the gate machines.
- **The glide frame ≤ 16.7 ms** is judged on mac-gpu (#2787's row form) before a default goes on. llvmpipe gives relative cost only.
- **Direct3D 11 runs** record what is off there (slow links), not cost.

### What needs the bars reviewer
A new form or class, any raise, a row moving to noCheck, info or TIMING, a must-fail that can't go red, a bar past halfway, and a keyed exception list.

Product trades go to the consultant (CLAUDE.md §0). Everything else is derived by this section.

## Review

Every PR into the integration branch gets two automatic reviews before it merges. Each gives a verdict: 🟢 passes,
🟡 small items with their file and line, 🔴 a rule is broken and the PR does not merge until it is fixed. A matter of
taste that no rule here covers is a "Nit:" and never blocks.

- **standards** checks the lines a PR adds or changes against the rules in this file:
  - **tests:** a new behaviour or fix comes with a test that fails without it, and the PR says so. No test is
    skipped, deleted or loosened, and no threshold is raised without a stated reason. A test folded into another
    lists each old case and the check that now covers it, equally strict or stricter. Tests wait for a condition,
    never for a fixed time;
  - no images, binaries or secrets committed;
  - generated files regenerated with their tools;
  - the lint and type ratchet only goes down;
  - the code rules above: comments, simplicity, names, API docs and hygiene;
  - a **part split** (a block moved out of one file of `src/app/`, `src/gl/` or another split file into a new part)
    cites the output of `node tools/part_move.js <merge base> <head>` (the commit where the PR last merged the
    integration branch, or the integration commit it branched from, and the PR's head): it tokenises the joined file
    at both commits and says `pure move: yes` when one contiguous run of tokens moved and the rest is the same token
    for token, with the lines the run came from and went to, and the lines that differ as a multiset. A comment line
    it lists (a new part's header) is read, a code line that differs fails it (`--strict` fails any line). It also
    fails a move after which a top-level statement runs before a `const`, `let`, `class` or `var` that it reads while
    it runs (a ReferenceError at load). What a function called at load reads is not followed: the reviewer checks that
    by eye or by loading the page;
  - a change to the RAT ops (`InvOps.opRatN`, GLSLRoots' `RAT<n>`), Aberth's sweep (`aberthFns`) or `NEWT_ABERTH_IT`
    cites `node tools/rat_bars.js` (ci/README.md, The rational ops' cost bars): its exit, row 4's median of 6 rounds,
    the cold press's ratio of medians, the anchor and the governor's misses;
  - one subject per PR, with no reformatting mixed into a behaviour change. A change to how the project is built,
    tested, run or released updates the docs (`README.md`, `ci/README.md`, this file), and deleted code takes its
    docs with it;
  - the PR body: its issue (`Fixes #N` or `Part of #N`), what changed, and how it was tested.
- **reuse** checks that a change reuses the engines and helpers we already have, generalizing them where needed,
  instead of adding a second copy. It flags three cases:
  - the change re-implements an engine that already exists (a renderer, a solver, a mask, a pixel reader, a test's
    page setup);
  - the diff contains copy-paste: the same block repeated, or a near copy of code elsewhere in the tree;
  - the change adds a parallel path next to an existing one where a parameter that the new caller needs on the existing
    path would do, or a second writer for state that already has a setter.

A change to what the page shows also gets ux's and eyes' reviews, and a change to the renderer or the maths gets
perf's reading of a Mac GPU run. The checklist follows Google's engineering practices,
[What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
(CC BY 3.0).

## Pull requests

- One PR per feature or fix, small enough to review, rather than one commit per release. The CI gates compare
  each change with its base, so a small PR also tells you exactly what changed the numbers.
- The live page is deployed by CI on a release tag (`v*`, `.github/workflows/pages.yml`), never committed. Don't tag
  a commit whose message contains `[skip ci]`: GitHub skips tag-triggered workflows for it too.
