// The Mountain King's log sum as one loop (src/glsllogs.js, #4044). The example "In the Hall of the Mountain King" opened in
// the steps view (Everywhere, on the plane) and left until the gauge is ready, every stage the page hands to shaderSource
// that holds the log sum kept (Page.addScriptToEvaluateOnNewDocument), and:
// - some stages hold the log sum's function (cxs2r0_f: the sum of its second step's 29 logs), and in each it calls clog
//   from 3 sites: its first term, and the loop's P and Q (29 written out, a compiled copy each where a compiler inlines
//   every call: Direct3D's FXC behind ANGLE, the Vulkan drivers);
// - where a stage holds the log sum's sheet code (cxs2r0_s), it calls clog from 6 sites (58 written out);
// - the gauge is ready and the left pane drawn: the programs that hold the loop linked and drew.
// info: each stage holding the log sum, its length and inlined KiB (ci/glsl_inline.js, as Direct3D's FXC gets it) with its
// copies of clog, and the gauge's ready (ms from the example's load).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (ci/glsl_inline.js as a module: a command file has no require)
const { inline } = (() => { const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(path.join(DIR, '..', '..', 'ci', 'glsl_inline.js'), 'utf8'))(m, m.exports); return m.exports; })();
const SRC = `(() => { const S = WebGL2RenderingContext.prototype.shaderSource; window.__mkSrc = [];
  WebGL2RenderingContext.prototype.shaderSource = function (sh, src) { if (/\\bvec2 cxs2r0_f\\(/.test(src) && !window.__mkSrc.includes(src)) window.__mkSrc.push(src); return S.call(this, sh, src); }; })();`;
const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: SRC });
// (the text of the function named name in a stage, and its call sites of fn)
const body = (src, name) => {
  const m = new RegExp(`^(?:vec[24]|float|int|bool) ${name}\\([^\\n]*\\{\\n`, 'm').exec(src);
  if (!m) return null;
  const rest = src.slice(m.index + m[0].length);
  return rest.slice(0, rest.search(/^\}/m));
};
const sites = (text, fn) => (text.match(new RegExp(`\\b${fn}\\(`, 'g')) || []).length;

const EX = exampleNames().indexOf('In the Hall of the Mountain King');
ok('the example is listed', EX >= 0, EX);
await go(`http://localhost:${PORT}/test.html?ns=mkl${Date.now()}&view=steps`);
await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
const t0 = await ev(`(__cmwExample(${EX}), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), performance.now())`);
const up = await settled({ max: 300000, until: 'window.__cmwSteps && __cmwSteps().ready.ready && __cmwSvFixed()' });
info.readyMs = Math.round((await ev('performance.now()')) - t0);
ok('the gauge is ready and the carried colour fixed up', !!(up && up.ok), up);
const pane = await ev("(() => { const p = __cmwPaneStatus('L'); return { t: p.t, pending: !!p.pending, compiling: !!p.compiling }; })()");
ok('the left pane is drawn, nothing pending or compiling', pane.t > t0 && !pane.pending && !pane.compiling, pane);

const srcs = await ev('window.__mkSrc || []');
ok('some stages hold the log sum (cxs2r0_f)', srcs.length > 0, srcs.length);
info.stages = srcs.map((src) => {
  const f = body(src, 'cxs2r0_f'), s = body(src, 'cxs2r0_s'), r = inline(src);
  return { chars: src.length, kib: +(r.size / 1024).toFixed(1), clogCopies: r.copies.get('clog') || 0, fSites: f === null ? null : sites(f, 'clog'), sSites: s === null ? null : sites(s, 'clog') };
});
ok('in each stage the log sum calls clog from 3 sites', info.stages.every((x) => x.fSites === 3), info.stages.map((x) => x.fSites));
ok('in each stage holding it, the log sum\'s sheet code calls clog from 6 sites', info.stages.every((x) => x.sSites === null || x.sSites === 6), info.stages.map((x) => x.sSites));
await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
info.logs = (await logs()).filter((l) => /error|exception|GL_INVALID|feedback/i.test(l.t + ' ' + l.m) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', info.logs.length === 0, info.logs);
return { pass: fails.length === 0, fails, info };
