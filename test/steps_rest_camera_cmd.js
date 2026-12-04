// A plane at rest past the colour plane keeps a pan or a zoom made on it (#3069). There the carry core draws the plane
// (svPaint 'push': the colour comes from an earlier plane, T 0), through the frame that also draws a glide, in the one
// camera every plane shares (S.srcView); at a plane a pan or a zoom moves that plane's view (leftView: V.left), which the
// camera must follow, as it follows the shared camera parked between two planes (#2827). Two chains, the colour from z,
// at rest on plane w₂: exp, then (z − 1) / (z + 1) (the inverse pass carries the colour) and z², then z + 0.2 conj(z)
// (not analytic: the meshes carry it); on a desktop and on a phone. One wheel notch (deltaY NOTCH_DY, the scale times
// e^(−0.16)) at the centre of the left pane, from s S0, whose scale badge reads 1 / div, to one that reads 2 / div:
//   - the plane's view zooms out by the notch (__cmwSteps().win), and its scale badge ("N / div", once the pointer has
//     left the pane, where it reads the probe instead) reads what a page opened in the zoomed camera reads;
//   - the picture drawn is the zoomed one: the same picture (at most MAX_FRAC of the pixels more than DIFF_TOL apart,
//     held_frames' compareKept) as a page opened at rest on w₂ in the zoomed camera, and not the one before the notch.
// Then the pane's Zoom in button (#leftZoomIn, the route a keyboard reaches; ZOOM_IN, the button's factor): the view's
// scale grows by it, the badge reads that scale's step, and the picture is not the one before the click.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const { grab, keep, compareKept } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
// (WHEEL_RATE: the app's wheel zoom per pixel of deltaY, 14-interaction.js; ZOOM_IN: the Zoom in button's, 05-panes-rulers.js)
const S0 = 80, NOTCH_DY = 100, WHEEL_RATE = 0.0016, NOTCH_F = Math.exp(-NOTCH_DY * WHEEL_RATE), ZOOM_IN = 1.6, MAX_FRAC = 0.002;
const BADGE = `(() => { const m = /([0-9.]+)\\s*\\/\\s*div/.exec(document.getElementById('paneL').textContent); return m ? m[1] : null; })()`;
const AT_REST = `(() => { const s = __cmwSteps(); return s.x === 2 && !s.moving && !!s.ready && s.ready.ready && !GLR.pendingLinks && !GLR.frameStatus().pending; })()`;
const CHAINS = [
  ['exp, then (z − 1) / (z + 1)', [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }]],
  ['z², then z + 0.2 conj(z)', [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2*conj(z)', cut: 180 }, on: true }]],
];
// (a page at rest on w₂, colour from z, in the camera v)
const open = async (steps, v) => {
  const ns = 'srcam' + Date.now() % 1000000;
  await seed(ns, { steps, shapes: [], srcView: v, sv: { at: 2, T: 0, scope: 'all', surf: 'plane' } });
  await go(`${BASE}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!window.GLR && !!document.querySelector('.sv-rail')` });
  await ev(`__cmwSteps({ T: 0, scope: 'all', go: 2, now: true }); 1`);
  return (await settled({ max: 90000, until: AT_REST })).ok;
};
for (const [w, h, phone] of [[1440, 900, false], [390, 844, true]]) {
  await view(w, h, false, phone);
  for (const [name, steps] of CHAINS) {
    const tag = `${name}, ${w} × ${h}`, r = info[tag] = {};
    ok(`${tag}: at rest on w₂`, await open(steps, { cx: 0, cy: 0, s: S0 }), tag);
    ok(`${tag}: the frame before the notch is still`, await grab(tag + ' before'), tag);
    await keep(tag + ' before');
    r.before = { win: await ev('__cmwSteps().win'), badge: await ev(BADGE) };
    const b = await ev(`(() => { const r = document.getElementById('plotL').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b[0], y: b[1] });
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: b[0], y: b[1], deltaX: 0, deltaY: NOTCH_DY });
    // (the pointer leaves the pane, whose readout then shows the badge again; the badge hides while a zoom runs and
    // comes back as it ends, 250 ms after its last tick)
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    ok(`${tag}: at rest after the notch, the badge shown`, (await settled({ max: 90000, until: `${AT_REST} && ${BADGE} !== null` })).ok, tag);
    ok(`${tag}: the frame after the notch is still`, await grab(tag + ' after'), tag);
    await keep(tag + ' after');
    r.after = { win: await ev('__cmwSteps().win'), badge: await ev(BADGE) };
    const s1 = r.before.win[2] * NOTCH_F;
    ok(`${tag}: the notch zooms the plane's view out (s ${r.before.win[2]} → ${s1.toFixed(2)})`, Math.abs(r.after.win[2] - s1) <= 1e-6 * s1, r);
    // (the Zoom in button, from the view the notch left)
    ok(`${tag}: the Zoom in button is there`, await clickId('leftZoomIn'), tag);
    ok(`${tag}: at rest after Zoom in, the badge shown`, (await settled({ max: 90000, until: `${AT_REST} && ${BADGE} !== null` })).ok, tag);
    ok(`${tag}: the frame after Zoom in is still`, await grab(tag + ' button'), tag);
    await keep(tag + ' button');
    const s2 = r.after.win[2] * ZOOM_IN;
    r.button = { win: await ev('__cmwSteps().win'), badge: await ev(BADGE), want: await ev(`String(Axes.niceStep(110 / ${s2}))`), moved: compareKept(tag + ' button', tag + ' after') };
    ok(`${tag}: Zoom in zooms the plane's view in (s ${s1.toFixed(2)} → ${s2.toFixed(2)})`, Math.abs(r.button.win[2] - s2) <= 1e-6 * s2, r.button);
    ok(`${tag}: after Zoom in the badge reads ${r.button.want} / div`, r.button.badge === r.button.want, r.button);
    ok(`${tag}: control: the picture after Zoom in is not the one before it`, !!r.button.moved && r.button.moved.frac > 10 * MAX_FRAC, r.button.moved);
    // (the zoomed camera, opened fresh: its picture and badge)
    ok(`${tag}: a page opened in the zoomed camera is at rest on w₂`, await open(steps, { cx: r.before.win[0], cy: r.before.win[1], s: s1 }), tag);
    ok(`${tag}: the fresh frame is still`, await grab(tag + ' fresh'), tag);
    await keep(tag + ' fresh');
    r.fresh = { win: await ev('__cmwSteps().win'), badge: await ev(BADGE) };
    ok(`${tag}: the badge reads what the page opened in the zoomed camera reads`, !!r.after.badge && r.after.badge === r.fresh.badge, r);
    r.drawn = compareKept(tag + ' after', tag + ' fresh');
    r.moved = compareKept(tag + ' after', tag + ' before');
    ok(`${tag}: the picture drawn after the notch is the zoomed one (at most ${MAX_FRAC} of its pixels apart from the page opened there)`, !!r.drawn && r.drawn.shown[0] && r.drawn.frac <= MAX_FRAC, r.drawn);
    ok(`${tag}: control: the zoomed picture is not the one before the notch`, !!r.moved && r.moved.frac > 10 * MAX_FRAC, r.moved);
  }
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
