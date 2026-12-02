// The carried fill's source-point read on chains with a cut (issue #1108): a glide frame drawn by the carried meshes
// (__cmwForceForward(['__svGlide'])) is the exact picture of the map at the same u (the inverse pass), the colour layer alone, at
// most FRAC of the pixels more than TOL levels apart, away from the cut's image (the pixels within CUT_PX of it, the band, are
// compared apart with the same bounds, the seam left out: the pixels within SEAM_PX of the cut's image itself, where the
// exact pass blends the two sides by their cover and the meshes draw the cut hard, at most SEAM_MAX of the band). Square root and its sheets, the Logarithm of an annulus, and a square root with its
// cut turned to 60° (a saved state), at u = GLIDE_U. The measure is steps_region_centre_cmd.js's.
// Controls, each of which must fail the same measure:
// - the comparator: the mesh frame at GLIDE_U against the exact picture at WRONG_U;
// - an induced fault in the read: the fill's fragment stage reads the source point READ_SHIFT_PX pixels off (the shader
//   source is rewritten before the chain's programs compile; the examples only).
// The CPU reference (test/lib/sheet_ref.js) over the band, in the Phase style (smooth but at zeros) with canvasL's strokes
// and words left out (the grid, the axes and the cuts' marks lie on the values the band carries): on REF_PX of the band's
// pixels, half of them where the two frames are more than TOL apart, the reference finds the front point on some sheet at
// all but REF_NONE of them, on a copy at more than REF_COPY of them, and its colour is the exact frame's at all but FRAC
// of those it grades (the pixels whose front point is the principal sheet's: a copy's are graded by measure's band, the
// mesh frame against the exact one, #2895), which hold at least REF_APART of such pixels apart; the mesh frame is the
// reference's there too, at all but FRAC of them. Controls, each of which must fail: the reference on the principal sheet
// alone finds none at more than CONTROL_NONE of them; the reference at WRONG_U, and the reference that colours each front
// point next to the source cut (the ray at the chain's cut angle) as the point on the cut's other lip, each put more than
// CONTROL_MIN_FRAC of them over TOL.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (TOL levels of 255 per channel and FRAC of the pixels, as steps_region_centre_cmd.js; measured on the two chains: max 5 and
// 204 levels at a few pixels, at most 0.01 % over TOL; the band around the cut's image, compared apart: 6.2 % and 8.0 % over TOL.
// A control must put more than CONTROL_FACTOR times FRAC over TOL: measured,
// the wrong u 98 %, the read 3 px off 3.4 % and 8.2 %)
const TOL = 6, FRAC = 0.002, CONTROL_FACTOR = 10, CONTROL_MIN_FRAC = CONTROL_FACTOR * FRAC;
// (u of the glide frame, the wrong u of the comparator control; CUT_PX the half-width of the band around the cut's image that
// is left out; WHITE a channel above which a pixel is paper, left out when both frames have paper there; MIN_PIXELS the least
// count compared; the cut's image: LIP_SAMPLES points of each lip of the source cut, |z| from 10^LIP_LOG[0] to 10^LIP_LOG[1],
// mapped on every sheet the frame draws. GLIDE_U is no simple fraction: at u = 1/2 the logarithm's copies k and k + 2 lie
// alike, the frame tells them apart by its draw order alone, and the square root's cut images lie on the pixels' diagonals)
const GLIDE_U = 0.4, WRONG_U = 0.75, CUT_PX = 10, WHITE = 250, MIN_PIXELS = 5000, LIP_SAMPLES = 4000, LIP_LOG = [-6, 4];
// (the seam: the pixels within SEAM_PX of the cut's image, which the band rows leave out. The cut is a discontinuity of the
// colour: the exact pass blends a pixel across it by each side's cover (test/lib/sheet_ref.js's samples), the carried
// meshes and their strips draw it as a hard edge, so on the cut's own pixels the two differ by design, not by a defect. The
// seam is the map's (the CPU twin's image of the lips), not where the frames differ, and is at most SEAM_MAX of the band,
// so a seam grown wide fails the row. SEAM_JOIN_PX: the longest segment it follows between two lip points)
const SEAM_PX = 1, SEAM_MAX = 0.2, SEAM_JOIN_PX = 40;
// (on the seam the CPU reference blends the two sides by 8 x 8 samples of the pixel, a box filter, and the exact pass by its
// own cover: graded against the exact frame within SEAM_TOL there, TOL elsewhere; measured at most 7 levels apart)
const SEAM_TOL = 2 * TOL;
// (READ_SHIFT_PX: the induced fault's shift of the read, in pixels along x)
const READ_SHIFT_PX = 3;
// (the reference's pixels and bounds, at u = 0.4 over the whole band, every sheet's lips: measured, none at 0 % on both
// (square root 1200 pixels, 319 of them covered (sampled across the pixel); logarithm 1200, 145 covered), the front on a
// copy at 59 % and 60 %. Graded, the pixels whose front is the principal sheet's: 378 and 459, none over TOL (at most 1
// level), of the pixels apart none and 24 (all graded); the mesh frame none and 5.2 % over TOL there (#1108: the square
// root's seam lies on its copy and across the cut, measure's band). The principal sheet alone finds none at 69 % and 62 %,
// the wrong u puts 99 % and 72 % over TOL, the other lip 42 % and 10 %)
const REF_PX = 1200, REF_NONE = 0.01, REF_COPY = 0.2, REF_MIN_N = 300, REF_APART = 0.8, CONTROL_NONE = 0.3;
// (the reference reads plane b's Phase colour at REF_PHASE_R of the frame's smaller half-side from its 0, at each value's
// argument: the colour is arg w's alone, within 4 levels along a ray from 20 to 300 px, rvA measured)
const REF_PHASE_R = 0.6;
// (each chain: cut, its source cut's angle in degrees, where the reference leaves out a point on it and its control
// flips one beside it; sing, its branch points in plane z, where the reference seeds and holds Newton's steps; points,
// the cut's image sampled)
const CUTS = [
  { example: 'Square root and its sheets', cut: 180, sing: [[0, 0]] },
  { example: 'Logarithm of an annulus', cut: 180, sing: [[0, 0]] },
  // (a cut that is not horizontal: the strips' difference along the cut's ray, both lips; a saved state, not an example)
  { example: 'Square root, its cut turned to 60°', state: { steps: [{ type: 'root', params: { n: 2, cut: 60 }, on: true }] }, cut: 60, sing: [[0, 0]] },
];
// (the example names: the CDP kit's exampleNames(); the frames kept once still: grab, test/lib/held_frames.js)
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PD = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pixel_diff.js'), 'utf8')), REF = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'sheet_ref.js'), 'utf8'));
const names = exampleNames();
// (the frame kept once the programs are linked and it is still)
const keep = async (what, tag) => { await settled({ max: 20000 }); return ok(what, await grab(tag), null); };
// the exact frame at exactU, then the mesh frame at meshU, compared: {n, max, over, paths}. fault: the induced fault is in the
// page's shaders from the start
// (page code, after a glide frame at GLIDE_U: the band's mask, mask[y * W + x] = 1 within CUT_PX of the cut's image, and the
// seam's, seam[y * W + x] = 1 within SEAM_PX of it, with cv, rc, k, W and H. The image: each lip of the source cut (the ray at
// c.cut, a hair to either side) mapped by the glide's CPU twin on each sheet the frame draws, the chain as it is and its
// copies, while __cmwEval answers for one; the seam follows it along the segments between a lip's consecutive points, every
// half pixel, a segment over SEAM_JOIN_PX left out (the image torn there, not a stretch of it))
const MASK = (c) => `const cv = document.getElementById('canvasL'), rc = cv.getBoundingClientRect(), k = cv.width / rc.width, W = cv.width, H = cv.height;
    const mask = new Uint8Array(W * H), seam = new Uint8Array(W * H), lips = [], th = ${c.cut} * Math.PI / 180, hi = __cmwSteps().glide.b;
    for (const e of [1e-9, -1e-9]) for (let q = 0; q < ${LIP_SAMPLES}; q++) { const r = Math.pow(10, ${LIP_LOG[0]} + ${LIP_LOG[1] - LIP_LOG[0]} * q / ${LIP_SAMPLES}); lips.push([r * Math.cos(th + e), r * Math.sin(th + e)]); }
    const dev = (w) => { const p = __cmwW2S('L', w[0], w[1]); return [(p[0] - rc.left) * k, (p[1] - rc.top) * k]; };
    const mark = (A, x, y, n) => { x = Math.round(x); y = Math.round(y); for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) A[Y * W + X] = 1; } };
    for (let sh = 0; sh < 8; sh++) {
      const ws = __cmwEval('cpuMap', Object.assign({ mode: 1, base: 0, hi, t: ${GLIDE_U} }, sh ? { sheet: sh } : {}), lips);
      if (!ws) break;
      const P = ws.map((w) => (w ? dev(w) : null));
      P.forEach((p, q) => {
        if (!p) return;
        mark(mask, p[0], p[1], ${CUT_PX});
        const nx = q + 1 < P.length && (q + 1) % ${LIP_SAMPLES} !== 0 ? P[q + 1] : null, L = nx ? Math.hypot(nx[0] - p[0], nx[1] - p[1]) : 0;
        if (!nx || L > ${SEAM_JOIN_PX}) { mark(seam, p[0], p[1], ${SEAM_PX}); return; }
        for (let t = 0; t <= L; t += 0.5) mark(seam, p[0] + (nx[0] - p[0]) * t / L, p[1] + (nx[1] - p[1]) * t / L, ${SEAM_PX});
      });
    }`;
