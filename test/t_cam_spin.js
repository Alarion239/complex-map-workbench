'use strict';
// The 3D camera's momentum (src/app/08-thumbnails-render.js spinStep, #2704), taken from the app's text: vyaw and vpitch are the camera's
// turn in a step of 1/60 s, each step 0.9 of the last, until both are under SPIN_END. A frame covers the steps of its time:
//  * a frame of one step (16.67 ms) is one fixed step's turn, bit for bit: yaw += vyaw, pitch kept in [pitchMin, 88°], both shrunk by 0.9;
//  * the turn is the same over a time however it is cut into frames: one frame of k steps and its parts (2, 3, 0.5, 0.25 ...) agree;
//  * the spin ends within its 51 steps' time (0.85 s) and one frame at any frame length from 120 fps to 1.7 fps, and turns the camera
//    by the angle of the 60 fps spin, within the 1e-3 rad its end leaves; control: a frame taken as one step (a step a frame, whatever its length) takes 51 frames, 30 s at 600 ms;
//  * a frame of many steps (a hidden tab's) ends the spin at once, the whole turn done (10 steps' worth of the speed), and no NaN;
//  * the pitch keeps its limits at any frame length;
//  * the release speed's scale (spinMoveScale): a move's time over a step, clamped to 4 to 250 ms, so a finger's speed gives one spin.
// Run: node test/t_cam_spin.js
const vm = require('vm');
const { source, fnText } = require('./src_text');
let bad = 0, n = 0;
const check = (name, ok, info = '') => { n++; if (!ok) { bad++; console.log('FAIL', name, typeof info === 'string' ? info : JSON.stringify(info)); } else if (process.env.V) console.log('ok  ', name); };
const APP = source('app.js');
const DEG = Math.PI / 180, PMIN = -60 * DEG;
const sb = { Math, DEG, pitchMin: () => PMIN };
vm.createContext(sb);
const consts = /^ *const SPIN_DECAY[^\n]*$/m.exec(APP);
check('the constants are in the app', !!consts);
const lineOf = (re) => { const m = re.exec(APP); check(`${re.source.slice(0, 30)}: in the app`, !!m); return m ? m[0] : ''; };
vm.runInContext(`${consts ? consts[0] : ''}\n${lineOf(/^ *const SPIN_MOVE_MS[^\n]*$/m)}\n${lineOf(/^ *const spinMoveScale[^\n]*$/m)}\n${fnText(APP, 'spinStep')}\n;globalThis.spinStep = spinStep; globalThis.spinMoveScale = spinMoveScale; globalThis.K = { SPIN_DECAY, SPIN_STEP_MS, SPIN_END, SPIN_MOVE_MS };`, sb);
const { spinStep, spinMoveScale } = sb, { SPIN_DECAY, SPIN_STEP_MS, SPIN_END, SPIN_MOVE_MS } = sb.K;
check('the step is 1/60 s, the decay 0.9, the end 1e-4', Math.abs(SPIN_STEP_MS - 1000 / 60) < 1e-12 && SPIN_DECAY === 0.9 && SPIN_END === 1e-4, [SPIN_DECAY, SPIN_STEP_MS, SPIN_END]);
const cam = (o) => Object.assign({ yaw: 0.3, pitch: 0.2, vyaw: 0, vpitch: 0 }, o);
const spins = (c) => Math.abs(c.vyaw) > SPIN_END || Math.abs(c.vpitch) > SPIN_END;
// a fixed step, one per frame whatever its length
const oldStep = (c) => { c.yaw += c.vyaw; c.pitch = Math.max(PMIN, Math.min(88 * DEG, c.pitch + c.vpitch)); c.vyaw *= 0.9; c.vpitch *= 0.9; };

// 1. spinStep of one step turns as the fixed step does, bit for bit, through a whole spin
for (const [vy, vp] of [[0.022, 0], [-0.0366, 0.004], [0.3, -0.2], [0.0005, 0.02], [-0.05, 1.2], [0.01, -1.2]]) {
  const a = cam({ vyaw: vy, vpitch: vp }), b = cam({ vyaw: vy, vpitch: vp });
  let same = true, frames = 0;
  while (spins(a) && frames < 400) { spinStep(a, 1); oldStep(b); frames++; same = same && a.yaw === b.yaw && a.pitch === b.pitch && a.vyaw === b.vyaw && a.vpitch === b.vpitch; }
  check(`one step a frame is the old frame, bit for bit (vyaw ${vy}, vpitch ${vp})`, same && frames > 0, { frames, a, b });
}

// 2. the turn over a time does not depend on how it is cut into frames
for (const [vy, vp, k] of [[0.022, 0.003, 2.5], [-0.04, 0.01, 7], [0.3, -0.1, 0.5], [0.01, 0, 12]]) {
  const whole = cam({ vyaw: vy, vpitch: vp });
  spinStep(whole, k);
  for (const parts of [[k / 2, k / 2], [k / 3, k / 3, k / 3], Array(8).fill(k / 8), [0.25, k - 0.25]]) {
    const c = cam({ vyaw: vy, vpitch: vp });
    for (const p of parts) spinStep(c, p);
    check(`k = ${k} in ${parts.length} frames: the same turn and speed (vyaw ${vy})`, ['yaw', 'pitch', 'vyaw', 'vpitch'].every((q) => Math.abs(c[q] - whole[q]) <= 1e-12 * (1 + Math.abs(whole[q]))), { whole, c });
  }
}

