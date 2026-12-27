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
// - the carried colour past a colour plane other than z (carriedW): z² then z + 0.2 conj(z), colour plane w₁, w₂ parked,
//   Everywhere. The pane is coloured from the SphereMeshes' points' colours of w₁, the frame still pending; on release
//   the carried colour takes its place with no frame where it drew nothing, in the stand-in's colours. With the carried
//   colour's own programs alone held at rest (a renderer that links in the background), the stand-in stays until they
//   link, the pane in colour in every frame, and hands over in its colours; so too under the Cauchy style with its
//   variants alone held (z + e^z, a disc, colour plane z, w₁ at rest), and past a cut (√z, then
//   z + 0.2 conj(z)) once the other links land before the carried ones. About a zero and
//   a pole of the colour (w₁ = z − 1, then w₁ + 0.2 conj(w₁); w₁ = 1/(z − 1), then 1/w₁ + 0.2 conj(1/w₁): w₂ = 0),
//   every point of rings held within 16 levels of the carried colour once linked. With the CPU six times slower, the
//   carried job rests until its work fits its budget, then finishes, and the rings are in colour. A carried job that
//   stops short of its points (past CARRIED_MAX on a slow machine) is a timing row alone: the colour rows after it pass
//   without comparing anything (their `short` guards), so a budget stop shows only as that row;
// - a glide frame past the colour plane drawn by the carried meshes (z² then z + 0.2 conj(z), parked at x = 1.5,
//   colour plane z and w₁): the pane is coloured from the linking SphereMeshes, their vertices mapped by the frame's map
//   on the CPU, the frame still pending; on release no frame is pending with nothing drawn, and the held points had the
//   carried colour's colours; the stand-in's positions come from the map on the CPU (cpuAt): a corner where the map
//   throws or gives no value (null) is no value, its triangle left out, not an error mid-frame; and 1/z then z +
//   0.2 conj(z), colour plane w₁, whose mesh holds z = ∞ in its cart 2 triangles;
//   and, under Inside regions (a disc), the same frame at colour planes z and w₁: the stand-in writes the frame's alpha too, as the regions'
//   mask is drawn by programs that link as the colour's do, so the colour is kept where the stand-in's mesh is;
// - the carried colour from the SphereMeshes while their chain's programs link (colour plane z, T = 0): the default
//   example's w₁, the colour layer alone (bare). Held, it is the carried colour itself: against the exact pass's frame
//   once linked, at least 99 % of the points it colours within 3 levels, and every point of rings about the colour's
//   zero (w₁ = 1, z = 0) too; and about its pole: f = 1/z with the upper half-plane (an unbounded region), every point of
//   half-rings about w₁ = 0, the image of z = ∞, within 3 levels once linked. Past a colour plane (T > 0), the same
//   unbounded region (1/z, then z + 0.2 conj(z), colour plane w₁, the half-plane): the carried colour of its z = ∞
//   triangles, about w₂ = 0 the image of z = ∞, within 16 levels of the linked frame, no point left paper.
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
// first 'gpu' one (or REC_MS): fn names the GLR draw the verdicts watch, or a list of them (drawRegion counts only
// its carried colour's calls, st.carry); verdict, a page-side function's source, turns a frame's {calls of those
// draws, drew (those that returned true), pending (GLR.frameStatus()), and with paint, hue (the share of canvasL's
// sampled pixels in a colour, as hue() reads the pane: the picture shown, whatever drew it)} into 'blank', 'gpu' or
// another name; act, the page statement the record starts with (the release, by default); ms, the record's limit.
// -> {list, runs}: the verdicts (null when the record did not end) and their runs, [verdict, count] each
const REC_AFTER = 8, REC_MS = 30000;
const SWAP_MAX_MS = 60000, GRID_MAX_MS = 120000, SWAP_AFTER_FRAMES = 5;   // (the grids dropped from a held glide frame: the idle job builds them again, at most this long; then this many frames more)
const HOLD_MS = 2500;   // (a glide frame held on after a mesh of its stand-in could first be drawn, ms: the finer grid's mesh and points follow the first within 0.6 s on llvmpipe, 34 runs, so the span covers its arrival with room)
const releaseFrames = async (fn, verdict, paint = false, act = 'GLR.holdLinks(false)', ms = REC_MS) => {
  await ev(`(() => { window.__lsFr = null;
    const names = ${JSON.stringify([].concat(fn))}, orig = names.map((n) => GLR[n]), verdict = ${verdict};
    const f = { calls: 0, drew: 0 }, fr = [], t1 = performance.now(), cv = document.getElementById('canvasL');
    const hueOf = () => {
      const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let n = 0, t = 0;
      for (let i = 0; i < d.length; i += 4 * 37) {
        t++;
        if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 40) n++;
      }
      return n / t;
    };
    names.forEach((n, i) => {
      GLR[n] = function (res, st) {
        const r = orig[i].apply(this, arguments);
        if (n !== 'drawRegion' || (st && st.carry)) { f.calls++; if (r) f.drew++; }
        return r;
      };
    });
    let gpu = -1;
    const tick = () => {
      const hue = ${paint} ? hueOf() : null;
      fr.push(verdict({ calls: f.calls, drew: f.drew, pending: GLR.frameStatus().pending, hue }));
      f.calls = f.drew = 0;
      if (gpu < 0 && fr[fr.length - 1] === 'gpu') gpu = fr.length;
      if ((gpu < 0 || fr.length - gpu < ${REC_AFTER}) && performance.now() - t1 < ${ms}) requestAnimationFrame(() => setTimeout(tick, 0));
      else { names.forEach((n, i) => { GLR[n] = orig[i]; }); window.__lsFr = fr; }
    };
    ${act}; requestAnimationFrame(() => setTimeout(tick, 0)); return 1; })()`);
  const done = await settled({ only: true, max: ms + 5000, until: 'Array.isArray(window.__lsFr)' });
  const list = done.ok ? await ev('window.__lsFr') : null, runs = [];
  for (const x of list || []) { if (runs.length && runs[runs.length - 1][0] === x) runs[runs.length - 1][1]++; else runs.push([x, 1]); }
  return { list, runs };
};
await view(1440, 900, false);
const ns = 'lsi' + Date.now();
await load(ns, {});
await ev(`(__cmwExample(${exampleNames().indexOf('The derivative in the chain')}), 1)`);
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
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8')), SK = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_kit.js'), 'utf8'));
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
const standIn = () => ev("typeof __cmwStandIn === 'function' ? __cmwStandIn() : null");
// (the finest level, cell 4: a wait for that level, not for a level, STANDIN_LEVEL)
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
const exWait = await settled({ only: true, max: 30000, until: SK.STANDIN_ENDED() });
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
// (the carried colour's job past T > 0 (__cmwCarried), and a page condition that holds once it stopped short of its points)
const carried = () => ev("typeof __cmwCarried === 'function' ? __cmwCarried() : null");
const carriedShort = "(typeof __cmwCarried === 'function' && !!__cmwCarried() && !!__cmwCarried().end && __cmwCarried().end !== 'done')";
// the carried colour past a colour plane other than z: z² then z + 0.2 conj(z) (no inverse plan), colour plane w₁, the
// plane w₂ parked, Everywhere: while the links are held, the pane is coloured from the SphereMeshes' points' colours
const nsk = 'lsk' + Date.now();
await seed(nsk, { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], sv: { at: 2, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsk}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
const onW2 = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 2 && s.T === 1; })()` });
// (in colour: at least 60 % of a 16 x 10 grid of the pane's points, read in the page. The carried job rests while its
// work does not fit, so the wait also ends on a job that stopped short of its points (past CARRIED_MAX on a slow
// machine): a timing row, and nothing to compare)
const P4 = await K.paneOf(), pts4 = K.grid(P4, 16, 10);
const carriedWait = await settled({ only: true, max: 60000, until: `(() => { if (${carriedShort}) return true; const q = ${K.pxIn(pts4)}.px.filter(Boolean).map((p) => p[4]); return q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.6 * q.length; })()` });
const carriedPx = (await K.lpx(K.grid(P4, 16, 10))).px;
info.carriedT1 = { onW2, wait: carriedWait, job: await carried(), hue: await hue(), pending: await ev('GLR.frameStatus().pending'), sv: await ev('(() => { const s = __cmwSteps(); return { stage: s.stage, T: s.T, core: s.core, rest: s.rest }; })()') };
const short4 = !!info.carriedT1.job && info.carriedT1.job.end === 'budget';
ok('timing: the carried colour past colour plane w₁: its job finished, within CARRIED_MAX', !short4, info.carriedT1.job);
ok('the carried colour past colour plane w₁, its programs held: w₂ is drawn in colour (the frame pending)', short4 || (onW2.ok && carriedWait.ok && info.carriedT1.pending === true), info.carriedT1);
// (after the release, each frame's carried draws: the pre-mapped meshes', and the live carried mesh's, which draws a
// still map without an inverse plan at rest; blank = it drew none of them, or the pane it shows is not in colour (at
// least 60 % of its sampled pixels, as the held stand-in's ~97 %): a draw that ran and laid down nothing)
const carriedDraws = ['drawPreMapped', 'drawRegion'];
// (hue: the least share of the pane in colour a frame may show, a scene's: the held stand-in's ~97 % here)
const carriedVerdictAt = (hue) => `(f) => (f.hue < ${hue} || (f.calls && !f.drew) ? 'blank'`
  + " : !f.calls ? 'none' : f.pending ? 'stand-in' : 'gpu')";
const carriedVerdict = carriedVerdictAt(0.6);
// (a frame judged by the pane alone, for a row whose held programs the warm-up's draw into a frame no pane shows
// (svWarmCarry) waits on too: that draw returns false while the pane is in colour)
const carriedPaneVerdict = (hue) => `(f) => (f.hue < ${hue} ? 'blank' : !f.calls ? 'none' : f.pending ? 'stand-in' : 'gpu')`;
const carriedAfter = await releaseFrames(carriedDraws, carriedVerdict, true);
info.carriedAfter = carriedAfter.list ? carriedAfter.runs : null;
ok('the carried colour past colour plane w₁, after the release: no frame where it drew nothing', short4 || (!!carriedAfter.list && carriedAfter.list.includes('gpu') && !carriedAfter.list.includes('blank')), info.carriedAfter);
const carriedLinked = await settled({ max: 20000 });
// (the points the held stand-in coloured: the 'linking' mesh leaves the pane's far corners bare)
info.carriedMatch = K.tally(carriedPx, (await K.lpx(K.grid(P4, 16, 10))).px, { tol: 24, skip: (k) => !carriedPx[k] || K.bare(carriedPx[k][4]) });
ok('the carried colour past colour plane w₁, once linked: the stand-in had its colours (at least 90 % of the points within 24 levels)', short4 || (carriedLinked.ok && info.carriedMatch.n >= 96 && info.carriedMatch.wrong <= 0.1 * info.carriedMatch.n), info.carriedMatch);
// the same frame at rest with the carried colour's own programs alone held (a renderer that links in the background:
// the area programs, whose wait the SphereMesh stand-in is drawn by, can land before the carried mesh's): the stand-in
// stays until the carried mesh can draw, so no frame shows the pane out of colour, under that hold or after its release
// (each frame judged by the pane alone: carriedPaneVerdict)
const CARRIED_PROGS = ['regionK', 'regionKC', 'regionKCN', 'regionKN', 'regionKS', 'regionKSclip', 'regionKSm', 'regionKSCpt',
  'regionKSCptm', 'regionKSCclippt', 'fillPts'];
const carriedHeld = JSON.stringify(CARRIED_PROGS.flatMap((n) => [n, n + 'P', n + 'Z', n + 'PZ', n.replace(/m$/, 'Pm')]));
const nsh = 'lsh' + Date.now();
await seed(nsh, { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], sv: { at: 2, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsh}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
const onW2h = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 2 && s.T === 1; })()` });
await ev(`(GLR.holdLinks(true, ${carriedHeld}), 1)`);
const Ph = await K.paneOf(), ptsH = K.grid(Ph, 16, 10);
const ownStand = await settled({ only: true, max: 20000, until: `(() => { const q = ${K.pxIn(ptsH)}.px.filter(Boolean).map((p) => p[4]); return q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.6 * q.length; })()` });
const ownPx = (await K.lpx(ptsH)).px;
const ownHeld = await releaseFrames(carriedDraws, carriedPaneVerdict(0.6), true, '0', 2000);
info.carriedOwnHeld = { onW2: onW2h, stand: ownStand, pending: await ev('GLR.frameStatus().pending'), runs: ownHeld.list ? ownHeld.runs : null };
ok('the carried colour at rest, its own programs alone held: the pane is in colour (the stand-in), the frame pending', onW2h.ok && ownStand.ok && info.carriedOwnHeld.pending === true, info.carriedOwnHeld);
ok('the carried colour at rest, its own programs alone held: no frame where the pane is out of colour', !!ownHeld.list && !ownHeld.list.includes('blank'), info.carriedOwnHeld.runs);
const ownAfter = await releaseFrames(carriedDraws, carriedPaneVerdict(0.6), true);
info.carriedOwnAfter = ownAfter.list ? ownAfter.runs : null;
ok('the carried colour at rest, after its own programs\' release: no frame where it drew nothing', !!ownAfter.list && ownAfter.list.includes('gpu') && !ownAfter.list.includes('blank'), info.carriedOwnAfter);
const ownLinked = await settled({ max: 20000 });
info.carriedOwnMatch = K.tally(ownPx, (await K.lpx(ptsH)).px, { tol: 24, skip: (k) => !ownPx[k] || K.bare(ownPx[k][4]) });
ok('the carried colour at rest, once its own programs linked: the stand-in had its colours (at least 90 % of the points within 24 levels)', ownLinked.ok && info.carriedOwnMatch.n >= 96 && info.carriedOwnMatch.wrong <= 0.1 * info.carriedOwnMatch.n, info.carriedOwnMatch);
// the same frame at rest under the Cauchy style (z + e^z, no inverse plan, a disc on z, colour plane z, w₁ at rest
// from the carried meshes), its Cauchy variants alone held (Z: the carried programs as carryPrep names them for
// the style, the plain ones linked): the stand-in stays until the variants the frame draws with can draw, so no frame
// shows the pane out of colour, under that hold or after its release (about a quarter of the pane in colour once
// linked, the held stand-in's alike: half that the least a frame may show). A frame is judged by the pane alone
// (carriedPaneVerdict)
const CAUCHY_HELD = JSON.stringify(CARRIED_PROGS.filter((n) => n !== 'fillPts' && !/m$/.test(n)).flatMap((n) => [n + 'Z', n + 'PZ']));
const nsc2 = 'lsz' + Date.now();
await seed(nsc2, { steps: [{ type: 'custom', params: { expr: 'z+\\exp(z)', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }], dc: 'cauchy', sv: { at: 0, T: 0, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsc2}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev(`(GLR.holdLinks(true, ${CAUCHY_HELD}), __cmwSelect('s1'), __cmwSteps({ T: 0, go: 1, now: true }), 1)`);
const onW2k = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 1 && s.T === 0 && !!__cmwCauchyCarry(); })()` });
const Pk = await K.paneOf(), ptsK = K.grid(Pk, 16, 10);
const czStand = await settled({ only: true, max: 20000, until: `(() => { const q = ${K.pxIn(ptsK)}.px.filter(Boolean).map((p) => p[4]); return q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.12 * q.length; })()` });
const czHeld = await releaseFrames(carriedDraws, carriedPaneVerdict(0.12), true, '0', 2000);
info.carriedCauchyHeld = { onW2: onW2k, stand: czStand, pending: await ev('GLR.frameStatus().pending'), rest: await ev('__cmwSteps().rest'), runs: czHeld.list ? czHeld.runs : null };
ok('the carried colour at rest under the Cauchy style, its Cauchy variants alone held: the pane is in colour (the stand-in), the frame pending', onW2k.ok && czStand.ok && info.carriedCauchyHeld.pending === true, info.carriedCauchyHeld);
ok('the carried colour at rest under the Cauchy style, its Cauchy variants alone held: no frame where the pane is out of colour', !!czHeld.list && !czHeld.list.includes('blank'), info.carriedCauchyHeld.runs);
const czAfter = await releaseFrames(carriedDraws, carriedPaneVerdict(0.12), true);
info.carriedCauchyAfter = czAfter.list ? czAfter.runs : null;
ok('the carried colour at rest under the Cauchy style, after the release: no frame where it drew nothing', !!czAfter.list && czAfter.list.includes('gpu') && !czAfter.list.includes('blank'), info.carriedCauchyAfter);
// the same scene again, its Cauchy variants held and the stand-in up past SM_LINKING_MS, then the plain style, whose
// programs have linked: the frame at rest draws the live carried meshes, and once it has, never the stand-in again nor
// a frame out of colour (a frame at rest that redraws nothing is 'none'; why: the SphereMeshes' reasons, for the record)
const nsc3 = 'lsp' + Date.now();
await seed(nsc3, { steps: [{ type: 'custom', params: { expr: 'z+\\exp(z)', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }], dc: 'cauchy', sv: { at: 0, T: 0, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsc3}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await ev(`(GLR.holdLinks(true, ${CAUCHY_HELD}), __cmwSelect('s1'), __cmwSteps({ T: 0, go: 1, now: true }), 1)`);
const onW2p = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 1 && s.T === 0 && !!__cmwCauchyCarry(); })()` });
const Pp = await K.paneOf(), ptsP = K.grid(Pp, 16, 10);
const pStand = await settled({ only: true, max: 20000, until: `(() => { const q = ${K.pxIn(ptsP)}.px.filter(Boolean).map((p) => p[4]); return q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.12 * q.length; })()` });
const czPlain = await releaseFrames(carriedDraws, carriedPaneVerdict(0.12), true, "__cmwSet('dc', 'enhanced')", 3000);
const czPlainLive = czPlain.list ? czPlain.list.slice(Math.max(0, czPlain.list.indexOf('gpu'))) : [];
info.carriedCauchyToPlain = { onW2: onW2p, stand: pStand, runs: czPlain.list ? czPlain.runs : null, dc: await ev('__cmwState().dc'), rest: await ev('__cmwSteps().rest'), why: await ev('__cmwSphere().entries.map((e) => e.why)') };
ok('the carried colour at rest, its Cauchy variants held, then the plain style: the live carried meshes draw, not the stand-in', onW2p.ok && pStand.ok && !!czPlain.list && czPlain.list.includes('gpu') && !czPlainLive.some((x) => x === 'stand-in' || x === 'blank'), info.carriedCauchyToPlain);
await ev('GLR.holdLinks(false), 1');
// the same with a cut in the chain (the square root, its cut at 180 degrees, then z + 0.2 conj(z): no inverse plan), the
// links held: the frame at rest draws the plain carried programs (no cut kind at rest) and the polar ring, so the
// stand-in (the plain ring's too) stays until those link. The image is a half-plane: about half the pane in colour
// once linked, a quarter the least a frame may show
const nsc = 'lsr' + Date.now();
await seed(nsc, { steps: [{ type: 'root', params: { n: 2, cut: 180, k: 0 } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], sv: { at: 2, T: 1, scope: 'all', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsc}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
const onW2c = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 2 && s.T === 1; })()` });
const Pcut = await K.paneOf(), ptsC = K.grid(Pcut, 16, 10);
const cutStand = await settled({ only: true, max: 20000, until: `(() => { const q = ${K.pxIn(ptsC)}.px.filter(Boolean).map((p) => p[4]); return q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.25 * q.length; })()` });
info.carriedCutHeld = { onW2: onW2c, stand: cutStand, pending: await ev('GLR.frameStatus().pending') };
ok('the carried colour at rest past a cut, its links held: the pane is in colour (the stand-in), the frame pending', onW2c.ok && cutStand.ok && info.carriedCutHeld.pending === true, info.carriedCutHeld);
const cutPx = (await K.lpx(ptsC)).px;
// (first the links but the carried programs' land, as a renderer that links in the background may land them: the area
// and cache programs; the stand-in stays while the carried programs still link)
const cutStaged = await releaseFrames(carriedDraws, carriedPaneVerdict(0.25), true, `GLR.holdLinks(true, ${carriedHeld})`, 2000);
info.carriedCutStaged = { runs: cutStaged.list ? cutStaged.runs : null, pending: await ev('GLR.frameStatus().pending') };
ok('the carried colour at rest past a cut, the other links landed and the carried ones held: no frame where the pane is out of colour, the frame pending', !!cutStaged.list && !cutStaged.list.includes('blank') && info.carriedCutStaged.pending === true, info.carriedCutStaged);
const cutAfter = await releaseFrames(carriedDraws, carriedVerdictAt(0.25), true);
info.carriedCutAfter = cutAfter.list ? cutAfter.runs : null;
ok('the carried colour at rest past a cut, after the release: no frame where it drew nothing', !!cutAfter.list && cutAfter.list.includes('gpu') && !cutAfter.list.includes('blank'), info.carriedCutAfter);
const cutLinked = await settled({ max: 20000 });
info.carriedCutMatch = K.tally(cutPx, (await K.lpx(ptsC)).px, { tol: 24, skip: (k) => !cutPx[k] || K.bare(cutPx[k][4]) });
ok('the carried colour at rest past a cut, once linked: the stand-in had its colours (at least 90 % of the points within 24 levels)', cutLinked.ok && info.carriedCutMatch.n >= 40 && info.carriedCutMatch.wrong <= 0.1 * info.carriedCutMatch.n, info.carriedCutMatch);
// the same stand-in about a zero and a pole of the colour, away from z = 0 and with no inverse plan, the plane real-linear
// in z − 1 there: w₁ = z − 1 then w₂ = w₁ + 0.2 conj(w₁) (the zero at w₂ = 0), and w₁ = 1/(z − 1) then w₂ = 1/w₁ +
// 0.2 conj(1/w₁) (the pole at w₂ = 0). Rings of 12 points about w₂ = 0, 4, 8 and 12 px out, read while the links are
// held and again from the carried colour once they are not, within 16 levels: the stand-in colours a triangle from its
// vertices' points of w₁ and the linked program from each fragment's own, up to 9 levels apart on these rings (at 4, 8
// and 12 px alike); interpolating (ln |w₁|, arg w₁) across the zero or the pole puts them over 100 levels apart. The
// zero's scene again with its points job resting 150 ms after each slice (?glpace), so the finer meshes are published
// while the coarse ones' jobs run. Then the zero's scene with the CPU six times slower from the page's start (CDP's
// throttling), as a driver compiling on every core makes it: while the job's work does not fit its budget, the job
// rests; the row holds that it finishes and that the rings are in colour
const FINE_DEV = 32;   // SM_LINK_FINE_DEV: a linking stand-in's finer mesh's devExpiry
const WAYS = { zero: ['z-1', 'z+0.2\\overline{z}'], pole: ['\\frac{1}{z-1}', '\\frac{1}{z}+\\frac{0.2}{\\overline{z}}'] };
for (const [name, scene, slow, pace] of [['zero', 'zero', 1], ['pole', 'pole', 1], ['zero (its points job paced)', 'zero', 1, 150], ['slow', 'zero', 6]]) {
  const nsw = 'lsw' + name.replace(/\W/g, '') + Date.now(), [e1, e2] = WAYS[scene];
  await seed(nsw, { steps: [{ type: 'custom', params: { expr: e1, cut: 180 } }, { type: 'custom', params: { expr: e2, cut: 180 } }], sv: { at: 2, T: 1, scope: 'all', surf: 'plane' } });
  if (slow > 1) await send('Emulation.setCPUThrottlingRate', { rate: slow });
  await go(`${base}/test.html?ns=${nsw}&glhold${pace ? '&glpace=' + pace : ''}`);
  await settled({ max: 20000 * slow, panes: false, until: loaded });
  // (the finer stand-in meshes' SphereMesh.create calls, counted from here: their cfg's devExpiry, SM_LINK_FINE_DEV; the
  // finer meshes are asked for once a coarse one is drawn)
  await ev(`(() => { const make = SphereMesh.create; window.__fineMade = 0; SphereMesh.create = (cfg) => { if (cfg.devExpiry === ${FINE_DEV}) window.__fineMade++; return make(cfg); }; return 1; })()`);
  const Pw = await K.paneOf(), ring = [];
  for (const px of [4, 8, 12]) for (let i = 0; i < 12; i++) ring.push([px / Pw.v.s * Math.cos((i + 0.5) * Math.PI / 6), px / Pw.v.s * Math.sin((i + 0.5) * Math.PI / 6)]);
  const hw = await settled({ only: true, max: slow > 1 ? 90000 : 60000, until: `(() => { if (${carriedShort}) return true; const s = __cmwSteps(); if (s.stage !== 2 || s.T !== 1) return false; const q = ${K.pxIn(ring)}.px.filter(Boolean).map((p) => p[4]); return q.length > 0 && q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length > 0.5 * q.length; })()` });
  // (from the first frame the ring is in colour until the SphereMeshes' jobs are done and REC_AFTER frames more, at most
  // REC_MS: the frames whose ring is bare paper, every point of it; the coarse stand-in hands over to the finer one with
  // none)
  const gap = slow > 1 ? null : await ev(`new Promise((done) => { const t1 = performance.now(), fr = []; let after = 0;
    const tick = () => { const q = ${K.pxIn(ring)}.px.filter(Boolean).map((p) => p[4]), lit = q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length;
      fr.push(lit); const s = __cmwSphere(); if (!s.jobs.length && !s.want.length) after++;
      if (after < ${REC_AFTER} && performance.now() - t1 < ${REC_MS}) requestAnimationFrame(tick); else done({ frames: fr.length, bare: fr.filter((x) => x === 0).length }); };
    requestAnimationFrame(tick); })`, REC_MS + 10000);
  const job = await carried();
  if (gap) { info['carried' + name + 'Gap'] = gap; ok(`the carried colour past colour plane w₁ about its ${name}, the links held: once the ring is in colour, no frame shows it bare while the stand-in meshes are made finer`, gap.bare === 0, gap); }
  // (and no job of the meshes' points stopped unfinished because its mesh went: a finer mesh takes over from a coarse one
  // once its own points are done, never while the coarse one's job runs; the scene keeps its map and plane, and the
  // meshes fit the memory budget, so no other way loses one)
  if (gap) ok(`the carried colour past colour plane w₁ about its ${name}, the links held: no job of the stand-in meshes' points stopped unfinished`, !!job && job.lost === 0, job);
  // (the stand-in's finer meshes (their content key's '+', after the linking stand-in's '|link') published, each made
  // once: a finer mesh's job, which its slot wants while it is made though a coarser mesh is drawn, is kept until it is
  // done, not dropped and asked for again by the next frame, smFor)
  if (gap) {
    const finer = await ev("({ finer: __cmwSphere().entries.map((e) => e.key).filter((k) => k.includes('|link+|')).length, made: window.__fineMade })");
    info['finer' + name] = finer;
    ok(`the carried colour past colour plane w₁ about its ${name}, the links held: the stand-in's finer meshes are published, each made once`, finer.finer > 0 && finer.made === finer.finer, finer);
  }
  if (slow > 1) {
    // (the last of the meshes' points jobs, the finer mesh's after the coarse one's, once ended, still slowed)
    const ended = await settled({ only: true, max: 90000, until: "(() => { const c = __cmwCarried(); return !!c && !!c.end && !__cmwSphere().jobs.length; })()" });
    const last = await carried();
    await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    info.carriedSlow = { held: hw, first: job, ended, job: last, hue: (await K.lpx(ring)).px.filter((q) => q && Math.max(q[4][0], q[4][1], q[4][2]) - Math.min(q[4][0], q[4][1], q[4][2]) > 40).length };
    ok(`the carried colour on a CPU ${slow} times slower: its job finishes (resting while its work does not fit) and the rings are in colour`, hw.ok && !!last && last.end === 'done' && info.carriedSlow.hue > 18, info.carriedSlow);
    break;
  }
  const short = !!job && job.end === 'budget';
  ok(`timing: the carried colour about its ${name}: its job finished, within CARRIED_MAX`, !short, job);
  await settled({ panes: false });
  const heldPx = (await K.lpx(ring)).px, pending = await ev('GLR.frameStatus().pending');
  await ev('GLR.holdLinks(false), 1');
  const linkedW = await settled({ max: 20000 });
  const rw = info['carried' + name] = Object.assign(K.tally(heldPx, (await K.lpx(ring)).px, { tol: 16, note: (k) => ({ px: [4, 8, 12][Math.floor(k / 12)], i: k % 12 }) }), { held: hw, job, pending, linked: linkedW, after: await ev('GLR.frameStatus().pending') });
  ok(`the carried colour past colour plane w₁ about its ${name} (w₂ = 0), the links held: every point within 16 levels of the linked frame`, short || (hw.ok && pending === true && linkedW.ok && rw.after === false && rw.n >= 30 && rw.wrong === 0), rw);
}
// a glide frame past the colour plane, drawn by the carried meshes (no inverse plan): z² then z + 0.2 conj(z), parked at
// x = 1.5 (between w₁ and w₂), Everywhere, cold with every link held, colour plane z (T = 0) and w₁ (T = 1): while the
// links are held the pane is coloured from the linking SphereMeshes, their vertices mapped by the frame's map on the
// CPU, the frame pending; on release no frame draws nothing; once linked, the held points had the carried colour's
// colours (at least 90 % of them within 24 levels). (The camera off z = 0: z² takes z and -z to one point, and about the
// window's centre their sheet keys tie, which the linked meshes' key, unstepped, breaks by the mesh's placement; off it
// the key tells them apart and both draws show the same sheet)
// (the last two scenes: Inside regions, a disc, colour planes z and w₁. The third: 1/z, whose SphereMesh holds z = ∞ in cart 2 triangles, P = 1/z. The fourth: z² at T = 0 with the camera at
// z = 0, where z and -z reach one point and their sheet keys tie: the stand-in draws through the resolve of ties, as the linked
// frame does, and through the layers at the default opacity, below 1, as it does: a dense grid of the whole pane is the
// linked frame's colours (within 12 levels), not the other sheet's or the front sheet's alone)
for (const [T, inf, tie, inside] of [[0, false, false], [1, false, false], [1, true, false], [0, false, 1], [0, false, 2], [0, false, false, true], [1, false, false, true]]) {
  const tag = `glideT${T}${inf ? 'inf' : ''}${tie ? 'tie' + tie : ''}${inside ? 'in' : ''}`, nsg = 'lsg' + T + (inf ? 'i' : '') + (tie ? 't' + tie : '') + (inside ? 'n' : '') + Date.now(), what = `${T ? 'w₁' : 'z'}${inf ? ' (1/z: the mesh holds z = ∞)' : ''}${tie ? ` (the camera at z = 0: the sheet keys tie, opacity ${tie === 2 ? '1' : 'below 1'})` : ''}${inside ? ' (Inside regions: a disc)' : ''}`, view = tie ? {} : { srcView: { cx: 0.5, cy: 0.25, s: 90 } }, nG = tie || inside ? [48, 30] : [16, 10], share = inside ? 0.1 : 0.6;
  await seed(nsg, inf ? { steps: [{ type: 'custom', params: { expr: '\\frac{1}{z}' } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], ...view, sv: { at: 1, T, scope: 'all', surf: 'plane' } }
    : { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], ...view, ...(inside ? { shapes: [{ kind: 'disc', c: [0, 0], r: 1.5, id: 's1' }] } : {}), sv: { at: 1, T, scope: inside ? 'in' : 'all', surf: 'plane' } });
  await go(`${base}/test.html?ns=${nsg}&glhold`);
  await settled({ max: 20000, panes: false, until: loaded });
  // (the layers' gates, for the first tie scene's info: the idle job's GLR.carryLayersReserve calls (time, opacity) and each
  // GLR.carryLayers call (opacity, noCompile) with whether it drew (null: the layers could not be drawn: the program not
  // linked, one layer, or no peel target))
  if (tie === 1) await ev(`(() => { const R = GLR.carryLayersReserve, L = GLR.carryLayers, g = window.__layerGates = { reserve: [], layers: { n: 0, nul: 0, last: null } };
    GLR.carryLayersReserve = function (a) { if (g.reserve.length < 5) g.reserve.push({ at: Math.round(performance.now()), alpha: a }); return R.apply(this, arguments); };
    GLR.carryLayers = function (a, draw, band, ord, noCompile) { const r = L.apply(this, arguments); g.layers.n++; if (r === null) g.layers.nul++; g.layers.last = { alpha: a, noCompile: !!noCompile, drew: r }; return r; };
    return 1; })()`);
  // (the first tie scene keeps the default opacity, below 1, where the linked frame composites every covering sheet: the two of z²;
  // the second is at opacity 1, where the stand-in resolves the tie alone)
  // (the layers' program is made ahead by the page's idle job, as the stand-in starts no compile of its own: the wait ends on a
  // frame drawn through the layers)
  // (the pane's frames from the park on, while the links are held: the share of the pane in a colour at each frame, as hueOf reads it.
  // Past the colour plane z (T > 0) a carried job colours each of the stand-in's meshes: once one has finished (__cmwCarried().ready, the
  // meshes whose points are done) that mesh can be drawn, and from the third frame after that a frame below `share` is blank. At T = 0 there is no job: the first frame in
  // colour that the stand-in drew (GLR.drawPreMapped) starts the watch, as the plane drawn before the park is in colour too)
  await ev(`(() => { const cv = document.getElementById('canvasL'), h = window.__lsHold = { first: 0, f0: 0, blank: 0, frames: 0, blankAt: [], stop: false }, t0 = performance.now(), min = ${share}, orig = GLR.drawPreMapped;
    let calls = 0;
    GLR.drawPreMapped = function () { calls++; return orig.apply(this, arguments); };
    const hueOf = () => { const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let n = 0, t = 0; for (let i = 0; i < d.length; i += 4 * 37) { t++; if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 40) n++; } return n / t; };
    const tick = () => { if (h.stop) { GLR.drawPreMapped = orig; return; } const v = hueOf(), t = performance.now() - t0, c = calls, job = typeof __cmwCarried === 'function' ? __cmwCarried() : null; calls = 0; h.frames++;
      if (!h.first) { if (${T} === 0 ? c > 0 && v >= min : !!job && job.ready > 0) { h.first = performance.now(); h.f0 = h.frames; h.at = Math.round(t); } }
      else if (h.frames >= h.f0 + 3 && v < min) { h.blank++; if (h.blankAt.length < 40) h.blankAt.push([Math.round(t), +v.toFixed(3)]); }
      requestAnimationFrame(() => setTimeout(tick, 0)); };
    requestAnimationFrame(() => setTimeout(tick, 0)); return 1; })()`);
  await ev(`${tie === 1 ? '' : "__cmwSet('alpha', 1), "}__cmwSteps({ park: 1.5 }), 1`);
  const parked = await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return Math.abs(s.x - 1.5) < 1e-9 && s.T === ${T} && s.moving; })()` });
  const Pg = await K.paneOf(), ptsG = K.grid(Pg, 16, 10);
  // (in colour: at least 60 % of a 16 x 10 grid of the pane's points, once at least 100 of them are read, in a frame of
  // the parked place: the stand-in's positions mapped by its map (__cmwCarried().pos), not the plane drawn before the park)
  const gWait = await settled({ only: true, max: 60000, until: `(() => { if (${carriedShort}) return true; if (!(__cmwCarried() && __cmwCarried().pos)) return false; if (${tie === 1} && !GLR.carryLayerFrames()) return false; const q = ${K.pxIn(ptsG)}.px.filter(Boolean).map((p) => p[4]); return q.length >= 100 && q.filter((p) => Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 40).length >= ${share} * q.length; })()` });
  const gPx = (await K.lpx(K.grid(Pg, nG[0], nG[1]))).px;
  // (1/z: the image of z = ∞ is w₁ = 0, which the frame's map keeps at 0, so rings of 12 points about the plane's origin, 4, 8 and
  // 12 px out, are the cart 2 triangles' points, and are held against the linked frame too)
  const ringG = inf ? [4, 8, 12].flatMap((r) => Array.from({ length: 12 }, (_, i) => [r / Pg.v.s * Math.cos(2 * Math.PI * (i + 0.5) / 12), r / Pg.v.s * Math.sin(2 * Math.PI * (i + 0.5) / 12)])) : null;
  const ringHeldG = ringG && (await K.lpx(ringG)).px;
  const gi = info[tag] = { parked, wait: gWait, job: await carried(), hue: await hue(), pending: await ev('GLR.frameStatus().pending'), sv: await ev('(() => { const s = __cmwSteps(), g = s.glide; return { x: s.x, T: s.T, core: s.core, glide: g && { b: g.b, u: g.u, path: g.path, reason: g.reason } }; })()') };
  // (the first tie scene: which of the layers' gates held, read once the wait has ended: the calls above, the carryLayers
  // program's state (GLR.landProgs: absent when no reserve or layered frame asked for it), the opacity and the layered frames)
  if (tie === 1) gi.gates = await ev("Object.assign({}, window.__layerGates, { prog: GLR.landProgs().filter((x) => /^carryLayers\\|/.test(x)), alpha: __cmwKeys().alpha, frames: GLR.carryLayerFrames(), now: Math.round(performance.now()) })");
  const shortG = !!gi.job && gi.job.end === 'budget';
  ok(`timing: the glide frame past colour plane ${what}: its carried job finished, within CARRIED_MAX`, !shortG, gi.job);
  if (T === 0 && !inf) {
    const at = { none: await ev("__cmwCpuAt('null')"), thrown: await ev("__cmwCpuAt('throw')"), id: await ev("__cmwCpuAt('id')") };
    info.cpuAt = at;
    ok('the stand-in\'s CPU map (cpuAt): no value where the map gives none or throws, its value otherwise', at.none.nan && at.thrown.nan && at.id.re === 0.5 && at.id.im === 0.25, at);
  }
  ok(`the glide frame at x = 1.5, colour plane ${what}, its programs held: the pane is in colour (the frame pending)`, shortG || (parked.ok && gWait.ok && gi.hue > share && gi.pending === true), gi);
  // (the frame held on: once a mesh of the stand-in can be drawn (its job done; at T = 0 the first coloured draw), no frame before the
  // release is blank. The idle job builds the preimage grids meanwhile (svPreAhead), each a mesh of its own that the stand-in needs a
  // SphereMesh and a carried job for. Then every built grid is dropped from GPU memory with its SphereMesh, as the bound on the grids
  // does (__cmwSteps({ preDrop })): the idle job builds them again, and the frame stays in colour from the whole plane's mesh while
  // each comes back)
  const holdW = await settled({ only: true, max: 20000, until: `(() => { const h = window.__lsHold; return !!h && h.first > 0 && performance.now() - h.first >= ${HOLD_MS}; })()` });
  const held = await ev('(() => { const h = window.__lsHold; return { blank: h.blank, frames: h.frames, blankAt: h.blankAt, first: h.first > 0 }; })()');
  info[tag + 'Held'] = held;
  ok(`the glide frame at x = 1.5, colour plane ${what}, its programs held: no frame is blank once its stand-in can be drawn (${HOLD_MS / 1000} s on)`, shortG || (holdW.ok && held.first && held.blank === 0), held);
  // (1/z: the idle job builds the preimage grids as it gets time, each with a SphereMesh of its own made after
  // the grid: a drop read between the two, or before the first grid, has nothing to take both of, which a loaded
  // machine meets. A grid's SphereMesh is a linking stand-in: its coarse mesh is kept beside its finer one until the
  // finer one's carried job is done and a frame draws it (smFor), so a slot holds two entries for a while, a count
  // the frame does not come back to once its meshes are made again. The wait is for the first grid and the meshes
  // settled, by state: one entry a slot, each with its carried job done (GLR's own idle slices come as the machine
  // gives them). What the frame has is read and dropped in one evaluation that finds them so, else the wait goes on)
  const STEADY = '(() => { const c = __cmwCarried(), e = __cmwSphere().entries; return __cmwSteps().pre.res > 0 && e.length >= 2 && new Set(e.map((x) => x.slot)).size === e.length && !!c && c.ready === e.length; })()';
  // (what the frame has, to be back: the built grids (pre.res), the SphereMesh entries and those whose points are done;
  // then every built grid dropped, with what is left; guard: not unless the meshes are settled, null then)
  const haveDrop = (guard) => `(() => { if (${guard} && !${STEADY}) return null; const c = __cmwCarried(), have = { res: __cmwSteps().pre.res, entries: __cmwSphere().entries.length, ready: c ? c.ready : 0 };
    const h = window.__lsHold; h.f0 = h.frames; h.blank = 0; h.blankAt = []; __cmwSteps({ preDrop: true }); return { have, dropped: { res: __cmwSteps().pre.res, entries: __cmwSphere().entries.length } }; })()`;
  const gridsT0 = Date.now();
  let grids = { ok: true }, swap = null;
  while (!swap) {
    if (inf) grids = await settled({ only: true, max: Math.max(0, GRID_MAX_MS - (Date.now() - gridsT0)), until: STEADY });
    if (!grids.ok) break;
    swap = await ev(haveDrop(inf));
  }
  // (the meshes never settled: what the frame has is dropped all the same, and the row below judges it)
  if (!swap) swap = await ev(haveDrop(false));
  ok(`the glide frame at x = 1.5, colour plane ${what}, its programs held: a preimage grid and its SphereMesh are built to be dropped, the meshes settled`, shortG || grids.ok, grids);
  const { have, dropped } = swap;
  const back = have.res > 0 ? await settled({ only: true, max: SWAP_MAX_MS, until: `(() => { const c = __cmwCarried(); return __cmwSteps().pre.res >= ${have.res} && __cmwSphere().entries.length >= ${have.entries} && !!c && c.ready >= ${have.ready}; })()` }) : { ok: true };
  const f1 = await ev('window.__lsHold.frames');
  await settled({ only: true, max: 10000, until: `window.__lsHold.frames >= ${f1 + SWAP_AFTER_FRAMES}` });
  const swapped = Object.assign(await ev('(() => { const h = window.__lsHold; h.stop = true; return { blank: h.blank, frames: h.frames - h.f0, blankAt: h.blankAt }; })()'), { have, dropped, back });
  info[tag + 'Swapped'] = swapped;
  // (a scene with no preimage grid has none to drop: the row holds; where there are, the drop took them and their meshes, and they came back)
  ok(`the glide frame at x = 1.5, colour plane ${what}, its programs held: no frame is blank while the preimage grids are dropped and made again`, shortG || (holdW.ok && held.first && swapped.blank === 0 && (have.res === 0 || (dropped.res < have.res && dropped.entries < have.entries && back.ok))), swapped);
  const gAfter = await releaseFrames('drawPreMapped', "(f) => (f.pending && !f.drew ? 'blank' : f.pending ? 'stand-in' : 'gpu')");
  info[tag + 'After'] = gAfter.list ? gAfter.runs : null;
  ok(`the glide frame, colour plane ${what}, after the release: no frame pending with nothing drawn`, shortG || (!!gAfter.list && !gAfter.list.includes('blank')), info[tag + 'After']);
  const gLinked = await settled({ max: 20000 });
  info[tag + 'Match'] = K.tally(gPx, (await K.lpx(K.grid(Pg, nG[0], nG[1]))).px, { tol: tie ? 12 : 24, skip: (k) => !gPx[k] || K.bare(gPx[k][4]) });
  ok(`the glide frame, colour plane ${what}, once linked: the stand-in had its colours (at least ${tie ? '98 % of the points within 12' : '90 % within 24'} levels)`, shortG || (gLinked.ok && info[tag + 'Match'].n >= 96 && info[tag + 'Match'].wrong <= (tie ? 0.02 : 0.1) * info[tag + 'Match'].n), info[tag + 'Match']);
  if (inf) {
    info[tag + 'Ring'] = K.tally(ringHeldG, (await K.lpx(ringG)).px, { tol: 24, note: (k) => ({ k }) });
    ok('the glide frame, colour plane w₁ (1/z: the mesh holds z = ∞), once linked: every point of rings about the image of z = ∞ within 24 levels', shortG || (gLinked.ok && info[tag + 'Ring'].n >= 30 && info[tag + 'Ring'].paper === 0 && info[tag + 'Ring'].wrong === 0), info[tag + 'Ring']);
  }
}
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
// the carried colour past a colour plane about z = ∞ (SphereMesh's cart 2: the triangles carry u = 1/z): 1/z then z + 0.2
// conj(z) (no inverse plan), the upper half-plane (an unbounded region), colour plane w₁, w₂ parked, Inside regions.
// w₂ = 0 is the image of z = ∞: half-rings of 12 points about it, 4, 8 and 12 px out, on the side the region's image
// covers (Im w₂ < 0), away from its boundary (angles 0.2 to 0.8 pi below the axis, where the coarse held mesh ends), read held and
// again once linked, within 16 levels
const nsm = 'lsm' + Date.now();
await seed(nsm, { steps: [{ type: 'custom', params: { expr: '\\frac{1}{z}' } }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 } }], shapes: [{ id: 'h1', kind: 'halfplane', a: [0, 0], b: [1, 0], ci: 0, visible: true }], sv: { at: 2, T: 1, scope: 'in', surf: 'plane' } });
await go(`${base}/test.html?ns=${nsm}&glhold`);
await settled({ max: 20000, panes: false, until: loaded });
await settled({ only: true, max: 30000, until: `(() => { const s = __cmwSteps(); return s.stage === 2 && s.T === 1; })()` });
const P7 = await K.paneOf(), ring7 = [];
for (const px of [4, 8, 12]) for (let i = 0; i < 12; i++) { const a = -Math.PI * (0.2 + 0.6 * (i + 0.5) / 12); ring7.push([px / P7.v.s * Math.cos(a), px / P7.v.s * Math.sin(a)]); }
const infCWait = await settled({ only: true, max: 60000, until: `(() => { if (${carriedShort}) return true; const q = ${K.pxIn(ring7)}.px.filter(Boolean).map((p) => p[4]); return q.length > 0 && q.filter((p) => !(Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) < 6)).length > 0.5 * q.length; })()` });
await settled({ panes: false });
const heldInfC = (await K.lpx(ring7)).px;
info.infCHeld = { wait: infCWait, job: await carried(), pending: await ev('GLR.frameStatus().pending'), rest: await ev('__cmwSteps().rest') };
await ev('GLR.holdLinks(false), 1');
const infCLinked = await settled({ only: true, max: 60000, until: '!GLR.pendingLinks && !GLR.frameStatus().pending' });
await settled({ panes: false });
info.infCRing = K.tally(heldInfC, (await K.lpx(ring7)).px, { tol: 16, note: (k) => ({ k }) });
const shortC = !!info.infCHeld.job && info.infCHeld.job.end === 'budget';
ok('the carried colour past colour plane w₁ about z = ∞ (an unbounded region, w₂ = 0 the image of z = ∞), the links held: every point within 16 levels of the linked frame', shortC || (infCWait.ok && infCLinked.ok && info.infCRing.n >= 30 && info.infCRing.paper === 0 && info.infCRing.wrong === 0), { held: info.infCHeld, ring: info.infCRing });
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
