// A phone's plane corner note stands clear of what floats over the plane's foot. On a phone the plane's LED is not laid out, so the
// left plane's lower left corner draws its busy notes ("Compiling…", the REPT cue) as a small pill on the canvas. The context bar slides
// in over the plane's foot when a shape is selected or a construction is under way (it overlays the plane: the plane keeps its height),
// the steps view's message floats over the plane above it, and on a landscape phone the construction chip stands at the plane's foot
// above the tall bar. The note stands above each of them that would meet it. The scene: the steps view, the chain's links held
// (?glhold), so the plane draws "Compiling…" on every frame; each read is of the note drawn on that frame. At 390 × 844 in the light and
// dark themes and at 360 × 640 in the light one:
// - control: nothing selected, no bar shows and the note's foot is 8 px above the plane's;
// - control: a shape selected, the bar shows over the plane's foot;
// - with the bar shown, the note meets no part of the bar, stands inside the plane, and no part of the bar is topmost at its middle; its
//   foot is level with the foot of the plane's keys, which rise by the bar's height.
// At 390 × 844 with the shape selected and a message up (control: the message shows over the plane), the note meets neither the bar
// nor the message, and its foot is 8 px or more above the message. On a landscape phone (568 × 320): with the Hyperbolic tool picked (control: the tall bar and the construction chip
// show), the plane has no room for the note clear of them, its readout and its colour key, so it gives way: no frame draws it, and the
// LED is busy with the words it has once the note is drawn again; once the tool is put away the note is drawn again, clear of everything. With a shape selected and a message up,
// it meets neither the bar nor the message, its foot 8 px or more above the message. At 640 × 360 with the Hyperbolic tool the plane
// has room for it between the chip and the bar: it is drawn there, clear of everything and 8 px or more from the chip. Every note read is also clear of the plane's readout and colour key.
// On a desktop (1280 × 800) with the shape selected and a message up, the note's foot is 8 px above the plane's, as it has always been.
// A glide frame's formula tile (#svTile, "w₂ = 1/w₁") stands over the same lower left corner (#2743): the chain z² then 1/z, the glide
// parked straight after the page loads at x = 1.5 (between w₁ and w₂) and at x = 0.5 (between z and w₁), colour plane w₁, Everywhere,
// at 1200 × 800 and 390 × 844 (control: the tile shows): once the tile is laid out and the page is quiet, the last note drawn meets
// neither the tile nor any other box over the plane, and stands inside the plane, CORNER_GAP (FOOT) or more from the tile. (The tile is
// laid out at an idle moment after the frame that drew the note: the plane is drawn again for it.) The same once the window is 60 px
// shorter, which draws the plane at once and lays the tile out at its new place after that frame; and parked at 1.5, then on to 0.5
// across plane w₁, where the tile hides and comes again; and from the page's load, Everywhere and colour plane w₁, parked at 1.5 and
// then at 0.5 with no resize between, the tile coming again in the corner it left.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SLACK = 0.5;   // layout rounding, px
const GIVE_FRAMES = 30;   // the frames sampled while the note gives way
const FOOT = 8;      // the note's gap above the plane's foot and above a box over it, px (cornerNote; the plane's keys' gap)
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const base = `http://localhost:${PORT}`;
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR && typeof __cmwCompileBox === 'function' && typeof __cmwSelect === 'function'";
const frames = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
// (the bar's slide ended: its transform has gone)
const BAR_STILL = `(() => { const b = document.querySelector('.ph-ctx'); return !b || b.hidden || getComputedStyle(b).transform === 'none'; })()`;
const BAR_IN = `(() => { const b = document.querySelector('.ph-ctx'); return !!b && !b.hidden && b.classList.contains('in') && !b.classList.contains('under'); })()`;
// (the message up and still: no move of it or its host running, and its box the same on two reads in a row)
const MSG_STILL = `(() => { const h = document.getElementById('toastHost'), m = h && h.querySelector('.toast'); if (!m || !m.getClientRects().length) return false;
  if (h.getAnimations({ subtree: true }).some((a) => a.playState === 'running')) return false;
  const r = m.getBoundingClientRect(), k = r.top + ',' + r.left + ',' + r.width; const same = window.__pcnMsg === k; window.__pcnMsg = k; return same; })()`;
