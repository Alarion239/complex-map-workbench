// Shipped scenes whose chain glides the pass by the cuts splits, on the published page, at the device pixel ratio the
// run sets (CMW_DPR: its dpr1 and dpr2 runs), on the desk and the phone:
// - #3728's strict rows on example SPLIT_EXAMPLE, whose last glide the pass splits: every frame held at SPLIT_U drew the
//   glide's polylines, and the row keyed on what the pass found. The keyed row's must-fail: the glide's polylines turned
//   off (__cmwGlideLines({ off })), every frame on the rest lines, the keyed row reads red (info 'keyed off').
// - Example 15's last glide (step 2, a formula read as a chain whose formula part has branch cuts and keeps the generic
//   zoom) across the first sub-step's end: held at u 1/3 - FILL_DU and at 1/3, outlines hidden, Paths off and the
//   page's chrome hidden, the share of the pane's pixels that change by more than FILL_LEVELS levels in some channel is
//   at most FILL_MAX (#3898). Info 'fill steps' has the same share between the frames held at FILL_US in turn.
// - The sweep, desk, dpr 1: every shipped example's glides, the pass's judged entries and splits (info 'shipped
//   examples, splits'); it reaches example SPLIT_EXAMPLE, and the pass ran on some glide (the control).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SPLIT_EXAMPLE = 10;
const SPLIT_U = [0.3, 0.325, 0.5, 0.7];
const EXAMPLE_MAX = 60;
// (the fill across u = 1/3: FILL_MAX, a share of the pane's pixels by device and dpr, is the share measured (info
// '<device> example 15, fill') plus FILL_MARGIN, an absolute 0.001; FILL_US, the held u of info 'fill steps')
const FILL_MARGIN = 0.001;
const FILL_DU = 1e-4, FILL_LEVELS = 40;
const FILL_MEASURED = { desk: { 1: 0.0023, 2: 0.0023 }, phone: { 1: 0.0051, 2: 0.0055 } };
const FILL_MAX = {};
for (const dev of Object.keys(FILL_MEASURED)) {
  FILL_MAX[dev] = {};
  for (const k of Object.keys(FILL_MEASURED[dev])) FILL_MAX[dev][k] = +(FILL_MEASURED[dev][k] + FILL_MARGIN).toFixed(4);
}
const FILL_US = [0.05, 0.1, 0.15, 0.2, 0.3, 0.31, 0.325, 0.33, 0.3325, 0.333];
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
const LINES = '__cmwLines().filter((l) => !l.id.startsWith("__"))';
// (the lines the sweep's go wait does not wait on, by example: example 11's line s28 never refines, so its wait ran
// out at 120 s (#4144); every other line of example 11 is waited on. The sweep's info 'keyed lines' reads each keyed
// line's state)
const REFINE_KEYED = { 11: ['s28'] };
const refinedBut = (ids) => `__cmwLines().every((l) => l.id.startsWith('__') || ${JSON.stringify(ids)}.includes(l.id) || (l.refined && l.current && !l.running))`;
const GLIDE_DONE = '!__cmwGlideLines().job && !__cmwGlideLines().left';
const DEVICES = [{ name: 'desk', w: 1200, h: 800, mobile: false }, { name: 'phone', w: 390, h: 844, mobile: true }];
const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
const CHROME = '#toastHost, .tip, [role=tooltip], .led, #hairL, #hairR, .viewstack';
const chrome = (on) => ev(`(() => { let s = document.getElementById('qaNoChrome');
  if (!s) { s = document.createElement('style'); s.id = 'qaNoChrome'; document.head.append(s); }
  s.textContent = ${on} ? '' : '${CHROME} { visibility: hidden !important }'; return 1; })()`);
