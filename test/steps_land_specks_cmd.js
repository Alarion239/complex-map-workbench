// The carried Landscape's depth order leaves no isolated specks where it takes several points of plane z to one spot:
// - past T across a d/dz (z², d/dz, exp; T = w₁) at rest on w₃: exp(2z) takes many points of plane z to one spot, each at
//   its height in T: no 1–3 px specks along w₃'s far edge, at five yaws. A speck the same frame drawn without cover by
//   the box shows as paper is a hole through the surface there too, where two sheets' box sides meet (#3604): at most
//   HOLES_MAX of them;
// - z^-2's glide at u = 0.25 (#2384), z^1.5 on the principal branch: it covers the sector about the negative real axis twice,
//   by two points of one |z|, at one height and with one sheet key, told apart by the key's tie order alone: no specks, at
//   the default camera and two yaws, each read held and again as a glide in motion draws it (held_frames' asInMotion:
//   the carried grids unrefined).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1440, 900, false, false);
const { grab, wordsOff, asInMotion } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ns = `landspecks${Date.now()}`, step = (type, params) => ({ type, params: params || {}, on: true });
const st0 = { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [step('pown', { n: 2 }), step('deriv'), step('exp')], nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } };
await loadView('steps', ns, st0);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
// (the pane's words are not drawn: where the carried relief overhangs the floor's edge, a floor tick's label is drawn over
// it, and a glyph's counter over the surface reads as a speck; this suite reads the surface)
await wordsOff();
await ev(`__cmwSteps({ scope: 'all', surf: 'land', T: 1, go: 3, now: true }); 1`);
await settled({ max: 60000 });
await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
const yaw0 = (await evJson(`JSON.stringify(__cmwCam('L'))`)).yaw;
// a speck: a coloured pixel (chroma > 48/255) that differs by more than 48/255 from all four neighbours, whose opposite
// pairs agree within 24/255: a run of one pixel in a smooth surface. With bare, the same frame drawn without cover by
// the box (_lw.noClipCov): a speck that it shows as paper (chroma 24/255 at most, over 48/255 from all four
// neighbours) is a hole through the surface there too, counted apart (holes)
const specks = (tag, bare) => ev(`(() => { const P = window.__heldPx[${JSON.stringify(tag)}], N = ${bare ? `window.__heldPx[${JSON.stringify(bare)}]` : 'null'};
    const cv = document.getElementById('canvasL'), W = cv.width, H = cv.height;
    const df = (P, i, j) => Math.max(Math.abs(P[i] - P[j]), Math.abs(P[i + 1] - P[j + 1]), Math.abs(P[i + 2] - P[j + 2]));
    const ch = (P, i) => Math.max(P[i], P[i + 1], P[i + 2]) - Math.min(P[i], P[i + 1], P[i + 2]);
    let n = 0, holes = 0; const at = [], holeAt = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = 4 * (y * W + x), l = i - 4, r = i + 4, u = i - 4 * W, d = i + 4 * W;
      if (!(ch(P, i) > 48 && df(P, i, l) > 48 && df(P, i, r) > 48 && df(P, i, u) > 48 && df(P, i, d) > 48 && df(P, l, r) <= 24 && df(P, u, d) <= 24)) continue;
      if (N && ch(N, i) <= 24 && df(N, i, l) > 48 && df(N, i, r) > 48 && df(N, i, u) > 48 && df(N, i, d) > 48) { holes++; if (holeAt.length < 6) holeAt.push([x, y]); }
      else { n++; if (at.length < 6) at.push([x, y]); } }
    return { n, at, holes, holeAt }; })()`);
// the holes on w₃ through the surface where two sheets' box sides meet (#3604, the box-side crack: a pixel that neither
// sheet draws), at most HOLES_MAX over the five yaws: 1, at yaw 0.35; 0 once #3604 is closed
const HOLES_MAX = 1;
const clipCover = () => ev('(() => { const c = __cmwLandCarry(); return c ? c.clipCover : null; })()');
const redraw = async () => {
  await ev(`__cmwCam('L', {}); 1`);
  await settled({ max: 60000 });
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
};
info.n = {};
let holes = 0;
for (const dy of [0, 0.35, -0.35, 0.7, -0.7]) {
  await ev(`__cmwCam('L', { yaw: ${yaw0} + ${dy} }); 1`);
  await settled({ max: 60000 });
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  ok(`yaw ${dy}: the frame is still`, await grab('w3'), null);
  const cover = await clipCover();
  await ev('GLR._lw = Object.assign(GLR._lw || {}, { noClipCov: true }), 1');
  await redraw();
  ok(`yaw ${dy}: the frame without cover is still`, await grab('w3bare'), null);
  const bare = await clipCover();
  await ev('GLR._lw = Object.assign(GLR._lw || {}, { noClipCov: false }), 1');
  await redraw();
  ok(`yaw ${dy}: a carried frame drawn by cover, and again without`, cover === true && bare === false, { cover, bare });
  info.n[dy] = await specks('w3', 'w3bare');
  holes += info.n[dy].holes;
  ok(`yaw ${dy}: no isolated specks on w₃`, info.n[dy].n === 0, info.n[dy]);
}
ok(`w₃: at most ${HOLES_MAX} hole through the surface where two sheets' box sides meet (#3604)`, holes <= HOLES_MAX, info.n);
// z^-2's glide at u = 0.25: the folded sector's two points, one key, ordered by its tie order
await loadView('steps', `landspecks2${Date.now()}`, { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [step('pown', { n: -2 })], nextId: 50, focus: 0 });
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR && __cmwSteps().ready.ready' });
await wordsOff();
await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true, clock: 0 }); 1`);
await settled({ max: 60000 });
await ev(`__cmwSteps({ x: 0.25 }); 1`);
await settled({ max: 60000 });
const yaw2 = (await evJson(`JSON.stringify(__cmwCam('L'))`)).yaw;
info.glide = {};
for (const dy of [0, 0.35, -0.35]) {
  await ev(`__cmwCam('L', { yaw: ${yaw2} + ${dy} }); 1`);
  await settled({ max: 60000 });
  await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  const m = info.glide[dy] = await asInMotion(async (t) => ({ still: await grab(t), specks: await specks(t) }), { land: true, tag: 'g' });
  for (const k of ['held', 'moving']) {
    ok(`z^-2 glide u = 0.25, yaw ${dy}, ${k}: the frame is still`, m[k].still, null);
    ok(`z^-2 glide u = 0.25, yaw ${dy}, ${k}: no isolated specks where the surface folds with one sheet key`, m[k].specks.n === 0, m[k].specks);
  }
}
return { pass: fails.length === 0, fails, info };