// 3. a spin at each frame length: its time, and its turn against the 60 fps one's (a spin ends when its speed is under SPIN_END, with at
// most 10 steps of that left unturned, 1e-3 rad: the tail a longer frame may or may not have turned)
const TAIL = 1.1 * SPIN_END / (1 - SPIN_DECAY);
const run = (vy, vp, dt, stepRule) => {
  const c = cam({ vyaw: vy, vpitch: vp }), y0 = c.yaw, p0 = c.pitch;
  let t = 0, frames = 0;
  while (spins(c) && frames < 5000) { stepRule ? stepRule(c) : spinStep(c, dt / SPIN_STEP_MS); t += dt; frames++; }
  return { t, frames, turn: c.yaw - y0, lift: c.pitch - p0, v: [c.vyaw, c.vpitch] };
};
for (const [vy, vp] of [[0.022, 0.004], [-0.0366, 0], [0.12, -0.03]]) {
  const ref = run(vy, vp, SPIN_STEP_MS), steps = ref.frames;
  check(`60 fps: the spin takes ${steps} steps, about ${(steps * SPIN_STEP_MS / 1000).toFixed(2)} s (vyaw ${vy})`, steps > 40 && steps < 90 && Math.abs(ref.turn - vy * 10) < 1e-3 * Math.abs(vy * 10) + 1e-3, ref);
  for (const dt of [1000 / 120, 1000 / 30, 100, 200, 600, 1000 / 1.7]) {
    const r = run(vy, vp, dt), limit = steps * SPIN_STEP_MS + dt + 1e-6;
    check(`${dt.toFixed(1)} ms frames: the spin ends within ${(limit / 1000).toFixed(2)} s (vyaw ${vy})`, r.t <= limit && r.frames < steps * 2 + 2, { ref: ref.t, r });
    check(`${dt.toFixed(1)} ms frames: the camera turns by the 60 fps spin's angle (vyaw ${vy})`, Math.abs(r.turn - ref.turn) <= TAIL && Math.abs(r.lift - ref.lift) <= TAIL, { ref, r });
  }
  // control: a frame taken as one step, whatever its length (a step a frame), takes steps frames: 600 ms ones, 30 s
  const old = run(vy, vp, 600, oldStep);
  check(`control: at 600 ms frames the old rule takes ${(old.t / 1000).toFixed(0)} s, over 10 s (vyaw ${vy})`, old.t > 10000, old);
}

// 4. a frame of many steps (a hidden tab's, 5 s): the spin is done, the whole turn, no NaN
{
  const c = cam({ vyaw: 0.022, vpitch: 0.004 }), y0 = c.yaw;
  spinStep(c, 5000 / SPIN_STEP_MS);
  check('a 5 s frame ends the spin at once, with 10 steps of the speed turned', !spins(c) && Math.abs(c.yaw - y0 - 0.22) < 1e-6 && [c.yaw, c.pitch, c.vyaw, c.vpitch].every(Number.isFinite), c);
  const z = cam({ vyaw: 0.022 }); spinStep(z, 0);
  check('a frame of no time turns nothing', z.yaw === 0.3 && z.vyaw === 0.022, z);
}

// 5. the pitch limits, at any frame length
for (const dt of [SPIN_STEP_MS, 100, 600, 5000]) for (const vp of [1.2, -1.2]) {
  const c = cam({ vyaw: 0.01, vpitch: vp }), seen = [];
  for (let f = 0; f < 300 && spins(c); f++) { spinStep(c, dt / SPIN_STEP_MS); seen.push(c.pitch); }
  check(`${dt.toFixed(0)} ms frames, vpitch ${vp}: the pitch stays in [-60°, 88°]`, seen.every((p) => p >= PMIN - 1e-12 && p <= 88 * DEG + 1e-12), seen.slice(0, 3));
}
// 6. the release speed's scale (onMove): a move's turn times it is the turn per 1/60 s, from the move's own time
check('the time of a move is clamped to 4 and 250 ms', SPIN_MOVE_MS[0] === 4 && SPIN_MOVE_MS[1] === 250, SPIN_MOVE_MS);
check('a move of one step (16.67 ms) keeps its turn, exactly', spinMoveScale(SPIN_STEP_MS) === 1);
for (const dt of [4, 8.33, 16.67, 33.33, 50, 100, 150, 200, 250]) check(`a finger's speed gives one spin: ${dt} ms times the scale is one step`, Math.abs(dt * spinMoveScale(dt) - SPIN_STEP_MS) <= 1e-9, [dt, spinMoveScale(dt)]);
check('a move under 4 ms reads as 4 ms (a quarter step, the scale 4.17)', Math.abs(spinMoveScale(1) - SPIN_STEP_MS / 4) < 1e-12 && Math.abs(spinMoveScale(0.2) - SPIN_STEP_MS / 4) < 1e-12);
check('a move over 250 ms reads as 250 ms, not as a longer one', Math.abs(spinMoveScale(400) - SPIN_STEP_MS / 250) < 1e-12 && Math.abs(spinMoveScale(5000) - SPIN_STEP_MS / 250) < 1e-12);
check('control: a move of 100 ms is not read as 50 ms (the scale is 1/6, not 1/3)', Math.abs(spinMoveScale(100) - 1 / 6) < 1e-3 && spinMoveScale(100) < 0.2, spinMoveScale(100));
check('no time of its own (0, negative, NaN) is one step', spinMoveScale(0) === 1 && spinMoveScale(-3) === 1 && spinMoveScale(NaN) === 1);
console.log(`${n} checks, ${bad} failed`);
process.exit(bad ? 1 : 0);
