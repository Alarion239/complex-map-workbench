# Fixtures

## classic_d49396c2_save.json and classic_d49396c2_link.txt

These are a saved state and a link written by the classic build at commit d49396c2, the parent of the saves change
(#436, commit 764274d6). The steps view must open both on the same picture; test/steps_classic_fixture_cmd.js checks it.

- `classic_d49396c2_save.json`: that build's own settled save (its localStorage text, sorted keys) of a state with three
  steps, a formula area, a selected step (2), a solo right pane and a right-pane camera. The build drops `homRange` and
  `figMorph` on its own save, since those came later.
- `classic_d49396c2_link.txt`: the same state as a link, `1.` followed by base64url of deflate-raw `{v:1, s}`. It is
  encoded with that build's codec, which is identical to the current `encodeLink` and `b64u` in `src/params.js`. It is not
  copied from the build's Copy-link button: the build exposes no hook to that path.

How they were made: the build was checked out at d49396c2 in a scratch worktree and built; a page was seeded with the
state in localStorage before the app's script ran, and the build's settled save was read back.

## partzoom_paths_base.json

Paths' kept starts in every glide of every shipped example on the integration head 76d6f25d1, the base #3898's branch
merged, for test/steps_glide_partzoom_cmd.js: the suite's sweep (its `sweepExample` and `glidePaths`, desk 1200 × 800,
llvmpipe) run on that build, each glide k held at u 0.5 with the choice settled. `examples` maps an example's index to
its glides, each `{ k, src, ready, kept, keptZ }`: `src` false for a glide with no paths (a d/dz step), `ready` false
where its frame asked for no choice, else the kept count and starts `[re, im]` in the choice's order. The suite judges the
branch's sweep against it, but for example 15's last glide, which the branch changes on purpose.

How it was made: the suite's text up to its device loop, with a loop that sweeps the examples on one desk page and
returns `info.examples`, run by `node ci/browser.js --only` in a checkout of 76d6f25d1, three times. The second and third
runs agree glide for glide; the file is the third run's, with example 16's glide taken from the first run: in the other
two its hold at u 0.5 did not land on the base (the thread went to plane 1, x 1, so no glide was held), and in the first,
where it landed, it kept one path, the start the branch keeps.
