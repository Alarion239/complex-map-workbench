Scratch probes for #3627 (no PR): the cold first glide's arrival task. Run from test/ of a build at the base under test
(copy the _cmd.js files into test/, `python3 build.py`, then tools/run.sh TAG [SCOPE] [SYNC]), with the lavapipe env and a
fresh MESA_SHADER_CACHE_DIR per run (cold); each daemon starts a fresh Chrome profile.

- arrival_trace_cmd.js: lm_probe's scene (steps_opacity: z³; discs r 1 about 0 and r 0.3 about 1.4; scope 'in' by default),
  the colour plane clicked, w₁ clicked before ready. V8 sampling profile (200 µs) from the press to 6 s after arrival,
  written to CMW_TRACE_OUT; markers __cmwMarkA/B tie its clock to performance.now(). tools/an.js aggregates the samples in
  each long task by self and inclusive function.
- arrival_draws_cmd.js: the same scene; CMW_TRACE_SCOPE sets __cmwSteps({ scope }); every CanvasRenderingContext2D
  drawImage timed with its state (a getImageData flush first for a GL source); with CMW_SYNC=1, from the arrival tick for
  6 s every GL draw call is timed between two 1-pixel readPixels (WebGL's finish() is a flush in Chrome), and those over
  40 ms are kept with the program (fragment source length and hash, uniform names), the write mask, blending, target and
  stack. CMW_TRACE_FILE waits for a Chrome startup trace (--trace-startup... in CMW_CHROME_ARGS, --trace-startup-format=json);
  tools/tr.js and tr2.js read it (the renderer's long tasks, the GPU process's events inside them).
- raw/: run1 (profile run's info), draws3 (drawImage split: flush vs copy), draws6 and in7s (scope 'in', per-draw sync),
  all1 (scope 'all', plain), all1s (scope 'all', per-draw sync).