// (the note drawn on the frame the pane's status is of: its box's time is the frame's)
const NOTE_NOW = "(() => { const s = __cmwPaneStatus('L'), b = __cmwCompileBox(); return !!s && !!b && b.t === s.t; })()";
// the note on the page: its box, the plane's canvas, the boxes over the plane while they show (those that float over its foot: the
// context bar, the message, the construction chip; and the plane's readout and colour key), those of them the note meets, and what
// stands topmost at the note's middle. now: only the note drawn on the frame the pane's status is of (null otherwise); not now: the last
// note drawn, or { gaveWay } with the boxes when the last frame that would draw it gave it way
const read = (now = true) => ev(`(() => {
  const s = __cmwPaneStatus('L'), b = __cmwCompileBox();
  if (!s || (${now} && (!b || b.t !== s.t))) return null;
  const c = document.getElementById('canvasL').getBoundingClientRect();
  const shows = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const rect = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; };
  const bar = document.querySelector('.ph-ctx'), msg = document.querySelector('#toastHost .toast'), chip = document.querySelector('#plotL > .draft-chip.cm-on');
  const over = {
    bar: shows(bar) && bar.classList.contains('in') && !bar.classList.contains('under') ? rect(bar) : null,
    message: shows(msg) ? rect(msg) : null,
    chip: shows(chip) ? rect(chip) : null,
    readout: shows(document.getElementById('leftReadout')) ? rect(document.getElementById('leftReadout')) : null,
    legend: shows(document.getElementById('leftLegend')) ? rect(document.getElementById('leftLegend')) : null,
    tile: shows(document.querySelector('#svTile')) ? rect(document.querySelector('#svTile')) : null,
  };
  if (!b) return { gaveWay: true, over, meets: [] };
  const x = c.left + b.x, y = c.top + b.y, box = { left: x, top: y, right: x + b.w, bottom: y + b.h };
  const meets = Object.keys(over).filter((k) => { const o = over[k]; return !!o && box.left < o.right - ${SLACK} && box.right > o.left + ${SLACK} && box.top < o.bottom - ${SLACK} && box.bottom > o.top + ${SLACK}; });
  const top = document.elementFromPoint(x + b.w / 2, y + b.h / 2);
  const keys = [...document.querySelectorAll('#plotL > .viewstack .vbtn')].filter(shows).map((e) => e.getBoundingClientRect().bottom);
  return { gaveWay: false, box, pane: { top: c.top, bottom: c.bottom }, foot: c.bottom - box.bottom, keysFoot: keys.length ? Math.max(...keys) : null, over, meets,
    topmost: top ? top.id || top.className : null, covered: !!(top && top.closest('.ph-ctx, #toastHost, .draft-chip, #leftReadout, #leftLegend, #svTile')) };
})()`);
const readNow = async () => { await frames(); await frames(); const w = await settled({ only: true, max: 20000, panes: false, until: NOTE_NOW }); return w.ok ? read() : null; };
const open = async (w, h, dark, phone) => {
  await view(w, h, dark, phone);
  const ns = 'pcn' + w + 'x' + h + (dark ? 'd' : '') + Date.now() % 100000;
  await seed(ns, { steps: [{ type: 'custom', params: { expr: '\\frac{z^2-1}{z^2+1}', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 0, T: 1, scope: 'in', surf: 'plane' } });
  await go(`${base}/test.html?ns=${ns}&glhold&view=steps`);
  await settled({ max: 30000, panes: false, until: loaded });
  if (phone) await settled({ only: true, max: 20000, panes: false, until: `document.documentElement.classList.contains('ph')` });
  await settled({ only: true, max: 20000, panes: false, until: `!document.querySelector('#toastHost .toast')` });
};
// (the plane's keys still: their rise for the bar, an eased move, ended)
const KEYS_STILL = `(() => { const v = document.querySelector('#plotL > .viewstack'); return !v || !v.getAnimations({ subtree: true }).some((a) => a.playState === 'running'); })()`;
const barIn = async () => {
  await settled({ only: true, max: 20000, panes: false, until: BAR_IN });
  await settled({ only: true, max: 10000, panes: false, until: BAR_STILL });
  await settled({ only: true, max: 10000, panes: false, until: KEYS_STILL });
};
const select = async (phone) => { await ev("__cmwSelect('s1'), 1"); if (phone) await barIn(); };
// (ms: how long it stays up, the page's own time when not given)
const message = async (ms) => {
  await ev(`window.__pcnMsg = ''; __cmwToast('Colour plane: z', 'Undo'${ms ? `, { ms: ${ms} }` : ''}); 1`);
  await settled({ only: true, max: 10000, panes: false, until: MSG_STILL });
};
// (the Hyperbolic tool picked: the tall bar opens, and on a landscape phone the construction chip stands above it)
const hyper = async () => {
  await settled({ only: true, max: 20000, panes: false, until: `!!document.querySelector('#constructTools .tool[data-tool="hyper"]')` });
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  await settled({ only: true, max: 20000, panes: false, until: `document.documentElement.classList.contains('ph-ctx-tall') && !!document.querySelector('.ph-ctx.in.tall')` });
  await barIn();
};
// (the room between the note and a box over the plane, above or below it, px)
const gapTo = (r, k) => (r && r.over[k] ? Math.max(r.over[k].top - r.box.bottom, r.box.top - r.over[k].bottom) : null);
const clear = (r) => !!r && r.meets.length === 0 && !r.covered && r.box.top >= r.pane.top - SLACK;
for (const [w, h, dark] of [[390, 844, false], [390, 844, true], [360, 640, false]]) {
  const tag = `${w}×${h}${dark ? ' dark' : ''}`;
  await open(w, h, dark, true);
  const none = info[tag + ' nothing selected'] = await readNow();
  await select(true);
  const sel = info[tag + ' a shape selected'] = await readNow();
  ok(`${tag}: nothing selected, the note is drawn, no bar shows and its foot is ${FOOT} px above the plane's (control)`, !!none && !none.over.bar && Math.abs(none.foot - FOOT) <= 1, none);
  ok(`${tag}: a shape selected, the note is drawn and the bar shows over the plane's foot (control)`, !!sel && !!sel.over.bar && sel.over.bar.top < sel.pane.bottom - FOOT, sel);
  ok(`${tag}: with the bar shown, the note meets no part of it, stands inside the plane and is not under it`, clear(sel), sel);
  ok(`${tag}: with the bar shown, the note's foot is level with the plane's keys' foot`, !!sel && sel.keysFoot !== null && Math.abs(sel.box.bottom - sel.keysFoot) <= 1, sel && { note: sel.box, keysFoot: sel.keysFoot, bar: sel.over.bar });
  if (w !== 390 || dark) continue;
  await message();
  const msg = info[tag + ' a shape selected, a message up'] = await readNow();
  ok(`${tag}: a shape selected and a message up, the bar and the message show (control)`, !!msg && !!msg.over.bar && !!msg.over.message, msg);
  ok(`${tag}: a shape selected and a message up, the note meets neither, stands inside the plane and is under neither`, clear(msg), msg);
  ok(`${tag}: a shape selected and a message up, the note's foot is at least ${FOOT} px above the message`, !!msg && !!msg.over.message && msg.over.message.top - msg.box.bottom >= FOOT - SLACK, msg && { note: msg.box, message: msg.over.message });
}
{
  const tag = '568×320 landscape';
  await open(568, 320, false, true);
  await hyper();
  // (no room for the note clear of the bar, the chip, the readout and the colour key: it gives way on every frame, the LED busy all the while)
  await ev(`(() => { const fr = window.__pcnFr = []; const tick = () => {
    const s = __cmwPaneStatus('L'), b = __cmwCompileBox(), l = document.getElementById('leftLed');
    if (s) fr.push({ t: s.t, compiling: !!s.compiling, drawn: !!b && b.t === s.t, led: l.className, label: l.getAttribute('aria-label') });
    if (fr.length < ${GIVE_FRAMES}) requestAnimationFrame(() => setTimeout(tick, 0)); };
    requestAnimationFrame(() => setTimeout(tick, 0)); return 1; })()`);
  await settled({ only: true, max: 20000, panes: false, until: `window.__pcnFr.length >= ${GIVE_FRAMES}` });
  const fr = await ev('window.__pcnFr'), last = fr[fr.length - 1];
  const tool = info[tag + ' the Hyperbolic tool'] = { frames: fr.length, compiling: fr.filter((x) => x.compiling).length, drawn: fr.filter((x) => x.drawn).length, noteBox: await ev('__cmwCompileBox()'), led: last };
  const boxes = await ev(`(() => { const q = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0; }; return { bar: q('.ph-ctx.in.tall'), chip: q('#plotL > .draft-chip.cm-on') }; })()`);
  ok(`${tag}: the Hyperbolic tool picked, the tall bar and the construction chip show, and every sampled frame is of a plane drawn compiling (control)`, boxes.bar && boxes.chip && tool.compiling === fr.length, { boxes, tool });
  ok(`${tag}: the Hyperbolic tool picked, with no room clear of the bar, the chip, the readout and the colour key, the note is not drawn (no frame draws it, and the last that would gave it way)`, tool.drawn === 0 && tool.noteBox === null, tool);
  // (the tool put away, the bar closed: the note is drawn again on its own, whole and clear of everything)
  await ev(`(() => { const b = [...document.querySelectorAll('.ph-ctx.in button')].find((e) => e.textContent.trim() === '×'); if (b) b.click(); return !!b; })()`);
  await settled({ only: true, max: 20000, panes: false, until: `!document.documentElement.classList.contains('ph-ctx-tall') && !document.querySelector('.ph-ctx.in')` });
  await settled({ only: true, max: 10000, panes: false, until: BAR_STILL });
  const back = info[tag + ' the tool put away'] = await readNow();
  const ledBack = info[tag + ' the LED, the note drawn again'] = await ev(`(() => { const l = document.getElementById('leftLed'); return { led: l.className, label: l.getAttribute('aria-label') }; })()`);
  ok(`${tag}: the tool put away, the note is drawn again, clear of everything and inside the plane`, clear(back), back);
  ok(`${tag}: while the note gives way the LED is busy and says what it says once the note is drawn again`, /\bbusy\b/.test(last.led) && !!last.label && last.label === ledBack.label && /\bbusy\b/.test(ledBack.led), { giving: last, drawn: ledBack });
  await open(568, 320, false, true);
  await select(true);
  await message();
  const msg = info[tag + ' a shape selected, a message up'] = await readNow();
  ok(`${tag}: a shape selected and a message up, the bar and the message show (control)`, !!msg && !!msg.over.bar && !!msg.over.message, msg);
  ok(`${tag}: a shape selected and a message up, the note meets neither, stands inside the plane and is under neither`, clear(msg), msg);
  ok(`${tag}: a shape selected and a message up, the note's foot is at least ${FOOT} px above the message`, !!msg && !!msg.over.message && msg.over.message.top - msg.box.bottom >= FOOT - SLACK, msg && { note: msg.box, message: msg.over.message });
}
{
  // (a taller landscape plane has room for the note between the chip and the tall bar: it stands there, its gap from the chip kept)
  const tag = '640×360 landscape';
  await open(640, 360, false, true);
  await hyper();
  const t = info[tag + ' the Hyperbolic tool'] = await readNow();
  ok(`${tag}: the Hyperbolic tool picked, the note is drawn and the tall bar and the construction chip show (control)`, !!t && !!t.over.bar && !!t.over.chip, t);
  ok(`${tag}: the Hyperbolic tool picked, the note is clear of the bar, the chip, the readout and the colour key, inside the plane`, clear(t), t);
  ok(`${tag}: the Hyperbolic tool picked, the note's gap from the chip is ${FOOT} px or more`, gapTo(t, 'chip') !== null && gapTo(t, 'chip') >= FOOT - SLACK, t && { note: t.box, chip: t.over.chip, bar: t.over.bar, gap: gapTo(t, 'chip') });
}
// The note drawn on a frame while the bar slides in or the message eases to its place stands clear of them where they come to rest, with no
// frame after it asked for by the test: the bar's slide and the message's ease are slowed to SLOW_MS, one frame is asked for halfway
// (__cmwHideStrokes(false) draws the planes again, changing nothing), and once both rest the last note drawn (or none, given way) is read
// against them as they stand.
const SLOW_MS = 3000;
const slow = () => ev(`(() => { const st = document.createElement('style'); st.id = 'pcnSlow';
  st.textContent = '.ph-ctx, #toastHost { transition-duration: ${SLOW_MS}ms !important; }'; document.head.appendChild(st); return 1; })()`);
// (a frame asked for once the slide or the ease named by sel has run a third of its time, and waited for)
const midFrame = async (sel) => {
  const moving = await settled({ only: true, max: SLOW_MS, panes: false, until: `[...document.querySelectorAll('${sel}')].some((e) => e.getAnimations().some((a) => a.playState === 'running' && a.currentTime > ${SLOW_MS / 3}))` });
  const t0 = await ev("__cmwPaneStatus('L') ? __cmwPaneStatus('L').t : 0");
  await ev('__cmwHideStrokes(false), 1');
  const drawn = await settled({ only: true, max: 10000, panes: false, until: `!!__cmwPaneStatus('L') && __cmwPaneStatus('L').t > ${t0}` });
  return moving.ok && drawn.ok;
};
const restAll = async () => {
  await settled({ only: true, max: SLOW_MS + 10000, panes: false, until: `![...document.querySelectorAll('.ph-ctx, #toastHost')].some((e) => e.getAnimations({ subtree: true }).some((a) => a.playState === 'running'))` });
  await frames(); await frames();
};
// (the last note drawn, as it stands now, or that the last frame that would draw it gave it way: gaveWay, with the boxes over the plane)
const readStill = () => read(false);
{
  const tag = '600×340 landscape, the bar sliding in';
  await open(600, 340, false, true);
  await slow();
  await settled({ only: true, max: 20000, panes: false, until: `!!document.querySelector('#constructTools .tool[data-tool="hyper"]')` });
  await ev(`document.querySelector('#constructTools .tool[data-tool="hyper"]').click(); 1`);
  const mid = await midFrame('.ph-ctx');
  await restAll();
  const r = info[tag] = await readStill();
  ok(`${tag}: a frame is drawn while the tall bar slides in, and the bar and the chip then rest (control)`, mid && !!r.over.bar && !!r.over.chip, { mid, r });
  ok(`${tag}: once the bar rests, the last note drawn meets none of the bar, the chip, the readout and the colour key (or it gave way)`, r.gaveWay || r.meets.length === 0, r);
}
{
  const tag = '390×844, the message easing up for the bar';
  await open(390, 844, false, true);
  await slow();
  await message(4 * SLOW_MS + 20000);
  await ev("__cmwSelect('s1'), 1");
  const mid = await midFrame('#toastHost');
  await restAll();
  const r = info[tag] = await readStill();
  ok(`${tag}: a frame is drawn while the message eases up for the bar, and the bar and the message then rest (control)`, mid && !!r.over.bar && !!r.over.message, { mid, r });
  ok(`${tag}: once the message rests, the last note drawn meets neither the bar nor the message (or it gave way)`, r.gaveWay || r.meets.length === 0, r);
}
{
  const tag = '1280×800 desktop';
  await open(1280, 800, false, false);
  await select(false);
  await message();
  const sel = info[tag + ' a shape selected, a message up'] = await readNow();
  ok(`${tag}: a shape selected and a message up, the note's foot is ${FOOT} px above the plane's, as before`, !!sel && Math.abs(sel.foot - FOOT) <= 1, sel);
}
// a glide frame's formula tile over the plane's lower left corner (#2743)
for (const [w, h, phone, x] of [[1200, 800, false, 1.5], [390, 844, true, 1.5], [1200, 800, false, 0.5], [390, 844, true, 0.5]]) {
  const tag = `${w}×${h}, the glide parked at ${x}`;
  await view(w, h, false, phone);
  const ns = 'pcnt' + w + Date.now() % 100000;
  await seed(ns, { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'custom', params: { expr: '1/z', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at: 1, T: 1, scope: 'all', surf: 'plane' } });
  await go(`${base}/test.html?ns=${ns}&glhold&view=steps`);
  await settled({ max: 30000, panes: false, until: loaded });
  if (phone) await settled({ only: true, max: 20000, panes: false, until: `document.documentElement.classList.contains('ph')` });
  await settled({ only: true, max: 20000, panes: false, until: `!document.querySelector('#toastHost .toast')` });
  await ev(`__cmwSteps({ park: ${x} }); 1`);
  await settled({ only: true, max: 20000, panes: false, until: `(() => { const s = __cmwSteps(); return Math.abs(s.x - ${x}) < 1e-9 && !s.anim; })()` });
  // (the tile laid out where it stays, then the page quiet: the last note drawn is the one that stands)
  await settled({ only: true, max: 20000, panes: false, until: `(() => { const t = document.getElementById('svTile'); return !!t && !t.hidden && t.style.visibility !== 'hidden'; })()` });
  await frames(); await frames();
  await settled({ max: 20000, panes: false });
  const r = info[tag] = await read(false);
  ok(`${tag}: the glide's formula tile shows over the plane, and the plane draws the compiling note (control)`, !!r && !r.gaveWay && !!r.over.tile, r);
  ok(`${tag}: the note meets neither the tile nor any other box over the plane, and stands inside the plane`, clear(r), r);
  ok(`${tag}: the note is ${FOOT} px or more from the tile`, !!r && !r.gaveWay && (gapTo(r, 'tile') >= FOOT - SLACK || r.box.left >= r.over.tile.right + FOOT - SLACK || r.box.right <= r.over.tile.left - FOOT + SLACK), { gap: r && gapTo(r, 'tile'), r });
  // (the window resized: the plane is drawn at once, and the tile laid out at its new place after that frame)
  await view(w, h - 60, false, phone);
  await settled({ only: true, max: 20000, panes: false, until: `(() => { const t = document.getElementById('svTile'); return !!t && !t.hidden && t.style.visibility !== 'hidden'; })()` });
  await frames(); await frames();
  await settled({ max: 20000, panes: false });
  const q = info[tag + ', resized'] = await read(false);
  ok(`${tag}, the window ${h - 60} px tall: the last note drawn still meets no box over the plane and stands inside it`, clear(q) && !!q.over.tile, q);
  if (x === 1.5) {
    // (on to 0.5 across plane w₁, where the tile hides: it comes again between z and w₁)
    await ev('__cmwSteps({ park: 0.5 }); 1');
    await settled({ only: true, max: 20000, panes: false, until: '(() => { const s = __cmwSteps(); return Math.abs(s.x - 0.5) < 1e-9 && !s.anim; })()' });
    await settled({ only: true, max: 20000, panes: false, until: `(() => { const t = document.getElementById('svTile'); return !!t && !t.hidden && t.style.visibility !== 'hidden'; })()` });
    await frames(); await frames();
    await settled({ max: 20000, panes: false });
    const m = info[tag + ', then on to 0.5'] = await read(false);
    m.status = await ev("__cmwPaneStatus('L')");
    ok(`${tag}, then on to 0.5: the last note drawn meets no box over the plane and stands inside it`, clear(m) && !!m.over.tile, m);
  }
}
// (rvA's route on #2754: from the page's load, Everywhere and colour plane w₁ set by the steps view's own call, parked at 1.5, then at
// 0.5, with no resize between: the tile hides on plane w₁ and comes again at 0.5 in the same corner)
for (const [w, h, phone] of [[1200, 800, false], [390, 844, true]]) {
  const tag = `${w}×${h}, from load parked at 1.5 then 0.5`;
  await view(w, h, false, phone);
  const ns = 'pcnr' + w + Date.now() % 100000;
  await seed(ns, { steps: [{ type: 'pown', params: { n: 2 } }, { type: 'custom', params: { expr: '1/z', cut: 180 } }], shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }] });
  await go(`${base}/test.html?ns=${ns}&glhold&view=steps`);
  await settled({ max: 30000, panes: false, until: loaded });
  if (phone) await settled({ only: true, max: 20000, panes: false, until: `document.documentElement.classList.contains('ph')` });
  await ev("__cmwSteps({ scope: 'all', surf: 'plane', T: 1 }); 1");
  for (const x of [1.5, 0.5]) {
    await ev(`__cmwSteps({ park: ${x} }); 1`);
    await settled({ only: true, max: 20000, panes: false, until: `(() => { const s = __cmwSteps(); return Math.abs(s.x - ${x}) < 1e-9 && !s.anim; })()` });
    await settled({ only: true, max: 20000, panes: false, until: `(() => { const t = document.getElementById('svTile'); return !!t && !t.hidden && t.style.visibility !== 'hidden'; })()` });
    await frames(); await frames();
    await settled({ max: 20000, panes: false });
    const r = info[`${tag}, at ${x}`] = await read(false);
    ok(`${tag}, at ${x}: the last note drawn meets no box over the plane and stands inside it`, clear(r) && !!r.over.tile, r);
  }
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails: fails.slice(0, 30), info };
