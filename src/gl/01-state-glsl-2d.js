  let canvas = null, gl = null, ok = false, lost = false;
  // the current chain version and recent earlier ones: {key, info, data, hash, sigs}
  let cur = { key: '__none__', info: null, data: new Float32Array(4), hash: '', sigs: [] };
  const hist = [];
  const progs = new Map(); // `${name}|${key}` -> {name, key, ch, state: 'pending'|'ready'|'error', p, loc, error, used}
  let lastError = '';
  let chainRefused = '';   // why the build refused the current chain (a message, '' when it was accepted): no earlier version draws in its place
  let maxTex = 4096;
  let pcExt = null;        // KHR_parallel_shader_compile
  let rtOK = false;        // EXT_color_buffer_float: map caches are drawn into their RG32F texture (tfEntry)
  let swiftShader = false; // the renderer is SwiftShader (its shader compiler, Subzero, links a loop around the chain slowly)
  let syncDepth = 0;       // > 0: chain programs are waited for (tests)
  let syncFwd = 0;         // > 0: chain and static programs are waited for, inverse ones as before (exports)
  // side mode (GLR.side): setChain and the draws use a chain that is not the user's (example thumbnails) without
  // touching cur or hist; side = the saved {cur} while it lasts
  let sideMode = false, side = null;
  const sideChs = new Map();
  let frameErr = '', framePending = false;
  // the most terms past the GPU's budget that a finite sum takes in a step the frame's chain draws apply (GLChain
  // stepTerms; 0: none), since the last begin or viewport: what they draw has no value there, frameStatus().over
  let frameOver = 0;
  // the Landscape's refinement is still to come: the frame was drawn without it and a redraw follows (rfPoll, rfLater,
  // settled, sheetRF)
  let frameRefining = false;
  // the programs of the current chain that a draw drew a stand-in for (an earlier version, the deformation's start, or
  // nothing), program id -> chain key, until each lands, fails or is dropped: frameStatus().waiting, over every pane of
  // the frame (pending is only the last begin's or viewport's: the Sphere view draws two panes); frameCompiling: since
  // the last begin or viewport (pending also holds a ready program's deferred first draw, which is no compile)
  const waitOn = new Map();
  let frameCompiling = false;
  function standIn(id) { if (!sideMode && id) { waitOn.set(id, cur.key); frameCompiling = true; } }
  function waitingNow() {
    const mk = sideMode && side ? side.cur.key : cur.key;   // (in GLR.side mode, cur is the side chain's: the main chain's waits stay)
    for (const [id, k] of waitOn) { const e = progs.get(id); if (!e || e.state !== 'pending' || k !== mk) waitOn.delete(id); }
    return waitOn.size > 0;
  }
  const live = new Set(); // resources that may hold map caches (freed on context loss)

  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function hexRGB(hex) {
    const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(hex).trim());
    const v = m ? parseInt(m[1], 16) : 0x888888;
    return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255];
  }
  // accepts [r,g,b] floats or '#rrggbb'
  const col3 = (c, def) => (c == null ? (typeof def === 'string' ? hexRGB(def) : def) : (typeof c === 'string' ? hexRGB(c) : c));
  const lin1 = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const toLin3 = (c) => [lin1(c[0]), lin1(c[1]), lin1(c[2])];
  const lum = (c) => 0.2126 * lin1(c[0]) + 0.7152 * lin1(c[1]) + 0.0722 * lin1(c[2]);

  // ---------------- GLSL sources ----------------
  const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
#define PI 3.141592653589793
#define TAU 6.283185307179586
`;
  // The map of a draw (uMode): 0 stages a..b (chainRange), 1 the natural homotopy of step uHi at uT, 2 the straight
  // line from stage a to stage b at uT, 3 the natural homotopies of the steps in (a, b] all at once at uT
  // (chainHomAll: H_t = h_{b,t} o ... o h_{a+1,t}; never across a d/dz). s is the point of the source plane: stage a for mode 0, else stage uBase
  // (map.base; 0, the z-plane, by default).
  // A chain with d/dz steps (GLChain's chainStage / chainIsDeriv): stage maps G_k are functions of z, a d/dz step
  // has no homotopy of its own, so mode 1 at a d/dz step mixes G_(hi-1)(s) and G_hi(s), and mode 2 takes G_b(s)
  // when a d/dz step lies in (a, b] (chainRange from a > 0 cannot cross one).
  // (deformation range, notes/deform-range/SPEC.md 4: modes 1 and 3 may carry a post, the steps (uB, uPost] after
  // the bracket in full, maps only by the d/dz rule; none when uPost <= uB. Every homotopy is the identity at t <= 0:
  // H_0 = post o pre exactly. ?: evaluates only the chosen operand, so t = 0 costs no homotopy.)
  // The mode is compiled in (uMode a constant, mapPoint only that mode's body; getProg keeps one program per mode a
  // draw uses): ANGLE's Direct3D 11 back end (Windows) inlines every call and D3DCompile's time grows much faster than
  // the code, so the four modes in one program (seven copies of the chain) took 26-42 s to compile for exp then
  // Mobius on an Iris Xe, its mode 0 alone 0.3 s. A view that does not deform never compiles the homotopies.
  const POST_OF = `
vec2 postOf(vec2 w) { return uPost > uB ? chainRange(w, uB, uPost) : w; }
`;
  // modes 1-3 of a chain without d/dz (every chain but those, hasStages): one walk of the chain, k = 1..n, each step through one call of
  // chainAt (or chainStep): FXC inlines every call, and the bodies below as chainRange + chainHom + postOf carried a
  // copy of every step per call (6 to 8 per program, 17 with paths built of others). The same steps in the same order:
  // mode 1 (base, hi) in full, hi along its path at t (none at t <= 0), then the post (b, post] in full (hi <= b
  // whenever there is a post); mode 3 (base, a] in full, (a, b] along their paths, the post; mode 2 the stages a and
  // b, each from base (homrange.ts's lerp of the two; base <= a). The bound is one no compiler can know (uNoUnroll,
  // LIB), so the walk stays a loop.
  const WALK = (n, how, t = 'uT') => `vec2 z = s;
  for (int k = 1; k < max(${n + 1}, uNoUnroll); k++) {
    int how = ${how};
    z = chainAt(k, z, ${t}, how);
  }
  return z;`;
  const POST = '(uPost > uB && k > uB && k <= uPost) ? 1 : 0';
  const MAP_PLAIN = [
    () => 'return chainRange(s, uA, uB);',
    (n) => WALK(n, `k <= uBase ? 0 : k < uHi ? 1 : k == uHi ? (uT <= 0.0 ? 0 : 2) : ${POST}`),
    (n) => `vec2 z = s, z0 = s, z1 = s;
  for (int k = 1; k < max(${n + 1}, uNoUnroll); k++) {
    if (k > uBase && k <= max(uA, uB)) z = chainStep(k, z);
    if (k == uA) z0 = z;
    if (k == uB) z1 = z;
  }
  return mix(z0, z1, uT);`,
    (n) => WALK(n, `k <= uBase ? 0 : k <= uA ? 1 : k <= uB ? (stepT(k) <= 0.0 ? 0 : 2) : ${POST}`, 'stepT(k)'),
  ];
  const MAP_STAGE = [
    () => 'return chainRange(s, uA, uB);',
    () => glsl`vec2 z = chainRange(s, uBase, uHi - 1);
  // (a d/dz focus has the z-plane on the left; the line's ends are exact, as homrange.ts lerpE)
  if (chainIsDeriv(uHi)) return postOf(uT <= 0.0 ? z : uT >= 1.0 ? chainStage(uHi, s) : mix(z, chainStage(uHi, s), uT));
  return postOf(uT <= 0.0 ? z : chainHom(uHi, z, uT));`,
    () => `vec2 z0 = chainRange(s, uBase, uA);
  vec2 z1 = uA > 0 && derivIn(uA, uB) ? chainStage(uB, s) : chainRange(z0, uA, uB);
  return mix(z0, z1, uT);`,
    // (chainHomAll's walk, each step at its own time)
    (n) => `vec2 z = chainRange(s, uBase, uA);
  if (uT <= 0.0) return postOf(z);
  for (int k = 1; k <= ${n}; k++) {
    if (k > uB) break;
    if (k > uA) z = chainHom(k, z, stepT(k));
  }
  return postOf(z);`,
  ];
  // mode 3's time of each step k at uT: clamp(a uT - b, 0, 1) for uStepT[k] = (a, b), homrange.ts stepTime (the draw sets
  // (1, 0), uT itself, for a step with no time of its own: GLR.use)
  const STEP_T = (n) => `uniform vec2 uStepT[${n + 1}];
float stepT(int k) { vec2 m = uStepT[min(k, ${n})]; return clamp(uT * m.x - m.y, 0.0, 1.0); }
`;
  const DERIV_IN = (n) => `
bool derivIn(int a, int b) {
  for (int k = 1; k <= ${Math.max(1, n)}; k++) { if (k > b) break; if (k > a && chainIsDeriv(k)) return true; }
  return false;
}
`;
  // (MAP_STAGE for a chain with a d/dz step only: every chain has chainStage and chainIsDeriv, which without one are
  // chainRange and false, and there MAP_STAGE's bodies are MAP_PLAIN's)
  const hasStages = (info) => !!info && /\bchainStage\b/.test(info.source || '') && /\bchainIsDeriv\b/.test(info.source || '')
    && !/bool chainIsDeriv\(int k\) \{\s*return false;/.test(info.source || '');
  const hasSheets = (info) => !!info && /\bchainSheetRange\b/.test(info.source || '');
  // the map mode a program is compiled for: 1, 2, 3 as in mapPoint, anything else the plain chain (0)
  const modeOf = (map) => { const m = (map && map.mode) || 0; return m === 1 || m === 2 || m === 3 ? m : 0; };
  const MAP = (info, mode) => {
    const st = hasStages(info), n = Math.max(1, sigsOf(info.key).length);
    return glsl`
const int uMode = ${mode}; uniform int uA; uniform int uB; uniform int uHi; uniform float uT; uniform int uBase; uniform int uPost;
${mode === 1 || mode === 3 ? POST_OF : ''}${st && mode === 2 ? DERIV_IN(sigsOf(info.key).length) : ''}${mode === 3 ? STEP_T(n) : ''}
vec2 mapPoint(vec2 s) {
  ${st ? MAP_STAGE[mode](n) : MAP_PLAIN[mode](n)}
}
// the plotted function of the color plot, landscape and phase sphere (derivatives are d/dz steps of the chain)
vec2 mapF(vec2 z) { return mapPoint(z); }
`;
  };
  // identical to GLChain.LIB's cfin, for programs that do not include the chain
  const FIN = `
bool cfin(vec2 w) {
  if (!(abs(w.x) < 1e30 && abs(w.y) < 1e30)) return false;
  vec2 s = w * 1e-20;
  return dot(s, s) < 1e20;
}
`;
  // fragment helpers (spec 6.3) and the OKLCH phase wheel (spec 6.8, one LUT fetch)
  const UTIL = glsl`
