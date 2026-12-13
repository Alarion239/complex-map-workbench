# First-glide pipeline survey (#3531, for #3558 and #3588)

On main d0a698458, each perf scene of tools/glide_perf.js (its saved state, scope and surface), at rest on plane z until
the view is ready, its links done and 3 s idle, then the first glide plane z -> w1 run to its end. The draw keys first
seen in the glide that the load and the rest had not drawn (perf/3531/m1_hook.js's key), with the caller. One daemon,
a fresh Chrome profile, a cold Mesa cache. drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits)
(0x00000000)), llvmpipe). Run: `CMD=s3531_cmd.js s3531_run.sh survey <mesa dir>` (paths are the author's scratch).

| new key in the first glide (program hash:length, target, state) | caller | scenes |
|---|---|---|
| colour plot (32-40 KB) -> default, blend 1,771, mask 1111 (the no-value colour) | colorPass <- drawColorPlot <- plot | dh, pull, def, gamma, rat, zeta |
| colour plot -> default, no blend, mask 1111 | colorPass | dh |
| layer composite 11e8ogq:711 -> default, no blend, mask 1111 | layerDraw <- svPlotsUnder(Faded) / svHalfColour | dh, def, defin, gamma, rat, zeta |
| transform cache (21-23 KB) -> RG32F (33328), POINTS | intoTex <- runRT <- tfEntry | dh, pull, def, defin, rat |
| Inside regions' scene pass aid9zw:105569 -> default, blend 1,771, mask 0001 | drawScene <- withSolidRegions | defin |
| carried mesh ibfxfi:71130 -> RGBA8 + D24S8, depth + polygon offset | scissored <- carryDraw | gamma |

#3531 (GLR.warmColorPlot, svWarmPlots) warms the first two rows only.
