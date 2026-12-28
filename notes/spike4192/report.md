# Spike #4192: a glide path for a formula part with branch cuts (report)

Spike branch `claude/spike-4192` at be4d52b9a (integration 747cfb910 merged; the merge was a fast-forward, as the branch had
no commits of its own). Prototype: `?spike4192=zoom|line|damp|harm`, in TEST-HOOK fences in `src/natpaths.js`
(genericZoomNat, the CPU path) and `src/glslrev.js` (gzoomPlan, the GPU twin), plus one changed line in `src/glsl.js`
(`case 'gzoom': case 'gzs':`). The command file is `test/spike4192_cmd.js`. Browser runs: one, on llvmpipe (Vulkan
1.4.318), desk 1200 x 800, dpr 1. CPU scripts: `cov.js`, `wf.js` and `lib.js` in the scratchpad folder r4192.

Candidates (s is the sub-step's time, s = 3u on example 15's first sub-step):
- **zoom**: the shipped generic zoom about p.
- **line**: (1 − s) w + s f(w).
- **damp**: w + β (f(w) − w), with β = s a / (1 − s + s a) and a = √(1 + |w|²/ρ²), ρ = 1. It is not analytic. It
  calls f once and costs about what the line costs.
- **harm**: 1/(H − q) = (1 − s)/(w − q) + s/(f(w) − q), with q = 0.001275 + 2.122213i, f's fixed point. It is analytic.

## 1. The pane window
The glide pane on the page is not the window that cov.js assumed. Read from `__cmwSteps().glide` on example 15, desk
1200 x 800, it is:
- 872 x 564 css px;
- view s = **230.36 px a unit** (not 380), centred at **−0.1042i**;
- so Re runs over ±1.893 and Im over [−1.328, 1.120].

All four candidates give the same window. cov.js now uses this window by default (`WIN=assumed` gives the old one).
The coverage numbers, redone on it (600 x 600 polar mesh): each cell gives the pane share covered by |w1| < 10 / 10–100
/ 100–1000 / > 1000.

| u | zoom | line | damp | harm |
|---|---|---|---|---|
| 0.05 | .004 / 0 / 0 / 0 | .767 / 0 / 0 / 0 | .691 / .004 / 0 / 0 | .690 / 0 / 0 / 0 |
| 0.15 | .001 / 0 / 0 / 0 | .657 / 0 / 0 / 0 | .152 / .023 / .003 / 0 | .543 / .010 / 0 / 0 |
| 0.30 | .002 / 0 / 0 / 0 | .119 / **.458** / 0 / 0 | .005 / 0 / 0 / 0 | .133 / 0 / 0 / 0 |
| 0.33 | .004 / 0 / 0 / 0 | .003 / .111 / **.453** / 0 | .002 / 0 / 0 / 0 | .007 / 0 / 0 / 0 |
| 1/3 − 1e-4 | .002 / 0 / 0 / 0 | .003 / 0 / .012 / **.532** | .003 / 0 / 0 / 0 | .003 / 0 / 0 / 0 |
| far vs end at 1/3 − 1e-4 | 0 | **.537** | 0 | 0 |
| sup chordal distance to f, at 1/3 − 1e-4 | 1.0 (the cuts move) | 1.0 | **.0003** | .013 |
| the same at u 0.3267 | 1.0 | 1.0 | **.020** | .66 |

f alone covers 0.3 % of this pane at u = 1/3. The conclusions of the earlier notes stand: under the line, 53 % of the
pane just before 1/3 is the far sheet (|w1| > 1000); under damp and harm, nothing from |w1| ≥ 10 is left on the pane by
u = 0.3.

## 2. The prototypes on the page (example 15, last glide, desk, dpr 1)
The PNGs are in r4192/png: `<cand>_u<u>.png` at u = 0.1, 1/3, 0.6 and 0.9, and `montage.png`, a 4 x 4 contact sheet.
The run's JSON is `png/spike4192_cmd.js.json`.

| | zoom | line | damp | harm |
|---|---|---|---|---|
| pixels changed > 40 levels, u 1/3 − 1e-4 → 1/3 (the pop) | 0.23 % | **31.4 %** | **0.21 %** | 0.17 % |
| pixels changed > 40 levels, u 0 → 0.01 | 72 % | 16 % | 23 % | 31 % |
| frame path at every held u | mesh | mesh | mesh | mesh |

- **The pop at 1/3.** damp and harm remove it: 0.21 % and 0.17 %, at or below the zoom's 0.23 %. The line pops 31.4 %,
  which agrees with eyes' 31.1 %.
