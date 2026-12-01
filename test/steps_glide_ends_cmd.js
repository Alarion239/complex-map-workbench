// A glide's first and last frames are the planes' pictures at rest, with its own picture between (#2822). The glide's frame is
// drawn by the carry core and a plane at rest by the classic core, and where the map varies faster than a pixel they estimate the
// colouring's pattern differently: zoomed out (x1/4) the pull scene's first glide frame had another texture than the rest picture
// it follows (the mean change of the pane 28 of 255 at x = 0), and its arrival another than the rest picture after it (23 at
// x = 0.009). The steps view draws the rest picture over the glide's frames at the ends (19-steps-fade.js), at an alpha that
// moves with x. At a fixed glide clock (1/60 s a frame), the left pane read after each frame by a recorder on the page's own
// animation frames (after the app's draw), the perf suite's pull scene (shapes on planes 1-3 pulled back to z, Everywhere)
// at srcView scale 27.5 (x1/4):
// - the glide's first frame (x > 0, under START_X) is the rest picture of plane z: the mean absolute change of the pane at
//   most END_MAX;
// - a frame about x = MID_X of the glide's own picture differs from it by at least MID_MIN (the fade ends: the glide's picture
//   is not a still of the rest one);
// - the glide back to plane z: a frame just before it arrives (x between ARRIVE_LO and ARRIVE_HI from plane z: the last frames
//   at the end of the glide's easing sit nearer than that, and are the rest picture's already) is the rest picture of plane z
//   that follows, within ARRIVE_MAX (a window of 700 x 450 CSS px);
// - a glide to plane 1 turned back to plane z once x is past REV_X (inside the fade at its arrival): a frame about
//   x = REV_LO-REV_HI on the way back is the glide's own picture, MID_MIN or more from both rest pictures (the arrival's
//   rest picture is not held over the frames that leave it).
// Controls: the pane read twice at rest is the same picture (0); the glide's own picture at MID_X is far from the rest picture
// by this measure (so a change under END_MAX is a match of pictures, not a blind read).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const LOAD_MAX_MS = 60000, GLIDE_MAX_MS = 480000, SCALE = 27.5, CLOCK = 1000 / 60;
const START_X = 0.002, MID_LO = 0.3, MID_HI = 0.5, ARRIVE_LO = 0.004, ARRIVE_HI = 0.012, END_MAX = 1.5, ARRIVE_MAX = 3, MID_MIN = 10, REV_X = 0.93, REV_LO = 0.4, REV_HI = 0.6;
const ns = 'glends' + Date.now();
await view(700, 450, false, false);
await seed(ns, sceneState('stages3'));
await go(`http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSet === "function" && !!window.GLR' });
// (the recorder: the pane's canvas after each frame of motion, on the page's own animation frames, which run after the app's)
await ev(`(() => {
  const raf = window.__rafOrig || requestAnimationFrame.bind(window), R = window.__ends = { on: false, first: null, mid: null, arr: null, rev: null, back: false };
  const grab = () => { const c = document.getElementById('canvasL'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
  window.__grab = grab;
  window.__mad = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (3 * (a.length / 4)); };
  window.__ref = {};
  const tick = () => {
    raf(tick);
    if (!R.on) return;
    const q = __cmwSteps();
    if (!q.moving) return;
    const g = grab(), x = q.x;
    if (R.first === null && Math.abs(x - R.x0) > 0 && Math.abs(x - R.x0) < ${START_X}) R.first = { x, g };
    if (R.mid === null && Math.abs(x - R.x0) >= ${MID_LO} && Math.abs(x - R.x0) <= ${MID_HI}) R.mid = { x, g };
    if (R.back && R.rev === null && x >= ${REV_LO} && x <= ${REV_HI}) R.rev = { x, g };
    if (R.x0 !== 0 && Math.abs(x) >= ${ARRIVE_LO} && Math.abs(x) <= ${ARRIVE_HI}) R.arr = { x, g };
  };
  raf(tick);
  return 1;
})()`);
await ev(`__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, clock: ${CLOCK}, half: false }), 1`);
const ready = async () => { const r = await settled({ only: true, max: LOAD_MAX_MS, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' }); ok('the chain is ready', r.ok, r); };
await ready();
await ev(`__cmwSet('srcView', { cx: 0, cy: 0, s: ${SCALE} }), 1`);
const quiet = async () => { await settled({ max: LOAD_MAX_MS }); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const glide = async (to, x0) => {
  await ev(`(() => { const R = window.__ends; R.first = R.mid = R.arr = R.rev = null; R.back = false; R.x0 = ${x0}; R.on = true; __cmwSteps({ go: ${to} }); return 1; })()`);
  const r = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
  ok(`the glide to plane ${to} ends`, r.ok, r);
  await ev('window.__ends.on = false, 1');
  await quiet();
};
await ev(`__cmwSteps({ go: 0, now: true }), 1`);
await quiet();
await ev('window.__ref.z0 = window.__grab(), 1');
info.control = await ev('window.__mad(window.__ref.z0, window.__grab())');
ok('control: the pane read twice at rest is the same picture', info.control === 0, info.control);
// (plane z to plane 1: the first frame and a frame about MID_X)
await glide(1, 0);
await ev('window.__ref.z1 = window.__grab(), 1');
const q1 = await ev(`(() => { const R = window.__ends; return { first: R.first && { x: R.first.x, d: window.__mad(R.first.g, window.__ref.z0) }, mid: R.mid && { x: R.mid.x, d: window.__mad(R.mid.g, window.__ref.z0) } }; })()`);
info.start = q1;
ok(`the glide's first frame (x ${START_X} or less) is the rest picture of plane z (at most ${END_MAX})`, q1.first && q1.first.d <= END_MAX, q1.first);
ok(`a frame about x = ${MID_LO}-${MID_HI} is the glide's own picture, far from the rest picture (at least ${MID_MIN})`, q1.mid && q1.mid.d >= MID_MIN, q1.mid);
// (plane 1 to plane z: the last frame before the arrival against the rest picture that follows)
await glide(0, 1);
const q0 = await ev(`(() => { const R = window.__ends; return R.arr && { x: R.arr.x, d: window.__mad(R.arr.g, window.__grab()) }; })()`);
info.arrival = q0;
ok(`the glide back to plane z: a frame at x ${ARRIVE_LO}-${ARRIVE_HI} from it is the rest picture of plane z that follows (within ${ARRIVE_MAX})`, q0 && q0.d <= ARRIVE_MAX, q0);
// (plane z to plane 1, turned back past REV_X)
await ev(`(() => { const R = window.__ends; R.first = R.mid = R.arr = R.rev = null; R.back = false; R.x0 = 0; R.on = true; __cmwSteps({ go: 1 }); return 1; })()`);
const r1 = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: `__cmwSteps().x > ${REV_X} || !__cmwSteps().moving` });
ok(`the glide to plane 1 is past x = ${REV_X} while it moves`, r1.ok && (await ev('__cmwSteps().moving')), r1);
await ev('(() => { window.__ends.back = true; __cmwSteps({ go: 0 }); return 1; })()');
const r2 = await settled({ only: true, panes: false, max: GLIDE_MAX_MS, until: '!__cmwSteps().moving' });
ok('the glide turned back to plane z ends', r2.ok, r2);
await ev('window.__ends.on = false, 1');
const qr = await ev(`(() => { const R = window.__ends; return R.rev && { x: R.rev.x, dz: window.__mad(R.rev.g, window.__ref.z0), d1: window.__mad(R.rev.g, window.__ref.z1) }; })()`);
info.reversal = qr;
ok(`turned back: a frame about x = ${REV_LO}-${REV_HI} is the glide's own picture, ${MID_MIN} or more from both rest pictures`, qr && qr.dz >= MID_MIN && qr.d1 >= MID_MIN, qr);
return { pass: fails.length === 0, fails, info };
