# Mac results, #2787 Part 1: Rows AI, AJ, AH, AG, AF, AC, AD, AE, AL and AM

Run 7 Dec 2026, 18:14–19:32 EST (23:14–00:32 UTC), in the order of comment 7444442279 as amended by
Rows AJ and AL ("AI, AJ, AH, AG, AF, then AC, AD and AE, then AL"), then AM.

- MacBook Pro (Mac16,1), Apple M4, macOS 27.2, Chrome 158.0.8127.108, ANGLE Metal.
- On the charger at 100 % throughout, Low Power Mode off, `caffeinate -d -i -m -s`, no other Chrome.
- `logs/watch.log` samples power and the `mac-gpu` runner every 30 s: AC power on every sample, the runner idle on every sample. The AD and AE re-runs (after 19:32) were not sampled; power and the runner were checked by hand after them (AC, idle).
- `run.sh` is the script that ran the rows (the issue's commands); `logs/row*.log` hold each row's full output.

| folder | row | worktree and commit |
|---|---|---|
| rowAI | pull, base against #3147 | g-aib `f5bed9e08`, g-aip `2ed79c7f5` |
| rowAJ | √z → exp | g-aj `bc132afc9` (#3184) |
| rowAH | cold ▶ at 3 s | g-ahb `4e436663d`, g-ahp `9be1ad025` |
| rowAG | first picture's waits | g-ag `1ae14981b` (#3141) |
| rowAF | #3124 fix-up at rest | g-afb `f5bed9e08`, g-afp `f982bc899` |
| rowAC | normals pass, TF against fragment | g-nf `d27fe6080` (#3128) |
| rowAD | heights pass, TF against fragment | g-hf `66cb9ab5f` (#3133) |
| rowAE | lever A, shared-vertex box | g-ix `9e32225bd` |
| rowAL | gammad by REV | g-al `918e42146` |
| rowAM | outlines prep / indexed pieces | wt2766 `72dac9e61` |

Departures from the commands as written:
- **Row AE:** the `glide_attrib.js` at `9e32225bd` has no `--draws` or `--vs-only` (it ignores both), so the first pass gave only
  whole-call rows (kept as `rowAE.*.nodraws.json`). The row was re-run with Row X's copy of the tool
  (`90893b7cd:tools/glide_attrib.js`; between `15cb5d830` and `90893b7cd` only `tools/glide_attrib.js` and `tools/vertex_reuse.js` differ),
  dropped into the g-ix worktree uncommitted. The DPR 2 pair was run twice (`*.d2.json`, `*.d2.r2.json`): the first arrays run caught
  only 32 frames and read a 112 ms vertex-only outlier on the box.
- **Row AD:** in the first exactness run `steps_land_h_frag_cmd.js` ended with "the daemon stopped (exit)"; it was run once more on its own
  (`rowHF.exact.h-retry.txt`, `exact-h-retry/`) and gave a verdict.
- **Row AF:** each `.ci/browser/zz_3124_settle_cmd.js.json` was copied to `base|pr.d2|d1.json` after its run.
