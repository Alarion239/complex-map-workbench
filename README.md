# #3774 V1 crops (dpr 1, 320 × 200 device px)

## At a88bbf6ed, gate and base (`v1-a88bbf6ed/`)

The gate is at a88bbf6ed, which holds refinement only within the grace; base is 692aa907e. Drawn by: ANGLE (Mesa, Vulkan 1.4.318 (llvmpipe)).

Every frame drawn after rest that differs from the final picture gets three files:
- `<build>_<scene>_t<ms>.png`: the frame, at the window with the most pixels apart for that frame;
- `…_final.png`: the final picture at the same window;
- `…_diff.png`: pixels more than 32/255 apart, in red, over the final picture greyed.

The time is ms after rest, and "px" counts pixels more than 32/255 apart from the final picture (pane 848 × 620; Γ 848 × 720).

| scene | gate a88bbf6ed | base 692aa907e |
|---|---|---|
| #3704 natural (`sin2n`) | t0 and t3039: 7,328 px (1.39 %); final at 3825 | t0: 53,614 px (the unrefined tiling, 10.2 %); t1452 and t4680: 7,324 px; final at 6375 |
| #3704 forced (`sin2`) | t1092: tiling, 53,596 px; t2862 and t5969: 7,324 px; final at 6317 | t1143: tiling, 53,596 px; t3100 and t6578: 7,324 px; final at 7632 |
| Γ (`gamma`) | t0 and t79: 11,742 px; final at 562 (other runs 560, 642) | t0 and t90: 11,742 px; final at 529 (other runs 666, 635) |

**What the frames are** (from the gate's asker ring):
- **The 7,324–7,328 px on #3704** in both builds is a SphereMesh published at rest (smFinish ← smPump), drawn at once. The gate never holds it. It is the last change before the final picture in both builds.
- **The fix-up's own redraw** (natural: install at 3976, drawn by 5421) changes no pixel by more than 32.
- **The tiling (about 53,600 px)** is the picture without fix-ups. In the forced case it shows 1092 → 2862 with the gate, against 1143 → 3100 at base. In this natural run base's landing frame still showed it, until its fix-up redraw at 1452. In the gate's natural runs the fix-ups were already done at landing.
- **Γ:** the gate holds nothing (held 0 in all 3 runs; its install asks at once). Its final times, 562 / 560 / 642 against 529 / 666 / 635 at base, are the same within noise.

## Earlier

- **`v1-08bed82d4/`:** the gate at 08bed82d4. These crops were cut from two frames only, the last before 1500 ms and the last before the final picture. In #3704's natural and forced scenes those are the same landing frame and the same SphereMesh frame, so the two scenes' files are identical. Replaced by `v1-a88bbf6ed/`.
- **`v1/`:** the gate at 9a89d87d5, which gathered a job's installs until its end. Its forced tiling lasted to 5639.
