// A touch's long press when the page runs its ring timer late (src/app/14-interaction.js, HOLD_MS; #3730): the finger's own clock,
// the events' timeStamp, decides. The ring timer is held back here (setTimeout stubbed for the one timer of the ring's time that the
// press arms, released by hand), so a slide is handled before the timer runs, as on a busy page, and the order is not left to load:
// - a slide stamped after the ring's time (the finger still for 700 ms first) still probes: the readout's values show and the view
//   does not pan (the ring itself goes once the probe slides, as with a timer on time);
// - a slide stamped inside the ring's time is a pan, and the timer released after it changes nothing: no probe, no values, no menu;
// - control: a finger that does not move, the timer released by hand, probes: the ring fills and the readout's values show (the
//   stub's own path).
// Each on a phone (390 x 844) and a desk (1200 x 800), both with touch. A command file for a CDP daemon (test/cdp_kit README); CI runs
// it in the shard ci/browser_shards.js names. Prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const CHAIN = [{ type: 'exp', params: {}, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }];
const SHAPES = [{ id: 's2', kind: 'circle', c: [0, 0], r: 0.8 }];
const STILL_MS = 700, SLIDE = 40, MAX_MS = 10000;
const H = (expr) => ev(`__cmwPlaneMenu().${expr}`);
const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const slide = async (x, y) => { for (let k = 1; k <= 6; k++) { await touch('touchMove', x + (SLIDE * k) / 6, y); await sleep(16); } };
// (the next timer of the ring's time the page arms is kept, not run: __holdRun() runs it, as a page that ran it late; clearTimeout of
// its id drops it, as the page's own endHold does. The ring's time is HOLD_MS in src/app/14-interaction.js, 450 ms with the plane
// menu and 500 without; the control row's one timer run (n === 1) shows the stub caught it)
const STUB = `(() => {
  const st = window.__stOrig || (window.__stOrig = window.setTimeout), ct = window.__ctOrig || (window.__ctOrig = window.clearTimeout);
  window.__held = new Map(); window.__holdNext = true; let n = 1e7;
  window.setTimeout = function (fn, ms, ...a) {
    if (window.__holdNext && (ms === 450 || ms === 500)) { window.__holdNext = false; const id = ++n; window.__held.set(id, () => fn(...a)); return id; }
    return st.call(window, fn, ms, ...a);
  };
  window.clearTimeout = function (id) { if (window.__held.has(id)) window.__held.delete(id); else ct.call(window, id); };
  window.__holdRun = () => { const f = [...window.__held.values()]; window.__held.clear(); f.forEach((g) => g()); return f.length; };
  return 1; })()`;
const UNSTUB = `(() => { if (window.__stOrig) { window.setTimeout = window.__stOrig; window.clearTimeout = window.__ctOrig; } window.__holdNext = false; return 1; })()`;
// (the probe's readout: its keyed values, z and F(z) among them, phone and desk alike; the idle readout, a scale, has none)
const LINES = `document.querySelectorAll('#leftReadout .rp .rk').length`;
const state = async () => ({ lines: await ev(LINES), full: await ev(`!!document.querySelector('.pm-ring.full')`), ring: await ev(`!!document.querySelector('.pm-ring')`),
  held: await ev('window.__held ? window.__held.size : -1'), view: await H(`view('L')`), txt: await ev(`(document.getElementById('leftReadout') || {}).textContent.slice(0, 80)`) });
const fresh = async (tag, w, h) => {
  await view(w, h, false, true);
  await load('hls' + tag + Date.now(), { shapes: SHAPES, steps: CHAIN, srcView: { cx: 0, cy: 0, s: 60 } });
  await settled({ until: `typeof __cmwPlaneMenu === 'function' && !!__cmwPlaneMenu().view('L')`, only: true, max: 30000 });
  await settled({ max: 30000 });
  return ev(`(() => { const r = document.getElementById('overlayL').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
};
for (const [lay, w, h] of [['phone', 390, 844], ['desk', 1200, 800]]) {
  // a slide stamped after the ring's time, handled before the late timer: a probe
  {
    const L = await fresh(lay + 'a', w, h), x = L.l + L.w / 2 - 60, y = L.t + L.h * 0.3;
    await ev(STUB);
    await touch('touchStart', x, y);
    await sleep(STILL_MS);
    const v0 = await H(`view('L')`);
    await slide(x, y);
    await settled({ until: `(${LINES}) > 0`, only: true, max: MAX_MS });
    const s = await state();
    await ev('window.__holdRun()');
    await touch('touchEnd');
    await ev(UNSTUB);
    info[lay + ' late'] = s;
    ok(`${lay}: a slide stamped after the ring's time, handled before the late timer, probes: the readout's values show and the view does not pan`,
      s.lines > 0 && Math.abs(s.view.cx - v0.cx) < 1e-9 && Math.abs(s.view.cy - v0.cy) < 1e-9, { s, v0 });
    ok(`${lay}: that slide runs the ring's work at once (no timer of the ring's time is left)`, s.held === 0, s);
    await key('Escape');
  }
  // a slide stamped inside the ring's time: a pan, and the late timer changes nothing
  {
    const L = await fresh(lay + 'b', w, h), x = L.l + L.w / 2 - 60, y = L.t + L.h * 0.3;
    const v0 = await H(`view('L')`);
    await ev(STUB);
    await touch('touchStart', x, y);
    await slide(x, y);
    // (what the late timer and the release do is read once the page is quiet, not after a set time: a late probe or menu would show)
    await ev('window.__holdRun()');
    await settled({ max: 30000 });
    const s = await state();
    await touch('touchEnd');
    await ev(UNSTUB);
    await settled({ max: 30000 });
    const menu = await ev(`!!document.querySelector('#popHost .pop.menu.pm')`);
    info[lay + ' inside'] = Object.assign(s, { menu });
    ok(`${lay}: a slide stamped inside the ring's time is a pan: the view pans, no probe values, the ring is gone, no menu, the late timer does nothing`,
      Math.abs(s.view.cx - v0.cx) > 0.2 && s.lines === 0 && !s.ring && !menu, { s, v0 });
  }
  // control: a still finger, the timer run by hand: a probe
  {
    const L = await fresh(lay + 'c', w, h), x = L.l + L.w / 2 - 60, y = L.t + L.h * 0.3;
    await ev(STUB);
    await touch('touchStart', x, y);
    await sleep(STILL_MS);
    const n = await ev('window.__holdRun()');
    await settled({ until: `(${LINES}) > 0`, only: true, max: MAX_MS });
    const s = await state();
    await touch('touchEnd');
    await ev(UNSTUB);
    info[lay + ' control'] = Object.assign(s, { ran: n });
    ok(`${lay}: control: a still finger, the held timer run by hand, probes: the ring fills and the readout's values show`, n === 1 && s.full && s.lines > 0, s);
    await key('Escape');
  }
}
return { pass: fails.length === 0, fails, info };
