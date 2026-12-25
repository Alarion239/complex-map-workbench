'use strict';
// The colour plot's blend states (#4027, src/gl/05-frames-2d-draws.js, no GPU): the plain plot and the no-value colour
// are drawn in one blend state, ONE, ONE_MINUS_SRC_ALPHA with blending on, so that a renderer that builds a pipeline per
// state (ANGLE's Vulkan and Metal back ends, llvmpipe) builds one for both, and the warm draw (PLOT_WARM) draws one.
//   (a) colorPass, run on a GL stub that records the blend state of each draw: the plain plot's state is the no-value
//       colour's; it leaves the frames' state (blending on, ONE, ONE_MINUS_SRC_ALPHA) as it found it, also after a
//       faded plot; with the alpha not written (Inside regions' mask) the plain plot is drawn with blending off;
//   (b) PLOT_WARM has one entry, and its entries and the no-value colour draw one state;
//   (c) that state is exact for the plain plot because every program drawColorPlot draws it with (color, cauchy,
//       cauchyF, colorStandIn) writes alpha 1.0 outside the no-value branch: source + destination x (1 - 1) = source;
//   (d) Inside regions at rest (svColourIn, src/app/19-steps-view.js), run with svMask on a stub of drawScene and of the
//       GPU layer's write mask, clears and colorPass: the plot is drawn before the regions' fills with every channel
//       written, in that one state (so the page builds no pipeline of the plot for a colour-only write), its alpha then
//       cleared to 0 alone, the fills write the alpha alone, and nothing writes the colour between the plot and
//       keepInAlpha; a glide's frame (svMask's paint) still draws its plot after the fills, its colour alone, blending
//       off; and warmColorPlot draws that colour-only state when asked to (a false), every channel by default.
// Run: node test/t_color_blend_state.js
const { glText, fnText, braced } = require('./src_text');
const text = glText();
let bad = 0, n = 0;
const check = (name, ok, info) => { n++; if (!ok) { bad++; console.log('FAIL', name, JSON.stringify(info)); } };

// ---- a GL stub: the blend enable and factors, and the state of each draw ----
const K = { BLEND: 1, ONE: 2, ZERO: 3, ONE_MINUS_SRC_ALPHA: 4, DST_ALPHA: 5, CONSTANT_ALPHA: 6, ONE_MINUS_CONSTANT_ALPHA: 7, ONE_MINUS_DST_ALPHA: 8, TRIANGLES: 9 };
const FRAMES = { blend: true, fn: [K.ONE, K.ONE_MINUS_SRC_ALPHA, K.ONE, K.ONE_MINUS_SRC_ALPHA] };
function stub() {
  const s = { blend: FRAMES.blend, fn: FRAMES.fn.slice(), draws: [] };
  s.gl = Object.assign({}, K, {
    enable: (c) => { if (c === K.BLEND) s.blend = true; },
    disable: (c) => { if (c === K.BLEND) s.blend = false; },
    blendFunc: (a, b) => { s.fn = [a, b, a, b]; },
    blendFuncSeparate: (a, b, c, d) => { s.fn = [a, b, c, d]; },
    blendColor: () => {},
    bindVertexArray: () => {},
    drawArrays: () => { s.draws.push(s.blend ? 'on ' + s.fn.join(',') : 'off'); },
  });
  return s;
}
// colorPass and PLOT_WARM as the source has them, in a closure with the stub and a write mask whose alpha is maskA
const plotWarm = /\n {2}const PLOT_WARM = ([^;\n]+);/.exec(text);
check('PLOT_WARM is found in the GPU layer', !!plotWarm);
const make = new Function('gl', 'maskA', 'const u4f = () => {}, dcUniforms = () => {}, empty = () => null, vpX = 0, vpY = 0, fw = 8, fh = 8;\n'
  + fnText(text, 'colorPass') + `\nreturn { colorPass, PLOT_WARM: ${plotWarm ? plotWarm[1] : 'null'} };`);
const drawn = (sts, maskA = true) => {
  const s = stub(), G = make(s.gl, maskA);
  for (const st of sts) G.colorPass(null, st, 1);
  return { draws: s.draws, after: s.blend ? 'on ' + s.fn.join(',') : 'off', G };
};
const ON = 'on ' + FRAMES.fn.join(','), FRAMES_AFTER = ON;

