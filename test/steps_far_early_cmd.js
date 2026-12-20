// A far leaf's fragment returns before the sheet key and the colour (#3836): the frames the far leaves draw are the
// frames they drew when every far fragment computed both in full and then wrote the depth 1 and the grey over them
// (GLR._farLate, the programs with PRE_FAR in that form, relinked at each switch). [z^5 + z, then Cayley] and [z^2, then
// z^5 + z, then Cayley] (its sheets tie: the resolve of ties draws it), All at once, Phase, bare, desk 1200 x 800 at
// scale 90, with the chain's programs held linking (GLR.holdLinks) and the finer linking stand-in up: the far leaves
// draw only outside the box its view covered, so each frame is read with the pane panned W/8 x H/10 and then zoomed out
// with the wheel, the mouse button still down (no mesh job starts while it is), and so the same meshes draw in each
// form. Rows, each case:
// - control: the same form drawn twice is the same frame, and the frame zoomed out has pixels of the far leaves' grey
//   (panned alone, the far leaves show at dpr 2, not at 1, as #3782's frames);
// - the frame with the early return is byte-identical to the frame without it; the pixels on the far leaves' border
//   (a 2 x 2 block of the frame without it holding the grey and another colour: a quad the return would split, were a
//   quad to shade two triangles) are counted apart, and none differs;
// - the ring's mesh fills no far leaf: so no far fragment draws with the ring's share of the plane (uKBandOwn.y below
//   0), where PRE_FAR_EARLY leaves the far leaf to PRE_KEY's discards;
// - the source readback (GLR._srcRead) draws no pre-mapped program: it wraps drawRegionCarry's programs alone, in their
//   $src variant, which writes the source point at main's end (CARRY_SRC_OUT); were a pre-mapped draw routed through
//   it, a far fragment would return before that line.
// Cases: z^5 + z at full opacity (the early return at main's top), below full opacity (the layers: past the first,
// uPeelOn 1, the return after PRE_KEY), z^2 first (its sheets tie, z and -z: the resolve, whose first pass discards a
// far fragment), and a glide frame of the first held at x 0.5 (the moving path: the same programs, no far leaf). Each
// case's info names the programs with PRE_FAR it drew (GLR._farLate's dropped programs), their info logs (Direct3D 11's
// compiler warnings, where ANGLE runs on it) and, the page opened with ?glprof, each form's link times (GLR.profile()).
// (ci/browser_suites.js runs the suite at dpr 1 and 2.)
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, 1, 0' }, on: true };
const P2 = { type: 'poly', params: { co: '1, 0, 0' }, on: true };
const ZOOM_OUT = 1.5, LINK_GROW = 0.25, LINK_MS = 500;
// (#3867: the pixels a held glide frame drawn again may change, at most; DRAWS: each form's draws there, so that both
// forms land on one of its two frames throughout, its flip read as a difference, at about 2^-8)
const FLIP_PX = 4, DRAWS = 4;
// (the renderer the pane draws with, read once a page is up; D3D: ANGLE's Direct3D 11 back end)
let D3D = false;
const drawn = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (the finer stand-in up: no motion, its two meshes and no coarse one)
const FINE = `(() => { const q = __cmwSteps(), es = __cmwSphere().entries.filter((e) => /^__sv(All|Ring)\\|/.test(e.slot));
  return !q.moving && es.filter((e) => e.key.includes('|link+|')).length >= 2 && !es.some((e) => e.key.includes('|link|')); })()`;
// (a cheap fingerprint of a frame: every 7th byte)
const HASH = '((d) => { let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; })';
// (the frame in form old (GLR._farLate): the pane asked to draw again, then read each animation frame until two reads
// in a row are the same, kept as window.__fe[tag]; tries: the frames read, negative when none held)
const CAP = (tag, old) => `new Promise((done) => { const dropped = GLR._farLate(${old}); __cmwHideStrokes(false);
  const r0 = GLR.carryResolveFrames(), l0 = GLR.carryLayerFrames();
  const hash = ${HASH}; let last = null, tries = 0;
  const tick = () => { const c = document.getElementById('canvasL'), x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = hash(x); tries++;
    if (h === last && tries > 3) { (window.__fe || (window.__fe = {}))['${tag}'] = { x, W: c.width, H: c.height };
      done({ h, tries, dropped, resolve: GLR.carryResolveFrames() - r0, layers: GLR.carryLayerFrames() - l0 }); }
    else if (tries > 300) done({ h, tries: -tries });
    else { last = h; requestAnimationFrame(tick); } };
  requestAnimationFrame(tick); })`;
