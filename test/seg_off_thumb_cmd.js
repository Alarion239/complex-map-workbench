// A segmented row's chosen chip looks the same whether the row was measured in place (its sliding thumb, .seg::before, at --seg-x and
// --seg-w) or not (the chosen button draws the chip itself), on and off (#3721):
// - the desk's ⋯ pop-up: the Cauchy parts, off for a curve with no pole inside (F = z² − 1 over the unit circle), "Both" chosen. The chip
//   the thumb draws is the chip the button draws with the row's --seg-w taken away in place: the same fill and the same border, dimmed as
//   the off radio is (pixels, sampled 4 px in from the chip's left edge and on that edge, at mid-height). The thumb of an on chosen radio
//   (the Phase style) is drawn at full strength;
// - the phone's Display sheet, which hides the thumb: the chosen button's chip after a desk → phone switch (the row measured on the
//   desk) equals the chip of a fresh phone page (never measured), its border included: the off "Both" and an on chosen chip (the
//   Landscape's Height); and a row pressed in the sheet (its --seg-w then set) draws its chosen chip as the row did before the press, its
//   border included (the Height, picked away and back).
// Light and dark, at a device pixel ratio of 1 and 2. The focused off look (#3703) is steps_foot_focus's. A command file for a CDP
// daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
// (F = z² − 1 over the unit circle, in the Cauchy style: no pole inside, so the parts are off, "Both" chosen)
const ST = { shapes: [{ id: 's1', kind: 'circle', c: [0, 0], r: 1, ci: 0, visible: true }], steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50, dc: 'cauchy' };
const LAND = { scope: 'all', surf: 'land', go: 0, now: true };
const size = async (w, h, dark, mobile, dpr) => { await view(w, h, dark, mobile); await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }); await settle(); };
const open = async (ns) => {
  await load(ns, ST);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
  await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
  await ev(`__cmwSelect('s1'); 1`);
  await settled({ max: 15000, until: '!__cmwSteps().moving' });
};
const sheet = async () => {
  await ev(`(document.querySelector('.ph-dsp').click(), 1)`);
  await settled({ max: 8000, until: `!!document.querySelector('.ph-sheet.open[data-k="display"]')`, only: true }); await settle();
  // (the sheet puts the focus on its first row when it opens: taken away, so no ring is drawn on the chips read)
  await settled({ max: 3000, until: `document.activeElement !== document.body`, only: true });
  await ev(`(document.activeElement.blur(), 1)`); await settle();
};
// the chosen chip of the row `sel`, in the page: its box, whether the row is measured (--seg-w) and its thumb's opacity
const CHIP = (sel) => `(() => { const g = document.querySelector('${sel}'); if (!g) return null; g.scrollIntoView({ block: 'center' }); const r = g.querySelector('[aria-checked="true"]').getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { l: r.left, t: r.top, w: r.width, h: r.height, clip: { x: Math.floor(gr.left) - 4, y: Math.floor(gr.top) - 4, width: Math.ceil(gr.width) + 8, height: Math.ceil(gr.height) + 8 }, segW: g.style.getPropertyValue('--seg-w'), thumb: getComputedStyle(g, '::before').opacity, off: g.querySelector('[aria-checked="true"]').getAttribute('aria-disabled') === 'true' }; })()`;
// the chip's fill (4 px in from its left edge) and its left border, at mid-height, in the screenshot's pixels
const sample = async (sel) => {
  await settle();
  const c = await ev(CHIP(sel));
  if (!c) return null;
  const im = await img(c.clip), s = im.w / c.clip.width;
  const px = (x, y) => { const i = (Math.min(im.h - 1, Math.max(0, Math.floor((y - c.clip.y) * s))) * im.w + Math.min(im.w - 1, Math.max(0, Math.floor((x - c.clip.x) * s)))) * (im.ch || 3); return [im.data[i], im.data[i + 1], im.data[i + 2]]; };
  const y = c.t + c.h / 2;
  return { fill: px(c.l + 4, y), edge: px(c.l + 0.5, y), segW: c.segW, thumb: c.thumb, off: c.off };
};
const near = (a, b, tol = 6) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const same = (a, b) => !!a && !!b && near(a.fill, b.fill) && near(a.edge, b.edge);
for (const dark of [false, true]) for (const dpr of [1, 2]) {
  const tag = `${dark ? 'dark' : 'light'}, device pixel ratio ${dpr}`;
  // the desk's ⋯ pop-up: the thumb's chip against the button's own (--seg-w taken away in place)
  await size(1440, 900, dark, false, dpr);
  await open('segoffd' + Date.now());
  await ev(`(${BTN}.click(), 1)`); await settle();
  const thumbC = await sample('.disp-pop #cauchySeg');
  const style = await ev(`(() => { const g = document.querySelector('.disp-pop #cauchySeg'); const v = [g.style.getPropertyValue('--seg-x'), g.style.getPropertyValue('--seg-w')]; g.style.removeProperty('--seg-x'); g.style.removeProperty('--seg-w'); return v; })()`);
  const ownC = await sample('.disp-pop #cauchySeg');
  await ev(`(() => { const g = document.querySelector('.disp-pop #cauchySeg'); g.style.setProperty('--seg-x', ${JSON.stringify(style[0])}); g.style.setProperty('--seg-w', ${JSON.stringify(style[1])}); return 1; })()`);
  info[`desk ${tag}`] = { thumbC, ownC };
  ok(`the desk's ⋯ pop-up (${tag}): the off "Both" is chosen and its row measured, its chip drawn by the thumb`, !!thumbC && thumbC.off && !!style[1] && style[1] !== '0px' && ownC && !ownC.segW, { thumbC, ownC, style });
  ok(`the desk's ⋯ pop-up (${tag}): the off chosen chip the thumb draws is the chip the button draws, dimmed the same, with the same border`, same(thumbC, ownC), { thumbC, ownC });
  const onT = await ev(`getComputedStyle(document.querySelector('#paneL #dcSeg'), '::before').opacity`);
  ok(`the desk (${tag}): the thumb of an on chosen radio (the Phase style) is at full strength`, onT === '1', onT);
  await ev(`(${BTN}.click(), 1)`); await settle();
  // the phone's Display sheet: after a desk → phone switch (the row measured on the desk) against a fresh phone page
  await size(390, 844, dark, true, dpr);
  await sheet();
  const offMeasured = await sample('.ph-sheet #cauchySeg');
  await size(1440, 900, dark, false, dpr);
  await ev(`__cmwSteps(${JSON.stringify(LAND)}); 1`); await settled({ max: 60000 }); await settle();
  await size(390, 844, dark, true, dpr);
  await sheet();
  const onMeasured = await sample('.ph-sheet #heightSeg');
  await open('segoffp' + Date.now());
  await sheet();
  const offFresh = await sample('.ph-sheet #cauchySeg');
  await open('segoffq' + Date.now());
  await ev(`__cmwSteps(${JSON.stringify(LAND)}); 1`); await settled({ max: 60000 }); await settle();
  await sheet();
  const onFresh = await sample('.ph-sheet #heightSeg');
  const h0 = await ev(`document.querySelector('.ph-sheet #heightSeg [aria-checked="true"]').dataset.v`);
  for (const v of [h0 === 'abs' ? 're' : 'abs', h0]) {
    await ev(`(document.querySelector('.ph-sheet #heightSeg [data-v="${v}"]').click(), 1)`);
    await settled({ max: 20000 }); await settle();
  }
  await ev(`(document.activeElement && document.activeElement.blur(), 1)`);
  const onPressed = await sample('.ph-sheet #heightSeg');
  info[`phone ${tag}`] = { offMeasured, offFresh, onMeasured, onFresh, onPressed };
  ok(`the phone's Display sheet (${tag}): the rows read were measured on the desk, and the fresh page's were not`, !!offMeasured && !!offMeasured.segW && !!onMeasured && !!onMeasured.segW && !!offFresh && !offFresh.segW && !!onFresh && !onFresh.segW && offMeasured.off && offFresh.off, { offMeasured, offFresh, onMeasured, onFresh });
  ok(`the phone's Display sheet (${tag}): the off chosen "Both" after a desk → phone switch is the fresh page's chip, its border included`, same(offMeasured, offFresh), { offMeasured, offFresh });
  ok(`the phone's Display sheet (${tag}): an on chosen chip (the Landscape's Height) after a desk → phone switch is the fresh page's chip, its border included`, same(onMeasured, onFresh), { onMeasured, onFresh });
  ok(`the phone's Display sheet (${tag}): the Landscape's Height pressed in the sheet (away and back, its row now measured) draws its chosen chip as before the press, its border included`, !!onPressed && !!onPressed.segW && onPressed.segW !== '0px' && same(onFresh, onPressed), { onFresh, onPressed });
}
await send('Emulation.clearDeviceMetricsOverride', {});
return { pass: fails.length === 0, fails, info };
