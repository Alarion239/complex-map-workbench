// Example 15's last glide (step 2, a formula read as a chain: its formula part, which has branch cuts, then exp, then a
// multiplication) plays the formula part on the straight line, not the generic zoom (Funcs, #3898). Its held frames
// there, outlines hidden and Paths off, are the same pixel for pixel as on a page whose part keeps the zoom (?partzoom)
// at KING_SAME, and at KING_EVENT they differ (the control); the frames at KING_EYES are saved, both ways, outlines shown.
// Paths is off in that A/B: the frames that stay bit for bit are the map's (outline, fill, sheets), and the paths
// t -> H_t(z) are chosen over the glide the page actually draws, whose first third the line changes, so from u = 1/3 on
// the choice may differ from ?partzoom's (the consultant's decision on #3898, comment 8069142164). Its control: held at
// u 0, where neither page draws a glide's path, with Paths on, the frames are the same. Paths has a row of its own,
// deterministic, that does not compare one page's choice with the other's: held at PATHS_U, the choice waited for (it is
// asynchronous, and DRAWN does not wait for it), each page keeps exactly the paths its own choice returns
// (__cmwPathsChoice); info 'paths' has each page's kept starts and counts, desk and phone, and the frames at PATHS_EYES
// are saved with Paths on, both ways. The sweep holds every glide of every shipped example at u 0.5 and judges Paths'
// kept starts and counts against the base's (test/fixtures/partzoom_paths_base.json), but example 15's last glide.
// #3728's strict rows (every held frame drew the glide's polylines where the pass by the cuts split them, and the pass
// splits them) are judged on a shipped scene: example SPLIT_EXAMPLE, whose glide the pass still splits on the plain page
// (the sweep's info 'shipped examples, splits' lists every example's). The keyed row's must-fail: the glide's polylines
// turned off (__cmwGlideLines({ off })), every frame on the rest lines, the row keyed on the pass reads red (info
// 'keyed off'). The A/B holds example 15's last glide against the page that keeps the formula part on the zoom.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SPLIT_EXAMPLE = 10;
const SPLIT_U = [0.3, 0.325, 0.5, 0.7];
const KING_EVENT = 0.3325;
const KING_SAME = [0, 1 / 3 + 2 ** -30, 0.5, 2 / 3, 0.9, 1];
const KING_EYES = [0.3, 0.32, 0.325, 0.3275, 0.33, 0.3325, 0.335];
const EXAMPLE_MAX = 60;
// (Paths judged on its own: held at PATHS_U, the frames between the glide's planes, where a glide path is drawn; saved at
// PATHS_EYES on both pages)
const PATHS_U = KING_SAME.filter((u) => u > 0 && u < 1);
const PATHS_EYES = PATHS_U.slice(0, 2);
// (the wait on the paths' choice, chosen: read every CHOICE_SLICE_MS; it fails after CHOICE_STILL_MS with no progress, or
// at CHOICE_BACKSTOP_MS in all)
const CHOICE_SLICE_MS = 1000, CHOICE_STILL_MS = 60000, CHOICE_BACKSTOP_MS = 300000;
const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
const REFINED = "__cmwLines().every((l) => l.id.startsWith('__') || (l.refined && l.current && !l.running))";
const LINES = '__cmwLines().filter((l) => !l.id.startsWith("__"))';
// (the lines the sweep's go wait does not wait on, by example: example 11's line s28 never refines, on the base as here, so
// its wait ran out at 120 s (issue to be filed); every other line of example 11 is waited on. The sweep's info
// 'keyed lines' reads each keyed line's state)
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
// (Paths turned on or off by its toggle, and the frame drawn)
const pathsTo = async (on) => {
  await ev(`__cmwSteps().paths.on === ${on} || document.querySelector('#svStrip .sv-paths').click(), 1`);
  await settled({ max: 30000, until: `__cmwSteps().paths.on === ${on} && ${DRAWN}` });
};
// (the paths' choice settled: Paths on, the frame on a glide whose paths it would draw (a source), no choice under way or
// armed (paths.pending), the frame drawn. The selection is then this source's (paths.ready), or none was asked for: a
// frame that draws no paths asks none (example 7's glide), and a row reads paths.ready. A precondition wait bounded by
// the choice's progress, not by a time alone: the choice is asynchronous and DRAWN does not wait for it. The wait runs
// on while the choice runs slices (paths.slices) or lands one (paths.chosen); it fails, naming the hook's state, after
// CHOICE_STILL_MS with neither, or at CHOICE_BACKSTOP_MS in all)
const CHOSEN = `(() => { const p = __cmwSteps().paths; return p.on && !!p.src && !p.pending; })() && ${DRAWN}`;
const chosen = async (what) => {
  const t0 = Date.now();
  let mark = '', since = t0;
  for (;;) {
    const r = await settled({ max: CHOICE_SLICE_MS, until: CHOSEN });
    if (r.ok) return { ok: true, ms: Date.now() - t0 };
    const p = await ev('__cmwSteps().paths'), m = JSON.stringify([p.chosen, p.slices]), now = Date.now();
    if (m !== mark) { mark = m; since = now; }
    const still = now - since >= CHOICE_STILL_MS;
    if (still || now - t0 >= CHOICE_BACKSTOP_MS) {
      fails.push({ name: `${what}: the paths' choice did not settle (${still ? 'no progress in ' + CHOICE_STILL_MS / 1000 + ' s' : 'progressing, but not settled by ' + CHOICE_BACKSTOP_MS / 1000 + ' s'})`, got: p });
      return { ok: false, ms: now - t0 };
    }
  }
};
// (a plain page, scope in, then example i loaded and its last plane drawn, its glides' polylines made; false: no such
// example. `partzoom` keeps example 15's formula part on the zoom)
const plainPage = async (partzoom) => {
  await go(`http://localhost:${PORT}/test.html?ns=pzoom${Date.now()}&lang=en&view=steps${partzoom ? '&partzoom' : ''}`);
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
const open15 = async (partzoom) => { await plainPage(partzoom); await showExample(15); };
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
// (the paths of every glide of the example on the page, glide k (planes k - 1 to k) held at u 0.5: Paths' kept starts
// once the choice has settled ({ k, src: false } for a glide with no paths, a d/dz step's; ready false: its frame asked
// for none; held false: the hold did not land, and x is where the thread went))
const glidePaths = async (what) => {
  const n = (await ev('__cmwSteps().planes.length')) - 1, out = [];
  for (let k = 1; k <= n; k++) {
    await ev(`__cmwRept({ outlineM: 'drop' }), __cmwSteps({ x: ${k - 0.5} }), 1`);
    const held = await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${k - 0.5}) < 1e-9 && ${DRAWN}` });
    if (!held.ok) { out.push({ k, held: false, x: await ev('__cmwSteps().x') }); continue; }
    if (!await ev('!!__cmwSteps().paths.src')) { out.push({ k, src: false }); continue; }
    await chosen(`${what}, glide ${k}`);
    const p = await ev('__cmwSteps().paths');
    out.push(p.ready ? { k, src: true, ready: true, kept: p.kept, keptZ: p.keptZ } : { k, src: true, ready: false });
  }
  return out;
};
// (Paths' kept starts of every shipped example's glides on the base, the integration head this branch merged
// (test/fixtures/README.md): the sweep's glidePaths, desk, keyed by example; and the same judged here: the counts equal and
// each start within PATHS_TOL (relative) of the base's, but for example 15's last glide, whose first third this branch
// changes on purpose)
const PATHS_BASE = JSON.parse(fs.readFileSync(DIR + '/../fixtures/partzoom_paths_base.json', 'utf8'));
const PATHS_TOL = 1e-9;
const samePaths = (a, b) => a.held !== false && b.held !== false && a.src === b.src && a.ready === b.ready && (!a.ready || (a.kept === b.kept && a.keptZ.length === b.keptZ.length
  && a.keptZ.every((z, j) => z.every((x, c) => Math.abs(x - b.keptZ[j][c]) <= PATHS_TOL * Math.max(1, Math.abs(x))))));
for (const d of DEVICES) {
  await view(d.w, d.h, false, d.mobile);
  const ms = { t0: Date.now() }, lap = (k) => { ms[k] = Date.now() - ms.t0; };
  await open15(false);
  const kx = await ev('__cmwSteps().x'), kbox = await ev(PANE);
  const place = async (u, x0 = kx) => {
    await ev(`__cmwRept({ outlineM: 'drop' }), __cmwSteps({ x: ${x0 - 1 + u} }), 1`);
    await settled({ max: 120000, until: `Math.abs(__cmwSteps().x - ${x0 - 1 + u}) < 1e-9 && ${DRAWN}` });
  };
  const hold = async (u, x0 = kx) => { await place(u, x0); return ev('__cmwRept({ outlineM: true })'); };
  const eyes = (tag, read) => async (u) => {
    const rows = read ? await hold(u) : await place(u);
    await chrome(false); await shot(`ex15-${d.name}-u${u}-${tag}`, kbox); await chrome(true);
    return rows;
  };
  // (the frame held at u, outlines hidden, with Paths off, or on with paths true)
  const frame = async (u, paths = false) => {
    await place(u);
    await ev('__cmwHideStrokes(true), 1');
    await pathsTo(paths);
    await chrome(false);
    const im = await img(kbox);
    await chrome(true);
    await ev('__cmwHideStrokes(false), 1');
    await pathsTo(true);
    return im;
  };
  // (Paths held at u on this page: the choice settled, the kept starts against the page's own choice made again, and at
  // PATHS_EYES the frame saved with Paths on, outlines shown)
  const pathsAt = (tag) => async (u) => {
    await place(u);
    const w = await chosen(`example 15, ${d.name}, ${tag} page, u ${+u.toFixed(4)}`);
    const p = await ev('__cmwSteps().paths'), c = await ev('__cmwPathsChoice()');
    if (PATHS_EYES.includes(u)) { await chrome(false); await shot(`ex15-${d.name}-u${+u.toFixed(4)}-paths-${tag}`, kbox); await chrome(true); }
    return { settled: w.ok, ms: w.ms, ready: p.ready, kept: p.kept, keptZ: p.keptZ, heads: p.heads, choice: c && c.keptZ,
      same: !!c && p.ready && p.kept === c.keptZ.length && JSON.stringify(p.keptZ) === JSON.stringify(c.keptZ) };
  };
  for (const u of KING_EYES) await eyes('line', false)(u);
  const lineIm = {};
  for (const u of [...KING_SAME, KING_EVENT]) lineIm[u] = await frame(u);
  const linePaths0 = await frame(0, true), paths = { line: {}, zoom: {} };
  for (const u of PATHS_U) paths.line[u] = await pathsAt('line')(u);
  lap('line frames');
  await open15(true);
  const zoomed = await ev('__cmwSteps().x');
  lap('zoom page');
  const same = {};
  for (const u of KING_SAME) same[u] = differ(lineIm[u], await frame(u));
  const event = differ(lineIm[KING_EVENT], await frame(KING_EVENT));
  const paths0 = differ(linePaths0, await frame(0, true));
  for (const u of PATHS_U) paths.zoom[u] = await pathsAt('zoom')(u);
  for (const u of KING_EYES) await eyes('zoom', false)(u);
  info[`${d.name} example 15, against the zoom`] = { same, event, paths0, x: [kx, zoomed] };
  info[`${d.name} example 15, paths`] = paths;
  ok(`example 15, ${d.name}: its last glide held at u ${KING_SAME.map((u) => +u.toFixed(4)).join(', ')}, outlines hidden and Paths off, is `
    + 'the same pixel for pixel as with its formula part on the zoom', zoomed === kx && KING_SAME.every((u) => same[u].n === 0), { same, x: [kx, zoomed] });
  ok(`control: example 15, ${d.name}: held at u ${KING_EVENT}, outlines hidden and Paths off, it differs from the zoom's frame`, event.n > 0, event);
  ok(`control: example 15, ${d.name}: held at u 0, outlines hidden and Paths on, it is the same pixel for pixel as with its formula `
    + 'part on the zoom', paths0.n === 0, paths0);
  ok(`example 15, ${d.name}: Paths held in its last glide at u ${PATHS_U.map((u) => +u.toFixed(4)).join(', ')}, on each page, its `
    + "choice settled, keeps exactly the paths the page's own choice returns", ['line', 'zoom'].every((pg) => PATHS_U.every((u) => paths[pg][u].settled && paths[pg][u].same)), paths);
  ok(`control: example 15, ${d.name}: Paths keeps some path on one of the two pages`, ['line', 'zoom'].some((pg) => PATHS_U.some((u) => paths[pg][u].kept > 0)), paths);
  // (#3728, on the shipped scene: its glide held at SPLIT_U, the pass by the cuts having split its polylines)
  await plainPage(false);
  const scene = await showExample(SPLIT_EXAMPLE), sx = await ev('__cmwSteps().x'), srest = await ev(LINES);
  const sg = await cutPass(), smade = madeOf(sg), sheld = {};
  for (const u of SPLIT_U) sheld[u] = await hold(u, sx);
  const sframes = Object.values(sheld);
  info[`${d.name} example ${SPLIT_EXAMPLE}, the cut pass`] = { pass: sg.map((e) => ({ pts: e.pts, base: e.base, bend: e.bend })), held: sheld, rest: srest.map((l) => l.segs) };
  ok(`shipped example ${SPLIT_EXAMPLE}, ${d.name}: it loads`, scene && sx >= 1, { scene, sx });
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: every frame held in its last glide drew the glide's polylines, not the rest lines (#3728)`,
    smade.length > 0 && sframes.every(glidesOf(smade)), { made: smade, segs: sframes.map((r) => r.map((x) => x.segs)) });
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: the pass by the cuts splits its glide's polylines`, sg.length > 0
    && sg.some((e) => e.bend.added > 0 && e.pts > e.base), sg.map((e) => e.bend));
  ok(`example ${SPLIT_EXAMPLE}, ${d.name}: every frame held in its last glide drew the lines the pass by the cuts left it: `
    + "the glide's polylines where it split them, else the rest lines (#3728)", splitsOf(sg) > 0 && keyed(sg, sframes, srest),
  { splits: splitsOf(sg), made: smade });
  // (the keyed row's must-fail: the glide's polylines turned off where the pass split them, every frame on the rest lines)
  await ev('__cmwGlideLines({ off: true }), 1');
  const offRows = [];
  for (const u of [0.325, 0.5]) offRows.push(await hold(u, sx));
  await ev('__cmwGlideLines({ off: false }), 1');
  lap('scene frames');
  info[`${d.name} example 15, ms`] = ms;
  info[`${d.name} keyed off`] = { keyedOn: keyed(sg, sframes, srest), keyedOff: keyed(sg, offRows, srest), off: offRows.map((r) => r.map((x) => x.segs)), rest: srest.map((l) => l.segs) };
  ok(`control: example ${SPLIT_EXAMPLE}, ${d.name}, the glide's polylines turned off: the row keyed on the pass by the cuts reads red`,
    !keyed(sg, offRows, srest), offRows.map((r) => r.map((x) => x.segs)));
  // (the shipped examples on the plain page: no glide of any splits its polylines in the pass by the cuts)
  if (d.name !== 'desk') continue;
  await plainPage(false);
  const counts = [], swept = {};
  for (let i = 0; i < EXAMPLE_MAX; i++) {
    const g = await sweepExample(i);
    if (!g) break;
    counts.push({ example: i, judged: g.length, splits: splitsOf(g) });
    swept[i] = await glidePaths(`shipped example ${i}`);
  }
  info['shipped examples, splits'] = counts;
  info['shipped examples, paths'] = swept;
  const moved = [], ex15Last = (PATHS_BASE.examples['15'] || []).length;
  for (const i of new Set([...Object.keys(swept), ...Object.keys(PATHS_BASE.examples)])) {
    const a = swept[i] || [], b = PATHS_BASE.examples[i] || [];
    if (a.length !== b.length) { moved.push({ example: +i, glides: [a.length, b.length] }); continue; }
    a.forEach((x, j) => { if (!(+i === 15 && x.k === ex15Last) && !samePaths(x, b[j])) moved.push({ example: +i, k: x.k, here: x, base: b[j] }); });
  }
  ok(`shipped examples, desk: Paths keeps the same paths (starts and counts) as on the base ${PATHS_BASE.base} in every glide `
    + "but example 15's last", moved.length === 0, moved);
  ok("control: the base's Paths keeps some path in a shipped example's glide",
    Object.values(PATHS_BASE.examples).some((gs) => gs.some((x) => x.src && x.kept > 0)), PATHS_BASE.base);
  ok(`shipped examples: the sweep reached example ${SPLIT_EXAMPLE}`, counts.length > SPLIT_EXAMPLE, counts);
  ok('control: the pass by the cuts ran on the glides of some shipped example (a chain step)', counts.some((c) => c.judged > 0), counts);
}
return { pass: !fails.length, fails, info };
