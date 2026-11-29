// A phone's plane corner note stands clear of the context bar. On a phone the plane's LED is not laid out, so the left plane's
// lower left corner draws its busy notes ("Compiling…", the REPT cue) as a small pill on the canvas. The context bar slides in over
// the plane's foot when a shape is selected (it overlays the plane: the plane keeps its height), so a note at the plane's foot would be
// under the bar. The note rides up with the bar, as the plane's keys do (--ph-lift). The scene: the steps view, the chain's links held
// (?glhold), so the plane draws "Compiling…" on every frame. At 390 × 844 in the light and dark themes and at 360 × 640 in the light one:
// - control: nothing selected, no bar shows and the note's foot is 8 px above the plane's;
// - control: a shape selected, the bar shows over the plane's foot;
// - with the bar shown, the note drawn on that frame stands above the bar's top, inside the plane, and is the topmost thing at its middle
//   (no part of the bar).
// On a desktop (1280 × 800) with the shape selected, the note's foot is 8 px above the plane's, as it has always been.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SLACK = 0.5;   // layout rounding, px
const FOOT = 8;      // the note's gap above the plane's foot, px (cornerNote)
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const base = `http://localhost:${PORT}`;
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR && typeof __cmwCompileBox === 'function' && typeof __cmwSelect === 'function'";
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
// (the bar shown and its slide ended: its transform has gone)
const BAR_STILL = `(() => { const b = document.querySelector('.ph-ctx'); return !b || b.hidden || getComputedStyle(b).transform === 'none'; })()`;
const BAR_IN = `(() => { const b = document.querySelector('.ph-ctx'); return !!b && !b.hidden && b.classList.contains('in') && !b.classList.contains('under'); })()`;
// (the note drawn on the frame the pane's status is of: its box's time is the frame's)
const NOTE_NOW = "(() => { const s = __cmwPaneStatus('L'), b = __cmwCompileBox(); return !!s && !!b && b.t === s.t; })()";
// the note on the page: its box, the plane's canvas, the bar's box while it shows, and what stands topmost at the note's middle
const read = () => ev(`(() => {
  const s = __cmwPaneStatus('L'), b = __cmwCompileBox();
  if (!s || !b || b.t !== s.t) return null;
  const c = document.getElementById('canvasL').getBoundingClientRect(), bar = document.querySelector('.ph-ctx');
  const shown = !!bar && !bar.hidden && bar.classList.contains('in') && !bar.classList.contains('under');
  const br = shown ? bar.getBoundingClientRect() : null;
  const x = c.left + b.x, y = c.top + b.y, top = document.elementFromPoint(x + b.w / 2, y + b.h / 2);
  return { box: { x, y, w: b.w, h: b.h, bottom: y + b.h }, pane: { top: c.top, bottom: c.bottom }, foot: c.bottom - (y + b.h),
    bar: br && { top: br.top, bottom: br.bottom }, topmost: top ? top.id || top.className : null, underBar: !!(top && top.closest('.ph-ctx')) };
})()`);
const scene = async (tag, w, h, dark, phone) => {
  await view(w, h, dark, phone);
  const ns = 'pcn' + w + (dark ? 'd' : '') + Date.now() % 100000;
  await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'in', surf: 'plane' } });
  await go(`${base}/test.html?ns=${ns}&glhold&view=steps`);
  await settled({ max: 30000, panes: false, until: loaded });
  if (phone) await settled({ only: true, max: 20000, panes: false, until: `document.documentElement.classList.contains('ph')` });
  const a = await settled({ only: true, max: 20000, panes: false, until: NOTE_NOW });
  const none = info[tag + ' nothing selected'] = a.ok ? await read() : null;
  await ev("__cmwSelect('s1'), 1");
  if (phone) {
    await settled({ only: true, max: 20000, panes: false, until: BAR_IN });
    await settled({ only: true, max: 10000, panes: false, until: BAR_STILL });
  }
  await frames(); await frames();
  const b = await settled({ only: true, max: 20000, panes: false, until: NOTE_NOW });
  const sel = info[tag + ' a shape selected'] = b.ok ? await read() : null;
  return { none, sel };
};
for (const [w, h, dark] of [[390, 844, false], [390, 844, true], [360, 640, false]]) {
  const tag = `${w}×${h}${dark ? ' dark' : ''}`;
  const { none, sel } = await scene(tag, w, h, dark, true);
  ok(`${tag}: nothing selected, the note is drawn, no bar shows and its foot is ${FOOT} px above the plane's (control)`, !!none && !none.bar && Math.abs(none.foot - FOOT) <= 1, none);
  ok(`${tag}: a shape selected, the note is drawn and the bar shows over the plane's foot (control)`, !!sel && !!sel.bar && sel.bar.top < sel.pane.bottom - FOOT, sel);
  ok(`${tag}: with the bar shown, the note stands above the bar's top`, !!sel && !!sel.bar && sel.box.bottom <= sel.bar.top + SLACK, sel);
  ok(`${tag}: with the bar shown, the note is inside the plane`, !!sel && sel.box.y >= sel.pane.top - SLACK, sel);
  ok(`${tag}: with the bar shown, no part of the bar stands over the note's middle`, !!sel && !sel.underBar, sel);
}
{
  const tag = '1280×800 desktop';
  const { sel } = await scene(tag, 1280, 800, false, false);
  ok(`${tag}: a shape selected, the note's foot is ${FOOT} px above the plane's, as before`, !!sel && !sel.bar && Math.abs(sel.foot - FOOT) <= 1, sel);
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails: fails.slice(0, 30), info };
