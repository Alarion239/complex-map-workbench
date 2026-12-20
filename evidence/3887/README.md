# #3887 evidence: the far copies' tone, before and after `sawAA`'s `fract(x)`

Not for merging: an evidence branch for the reviews of PR #3920 (head 4ff100e73). llvmpipe (Vulkan 1.4.318, LLVM 20.1.2; drawn by:
ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe (LLVM 20.1.2 256 bits) (0x00000000)), llvmpipe)). Scene: ∛z then sin, disc 0.5 + 0.3i r 0.4 on plane 2,
Inside, the colour alone (bare), paths off, srcView s 240, 1200 x 800 desk, the thread held at x = 1.0006 and 1.0007, left pane.

Files, per place (`dpr1` or `dpr3`, `x1.0006` or `x1.0007`), at device resolution of the pane's canvas:
- `*_before.png`: the page with the unreduced `sawAA` (integration 2f0585d67);
- `*_after.png`: with the fix (4ff100e73);
- `*_diff_x8.png`: the largest channel difference times 8 (clipped), grey;
- `*_crop_before_after.png`: one far copy (the left-top one) at 4x nearest-neighbour, before | after.

`dpr3` is the device scale factor 3 requested by the suite; the pane's canvas is 1696 x 1240 there, as at dpr 2 (the page caps the backing store).
