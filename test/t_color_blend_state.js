'use strict';
// The colour plot's blend states (#4027, src/gl/05-frames-2d-draws.js, no GPU): the plain plot and the no-value colour
// are drawn in one blend state, ONE, ONE_MINUS_SRC_ALPHA with blending on, so that a renderer that builds a pipeline per
// state (ANGLE's Vulkan and Metal back ends, llvmpipe) builds one for both, and the warm draw (plotWarm) draws one.
//   (a) colorPass, run on a GL stub that records the blend state of each draw: the plain plot's state is the no-value
//       colour's; it leaves the frames' state (blending on, ONE, ONE_MINUS_SRC_ALPHA) as it found it, also after a
//       faded plot; with the alpha not written (Inside regions' mask) the plain plot is drawn with blending off;
//   (b) plotWarm has one entry, and its entries and the no-value colour draw one state;
//   (c) that state is exact for the plain plot because every program drawColorPlot draws it with (color, cauchy,
//       cauchyF, colorStandIn) writes alpha 1.0 outside the no-value branch: source + destination x (1 - 1) = source.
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
// colorPass and plotWarm as the source has them, in a closure with the stub, a write mask whose alpha is maskA and the
// switch as the source sets it (plotOneBlend, PLOT_ONE_BLEND's)
const plotWarm = /\n {2}const plotWarm = ([^;\n]+);/.exec(text);
check('plotWarm is found in the GPU layer', !!plotWarm);
const oneBlend = /\n {2}const PLOT_ONE_BLEND = (true|false);/.exec(text);
check('PLOT_ONE_BLEND is found in the GPU layer', !!oneBlend);
const ONE_BLEND = !oneBlend || oneBlend[1] === 'true';
const make = new Function('gl', 'maskA', 'const PLOT_ONE_BLEND = ' + ONE_BLEND + ', plotOneBlend = PLOT_ONE_BLEND, plotSeen = () => {}, u4f = () => {}, dcUniforms = () => {}, empty = () => null, vpX = 0, vpY = 0, fw = 8, fh = 8;\n'
  + fnText(text, 'colorPass') + `\nreturn { colorPass, plotWarm: ${plotWarm ? `(${plotWarm[1]})()` : 'null'} };`);
const drawn = (sts, maskA = true) => {
  const s = stub(), G = make(s.gl, maskA);
  for (const st of sts) G.colorPass(null, st, 1);
  return { draws: s.draws, after: s.blend ? 'on ' + s.fn.join(',') : 'off', G };
};
const ON = 'on ' + FRAMES.fn.join(','), FRAMES_AFTER = ON;

// ---- (a) ----
// (PLOT_ONE_BLEND true: the plain plot is in the no-value colour's state; false, the switch off: it is drawn with blending off)
{
  const plain = drawn([{}]), nv = drawn([{ noValue: true }]);
  if (ONE_BLEND) {
    check('the plain plot is drawn in the no-value colour\'s blend state', plain.draws[0] === nv.draws[0], { plain: plain.draws, noValue: nv.draws });
    check('that state is blending on, ONE, ONE_MINUS_SRC_ALPHA', plain.draws[0] === ON, plain.draws);
  } else {
    check('the plain plot is drawn with blending off', plain.draws[0] === 'off', plain.draws);
    check('the no-value colour is drawn blending on, ONE, ONE_MINUS_SRC_ALPHA', nv.draws[0] === ON, nv.draws);
  }
  check('the plain plot and the no-value colour leave the frames\' state as they found it', plain.after === FRAMES_AFTER && nv.after === FRAMES_AFTER, [plain.after, nv.after]);
  const seq = drawn([{ alpha: 0.5 }, {}, { under: true }, {}, { dstAlpha: true }, {}]);
  check('after a faded, an under and a dstAlpha plot, the plain plot is drawn in its own state', [seq.draws[1], seq.draws[3], seq.draws[5]].every((d) => d === plain.draws[0]), seq.draws);
  const masked = drawn([{}], false);
  check('with the alpha not written (Inside regions\' mask), the plain plot is drawn with blending off', masked.draws[0] === 'off', masked.draws);
  check('and blending is on after it', masked.after === FRAMES_AFTER, masked.after);
}
// ---- (b) ----
{
  const { G } = drawn([]);
  const W = G.plotWarm;
  check(`plotWarm has ${ONE_BLEND ? 'one entry' : 'two entries'}`, Array.isArray(W) && W.length === (ONE_BLEND ? 1 : 2), W);
  const all = drawn([...(W || []), { noValue: true }]).draws;
  if (ONE_BLEND) check('plotWarm\'s entries and the no-value colour draw one blend state', new Set(all).size === 1, all);
  else check('plotWarm\'s entries and the no-value colour draw the plain plot\'s state and the no-value colour\'s', new Set(all).size === 2, all);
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
console.log(`${n - bad}/${n} passed`);
process.exit(bad ? 1 : 0);