uniform sampler2D uLut;
vec3 toLin(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 wheel(float th, float L) {
  float v = (0.5 + 31.0 * clamp((L - 0.05) / 0.93, 0.0, 1.0)) / 32.0;
  return textureLod(uLut, vec2(th * (1.0 / TAU), v), 0.0).rgb;
}
vec3 gray(float L) { return toSrgb(vec3(L * L * L)); }
float checker(vec2 p, vec2 w) {
  w = max(w, vec2(1e-7));
  vec2 i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}
// lines at integer x, px device pixels wide; w = fwidth(x)
float iso(float x, float w, float px) { float d = abs(fract(x + 0.5) - 0.5) / max(w, 1e-6); return 1.0 - smoothstep(0.5 * px - 0.5, 0.5 * px + 0.6, d); }
// the grey no-value hatch (a value that is NaN, or unresolved) at a pixel fc of the pane's framebuffer: #7F7F7F with
// 45 degree lines of #6A6A6A, 6 css px apart at dpr
vec3 nanHatch(vec2 fc, float dpr) {
  float h = (fc.x + fc.y) * 0.70710678 / (6.0 * dpr);
  return mix(vec3(0.49804), vec3(0.41569), iso(h, 1.0 / (6.0 * dpr), dpr));
}
// the single line x = 0
float iso0(float x, float w, float px) { float d = abs(x) / max(w, 1e-30); return 1.0 - smoothstep(0.5 * px - 0.5, 0.5 * px + 0.6, d); }
// the |w| = 1 line (ln |w| = 0) at lr = ln |w|, footprint flr, faded out as flr falls from 4e-6 to 1e-6, where w's own
// rounding would place its pixels at random (w = (e^z - 1)/(e^z + 1) at |Re z| > 10). rim (uRim) in [0, 1]: that share of the way
// outside it to its inner half-strength edge on it (a glide's colour whose range's rim it is, which no point inside the rim
// draws: the rim's pixel, half covered, keeps the line's half); in [-1, 0): at opacity 1 + rim
float iso0lr(float lr, float flr, float px, float rim) { return min(1.0 + rim, 1.0) * iso0(lr - max(rim, 0.0) * (0.5 * px + 0.05) * flr, flr, px) * smoothstep(1e-6, 4e-6, flr); }
float moire(vec2 w) { return smoothstep(0.18, 0.45, max(w.x, w.y)); }
// isolines fade out where they would be denser than 3 px
float dfade(float w) { return 1.0 - smoothstep(0.15, 0.35, w); }
// the modulus lines' and saw's weight at ln |w| = lr: 0 at |w| = 1e-35 (CX_KEEP's floor, where a colour program holds |w|) up to 1 at 1e-31,
// and 1 down to 0 from 1e34 to just under 3e38 (dcolor's clamp: past it ln |w| is constant, and the saw would stand at one phase, off its
// mean; the weight is 0 in the clamp); each end fades over about four decades instead of stopping on an edge
float modWeight(float lr) { return smoothstep(${GLSLRoots.KEEP_LN.FLOOR}, ${GLSLRoots.KEEP_LN.FADE}, lr) * (1.0 - smoothstep(78.287893, 88.5968, lr)); }
float Gsaw(float x) { float f = fract(x); return 0.5 * floor(x) + 0.5 * f * f; }
float sawAA(float x, float w) { w = max(w, 1e-5); return (Gsaw(x + 0.5 * w) - Gsaw(x - 0.5 * w)) / w; }
float argWidth(vec2 z) { return min(fwidth(atan(z.y, z.x)), fwidth(atan(-z.y, -z.x))); }
float wabs(vec2 w) {
  float m = max(abs(w.x), abs(w.y));
  if (!(m > 0.0)) return 0.0;
  if (m > 1e18 || m < 1e-18) return m * length(w / m);
  return length(w);
}
// arg w in [-pi, pi], 0 at w = 0. A zero imaginary part is answered here, 0 or pi by the real part's sign, whatever the zero's
// sign: a driver's atan(y, x) may read -0 as a negative y (SwiftShader gives pi for atan(-0, x > 0)), and the colour on the
// real axis must not depend on which zero the arithmetic left there
float wang(vec2 w) { return w.y == 0.0 ? (w.x < 0.0 ? PI : 0.0) : atan(w.y, w.x); }
`;
  // The colour near float32's floor. A component of w under the least normal, 1.1755e-38, is flushed, so within a decade above it
  // the argument is off by at most asin(HUE_ERR / |w|): each component of a product is a difference of two products, each flushed
  // under 1.1755e-38, so a component is off by 2.35e-38 and w by HUE_ERR = 3.3e-38 (the frames measured reach 2.7e-38). Where w is 0
  // the colour is arg 0's. Two parts keep a wrong argument from being drawn:
  // - dcolorAt gives arg w's footprint that error (at most 6.3 radians, the whole circle), so the phase saw and the phase lines
  //   filter away where the argument is not known and come in as |w| grows;
  // - pwheelF takes the style's wheel colours (dcolorAt's p0, p1 and Grid's last, and the 3D albedo's) to the colour the palette has
  //   with no argument at the style's lightness: the grey of that lightness for the wheel, pm (the Arb palette's colour over the
  //   whole circle) shaded as pwheel shades pb for the others. Where the argument is unknown the colour is one tone, not the luma of
  //   a wrong hue; the style's lines and modulus shading, which do not read the argument, stay. Modulus's wheel colour has weight 0
  //   where |w| is that small, so it is not faded.
  // - arbc gives an Arb palette's colour as a triangle mean about the argument, of half-width twice the error (argFoot at 2): the
  //   quantized argument lies within one error of the true one, and the triangle's support is wider than that interval, as the steps
  //   of a palette that draws the argument as luma, arbPhase, are then ramps (no pair of pixels over 16 levels apart where the fade
  //   has not yet taken the colour; with a half-width of one error, 51 pairs are left).
  // The weight of the hue (hueW) is a smoothstep over ln |w| from HUE_FADE.LO to HUE_FADE.HI, squared, a width of ln 4. It is under
  // a half where the argument can be off by more than the bar HUE_BAR_DEG: the half point of the square is at 0.642 of the width, so
  // at |w| = HUE_ERR / sin(bar), and the band follows from the bar alone (10 degrees: 7.8e-38 to 3.1e-37). A w that is NaN or
  // infinite keeps dcolorAt's colour (the no-value hatch, the infinity's grey), which is not a function of the argument. Kept
  // arguments (CX_KEEP's stand-ins, from 1e-35) are above the band, so their colours stay.
  const HUE_BAR_DEG = 10, HUE_ERR_ABS = 3.3e-38;
  const HUE_FADE = (() => {
    const lo = HUE_ERR_ABS / Math.sin(HUE_BAR_DEG * Math.PI / 180) / 4 ** 0.642;
    return { ERR: HUE_ERR_ABS.toExponential(2), LO: Math.log(lo).toFixed(4), HI: Math.log(4 * lo).toFixed(4) };
  })();
  // domain coloring styles (spec 6.8); needs UTIL. Phase colors (issue 8, src/palette.ts): uPal is the chosen
  // palette's index in Palette.LIST, 0 the wheel; an Arb palette is baked in uPalT (Palette.bakeLevels, level 0): column i is
  // arg 2pi i / W, row j is 1 - 1/(1 + |w|^0.2) = j / (H - 1)
  const DCOLOR = glsl`
uniform int uStyle; uniform float uSectors; uniform float uGrid; uniform vec3 uPlane; uniform vec3 uInk; uniform float uDark; uniform float uDpr; uniform float uRim;
uniform int uPal; uniform highp sampler3D uPalT;
// the Arb palette's color of w (arg th, ln|w| = lr) averaged over the argument's footprint fa (radians, a triangle's half-width): one trilinear fetch of
// Palette.bakeLevels' 3-D texture at the level whose triangle half-width is fa (fa = 0 is the texel itself)
vec3 arbc(float th, float lr, float fa) {
  float m = 1.0 / (1.0 + exp(-0.2 * lr));
  float lv = clamp(log2(max(fa, 1e-9) * ${Palette.W / (2 * Math.PI)}), 0.0, ${Palette.LEVELS - 1}.0);
  return textureLod(uPalT, vec3(th * (1.0 / TAU) + ${0.5 / Palette.W}, (0.5 + ${Palette.H - 1}.0 * m) / ${Palette.H}.0, (lv + 0.5) / ${Palette.LEVELS}.0), 0.0).rgb;
}
// a style's wheel(th, L) in the chosen palette, ref the style's neutral lightness: the wheel itself, or the Arb color
// pb darkened below ref and lightened above it (Palette.shade)
vec3 pwheel(float th, float L, float ref, vec3 pb) {
  if (uPal == 0) return wheel(th, L);
  return L <= ref ? pb * (L / ref) : mix(pb, vec3(1.0), (L - ref) / (1.0 - ref));
}
// the weight of the hue of w's colour: a smoothstep over ln |w| squared, 1 above HUE_FADE's top and 0 under its bottom; 1 for a w that is NaN or infinite
float hueW(vec2 w, float r) {
  if (!(abs(w.x) < 3e38 && abs(w.y) < 3e38)) return 1.0;
  float t = smoothstep(${HUE_FADE.LO}, ${HUE_FADE.HI}, log(max(r, 1.2e-38)));
  return t * t;
}
// the footprint of arg w (radians): faw, the screen's, or k times the argument's quantization error near float32's floor, at most the whole circle
float argFoot(float faw, float r, float k) { return max(faw, min(k * ${HUE_FADE.ERR} / max(r, 1.9e-39), 6.3)); }
// pwheel, taken to its colour with no argument where the weight t of the hue is under 1: the grey of the lightness L for the wheel, pm
// (the Arb palette's colour at |w| 0 over the whole circle, arbc at the footprint 2 pi) shaded as pwheel shades pb for an Arb palette; the same
// for every pixel of a lightness, whatever its argument
vec3 pwheelF(float th, float L, float ref, vec3 pb, float t, vec3 pm) {
  vec3 c = pwheel(th, L, ref, pb);
  if (t >= 1.0) return c;
  return mix(uPal == 0 ? gray(L) : L <= ref ? pm * (L / ref) : mix(pm, vec3(1.0), (L - ref) / (1.0 - ref)), c, t);
}
vec3 dcolorAt(vec2 w, float r, float th, float lr, float flr, float faw, vec2 g, vec2 gw, vec2 fw0);
vec3 dcolor(vec2 w) {
  // every derivative first, in uniform control flow
  float r = wabs(w);
  float th = wang(w);
  float lr = log(clamp(r, 1e-37, 3e38));
  vec2 g = w / max(uGrid, 1e-30);
  return dcolorAt(w, r, th, lr, fwidth(lr), argWidth(w), g, fwidth(g), fwidth(w));
}
// the same colour with the footprints given: wx, wy, the change of w over one device pixel across and down
// (a colour taken where the screen's derivatives mean nothing, as for each sheet inside the inverse pass's walk);
// d ln w = dw / w gives the widths of ln |w| and arg w; formed as dw u / |w| with u = w / |w|, so that |w|^2 is never formed:
// it overflows float32 from |w| = 1.8e19 (a pulled-back strip's colour past e^45), where its footprints would be 0 and a
// colouring finer than a pixel unfiltered
vec3 dcolorD(vec2 w, vec2 wx, vec2 wy) {
  float r = wabs(w);
  float th = wang(w);
  float lr = log(clamp(r, 1e-37, 3e38));
  float rd = max(r, 1e-37);
  vec2 u = w / rd;
  vec2 lx = vec2(dot(wx, u), wx.y * u.x - wx.x * u.y) / rd, ly = vec2(dot(wy, u), wy.y * u.x - wy.x * u.y) / rd;
  vec2 fw0 = abs(wx) + abs(wy);
  // (a footprint that is not finite, a difference of images near float32's top, is a colouring filtered away whole: 1e30 fades every
  // line and saw out, where NaN would be a black pixel)
  float flr = abs(lx.x) + abs(ly.x), faw = abs(lx.y) + abs(ly.y);
  return dcolorAt(w, r, th, lr, flr < 1e30 ? flr : 1e30, faw < 1e30 ? faw : 1e30, w / max(uGrid, 1e-30), fw0 / max(uGrid, 1e-30), fw0);
}
// the colour itself, from w and its footprints (the change of a value over one device pixel, named with an f in front of the value's name):
// r = |w|, th = arg w, lr = ln |w| and flr its footprint, faw arg w's footprint, g = w / uGrid and gw its footprint,
// fw0 w's own; xm = lr / q and xp = th / q are the modulus and phase in sectors of q = tau / uSectors, fm and fp their
// footprints. The styles share the call sites of their wheel colours (pwheel) and of the isolines whose widths scale
// with uDpr (iso * dfade), each call's arguments chosen by the style: a shader compiler inlines every call. (No loop
// over the calls: on a software renderer such a loop costs a cheap inverse draw about a fifth of its time)
vec3 dcolorAt(vec2 w, float r, float th, float lr, float flr, float faw, vec2 g, vec2 gw, vec2 fw0) {
  float q = TAU / max(uSectors, 1.0);
  float xm = lr / q, fm = flr / q;
  float xp = th / q, fp = argFoot(faw, r, 1.0) / q;
  float kf = modWeight(lr);
  vec3 pb = uPal == 0 ? vec3(0.0) : arbc(th, lr, argFoot(faw, r, 2.0));
  if (!(abs(w.x) < 3e38 && abs(w.y) < 3e38)) {
    if (abs(w.x) > 3e38 || abs(w.y) > 3e38) return vec3(0.96078);  // +-infinity: #F5F5F5
    return nanHatch(gl_FragCoord.xy, uDpr);  // NaN: the no-value hatch
  }
  float tf = hueW(w, r);
  vec3 pm = tf < 1.0 && uPal != 0 ? arbc(0.0, -86.0, 6.3) : vec3(0.0);
  bool phase = uStyle == 2, classic = uStyle == 1, contours = uStyle == 4, grid = uStyle == 3, tiles = !(phase || classic || contours || grid);
  // L: the lightness of Modulus's (classic) and the Tiles' wheel colour; ref: the neutral lightness of the style's (pwheel)
  float L = 0.75, ref = 0.75, u = 0.0;
  if (classic) { u = (2.0 / PI) * atan(r); L = 0.08 + 0.88 * u; ref = 0.52; }
  if (tiles) {
    float sm = sawAA(xm, fm), sp = sawAA(xp, fp);
    L = 0.62 + (1.0 - smoothstep(0.25, 0.6, max(fm, fp))) * (0.20 * kf * (sm - 0.5) + 0.07 * (sp - 0.5));
    ref = 0.62;
  }
  // the first wheel colour, every style's (Modulus's with the phase-only Arb palette alone, uPal 2: the wheel's Modulus
  // mixes its own, the other Arb palettes carry |F| themselves)
  vec3 p0 = classic && uPal != 2 ? (tf < 1.0 ? mix(pm, pb, tf) : pb) : pwheelF(th, grid ? 0.90 : L, ref, pb, tf, pm);
  if (phase) return p0;   // Phase
  if (classic) {        // Modulus (classic): zeros black, poles white
    vec3 c = uPal == 0 ? mix(gray(L), wheel(th, L), min(1.0, 5.2 * u * (1.0 - u))) : p0;
    float l2 = lr * 1.4426950408889634, f2 = flr * 1.4426950408889634;
    return mix(c, vec3(0.0), 0.15 * kf * iso(l2, f2, 1.0) * dfade(f2));
  }
  if (tiles) return mix(p0, vec3(1.0), 0.6 * iso0lr(lr, flr, 1.25, uRim));   // Tiles (enhanced): conformal squares, modulus x e^(2pi/n) and phase 2pi/n per tile
  // Contours and Grid share the call sites of their isolines (widths in uDpr) and of their second wheel colour p1. Contours:
  // the modulus and phase isolines a0, a1 and the line |w| = 1, e0 (iso0lr's terms, with rim uRim, on Grid's iso0 site); Grid:
  // the coordinate net at g (a0, a1) and the real axis e0, then (below) the net at g / 5 and the imaginary axis
  float a0 = (contours ? 0.5 * kf : 1.0) * iso(grid ? g.x : xm, grid ? gw.x : fm, uDpr) * dfade(grid ? gw.x : fm);
  float a1 = iso(grid ? g.y : xp, grid ? gw.y : fp, (grid ? 1.0 : 1.25) * uDpr) * dfade(grid ? gw.y : fp);
  float e0 = (grid ? 1.0 : min(1.0 + uRim, 1.0)) * iso0(grid ? w.x : lr - max(uRim, 0.0) * (0.5 * (1.75 * uDpr) + 0.05) * flr, grid ? fw0.x : flr, 1.75 * uDpr) * (grid ? 1.0 : smoothstep(1e-6, 4e-6, flr));
  vec3 p1 = pwheelF(th, grid ? 0.45 : uDark > 0.5 ? 0.80 : 0.55, 0.75, pb, tf, pm);
  if (contours) return mix(mix(mix(mix(uPlane, p0, 0.12), uInk, a0), p1, a1), uInk, e0);   // Contours; below, Grid: the pullback of the image's coordinate net
  float l5 = max(iso(g.x / 5.0, gw.x / 5.0, 1.75 * uDpr) * dfade(gw.x / 5.0), iso(g.y / 5.0, gw.y / 5.0, 1.75 * uDpr) * dfade(gw.y / 5.0));
  return mix(mix(mix(p0, uPlane, 0.35), p1, 0.85 * max(a0, a1)), pwheelF(th, 0.30, 0.75, pb, tf, pm), max(l5, max(e0, iso0(w.y, fw0.y, 1.75 * uDpr))));
}
`;
  // fixed-in-world light rig (spec 6.9), all in linear light
  const SHADE = glsl`
uniform vec3 uKeyDir; uniform vec3 uFillDir; uniform vec3 uSky; uniform vec3 uGround;
uniform float uSpecK; uniform float uSpecE; uniform float uRimK;
vec3 shade(vec3 alb, vec3 n, vec3 v, float ao) {
  float s = 1.0;
  if (dot(n, v) < 0.0) { n = -n; s = 0.6; }   // back faces: flipped normal at 0.6
  float ndl = max(dot(n, uKeyDir), 0.0);
  vec3 light = vec3(0.80 * ndl * (0.5 + 0.5 * ao));
  light += 0.18 * uSky * max(dot(n, uFillDir), 0.0);
  light += mix(uGround, uSky, 0.5 + 0.5 * n.z) * (0.40 * ao);
  vec3 c = alb * light;
  vec3 h = normalize(uKeyDir + v);
  c += uSpecK * pow(max(dot(n, h), 0.0), uSpecE) * step(1e-4, ndl);
  c += uRimK * pow(1.0 - max(dot(n, v), 0.0), 3.0) * uSky;
  return c * s;
}
`;
  // The globe's light, in place of SHADE in every program that draws on the sphere (the globe, its phase
  // portrait, the lifted and pre-mapped regions, the inverse pass), with the same shade() so their bodies are shared.
  // On the sphere the colour is the data (arg F and |F|, a shape's fill) and a sphere has no up, so turning it must not
  // change how readable a region is: the key light follows the camera (uKeyDir, a little above and to the left of the
  // eye: globeLight in 06-draws-3d.js), the ambient is even (no sky and ground), the highlight is small and weak, and
  // the limb darkens by at most 15 % for roundness. The face we look at shows its colour at about full strength, the
  // limb away from the key at about 0.68 of it (linear light), from every side. ao is unused (no occlusion on a ball).
  const SHADE_GLOBE = glsl`
uniform vec3 uKeyDir;
vec3 shade(vec3 alb, vec3 n, vec3 v, float ao) {
  float s = 1.0;
  if (dot(n, v) < 0.0) { n = -n; s = 0.6; }   // back faces: flipped normal at 0.6
  float ndl = max(dot(n, uKeyDir), 0.0);
  float e = 1.0 - max(dot(n, v), 0.0);
  vec3 c = alb * ((0.80 + 0.22 * ndl) * (1.0 - 0.15 * e * e));
  vec3 h = normalize(uKeyDir + v);
  c += 0.05 * pow(max(dot(n, h), 0.0), 96.0);
  return c * s;
}
`;
  const FADE = `
uniform vec4 uFade; uniform int uFadeMode; uniform float uFadeW;
float fadeOf(vec2 s) {
  if (uFadeMode == 1) {
    float d = min(min(s.x - uFade.x, uFade.z - s.x), min(s.y - uFade.y, uFade.w - s.y));
    return smoothstep(0.0, uFadeW, d);
  }
  if (uFadeMode == 2) return smoothstep(0.0, uFadeW, uFade.z - length(s - uFade.xy));
  return 1.0;
}
`;
  // The conjugate lift (notes/ui-design/panels.md 9.0): P(z) = (2x, -2y, |z|^2 - 1) / (|z|^2 + 1), 0 at the south pole,
  // infinity at the north pole. Seen from outside through the right-handed camera it keeps the plane's orientation
  // (the plain lift (2x, 2y, ...) drew every globe as a mirror image: a half-plane on the wrong side of its arrow, the
  // Tiles F reversed). Its inverse is w = (P.x - i P.y) / (1 - P.z) = 1 / ((P.x + i P.y) / (1 + P.z)). Every place a
  // point meets the sphere uses it: this lift, the globe shaders' inverses, and app.js (picking, marks, labels).
  const LIFT = `
vec3 lift(vec2 w) {
  float q = dot(w, w);
  vec2 c = vec2(w.x, -w.y);
  if (q > 1.0) { float iq = 1.0 / q; return vec3(2.0 * c * iq, 1.0 - iq) / (1.0 + iq); }
  return vec3(2.0 * c, q - 1.0) / (q + 1.0);
}
`;
  // source points arrive relative to the resource origin O = uOrgHi + uOrgLo (a float64 split in two floats)
  const SRC = `
uniform vec2 uOrgHi; uniform vec2 uOrgLo;
vec2 srcOf(vec2 l) { return uOrgHi + (l + uOrgLo); }
`;
  // where the mapped value of a template point comes from: 'tex' the cached texture, 'chain' the chain at O + l,
  // 'local' the identity in local coordinates (2D identity views), 'abs' the identity in absolute coordinates
  const FETCH = (mode) => (mode === 'tex' ? `
uniform highp sampler2D uW; uniform int uTexW; uniform int uP;
vec2 W(float k, vec2 s) { int i = gl_InstanceID * uP + int(k + 0.5); return texelFetch(uW, ivec2(i % uTexW, i / uTexW), 0).xy; }
` : `
vec2 mapL(vec2 l) { return ${mode === 'chain' ? 'mapPoint(srcOf(l))' : mode === 'abs' ? 'srcOf(l)' : 'l'}; }
vec2 W(float k, vec2 s) { return mapL(s); }
`);
  // A lattice point on an edge shared by two base triangles is computed by the same expression from both sides
  // (endpoints in a canonical order), so neighbouring sub-triangles meet without cracks at any zoom.
  const BARY = `
vec2 edgePt(vec2 P, vec2 Q, float t) {
  bool sw = Q.x < P.x || (Q.x == P.x && Q.y < P.y);
  vec2 a = sw ? Q : P, b = sw ? P : Q;
  float u = sw ? 1.0 - t : t;
  return u <= 0.0 ? a : (u >= 1.0 ? b : a + (b - a) * u);
}
vec2 bary(vec2 t) {
  if (t.y == 0.0) return edgePt(aAB.xy, aAB.zw, t.x);
  if (t.x == 0.0) return edgePt(aAB.xy, aC, t.y);
  if (t.x + t.y == 1.0) return edgePt(aAB.zw, aC, t.y);
  return aAB.xy + (aAB.zw - aAB.xy) * t.x + (aC - aAB.xy) * t.y;
}
`;
  // The midpoint test of a mapped sub-triangle, measured in a frame scaled to its largest coordinate (squared
  // lengths of values above ~1e19 overflow float32, which passed every triangle), with a few float32 ulps of slack
  // so tiny far-out triangles are not lost to rounding.
  const VALID = glsl`
float amax(vec2 v) { return max(abs(v.x), abs(v.y)); }
bool midOk(vec2 w0, vec2 w1, vec2 w2, vec2 wm) {
  float m = max(max(amax(w0), amax(w1)), max(amax(w2), amax(wm)));
  float k = m > 1e18 ? 1.0 / m : 1.0;
  vec2 a = w0 * k, b = w1 * k, c = w2 * k, d = wm * k;
  float e = max(max(length(b - a), length(c - b)), length(a - c));
  return length(d - (a + b + c) / 3.0) <= 0.2 * e + 1e-6 * m * k + 1e-30;
}
float len2(vec2 v) { float m = amax(v); return m > 1e18 ? m * length(v / m) : length(v); }
// the longest edge of the triangle a, b, c
float longest(vec2 a, vec2 b, vec2 c) { return max(max(len2(b - a), len2(c - b)), len2(a - c)); }
`;

  // ---------- 2D regions: instanced base triangles, each split into L^2 by a template ----------
  // fetch: 'tex' | 'chain' | 'local' (see FETCH); 'local' places the mesh by uRel = O - view centre
  // o (flat only, the steps view's carried colour): carry, the absolute source point vP for the fragment stage, the
  // sheet key as the depth (preKeyDepth, uKeyOn), and the triangle test of a colour mesh (also a triangle a few pixels
  // small whose middle strays, a fold of the map where two sheets meet, kept: uKPx; none longer than uKLim, 0.35 of
  // the pane, with a source corner past the key's window uKWin: a point the map sends far, a stretched cell past
  // clipWin whose triangle would cover the pane many times over and straddle a cut, where the preimage grids and the
  // outer ring draw instead; a triangle inside the window is drawn however long, so whether it is drawn does not depend
  // on the zoom); sheet, the places of each triangle continued from its centre's sheet (chainSheetHom), so a triangle
  // across a cut
  // of the deformation's path is continued, not torn and left out; clip (read only with sheet, whose side values it
  // uses), a cut a path's dom marks; own (with sheet, not clip), the place drawn at each vertex (vW) and whether its
  // triangle is torn across the cut (vTorn), which CARRY_MASK_FS reads, and the pass uKPass 1 for the triangle's part
  // past the cut; its position invariant, so the colour program and the mask program of one fill draw the same depth
  // at the same pixel (drawRegionCarry's depth pre-pass)
  // (cutKinds' clip): each vertex's side of it (vSide) for CARRY_FS's clip, and the pass uKPass 1 for the part of a
  // triangle past it (only the programs of a chain with such a cut: CARRY_FS's discard costs every fragment its early
  // depth test)
  // the chain on the sheets of the cell centre zc at the template point s, and its side value (a path's dom, cxs0_dom):
  // the fill's value at a point (REGION_VS's sheet option, FILL_PTS_VS)
  const ON_CENTRE = `vec2 onCentreSheet(vec2 zc, vec2 s, out float side) { vec2 w = chainSheetHom(zc, srcOf(s), uMode, uBase, uA, uHi, uB, uPost, uT, 0, 0); side = cxs0_dom; return w; }
`;
  // whether the cache's places c0..c2 (and cm, the centroid's) draw a triangle (the cached pass), or the fill takes it:
  // FILL_PTS_VS's cull, whose result the fill reads (FTon)
  const FILL_DRAWN = `bool fillDrawn(vec2 c0, vec2 c1, vec2 c2, vec2 cm, bool inW) {
  float ce = longest(c0, c1, c2);
  return cfin(c0) && cfin(c1) && cfin(c2) && cfin(cm) && (midOk(c0, c1, c2, cm) || ce < uKPx) && (ce < uKLim || inW);
}
`;
  // whether a triangle's source corners a, b, c all lie in the key's window uKWin (a zero window: none do)
  const IN_KWIN = `bool inKWin(vec2 a, vec2 b, vec2 c) {
  return uKWin.z > uKWin.x && all(greaterThanEqual(min(min(a, b), c), uKWin.xy)) && all(lessThanEqual(max(max(a, b), c), uKWin.zw));
}
`;
  // REGION_VS's points option (with sheet and 'tex', the fill): the fill's four centre-sheet values per sub-triangle
  // (corners 0..2, centroid 3) and their side values come from the fill's point pass (FILL_PTS_VS) in the RGBA32F
  // texture uFT, texel instance * uFTP + 4 * sub-triangle + k, and a sub-triangle is evaluated when that pass marked
  // it (.w of its texel 0). Its uKPass 1 pass: a clipped cut's evaluates its own places (on another centre); another
  // cut's reads the point pass's second run, bound in the first's place
  const FILL_PTS_FETCH = `uniform highp sampler2D uFT; uniform int uFTW; uniform int uFTP;
float FTon() { int i = gl_InstanceID * uFTP + (gl_VertexID / 3) * 4; return texelFetch(uFT, ivec2(i % uFTW, i / uFTW), 0).w; }
vec2 FT(int k, out float side) { int i = gl_InstanceID * uFTP + (gl_VertexID / 3) * 4 + k; vec4 v = texelFetch(uFT, ivec2(i % uFTW, i / uFTW), 0); side = v.z; return v.xy; }
`;
  const REGION_VS = (sphere, fetch, o = {}) => glsl`
layout(location = 0) in vec4 aTpl0;
layout(location = 1) in vec4 aTpl1;
layout(location = 6) in vec4 aIdx;
layout(location = 2) in vec4 aAB;
layout(location = 3) in vec2 aC;
layout(location = 4) in float aSkip;
out vec2 vSrc;
flat out float vJac;
${o.carry ? `${o.centre ? '' : 'centroid '}out vec2 vP;\n${o.centre ? '' : 'out vec2 vPk; out vec3 vB;\n'}flat out float vKErr; flat out float vKDz;\nflat out float vLipS; uniform vec4 uLipYield;\nuniform float uKPx; uniform float uKLim;\n${PRE_KEY_DECL}${IN_KWIN}` : ''}${o.sheet && o.clip ? 'out float vSide;\nflat out float vSideTol;\nuniform int uKPass;\n' : ''}${o.sheet && o.own ? 'invariant gl_Position;\nout vec2 vW;\nflat out float vWTol;\nflat out float vTorn;\nuniform int uKPass;\n' : ''}${sphere ? 'out vec3 vNor; out vec3 vPos;' : ''}
uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uRel; uniform vec2 uSrcOff;
uniform mat4 uMVP;
${SRC}
${FETCH(fetch)}
${LIFT}
${BARY}
${VALID}
${o.sheet ? ON_CENTRE : ''}${o.points ? FILL_PTS_FETCH : ''}void main() {
  vec2 s0 = bary(aTpl0.xy), s1 = bary(aTpl0.zw), s2 = bary(aTpl1.xy);
${o.sheet && fetch === 'tex' ? glsl`  // (the fill pass after the cached one, its places from the point pass (o.points): a triangle the cached places draw,
  // or a fix-up skips, is culled here (the point pass culled it, FTon), so only a triangle torn across a cut is drawn
  // on its centre's sheet)
  {
    if (aSkip > 0.5 || FTon() < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  }
` : ''}${o.sheet ? `  vec2 zc = srcOf((s0 + s1 + s2) / 3.0);
  float d0, d1, d2, dMid;
${o.points ? `  vec2 w0 = FT(0, d0), w1 = FT(1, d1), w2 = FT(2, d2);
  vec2 wm = FT(3, dMid);` : o.own ? glsl`  vec2 w0, w1, w2, wm;
  bool o0 = false, o1 = false, o2 = false;
  // (the four places evaluated at one place in the code, in a loop to the pass drawn: pass 1 re-centres on pass 0's
  // first vertex past the cut and evaluates them again, and the stage holds one copy of the chain, not two)
  for (int p = 0; p <= uKPass; p++) {
    if (p == 1) {
      if (!(o0 || o1 || o2)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      zc = srcOf(o0 ? s0 : (o1 ? s1 : s2));
    }
    w0 = onCentreSheet(zc, s0, d0); w1 = onCentreSheet(zc, s1, d1); w2 = onCentreSheet(zc, s2, d2);
    wm = onCentreSheet(zc, (s0 + s1 + s2) / 3.0, dMid);
    if (p == 0) {
      float te = uKPx + 0.25 * longest(w0, w1, w2);
      o0 = !(len2(w0 - W(aIdx.x, s0)) <= te); o1 = !(len2(w1 - W(aIdx.y, s1)) <= te); o2 = !(len2(w2 - W(aIdx.z, s2)) <= te);
    }
  }
  vTorn = o0 || o1 || o2 ? 1.0 : 0.0;` : `  vec2 w0 = onCentreSheet(zc, s0, d0), w1 = onCentreSheet(zc, s1, d1), w2 = onCentreSheet(zc, s2, d2);
  vec2 wm = onCentreSheet(zc, (s0 + s1 + s2) / 3.0, dMid);`}` : `  vec2 w0 = W(aIdx.x, s0), w1 = W(aIdx.y, s1), w2 = W(aIdx.z, s2);
  vec2 wm = W(aIdx.w, (s0 + s1 + s2) / 3.0);`}${o.sheet && o.clip ? glsl`
  // (uKPass 1: the triangle again, continued from a vertex past the cut, so its part on that vertex's side shows on
  // that vertex's branch; a triangle with no vertex past it is not drawn: a vertex whose side value is negative, the
  // part the pass 0 draw clipped)
  bool o0 = d0 < 0.0, o1 = d1 < 0.0, o2 = d2 < 0.0;
  if (uKPass == 1) {
    if (!(o0 || o1 || o2)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    zc = srcOf(o0 ? s0 : (o1 ? s1 : s2));
    w0 = onCentreSheet(zc, s0, d0); w1 = onCentreSheet(zc, s1, d1); w2 = onCentreSheet(zc, s2, d2);
    wm = onCentreSheet(zc, (s0 + s1 + s2) / 3.0, dMid);
  }
` : ''}${o.sheet && o.own && o.points ? glsl`
  // (torn: a vertex where the centre's sheet is not the map's own, the place continued from the centre off the map's
  // by more than the triangle's interpolation can be. Pass 1's places, re-centred on the first vertex past the cut,
  // come from the point pass's second run (uFT bound to it), which marks only the torn sub-triangles)
  float te = uKPx + 0.25 * longest(w0, w1, w2);
  bool o0 = !(len2(w0 - W(aIdx.x, s0)) <= te), o1 = !(len2(w1 - W(aIdx.y, s1)) <= te), o2 = !(len2(w2 - W(aIdx.z, s2)) <= te);
  vTorn = uKPass == 1 || o0 || o1 || o2 ? 1.0 : 0.0;
` : ''}  int c = int(aTpl1.z + 0.5);
  // pattern coordinates: the source point relative to a pattern-aligned origin near O (uSrcOff = O - Q)
  vSrc = (c == 0 ? s0 : (c == 1 ? s1 : s2)) + uSrcOff;
${o.carry ? glsl`  vP = srcOf(c == 0 ? s0 : (c == 1 ? s1 : s2));${o.centre ? '' : ' vPk = vP;' + CARRY_CENTRE_VS}
  // (the side of the cut's ray the triangle is on, by its corners' mean source point, srcOf's, the map that gives vP and so the
  // fragment's sa and the ray's own coordinates: a fragment past the triangle's chord reads its own source point on the far side
  // of the ray, so the meshes' yield to the strips (LIP_YIELD_AT) takes the lip from this)
  { vec2 zt = srcOf((s0 + s1 + s2) / 3.0); vLipS = uLipYield.x * zt.y - uLipYield.y * zt.x; }
  // (the sheet key's error across the triangle, for the resolve of ties (uKRes.x 2, PRE_KEY_RES): the fragment stage
  // interpolates the source point linearly across the triangle's places, that is it interpolates g = f^-1, whose error is
  // up to |g''| hw^2 / 8 = |f''| h^2 / (8 |f'|), h the longest source edge, at an edge's middle. f' is fitted to the edges;
  // f is analytic, so f'' is one complex number, which the centroid's place wm gives: off the corners' mean by
  // -f'' m2 / 2, m2 the mean of the corners' squared offsets from their mean (h^2 / 9 for the grid's right isosceles
  // triangles; kept to at least a twentieth of h^2, where a triangle near equilateral in z averages the term out). Near a
  // pole or a critical point of f the estimate grows. The error in units of s: the key's gradient (by differences, so
  // the key's own poles count) times that distance. vPk: vP at the pixel centre where vP is read at the centroid of
  // the covered samples, the point the key is read at (CARRY_FS, CARRY_MASK_FS): the resolve's pass 1 draws into a
  // target of one sample, pass 2 into the frame's, whose centroid lies up to half a pixel off the centre on a
  // triangle's edge, so a key read there is not the one pass 1 kept, and a partner, or the front sheet itself, falls
  // out of the bound. vB: CARRY_CENTRE_VS's, the colour's reads at the centre (03-carry-centre.js))
  vKErr = 0.0; vKDz = 0.0;
  if (uKRes.x == 2) {
    vec2 z0 = srcOf(s0), z1 = srcOf(s1), z2 = srcOf(s2), zb = (z0 + z1 + z2) / 3.0;
    vec2 a1 = z1 - z0, a2 = z2 - z0, b1 = w1 - w0, b2 = w2 - w0;
    vec2 fp = (vec2(b1.x * a1.x + b1.y * a1.y, b1.y * a1.x - b1.x * a1.y) + vec2(b2.x * a2.x + b2.y * a2.y, b2.y * a2.x - b2.x * a2.y)) / max(dot(a1, a1) + dot(a2, a2), 1e-30);
    vec2 d0 = z0 - zb, d1 = z1 - zb, d2 = z2 - zb;
    vec2 m2 = (vec2(d0.x * d0.x - d0.y * d0.y, 2.0 * d0.x * d0.y) + vec2(d1.x * d1.x - d1.y * d1.y, 2.0 * d1.x * d1.y) + vec2(d2.x * d2.x - d2.y * d2.y, 2.0 * d2.x * d2.y)) / 3.0;
    float h = longest(z0, z1, z2);
    float f2 = 2.0 * len2(wm - (w0 + w1 + w2) / 3.0) / max(len2(m2), 0.05 * h * h + 1e-30);
    // (the triangle's interpolation error, and the pixel by which pass 2's read of the key lies off the pass 1's, the view's
    // pixel, uKPx / 4, over |f'|: the mesh is not wrong by it, but a partner's key and source point are read at two places and
    // differ by that much)
    float dz = 0.125 * f2 * h * h / max(len2(fp), 1e-30) + 0.25 * uKPx / max(length(fp), 1e-15);
    // (a glide's frame, uMode past 0, marked by a negative vKDz: PRE_KEY_RES gives its partners the relative test too)
    vKDz = uMode != 0 ? -dz : dz;
    float t0, t1, t2, sb = preKeyS(zb, t0);
    vKErr = length(vec2(preKeyS(zb + vec2(dz, 0.0), t1) - sb, preKeyS(zb + vec2(0.0, dz), t2) - sb));
  }
` : ''}${o.sheet && o.own ? glsl`  // (the place drawn at this vertex, and how far the map's own place may be from the one interpolated across the
  // triangle: 4 px, and a quarter of its longest edge, a bound on its interpolation's error where midOk holds)
  vW = c == 0 ? w0 : (c == 1 ? w1 : w2);
  vWTol = uKPx + 0.25 * longest(w0, w1, w2);
` : ''}${o.sheet && o.clip ? glsl`  vSide = c == 0 ? d0 : (c == 1 ? d1 : d2);
  // (a side value interpolated across the triangle is off by up to h^2 / 4 for |z|^2 - 1, h its longest source edge:
  // the fragments that close to the cut are kept, so the two sides meet without a gap)
  vec2 q0 = srcOf(s0), q1 = srcOf(s1), q2 = srcOf(s2);
  vSideTol = 0.25 * max(max(dot(q1 - q0, q1 - q0), dot(q2 - q1, q2 - q1)), dot(q0 - q2, q0 - q2));
` : ''}  float sa = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  float wa = (w1.x - w0.x) * (w2.y - w0.y) - (w2.x - w0.x) * (w1.y - w0.y);
  vJac = 0.5 * log2(max(abs(wa), 1e-35) / max(abs(sa), 1e-35));
  bool good = aSkip < 0.5 && cfin(w0) && cfin(w1) && cfin(w2) && cfin(wm);
${sphere ? `
  vec3 p0 = lift(w0), p1 = lift(w1), p2 = lift(w2), pm = lift(wm);
  float e = max(max(length(p1 - p0), length(p2 - p1)), length(p0 - p2));
  good = good && length(pm - (p0 + p1 + p2) / 3.0) <= 0.2 * e + 1e-7;
  vec3 p = c == 0 ? p0 : (c == 1 ? p1 : p2);
  if (!good) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vNor = p; vPos = p * 1.002;
  gl_Position = uMVP * vec4(p * 1.002, 1.0);` : `
${o.carry ? `  float ke = longest(w0, w1, w2);
  good = good && (midOk(w0, w1, w2, wm) || ke < uKPx) && (ke < uKLim || inKWin(srcOf(s0), srcOf(s1), srcOf(s2)));` : '  good = good && midOk(w0, w1, w2, wm);'}
  vec2 w = c == 0 ? w0 : (c == 1 ? w1 : w2);
  if (!good) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = vec4(${fetch === 'local' ? '(w + uRel) * uScale' : '((w - uCenter) - uCenterLo) * uScale'}, ${o.carry ? 'uKeyOn > 0 ? 2.0 * preKeyDepth(vP, false) - 1.0 : 0.0' : '0.0'}, 1.0);`}
}
`;
  // ---- region patterns (SPEC 6.1): one template, two footprint modes ----
  // PATTERN_SRC(mode) is the pattern part of a fragment main: from the source point vSrc (relative to the
  // pattern-aligned origin uQ) it sets col. 'fwidth': footprints by screen-space derivatives, exactly the text
  // REGION_FS always had (a string test holds REGION_FS(false / true) byte-identical to test/fixtures). 'analytic':
  // footprints from the per-pixel derivatives dX, dY (dz per pixel step) of the inverse walk, and log-polar
  // coordinates from Lambda = log z when the walk has it (exact for any |z|); it also needs vJac as a local.
  // The pattern formulas themselves (PAT_CHAIN) are the same text in both.
  const PAT_UNIFORMS = `uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uK;
uniform float uAlpha; uniform int uPattern; uniform float uCell; uniform float uLines; uniform float uDpr;
uniform vec3 uShrink; uniform vec3 uGrow; uniform vec3 uMid; uniform vec2 uOrigin; uniform vec2 uQ;
uniform float uSphN;
`;
  const PAT_FNS = `float sdBox(vec2 q, vec2 a, vec2 b) { vec2 c = 0.5 * (a + b), h = 0.5 * (b - a); vec2 d = abs(q - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float net(vec2 g, vec2 gw) { return max(iso(g.x, gw.x, 1.0), iso(g.y, gw.y, 1.0)) * (1.0 - moire(gw)); }
`;
  const PAT_PRE = {
    fwidth: glsl`  // pattern coordinates are the source point, carried through the map (vSrc is relative to the pattern-aligned
  // origin uQ; sa is the absolute source point, for what is not periodic)
  vec2 sa = vSrc + uQ;
  vec2 g = vSrc / uCell;
  vec2 gw = fwidth(g);
  vec2 sp = vSrc - uOrigin;
  float rr = length(sp);
  vec2 gp = vec2(log(max(rr, 1e-30)), atan(sp.y, sp.x)) * (16.0 / TAU);
  vec2 gpw = vec2(fwidth(gp.x), argWidth(sp) * (16.0 / TAU));
  float gr = rr / uCell, fgr = fwidth(gr);
  float ra = atan(sp.y, sp.x) * (12.0 / PI), fra = argWidth(sp) * (12.0 / PI);
  float lr = log(max(length(sa), 1e-30)) * (6.0 / PI), flr = fwidth(lr);
  vec2 fs = fwidth(vSrc);
  float m = moire(gw);
  vec3 c0 = uC0, c1 = uC1, k = uK;
  vec3 col = c0;
`,
    // SPEC 6.2: fw(p) = |dp/dX| + |dp/dY| with dp/dX = <grad p, dX>; d(log v) = dz / v
    analytic: glsl`  vec2 sa = vSrc + vQ;
  vec2 g = vSrc / uCell;
  vec2 fs = abs(dX) + abs(dY);
  vec2 gw = fs / uCell;
  // a footprint far below the resolution the AA filters assume (they clamp widths to 1e-7 / 1e-6 cells, and fract()
  // of a tiny negative coordinate rounds to 1): a sheet compressed onto a cell corner, as z = 0 at the far end of
  // log(H), showed the average colour (or isolines everywhere). The position relative to the nearest cell edge is
  // magnified with the footprint (same coverage fractions, same distances in pixels), clamped short of the next edge
  // (only where the footprint is above the float32 resolution of g: deeper, g itself is rounding noise and ixChecker
  // spreads the edge over that resolution instead)
  if (uPattern != 3 && max(gw.x, gw.y) < 1e-6 && max(gw.x, gw.y) > 4.8e-7 * max(abs(g.x), abs(g.y))) {
    vec2 ne = floor(g + 0.5);
    float sc = 1e-3 / max(max(gw.x, gw.y), 1e-37);
    g = ne + clamp((g - ne) * sc, -0.49, 0.49);
    gw *= sc;
  }
#if IX_ANC
  g += gK;   // an integer cell shift (0 but near a saturation anchor: vSrc is then relative to its nearest cell corner)
#endif
  // the polar and log-radius coordinates only for the patterns that read them (2, 5: polar; 6: log radius): the
  // shading runs inside the walk, once per admitted candidate, and these logs, arguments and divisions were most of
  // the checker's cost (same expressions, same values)
  bool lamP = hasLam && uOrigin == vec2(0.0) && uQ == vec2(0.0);
  vec2 gp = vec2(0.0), gpw = vec2(0.0), sl8 = vec2(0.0), slw8 = vec2(0.0);
  float gr = 0.0, fgr = 0.0, ra = 0.0, fra = 0.0, lr = 0.0, flr = 0.0;
  if (uPattern == 2 || uPattern == 5 || uPattern == 8) {
  vec2 sp = vSrc - (uOrigin - vQ);
  vec2 qX = lamP ? dLX : ixDivL(dX, sp), qY = lamP ? dLY : ixDivL(dY, sp);
  float rr = lamP ? exp(min(lam.x, 80.0)) : cx_abs(sp);
  float th = lamP ? lam.y : carg(sp);
  gp = vec2(lamP ? lam.x : log(max(rr, 1e-30)), th) * (16.0 / TAU);
  // the spherical checker's (ln rho, theta) and footprints (|Re(dz/v)|, |Im(dz/v)| summed over X and Y), exact for any
  // |z| with Lambda (SPEC 6.3)
  sl8 = gp * (TAU / 16.0); slw8 = vec2(abs(qX.x) + abs(qY.x), abs(qX.y) + abs(qY.y));
#if IX_ANC
  if (lamP && gpA.z > -0.5) gp = gpA.xy;   // near a saturation anchor: relative to its nearest polar cell corner (precise)
#endif
  gpw = vec2(abs(qX.x) + abs(qY.x), abs(qX.y) + abs(qY.y)) * (16.0 / TAU);
#if IX_ANC
  // the same magnification for the log-polar cells (a sheet near a polar cell corner at a saturation anchor)
  if (max(gpw.x, gpw.y) < 1e-6 && max(gpw.x, gpw.y) > 4.8e-7 * max(abs(gp.x), abs(gp.y))) {
    vec2 ne = floor(gp + 0.5);
    float sc = 1e-3 / max(max(gpw.x, gpw.y), 1e-37);
    gp = ne + clamp((gp - ne) * sc, -0.49, 0.49);
    gpw *= sc;
  }
  if (lamP && gpA.z > -0.5) gp += gpA.zw;   // and that corner's integer cell shift (mod 2: the checker's period)
#endif
  gr = rr / uCell; fgr = (abs(qX.x) + abs(qY.x)) * gr;
  ra = th * (12.0 / PI); fra = (abs(qX.y) + abs(qY.y)) * (12.0 / PI);
  }
  if (uPattern == 6) {
  vec2 sX = ixDivL(dX, sa), sY = ixDivL(dY, sa);
  lr = log(max(cx_abs(sa), 1e-30)) * (6.0 / PI); flr = (abs(sX.x) + abs(sY.x)) * (6.0 / PI);
  }
  float m = moire(gw);
  vec3 c0 = uC0, c1 = uC1, k = uK;
  vec3 col = c0;
`,
  };
  // pre-mapped triangles (SphereMesh, SPEC 8.7): the pattern coordinates arrive interpolated from the CPU mesh:
  // vG = (z - Q_t) / cell (reduced per triangle by multiples of 10 cells), vP = (ln |z|, arg z) * 16 / tau (arg
  // unwrapped per triangle; the mesh keeps both within 0.5 px of the true ones) or, for graph paper (4) and for the
  // triangles about z = 0 whose polar coordinates cannot stand for z (vCart, SphereMesh's cart), the source point
  // itself. Footprints by fwidth, as the 'fwidth' mode. The pattern formulas (PAT_CHAIN) are the shared text.
  PAT_PRE.pre = glsl`  vec2 g = vG;
  vec2 gw = fwidth(g);
  // (a triangle that carries its source point itself, vCart 1, or u = 1/z about infinity, vCart 2: its polar
  // coordinates from it here, as the 'fwidth' mode's: (ln |z|, arg z) = -(ln |u|, arg u))
  bool cart = vCart > 0.5, inf = vCart > 1.5;
  vec2 gc = (inf ? -1.0 : 1.0) * vec2(log(max(length(vP), 1e-30)), atan(vP.y, vP.x)) * (16.0 / TAU);
  vec2 gcw = vec2(fwidth(gc.x), argWidth(vP) * (16.0 / TAU)), gvw = fwidth(vP);
  vec2 gp = cart ? gc : vP, gpw = cart ? gcw : gvw;
  vec2 rt = preRT(gp);
  float rr = rt.x, th = rt.y;
  vec2 sa = uPattern == 4 ? vP : inf ? preInv(vP) : cart ? vP : preSrc(gp);
  vec2 fs = uPattern == 4 ? fwidth(vP) : gw * uCell;
  float gr = rr / uCell, fgr = fwidth(gr);
  float ra = th * (12.0 / PI), fra = gpw.y * 1.5;
  float lr = gp.x * (TAU / 16.0) * (6.0 / PI), flr = gpw.x * (TAU / 16.0) * (6.0 / PI);
  float m = moire(gw);
  vec3 c0 = uC0, c1 = uC1, k = uK;
  vec3 col = c0;
`;
  // a pre-mapped mesh's polar pattern coordinates gp = (ln |z|, arg z) * 16 / tau back to (|z|, arg z) (preRT) and to the
  // source point z (preSrc): PAT_PRE.pre's and CARRY_FS's pre option's one conversion (ln |z| clamped to [-PRE_LN, PRE_LN], so
  // its exp stays a finite float32: e^88.7 is past the largest); preInv: the source point z = 1/u of a triangle that
  // carries u about infinity (vCart 2), |u|^2 under 1e-30 sent to z = 1e15, the largest |z| it gives above that (finite
  // for cfin, which takes |z| from 1e30 on as no value)
  const PRE_LN = 80;
  const PRE_SRC = `vec2 preRT(vec2 gp) { return vec2(exp(clamp(gp.x * (TAU / 16.0), -${PRE_LN}.0, ${PRE_LN}.0)), gp.y * (TAU / 16.0)); }
vec2 preSrc(vec2 gp) { vec2 rt = preRT(gp); return rt.x * vec2(cos(rt.y), sin(rt.y)); }
vec2 preInv(vec2 u) { float q = dot(u, u); return q > 1e-30 ? vec2(u.x, -u.y) / q : vec2(1e15, 0.0); }
`;
  // 1/v, a finite stand-in for infinity at v = 0: the stand-ins' (STANDIN_W, CARRY_FS's w option), programs without the
  // chain (whose GLSL has a cinv of its own)
  const CINV = 'vec2 cinv(vec2 v) { float q = dot(v, v); return q > 0.0 ? vec2(v.x, -v.y) / q : vec2(1e38); }\n';
  const PAT_CHAIN = glsl`  if (uPattern == 1) {              // Checker
    col = mix(mix(c0, c1, checker(g, gw)), 0.5 * (c0 + c1), m);
    if (uLines > 0.5) col = mix(col, k, 0.35 * net(g, gw));
  } else if (uPattern == 2) {       // Conformal checker: 16 sectors, radial ratio e^(pi/8)
    col = mix(mix(c0, c1, checker(gp, gpw)), 0.5 * (c0 + c1), moire(gpw));
    if (uLines > 0.5) col = mix(col, k, 0.35 * net(gp, gpw));
    float rc = gr * 12.0;
    col = mix(c0, col, clamp(0.5 + (rc - 1.0) / max(fgr * 12.0, 1e-9), 0.0, 1.0));
  } else if (uPattern == 3) {       // Orientation tiles with an F per cell
    vec3 ca = c1, cb = mix(c1, c0, 0.35);
    col = mix(ca, cb, checker(g, gw));
    vec2 q = g - floor(g);
    float d = min(sdBox(q, vec2(0.30, 0.18), vec2(0.42, 0.82)), min(sdBox(q, vec2(0.30, 0.70), vec2(0.72, 0.82)), sdBox(q, vec2(0.30, 0.46), vec2(0.62, 0.56))));
    float pw = max(0.5 * (gw.x + gw.y), 1e-12);
    float cov = clamp(0.5 - d / pw, 0.0, 1.0) * smoothstep(10.0, 16.0, 1.0 / (pw * uDpr));
    col = mix(mix(col, k, cov), 0.5 * (ca + cb), m);
  } else if (uPattern == 4) {       // Graph paper: two families, source axes
    float re1 = iso(g.x, gw.x, 1.25 * uDpr) * dfade(gw.x), re5 = iso(g.x / 5.0, gw.x / 5.0, 1.75 * uDpr) * dfade(gw.x / 5.0);
    float im1 = iso(g.y, gw.y, 1.0 * uDpr) * dfade(gw.y), im5 = iso(g.y / 5.0, gw.y / 5.0, 1.5 * uDpr) * dfade(gw.y / 5.0);
    float ax = max(iso0(sa.x, fs.x, 2.0 * uDpr), iso0(sa.y, fs.y, 2.0 * uDpr));
    col = mix(c1, mix(c0, k, 0.5), 0.3 * m);
    col = mix(col, c0, max(im1, im5));
    col = mix(col, k, max(re1, re5));
    col = mix(col, k, ax);
  } else if (uPattern == 5) {       // Polar web
    col = mix(c1, mix(c0, k, 0.5), 0.2 * moire(vec2(fgr)));
    col = mix(col, c0, iso(gr, fgr, uDpr) * dfade(fgr));
    col = mix(col, k, 0.7 * iso(ra, fra, uDpr) * dfade(fra));
    col = mix(col, k, iso(ra / 6.0, fra / 6.0, 1.75 * uDpr) * dfade(fra / 6.0));
  } else if (uPattern == 6) {       // Source phase (ignores the shape color)
    float sw = mix(sawAA(lr, flr), 0.5, moire(vec2(flr)));
    col = wheel(atan(sa.y, sa.x), 0.62 + 0.14 * sw);
    if (uLines > 0.5) col = mix(col, k, 0.35 * net(g, gw));
  } else if (uPattern == 7) {       // Area scale: blue shrinks, amber grows
    float t = clamp(vJac / 3.0, -1.0, 1.0);
    col = t < 0.0 ? mix(uMid, uShrink, pow(-t, 0.8)) : mix(uMid, uGrow, pow(t, 0.8));
    col = mix(col, k, 0.18 * max(iso(g.x, gw.x, uDpr), iso(g.y, gw.y, uDpr)) * (1.0 - m));
  } else if (uPattern == 8) {       // Sphere checker: n longitude sectors x n / 2 latitude bands of the Riemann sphere
    vec2 sl = gp * (TAU / 16.0), slw = gpw * (TAU / 16.0);   // (ln rho, theta) about the origin and their footprints
    float ex = exp(-abs(sl.x));
    float lat = sl.x > 0.0 ? PI - 2.0 * atan(ex) : 2.0 * atan(ex);   // 2 atan(rho): 0 at the origin, pi at infinity
    vec2 gs = vec2(sl.y * uSphN / TAU, lat * 0.5 * uSphN / PI);
    vec2 gsw = vec2(slw.y * uSphN / TAU, slw.x * (2.0 * ex / (1.0 + ex * ex)) * 0.5 * uSphN / PI);
    col = mix(mix(c0, c1, checker(gs, gsw)), 0.5 * (c0 + c1), moire(gsw));
    if (uLines > 0.5) col = mix(col, k, 0.35 * net(gs, gsw));
  } else {                          // Solid
    if (uLines > 0.5) col = mix(col, k, 0.35 * net(g, gw));
  }
`;
  const PAT8_SL = '    vec2 sl = gp * (TAU / 16.0), slw = gpw * (TAU / 16.0);   // (ln rho, theta) about the origin and their footprints\n';
  // The analytic mode differs from the shared formulas in two places (the 'fwidth' text, and so REGION_FS, is
  // untouched): (1) the polar checker's near-origin fade to c0 is skipped where Lambda = log z is exact (lamP): there
  // the log-polar cells are resolved for any |z| and the moire fade averages what is below a pixel, so the sheets of
  // z^i near 0 keep their cells (with the fade, the second sheet in D order swapped between a faded near-0 sheet and a
  // far one: seams along rays and light cells pulled toward c0 at every alpha < 1); (2) the checker filter is
  // ixChecker: clamped to [0, 1] with its width floored at the float32 resolution of the cell coordinates (deep zooms:
  // differences of fract() at rounding level overshot past c0 / c1, then collapsed to the average).
  const PAT_POLAR_FADE = '    col = mix(c0, col, clamp(0.5 + (rc - 1.0) / max(fgr * 12.0, 1e-9), 0.0, 1.0));\n';
  // (3) the spherical checker reads (ln rho, theta) from the walk's own block (sl8, slw8), not from the anchored gp
  const PATTERN_SRC = (mode) => PAT_PRE[mode] + (mode === 'analytic'
    ? PAT_CHAIN.replace(PAT_POLAR_FADE, '    if (!lamP)' + PAT_POLAR_FADE.slice(3)).replace(PAT8_SL, '    vec2 sl = sl8, slw = slw8;\n').replace(/\bchecker\(/g, 'ixChecker(')
    : PAT_CHAIN);
  const REGION_FS = (sphere) => `
in vec2 vSrc;
flat in float vJac;
${sphere ? 'in vec3 vNor; in vec3 vPos; uniform vec3 uEye; uniform mat4 uMVP;' : ''}
${PAT_UNIFORMS}out vec4 o;
${PAT_FNS}void main() {
${PATTERN_SRC('fwidth')}  float a = uAlpha * fadeOf(sa);
${sphere ? glsl`
  vec3 n = normalize(vNor);
  vec3 v = normalize(uEye - vPos);
  col = toSrgb(shade(toLin(col), n, v, 1.0));
  // depth of the shell |p| = 1.002 where this pixel's ray meets it (the hit nearer the triangle): the flat chord of a
  // strongly stretched triangle sags below the tessellated globe, whose vertices then showed through as holes
  vec3 dv = vPos - uEye;
  float dl = length(dv);
  vec3 dr = dv / max(dl, 1e-20);
  float pb = dot(uEye, dr), pd = pb * pb - (dot(uEye, uEye) - 1.004004);
  float fd = gl_FragCoord.z;
  if (pd >= 0.0) {
    float sq = sqrt(pd), t1 = -pb - sq, t2 = -pb + sq;
    vec4 cp = uMVP * vec4(uEye + (abs(t1 - dl) <= abs(t2 - dl) ? t1 : t2) * dr, 1.0);
    if (cp.w > 0.0) fd = clamp(0.5 + 0.5 * cp.z / cp.w, 0.0, 1.0);
  }
  gl_FragDepth = fd;` : ''}
  o = vec4(col * a, a);
}
`;
  // ---- pre-mapped triangles (SPEC 8.7): SphereMesh's leaves, mapped on the CPU, drawn far to near ----
  // aPos = w - w0 (flat; uRel = view centre - w0, a float64 difference) or the conjugate lift of w (globe); aAttr the
  // pattern coordinates (PAT_PRE.pre); aTri the triangle's area scale (vJac, the Area scale pattern); aCart 1 where the
  // triangle's vP is its source point itself, not its polar coordinates (SphereMesh's cart: about z = 0), 2 where it is
  // u = 1/z (about z = infinity), each plus 4 for a far leaf's triangle (SphereMesh's FAR_BIT, cfg.fillPending: vFar 1,
  // drawn behind every sheet key, PRE_FAR; uFarRGB its colour, flat: vFarRGB); w: aW the colour plane's point G of the
  // vertex's source point, in the form aW.z gives, the same at a triangle's three corners: 0, (ln |G|, arg G) * 16 / tau
  // as vP's; 1, G itself; 2, 1/G (vW and vWm, CARRY_FS's w option)
  const PRE_VS = (sphere, w = false) => `
layout(location = 0) in ${sphere ? 'vec3' : 'vec2'} aPos;
layout(location = 1) in vec4 aAttr;
layout(location = 2) in float aTri;
layout(location = 4) in float aCart;
${w ? 'layout(location = 3) in vec3 aW;\nout vec2 vW; flat out float vWm;\n' : ''}out vec2 vG; out vec2 vP;
flat out float vJac; flat out float vKErr; flat out float vKDz; flat out float vCart; flat out float vFar;
${sphere ? 'out vec3 vNor; out vec3 vPos;\nuniform mat4 uMVP;' : 'uniform vec2 uRel; uniform vec2 uScale; uniform vec3 uFarRGB; flat out vec3 vFarRGB;'}
void main() {
  vG = aAttr.xy; vP = aAttr.zw; vJac = aTri; vKErr = -1.0; vKDz = 0.0; vCart = mod(aCart, 4.0); vFar = aCart > 3.5 ? 1.0 : 0.0;${w ? ' vW = aW.xy; vWm = aW.z;' : ''}
${sphere ? '  vNor = aPos; vPos = aPos * 1.002;\n  gl_Position = uMVP * vec4(aPos * 1.002, 1.0);' : '  gl_Position = vec4((aPos - uRel) * uScale, 0.0, 1.0); vFarRGB = uFarRGB;'}
}
`;
  // the sheet key of the inverse path (SPEC 5.1, 5.2) per fragment, as its depth (flat pre-mapped meshes, uKeyOn 1):
  // the front sheet of every sample is the one the inverse path shows (one D per leaf would draw jagged seams where
  // sheets meet). D is Inverse.sheetKey's: the distance to the window's centre, the poles penalised.
  // preKeyDepth(sa, stepped), sa the source point: depth = (s + 0.999 (tie order)) / (KEY_SMAX + 1), s = KEY_STEPS ln(1 + D).
  // - KEY_STEPS = 2^17: the key's steps per unit of ln(1 + D). Inverse.front ties two sheets within a relative band of
  //   ORDER_D (1 + D) = 2^-17 (1 + D), a constant step of ln(1 + D), so the key is uniform in that variable: keys a tie
  //   step apart are one unit of s apart, and the tie order, in [0, 1) and scaled by 0.999 to stay below a unit, decides
  //   only between keys within a step. A constant that stands for a range of ln(1 + D) is that range times KEY_STEPS
  //   (KEY_BAND_WIDE, the resolve's behind order KEY_BEHIND); one that is a quantum of the key stays in steps (the
  //   resolve's floor of one step, the steps view's SV_TIE_BAND); a depth fraction is a range of ln(1 + D) by itself
  //   (OWN_DUP; the steps view's SV_POLAR_BEHIND). A map symmetric about the centre gives its sheets equal D, which the
  //   mesh's placement (1e-3 of |z|) would otherwise order fragment by fragment.
  // - stepped (a fragment stage: PRE_KEY, after PAT_PRE.pre or CARRY_FS): s rounded to its step, so two sheets in one
  //   step are ordered by the tie order alone (a depth is one number per fragment, so the mesh's tie is a rounding step;
  //   the inverse pass's tie is a band under the smallest key, Inverse.order). Not stepped (a vertex stage: REGION_VS's carry option): s itself, since a
  //   depth interpolated across a triangle whose vertices straddle a step would order the sheets wrongly over the whole
  //   triangle.
  // - The tie order: larger Im z in front, then larger Re z, by the atan of the offset from the centre (the whole
  //   plane into a bounded range; Re z weighted 1e-3, normalised by 1.001).
  // - D is capped at KEY_DMAX = 63 (a point that far behind is behind every point that matters), so s <= KEY_SMAX
  //   = 2^17 ln 64 (about 2^19.1) and the depth is linear in [0, 1): a step spans about 31 of the 24-bit depth buffer's
  //   levels, which keep the tie order apart to about 1/31 (two keys in one step whose tie orders are nearer are ordered
  //   by neither: within about 0.1 R of the horizontal through the key's centre, inside a step's strip; where sheets tie
  //   by a rotation the resolve orders them by the tie order alone, at the depth's full resolution).
  // uPeelOn (the carried colour's layers, GLR.carryLayers): 2, the first layer; 1, a later one, only the fragments behind
  // the previous layer's depth, which uPeelD holds (a 32-bit float). In the layers a fragment's depth is half its key's,
  // or 0.5 more for a copy sent behind (below); the step past the previous layer, 5e-8 below 0.5 and 1e-7 above (an ulp
  // there is 3e-8 and 6e-8), lets the layer's own fragments drop out and keeps two keys 1e-7 apart. The resolve's
  // smallest key (uKMin) is made outside the layers and compared as s, so the halves don't reach it
  // uKBandOwn.y (the layers' shares, GLR.carryLayers' own): two meshes that cover the same points (the steps view's whole plane
  // and its outer ring) would each give a layer of the same sheet, so each draws in front only its share of source
  // points. The key's window uKWin (clipWin), and every point farther than |uKBandOwn.y| from its centre, is the whole plane's
  // mesh's (uKBandOwn.y > 0); the rest is the ring's (< 0); 0: none. Past its share's edge the ring keeps OWN_BAND R,
  // where the two meshes' interpolated source points disagree, and the whole plane's mesh all of the ring's share past
  // that band, where the ring's cells, coarser than the whole plane's beside the window's axes, leave the front sheet out
  // along a cut's image over about one of them (#2917). A copy is dropped where its key is within OWN_DUP of the layer
  // before (the same point: 2e-3 of the depth is about 1090 of the key's steps, which near the window's scale is about
  // 0.006 R of source point, more than the two meshes' placements of one point differ by; a sheet the copy's mesh alone
  // draws there is dropped too when its key is that near the layer before's). The ring's copy in the band is sent behind
  // every sheet the whole plane's mesh draws, so a sheet alone at a pixel loses its copy and over k sheets a copy left
  // weighs at most (1 - alpha)^k alpha. One whose key ties with the front (the resolve's tie order, below) is sent
  // OWN_DUP behind that order instead, as the whole plane's copy is, so it comes right after its own sheet's layer and
  // is dropped: behind every sheet it would meet only the last one's layer, and over a front pair and a tied pair
  // behind it (z^2, Joukowski and the root, #3027) it would draw the front sheets again in arcs along the band. Where
  // its own sheet's layer is missing it is that sheet's layer, in its own order; where another tied sheet's order lies
  // within OWN_DUP of it (along the horizontal through the key's centre, |Im(z - c)| up to about 0.006 R) it is dropped
  // all the same, and with its own sheet's layer missing there that sheet is lost, as the whole plane's copy is. The
  // whole plane's copy is sent OWN_DUP behind its own key, so it comes right after the ring's layer of the same sheet
  // and is dropped, and where the ring leaves that sheet out it is that sheet's layer. A sheet that ties with it can
  // only drop it, never keep it; near a pole of the key, where OWN_DUP is about 0.006 (1 + D) rho of source point (rho
  // the distance to the pole), a copy may outlast the ring's layer as a faint second weight of the same sheet.
  // (OWN_BAND R must keep the ring's share inside its full cells: with the split at 0.9 r2 and cells r2 / 20, at most
  // 0.029 r2; R <= r2 / 1.5)
  // The layers' resolve of ties (each pixel's smallest key and front point, made before them) takes each share's own
  // mesh's fragments and the copies of the draws of side 1 (the whole plane's mesh's and the preimage grids', past their
  // shares), so a partner is tested against the front point a mesh draws, also where such a copy alone draws a sheet on
  // a pixel that ties (a pixel none writes reads the cleared smallest key: its fragments all tie, in the tie order). The
  // ring's copies in the band are left out: the whole plane's own share draws the sheets there.
  // (uKR: the key's R and rs, then the inset (x, y) of the layers' share box from the key's window; uKSingT: the key's
  // period, then the share's disc, the key's point uKSingT.z, radius uKSingT.w (none: <= 0). One vector each, as the chain
  // programs' other uniforms are counted, GLChain.OTHER_UNIFORM_VECS)
  // (ownIn(sa): how far source point sa lies inside this draw's share, uKBandOwn.y's, < 0 outside, in units of the key's R.
  // The whole plane's share (uKBandOwn.y > 0) is the key's window inset by uKR.zw, and every point farther than
  // |uKBandOwn.y| from its centre, less the disc; the other draw's is the rest. A polar ring's (svPolarOwn): the whole
  // plane's the box its mesh keeps less the disc about the ring's centre, the ring's past that box and in the disc)
  const PEEL_DECL = 'uniform int uPeelOn; uniform highp sampler2D uPeelD;\n';
  // the sheet key's pole term s_h(t) of t = log2(rs / |z - p|), the CPU's InvPatterns.keyRamp with its KEY_RAMP_H: 0 for
  // t <= -h, (t + h)^2 / 4h for |t| < h, t for t >= h; preKeyS's and the inverse pass's (ixSheetKey) alike
  const KEY_RAMP_H = 0.125;
  const KEY_RAMP = `const float KEY_RAMP_H = ${KEY_RAMP_H.toFixed(6)};
float keyRamp(float t) { return t >= KEY_RAMP_H ? t : t <= -KEY_RAMP_H ? 0.0 : (t + KEY_RAMP_H) * (t + KEY_RAMP_H) / (4.0 * KEY_RAMP_H); }
`;
  const PRE_KEY_DECL = glsl`${PEEL_DECL}uniform int uKeyOn; uniform vec4 uKWin; uniform vec4 uKR; uniform vec3 uKSing[4]; uniform int uKSingN; uniform vec4 uKSingT;
uniform ivec2 uKRes; uniform vec4 uKBandOwn; const float OWN_BAND = 0.02, OWN_DUP = 2e-3;
const float KEY_STEPS = 131072.0, KEY_DMAX = 63.0, KEY_SMAX = 545128.0;
${KEY_RAMP}// the key s = KEY_STEPS ln(1 + D) of source point sa, and its tie order in [0, 0.999) (smaller in front)
float preKeyS(vec2 sa, out float tie) {
  float D = log2(1.0 + length(sa - 0.5 * (uKWin.xy + uKWin.zw)) / uKR.x);
  // (a point's term times its weight uKSing[i].z; its class modulo the period uKSingT.xy, 0: none; Inverse.sheetKey's)
  float tt = dot(uKSingT.xy, uKSingT.xy);
  for (int i = 0; i < 4; i++) {
    if (i >= uKSingN) break;
    vec2 dd = sa - uKSing[i].xy;
    if (tt > 0.0) dd -= uKSingT.xy * floor(dot(dd, uKSingT.xy) / tt + 0.5);
    D += uKSing[i].z * keyRamp(log2(uKR.y / max(length(dd), 1e-30)));
  }
  // (the tie order: larger Im z in front, then larger Re z, over the whole plane, in [0, 1))
  vec2 tk = atan((sa - 0.5 * (uKWin.xy + uKWin.zw)) / uKR.x) / 3.14159265 + 0.5;
  tie = 0.999 * (1.0 - (tk.y + 1e-3 * tk.x) / 1.001);
  return log(1.0 + min(D, KEY_DMAX)) * KEY_STEPS;
}
float preKeyDepth(vec2 sa, bool stepped, out float tie) {
  float d = preKeyS(sa, tie);
  return ((stepped ? floor(d + 0.5) : d) + tie) / (KEY_SMAX + 1.0);
}
float preKeyDepth(vec2 sa, bool stepped) { float tie; return preKeyDepth(sa, stepped, tie); }
float ownIn(vec2 sa) {
  vec2 c = 0.5 * (uKWin.xy + uKWin.zw), q = abs(sa - c) - 0.5 * (uKWin.zw - uKWin.xy) + uKR.zw;
  float d = max(-max(q.x, q.y), length(sa - c) - abs(uKBandOwn.y));
  if (uKSingT.w > 0.0) d = min(d, length(sa - uKSing[int(uKSingT.z)].xy) - uKSingT.w);
  return sign(uKBandOwn.y) * d / uKR.x;
}
`;
  // The resolve of ties (GLR.carryResolve, uKRes.x 1 then 2; fragment stages only). Pass 1 writes s / (KEY_SMAX + 1) alone as
  // the depth, so each pixel keeps its smallest key smin (a 32-bit float depth, uKMin in pass 2), and its source point less
  // the key window's centre as the colour, so the pixel keeps the front fragment's (uKPos). Pass 2 puts in front, ordered
  // by their tie order alone, as the inverse pass orders the keys within its band (Inverse.order), the fragments that tie
  // with that one: a key within the band of smin (KEY_ERR_K times the key's error across the fragment's triangle, vKErr,
  // at least uKBandOwn.x; units of s) and, where the frame's rotation has an order uKRes.y (svTies: n > 1), a source point in the
  // front one's orbit under it, by the rotation R_k (k = 0, ..., n - 1) its angle about the key's centre is nearest:
  // - with an estimate of the error: by a rotation other than the identity, n times their angles equal mod 2 pi within
  //   KEY_ERR_K times the source point's own error, vKDz, over its distance from the centre; by the identity, the same
  //   point within KEY_ERR_K vKDz (two sheets whose points are near, not the same, where sheets meet about a critical
  //   value, keep the key's order, as the exact pass keeps them);
  // - a pre-mapped mesh has none (vKErr < 0, PRE_VS): a wide band (KEY_BAND_WIDE), since the rotation's partners have equal
  //   keys whatever the mesh's error, and R_k of the front point within KEY_ORBIT_TOL of its distance from the centre, the
  //   radius as well as the angle (cos(z^3) has sheets of equal angle and radii a few % apart, z^3 = a and a + 2 pi, which
  //   an angle alone would tie). For z^3 then cos at rest 0.0075 to 0.01 read clean; 0.005 speckles the disc about w = 1,
  //   and from 0.015 a wedge behind the arc's tip about w = -1 shows the second sheet; without a rotation, uKBandOwn.x alone.
  // - a glide's frame (a negative vKDz, REGION_VS's mark; the pre-mapped meshes' fragment stages have no uMode) with
  //   an estimate and a rotation: either test ties, the estimate's in its band or the pre-mapped mesh's (wide band).
  //   On some large triangles of a glide's mesh the estimate falls short of the partners' keys: z³ then cos at s 320,
  //   held at x 1.24 to 1.5, draws whole triangles of another sheet in front by the estimate's test alone.
  // - a frame of a step's glide with the inverse pass's ties (svGlideTie; uKBandOwn.z and .w, its keep band w and
  //   tolerance tau): the pre-mapped mesh's test is Inverse.orbit's instead, a key within KEY_STEPS ln(1 + w) of the
  //   front one's (Inverse.keepBand), an angle within tau of R_k's and a distance from the centre within the factor
  //   e^tau, so the meshes tie the partners the exact pass ties (the relative test, past e^tau, ties sheets it does
  //   not).
  // Within one unit of s, the inverse pass's own tie step, a fragment ties whatever the symmetry, as there (exp, Möbius,
  // square, sin also has F(-z + 2 pi i) = F(z), a rotation about i pi). Past it, two sheets the rotation does not carry
  // into each other are kept in the key's order. The others go behind them, by s rounded to a step of KEY_BEHIND (2^-14 of
  // ln(1 + D), eight of the key's steps) and then the tie order, so that sheets behind the front which tie with each
  // other (z^2 then Joukowski: z and -z outside the unit circle, whose keys are equal) are a layer each, not one layer
  // for them all. A step of KEY_BEHIND is 3.7e-6 of the layers' depth and the peel's step past the layer before 1e-7,
  // so two of them peel apart when their tie orders differ by more than about 0.027: z and -z do except within about
  // 0.042 R of the horizontal through the key's centre, where their Im differs too little and Re z enters at only 1e-3:
  // there they peel as one layer, as with preKeyDepth.
  const PRE_KEY_RES = glsl`flat in float vKErr; flat in float vKDz;
uniform highp sampler2D uKMin; uniform highp sampler2D uKPos;
const float KEY_ERR_K = 4.0, KEY_BAND_WIDE = 0.0625 * KEY_STEPS, KEY_ORBIT_TOL = 0.01, KEY_BEHIND = 16384.0 / KEY_STEPS;
float preKeyRes(vec2 sa) {
  float tie, s = preKeyS(sa, tie);
  if (uKRes.x == 1) return s / (KEY_SMAX + 1.0);
  float smin = texelFetch(uKMin, ivec2(gl_FragCoord.xy), 0).r * (KEY_SMAX + 1.0);
  bool est = vKErr >= 0.0, orb = uKRes.y > 1, gl = vKDz < 0.0 && est && orb;
  float kdz = abs(vKDz);
  float d = s - smin, be = max(uKBandOwn.x, KEY_ERR_K * vKErr);
  bool tied = d <= 1.0 || d <= (gl ? KEY_BAND_WIDE : est ? be : orb ? KEY_BAND_WIDE : uKBandOwn.x);
  if (tied && d > 1.0 && orb) {
    vec2 c = 0.5 * (uKWin.xy + uKWin.zw), u = sa - c, v = texelFetch(uKPos, ivec2(gl_FragCoord.xy), 0).xy;
    float n = float(uKRes.y), ph = n * (atan(u.y, u.x) - atan(v.y, v.x)), k = mod(floor(ph / TAU + 0.5), n), a = k * TAU / n;
    float tau = uKBandOwn.w, da = abs(mod(atan(u.y, u.x) - atan(v.y, v.x) - a + 0.5 * TAU, TAU) - 0.5 * TAU);
    bool rel = tau > 0.0 ? d <= KEY_STEPS * log(1.0 + uKBandOwn.z) && da <= tau && abs(log(length(u) / max(length(v), 1e-30))) <= tau : length(u - mat2(cos(a), sin(a), -sin(a), cos(a)) * v) <= KEY_ORBIT_TOL * length(u);
    if (est) tied = (d <= be && (k > 0.5 ? abs(sin(0.5 * ph)) <= 0.5 * n * KEY_ERR_K * kdz / max(length(u), 1e-30) + 1e-3 : length(u - v) <= KEY_ERR_K * kdz)) || (gl && rel);
    else tied = rel;
  }
  return tied ? 0.5 * tie : 0.5 + 0.5 * (floor(s * KEY_BEHIND + 0.5) + tie) / (KEY_SMAX * KEY_BEHIND + 1.0);
}
`;
  const PRE_KEY = '  float own = uKBandOwn.y == 0.0 ? 1.0 : ownIn(sa), kd = uKeyOn > 0 ? (uKRes.x > 0 ? preKeyRes(sa) : preKeyDepth(sa, true)) : gl_FragCoord.z, pd = uPeelOn == 1 ? texelFetch(uPeelD, ivec2(gl_FragCoord.xy), 0).r : -1.0;\n  bool behind = uKBandOwn.y < 0.0 && own < OWN_BAND, copy = uKBandOwn.y > 0.0 && own < -OWN_BAND;\n  if ((uKBandOwn.y < 0.0 && own < -OWN_BAND) || (behind && uKRes.x == 1) || ((behind || copy) && pd >= 0.0 && abs(kd - (pd < 0.5 ? 2.0 * pd : 2.0 * pd - 1.0)) < OWN_DUP)) discard;\n  if (uPeelOn > 0) kd = behind && !(uKRes.x == 2 && kd < 0.5) ? 0.5 + 0.5 * kd : 0.5 * (copy || behind ? min(kd + OWN_DUP, 0.9999) : kd);\n  if (uPeelOn == 1 && kd <= pd + (kd < 0.5 ? 5e-8 : 1e-7)) discard;\n  gl_FragDepth = kd;\n';
  // a pre-mapped mesh's far leaf (PRE_VS's vFar): the depth 1, behind every key's (the key's back half reaches to within
  // 1e-5 of 1, so no band of keys fits behind it), so it shows only where no other sheet draws; left out of the
  // resolve's first pass (uKRes 1), whose least key per pixel it would set. Its colour is vFarRGB, a grey, PRE_VS's
  // uFarRGB passed on (a uniform of the vertex stage, so it takes none of the fragment stage's uniform vectors, the
  // chain's budget, GLChain.OTHER_UNIFORM_VECS): a far leaf lies so far from its chord that the colour its corners
  // interpolate is not the colour of the pixels it covers, so it shows that the pane is not drawn there yet, not a
  // colour of the wrong points. Its fragment writes them and returns (PRE_FAR_OUT, o the program's colour write) before
  // the colour and, where PRE_KEY can neither discard it nor leave an effect, the key: at the top of main
  // (PRE_FAR_EARLY: no peel read, uPeelOn not 1, and no share of the plane, uKBandOwn.y not below 0), else right after
  // PRE_KEY (PRE_FAR), whose discards read the key there. vFar is flat, one value per triangle, and a 2x2 quad shades
  // one triangle, so the return never splits a quad: the derivatives its other fragments take stay defined
  const PRE_FAR_DECL = 'flat in float vFar; flat in vec3 vFarRGB;';
  const PRE_FAR_OUT = (o) => `{ if (uKRes.x == 1) discard; gl_FragDepth = 1.0; ${o}; return; }`;
  const PRE_FAR_EARLY = (o) => `  if (vFar > 0.5 && uPeelOn != 1 && uKBandOwn.y >= 0.0) ${PRE_FAR_OUT(o)}\n`;
  const PRE_FAR = (o) => `  if (vFar > 0.5) ${PRE_FAR_OUT(o)}\n`;
  // (the colour writes: CARRY_FS's, and REGION_PRE_FS's o = vec4(col * a, a) with col the grey and a = uAlpha)
  const FAR_CARRY_O = 'o = vec4(vFarRGB, 1.0)', FAR_REGION_O = 'o = vec4(vFarRGB * uAlpha, uAlpha)';
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_far_early_cmd.js, #3836) farOldTest(on): while on, the programs with PRE_FAR (FAR_PROGS) link in the
  // form they had before the far leaf returned early (farOldText: the key and the colour computed for it in full, then
  // the depth 1 and the grey written over them), their linked programs dropped at each switch and the static ones among
  // them linked again in the new form (the view's readiness counts those it prestarted, staticWanted) -> the dropped
  // programs' name and info log (getProgramInfoLog: ANGLE's Direct3D 11 back end gives its compiler's warnings there)
  const FAR_PROGS = ['regionPK', 'regionPKid', 'regionPW', 'regionPKZ', 'regionP'], farDefs = new Map();
  const FAR_OLD = '  if (vFar > 0.5) { if (uKRes.x == 1) discard; gl_FragDepth = 1.0; }\n';
  function farOldText(t) {
    const region = t.includes(PRE_FAR(FAR_REGION_O)), o = region ? FAR_REGION_O : FAR_CARRY_O;
    t = t.split(PRE_FAR_EARLY(o)).join('').split(PRE_FAR(o)).join(FAR_OLD + (region ? '  if (vFar > 0.5) col = vFarRGB;\n' : ''));
    if (region) return t;
    const i = t.lastIndexOf('}');
    return t.slice(0, i) + `  if (vFar > 0.5) ${FAR_CARRY_O};\n` + t.slice(i);
  }
  function farOldTest(on) {
    const logs = [], again = new Set();
    for (const n of FAR_PROGS) {
      if (!farDefs.has(n)) farDefs.set(n, DEFS[n]);
      const d = farDefs.get(n);
      DEFS[n] = on ? Object.assign({}, d, { fs: () => farOldText(d.fs()) }) : d;
      for (const [id, e] of [...progs]) {
        if (e.name !== n) continue;
        if (e.p) { logs.push({ name: n, log: gl.getProgramInfoLog(e.p) || '' }); gl.deleteProgram(e.p); }
        if (!e.chain) again.add(n);
        if (e.vs) gl.deleteShader(e.vs);
        if (e.fs) gl.deleteShader(e.fs);
        progs.delete(id);
      }
    }
    for (const n of again) program(n);
    return logs;
  }
  // TEST-HOOK
  // REGION_FS with the source point replaced by the interpolated pattern coordinates (and no stretched-mesh feather)
  const REGION_PRE_FS = (sphere) => {
    let t = REGION_FS(sphere);
    const key = sphere ? [] : [['out vec4 o;\n', 'out vec4 o;\n' + PRE_KEY_DECL + PRE_KEY_RES], ['  o = vec4(col * a, a);\n}', PRE_KEY + PRE_FAR(FAR_REGION_O) + '  o = vec4(col * a, a);\n}']];
    for (const [a, b] of [['in vec2 vSrc;\n', 'in vec2 vG; in vec2 vP; flat in float vCart;' + (sphere ? '' : ' ' + PRE_FAR_DECL) + '\n' + PRE_SRC], [PATTERN_SRC('fwidth'), (sphere ? '' : PRE_FAR_EARLY(FAR_REGION_O)) + PAT_PRE.pre + PAT_CHAIN], ['float a = uAlpha * fadeOf(sa);', 'float a = uAlpha;'], ...key]) {
      if (!t.includes(a)) throw new Error('REGION_PRE_FS: ' + a.slice(0, 40));
      t = t.split(a).join(b);
    }
    return t;
  };
  // the map cache: one mapped value per unique template point. rt (EXT_color_buffer_float): each value is drawn as a
  // one-pixel point straight into its texel of the RG32F cache texture (point i = instance * uP + vertex lands on
  // texel (i % W, i / W), the same layout as the transform-feedback copy). A plain draw, so the program is ready when
  // its background compile is: ANGLE builds the transform-feedback variant of a vertex shader only at its first
  // transform-feedback draw, which holds the GPU process (every frame on the page) for 60-110 ms per chain program
  // when a step is added (spec 8.7). Without the extension: transform feedback, copied via a buffer.
  const TF_EMIT = (rt) => (rt ? `
flat out vec2 tfOut;
uniform int uP; uniform int uRtW; uniform vec2 uRtSz;
void emit(vec2 w) {
  tfOut = w;
  int i = gl_InstanceID * uP + gl_VertexID;
  gl_Position = vec4((vec2(float(i % uRtW), float(i / uRtW)) + 0.5) / uRtSz * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}
` : `
out vec2 tfOut;
void emit(vec2 w) { tfOut = w; gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }
`);
  const TF_REGION_VS = (rt) => `
layout(location = 0) in vec2 aT;
layout(location = 2) in vec4 aAB;
layout(location = 3) in vec2 aC;
${TF_EMIT(rt)}
${SRC}
${BARY}
void main() { emit(mapPoint(srcOf(bary(aT)))); }
`;
  // The fill's point pass (drawRegionCarry, fillPoints): for every sub-triangle t of every instance (uSub: its three
  // template corners, regionTemplate's order; uSubI: their places in the map cache and its centroid's), REGION_VS's
  // fill cull on the same cache texture (unit 1, uCW, uCStride) and uniforms (uKPx, uKLim, uKWin, aSkip); a
  // sub-triangle the fill draws from the cache is not evaluated and its four points are not drawn (placed outside the
  // clip volume, so the rasterizer drops them before any fragment) and keep the texture's clear, 0; one it fills as
  // point k = 0..3, its onCentreSheet(zc, s_k) with zc its centroid's source point (s_3 the centroid), written as (w,
  // side, 1) into texel instance * uP + 4 t + k of an RGBA32F texture. The fill culls by that .w, so the two never
  // disagree; the chain runs once per point of a torn sub-triangle, not once per point of each of its three vertices. A
  // second run (uFPass 1, the first run's texture as uFA) writes the places of the fill's pass 1 the same way, from
  // another centre, and draws no point of a sub-triangle not torn. (Most points write nothing: on a renderer that
  // rasterizes on the CPU, each point drawn costs more than its shader)
  const FILL_PTS_VS = glsl`
layout(location = 2) in vec4 aAB;
layout(location = 3) in vec2 aC;
layout(location = 4) in float aSkip;
uniform vec2 uSub[12];
uniform vec4 uSubI[4];
uniform float uKPx; uniform float uKLim; uniform vec4 uKWin;
uniform highp sampler2D uW; uniform int uCW; uniform int uCStride;
flat out vec4 tfOut4;
uniform int uP; uniform int uRtW; uniform vec2 uRtSz;
uniform int uFPass; uniform highp sampler2D uFA;
${SRC}
${BARY}
${VALID}
vec2 WC(float k) { int i = gl_InstanceID * uCStride + int(k + 0.5); return texelFetch(uW, ivec2(i % uCW, i / uCW), 0).xy; }
vec4 FA(int i) { return texelFetch(uFA, ivec2(i % uRtW, i / uRtW), 0); }
${ON_CENTRE}${IN_KWIN}${FILL_DRAWN}void main() {
  int v = gl_VertexID, t = v / 4, k = v - 4 * t;
  int i = gl_InstanceID * uP + v;
  gl_Position = vec4((vec2(float(i % uRtW), float(i / uRtW)) + 0.5) / uRtSz * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  vec4 I = uSubI[t];
  vec2 s0 = bary(uSub[3 * t]), s1 = bary(uSub[3 * t + 1]), s2 = bary(uSub[3 * t + 2]);
  if (aSkip > 0.5 || fillDrawn(WC(I.x), WC(I.y), WC(I.z), WC(I.w), inKWin(srcOf(s0), srcOf(s1), srcOf(s2)))) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 zc = srcOf((s0 + s1 + s2) / 3.0);
  if (uFPass == 1) {
    // (the second run: a torn sub-triangle's places continued from its first vertex past the cut, for the fill's
    // pass 1; torn as REGION_VS's own option tests it, on the first run's places (uFA))
    int b = gl_InstanceID * uP + 4 * t;
    vec4 a0 = FA(b), a1 = FA(b + 1), a2 = FA(b + 2);
    float te = uKPx + 0.25 * longest(a0.xy, a1.xy, a2.xy);
    bool o0 = !(len2(a0.xy - WC(I.x)) <= te), o1 = !(len2(a1.xy - WC(I.y)) <= te), o2 = !(len2(a2.xy - WC(I.z)) <= te);
    if (a0.w < 0.5 || !(o0 || o1 || o2)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    zc = srcOf(o0 ? s0 : (o1 ? s1 : s2));
  }
  float side;
  vec2 w = onCentreSheet(zc, k == 0 ? s0 : (k == 1 ? s1 : (k == 2 ? s2 : (s0 + s1 + s2) / 3.0)), side);
  tfOut4 = vec4(w, side, 1.0);
}
`;
  // (a point pass's fragment: its point's four values)
  const RT4_FS = `
flat in vec4 tfOut4;
out vec4 o;
void main() { o = tfOut4; }
`;
  const TF_LINE_VS = (rt) => `
layout(location = 0) in vec2 aT;
layout(location = 2) in vec4 aP;
${TF_EMIT(rt)}
${SRC}
void main() { emit(mapPoint(srcOf(mix(aP.xy, aP.zw, aT.x)))); }
`;
  // TEST-HOOK (dropped from the published page by build.py)
  // (tests, GLR.evalMap: points through mapPoint, read back by transform feedback; test.html only)
  const EVAL_VS = `
layout(location = 0) in vec2 aP;
out vec2 tfOut;
void main() { tfOut = mapPoint(aP); gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }
`;
  // TEST-HOOK
  const TF_FS = `
out vec4 o;
void main() { o = vec4(0.0); }
`;
  const RT_FS = `
flat in vec2 tfOut;
out vec4 o;
void main() { o = vec4(tfOut, 0.0, 1.0); }
`;

  // ---------- anti-aliased thick lines: instanced source segments, subdivided ----------
  // variant: '' (2D view), 'S' (on the sphere), 'F' (curves printed on the landscape floor, in the floor's plane)
  // fetch: as FETCH ('local' only for '' and 'abs' only for 'F': identity maps without the chain)
  // Pieces meet in mitred joins, so a translucent stroke or casing covers each pixel once: no darker beads where
  // round caps would overlap. Each end needs its neighbour's far point: a texel fetch on the cached path, one more
  // evaluation on the uncached one (homotopies). True ends and sharp turns get round caps.
  // Dashes: aArc = (arc length at the segment start, segment length) along the mapped curve in plane units,
  // computed on the CPU per map; uArcPx converts to device px.
  const LINE_VS = (variant, fetch) => glsl`
layout(location = 0) in vec4 aTpl;   // t0, t1, end (0/1), side (-1/1)
layout(location = 6) in vec4 aIdx;   // template point indices of t0, t1, midpoint
layout(location = 2) in vec4 aP;     // P0.xy, P1.xy (relative to the origin)
layout(location = 10) in vec2 aJ;    // instance offsets of the previous / next segment (0 = none)
layout(location = 11) in vec4 aN;    // the previous segment's start, the next segment's end
layout(location = 12) in vec2 aArc;  // arc length at the segment start, segment length (dashes)
uniform vec2 uCenter; uniform vec2 uCenterLo; uniform vec2 uScale; uniform vec2 uRel; uniform vec2 uPx; uniform float uWidth; uniform float uDpr;
uniform mat4 uMVP; uniform vec4 uBox; uniform vec2 uAspect; uniform float uFloorZ; uniform vec4 uClip; uniform float uArcPx;
out vec2 vLocal;
out vec2 vSrc;
flat out float vLen;
flat out float vHalf;
flat out vec2 vCap;
flat out float vArcA;
${SRC}
${FETCH(fetch)}
${fetch === 'tex' ? 'vec2 Wn(int inst, int k) { int i = inst * uP + k; return texelFetch(uW, ivec2(i % uTexW, i / uTexW), 0).xy; }' : ''}
${LIFT}
${VALID}
vec4 clipOf(vec2 w) {
${variant === 'S' ? '  return uMVP * vec4(lift(w) * 1.004, 1.0);'
    : variant === 'F' ? '  vec2 uv = (w - uBox.xy) / uBox.zw; return uMVP * vec4((uv - 0.5) * 2.0 * uAspect, uFloorZ + 0.002, 1.0);'
      : fetch === 'local' ? '  return vec4((w + uRel) * uScale, 0.0, 1.0);'
        : '  return vec4(((w - uCenter) - uCenterLo) * uScale, 0.0, 1.0);'}
}
${variant === 'F' ? '' : glsl`// a segment that is a dot: its start, middle and end within a quarter pixel of its start (which 0: this instance's
// segment, 1: the previous one). Only a dot's first piece is drawn (its other pieces are culled, and the neighbours cap
// against it); every piece of any other segment is drawn, sub-pixel or not, and they meet in mitred joins
bool segDot(int which) {
  int Ms = int(aIdx.z - aIdx.x + 0.5) - 1, h = Ms / 2;
${fetch === 'tex' ? `  int inst = gl_InstanceID + (which == 1 ? int(aJ.x) : 0);
  vec2 wS = Wn(inst, 0), wH = Wn(inst, h), wE = Wn(inst, Ms);` : `  vec2 a = which == 1 ? aN.xy : aP.xy, b = which == 1 ? aP.xy : aP.zw;
  vec2 wS = mapL(a), wH = mapL(mix(a, b, float(h) / float(Ms))), wE = mapL(b);`}
  vec4 cS = clipOf(wS), cH = clipOf(wH), cE = clipOf(wE);
  if (!(cfin(wS) && cfin(wH) && cfin(wE) && cS.w > 1e-6 && cH.w > 1e-6 && cE.w > 1e-6)) return false;
  vec2 qS = cS.xy / cS.w * 0.5 * uPx, qH = cH.xy / cH.w * 0.5 * uPx, qE = cE.xy / cE.w * 0.5 * uPx;
  float cq = 0.25 * uDpr;
  return len2(qE - qS) < cq && len2(qH - qS) < cq;
}`}
void main() {
  vec2 s0 = mix(aP.xy, aP.zw, aTpl.x), s1 = mix(aP.xy, aP.zw, aTpl.y);
  vec2 w0 = W(aIdx.x, s0), w1 = W(aIdx.y, s1), wm = W(aIdx.z, 0.5 * (s0 + s1));
${variant === 'F' ? glsl`
  // floor print: clip the mapped piece to the floor plate uClip = (x0, y0, x1, y1) in the floor's plane (Liang-Barsky)
  {
    vec2 dd = w1 - w0;
    float ta = 0.0, tb = cfin(w0) && cfin(w1) ? 1.0 : -1.0;
    if (abs(dd.x) < 1e-30) { if (w0.x < uClip.x || w0.x > uClip.z) tb = -1.0; }
    else { float t0 = (uClip.x - w0.x) / dd.x, t1 = (uClip.z - w0.x) / dd.x; ta = max(ta, min(t0, t1)); tb = min(tb, max(t0, t1)); }
    if (abs(dd.y) < 1e-30) { if (w0.y < uClip.y || w0.y > uClip.w) tb = -1.0; }
    else { float t0 = (uClip.y - w0.y) / dd.y, t1 = (uClip.w - w0.y) / dd.y; ta = max(ta, min(t0, t1)); tb = min(tb, max(t0, t1)); }
    if (!(tb > ta)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec2 a = w0 + dd * ta, b = w0 + dd * tb;
    w0 = a; w1 = b; wm = 0.5 * (a + b);
  }` : ''}
  vec4 c0 = clipOf(w0), c1 = clipOf(w1), cm = clipOf(wm);
  bool good = cfin(w0) && cfin(w1) && cfin(wm) && c0.w > 1e-6 && c1.w > 1e-6 && cm.w > 1e-6;
  vec2 q0 = c0.xy / c0.w * 0.5 * uPx, q1 = c1.xy / c1.w * 0.5 * uPx, qm = cm.xy / cm.w * 0.5 * uPx;
  float len = len2(q1 - q0);
${variant === 'S' ? `
  vec3 a3 = lift(w0), b3 = lift(w1), m3 = lift(wm);
  good = good && length(m3 - 0.5 * (a3 + b3)) <= 0.3 * length(b3 - a3) + 1e-5;` : variant === 'F' ? '' : `
  good = good && len2(qm - 0.5 * q0 - 0.5 * q1) <= 0.3 * len + 0.75 * uDpr;`}
  // sub-pixel pieces of a segment that is a dot (wholly within a quarter pixel) add nothing but overdraw: culled, the
  // dot drawn by the segment's first piece (where a map compresses a curve into a point, thousands of them would stack
  // on a few pixels). Sub-pixel pieces of any other segment are drawn and meet in mitred joins: a compressed run is
  // continuous and covers each pixel once. Culling every sub-pixel piece after a segment's first left only each
  // segment's first piece where a whole segment spans a few pixels in sub-pixel pieces: a string of separate dots;
  // thinning the run to one capped piece per quarter-pixel cell closed it, but its capsules overlapped
  // (each pixel under several: the stroke's anti-aliased edge saturated, a 1.5 px stroke drew 2 px solid)
${variant === 'F' ? `  if (len < 0.25 * uDpr && aTpl.x > 0.0) {
    good = false;
  }` : glsl`  int dotOwn = -1;   // this segment is a dot: -1 not evaluated yet, 0 no, 1 yes
  if (len < 0.25 * uDpr && aTpl.x > 0.0) {
    dotOwn = segDot(0) ? 1 : 0;
    if (dotOwn == 1) good = false;
  }`}
${fetch === 'tex' && variant === '' ? glsl`  // pile-ups (13.14): where a map compresses a curve into a point (exp toward 0, a Mobius map toward the image of
  // its pole), thousands of whole segments lie within a pixel, and each drew its first piece there: thousands of
  // blended layers on a few pixels, 5 ms of a 9 ms frame at dpr 1 (the default example). A segment wholly within a
  // quarter pixel whose start shares its quarter-pixel cell with the previous segment's start adds nothing that dot
  // does not draw: culled. A run of them keeps one dot per cell it passes (a third of a pixel apart at most, each over
  // two pixels across), and its long neighbours cap against it (the joins below)
  if (good && aTpl.x == 0.0 && aJ.x != 0.0 && len < 0.25 * uDpr) {
    int Ms = int(aIdx.z - aIdx.x + 0.5) - 1;
    vec2 wE = Wn(gl_InstanceID, Ms), wH = Wn(gl_InstanceID, Ms / 2), wP = Wn(gl_InstanceID + int(aJ.x), 0);
    vec4 cE = clipOf(wE), cH = clipOf(wH), cP = clipOf(wP);
    if (cfin(wE) && cfin(wH) && cfin(wP) && cE.w > 1e-6 && cH.w > 1e-6 && cP.w > 1e-6) {
      vec2 qE = cE.xy / cE.w * 0.5 * uPx, qH = cH.xy / cH.w * 0.5 * uPx, qP = cP.xy / cP.w * 0.5 * uPx;
      float cq = 0.25 * uDpr;
      if (len2(qE - q0) < cq && len2(qH - q0) < cq && floor(q0 / cq) == floor(qP / cq)) good = false;
    }
  }
` : ''}  if (!good) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 d = len > 1e-6 ? (q1 - q0) / len : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  float hw = 0.5 * uWidth + 1.0;
  bool atEnd = aTpl.z > 0.5;
  float side = aTpl.w;
  // joins: a neighbour piece shares the end point; both cut along the bisector of their normals
  bool capA = true, capB = true;
  vec2 nA = n, nB = n;
${variant !== 'F' ? glsl`
  {
    int k0 = int(aIdx.x + 0.5), Mi = int(aIdx.z - aIdx.x + 0.5) - 1;${fetch === 'tex' ? `
    int inst = gl_InstanceID;
    bool hA = k0 > 0 || aJ.x != 0.0, hB = k0 + 1 < Mi || aJ.y != 0.0;
    vec2 wA = k0 > 0 ? Wn(inst, k0 - 1) : Wn(inst + int(aJ.x), Mi - 1);
    vec2 wB = k0 + 1 < Mi ? Wn(inst, k0 + 2) : Wn(inst + int(aJ.y), 1);` : glsl`
    // uncached (homotopies): two more evaluations per vertex
    bool hA = k0 > 0 || aJ.x != 0.0, hB = k0 + 1 < Mi || aJ.y != 0.0;
    vec2 sA = k0 > 0 ? mix(aP.xy, aP.zw, float(k0 - 1) / float(Mi)) : mix(aN.xy, aP.xy, float(Mi - 1) / float(Mi));
    vec2 sB = k0 + 1 < Mi ? mix(aP.xy, aP.zw, float(k0 + 2) / float(Mi)) : mix(aP.zw, aN.zw, 1.0 / float(Mi));
    vec2 wA = hA ? mapL(sA) : vec2(0.0);
    vec2 wB = hB ? mapL(sB) : vec2(0.0);`}
    vec4 cA = clipOf(wA), cB = clipOf(wB);
    // a neighbour that the cull above removes (sub-pixel, not first in its segment, its segment a dot) gets a cap
    // instead of a mitre
    bool firstA = k0 > 0 ? k0 == 1 : Mi == 1, firstB = k0 + 1 >= Mi;
    if (hA && cfin(wA) && cA.w > 1e-6 && len >= 0.02 * uDpr) {
      vec2 qa = cA.xy / cA.w * 0.5 * uPx, e = q0 - qa;
      float la = len2(e);
      if (la >= 0.02 * uDpr && (firstA || la >= 0.25 * uDpr || (k0 > 0 ? (dotOwn == -1 ? !segDot(0) : dotOwn == 0) : !segDot(1)))) { nA = vec2(-e.y, e.x) / la; capA = dot(nA, n) < 0.35; }
    }
    if (hB && cfin(wB) && cB.w > 1e-6 && len >= 0.02 * uDpr) {
      vec2 qb = cB.xy / cB.w * 0.5 * uPx, e = qb - q1;
      float lb = len2(e);
      if (lb >= 0.02 * uDpr && (firstB || lb >= 0.25 * uDpr || (dotOwn == -1 ? !segDot(0) : dotOwn == 0))) { nB = vec2(-e.y, e.x) / lb; capB = dot(nB, n) < 0.35; }
    }
  }` : ''}
  vec2 q;
  if (!atEnd) {
    if (capA) q = q0 - d * hw + n * side * hw;
    else { vec2 nm = normalize(nA + n); q = q0 + nm * (side * hw / dot(nm, n)); }
  } else {
    if (capB) q = q1 + d * hw + n * side * hw;
    else { vec2 nm = normalize(nB + n); q = q1 + nm * (side * hw / dot(nm, n)); }
  }
  vLocal = vec2(dot(q - q0, d), side * hw);
  vCap = vec2(capA ? 1.0 : 0.0, capB ? 1.0 : 0.0);
  vSrc = ${variant === 'F' ? 'atEnd ? w1 : w0' : 'srcOf(atEnd ? s1 : s0)'};
  vLen = len; vHalf = 0.5 * uWidth;
  vArcA = (aArc.x + aArc.y * aTpl.x) * uArcPx;
  float zc = atEnd ? c1.z / c1.w : c0.z / c0.w;
  gl_Position = vec4(q / (0.5 * uPx), ${variant === 'S' ? 'zc - 0.0004' : variant === 'F' ? 'zc' : '0.0'}, 1.0);
}
`;
  const LINE_FS = glsl`
in vec2 vLocal;
in vec2 vSrc;
flat in float vLen;
flat in float vHalf;
flat in vec2 vCap;
flat in float vArcA;
uniform vec3 uColor; uniform float uAlpha;
uniform vec2 uDash;   // on, off (device px); on = 0: solid
out vec4 o;
void main() {
  // distance to the piece: a capsule at capped ends, the infinite centre line across mitred joins
  float x = clamp(vLocal.x, vCap.x > 0.5 ? 0.0 : -1e30, vCap.y > 0.5 ? vLen : 1e30);
  float dist = length(vec2(vLocal.x - x, vLocal.y));
  float a = clamp(vHalf - dist + 0.5, 0.0, 1.0) * uAlpha * fadeOf(vSrc);
  if (uDash.x > 0.0) {
    // on-interval [0, on) of each period along the arc, anti-aliased over 1 px at both ends
    float u = mod(vArcA + vLocal.x, uDash.x + uDash.y);
    a *= clamp(max(min(u, uDash.x - u), u - uDash.x - uDash.y) + 0.5, 0.0, 1.0);
  }
  if (a <= 0.003) discard;
  o = vec4(uColor * a, a);
}
`;

  // ---------- 3D marks: screen-space lines, discs and rings ----------
  const MARK_EMIT = glsl`
uniform mat4 uMVP; uniform vec2 uPx; uniform float uZBias; uniform float uZFix;
out vec2 vL;
flat out vec4 vS;
void emitLine(vec4 c0, vec4 c1, int k, float hw) {
  if (c0.w <= 1e-6 || c1.w <= 1e-6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 q0 = c0.xy / c0.w * 0.5 * uPx, q1 = c1.xy / c1.w * 0.5 * uPx;
  float len = length(q1 - q0);
  vec2 d = len > 1e-6 ? (q1 - q0) / len : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  float h = hw + 1.0;
  bool atEnd = k == 1 || k == 2 || k == 4;
  float side = (k == 2 || k == 4 || k == 5) ? 1.0 : -1.0;
  vec2 q = (atEnd ? q1 + d * h : q0 - d * h) + n * side * h;
  vL = vec2(atEnd ? len + h : -h, side * h);
  vS = vec4(0.0, len, hw, 0.0);
  float zc = atEnd ? c1.z / c1.w : c0.z / c0.w;
  // uZFix > -1: one constant depth, so with depth writes on a polyline's overlapping caps blend only once
  gl_Position = vec4(q / (0.5 * uPx), uZFix > -1.0 ? uZFix : zc - uZBias, 1.0);
}
void emitSprite(vec4 c, int k, float kind, float R, float hw) {
  if (c.w <= 1e-6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 corner = vec2((k == 1 || k == 2 || k == 4) ? 1.0 : -1.0, (k == 2 || k == 4 || k == 5) ? 1.0 : -1.0);
  float E = R + hw + 1.0;
  vec2 q = c.xy / c.w * 0.5 * uPx + corner * E;
  vL = corner * E;
  vS = vec4(kind, R, hw, 0.0);
  gl_Position = vec4(q / (0.5 * uPx), c.z / c.w - uZBias, 1.0);
}
`;
  const MARK_VS = glsl`
layout(location = 7) in vec3 aA;
layout(location = 8) in vec3 aB;
layout(location = 9) in vec4 aSpr;   // kind (0 line, 1 disc, 2 ring), radius px, half width px
${MARK_EMIT}
void main() {
  if (aSpr.x < 0.5) emitLine(uMVP * vec4(aA, 1.0), uMVP * vec4(aB, 1.0), gl_VertexID, aSpr.z);
  else emitSprite(uMVP * vec4(aA, 1.0), gl_VertexID, aSpr.x, aSpr.y, aSpr.z);
}
`;
  const MARK_FS = `
in vec2 vL;
flat in vec4 vS;
uniform vec3 uColor; uniform float uAlpha;
out vec4 o;
void main() {
  float a;
  if (vS.x < 0.5) { float x = clamp(vL.x, 0.0, vS.y); a = clamp(vS.z - length(vec2(vL.x - x, vL.y)) + 0.5, 0.0, 1.0); }
  else if (vS.x < 1.5) a = clamp(vS.y - length(vL) + 0.5, 0.0, 1.0);
  else a = clamp(vS.z - abs(length(vL) - vS.y) + 0.5, 0.0, 1.0);
  a *= uAlpha;
  if (a <= 0.003) discard;
  o = vec4(uColor * a, a);
}
`;

  // ---------- full-screen passes ----------
  const QUAD_VS = `
const vec2 P[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }
`;
  // graph paper, axes and unit circle (spec 6.1); geometry precomputed in JS in device px near the view centre
  const GRID_FS = glsl`
uniform vec4 uVp; uniform float uDpr;
uniform vec4 uBg;            // rgb, 1 = opaque plane
uniform vec4 uTier[6];       // X0, Y0 (device px of a line near the centre), spacing (device px), alpha
uniform vec3 uTierCol[6];
uniform vec4 uAxis;          // X of x = 0, Y of y = 0 (device px, snapped), width, alpha
uniform vec3 uAxisCol;
uniform vec4 uCasing;        // rgb, alpha: casing under the axes (portrait overlay)
uniform vec4 uTickX;         // X0, spacing, half length, width (device px)
uniform vec4 uTickY;
uniform vec4 uUnit;          // origin (device px), radius (device px), alpha
uniform vec3 uUnitCol; uniform vec2 uDash;   // dash count, radius in CSS px
uniform vec4 uUnitL;         // local form (radius >> viewport): e (signed distance at the view centre), n, |C|
uniform vec4 uUnitA;         // dash phase and axis-tick arc offset at the view centre (CSS px), -, local (1)
out vec4 o;
float band(float x, float c, float w) { return clamp(min(x + 0.5, c + 0.5 * w) - max(x - 0.5, c - 0.5 * w), 0.0, 1.0); }
void main() {
  vec2 f = gl_FragCoord.xy - uVp.xy;
  vec4 col = uBg.w > 0.5 ? vec4(uBg.rgb, 1.0) : vec4(0.0);
  for (int i = 0; i < 6; i++) {               // finer tiers first, so coarse tiers win
    vec4 t = uTier[i];
    if (t.w <= 0.0) continue;
    vec2 k = floor((f - t.xy) / t.z + 0.5);
    vec2 c = floor(t.xy + k * t.z) + 0.5;     // each line snapped to a pixel centre: crisp 1 device px
    vec2 dpx = abs(f - c);
    float cov = 1.0 - smoothstep(0.0, 1.0, min(dpx.x, dpx.y));
    col = mix(col, vec4(uTierCol[i], 1.0), cov * t.w);
  }
  if (uAxis.w > 0.0) {
    if (uCasing.a > 0.0) {
      float cc = max(band(f.x, uAxis.x, uAxis.z + 2.0 * uDpr), band(f.y, uAxis.y, uAxis.z + 2.0 * uDpr));
      col = mix(col, vec4(uCasing.rgb, 1.0), cc * uCasing.a);
    }
    float ca = max(band(f.x, uAxis.x, uAxis.z), band(f.y, uAxis.y, uAxis.z));
    // ticks at the ruler-labelled steps, across the axes
    float kx = floor((f.x - uTickX.x) / uTickX.y + 0.5);
    float tx = band(f.x, floor(uTickX.x + kx * uTickX.y) + 0.5, uTickX.w) * band(f.y, uAxis.y, 2.0 * uTickX.z);
    float ky = floor((f.y - uTickY.x) / uTickY.y + 0.5);
    float ty = band(f.y, floor(uTickY.x + ky * uTickY.y) + 0.5, uTickY.w) * band(f.x, uAxis.x, 2.0 * uTickY.z);
    col = mix(col, vec4(uAxisCol, 1.0), max(ca, max(tx, ty)) * uAxis.w);
  }
  if (uUnit.w > 0.0) {
    float rd, arc, ad;                                         // signed distance (device px), arc (CSS px), arc to an axis crossing
    if (uUnitA.w > 0.5) {
      // far zoom: the circle near the view, from float64 geometry at the view centre (float32 absolute pixel
      // coordinates of a radius of 1e7 px would quantise the band away)
      vec2 q = f - 0.5 * uVp.zw;
      float qn = dot(q, uUnitL.yz);
      rd = uUnitL.x + qn + 0.5 * (dot(q, q) - qn * qn) / uUnitL.w;
      float dth = atan(dot(q, vec2(-uUnitL.z, uUnitL.y)), uUnitL.w + qn);
      arc = uUnitA.x + dth * uDash.y;
      ad = abs(uUnitA.y + dth * uDash.y);
    } else {
      vec2 d = f - uUnit.xy;
      rd = length(d) - uUnit.z;
      float th = atan(d.y, d.x);
      float q = PI * 0.5;
      arc = th * uDash.y;
      ad = abs(th - floor(th / q + 0.5) * q) * uDash.y;
    }
    float covR = band(rd, 0.0, uDpr);
    if (covR > 0.0) {
      float P = TAU * uDash.y / uDash.x;                       // dash period in CSS px
      float u = mod(arc, P);
      float covA = clamp(max(min(u, 2.0 - u), u - P) * uDpr + 0.5, 0.0, 1.0);   // dashed 2/3
      covA = max(covA, clamp((3.0 - ad) * uDpr + 0.5, 0.0, 1.0));
      col = mix(col, vec4(uUnitCol, 1.0), covR * covA * uUnit.w);
    }
  }
  o = col;
}
`;
  // w at the grid coordinate q of the stand-in's node texture t (node (i, j) at q = (i, j); texel (i, j) holds its w = F(z)):
  // bilinear in w, or in 1/w where the cell's four nodes all have |w| > 1 (about a pole, where 1/w is close to linear); a
  // cell with a node that is not finite takes its nearest node's value. Needs FIN
  const STANDIN_W = `
${CINV}vec2 standInW(sampler2D t, vec2 q) {
  ivec2 n = textureSize(t, 0);
  ivec2 i = clamp(ivec2(floor(q)), ivec2(0), n - 2);
  vec2 f = clamp(q - vec2(i), 0.0, 1.0);
  vec2 a = texelFetch(t, i, 0).xy, b = texelFetch(t, i + ivec2(1, 0), 0).xy;
  vec2 c = texelFetch(t, i + ivec2(0, 1), 0).xy, d = texelFetch(t, i + ivec2(1, 1), 0).xy;
  if (!(cfin(a) && cfin(b) && cfin(c) && cfin(d))) return texelFetch(t, i + ivec2(step(0.5, f)), 0).xy;
  if (min(min(dot(a, a), dot(b, b)), min(dot(c, c), dot(d, d))) > 1.0) return cinv(mix(mix(cinv(a), cinv(b), f.x), mix(cinv(c), cinv(d), f.x), f.y));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;
  // The colour plot's stand-in while its program links (drawColorPlot's st.standIn): w = F(z) at the nodes of a grid,
  // texel (i, j) the node i across and j up; uGO is node (0, 0) and uGC the cell, in device px from the viewport's
  // corner. w is interpolated at each pixel (standInW) and coloured by dcolor, as the plot colours F(z). Off the grid
  // nothing is drawn
  const COLOR_STANDIN_FS = `
uniform vec2 uGO; uniform float uGC; uniform vec4 uVp; uniform sampler2D uWNodes;
out vec4 o;
void main() {
  ivec2 n = textureSize(uWNodes, 0);
  vec2 q = (gl_FragCoord.xy - uVp.xy - uGO) / uGC;
  vec3 col = dcolor(standInW(uWNodes, q));
  if (any(lessThan(q, vec2(0.0))) || any(greaterThan(q, vec2(n - 1)))) discard;
  o = vec4(col, 1.0);
}
`;
  // the Cauchy integral of the nodes (zeta_j, w_j = F(zeta_j) dzeta_j / 2 pi i): sum_j w_j / (zeta_j - z). Inside the
  // closed curve it reproduces F, outside it is 0 (Cauchy's integral formula). Nodes are relative to an origin O, so
  // zeta_j - z keeps float32 precision near the curve. No chain: it compiles once.
  const CAUCHY_FS = glsl`
uniform vec2 uRelC; uniform vec2 uInvScale; uniform vec4 uVp;
uniform highp sampler2D uNodes; uniform int uNodeN;
out vec4 o;
void main() {
  vec2 z = uRelC + (gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw) * uInvScale;   // relative to the node origin
  vec2 s = vec2(0.0);
  float m = 0.0;
  for (int j = 0; j < uNodeN; j++) {
    vec4 t = texelFetch(uNodes, ivec2(j, 0), 0);   // one row: no integer division per node
    vec2 d = t.xy - z;
    vec2 q = vec2(t.z * d.x + t.w * d.y, t.w * d.x - t.z * d.y) / max(dot(d, d), 1e-30);
    s += q;
    m += abs(q.x) + abs(q.y);
  }
  vec3 c = dcolor(s);
  // a sum that cancels to float32 rounding is 0 (outside the curve): no phase, a neutral grey instead of noise
  if (!(wabs(s) > 2e-5 * m)) c = mix(uPlane, vec3(0.5), 0.6);
  o = vec4(c, 1.0);
}
`;
  // the Cauchy integral by the residue theorem: Phi(z) = n(z) F(z) - sum_k n_k PP_k(z), n the winding number
  // of the curve about z (the signed crossings of the ray towards +x with the polygon's edges, an exact integer), PP_k the
  // principal part of F at its pole p_k inside (up to order 4, coefficients a_-1 ... a_-4 from the CPU). Outside the
  // curve n = 0 and Phi = -sum_k n_k PP_k, so a curve with no pole inside has an exactly neutral outside. A chain
  // program (mapF is F): it compiles for a chain when the style is first shown. Edges relative to an origin O (the
  // curve's centre), as the quadrature's nodes, so z - p keeps float32 precision near the curve.
  // uShow.x: 0 both halves, 1 only inside (f+), 2 only outside; uShow.y: the outside's sign, -1 f- = sum n PP (F = f+ + f-),
  // +1 the integral itself (-f-)
  // the Cauchy integral by the residue theorem (the plan's poles and principal parts, the polygon's edges as a texture row
  // [ax, ay, bx, by] relative to the origin uEdgeO, in the sampler named by edges): cauchyWind is the winding number of the
  // curve about zr (how many times it encloses the point), cauchyVal the integral's value there (false: neutral, a pole
  // under the point or a value that cancels to rounding), given the map's value sw at the point where fexpr is the name of a
  // value the caller already holds, or an expression of the point z (the plot's, evaluated only inside the curve); cauchyCol is its colour. The
  // part shown (uShow.x: 0 both, 1 inside, 2 outside) and the outside's sign (uShow.y) as the style's control sets them
  // the carried colour's map value at z: the stages (uGs, uGt], or with the Cauchy style (uCT >= 0) the whole chain (0, uCT]; one chain call for both
  const CARRY_W = `
vec2 carryW(vec2 z) { bool cz = uCT >= 0; return chainRange(z, cz ? 0 : uGs, cz ? uCT : uGt); }
`;
  const CAUCHY_CORE = (fexpr, edges = 'uEdges') => glsl`
uniform highp sampler2D ${edges}; uniform int uEdgeN;
uniform int uPoleN; uniform vec4 uPole[16]; uniform vec4 uCoef[32]; uniform vec2 uShow;
vec2 cmx(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
int cauchyWind(vec2 zr) {
  int wn = 0;
  for (int j = 0; j < uEdgeN; j++) {
    vec4 e = texelFetch(${edges}, ivec2(j, 0), 0);
    float side = (e.z - e.x) * (zr.y - e.y) - (zr.x - e.x) * (e.w - e.y);
    if (e.y <= zr.y) { if (e.w > zr.y && side > 0.0) wn++; }
    else if (e.w <= zr.y && side < 0.0) wn--;
  }
  return wn;
}
vec3 cauchyGrey() { return mix(uPlane, vec3(0.5), 0.6); }
bool cauchyShown(int wn) { bool inside = wn != 0; return !((inside && uShow.x > 1.5) || (!inside && uShow.x > 0.5 && uShow.x < 1.5)); }
bool cauchyVal(vec2 z, vec2 zr, int wn, vec2 sw, out vec2 w) {
  w = vec2(0.0);
  bool inside = wn != 0;
  vec2 pp = vec2(0.0);
  for (int k = 0; k < max(16, uNoUnroll); k++) {   // (a bound no compiler can know: FXC links a loop, not 16 copies)
    if (k >= uPoleN) break;
    vec4 P = uPole[k];
    vec2 d = zr - P.xy;
    float d2 = dot(d, d);
    if (d2 < 1e-20 * (1.0 + dot(P.xy, P.xy))) return false;
    vec2 u = vec2(d.x, -d.y) / d2;
    vec2 t = u, s = cmx(uCoef[2 * k].xy, t);
    if (P.z > 1.5) { t = cmx(t, u); s += cmx(uCoef[2 * k].zw, t); }
    if (P.z > 2.5) { t = cmx(t, u); s += cmx(uCoef[2 * k + 1].xy, t); }
    if (P.z > 3.5) { t = cmx(t, u); s += cmx(uCoef[2 * k + 1].zw, t); }
    pp += P.w * s;
  }
  vec2 nf = inside ? float(wn) * ${fexpr} : vec2(0.0);
  w = inside ? nf - pp : -uShow.y * pp;
  // a value that cancels to float32 rounding (F against its own principal parts) is 0: neutral, not noise
  return wabs(w) > 4e-6 * (wabs(nf) + wabs(pp));
}
vec3 cauchyCol(vec2 z, vec2 zr, vec2 sw) {
  int wn = cauchyWind(zr);
  vec2 w;
  if (!cauchyShown(wn) || !cauchyVal(z, zr, wn, sw, w)) return cauchyGrey();
  return dcolor(w);
}
`;
  const CAUCHYF_FS = `
uniform vec2 uCenter; uniform vec2 uRelC; uniform vec2 uInvScale; uniform vec4 uVp;
${CAUCHY_CORE('mapF(z)')}
out vec4 o;
void main() {
  vec2 off = (gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw) * uInvScale;
  o = vec4(cauchyCol(uCenter + off, uRelC + off, vec2(0.0)), 1.0);
}
`;
  // The geometry of the curve shapes that their record's A and B hold (packShape's kinds 11-15 and 17-18: a segment, a
  // line, a ray, a circle, an arc, the Cartesian and the polar grid): curveNearAB(kind, A, B, w) is the curve's point
  // nearest w. Shared by the preimages (PRE_FS) and the inverse pass's curves of later planes (INV_HEAD)
  const CURVE_GEOM = glsl`
float crs(vec2 u, vec2 v) { return u.x * v.y - u.y * v.x; }
vec2 segNear(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; float L = dot(d, d); float t = L > 0.0 ? clamp(dot(p - a, d) / L, 0.0, 1.0) : 0.0; return a + t * d; }
vec2 nearer(vec2 p, vec2 q, vec2 q2) { return dot(p - q2, p - q2) < dot(p - q, p - q) ? q2 : q; }
// >= 0 inside the angular range that runs ccw over span degrees from the direction B.xy to B.zw (Region's sectorLevel)
float angIn(vec2 v, float span, vec4 B) {
  float a = crs(B.xy, v), b = -crs(B.zw, v);
  return span >= 360.0 ? 1.0 : (span <= 180.0 ? min(a, b) : max(a, b));
}
vec2 curveNearAB(int kind, vec4 A, vec4 B, vec2 w) {
  if (kind == 11) return segNear(w, A.xy, A.zw);
  if (kind == 12 || kind == 13) {
    float L = dot(A.zw, A.zw);
    float t = L > 0.0 ? dot(w - A.xy, A.zw) / L : 0.0;
    return A.xy + (kind == 13 ? max(t, 0.0) : t) * A.zw;
  }
  if (kind == 17) {           // Cartesian grid: n + 1 lines each way across the rectangle A.xy - A.zw
    vec2 lo = min(A.xy, A.zw), hi = max(A.xy, A.zw);
    float n = max(B.x, 1.0);
    vec2 st = max(hi - lo, vec2(1e-30)) / n;
    vec2 i = clamp(floor((w - lo) / st + 0.5), vec2(0.0), vec2(n));
    return nearer(w, vec2(lo.x + i.x * st.x, clamp(w.y, lo.y, hi.y)), vec2(clamp(w.x, lo.x, hi.x), lo.y + i.y * st.y));
  }
  if (kind == 18) {           // polar grid: nc circles, nr rays of length r about A.xy
    vec2 v = w - A.xy;
    float l = length(v), dr = A.z / max(B.x, 1.0);
    float i = clamp(floor(l / dr + 0.5), 1.0, max(B.x, 1.0));
    vec2 qc = A.xy + (l > 0.0 ? v / l : vec2(1.0, 0.0)) * i * dr;
    float nr = max(B.y, 1.0);
    float an = floor(atan(v.y, v.x) * nr / TAU + 0.5) * TAU / nr;
    vec2 u = vec2(cos(an), sin(an));
    vec2 qr = A.xy + clamp(dot(v, u), 0.0, A.z) * u;
    return nearer(w, qc, qr);
  }
  vec2 v = w - A.xy;
  float l = length(v);
  vec2 q = A.xy + (l > 0.0 ? v / l : vec2(1.0, 0.0)) * A.z;
  if (kind == 15 && angIn(v, A.w, B) < 0.0) q = nearer(w, A.xy + B.xy * A.z, A.xy + B.zw * A.z);
  return q;
}
`;
  // ---------- preimages: where w = F(z) lands in target shapes of the w-plane (Preimage mode) ----------
  // a map bends over a pixel where its forward and backward differences there are more than MAP_BEND of the larger apart:
  // a region's band is not drawn there by its first-order distance (PRE_FS's PRE_BEND, the inverse pass's IX_BEND)
  const MAP_BEND = 0.25;
  // Targets come in a float texture row: 6 texels per target (kind, complement, first point, point count | shape
  // parameters A | B | fill colour, alpha | edge colour, width (device px) | w-grid cell, -), then polygon and
  // polyline vertices. Every derivative is taken once, of w (dw/dx, dw/dy): the targets' functions are then
  // differenced along them, so no derivative sits in data-dependent control flow and widths are exact in pixels
  // for a conformal map (the pixel distance to a curve is |w - q| / |n . dw|, q the nearest point of the curve).
  // sphere: drawn over the Riemann sphere (SPHERE_VS geometry), z from the stereographic projection of the point
  // On the plane, where the map bends over a pixel (its forward and backward differences to the images of the pixel's four
  // neighbours more than MAP_BEND of the larger apart, bend), as where it grows by a factor across a pixel, an area's
  // first-order distance is not the pixel's: the pixel takes the region's sign alone, with no band, unless the level
  // changes sign among the five images, as the inverse pass's band does (ixShapePx's ixNonLin). cx_abs, as length()
  // overflows past 1.8e19. The neighbours' images and bend are made once a pixel (nb), for the first area whose band or
  // casing could reach it (PRE_REACH px past the band's half width), and the areas' levels at them only where it bends.
  // z +- one pixel is float32: past |dz| / |z| of about 1e-6 the differences are rounding and bend holds for any map, so
  // a band there is drawn only where the level changes sign among the five, the pixels by the crossing
  const PRE_FS = (forms, sphere) => glsl`
${sphere ? 'in vec3 vP;' : ''}
uniform vec2 uCenter; uniform vec2 uInvScale; uniform vec4 uVp; uniform float uDpr;
uniform highp sampler2D uPts; uniform int uTN; uniform vec3 uHalo; uniform float uHaloA;
out vec4 o;
vec4 R(int i) { return texelFetch(uPts, ivec2(i, 0), 0); }
const float PRE_BEND = ${MAP_BEND.toExponential()}, PRE_REACH = 1.0;
${CURVE_GEOM}${forms || 'float formulaLevel(int f, vec2 w) { return -1.0; }\n'}
// formula fa (and fb when two) at w and at the first n - 1 of w + dx, w + dy, w - dx, w - dy, from one call site of
// formulaLevel in a loop (issue #396: FXC inlines every call of formulaLevel, the dispatch over every level function,
// and the gradients' calls one by one wrote them all out about 21 times). a, b: (w + dx, w + dy, w - dx, w - dy)
void levelStencil(int fa, int fb, bool two, int n, vec2 w, vec2 dx, vec2 dy, out float la, out vec4 a, out float lb, out vec4 b) {
  la = 0.0; lb = 0.0; a = vec4(0.0); b = vec4(0.0);
  int m = two ? 2 * n : n;
  for (int s = 0; s < max(10, uNoUnroll); s++) {
    if (s >= m) break;
    bool first = s < n;
    int k = first ? s : s - n;
    vec2 o = k == 1 ? dx : k == 2 ? dy : k == 3 ? -dx : k == 4 ? -dy : vec2(0.0);
    float v = formulaLevel(first ? fa : fb, w + o);
    // (plain assignments: a blend would turn a level that is already infinite into NaN, review #406)
    if (first) { if (k == 0) la = v; else if (k == 1) a.x = v; else if (k == 2) a.y = v; else if (k == 3) a.z = v; else a.w = v; }
    else { if (k == 0) lb = v; else if (k == 1) b.x = v; else if (k == 2) b.y = v; else if (k == 3) b.z = v; else b.w = v; }
  }
}
// area targets: the level of Region.levelOf, positive inside (NaN counts as outside)
float areaLevel(int kind, vec4 K, vec4 A, vec4 B, vec2 w) {
  float L = -1.0;
  if (kind == 1) L = A.z - length(w - A.xy);
  else if (kind == 2) L = min(min(w.x - A.x, A.z - w.x), min(w.y - A.y, A.w - w.y));
  else if (kind == 3) {
    int s = 6 * uTN + int(K.z + 0.5), n = int(K.w + 0.5);   // vertices follow the records
    bool inside = false;
    float dm = 1e38;
    for (int k = 0; k < 256; k++) {
      if (k >= n) break;
      vec2 a = R(s + k).xy, b = R(s + (k == 0 ? n - 1 : k - 1)).xy;
      if ((a.y > w.y) != (b.y > w.y) && w.x < (b.x - a.x) * (w.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
      dm = min(dm, length(w - segNear(w, a, b)));
    }
    L = inside ? dm : -dm;
  }
  else if (kind == 4) L = crs(A.zw, w - A.xy);
  else if (kind == 5) { float d = length(w - A.xy); L = min(d - A.z, A.w - d); }
  else if (kind == 6) {
    vec2 v = w - A.xy;
    float g = A.w >= 360.0 ? length(v) : angIn(v, A.w, B);
    if (A.z > 0.0) g = min(g, A.z - length(v));
    L = g;
  }
  else if (kind == 7) L = formulaLevel(int(K.z + 0.5), w);
  else if (kind == 8) { vec2 u = w - A.xy; L = -0.5 * (A.z * dot(u, u) + 2.0 * dot(B.xy, u) + A.w); }   // gdisc: -f/2
  if (K.y > 0.5) L = -L;
  return L > -1e30 ? min(L, 1e30) : -1e30;
}
// curve targets: the nearest point of the curve
vec2 curveNear(int kind, vec4 K, vec4 A, vec4 B, vec2 w) {
  if ((kind >= 11 && kind <= 15) || kind == 17 || kind == 18) return curveNearAB(kind, A, B, w);
  if (kind == 16) {
    int s = 6 * uTN + int(K.z + 0.5), n = int(K.w + 0.5);   // vertices follow the records
    vec2 q = R(s).xy;
    for (int k = 1; k < 256; k++) { if (k >= n) break; q = nearer(w, q, segNear(w, R(s + k - 1).xy, R(s + k).xy)); }
    return q;
  }
  if (kind == 20) {           // gcurve: two Newton steps on f / 2 (the signed distance near the curve)
    vec2 q = w;
    for (int k = 0; k < 2; k++) {
      vec2 u = q - A.xy;
      float f2 = 0.5 * (A.z * dot(u, u) + 2.0 * dot(B.xy, u) + A.w);
      vec2 g = A.z * u + B.xy;
      float gg = dot(g, g);
      if (gg > 0.0) q -= f2 * g / gg;
    }
    return q;
  }
  return w + vec2(1e30);
}
void main() {
${sphere ? glsl`  vec3 n = normalize(vP);
  vec2 z = vec2(n.x, -n.y) / max(1.0 - n.z, 1e-7);   // S = 0, N = infinity (the conjugate lift's inverse)` : `  vec2 z = uCenter + (gl_FragCoord.xy - uVp.xy - 0.5 * uVp.zw) * uInvScale;`}
  vec2 w = mapPoint(z);
  vec2 dx = dFdx(w), dy = dFdy(w);
  bool fin = cfin(w);
  if (!(cfin(dx) && cfin(dy))) { dx = vec2(0.0); dy = vec2(0.0); }
${sphere ? '' : `  bool nb = false, bend = false;
  vec2 wxf, wxb, wyf, wyb;
`}  vec4 acc = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= uTN || !fin) break;
    vec4 K = R(6 * i), A = R(6 * i + 1), B = R(6 * i + 2), Cf = R(6 * i + 3), E = R(6 * i + 4), G = R(6 * i + 5);
    int kind = int(K.x + 0.5);
    if (kind < 10) {
      float L = areaLevel(kind, K, A, B, w);
      vec2 gL = vec2(areaLevel(kind, K, A, B, w + dx), areaLevel(kind, K, A, B, w + dy)) - L;
      float sd = L / max(length(gL), 1e-30);                    // signed distance in device px, positive inside
${sphere ? '' : `      if (abs(sd) < 0.5 * max(uDpr, 0.55 * E.w) + uDpr + PRE_REACH) {
        if (!nb) {
          wxf = mapPoint(z + vec2(uInvScale.x, 0.0)); wxb = mapPoint(z - vec2(uInvScale.x, 0.0));
          wyf = mapPoint(z + vec2(0.0, uInvScale.y)); wyb = mapPoint(z - vec2(0.0, uInvScale.y));
          vec2 fx = wxf - w, bx = w - wxb, fy = wyf - w, by = w - wyb;
          bend = cx_abs(fx - bx) > PRE_BEND * max(cx_abs(fx), cx_abs(bx)) || cx_abs(fy - by) > PRE_BEND * max(cx_abs(fy), cx_abs(by));
          nb = true;
        }
        if (bend) {
          float lxf = areaLevel(kind, K, A, B, wxf), lxb = areaLevel(kind, K, A, B, wxb);
          float lyf = areaLevel(kind, K, A, B, wyf), lyb = areaLevel(kind, K, A, B, wyb);
          float lo = min(min(min(L, lxf), min(lxb, lyf)), lyb), hi = max(max(max(L, lxf), max(lxb, lyf)), lyb);
          if (abs(lo) < 1e37 && abs(hi) < 1e37 && (lo > 0.0 || hi < 0.0)) sd = L > 0.0 ? 1e30 : -1e30;
        }
      }
`}      float cov = clamp(sd + 0.5, 0.0, 1.0);
      // the w-plane's grid, pulled back: lines of Re w and Im w every G.x, faded where they crowd
      vec2 gx = vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y)));
      vec2 dg = abs(fract(w / G.x + 0.5) - 0.5) * G.x / max(gx, vec2(1e-30));
      vec2 fade = smoothstep(vec2(5.0 * uDpr), vec2(12.0 * uDpr), G.x / max(gx, vec2(1e-30)));
      vec2 lg = clamp(0.5 * uDpr - dg + 0.5, 0.0, 1.0) * fade;
      vec3 c = mix(Cf.rgb, E.rgb, 0.4 * max(lg.x, lg.y));
      float a = Cf.a * cov;
      acc = vec4(c * a, a) + acc * (1.0 - a);
      // the boundary: a band of half width bw over a casing in uHalo at uHaloA one css pixel wider each side, as the
      // curves below have, so the band reaches 3:1 against the colour it covers in either theme
      float bw = 0.5 * max(uDpr, 0.55 * E.w);
      float cc = clamp(bw + uDpr - abs(sd) + 0.5, 0.0, 1.0) * uHaloA;
      acc = vec4(uHalo * cc, cc) + acc * (1.0 - cc);
      float ce = clamp(bw - abs(sd) + 0.5, 0.0, 1.0) * 0.9;
      acc = vec4(E.rgb * ce, ce) + acc * (1.0 - ce);
    } else if (kind == 19) {
      // a curve formula's piece: g = 0 (formula K.z; K.w = 1: a complex piece, g = A - B as the pair of formulas K.z
      // (Re) and K.z + 1 (Im)), restricted to the formula B.x > 0 (when B.x >= 0). Distance in device px |g| / |dg|
      // with dg the larger of the forward and backward differences along dw/dx, dw/dy. A crossing is where g is
      // linear at pixel scale: forward and backward differences that disagree by more than half the larger one are a
      // jump (a branch cut) or a pole (g from -inf to +inf: the differences differ by 1.3-1.7x), not a crossing
      int gi = int(K.z + 0.5);
      float pd;
      float s0, s1;
      vec4 sa, sb;
      levelStencil(gi, gi + 1, K.w > 0.5, 5, w, dx, dy, s0, sa, s1, sb);
      if (K.w > 0.5) {
        vec2 D = vec2(s0, s1), Dx = vec2(sa.x, sb.x), Dy = vec2(sa.y, sb.y), Bx = vec2(sa.z, sb.z), By = vec2(sa.w, sb.w);
        vec4 dF = vec4(Dx - D, Dy - D), dB = vec4(D - Bx, D - By);
        float lf = length(dF), lb = length(dB), lm = max(lf, lb);
        if (!(length(D) < 1e30) || !(lm < 1e30) || length(dF - dB) > 0.5 * lm + 1e-30) continue;
        pd = length(D) / max(lm, 1e-30);
      } else {
        float L = s0;
        vec2 gF = sa.xy - L;
        vec2 gB = L - sa.zw;
        float lf = length(gF), lb = length(gB), lm = max(lf, lb);
        if (!(abs(L) < 1e30) || !(lm < 1e30) || length(gF - gB) > 0.5 * lm + 1e-30) continue;
        pd = abs(L) / max(lm, 1e-30);
      }
      float cov = 1.0;
      if (B.x > -0.5) {
        int ri = int(B.x + 0.5);
        float RL, rl;
        vec4 rs, rt;
        levelStencil(ri, ri, false, 3, w, dx, dy, RL, rs, rl, rt);
        vec2 gR = rs.xy - RL;
        float sr = RL / max(length(gR), 1e-30);
        cov = RL > -1e30 ? clamp(sr + 0.5, 0.0, 1.0) : 0.0;
      }
      float hw = 0.5 * E.w;
      float ch = clamp(hw + uDpr - pd + 0.5, 0.0, 1.0) * uHaloA * cov;
      acc = vec4(uHalo * ch, ch) + acc * (1.0 - ch);
      float cl = clamp(hw - pd + 0.5, 0.0, 1.0) * Cf.a * cov;
      acc = vec4(Cf.rgb * cl, cl) + acc * (1.0 - cl);
    } else {
      vec2 e = w - curveNear(kind, K, A, B, w);
      float g = length(e);
      vec2 nv = g > 0.0 ? e / g : vec2(0.0);
      float pd = g > 0.0 ? g / max(length(vec2(dot(nv, dx), dot(nv, dy))), 1e-30) : 0.0;   // device px
      float hw = 0.5 * E.w;
      float ch = clamp(hw + uDpr - pd + 0.5, 0.0, 1.0) * uHaloA;
      acc = vec4(uHalo * ch, ch) + acc * (1.0 - ch);
      float cl = clamp(hw - pd + 0.5, 0.0, 1.0) * Cf.a;
      acc = vec4(Cf.rgb * cl, cl) + acc * (1.0 - cl);
    }
  }
  o = acc;
}
`;

