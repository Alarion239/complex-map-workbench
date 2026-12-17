# #3774 V1 crops (dpr 1, 320 × 200 device px)

Built by the refinement gate at 188f30aae and by base 692aa907e. Drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe)).

Two scenes:
- `sin2`: #3704's scene, with the fix-ups dropped and made again at the fade's end.
- `gamma`: #3124's Γ contour scene, natural.

For each, `<build>_<scene>_<moment>.png` is what the pane showed:
- `grace`: during the grace (the last frame drawn before 1500 ms);
- `swap`: the last frame before the final picture.

`…_final.png` is the final picture at the same window. In `…_diff.png`, red marks the pixels more than 32/255 apart from it, over the final picture greyed.

How long the unrefined picture stays (ms after rest):

| scene | gate | base |
|---|---|---|
| sin2 | 1552 → 6335 | 1223 → 3010 |
| gamma | until 1731 | until 506 |
