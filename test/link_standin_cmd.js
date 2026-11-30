// The stand-ins while a chain's first programs link, on a cold load with ?glhold, which keeps every chain program's link
// pending (GLR.holdLinks), in the steps view:
// - the SphereMesh stand-in (issue #72, I): example 15 (Γ/ζ) with its last plane past the colour plane (T = 0). The pane
//   shows the CPU-mapped stand-in once the link has waited past ~250 ms, not a blank pane; on release it swaps to the
//   GPU picture with no frame that is pending and draws nothing;
// - the colour plot's stand-in (colourStandIn): a typed (z²−1)/(z²+1) on its colour plane's planes, Everywhere. The pane
//   is coloured from F's values on a CPU grid, the frame still pending, on plane z and on the colour plane w₁; Inside
//   regions, the region is coloured (not black) and the pane says it is compiling; on release the plot takes its place
//   with no frame where it drew nothing, in the stand-in's colours. An expensive series' stand-in keeps to its CPU budget.
//   In the Cauchy style (its residue plot, cauchyF) plane z is drawn from the same stand-in while cauchyF links, the left
//   LED amber, and the plot takes its place with no frame where it drew nothing;
// - the carried colour from the SphereMeshes while their chain's programs link (colour plane z, T = 0): the default
//   example's w₁, the colour layer alone (bare). Held, it is the carried colour itself: against the exact pass's frame
//   once linked, at least 99 % of the points it colours within 3 levels, and every point of rings about the colour's
//   zero (w₁ = 1, z = 0) too; and about its pole: f = 1/z with the upper half-plane (an unbounded region), every point of
//   half-rings about w₁ = 0, the image of z = ∞, within 3 levels once linked.
// - the same under the Cauchy style, whose carried colour has no chain-free program ((z²−1)/(z²+1), a disc about its poles
//   ±i, colour plane z, w₁ at rest, the links held): the SphereMeshes' phase stand-in draws, so the pane is in colour,
//   the frame pending and the plane drawn from the carried meshes (rest.path 'mesh'), not left empty; and, as the page
//   draws it (not the colour layer alone), that held frame is compiling and draws the plane's "Compiling…" corner note, the
//   LED saying it, so the stand-in's phase colours under the Cauchy key are said to be a stand-in; once linked the note is
//   not drawn.
// A command file for a CDP daemon:  <runner> test/link_standin_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
// Releases the held links and records, in the page, a verdict on each frame from then on, until REC_AFTER frames past the
// first 'gpu' one (or REC_MS): fn names the GLR draw the verdicts watch; verdict, a page-side function's source, turns a
// frame's {calls of fn, drew (those that returned true), pending (GLR.frameStatus())} into 'blank', 'gpu' or another
// name. -> {list, runs}: the verdicts (null when the record did not end) and their runs, [verdict, count] each
const REC_AFTER = 8, REC_MS = 30000;
const releaseFrames = async (fn, verdict) => {
  await ev(`(() => { window.__lsFr = null;
    const orig = GLR.${fn}, verdict = ${verdict}, f = { calls: 0, drew: 0 }, fr = [], t1 = performance.now();
    GLR.${fn} = function () { const r = orig.apply(this, arguments); f.calls++; if (r) f.drew++; return r; };
    let gpu = -1;
    const tick = () => {
      fr.push(verdict({ calls: f.calls, drew: f.drew, pending: GLR.frameStatus().pending })); f.calls = f.drew = 0;
      if (gpu < 0 && fr[fr.length - 1] === 'gpu') gpu = fr.length;
      if ((gpu < 0 || fr.length - gpu < ${REC_AFTER}) && performance.now() - t1 < ${REC_MS}) requestAnimationFrame(() => setTimeout(tick, 0));
      else { GLR.${fn} = orig; window.__lsFr = fr; }
    };
    GLR.holdLinks(false); requestAnimationFrame(() => setTimeout(tick, 0)); return 1; })()`);
  const done = await settled({ only: true, max: REC_MS + 5000, until: 'Array.isArray(window.__lsFr)' });
  const list = done.ok ? await ev('window.__lsFr') : null, runs = [];
  for (const x of list || []) { if (runs.length && runs[runs.length - 1][0] === x) runs[runs.length - 1][1]++; else runs.push([x, 1]); }
  return { list, runs };
};
await view(1440, 900, false);
const ns = 'lsi' + Date.now();
await load(ns, {});
await ev('(__cmwExample(15), 1)');
await adopted();
await ev('(__cmwSteps({ T: 0, go: 99, now: true }), 1)');
await sleep(3000);
// (the share of the pane in the shape's blue: the stand-in and the GPU picture both draw it)
const rect = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; })()`);
const blue = async () => { const p = await img(rect); let n = 0, t = 0; for (let i = 0; i < p.data.length; i += 4 * p.ch) { t++; if (p.data[i + 2] > 150 && p.data[i] < 120) n++; } return n / t; };
const base = await ev('location.origin');
await nav(`${base}/test.html?ns=${ns}&glhold`);
let held = null, last = null;
for (let i = 0; i < 60 && !held; i++) {
  // (asked before the app's state is up, the hook throws: the answer's exception is noted and the loop asks again)
  if (i === 0 || i === 4) { const r = await ev(`(typeof __cmwSteps === 'function' && (__cmwSteps({ T: 0, go: 99, now: true }), 1))`); if (r && r.__exc !== undefined) info.early = r.__exc; }
  const st = await ev(`(() => typeof GLR === 'object' && GLR.ok ? { pending: GLR.frameStatus().pending, why: __cmwSmVerdict('SV').map((v) => v.why) } : null)()`);
  if (st && st.why.includes('linking')) { const f = await blue(); if (f > 0.05) held = Object.assign(st, { blue: +f.toFixed(3) }); }
  last = st && Object.assign({}, st, { blue: +(await blue()).toFixed(3) });
  if (!held) await sleep(500);
}
info.held = held;
info.last = last;
ok('while the link is held: the stand-in is drawn (verdict linking, the shape on the pane)', !!held, held || last);
ok('while the link is held: the frame counts as pending', held && held.pending === true, held);
// (the frames after the release: blank = the frame is pending and drew nothing)
const after = await releaseFrames('drawPreMapped', "(f) => (f.pending && !f.calls ? 'blank' : f.pending ? 'stand-in' : 'gpu')");
info.after = after.list ? after.runs : null;
ok('after the release: no frame pending with nothing drawn', !!after.list && !after.list.includes('blank'), info.after);
const finWait = await settled({ max: 20000 });
const fin = { blue: +(await blue()).toFixed(3), pending: await ev('GLR.frameStatus().pending'), why: await ev(`__cmwSmVerdict('SV').map((v) => v.why)`) };
info.final = Object.assign({ wait: finWait }, fin);
ok('after the release: the GPU picture, settled', finWait.ok && fin.pending === false && !fin.why.includes('linking') && fin.blue > 0.05, fin);
// the colour plot's stand-in: (z²−1)/(z²+1), its colour plane w₁, Everywhere, a disc on z; colourStandIn's levels go to 4 px
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
const standIn = () => ev("typeof __cmwStandIn === 'function' ? __cmwStandIn() : null");
const levelDone = () => settled({ only: true, max: 20000, until: "typeof __cmwStandIn === 'function' && !!__cmwStandIn() && __cmwStandIn().cell === 4" });
// (the share of the pane in a colour, any hue: the plot's colours and the stand-in's)
const hue = async () => { const p = await img(rect); let n = 0, t = 0; for (let i = 0; i < p.data.length; i += 4 * p.ch) { t++; if (Math.max(p.data[i], p.data[i + 1], p.data[i + 2]) - Math.min(p.data[i], p.data[i + 1], p.data[i + 2]) > 40) n++; } return +(n / t).toFixed(3); };
const ns2 = 'lsc' + Date.now();
await seed(ns2, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${ns2}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
const zWait = await levelDone();
await settled({ panes: false });
const P = await K.paneOf();
// (points away from the zeros ±1 and the poles ±i, where the colours turn fastest, and from the "Preparing the GPU…"
// note below the pane's centre)
const away = ([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.hypot(x - a, y - b) > 0.3)
  && !(Math.abs((x - P.v.cx) * P.v.s) < 200 && (P.v.cy - y) * P.v.s > 15 && (P.v.cy - y) * P.v.s < 95);
const pts = K.grid(P, 12, 8).filter(away);
const heldZ = { wait: zWait, standIn: await standIn(), hue: await hue(), pending: await ev('GLR.frameStatus().pending'), px: (await K.lpx(pts)).px };
info.colourZ = Object.assign({}, heldZ, { px: undefined });
ok('the colour plot, its program held: plane z is drawn from the stand-in (in colour, the frame pending)', zWait.ok && heldZ.hue > 0.6 && heldZ.pending === true, info.colourZ);
// (the left LED: amber with its own tooltip while the colour plot is not done)
const STANDIN_TIP = 'Drawing a quick preview; the exact plot is still being built';
const led = (id) => ev(`(() => { const e = document.getElementById('${id}'); return { cls: e.className, tip: e.getAttribute('data-tip'), label: e.getAttribute('aria-label') }; })()`);
const ledHeld = { left: await led('leftLed') };
ok('the colour plot, its program held: the left LED is amber with its own tooltip', /\bbusy\b/.test(ledHeld.left.cls) && ledHeld.left.tip === STANDIN_TIP && ledHeld.left.label === STANDIN_TIP, ledHeld);
await ev('__cmwSteps({ go: 1, now: true }), 1');
await settled({ panes: false });
const w1Wait = await levelDone();
await settled({ panes: false });
info.colourW1 = { wait: w1Wait, standIn: await standIn(), hue: await hue(), stage: await ev('__cmwSteps().stage') };
ok('the colour plot, its program held: the colour plane w₁ is drawn from the stand-in', w1Wait.ok && info.colourW1.stage === 1 && info.colourW1.hue > 0.6, info.colourW1);
await ev("__cmwSteps({ go: 0, now: true, scope: 'in' }), 1");
await settled({ panes: false });
const inWait = await levelDone();
await settled({ panes: false });
// (inside the disc, off the axes)
const inDisc = [];
for (const r of [0.35, 0.6]) for (let a = 15; a < 360; a += 30) inDisc.push([r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]);
const inPx = (await K.lpx(inDisc)).px.filter(Boolean).map((q) => q[4]);
const sat = (p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
info.colourIn = { wait: inWait, standIn: await standIn(), n: inPx.length, black: inPx.filter((p) => Math.max(p[0], p[1], p[2]) < 40).length, coloured: inPx.filter((p) => sat(p) > 40).length, pane: await ev("__cmwPaneStatus('L')") };
ok('Inside regions, the program held: the region is coloured, not black, and the pane says it is compiling', inWait.ok && info.colourIn.n >= 20 && info.colourIn.black === 0 && info.colourIn.coloured >= 0.8 * info.colourIn.n && !!info.colourIn.pane && info.colourIn.pane.compiling === true, info.colourIn);
await ev("__cmwSteps({ scope: 'all' }), 1");
await settled({ panes: false });
// (after the release, each frame's colour plots: blank = one of them drew nothing)
const colourAfter = await releaseFrames('drawColorPlot', "(f) => (!f.calls ? 'none' : f.drew < f.calls ? 'blank' : f.pending ? 'pending' : 'gpu')");
info.colourAfter = colourAfter.list ? colourAfter.runs : null;
ok('the colour plot, after the release: no frame where it drew nothing', !!colourAfter.list && colourAfter.list.includes('gpu') && !colourAfter.list.includes('blank'), info.colourAfter);
const linked = await settled({ max: 20000 });
const gpuPx = (await K.lpx(pts)).px;
info.colourMatch = K.tally(heldZ.px, gpuPx, { tol: 24 });
ok('the colour plot, once linked: the stand-in had its colours (at least 90 % of the points within 24 levels)', linked.ok && info.colourMatch.n >= 40 && info.colourMatch.wrong <= 0.1 * info.colourMatch.n, info.colourMatch);
const ledDone = await led('leftLed');
ok('the colour plot, once linked: the left LED is green again', /\bok\b/.test(ledDone.cls) && ledDone.tip === 'Up to date', ledDone);
// an expensive series (about half a millisecond an evaluation): its stand-in stops within its CPU budget
const ns3 = 'lse' + Date.now();
await seed(ns3, { steps: [{ type: 'custom', params: { expr: '\\sum_{n=1}^{10000} \\frac{z^n}{n}', cut: 180 } }], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${ns3}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
const exWait = await settled({ only: true, max: 30000, until: "typeof __cmwStandIn === 'function' && !!__cmwStandIn() && !!__cmwStandIn().end" });
info.expensive = { wait: exWait, standIn: await standIn() };
ok('timing: an expensive series\' stand-in keeps to its CPU budget (250 ms and a slice)', exWait.ok && !!info.expensive.standIn && info.expensive.standIn.ms <= 280, info.expensive);
// the Cauchy style, its residue plot's program (cauchyF) held: (z²−1)/(z²+1), a disc about its poles ±i selected, plane z
// coloured from z: plane z is drawn from the colour plot's stand-in (F's values on the CPU grid, coloured in the Cauchy
// style) from the first frames, the left LED amber, and the exact plot draws once the link lands
const ns5 = 'lsy' + Date.now();
await seed(ns5, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }], dc: 'cauchy', sv: { at: 0, T: 0, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${ns5}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev("__cmwSelect('s1'), 1");
const cyWait = await levelDone();
await settled({ panes: false });
info.cauchyHeld = { wait: cyWait, standIn: await standIn(), hue: await hue(), pending: await ev('GLR.frameStatus().pending'), dc: await ev('__cmwState().dc'), progs: await ev('GLR.chainProgs()'), led: await led('leftLed') };
ok('the Cauchy style, cauchyF held: plane z is drawn from the stand-in (in colour, the frame pending)', cyWait.ok && info.cauchyHeld.dc === 'cauchy' && info.cauchyHeld.progs.includes('cauchyF') && info.cauchyHeld.hue > 0.3 && info.cauchyHeld.pending === true, info.cauchyHeld);
ok('the Cauchy style, its program held: the left LED is amber with the stand-in\'s tooltip', /\bbusy\b/.test(info.cauchyHeld.led.cls) && info.cauchyHeld.led.tip === STANDIN_TIP, info.cauchyHeld.led);
const cauchyAfter = await releaseFrames('drawColorPlot', "(f) => (!f.calls ? 'none' : f.drew < f.calls ? 'blank' : f.pending ? 'pending' : 'gpu')");
info.cauchyAfter = cauchyAfter.list ? cauchyAfter.runs : null;
ok('the Cauchy style, after the release: no frame where the plot drew nothing', !!cauchyAfter.list && cauchyAfter.list.includes('gpu') && !cauchyAfter.list.includes('blank'), info.cauchyAfter);
await settled({ max: 20000 });
const cyDone = await led('leftLed');
ok('the Cauchy style, once linked: the left LED is green again', /\bok\b/.test(cyDone.cls) && cyDone.tip === 'Up to date', cyDone);
// the Cauchy style with no closed curve or region draws the plane as paper, which waits on no program: with the plot's link still
// held the left LED, amber for the stand-in, goes green
const ns4 = 'lsp' + Date.now();
await seed(ns4, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [], sv: { at: 0, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${ns4}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await levelDone();
const ledShown = await led('leftLed');
ok('(the plot drawn from the stand-in, its program held: the left LED is amber)', /\bbusy\b/.test(ledShown.cls) && ledShown.tip === STANDIN_TIP, ledShown);
await ev("__cmwSet('dc', 'cauchy'), 1"); await settled({ panes: false });
const ledPaper = await led('leftLed');
ok('the plane drawn as paper (Cauchy, no closed curve or region), its program still held: the left LED is green', /\bok\b/.test(ledPaper.cls) && ledPaper.tip === 'Up to date', ledPaper);
// the carried colour from the SphereMeshes at T = 0: the default example, colour plane z, w₁ at rest, bare
const nsz = 'lsz' + Date.now();
await go(`${base}/test.html?ns=${nsz}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev("__cmwSteps({ T: 0, go: 1, now: true, bare: true }), 1");
const P5 = await K.paneOf(), grid5 = K.grid(P5, 24, 16);
// (rings of 12 points about w₁ = 1, the image of the colour's zero z = 0, 4, 8 and 12 px out)
const ring5 = [];
for (const px of [4, 8, 12]) for (let i = 0; i < 12; i++) ring5.push([1 + px / P5.v.s * Math.cos((i + 0.5) * Math.PI / 6), px / P5.v.s * Math.sin((i + 0.5) * Math.PI / 6)]);
const smWait = await settled({ only: true, max: 30000, until: `(() => { if (!__cmwSmVerdict('SV').some((v) => v.why === 'linking')) return false; const q = ${K.pxIn(ring5)}.px.filter(Boolean).map((p) => p[4]); return q.length > 0 && q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.5 * q.length; })()` });
await settled({ panes: false });
const heldGrid = (await K.lpx(grid5)).px, heldRing = (await K.lpx(ring5)).px;
info.zeroHeld = { wait: smWait, pending: await ev('GLR.frameStatus().pending'), verdict: await ev("__cmwSmVerdict('SV').map((v) => v.why)") };
await ev('GLR.holdLinks(false), 1');
// (the frame to match: the plane at rest drawn by the exact pass, svCarryExact)
const zLinked = await settled({ only: true, max: 30000, until: "(() => { const r = __cmwSteps().rest; return !!r && r.a === 1 && r.path === 'inverse'; })()" });
await settled({ panes: false });
info.zeroHeld.linked = zLinked;
// (the grid's points both frames colour: past the 'linking' mesh's reach the held frame is paper, and so is the plane
// outside the region in both)
const linkedGrid = (await K.lpx(grid5)).px;
info.zeroGrid = K.tally(heldGrid, linkedGrid, { tol: 3, skip: (k) => !heldGrid[k] || !linkedGrid[k] || K.bare(heldGrid[k][4]) || K.bare(linkedGrid[k][4]) });
info.zeroRing = K.tally(heldRing, (await K.lpx(ring5)).px, { tol: 3 });
ok('the SphereMeshes\' carried colour while the links are held (T = 0): the colour itself (at least 99 % of the points both frames colour within 3 levels once linked)', smWait.ok && zLinked.ok && info.zeroGrid.n >= 150 && info.zeroGrid.wrong <= 0.01 * info.zeroGrid.n, { held: info.zeroHeld, grid: info.zeroGrid });
ok('the SphereMeshes\' carried colour about the colour\'s zero (w₁ = 1): every point within 3 levels once linked', smWait.ok && zLinked.ok && info.zeroRing.n >= 30 && info.zeroRing.wrong === 0, info.zeroRing);
// the carried colour about z = ∞ (#1720): f = 1/z with the upper half-plane, colour plane z, w₁ at rest, bare, Inside
// regions. w₁ = 0 is the image of z = ∞, the colour's pole, which only an unbounded region reaches: half-rings of 12
// points about it, 4, 8 and 12 px out, on the side the region's image covers (Im w₁ < 0), held against the exact pass's
// frame once linked
const ns6 = 'lsf' + Date.now();
await seed(ns6, { steps: [{ type: 'custom', params: { expr: '\\frac{1}{z}' } }], shapes: [{ id: 'h1', kind: 'halfplane', a: [0, 0], b: [1, 0], ci: 0, visible: true }], sv: { at: 1, T: 0, scope: 'in', surf: 'plane' } });
await go(`${base}/test.html?ns=${ns6}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev("__cmwSteps({ T: 0, go: 1, now: true, bare: true }), 1");
const P6 = await K.paneOf(), ring6 = [];
for (const px of [4, 8, 12]) for (let i = 0; i < 12; i++) { const a = -Math.PI * (i + 0.5) / 12; ring6.push([px / P6.v.s * Math.cos(a), px / P6.v.s * Math.sin(a)]); }
const infWait = await settled({ only: true, max: 30000, until: `(() => { if (!__cmwSmVerdict('SV').some((v) => v.why === 'linking')) return false; const q = ${K.pxIn(ring6)}.px.filter(Boolean).map((p) => p[4]); return q.length > 0 && q.filter((p) => !(Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) < 6)).length > 0.5 * q.length; })()` });
await settled({ panes: false });
const heldInf = (await K.lpx(ring6)).px;
info.infHeld = { wait: infWait, pending: await ev('GLR.frameStatus().pending'), verdict: await ev("__cmwSmVerdict('SV').map((v) => v.why)"), view: P6.v };
await ev('GLR.holdLinks(false), 1');
const infLinked = await settled({ only: true, max: 30000, until: "(() => { const r = __cmwSteps().rest; return !!r && r.a === 1 && r.path === 'inverse'; })()" });
await settled({ panes: false });
info.infHeld.linked = infLinked;
info.infRing = K.tally(heldInf, (await K.lpx(ring6)).px, { tol: 3, note: (k) => ({ k }) });
ok('the SphereMeshes\' carried colour about the colour\'s pole (f = 1/z, an unbounded region, w₁ = 0 the image of z = ∞): every point within 3 levels once linked', infWait.ok && infLinked.ok && info.infRing.n >= 30 && info.infRing.paper === 0 && info.infRing.wrong === 0, { held: info.infHeld, ring: info.infRing });
// the carried colour from the SphereMeshes under the Cauchy style (colour plane z, T = 0), the chain's links held: its program
// (regionPKZ) waits on the chain, so the frame is the SphereMeshes in the phase of their source points, not an empty pane
// ((z²−1)/(z²+1) with a disc about its poles ±i on z, w₁ at rest, the colour layer alone)
const nsy = 'lsh' + Date.now();
await seed(nsy, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }], dc: 'cauchy', sv: { at: 0, T: 0, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsy}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev("__cmwSelect('s1'), 1");
await ev("__cmwSteps({ T: 0, go: 1, now: true, bare: true }), 1");
const Pc = await K.paneOf(), gridC = K.grid(Pc, 24, 16);
const cyHeldWait = await settled({ only: true, max: 30000, until: `(() => { if (!__cmwSmVerdict('SV').some((v) => v.why === 'linking') || !__cmwCauchyCarry()) return false; const q = ${K.pxIn(gridC)}.px.filter(Boolean).map((p) => p[4]); return q.length > 0 && q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.05 * q.length; })()` });
await settled({ panes: false });
info.cauchyCarryHeld = { wait: cyHeldWait, pending: await ev('GLR.frameStatus().pending'), rest: await ev('__cmwSteps().rest'), hue: await hue() };
ok('the SphereMeshes\' carried colour under the Cauchy style, the links held (T = 0): the pane is in colour, the frame pending', cyHeldWait.ok && info.cauchyCarryHeld.pending === true && info.cauchyCarryHeld.rest.path === 'mesh', info.cauchyCarryHeld);
// the same, as the page draws it (bare off: the grid, the outlines and the plane's notes too): the held frame stands in for
// the chain's programs, so it draws the "Compiling…" note (drawn on this frame: its box's time is the frame's) and the LED says
// it; once the links land the note is not drawn
const nsn = 'lsn' + Date.now();
await seed(nsn, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }], dc: 'cauchy', sv: { at: 0, T: 0, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsn}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev("__cmwSelect('s1'), 1");
await ev("__cmwSteps({ T: 0, go: 1, now: true }), 1");
const NOTE_NOW = "(() => { const s = __cmwPaneStatus('L'), b = __cmwCompileBox(); return !!s && !!b && b.t === s.t; })()";
const noteWait = await settled({ only: true, max: 30000, panes: false, until: `!!__cmwCauchyCarry() && GLR.frameStatus().compiling && ${NOTE_NOW}` });
info.cauchyNoteHeld = { wait: noteWait, frame: await ev('GLR.frameStatus()'), noteNow: await ev(NOTE_NOW), led: await led('leftLed'), rest: await ev('__cmwSteps().rest') };
ok('the Cauchy style\'s carried colour, its chain\'s links held, as the page draws it: the frame is compiling and draws the "Compiling…" note, the LED saying it', noteWait.ok && info.cauchyNoteHeld.frame.compiling === true && info.cauchyNoteHeld.noteNow === true && /\bbusy\b/.test(info.cauchyNoteHeld.led.cls) && info.cauchyNoteHeld.led.tip === 'Compiling…', info.cauchyNoteHeld);
await ev('GLR.holdLinks(false), 1');
const noteLinked = await settled({ only: true, max: 30000, panes: false, until: "!GLR.frameStatus().pending && !GLR.frameStatus().compiling && !!__cmwPaneStatus('L') && !__cmwPaneStatus('L').compiling" });
await settled({ max: 20000 });
info.cauchyNoteLinked = { linked: noteLinked, noteNow: await ev(NOTE_NOW), frame: await ev('GLR.frameStatus()'), led: await led('leftLed') };
ok('the Cauchy style\'s carried colour, once linked: the "Compiling…" note is not drawn', noteLinked.ok && info.cauchyNoteLinked.noteNow === false, info.cauchyNoteLinked);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
