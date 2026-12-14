// The Sphere's hole mask for a glide's sheet copies (#3501, the switch GLR.globeHoles, off by default): with the switch
// on, the copies of a glide drawn by the inverse pass are shaded only where the principal sheet is opaque in every
// texel within the mask's erosion, and the frame is the frame of painter's order (the switch off), byte for byte.
// Everywhere, lines, paths and strokes hidden, held frames (test/lib/held_frames.js):
// - √ ('Square root and its sheets', one copy) and the logarithm alone (four copies, sv.glide.globe_sheets' scene) on the
//   desk at u = 1/4, 1/2 and 3/4 and ARRIVE_EPS short of the arrival, and at u = 1/2 and the arrival at dpr 2 and on a
//   phone (390 x 844, dpr 3): the
//   switch's state read back (GLR.globeHoles, GLR.globeHolesWhy null when the mask drew), the mask's frames counted and
//   the stencil test on after every copy (GLR._holes.drawn, lost 0), alpha-to-coverage and the sample coverage off as
//   the mask is marked (GLR._holes.a2c), and the frame painter's: not a pixel apart;
// - the mask does something: it marks pixels (GLR._holes.marked, its target read back with the erosion applied). (The
//   globe's carried colour has no opacity of its own, svGlobeCarryInv's alpha 1 with its last layer opaque, so the
//   principal sheet is translucent only on its anti-aliased edge, which the erosion leaves to the copies: the
//   layer's opacity, __cmwSet('alpha'), is the regions' fills', and Inside regions the globe draws no copies);
// - controls on √ at u = 1/2: erosion 0 (GLR._holes.erode) leaves a pixel's samples the principal sheet does not cover
//   without the copy under them, so the frame is not painter's; every pixel marked (GLR._holes.all, the copy left out
//   wholly) is more than SHOWN_MIN pixels from painter's;
// - with the axes and the globe's lines drawn (they write depth), the frame is painter's;
// - the state given back on √ at u = 1/2: the mask called with a framebuffer bound and a state no frame holds (the
//   viewport moved, the scissor on, the blend off, alpha-to-coverage and the sample coverage on, unit 3 active, a
//   texture on unit 7: GLR._holes.probe) is taken and leaves each of them as painter's order from the same state does;
// - a lost and restored context on √ at u = 1/2: the mask's target is made again in the new context, and the mask's
//   frame is painter's;
// - Inside regions (no copies on the globe) and the principal sheet alone (__cmwSteps({ glideSheets: 1 })): the mask is
//   not taken, its reason 'list', and the frame is painter's;
// - the globe inverse programs the copies are drawn by (their fragment stages as linked, a shaderSource wrapper added by
//   Page.addScriptToEvaluateOnNewDocument, resolved by ci/glsl_inline.js's preprocess) hold neither discard nor
//   gl_FragDepth, which would run the stencil test after the shader; control: a stage with IX_REPT defined holds one.
// info: each scene's frame ms at u = 1/2 (__cmwTime(1)'s left pane, median of TIMES) with the switch off and on.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (ci/glsl_inline.js as a module: a command file has no require)
const { preprocess } = (() => { const m = { exports: {} }; new Function('module', 'exports', fs.readFileSync(path.join(DIR, '..', '..', 'ci', 'glsl_inline.js'), 'utf8'))(m, m.exports); return m.exports; })();
const SHOWN_MIN = 1000, ARRIVE_EPS = 1e-4, TIMES = 8;
const QUIET_UNTIL = "window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && !__cmwSteps().play && !(window.__cmwSphere && __cmwSphere().running)";
const quiet = () => settled({ floor: 400, max: 30000, until: QUIET_UNTIL });
// (the fragment stages the page compiles, kept as handed to shaderSource)
const SRC = `(() => { const S = WebGL2RenderingContext.prototype.shaderSource; window.__fsSrc = [];
  WebGL2RenderingContext.prototype.shaderSource = function (sh, src) { if (/\\bout vec4 o;/.test(src) && /uniform vec3 uEye;/.test(src) && /invWalk\\(w\\)/.test(src)) window.__fsSrc.push(src); return S.call(this, sh, src); }; })();`;
