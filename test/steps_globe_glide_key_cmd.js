// The steps view's globe mid-glide, drawn by the carried mesh, orders its sheets by the glide's key at u, the one the
// plane's carried meshes and the inverse pass use (svSheetKeyAt), not plane a's at rest (#2908). Everywhere, the
// Sphere surface, opacity 1, the source plane at 60 px a unit:
// - zeta, which has no inverse plan, coloured from w₁, its glide parked at u in US: the globe's path is 'mesh'; the
//   points of the key the mesh was built with and their weights (__cmwSvGlobe().meshSing) are the plane's frame's at u
//   (__cmwSvKey(1, u)), zeta's pole at 1 among them; and the globe is the exact picture at u (held_frames.js's
//   globeJudge from plane z's parked globe: each sample's front point by that key), where plane a's key, which has no
//   points, fronts the sheet beside the pole (at 0fffa7fb2 over GLOBE_OVER at both u: 74 % and 100 % of the points);
//   at u 0.75, where the globe's front side holds too few comparable points to judge, the key's points and weights are
//   the plane's frame's still;
// - zeta's glide poles fade (svSheetKeyAt): their radius factor (Inverse.keyR, #3267) is 1 − smoothstep(0, 1, u) = 1 −
//   u²(3 − 2u), their weight 1, and the key at u = 1 is plane w₁'s key at rest (__cmwSvKey(1)) exactly, so the last
//   frames before arrival meet plane w₁'s globe: at x ARRIVE, at most ARRIVE_MAX px more than 6 levels from it (without
//   the fade, the glide's poles at full weight front a far root near ∞ and leave a band there: 20,452 px);
// - z + 0.5 then 1/z, coloured from w₂, its glide (plane 1 to 2) forced onto the carried mesh (__cmwForceForward) at
//   u 0.5, the mesh read on plane 1 (src, the colour plane past the glide's start): the key's points are the plane's
//   frame's key on plane 1 (__cmwSvKey(2, u, false, 1)), the glide's moving pole among them.
// Control, which must fail: the cross-fade of zeta's planes' own globes at u (a blend of their colours) against the
// exact picture.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { grab, fade, globeJudge, GLOBE_MIN_N } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const US = [0.25, 0.5, 0.75];   // zeta's u; judged at those up to JUDGE_U (at 0.75 the front side holds under GLOBE_MIN_N comparable points)
const JUDGE_U = 0.5;
const JUDGE_STEP = 1.5;            // the judge's lattice, degrees: finer than GLOBE_STEP, as the radius fade (#3267) fronts a sheet
                                   // whose points over the front side lie behind plane z's globe more often (2°: 270 at u 0.5)
const ARRIVE = 0.9995, ARRIVE_MAX = 18000;   // (measured: 16,379, as at 0fffa7fb2)
const EPS = 1e-9;         // the keys' points' match, relative to 1 + |p|
const QUIET = "window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && !__cmwSteps().play && GLR.pendingLinks === 0 && !(window.__cmwSphere && __cmwSphere().running)";
const quiet = async () => {
  await settled({ max: 60000, until: QUIET });
  await ev('await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), 1');
};
// (the globe's last frame: its path, its glide's place, and the key's points it was built with)
const globe = () => ev('(() => { const g = __cmwSvGlobe(0, 0); return { path: g.path, a: g.a, b: g.b, u: g.u, sing: g.meshSing }; })()');
// (two lists of points [re, im, w] alike, in order: places and weights)
const same = (p, q) => !!p && !!q && p.length === q.length && p.every((a, i) => Math.hypot(a[0] - q[i][0], a[1] - q[i][1]) <= EPS * (1 + Math.hypot(a[0], a[1])) && Math.abs(a[2] - q[i][2]) <= EPS);
const open = async (steps, T) => {
  const ns = `sggk${Date.now()}`;
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, shapes: [], steps, srcView: { cx: 0, cy: 0, s: 60 } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && typeof __cmwSvGlobe === 'function' && typeof __cmwSvKey === 'function'" });
  await ev(`__cmwSteps({ go: 0, now: true, surf: 'sphere', scope: 'all', T: ${T} }); 1`);
  await quiet();
};

