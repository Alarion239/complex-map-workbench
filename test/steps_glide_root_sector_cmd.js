// The second glide after a root, Everywhere (#3192): the whole plane through one branch of z^(1/n) lands on a sector, and
// each pixel's members on the second step's member line meet it in an interval (InvPatterns.sectorRange), unbounded on
// one side for a branch whose sector holds the line's far end, which the power prefix's stop ends; the inverse pass draws
// the glide, where it drew the carried meshes.
// Each chain of CHAINS (its root's cut 180°, branch 0), colour on the image (T 2), opacity 1, paths off, srcView s 60:
// - held at each x of HELD_X on the second glide (u = x - 1): the frame is the inverse pass's, and held_frames' judge
//   passes against plane z's parked frame, WIDE times wider (the colour of each pixel's front point by Newton's method on
//   H_u, the front one by the glide's own sheet key), every step px of the chain's (∛z's 4: at u 0.05 most of its fronts
//   lie past the wide frame), the root's branch point 0 one of the marks (window.__giMarks: plane z's frame draws its
//   cut's white dot there);
// - ∛z then exp at x 1.5 (u 0.5): within DISC px of the glide's log pole w = u - 1/u (where e^(u z) - 1 is -1), where a
//   walk may reach its budget and keep the best member found so far, no pixel is the paper;
// - kept: ∛z on its branch 1 then sin (that branch's sector has a side along sin's real step, sectorSpec's refusal) still
//   draws the carried meshes, with inverse.js's reason.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab, judge } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75], WIDE = 4, DISC = 3;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n, k = 0) => S('root', { n, cut: 180, k });
const CHAINS = [['∛z then exp', [ROOT(3), S('exp')], 4], ['√z then sin', [ROOT(2), S('sin')], 6]];
const REASON = 'unbounded shape through a non-affine prefix';
await view(1200, 800, false, false);
// (a fresh page of the chain steps, then the steps view Everywhere on the plane, colour on the image)
const open = async (steps) => {
  const extra = { lines: true, unit: true, snap: true, outline: true, sheets: false, targets: [] };
  Object.assign(extra, { srcView: { cx: 0, cy: 0, s: 60 } });
  await openSteps(PORT, steps, extra);
  const up = await settled({ max: 60000, until: 'typeof __cmwSvX === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  const go0 = `__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: ${steps.length} })`;
  need(await ev(`(__cmwSet('paths', false), ${go0}, 1)`), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
};
const rec = `(() => { const g = __cmwSteps().glide;
  return g && { b: g.b, u: g.u, path: g.path, reason: g.reason, sheets: g.sheets }; })()`;
// (the pixels of the kept frame tag within DISC px of w, read through the record the frame was kept with, and how many of
// them are the paper, the plane's own colour)
const paperNear = (tag, w) => ev(`(() => {
  const g = window.__heldAt[${JSON.stringify(tag)}].g, d = window.__heldPx[${JSON.stringify(tag)}], v = g.view;
  const c = document.getElementById('canvasL'), W = c.width, k = W / g.w;
  const ph = (__cmwLook('__svAll', 'L') || {}).plane || '#fcfdfd', pp = [1, 3, 5].map((i) => parseInt(ph.slice(i, i + 2), 16));
  const x = ((${w.re} - v.cx) * v.s + g.w / 2) * k, y = (g.h / 2 - (${w.im} - v.cy) * v.s) * k, r = ${DISC} * k;
  let n = 0, paper = 0;
  for (let j = Math.floor(y - r); j <= Math.ceil(y + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) {
    if (Math.hypot(i - x, j - y) > r) continue;
    const q = 4 * (j * W + i);
    n++;
    if (Math.max(Math.abs(d[q] - pp[0]), Math.abs(d[q + 1] - pp[1]), Math.abs(d[q + 2] - pp[2])) <= 3) paper++;
  }
  return { n, paper, paperColour: ph };
})()`);

for (const [name, steps, step] of CHAINS) {
  await open(steps);
  // (plane z's parked frame WIDE times wider than the glide's view: at small u a pixel's front point lies far past the view)
  need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${60 / WIDE} }), 1)`), 'the wide view');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  ok(`${name}: plane z's parked frame settles`, await grab('R' + name), null);
  need(await ev("(__cmwSet('srcView', { cx: 0, cy: 0, s: 60 }), 1)"), 'the view');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  for (const x of HELD_X) {
    const u = Math.round((x - 1) * 100) / 100, at = `${name}, u ${u}`;
    { const h = await hold(x); ok(`${at}: the thread is held`, h.ok, h); }
    ok(`${at}: the moving frame settles`, await grab('M' + at), null);
    const g = await ev(rec);
    info[at] = { rec: g };
    ok(`${at}: the frame is the inverse pass's`, !!g && g.b === 2 && g.path === 'inverse', g);
    await ev('window.__giMarks = [{ re: 0, im: 0 }], 1');
    const j = info[at].judge = await judge('R' + name, 'M' + at, { step });
    await ev('delete window.__giMarks, 1');
    ok(`${at}: the colour is the exact picture's (judge passes)`, j.pass, j);
    if (name === '∛z then exp' && x === 1.5) {
      const p = info[at].disc = await paperNear('M' + at, { re: u - 1 / u, im: 0 });
      const what = `no paper within ${DISC} px of the log pole (the best member found so far where a walk runs out)`;
      ok(`${at}: ${what}`, !!p && p.n > 0 && p.paper === 0, p);
    }
    await ev('window.__svScrubUp(), 1');
  }
}

// ---- kept: a side along the step ----
await open([ROOT(3, 1), S('sin')]);
{ const h = await hold(1.5); ok('∛z branch 1 then sin: the thread is held', h.ok, h); }
const gk = info['∛z branch 1 then sin'] = await ev(rec);
const kept = !!gk && gk.b === 2 && gk.path === 'mesh' && gk.reason === REASON;
ok('∛z branch 1 then sin: the second glide still draws the carried meshes', kept, gk);
await ev('window.__svScrubUp(), 1');
return { pass: fails.length === 0, fails, info };
