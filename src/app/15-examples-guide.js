  // ---------------- examples ----------------
  // (the ζ example's strip, 0 ≤ Re z ≤ 1, ends at |Im z| = ZETA_STRIP_IM, which its blurb names. It stays within
  // CX_ZETA_TMAX (120, src/glslspecial.js), past which the GPU's ζ is blank, so the whole rectangle and its
  // outline's image are drawn exactly; at 60 the image's loops near 0 read as separate rings, at 80 and 120 they pack
  // into a ball)
  const ZETA_STRIP_IM = 60;
  const EX = [
    { name: $t('Empty canvas'), tex: '', blurb: $t('No shapes and no functions: start from scratch.'), view: { cx: 0, cy: 0, s: 90 }, shapes: [], steps: [] },
    {
      name: $t('Strip to disc'), try: $t('Try: drag a corner of the strip, then press › twice to follow it to w₂.'), tryDone: [[{ on: 'shape-moved', test: (e) => e.plane === 'z' }, { on: 'shape-added', test: (e) => e.plane === 'z' }], [{ on: 'plane-changed', test: (e) => !!e.last }]], tour: 'planes', tex: 'w=\\frac{e^{z}-1}{e^{z}+1}', blurb: $t('exp opens the strip |Im z| < π/2 onto a half-plane; a Möbius map folds it into the disc.'), view: { cx: 0, cy: 0, s: 52 },
      shapes: [
        { kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' },
        { kind: 'line', a: [0, 0.8], b: [1, 0.8] },
        { kind: 'point', p: [0, 0], label: 'z₀' },
      ],
      steps: [{ type: 'exp', params: {} }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' } }],
    },
    {
      name: $t('Joukowski airfoil'), try: $t('Try: drag the circle through 1, then press ›.'), tryDone: [[{ on: 'shape-moved', test: (e) => e.plane === 'z' }], [{ on: 'plane-changed' }]], tour: 'planes', tex: 'w=\\tfrac12\\left(z+\\tfrac1z\\right)', blurb: $t('A circle through 1 becomes a wing with a sharp trailing edge.'), view: { cx: 0, cy: 0, s: 70 },
      shapes: [
        { kind: 'disc', c: [-0.12, 0.1], r: 1.1244998888, complement: true },
        { kind: 'circle', c: [-0.12, 0.1], r: 1.1244998888 },
        { kind: 'point', p: [1, 0], label: 'trailing edge' },
      ],
      steps: [{ type: 'joukowski', params: {} }],
    },
    {
      name: $t('Logarithm of an annulus'), tryDone: [[{ on: 'cut-moved' }]], try: $t('Try: drag the red cut and watch the seam move.'), tour: 'branches', tex: 'w=\\log z', blurb: $t('The annulus becomes a rectangle. Drag the red cut to move the seam.'), view: { cx: 0, cy: 0, s: 70 },
      shapes: [{ kind: 'annulus', c: [0, 0], r1: 0.5, r2: 2 }, { kind: 'circle', c: [0, 0], r: 1 }, { kind: 'segment', a: [0.5, 0.5], b: [1.5, 1.5] }],
      steps: [{ type: 'log', params: { cut: 180, k: 0 } }], focus: 1,
    },
    {
      name: $t('Disc automorphism'), tryDone: [[{ on: 'number-changed', test: (e) => (e.names || []).includes('a') }]], try: $t('Try: drag the point a, or press Play beside a under Numbers: it circles the origin.'), tour: 'planes', tex: 'w=\\frac{z-a}{1-\\bar{a}z}', blurb: $t('The map (z − a)/(1 − āz) takes |z| < 1 onto itself and moves a to 0; the point a is the number.'), view: { cx: 0, cy: 0, s: 150 },
      params: [{ name: 'a', value: 0.5, im: 0.3, min: -1, max: 1, step: 0.01 }],
      shapes: [{ kind: 'disc', c: [0, 0], r: 0.85 }, { kind: 'point', p: [0.5, 0.3], bind: { p: 'a' } }],
      steps: [{ type: 'custom', params: { expr: '\\frac{z-a}{1-\\overline{a}\\,z}', cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('From a half-strip to the disc'), try: $t('Try: on z, find the points where every colour meets: the zeros of sin z. Then press › twice.'), tryDone: [[{ on: 'probe', test: (e) => e.stage === 0 && e.mod < 0.05 }], [{ on: 'plane-changed', test: (e) => e.i === 2 }]], tour: 'planes', tex: 'w=\\frac{\\sin z-i}{\\sin z+i}', blurb: $t('sin maps the half-strip |Re z| < π/2, Im z > 0 onto the upper half-plane; Cayley takes that onto the disc.'), view: { cx: 0, cy: 1.25, s: 105 },
      shapes: [{ kind: 'formula', expr: '|\\Re z|<\\frac{\\pi}{2}, \\Im z>0' }, { kind: 'cgrid', a: [-1.5, 0], b: [1.5, 2.4], n: 6 }],
      steps: [{ type: 'sin', params: {} }, { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' } }],
    },
    {
      name: $t('Square root and its sheets'), tryDone: [[{ on: 'sheet-changed' }]], try: $t('Try: open the chip f₁ and flip its sheet with ‹ ›.'), tour: 'branches', tex: 'w=\\sqrt{z}', blurb: $t('The slit plane maps onto a half-plane. On the step card, ‹ › flips the sheet and Show all sheets draws both.'), view: { cx: 0, cy: 0, s: 70 },
      shapes: [{ kind: 'disc', c: [0, 0], r: 2 }, { kind: 'circle', c: [0.5, 0.3], r: 0.9 }],
      steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 } }], focus: 1,
    },
    {
      name: $t('Sheets of the logarithm'), try: $t('Try: open the chip f₁, then Show all sheets.'), tryDone: [[{ on: 'sheets-shown' }, { on: 'surface-changed', test: (e) => e.s === 'land' }]], tour: 'planes', tex: 'w=\\log z', blurb: $t('Landscape with All sheets: Im log z climbs a helicoid around 0 instead of jumping at the cut.'), view: { cx: 0, cy: 0, s: 60 },
      shapes: [{ kind: 'annulus', c: [0, 0], r1: 0.5, r2: 2 }],
      steps: [{ type: 'log', params: { cut: 180, k: 0 } }], rightMode: '3d', sheets: true, height: 'im',
    },
    {
      name: $t('Airfoil, square root, Cayley'), try: $t('Try: press › three times: the wing, its square root with a cut, then the disc.'), tryDone: [[{ on: 'plane-changed', test: (e) => e.i === 3 }]], tour: 'branches', tex: 'w=\\frac{\\sqrt{J(z)}-1}{\\sqrt{J(z)}+1},\\ J(z)=\\tfrac12\\left(z+\\tfrac1z\\right)', blurb: $t('The Joukowski wing, its square root (two sheets on a cut) and a Cayley map to the disc, in one chain.'), view: { cx: 0, cy: 0, s: 70 },
      shapes: [
        { kind: 'disc', c: [-0.12, 0.1], r: 1.1244998888, complement: true },
        { kind: 'circle', c: [-0.12, 0.1], r: 1.1244998888 },
        { kind: 'point', p: [1, 0], label: 'trailing edge' },
      ],
      steps: [{ type: 'joukowski', params: {} }, { type: 'root', params: { n: 2, cut: 180, k: 0 } }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' } }],
    },
    {
      name: $t('Cayley, then cube'), try: $t('Try: press › twice: the half-plane becomes the disc, then wraps.'), tryDone: [[{ on: 'plane-changed', test: (e) => e.i === 2 }]], tour: 'planes', tex: 'w=\\left(\\frac{z-i}{z+i}\\right)^{3}', blurb: $t('Half-plane to disc, then the disc wraps around itself three times.'), view: { cx: 0, cy: 1, s: 60 },
      shapes: [{ kind: 'halfplane', a: [0, 0], b: [1, 0] }, { kind: 'cgrid', a: [-2, 0], b: [2, 2.5], n: 8 }],
      steps: [{ type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' } }, { type: 'pown', params: { n: 3 } }],
    },
    {
      name: $t('A formula in LaTeX'), tryDone: [[{ on: 'formula-edited' }]], try: $t('Try: open the chip f₁, edit its formula and watch the plot follow.'), tour: 'edit', tex: 'w=\\frac{z^2-1}{z^2+1}', blurb: $t('A custom step shown as a colour plot: zeros at ±1, poles at ±i.'), view: { cx: 0, cy: 0, s: 80 },
      shapes: [{ kind: 'rect', a: [-1.5, -1.5], b: [1.5, 1.5] }],
      steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('Roots as preimages'), try: $t('Try: on w₁, drag the point at 0, then press ‹.'), tryDone: [[{ on: 'shape-moved', test: (e) => e.plane === 'w' }], [{ on: 'plane-changed', test: (e) => e.i === 0 }]], tour: 'analysis', tex: 'z^{3}-1=0', blurb: $t('The target 0 in the w-plane pulls back to the three cube roots of unity; the target circle to curves around them.'), view: { cx: 0, cy: 0, s: 90 },
      // (the point and the circle on w₁ are shapes of that plane, drawn and dragged there; their preimages show on z)
      shapes: [{ kind: 'circle', c: [0, 0], r: 1 }, { kind: 'point', p: [0, 0], stage: 1 }, { kind: 'circle', c: [0, 0], r: 0.6, stage: 1 }],
      steps: [{ type: 'custom', params: { expr: 'z^3-1', cut: 180 } }],
    },
    {
      name: $t('A residue by integration'), tryDone: [[{ on: 'integral-opened' }]], try: touchUI() ? $t('Try: hold a finger on the circle, then choose ∮.') : $t('Try: open a curve\'s menu on the circle and choose ∮.'), tour: 'analysis', tex: '\\oint_{|z-i|=1}\\frac{dz}{z^2+1}=\\pi', blurb: touchUI() ? $t('Hold a finger on the circle, then choose ∮: around the pole at i the running integral misses its start by 2πi · Res = π.') : $t('Right-click the circle: around the pole at i the running integral misses its start by 2πi · Res = π.'), view: { cx: 0, cy: 0.5, s: 80 },
      // (the circle and the pole at i inside it: a landscape phone's plane is under 200 px tall)
      fit: { x0: -1.25, x1: 1.25, y0: -0.25, y1: 2.25 },
      shapes: [{ kind: 'circle', c: [0, 1], r: 1 }],
      steps: [{ type: 'custom', params: { expr: '\\frac{1}{z^2+1}', cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('Cauchy: one circle, three functions'), tryDone: [[{ on: 'shape-moved', test: (e) => e.plane === 'z' }]], try: $t('Try: drag the circle off the pole at 0, then, in each chip\'s ⋯, bypass f₁ and turn f₂ back on.'), tour: 'analysis', tex: 'F(z)=\\frac{1}{z},\\ z+\\frac{1}{z},\\ e^{1/z}', blurb: $t('Three functions with a singularity at 0, in one chain; the first is on. For 1/z the Cauchy integral inside the circle is F minus its principal part, 0, and outside it is 1/z. For z + 1/z, inside it is z. For e^{1/z}, an essential singularity, the picture draws the integral itself, point by point.'), view: { cx: 0, cy: 0, s: 90 },
      shapes: [{ kind: 'circle', c: [0.3, 0.2], r: 1 }],
      steps: [{ type: 'custom', params: { expr: '\\frac{1}{z}', cut: 180 }, on: true }, { type: 'custom', params: { expr: 'z+\\frac{1}{z}', cut: 180 }, on: false }, { type: 'custom', params: { expr: 'e^{\\frac{1}{z}}', cut: 180 }, on: false }], rightMode: 'color', dc: 'cauchy', selected: 0,
    },
    {
      name: $t('The derivative in the chain'), try: $t('Try: on the d/dz chip, ⋯ → Move left (Alt+←), and watch the picture change.'), tryDone: [[{ on: 'step-moved' }]], tour: 'branches', tex: 'w=\\frac{d}{dz}\\left(z^{3}-3z\\right)', blurb: $t('A d/dz step differentiates the chain so far: the critical points ±1 of z³ − 3z are the zeros of its derivative.'), view: { cx: 0, cy: 0, s: 80 },
      shapes: [{ kind: 'disc', c: [0, 0], r: 1.6 }, { kind: 'pgrid', c: [0, 0], r: 1.6, nc: 4, nr: 16 }],
      targets: [{ kind: 'point', p: [0, 0] }],
      steps: [{ type: 'custom', params: { expr: 'z^3-3z', cut: 180 } }, { type: 'deriv', params: {} }], rightMode: 'color',
    },
    // a melody played by a function (notes/sea-song/FUNCTION.md): F = H(u(z)), src/seasong.js made by
    // tools/mk_function.js. H is a theme wheel: 25 Apollonius pairs of branch points, one just inside |u| = 1 and one
    // just outside, one pair a melodic step; on |u| = 1, |H| is constant and arg H a staircase on Grieg's theme (the
    // downbeat is u^s's branch cut, 82 ms ahead), so the sound's fixed map plays it: each colour line crossed is a
    // note, the cut is the crack. u = ((z - a)/(1 - az))^2, a disc automorphism squared: twice round a lap, faster
    // near z = a. No score and no special rule: the curve is two laps of the unit circle (song: the example's curve,
    // sndIsSong), played by Listen along at 250 px/s (19.1 s at view.s 380: four statements, 5.35 then 4.20 s a lap).
    // sectors: the Phase key's n (12, a line a semitone); fit: the box kept in view
    {
      name: $t('In the Hall of the Mountain King'), tex: SEASONG.tex, blurb: $t('Edvard Grieg, Peer Gynt (1875), played by a function. Along the unit circle arg F climbs in steps, one for each note of the theme, and the sound plays each colour line it crosses. Choose Listen along in the circle\'s menu (right-click, or hold on touch): each lap is the theme twice, faster the second time, and the branch cut just before every downbeat is the drum.'),
      view: SEASONG.view, fit: SEASONG.fit, shapes: [{ kind: 'curve', pts: SEASONG.pts, song: true, nameKey: 'circle' }], steps: SEASONG.steps, sectors: SEASONG.sectors, song: true, rightMode: 'color', dc: 'phase', thumbX: true,
    },
    // the phase portraits of ζ (its first zeros on the critical line, in the rectangle |Im z| ≤ ZETA_STRIP_IM, its ends
    // drawn) and of Γ (its row of poles)
    {
      name: $t('Zeros of the zeta function'),
      try: $t('Try: choose Landscape and look for the zeros on the line Re z = 1/2.'),
      tryDone: [[{ on: 'surface-changed', test: (e) => e.s === 'land' }]], tour: 'planes', tex: 'w=\\zeta(z)',
      // (one literal: tools/make_ru_table.py finds a $t key by its literal)
      blurb: $t('The phase portrait of ζ over the critical strip, here the rectangle 0 ≤ Re z ≤ 1, |Im z| ≤ 60. Its first zeros, ½ + 14.13i, ½ + 21.02i and ½ + 25.01i, lie on the line Re z = ½, where every colour meets.'),
      view: { cx: 0.5, cy: 19.5, s: 40 },
      shapes: [
        { kind: 'rect', a: [0, -ZETA_STRIP_IM], b: [1, ZETA_STRIP_IM] },
        { kind: 'line', a: [0.5, 0], b: [0.5, 1] },
        { kind: 'point', p: [0.5, 14.134725] }, { kind: 'point', p: [0.5, 21.022040] }, { kind: 'point', p: [0.5, 25.010858] },
      ],
      steps: [{ type: 'zeta', params: {} }], rightMode: 'color',
    },
    {
      name: $t('A circle around a zeta zero'), try: $t('Try: press ›, then drag the circle off the zero: the image no longer goes round 0.'), tryDone: [[{ on: 'plane-changed', test: (e) => e.i === 1 }], [{ on: 'shape-moved', test: (e) => e.plane === 'z' }]], tour: 'analysis', tex: 'w=\\zeta(z)', blurb: $t('A circle around the first zero of ζ, ½ + 14.13i. Its image goes once round 0: the number of times the image circles 0 is the number of zeros inside the circle (the argument principle).'), view: { cx: 0.5, cy: 14.134725, s: 90 },
      shapes: [{ kind: 'circle', c: [0.5, 14.134725], r: 0.8 }, { kind: 'point', p: [0.5, 14.134725] }],
      steps: [{ type: 'zeta', params: {} }], rightMode: 'color',
    },
    {
      name: $t('Poles of the Gamma function'), try: $t('Try: hover near a pole: |Γ| grows without bound.'), tryDone: [[{ on: 'probe', test: (e) => e.mod > 20 }]], tour: 'planes', tex: 'w=\\Gamma(z)', blurb: $t('The phase portrait of Γ: its poles at 0, −1, −2, … sit in a row on the negative real axis, and Γ(n + 1) = n! grows fast to the right.'), view: { cx: -1.5, cy: 0, s: 60 },
      shapes: [{ kind: 'rect', a: [-4.5, -1.5], b: [2.5, 1.5] }],
      steps: [{ type: 'gamma', params: {} }], rightMode: 'color',
    },
    // series: the partial sums of e^z (N on a slider), a natural boundary, Li₂ from the Series step
    {
      name: $t('Partial sums of the exponential'), tryDone: [[{ on: 'number-changed' }]], try: $t('Try: drag N under Numbers: the zeros of the partial sum move out as N grows.'), tex: 'w=\\sum_{n=0}^{N}\\frac{z^n}{n!}', blurb: $t('The phase portrait of the partial sum 1 + z + z²/2! + … + zᴺ/N! of the series of eᶻ. Its N zeros lie near a curve that grows with N (Szegő’s curve), and inside it the colours are those of eᶻ.'), view: { cx: 0, cy: 0, s: 60 },
      params: [{ name: 'N', value: 8, min: 1, max: 30, step: 1 }],
      shapes: [{ kind: 'rect', a: [-4, -4], b: [4, 4] }],
      steps: [{ type: 'custom', params: { expr: '\\sum_{n=0}^{N} \\frac{z^n}{n!}', cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('A natural boundary'), tryDone: [[{ on: 'view-moved', test: (e) => e.how === 'zoom' }]], try: $t('Try: zoom in on the unit circle: the colours turn faster and faster towards it, all along it.'), tex: 'w=\\sum_{n=0}^{\\infty} z^{2^n}', blurb: $t('Every arc of the circle |z| = 1 is a natural boundary of Σ z^(2ⁿ). The series converges in the unit disc and has no analytic continuation anywhere across the circle. Outside the disc the series has no value and the plane is blank.'), view: { cx: 0, cy: 0, s: 250 },
      shapes: [{ kind: 'circle', c: [0, 0], r: 1 }],
      steps: [{ type: 'custom', params: { expr: '\\sum_{n=0}^{\\infty} z^{2^n}', cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('The dilogarithm from its series'), tryDone: [[{ on: 'shape-moved', test: (e) => e.plane === 'z' }]], try: $t('Try: drag the disc past the dashed circle: outside it the series has no value.'), tex: 'w=\\sum_{n=1}^{\\infty}\\frac{z^n}{n^2}', blurb: $t('Li₂(z) = Σ zⁿ/n², a Series step with aₙ = 1/n². The dashed circle is its circle of convergence, |z| = 1, estimated from the coefficients; the image of the disc is drawn only where the series converges.'), view: { cx: 0, cy: 0, s: 140 },
      shapes: [{ kind: 'disc', c: [0, 0], r: 0.9 }],
      steps: [{ type: 'series', params: { kind: 'power', an: '\\frac{1}{n^2}', c: '0' } }],
    },
    // iteration: the Mandelbrot set (a region of X by its escape test as a Recurrence step), Douady's rabbit, and
    // Newton's method for z³ − 1 (a custom step with a Repeat)
    {
      name: $t('The Mandelbrot set'), tryDone: [[{ on: 'view-moved', test: (e) => e.how === 'zoom' }]], try: $t('Try: zoom in on the boundary of the region: past about 10⁻⁵ the GPU’s float32 blurs it.'), tex: 'w=u_{12},\\ u_0=0,\\ u_{k+1}=u_k^2+z', blurb: $t('The region is the Mandelbrot set M, the c whose orbit 0, c, c² + c, … stays bounded. It is drawn by its escape test |iter(u² + z, u, 0, 64)| ≤ 2. The map is the twelfth term of that orbit, a Recurrence step: it takes M into the disc |w| ≤ 2, and outside M its colours turn ever faster towards the boundary.'), view: { cx: -0.6, cy: 0, s: 150 },
      shapes: [{ kind: 'formula', expr: '|\\operatorname{iter}(u^2+z, u, 0, 64)|\\le 2' }],
      steps: [{ type: 'recurrence', params: { u0: '0', g: 'u^2+z', N: 12, cut: 180 } }], rightMode: 'color',
    },
    {
      name: $t('Douady’s rabbit'), tryDone: [[{ on: 'repeat-changed', test: (e) => e.n === 3 }]], try: $t('Try: on the chip f₁, ⋯ → Repeat…, N = 3 in its Repeat row: each ear goes round the three and comes back to itself.'), tex: 'w=z^2+c,\\ c\\approx-0.123+0.745i', blurb: $t('The filled Julia set of z² + c for c ≈ −0.123 + 0.745i. The critical orbit has period 3: three ears meet at every pinch point, and the map turns them round, one to the next. The map keeps the set.'), view: { cx: 0, cy: 0, s: 150 },
      shapes: [{ kind: 'formula', expr: '|\\operatorname{iter}(u^2-0.1226+0.7449i, u, z, 96)|\\le 2' }],
      steps: [{ type: 'pown', params: { n: 2 } }, { type: 'add', params: { c: '-0.1226+0.7449i' } }],
    },
    {
      name: $t('Newton’s method for z³ − 1'), tryDone: [[{ on: 'repeat-changed', test: (e) => e.n >= 5 }]], try: $t('Try: open the chip f₁ and raise N in its Repeat row to 5: the preimages of 1 crowd onto the boundary of the basins.'), tex: 'w=N_f^{\\circ 3}(z),\\ N_f(z)=z-\\frac{z^3-1}{3z^2}', blurb: $t('Newton’s map for z³ − 1, repeated three times (Repeat × N): Newton’s method from each starting point z, three steps. The root 1 is the target, and its preimages on z, the points that land on it exactly, are marked. Raise N and the plane forms three basins, one for each cube root of 1, whose common boundary is a fractal (a Julia set); the preimages crowd onto it.'), view: { cx: 0, cy: 0, s: 140 },
      shapes: [{ kind: 'rect', a: [-2, -2], b: [2, 2] }],
      targets: [{ kind: 'point', p: [1, 0] }],
      steps: [{ type: 'custom', params: { expr: 'z-\\frac{z^3-1}{3z^2}', cut: 180 }, repeat: { n: 3, len: 1 } }], rightMode: 'color',
    },
    // the Böttcher coordinate of a Julia set whose c is a slider, with the external rays and equipotentials of that Julia set
    {
      name: $t('Böttcher coordinates of a Julia set'), tryDone: [[{ on: 'number-changed', test: (e) => (e.names || []).includes('c') }]], try: $t('Try: press Play beside c under Numbers: the rays follow c; once c leaves M, φ_c is defined only outside the critical level.'), tex: 'w=\\varphi_c(z)', blurb: $t('φ_c maps the basin of ∞ of z ↦ z² + c onto the outside of a disc, z ↦ z² + c to w ↦ w². For c = −1 (the basilica) the rays of angle 1/3 and 2/3 land at the fixed point (1 − √5)/2, and the ray 0 at (1 + √5)/2.'), view: { cx: 0, cy: 0, s: 120 },
      params: [{ name: 'c', value: -1, min: -2, max: 0.5, step: 0.01 }],
      shapes: [...['0', '1/3', '2/3', '1/2'].map((t, i) => ({ kind: 'dhray', theta: t, c: [-1, 0], bind: { c: 'c' }, ci: i })),
        ...[1.05, 1.3].map((r, i) => ({ kind: 'dheq', r, c: [-1, 0], bind: { c: 'c' }, ci: 6 + i }))],
      steps: [{ type: 'bottcher', params: { c: 'c', N: 64 } }], rightMode: 'color',
    },
  ];
  // an example's box that must be in view (ex.fit: a phone's narrow plane, or X → Y's half): its view's scale at most,
  // centred on the box, for the X pane's size now; exFitKey: the view it gave (a view seen first after it fits again).
  // The plane's style bar floats over its bottom on a desktop (a 32 px row 8 px in, more rows on a narrow plane) and
  // does not scale with the view: it is kept clear in pixels, the box fitted and centred above it (notes/sea-song/r2
  // review picture-2); a phone has no bar on the plane
  let exFitKey = '';
  let currentExample = -1;
  // examples menu: 48x32 thumbnails rendered once with the real renderer, by swapping in a scratch state
  // Each is drawn with its own example's chain, in GLR side mode: the user's chain, its history and their programs
  // stay as they are, and a thumbnail whose chain programs are still compiling is not kept (exWait) but drawn again
  // when they land (GLR.onReady side), into the open gallery. exThumbs: example index -> data URL, for the current
  // look (pattern, opacity, theme); a change of look starts over.
  const exThumbs = new Map();
  const exWait = new Map();   // example index -> its chain structure key, compiling
  // theme preference is per viewer: auto follows the system
  function themePref() { try { return localStorage.getItem(lsk('cmw-theme')) || 'auto'; } catch (e) { return 'auto'; } }
  function setTheme(t) {
    try { localStorage.setItem(lsk('cmw-theme'), t); } catch (e) { /* storage unavailable */ }
    // one frame (spec 8.7): flush the new colors with transitions off, so none of the hover transitions start.
    // The class goes on <body>: the theme MutationObserver watches the class of <html>.
    const body = document.body;
    body.classList.add('no-trans');
    if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
    void getComputedStyle(body).color;
    body.classList.remove('no-trans');
    const b = $('themeBtn');
    const name = { auto: $t('Auto'), light: $t('Light'), dark: $t('Dark') }[t];
    if (b) {
      b.setAttribute('data-tip', $t('Theme: {name}', { name })); b.setAttribute('aria-label', $t('Theme: {name}', { name })); b.removeAttribute('title');
      const tl = b.querySelector('.tlabel'); if (tl) tl.textContent = name; // the markup already reads "Theme: "
      const ic = b.querySelector('.ic-slot'); if (ic) ic.innerHTML = ICONS[{ auto: 'theme', light: 'themeLight', dark: 'themeDark' }[t]] || '';   // (the icon shows the state: half disc Auto, sun Light, moon Dark)
    }
  }
  // Phase colors (issue 8): one palette for every view, a per-viewer setting like the theme (src/palette.ts): the
  // wheel or one of Arb's color functions. The header's button opens a menu with a preview of each
  const PAL_NAMES = () => ({
    wheel: [$t('Wheel'), $t('The workbench\'s hue wheel: every phase equally bright')],
    arb: ['Arb', $t('Arb\'s colours: hue from the phase, zeros black, poles white')],
    arbPhase: [$t('Gold and blue'), $t('Arb\'s phase colours: white at arg 0, gold, black at ±π, blue')],
    arbDodge: [$t('Arb blend'), $t('Arb\'s colours and its phase colours blended')],
    chrome: [$t('Chrome'), $t('The Arb blend with a shiny colour balance')],
    warm: [$t('Warm'), $t('The Arb blend with a warm colour balance')],
    cold: [$t('Cold'), $t('The Arb blend with a cold colour balance')],
    tomato: [$t('Tomato'), $t('The Arb blend with a red colour balance')],
  });
  function palPref() { try { const v = localStorage.getItem(lsk('cmw-palette')); return Palette.LIST.some((p) => p[0] === v) ? v : 'wheel'; } catch (e) { return 'wheel'; } }
  // a disc whose |w| runs from 10^-3 at the centre to 10^3 at the rim, arg w the angle: the palette as Plain paints it
  const palPreviews = new Map();
  function palPreview(id) {
    if (palPreviews.has(id)) return palPreviews.get(id);
    const n = 40, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const x = cv.getContext('2d'), img = x.createImageData(n, n), mode = Palette.modeOf(id);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n * 2 - 1, v = 1 - (j + 0.5) / n * 2, rho = Math.hypot(u, v), o = 4 * (j * n + i);
      if (rho > 1) continue;
      const a = Math.atan2(v, u), c = mode < 0 ? GLR.phaseRGB(a, 0.75) : Palette.arb(mode, a, Math.pow(10, 6 * rho - 3));
      img.data[o] = Math.round(255 * c[0]); img.data[o + 1] = Math.round(255 * c[1]); img.data[o + 2] = Math.round(255 * c[2]); img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    const url = cv.toDataURL('image/png');
    palPreviews.set(id, url);
    return url;
  }
  // done: after a choice (the phone's More sheet relabels its row)
  function palItems(done) {
    const cur = GLR.palette(), names = PAL_NAMES();
    const list = Palette.LIST.map(([id]) => ({ label: names[id][0], tip: names[id][1], radio: true, checked: cur === id, iconHtml: `<img class="pcol-prev" alt="" src="${palPreview(id)}">`, run: () => { setPalette(id); if (done) done(); } }));
    /** @type {any} */ (list).menuLabel = $t('Phase colours'); /** @type {any} */ (list).focusChecked = true;
    return list;
  }
  function setPalette(id) {
    try { localStorage.setItem(lsk('cmw-palette'), id); } catch (e) { /* storage unavailable */ }
    const changed = GLR.setPalette(id);
    syncPalBtn();
    if (!changed || !paneL) return;
    drawLegend();
    requestRender('L', 'R');
  }
  function syncPalBtn() {
    const b = $('palBtn');
    if (!b) return;
    const name = PAL_NAMES()[GLR.palette()][0];
    b.setAttribute('data-tip', $t('Phase colours: {name}', { name })); b.setAttribute('aria-label', $t('Phase colours: {name}', { name })); b.removeAttribute('title');
    const pl = b.querySelector('.plabel'); if (pl) pl.textContent = name;
    const ic = /** @type {HTMLElement | null} */ (b.querySelector('.pcol-ic')); if (ic) ic.style.setProperty('--wheel', keyConic());
  }
  // ---------------- the Phase style button ----------------
  // The phase style (Tiles, Plain, Modulus, Contours, Pulled-back grid, Cauchy) is one click away in the header,
  // beside the palette's disc, whenever the plane is coloured; in the Landscape the button is there too, dimmed, and its menu
  // leads to the Plane surface, where the styles are. Schematic glyphs, not a render of the user's function: they cost nothing
  // and read in both themes.
  const STYLE_SVG = {
    enhanced: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="1.5" width="6" height="6" rx="1" fill="#F58C7E"/><rect x="8.5" y="1.5" width="6" height="6" rx="1" fill="#53B8F7"/><rect x="1.5" y="8.5" width="6" height="6" rx="1" fill="#6EC580"/><rect x="8.5" y="8.5" width="6" height="6" rx="1" fill="#CFA93E"/></svg>',
    phase: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 8V1.5A6.5 6.5 0 0 1 14.5 8z" fill="#F58C7E"/><path d="M8 8h6.5A6.5 6.5 0 0 1 8 14.5z" fill="#CFA93E"/><path d="M8 8v6.5A6.5 6.5 0 0 1 1.5 8z" fill="#6EC580"/><path d="M8 8H1.5A6.5 6.5 0 0 1 8 1.5z" fill="#53B8F7"/></svg>',
    classic: '<svg viewBox="0 0 16 16" aria-hidden="true"><defs><radialGradient id="stySg"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient></defs><circle cx="8" cy="8" r="6.5" fill="url(#stySg)" stroke="currentColor" stroke-width="1" stroke-opacity=".5"/></svg>',
    modulus: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="8" cy="8" r="6.3"/><circle cx="8" cy="8" r="3.8"/><circle cx="8" cy="8" r="1.4"/></svg>',
    grid: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M2 4.5c4 1.5 8-1.5 12 0M2 8c4 1.5 8-1.5 12 0M2 11.5c4 1.5 8-1.5 12 0M4.5 2c-1.5 4 1.5 8 0 12M8 2c-1.5 4 1.5 8 0 12M11.5 2c-1.5 4 1.5 8 0 12"/></svg>',
    cauchy: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="#53B8F7" fill-opacity=".35" stroke="currentColor" stroke-width="1.3"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/></svg>',
  };
  const styleName = () => (DC_STYLES.find((p) => p[0] === S.dc) || DC_STYLES[0])[1];
  // the style picked, from the plane head's row or the phone's chip (the other follows)
  function pickPhaseStyle(v) {
    setOpt('dc', v); setOpt('landPlain', false); updateFocusUI(); paintChanged(); save();
    const sg = $('dcSeg'); if (sg) setSeg(sg, S.dc);
  }
  // {show: the plane is coloured or is the Landscape, land: the Landscape (the styles are not its own), name, id}
  function styleState() { return { show: lColor() || lLand(), land: lLand(), name: styleName(), id: S.dc }; }
  function styleItems(done) {
    if (lLand()) {
      const note = $t('Styles show on the Plane surface');
      return Object.assign([{ label: note, disabled: true }, 'sep', { label: svSurfaceLabel('plane'), tip: note, run: () => { svSetSurface('plane'); if (done) done(); } }], { menuLabel: $t('Phase style') });
    }
    const list = DC_STYLES.map(([id, name, tip]) => ({ label: name, tip, radio: true, checked: S.dc === id, iconHtml: `<span class="sty-prev">${STYLE_SVG[id]}</span>`, run: () => { pickPhaseStyle(id); if (done) done(); } }));
    return Object.assign(list, { menuLabel: $t('Phase style'), focusChecked: true });
  }
  function viewBox(v) {
    const w = paneL ? paneL.w : 500, hh = paneL ? paneL.h : 500;
    return { x0: v.cx - w / 2 / v.s, x1: v.cx + w / 2 / v.s, y0: v.cy - hh / 2 / v.s, y1: v.cy + hh / 2 / v.s };
  }

  // ---------------- left-panel display controls ----------------
  // regions are filled by the phase of z carried by F (the renderer's pattern 'phase'), with the grid lines of
  // z on them. The renderer's other patterns (solid, ...) stay for the app's own draws (the steps view's masks), not offered
  // to the user.
  // the regions' note names the plane whose phase colours them: the colour plane of the steps view. The Landscape under
  // Plaster draws the relief with no phase colours, so there is no colouring to name and the note is hidden
  function regionsNote() {
    const note = /** @type {HTMLElement | null} */ (document.querySelector('#regionsBox > .lbl'));
    if (!note) return;
    note.hidden = S.view.main === 'land' && !lPhase();
    note.textContent = $t('Regions are coloured by the phase of {p}, carried by the map', { p: svName(svT()) });
  }
  function buildDisplay() {
    const ps = Math.round(Math.log2(S.patternScale || 1));
    $('patScale').value = ps;
    $('patScaleVal').textContent = ps === 0 ? '×1' : ps > 0 ? `×${2 ** ps}` : `×1/${2 ** -ps}`;
    $('patScale').setAttribute('aria-valuetext', $('patScaleVal').textContent);
    $('meshRange').min = 0; $('meshRange').max = 1000; $('meshRange').step = 1;
    $('meshRange').value = meshToPos(S.meshN);
    showMeshVal(S.meshN);
    regionsNote();
    $('linesChk').checked = !!S.lines;
    $('chevChk').checked = !!S.chev;
    $('unitChk').checked = S.unit !== false;
    $('alphaRange').value = S.alpha;
    $('alphaVal').textContent = I18N.num(S.alpha.toFixed(2));
    for (const r of document.querySelectorAll('input[type=range]')) paintFader(r);
  }
  // filled part of a fader track (CSS reads --fill)
  function paintFader(r) {
    const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max, v = +r.value;
    const fill = `${((v - lo) / (hi - lo || 1)) * 100}%`;
    r.style.setProperty('--fill', fill);
  }

  // below 1280 px the guarantees panel is an overlay drawer, below 1024 px the tools panel too
  // (the Inspector never is a drawer: it docks at 264 px from 1024, under the chain from 768 to 1023)
  const isDrawer = (side) => (side === 'R' ? false : window.innerWidth < 1024) && window.innerWidth >= 768;
  // from 1024 to 1279 one side panel docks at a time (DESIGN.md 4)
  const oneDock = () => window.innerWidth >= 1024 && window.innerWidth < 1280;
  function setPanels(hideL, hideR) {
    const reqL = !!hideL, reqR = !!hideR;
    // only one drawer at a time when both panels are drawers
    if ((isDrawer('L') && isDrawer('R')) || oneDock()) {
      if (!hideL && S.hideLeft) hideR = true;
      else if (!hideR && S.hideRight) hideL = true;
    }
    // (a panel the one-dock rule closed is closed at run time only; the user's choice stays)
    const forcedL = !!hideL && !reqL, forcedR = !!hideR && !reqR;
    if (sndP.on && (!!hideL !== !!S.hideLeft || !!hideR !== !!S.hideRight)) sndToggleCue(!(hideL && hideR) && (!hideL && S.hideLeft || !hideR && S.hideRight));
    setHidden('L', !!hideL); setHidden('R', !!hideR);
    // only a choice made where the panel docks is the user's preference; drawers are run-time state
    if (!isDrawer('L') && !forcedL) dockPref.L = S.hideLeft;
    if (!isDrawer('R') && !forcedR) dockPref.R = S.hideRight;
    applyLayout();
    save();
  }
  function closeDrawers() {
    const l = isDrawer('L') && !S.hideLeft, r = isDrawer('R') && !S.hideRight;
    if (l || r) { setPanels(S.hideLeft || l, S.hideRight || r); return true; }
    return false;
  }
  function applyLayout() {
    const lay = document.querySelector('.layout');
    placeKeys();
    if (oneDock() && !S.hideLeft && !S.hideRight) setHidden('L', true);   // (run time: the docked choice stays the user's)
    if (!S.hideRight) closeTemp(); else requestRender('P');
    // (the selected shape's editor follows the Inspector: in it while it shows, under its row when hidden)
    if (shapeEdWhere !== inspEditsShapes()) { shapeEdWhere = inspEditsShapes(); if (selected != null) buildShapeList(); }
    lay.classList.toggle('hide-left', !!S.hideLeft);
    lay.classList.toggle('hide-right', !!S.hideRight);
    $('toggleLeft').setAttribute('aria-pressed', String(!S.hideLeft));
    $('toggleRight').setAttribute('aria-pressed', String(!S.hideRight));
    const panes = document.querySelector('.panes');
    const mg = Views.merged(S.view);
    panes.classList.toggle('merged-L', mg === 'L');
    syncModeChips();
    if (mg !== layoutMg) { layoutMg = mg; if (paneL) onPaneResize(); requestRender('L', 'R', 'OL', 'OR'); }
  }
  let layoutMg;   // (undefined until the first layout, which always resizes the panes)
  // the panes' canvases follow their boxes (the ResizeObserver, and a layout change at once: a merge or a split
  // must not leave a frame, a fit or a mesh to be made at the old width)
  function onPaneResize() {
    const a = paneL.resize();
    $('paneL').classList.toggle('narrow', $('paneL').getBoundingClientRect().width < 520);
    syncViewControls();
    fitHead();
    if (a && leftStage() > 0 && leftAuto) { paneL.setView(V.left); fitPane(paneL, leftStage()); }
    if (a) {
      // (the options strip re-flows at the pane's new width)
      layoutFoot();
      sourceViewChanged();
      requestRender('L', 'R');
      sndRelayout();   // (sound: the plane under a still pointer moved)
    }
  }

  // the mesh fader is piecewise logarithmic so each named stop sits on its tick
  // Draft, Normal, Fine, Ultra, Max
  const MESH_STOPS = [160, 240, 480, 960, 1920];
  function posToMesh(p) {
    const seg = Math.max(0, Math.min(3, Math.floor(p / 250))), t = (p - seg * 250) / 250;
    const a = MESH_STOPS[seg], b = MESH_STOPS[seg + 1];
    return Math.round(Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t) / 10) * 10;
  }
  function meshToPos(n) {
    n = Math.max(MESH_STOPS[0], Math.min(MESH_STOPS[4], n));
    for (let i = 0; i < 4; i++) { const a = MESH_STOPS[i], b = MESH_STOPS[i + 1]; if (n <= b) return Math.round(i * 250 + 250 * Math.log(n / a) / Math.log(b / a)); }
    return 1000;
  }
  function showMeshVal(n) {
    $('meshVal').textContent = `${n}`;
    $('meshRange').setAttribute('aria-valuetext', `${n}`);   // (the slider's value is a position on the piecewise scale)
    for (const b of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('#meshPresets button'))) b.classList.toggle('on', +b.dataset.n === n);
    $('meshNote').hidden = n < 480;
    paintFader($('meshRange'));
  }
  function setMesh(n) {
    n = Math.max(MESH_MIN, Math.min(MESH_MAX, Math.round(n)));
    if (n === S.meshN) return;
    setOpt('meshN', n);
    dropAllGPU();
    $('meshRange').value = meshToPos(n);
    showMeshVal(n);
    requestRender('L', 'R');
    save();
  }

  // the views (merged-views.md): the top bar's switch X → Y · Phase · Landscape (keys 1-3 by e.code), the panes'
  // Plane | Sphere switch in X's head (Shift 1, 2: X or the portrait),
  // and the Deformation toggle (M), which modifies the active view. The preimages and the integrals are parts of every
  // view.
  const SURF = [['plane', $t('Plane'), '⇧1'], ['sphere', $t('Sphere'), '⇧2']];
  const VIEW_ICONS = { plane: MODE_ICONS.image, sphere: MODE_ICONS.sphere, land: MODE_ICONS['3d'], phase: MODE_ICONS.color, xy: MODE_ICONS.xy };
  // the globes' static programs, started in the background when a switch to Sphere is coming (the pointer or focus on
  // a Sphere control, the switch itself a frame ahead of its draw), so the first globe frame does not link them one
  // after another (GLR.prestart; 51-55 ms long tasks on the first switch to X Sphere), as a view no pane
  // shows until a globe frame asks for them. Not at start-up: compiles there compete with the first scene's own
  // (example settle times)
  function prestartGlobe() { try { if (GLR.ok && GLR.prestart) GLR.prestart(GLR.GLOBE_PROGS, true); } catch (e) { /* the frame links them */ } }
  // side 'L': X's surface in the active view (X → Y's plane or the phase panel); Y ('R') has none, as no view draws it
  function setView(side, surf) {
    if (side !== 'L' || lLand()) return;
    const v = xView();
    if (!v || v.surf === surf || !Views.SURF_L.includes(surf)) return;
    if (surf === 'sphere') prestartGlobe();
    v.surf = surf;
    viewChanged(side);
  }
  // Each view keeps its own plane view and cameras (merged-views.md): X → Y and Phase both show X's plane and globe,
  // so the plane view (S.srcView, and V.left at a focused stage) and the z-globe's camera are swapped on a switch; the
  // landscape's camera (cam) belongs to one view already. A view seen for the first time starts from
  // the one it was switched from.
  const viewMem = {};
  const camKeys = (c) => ({ yaw: c.yaw, pitch: c.pitch, dist: c.dist, tx: c.tx || 0, ty: c.ty || 0, tz: c.tz || 0, fov: c.fov });
  function setMain(main) {
    if (!Views.MAIN.includes(main) || S.view.main === main) return;
    const from = S.view.main;
    soundCue('view', { k: Views.MAIN.indexOf(main) });
    if (main !== 'land' && (main === 'phase' ? S.view.P.surf : S.view.L.surf) === 'sphere') prestartGlobe();
    cancelTweens();
    viewMem[from] = { src: Object.assign({}, S.srcView), left: Object.assign({}, V.left), leftAuto, camL: camKeys(camL) };
    setViewOpt(null, 'main', main);
    const m = viewMem[main];
    if (m) {
      Object.assign(S.srcView, m.src); Object.assign(V.left, m.left); leftAuto = m.leftAuto;
      Object.assign(camL, m.camL, { vyaw: 0, vpitch: 0 });
    }
    // an example's box (ex.fit), untouched since it opened, fits the X pane of a view seen for the first time
    const refit = !m && exFitKey && exFitKey === JSON.stringify(S.srcView) && EX[currentExample] && EX[currentExample].fit;
    // a shape draft and the probe end with the view they were made in; targets are edited in Y (X → Y only)
    draft = null; probe = null; hoverCut = 0; setReadouts(null);
    setHoverW(null);
    applyLayout();
    if (refit) { exFitTo(EX[currentExample]); paneL.setView(S.srcView); }
    sndRelayout();
    buildShapeList();
    updateFocusUI(); scheduleFix(); requestRender('L', 'R', 'OL', 'OR'); save();
  }
  // the Phase toggle, kept for the test hooks: on, the Phase view on X's surface; off, X → Y on the phase panel's
  function setPhase(on) {
    if (!!on === (S.view.main === 'phase')) return;
    if (on) { if (S.view.main === 'xy') setViewOpt('P', 'surf', S.view.L.surf); setMain('phase'); }
    else { setViewOpt('L', 'surf', S.view.P.surf); setMain('xy'); }
  }
  function viewChanged(side) {
    if (side === 'R') {
      setHoverW(null);
      buildShapeList();
    } else {
      // a shape draft ends with the view it was drawn in (the plane or the z-globe); the flat probe goes
      draft = null;
      if (!lFlat()) { probe = null; hoverCut = 0; setReadouts(null); }
    }
    updateFocusUI(); scheduleFix(); requestRender('L', 'R'); save();
  }
  // the head controls show the state
  // The canvas stack's surface and fit keys, on each plane's .viewstack. Sphere carries the surface in aria-pressed; a key the surface cannot
  // use stays in its place, aria-disabled, with its reason as the tooltip and as the note the key's aria-describedby names.
  function setStackKey(btn, note, off, why, tip) {
    if (off) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
    btn.title = off ? why : tip;
    note.textContent = off ? why : '';
  }
  // X's stack: Sphere (not on the Landscape, with the reason) and Fit view, which X's picture always has something to fit
  function syncStackKeys() {
    const sph = $('leftSph');
    if (!sph) return;
    sph.setAttribute('aria-pressed', String(SV.surf === 'sphere'));
    sph.innerHTML = MODE_ICONS.sphere;
    setStackKey(sph, $('leftSphWhy'), SV.surf === 'land', $t('The Landscape has no sphere: choose Plane or Sphere in the surface menu'), $t('Sphere'));
    setStackKey($('leftFit'), $('leftFitWhy'), false, '', $t('Fit view') + '  Z');
  }
  // Sphere on X's stack, the laptop's and the phone's: the steps view's own surface switches Plane | Sphere; elsewhere the pane's own
  // tabs do. A key the surface cannot use says why in a message and changes nothing
  function stackSphere() {
    const key = $('leftSph');
    if (key.getAttribute('aria-disabled') === 'true') { toast($('leftSphWhy').textContent); return; }
    if (svSphereKey() != null) return;
    const tabs = $('leftTabs');
    const sb = tabs && tabs.querySelector('button[data-mode="sphere"]'), pb = tabs && tabs.querySelector('button[data-mode="plane"]');
    const t = /** @type {HTMLElement | null} */ (sb && sb.classList.contains('on') ? pb : sb);
    if (t) t.click();
  }
  function syncViewControls() {
    const main = S.view.main;
    document.documentElement.classList.toggle('view-land', main === 'land');
    setSeg($('leftTabs'), xView().surf);
    // the landscape is its own surface: no Plane | Sphere in its head
    const lt = $('leftTabs'); if (lt && lt.parentElement.hidden !== lLand()) lt.parentElement.hidden = lLand();
    if (lt) { const al = main === 'phase' ? $t('Phase portrait surface') : $t('Left pane surface'); if (lt.getAttribute('aria-label') !== al) lt.setAttribute('aria-label', al); }
    // X's switch (X → Y's pane, the phase panel) takes Shift 1, 2
    for (const b of /** @type {Iterable<HTMLElement>} */ (lt ? lt.children : [])) { const k = b.dataset.mode === 'plane' ? '⇧1' : '⇧2'; const tip = `${b.getAttribute('aria-label')}${k ? '  ' + k : ''}`; if (b.dataset.tip !== tip) b.dataset.tip = tip; }
    syncStackKeys();
  }
  // Snap (the Draw heading and the rail) and Unit circle (Display) show the state
  function syncSnapUnit() {
    for (const id of ['snapBtn', 'railSnap']) { const b = $(id); if (b) b.setAttribute('aria-pressed', String(!!S.snap)); }
    const u = $('unitChk');
    if (u && u.checked !== !!S.unit) u.checked = !!S.unit;
  }
  // resizable gutters between the planes and above the chain (sizes are per viewer)
  function setupGutters() {
    const stage = $('stage');
    const store = (k, v) => { try { localStorage.setItem(lsk(k), String(v)); } catch (e) { /* ignore */ } };
    const read = (k) => { try { return localStorage.getItem(lsk(k)); } catch (e) { return null; } };
    // (the chain is 188 px with pictures, 96 with names; a height saved for 272 px cards is not reused)
    const ch = +read('cmw-chain-h2'); if (ch) document.documentElement.style.setProperty('--chain-h', ch + 'px');
    else if (S && S.compact) document.documentElement.style.setProperty('--chain-h', '96px');   // (Names)
    // TEST-HOOK (dropped from the published page by build.py)
    // the quality and perf suites render their scenes at the pane geometry of a 272 px chain, so their golden images
    // and baselines stay valid (test/regress/quality/run_quality.js, test/regress/perf/run.js set window.__cmwChainH)
    if (window.__cmwChainH > 0) document.documentElement.style.setProperty('--chain-h', window.__cmwChainH + 'px'); // TEST-HOOK
    const drag1 = (el, onMove, onEnd) => el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('active');
      const mv = (ev) => onMove(ev);
      const up = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.classList.remove('active'); onEnd && onEnd(); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
    });
    const row = $('gutterRow');
    if (row) drag1(row, (e) => {
      const r = stage.getBoundingClientRect();
      let hgt = r.bottom - e.clientY - 4;
      hgt = Math.max(96, Math.min(r.height * 0.5, hgt));
      for (const snapTo of [96, 188]) if (Math.abs(hgt - snapTo) < 12) hgt = snapTo;
      document.documentElement.style.setProperty('--chain-h', Math.round(hgt) + 'px');
      setOpt('compact', hgt < 140);
    }, () => store('cmw-chain-h2', parseInt(getComputedStyle(stage).getPropertyValue('--chain-h')) || 188));
  }
  // tooltips: elements with data-tip (or title) show a styled tip after a short delay
  function setupTooltips() {
    const tip = $('tip');
    if (!tip) return;
    // (a focus counts as keyboard navigation when a Tab or arrow key came this many ms before it)
    const NAV_KEY_MS = 300;
    let timer = 0, cur = null, lastHide = 0, kbdTip = null, navKeyAt = -1e9;
    // the element whose data-tip the open tip shows, and the observer that keeps the tip to its words
    let tipObs = null, tipWatched = null;
    // the tool descriptions that say click, in touch words (the others drag, hold or pick)
    const TOUCH_DESC = {
      point: () => $t('Tap to place a point; its images are labelled a′, a″, …'),
      polygon: () => $t('Tap the vertices; tap the first one to close.'),
      segment: () => $t('Tap one end and then the other, or drag between them.'),
      line: () => $t('Tap two points, or drag through them; the line extends to infinity.'),
      ray: () => $t('Tap the start and then a point on the ray, or drag from the start.'),
      circle: () => $t('Tap the centre and then a point on the circle, or drag from the centre.'),
      meet: () => $t('Tap a crossing of two curves, or one curve and then another.'),
      touch: () => $t('Pick a line or a circle, then the point where the new circle touches it and a point it passes through, in either order. Tap the dashed tangent or Tangent line for the tangent line, or a ring for a tangent from the point. The curve stays picked for the next one.'),
    };
    // the tip beside its element: above it, or below where there is no room above; its style is written only when the place changes, so a
    // tip that follows a still element touches no style from one frame to the next (placedAt is the left and top it was last given)
    let placedAt = '';
    const place = (el) => {
      const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
      let y = r.top - th - 6; if (y < 6) y = r.bottom + 6;
      const left = Math.max(6, Math.min(window.innerWidth - tw - 6, r.left + r.width / 2 - tw / 2)) + 'px', top = y + 'px';
      if (left + ' ' + top === placedAt) return;
      placedAt = left + ' ' + top;
      tip.style.left = left;
      tip.style.top = top;
    };
    // (an open tip goes with its element in every frame, and goes when the element has no box: the element may be laid out elsewhere
    // for a moment when the tip is placed, a pane head laid out again around it, and no pointer event says it came back)
    let followRaf = 0;
    const follow = (el) => {
      cancelAnimationFrame(followRaf);
      const step = () => {
        followRaf = 0;
        if (tip.hidden || tipWatched !== el) return;
        if (!el.getClientRects().length) { hide(); return; }
        place(el);
        followRaf = requestAnimationFrame(step);
      };
      followRaf = requestAnimationFrame(step);
    };
    const show = (el) => {
      const text = el.getAttribute('data-tip');
      // (never for an element that went away, or one the mouse already left)
      if (!text || !el.isConnected || (el !== lpShown && el !== kbdTip && !el.matches(':hover'))) return;
      // (an element with no box now, one its pane head hides, has no place to put a tip beside: its rect is the origin's, and a tip
      // there is at the page's top-left)
      if (!el.getClientRects().length) { hide(); return; }
      const [label, key] = text.split(/\s{2,}/);
      // (a long-press tip on touch names no key and says tap, not click)
      const byTouch = el === lpShown;
      tip.innerHTML = '';
      tip.append(document.createTextNode(label));
      if (key && !byTouch) tip.append(h('span', { class: 'tip-key' }, key));
      // a tool's description: the tooltip's second line (items 3 and 6 moved the descriptions here)
      const tdesc = byTouch && TOUCH_DESC[el.getAttribute('data-tool')];
      const desc = tdesc ? tdesc() : el.getAttribute('data-desc');
      if (desc) tip.append(h('span', { class: 'tip-desc' }, desc));
      // (a tip that is open is placed by follow, in the next frame: the element may be laid out elsewhere for the moment, and a place now
      // would be painted there)
      const open = !tip.hidden;
      tip.hidden = false;
      if (!open) { placedAt = ''; place(el); }
      follow(el);
      // (an open tip follows its element's words: a control that changes its data-tip while it is shown, as Play does when
      // its glide waits and when the wait ends, shows the new words at once, and no tip when it has none)
      if (tipWatched !== el) {
        if (tipObs) tipObs.disconnect();
        tipWatched = el;
        tipObs = new MutationObserver(() => { if (!tip.hidden && tipWatched === el) { if (el.getAttribute('data-tip')) show(el); else hide(); } });
        tipObs.observe(el, { attributes: true, attributeFilter: ['data-tip', 'data-desc'] });
      }
    };
    const hide = () => { clearTimeout(timer); cancelAnimationFrame(followRaf); followRaf = 0; if (!tip.hidden) lastHide = performance.now(); tip.hidden = true; placedAt = ''; cur = null; kbdTip = null; if (tipObs) { tipObs.disconnect(); tipObs = null; tipWatched = null; } };
    document.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const tg = /** @type {HTMLElement} */ (e.target);
      const el = tg.closest && tg.closest('[data-tip],[title]');
      if (!el || el === cur) return;
      if (el.hasAttribute('title') && !el.hasAttribute('data-tip')) { el.setAttribute('data-tip', el.getAttribute('title')); el.removeAttribute('title'); }
      hide();
      cur = el;
      timer = setTimeout(() => show(el), performance.now() - lastHide < 300 ? 0 : 450);
    });
    document.addEventListener('pointerout', (e) => { if (cur && !lpShown && (!e.relatedTarget || !cur.contains(e.relatedTarget))) hide(); });
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', hide, true);
    // a tip shows on hover only, never after a focus (a focus the app
    // moves, after a palette or a dialog closes, would leave the tip over the planes); it goes when its element goes, on a
    // scroll and when the window loses the pointer
    document.addEventListener('pointermove', () => { if (cur && !cur.isConnected) hide(); }, { passive: true, capture: true });
    document.addEventListener('scroll', (e) => { if (!tip.hidden && cur && (e.target === document || (e.target instanceof Element && e.target.contains(cur)))) { lpShown = null; hide(); } }, { passive: true, capture: true });
    window.addEventListener('blur', () => { lpCancel(); lpShown = null; hide(); });
    // (a keyboard user's Tab still names an icon and its key: a tip after a focus that Tab, Shift+Tab
    // or an arrow key moved, on :focus-visible; a focus the app moves itself (after a click, a palette, a dialog, Enter or
    // Esc) shows none. It goes with the focus, on any key and on any press)
    document.addEventListener('keydown', (e) => { if (e.key === 'Tab' || /^Arrow/.test(e.key)) navKeyAt = performance.now(); }, true);
    document.addEventListener('focusin', (e) => {
      const tg = /** @type {HTMLElement} */ (e.target);
      const el = tg && tg.closest ? tg.closest('[data-tip],[title]') : null;
      if (!el || performance.now() - navKeyAt > NAV_KEY_MS || !el.matches(':focus-visible') || el.closest('.ph-sheet')) return;   // (a phone's sheet has no hover tips: its choices carry their words)
      if (el.hasAttribute('title') && !el.hasAttribute('data-tip')) { el.setAttribute('data-tip', el.getAttribute('title')); el.removeAttribute('title'); }
      hide();
      cur = el; kbdTip = el;
      timer = setTimeout(() => show(el), 300);
    });
    document.addEventListener('focusout', (e) => { if (kbdTip && (e.target === kbdTip || kbdTip.contains(e.target))) { kbdTip = null; hide(); } });
    // touch: tooltips are skipped above, so a 450 ms long-press on a tool, a pattern swatch or a view button
    // shows the same tip; moving the finger cancels it, and the release after a tip does not also press the button
    // (also the pane heads' icon toggles, style glyphs, Regions and ⋯ buttons, named only by their tips, and the steps
    // view's colour button, whose tip says why it does nothing while the thread is parked between two planes)
    const LP_SEL = '.tool[data-tip], #leftTabs [data-tip], .phbtn[data-tip], '
      + '.pane-head .ic-tg[data-tip], .pane-head .sty-seg > button[data-tip], .pane-head .opts-btn[data-tip], .shortmark[data-tip], .sv-add[data-tip], .sv-wholemap[data-tip], .sv-cp[data-tip]';
    // (lpDown, the press by its event's own time. The timer measures 450 ms on the page's clock, which a busy
    // page (one still settling) runs late: a quick tap whose release waited behind a long task looked like a long-press,
    // and its click was swallowed. The release decides by the events' times instead)
    let lp = null, lpShown = null, lpDown = null;
    const lpCancel = () => { if (lp) { clearTimeout(lp.t); lp = null; } };
    document.addEventListener('pointerdown', (e) => {
      lpCancel();
      if (lpShown) { lpShown = null; hide(); }
      lpDown = null;
      if (e.pointerType !== 'touch') return;
      const tg = /** @type {HTMLElement} */ (e.target);
      const el = tg.closest && tg.closest(LP_SEL);
      if (!el) return;
      lpDown = { id: e.pointerId, t: e.timeStamp };
      lp = { el, x: e.clientX, y: e.clientY, id: e.pointerId, t: setTimeout(() => { lp = null; cur = el; lpShown = el; show(el); }, 450) };
    });
    document.addEventListener('pointermove', (e) => { if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) lpCancel(); }, { passive: true });
    document.addEventListener('pointercancel', lpCancel);
    document.addEventListener('pointerup', (e) => {
      lpCancel();
      const down = lpDown;
      lpDown = null;
      if (!lpShown) return;
      // a release less than 450 ms after the press, by the events' times, is a tap: the tip goes, the click goes through
      if (down && e.pointerId === down.id && e.timeStamp - down.t < 450) { lpShown = null; hide(); return; }
      // the tip goes when the finger lifts; the click that follows the release is swallowed
      const el = lpShown;
      const swallow = (ev) => { if (el.contains(ev.target)) { ev.preventDefault(); ev.stopPropagation(); } };
      document.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 400);
      lpShown = null; hide();
    });
    // the long-press must not open the system's context menu over the tip
    document.addEventListener('contextmenu', (e) => { const tg = /** @type {HTMLElement} */ (e.target); if (lpShown || (lp && tg.closest && tg.closest(LP_SEL))) e.preventDefault(); });
  }
  // ---------------- keyboard focus across rebuilds ----------------
  // Lists, cards and segmented controls are rebuilt from the state. A control is known by its id, or by the
  // row/card keys above it (data-k, data-id, ...) plus its class and label, so its rebuilt twin can take the focus.
  const FK_ATTRS = ['data-k', 'data-id', 'data-mode', 'data-v', 'data-tool', 'data-conn', 'data-n'];
  const FK_STATE = new Set(['on', 'sel', 'focus', 'off', 'bad', 'active', 'dragging', 'drop', 'hidden-shape', 'copied', 'scrub', 'scrubbing']);
  function focusKey(el) {
    if (!(el instanceof Element) || el === document.body) return null;
    if (el.id) return { id: el.id };
    const path = [];
    let n = el, root = null;
    while (n && n !== document.body) {
      if (n !== el && n.id) { root = n.id; break; }
      const a = FK_ATTRS.filter((k) => n.hasAttribute(k)).map((k) => `${k}=${n.getAttribute(k)}`).join(',');
      if (a) path.push(a);
      n = n.parentElement;
    }
    if (!root) return null;
    const g = el.getAttribute('role') === 'radio' && el.closest('[role="radiogroup"]');
    return { root, path: path.join('|'), tag: el.tagName, cls: [...el.classList].filter((c) => !FK_STATE.has(c)).sort().join('.'), label: el.getAttribute('aria-label') || '', group: g ? g.getAttribute('aria-label') || '' : null };
  }
  function findByKey(key) {
    if (!key) return null;
    if (key.id) return $(key.id);
    const root = $(key.root);
    if (!root) return null;
    if (key.group != null) {
      // a radio hands the focus to the checked radio of its group
      const g = [root, ...root.querySelectorAll('[role="radiogroup"]')].find((x) => x.getAttribute('role') === 'radiogroup' && (x.getAttribute('aria-label') || '') === key.group);
      const on = g && g.querySelector('[role="radio"][aria-checked="true"]');
      if (on) return on;
    }
    let same = null, other = null;
    for (const el of root.getElementsByTagName(key.tag)) {
      const k = focusKey(el);
      if (!k || k.root !== key.root || k.cls !== key.cls) continue;
      if (k.path === key.path) { if (k.label === key.label) return el; same = same || el; } else other = other || el;
    }
    return same || other; // same row with a changed label (Hide → Show), else the same control in another row
  }
  // after a menu, palette or dialog closes: back to its opener, the opener's rebuilt twin, or the phone's ⋯ button
  // when the opener sat in that (now closed) menu
  function focusBack(anchor, key) {
    const a = document.activeElement;
    if (a && a !== document.body) return;
    const vis = (el) => (el && el !== document.body && el.isConnected && el.getClientRects().length ? el : null);
    const t = vis(anchor) || vis(findByKey(key)) || (anchor && anchor.closest && anchor.closest('#hdrMenu, #examplesBtn') ? vis($('hdrMoreBtn')) : null);
    if (t) t.focus({ preventScroll: true });
  }
  // radiogroups are one Tab stop: only the checked radio is tabbable
  function roveRadios() {
    for (const g of document.querySelectorAll('[role="radiogroup"]')) {
      const rs = /** @type {HTMLElement[]} */ ([...g.querySelectorAll('[role="radio"]')]);
      if (!rs.length) continue;
      const on = rs.find((r) => r.getAttribute('aria-checked') === 'true') || rs[0];
      for (const r of rs) { const t = r === on ? 0 : -1; if (r.tabIndex !== t) r.tabIndex = t; }
    }
  }
  // a laptop's tool grids are one Tab stop each, the arrows move inside, and F6 moves between the areas (the top bar,
  // the tools, X, Y, the Inspector; in the steps view the top bar, the tools, the plane, the thread, the Inspector). A
  // phone keeps every control a stop
  const ROVE = [['#tools', '.tool'], ['#constructTools', '.tool']];
  const roveLast = new Map();   // group selector -> the item that last had the focus
  const onLaptop = () => !document.documentElement.classList.contains('ph');
  // (a tool hidden where it does not apply keeps its place, tool-na: it is no stop and no arrow's aim)
  const shown = (el) => !!el && el.isConnected && el.getClientRects().length > 0 && !el.classList.contains('tool-na');
  function roveGroups() {
    for (const [gs, isel] of ROVE) {
      const g = document.querySelector(gs);
      if (!g) continue;
      const items = /** @type {HTMLElement[]} */ ([...g.querySelectorAll(isel)]);
      if (!items.length) continue;
      if (!onLaptop()) { for (const it of items) if (it.tabIndex !== 0) it.tabIndex = 0; continue; }
      const vis = items.filter(shown), last = roveLast.get(gs);
      const on = (last && vis.includes(last) ? last : null) || vis.find((el) => el.classList.contains('on') || el.classList.contains('focus')) || vis[0];
      for (const it of items) { const t = it === on ? 0 : -1; if (it.tabIndex !== t) it.tabIndex = t; }
    }
  }
  // arrows inside a tool grid: left and right to the next tool, up and down to the nearest tool in the next row
  function toolKeys(e) {
    if (!onLaptop() || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const dx = { ArrowRight: 1, ArrowLeft: -1 }[e.key], dy = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!dx && !dy && e.key !== 'Home' && e.key !== 'End') return;
    const t = /** @type {HTMLElement} */ (e.target), g = t && t.closest ? t.closest('#tools, #constructTools') : null;
    if (!g || !t.classList.contains('tool')) return;
    const items = /** @type {HTMLElement[]} */ ([...g.querySelectorAll('.tool')]).filter(shown), i = items.indexOf(t);
    if (i < 0) return;
    let j = i;
    if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = items.length - 1;
    else if (dx) j = Math.max(0, Math.min(items.length - 1, i + dx));
    else {
      const r = t.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let best = null, bd = Infinity;
      for (const o of items) {
        const q = o.getBoundingClientRect(), oy = q.top + q.height / 2;
        if (dy > 0 ? oy <= cy + r.height / 2 : oy >= cy - r.height / 2) continue;
        const d = Math.abs(oy - cy) * 4 + Math.abs(q.left + q.width / 2 - cx);
        if (d < bd) { bd = d; best = o; }
      }
      if (best) j = items.indexOf(best);
    }
    e.preventDefault(); e.stopPropagation();
    if (j !== i) items[j].focus({ preventScroll: true });
  }
  // F6 and Shift+F6: the next and the previous area, of those shown, in the order the eye meets them: on a laptop the top
  // bar, the tools, the planes, the thread, the Inspector; on a phone (ph) the top bar, the plane, the thread, then the tools
  // at the foot, and the Inspector's sheet when it is open. Each area takes the focus where it last had it
  function areaKeys(e) {
    if (e.key !== 'F6' || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('.modal-bg')) return;
    const act = (gs) => { const g = document.querySelector(gs); return g ? /** @type {HTMLElement[]} */ ([...g.querySelectorAll(ROVE.find((r) => r[0] === gs)[1])]).find((el) => el.tabIndex === 0 && shown(el)) : null; };
    // (the tools: on a phone every tool in the grid is a stop, and the area is the tool that is on; elsewhere the grid's one
    // stop, else the tablet rail's active tool, else its first shown)
    const tools = () => {
      const g = document.querySelector('#tools'), on = g && /** @type {HTMLElement} */ (g.querySelector('.tool.on'));
      if (!onLaptop() && shown(on)) return on;
      const r = act('#tools');
      if (r) return r;
      const rail = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#railTools > .tool')]).filter(shown);
      return rail.find((el) => el.classList.contains('on')) || rail[0] || null;
    };
    const plane = (p) => { const cv = p && p.ocanvas; if (cv && !cv.hasAttribute('tabindex')) cv.tabIndex = -1; return shown(cv) ? cv : null; };
    const first = (gs) => { const g = document.querySelector(gs); return g ? [...g.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex="0"]')].find(shown) || null : null; };
    const toolsArea = { id: 'tools', el: tools, has: (el) => !!el.closest('#secDraw, #railTools') };
    const areas = [
      { id: 'top', el: () => first('#top'), has: (el) => !!el.closest('#top') },
      ...(onLaptop() ? [toolsArea] : []),
      { id: 'x', el: () => plane(paneL), has: (el) => paneL && el === paneL.ocanvas },
      // (the steps view's thread, between the plane and the Inspector: F6 lands on its ring, and any control of the thread is in it)
      { id: 'thread', el: () => { const t = document.querySelector('#svStrip .sv-thumb'); return shown(t) ? t : null; }, has: (el) => !!el.closest('#svStrip') },
      ...(onLaptop() ? [] : [toolsArea]),
      { id: 'inspector', el: () => (S.hideRight ? null : first('#propsPanel')), has: (el) => !!el.closest('#propsPanel') },
    ].filter((a) => a.el());
    if (!areas.length) return;
    const a = document.activeElement;
    const i = areas.findIndex((r) => a && a !== document.body && r.has(a));
    const j = i < 0 ? (e.shiftKey ? areas.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + areas.length) % areas.length;
    e.preventDefault(); e.stopPropagation();
    /** @type {HTMLElement} */ (areas[j].el()).focus({ preventScroll: true });
  }
  let lastFocus = null;
  function setupFocusKeeper() {
    document.addEventListener('keydown', toolKeys, true);
    document.addEventListener('keydown', areaKeys, true);
    document.addEventListener('focusin', (e) => {
      lastFocus = { el: e.target, key: focusKey(e.target) };
      const t = /** @type {Element} */ (e.target);
      for (const [gs, isel] of ROVE) { const g = document.querySelector(gs); if (g && t.closest && g.contains(t) && t.matches(isel)) { roveLast.set(gs, /** @type {HTMLElement} */ (t)); roveGroups(); } }
    });
    // a real blur (the user moved on) forgets the control; a blur by removal keeps it for the rebuild below
    document.addEventListener('focusout', (e) => { const tg = /** @type {HTMLElement} */ (e.target); const el = tg; queueMicrotask(() => { if (lastFocus && lastFocus.el === el && el.isConnected && document.activeElement !== el) lastFocus = null; }); });
    const mo = new MutationObserver(() => {
      roveRadios(); roveGroups();
      const a = document.activeElement;
      if ((a && a !== document.body) || !lastFocus || lastFocus.el.isConnected || document.querySelector('.modal-bg')) return;
      const el = findByKey(lastFocus.key);
      if (el && el.getClientRects().length) el.focus({ preventScroll: true });
    });
    for (const id of ['shapeList', 'leftFoot', 'leftTabs', 'propsPanel', 'tools']) {
      const el = $(id);
      if (el) mo.observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-checked'] });
    }
    roveRadios(); roveGroups();
  }
  // toast with an optional action (used instead of confirmation dialogs).
  // An Undo toast is bound to the history entry it announces: it undoes exactly that action, and the next
  // undoable action, undo or redo dismisses it
  function undoToast(msg, also) {
    const at = hi;
    const t = toast(msg, $t('Undo'), () => { if (hi === at) $('undoBtn').click(); }, true);
    // (a second action before Undo, "Added f₃ Sine · Show alone · Undo")
    if (t && also) { const u = t.querySelector('.toast-act'); u.before(h('button', { class: 'toast-act', onclick: () => { t.remove(); also[1](); } }, also[0])); }
    return t;
  }
  function dismissUndoToast() {
    const host = $('toastHost');
    if (host) for (const t of host.querySelectorAll('.toast[data-undo]')) t.remove();
  }
  // (a message never lands on a control) In the steps view, on a phone as on a desktop, a message sits over the plane,
  // above its strip; in the classic view above the chain, from X's left edge to its button column, wrapping to a second
  // line. Placed whenever one shows (an observer on the host) and when the layout changes.
  // (the bar's height for the plane's keys lives in a stylesheet of its own, so that the root never carries a style attribute)
  let liftSheet = null;
  function toastLift(px) {
    if (px == null && !liftSheet) return;
    if (!liftSheet) { liftSheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, liftSheet]; }
    liftSheet.replaceSync(px == null ? '' : ':root { --ph-toast-h: ' + px + 'px; }');
  }
  // A message kept out of sight (data-no-room, placeToasts) is out of the accessibility tree as well: its role="status" and the host's
  // aria-live say nothing. Its words are said once in the steps view's live region instead, and again only when they change. Words
  // a message has shown, placed in sight once its rows are picked, were heard by its own role="status" and are not said again
  const toastSaid = new WeakMap();   // (the words a message has had heard: shown, or said in the live region)
  const toastWords = (t) => (t.firstElementChild && t.firstElementChild.textContent) || '';
  function toastSayHidden(t) {
    const words = toastWords(t);
    if (!words || !(SV.els && SV.els.live) || toastSaid.get(t) === words) return;
    toastSaid.set(t, words);
    svSay(words);
  }
  // The layer a message can lie over: a dialog, or the portrait More sheet (the Menu). While a message is up the layer's bottom edge is
  // raised above it (--layer-b: the distance from the foot of the screen to the message's top less 8 px, in a stylesheet of its own so that
  // the root never carries a style attribute): the message covers no control of the layer, wherever it stands (the foot on a phone, the plot's
  // foot on a desktop). It is set when a message comes (or a taller one replaces the one up) and unset when it goes, not on every placement
  const layerOpen = () => !!(document.querySelector('.modal-bg') || (document.documentElement.classList.contains('ph') && !document.documentElement.classList.contains('ph-land') && document.querySelector('.ph-sheet[data-k="more"].open')));
  const YIELD_EASE_MS = 170;   // (the layer's 150 ms edge ease, and 20 ms over: after it the message's liveness is judged and a hidden focus scrolled into view)
  let yieldSheet = null, yieldPx = 0, yieldTop = null, yieldFree = 0;
  function toastYield() {
    const host = $('toastHost'), t = host && /** @type {HTMLElement | null} */ (host.firstElementChild);
    let px = 0;
    if (t && !t.classList.contains('toast-out') && layerOpen() && !host.hasAttribute('data-no-room')) {
      const r = host.getBoundingClientRect();
      if (r.height > 0) {
        const need = Math.max(0, Math.ceil(window.innerHeight - r.top + 8));
        // (a layer already yielding follows the message; on a desktop one that is not yields only when the message would lie over it)
        if (yieldPx > 0 || document.documentElement.classList.contains('ph')) px = need;   // (a phone's message is at the foot, over the layer's own)
        else {
          const l = document.querySelector('.modal-bg .modal, .ph-sheet[data-k="more"].open'), b = l && l.getBoundingClientRect();
          if (b && r.bottom > b.top && r.top < b.bottom + 8 && r.right > b.left && r.left < b.right) px = need;
        }
      }
    }
    if (px === yieldPx) return;
    const was = yieldPx;
    yieldPx = px;
    clearTimeout(yieldFree);
    // (a dialog that sits in the middle keeps its top where it is: only its foot gives way, so its title, × and preview stay put;
    // it is let go once the edge has eased back, or it would centre again while it is still short)
    if (px && !was) {
      const bg = document.querySelector('.modal-bg'), m = bg && bg.querySelector('.modal');
      yieldTop = m && getComputedStyle(bg).alignItems === 'center' ? Math.round(m.getBoundingClientRect().top) : null;
    }
    if (!yieldSheet) { if (!px) return; yieldSheet = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, yieldSheet]; }
    const top = yieldTop === null ? '' : ':root .modal-bg { align-items: start; padding-top: ' + yieldTop + 'px; } :root .modal, :root .modal.xf { max-height: calc(100svh - ' + yieldTop + 'px - max(var(--mbg-b, 12px), var(--layer-b, 0px))); }';
    yieldSheet.replaceSync((px ? ':root { --layer-b: ' + px + 'px; }' : '') + top);
    if (!px && yieldTop !== null) yieldFree = setTimeout(() => { if (!yieldPx) { yieldTop = null; yieldSheet.replaceSync(''); } }, YIELD_EASE_MS);
    // (once the edge has eased: the message's liveness is judged against the layer's new place; the layer's body keeps its scroll, and a
    // focused control that the new edge hides is scrolled into view, the focus staying where it is)
    setTimeout(() => {
      syncToastLive();
      const a = /** @type {HTMLElement | null} */ (document.activeElement), layer = document.querySelector('.modal-bg .modal, .ph-sheet[data-k="more"].open');
      if (yieldPx && a && layer && layer.contains(a) && a.getBoundingClientRect().bottom > window.innerHeight - yieldPx) a.scrollIntoView({ block: 'nearest' });
    }, YIELD_EASE_MS);
  }
  function placeToasts() {
    placeToastsNow();
    const host = $('toastHost'), mt = host && /** @type {HTMLElement | null} */ (host.firstElementChild);
    if (mt && !host.hasAttribute('data-no-room') && (toastFitW.has(mt) || !document.documentElement.classList.contains('ph'))) toastSaid.set(mt, toastWords(mt));
  }
  function placeToastsNow() {
    const host = $('toastHost');
    if (!host) return;
    const st = host.style;
    // (a sticky message kept out of sight for want of room, data-no-room, is judged afresh at every placement: only the landscape
    // phone's case below sets it again, in the same task)
    host.removeAttribute('data-no-room');
    const clear = () => { toastLift(null); if (host.hasAttribute('data-placed')) { host.removeAttribute('data-placed'); st.removeProperty('left'); st.removeProperty('right'); st.removeProperty('bottom'); st.removeProperty('max-width'); } };
    const phone = document.documentElement.classList.contains('ph');
    if (!host.firstElementChild) { if (phone) clear(); return; }
    const box = (e) => (e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' ? e.getBoundingClientRect() : null);
    const H0 = () => window.innerHeight;
    // (a phone's message in the steps view lies over the plot's bottom edge, 8 px above the thread's strip (and above the context bar's row when one is open), as wide as the plot
    // less 16 px a side (CSS), so the strip and the tool row stay in view; with a sheet open it takes its own row over
    // the tool row, which the planes and the sheet give up; in landscape, with a sheet open that splits the layout, that row is the foot of the sheet's
    // column (CSS), so the planes, the thread's strip and the plane's keys stay in view)
    if (phone && layerOpen()) {
      // (over a dialog or the Menu: at the screen's foot, 12 px above it; the layer ends above it, toastYield)
      // (its place is a stylesheet's, page.html: it is the layer's own, so the message is off it in the frame the layer closes in)
      host.setAttribute('data-placed', 'phone-layer');
      toastLift(null);
      st.removeProperty('left'); st.removeProperty('right'); st.removeProperty('bottom');
      return;
    }
    if (phone) {
      // (the message picks its rows at the width it has when it is made; where its place gave it another width, it picks them again)
      const mt = /** @type {HTMLElement} */ (host.firstElementChild);
      const refit = () => toastFitW.has(mt) && toastFitW.get(mt) !== mt.clientWidth && (fitToastRows(mt), true);
      if (document.documentElement.classList.contains('ph-sheet-on')) {
        clear();
        if (refit()) return;
        // (a sheet ends above the message's own row, whatever its height, and the portrait More sheet's list takes the height as its bottom inset)
        toastLift(Math.round(mt.getBoundingClientRect().height));
        return;
      }
      const sb = document.documentElement.classList.contains('sv') ? box($('svStrip')) : null, pl = box($('plotL'));
      if (!sb || !pl || sb.top <= pl.top) { clear(); return; }
      host.setAttribute('data-placed', 'phone-plot');
      // (above the context bar's row while one is open: the bar stands on the strip, so its height is the room it takes)
      const bar = Phone.shownCtxBar(false, true), barH = bar ? bar.offsetHeight : 0;
      st.bottom = Math.round(H0() - sb.top + barH + 8) + 'px';
      // (a landscape plane is too short to hold the message above a construction chip: it stands right of the chip, left of the keys' column)
      const land = document.documentElement.classList.contains('ph-land'), chip = land ? box(document.querySelector('#plotL > .draft-chip.cm-on')) : null;
      if (chip) st.left = Math.round(chip.right + 8) + 'px'; else st.removeProperty('left');
      // (and left of any control of the plane that its box would reach, the colour key and the plane's keys: a message is never over a control. Its place is
      // the one it has once its eased move ends: its foot at bottom, its height as it stands)
      st.removeProperty('right');
      const keys = land ? [$('leftLegend'), ...document.querySelectorAll('.pane .viewstack .vbtn')].map(box) : [];
      const tb = keys.length ? mt.getBoundingClientRect() : null, foot = sb.top - barH - 8;
      const reached = keys.filter((k) => k && tb && tb.right > k.left && tb.left < k.right && foot > k.top && foot - tb.height < k.bottom);
      if (reached.length) st.right = Math.round(window.innerWidth - Math.min(...reached.map((k) => k.left)) + 8) + 'px';
      if (refit()) return;
      // (under the tall construction bar a landscape plane can be too short to hold the message: it would rise over the tour's lane or
      // the head above the plane. A message that was up before the bar opened is old news once the construction has begun: it goes at
      // once, with no fade and nothing said, and its Undo stays on the rail and ⌘Z, as dropToasts does for a dialog. A state message
      // (sticky: the Play gate's) is still true: it is only kept out of sight while there is no room, data-no-room, and shows again when
      // the room returns. A message raised under the bar (data-under-bar: an Undo's "Undid … Redo", whose Redo the phone's rail does not
      // have) answers what was just done: it keeps its place above the bar, over the lane, for its time. Judged once the message has picked
      // its rows at this width (toastFitW; fitToastRows places it again): before that it can stand taller than it will)
      const noRoom = land && toastFitW.has(mt) && document.documentElement.classList.contains('ph-ctx-tall') && foot - mt.getBoundingClientRect().height < pl.top;
      if (noRoom && !mt.hasAttribute('data-sticky') && !mt.hasAttribute('data-under-bar')) { dropToasts(); clear(); return; }
      const hide = noRoom && mt.hasAttribute('data-sticky') && !mt.hasAttribute('data-whole');
      host.toggleAttribute('data-no-room', hide);
      if (hide) toastSayHidden(mt);
      toastLift(hide ? null : Math.round(mt.getBoundingClientRect().height));   // (the plane's keys ride up above it)
      return;
    }
    // (the steps view: over the left plot's bottom edge, 12 px above it or above the thread's strip when that lies in the plot,
    // centred, 2 × 64 px narrower than the plot so that the zoom buttons stay free; it covers no control of the strip)
    const plot = document.documentElement.classList.contains('sv') ? box($('plotL')) : null;
    if (plot && plot.width >= 240) {
      const sb = box($('svStrip')), floor = sb && sb.top > plot.top ? Math.min(plot.bottom, sb.top) : plot.bottom;
      host.setAttribute('data-placed', 'plot');
      st.left = Math.round(plot.left + plot.width / 2) + 'px';
      st.maxWidth = Math.round(plot.width - 128) + 'px';
      st.bottom = Math.round(H0() - floor + 12) + 'px';
      return;
    }
    // (over the chain box's top; while the box is hidden (the classic view with no cards) over the planes' foot, 12 px
    // above it)
    const chain = box(document.querySelector('.pipe-wrap')), panes = chain ? null : box($('panes'));
    const base = chain && chain.width > 0 ? chain : panes && panes.width > 0 ? panes : null;
    if (!base) { clear(); return; }
    const H = window.innerHeight, W = window.innerWidth;
    let lo = 8, hi = W - 8, top = chain ? chain.top : base.bottom - 4;
    const dock = [...document.querySelectorAll('.tdock:not([hidden])')].map(box).filter(Boolean);
    for (const d of dock) top = Math.min(top, d.top);
    // X's plane: from its left edge to its own button column
    { const p = $('paneL'), stack = p && p.getClientRects().length ? box(p.querySelector('.viewstack')) : null, pl = box($('plotL'));
      if (stack && pl && pl.width > 0) { lo = pl.left + 8; hi = stack.left - 8; } }
    if (!(hi - lo >= 160)) { clear(); return; }
    host.setAttribute('data-placed', '');
    st.left = Math.round((lo + hi) / 2) + 'px';
    st.bottom = Math.round(H - top + 8) + 'px';
    st.maxWidth = Math.round(hi - lo) + 'px';
  }
  // A message over a dialog takes no click meant for the dialog (page.html): it is live, its × included, only where it lies clear of
  // every control of the dialog
  function syncToastLive() {
    const host = $('toastHost');
    if (!host) return;
    const t = host.firstElementChild, modal = document.querySelector('.modal-bg');
    let live = false;
    // (a control the dialog's edge has scrolled out of sight is none the message lies over; a dialog that yields ends above the message)
    if (t && modal) {
      const r = t.getBoundingClientRect(), mb = modal.querySelector('.modal'), edge = mb ? mb.getBoundingClientRect().bottom : Infinity;
      live = ![...modal.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].some((c) => { const b = c.getBoundingClientRect(); return b.width > 0 && b.top < edge && b.right > r.left && b.left < r.right && b.bottom > r.top && b.top < r.bottom; });
    }
    host.toggleAttribute('data-clear-of-dialog', live);
  }
  // A dialog that opens takes every message already up away at once, an Undo's included: its words were said before
  // the dialog, and its Undo stays on the bar and ⌘Z. What is said while the dialog is open shows over it
  // (syncToastLive). The removal says nothing (a message that leaves is not announced), and the dialog that opens takes
  // the focus, wherever it was. Each message taken away is marked data-dropped, so that one which says a state rather
  // than news (the Play gate's) can be raised again once no dialog is open
  function dropToasts() {
    const host = $('toastHost');
    if (!host) return;
    for (const t of host.children) t.setAttribute('data-dropped', '');
    host.replaceChildren();
  }
  function refreshToasts() { placeToasts(); syncToastLive(); toastYield(); }
  // (a layer's edge easing to or from a message: the message's liveness is judged again where the edge comes to rest)
  document.addEventListener('transitionend', (e) => { if (/^(padding-bottom|max-height|bottom)$/.test(e.propertyName) && (e.target instanceof Element) && e.target.matches('.modal-bg, .modal, .ph-sheet')) syncToastLive(); });
  // A message leaves with a 150 ms slide and fade (toast-out); Esc closes it unless a dialog, menu or another handler has taken the key.
  const TOAST_OUT_MS = 150;
  const TOAST_FRESH_MS = 300;
  function closeToast(t) {
    if (!t.isConnected || t.classList.contains('toast-out')) return;
    t.classList.add('toast-out');
    toastYield();
    setTimeout(() => t.remove(), TOAST_OUT_MS);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || document.querySelector('.modal-bg, #popHost > *, .hdr-menu:popover-open')) return;
    const t = document.querySelector('#toastHost .toast:not(.toast-out)');
    if (t) closeToast(/** @type {HTMLElement} */ (t));
  });
  // (o.fit: off the phone, the message keeps its buttons together, beside the words or on a row under them (fitToastButtons);
  // o.sticky: it stays until its action or its close button is used, or another toast takes its place;
  // o.whole: sticky too, its words whole with no line clamp, and shown even where the plane has little room (a how-to that has no other place);
  // o.ms: how long an ordinary one stays, 4 s, or 6 s when it has an action; the time stops while the pointer is over the
  // message or the focus is in it, and while something the user opened lies over it: toastCovered)
  const TOAST_DRAG_DISMISS_PX = 32, TOAST_DRAG_NO_PRESS_PX = 8, TOAST_CLICK_EAT_MS = 100;   // (a drag of 32 px dismisses; one of 8 px is no press, and the click after it is eaten for 100 ms)
  const toastFitW = new WeakMap();   // (the width a message picked its rows at)
  // a phone's message is one row when its words fit in two lines beside its buttons, else two (the words full width, the buttons below):
  // measured on the one-row layout with the words unclamped and the buttons unshrunk, so that the choice follows the text and the buttons,
  // not the language. The words fit when they take at most TOAST_ONE_ROW_LINES lines and keep the width the one-row layout gives them at
  // least (its flex-basis: 140 px over the steps view's plot, where narrower words would send the buttons to a row of their own)
  // (the lines are counted from the words' line-height, which phone.css sets in px; one that is not would count as no number of lines,
  // and the message would take two rows)
  const TOAST_ONE_ROW_LINES = 2, TOAST_FIT_TOL_PX = 0.5;   // (a width within half a pixel of the flex-basis is the flex-basis, rounding aside)
  function fitToastRows(t) {
    if (!t.isConnected) return;
    const parts = [...t.children], sp = /** @type {HTMLElement} */ (t.firstElementChild);
    delete t.dataset.rows;
    const minW = parseFloat(getComputedStyle(sp).flexBasis) || 0;
    for (const c of parts) if (c !== sp) /** @type {HTMLElement} */ (c).style.flex = 'none';
    t.style.flexWrap = 'nowrap'; sp.style.display = 'block'; sp.style.webkitLineClamp = 'none';
    const lines = Math.round(sp.getBoundingClientRect().height / parseFloat(getComputedStyle(sp).lineHeight));
    t.dataset.rows = lines <= TOAST_ONE_ROW_LINES && sp.clientWidth >= minW - TOAST_FIT_TOL_PX ? 'one' : 'two';
    for (const c of parts) /** @type {HTMLElement} */ (c).style.flex = '';
    t.style.flexWrap = ''; sp.style.display = ''; sp.style.webkitLineClamp = '';
    toastFitW.set(t, t.clientWidth);
    placeToasts();   // (the message's height may have changed: the More sheet's inset follows it)
  }
  // off the phone, a message with several buttons keeps them on one row: when they are not (the first beside the words, the others
  // wrapped under), the words take a row of their own and the buttons stand together under them
  const TOAST_ROW_SPREAD_PX = 4;   // (the close button is smaller than the others and centred on the row: its top is a pixel or two lower)
  function fitToastButtons(t) {
    if (!t.isConnected) return;
    delete t.dataset.rows;
    const tops = [...t.querySelectorAll('button')].map((b) => b.getBoundingClientRect().top);
    if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > TOAST_ROW_SPREAD_PX) t.dataset.rows = 'two';
    toastFitW.set(t, t.clientWidth);
    placeToasts();
  }
  // The layers drawn over a message (page.html: the menus and popovers, the palette among them, the sound pop-up, the phone's header
  // menu, the steps view's Playback sheet): one whose box meets the message's covers it. (page.html's .err-bubble, z 30, is a style
  // no element carries.) A covered message keeps its time, so it is not gone unseen when what covered it closes; it is checked every
  // TOAST_COVER_MS while the message shows, and when its time runs out
  const TOAST_COVERS = '#popHost > *, .snd-pop:not([hidden]), .sv-sheet:not([hidden]), .hdr-menu:popover-open', TOAST_COVER_MS = 200;
  function toastCovered(t) {
    const a = t.getBoundingClientRect();
    if (!a.width) return false;
    return [...document.querySelectorAll(TOAST_COVERS)].some((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.right > a.left && b.left < a.right && b.bottom > a.top && b.top < a.bottom; });
  }
  function toast(msg, actionLabel, action, isUndo, o) {
    if (isUndo && typeof svQuietToast === 'function' && svQuietToast(msg)) return null;   // (the steps view: an edit or an undo with the focus on the thread: said in the live region)
    const host = $('toastHost');
    if (!host) return;
    host.innerHTML = '';
    const sticky = !!(o && (o.sticky || o.whole));   // (a whole message is sticky too)
    // (data-under-bar: raised while the tall construction bar shows, placeToasts)
    const underBar = !!Phone.shownCtxBar(true);
    const t = h('div', { class: 'toast', role: 'status', 'data-undo': isUndo ? '' : null, 'data-sticky': sticky ? '' : null, 'data-whole': o && o.whole ? '' : null, 'data-under-bar': underBar ? '' : null }, h('span', null, msg));
    if (actionLabel) t.append(h('button', { class: 'toast-act', onclick: () => { closeToast(t); action(); } }, actionLabel));
    // (a press on the words closes any message, as its × does)
    const rt = document.documentElement.classList;
    t.append(h('button', { class: 'icon-btn toast-x', 'aria-label': $t('Close'), html: ICONS.close, onclick: () => closeToast(t) }));
    t.addEventListener('click', (e) => { if (!(/** @type {Element} */ (e.target)).closest('button')) closeToast(t); });
    // (a message raised over a layer takes no press for its first 300 ms, its action's included: the layer's foot may rise under a finger. The press
    // is swallowed, not passed through, which would close a dialog by its backdrop)
    if (layerOpen()) {
      t.setAttribute('data-fresh', '');
      t.addEventListener('click', (e) => { if (t.hasAttribute('data-fresh')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
      setTimeout(() => t.removeAttribute('data-fresh'), TOAST_FRESH_MS);
    }
    host.append(t);
    // (a phone's message picks its rows on the next frame: its caller may still add a button, as undoToast's Show alone)
    if (rt.contains('ph')) {
      requestAnimationFrame(() => fitToastRows(t));
      // (the rows follow the message's width as it changes through a turn of the phone or a sheet opening: measured again, once per width, the one toastFitW holds; the observer goes with the message's element, which nothing else holds)
      try {
        new ResizeObserver(() => { if (t.clientWidth && t.clientWidth !== toastFitW.get(t)) requestAnimationFrame(() => fitToastRows(t)); }).observe(t);
      } catch (e) { /* no ResizeObserver */ }
    }
    if (o && o.fit && !rt.contains('ph')) {
      requestAnimationFrame(() => fitToastButtons(t));
      try { new ResizeObserver(() => { if (t.clientWidth && t.clientWidth !== toastFitW.get(t)) requestAnimationFrame(() => fitToastButtons(t)); }).observe(t); } catch (e) { /* no ResizeObserver */ }
    }
    if (sticky) return t;
    let left = (o && o.ms) || (actionLabel ? 6000 : 4000), t0 = performance.now(), timer = 0, held = 0, covered = false;
    const hold = (d) => { held += d; if (held === 1 && d > 0) { clearTimeout(timer); left -= performance.now() - t0; } else if (held === 0) run(Math.max(800, left)); };
    // (a layer over the message holds its time as the pointer does, and lets it go when it leaves)
    const cover = (c) => { if (c !== covered) { covered = c; hold(c ? 1 : -1); } };
    const run = (ms) => { t0 = performance.now(); timer = setTimeout(() => { if (toastCovered(t)) cover(true); else closeToast(t); }, ms); };
    run(left);
    const watch = setInterval(() => { if (!t.isConnected || t.classList.contains('toast-out')) clearInterval(watch); else { cover(toastCovered(t)); toastYield(); syncToastLive(); } }, TOAST_COVER_MS);   // (a dialog that builds, resizes or closes under a message is judged again)
    // a touch that drags the message down dismisses it past 32 px, and lets it back otherwise
    t.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !e.isPrimary || /** @type {Element} */ (e.target).closest('button')) return;
      const y0 = e.clientY, id = e.pointerId;
      let dy = 0;
      hold(1); t.setPointerCapture(id);
      const move = (m) => { if (m.pointerId !== id) return; dy = Math.max(0, m.clientY - y0); t.style.setProperty('--drag', dy + 'px'); t.style.translate = '0 var(--drag)'; };
      const end = (u) => {
        if (u.pointerId !== id) return;
        t.removeEventListener('pointermove', move); t.removeEventListener('pointerup', end); t.removeEventListener('pointercancel', end);
        t.style.removeProperty('translate');
        hold(-1);
        // (a drag is no press: the click that follows it does not reach the host's press-to-dismiss)
        if (dy > TOAST_DRAG_NO_PRESS_PX) { const eat = (c) => c.stopPropagation(); t.addEventListener('click', eat, true); setTimeout(() => t.removeEventListener('click', eat, true), TOAST_CLICK_EAT_MS); }
        if (u.type === 'pointerup' && dy >= TOAST_DRAG_DISMISS_PX) closeToast(t); else t.style.removeProperty('--drag');
      };
      t.addEventListener('pointermove', move); t.addEventListener('pointerup', end); t.addEventListener('pointercancel', end);
    });
    t.addEventListener('pointerenter', () => hold(1));
    t.addEventListener('pointerleave', () => hold(-1));
    t.addEventListener('focusin', () => hold(1));
    t.addEventListener('focusout', () => hold(-1));
    return t;
  }
  // what the examples and the guide (src/examples.js) need from the app: its functions and constants, and the state
  // they reassign as getters (and setters for the state they write)
  function examplesApi() {
    return {
      EX, TeX, applyLayout, armOutside, blankState, chainRebuilt, buildShapeList, cauchyCache, closePalette,
      commit, drawScene, dropAllGPU, dropShapeGPU, exLabelSync, exThumbs, exWait, fitPane, focusBack,
      focusKey, markOpener, morph, nSteps, newShape, onPaneResize, placePop, popOpenedFrom, rebuild,
      setFocus, setSel, setState, snd, sndIsSong, sndPieceHint, sndPlayPiece, sndPtsKey, sndStopPlay, stageMap, touchUI,
      undoToast, viewBox, viewMem, pushShape, pushStep, pushTarget, setShapes, setSteps, setTargets, setParams,
      setOpt, setDeform,
      tourOn: (ev, f) => tourApi.on(ev, f),
      get S() { return S; },
      get TH() { return TH; },
      get clipWin() { return clipWin; }, set clipWin(v) { clipWin = v; },
      get currentExample() { return currentExample; }, set currentExample(v) { currentExample = v; },
      get exAt() { return exAt; }, set exAt(v) { exAt = v; },
      get exFitKey() { return exFitKey; }, set exFitKey(v) { exFitKey = v; },
      get hi() { return hi; },
      get hoverShape() { return hoverShape; }, set hoverShape(v) { hoverShape = v; },
      get paneL() { return paneL; },
      get popEl() { return popEl; }, set popEl(v) { popEl = v; },
      get selected() { return selected; }, set selected(v) { selected = v; },
      get sideDraw() { return sideDraw; }, set sideDraw(v) { sideDraw = v; },
    };
  }
  // the app calls the module by plain function names (as untyped calls: their types stay the module's own)
  const EXM = /** @type {any} */ (Examples);
  function exFitTo(...args) { return EXM.exFitTo(...args); }
  function exOk(...args) { return EXM.exOk(...args); }
  function firstExample(...args) { return EXM.firstExample(...args); }
  // (opening an example discards the chain of the scene on the page: its programs, cached evaluations and caches are freed)
  function loadExample(...args) {
    redoChains.clear();
    if (GLR.ok) GLR.discardChains();
    svDiscardCaches();
    return EXM.loadExample(...args);
  }
  function retryExampleThumbs(...args) { return EXM.retryExampleThumbs(...args); }
  function openGallery(...args) { return EXM.openGallery(...args); }
  function openGuide(...args) { return EXM.openGuide(...args); }