- **u 0 → 0.01.** This compares the parked plane's frame with the first glide frame, so it mixes a change of renderer
  with the path. It is not a clean first-step measure. All three cut-fixing paths are well below the zoom.
- **NEWT.** On this scene, every candidate's frames are drawn by the carried mesh, the zoom's included. The reason
  given is "Everywhere under a Newton inverse with neither seeds nor every root". So damp's lost NEWT inverse costs
  nothing here.
- **u = 0.1.** The zoom's frame is smooth. **line, damp and harm all show the same flat slabs with stair edges.**
  - At u 0.05–0.15, the CPU coverage of those frames comes entirely from |w1| < 10.
  - That makes the slabs genuine images of the log neighbourhoods of f's fixed branch points: near b, H_s ≈ c + s k
    log(w − b). The colour carried from w1 is almost constant there, and a tiny disc covers a large region. Any path
    that keeps the branch points in place (condition 1) and puts weight on f near them has these sheets.
  - The stair edges are the carried mesh's cell size at the cut images and near b. They are the drawing's, not the
    path's.
  - This settles the issue's open point. **No candidate removes the slabs**, and the argument says no path that meets
    condition 1 can, because the image of a neighbourhood of b must grow from b at s = 0 to f's unbounded log sheet at
    s = 1. Only a path that moves b (the zoom) avoids them.
- **Horizon edge (damp).** At u = 0.3–1/3 there is no visible edge: by then the horizon (radius about (1 − s)ρ/s) lies
  inside f's sector values, off this pane.