// (frames a and b: their pixels apart, the far leaves' grey in a (the Rec. 709 luma of the theme's well), and the border
// pixels of a: a 2 x 2 block at even (x, y) holding the grey and another colour, its four pixels each counted, and how
// many of them are apart; at: the first pixels apart, [x, y, a's RGBA, b's RGBA])
const CMP = (a, b) => `(() => { const A = window.__fe['${a}'], B = window.__fe['${b}'];
  if (!A || !B || A.W !== B.W || A.H !== B.H) return null;
  const w = getComputedStyle(document.documentElement).getPropertyValue('--well').trim(), wy = 0.2126 * parseInt(w.slice(1, 3), 16) + 0.7152 * parseInt(w.slice(3, 5), 16) + 0.0722 * parseInt(w.slice(5, 7), 16);
  const x = A.x, y = B.x, W = A.W, H = A.H;
  const grey = (i) => Math.abs(x[i] - wy) <= 2 && Math.abs(x[i + 1] - wy) <= 2 && Math.abs(x[i + 2] - wy) <= 2;
  const off = (i) => x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2] || x[i + 3] !== y[i + 3];
  let apart = 0, g = 0, border = 0, borderApart = 0;
  const at = [];
  for (let i = 0; i < x.length; i += 4) {
    if (off(i)) { apart++; if (at.length < 4) at.push([(i / 4) % W, Math.floor(i / 4 / W), [...x.slice(i, i + 4)], [...y.slice(i, i + 4)]]); }
    if (grey(i)) g++;
  }
  for (let Y = 0; Y + 1 < H; Y += 2) for (let X = 0; X + 1 < W; X += 2) {
    const q = [4 * (Y * W + X), 4 * (Y * W + X + 1), 4 * ((Y + 1) * W + X), 4 * ((Y + 1) * W + X + 1)], n = q.filter(grey).length;
    if (n > 0 && n < 4) { border += 4; borderApart += q.filter(off).length; }
  }
  return { apart, grey: g, border, borderApart, px: W * H, at }; })()`;
// (frames A and B, lists of tags: the pixels that differ among A's frames or among B's (varying), and those where B's first
// frame differs from A's first and which vary in neither (unexplained), with the first of them, as CMP's at)
const FLIP = (A, B) => `(() => { const F = window.__fe, a = ${JSON.stringify(A)}.map((t) => F[t].x), b = ${JSON.stringify(B)}.map((t) => F[t].x), W = F['${A[0]}'].W;
  const px = (d, i) => d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3];
  let varying = 0, unexplained = 0; const at = [];
  for (let i = 0; i < a[0].length; i += 4) {
    const va = a.some((d) => px(d, i) !== px(a[0], i)), vb = b.some((d) => px(d, i) !== px(b[0], i));
    if (va || vb) { varying++; continue; }
    if (px(a[0], i) !== px(b[0], i)) { unexplained++; if (at.length < 4) at.push([(i / 4) % W, Math.floor(i / 4 / W), px(b[0], i), px(a[0], i)]); }
  }
  return { varying, unexplained, at }; })()`;
