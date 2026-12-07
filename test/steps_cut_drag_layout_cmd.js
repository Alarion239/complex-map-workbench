// A drag of the branch cut's handle (#1159): √z (cut 180°) then z + 2. Its handle dragged one move a frame on w₁ and on w₂
// lays the page out under LAYOUTS_PER_MOVE times a move (Chrome's LayoutCount, forced layouts included), and the title,
// the head's strip and the readout end the drag as they were laid out before it. On z, where the readout reads F at the
// handle's point, a turn of the cut past the point (up, no sheet changed) changes F there: the readout reads the turned
// branch in the frame that draws the move, and the release changes it no more. English at 1440 px and Russian at 1366.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const raf = () => ev('new Promise((r) => requestAnimationFrame(() => r(1)))');
const STATE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 60 }, snap: false, shapes: [{ id: 'd1', kind: 'disc', c: [0, 0], r: 0.5, ci: 0, visible: true }], steps: [{ type: 'root', params: { n: 2, cut: 180 }, on: true }, { type: 'add', params: { c: '2' }, on: true }] };
const LAYOUTS_PER_MOVE = 1.5, N = 24;
const lc = async () => (await send('Performance.getMetrics', {})).metrics.find((m) => m.name === 'LayoutCount').value;
const readout = () => ev(`document.getElementById('leftReadout').textContent`);
const head = () => ev(`(() => { const t = document.getElementById('leftTitle'), f = document.getElementById('leftFoot'); return { title: t.className + '|' + t.innerHTML, foot: f.className + '|' + [...f.children].map((c) => c.className + (c.hidden ? '-' : '')).join(',') }; })()`);
const wrap = (d) => ((d % 360) + 540) % 360 - 180;
await send('Performance.enable', {});
for (const [w, h, lang] of [[1440, 900, ''], [1366, 800, 'ru']]) {
  await view(w, h, false, false);
  await loadView('steps', 'cutlay' + w + (lang || 'en') + (Date.now() % 1000000), STATE, { lang });
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && !!window.GLR' });
  // [plane, the drag's end from the handle, px]
  for (const [plane, dx, dy] of [[1, 40, 30], [2, 40, 30], [0, 40, -30]]) {
    const tag = `${w} ${lang || 'en'} ${plane ? 'w' + plane : 'z'}`;
    await ev(`__cmwSteps({ go: ${plane}, now: true }); 1`); await settled({ max: 60000 });
    const hd = (await ev('__cmwCutHandles()'))[0];
    if (!hd) { ok(`${tag}: the cut has a handle`, false, null); continue; }
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: hd.x, y: hd.y }); await raf(); await raf();
    const h0 = await head(), r0 = await readout();
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: hd.x, y: hd.y, button: 'left', clickCount: 1 });
    const at = (i) => [hd.x + dx * i / N, hd.y + dy * i / N], reads = [];
    const move = async (i) => { const [x, y] = at(i); await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 }); await raf(); reads.push(await readout()); };
    // (two moves first: the drag's own first layout is not the per-move cost)
    await move(1); await move(2);
    const l0 = await lc();
    for (let i = 3; i <= N; i++) await move(i);
    const l1 = await lc(), per = (l1 - l0) / (N - 2);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at(N)[0], y: at(N)[1], button: 'left', clickCount: 1 });
    await settled({ max: 20000 }); await raf(); await raf();
    const h2 = (await ev('__cmwCutHandles()'))[0], h1 = await head(), r1 = await readout();
    info[tag] = { layouts: l1 - l0, perMove: per, turned: h2 ? wrap(h2.deg - hd.deg) : null, reads: [r0, ...new Set(reads)], after: r1 };
    ok(`${tag}: the drag turned the cut`, h2 && Math.abs(wrap(h2.deg - hd.deg)) > 2, info[tag]);
    ok(`${tag}: a drag move lays the page out under ${LAYOUTS_PER_MOVE} times`, per < LAYOUTS_PER_MOVE, info[tag]);
    ok(`${tag}: the title and the head's strip end the drag as they began it`, h1.title === h0.title && h1.foot === h0.foot, { h0, h1 });
    ok(`${tag}: the release leaves the readout as the drag's last frame showed it`, r1 === reads[reads.length - 1], info[tag]);
    // (on z the probe is the handle's first point, which the cut turns past: F there is read on the other bank)
    if (plane === 0) ok(`${tag}: the readout reads the turned branch during the drag`, reads[reads.length - 1] !== r0 && reads.some((r) => r !== r0), info[tag]);
  }
}
await view(1440, 900, false, false);
return { pass: fails.length === 0, fails, info };