- **Backdrop.** At u = 1/3, 0.6 and 0.9 the backdrop is drawn the same under every candidate.
- **u ≥ 1/3.** u = 0.6 and 0.9 are the same under every candidate, as condition 3 requires. Those frames show flat
  polygons with straight sharp edges (the next sub-steps' carried mesh). This is outside the spike, but eyes should see
  it.
- **Not measured on the page:**
  - outline stray, jumps per u and cut crossings;
  - phone, and dpr 2;
  - frame time.

## 3. Whole formulas (the orchestrator's CPU row)
The zoom is Funcs' generic zoom as built (centre p = 0 for both formulas). The line is (1 − t)w + t f(w), and damp
uses ρ = 1. "After a 1/z step" means w1 = 1/z, with z on the same grid (z = 0 left out). t runs over 2,000 steps.

**Breaks in time (M1, the consultant's measure).** Take a 99 x 99 grid of pane points z over |x| ≤ 3, |y| ≤ 2. Follow
each point's image y_k = H_{t_k}(w1). The point breaks in time when some step |y_{k+1} − y_k| is **over 1 plane unit and
over 20 times the larger of its two neighbouring steps** (a jump, not a fast smooth motion). Under the line and damp, a
fixed source point never crosses a cut, so a genuine cut never counts.

**M2 (pane side).** This is the largest share, over one step of 1/2000, of a 150 x 100 grid of the window covered by
mesh quads whose vertices move more than 1 unit in that step. Quads whose image is wider than 0.5 at either end are left
out, since they straddle a cut in space. "any" is the share covered in some step. It is a check that a fast but smooth
sheet (the line's far sheet) is not missed by M1.

| formula | step before | zoom M1 | line M1 | damp M1 | zoom M2 (one step / any) | line M2 | damp M2 |
|---|---|---|---|---|---|---|---|
| \log(z-i)+z | none | **12.5 %** (t 0.50–0.98, worst step 10.6) | 0.0 % | 0.0 % | 0.3 % / 3.8 % | 0.0 | 0.0 |
| 2\log(z-i)+3\log(z+1) | none | **12.5 %** (t 0.50–0.98, worst 13.2) | 0.0 % | 0.0 % | 0.6 % / 10.8 % | 0.0 | 0.0 |
| \log(z-i)+z | 1/z | 1.5 % (t 0.13–0.996, worst 36.3) | 0.0 % | 0.0 % | 0.3 % / 6.5 % | 0.0 | 0.0 |
| 2\log(z-i)+3\log(z+1) | 1/z | 1.5 % (t 0.13–0.996, worst 32.1) | 0.0 % | 0.0 % | 0.6 % / 17.1 % | 0.0 | 0.0 |

Mesh and checks:
- M2 used a 160 x 160 polar mesh over all steps.
- With 1/z, line and damp were run again on a 1200 x 720 mesh at the last 20 steps and every 100th step; both read
  0.0 again.
- This agrees with the consultant's check: 12.9 % under the zoom (12.5 % here; same window and step count, the grid
  points may differ) and 0.0 % under the line.

**Why the line shows no far sheet here, even after 1/z.**
- For \log(z-i)+z, f has a pole at ∞ (f ≈ w), so the line barely moves far points.
- For 2\log(z-i)+3\log(z+1), f ≈ 5 log w far out. Its far values sit at Re about 35–70 or |Im| ≥ 3, off this window,
  and so does (1 − t)w1 + t f(w1) near t = 1.
- The line's far sheet appears only when f is **bounded at ∞ with values in the pane**, as example 15's part is. These
  two formulas do not tell line and damp apart; example 15 does (§1, §2).

## 4. Recommendation
**Chain part (#3898): damp, ρ = 1.**
- What it gives:
  - It fixes the cuts, so there is no loop.
  - It removes the far-sheet pop: 0.21 % of pixels at 1/3, against the zoom's 0.23 % and the line's 31.4 %.
  - It converges uniformly on the sphere: sup χ 0.0003 at 1/3 − 1e-4.
  - It calls f once a point, costs about what LIN costs, and has a few-line GPU twin.
- What it gives up: conformal frames. A NEWT inverse cannot invert it, but example 15 already draws by the carried
  mesh.
- What it does not fix: **the slabs at u 0.05–0.2.** They are genuine (§2), and no path that keeps the cuts in place
  removes them. Their stair edges need a renderer fix: carried cells clipped at the cut images and refined near the
  branch points.
- So before anything is built, the consultant must rule whether cut-fixed slabs with smooth edges meet the smoothness
  rule. If not, the zoom stays, and so does its loop.
- harm is the analytic runner-up. It keeps NEWT and pops 0.17 %, but it converges more slowly (sup χ 0.66 at u
  0.3267 against damp's 0.02) and it needs a fixed point of f.

**Whole formula (#4105): damp, the same rule in the same place.**
- On the two formulas it reads 0.0 % like the line, before and after 1/z; the zoom reads 12.5 % and 1.5 %.
- It also covers formulas bounded at ∞, where the line would pop.
- Its cost: whole-formula zoom glides are inverted today by closed-form ops for t ≥ t0 (inverse.js, zoomClosed). A
  damp step would fall to newtOps on a non-analytic h. It would need either the carried mesh (a forward-only route for
  the kind) or a real 2 x 2 Newton. That is the main build risk, and it must be measured on a whole-formula scene.

**What the implementing PR would need.**
- Files:
  - `src/natpaths.js`: a 'damp' nat for analytic formulas with cut operands, in place of genericZoomNat's zoom, plus
    its homTex caption (en, and ru/it through `tools/ru_extra.json` and `tools/it_table.json`).
  - The GPU twin as a natPlan case in `src/glslrev.js` or a new small file. `src/glsl.js` is over 1,500 lines, so only a
    one-line case goes there.
  - `src/inverse.js`: route the kind to the forward draw, or add a real-Jacobian Newton (over 1,500 lines, so a new file).
- Rows:
  - Example 15: the pop across 1/3 − 1e-4 → 1/3. Bar: not above the zoom's (FILL_MAX: desk 0.0023, phone 0.0051/0.0055).
  - Example 15: outline stray over the issue's 41-u sweep plus 3 u. Bar: 2 css px.
  - Example 15: jumps per u = 1 and cut crossings = 0.
  - Held frames for eyes at the issue's u list, desk and phone, dpr 1 and 2.
  - A CPU unit row: sup chordal distance to f → 0 as s → 1. Bar: under 1e-3 at s = 1 − 3e-4.
  - A CPU unit row: M1 = 0.0 % on the two whole formulas, with and without 1/z.
  - The CPU and GPU twins agree on H (glide-bits hashes); only cut parts change.
  - One f evaluation a point.
  - Paired ABA frame time (perf).
  - With the bars role: the existing FILL_MAX ratchet comes down to the new value.

## Unresolved
- The slabs at u 0.05–0.2 are genuine under every cut-fixing path. Accepting them, with a renderer fix for their stairs,
  is a product ruling.
- The flat polygons at u 0.6 and 0.9 (sub-steps 2–3, the same under every path) are not part of this spike. Eyes may
  want an issue for them.
- Not measured on the page: outline stray, phone, dpr 2, frame time, and a whole-formula scene in the browser.
- The issue's side question (straight-line steps showing a far sheet after a step that sends part of the view to
  infinity) was not examined.
