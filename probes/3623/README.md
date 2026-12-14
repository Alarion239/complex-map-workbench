Scratch probes for #3623 (no PR). Run from test/arrival_cdp's daemon: `suite.sh PORT CMDFILE OUT`, with the lavapipe env and
`MESA_SHADER_CACHE_DIR=$(mktemp -d)` per run (cold). PORT serves a build's dist (ci/lib.js serve).

- settle_why_cmd.js: steps_opacity's scene (z³; a disc r 1 about 0 and a disc r 0.3 about 1.4; plane surface, the default
  scope), the colour plane clicked, then plane w₁ clicked at once, before ready (the press waits behind the Play gate). Records
  every state change of __cmwSteps() every 50 ms, long tasks (PerformanceObserver, start relative to the click) and GLR calls.
  op_pairs.sh's "glideLong": the longest task starting from the first sample with anim true to the first with stage 1.
- plots2_probe_cmd.js: the same scene through steps_half_warm's recorder; "moving" = __cmwSteps().anim && stage !== 1, read
  each animation frame, at the long task's report.
