// The carried layers' deferred colour (GLR.carryLayers' defer, #2909): a layer's fragments write their source points and the
// colour is evaluated once a pixel in one pass after them. Off by default; __cmwSteps({ deferredColour: true }) turns it on.
// The poly scene (z², then z + 0.2 z̄, a disc, Everywhere, 700 x 450) with the glide's frames forced onto the carried meshes
// (__cmwForceForward(['__svGlide'])), at a fixed glide clock, a glide 0 -> 1 with the switch off and then on, every frame of the
// left pane read from its canvas:
// - off: layered frames are drawn (GLR.carryLayerFrames grows) and none is deferred (GLR.carryDeferFrames stays);
// - on: layered frames are drawn and every one of them is deferred (carryDeferFrames grows with it);
// - the frames drawn at the same place with the switch off and on: the picture is close, within DIFF_MEAN of 255 in the mean
//   absolute change over the pane per frame. They are not the same to the pixel, by design: the shade pass takes its screen
//   derivatives across 2 x 2 pixels that can hold different sheets, where a layer's own fragment has its triangle's (whitened
//   specks where the sheets are pixel-dense: mean 0.4 to 4 of 255 on this scene, the worst channel about 160), the known
//   difference the bound holds.
// Controls: the same switch read off again against off is the same to the pixel (the reads are steady), and the frames of the
// off glide differ from one another (the glide moves the picture).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, CLOCK = 1000 / 20, DIFF_MEAN = 6;
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
await view(700, 450, false, false);
const ns = 'dfcol' + Date.now();
const state = Object.assign({}, BASE, { shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }], steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 } });
await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof GLR.carryDeferFrames === "function"' });
await ev(`(() => {
  const raf = window.__rafOrig || requestAnimationFrame.bind(window);
  const R = window.__rec = { on: false, fr: [], sets: {} };
  R.grab = () => { const c = document.getElementById('canvasL'); if (c && c.width) R.fr.push({ x: __cmwSteps().x, lay: GLR.carryLayerFrames(), def: GLR.carryDeferFrames(), img: c.getContext('2d').getImageData(0, 0, c.width, c.height).data.slice() }); };
  const tick = () => { if (!R.on) return; R.grab(); raf(tick); };
  R.start = () => { R.fr = []; R.on = true; raf(tick); return 1; };
  R.keep = (k) => { R.on = false; R.sets[k] = R.fr; R.fr = []; return R.sets[k].length; };
  // the layered frames of a set (the ones whose layered-frame count grew), by place
  R.layered = (k) => R.sets[k].filter((f, i) => i > 0 && f.lay > R.sets[k][i - 1].lay);
  R.counts = (k) => { const L = R.sets[k], a = L[0], b = L[L.length - 1]; return { layered: b.lay - a.lay, deferred: b.def - a.def }; };
  R.cmp = (ka, kb) => { const A = R.layered(ka), B = R.layered(kb), o = { paired: 0, same: 0, worstMean: 0, moved: 0 };
    for (const b of B) { const a = A.find((f) => Math.abs(f.x - b.x) < 1e-6); if (!a) continue; o.paired++; let s = 0; for (let k = 0; k < a.img.length; k += 4) s += Math.max(Math.abs(a.img[k] - b.img[k]), Math.abs(a.img[k + 1] - b.img[k + 1]), Math.abs(a.img[k + 2] - b.img[k + 2])); const m = s / (a.img.length / 4); if (m === 0) o.same++; if (m > o.worstMean) o.worstMean = m; }
    for (let i = 1; i < A.length; i++) { let s = 0; for (let k = 0; k < A[i].img.length; k += 4) s += Math.abs(A[i].img[k] - A[i - 1].img[k]); if (s > 0) o.moved++; }
    return o; };
  return 1;
})()`);
await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, half: false }), 1`);
await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
await ev(`__cmwForceForward(['__svGlide']), 1`);
await quiet();
const glide = async (key, on) => {
  await ev(`(__cmwSteps({ deferredColour: ${on}, go: 0, now: true, clock: ${CLOCK} }), 1)`);
  await quiet();
  await ev('(__rec.start(), __cmwSteps({ go: 1 }), 1)');
  const g = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
  ok(`${key}: the glide ends`, g.ok, g);
  await quiet();
  return ev(`(__rec.keep('${key}'), __rec.counts('${key}'))`);
};
await glide('warm', false);   // (the page's first glide builds its programs: not a reference)
const off = await glide('off', false), on = await glide('on', true), off2 = await glide('off2', false);
info.counts = { off, on, off2 };
ok('off: layered frames are drawn', off.layered >= 5, off);
ok('off: none is deferred', off.deferred === 0, off);
ok('on: layered frames are drawn', on.layered >= 5, on);
ok('on: every layered frame is deferred', on.deferred === on.layered, on);
const d = await ev(`__rec.cmp('off', 'on')`), c = await ev(`__rec.cmp('off', 'off2')`);
info.diff = d; info.control = c;
ok('off and on: the layered frames pair by place', d.paired >= 5, d);
ok(`off and on: each pair is within ${DIFF_MEAN} of 255 over the pane`, d.worstMean <= DIFF_MEAN, d);
ok('control: off read again is the same to the pixel in every frame', c.paired >= 5 && c.same === c.paired, c);
ok('control: the frames of the off glide differ from one another', d.moved >= 5, d);
await ev(`(__cmwSteps({ deferredColour: false, clock: 0 }), 1)`);
return { pass: fails.length === 0, fails, info };
