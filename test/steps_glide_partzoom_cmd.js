// Example 15's last glide (step 2, a formula read as a chain: its formula part, which has branch cuts, then exp, then a
// multiplication) plays the formula part on the straight line, not the generic zoom (Funcs, #3898). Its held frames
// there, outlines hidden, are the same pixel for pixel as on a page whose part keeps the zoom (?partzoom) at
// KING_SAME, and at KING_EVENT they differ (the control); the frames at KING_EYES are saved, both ways, outlines shown.
// THESE ROWS REST ON A TEST-BUILT SCENE: no shipped glide splits its polylines in the pass by the cuts any more, so
// #3728's strict rows (every held frame drew the glide's polylines, and the pass splits them) are judged on the page
// that ?partzoom builds (Funcs' TEST-HOOK, dropped from the published page), not on a scene a user can reach. The
// sweep at the end counts the splits the pass by the cuts made over every shipped example's glides on the plain page
// (info 'shipped examples, splits'): a row holds it at none, so a shipped glide that splits again fails it, and
// #3728's rows then move to that scene. The keyed row's must-fail: the glide's polylines turned off
// (__cmwGlideLines({ off })), every frame on the rest lines, the row keyed on the pass reads red (info 'keyed off').
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const KING_EVENT = 0.3325;
const KING_SAME = [0, 1 / 3 + 2 ** -30, 0.5, 2 / 3, 0.9, 1];
const KING_EYES = [0.3, 0.32, 0.325, 0.3275, 0.33, 0.3325, 0.335];
const EXAMPLE_MAX = 60;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
const LINES = '__cmwLines().filter((l) => !l.id.startsWith("__"))';
const GLIDE_DONE = '!__cmwGlideLines().job && !__cmwGlideLines().left';
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
const CHROME = '#toastHost, .tip, [role=tooltip], .led, #hairL, #hairR, .viewstack';
const chrome = (on) => ev(`(() => { let s = document.getElementById('qaNoChrome');
  if (!s) { s = document.createElement('style'); s.id = 'qaNoChrome'; document.head.append(s); }
  s.textContent = ${on} ? '' : '${CHROME} { visibility: hidden !important }'; return 1; })()`);
const differ = (a, b) => {
  let n = 0;
  const bb = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = (y * a.w + x) * a.ch;
    if (a.data[i] === b.data[i] && a.data[i + 1] === b.data[i + 1] && a.data[i + 2] === b.data[i + 2]) continue;
    n++; bb[0] = Math.min(bb[0], x); bb[1] = Math.min(bb[1], y); bb[2] = Math.max(bb[2], x); bb[3] = Math.max(bb[3], y);
  }
  return { n, bb: n ? bb : null };
};
// (the glide's polylines: its entries the pass by the cuts judged (bend.cutMaps), their splits (bend.added) and the
// points of those that took any. A frame drew them where its segments are those points less its polylines' count, at
// most 4, and the rest lines where its segments are theirs. #3728, keyed on what the pass found: with splits, every
// frame draws the glide's polylines; with none, the glide keeps none and its frames draw the rest lines)
const cutPass = async () => (await ev('__cmwGlideLines()')).kept.filter((e) => e && e.bend && e.bend.cutMaps !== undefined);
const splitsOf = (g) => g.reduce((t, e) => t + e.bend.added, 0);
const madeOf = (g) => g.filter((e) => e.bend.added > 0).map((e) => e.pts);
const glidesOf = (pm) => (rows) => rows.length > 0 && rows.every((r) => pm.some((pts) => pts - r.segs >= 1 && pts - r.segs <= 4));
const restOf = (lines) => (rows) => rows.length > 0 && rows.every((r) => lines.some((l) => l.segs === r.segs));
const keyed = (g, frames, lines) => (splitsOf(g) > 0
  ? madeOf(g).length > 0 && frames.every(glidesOf(madeOf(g))) : frames.every(restOf(lines)));
