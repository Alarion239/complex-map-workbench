// The 3D camera's momentum (src/app/08-thumbnails-render.js spinStep, #2704): a drag let go while it still moves leaves the camera
// turning on its momentum, a turn in each 1/60 s that shrinks by 0.9 every 1/60 s. It is time that sets the steps, not the frames: the
// steps' time gone, the spin ends within about 0.85 s at any frame rate, and goes as far. The steps view's Landscape (z² parked on w₁,
// its camera the left one), a left drag across the pane let go as it moves, with real pointer events:
//  - at the page's own frame rate the camera turns on after the release and stands still within SPIN_MAX_S s;
//  - with each frame made SLOW_MS ms longer (a busy-wait in a frame callback: a phone's or lavapipe's frames) it stands still within
//    the same time, not the 50 frames' time the decay took when a frame was a step (17 s and 29 s on lavapipe, with the frames drawing the Landscape);
//  - at both rates it turns by the same angle, within TURN_SHARE: a slow machine's camera does not stop short or go further.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const SPIN_MAX_S = 8;         // s: the spin's 0.85 s (0.9^n under 1e-4 from the drag's last step, 51 steps of 1/60 s), the frame that draws its end and the page's busy ones
const SLOW_MS = 200;          // ms: the busy-wait that makes a frame longer
const TURN_SHARE = 0.1;       // the turn at the slow rate against the page's own, relative
const MIN_TURN = 0.05;        // rad: the flick turns the camera at least this much after the release
const DRAG_PX = 48, STEPS = 8, REST_MS = 1500;   // the drag in moves; the camera has stood still when its yaw has not changed for REST_MS
const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'none', pointerType: 'mouse' }, o));
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const yaw = async () => (await ev(`__cmwCam('L')`)).yaw;
// (the mean time of an idle frame, over 10: read, not checked)
const frameMs = () => ev('new Promise((r) => { let n = 0, t0 = 0; const f = (t) => { if (n++ === 0) t0 = t; if (n > 10) r((t - t0) / 10); else requestAnimationFrame(f); }; requestAnimationFrame(f); })');
// the frames SLOW_MS longer (or, 0, as they are): a frame callback that takes that long
const busy = (ms) => ev(`(() => { window.__busyMs = ${ms}; if (!window.__busyLoop) { window.__busyLoop = () => { const t = performance.now(); while (performance.now() - t < window.__busyMs); requestAnimationFrame(window.__busyLoop); }; requestAnimationFrame(window.__busyLoop); } return 1; })()`);
const pane = () => ev(`(() => { const o = document.getElementById('overlayL').getBoundingClientRect(); return [o.left, o.top, o.width, o.height]; })()`);
// a left drag across the pane let go while it moves; then the camera's yaw read until it has not changed for REST_MS: the turn after the release,
// and the time of the last change
const flick = async () => {
  const [x0, y0, w, h] = await pane(), cx = x0 + w / 2, cy = y0 + h / 2;
  await mouse('mouseMoved', cx, cy);
  await mouse('mousePressed', cx, cy, { button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= STEPS; i++) await mouse('mouseMoved', cx + (DRAG_PX * i) / STEPS, cy, { button: 'left', buttons: 1 });
  await frames();
  const held = await yaw();
  const t0 = Date.now();
  await mouse('mouseReleased', cx + DRAG_PX, cy, { button: 'left', buttons: 0, clickCount: 1 });
  let last = held, lastT = 0;
  for (let t = Date.now(); Date.now() - t0 < 60000 && (Date.now() - t0 - lastT < REST_MS); t = Date.now()) {
    const y = await yaw();
    if (y !== last) { last = y; lastT = Date.now() - t0; }
  }
  return { turn: last - held, stillMs: lastT };
};

await view(1440, 900, false, false);
await loadView('steps', `spin${Date.now()}`, { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [{ type: 'custom', params: { expr: 'z^2' }, on: true }], nextId: 50 });
await settled({ max: 40000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
await ev(`__cmwSteps({ T: 0, surf: 'land' }); 1`);
await ev(`__cmwSteps({ go: 1, now: true }); 1`);
await settled({ max: 60000, until: `__cmwSteps().i === 1 && __cmwSteps().surf === 'land' && !__cmwSteps().moving` });
await frames();
// (the page's own rate; then the slow one: a flick each way, so that the second does not start from the first's yaw limits)
const fp = await frameMs();
const fast = await flick();
await ev(`__cmwCam('L', { yaw: ${await yaw()} - ${fast.turn} }); 1`);
await settled({ max: 60000 });
await busy(SLOW_MS);
const fpSlow = await frameMs();
const slow = await flick();
await busy(0);
info.fast = { frameMs: fp, ...fast }; info.slow = { frameMs: fpSlow, ...slow };
ok(`the camera turns on after the release (at the page's own frame rate)`, Math.abs(fast.turn) > MIN_TURN, info.fast);
ok(`at the page's own rate the camera stands still within ${SPIN_MAX_S} s of the release`, fast.stillMs <= 1000 * SPIN_MAX_S, info.fast);
ok(`with each frame ${SLOW_MS} ms longer it stands still within ${SPIN_MAX_S} s of the release`, slow.stillMs <= 1000 * SPIN_MAX_S, info.slow);
ok(`at the slow rate it turns by the page's own angle, within ${TURN_SHARE * 100} %`, Math.abs(slow.turn - fast.turn) <= TURN_SHARE * Math.abs(fast.turn), { fast: fast.turn, slow: slow.turn });
return { pass: fails.length === 0, fails, info };
