// Where the steps view's thread stands after a park (the test hook __cmwSteps's `park` and `x`; #3206): `park` lets the thread go at x
// (svLetGo), so within 1/8 of a plane it settles on that plane and arrives there, and between planes (1/8 to 7/8 of a step) it stays where it
// was let go; `x` sets the place with no let-go, so it holds the place asked, within 1/8 of a plane too. Off a plane, either way, `moving` is
// true (svParked: not animating, not playing, not dragged), so a wait for the place is `__cmwSvX() === x`, never `!moving`. The default page,
// Everywhere, plane view, parked from plane 0.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }. In the steps view (ci/suite_views.js).
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const READY_MS = 60000, SNAP = 0.125;
const loaded = 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR';
await view(1200, 800, false, false);
await go(`http://localhost:${PORT}/test.html?ns=pks${Date.now()}&lang=en&view=steps`);
await settled({ max: READY_MS, until: loaded });
await ev(`__cmwSteps({ scope: 'all', surf: 'plane', bare: true, go: 0, now: true }), 1`);
await settled({ max: READY_MS, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
const n = await ev('__cmwSteps().planes.length');
// (one park or x from plane 0, read at once and again after the page is quiet: the place, whether the view is moving, the plane it stands at)
const at = async (call, x) => {
  await ev(`__cmwSteps({ go: 0, now: true }), 1`);
  await settled({ max: READY_MS, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
  await ev(`__cmwSteps({ ${call}: ${x} }), 1`);
  const read = () => ev(`(() => { const s = __cmwSteps(); return { x: __cmwSvX(), moving: s.moving, i: s.i }; })()`);
  const first = await read();
  await settled({ max: READY_MS });
  const then = await read();
  return { first, then };
};
const near = (a, b) => Math.abs(a - b) < 1e-9;
ok('the chain has planes 0, 1 and 2 to park beside', n >= 3, n);
// park: between planes it stays, and the view is moving (a thread off a plane)
for (const x of [0.2, 0.5, 0.87, 1.13, 1.5]) {
  const r = info[`park ${x}`] = await at('park', x);
  ok(`park ${x}: the thread stays where it was let go, off a plane, and the view is moving`, near(r.first.x, x) && near(r.then.x, x) && r.then.moving === true, r);
}
// park: within 1/8 of a plane it settles on the plane, at once, and the view is at rest there
for (const [x, plane] of [[0.88, 1], [0.9, 1], [0.95, 1], [0.99, 1], [1.05, 1], [1.12, 1], [1.88, 2], [1.95, 2]]) {
  const r = info[`park ${x}`] = await at('park', x);
  ok(`park ${x} (within ${SNAP} of plane ${plane}): the thread settles on plane ${plane} at once and stays`, r.first.x === plane && r.then.x === plane && r.then.moving === false, r);
}
// x: the place asked is held, within 1/8 of a plane too, and the view is moving
for (const x of [0.5, 0.88, 0.95, 0.99, 1.05]) {
  const r = info[`x ${x}`] = await at('x', x);
  ok(`x ${x}: the thread holds the place asked, off its plane, and the view is moving`, near(r.first.x, x) && near(r.then.x, x) && r.then.moving === true, r);
}
return { pass: fails.length === 0, fails, info };
