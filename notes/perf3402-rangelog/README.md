# #3402: ixRangeLog's mode-1 member range, counted and timed (evidence, not app code)

Integration 2f0585d67, llvmpipe (ANGLE, Mesa Vulkan 1.4.318), the glide parked (`__cmwSteps({ park })`).

- `ab4.js`: the exact inverse colour pass's program rebuilt in the page from its captured source with one patch, drawn in
  the pass's place with the same uniforms, timed between 1×1 readPixels barriers; `c1`–`c7` read back per-pixel
  counters, `px*` read back the pass's pixels for comparison, `tight` drops the member past each end of the window, and
  `exact` keeps it only within dl of the window (the change of the PR).
- `run1`–`run3`: pull (stages3) at parks 0.15, 0.5 and 0.85, dpr 1 and 2.
- `run4a` (`rl4_*`): poly, rat, def, defin and pull at 0.5. Its `exact` read `uIxSecOp` without `#ifdef IX_SEC`, so it
  did not compile outside pull; only its `c6` counts and pull's rows stand.
- `run5` (`rl5_*`): poly, rat, land, cbexpin, sqexpin and cbsinin at 0.5, with the `#ifdef IX_SEC` patch.
- `ab5.js`, `pairs.sh` (`pairs_d1`, `pairs_d2`): the pair rule on the PR's head (claude/glideperf-3402-exact-margins):
  pull's exact pass, the head's program and its base (the same source with the member past each end of the window, the
  integration's mode-1 block) drawn in turns in one page, base first, after the load guard (ci/perf_busy.js's quietWait).
- `mut.sh`, `mut2.sh` (`mut.log`, `mut2.log`): test/steps_exact_margins_cmd.js on the head and on its mutants (tight,
  keeps ±1, δ/4, no sector skip).
- `mut3.sh` (`mut3.log`), `pairs2.sh` (`pairs2.log`, `pairs2_d*.json`): the same on the PR's final head (8ec6b7c45).
