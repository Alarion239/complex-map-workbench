// The tour's task lines (ux's approved table): Targets' disc drawn on w₁ (the steps view), Natural domain's click on the whole map
// (the steps view), the derivative's click on its chip (the steps view) and Cauchy's drag of the circle. Each: nothing ticks without input; real mouse input ticks it
// within 2500 ms (Targets', whose input starts a glide, within 2500 ms of the glide's end); the result line (then) shows; the tour's English line is the approved one. 1440 × 900, English.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const U = `http://localhost:${PORT}/test.html`;
const R = [];
const check = (name, pass, detail) => R.push([name, !!pass, detail]);
const cur = async () => { const c = await ev('Tour.current()'); return c ? c.chapter + '/' + c.id : null; };
const lit = () => ev('Tour.lit()');
// (typeset maths reads w1 where the plain-text fallback reads w₁: a line is compared with its subscripts as digits)
const flat = (t) => t.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080)).replace(/\s+/g, ' ').trim();
logs();
const open = async (ns, w, h, dark, mobile, lang) => {
  await view(w, h, dark, mobile);
  await nav(U + '?ns=' + ns + (lang ? '&lang=' + lang : ''));
  await ev('Tour.dismissSuggestion()');
};
// a wait for the page that fails with its own name when it times out (not a vaguer row after it)
const quiet = async (what, opts) => { const max = opts.max, r = await settled(opts); if (!r.ok) throw new Error(`${what}: not reached after ${max} ms`); return r; };
// (the tour is on the step, its shade is drawn and the page is quiet: the planes' frames done, no animation running)
const startAt = async (chapter, step) => {
  await ev(`Tour.start({ chapter: '${chapter}', step: ${step} })`);
  await quiet(`the tour on ${chapter}/${step} with its shade drawn and the page quiet`, { max: 15000, until: `(() => { const c = Tour.current(), s = document.querySelector('.tour-shade'); return !!c && c.chapter === ${JSON.stringify(chapter)} && c.step === ${step} && !!s && !!s.getAttribute('d'); })()` });
};
// the time a task gets to tick on its own, and must not: seven of the tour's 250 ms ticks (src/tour/03-run.js, r.timer, which re-reads the page for the
// steps' tasks), so a task that ticked without input would have shown it; the same on the desk and the phone, and never shortened: its row means nothing without it
const NO_INPUT_MS = 1800;
const until = async (expr, max = 8000, poll = 40) => { const r = await settled({ until: expr, max, only: true, poll }); return r.at >= 0 ? r.at : null; };
// (the sleeps in mdrag, tdrag and tap are controls, not waits for the page: a drag's moves are 16 ms apart, a tap lasts 50 ms and a held touch holdMs, the
// gesture's own time as a finger's; the page's answer is waited for by the rows that follow, on a condition)
const mdrag = async (x0, y0, x1, y1) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 }); for (let i = 1; i <= 10; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 10, y: y0 + (y1 - y0) * i / 10, button: 'left', buttons: 1 }); await sleep(16); } await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 }); };
// (the lit patch has an anchor: the step's scene is up and the shade has found its element, which a slow page takes seconds to do)
const plane = async () => { await until('!!(Tour.lit() && Tour.lit().anchor)', 20000, 100); const L = await lit(); if (L && L.anchor) return L.anchor; throw new Error('no anchor at ' + (await cur()) + ' active ' + (await ev('Tour.isActive()'))); };

