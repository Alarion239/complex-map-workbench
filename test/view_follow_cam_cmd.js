// The Landscape's View row (3/4, Top, Front) follows the camera between strip builds (#3741): the preset it checks is the one the
// camera is at or turning to (camPreset), else none, with the strip not built again (the same row element throughout). On the desk,
// 1440 × 900, the row where the strip puts it (in the ⋯ pop-up):
// - Top picked: Top is checked;
// - the camera then turned by a mouse drag on the plot (the pop-up closed): nothing is checked, 3/4, the first radio, is the row's one
//   Tab stop, and the row draws no chip (its sliding thumb hidden: no --seg-w, ::before not displayed);
// - Reset camera pressed (a turn to the 3/4 camera, no build): 3/4 is checked;
// - the pop-up opened again shows that same row element, its state as read;
// - Top picked again, then a drag at Top's pitch (88°, the orbit's limit) that leaves Top's yaw and comes back across its start pixel
//   (where the camera is at Top again) and on past it, then lets go with a speed (a coast): the row's checked state changes once in all,
//   from Top to none, once the camera is at rest; not while the drag or the coast turns it.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const ST = { steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50 };
const LAND = { scope: 'all', surf: 'land', go: 0, now: true };
const popOpen = async () => { if (!(await ev(`!!document.querySelector('#leftFoot #viewSeg')`)) && !(await ev(`!!document.querySelector('.disp-pop')`))) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
const popShut = async () => { if (await ev(`!!document.querySelector('.disp-pop')`)) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
// the row held from its first read (window.__vs), whether it is in the page or lent to a closed pop-up: which radio is checked, which is
// the Tab stop; and the camera in degrees
const ROW = `(() => { const g = window.__vs; const bs = [...g.querySelectorAll('[role="radio"]')], c = __cmwState().cam;
  return { checked: bs.filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.dataset.v).join(), stops: bs.filter((b) => b.tabIndex === 0).map((b) => b.dataset.v).join(),
    cam: [Math.round(c.yaw * 180 / Math.PI), Math.round(c.pitch * 180 / Math.PI)], segW: g.style.getPropertyValue('--seg-w'), thumb: getComputedStyle(g, '::before').display }; })()`;
await view(1440, 900, false, false);
const ns = 'viewcam' + Date.now();
await load(ns, ST);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
await ev(`__cmwSteps(${JSON.stringify(LAND)}); 1`); await settled({ max: 60000 }); await settle();
await popOpen();
await ev(`(window.__vs = document.getElementById('viewSeg'), window.__cr = document.querySelector('#leftFoot .cam-reset, .disp-pop .cam-reset'), 1)`);
// Top picked
await ev(`(window.__vs.querySelector('[data-v="top"]').click(), 1)`); await settled({ max: 8000 }); await settle();
const rTop = await ev(ROW);
info.top = rTop;
ok('Top picked: Top is checked, the row\'s one Tab stop, and the camera at Top', rTop.checked === 'top' && rTop.stops === 'top' && rTop.cam.join() === '-90,88', rTop);
// the camera turned by a drag on the plot
await popShut();
const pc = await ev(`(() => { const b = document.getElementById('plotL').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
await drag(pc[0], pc[1], pc[0] + 140, pc[1] + 50);
await settled({ max: 15000 }); await settle();
const rDrag = await ev(ROW);
info.drag = rDrag;
ok('the camera turned by a drag, the strip not built: nothing is checked and 3/4 is the row\'s one Tab stop', rDrag.checked === '' && rDrag.stops === 'iso' && rDrag.cam.join() !== '-90,88', rDrag);
// (read with the pop-up open: a row lent to the closed pop-up has no computed style)
await popOpen();
const rChip = await ev(ROW);
ok('the camera turned by a drag: the row draws no chip, its sliding thumb hidden', rChip.checked === '' && !rChip.segW && rChip.thumb === 'none', rChip);
await popShut();
// Reset camera: a turn to the 3/4 camera
await ev(`(window.__cr.click(), 1)`); await settled({ max: 8000 }); await settle();
const rReset = await ev(ROW);
info.reset = rReset;
ok('Reset camera pressed, the strip not built: 3/4 is checked, the row\'s one Tab stop, the camera at 3/4', rReset.checked === 'iso' && rReset.stops === 'iso' && rReset.cam.join() === '-38,30', rReset);
// the pop-up opened again: the same row
await popOpen();
const same = await ev(`document.getElementById('viewSeg') === window.__vs`);
ok('the row in the page is the row read throughout (kept, not built again)', same === true, same);
// a drag across Top's yaw at its pitch, then a coast: each change of the row's checked state logged with the camera's motion then
await ev(`(window.__vs.querySelector('[data-v="top"]').click(), 1)`); await settled({ max: 8000 }); await settle();
await popShut();
await ev(`(() => { window.__log = []; const mo = new MutationObserver(() => { const c = __cmwState().cam; window.__log.push([[...window.__vs.querySelectorAll('[role="radio"]')].filter((b) => b.getAttribute('aria-checked') === 'true').map((b) => b.dataset.v).join(), Math.round(c.yaw * 1800 / Math.PI) / 10]); }); mo.observe(window.__vs, { subtree: true, attributes: true, attributeFilter: ['aria-checked'] }); window.__mo = mo; return 1; })()`);
const x0 = pc[0], y0 = pc[1];
const mouse = (type, x, extra = {}) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y: y0, button: 'left' }, extra));
await mouse('mouseMoved', x0, { button: 'none' });
await mouse('mousePressed', x0, { clickCount: 1 });
for (const x of [x0 + 10, x0 + 20, x0 + 30, x0 + 20, x0 + 10, x0, x0 - 10, x0 - 20, x0 - 30]) { await mouse('mouseMoved', x, { buttons: 1 }); await new Promise((r) => setTimeout(r, 30)); }
await mouse('mouseReleased', x0 - 30, { clickCount: 1 });
await settled({ max: 15000 }); await settle();
const log = await ev(`(window.__mo.disconnect(), window.__log)`);
const rCoast = await ev(ROW);
info.coast = { log, row: rCoast };
const changes = log.filter((e, i) => i === 0 || e[0] !== log[i - 1][0]);
ok('a drag across Top\'s yaw at its pitch, then a coast: the row changes once, from Top to none, at rest', rTop.checked === 'top' && changes.length === 1 && changes[0][0] === '' && rCoast.checked === '' && rCoast.cam.join() !== '-90,88', { log, row: rCoast });
return { pass: fails.length === 0, fails, info };
