// The 3D camera's momentum (src/app/08-thumbnails-render.js spinStep, src/app/14-interaction.js onMove, #2704): a drag let go while it still
// moves leaves the camera turning on its momentum, a turn in each 1/60 s that shrinks by 0.9 every 1/60 s. It is time that sets the steps, not
// the frames: the steps' time gone, the spin ends within about 0.85 s at any frame rate, and goes as far; and its first speed is the finger's,
// not the pointer's rate: a move's turn is scaled from the time it took to a step. The steps view's Landscape (z² parked on w₁, its camera the
// left one), a left drag across the pane let go as it moves, with real pointer events (whose times are set, so the finger's speed is):
//  - at the page's own frame rate the camera turns on after the release and stands still within SPIN_MAX_S s (and a few frames);
//  - with each frame made SLOW_MS ms longer (a busy-wait in a frame callback: a phone's or lavapipe's frames) it stands still within
//    the same time, not the 50 frames' time a decay of one step a frame takes (17 s and 29 s on lavapipe, with the frames drawing the Landscape);
//  - at both rates it turns by the same angle, within TURN_SHARE: a slow machine's camera does not stop short or go further;
//  - a finger of the same speed, its moves 8, 17, 33, 100 and 200 ms apart (120, 60, 30, 10 and 5 a second), lets the camera go with the same
//    spin: the same angle after the release, within TURN_SHARE (without the scale of a move's turn from its time, the speed would follow the moves' rate: 0.5, 1, 2, 6 and 12 times).
// A slow machine's frames outlast any fixed rest: the camera has stood still when its yaw has not changed for REST_MS or three times the
// longest gap between its changes.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the catch-all shard (ci/browser_shards.js). Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const SPIN_MAX_S = 8;         // s: the spin's 0.85 s (0.9^n under 1e-4 from the drag's last step, 51 steps of 1/60 s), the frame that draws its end and the page's busy ones
const SLOW_MS = 200;          // ms: the busy-wait that makes a frame longer
const TURN_SHARE = 0.1;       // the turn at the slow rate against the page's own, relative
const MIN_TURN = 0.05;        // rad: the flick turns the camera at least this much after the release
const DRAG_PX = 48, REST_MS = 1500;   // the drag across the pane; the camera has stood still when its yaw has not changed for REST_MS or three times the longest gap
const STEP_MS = 1000 / 60;            // ms: the moves' spacing of the page's own rate, and the unit of a finger's speed
const PX_PER_STEP = 6;                // css px: the finger's speed, in each 1/60 s
const DT_MS = [8.33, 16.67, 33.33, 100, 200];   // ms: the moves' spacings of the fingers (120, 60, 30, 10 and 5 a second: a slow phone's)
const mouse = (type, x, y, o = {}) => send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'none', pointerType: 'mouse' }, o));
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const yaw = async () => (await ev(`__cmwCam('L')`)).yaw;
// (the mean time of an idle frame, over 3: read, not checked; few, so that frames of seconds finish within the kit's wait)
const frameMs = () => ev('new Promise((r) => { let n = 0, t0 = 0; const f = (t) => { if (n++ === 0) t0 = t; if (n > 3) r((t - t0) / 3); else requestAnimationFrame(f); }; requestAnimationFrame(f); })');
// the frames SLOW_MS longer (or, 0, as they are): a frame callback that takes that long
const busy = (ms) => ev(`(() => { window.__busyMs = ${ms}; if (!window.__busyLoop) { window.__busyLoop = () => { const t = performance.now(); while (performance.now() - t < window.__busyMs); requestAnimationFrame(window.__busyLoop); }; requestAnimationFrame(window.__busyLoop); } return 1; })()`);
const pane = () => ev(`(() => { const o = document.getElementById('overlayL').getBoundingClientRect(); return [o.left, o.top, o.width, o.height]; })()`);
// a left drag across the pane let go while it moves, its moves dt ms apart in event time (CDP's timestamp), the finger PX_PER_STEP px each 1/60 s;
// then the camera's yaw read until it has not changed for REST_MS or three times the longest gap between its changes: the turn after the release,
// the time of the last change, the longest gap, and the moves' spacings as the page read them (event.timeStamp, the press first)
const flick = async (dt = STEP_MS) => {
  const [x0, y0, w, h] = await pane(), cx = x0 + w / 2, cy = y0 + h / 2, dx = PX_PER_STEP * dt / STEP_MS, steps = Math.max(1, Math.round(DRAG_PX / dx));
  await ev(`(() => { window.__mv = []; window.__mvL = (e) => { if (e.buttons) window.__mv.push(e.timeStamp); }; for (const t of ['pointerdown', 'pointermove']) window.addEventListener(t, window.__mvL, true); return 1; })()`);
  let t = Date.now() / 1000;
  const at = (k) => ({ timestamp: t + (k * dt) / 1000 });
  await mouse('mouseMoved', cx, cy);
  await mouse('mousePressed', cx, cy, Object.assign({ button: 'left', buttons: 1, clickCount: 1 }, at(0)));
  for (let i = 1; i <= steps; i++) await mouse('mouseMoved', cx + dx * i, cy, Object.assign({ button: 'left', buttons: 1 }, at(i)));
  await frames();
  const held = await yaw(), mv = await evJson('JSON.stringify(window.__mv)');
  await ev(`(() => { for (const t of ['pointerdown', 'pointermove']) window.removeEventListener(t, window.__mvL, true); return 1; })()`);
  const t0 = Date.now();
  await mouse('mouseReleased', cx + dx * steps, cy, Object.assign({ button: 'left', buttons: 0, clickCount: 1 }, at(steps + 1)));
  let last = held, lastT = 0, gap = 0, begun = false;
  for (;;) {
    const y = await yaw(), now = Date.now() - t0;
    if (y !== last) { begun = true; gap = Math.max(gap, now - lastT); last = y; lastT = now; }
    if (now > 120000 || (begun && now - lastT >= Math.max(REST_MS, 3 * gap))) break;
  }
  const spacing = mv.slice(1).map((v, k) => +(v - mv[k]).toFixed(2));
  return { turn: last - held, stillMs: lastT, gap, spacing: { n: spacing.length, mean: spacing.length ? +(spacing.reduce((a, b) => a + b, 0) / spacing.length).toFixed(2) : null } };
};

