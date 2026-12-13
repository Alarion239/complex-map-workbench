// Γ's glide from rest has no white specks at its start, at any zoom (#2981). Γ with a disc of radius 0.9, Inside regions,
// the steps view at 1440×900: from each view of VIEWS (×¼, ×1, ×10 on the disc's edge, ×20 inside the disc), the glide
// z → Γ plays on a fixed clock (CLOCK ms of glide time a frame) and every frame up to MAX_FRAMES is read as it is shown.
// A speck is a near-white pixel (each channel above WHITE) with at least 3 of its 4 neighbours coloured (the least
// channel below INK): a pixel of the white plane showing through the picture, or of the outline's white casing cut off
// by its stroke. Near the glide's start (u up to START_U) Γ's path is H_t's blend below t₀ = 10⁻³ and its zoom just above
// it, where f(x) − f(p) cancels in float32 (natpaths' gzNear). A few specks there are the outline's own: where it runs
// nearly vertical or horizontal its 1-px casing has ink on 3 sides (up to 4 at ×1). Later frames show Γ's own small
// features, 2 to 10 specks at ×1 and ×¼, which are not read.
// Rows:
// - control: each view's frame at rest shows the disc (COLOURED of its pixels or more coloured; the rest frame's own white
//   features, such as 70 specks at ×¼, are not read);
// - each frame with u <= START_U has at most SPECK_MAX specks.
// Red at 3e709d093: about 8,000 specks across the disc at u ≈ 0.001 (×10, ×20; rvA's count). Red at 9c889905e: the
// outline's teeth cut its casing, at most 296 specks at ×10, 95 at ×1 and 16 at ×¼, near t₀.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const VIEWS = [['×¼', { cx: -0.5, cy: 0, s: 22.5 }], ['×1', { cx: -0.5, cy: 0, s: 90 }], ['×10', { cx: 0, cy: 0.5, s: 900 }], ['×20', { cx: 0.4, cy: 0.4, s: 1800 }]];
const CLOCK = 8, MAX_FRAMES = 30, START_U = 0.02, WHITE = 235, INK = 200, SPECK_MAX = 8, COLOURED = 0.005;
await view(1440, 900, false, false);
await loadView('steps', 'svspeck' + Date.now(), { shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }], steps: [{ type: 'gamma', params: {}, on: true }], srcView: VIEWS[0][1] });
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" && !!window.GLR' });
ok('the page shows the steps view', await isSteps(), null);
await ev(`__cmwSteps({ scope: 'in', surf: 'plane' }), 1`);
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
// (the specks of the left pane's canvas and the share of its pixels coloured; window.__speck(): this frame's)
await ev(`(window.__speck = () => {
  const c = document.getElementById('canvasL'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
  const white = (i) => d[i] > ${WHITE} && d[i + 1] > ${WHITE} && d[i + 2] > ${WHITE}, ink = (i) => Math.min(d[i], d[i + 1], d[i + 2]) < ${INK};
  let n = 0, inked = 0, at = null;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (ink(i)) { inked++; continue; }
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !white(i)) continue;
      if (ink(i - 4) + ink(i + 4) + ink(i - 4 * W) + ink(i + 4 * W) >= 3) { n++; at = at || [x, y]; }
    }
  }
  return { n, at, coloured: +(inked / (W * H)).toFixed(3) };
}, 1)`);
for (const [tag, v] of VIEWS) {
  await ev(`__cmwSteps({ park: 0 }), 1`);
  await settled({ max: 60000, until: '__cmwSteps().x === 0 && !__cmwSteps().moving' });
  await ev(`__cmwSet('srcView', ${JSON.stringify(v)}), 1`);
  // (rest: the Γ table built and warmed for this view, the glides' programs linked)
  await settled({ max: 180000, until: `(() => { const k = __cmwGlideRev(); return k.key > 0 && !k.busy && !k.warm && !k.fading; })() && __cmwSteps().invWarm && ${DRAWN}` });
  const rest = await ev('__speck()');
  ok(`${tag}: control: the frame at rest shows the disc (${COLOURED * 100} % of its pixels coloured or more)`, rest.coloured >= COLOURED, rest);
  await ev(`(() => { const out = window.__sp = []; let on = true;
    const tick = () => { if (!on) return; const g = __cmwSteps().glide; out.push(Object.assign({ u: g ? +g.u.toFixed(5) : null }, __speck())); if (out.length < ${MAX_FRAMES}) requestAnimationFrame(tick); };
    window.__spStop = () => { on = false; };
    __cmwSteps({ clock: ${CLOCK}, go: 1 }); requestAnimationFrame(tick); return 1; })()`);
  await settled({ max: 240000, until: `__sp.length >= ${MAX_FRAMES} || (!__cmwSteps().moving && __sp.length > 5)`, panes: false });
  const fr = (await ev('(__spStop(), __sp)')).filter((r) => r.u != null && r.u <= START_U);
  // (the glide plays on to plane w, where the next view parks from)
  await settled({ max: 240000, until: '!__cmwSteps().moving && __cmwSteps().x === 1', panes: false });
  const worst = fr.reduce((m, r) => (r.n > m.n ? r : m), { n: -1 });
  info[tag] = { rest, frames: fr.length, worst, specks: fr.map((r) => `${r.u}:${r.n}`).join(' ') };
  ok(`${tag}: frames up to u = ${START_U} were read`, fr.length >= 10, info[tag]);
  ok(`${tag}: no frame up to u = ${START_U} has more than ${SPECK_MAX} specks`, fr.length > 0 && worst.n <= SPECK_MAX, info[tag]);
}
await ev(`__cmwSteps({ clock: 0 }), 1`);
return { pass: fails.length === 0, fails, info };
