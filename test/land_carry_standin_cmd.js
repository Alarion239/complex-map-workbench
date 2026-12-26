// The carried Landscape's stand-in (#2411): plane w₂ past the colour plane T, at rest, while its programs
// (landCarryTF and landCarry) link, on a cold load with ?glhold (which keeps every chain program's link pending, GLR.holdLinks),
// in the steps view: z → z²+1 → exp, T = w₁, the Landscape of plane w₂, Everywhere. The carried frame is plane w₁'s points
// moved by exp (the glide's map from plane s = T), each at its height and colour in T, which are w₁'s own:
// - a job in the stand-in engine (standInOf) evaluates plane s's grid over its box, and ends with a level done (its nodes held:
//   __cmwStandIn, carry: true);
// - each node of it holds the place of its point (q: exp of the point) and its value in the height plane (w: the point itself, the
//   stages (s, T] being none), read against the box's point and exp, not against the app's own evaluators;
// - the plane's own Landscape (T = w₁: its stand-in is #2108's) has no carried job (control);
// - the draw (landCarryS: the grid's places, heights and values from the CPU, no chain): the frame draws the carried relief while the
//   programs link (more of the pane unlike its corner than the plate alone, still pending); with the plane's own programs (landTF and
//   land) linked and only the carried ones held, the order a cold load really has, it still draws; its normals pass runs with uGap -1; from the release to the GPU
//   picture no frame shows the plate alone; and the stand-in is the GPU picture's: the unlike and colour shares of the pane are near
//   its, and at most DIFF_FRAC of its 16 px blocks' mean colours differ by more than 40 levels (test/lib/standin_kit.js);
// - with the heights Re F and Im F, where the carried step rule reads the chain's cuts, it draws with no page exception;
// - where the carry's places fold (z² then z + 1, w₂ carried from z: z and -z land on one place at one height, with colours
//   a half turn apart), the sheet key orders the two sheets as the GPU picture's does: of the pixels both frames colour (a
//   channel spread over 40), at most FLECK_FRAC differ by more than FLECK_LEVELS levels (the three channels' sum), where the
//   two sheets fighting for each triangle left flecks of the far sheet's colour across the relief.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const TOL = 1e-4, MIN_NODES = 33 * 33, PLATE_UNLIKE = 0.3, NEAR = 0.1, DIFF_FRAC = 0.05, FLECK_FRAC = 0.002, FLECK_LEVELS = 120;
const K = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'standin_kit.js'), 'utf8'));
const loaded = "typeof __cmwSteps === 'function' && !!window.GLR";
const run = async (at, tag, extra = {}) => {
  await view(1200, 800, false, false);
  const ns = 'lcs' + tag + Date.now();
  await seed(ns, { steps: [{ type: 'custom', params: { expr: 'z^2+1', cut: 180 }, on: true }, { type: 'exp', params: {}, on: true }],
    shapes: [{ kind: 'disc', c: [0, 0], r: 1, id: 's1' }], sv: { at, T: 1, scope: 'all', surf: 'land' }, ...extra });
  if (!(await go(`http://localhost:${PORT}/test.html?ns=${ns}&glhold&view=steps`))) throw new Error('no load event');
  await settled({ max: 30000, panes: false, until: loaded });
};
await run(2, 'w2');
const w = await settled({ only: true, max: 60000, panes: false, until: K.STANDIN_ENDED('carry') });
const si = await ev('__cmwStandIn()'), cs = await ev('typeof __cmwCarryStandIn === "function" ? __cmwCarryStandIn(9) : null');
info.w2 = { wait: w, standIn: si, nodes: cs ? cs.nodes.length : null, box: cs ? cs.box : null };
ok('plane w₂ past T: a carried job runs over the box grid and ends with a level done kept (the job ended, its nodes held)', w.ok && !!si && si.carry && si.land && si.nodes >= MIN_NODES && (si.end === 'done' || si.end === 'budget'), info.w2);
if (cs) {
  const { box } = cs, bad = [];
  for (const n of cs.nodes) {
    const px = box.x0 + (box.x1 - box.x0) * n.fx, py = box.y0 + (box.y1 - box.y0) * n.fy, e = Math.exp(px);
    const qx = e * Math.cos(py), qy = e * Math.sin(py), sc = 1 + Math.hypot(qx, qy);
    if (Math.hypot(n.w[0] - px, n.w[1] - py) > TOL * (1 + Math.hypot(px, py)) || Math.hypot(n.q[0] - qx, n.q[1] - qy) > TOL * sc) bad.push({ fx: n.fx, fy: n.fy, w: n.w, q: n.q, want: [qx, qy] });
  }
  info.w2.bad = bad.slice(0, 4);
  ok('plane w₂ past T: each node holds its place (exp of the point) and its value (the point itself) of plane w₁', bad.length === 0 && cs.nodes.length === 81, { bad: bad.slice(0, 4), nodes: cs.nodes.length });
} else ok('plane w₂ past T: the carried job has a grid to read', false, info.w2);
// the draw: the relief of the carried frame from the job's grid while the programs link, then the GPU picture
await settled({ only: true, max: 20000, panes: false, until: '__cmwLandStandIn()' });
const held = await K.look();
info.w2.held = { drawn: await ev('__cmwLandStandIn()'), carried: await ev('__cmwLandCarryStand()'), unlike: +held.unlike.toFixed(3), hue: +held.hue.toFixed(3), pending: await ev('GLR.frameStatus().pending') };
ok(`plane w₂ past T: the frame draws the carried stand-in's relief (more of the pane unlike the plate than ${PLATE_UNLIKE}), still pending`, info.w2.held.drawn && info.w2.held.carried && held.unlike > PLATE_UNLIKE && info.w2.held.pending === true, info.w2.held);
// the stand-in's normals are the carried frame's box grid's, with no copies' strip: landCarryNrm's uGap is -1 (left unset it reads 0,
// which makes the normals one-sided at the grid's columns 0 and 1)
info.w2.gap = await ev('GLR.carryStandGap()');
ok('plane w₂ past T: the stand-in\'s normals pass runs with uGap -1 (no copies\' strip), not one-sided at the first columns', info.w2.gap === -1, info.w2.gap);
// the order a cold load really has: the plane's own programs (landTF and land) link first, the carried ones still pending: the
// carried stand-in still draws (plane w₁'s unmoved surface does not stand in for it). The wait is on that state: the plane's
// own programs (landTF, land and floor) linked, and a Landscape frame drawn after the app was told so (GLR.onReady for the
// main chain, which asks the panes for a frame: the first call that finds them linked, __lcsOwnAt, against the pane's status
// time, __cmwPaneStatus('L').t). Not on GLR.frameStatus(): the Landscape's frame reads pending while the carried programs
// link, and the status is the last GL frame's, which may be another draw's (the steps view's warm draws, svWarmCarry's,
// begin frames of their own in idle moments)
const OWN = ['landTF', 'land', 'floor'];
const ownProgs = `GLR.landProgs().filter((x) => ${JSON.stringify(OWN)}.includes(x.split('|')[0]))`;
const ownLinked = `${JSON.stringify(OWN)}.every((n) => { const p = ${ownProgs}.filter((x) => x.split('|')[0] === n); return p.length > 0 && p.every((x) => / ready$/.test(x)); })`;
await ev(`(() => {
  const f = window.__lcsOnReady = GLR.onReady;
  window.__lcsOwnAt = null;
  GLR.onReady = (w) => { if (window.__lcsOwnAt === null && (!w || w.main) && ${ownLinked}) window.__lcsOwnAt = performance.now(); return f(w); };
  GLR.holdLinks(true, ['landCarryTF', 'landCarry', 'landCarryPlace', 'landCarryPlaceS']);
  return 1;
})()`);
const linked = await settled({ only: true, max: 20000, panes: false, until: `${ownLinked} && window.__lcsOwnAt !== null && window.__lcsOwnAt < __cmwPaneStatus('L').t` });
await ev('GLR.onReady = window.__lcsOnReady, 1');
// (a wait that ran out says what was still pending: the plane's own programs, the frame's status, the programs not yet linked,
// and when the app was told the own programs had linked against the Landscape pane's last frame)
info.w2.own = { wait: linked, carryStand: await ev('__cmwLandCarryStand()'), standIn: await ev('__cmwLandStandIn()'), carriedPending: await ev("GLR.landProgs().some((x) => /^landCarryTF\\|.* pending$/.test(x))") };
if (!linked.ok) info.w2.own.left = { own: await evJson(`JSON.stringify(${ownProgs})`), status: await evJson('JSON.stringify(GLR.frameStatus())'), pending: await evJson("JSON.stringify(GLR.landProgs().filter((x) => /pending/.test(x)))"), ownAt: await ev('window.__lcsOwnAt'), paneT: await ev("(__cmwPaneStatus('L') || {}).t") };
ok('plane w₂ past T: with the plane\'s own programs linked and the carried ones still pending, the carried stand-in still draws', linked.ok && info.w2.own.carryStand === true && info.w2.own.carriedPending === true, info.w2.own);
const rel = await K.release();
info.w2.release = { wait: rel.wait, frames: rel.frames, worstUnlike: rel.worstUnlike === null ? null : +rel.worstUnlike.toFixed(3) };
ok(`plane w₂ past T: from the release to the GPU picture no frame shows the plate alone (every frame's unlike share over ${PLATE_UNLIKE})`, !!rel.frames && rel.worstUnlike > PLATE_UNLIKE, info.w2.release);
const fin = await settled({ max: 30000 });
const after = await K.look();
info.w2.final = { wait: fin, unlike: +after.unlike.toFixed(3), hue: +after.hue.toFixed(3), apart: +K.apart(held, after).toFixed(3) };
ok(`plane w₂ past T: the stand-in's unlike and colour shares are near the GPU picture's (within ${NEAR})`, fin.ok && Math.abs(held.unlike - after.unlike) <= NEAR && Math.abs(held.hue - after.hue) <= NEAR, info.w2.final);
ok(`plane w₂ past T: the stand-in is the GPU picture's: at most ${DIFF_FRAC * 100} % of the ${K.BLOCK} px blocks differ by more than ${K.LEVELS} levels`, fin.ok && K.apart(held, after) <= DIFF_FRAC, info.w2.final);
// the heights Re F and Im F, where the carried step rule reads the chain's cuts (carryStep): the stand-in draws, with no page exception
for (const h of ['re', 'im']) {
  await run(2, 'w2' + h, { height: h });
  await settled({ only: true, max: 60000, panes: false, until: K.STANDIN_ENDED('carry') });
  const drew = await settled({ only: true, max: 20000, panes: false, until: '__cmwLandCarryStand()' });
  const bad = (await logs()).filter((l) => /TypeError|Uncaught|exception/i.test(JSON.stringify(l)));
  info['w2' + h] = { drew, bad: bad.slice(0, 3) };
  ok(`plane w₂ past T, height ${h.toUpperCase()} F: the carried stand-in draws, with no page exception`, drew.ok && bad.length === 0, info['w2' + h]);
}
// the folded places: the held frame's pixels against the GPU picture's, where both colour the pixel
{
  await view(1200, 800, false, false);
  const nsf = 'lcsf' + Date.now();
  await seed(nsf, { steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+1', cut: 180 }, on: true }], shapes: [], sv: { at: 2, T: 0, scope: 'all', surf: 'land' } });
  if (!(await go(`http://localhost:${PORT}/test.html?ns=${nsf}&glhold&view=steps`))) throw new Error('no load event');
  await settled({ max: 30000, panes: false, until: loaded });
  await settled({ only: true, max: 60000, panes: false, until: K.STANDIN_ENDED('carry') });
  await settled({ only: true, max: 20000, panes: false, until: '__cmwLandCarryStand()' });
  await settled({ panes: false });
  const pane = () => ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; })()`);
  const h = await img(await pane()), keyed = await ev('!!__cmwSteps() && GLR.frameStatus().pending');
  await ev('GLR.holdLinks(false), 1');
  const fin = await settled({ max: 30000 });
  const l = await img(await pane());
  const hue = (d, i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 40;
  let both = 0, flecks = 0;
  if (h.data.length === l.data.length) for (let i = 0; i < h.data.length; i += 4 * h.ch) {
    if (!hue(h.data, i) || !hue(l.data, i)) continue;
    both++;
    if (Math.abs(h.data[i] - l.data[i]) + Math.abs(h.data[i + 1] - l.data[i + 1]) + Math.abs(h.data[i + 2] - l.data[i + 2]) > FLECK_LEVELS) flecks++;
  }
  info.fold = { held: keyed, linked: fin.ok, both, flecks, share: both ? +(flecks / both).toFixed(4) : null };
  ok(`folded places (z² then z + 1, w₂ carried from z): the stand-in's relief has no flecks of the far sheet (at most ${FLECK_FRAC * 100} % of the pixels both frames colour more than ${FLECK_LEVELS} levels apart)`, keyed && fin.ok && both > 5000 && flecks <= FLECK_FRAC * both, info.fold);
}
await run(1, 'w1');
await settled({ only: true, max: 60000, panes: false, until: K.STANDIN_ENDED('land') });
const own = await ev('__cmwStandIn()');
info.w1 = own;
ok('T = w₁ (its own relief): its stand-in is not a carried job (control)', !!own && own.land && !own.carry, own);
return { pass: fails.length === 0, fails, info };