// the steps view opened on scene c: example ex, after the page code pre (run before the chain's programs compile); or c's
// saved state (its programs compile as the page starts, before pre), with the colour plane T = 1
const open = async (c, ex, tag, pre) => {
  if (c.state) await loadView('steps', `${tag}${Date.now()}`, c.state);
  else await go(`http://localhost:${PORT}/test.html?view=steps&ns=${tag}${Date.now()}`);
  await settled({ max: 30000, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function"' });
  if (pre) await ev(pre);
  if (c.state) await ev('__cmwSteps({ T: 1 }); 1');
  else await ev(`__cmwExample(${ex}); 1`);
  await settled({ max: 20000 });
};
const measure = async (c, ex, { exactU = GLIDE_U, meshU = GLIDE_U, fault = false } = {}) => {
  await open(c, ex, 'regcut', fault ? `(() => { const P = WebGL2RenderingContext.prototype, f = P.shaderSource; P.shaderSource = function (s, src) { return f.call(this, s, src.replace('vec2 sa = vP;', 'vec2 sa = vP + ${READ_SHIFT_PX}.0 * dFdx(vP);')); }; return 1; })()` : '');
  await ev(`__cmwSet('lines', false); __cmwSet('morphPaths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: ${exactU} }); 1`);
  await keep(`${c.example}: the exact frame is drawn`, 'exact');
  const exact = await ev('__cmwSteps().glide.path');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${meshU} }); 1`);
  await keep(`${c.example}: the mesh frame is drawn`, 'mesh');
  const mesh = await ev('__cmwSteps().glide.path');
  const r = await ev(`(() => {
    ${MASK(c)}
    const M = window.__heldPx.mesh, E = window.__heldPx.exact;
    let n = 0, over = 0, max = 0, bn = 0, bover = 0, bmax = 0, sn = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = 4 * (y * W + x);
      if (E[i] > ${WHITE} && E[i + 1] > ${WHITE} && E[i + 2] > ${WHITE} && M[i] > ${WHITE} && M[i + 1] > ${WHITE} && M[i + 2] > ${WHITE}) continue;
      const d = Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2]));
      if (mask[y * W + x]) { if (seam[y * W + x]) { sn++; continue; } bn++; bmax = Math.max(bmax, d); if (d > ${TOL}) bover++; continue; }
      n++; max = Math.max(max, d); if (d > ${TOL}) over++;
    }
    return { n, max, over: +(over / n).toFixed(4), band: { n: bn, max: bmax, over: +(bover / bn).toFixed(4), seam: +(sn / Math.max(1, bn + sn)).toFixed(4) } };
  })()`);
  r.paths = [exact, mesh];
  return r;
};
// the CPU reference over the band: plane b parked, then the exact and the mesh frames at GLIDE_U, in the Phase style with
// canvasL's strokes and words left out; REF_PX of the band's pixels (half where the frames are more than TOL apart) worked
// out (o: __sheetRef's own options over these) and graded against the exact frame and the mesh frame: { n, none, graded,
// over and max (against the exact frame), meshOver (against the mesh frame, off the seam: of meshN pixels), copy (the share whose front is on a copy), flipped, apart (the share
// of the apart pixels graded) }
const reference = async (c, ex, runs) => {
  await open(c, ex, 'regref', `(() => { const p = CanvasRenderingContext2D.prototype; for (const k of ['stroke', 'strokeRect', 'fillText', 'strokeText']) { const g = p[k]; p[k] = function (...a) { if (this.canvas.id !== 'canvasL') return g.apply(this, a); }; } ${PD.SCRIPT} ${REF.SCRIPT} return 1; })()`);
  await ev(`__cmwSet('lines', false); __cmwSet('morphPaths', false); __cmwSet('dc', 'phase'); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }); __cmwSteps({ scope: 'all', surf: 'plane', park: 1 }); 1`);
  await keep(`${c.example}: plane b's parked frame is drawn`, 'base');
  await ev(`__cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example}: the exact frame is drawn (the reference's)`, 'exact');
  await ev(`__cmwForceForward(['__svGlide']); __cmwSteps({ park: ${GLIDE_U} }); 1`);
  await keep(`${c.example}: the mesh frame is drawn (the reference's)`, 'mesh');
  return ev(`(() => {
    ${MASK(c)}
    const M = window.__heldPx.mesh, E = window.__heldPx.exact, apart = [], near = [];
    for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
      if (!mask[y * W + x]) continue;
      const i = 4 * (y * W + x);
      if (E[i] > ${WHITE} && E[i + 1] > ${WHITE} && E[i + 2] > ${WHITE} && M[i] > ${WHITE} && M[i + 1] > ${WHITE} && M[i + 2] > ${WHITE}) continue;
      (Math.max(Math.abs(E[i] - M[i]), Math.abs(E[i + 1] - M[i + 1]), Math.abs(E[i + 2] - M[i + 2])) > ${TOL} ? apart : near).push([x, y]);
    }
    const pick = (L, m) => (L.length <= m ? L : Array.from({ length: m }, (_, k) => L[Math.floor(k * L.length / m)]));
    const pa = pick(apart, ${REF_PX / 2}), px = pa.concat(pick(near, ${REF_PX / 2}));
    const g = __heldAt.exact.g;
    return ${JSON.stringify(runs)}.map((o) => {
      const r = __sheetRef(Object.assign({ frame: 'exact', base: 'base', px, cut: ${c.cut}, sing: ${JSON.stringify(c.sing)}, phase: ${REF_PHASE_R}, spec: { mode: 1, base: 0, hi: g.b, t: g.u } }, o, o.t != null ? { spec: { mode: 1, base: 0, hi: g.b, t: o.t } } : {}));
      let graded = 0, over = 0, max = 0, meshOver = 0, meshN = 0, gApart = 0, apart0 = 0;
      // (graded: the pixels whose front point is the chain's as it is, the principal sheet's; a copy's, or a blend of both
      // across the cut, are graded mesh against exact, measure's band, #2895)
      r.sheet.forEach((sh, p) => { if (sh === 0 && p < pa.length) apart0++; });
      const off = (col, F, i) => Math.max(...[0, 1, 2].map((ch) => Math.abs(col[ch] - F[i + ch])));
      r.col.forEach((col, p) => { if (!col || r.sheet[p] !== 0) return; const i = 4 * (px[p][1] * W + px[p][0]), d = off(col, E, i), onSeam = seam[px[p][1] * W + px[p][0]]; graded++; if (p < pa.length) gApart++; max = Math.max(max, d); if (d > (onSeam ? ${SEAM_TOL} : ${TOL})) over++; if (!onSeam) { meshN++; if (off(col, M, i) > ${TOL}) meshOver++; } });
      const share = (m) => +(m / Math.max(1, graded)).toFixed(4);
      return { n: r.n, sheets: r.sheets, none: +(r.none / r.n).toFixed(4), copy: +(Object.keys(r.front).filter((sh) => +sh > 0).reduce((t, sh) => t + r.front[sh], 0) / r.n).toFixed(4), flipped: r.flipped, cover: r.cover, alike: r.alike, off: r.off, line: r.line, graded, apart: +(gApart / Math.max(1, apart0)).toFixed(4), apart0, over: share(over), max: Math.round(max), meshOver: +(meshOver / Math.max(1, meshN)).toFixed(4), meshN, band: [apart.length, near.length] };
    });
  })()`, 600000);
};
for (const c of CUTS) {
  const ex = c.state ? -1 : names.indexOf(c.example);
  ok(`${c.example}: the example is found`, !!c.state || ex >= 0, names.length);
  if (!c.state && ex < 0) continue;
  const r = await measure(c, ex);
  info[c.example] = r;
  ok(`${c.example}: the two frames are the inverse pass's and the carried mesh's`, r.paths[0] === 'inverse' && r.paths[1] === 'mesh', r);
  ok(`${c.example}: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of the pixels more than ${TOL} levels off`, r.n > MIN_PIXELS && r.over <= FRAC, r);
  ok(`${c.example}: the band of ${CUT_PX} px around the cut's image, its seam (${SEAM_PX} px, at most ${SEAM_MAX * 100} % of the band) left out: the carried mesh's frame is the exact picture, at most ${FRAC * 100} % of its pixels more than ${TOL} levels off`, r.band.n > 0 && r.band.seam <= SEAM_MAX && r.band.over <= FRAC, r.band);
  const wrongU = await measure(c, ex, { exactU: WRONG_U });
  info[`${c.example} (control: the exact picture at u = ${WRONG_U})`] = wrongU;
  ok(`${c.example} (control): the mesh frame against the exact picture at u = ${WRONG_U}: more than ${CONTROL_MIN_FRAC * 100} % of the pixels over ${TOL} levels`, wrongU.over > CONTROL_MIN_FRAC, wrongU);
  // (the read's fault is in the shaders from the start: a saved state's programs compile before it could be, so its scene
  // has no such control)
  if (!c.state) {
    const faulty = await measure(c, ex, { fault: true });
    info[`${c.example} (control: the read ${READ_SHIFT_PX} px off)`] = faulty;
    ok(`${c.example} (control): with the fill's read ${READ_SHIFT_PX} px off, more than ${CONTROL_MIN_FRAC * 100} % of the pixels over ${TOL} levels`, faulty.over > CONTROL_MIN_FRAC, faulty);
  }
  const [ref, alone, wrong, lip] = await reference(c, ex, [{}, { sheets: 1 }, { t: WRONG_U }, { flip: true }]);
  info[`${c.example} (the CPU reference)`] = { ref, alone, wrong, lip };
  ok(`${c.example}: the CPU reference finds the front point on some sheet at all but ${REF_NONE * 100} % of the band's pixels, on a copy at more than ${REF_COPY * 100} %`, ref.sheets > 1 && ref.none <= REF_NONE && ref.copy > REF_COPY, ref);
  ok(`${c.example}: the CPU reference's colour is the exact frame's on the band, at most ${FRAC * 100} % of the pixels graded more than ${TOL} levels off, with at least ${REF_APART * 100} % of the pixels where the two frames are apart graded`, ref.graded >= REF_MIN_N && ref.over <= FRAC && (ref.apart0 === 0 || ref.apart >= REF_APART), ref);
  ok(`${c.example}: the band of ${CUT_PX} px around the cut's image, its seam left out: the carried mesh's frame is the CPU reference's, at most ${FRAC * 100} % of the pixels graded more than ${TOL} levels off`, ref.graded >= REF_MIN_N && ref.meshOver <= FRAC, ref);
  ok(`${c.example} (control): the CPU reference on the principal sheet alone finds no point at more than ${CONTROL_NONE * 100} % of the band's pixels`, alone.none > CONTROL_NONE, alone);
  ok(`${c.example} (control): the CPU reference at u = ${WRONG_U} puts more than ${CONTROL_MIN_FRAC * 100} % of the band's pixels graded over ${TOL} levels`, wrong.over > CONTROL_MIN_FRAC, wrong);
  ok(`${c.example} (control): the CPU reference that reads each point next to the cut on its other lip puts more than ${CONTROL_MIN_FRAC * 100} % of the band's pixels graded over ${TOL} levels`, lip.flipped > 0 && lip.over > CONTROL_MIN_FRAC, lip);
}
return { pass: fails.length === 0, fails, info };