await view(1200, 800, false, false);
await open([{ type: 'zeta', params: {}, on: true }], 1);
ok('zeta: plane z\'s globe at rest settles', await grab('rest'), null);
await ev('__cmwSteps({ go: 1, now: true }); 1'); await quiet();
ok('zeta: plane w₁\'s globe at rest settles', await grab('rest1'), null);
await ev('__cmwSteps({ go: 0, now: true }); 1'); await quiet();
R.zeta = {};
for (const u of US) {
  await ev(`__cmwSteps({ park: ${u} }); 1`); await quiet();
  ok(`zeta u ${u}: the moving globe settles`, await grab('F' + u), null);
  const g = await globe(), k = await ev(`(() => { const k = __cmwSvKey(1, ${u}); return k.sing; })()`);
  const j = u <= JUDGE_U ? await globeJudge('rest', 'F' + u, { step: JUDGE_STEP }) : null;
  R.zeta[u] = { g, key: k, judge: j };
  ok(`zeta u ${u}: the globe is drawn by the carried mesh`, g.path === 'mesh' && g.b === 1 && Math.abs(g.u - u) < 1e-9, g);
  ok(`zeta u ${u}: the mesh's key has the plane's frame's points`, same(g.sing, k), { mesh: g.sing, plane: k });
  ok(`zeta u ${u}: the mesh's key has zeta's pole at 1`, (g.sing || []).some((p) => Math.hypot(p[0] - 1, p[1]) < 1e-6), g.sing);
  ok(`zeta u ${u}: the glide's poles' radius factor is 1 − u²(3 − 2u), their weight 1`, (g.sing || []).every((p) => p[2] === 1 && Math.abs(p[3] - (1 - u * u * (3 - 2 * u))) <= EPS), g.sing);
  if (j) ok(`zeta u ${u}: the moving globe is the exact picture at u (globeJudge)`, j.pass, j);
  if (u === 0.5) {
    ok('zeta u 0.5: the cross-fade frame exists', await fade('rest', 'rest1', u, 'X'), null);
    const c = R.zeta.control = await globeJudge('rest', 'X', { step: JUDGE_STEP });
    ok('control: zeta u 0.5: a cross-fade of the two planes\' globes is not the exact picture', !c.pass && c.n >= GLOBE_MIN_N, c);
  }
}
// (the key at u = 1 is plane w₁'s at rest, exactly; and the last frame before arrival meets plane w₁'s globe)
// (the key's own fields: window, R, rs, points and period)
const k1 = R.zeta.atOne = await ev('JSON.stringify([__cmwSvKey(1, 1), __cmwSvKey(1)].map(({ win, R, rs, sing, per }) => ({ win, R, rs, sing, per })))');
ok('zeta: the glide\'s key at u = 1 is plane w₁\'s key at rest, exactly', (([a, b]) => JSON.stringify(a) === JSON.stringify(b))(JSON.parse(k1)), k1);
const near1 = R.zeta.near1 = await ev('__cmwSvKey(1, 1 - 1e-6).sing.map((p) => p[3])');
ok('zeta: at u = 1 − 10⁻⁶ the glide\'s poles\' radius factor is under 10⁻¹¹', near1.length > 0 && near1.every((r) => r <= 1e-11), near1);
await ev(`__cmwSteps({ x: ${ARRIVE} }); 1`); await quiet();
ok(`zeta x ${ARRIVE}: the frame settles`, await grab('A'), null);
const arrive = R.zeta.arrive = await ev(`(() => { const A = __heldPx.rest1, B = __heldPx.A; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 6) n++; return n; })()`);
ok(`zeta x ${ARRIVE}: at most ${ARRIVE_MAX} px more than 6 levels from plane w₁'s globe at rest`, arrive <= ARRIVE_MAX, arrive);
await open([{ type: 'add', params: { c: '0.5' }, on: true }, { type: 'recip', params: {}, on: true }], 2);
await ev('__cmwSteps({ go: 1, now: true }); __cmwForceForward([\'__svGlide\']); 1'); await quiet();
await ev('__cmwSteps({ park: 1.5 }); 1'); await quiet();
const g = await globe(), k = await ev('(() => { const k = __cmwSvKey(2, 0.5, false, 1); return k.sing; })()');
R.recip = { g, key: k };
ok('1/z u 0.5: the globe is drawn by the carried mesh, forced', g.path === 'mesh' && g.b === 2, g);
ok('1/z u 0.5: the mesh\'s key, read on plane 1, has the plane\'s frame\'s points there, the glide\'s pole among them', same(g.sing, k) && k.length >= 2, { mesh: g.sing, plane: k });
await ev('__cmwForceForward([]); 1');
R.logs = (await logs()).filter((l) => /error|exception/i.test(l.t) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', R.logs.length === 0, R.logs);
return { pass: fails.length === 0, fails, results: R };
