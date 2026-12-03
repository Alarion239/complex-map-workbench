# #2985 probe (scratch branch, not for merge)

Base: 0edadb7c1 (the integration head). It refines the steps view's carried Landscape grids (the box, the pole patches and
the far rings) on every frame of a glide, not only once a frame has stood still. The switch is a test hook, so one build
serves base and probe:

- `GLR._lw.rfMove = cap`: refine every frame, within cap evaluations (6e6 is the rest budget).
- `GLR._lw.rfMoveSync`: read the levels at once instead of a frame or two late.
- `GLR._lw.rfMoveNoBox`: leave the box unrefined.

The textures are kept across the glide's states, not freed each frame. The change is in `src/gl/06-carry-refine.js` only.

- `run_mac.sh [DPR] [REPS]`: the Mac row. It runs `tools/glide_perf.js --scenes land` at x4, x1 and x1/4 of the
  srcView, base against probe, and reports cpu and gpu ms p50/p95 per frame (the 1-px sync). Build first
  (`python3 build.py`). Run it on the charger, one browser at a time, for about 20 minutes.
- llvmpipe (ANGLE Vulkan 1.4.318) numbers and pictures: #2985's comments.
