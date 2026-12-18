// A Split while the steps view's glide is in flight with All at once (S.sv.all): the formula's unit [j, j+1) becomes [j, j+n), and
// the span, which keeps its progress u, gives those n steps times of their own (stepT) that run them as the formula's own
// homotopy does. The left pane at the same u is pixel-equal across the Split (the exact plot), and the times last to the end
// of that glide. Two Splits in one glide, and an Undo and a Redo of the second, each leave the picture of before the first.
// Plane by plane too, a Redo of a Split in flight is that Split again: the glide goes on from where the Split put it. An Undo
// of another edit that restores a chain of the same length is neither the Split's Undo nor its Redo.
// An edit of the chain while a glide is under way (a Remove of the step it is in, before it, after it; a Duplicate before it)
// goes on in the new planes: the same progress in the same step, a step removed under it the plane before it (#3689).
// Negative control: the same frame with the step times dropped from the span differs from the frame before the Split.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (named bounds: the time to reach a state, the channel difference that counts as a differing pixel, and the progress and area bounds)
const SETTLE_MS = 20000, LOAD_MS = 40000, GLIDE_MS = 120000, END_MS = 240000;
const FREEZE_CLOCK_MS = 1e-9, GLIDE_CLOCK_MS = 40, FREEZE_X = 1.2, END_EPS = 1e-6, PLANE_EPS = 1e-9;
const CH_TOL = 8, U_EPS = 1e-4, PX_EQUAL_MAX = 0, CTRL_MIN_FRAC = 0.05;
// (the compared crop of the left pane: EDGE_PX in from its border and below its head; KEY_SKIP_PX more at the top, past the
// colour key, whose caption names the colour plane's function; BOTTOM_SKIP_PX off the bottom: the ruler and the controls
// over the plot's lower edge)
const EDGE_PX = 2, KEY_SKIP_PX = 90, BOTTOM_SKIP_PX = 120;
const fails = [], info = {};
let pass = 0;
const ok = (name, cond, got) => { if (cond) pass++; else fails.push({ name, got }); };
// (waits end on the condition they wait for, not on a time)
const until = (expr, max = SETTLE_MS) => settled({ until: expr, max });
const quiet = () => settled({});
// (a glide waits behind the prestart until the chain is prepared: each is asked for once the chain is ready)
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
const prepared = () => kit.prepared('true', END_MS);
const F1 = (expr) => ({ type: 'custom', params: { expr, cut: 180 }, on: true });
const CHAIN = [{ type: 'exp', params: {}, on: true }, F1('\\sin(z^2+1)'), { type: 'mul', params: { c: '2' }, on: true }];
// (two formulas a Split makes into steps: sin(z²+1) into 3, 2 sin z into 2)
const CHAIN2 = [{ type: 'exp', params: {}, on: true }, F1('\\sin(z^2+1)'), F1('2\\sin z')];
const ns = 'ssr' + Date.now();
const open = async (extra = {}) => {
  const st = Object.assign({ homAll: true, v3: true, v4: true, v5: true, v6: true, shapes: [{ id: 'r1', kind: 'rect', a: [-1.2, -1.2], b: [1.2, 1.2] }], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, steps: CHAIN }, extra);
  await view(1440, 900, false, false);
  await nav(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await nav(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await until("typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane') && __cmwSteps().planes.length > 1", LOAD_MS);
};
const sv = () => ev('(() => { const q = __cmwSteps(); return { x: q.x, T: q.T, planes: q.planes, stage: q.stage, win: q.win, i: q.i, names: q.names, label: q.label, src: q.paths && q.paths.src && { Tend: q.paths.src.Tend, seq: q.paths.src.seq, startId: q.paths.src.startId } }; })()');
const hide = (on) => ev(`(() => { let s = document.getElementById('qaNoToast'); if (!s) { s = document.createElement('style'); s.id = 'qaNoToast'; document.head.append(s); } s.textContent = ${on} ? '#toastHost{visibility:hidden!important} .tip,[role=tooltip]{display:none!important}' : ''; return 1; })()`);
// the left pane below the colour key (whose text names the colour plane's function: it changes with the Split); bare: the
// colour layer alone, else with the points and the paths' trails on, once the trails are their own selection (paths.ready:
// right after a chain change they are the kept start points re-traced, until the selection made for the new chain lands)
const pane = async (bare = true) => { if (bare) await ev('__cmwSteps({ bare: true })'); else await until('__cmwSteps().paths.ready'); await hide(true); await quiet(); const r = await ev(`(() => { const r = document.getElementById('paneL').getBoundingClientRect(); const h = document.querySelector('#paneL .pane-head'); const t = h ? h.getBoundingClientRect().bottom + ${EDGE_PX} : r.top; return { x: Math.round(r.left) + ${EDGE_PX}, y: Math.round(t) + ${KEY_SKIP_PX}, width: Math.round(r.width) - 2 * ${EDGE_PX}, height: Math.round(r.bottom - t - ${KEY_SKIP_PX} - ${BOTTOM_SKIP_PX}) }; })()`); const i = await img(r); await hide(false); if (bare) await ev('__cmwSteps({ bare: false })'); return i; };
const diff = (a, b) => { if (a.w !== b.w || a.h !== b.h) return -1; let n = 0; for (let j = 0; j < a.data.length; j += a.ch) if (Math.abs(a.data[j] - b.data[j]) > CH_TOL || Math.abs(a.data[j + 1] - b.data[j + 1]) > CH_TOL || Math.abs(a.data[j + 2] - b.data[j + 2]) > CH_TOL) n++; return n; };
const where = (a, b) => { let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1, mx = 0; for (let j = 0; j < a.data.length; j += a.ch) { const d = Math.max(Math.abs(a.data[j] - b.data[j]), Math.abs(a.data[j + 1] - b.data[j + 1]), Math.abs(a.data[j + 2] - b.data[j + 2])); if (d > CH_TOL) { const p = j / a.ch, x = p % a.w, y = Math.floor(p / a.w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); mx = Math.max(mx, d); } } return [x0, y0, x1, y1, mx]; };
// (the Split of step k, and the number of planes it leaves)
const splitNow = async (k = 2, planes = 6) => { await clickSel(`#svStrip .sv-step[data-k="${k}"] .sv-fchip`); await until("!!document.querySelector('#propsPanel .split-offer .so-btn')"); await clickSel('#propsPanel .split-offer .so-btn'); await until(`__cmwSteps().planes.length === ${planes}`); };
// (Undo and Redo through the top bar's buttons, as steps_split_remap_cmd does)
// (the Remove of step k from its ⋯ menu, and the number of planes it leaves)
const clickMenu = (label) => ev(`(() => { const b = [...document.querySelectorAll('#popHost .mi')].find((e) => e.querySelector('.mi-label').textContent === ${JSON.stringify(label)}); if (!b) return false; b.click(); return true; })()`);
// (a wait for the chain's planes that runs out says what the page still waited on: the planes, the thread and its motion,
// the left pane's status, a cold inverse program, the links)
const waitState = () => ev(`(() => { const q = __cmwSteps(), p = __cmwPaneStatus('L');
  return { planes: q.planes.length, x: q.x, anim: q.anim && { from: q.anim.from, to: q.anim.to },
    pane: p && { pending: p.pending, compiling: p.compiling, note: p.note }, cold: GLR.inverseColdState ? GLR.inverseColdState() : null,
    links: GLR.pendingLinks }; })()`);
// the left pane drawn: no draw pending, no program compiling
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
const removeStep = async (k, planes) => {
  await ev(`document.querySelector('#svStrip .sv-step[data-k="${k}"] .sv-more').click()`);
  await until("!!document.querySelector('#popHost .mi')");
  const c = await clickMenu('Remove');
  const w = await until(`__cmwSteps().planes.length === ${planes}`);
  if (!w || w.ok === false) fails.push({ name: `the Remove of step ${k}: the page still waited after ${SETTLE_MS} ms`, got: await waitState() });
  return c;
};
const undoRedo = async (id, planes) => { await ev(`document.getElementById('${id}').click()`); await until(`__cmwSteps().planes.length === ${planes}`); };
// a span's step times, read as JSON (a step with none: null)
const stepTIs = (span, want) => !!span && JSON.stringify(span.stepT) === JSON.stringify(want);
const ONE_SPLIT_T = [null, null, [3, 0], [3, 1], [3, 2]], TWO_SPLITS_T = [null, null, [3, 0], [3, 1], [3, 2], [2, 0], [2, 1]];
await open();
const restWin = (await sv()).win;
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 3 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
const x0 = (await sv()).x;
const g0 = await pane(), o0 = await pane(false), p0 = await sv();
// (no Split: a glide moves the picture, never the view, so the window mid-glide is the one at rest on plane 0)
ok('the window mid-glide is the camera at rest, with no Split', JSON.stringify(p0.win) === JSON.stringify(restWin) && p0.x > FREEZE_X, [restWin, p0.win, p0.x]);
await splitNow();
const g1 = await pane(), o1 = await pane(false), p1 = await sv();
info.x = [x0, p0.x, p1.x]; info.win = [p0.win, p1.win]; info.idx = [p0.i, p1.i]; info.px = diff(g0, g1); info.where = where(g0, g1); info.area = g0.w * g0.h;
info.span = await ev('__cmwSteps().span');
ok('the span is remapped to [0, 5] and runs the three new steps in turn (step times [3, j])', !!info.span && info.span.x0 === 0 && info.span.x1 === 5 && stepTIs(info.span, ONE_SPLIT_T), info.span);
ok('the glide keeps its progress u (x 0..3 → 0..5)', Math.abs(p1.x / 5 - x0 / 3) < U_EPS, [x0, p1.x]);
ok('the frame after the Split equals the frame before (the exact plot at the same u)', info.px >= 0 && info.px <= PX_EQUAL_MAX, [info.px, info.where]);
ok('the left pane shows the same window across the Split (the ruler follows the plot)', JSON.stringify(p0.win) === JSON.stringify(p1.win), info.win);
// (the whole screen, not the bare plot: the points and the trails, the plane the thread is on, the head and the key)
info.overPx = diff(o0, o1);
ok('the pane with its points and trails is unchanged by the Split', info.overPx >= 0 && info.overPx <= PX_EQUAL_MAX, [info.overPx, where(o0, o1)]);
ok('the trails are the same one homotopy over the span (Tend 1, from the first plane)', JSON.stringify(p0.src) === JSON.stringify(p1.src) && !!p1.src && p1.src.seq === false && p1.src.Tend === 1 && p1.src.startId === true, [p0.src, p1.src]);
ok('the plane the thread is on is unchanged', p0.i === p1.i, [p0.i, p1.i]);
// (the head names the plane the thread is nearest to; the Split keeps the thread's share u of the span and numbers the planes anew, so the
// plane nearest may carry another number after it: the head follows the thread, the key keeps its colour plane)
const headAt = (q) => { const m = /<sub>(\d+)<\/sub>/.exec(q.names.title.name); return m ? +m[1] : null; };
ok('the head names the plane the thread is nearest to, before and after the Split', headAt(p0) === Math.round(p0.x) && headAt(p1) === Math.round(p1.x), [headAt(p0), p0.x, headAt(p1), p1.x]);
ok('the key names the same colour plane across the Split', p0.names.key === p1.names.key, [p0.names.key, p1.names.key]);
// the glide goes on to its plane, then the next glide uses the sub-steps: no step times of its own
await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })');
await until('Math.abs(__cmwSteps().x - 5) < ' + END_EPS + ' && !__cmwSteps().moving', END_MS); await quiet();
ok('the glide ends on the last plane (5)', Math.abs((await sv()).x - 5) < PLANE_EPS, await sv());
await prepared(); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 0 })');
// (read once the press has started: the gate holds it while what the glide needs is prepared, which can change after
// prepared() reads it, as the arrival's warm-up queues the glides of the plane it reached)
await until('!!__cmwSteps().span', GLIDE_MS);
info.next = await ev('__cmwSteps().span');
ok('the next glide runs the sub-steps (a span over [0, 5], no step times of its own)', !!info.next && info.next.x1 === 5 && !info.next.stepT, info.next);
// two Splits in one glide, then an Undo and a Redo of the second: every frame is the picture before the first Split
await open({ steps: CHAIN2 });
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 3 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
const t0 = await pane(), to0 = await pane(false), q0 = await sv();
const twoLeg = async (name, planes, want) => {
  const g = await pane(), o = await pane(false), q = await sv(), span = await ev('__cmwSteps().span');
  const px = diff(t0, g), opx = diff(to0, o);
  info['two splits: ' + name] = { px, opx, x: [q0.x, q.x], span };
  ok(`${name}: the frame equals the frame before the first Split`, px >= 0 && px <= PX_EQUAL_MAX, [px, where(t0, g)]);
  ok(`${name}: the pane with its points and trails is unchanged`, opx >= 0 && opx <= PX_EQUAL_MAX, [opx, where(to0, o)]);
  ok(`${name}: the glide keeps its progress u`, Math.abs(q.x / (planes - 1) - q0.x / 3) < U_EPS, [q0.x, q.x]);
  ok(`${name}: the span runs each Split's steps in turn (its step times)`, !!span && span.x0 === 0 && span.x1 === planes - 1 && stepTIs(span, want), span);
};
await splitNow(2, 6);
await twoLeg('the first Split', 6, ONE_SPLIT_T);
await splitNow(5, 7);
await twoLeg('the second Split (of 2 sin z, step 5)', 7, TWO_SPLITS_T);
await undoRedo('undoBtn', 6);
await twoLeg('Undo of the second Split', 6, ONE_SPLIT_T);
await undoRedo('redoBtn', 7);
await twoLeg('Redo of the second Split', 7, TWO_SPLITS_T);
// plane by plane (All at once off): a Split, its Undo and its Redo in one glide. The Redo is the Split again, so the thread
// is where the Split put it and the glide goes on to the plane it was going to
await open({ homAll: false });
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 3 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
const m0 = await ev('(() => { const q = __cmwSteps(); return { x: q.x, moving: q.moving, to: q.anim && q.anim.to }; })()');
await splitNow(2, 6);
const m1 = await ev('(() => { const q = __cmwSteps(); return { x: q.x, moving: q.moving, to: q.anim && q.anim.to }; })()');
await undoRedo('undoBtn', 4);
const m2 = await ev('(() => { const q = __cmwSteps(); return { x: q.x, moving: q.moving, to: q.anim && q.anim.to, restored: q.restored }; })()');
await undoRedo('redoBtn', 6);
const m3 = await ev('(() => { const q = __cmwSteps(); return { x: q.x, moving: q.moving, to: q.anim && q.anim.to, restored: q.restored }; })()');
info.planeByPlane = [m0, m1, m2, m3];
ok('plane by plane: the Split and its Undo keep the glide (moving, to its plane)', m0.moving && m1.moving && m2.moving && m1.to === 5 && m2.to === 3, info.planeByPlane);
ok('plane by plane: after the Redo the thread is where the Split put it', Math.abs(m3.x - m1.x) < U_EPS, [m1.x, m3.x]);
ok('plane by plane: after the Redo the glide goes on to plane 5', m3.moving && m3.to === 5, m3);
ok('plane by plane: the Undo is taken as the Split\'s Undo and the Redo as its Redo', m2.restored === 'unsplit' && m3.restored === 'resplit', [m2.restored, m3.restored]);
await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })');
await until('Math.abs(__cmwSteps().x - 5) < ' + END_EPS + ' && !__cmwSteps().moving', END_MS);
ok('plane by plane: the glide ends on plane 5', Math.abs((await sv()).x - 5) < PLANE_EPS, await sv());
// an Undo that restores a chain of the same length as the one a Split's Undo or Redo would is neither: it is taken as any
// other undo (restored 'load'), and the thread is not remapped by the Split's places. (2 sin z splits into 2 steps, so a
// Remove before or after the Split gives chains of those lengths.)
const CHAIN_R = [{ type: 'exp', params: {}, on: true }, F1('2\\sin z'), { type: 'mul', params: { c: '2' }, on: true }, { type: 'mul', params: { c: '3' }, on: true }];
const at = () => ev('(() => { const q = __cmwSteps(); return { x: q.x, moving: q.moving, to: q.anim && q.anim.to, planes: q.planes.length, restored: q.restored }; })()');
// a Remove before the glide, a Split, its Undo, then the Undo of the Remove: 4 steps, as the split chain has
await open({ homAll: false, steps: CHAIN_R });
const rmR = await removeStep(4, 4);
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 3 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
await splitNow(2, 5); await undoRedo('undoBtn', 4);
const r2 = await at();
await undoRedo('undoBtn', 5);
const r3 = await at();
info.sameLengthRedo = [r2, r3];
ok('the Undo of an earlier Remove, as long as the split chain, is not taken for the Split\'s Redo', rmR && r2.restored === 'unsplit' && r3.restored === 'load', info.sameLengthRedo);
// a Split, two Removes, then the Undo of the second: 4 steps, as the chain before the Split has
await open({ homAll: false, steps: CHAIN_R });
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 4 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
await splitNow(2, 6);
const rmU = (await removeStep(5, 5)) && (await removeStep(4, 4));
const u3 = await at();
await undoRedo('undoBtn', 5);
const u4 = await at();
info.sameLengthUndo = [u3, u4];
ok('the Undo of a Remove after a Split, as long as the chain before it, is not taken for the Split\'s Undo', rmU && u4.restored === 'load', info.sameLengthUndo);
// an edit of the chain while a glide is under way (#3689): the glide goes on in the new planes. A place in a step's glide
// keeps its progress in that step, at the step's new place; a place in the glide of the step removed is the plane before
// it; the glide's destination is the same stage's plane (a stage removed: the plane before it), and a glide that lands on
// its destination has arrived. Plane by plane, CHAIN_R
// (planes 0 to 4), the glide to plane 4 frozen (at) in step `inStep`'s glide
const frozenIn = async (inStep) => {
  await open({ homAll: false, steps: CHAIN_R });
  await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 4 })');
  // (frozen in the frame that crosses into the step's glide, in the page: a poll from here lags the glide by frames)
  await ev(`new Promise((done) => {
    const tick = () => { if (__cmwSteps().x > ${inStep - 1 + 0.2}) { __cmwSteps({ clock: ${FREEZE_CLOCK_MS} }); done(1); } else requestAnimationFrame(tick); };
    tick();
  })`);
  await quiet();
  const a = await waitState();
  ok(`a glide frozen in step ${inStep}'s glide (precondition)`, a.x > inStep - 1 && a.x < inStep && !!a.anim && a.anim.to === 4, a);
  return a;
};
{
  // (a) the step the glide is in removed, its plane the glide's destination: the glide arrives on the plane before it
  const a0 = await frozenIn(4);
  await removeStep(4, 4);
  const aw = await until(DRAWN);
  const a1 = await waitState();
  info.editGlide = { a: [a0, a1] };
  ok('a Remove of the step a glide is in, to the last plane: the glide arrived on the plane before it, the pane drawn',
    !!aw && aw.ok !== false && Math.abs(a1.x - 3) < PLANE_EPS && !a1.anim && !a1.pane.pending, info.editGlide.a);
  // (b) a step before it removed: the same progress, one step down
  const b0 = await frozenIn(4);
  await removeStep(2, 4);
  const b1 = await waitState();
  info.editGlide.b = [b0, b1];
  ok('a Remove of a step before the glide\'s: the same progress one step down, to the same stage',
    Math.abs(b1.x - (b0.x - 1)) < U_EPS && !!b1.anim && b1.anim.to === 3, info.editGlide.b);
  // (c) a step after it removed: the thread where it was, the glide to the last plane
  const c0 = await frozenIn(2);
  await removeStep(4, 4);
  const c1 = await waitState();
  info.editGlide.c = [c0, c1];
  ok('a Remove of a step after the glide\'s: the thread where it was, the glide to the last plane',
    Math.abs(c1.x - c0.x) < U_EPS && !!c1.anim && c1.anim.to === 3, info.editGlide.c);
  // (d) a Duplicate of a step before it: the same progress, one step up, to the same stage
  const d0 = await frozenIn(3);
  await ev(`document.querySelector('#svStrip .sv-step[data-k="1"] .sv-more').click()`);
  await until("!!document.querySelector('#popHost .mi')");
  const dc = await clickMenu('Duplicate');
  const dw = await until('__cmwSteps().planes.length === 6');
  const d1 = await waitState();
  info.editGlide.d = [d0, d1, dc];
  ok('a Duplicate of a step before the glide\'s: the same progress one step up, to the same stage',
    dc && !!dw && dw.ok !== false && Math.abs(d1.x - (d0.x + 1)) < U_EPS && !!d1.anim && d1.anim.to === 5, info.editGlide.d);
}
// negative control: the same Split with the step times dropped from the span (the sub-steps' own homotopies at one u) is not the
// formula's picture, so the frame check above can fail
await open();
await prepared(); await ev('__cmwSteps({ clock: ' + GLIDE_CLOCK_MS + ' })'); await ev('__cmwSteps({ go: 3 })');
await until('__cmwSteps().x > ' + FREEZE_X, GLIDE_MS); await ev('__cmwSteps({ clock: ' + FREEZE_CLOCK_MS + ' })'); await quiet();
const c0 = await pane();
await splitNow();
await ev('__cmwSteps({ span: [0, 5] })'); await quiet();
const c1 = await pane();
info.noGroupPx = diff(c0, c1);
ok('the same frame without the step times differs from the frame before the Split (negative control)', info.noGroupPx > CTRL_MIN_FRAC * info.area, [info.noGroupPx, info.area]);
const errs = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|favicon/.test(x.m || ''));
ok('no errors in the console', errs.length === 0, errs.slice(0, 5));
return { pass, fails, info };