// (example 15 loaded on a page, its last plane drawn, its glides' polylines made; `partzoom` keeps the part on the zoom)
const open15 = async (partzoom) => {
  await go(`http://localhost:${PORT}/test.html?ns=pzoom${Date.now()}&lang=en&view=steps${partzoom ? '&partzoom' : ''}`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
  await ev('__cmwExample(15), 1');
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  await settled({ max: 180000, until: GLIDE_DONE });
};
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  const ms = { t0: Date.now() }, lap = (k) => { ms[k] = Date.now() - ms.t0; };
  await open15(false);
  const kx = await ev('__cmwSteps().x'), kbox = await ev(PANE);
  const place = async (u) => {
    await ev(`__cmwRept({ outlineM: 'drop' }), __cmwSteps({ x: ${kx - 1 + u} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${kx - 1 + u}) < 1e-9 && ${DRAWN}` });
  };
  const hold = async (u) => { await place(u); return ev('__cmwRept({ outlineM: true })'); };
  const eyes = (tag, read) => async (u) => {
    const rows = read ? await hold(u) : await place(u);
    await chrome(false); await shot(`ex15-${d.name}-u${u}-${tag}`, kbox); await chrome(true);
    return rows;
  };
  const frame = async (u) => {
    await place(u);
    await ev('__cmwHideStrokes(true), 1');
    await settled({ max: 30000, until: DRAWN });
    await chrome(false);
    const im = await img(kbox);
    await chrome(true);
    await ev('__cmwHideStrokes(false), 1');
    return im;
  };
  for (const u of KING_EYES) await eyes('line', false)(u);
  const lineIm = {};
  for (const u of [...KING_SAME, KING_EVENT]) lineIm[u] = await frame(u);
  const lineKg = await cutPass();
  lap('line frames');
  await open15(true);
  const zrest = await ev(LINES), zoomed = await ev('__cmwSteps().x');
  lap('zoom page');
  const same = {};
  for (const u of KING_SAME) same[u] = differ(lineIm[u], await frame(u));
  const event = differ(lineIm[KING_EVENT], await frame(KING_EVENT));
  const zheld = {};
  for (const u of KING_EYES) zheld[u] = await eyes('zoom', true)(u);
  info[`${d.name} example 15, against the zoom`] = { same, event, x: [kx, zoomed] };
  ok(`example 15, ${d.name}: its last glide held at u ${KING_SAME.map((u) => +u.toFixed(4)).join(', ')}, outlines hidden, is the `
    + 'same pixel for pixel as with its formula part on the zoom', zoomed === kx && KING_SAME.every((u) => same[u].n === 0), { same, x: [kx, zoomed] });
  ok(`control: example 15, ${d.name}: held at u ${KING_EVENT}, outlines hidden, it differs from the zoom's frame`, event.n > 0, event);
  // (#3728, on the page whose formula part keeps the zoom: its glide held at KING_EYES)
  const zg = await cutPass(), zmade = madeOf(zg), zframes = Object.values(zheld);
  info[`${d.name} example 15 on the zoom, the cut pass`] = { pass: zg.map((e) => ({ pts: e.pts, base: e.base, bend: e.bend })), held: zheld, plainSplits: splitsOf(lineKg) };
  ok(`example 15, ${d.name}, on the zoom's page: every frame held in its last glide drew the glide's polylines, not the rest lines (#3728)`,
    zmade.length > 0 && zframes.every(glidesOf(zmade)), { made: zmade, segs: zframes.map((r) => r.map((x) => x.segs)) });
  ok(`example 15, ${d.name}, on the zoom's page: the pass by the cuts splits its glide's polylines`, zg.length > 0
    && zg.some((e) => e.bend.added > 0 && e.pts > e.base), zg.map((e) => e.bend));
  ok(`example 15, ${d.name}, its formula part on the zoom: every frame held in its last glide drew the lines the pass by `
    + "the cuts left it: the glide's polylines where it split them, else the rest lines (#3728)", splitsOf(zg) > 0 && keyed(zg, zframes, zrest),
  { splits: splitsOf(zg), made: zmade });
  // (the keyed row's must-fail: the glide's polylines turned off where the pass split them, every frame on the rest lines)
  await ev('__cmwGlideLines({ off: true }), 1');
  const offRows = [];
  for (const u of [0.3275, 0.33]) offRows.push(await hold(u));
  await ev('__cmwGlideLines({ off: false }), 1');
  lap('zoom frames');
  info[`${d.name} example 15, ms`] = ms;
  info[`${d.name} keyed off`] = { keyedOn: keyed(zg, zframes, zrest), keyedOff: keyed(zg, offRows, zrest), off: offRows.map((r) => r.map((x) => x.segs)), rest: zrest.map((l) => l.segs) };
  ok(`control: example 15, ${d.name}, its formula part on the zoom, the glide's polylines turned off: the row keyed on the `
    + 'pass by the cuts reads red', !keyed(zg, offRows, zrest), offRows.map((r) => r.map((x) => x.segs)));
  // (the shipped examples on the plain page: no glide of any splits its polylines in the pass by the cuts)
  if (d.name !== 'desk') continue;
  await go(`http://localhost:${PORT}/test.html?ns=pzoom${Date.now()}&lang=en&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
  const counts = [];
  for (let i = 0; i < EXAMPLE_MAX; i++) {
    if (!await ev(`(() => { try { return __cmwExample(${i}) === true; } catch (e) { return false; } })()`)) break;
    await settled({ max: 60000, until: DRAWN });
    await ev('__cmwSteps({ go: 99, now: true }), 1');
    await settled({ max: 180000, until: `!__cmwSteps().anim && ${DRAWN}` });
    await settled({ max: 180000, until: GLIDE_DONE });
    const g = await cutPass();
    counts.push({ example: i, judged: g.length, splits: splitsOf(g) });
  }
  info['shipped examples, splits'] = counts;
  ok('no shipped example\'s glide splits its polylines in the pass by the cuts (the zoom\'s page is the only scene that does)',
    counts.length >= 16 && counts.every((c) => c.splits === 0), counts);
  ok('control: the pass by the cuts ran on the glides of some shipped example (a chain step)', counts.some((c) => c.judged > 0), counts);
}
return { pass: !fails.length, fails, info };
