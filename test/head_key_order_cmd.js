// The Landscape's head puts its Height key before the strip ([key][Height row][⋯]) however the page came to the Landscape (#3743): a page
// switched to it from the plane (where the colour key sits on the plot, and the strip is already in the head) lays its head out as a page
// loaded on the Landscape does, the same order of the key and the strip and the same places (0 px); then, after a Height change, as a
// page loaded on the Landscape with that Height. On the desk, 1440 × 900, at a device pixel ratio of 1 and 2. A command file for a CDP
// daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const ST = { steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50 };
const LAND = { scope: 'all', surf: 'land', go: 0, now: true };
// the head's shown items, each its id (or first class) and its left edge, and the strip's own controls the same way
const HEAD = `(() => { const at = (c) => (c.id || c.className.split(' ')[0]) + '@' + Math.round(c.getBoundingClientRect().left);
  return { head: [...document.querySelector('#paneL .pane-head').children].filter((c) => c.getClientRects().length).map(at), foot: [...document.getElementById('leftFoot').children].map(at) }; })()`;
const keyFirst = (r) => !!r && r.head.findIndex((s) => s.startsWith('leftLegend@')) >= 0 && r.head.findIndex((s) => s.startsWith('leftLegend@')) < r.head.findIndex((s) => s.startsWith('leftFoot@'));
const same = (a, b) => !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
const page = async (ns, st, land) => {
  await load(ns, st);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
  if (land) { await ev(`__cmwSteps(${JSON.stringify(LAND)}); 1`); }
  await settled({ max: 60000 }); await settle();
};
// (a page loaded on the Landscape: the steps view's place in the state, S.sv)
const onLand = (h) => Object.assign({}, ST, { height: h, sv: { at: 0, T: 1, scope: 'all', surf: 'land' } });
await view(1440, 900, false, false);
for (const dpr of [1, 2]) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: dpr, mobile: false });
  await page('hko' + dpr + 'a' + Date.now(), onLand('log'), false);
  const loaded = await ev(HEAD);
  await page('hko' + dpr + 'b' + Date.now(), Object.assign({}, ST, { height: 'log' }), true);
  const switched = await ev(HEAD);
  await ev(`(document.querySelector('#heightSeg [data-v="abs"]').click(), 1)`); await settled({ max: 30000 }); await settle();
  const changed = await ev(HEAD);
  await page('hko' + dpr + 'c' + Date.now(), onLand('abs'), false);
  const loadedAbs = await ev(HEAD);
  info['dpr ' + dpr] = { loaded, switched, changed, loadedAbs };
  ok(`dpr ${dpr}: a page loaded on the Landscape puts the Height key before the strip`, keyFirst(loaded), loaded);
  ok(`dpr ${dpr}: a page switched to the Landscape from the plane lays its head out as a page loaded on it (the key before the strip, the same places)`, keyFirst(switched) && same(switched, loaded), { switched, loaded });
  ok(`dpr ${dpr}: after a Height change, the head is laid out as a page loaded on the Landscape with that Height`, keyFirst(changed) && same(changed, loadedAbs), { changed, loadedAbs });
}
await send('Emulation.clearDeviceMetricsOverride', {});
return { pass: fails.length === 0, fails, info };