await view(1440, 900, false, false);
await loadView('steps', `spin${Date.now()}`, { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [{ type: 'custom', params: { expr: 'z^2' }, on: true }], nextId: 50 });
await settled({ max: 40000, until: "typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')" });
await settled({ max: 60000, until: '__cmwSteps().ready.ready' });
await ev(`__cmwSteps({ T: 0, surf: 'land' }); 1`);
await ev(`__cmwSteps({ go: 1, now: true }); 1`);
await settled({ max: 60000, until: `__cmwSteps().i === 1 && __cmwSteps().surf === 'land' && !__cmwSteps().moving` });
await frames();
// (the page's own rate; then the slow one; then the three fingers: a flick each way, so that the next does not start from the last one's yaw limits)
const rewind = async (y0) => { await ev(`__cmwCam('L', { yaw: ${y0} }); 1`); await settled({ max: 60000 }); };
const y00 = await yaw();
const fp = await frameMs();
const fast = await flick();
await rewind(y00);
await busy(SLOW_MS);
const fpSlow = await frameMs();
const slow = await flick();
await busy(0);
await rewind(y00);
const fingers = [];
for (const dt of DT_MS) { fingers.push({ dt, ...(await flick(dt)) }); await rewind(y00); }
info.fast = { frameMs: fp, ...fast }; info.slow = { frameMs: fpSlow, ...slow }; info.fingers = fingers;
ok(`the camera turns on after the release (at the page's own frame rate)`, Math.abs(fast.turn) > MIN_TURN, info.fast);
ok(`the moves' spacing reaches the page as set (event.timeStamp): ${DT_MS.join(', ')} ms`, fingers.every((f) => f.spacing.mean != null && Math.abs(f.spacing.mean - f.dt) <= 2), fingers.map((f) => [f.dt, f.spacing]));
ok(`at the page's own rate the camera stands still within ${SPIN_MAX_S} s of the release (and four of its longest gaps between turns)`, fast.stillMs <= 1000 * SPIN_MAX_S + 4 * fast.gap, info.fast);
ok(`with each frame ${SLOW_MS} ms longer it stands still within ${SPIN_MAX_S} s of the release (and four gaps)`, slow.stillMs <= 1000 * SPIN_MAX_S + 4 * slow.gap, info.slow);
ok(`at the slow rate it turns by the page's own angle, within ${TURN_SHARE * 100} %`, Math.abs(slow.turn - fast.turn) <= TURN_SHARE * Math.abs(fast.turn), { fast: fast.turn, slow: slow.turn });
const ref = fingers[1].turn;   // (the 60 a second one)
ok(`a finger of the same speed, its moves ${DT_MS.join(', ')} ms apart, lets the camera go with the same spin (the same angle after the release, within ${TURN_SHARE * 100} %)`, Math.abs(ref) > MIN_TURN && fingers.every((f) => Math.abs(f.turn - ref) <= TURN_SHARE * Math.abs(ref)), fingers.map((f) => [f.dt, f.turn]));
return { pass: fails.length === 0, fails, info };
