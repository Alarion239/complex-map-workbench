// The second glide of two periodic steps, Everywhere (#3187): the outer family's members run along a line, and its
// prefix's growth bounds every later member's key (InvPatterns.prefixStopLB, kinds 1 and 2), so the inverse pass draws the
// glide, where it drew the carried meshes; Inverse.prepare grants it where its sampled walks fit the per-pixel total
// (preCert), and refuses it off the axis, where the preimages crowd.
// Each chain of CHAINS, colour on z (T 0: plane z's parked frame is the plain colour, which the judge reads at each
// pixel's front point), opacity 1, paths off, srcView s 60 about 0:
// - held at each x of HELD_X on the second glide (u = x - 1): the frame is the inverse pass's, and held_frames' judge
//   passes against plane z's parked frame, WIDE times wider (the colour of each pixel's front point by Newton's method on
//   H_u from SEEDS seeds, denser than the default, as these chains' points over a pixel crowd about the window, the front
//   one by the glide's own sheet key), every chain's step px (at least JUDGE_MIN_N pixels compared);
// - the boundary: sin then sin at opacity OPACITY (K 3), colour on z (T 0, so plane 2 at rest is drawn carried, by its
//   own path), srcView s 120, its glide's grant decided once, from plane 2 at rest: with the window about 0 every frame
//   of HELD_X and plane 2 at rest are the inverse pass's; with the window about 3i (past the clip window's retake, which
//   info records) every frame is the carried meshes', the reason naming the refusal at rest (a frame's own certificate
//   would grant the early ones), and plane 2 at rest is not the inverse pass's either;
// - a drag at rest past the grant's box: sin then sin as above, parked at plane 2, the view dragged DRAG_PX css px in
//   DRAG_N moves (past the pane grown by CERT_GROW): the grant is not made again during the drag (__cmwCertRedone the same
//   after every move), and once at its end;
// - kept: tan then exp (tan is not entire) still draws the carried meshes, with inverse.js's reason.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { hold, grab, judge } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const HELD_X = [1.05, 1.25, 1.5, 1.75, 1.95], WIDE = 2, SEEDS = [24, 18], OPACITY = 0.85;
const S = (type, params = {}) => ({ type, params, on: true });
const CHAINS = [['sin then exp', [S('sin'), S('exp')], 12], ['exp then exp', [S('exp'), S('exp')], 7]];
const KEPT = 'unbounded range outside the innermost family', AT_REST = 'two periodic families: refused at rest';
const DRAG_PX = 400, DRAG_N = 20;
// the arrival's wait at plane 2 (REST_MS); refused, plane 2 at rest is drawn carried and the carried glide's last
// frame fades into it over 25 frames (svHandOver), up to 1.6 s each on lavapipe about 3i: 40 s alone, so REST_FADE_MS
// leaves a loaded shard three times that (back to REST_MS once the fade's frames are cheap, #3641)
const REST_MS = 60000, REST_FADE_MS = 120000;
const settle = async (ms) => { await sleep(ms); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
await view(1200, 800, false, false);
// (a fresh page of the chain steps, then the steps view Everywhere on the plane, colour on the image)
const open = async (steps, alpha = 1, T = steps.length) => {
  const extra = { lines: true, unit: true, snap: true, outline: true, sheets: false, targets: [] };
  Object.assign(extra, { srcView: { cx: 0, cy: 0, s: 60 } });
  await openSteps(PORT, steps, extra);
  const up = await settled({ max: 60000, until: 'typeof __cmwSvX === "function" && !!window.GLR' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  const go0 = `__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: ${T} })`;
  need(await ev(`(__cmwSet('paths', false), __cmwSet('alpha', ${alpha}), ${go0}, 1)`), 'the steps view');
  await settled({ max: 120000, until: '!__cmwSteps().moving && __cmwSvX() === 0' });
};
const rec = `(() => { const g = __cmwSteps().glide;
  return g && { b: g.b, u: g.u, path: g.path, reason: g.reason, ops: g.ops }; })()`;

for (const [name, steps, step] of CHAINS) {
  await open(steps, 1, 0);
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
    const j = info[at].judge = await judge('R' + name, 'M' + at, { step, seeds: SEEDS });
    ok(`${at}: the colour is the exact picture's (judge passes)`, j.pass, j);
    await ev('window.__svScrubUp(), 1');
  }
}

// ---- the boundary: granted about 0, refused about 3i (K 3)
await open([S('sin'), S('sin')], OPACITY, 0);
for (const [cy, exact] of [[0, true], [3, false]]) {
  need(await ev(`(__cmwSet('srcView', { cx: 0, cy: ${cy}, s: 120 }), 1)`), 'the view');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
  const at = `sin then sin at opacity ${OPACITY}, the window about ${cy}i`, recs = [];
  info[at] = { clip: await ev('__cmwClipWin().win'), recs };
  for (const x of HELD_X) {
    { const h = await hold(x); ok(`${at}, x ${x}: the thread is held`, h.ok, h); }
    recs.push(await ev(rec));
    await ev('window.__svScrubUp(), 1');
  }
  const same = recs.every((g) => !!g && g.b === 2 && (exact ? g.path === 'inverse' : g.path === 'mesh' && g.reason === AT_REST));
  ok(`${at}: every frame of the glide ${exact ? 'the inverse pass\'s' : 'the carried meshes\', refused at rest'} (no grant changes within the glide)`, same, recs);
  // (the arrival: plane 2 at rest takes the same grant as the glide)
  need(await ev('(__cmwSteps({ park: 2 }), 1)'), 'the park at plane 2');
  const rest = await settled({ max: exact ? REST_MS : REST_FADE_MS, until: "(() => { const r = __cmwSteps().rest; return !__cmwSteps().moving && !!r && r.a === 2; })()" });
  const r = info[at + ', plane 2 at rest'] = await ev('__cmwSteps().rest');
  ok(`${at}: plane 2 at rest ${exact ? 'is' : 'is not'} the inverse pass's, as its glide`, rest.ok && !!r && r.a === 2 && (r.path === 'inverse') === exact, { rest, r });
  need(await ev('(__cmwSteps({ park: 0 }), 1)'), 'the park at plane 0');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}

// ---- a drag at rest past the grant's box: made again at its end, not during it ----
await open([S('sin'), S('sin')], OPACITY, 0);
need(await ev("(__cmwSet('srcView', { cx: 0, cy: 0, s: 120 }), 1)"), 'the view');
await settled({ max: 60000, until: '!__cmwSteps().moving' });
need(await ev('(__cmwSteps({ park: 2 }), 1)'), 'the park at plane 2');
await settled({ max: 60000, until: "(() => { const r = __cmwSteps().rest; return !__cmwSteps().moving && !!r && r.a === 2; })()" });
{
  const at = 'sin then sin, plane 2 at rest, a drag', b = await ev("(() => { const r = document.getElementById('plotL').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()");
  const n0 = await ev('__cmwCertRedone()'), during = [];
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b.x, y: b.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b.x, y: b.y, button: 'left', buttons: 1, clickCount: 1 });
  for (let i = 1; i <= DRAG_N; i++) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: b.x, y: b.y + DRAG_PX * i / DRAG_N, button: 'left', buttons: 1 });
    await settle(40);
    during.push(await ev('__cmwCertRedone()'));
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b.x, y: b.y + DRAG_PX, button: 'left', buttons: 0, clickCount: 1 });
  // (the grant made again once the motion ends: wait for the count to move, not for a time)
  const redone = await settled({ max: 60000, until: `__cmwCertRedone() > ${n0} && !__cmwSteps().moving` });
  const n1 = await ev('__cmwCertRedone()');
  info[at] = { n0, during, n1, view: await ev('__cmwClipWin().srcView'), rest: await ev('__cmwSteps().rest') };
  ok(`${at}: the grant is not made again during the drag`, during.every((n) => n === n0), info[at]);
  ok(`${at}: … and once at its end`, redone.ok && n1 === n0 + 1, Object.assign({ redone }, info[at]));
  need(await ev('(__cmwSteps({ park: 0 }), 1)'), 'the park at plane 0');
  await settled({ max: 60000, until: '!__cmwSteps().moving' });
}

// ---- kept: tan is not entire ----
await open([S('tan'), S('exp')]);
{ const h = await hold(1.5); ok('tan then exp: the thread is held', h.ok, h); }
const gk = info['tan then exp'] = await ev(rec);
ok('tan then exp: the second glide still draws the carried meshes', !!gk && gk.b === 2 && gk.path === 'mesh' && gk.reason === KEPT, gk);
await ev('window.__svScrubUp(), 1');
return { pass: fails.length === 0, fails, info };
