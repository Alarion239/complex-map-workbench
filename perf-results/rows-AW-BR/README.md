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

# Mac rows run on 28 Dec 2026, 01:32–01:38 local: BK re-pinned, AS and row 6

The same Mac and Chrome as above. These are rows 2, 5 and 6 of the 24 Dec queue decision (#2787, 8046651552), run in that order.

| folder | row | pin | files |
|---|---|---|---|
| `rowBK-repin` | BK re-pinned (8046727030), in BQ's worktree | `cf6e2a440` | `rowBK.txt`, `rowBK_info.json` |
| `../rows-AC-AM/rowAS` | AS (7531641784, #3319 / #3368) | `0e5b281f1`, still the PR's head | `as.txt`, `as-out/*.json`, `as-out/frames/*.png` (17 parks × a, b, diff). `analysis/` is the agent's own reading: `where.txt` (from `as_where.py`) and each diff ×100 |
| `row6` | Row 6 (8046719174, #1882) | `d0a698458`: no `v17.0-beta.32` tag existed | `comparison.txt` (what `run.sh --update-baseline` printed, whole), `targets.tsv` (the 87 targets, from `compare.json`), `out-latest/` (the run's `out/latest`, with `index.html`) |

The commands are each row's block, verbatim, in `logs-28dec/scripts/sh/`. `logs-28dec/scripts/run6.sh` is the runner.

**Conditions:**
- **The user's Chrome was open during all three rows.** The user allowed this on 27 Dec, after two days in which it was never closed.
- The gate started each row only after 15 min with no keyboard or mouse input, on the charger, with the lid open. HID idle rose without a break, from 2,640 s at BK's start to 2,941 s near row 6's end (`logs-28dec/watch.log`, kept for 01:17–01:38 only).
- On AC at 100 %, the lid open, and no Sleep or Wake in `pmset -g log` for 01:15–01:40.
- The runner held before BK from 23:44 to 01:32 on a new #2787 comment (8137901970, an addition to BQ's block for #1491). The comment does not touch BK, AS or row 6.
- An earlier start of this runner (25 Dec) ended with its Claude Code session before any row ran (`logs-28dec/master.log`).

**Departures in row 6** (marked `# agent` in `Q6.sh`):
- It stops at the first failing step, so a failed run commits and pushes nothing.
- The server is bound to 127.0.0.1, because the Mac's firewall is on.
- The server is killed on exit, in place of the row's `kill %1`.
- The output of `run.sh` is also teed to `comparison.txt`.

Row 6 pushed `claude/quality-baseline-1882` at `f43ef292d`, with no PR, as the row says.
