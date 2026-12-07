// The fix-ups of a glide's twentieths for its frames in motion (#3099): Γ alone, coloured from w1 (T 1), Everywhere, the
// Plane, srcView centred on -0.5, s 90, 1440 x 900. The idle job makes them after the grids (svPreNext, svFixQNext); a frame
// in motion draws the nearest twentieth's, none waits for one.
// - ready: the page's readiness (__cmwSteps().ready, what the Play gate waits for) does not wait for them. Once ready is true,
//   and while the twentieths are made, ready is never false again, and the twentieths are not all made yet when it first is
//   (the idle job's work counted by svReady held it false while they were made: the ζ page ready at 4.5 s read ready at 38 s);
// - no pop at a twentieth's change: a frame held at u 0.002 either side of the middle of two twentieths (0.325, 0.625,
//   0.775) and one either side of a twentieth's own place (0.35, 0.65, 0.8) are compared (pixels more than APART levels
//   apart); the pixels that differ across the pair with the fix-ups and not without them (fix false) are the pair's extra, and
//   the extra across a change is at most 1.25 times the extra at the twentieth's own place plus SLACK (the glide's own
//   change over 0.004 and the cut's pieces are in both);
// - controls: the twentieths are all made (21), a frame as in motion has the one it asked for.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { grab, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const APART = 40, STILL_MS = 2000, EPS = 0.002, SLACK = 300, KEYS = 21;
const PAIRS = [[0.325, 0.35], [0.625, 0.65], [0.775, 0.8]];
await view(1440, 900, false, false);
const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
  srcView: { cx: -0.5, cy: 0, s: 90 }, steps: [{ type: 'gamma', params: {}, on: true }] };
const ns = `gfixq${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await wordsOff();
need(await ev(`(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`), 'the steps view');
// ready first, polled while the twentieths are made: the samples with ready false after the first true, and the twentieths made when it first was
const probe = () => ev('(() => ({ ready: !!(__cmwSteps().ready && __cmwSteps().ready.ready), keys: __cmwSvFixQ().keys }))()');
let first = null, falseAfter = 0, seen = 0;
for (let i = 0; i < 600 && seen < 60; i++) {
  const p = await probe();
  if (p.ready && first === null) { first = p; await sleep(1500); continue; }
  if (first !== null) { seen++; if (!p.ready) falseAfter++; }
  if (p.keys >= KEYS && first !== null) break;
  await sleep(250);
}
info.ready = { first, falseAfter, seen };
ok('ready: true before the twentieths are all made', first !== null && first.keys < KEYS, first);
ok('ready: never false again while they are made', falseAfter === 0 && seen > 0, { falseAfter, seen });
const made = await settled({ max: 300000, until: `__cmwSvFixQ().keys >= ${KEYS}` });
ok('control: the twentieths are all made', made.ok, made);
const JOBS = "(() => { const p = __cmwSteps().ready.parts; return ['poles', 'ring', 'meshes'].every((k) => !p[k] || p[k].done === p[k].total) && __cmwSvFixed(); })()";
const still = async (tag) => {
  for (let i = 0; i < 20; i++) {
    await settled({ max: 120000, until: JOBS });
    await settled({ max: 30000 });
    if (!(await grab(tag))) return false;
    await ev(`new Promise((r) => setTimeout(() => r(1), ${STILL_MS}))`);
    await settled({ max: 120000, until: JOBS });
    await settled({ max: 30000 });
    if (!(await grab(tag + '#'))) return false;
    if (await ev(`(() => { const a = window.__heldPx[${JSON.stringify(tag)}], b = window.__heldPx[${JSON.stringify(tag + '#')}]; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; })()`)) return true;
  }
  return false;
};
const hold = async (u, fix) => {
  need(await ev(`(__cmwSteps({ x: ${u}, fix: ${JSON.stringify(fix)} }), 1)`), 'the hold');
  await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === 1 && Math.abs(g.u - ${u}) < 1e-9; })()` });
};
// (the pixels more than APART apart between a and b that are not between c and d)
const extra = (a, b, c, d) => ev(`(() => { const g = (t) => window.__heldPx[t], A = g(${JSON.stringify(a)}), B = g(${JSON.stringify(b)}), C = g(${JSON.stringify(c)}), D = g(${JSON.stringify(d)}); let n = 0;
  const m = (X, Y, i) => Math.max(Math.abs(X[i] - Y[i]), Math.abs(X[i + 1] - Y[i + 1]), Math.abs(X[i + 2] - Y[i + 2]));
  for (let i = 0; i < A.length; i += 4) if (m(A, B, i) > ${APART} && m(C, D, i) <= ${APART}) n++; return n; })()`, 60000);
for (const pair of PAIRS) {
  const got = {};
  for (const u of pair) {
    for (const [side, du] of [['lo', -EPS], ['hi', EPS]]) {
      const x = +(u + du).toFixed(4);
      await hold(x, 'motion'); const a = await still(`on ${u}${side}`), asked = await ev('__cmwSvFixQ().held');
      await hold(x, false); const b = await still(`off ${u}${side}`);
      ok(`u ${x}: control: the frames read still and the frame in motion has the fix-up it asked for`, a && b && asked === true, { a, b, asked });
    }
    got[u] = await extra(`on ${u}lo`, `on ${u}hi`, `off ${u}lo`, `off ${u}hi`);
  }
  const [change, own] = pair;
  info[`${change} / ${own}`] = { change: got[change], own: got[own] };
  ok(`u ${change}: the extra across a twentieth's change, ${got[change]} pixels, is at most 1.25 times that at u ${own}, ${got[own]}, plus ${SLACK}`, got[change] <= 1.25 * got[own] + SLACK, got);
}
return { pass: fails.length === 0, fails, info };
