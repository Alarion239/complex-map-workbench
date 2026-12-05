# Mac rows O–AB for #2787 (5 Dec 2026)

Results of #2787's Part 1 Rows O–AB on the Mac. This branch adds only `perf-results/` on top of the integration head `6ca33221b`.

- **Mac:** MacBook Pro (Mac16,1), Apple M4, 16 GB, macOS 27.2. Chrome 158.0.8127.108, ANGLE on Metal (`ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)`).
- **Conditions:** on the charger, lid open, Low Power Mode off, the whole queue under `caffeinate -d -i -m -s`, no other Chrome open.
- **Order:** the three rows PRs wait on ran first (P for #2994, AB for #3118, X for #3109), then U, V, O, Q, R, S, T, W, Y, Z and AA.
- **Commands:** each row's commands are the issue's, verbatim. `logs/` holds each run's commands and full output, in run order.

## Files

| files | row |
|---|---|
| `rowP.browser.{txt,json}`, `rowP.glsl.txt` | P: #2994 at `5ae71a1b2`, the head the row names |
| `rowP.head.browser.{txt,json}`, `rowP.head.glsl.txt` | P again at #2994's current head `9ba0b2374` (only integration merges since `5ae71a1b2`); the GLSL reference is its merge base `e519f9aff` |
| `rowAB.{pr,base}.{txt,json}` | AB: #3118 at `1c4eafa6f`, and the base `15cb5d830` |
| `rowAB.prhead.{txt,json}` | AB again at #3118's current head `b1dd2e1bd` (two `LAND_FS` commits since `1c4eafa6f`) |
| `rowX.*.json` | X: #3109 at `90893b7cd` |

The `*.browser.json` files are the suite's own `.ci/browser/<suite>.json`: its per-case numbers.