// (the share of the pixels of two frames of one size whose change exceeds `levels` in some channel)
const changed = (a, b, levels) => {
  let n = 0;
  for (let i = 0; i < a.w * a.h; i++) {
    const j = i * a.ch;
    if (Math.abs(a.data[j] - b.data[j]) > levels || Math.abs(a.data[j + 1] - b.data[j + 1]) > levels
      || Math.abs(a.data[j + 2] - b.data[j + 2]) > levels) n++;
  }
  return n / (a.w * a.h);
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
// (Paths turned on or off by its toggle, and the frame drawn)
const pathsTo = async (on) => {
  await ev(`__cmwSteps().paths.on === ${on} || document.querySelector('#svStrip .sv-paths').click(), 1`);
  await settled({ max: 30000, until: `__cmwSteps().paths.on === ${on} && ${DRAWN}` });
};
// (a plain page, scope in; then example i loaded and its last plane drawn, its glides' polylines made; false: no such
// example)
const plainPage = async () => {
  await go(`http://localhost:${PORT}/test.html?ns=cutsc${Date.now()}&lang=en&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
};
const showExample = async (i) => {
  if (!await ev(`(() => { try { return __cmwExample(${i}) === true; } catch (e) { return false; } })()`)) return false;
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${REFINED} && ${DRAWN}` });
  await settled({ max: 180000, until: GLIDE_DONE });
  return true;
};
// (the sweep's example i: the glide polylines kept so far dropped first, so that the pass's entries read are example
// i's alone. An example of one plane has no glide, and its frame is never ready: no entries. The pass's entries, or
// false: no such example)
const sweepExample = async (i) => {
  await ev('__cmwGlideLines({ drop: true }), 1');
  if (!await ev(`(() => { try { return __cmwExample(${i}) === true; } catch (e) { return false; } })()`)) return false;
  if (await ev('__cmwSteps().planes.length') < 2) return [];
  await settled({ max: 60000, until: DRAWN });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  const skip = REFINE_KEYED[i] || [];
  await settled({ max: 120000, until: `!__cmwSteps().anim && ${refinedBut(skip)} && ${DRAWN}` });
  if (skip.length) info['keyed lines'] = Object.assign(info['keyed lines'] || {}, { [i]: await ev(`__cmwLines().filter((l) => ${JSON.stringify(skip)}.includes(l.id)).map((l) => ({ id: l.id, refined: l.refined, current: l.current, running: l.running }))`) });
  await settled({ max: 180000, until: GLIDE_DONE });
  return cutPass();
};
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  const ms = { t0: Date.now() }, lap = (k) => { ms[k] = Date.now() - ms.t0; };
  await plainPage();
  const dpr = await ev('devicePixelRatio');
  // (the glide of the example shown held at u, from its last plane x0: the outline checks of the frames before it
  // dropped unchecked, then those of the frames drawn there)
  const place = async (u, x0) => {
    await ev(`__cmwRept({ outlineM: 'drop' }), __cmwSteps({ x: ${x0 - 1 + u} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x0 - 1 + u}) < 1e-9 && ${DRAWN}` });
  };
  const hold = async (u, x0) => { await place(u, x0); return ev('__cmwRept({ outlineM: true })'); };
  // (example 15's fill: the frame held at u, outlines hidden, Paths off, the chrome hidden)
  const scene15 = await showExample(15), kx = await ev('__cmwSteps().x'), kbox = await ev(PANE);
  await pathsTo(false);
  await ev('__cmwHideStrokes(true), 1');
  await chrome(false);
  const fillAt = async (u) => { await place(u, kx); return img(kbox); };
  const before = await fillAt(1 / 3 - FILL_DU), at13 = await fillAt(1 / 3);
  const fill = changed(before, at13, FILL_LEVELS), steps = [];
  let prev = null;
  for (const u of FILL_US) {
    const im = await fillAt(u);
    if (prev) steps.push([u, +changed(prev, im, FILL_LEVELS).toFixed(4)]);
    prev = im;
  }
  await chrome(true);
  await ev('__cmwHideStrokes(false), 1');
  await pathsTo(true);
  lap('fill');
  const fillMax = (FILL_MAX[d.name] || {})[dpr];
  info[`${d.name} example 15, fill`] = { dpr, share: +fill.toFixed(4), max: fillMax, x: kx, px: [at13.w, at13.h] };
  info[`${d.name} example 15, fill steps`] = steps;
  ok(`example 15, ${d.name}: it loads`, scene15 && kx >= 1, { scene15, kx });
  ok(`example 15, ${d.name}, dpr ${dpr}: its last glide from u 1/3 - ${FILL_DU} to 1/3, outlines hidden and Paths off: `
    + `at most ${fillMax === undefined ? '(no measurement at this dpr)' : fillMax} of the pane's pixels change by more `
    + `than ${FILL_LEVELS} levels`, fillMax !== undefined && fill <= fillMax, info[`${d.name} example 15, fill`]);
  // (#3728, on the shipped scene: its glide held at SPLIT_U, the pass by the cuts having split its polylines)
  const scene = await showExample(SPLIT_EXAMPLE), sx = await ev('__cmwSteps().x'), srest = await ev(LINES);
  const sg = await cutPass(), smade = madeOf(sg), sheld = {};
  for (const u of SPLIT_U) sheld[u] = await hold(u, sx);
  const sframes = Object.values(sheld);
  info[`${d.name} example ${SPLIT_EXAMPLE}, the cut pass`] = { pass: sg.map((e) => ({ pts: e.pts, base: e.base, bend: e.bend })), held: sheld, rest: srest.map((l) => l.segs) };
  ok(`shipped example ${SPLIT_EXAMPLE}, ${d.name}: it loads`, scene && sx >= 1, { scene, sx });
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: every frame held in its last glide drew the glide's polylines, not the rest `
    + 'lines (#3728)', smade.length > 0 && sframes.every(glidesOf(smade)), { made: smade, segs: sframes.map((r) => r.map((x) => x.segs)) });
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: the pass by the cuts splits its glide's polylines`, sg.length > 0
    && sg.some((e) => e.bend.added > 0 && e.pts > e.base), sg.map((e) => e.bend));
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: every frame held in its last glide drew the lines the pass by the cuts left `
    + "it: the glide's polylines where it split them, else the rest lines (#3728)", splitsOf(sg) > 0 && keyed(sg, sframes, srest),
  { splits: splitsOf(sg), made: smade });
  // (the keyed row's must-fail: the glide's polylines turned off where the pass split them, every frame on the rest lines)
  await ev('__cmwGlideLines({ off: true }), 1');
  const offRows = [];
  for (const u of [0.325, 0.5]) offRows.push(await hold(u, sx));
  await ev('__cmwGlideLines({ off: false }), 1');
  lap('scene frames');
  info[`${d.name} keyed off`] = { keyedOn: keyed(sg, sframes, srest), keyedOff: keyed(sg, offRows, srest), off: offRows.map((r) => r.map((x) => x.segs)), rest: srest.map((l) => l.segs) };
  ok(`control: example ${SPLIT_EXAMPLE}, ${d.name}, the glide's polylines turned off: the row keyed on the pass by the `
    + 'cuts reads red', !keyed(sg, offRows, srest), offRows.map((r) => r.map((x) => x.segs)));
  info[`${d.name} ms`] = ms;
  // (the sweep: desk, dpr 1)
  if (d.name !== 'desk' || dpr !== 1) continue;
  await plainPage();
  const counts = [];
  for (let i = 0; i < EXAMPLE_MAX; i++) {
    const g = await sweepExample(i);
    if (!g) break;
    counts.push({ example: i, judged: g.length, splits: splitsOf(g) });
  }
  lap('sweep');
  info['shipped examples, splits'] = counts;
  ok(`shipped examples: the sweep reached example ${SPLIT_EXAMPLE}`, counts.length > SPLIT_EXAMPLE, counts);
  ok('control: the pass by the cuts ran on the glides of some shipped example (a chain step)', counts.some((c) => c.judged > 0), counts);
}
return { pass: !fails.length, fails, info };
