// The exp glide after √z, Everywhere (#3182): the whole plane through one branch of √ lands on a half-plane whose boundary
// runs along exp's family step (2πi), so a pixel's members either all lie in a copy's half-plane or none do, and the other
// sheet's copy holds them; the inverse pass draws the glide (InvPatterns.halfCover), where it drew the carried meshes.
// √z (cut 180°) then exp, colour on the image (T 2), opacity 1, paths off, srcView s 60 (the view holds |w| = 1, where
// exp's members cross the half-planes' boundary from one copy to the other):
// - held at each x of HELD_X on the exp glide (u = x - 1; 0.05 is a small t, where the family's step 2π/t is long): the
//   frame is the inverse pass's, and held_frames' judge passes against plane z's parked frame, WIDE times wider (the
//   colour of each pixel's front point by Newton's method on H_u, the front one by the glide's own sheet key);
// - the refusal kept: z^(2/3) then exp (a power not 1/n: neither halfCover's half-plane nor InvPatterns.sectorSpec's
//   sectors) still draws the carried meshes, with inverse.js's reason. Roots then exp, sin, cos or tan take sectorSpec's
//   walk (steps_glide_root_sector_cmd.js).
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab, judge } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75], WIDE = 4;
const S = (type, params = {}) => ({ type, params, on: true });
const ROOT = (n) => S('root', { n, cut: 180, k: 0 });
const REASON = 'unbounded shape through a non-affine prefix';
await view(1200, 800, false, false);
const open = async (steps, tag) => {
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true,
    alpha: 1, outline: true, sheets: false, shapes: [], srcView: { cx: 0, cy: 0, s: 60 }, steps };
  const ns = `${tag}${Date.now()}`;
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  const saved = JSON.stringify(JSON.stringify(state));
  need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${saved}); 1`), 'the saved state');
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const hooks = 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR';
  const up = await settled({ max: 60000, until: hooks });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  const go0 = `__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: ${steps.length} })`;
  need(await ev(`(__cmwSet('paths', false), ${go0}, 1)`), 'the steps view');
  await settled({ max: 120000, until: `!__cmwSteps().moving && __cmwSvX() === 0` });
};
const rec = `(() => { const g = __cmwSteps().glide;
  return g && { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops, sheets: g.sheets }; })()`;

// ---- √z then exp: the inverse pass, graded against the exact picture ----
await open([ROOT(2), S('exp')], 'rexp');
// (plane z's parked frame WIDE times wider than the glide's view: at small t a pixel's front point lies far past the view)
need(await ev(`(__cmwSet('srcView', { cx: 0, cy: 0, s: ${60 / WIDE} }), 1)`), 'the wide view');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
ok('√z then exp: plane z\'s parked frame settles', await grab('R0'), null);
need(await ev("(__cmwSet('srcView', { cx: 0, cy: 0, s: 60 }), 1)"), 'the view');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
for (const x of HELD_X) {
  const at = `√z then exp, u ${Math.round((x - 1) * 100) / 100}`;
  { const h = await hold(x); ok(`${at}: the thread is held`, h.ok, h); }
  ok(`${at}: the moving frame settles`, await grab('M' + x), null);
  const g = await ev(rec);
  info[at] = { rec: g };
  ok(`${at}: the frame is the inverse pass's`, !!g && g.b === 2 && g.path === 'inverse', g);
  const j = info[at].judge = await judge('R0', 'M' + x, { step: 6 });
  ok(`${at}: the colour is the exact picture's (judge passes)`, j.pass, j);
  await ev('window.__svScrubUp(), 1');
}

// ---- the refusals kept ----
for (const [name, steps] of [['z^(2/3) then exp', [S('powa', { alpha: '2/3', cut: 180, k: 0 }), S('exp')]]]) {
  await open(steps, 'rref');
  { const h = await hold(1.5); ok(`${name}: the thread is held`, h.ok, h); }
  const g = info[name] = await ev(rec);
  const refused = !!g && g.b === 2 && g.path === 'mesh' && g.reason === REASON;
  ok(`${name}: the second glide still draws the carried meshes, refused as before`, refused, g);
  await ev('window.__svScrubUp(), 1');
}
return { pass: fails.length === 0, fails, info };
