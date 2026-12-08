# #3267 step 1: frames (scratch, not for merging)

Build 4108aedad (#3240), llvmpipe (Mesa Vulkan 1.4.318), 1200 × 800 dpr 1, srcView s 90, Phase, opacity 1, paths off.
Crops: canvas x 0–420, y 250–370 (the negative real axis, the cut's image, at row 310), enlarged ×2.

- `allatonce_vs_step_park.png`, from the top:
  - All at once over the span 0 → 3, playing (×¼), at x 2.842;
  - All at once over the span 1 → 3, playing (×1), at u 0.896;
  - a park without a span at x 2.79. It draws step 3 alone, step at a time, at u 0.79, with a 40-column stub.
- `step3_play_x025.png`: step 3 alone (z⁵ − 2z + 1, w₂ → w₃) playing at ×¼, four frames in a row, x 2.778–2.808.
