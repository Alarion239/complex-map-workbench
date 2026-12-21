// The globe's and the Landscape's colours at float32's two ends (#3452, #3341): their colour programs (the globe's sphereP and its
// carried colour carryG; the Landscape's land, its floor and its carried colour landCarry) are colour evaluations, so CX_KEEP is defined
// in them (colourFs) and a power whose float32 value underflows or overflows keeps its argument (KEEP_FNS's stand-in, |w| held at 1e-35
// and 2.9e38): the colour is F's hue there, not the colour of 0 or infinity's grey. The steps view, 866 × 638 px of the left pane, the
// Tiles colouring, on the Sphere and on the Landscape, at each end:
// - the bottom, F = (1e-5 z)^12 (|F| under 1e-38 for |z| under 68: the whole pane's plane, the globe's southern 178 degrees), and the
//   top, F = (1e5 z)^12 (|F| over 3e38 for |z| over 0.016);
// - own: plane z coloured from w1 = F, at rest (the colour programs sphereP; land and floor);
// - carried: plane z coloured from w2 over the steps z + 0.01 sin z (which has no inverse plan, so the glide's colour is carried on
//   the mesh, carryG and landCarry, not by the inverse pass) and F, the glide from z to w1 frozen at 0.5 on its moving path (a glide
//   clock of 1e-6 ms a frame, the motion's time set to half its length).
// Each frame, read once the page has drawn it (settled on its programs linked and warm and no frame pending):
// - the cap is drawn in colour: at least BAR's cap of the pane's pixels (the Landscape's: its relief's, __cmwLandRelief's cover) have a
//   chroma over 30 levels (the top end without the kept
//   argument draws infinity's grey there);
// - its hue is F's, not one colour: the commonest of 36 hue bins of 10 degrees holds at most BAR's top of those pixels (the bottom end
//   without the kept argument draws the colour of 0, one hue);
// - on the Landscape the relief is drawn: at least BAR's relief of its pixels (at the top most of it leaves the box);
// - and it is not infinity's grey: at most BAR's grey of the pixels within 3 levels of #F5F5F5 (the top end without the kept argument);
// - the frame is the program's under test: the draws since the tap was set took it (GLR.tapUse), sphereP; carryG; land, floor and
//   landCarry.
// The Landscape's sheet programs (landSheet; landSheetC, its variant clipped at the box for linear heights) at the bottom end (#3882):
// F = z^60 / √z, whose two sheets (±) stay apart at sheetUniq's probe points (|F| over 1e-6 there; sheets within 1e-9 of each other
// are one), with All sheets, plane z coloured from F, the view s 3000 so that the whole pane lies within |z| under 0.14 (|F| under 1e-38
// for |z| under 0.235; the kept stand-in, 1e-35 over √z, stays finite), at heights log and re: the frame's draws took landSheet (and
// landSheetC at re), its relief is drawn and its colour is F's (the rows above, by the sheets' own bars, SHEET_BAR).
// Not judged: the sheet programs at the top end. With the pane all over |F| = 3e38 (centre z = 6, s 400) the sheets' relief leaves
// every box (13, 15 and 0 px of relief at heights log, abs and re, the same with the kept argument and without it): no colour of
// theirs there is drawn. It is returned in noCheck, with that measured reason.
// The colour rows are judged on llvmpipe or a renderer name that cannot be read; elsewhere they are returned in noCheck with the name.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (the share rule's bars over six head runs on llvmpipe, by frame `surface end kind`: cap and relief the more the better, top (the
// commonest hue bin) and grey the less)
// (the sheets' rows, the same rule over six head runs, by height; each reading the same in all six: log cap 0.9914, top 0.0544,
// relief 54432; re cap 0.991, top 0.0559, relief 52853)
const SHEET_BAR = { log: { cap: 0.4957, top: 0.1088, relief: 27216 }, re: { cap: 0.4955, top: 0.1118, relief: 26427 } };
const BAR = {
  'sphere bottom own': { cap: 0.191, top: 0.1212, grey: 0.00014 }, 'sphere bottom carried': { cap: 0.1919, top: 0.1224, grey: 0.00014 },
  'sphere top own': { cap: 0.191, top: 0.1212, grey: 0.00014 }, 'sphere top carried': { cap: 0.1919, top: 0.1224, grey: 0.00014 },
  'land bottom own': { cap: 0.4953, top: 0.113, grey: 0, relief: 27216 }, 'land bottom carried': { cap: 0.4952, top: 0.1126, grey: 0, relief: 27280 },
  'land top own': { cap: 0.2891, top: 0.1034, grey: 0, relief: 602 }, 'land top carried': { cap: 0.4534, top: 0.1224, grey: 0, relief: 397 },
};
const EXPR = { bottom: '(0.00001z)^{12}', top: '(100000z)^{12}' };
const PROGS = { sphere: { own: ['sphereP'], carried: ['carryG'] }, land: { own: ['land', 'floor'], carried: ['landCarry'] } };
const RDY = "typeof __cmwSteps === 'function' && __cmwSteps().ready.ready && GLR.pendingLinks === 0";
// the left pane's pixels (the Landscape's: the relief's own, __cmwLandRelief's cover, not the floor's print or the plate): their share
// with a chroma over 30 levels, the commonest 10-degree hue bin's share of those, and the share of infinity's grey (#F5F5F5, within 3
// levels)
const STATS = (relief) => `(() => { const c = document.getElementById('canvasL'), W = c.width, H = c.height, d = c.getContext('2d').getImageData(0, 0, W, H).data;
  const cov = ${relief} ? window.__cmwLandRelief.cov : null;
  let chrom = 0, all = 0, grey = 0; const hb = new Array(36).fill(0);
  for (let i = 0; i < d.length; i += 4) {
    if (cov && !cov[i >> 2]) continue;
    all++;
    const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mn >= 242 && mx <= 248) grey++;
    if (mx - mn <= 30) continue;
    chrom++;
    const h = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4;
    hb[Math.floor(((h * 60 + 360) % 360) / 10)]++;
  }
  return { W, H, all, grey: +(grey / Math.max(1, all)).toFixed(5), cap: +(chrom / Math.max(1, all)).toFixed(4), topHue: chrom ? +(Math.max(...hb) / chrom).toFixed(4) : 1 }; })()`;