const inj = await send('Page.addScriptToEvaluateOnNewDocument', { source: SRC });
// (the left pane's pixels as shown, kept under k; differ: the pixels apart in any channel, and the most)
const keep = (k) => ev(`(() => { const c = document.getElementById('canvasL'), s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); (window.__pk = window.__pk || {})['${k}'] = g.getImageData(0, 0, s.width, s.height).data; return s.width * s.height; })()`);
const differ = (a, b) => ev(`(() => { const A = window.__pk['${a}'], B = window.__pk['${b}']; if (!A || !B || A.length !== B.length) return null; let n = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(A[i + c] - B[i + c])); if (d > 0) n++; mx = Math.max(mx, d); } return { n, max: mx }; })()`);
// (the frame's path and sheets, the switch and whether the mask drew: GLR.globeHolesWhy, null when it did)
const rec = () => ev('(() => { const g = __cmwSvGlobe(0, 0), why = GLR.globeHolesWhy; return { path: g.path, sheets: g.sheets, on: GLR.globeHoles, holes: why === null, why }; })()');
const med = (a) => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return +(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2).toFixed(1); };
const time = async () => { await ev('__cmwTime(1)'); const t = []; for (let i = 0; i < TIMES; i++) t.push((await ev('__cmwTime(1)')).left); return med(t); };
const SQRT = { id: '√', ex: 'Square root and its sheets', go: 0 };
const LOG = { id: 'log', state: { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps: [{ type: 'log', params: { cut: 180, k: 0 }, on: true }] }, go: 0 };
// (the fragment stages each page linked, gathered before the next page replaces them)
const srcs = [];
const gather = async () => { for (const t of (await ev('window.__fsSrc || []'))) if (!srcs.includes(t)) srcs.push(t); };
const open = async (sc) => {
  await gather();
  if (sc.ex) {
    await go(`http://localhost:${PORT}/test.html?ns=sph${Date.now()}&view=steps`);
    await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
    await ev(`__cmwExample(${exampleNames().indexOf(sc.ex)}); 1`); await settled({ max: 20000 });
  } else {
    const ns = `sph${Date.now()}`;
    await seed(ns, sc.state);
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
    await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
  }
};
// (a frame held at u past plane sc.go: scope, lines and strokes as given)
const held = async (sc, u, o = {}) => {
  await ev('if (window.__svScrubUp) { window.__svScrubUp(); window.__svScrubUp = null; } 1');
  await ev(`__cmwSet('lines', ${!!o.lines}); __cmwSet('paths', false); __cmwHideStrokes(${!o.lines}); __cmwSteps({ scope: '${o.scope || 'all'}', surf: 'sphere', go: ${sc.go}, now: true }); __cmwSteps({ park: ${sc.go} }); 1`);
  await quiet();
  await hold(sc.go + u); await ev(`__cmwSteps({ x: ${sc.go + u} }); 1`); await settled({ max: 30000 });
};
// (the frame with the switch off, then on: { off, on, diff, counters }; o.hook: GLR._holes' controls (erode, all), o.ms:
// both frames timed)
const pair = async (sc, u, o = {}) => {
  await ev('GLR.globeHoles = false; GLR._holes = { drawn: 0, lost: 0 }; 1'); await held(sc, u, o);
  const off = await rec(); await keep('off');
  const msOff = o.ms ? await time() : null;
  await ev(`GLR.globeHoles = true; GLR._holes = Object.assign({ drawn: 0, lost: 0, count: true }, ${JSON.stringify(o.hook || {})}); 1`); await held(sc, u, o);
  const on = await rec(); await keep('on');
  const msOn = o.ms ? await time() : null;
  const r = { off, on, diff: await differ('off', 'on'), counters: await ev('(() => { const h = Object.assign({}, GLR._holes); delete h.count; return h; })()') };
  if (o.ms) r.ms = { off: msOff, on: msOn };
  await ev('GLR.globeHoles = false; GLR._holes = null; 1');
  return r;
};
const same = (tag, r, why) => {
  info[tag] = r;
  if (why) { ok(`${tag}: the mask is not taken (${why}) and the frame is painter's`, r.on.on && !r.on.holes && r.on.why === why && !!r.diff && r.diff.n === 0, r); return; }
  ok(`${tag}: the inverse pass draws the copies (${r.on.sheets - 1}), the mask on with the switch and off without it`, r.on.path === 'inverse' && r.on.sheets >= 2 && r.on.on && r.on.holes && !r.off.on && r.off.why === 'off', { off: r.off, on: r.on });
  ok(`${tag}: the mask drew with alpha-to-coverage and the sample coverage off, and the stencil test was on after every copy`, r.counters.drawn > 0 && r.counters.lost === 0 && r.counters.a2c === false, r.counters);
  ok(`${tag}: the frame is painter's, not a pixel apart`, !!r.diff && r.diff.n === 0, r.diff);
};
try {
  // the desk: u 1/4, 1/2, 3/4 and the arrival
  await view(1440, 900, false, false);
  for (const sc of [SQRT, LOG]) {
    await open(sc);
    for (const [tag, u] of [['u ¼', 0.25], ['u ½', 0.5], ['u ¾', 0.75], ['arrival', 1 - ARRIVE_EPS]]) {
      const r = await pair(sc, u, { ms: tag === 'u ½' });
      same(`desk, ${sc.id}, ${tag}`, r);
      ok(`desk, ${sc.id}, ${tag}: the mask marks pixels`, r.counters.marked > 0, r.counters);
    }
    if (sc !== SQRT) continue;
    const e0 = info['desk, √, control: erosion 0'] = await pair(sc, 0.5, { hook: { erode: 0 } });
    ok('desk, √, control: erosion 0 leaves samples the principal sheet does not cover without the copy, not painter\'s frame', !!e0.diff && e0.diff.n > 0, e0.diff);
    const all = info['desk, √, control: every pixel marked'] = await pair(sc, 0.5, { hook: { all: true } });
    ok(`desk, √, control: every pixel marked, the copy left out, is more than ${SHOWN_MIN} px from painter's frame`, !!all.diff && all.diff.n > SHOWN_MIN, all.diff);
    same('desk, √, axes and lines', await pair(sc, 0.5, { lines: true }));
    await ev('GLR.globeHoles = true; GLR._holes = { drawn: 0, lost: 0, probe: {} }; 1'); await held(sc, 0.5);
    const pr = info['desk, √, the state given back'] = await ev('GLR._holes && GLR._holes.probe');
    await ev('GLR.globeHoles = false; GLR._holes = null; 1');
    ok('desk, √: called with a framebuffer bound and a state no frame holds, the mask is taken and leaves the framebuffer, viewport, scissor, blend, alpha-to-coverage, sample coverage and units 7 and active as painter\'s order does',
      !!pr && pr.took === true && pr.why === null && ['fb', 'view', 'sc', 'blend', 'a2c', 'cov', 'at', 'tex7'].every((k) => (pr.set || []).includes(k)) && Array.isArray(pr.moved) && pr.moved.length === 0, pr);
    await ev('GLR.globeHoles = true; 1'); await held(sc, 0.5);
    await ev('(window.__hlLose = GLR.gl.getExtension("WEBGL_lose_context"), __hlLose.loseContext(), 1)');
    await settled({ max: 10000, only: true, until: '!GLR.ok' });
    await ev('(__hlLose.restoreContext(), 1)');
    await settled({ max: 120000, until: 'GLR.ok' });
    await ev('GLR.globeHoles = false; 1');
    const lc = await pair(sc, 0.5);
    same('desk, √, after a lost and restored context', lc);
    ok('desk, √, after a lost and restored context: the mask marks pixels', lc.counters.marked > 0, lc.counters);
    same('desk, √, Inside regions', await pair(sc, 0.5, { scope: 'in' }), 'list');
    await ev('__cmwSteps({ glideSheets: 1 }); 1');
    same('desk, √, the principal sheet alone', await pair(sc, 0.5), 'list');
    await ev('__cmwSteps({ glideSheets: 0 }); 1');
  }
  // dpr 2 and a phone: u 1/2 and the arrival
  for (const [leg, w, h, mobile, dpr] of [['desk dpr 2', 1200, 800, false, 2], ['phone', 390, 844, true, 3]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
    for (const sc of [SQRT, LOG]) {
      await open(sc);
      for (const [tag, u] of [['u ½', 0.5], ['arrival', 1 - ARRIVE_EPS]]) same(`${leg}, ${sc.id}, ${tag}`, await pair(sc, u));
    }
  }
  // the copies' programs: no discard, no gl_FragDepth, as resolved by the preprocessor
  await gather();
  const live = srcs.map((s) => preprocess(s).text);
  info.programs = { linked: srcs.length, discard: live.filter((t) => /\bdiscard\b/.test(t)).length, fragDepth: live.filter((t) => /\bgl_FragDepth\b/.test(t)).length };
  ok('the globe inverse programs linked hold neither discard nor gl_FragDepth', srcs.length > 0 && info.programs.discard === 0 && info.programs.fragDepth === 0, info.programs);
  const rept = srcs.length ? preprocess(srcs[0].replace(/(#version[^\n]*\n)/, '$1#define IX_REPT 1\n')).text : '';
  ok('control: the same stage with IX_REPT defined holds a discard', /\bdiscard\b/.test(rept), rept.length);
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
info.logs = (await logs()).filter((l) => /error|exception|GL_INVALID|feedback/i.test(l.t + ' ' + l.m) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', info.logs.length === 0, info.logs);
return { pass: fails.length === 0, fails, info };
