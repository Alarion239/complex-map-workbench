// #3166 look page, scratch (branch claude/layout-3166-look, no PR): [z⁵ + z, Cayley] All at once at glide t = 0.25, 0.5, 0.75 on the carried
// meshes (today) and with the Newton step walked in place (the span path's two refusals lifted by window.__lookWalkNewt), the thread
// set to the same x in both, the pane saved as a PNG per frame under /tmp/look3166/dpr<N>/. Run once per device pixel ratio (CMW_DPR).
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const DPR = (typeof process !== 'undefined' && +process.env.CMW_DPR) || 1;
const OUT = `/tmp/look3166${(typeof process !== 'undefined' && process.env.LOOK_OUT) || ''}/dpr${DPR}`; fs.mkdirSync(OUT, { recursive: true });
const info = { dpr: DPR, frames: [] }, fails = [];
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const START_WAIT = 30000, DRAWN_WAIT = 180000;
await view(1200, 800, false, false);
const open = async (walk, steps = [P5, CAYLEY], homAll = true) => {
  const ns = 'look' + Date.now() + (walk ? 'w' : 'm');
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, homAll };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: START_WAIT, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`window.__lookWalkNewt = ${walk ? 'true' : 'false'}, __cmwSet('alpha', 1), __cmwSet('paths', false), 1`);
  if (typeof process !== 'undefined' && process.env.LOOK_MESHN) { await ev(`__cmwSet('meshN', ${+process.env.LOOK_MESHN}), 1`); await settled({}); }
  info.meshN = await ev('__cmwState().meshN');
  if (typeof process !== 'undefined' && process.env.LOOK_STEPS) { await ev(`__cmwSteps(${process.env.LOOK_STEPS}), 1`); await settled({}); }
  if (typeof process !== 'undefined' && process.env.LOOK_HIDE) await ev(`window.__lookHide = ${JSON.stringify(process.env.LOOK_HIDE)}, 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  return ev('__cmwSteps().planes.length - 1');
};
const GLIDE_CLOCK_MS = 20, FREEZE_CLOCK_MS = 1e-9, GLIDE_WAIT = 180000;
// at rest on plane i, its frame drawn
const rest = async (i) => { await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: DRAWN_WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${drawn}` }); };
// the All-at-once glide from plane 0 to plane n, frozen as soon as the thread is at x: a timer in the page watches x, slows the glide's clock
// to NEAR_MS a frame within NEAR_X below x, and freezes it at x (about 4e-4 of x a ms of clock)
const NEAR_MS = 1, NEAR_X = 0.03;
const frozenAt = async (n, x) => {
  await rest(0);
  await ev(`(() => { if (window.__lkT) clearInterval(window.__lkT); const L = window.__lk = { phase: 0, x: ${x}, at: null };
    window.__lkT = setInterval(() => { if (L.phase === 2) return; const q = { x: __cmwSvX() }; if (q.x < 0.01) return;
      if (L.phase === 0 && q.x >= L.x - ${NEAR_X}) { __cmwSteps({ clock: ${NEAR_MS} }); L.phase = 1; }
      if (q.x >= L.x) { __cmwSteps({ clock: ${FREEZE_CLOCK_MS} }); L.phase = 2; L.at = q.x; } }, 1); return 1; })()`);
  await ev(`__cmwSteps({ clock: ${GLIDE_CLOCK_MS} })`); await ev(`__cmwSteps({ go: ${n} })`);
  const w = await settled({ max: GLIDE_WAIT, until: `window.__lk.phase === 2`, only: true });
  await settled({ max: DRAWN_WAIT, until: drawn });
  info.starts = (info.starts || []).concat([{ x, w, at: await ev('window.__lk.at') }]);
};
const ONLY = (typeof process !== 'undefined' && process.env.LOOK_ONLY) || '', EXTRA = (typeof process !== 'undefined' && +process.env.LOOK_EXTRA) || 0;   // (a check run: LOOK_ONLY=walked:0.5, LOOK_EXTRA ms of idle time before the picture)
for (const arm of ['meshes', 'walked', 'roots']) {
  const walk = arm === 'walked', roots = arm === 'roots';
  if (ONLY && !ONLY.startsWith(arm)) continue;
  const n = roots ? await open(false, [P5], false) : await open(walk);
  // (the glide steps over plane 1 in one frame, from about 0.97 to 1.065: the middle frame is held at 1.06, so that both arms land on 1.065)
  for (const u of [0.25, 0.5, 0.75]) {
    if (ONLY.includes(':') && +ONLY.split(':')[1] !== u) continue;
    // (a frame is kept when the thread stopped within 0.02 of the target, the middle one at the 1.065 the glide steps to; else the glide is run again, up to 4 times)
    const target = u === 0.5 && !roots ? 1.06 : u * n, good = (v) => (u === 0.5 && !roots ? Math.abs(v - 1.0652) < 0.001 : Math.abs(v - target) < 0.02);
    for (let tries = 0; tries < 4; tries++) { await frozenAt(n, target); if (good(await ev('__cmwSvX()'))) break; }
    await sleep(400 + EXTRA); await settled({ max: DRAWN_WAIT, until: drawn });
    const rec = await ev('(() => { const q = __cmwSteps(); return { x: q.x, all: q.all, mode: q.between && q.between.mode, rec: q.glide && { all: q.glide.all, u: q.glide.u, path: q.glide.path, reason: q.glide.reason, ops: q.glide.ops } }; })()');
    if (typeof process !== 'undefined' && process.env.LOOK_DIAG) info.diag = await ev(`(() => { const q = __cmwSteps(); return { info: __cmwInfo(), glideKeys: q.glide ? Object.keys(q.glide) : null, glide: q.glide ? JSON.parse(JSON.stringify(q.glide, (k, v) => (typeof v === 'function' ? 'fn' : Array.isArray(v) && v.length > 12 ? v.length + ' items' : v))) : null, sheets: typeof __cmwSvSheets === 'function' ? __cmwSvSheets() : null }; })()`);
    const pane = await ev('__cmwZp().pane');
    const clip = { x: pane.left, y: pane.top, width: pane.w, height: pane.h };
    const name = `${arm}_t${String(u).replace('.', '')}.png`;
    const f = await shot(`look3166_dpr${DPR}_${name.replace('.png', '')}`, clip);
    fs.copyFileSync(f, `${OUT}/${name}`);
    info.frames.push({ name, arm, u, target: u * n, pane, rec });
  }
}
fs.writeFileSync(`${OUT}/info.json`, JSON.stringify(info, null, 1));
return { pass: true, fails, info };