// (the form with the early return, the form without it, and the first again; twice: each form drawn DRAWS times in a
// row: a held glide frame of [z^5 + z, then Cayley] drawn again is one of two frames, one green level apart at a pixel
// or two, on base as with the early return (#3867), so a pixel that differs between two draws of one form is that
// frame's own, and the forms are the same where every other pixel is, FLIP's unexplained)
// (link: the links GLR.profile() timed in each form, by program: the form left at each switch is the one before it)
async function pair(at, far = true, want = null, twice = false) {
  const p0 = (await ev('GLR.profile().length'));
  const n = twice ? DRAWS : 1, hd = [], od = [];
  for (let k = 0; k < n; k++) hd.push(await ev(CAP(k ? 'head' + k : 'head', false)));
  const p1 = await ev('GLR.profile().length');
  for (let k = 0; k < n; k++) od.push(await ev(CAP(k ? 'old' + k : 'old', true)));
  const head = hd[0], old = od[0];
  const p2 = await ev('GLR.profile().length');
  const again = await ev(CAP('again', false));
  const c = await ev(CMP('old', 'head')), s = await ev(CMP('head', 'again'));
  // (twice: the pixels that differ between draws of one form, either form's, and each pixel apart between the forms
  // that is not one of them)
  const flip = twice ? await ev(FLIP([...hd.map((f, k) => (k ? 'head' + k : 'head')), 'again'], od.map((f, k) => (k ? 'old' + k : 'old')))) : null;
  const match = twice ? !!flip && flip.unexplained === 0 : !!c && c.apart === 0;
  const prof = await ev(`GLR.profile().map((r) => ({ name: r.name, ms: r.ms }))`);
  // (each program's longest link in a form, ms)
  const far5 = (rs) => { const m = {}; for (const r of rs) if (/^region(P|PK|PKid|PW|PKZ)$/.test(r.name) && r.ms != null) m[r.name] = Math.max(m[r.name] || 0, Math.round(r.ms)); return m; };
  const link = { head: far5(prof.slice(p0, p1)), old: far5(prof.slice(p1, p2)) };
  const I = info[at] = { head, old, again, cmp: c, same: s, link, logs: { head: old.dropped, old: again.dropped } };
  // (on Direct3D 11, where ANGLE links with FXC: no program's link in the form with the early return longer than in the
  // form without it by more than LINK_GROW or LINK_MS, #3791's bar; elsewhere the links are info)
  if (D3D) for (const n of Object.keys(link.old)) ok(`${at}: ${n} links within ${100 * LINK_GROW} % and ${LINK_MS} ms of its form without the early return (Direct3D 11)`, link.head[n] != null && link.head[n] <= link.old[n] * (1 + LINK_GROW) && link.head[n] <= link.old[n] + LINK_MS, link);
  if (twice) Object.assign(I, { draws: { head: hd.map((f) => f.h), old: od.map((f) => f.h) } });
  ok(`${at}: control: each form's frame held (two reads in a row the same)`, [...hd, ...od, again].every((f) => f.tries > 0), I);
  if (twice) Object.assign(I, { flip });
  if (twice) ok(`${at}: control: at most ${FLIP_PX} pixels differ between draws of one form (#3867)`, !!flip && flip.varying <= FLIP_PX, I);
  else ok(`${at}: control: the form with the early return drawn again is the same frame`, !!s && s.apart === 0, I);
  if (far) ok(`${at}: control: the frame has pixels of the far leaves' grey`, !!c && c.grey > 0, I);
  if (want) ok(`${at}: control: the frame drew through ${want}`, head[want] > 0 && old[want] > 0, I);
  ok(`${at}: the frame with the early return is ${twice ? 'the one without it but for the pixels each form flips between its own draws (#3867)' : 'byte-identical to the one without it'} (border pixels ${c ? c.border : '?'}, ${c ? c.borderApart : '?'} apart)`, match && !!c && c.borderApart === 0, I);
}
// (the case's scene: its steps and opacity, its last plane at rest with the links held and the finer stand-in up)
async function scene(name, steps, alpha) {
  await view(1200, 800, false, false);
  const ns = 'farearly' + Date.now();
  await seed(ns, { alpha: 1, shapes: [], steps, srcView: { cx: 0, cy: 0, s: 90 }, homAll: true });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps&glprof`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', ${alpha}), __cmwSet('paths', false), __cmwSet('dc', 'phase'), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, bare: true }), 1`); await settled({});
  await ev('__cmwSteps({ T: 0 }), 1'); await settled({});
  await settled({ max: 180000, until: `!__cmwSteps().moving && ${drawn}` });
  await ev('(GLR.holdLinks(true), 1)');
  await ev('__cmwSteps({ go: __cmwSteps().planes.length - 1, now: true }), 1');
  const f = await settled({ max: 200000, until: FINE, only: true });
  await settled({ max: 20000, until: '!__cmwSphere().running && !__cmwSphere().jobs.length', only: true });
  ok(`${name}: control: the finer stand-in is up with the links held`, f.ok, f);
}
// (the pane panned W/8 x H/10 with the button held, then zoomed out with it still down; a pair each)
async function panZoom(name) {
  const r = await ev(`(() => { const b = document.getElementById('canvasL').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()`);
  const x0 = r[0] + r[2] / 2, y0 = r[1] + r[3] / 2, x1 = x0 + Math.round(r[2] / 8), y1 = y0 + Math.round(r[3] / 10);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 16; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + (x1 - x0) * i / 16, y: y0 + (y1 - y0) * i / 16, button: 'left', buttons: 1 });
  await pair(`${name}, panned`, false, WANT[name]);
  const ring = await ev("__cmwSphere().entries.filter((e) => /^__svRing\\|/.test(e.slot)).map((e) => e.filled || 0)");
  ok(`${name}: the ring's mesh fills no far leaf`, ring.length > 0 && ring.every((f) => f === 0), ring);
  if (name === CASES[0][0]) {
    const src = await ev(`new Promise((done) => { GLR._srcRead = { on: true, clear: true, miss: 0 }; __cmwHideStrokes(false);
      requestAnimationFrame(() => requestAnimationFrame(() => { const s = GLR._srcRead; GLR._srcRead = null; __cmwHideStrokes(false);
        done({ draws: (s.draws || []).map((d) => d.progs) }); })); })`);
    ok(`${name}: the source readback draws no pre-mapped program`, src.draws.every((p) => p.every((n) => !/^regionP/.test(n))), src);
  }
  const s0 = (await ev("__cmwPlaneMenu().view('L')")).s;
  await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: x1, y: y1, deltaX: 0, deltaY: Math.log(ZOOM_OUT) / 0.0016 });
  info[`${name}, zoom`] = +(s0 / (await ev("__cmwPlaneMenu().view('L')")).s).toFixed(3);
  await pair(`${name}, panned and zoomed out`, true, WANT[name]);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 });
  await ev('(GLR._farLate(false), GLR.holdLinks(false), 1)');
  await settled({ max: 120000, until: drawn });
}

