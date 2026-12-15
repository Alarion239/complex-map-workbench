// The steps view's landing on the next plane after a rest: the rest programs of the planes a press can land on (the
// planes either side of the one shown) are made ready while it rests, so the first frame at rest on such a plane links
// none. Two one-step chains with the colour plane first, so that plane w1 at rest is drawn by the carry core: z^2 (the
// carried colour by the inverse pass) and the Douady–Hubbard map (the carried meshes, in layers below full opacity). For
// each, at rest on plane z until the view is ready and its warm jobs are done (__cmwSteps().invWarm), the thread is put on
// plane w1 at once (go 1, now) and its frame drawn:
// - no program is made from the rest to that frame (GLR.landProgs, every name);
// - the longest main-thread task from the move to the frame (a PerformanceObserver's long tasks) is at most LAND_K times
//   the second landing's in the same page, plus LAND_ADD_MS, and at least LAND_FLOOR_MS (the second landing is back on plane z and
//   on w1 again, every program made): on lavapipe at 1200 x 800 without the warm-up the first is 382-431 ms against 55-148 ms;
// - Douady–Hubbard only: the frame settled on plane w₁ after the first landing is the same with and without the warm-
//   up (__cmwSteps({ warmInv: false }) in a page of its own), at most SAME_MAX levels apart in any pixel, as the warm
//   job for a NEWT plane draws the roots pass the landing seeds from; in both pages that frame is the inverse pass's
//   (__cmwSteps().rest) and not one colour, so two blank or stand-in frames do not pass; info has each page's first
//   frame against its settled one. The warm job leaves the roots of its own plane as the seed of its landing: a
//   resting plane with a NEWT pass of its own would seed its next redraw cold, which no chain here has (plane z has
//   none).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { wordsOff, UNHELD, grab, snap, keep, compare, compareKept } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (SAME_MAX: the levels apart in any pixel that the settled frames may be; the measurement is 0, so a non-zero shows in
// info first)
// (LONGTASK_MS: the page's long task observer reports no task shorter than this, so a landing with none reads 0 and the second
// landing's longest task cannot be seen below it. LAND_FLOOR_MS, twice that line, is the least bound the first landing's longest
// task has: with no task reported by the second, LAND_K * 0 + LAND_ADD_MS, 60 ms, lay inside the observer's own bin and a first
// landing with one task just past the line (62 and 64 ms were seen, about one run in five) failed it. A warm first landing's longest
// task was 0 in 19 of 20 quiet runs and 51 ms in one, and 69 to 160 ms in 20 runs with 3 busy processes, where the second's was 61 to
// 119 ms and the bound LAND_K * second + LAND_ADD_MS, 182 ms and more, not the floor; the unwarmed landing is 382-431 ms and a
// landing that makes a program or spins is over the floor. A warm task of 100 ms or more is a finding, not a reason to raise it)
const LONGTASK_MS = 50, LAND_K = 2, LAND_ADD_MS = 60, LAND_FLOOR_MS = 2 * LONGTASK_MS, SAME_MAX = 2;
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
// a page opened in the steps view on the one-step chain step, Everywhere, the colour plane first, its labels off
const open = async (step, tag) => {
  const ns = `${tag}${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [Object.assign({ on: true }, step)] };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const r = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
  if (!r.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(r));
  await wordsOff();
  await ev(`__cmwSet('paths', false), __cmwSet('sheets', false), __cmwSteps({ scope: 'all', surf: 'plane', bare: true, T: 0 }), 1`);
};
const READY = '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0';
const progs = () => ev("GLR.landProgs().map((x) => x.split(' ')[0])");
// (the thread put on plane i at once, its frame drawn and the page quiet; the long tasks from the move to then)
const jump = async (i) => {
  await ev(`(() => { window.__longT = []; window.__longObs = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__longT.push(Math.round(e.duration)); }); window.__longObs.observe({ entryTypes: ['longtask'] }); return 1; })()`);
  await ev(`__cmwSteps({ go: ${i}, now: true }), 1`);
  const s = await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === ${i} && ${UNHELD}` });
  await settled({ max: 30000 });
  const long = await ev('(() => { window.__longObs.disconnect(); return window.__longT; })()');
  return { ok: s.ok, long, max: Math.max(0, ...long) };
};
await view(1200, 800, false, false);
for (const [name, step] of [['z^2', { type: 'pown', params: { n: 2 } }], ['Douady–Hubbard', { type: 'dh', params: { N: 64 } }]]) {
  await open(step, `land${name.length}`);
  await jump(0);
  const r = await settled({ max: 120000, until: READY });
  ok(`${name}: plane z rests with its warm jobs done`, r.ok, r);
  const p0 = await progs();
  const first = await jump(1);
  // (the frame the landing drew, then the one it settles on, for the Douady–Hubbard plane's warm-up check below)
  const DH = name === 'Douady–Hubbard';
  let restW = null;
  if (DH) { await snap('warm0'); await grab('warm'); await keep('warm'); restW = await evJson('JSON.stringify(__cmwSteps().rest)'); }
  const made = (await progs()).filter((x) => !p0.includes(x));
  await jump(0);
  await settled({ max: 120000, until: READY });
  const second = await jump(1);
  const bound = Math.max(LAND_K * second.max + LAND_ADD_MS, LAND_FLOOR_MS);
  // (info: the longest tasks and the bound; floored: the row ran on the floor, the second landing showing no long task)
  const k = info[name] = { first, second, made, warmMs: r.ms, firstMax: first.max, secondMax: second.max, bound, floored: LAND_K * second.max + LAND_ADD_MS < LAND_FLOOR_MS };
  ok(`${name}: the first landing on plane w1 makes no program`, first.ok && made.length === 0, k);
  ok(`${name}: the first landing's longest task is at most ${LAND_K} times the second's plus ${LAND_ADD_MS} ms, and at least ${LAND_FLOOR_MS} ms (twice the long task observer's line) where the second shows none`, first.ok && second.ok && first.max <= bound, k);
  if (DH) {
    const warm0 = await compare('warm0', 'warm');
    await open(step, 'cold');
    await ev('__cmwSteps({ warmInv: false }), 1');
    await jump(0);
    const cold = await jump(1);
    await snap('cold0'); await grab('cold'); await keep('cold');
    const restC = await evJson('JSON.stringify(__cmwSteps().rest)');
    const same = compareKept('warm', 'cold');
    info.settled = { same, warm: warm0, cold: await compare('cold0', 'cold'), coldLong: cold.max, rest: [restW, restC] };
    ok(`${name}: the frame settled on plane w₁ is the inverse pass's and not one colour, with and without the warm-up`, !!restW && !!restC && restW.path === 'inverse' && restC.path === 'inverse' && restW.a === 1 && restC.a === 1 && !!same && same.shown[0] && same.shown[1], info.settled);
    ok(`${name}: the frame settled on plane w₁ is the same with and without the warm-up (at most ${SAME_MAX} levels apart)`, !!same && same.max <= SAME_MAX, info.settled);
  }
}
return { pass: fails.length === 0, fails, info };
