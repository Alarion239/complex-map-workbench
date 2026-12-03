# #2987 probe (scratch branch, not for merge)

Base: 76b460f58 (the 31q head). Measures each `drawInverse` colour call of a steps-view glide 0 → last → 0 alone (a 1-px
`readPixels` before and after), per glide segment, and snapshots the framebuffer after every 4th colour call so two runs
can be compared pixel for pixel.

- `inv_probe.js`: `node scratch/2987/inv_probe.js . --dist dist --dpr N --scene def --setup EXPR [--rewrite FILE] [--snap OUT] [--snapEvery N] [--hist 1]`
- `cut1.json`: cut 1 (the AFF stop's bound with the key's centre term and its periodic singular terms), as [regex, replacement]
  rewrites of the inverse fragment source.
- `cut2.json`: cut 2 (the carried variant shades only the entries the composite reads); `cut1_2.json` = cut 1 then cut 2.
- `snapdiff.js A B`: pixels that differ between two `--snap` files, per held frame.
- `run_mac.sh [DPR] [SNAP_EVERY]`: Row O — `def` ×1, `def` ×¼ and `pull` at dpr 2, base / cut1 / cut1_2, with the diffs (a snapshot every 8th colour call by default). Build first
  (`python3 build.py`); on the charger; one browser at a time. The renderer line is printed first.
