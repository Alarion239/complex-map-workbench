// A formula region hidden, shown or edited at rest leaves Play's gauge counting no program that no job links (#3947).
// Every inverse program's id names the formula bundle (GLR.packShapes' formsKey), which svInvKey does not; the steps
// view's watch at rest (svFormsWatch, from svCheck) reads the formula shapes shown, each with its plane and expression,
// and on a change asks for the jobs again once GLR.FORM_SWITCH_MS has passed, so the bundle has switched by then.
// FORM0 (a formula region and a disc on plane 0, the cube root then sin), Inside regions and Everywhere, at rest on
// plane 0 after ready; in turn the formula region hidden (its eye button), shown again, its expression edited in its
// field (EDITS input events EDIT_GAP_MS apart), a second formula region added (the formula field's Add) and that one
// removed (the Inspector's Delete). BOUND (FORM0 with the formula bound to the number a), the same scopes: a's slider
// dragged (DRAG_STEPS moves DRAG_DT ms apart, a burst of edits). After each input:
// - the warm-up's queue is made again (svInvGen, __cmwSteps().invGens.gen) within REQUEUE_MS, and once: one more than
//   before, still after the HOLD_MS below; for the drag, not before the drag ends;
// - ready then reads true again within READY_MS, and never reads false in the HOLD_MS after (0 transitions);
// - Inside regions: the mask id the warm-up's mask job asked for last (__cmwMaskAsked) is the one the gauge counts
//   (GLR.invIdOf of SV_INV_MASK's state), after every input; after the edit and the drag it names another bundle than
//   before them.
// STAGEDF (a formula region on plane 2 and a disc on plane 0, Everywhere): at rest after ready, and again after a Play
// to the last plane and back on plane 0 once ready and the arrival's own prestart has run, the queue is not made
// again in HOLD_MS, and the watch sees no change in either (__cmwSteps().formsAsked does not move). These rows rest
// on the scene's construction: under Everywhere, from ready on, every pack of STAGEDF is a frame's, rest and glide
// frames alike packing the later planes' shapes, so all hold the same formula bundle. Before ready the warm-up's mask
// job for Inside regions packs plane 0's shapes alone (bundle 0:0) until #3985 gives every pack one bundle key; the
// rows start after ready, past that job's last pack. They show that a watch of the formula shapes does not ask at
// rest, and a watch keyed on the packed bundle passes them too. The scene whose packs flip, STAGEDF under Inside
// regions (the mask job packs plane 0's shapes alone), never reads ready today (#3978); the rows there, with that
// pack-keyed watch red, are #3978's to add.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { BASE } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, HOLD_MS = 6000, EDITS = 3, EDIT_GAP_MS = 100;
const DRAG_STEPS = 30, DRAG_DT = 30, PLAY_MS = 120000;
// (the queue made again: GLR.FORM_SWITCH_MS, 320 ms, then the prestart's idle wait)
const REQUEUE_MS = 5000;
const CHAIN = [{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }, { type: 'sin', params: {}, on: true }];
const FORM0 = Object.assign({}, BASE, {
  shapes: [
    { id: 'f0', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
  ],
  steps: CHAIN, srcView: { cx: 0, cy: 0, s: 240 },
});
const BOUND = Object.assign({}, FORM0, {
  shapes: [
    { id: 'f0', kind: 'formula', expr: '|z-0.5| < 0.4', bind: { expr: '|z-0.5| < a' }, ci: 0 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
  ],
  params: [{ name: 'a', value: 0.4, min: 0.2, max: 0.6, step: 0.01 }],
});
const STAGEDF = Object.assign({}, FORM0, {
  shapes: [
    { id: 'f2', kind: 'formula', expr: '|z-0.5| < 0.4', ci: 0, stage: 2 },
    { id: 'd0', kind: 'disc', c: [-0.5, 0.3], r: 0.3, ci: 1 },
  ],
});
await view(VIEW_W, VIEW_H, false);
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok';
const rested = '__cmwSteps().ready.ready && __cmwSteps().invWarm';
const gen = () => ev('__cmwSteps().invGens.gen');
// (the changes svFormsWatch has seen, each of which asks for the jobs again)
const asked = () => ev('__cmwSteps().formsAsked');
const mask = () => ev(`({ asked: __cmwMaskAsked().slice(-1)[0] || null, counted: GLR.invIdOf(__cmwMaskState()) })`);
// (in the page, every animation frame for HOLD_MS: the transitions of whole ready from true to false)
const HOLD = `(() => {
  const q = window.__fwq = { t0: performance.now(), drops: 0, was: true, done: false };
  const t = () => {
    const r = __cmwSteps().ready.ready;
    if (q.was && !r) q.drops++;
    q.was = r;
    if (performance.now() - q.t0 < ${HOLD_MS}) requestAnimationFrame(t); else q.done = true;
  };
  requestAnimationFrame(t);
  return 1;
})()`;
const open = async (st, scope) => {
  await load('sfw' + Date.now(), st, '', 'steps');
  await settled({ max: LOAD_MS, until: up });
  await ev(`(__cmwSteps({ scope: '${scope}', surf: 'plane', go: 0, now: true }), 1)`);
  return settled({ max: READY_MS, only: true, until: rested });
};
// (the formula region's field, f0 selected: its value set to expr, as a keystroke sets it)
const FIELD = "[...document.querySelectorAll('.shape-edit input.math-src')].pop()";
const EDIT = (expr) => `(() => {
  const i = ${FIELD};
  if (!i) return false;
  i.value = ${JSON.stringify(expr)};
  i.dispatchEvent(new Event('input'));
  return true;
})()`;
// (the second formula region: typed in the formula field and added; then its Inspector's Delete, it being selected)
const ADD = `(() => {
  const i = document.getElementById('formulaInput');
  i.value = '|z+0.5i| < 0.3';
  i.dispatchEvent(new Event('input', { bubbles: true }));
  document.getElementById('formulaAdd').click();
  return __cmwShapes().shapes.length === 3;
})()`;
const DEL = `(() => {
  const id = __cmwShapes().selected, b = id && id !== 'f0' && id !== 'd0'
    && [...document.querySelectorAll('.sh-insp[data-id="' + id + '"] .sh-acts button')].pop();
  if (!b) return false;
  b.click();
  return __cmwShapes().shapes.length === 2;
})()`;
// (a's slider: its track's left, middle and width; a value's x as v15_params' xOf, the thumb's centre between the ends)
const RANGE = `(() => {
  const r = document.querySelector('.prm-row[data-name="a"] input[type=range]');
  if (!r) return null;
  const b = r.getBoundingClientRect();
  return b.width > 0 ? [b.left, b.top + b.height / 2, b.width] : null;
})()`;
// one input at rest after ready and what follows it (dragEnd: the gen read as the input returns, for the drag)
async function input(tag, w, what, act, scope) {
  const g0 = await gen(), m0 = scope === 'in' ? await mask() : null;
  const acted = await act();
  const gEnd = await gen();
  const requeued = await settled({ max: REQUEUE_MS, only: true, until: `__cmwSteps().invGens.gen > ${g0}` });
  const back = await settled({ max: READY_MS, only: true, until: rested });
  await ev(HOLD);
  await settled({ max: HOLD_MS + 5000, only: true, until: 'window.__fwq.done' });
  const q = await ev('({ ...window.__fwq })'), g1 = await gen(), m1 = scope === 'in' ? await mask() : null;
  const r = w[what] = { acted, requeued: requeued.ok, back: back.ok, ms: back.ms, drops: q.drops, gens: g1 - g0 };
  Object.assign(r, { gEnd: gEnd - g0, m0, m1 });
  ok(`${tag}, ${what}: the warm-up's queue is made again within ${REQUEUE_MS} ms, and once`,
    !!acted && requeued.ok && r.gens === 1, r);
  if (what === 'dragged') ok(`${tag}, dragged: the queue is not made again before the drag ends`, r.gEnd === 0, r);
  ok(`${tag}, ${what}: ready then reads true again within ${READY_MS} ms`, requeued.ok && back.ok, r);
  ok(`${tag}, ${what}: ready never reads false in the ${HOLD_MS} ms after`, back.ok && q.drops === 0, r);
  if (scope !== 'in') return;
  ok(`${tag}, ${what}: the mask id the warm-up's job asked for is the one the gauge counts`,
    !!m1 && !!m1.asked && m1.asked === m1.counted, r);
  const other = !!m0 && !!m1 && m1.counted !== m0.counted;
  if (what === 'edited' || what === 'dragged') ok(`${tag}, ${what}: the mask id names another bundle`, other, r);
}
for (const scope of ['in', 'all']) {
  const tag = `FORM0 ${scope}`, w = info[tag] = {};
  ok(`${tag}: ready reads true after the page opens (control)`, (await open(FORM0, scope)).ok, null);
  const eye = `(document.querySelector('#shapeList [data-id="f0"] .eye').click(), 1)`;
  await input(tag, w, 'hidden', () => ev(eye), scope);
  await input(tag, w, 'shown', () => ev(eye), scope);
  await input(tag, w, 'edited', async () => {
    await ev("(__cmwSelect('f0'), 1)");
    let done = (await settled({ max: LOAD_MS, only: true, until: `!!${FIELD}` })).ok;
    for (let k = 1; k <= EDITS; k++) {
      done = (await ev(EDIT(`|z-0.5| < ${0.4 - 0.01 * k}`))) && done;
      await sleep(EDIT_GAP_MS);
    }
    return done;
  }, scope);
  await input(tag, w, 'added', () => ev(ADD), scope);
  await input(tag, w, 'removed', () => ev(DEL), scope);
}
for (const scope of ['in', 'all']) {
  const tag = `BOUND ${scope}`, w = info[tag] = {};
  ok(`${tag}: ready reads true after the page opens (control)`, (await open(BOUND, scope)).ok, null);
  await input(tag, w, 'dragged', async () => {
    const rg = await ev(RANGE);
    if (!rg) return false;
    const xOf = (v) => rg[0] + 8 + (rg[2] - 16) * (v - 0.2) / 0.4;
    await drag(xOf(0.4), rg[1], xOf(0.3), rg[1], DRAG_STEPS, DRAG_DT);
    return ev(`__cmwShapes().shapes[0].expr !== '|z-0.5| < 0.4'`);
  }, scope);
}
{
  const tag = 'STAGEDF all';
  ok(`${tag}: ready reads true after the page opens (control)`, (await open(STAGEDF, 'all')).ok, null);
  const g0 = await gen(), a0 = await asked();
  await ev(HOLD);
  await settled({ max: HOLD_MS + 5000, only: true, until: 'window.__fwq.done' });
  const r = info[tag] = { gens: (await gen()) - g0, drops: (await ev('window.__fwq.drops')) };
  ok(`${tag}: at rest the warm-up's queue is not made again in ${HOLD_MS} ms, nor does ready drop`,
    r.gens === 0 && r.drops === 0, r);
  r.asked = (await asked()) - a0;
  // (Play to the last plane, its glides packing the later planes' shapes, then back to plane 0 at once)
  await ev('(__cmwSteps({ play: true }), 1)');
  const played = await settled({ max: PLAY_MS, only: true, until: '!__cmwSteps().play && !__cmwSteps().moving' });
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  // (the arrival's own prestart, svPrestartSoon on the plane changed, run and its queue done first)
  const back = await settled({ max: READY_MS, only: true, until: `${rested} && !__cmwSteps().prestartPending` });
  const g1 = await gen();
  await ev(HOLD);
  await settled({ max: HOLD_MS + 5000, only: true, until: 'window.__fwq.done' });
  const drops = await ev('window.__fwq.drops');
  const b = info[tag].back = { played: played.ok, back: back.ok, gens: (await gen()) - g1, drops };
  ok(`${tag}: after a Play and back on plane 0, the queue is not made again in ${HOLD_MS} ms, nor does ready drop`,
    b.played && b.back && b.gens === 0 && b.drops === 0, b);
  b.asked = (await asked()) - a0;
  ok(`${tag}: the watch sees no change at rest, nor over the Play and back (the packs' bundles are not its input)`,
    r.asked === 0 && b.asked === 0, { rest: r.asked, play: b.asked });
}
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