const where = (id) => ev(`(() => { for (const c of Tour._t.CHAPTERS) { const i = c.steps.findIndex((s) => s.id === ${JSON.stringify(id)}); if (i >= 0) return [c.id, i]; } return null; })()`);
const l2 = () => ev(`(() => { const e = document.querySelector('.ts-l2'); return e ? { text: e.textContent, done: e.classList.contains('done') } : null; })()`);
const goStep = async (id) => { const w = await where(id); if (!w) throw new Error('no step ' + id); await startAt(w[0], w[1]); return w; };
// (the result line is the task line's text at the moment the task ticks, read by an observer in the page: the step moves on CD_MS later,
// and a runner that is slow to ask reads the next step's line. `then` is the last task's)
let then = null;
const watchThen = () => ev(`(() => {
  window.__then = null; if (window.__thenObs) window.__thenObs.disconnect();
  window.__thenObs = new MutationObserver(() => { const e = document.querySelector('.ts-l2'); if (e && e.classList.contains('done') && window.__then == null) window.__then = e.textContent; });
  window.__thenObs.observe(document.querySelector('.tour-strip'), { subtree: true, childList: true, characterData: true, attributes: true });
  return 1;
})()`);
// (the tick is the observer's latch, not the line's class now: the step moves on CD_MS after it, and a poll that is late sees the next step's line)
const ticks = async (ms = 2500) => until('window.__then != null', ms, 15);
// (a task whose input starts a glide ticks when the glide arrives: how long that takes is the renderer's, so the tick's window
// opens when the glide has ended, and is the same 2500 ms after it)
const ARRIVE_MAX_MS = 60000;
const arrived = () => until('!__cmwSteps().moving', ARRIVE_MAX_MS, 50);
// the pixel of a point z in a plane's plot (the plane's view centre and scale)
const px = (side, re, im) => ev(`(() => { const v = __cmwPlaneMenu().view(${JSON.stringify(side)}), b = document.getElementById('plot${side}').getBoundingClientRect(); return [b.left + b.width / 2 + (${re} - v.cx) * v.s, b.top + b.height / 2 - (${im} - v.cy) * v.s]; })()`);

await open('tt1', 1440, 900, false, false);
const task = async (id, text, fn, ready, glides = false) => {
  try {
    await goStep(id);
    // (a step's scene can take a few seconds to load on a software renderer: the input waits for what it acts on)
    if (ready) { check(`${id}: its scene is up`, (await until(ready, 20000, 100)) != null); await quiet(`${id}: the page quiet after its scene is up`, { max: 20000 }); }
    const a = await l2();
    check(`${id}: the task line is "${text}"`, a && flat(a.text).endsWith(flat(text)) && !a.done, a);
    await sleep(NO_INPUT_MS);   // (a negative control, not a wait for the page: see NO_INPUT_MS)
    check(`${id}: nothing ticks without input`, !(await l2()).done);
    await watchThen();
    await fn();
    if (glides) check(`${id}: the glide its input starts ends`, (await arrived()) != null);
    const t = await ticks();
    check(`${id}: real input ticks it`, t != null, [await cur(), await l2()]);
    then = t != null ? await ev('window.__then') : null;
    return t;
  } catch (e) { check(`${id}: ran`, false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } return null; }
};

{
  // targets: a disc drawn on w₁, then ‹ to z. A disc drawn on z, then › and ‹, does not tick it
  const drawDisc = async () => {
    const d = await center('#tools > .tool[data-tool="disc"], #railTools > .tool[data-tool="disc"]', { shown: true });
    await mdrag(d[0], d[1], d[0], d[1]);
    check('targets: the disc tool is on before the drag', (await until(`!!document.querySelector('.tool[data-tool="disc"].on')`, 3000)) != null);
    const b = await ev(`(() => { const b = document.getElementById('plotL').getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; })()`);
    await mdrag(b[0] + 200, b[1] + 200, b[0] + 280, b[1] + 260);
  };
  const press = async (sel) => { const c = await center(sel, { shown: true }); await mdrag(c[0], c[1], c[0], c[1]); await quiet(`the page quiet after a press on ${sel}`, { max: 15000 }); };
  await task('targets', 'On w₁, draw a disc, then click ‹ (or press ←).', async () => {
    await drawDisc();
    check('targets: a disc alone does not tick it', !(await l2()).done, await l2());
    await press('#svStrip .sv-prev');
  }, null, true);
  check('targets: the result line says z shows where the disc comes from', /z shows where the disc comes from/.test(then), then);
  await goStep('targets');
  await press('#svStrip .sv-prev'); await drawDisc(); await press('#svStrip .sv-next'); await press('#svStrip .sv-prev');
  check('targets: a disc drawn on z, then › and ‹, does not tick it', !(await l2()).done, await l2());
}

// domain: click the whole map's chip; deriv: click the chip d/dz (the second step of its scene)
{
  await task('domain', 'Click the F tile.', async () => {
    const f = await center('#svStrip .sv-wholemap', { shown: true });
    await mdrag(f[0], f[1], f[0], f[1]);
  });
  check('domain: the result line names the Inspector', /Inspector lists where every step is defined/.test(then), then);
  await task('deriv', 'Click the chip d/dz.', async () => {
    const c = await center('#svStrip .sv-step[data-k="2"] .sv-fchip', { shown: true });
    await mdrag(c[0], c[1], c[0], c[1]);
  });
  check('deriv: the result line says what the step is', /Inspector shows the step that differentiates/.test(then), then);
}

