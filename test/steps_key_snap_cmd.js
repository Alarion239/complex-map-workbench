// The sheet key's centre snaps to a map's centre of symmetry near the window's (#2190). The key orders a map's sheets by
// their distance to its centre: for z³, whose sheets are each other's turns by a third about 0, a centre off 0 by a hair
// decides which sheet is in front by that hair, which neither the exact pass nor the carried meshes resolve the same way.
// So when the map is rotation-symmetric about a point within KEY_SNAP of R (half the window's diagonal) of the window's
// centre, both take that point as the key's centre. The scene: z³ at rest on plane 1, colour from z, Everywhere; the
// exact pass's frame (the inverse pass) against the carried meshes' frame of the same plane, every shape forced forward
// (__cmwForceForward(['__svAll'])):
// - the window centred on 0 (the control): the key's centre is 0, and the meshes' frame differs from the exact pass's in
//   at most APART_MAX of the pane's pixels;
// - the window off 0 by NEAR_OFF of R (control: the window's centre is off 0 by over a tenth of that): the key's centre is
//   0 again, and the two frames differ in at most APART_MAX of the pixels, as centred, with the meshes' frame no rougher
//   than centred (within ROUGH_MARGIN of carry_kit's rough points);
// - the window off 0 by FAR_OFF of R, past the snap: the key's centre is the window's own;
// - z³ + EPS z, symmetric about 0 only to EPS (no centre of symmetry), the window off 0 by NEAR_OFF of R: the key's
//   centre is the window's own.
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps, toPlane, rough } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const KEY_SNAP = 1e-3;             // the snap's reach, of R (02-gpu-regions.js keyWinFor)
const NEAR_OFF = 5.3e-4;           // the window's centre off 0 inside the reach, of R (#2190's smallest pan: 8.9 % apart before the snap)
const FAR_OFF = 2e-2;              // and past it
const APART_MAX = 0.01;            // the share of the pane's pixels the meshes' frame may differ in from the exact pass's (centred: about 0.1 %)
const ROUGH_MARGIN = 0.05;         // the share of rough points over the centred frame's the off-centre one may have
const PIX_TOL = 24;                // a pixel differs over this in some channel (0..255)
const DRAWN_WAIT = 60000;          // ms
const EPS = 1e-6;                  // z³ + EPS z: F's change under the turn by a third about 0, about EPS·R, is far over the snap's test
await view(1200, 800, false, false);
const STEPS = [{ type: 'pown', params: { n: 3 }, on: true }];
const PIX = `window.__ksPx = () => { const c = document.getElementById('canvasL'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }; 1`;
// plane 1 at rest with the window's centre at (cx, 0): the key's and the window's centres, the exact pass's frame and the
// meshes' frame of it, the share of the pixels they differ in, and the meshes' frame's rough points
const frame = async (cx) => {
  await openSteps(PORT, STEPS, { srcView: { cx, cy: 0, s: 80 } });
  await ev("__cmwSteps({ scope: 'all', T: 0 }); 1");
  await toPlane(1);
  await ev(PIX);
  const key = await ev('(() => { const k = __cmwSvKey(1), w = __cmwClipWin().win; return { c: [(k.win.x0 + k.win.x1) / 2, (k.win.y0 + k.win.y1) / 2], R: k.R, win: [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2] }; })()');
  const exactPath = await ev('(() => { const r = __cmwSteps().rest; return r && r.path; })()');
  await ev('(window.__ksE = __ksPx(), 1)');
  await ev(`__cmwForceForward(['__svAll']); 1`);
  await settled({ max: DRAWN_WAIT, until: `(() => { const r = __cmwSteps().rest; return !!r && r.path === 'mesh'; })() && ${DRAWN}` });
  const meshPath = await ev('(() => { const r = __cmwSteps().rest; return r && r.path; })()');
  const apart = await ev(`(() => { const a = window.__ksE, b = __ksPx(); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${PIX_TOL}) n++; return n / (a.length / 4); })()`);
  const r = await rough();
  await ev('__cmwForceForward([]); 1');
  return Object.assign({ cx, key, exactPath, meshPath, apart }, r);
};
const centred = info.centred = await frame(0);
const R = centred.key.R;
ok('centred: the exact pass draws plane 1 and, forced forward, the carried meshes do', centred.exactPath === 'inverse' && centred.meshPath === 'mesh', centred);
ok('centred: the key\'s centre is 0', Math.hypot(...centred.key.c) <= 1e-9 * R, centred.key);
ok(`centred: the meshes' frame differs from the exact pass's in at most ${APART_MAX * 100} % of the pixels`, centred.apart <= APART_MAX, centred);
const near = info.near = await frame(NEAR_OFF * R);
ok(`off 0 by ${NEAR_OFF} of R: the window's centre is off 0 (over a tenth of that), and both passes draw`, Math.hypot(...near.key.win) > 0.1 * NEAR_OFF * R && near.exactPath === 'inverse' && near.meshPath === 'mesh', near);
ok(`off 0 by ${NEAR_OFF} of R, within ${KEY_SNAP} of R: the key's centre snaps to 0`, Math.hypot(...near.key.c) <= 1e-9 * R, near.key);
ok(`off 0 by ${NEAR_OFF} of R: the meshes' frame differs from the exact pass's in at most ${APART_MAX * 100} % of the pixels, as centred`, near.apart <= APART_MAX, near);
ok(`off 0 by ${NEAR_OFF} of R: the meshes' frame is no rougher than centred (within ${ROUGH_MARGIN * 100} % of the points)`, near.n >= 0.9 * near.of && near.share <= centred.share + ROUGH_MARGIN, { near, centred });
const far = info.far = await frame(FAR_OFF * R);
ok(`off 0 by ${FAR_OFF} of R, past the snap: the key's centre is the window's own`, Math.hypot(far.key.c[0] - far.key.win[0], far.key.c[1] - far.key.win[1]) <= 1e-12 * R && Math.hypot(...far.key.win) > 0.5 * FAR_OFF * R, far.key);
const nearSym = info.nearSym = await (async () => {
  await openSteps(PORT, [{ type: 'custom', params: { expr: `z^3+${EPS}z` }, on: true }], { srcView: { cx: NEAR_OFF * R, cy: 0, s: 80 } });
  return ev('(() => { const k = __cmwSvKey(1), w = __cmwClipWin().win; return k && { c: [(k.win.x0 + k.win.x1) / 2, (k.win.y0 + k.win.y1) / 2], win: [(w.x0 + w.x1) / 2, (w.y0 + w.y1) / 2] }; })()');
})();
ok(`z³ + ${EPS} z, off 0 by ${NEAR_OFF} of R: no centre of symmetry, so the key's centre is the window's own`, !!nearSym && Math.hypot(nearSym.c[0] - nearSym.win[0], nearSym.c[1] - nearSym.win[1]) <= 1e-12 * R && Math.hypot(...nearSym.win) > 0.1 * NEAR_OFF * R, nearSym);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
