// Undo and Redo of a chain edit and the steps view's scope (Inside regions / Everywhere, #3552, ux's ruling): Undo and Redo
// restore the chain and leave the scope the person is in, unless the edit itself changed it. An edit that changed the scope
// (an example opened, which brings its own view) has its before and after: Undo shows the scope before it, Redo the scope
// after it. A scope chosen by hand is no history entry: Undo after it undoes
// the chain edit before it. Every press is the pointer's (Input.dispatchMouseEvent), as a person makes it.
// A command file for a CDP daemon:  <runner> test/steps_undo_scope_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
await view(1440, 900, false);
const ns = 'sus' + Date.now();
const disc = { kind: 'disc', c: [0, 0], r: 1, id: 's1', ci: 0 };
await load(ns, { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'exp', params: {} }, { type: 'pown', params: { n: 3 } }], shapes: [disc], nextId: 5 });
const base = await ev('location.origin');
await go(`${base}/test.html?ns=${ns}&view=steps`);
// (the steps view at rest on the chain it shows: adopted, no glide; cond, a further condition of the page)
const REST_MS = 30000;
const rest = async (what, cond = 'true') => {
  const w = await settled({ until: `window.__cmwSteps && __cmwSteps().on && !__cmwSteps().moving && __cmwSteps().adopted && (${cond})`, max: REST_MS, only: true });
  ok(`${what}: the steps view at rest`, w.ok, w.ok ? w : Object.assign({ page: await ev(`(() => { const s = window.__cmwSteps && __cmwSteps(); return s && { on: s.on, moving: s.moving, adopted: s.adopted, gating: s.gating }; })()`), cond: await ev(cond) }, w));
};
await rest('opened');
// the scope the view is in, and the one its switch shows
const scope = () => ev(`(() => { const b = document.querySelector('#svHead .sv-scope .on'); return { sv: __cmwSteps().scope, shown: b ? b.dataset.v : null }; })()`);
const isScope = (s, v) => s.sv === v && s.shown === v;
// the chain: each step's type, '-' after a bypassed one
const chain = () => ev(`__cmwP().steps.map((s) => s.type + (s.on === false ? '-' : '')).join(',')`);
const chainIs = (c) => `__cmwP().steps.map((s) => s.type + (s.on === false ? '-' : '')).join(',') === ${JSON.stringify(c)}`;
// the scope chosen by hand, on the head's switch
const hand = async (v) => { await clickSel(`#svHead .sv-scope [data-v="${v}"]`); await rest(`the scope ${v} by hand`, `__cmwSteps().scope === ${JSON.stringify(v)}`); };
const press = async (id, c) => { await clickSel(`#${id}`); await rest(id, chainIs(c)); };
// an item of step k's ⋯ menu on the thread (label matching re) pressed: an edit of the chain shown, which keeps the view's scope
const menuEdit = async (k, re, what, c) => {
  await clickSel(`#svStrip .sv-step[data-k="${k}"] .sv-more`);
  await settled({ until: `!!document.querySelector('#popHost .menu .mi')`, only: true });
  const at = await ev(`(() => { const b = [...document.querySelectorAll('#popHost .menu .mi')].find((x) => ${re}.test(x.querySelector('.mi-label').textContent)); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  ok(`f${k}'s menu offers ${what}`, !!at, at);
  if (at) await click(at[0], at[1]);
  await rest(`f${k} ${what}`, chainIs(c));
};
// step k bypassed, or turned back on
const bypass = (k, c) => menuEdit(k, '/^(Bypass this step|Turn this step back on)$/', 'Bypass (or Turn back on)', c);
const ON = 'pown,exp,pown', OFF = 'pown,exp-,pown';

// a scope chosen by hand is no history entry: on a page with no edit yet, Undo stays off
await hand('all');
await hand('in');
ok('a scope chosen by hand makes no history entry: Undo stays off', await ev(`document.getElementById('undoBtn').disabled`), await ev(`document.getElementById('undoBtn').disabled`));

// an edit that leaves the scope alone, made in each scope; the other scope then chosen by hand: Undo and Redo keep it
for (const [made, then] of [['in', 'all'], ['all', 'in']]) {
  await hand(made);
  const was = await chain(), now = was === ON ? OFF : ON;
  await bypass(2, now);
  let s = await scope();
  info[`edit in ${made}`] = s;
  ok(`an edit made in ${made} leaves the scope ${made}`, isScope(s, made), s);
  await hand(then);
  await press('undoBtn', was);
  s = await scope();
  info[`edit in ${made}, ${then} by hand, Undo`] = s;
  ok(`an edit made in ${made}, ${then} chosen by hand: Undo restores the chain and keeps ${then}`, isScope(s, then), s);
  await press('redoBtn', now);
  s = await scope();
  info[`edit in ${made}, ${then} by hand, Redo`] = s;
  ok(`an edit made in ${made}, ${then} chosen by hand: Redo restores the chain and keeps ${then}`, isScope(s, then), s);
}

// a scope chosen by hand after an edit is not what Undo takes back: Undo undoes the edit before it, and keeps the scope
await hand('all');
const before = await chain(), after = before === ON ? OFF : ON;
await bypass(2, after);
await hand('in');
await press('undoBtn', before);
let s = await scope();
info['hand after an edit, Undo'] = { s, chain: await chain() };
ok('Undo after a scope chosen by hand undoes the chain edit before it (the step back as it was) and keeps the scope chosen', isScope(s, 'in'), info['hand after an edit, Undo']);
await press('redoBtn', after);

// a step added as the palette adds it is an edit of the chain shown: the scope, the colour plane T and the surface stay, in each
// scope; Undo and Redo keep the scope
const place = () => ev(`(() => { const o = __cmwSteps(); return { scope: o.scope, T: o.T, last: o.planes[o.planes.length - 1], surf: o.surf }; })()`);
for (const v of ['in', 'all']) {
  await hand(v);
  const was = await chain(), p0 = await place();
  await ev(`(__cmwAddStep('sin'), 1)`);
  await rest(`a step added in ${v}`, `__cmwP().steps.length === ${was.split(',').length + 1}`);
  s = await scope();
  const p1 = await place();
  info[`add in ${v}`] = { s, p0, p1 };
  ok(`a step added from the palette in ${v} leaves the scope ${v}`, isScope(s, v), s);
  // (T shown on the last plane stays on the last plane, which the added step is now)
  ok(`a step added in ${v} leaves T on the last plane and the surface`, p0.T === p0.last && p1.T === p1.last && p1.surf === p0.surf, { p0, p1 });
  await press('undoBtn', was);
  s = await scope();
  ok(`Undo of a step added in ${v} keeps the scope ${v}`, isScope(s, v), s);
  await press('redoBtn', was + ',sin');
  s = await scope();
  ok(`Redo of a step added in ${v} keeps the scope ${v}`, isScope(s, v), s);
  await press('undoBtn', was);
}

// a step removed or duplicated from its ⋯ menu on the thread, and steps added as several from the palette (its Add as n steps), are
// edits of the chain shown: the scope and the surface stay, in each scope; Undo and Redo keep the scope
const PAL = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'palette_kit.js'), 'utf8'))({ ev, key, clickSel, settled, ok });
const palAddAsSteps = async (q) => {
  const offerAt = `[...document.querySelectorAll('#palList .pal-item .pal-label')].findIndex((e) => /^Add as \\d+ steps$/.test(e.textContent))`;
  let w;
  await PAL.open('#cmdBtn', { wait: () => settled({ until: `!!document.getElementById('palInput')`, only: true }) });
  await PAL.type(q, { wait: async () => { w = await settled({ until: `${offerAt} >= 0`, only: true }); } });
  ok('the palette offers Add as n steps for the formula', w.ok, w);
  const rows = PAL.rowsOf(await PAL.read({ limit: 50 }));
  const label = rows.find((x) => /^Add as \d+ steps$/.test(x));
  if (!label) return false;
  await PAL.highlight(rows, label);
  await key('Enter');
  return true;
};
const edits = [
  ['removed', async (was) => {
    const c = was.split(',').filter((_, i) => i !== 1).join(',');
    await menuEdit(2, '/^Remove$/', 'Remove', c);
    return c;
  }],
  ['duplicated', async (was) => {
    const a = was.split(','), c = [...a.slice(0, 2), a[1], ...a.slice(2)].join(',');
    await menuEdit(2, '/^Duplicate$/', 'Duplicate', c);
    return c;
  }],
  ['added as several', async (was) => {
    // (\sin(z^2+1) is 3 steps: z^2, +1, sin)
    if (await palAddAsSteps('\\sin(z^2+1)')) await rest('steps added as several', `__cmwP().steps.length === ${was.split(',').length + 3}`);
    return chain();
  }],
];
for (const [what, edit] of edits) {
  for (const v of ['in', 'all']) {
    await hand(v);
    const was = await chain(), p0 = await place();
    const now = await edit(was);
    s = await scope();
    const p1 = await place();
    info[`${what} in ${v}`] = { s, p0, p1, now };
    ok(`a step ${what} in ${v} leaves the scope ${v}`, isScope(s, v), s);
    ok(`a step ${what} in ${v} leaves the surface`, p1.surf === p0.surf, { p0, p1 });
    await press('undoBtn', was);
    s = await scope();
    ok(`Undo of a step ${what} in ${v} keeps the scope ${v}`, isScope(s, v), s);
    await press('redoBtn', now);
    s = await scope();
    ok(`Redo of a step ${what} in ${v} keeps the scope ${v}`, isScope(s, v), s);
    await press('undoBtn', was);
  }
}

// an edit that changed the scope: the example (Joukowski airfoil) opened from Everywhere brings Inside regions. Undo shows the
// scope before it, Redo the scope after it; a scope chosen by hand in between does not change either
await hand('all');
const joukowski = exampleNames().indexOf('Joukowski airfoil');
await ev(`(__cmwExample(${joukowski}), 1)`);
await rest('the example opened', `!(${chainIs(after)})`);
const ex = await chain();
s = await scope();
info['example from all'] = { s, ex };
ok('the example opened from Everywhere brings Inside regions (the edit changes the scope)', isScope(s, 'in'), s);
await press('undoBtn', after);
s = await scope();
info['example, Undo'] = s;
ok('Undo of an edit that changed the scope shows the scope before it (Everywhere)', isScope(s, 'all'), s);
await press('redoBtn', ex);
s = await scope();
info['example, Redo'] = s;
ok('Redo of an edit that changed the scope shows the scope after it (Inside regions)', isScope(s, 'in'), s);

const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