// the frame's statistics once the page has drawn it: the Landscape's relief cover taken first (it draws the frame again), then the
// wait on the frame's own state (its programs linked and warm, no frame pending: settled's until and pane checks; a frozen glide's
// frame stays moving, so its wait leaves the pane checks out); null if the wait runs out
const frameStats = async (relief, panes) => {
  if (relief) await ev('__cmwLandRelief(), 1');
  const w = await settled({ max: 60000, panes, until: RDY });
  return w.ok ? ev(STATS(relief)) : null;
};
// (the renderer that draws the frames: the app's own context, GLR.gl)
const RENDERER = "(() => { const g = window.GLR && GLR.gl, e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL) || '') : ''; })()";
await view(1200, 800, false, false);
let renderer = null, judged = true;
const judge = (tag, key, surf, kind, r) => {
  ok(`${tag}: the frame's draws took ${PROGS[surf][kind].join(', ')}`, !!r.progs && PROGS[surf][kind].every((p) => r.progs.includes(p)), r);
  if (!r.stats) { ok(`${tag}: the frame comes to rest`, false, r); return; }
  if (judged) {
    const b = BAR[key] || { cap: 1, top: 0, grey: 0, relief: Infinity };
    if (surf === 'land') ok(`${tag}: the relief is drawn, at least ${b.relief} of its pixels`, r.stats.all >= b.relief, r);
    ok(`${tag}: the cap is drawn in colour, at least ${b.cap} of the pixels with a chroma over 30`, r.stats.cap >= b.cap, r);
    ok(`${tag}: its hue is F's, the commonest 10-degree hue bin at most ${b.top} of the coloured pixels`, r.stats.topHue <= b.top, r);
    ok(`${tag}: no cap of infinity's grey, at most ${b.grey} of the pixels within 3 levels of #F5F5F5`, r.stats.grey <= b.grey, r);
  } else noCheck.push(`${tag}: cap ${r.stats.cap}, top hue ${r.stats.topHue}, not judged (${renderer})`);
};
for (const surf of ['sphere', 'land']) for (const end of ['bottom', 'top']) for (const kind of ['own', 'carried']) {
  const carried = kind === 'carried', ns = 'keepgl' + Date.now();
  const steps = (carried ? [{ type: 'custom', params: { expr: 'z+0.01\\sin(z)', cut: 180 }, on: true }] : []).concat([{ type: 'custom', params: { expr: EXPR[end], cut: 180 }, on: true }]);
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, steps, shapes: [], nextId: 50, sv: { at: 0, T: carried ? 2 : 1, scope: 'all', surf } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  const up = await settled({ max: 60000, until: RDY });
  const tag = `${surf === 'sphere' ? 'Sphere' : 'Landscape'}, ${end} (${EXPR[end]}), ${carried ? 'the colour carried in the glide frozen at 0.5' : 'own colour at rest'}`;
  if (!carried) {
    await ev('GLR.tapUse(true), __cmwSteps({ bare: false }), 1');
    await settled({ max: 20000, until: RDY });
  } else {
    await ev('GLR.tapUse(true), __cmwSteps({ clock: 1e-6 }), __cmwSteps({ go: 1 }), 1');
    await settled({ max: 20000, panes: false, until: '!!__cmwSteps().anim' });
    await ev('(() => { const A = __cmwSteps().anim; if (A) A.el = 0.5 * A.ms; return 1; })()');
    await settled({ max: 60000, panes: false, until: 'GLR.pendingLinks === 0' });
  }
  if (renderer === null) { renderer = String(await ev(RENDERER)); info.renderer = renderer; judged = !renderer || /llvmpipe/.test(renderer); }
  const stats = await frameStats(surf === 'land', !carried);
  const r = info[`${surf} ${end} ${kind}`] = { up: up.ok, stats, progs: await ev('GLR.tapUse(false)'), x: await ev('__cmwSvX()') };
  if (!ok(`${tag}: the page comes up ready`, up.ok, r)) continue;
  if (carried) ok(`${tag}: the glide is held mid-way, on its moving path`, Math.abs(r.x - 0.5) < 0.01 && !!(await ev('!!__cmwSteps().anim')), r);
  judge(tag, `${surf} ${end} ${kind}`, surf, kind, r);
  if (carried) await ev('__cmwSteps({ clock: null }), 1');
}
// the sheet programs at the bottom end, z^60 / √z on All sheets
for (const height of ['log', 're']) {
  const ns = 'keepsh' + Date.now(), want = height === 're' ? ['landSheet', 'landSheetC'] : ['landSheet'];
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, sheets: true, height, steps: [{ type: 'custom', params: { expr: '\\frac{z^{60}}{\\sqrt{z}}', cut: 180 }, on: true }], shapes: [], nextId: 50, srcView: { cx: 0, cy: 0, s: 3000 }, sv: { at: 0, T: 1, scope: 'all', surf: 'land' } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  const up = await settled({ max: 60000, until: RDY });
  await ev('GLR.tapUse(true), __cmwSteps({ bare: false }), 1');
  await settled({ max: 30000, until: RDY });
  const stats = await frameStats(true, true);
  const r = info[`sheets bottom ${height}`] = { up: up.ok, stats, progs: await ev('GLR.tapUse(false)') };
  const tag = `Landscape, All sheets, bottom (z^60 / √z), heights ${height}`;
  if (!ok(`${tag}: the page comes up ready`, up.ok, r)) continue;
  if (!ok(`${tag}: the frame's draws took ${want.join(', ')}`, !!r.progs && want.every((p) => r.progs.includes(p)), r)) continue;
  if (!stats) { ok(`${tag}: the frame comes to rest`, false, r); continue; }
  const b = SHEET_BAR[height];
  if (!judged) { noCheck.push(`${tag}: relief ${stats.all}, cap ${stats.cap}, top hue ${stats.topHue}, not judged (${renderer})`); continue; }
  ok(`${tag}: the relief is drawn, at least ${b.relief} of its pixels`, stats.all >= b.relief, r);
  ok(`${tag}: the relief is drawn in colour, at least ${b.cap} of its pixels with a chroma over 30`, stats.cap >= b.cap, r);
  ok(`${tag}: its hue is F's, the commonest 10-degree hue bin at most ${b.top} of the coloured pixels`, stats.topHue <= b.top, r);
}
noCheck.push('the Landscape\'s sheet programs at the top end: their relief leaves every box at |F| over 3e38 (13, 15 and 0 px at heights log, abs and re, with the kept argument and without it), so no colour of theirs is drawn, not judged');
return { pass: fails.length === 0, fails, noCheck, info };
