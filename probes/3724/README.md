# #3724 probes (scratch, from #3698's work)

Both are `tools/probes/press_3630_now.js` (the Mountain King's cold press at rest, steps view, Everywhere, a real CDP click on
Play) with additions. Run from any checkout, with the lavapipe environment that file's header names:

    node probes/3724/press_keys_all.js --root WORKTREE --runs 1 --label NAME > out.json
    node probes/3724/press_profile.js  --root WORKTREE --runs 1 --stacks --label NAME > out.json

- press_keys_all.js: every draw keyed, framebuffer draws included (program as fs<length>#<hash>, the draw framebuffer's
  colour format and depth/stencil, write mask, blending, mode, instancing, depth func and write, stencil, cull, polygon
  offset), first-use page time and caller; `kall` = [[t, key, n, caller]]. Its draws read GL state: its timed columns are
  not to be read. `recs` = each frame for 15 s after the press: [ms, x, glide path, reason, b, u, half].
  Keys first used in motion: `kall.filter(k => k[0] >= firstMotion)`.
- press_profile.js: V8's CPU profiler in the trace; `stacks` = the 12 s after the press, self and inclusive time by
  function (the 8 s crossing frame is `drawImage` in GLR blit < svDrawPlane < svHandOver).
- issue_draft.md: the crossing's findings (folded into #3724, not a new issue).
- optionA.diff: (A), measured once: crossing 1.5 s, ready +10-12 s, svMeshWarm's step-2 frame a 7.9 s main-thread block.
