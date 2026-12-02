// A finger's long press is decided by the finger's own clock, not the page's: on a page too busy to handle input for a while, a quick
// pan is still a pan and a real long press is still a long press (src/app/14-interaction.js, HOLD_MS; #2861).
// The page is kept busy by blocking its main thread (600 ms right after the press for the pan, a loop most of each 130 ms for the
// control), so the slide's moves and the ring's 450 ms timer both wait for it, as on a slow phone. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
// - a pan first (40 px, 6 moves, then the finger stays down 650 ms): the view pans, the ring is gone and no menu opens, every trial;
// - control: a finger that does not move for the ring's time still opens the plane menu on release, under the same load.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const settle = async (ms = 400) => { await sleep(ms); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const H = (expr) => ev(`__cmwPlaneMenu().${expr}`);
const paneRect = () => ev(`(() => { const r = document.getElementById('overlayL').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
const CHAIN = [{ type: 'exp', params: {}, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }];
const SHAPES = [{ id: 's2', kind: 'circle', c: [0, 0], r: 0.8 }];
const BLOCK_MS = 600, TRIALS = 8, BUSY_MS = 110, PERIOD_MS = 130, MAX_MS = 60000;
const RING_FULL = `!!document.querySelector('.pm-ring.full')`, NO_RING = `!document.querySelector('.pm-ring')`, MENU_OPEN = `!!document.querySelector('#popHost .pop.menu.pm')`;
const busy = (on) => ev(`(() => { if (window.__busyT) { clearInterval(window.__busyT); window.__busyT = 0; } if (${on}) window.__busyT = setInterval(() => { const t = performance.now(); while (performance.now() - t < ${BUSY_MS}); }, ${PERIOD_MS}); return 1; })()`);
const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const fresh = async (tag) => {
  await view(390, 844, false, true);
  await load('pl' + tag + Date.now(), { shapes: SHAPES, steps: CHAIN, srcView: { cx: 0, cy: 0, s: 60 } });
  await settle(1500);
  return paneRect();
};
// the pan: a press, six moves 16 ms apart, the finger kept down 650 ms by this process's clock, then lifted
for (let i = 0; i < TRIALS; i++) {
  const L = await fresh('p' + i), x = L.l + L.w / 2 - 60, y = L.t + L.h * 0.25;
  const v0 = await H(`view('L')`);
  await touch('touchStart', x, y);
  // (the page is blocked for 600 ms from here; the slide is sent while it is, so it is handled after the 450 ms timer is due)
  const block = ev(`(() => { const t = performance.now(); while (performance.now() - t < ${BLOCK_MS}); return 1; })()`);
  // (not awaited one by one: the renderer answers each dispatch only after the block, and the move would be made, by its timeStamp, late)
  const moves = [];
  for (let k = 1; k <= 6; k++) { moves.push(touch('touchMove', x + (40 * k) / 6, y)); await sleep(16); }
  await Promise.all(moves);
  await block;
  await sleep(650);
  await touch('touchEnd', x + 40, y);
  await settle(500);
  const v1 = await H(`view('L')`), menu = await ev(MENU_OPEN), ring = await ev(`!document.querySelector('.pm-ring')`);
  ok(`a pan first on a busy page (trial ${i + 1}): the view pans, the ring is gone, no menu opens`, Math.abs(v1.cx - v0.cx) > 0.2 && !menu && ring, { v0, v1, menu, ring });
}
// the control: a finger that stays still for the ring's time opens the menu on release
for (let i = 0; i < 3; i++) {
  const L = await fresh('c' + i);
  const s = await H(`w2s('L', 0.8 * Math.cos(2), 0.8 * Math.sin(2))`);
  await busy(true);
  await touch('touchStart', s[0], s[1]);
  await ev(`new Promise((r) => { const t0 = performance.now(); const f = () => (document.querySelector('.pm-ring.full') || performance.now() - t0 > ${MAX_MS} ? r(1) : setTimeout(f, 50)); f(); })`, MAX_MS + 5000);
  const full = await ev(RING_FULL);
  await touch('touchEnd', s[0], s[1]);
  await busy(false);
  await settle(600);
  ok(`a real long press on a busy page (trial ${i + 1}): the ring fills and the release opens the menu`, full && (await ev(MENU_OPEN)), { full });
  await ev(`(() => { const e = document.querySelector('#popHost .pop.menu'); return e ? 1 : 0; })()`);
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
}
return { pass: fails.length === 0, fails, info };
