// A finger's long press is decided by the finger's own clock, not the page's: on a page too busy to handle input for a while, a quick
// pan is still a pan and a real long press is still a long press (src/app/14-interaction.js, HOLD_MS; #2861).
// The page is kept busy by blocking its main thread (600 ms right after the press for the pan, a loop most of each 130 ms for the
// control), so the slide's moves and the ring's 450 ms timer both wait for it, as on a slow phone. A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
// - a pan first (40 px, then the finger stays down 650 ms): the view pans, the ring is gone and no menu opens, every trial: a slide of six
//   quick moves, and a slide of twelve slow ones that goes on past the ring's time (the busy page coalesces them into one event stamped with
//   the last sample's time, so the first sample past the slop is what shows the pan began inside the window);
// - control: a finger that does not move for the ring's time still opens the plane menu on release, under the same load.
const fails = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const settle = async (ms = 400) => { await sleep(ms); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const H = (expr) => ev(`__cmwPlaneMenu().${expr}`);
const paneRect = () => ev(`(() => { const r = document.getElementById('overlayL').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
const CHAIN = [{ type: 'exp', params: {}, on: true }, { type: 'zp', params: { a: '1', zeros: '0.5', poles: '-0.5i' }, on: true }];
const SHAPES = [{ id: 's2', kind: 'circle', c: [0, 0], r: 0.8 }];
const TRIALS = 5, BUSY_MS = 110, PERIOD_MS = 130, MAX_MS = 60000;
const RING_FULL = `!!document.querySelector('.pm-ring.full')`, MENU_OPEN = `!!document.querySelector('#popHost .pop.menu.pm')`;
const busy = (on) => ev(`(() => { if (window.__busyT) { clearInterval(window.__busyT); window.__busyT = 0; } if (${on}) window.__busyT = setInterval(() => { const t = performance.now(); while (performance.now() - t < ${BUSY_MS}); }, ${PERIOD_MS}); return 1; })()`);
const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const fresh = async (tag) => {
  await view(390, 844, false, true);
  await load('pl' + tag + Date.now(), { shapes: SHAPES, steps: CHAIN, srcView: { cx: 0, cy: 0, s: 60 } });
  await settled({ until: `typeof __cmwPlaneMenu === 'function' && !!__cmwPlaneMenu().view('L')`, only: true, max: 30000 });
  await settled({ max: 30000 });
  // (idle for 1.5 s as well, which is not a wait for a state: soon after a load the page's scheduler handles a queued press move before a due
  // timer about half the time, and the bug shows in 5 of 10 trials on the unfixed page; after the idle second, in every one)
  await sleep(1500);
  return paneRect();
};
// the pan: a press, the slide's moves apart by `gap` ms, the finger kept down 650 ms after them by this process's clock, then lifted.
// The slides: six moves 16 ms apart (all inside the ring's time), and twelve 60 ms apart (the first past the 8 px slop at 180 ms, the last
// at 660 ms, past the ring's 450 ms)
const SLIDES = [{ name: 'a quick slide', n: 6, gap: 16, block: 600 }, { name: 'a slide that runs past the ring\'s time', n: 12, gap: 60, block: 900 }];
for (const sl of SLIDES) for (let i = 0; i < TRIALS; i++) {
  const L = await fresh('p' + i), x = L.l + L.w / 2 - 60, y = L.t + L.h * 0.25;
  const v0 = await H(`view('L')`);
  await touch('touchStart', x, y);
  // (the page is blocked from here; the slide is sent while it is, so its first moves are handled after the 450 ms timer is due)
  const block = ev(`(() => { const t = performance.now(); while (performance.now() - t < ${sl.block}); return 1; })()`);
  // (not awaited one by one: the renderer answers each dispatch only after the block, and the move would be made, by its timeStamp, late)
  const moves = [];
  for (let k = 1; k <= sl.n; k++) { moves.push(touch('touchMove', x + (40 * k) / sl.n, y)); await sleep(sl.gap); }
  await Promise.all(moves);
  await block;
  await sleep(650);
  await touch('touchEnd', x + 40, y);
  await settled({ until: `!document.querySelector('.pm-ring')`, only: true, max: 4000 });
  await settled({ until: `Math.abs(__cmwPlaneMenu().view('L').cx - ${v0.cx}) > 0.2`, only: true, max: 4000 });
  const v1 = await H(`view('L')`), menu = await ev(MENU_OPEN), ring = await ev(`!document.querySelector('.pm-ring')`);
  ok(`a pan first on a busy page, ${sl.name} (trial ${i + 1}): the view pans, the ring is gone, no menu opens`, Math.abs(v1.cx - v0.cx) > 0.2 && !menu && ring, { v0, v1, menu, ring });
}
// the control: a finger that stays still for the ring's time opens the menu on release
for (let i = 0; i < 3; i++) {
  await fresh('c' + i);
  const s = await H(`w2s('L', 0.8 * Math.cos(2), 0.8 * Math.sin(2))`);
  await busy(true);
  await touch('touchStart', s[0], s[1]);
  await settled({ until: RING_FULL, only: true, max: MAX_MS });
  const full = await ev(RING_FULL);
  await touch('touchEnd', s[0], s[1]);
  await settled({ until: MENU_OPEN, only: true, max: MAX_MS });
  const menu = await ev(MENU_OPEN);
  await busy(false);
  ok(`a real long press on a busy page (trial ${i + 1}): the ring fills and the release opens the menu`, full && menu, { full, menu });
}
return { pass: fails.length === 0, fails, info: {} };
