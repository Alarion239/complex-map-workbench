# #3774 V1 crops (dpr 1, 320 × 200 device px)

Built by the refinement gate at 9a89d87d5 (REFINE_SLOW_MS 400) and by base 692aa907e. Drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe)).

Scenes:
- `sin2n`: #3704's scene, natural.
- `sin2`: #3704's scene, with the fix-ups dropped and made again at the fade's end (the worst case).
- `gamma`: #3124's Γ contour scene, natural.

For each, `<build>_<scene>_<moment>.png` shows the window with the most pixels apart:
- `grace`: the last frame drawn before 1500 ms;
- `swap`: the last frame before the final picture.

`…_final.png` is the final picture at the same window. In `…_diff.png`, red marks the pixels more than 32/255 apart, over the final picture greyed.

The unrefined picture on screen (ms after rest):

| scene | gate | base |
|---|---|---|
| sin2n | none: the fix-up's redraw changes no pixel by more than 32 (final 3943, base 4826; the change at 3943 is a SphereMesh drawn at once) | |
| sin2 (forced) | 1371 → 5639 | 1423 → 3521 |
| gamma | no refinement held (cost ≤ 263 ms < 400); final 680 | final 434 |

Breakdown of the forced case at the gate (asker ring):
- the redraw without fix-ups ends at 1362;
- fix-up installs at 1737 and 1927, the job ends at 1927 (its one redraw asked then: the grace was already over, nothing held);
- that redraw takes 3700 ms and ends at 5635.

At base, the first install's redraw (about 1.8 s) ends at 3521.
