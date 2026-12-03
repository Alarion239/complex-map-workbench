# Mac glide measurements for #2787 Part 1 (#2737), 2 Dec 2026

These are the results files for the report on #2787. This branch adds only this folder on top of the integration head it measured.

- **Head measured:** `63e2d4649916a574faa37c1be06ebfb3fd5b7bfd` (`origin/claude/funny-darwin-l5uis3`, fetched 2 Dec at about 21:10 UTC).
- **Mac:** MacBook Pro (Mac16,1), Apple M4, 16 GB, macOS 27.2 (26B123). Chrome 158.0.8127.107 with ANGLE on Metal (`ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)`).
- **Tools:** `claude/glide-perf-tools-2737` at `ee0d6ddfa` (Rows A–H), and `g-src` at `3a80969b1` (Rows I and J, for the ζ scenes).

## Files

| files | row |
|---|---|
| `mac-{b20,b24,b25,b27,head}-d2.json`, `mac-{b20,head}-d1.json`, `mac-head-gamma-d{1,2}.json` | A: the release sweep, with Γ |
| `mac-head-classic.json` | A: the classic scenes on the head, which come back empty because the head has no classic view |
| `mac-classic-9db57b78b-d{1,2}.json` | A: the classic target line, from `9db57b78b` |
| `mac-attrib-{b22,b24,head}-d2.json`, `mac-attrib-head-d1.json` | B: GPU time per pass |
| `mac-head-ahead.json` | C: the start wait, render-ahead as it ships |
| `mac-strip-{false,true}-d{1,2}.json`, `mac-attrib-strip-*.json` | H: the coarse mask, `845977bb3` |
| `mac-{e6d,2847}-pull-d{1,2}.json` | G: #2847's exp glide |
| `mac-cut3-{full,gov,half}-d{1,2}.json` | D: half resolution, #2801 |
| `mac-{b30,2808}-gl.json` | E: redundant GL calls, #2808 |
| `m2286-perf-*.json`, `m2286-glide-*.json`, `m2286-arc-*.{json,txt}` | F: #2286's options (F1, F2, F3) |
| `rowI.*.json` | I: #2875, base `9db57b78b` against `3a80969b1` |
| `rowJ.*.json` | J: #2936's deferred colour |
| `logs/` | every run's command and full output, in run order; `00-master.log` is the timeline, with the battery level at each step |

## Notes

- The Mac slept from 22:46:00 to 00:01:40 UTC (lid closed: "Clamshell Sleep"). The runs it cut into are kept as `*.slept.*`. The files without that suffix are the reruns, made awake.
- In `m2286-perf-*.json`, `meta.machine.host` is redacted. Every other field is as the perf suite wrote it.
