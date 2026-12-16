**Play's second glide freezes 8 s where it crosses its first plane (lavapipe, Mountain King, Everywhere)**

Pressed at rest, the Mountain King's Play glides z → w₁ by the inverse pass with no new pipeline. The first frame of the glide w₁ → w₂ then holds the main thread for 8.1–8.3 s. That glide is drawn by the carried meshes at half resolution (svGlideRec: path `mesh`, half, "Everywhere under a Newton inverse with neither seeds nor every root").

**What holds it**
- `drawImage` in GLR's `blit` (svHandOver < svDrawPlane < renderLeft) waits for the GPU. It accounts for 10.6 s of 12 s in a V8 profile of the 12 s after the press.
- The GPU is making pipelines on first use for the frame's draws into the half layer's framebuffer (RGBA8 + depth-stencil):
  - carryDraw `fs82449`, sheetPass `fs77711` and `fs85751`, each drawn plain and with polygon offset;
  - then the layer composite `fs867` (premultiplied over), from carryLayers < svCarryRegions < svHalfColour.
- This happens on base b5ff79b35 too: 8.1 s at press+10.1 s, the same keys. It is not a regression.

**Why the warm-up does not make them**
- A Play waits behind the gate for its first step only (svPlay → svPlayG). Each later glide waits at its start for its links (svLinkHold), not for its pipelines.
- At rest, svInvTier gives tier 2 only to the glide into the next plane. Step 2's glide jobs (`[2, 1/6]`, `[2, 1/2]`) are tier 3 and still queued when ready reads true.

**Tried, in #3698, not kept**
- Tier 2 at rest for every glide of the Play (svGlideSteps of svPlayFrom()):
  - the crossing frame drops to 1.5 s (the polygon-offset variants are still first used there);
  - ready moves +10–12 s;
  - svMeshWarm's step-2 frame blocks the main thread 7.9 s before ready (an idle-callback long animation frame at fs82449's first draw), a sync wait of its own in the warm mesh frame.

**To do**
1. Find and remove svMeshWarm's main-thread wait. With the GPU work behind a warm fence, the step-2 frame can be warmed in the background.
2. Warm the polygon-offset variants in svMeshWarm's frame too.
3. Then either:
   - warm the Play's later glides before ready, once (1) makes that cheap; or
   - hold a Play at its landing on plane w₁ until the next step's warm frame is made (svLinkHold extended to warm frames).
4. Row: no draw key first used in a Play's moving frames, framebuffer draws included (the all-FBO key recorder from #3698's probe pk2), and the longest in-motion interval within a bound.

Probes (scratch, #3698): pk2.js (every draw keyed, FBOs included, with the glide record per frame), pa5.js (V8 profile after the press).