// ---- (a) ----
{
  const plain = drawn([{}]), nv = drawn([{ noValue: true }]);
  check('the plain plot is drawn in the no-value colour\'s blend state', plain.draws[0] === nv.draws[0], { plain: plain.draws, noValue: nv.draws });
  check('that state is blending on, ONE, ONE_MINUS_SRC_ALPHA', plain.draws[0] === ON, plain.draws);
  check('the plain plot and the no-value colour leave the frames\' state as they found it', plain.after === FRAMES_AFTER && nv.after === FRAMES_AFTER, [plain.after, nv.after]);
  const seq = drawn([{ alpha: 0.5 }, {}, { under: true }, {}, { dstAlpha: true }, {}]);
  check('after a faded, an under and a dstAlpha plot, the plain plot is drawn in the same state', [seq.draws[1], seq.draws[3], seq.draws[5]].every((d) => d === ON), seq.draws);
  const masked = drawn([{}], false);
  check('with the alpha not written (Inside regions\' mask), the plain plot is drawn with blending off', masked.draws[0] === 'off', masked.draws);
  check('and blending is on after it', masked.after === FRAMES_AFTER, masked.after);
}
// ---- (b) ----
{
  const { G } = drawn([]);
  const W = G.PLOT_WARM;
  check('PLOT_WARM has one entry', Array.isArray(W) && W.length === 1, W);
  const all = drawn([...(W || []), { noValue: true }]).draws;
  check('PLOT_WARM\'s entries and the no-value colour draw one blend state', new Set(all).size === 1, all);
}
// ---- (c) ----
{
  // (a GLSL constant's text: from `const NAME = ` to the template's closing backtick)
  const glslOf = (name) => {
    const i = text.indexOf(`  const ${name} = `);
    if (i < 0) return null;
    const a = text.indexOf('`', i) + 1;
    return text.slice(a, text.indexOf('`;', a));
  };
  // (the programs drawColorPlot draws with, by the fragment constant their definition ends with)
  const PROGS = { color: 'COLORPLOT_FS', cauchy: 'CAUCHY_FS', cauchyF: 'CAUCHYF_FS', colorStandIn: 'COLOR_STANDIN_FS' };
  const names = /pname: cp \? '(\w+)' : cz \? '(\w+)' : '(\w+)'/.exec(fnText(text, 'colorPlotOf'));
  check('colorPlotOf names the programs cauchyF, cauchy and color', !!names && names.slice(1).join() === 'cauchyF,cauchy,color', names);
  check('drawColorPlot\'s stand-in is colorStandIn', /program\('colorStandIn'\)/.test(fnText(text, 'drawColorPlot')));
  for (const [p, fs] of Object.entries(PROGS)) {
    check(`${p}'s fragment stage is ${fs}`, new RegExp(`\\n {4}${p}: \\{[^\\n]*fs: \\(\\) => [^\\n]*\\b${fs} \\}`).test(text), p);
    let src = glslOf(fs);
    if (src && fs === 'COLORPLOT_FS') {
      const at = src.indexOf('if (uNoValue == 1)');
      check('COLORPLOT_FS has its no-value branch', at >= 0);
      if (at >= 0) src = src.slice(0, at) + src.slice(at + braced(src, at, 'the no-value branch').length);
    }
    const outs = src ? [...src.matchAll(/\bo = vec4\(([^;]*)\);/g)].map((m) => m[1]) : [];
    check(`${fs} writes the plot's colour`, outs.length > 0, fs);
    check(`${fs} writes alpha 1.0 wherever it writes the plain plot`, outs.every((o) => /,\s*1\.0\s*$/.test(o)), outs);
  }
}
// ---- (d) ----
{
  const { appText } = require('./src_text');
  const app = appText();
  // (the GPU layer's side: the write mask, clearRGB and colorPass as the source has them, on the stub; each draw and clear
  // logged with the channels it writes)
  const s = stub(), log = [];
  const cm = (r, g, b, a) => [r, g, b, a].map((x) => (x ? 1 : 0)).join('');
  const L = new Function('gl', 'log', 'cm', `let ok = true, maskRGB = true, maskA = true, cmNow = [true, true, true, true];
    const u4f = () => {}, dcUniforms = () => {}, empty = () => null, vpX = 0, vpY = 0, fw = 8, fh = 8;
    function colorMask(r, g, b, a) { cmNow = [!!r, !!g, !!b, !!a]; }
    gl.clear = () => log.push('clear ' + cm(...cmNow));
    gl.clearColor = () => {};
    ${fnText(text, 'writeMask')}\n${fnText(text, 'clearRGB')}\n${fnText(text, 'colorPass')}
    return { writeMask, clearRGB, colorPass, mask: () => cm(...cmNow) };`)(s.gl, log, cm);
  const draw = (what) => { const k = s.draws.length; s.gl.drawArrays(); log.push(`${what} ${L.mask()} ${s.draws[k]}`); };
  const GLR = {
    writeMask: L.writeMask, clearRGB: L.clearRGB, keepInAlpha: (probe) => { if (!probe) log.push('keepInAlpha'); return true; },
    drawColorPlot: (st) => { const k = s.draws.length; L.colorPass(null, st, 1); log.push(`plot ${L.mask()} ${s.draws[k]}`); return true; },
    begin: () => {}, blit: () => {},
  };
  // (the app's side: svMask and svColourIn, drawScene a stub that calls its under hook, draws one fill and calls its over hook)
  const V = new Function('GLR', 'draw', `const SV = { fix: true, maskFix: true }, TH = { planeRGB: [1, 1, 1] };
    const withSolidRegions = (f) => f(), shapeStage = () => 0, stagePullbacks = () => {}, svStagedMask = () => {}, reptHatch = () => {}, refusedHatch = () => {};
    const svStage = () => 0, stageMap = () => ({}), svCanvas = () => null, svProxy = () => ({});
    let svMaskCv = null, svColCv = null;
    function drawScene(mp, map, role, opt) { if (opt.under) opt.under(); draw('fill'); if (opt.over) opt.over(); }
    ${fnText(app, 'svMask')}\n${fnText(app, 'svColourIn')}
    return { svMask, svColourIn };`)(GLR, draw);
  const pane = { pw: 8, ph: 8, dpr: 1, ctx: { setTransform: () => {} } };
  V.svColourIn(pane, {});
  const at = (re) => log.findIndex((e) => re.test(e));
  const iPlot = at(/^plot /), iFill = at(/^fill /), iKeep = at(/^keepInAlpha/);
  check('at rest Inside regions, the plot is drawn with every channel written', iPlot >= 0 && log[iPlot].startsWith('plot 1111'), log);
  check('in the one blend state of the plain plot Everywhere (blending on, ONE, ONE_MINUS_SRC_ALPHA)', iPlot >= 0 && log[iPlot] === 'plot 1111 ' + ON, log);
  check('before the regions\' fills', iPlot >= 0 && iFill >= 0 && iPlot < iFill, log);
  check('then its alpha alone is cleared, before the fills', iPlot >= 0 && log.slice(iPlot + 1, iFill).includes('clear 0001'), log);
  check('the fills write the alpha alone', iFill >= 0 && log[iFill].startsWith('fill 0001'), log);
  check('nothing writes the colour between the plot and keepInAlpha', iPlot >= 0 && iKeep > iPlot && log.slice(iPlot + 1, iKeep).every((e) => !/^(clear|fill|plot) 1/.test(e)), log);
  log.length = 0;
  V.svMask(pane, {}, undefined, { paint: () => GLR.drawColorPlot({}) });
  const gPlot = at(/^plot /), gFill = at(/^fill /);
  check('a glide\'s frame over the mask still draws its plot after the fills, its colour alone, blending off', gPlot > gFill && gFill >= 0 && log[gPlot] === 'plot 1110 off', log);
  // (warmColorPlot on the stub: the write mask each of its plots is drawn with)
  const masks = [];
  const W = new Function('gl', 'masks', `let ok = true, maskRGB = true, maskA = true, cmNow = [true, true, true, true];
    function colorMask(r, g, b, a) { cmNow = [!!r, !!g, !!b, !!a]; }
    const scissorBox = () => [0, 0, 1, 1], setScissor = () => {}, scissored = (r, f) => f();
    const drawColorPlot = () => { masks.push(cmNow.map((x) => (x ? 1 : 0)).join('')); return true; };
    ${fnText(text, 'writeMask')}\nconst PLOT_WARM = [{}], PLOT_WARM_UNITS = 1;\n${fnText(text, 'warmColorPlot')}
    return warmColorPlot;`)(Object.assign({}, s.gl, { getParameter: () => 0, isEnabled: () => true, activeTexture: () => {}, bindTexture: () => {}, useProgram: () => {}, TEXTURE0: 0 }), masks);
  W({});
  check('warmColorPlot draws every channel by default', masks.join() === '1111', masks);
  masks.length = 0;
  W({}, false);
  check('and the colour alone with a false, the state of a glide\'s plots over the regions\' mask', masks.join() === '1110', masks);
}
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
