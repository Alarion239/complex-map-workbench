# #3774 V1 crops (dpr 1, 320 × 200 device px)

## At 08bed82d4 (`v1-08bed82d4/`): the gate holds only within the grace

Drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe)). Base is 692aa907e.

The unrefined picture on screen (ms after rest):

| scene | gate 08bed82d4 | base 692aa907e |
|---|---|---|
| #3704 natural (`sin2n`) | none: no pixel > 32 apart from the refined picture; final 4334 | final 4826 |
| #3704 forced (`sin2`) | 1530 → 3808; two more runs 1279 → 3069 and 1113 → 2874 | 1423 → 3521, 1329 → 3627, 1106 → 2799 |
| Γ (`gamma`) | the gate does nothing (held, drawn, dropped, meshes 0; its install asked at once); final 578 | final 434 |

## Earlier, at 9a89d87d5 (`v1/`): fix-up installs gathered until the job's end

In the forced case the tiling stayed 1371 → 5639: the job's two installs were drawn in one redraw costing 3.7 s, which includes the second install. Base drew the first install (the visible refinement) in about 1.8 s, and the second later in 3.1–4.1 s.

Files: `<build>_<scene>_<moment>.png`. `grace` is the last frame before 1500 ms; `swap` is the last frame before the final picture. `…_final.png` is the final picture at the same window, and `…_diff.png` shows pixels more than 32/255 apart in red.