const CASES = [['z^5 + z, then Cayley', [P5, CAYLEY], 1], ['z^5 + z, then Cayley, opacity 0.6', [P5, CAYLEY], 0.6], ['z^2, then z^5 + z, then Cayley', [P2, P5, CAYLEY], 1]];
// (what each case's frames must draw through: the layers below full opacity, the resolve where the sheets tie)
const WANT = { [CASES[1][0]]: 'layers', [CASES[2][0]]: 'resolve' };
for (const [name, steps, alpha] of CASES) {
  await scene(name, steps, alpha);
  if (!info.dpr) {
    info.dpr = await ev('devicePixelRatio');
    info.drawnBy = await ev("(() => { try { const g = GLR.gl, x = g && g.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; } catch (e) { return null; } })()");
    D3D = /Direct3D11|D3D11/i.test(info.drawnBy || '');
  }
  await panZoom(name);
  // (the first case: a glide frame held at x 0.5, the links free: the same programs on the moving path, no far leaf;
  // its wait's state kept where it runs out)
  if (name !== CASES[0][0]) continue;
  await ev('__cmwSteps({ x: 0.5 }), 1');
  const g = await settled({ max: 240000, until: '__cmwSteps().ready.ready' });
  if (!g.ok) info.glideWait = await ev('JSON.parse(JSON.stringify({ ready: __cmwSteps().ready, x: __cmwSteps().x, moving: __cmwSteps().moving, pend: GLR.pendingLinks, pane: __cmwPaneStatus("L") }))');
  ok(`${name}: control: the glide frame held at x 0.5 is ready`, g.ok, info.glideWait || g);
  await pair(`${name}, a glide held at x 0.5`, false, null, true);
  await ev('(GLR._farLate(false), 1)');
}
return { pass: fails.length === 0, fails, info };
