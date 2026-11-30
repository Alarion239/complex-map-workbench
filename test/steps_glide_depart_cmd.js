// A glide leaves its plane continuously where the parked plane shows another sheet's copy. On the chain Möbius
// (z − 3i)/(z + 3i), then √, then z⁵ + z, coloured Everywhere, the view centred on −3i at scale 120: parked on w₂, the
// pane's left half (Re w₂ < 0, which √'s principal sheet does not reach) is √'s other sheet's copy, and the right half the
// principal sheet. The glide w₂ → w₃ is H_u(v) = v + u⁴v⁵, which at small u also has four far roots |v| ~ 1/u.
// - at u = 0.01 (x = 2.01) the frame is the inverse pass's, and on each half of the pane at most DEPART_MAX of the pixels
//   differ from parked w₂'s by more than COLOUR_TOL levels in a channel;
// - the arrival is unchanged: at u = 0.9999 at most ARRIVE_MAX of the pane's pixels differ from w₃ at rest that way.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, results }.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// a pixel differs when a channel is more than this many levels apart
const COLOUR_TOL = 32;
// the most of a half of the pane that may differ from the parked plane as the glide leaves it, and of the pane on arrival
const DEPART_MAX = 0.02, ARRIVE_MAX = 0.005;
const STEPS = [
  { type: 'mobius', params: { a: '1', b: '-3i', c: '1', d: '3i' }, on: true },
  { type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true },
  { type: 'custom', params: { expr: 'z^5+z', cut: 180 }, on: true },
];
const quiet = () => settled({ max: 60000, until: '__cmwSteps().ready.ready && !__cmwSteps().moving && GLR.pendingLinks === 0' });
// a frame held mid-glide at x (no rest, so ready stays false): drawn by the glide into step b at u, nothing linking
const held = (b, u) => settled({ max: 60000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === ${b} && Math.abs(g.u - ${u}) < 1e-9 && GLR.pendingLinks === 0; })()` });
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'frame_compare.js'), 'utf8'));
// the share of each half of the pane (and of the whole) whose pixels differ by more than COLOUR_TOL between kept frames a and b
const halves = (a, b) => ev(`(() => {
  const A = window.__fc[${JSON.stringify(a)}], B = window.__fc[${JSON.stringify(b)}], W = document.getElementById('canvasL').width;
  if (!A || !B || A.length !== B.length) return null;
  const n = [0, 0], bad = [0, 0];
  for (let i = 0; i < A.length; i += 4) {
    const h = (i / 4) % W < W / 2 ? 0 : 1; n[h]++;
    if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${COLOUR_TOL}) bad[h]++;
  }
  return { left: +(bad[0] / n[0]).toFixed(4), right: +(bad[1] / n[1]).toFixed(4), all: +((bad[0] + bad[1]) / (n[0] + n[1])).toFixed(4) };
})()`);
await view(1440, 900, false, false);
const ns = 'sgd' + Date.now();
await seed(ns, { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps: STEPS, srcView: { cx: 0, cy: -3, s: 120 } });
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
await ev('__cmwSteps({ scope: "all", surf: "plane" }); 1'); await quiet();
// parked w₂, then the glide at u = 0.01
await ev('__cmwSteps({ go: 2, now: true }); 1'); await quiet();
await grab('w2');
await ev('__cmwSteps({ x: 2.01 }); 1'); await held(3, 0.01);
await grab('d');
R.depart = await halves('d', 'w2');
R.departRec = await ev('(() => { const g = __cmwSteps().glide; return g ? { b: g.b, u: g.u, path: g.path, sheets: g.sheets } : null; })()');
ok('control: the frame at u = 0.01 is the inverse pass\'s, on the glide into w₃ with its sheet copies', !!R.departRec && R.departRec.b === 3 && R.departRec.path === 'inverse' && R.departRec.sheets > 1, R.departRec);
ok(`leaving w₂ (u = 0.01): on each half of the pane at most ${DEPART_MAX} of the pixels differ from parked w₂`, !!R.depart && R.depart.left <= DEPART_MAX && R.depart.right <= DEPART_MAX, R.depart);
// arrival: u = 0.9999 against w₃ at rest
await ev('__cmwSteps({ go: 3, now: true }); 1'); await quiet();
await grab('w3');
await ev('__cmwSteps({ x: 2.9999 }); 1'); await held(3, 0.9999);
await grab('a');
R.arrive = await halves('a', 'w3');
ok(`arriving on w₃ (u = 0.9999): at most ${ARRIVE_MAX} of the pane differs from w₃ at rest`, !!R.arrive && R.arrive.all <= ARRIVE_MAX, R.arrive);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, results: R };
