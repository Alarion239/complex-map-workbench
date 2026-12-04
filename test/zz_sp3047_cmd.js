// Local probe (not committed): #3047, Logarithm of an annulus x4 about w = 0, bare, parked at u, exact then carried meshes
const info = {};
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const env = (k, d) => (typeof process !== 'undefined' && process.env[k]) || d;
const ZOOM = +env('ZOOM', 4), US = JSON.parse(env('US', '[0.4]')), TAG = env('TAG', 'p');
await view(1440, 900, false, false);
await loadView('steps', `sp${Date.now()}`, { steps: [{ type: 'log', params: { cut: 180, k: 0 }, on: true }], shapes: JSON.parse(env('SHAPES', JSON.stringify([{ kind: 'annulus', c: [0, 0], r1: 0.5, r2: 2 }, { kind: 'circle', c: [0, 0], r: 1 }, { kind: 'segment', a: [0.5, 0.5], b: [1.5, 1.5] }]))), srcView: { cx: 0, cy: 0, s: 70 } });
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwForceForward === "function"' });
need(await ev("(__cmwSteps({ T: 1 }), __cmwSet('lines', false), __cmwSet('paths', false), __cmwHideStrokes(true), __cmwSet('alpha', 1), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1)"), 'the scene');
await settled({ max: 60000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${70 * ZOOM} }), 1)`), 'zoom');
const PROBE = env('PROBE', ''); const JS = env('JS', ''); if (JS) need(await ev(`(${JS}, 1)`), 'js'); const EXTRA = env('EXTRA', ''); if (EXTRA) need(await ev(`(__cmwSteps(${EXTRA}), 1)`), 'extra');
await settled({ max: 60000, until: '!__cmwClipWin().pending' });
const parked = async (u, path) => {
  need(await ev(`(__cmwSteps({ park: ${u} }), 1)`), 'park');
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !__cmwClipWin().pending && !!g && g.path === ${JSON.stringify(path)} && Math.abs(g.u - ${u}) < 1e-6; })()` });
  for (let i = 0; i < 2; i++) { await settled({ max: 120000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' }); await settled({ max: 30000 }); }
};
const px = () => ev(`(() => { const c = document.getElementById('canvasL'); return { W: c.width, H: c.height, d: Array.from(c.getContext('2d').getImageData(0, 0, c.width, c.height).data) }; })()`);
for (const u of US) {
  need(await ev('(__cmwForceForward([]), 1)'), 'exact');
  await parked(u, 'inverse'); const E = await px(); await shot(`${TAG}_u${u}_exact`);
  need(await ev("(__cmwForceForward(['__svGlide']), 1)"), 'mesh'); if (PROBE) need(await ev(`(window.__svCarryProbe = ${PROBE}, 1)`), 'probe');
  await parked(u, 'mesh'); const M = await px(); await shot(`${TAG}_u${u}_mesh`);
  need(await ev('(__cmwForceForward([]), window.__svCarryProbe = null, 1)'), 'back');
  let o8 = 0, o32 = 0, bx = [1e9, -1, 1e9, -1];
  for (let i = 0; i < E.d.length; i += 4) { const d = Math.max(Math.abs(E.d[i] - M.d[i]), Math.abs(E.d[i + 1] - M.d[i + 1]), Math.abs(E.d[i + 2] - M.d[i + 2])); if (d > 8) o8++; if (d > 32) { o32++; const p = i / 4, x = p % E.W, y = (p - x) / E.W; bx = [Math.min(bx[0], x), Math.max(bx[1], x), Math.min(bx[2], y), Math.max(bx[3], y)]; } }
  info[`u ${u}`] = { ring: await ev('JSON.stringify(__cmwSvRing())'), W: E.W, H: E.H, o8, o32, box32: bx, clip: await ev('__cmwClipWin().win'), pre: await ev('JSON.stringify(__cmwSteps().pre)') };
  fs.writeFileSync(`/tmp/claude-0/-home-user-complex-map-workbench/3b231356-f803-5294-8bbd-31e2ffbf79f9/scratchpad/sp/${TAG}_u${u}.json`, JSON.stringify({ W: E.W, H: E.H, E: E.d, M: M.d }));
}
fs.writeFileSync(`/tmp/claude-0/-home-user-complex-map-workbench/3b231356-f803-5294-8bbd-31e2ffbf79f9/scratchpad/sp/${TAG}_info.json`, JSON.stringify(info, null, 1));
return { pass: false, fails: [{ name: 'info' }], info };
