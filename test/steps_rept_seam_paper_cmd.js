// A Repeat chain's plane shows no paper where the first covering member changes at the region's edge (#4140). The
// scene is the gallery's Newton's map for z³ − 1 (test/lib/parked_kit.js) repeated ×3 and ×5, parked on plane 1, Inside
// regions, with the colour plane at the source (T 0) in the Plain style (phase alone: the colour plane draws no line
// of its own, so a colour jump is a jump of the member) and drawn bare (__cmwSteps({ bare }): the colour layer alone).
// The gallery square [−2, 2]² covers every pixel of these planes (steps_parked_repeat_cmd.js's coverage row), so each
// pixel is covered in full: where the first covering member in the solver's root order leaves the square (the image of
// the square's edge), the next one covers the rest of the pixel, and no paper shows through at the regions' opacity.
// A pixel that shows paper is one whose colour changes with the paper's: it is read with the page's light theme and
// with its dark one (data-theme), the same frame held still, and the two differ there.
// - at rest, ×3 and ×5: no pixel inside the canvas less MARGIN of its shorter side on every side (the rulers) differs
//   by more than PAPER_TOL levels in a channel between the two themes: at most PAPER_MAX;
// - in the glide (held still on the rail at x: test/lib/held_frames.js's hold, each a REPT frame with a head, the
//   glide record's ops), ×3 and ×5, at x of GLIDE_US (none a copy's end at ×3 or ×5; 0.15 and 0.18 in the first copy
//   at both, 0.3 in it at ×3, where the head is the frame's one level): the same. A first copy's frame covers the
//   window once its copy has glided about 0.45 of the way (x 0.1 at ×3, s 0.3, reads 48,980 pixels of paper beyond the
//   square's image; 0.15, s 0.45, none: one run, llvmpipe, Vulkan 1.4.318, 2026-12-27), so its cells lie past that;
// - control: plane 0's frame (the square on the paper, its paper outside the square) differs between the themes at
//   more than PAPER_CONTROL_MIN of its pixels, so the reading sees the paper.
// Each frame's record of the glide (its ops and the regions' opacity, alpha) is in info.
// Must-fail: at 6b0a193c1 the frames read paper pixels along the image of the square's edge where the first member
// changes (the edge of the purple region and of the notches beside the branch points): at rest 404 (×3) and 0 (×5);
// held at x 0.45, 0.55, 0.7, 0.85: 368, 296, 366, 386 (×3) and 388, 382, 208, 24 (×5); the control 63,330 of 311,308
// pixels (the same in 3 runs, llvmpipe, Vulkan 1.4.318, 2026-12-26). There the REPT walk admits the first member's
// partial leaf and then the next member's full one, and the composite orders the two by the inverse pass's key order
// (02-glsl-inverse.js's ixAdmit and ixTieOrder), not by the walk: the full leaf in front at the regions' opacity, the partial one
// behind it as the farthest layer, opaque in its coverage alone, so the paper shows through the rest of the pixel. At
// opacity 1 the same pixels are the full leaf's colour alone, a hard step with no blend. The first copy's cells: at
// e9a38a1bd their frames are the plain ops AFF RAT3 AFF, not one REPT op (the REPT row fails there).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the steps view (ci/suite_views.js). Prints
// {pass, fails, info}.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const VIEW_W = 1200, VIEW_H = 800;     // px: the page
const SETTLE = 60000;                  // ms: the waits for the page and for the plane
const MARGIN = 0.14;                   // share of the canvas's shorter side left out on every side (the rulers)
const NS = [3, 5];                     // the gallery's repeat counts
const GLIDE_US = [0.15, 0.18, 0.3, 0.45, 0.55, 0.7, 0.85];
// PAPER_TOL: levels (0..255) by which a pixel's channel may differ between the themes and still show no paper: the
// papers differ by about 240 levels, so 3 is a pixel's coverage short of whole by about 1.25 %. PAPER_MAX: such pixels
// a frame may have. A pixel covered in full composites its farthest layer opaque and draws no paper at all, so the bar
// is 0 (a bound by construction, not a reading)
const PAPER_TOL = 3, PAPER_MAX = 0;
// PAPER_CONTROL_MIN: the least share of plane 0's window that differs between the themes (the square [−2, 2]² at
// 140 px a unit leaves the paper on both sides of it, over a third of the window)
const PAPER_CONTROL_MIN = 0.1;
const { PARKED_DRAWN, loadGallery, parkInside } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'parked_kit.js'), 'utf8'))({ ev, settled, exampleNames });
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const ready = () => settled({ max: SETTLE, until: 'typeof __cmwExample === "function" && typeof __cmwSteps === "function" && !!window.GLR' });
// the window the rows read, as fractions of the pane
const winOf = async () => {
  const [W, H] = await ev("(() => { const c = document.getElementById('canvasL'); return [c.width, c.height]; })()");
  const m = Math.round(Math.min(W, H) * MARGIN);
  return { x: [m / W, 1 - m / W], y: [m / H, 1 - m / H] };
};
// the frame drawn now, read with the light and the dark theme (each once the canvas holds still, until: the page
// condition the frame waits for first) -> compare()'s answer with tol PAPER_TOL over win, and the glide's record
const themes = async (tag, win, until) => {
  const flip = (dark) => ev(`(() => { const e = document.documentElement; if (${dark}) e.setAttribute('data-theme', 'dark'); else e.removeAttribute('data-theme'); __cmwSteps({ bare: true }); return 1; })()`);
  await settled({ max: SETTLE, until });
  const light = await grab(tag + ':light');
  await flip(true); await settled({ max: SETTLE, until });
  const dark = await grab(tag + ':dark');
  await flip(false); await settled({ max: SETTLE, until });
  const rec = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: g.u, path: g.path, ops: g.ops, alpha: g.alpha } : null; })()');
  const q = light && dark ? await compare(tag + ':light', tag + ':dark', win, null, { tol: PAPER_TOL }) : null;
  return { still: light && dark, paper: q ? q.over : null, max: q ? q.max : null, px: q ? q.px : null, rec };
};
const PANE_DRAWN = "!(__cmwPaneStatus('L') || { pending: true }).pending";
for (const n of NS) {
  const tag = `×${n}`;
  await view(VIEW_W, VIEW_H, false, false);
  await go(`http://localhost:${PORT}/test.html?view=steps&ns=rsp${Date.now()}&lang=en`);
  await ready();
  await loadGallery(SETTLE);
  await ev(`__cmwRepeat(1, ${n}); 1`); await settled({ max: SETTLE, panes: false });
  await parkInside(SETTLE);
  await ev("__cmwSet('dc', 'phase'), __cmwSteps({ T: 0, bare: true }), 1");
  const st = await settled({ max: SETTLE, until: PARKED_DRAWN });
  ok(`${tag}: the parked plane is drawn`, st.ok, st.busy);
  const win = await winOf(), I = info[tag] = { win };
  const rest = I.rest = await themes(`r${n}`, win, PARKED_DRAWN);
  ok(`${tag}, at rest: the frame holds still in both themes`, rest.still, rest);
  ok(`${tag}, at rest: at most ${PAPER_MAX} pixels show the paper (differ by more than ${PAPER_TOL} between the themes)`, rest.paper != null && rest.paper <= PAPER_MAX, rest);
  I.glide = {};
  for (const u of GLIDE_US) {
    const h = await hold(u);
    const g = I.glide[u] = Object.assign({ held: h.ok }, await themes(`g${n}:${u}`, win, PANE_DRAWN));
    ok(`${tag}, held at x ${u}: the frame is one REPT op, held still in both themes`, h.ok && g.still && !!g.rec && JSON.stringify(g.rec.ops) === '["REPT"]', g);
    ok(`${tag}, held at x ${u}: at most ${PAPER_MAX} pixels show the paper (differ by more than ${PAPER_TOL} between the themes)`, g.paper != null && g.paper <= PAPER_MAX, g);
    await ev('window.__svScrubUp && window.__svScrubUp(), 1');
  }
  if (n === NS[0]) {
    await ev('__cmwSteps({ go: 0, now: true }); 1'); await settled({ max: SETTLE, until: '!__cmwSteps().anim && !__cmwSteps().play' });
    const c = I.control = await themes(`c${n}`, win, PARKED_DRAWN);
    ok(`control: ${tag}, plane 0 (the square on the paper): more than ${PAPER_CONTROL_MIN} of the window differs between the themes`, c.still && c.paper > PAPER_CONTROL_MIN * c.px, c);
  }
}
return { pass: fails.length === 0, fails, info };
