// The arrow keys in a segmented row with nothing chosen (#3740): the Landscape's View row (3/4, Top, Front) when the camera is turned
// by hand (a mouse drag on the plot), then the strip built (the Height picked away and back), so no radio is checked and the row's first radio
// is its one Tab stop. From the focused radio, → picks the next one and moves the focus to it (Top, then Front), → at the end wraps to 3/4, and ←
// goes back (Front); each pick turns the camera to that preset. Home and End pick the ends as before. On the desk, 1440 × 900, the row
// where the strip puts it (in the ⋯ pop-up); real key presses. A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const BTN = `document.querySelector('#paneL .pane-head .opts-btn:not(.pat-btn)')`;
const settle = async () => { await settled({ max: 8000, only: true }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const DEG = Math.PI / 180;
const ST = { steps: [{ type: 'custom', params: { expr: 'z^2 - 1', cut: 180 }, on: true }], srcView: { cx: 0, cy: 0, s: 110 }, nextId: 50 };
const LAND = { scope: 'all', surf: 'land', go: 0, now: true };
// the View row: its radios' values, which is checked, which is the Tab stop and which has the focus; the camera in degrees
const ROW = `(() => { const g = document.getElementById('viewSeg'); if (!g) return null; const bs = [...g.querySelectorAll('[role="radio"]')];
  const c = __cmwState().cam; const pick = (f) => (bs.find(f) || {}).dataset;
  return { checked: (pick((b) => b.getAttribute('aria-checked') === 'true') || {}).v || '', stops: bs.filter((b) => b.tabIndex === 0).map((b) => b.dataset.v),
    focus: (pick((b) => b === document.activeElement) || {}).v || (document.activeElement.id || document.activeElement.tagName), cam: [Math.round(c.yaw / ${DEG}), Math.round(c.pitch / ${DEG})] }; })()`;
const CAMS = { iso: [-38, 30], top: [-90, 88], front: [-90, 8] };
await view(1440, 900, false, false);
const ns = 'segnone' + Date.now();
await load(ns, ST);
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: 30000, until: 'window.MathJax && !!window.__cmwSteps && __cmwSteps().planes.length > 0' });
await ev(`__cmwSteps(${JSON.stringify(LAND)}); 1`); await settled({ max: 60000 }); await settle();
const popOpen = async () => { if (!(await ev(`!!document.querySelector('#leftFoot #viewSeg')`)) && !(await ev(`!!document.querySelector('.disp-pop')`))) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
const popShut = async () => { if (await ev(`!!document.querySelector('.disp-pop')`)) { await ev(`(${BTN}.click(), 1)`); await settle(); } };
// (the camera turned by a drag across the plot, then the strip built: the Height picked away and back)
await popShut();
const pc = await ev(`(() => { const b = document.getElementById('plotL').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
await drag(pc[0], pc[1], pc[0] + 140, pc[1] + 50);
await settled({ max: 15000 }); await settle();
const h0 = await ev(`document.querySelector('#heightSeg [aria-checked="true"]').dataset.v`);
for (const v of [h0 === 'abs' ? 're' : 'abs', h0]) { await ev(`(document.querySelector('#heightSeg [data-v="${v}"]').click(), 1)`); await settled({ max: 30000 }); await settle(); }
await popOpen();
const r0 = await ev(ROW);
info.start = r0;
ok('a camera turned by a drag, then the strip built: the View row has nothing checked, and its first radio (3/4) is its one Tab stop', !!r0 && r0.checked === '' && r0.stops.join() === 'iso', r0);
await ev(`(document.querySelector('#viewSeg [role="radio"][tabindex="0"]').focus(), 1)`);
const steps = [['ArrowRight', 'top'], ['ArrowRight', 'front'], ['ArrowRight', 'iso'], ['ArrowLeft', 'front']];
for (const [k, want] of steps) {
  const before = await ev(ROW);
  await key(k); await settled({ max: 8000 }); await settle();
  const r = await ev(ROW);
  info[`${before.focus} ${k}`] = r;
  ok(`${k} on ${before.focus || 'the row'} (checked: "${before.checked}"): picks ${want}, focused, the row's one Tab stop, and the camera turns to it`, !!r && r.checked === want && r.focus === want && r.stops.join() === want && r.cam.join() === CAMS[want].join(), { before, after: r });
}
// Home and End, as before: the ends of the row
await key('Home'); await settled({ max: 8000 }); await settle();
const rh = await ev(ROW);
ok('Home picks 3/4 and focuses it', !!rh && rh.checked === 'iso' && rh.focus === 'iso', rh);
await key('End'); await settled({ max: 8000 }); await settle();
const re = await ev(ROW);
ok('End picks Front and focuses it', !!re && re.checked === 'front' && re.focus === 'front', re);
return { pass: fails.length === 0, fails, info };