// Add function and Reorder steps
{
  await task('add', 'Click Add function.', async () => {
    const c = await center('#svStrip .sv-add', { shown: true });
    await mdrag(c[0], c[1], c[0], c[1]);
  });
  await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
  await task('reorder', 'In the ⋯ menu of f₂, choose Move left.', async () => {
    const m = await center('#svStrip .sv-step[data-k="2"] .sv-more', { shown: true });
    await mdrag(m[0], m[1], m[0], m[1]);
    await until(`[...document.querySelectorAll('#popHost [role="menuitem"], #popHost button, .menu button')].some((x) => /^Move left/.test(x.textContent.trim()))`, 5000, 25);
    const it = await ev(`(() => { const e = [...document.querySelectorAll('#popHost [role="menuitem"], #popHost button, .menu button')].find((x) => /^Move left/.test(x.textContent.trim())); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
    await mdrag(it[0], it[1], it[0], it[1]);
  });
  check('reorder: the result line says the planes changed with the order', /changed with the order/.test(then), then);
}

// cauchy: drag the circle gamma (Select is on); a fresh page, as the focus the clicks above left on the thread is no part of it
await open('tt2', 1440, 900, false, false);
await task('cauchy', 'Drag the circle γ.', async () => {
  const p = await px('L', Math.SQRT1_2, Math.SQRT1_2);
  await mdrag(p[0], p[1], p[0] + 40, p[1] - 30);
}, `__cmwShapes().shapes.some((x) => x.kind === 'circle') && __cmwView().main === 'phase'`);
check('cauchy: the result line says the integral is worked out again', /worked out again/.test(then), then);


const T = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p[0], y: p[1], id: 1, radiusX: 4, radiusY: 4, force: 1 })) });
const tdrag = async (x0, y0, x1, y1, holdMs = 0) => { await T('touchStart', [[x0, y0]]); if (holdMs) await sleep(holdMs); for (let i = 1; i <= 10; i++) { await T('touchMove', [[x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10]]); await sleep(16); } await T('touchEnd', []); };
const tap = async (x, y) => { await T('touchStart', [[x, y]]); await sleep(50); await T('touchEnd', []); };

// ---------------- 390 × 844, touch: the touch lines tick
await open('tt3', 390, 844, false, true);
const taskT = async (id, text, fn, ready) => {
  try {
    await goStep(id);
    if (ready) { check(`phone ${id}: its scene is up`, (await until(ready, 20000, 100)) != null); await quiet(`phone ${id}: the page quiet after its scene is up`, { max: 20000 }); }
    const a = await l2();
    check(`phone ${id}: the task line is "${text}"`, a && flat(a.text).endsWith(flat(text)) && !a.done, a);
    await sleep(NO_INPUT_MS);   // (a negative control, as above)
    check(`phone ${id}: nothing ticks without input`, !(await l2()).done);
    await watchThen();
    await fn();
    const t = await ticks(4000);
    check(`phone ${id}: a finger ticks it`, t != null, [await cur(), await l2()]);
  } catch (e) { check(`phone ${id}: ran`, false, String(e && e.stack || e).slice(0, 300)); try { await ev('Tour.stop()'); } catch (x) { /* */ } }
};
// deriv: a tap on the chip d/dz
{
  await open('tt5', 390, 844, false, true);
  await taskT('deriv', 'Tap the chip d/dz.', async () => {
    const c = await center('#svStrip .sv-step[data-k="2"] .sv-fchip', { shown: true });
    await tap(c[0], c[1]);
  });
}
// cauchy: a finger drags the circle (the Select tool is on)
await open('tt4', 390, 844, false, true);
await taskT('cauchy', 'Tap the circle γ, then drag it.', async () => {
  const p = await px('L', Math.SQRT1_2, Math.SQRT1_2);
  await tap(p[0], p[1]);   // (a bare drag of an unselected curve pans the plane: the touch line says tap first, and the curve is selected before the drag)
  await until('!!__cmwShapes().selected', 5000, 25);
  await tdrag(p[0], p[1], p[0] + 30, p[1] - 20);
}, `__cmwShapes().shapes.some((x) => x.kind === 'circle') && __cmwView().main === 'phase'`);

const L = logs().filter((l) => /EXC|\[tour\]/i.test(l.t + l.m)).slice(0, 12);
check('no exceptions or tour warnings', !L.length, L);
return { pass: R.filter((r) => r[1]).length, of: R.length, fails: R.filter((r) => !r[1]), logs: L };
