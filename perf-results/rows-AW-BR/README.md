# Mac rows run on 25 Dec 2026, 02:20–03:03 local: AW, BK, BR, BQ, BF′ and BJ

The same Mac as `rows-AC-AM/`: a MacBook Pro (Mac16,1) with an Apple M4 on macOS 27.2, and Chrome 159.0.8154.113 with ANGLE on Metal.

Every row ran from the main checkout, each in its own fresh worktree at its pinned commit. The commands are each row's bash blocks, copied verbatim (`logs/scripts/<row>.sh`). `logs/scripts/runq5.sh` is the queue runner.

**Conditions:**
- A queue gate started each row only when the laptop was free: no keyboard or mouse input for 15 min, the user's Chrome closed, on the charger and the lid open.
- HID idle rose without a break from 821 s at 02:19 to 3,563 s at 03:04 (`logs/watch.log`). Nobody touched the Mac during the rows.
- The runner's `WARN user input` lines in `logs/master.log` are false. Its check also read the "runner idle" field of the watch line, so it always found 0.
- On AC at 100 % the whole time, lid open, and no Sleep or Wake in `pmset -g log`.
- The Metal shader cache was not cleared.

| folder | row | pin | files |
|---|---|---|---|
| `../rows-AC-AM/rowAW` | AW (#3420 / #3425) | `ae3da5d5c` | `head.txt`, the one finished pass (`pull.dpr1.{eager,lazy}.p1.*`), `aw-out.log`. The row stopped early, see below |
| `rowBK` | BK (#3497 / #3612) | `d4445f44e` | `rowBK.txt`, `rowBK_info.json` |
| `rowBR` | BR (#4044 / #4074) | head `4a327a211`, base `8344a55d5` | the 30 `br-{off,ship}-{a,h,b}{1..5}.json` and `br-fv.json`; the console output is `logs/runs/03-BR.log` |
| `rowBQ` | BQ (#3402), with the added `--vs-only` command | `cf6e2a440` | the nine `bq-*.json`; the console output is `logs/runs/04-BQ.log`. Step 3's second eager and lazy runs are `bq-eager-d2.r2.json` and `bq-lazy-d2.r2.json`, so that round 1's files are kept |
| `rowBFp` | BF′ (#3561 / #3585 / #3955) | `4dfd68376` | `rowBFp_A.txt`, `rowBFp_B.txt`, the two (A) JSONs (dpr 1, dpr 2) and `rowBFp_B.json` |
| `../rows-AC-AM/rowBJ` | BJ (#3465 / #3485) | `d54195106` | `summary.txt`, the 12 JSONs, the 6 crops, `run.dpr{1,2}.log`, `bj-out.log` |

**Row AW stopped after its first pass.**
- The error is `perf/3420/row_3420.sh: line 21: snap[@]: unbound variable`.
- macOS's `/bin/bash` 3.2 treats an empty array as unbound under `set -u`. Pass 2 sets `snap=()`, so the script exits there.
- Per the standing instruction, the row was not edited and not re-run.

**Departures and other notes:**
- BR and BQ were written partly in prose. Their scripts spell out the loops and the order the prose gives.
- AW's kept-frame folders (`*.snap`, 118 MB) are not copied. The row asks only for `*.worst.png`, and that file was never written.

Paths under the home folder read `~`. The host name appears in no file.
