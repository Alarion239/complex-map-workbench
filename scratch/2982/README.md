# Γ's carryLayers split (scratch branch for #2982's Row S, not for merge)

Base: #2992's head 5ab5ae1c5 (the integration head 0b26b7bd2 with #2992), with #2936's deferred colour applied
(`claude/carry-defer-2909`'s own diff, its conflicts resolved: `GLR.carryLayers` takes both #2992's `moving` and
#2936's `defer`), so one build serves every side: `__cmwSteps({ deferredColour: true | false })` switches the deferred
colour, and the probe's own `--mode stub` replaces the carried colour by a constant after the sheet key.

- `gsplit.js`: `node scratch/2982/gsplit.js . --dist dist --dpr 2 --mode time|stub|count [--setup EXPR] [--json OUT]`.
  The gamma scene (Γ alone, Everywhere), opacity 0.85, half off, render-ahead held off; a glide 0 -> 1 -> 0 after a warm
  pair. Per moving frame: carryLayers, each layer's draw() timed alone (1-px readPixels fences) and the rest (the
  composite; with the deferred colour, its shade passes too). `stub`: the colour a constant after PRE_KEY. `count`:
  fragments per layer, rasterized / past PRE_KEY / kept (slow: read back per layer).
