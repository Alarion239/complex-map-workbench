// While a chain's programs link, the steps view draws its plane from the SphereMeshes' stand-in ('linking': a coarse mesh
// of SM_LINK_WORK map evaluations, which ends on that budget with leaves still pending). A mesh is kept while the pane
// stays inside its guard band, so a zoom out brings the band's far side into the pane: there the leaves are the coarsest
// (the image stretches most), and those the budget left pending must still be drawn, coarse, not left out.
// Scene: z² then z + 0.2 conj(z) (not analytic), plane w₂ coloured from z (T = 0), Everywhere, on a 390 × 844 phone,
// opened with the chain's programs held linking (?glhold), then zoomed out by ZOOM_NOTCHES wheel notches.
// - control: the held frame is drawn from the meshes (__cmwSteps().rest.path 'mesh'), the chain's links still pending
//   (GLR.pendingLinks), and a mesh ended on its work budget (__cmwSphere(): partial, budgetWhy 'work');
// - the held frame leaves at most COVER_BARE pixels bare (saturation SAT or less: the paper) where the frame once linked
//   (GLR.holdLinks(false)) has colour (with the mesh's pending leaves drawn only within 2 px of their chord: about 1600,
//   along an arc of the pane's lower third). The held frame is pending, so it draws the "Compiling…" corner note
//   (__cmwCompileBox): its box is no part of the plane and is left out, here and below.
// - past a cut, at rest (√z, its cut at 180 degrees, then z + 0.2 conj(z), plane w₂ coloured from w₁, T = 1): the
//   held frame's stand-in (the whole plane's mesh and the plain ring the frame parks) reaches as far as the linked
//   frame, the cut's half-plane out to the pane's edge, so the hand-over changes colours, not the shape: at most
//   CUT_BARE pixels bare where the linked frame has colour. With SM_LINK_WORK 40000 the ring's mesh still leaves
//   a strip of its far cells pending along the pane's foot, about 6 % of the half-plane in colour; with 20000 and
//   SM_LINK_DEV 16 it left polygonal teeth across a quarter of it (29,500 px)
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in a phone shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const ZOOM_NOTCHES = 3;     // wheel notches out (a pixel-mode deltaY of NOTCH_DY each: the scale times 0.85)
const NOTCH_DY = 100, NOTCH_DONE = 0.86;
const SAT = 30;             // a pixel's saturation (max − min channel) above which it has colour; the paper is grey
const COVER_BARE = 50;      // the held frame's bare pixels where the linked frame has colour, at most
const CUT_BARE = 9000;      // the same past the cut, at rest (the ring's far cells along the pane's foot: about 7,500)
const POLL = (cond, ms) => ev(`(async () => { const t = performance.now() + ${ms}; while (!(${cond}) && performance.now() < t) await new Promise((r) => setTimeout(r, 100)); return !!(${cond}); })()`);
await view(390, 844, false, true);
const ns = 'slcov' + Date.now() % 100000;
await seed(ns, {
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2*conj(z)', cut: 180 }, on: true }],
  shapes: [], srcView: { cx: 0, cy: 0, s: 90 }, sv: { at: 2, T: 0, scope: 'all', surf: 'plane' },
});
await go(`${BASE}/test.html?ns=${ns}&glhold&view=steps`);
// (polled, not the kit's settled, which waits for the pane's compiles too: here they are held)
await POLL(`typeof __cmwSteps === 'function' && !!window.GLR && !!document.querySelector('.sv-rail') && document.documentElement.classList.contains('ph')`, 60000);
await ev(`__cmwSteps({ T: 0, scope: 'all', go: 2, now: true }); 1`);
// (the meshes' jobs: none running for a second)
const meshesIdle = () => ev(`(async () => { const t = performance.now() + 60000; let quiet = 0; while (quiet < 10 && performance.now() < t) { const s = __cmwSphere(); quiet = s.entries.length && !s.jobs.length ? quiet + 1 : 0; await new Promise((r) => setTimeout(r, 100)); } await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return quiet >= 10; })()`);
await meshesIdle();
const b = await ev(`(() => { const r = document.getElementById('plotL').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
// (each notch: the pane's scale down to NOTCH_DONE of what it was before)
for (let k = 0; k < ZOOM_NOTCHES; k++) {
  const s0 = await ev('__cmwSteps().win[2]');
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b[0], y: b[1] });
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b[0], y: b[1], deltaX: 0, deltaY: NOTCH_DY });
  ok(`notch ${k + 1}: the pane zooms out`, await POLL(`__cmwSteps().win[2] <= ${NOTCH_DONE * s0}`, 10000), { s0, s: await ev('__cmwSteps().win[2]') });
}
info.idle = await meshesIdle();
info.win = await ev('__cmwSteps().win');
info.held = await ev(`({ links: GLR.pendingLinks, rest: __cmwSteps().rest, meshes: __cmwSphere().entries.map((e) => ({ key: e.key.slice(0, 24), why: e.why, partial: e.partial, budgetWhy: e.budgetWhy, n: e.n, view: e.view && +(e.view.s || 0).toFixed(2), ms: e.ms && +e.ms.toFixed(1) })) })`);
ok('control: the held frame is drawn from the meshes, the chain\'s programs still linking', info.held.links > 0 && !!info.held.rest && info.held.rest.path === 'mesh', info.held);
ok(`control: a linking mesh ended on its work budget`, info.held.meshes.some((m) => m.why === 'linking' && m.partial && m.budgetWhy === 'work'), info.held.meshes);
const keep = (tag) => ev(`(() => { const c = document.getElementById('canvasL'); window.__slc = window.__slc || {}; window.__slc[${JSON.stringify(tag)}] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return [c.width, c.height]; })()`);
// (the compiling note's box in the canvas's px, a little wider for its outline, or null)
const noteBox = () => ev(`(() => { const b = __cmwCompileBox(), c = document.getElementById('canvasL'), k = c.width / c.getBoundingClientRect().width; return b ? [k * (b.x - 2), k * (b.y - 2), k * (b.x + b.w + 2), k * (b.y + b.h + 2)] : null; })()`);
info.size = await keep('held');
info.note = await noteBox();
await ev('GLR.holdLinks(false); 1');
await POLL('!GLR.pendingLinks && !GLR.frameStatus().pending', 60000);
await ev(`(async () => { for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return 1; })()`);
await keep('linked');
// (the held frame's bare pixels where the linked frame has colour, by third of the pane's height)
info.bare = await ev(`(() => { const A = window.__slc.held, B = window.__slc.linked, [W, H] = ${JSON.stringify(info.size)}, rows = [0, 0, 0]; let n = 0;
  const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT};
  const note = ${JSON.stringify(info.note)}, inNote = (x, y) => !!note && x >= note[0] && x <= note[2] && y >= note[1] && y <= note[3];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); if (!inNote(x, y) && sat(B, i) && !sat(A, i)) { n++; rows[Math.min(2, Math.floor(3 * y / H))]++; } }
  return { n, rows }; })()`);
ok(`zoomed out ${ZOOM_NOTCHES} notches while linking: the held frame leaves at most ${COVER_BARE} px bare where the linked frame has colour`, info.bare.n <= COVER_BARE, info.bare);
// (past a cut, at rest: the held frame against the linked one, as above)
const nsc = 'slcut' + Date.now() % 100000;
await seed(nsc, {
  steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 }, on: true }, { type: 'custom', params: { expr: 'z+0.2*conj(z)', cut: 180 }, on: true }],
  shapes: [], srcView: { cx: 0, cy: 0, s: 90 }, sv: { at: 2, T: 1, scope: 'all', surf: 'plane' },
});
await go(`${BASE}/test.html?ns=${nsc}&glhold&view=steps`);
await POLL(`typeof __cmwSteps === 'function' && !!window.GLR && !!document.querySelector('.sv-rail') && document.documentElement.classList.contains('ph')`, 60000);
await ev(`__cmwSteps({ T: 1, scope: 'all', go: 2, now: true }); 1`);
info.cutIdle = await meshesIdle();
info.cutHeld = await ev(`({ links: GLR.pendingLinks, rest: __cmwSteps().rest, meshes: __cmwSphere().entries.map((e) => ({ why: e.why, partial: e.partial, budgetWhy: e.budgetWhy, n: e.n, ms: e.ms && +e.ms.toFixed(1) })) })`);
ok('past a cut, control: the held frame is drawn from the meshes, the chain\'s programs still linking', info.cutHeld.links > 0 && !!info.cutHeld.rest && info.cutHeld.rest.path === 'mesh' && info.cutHeld.meshes.some((m) => m.why === 'linking'), info.cutHeld);
info.size = await keep('held');
info.cutNote = await noteBox();
await ev('GLR.holdLinks(false); 1');
await POLL('!GLR.pendingLinks && !GLR.frameStatus().pending', 60000);
await ev(`(async () => { for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return 1; })()`);
await keep('linked');
info.cutBare = await ev(`(() => { const A = window.__slc.held, B = window.__slc.linked, [W, H] = ${JSON.stringify(info.size)}, rows = [0, 0, 0]; let n = 0, lit = 0;
  const sat = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]) > ${SAT};
  const note = ${JSON.stringify(info.cutNote)}, inNote = (x, y) => !!note && x >= note[0] && x <= note[2] && y >= note[1] && y <= note[3];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 4 * (y * W + x); if (sat(B, i)) lit++; if (!inNote(x, y) && sat(B, i) && !sat(A, i)) { n++; rows[Math.min(2, Math.floor(3 * y / H))]++; } }
  return { n, rows, lit }; })()`);
ok(`past a cut, at rest while linking: the held frame leaves at most ${CUT_BARE} px bare where the linked frame has colour`, info.cutBare.n <= CUT_BARE, info.cutBare);
return { pass: fails.length === 0, fails, info };
