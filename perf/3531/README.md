# #3531 evidence: the first Douady–Hubbard press's copy wait is one lazily compiled pipeline (llvmpipe)

Measured on main d0a698458, the steps view's DH scene as steps_glide_warm's (N 64, bare, sheets off, scope all): rest at
plane 0 until warm, press (hold 0.5), then three controls (pan 1/90, rest, press). Each run is a fresh daemon (a fresh
Chrome profile: ANGLE's blob cache cold) with its own Mesa disk cache (MESA_SHADER_CACHE_DIR). drawn by: ANGLE (Mesa,
Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe).

- m1_hook.js: the M1 equivalent, every WebGL2 draw's pipeline key (program, target formats, blend/depth/mask state, VAO
  formats), first seen when; M1.warm draws one program once blended ONE, ONE_MINUS_SRC_ALPHA before its first plain draw.
- m3531_cmd.js: the command file (cdp kit, with cdpd_listen.diff for the trace events); m3531_run.sh runs one.
- runs/*.json: each run's result. `press1.wait` is the copy's wait (GLR.blit's drawImage), `mesa` the Mesa cache's files
  before and after the press.

| run | Mesa cache | pre-draw | press1 wait | Mesa files in press1 | controls' waits |
|---|---|---|---|---|---|
| cold, coldA–D | cold | none | 504, 514, 466, 484, 485 | +1 (C, D) | 107–262 |
| warmexpC, D | cold | at load | 214, 205 | +0 | 95–216 |
| warm, warmcache | warm | none | 229, 227 | +0 | 111–252 |

(warmexpA, B pre-drew a load draw with the colour mask 1110, a different pipeline: 501, 558.)
