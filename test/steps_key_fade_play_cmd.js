// A glide into a plane whose sheet key has no points keys its frames by the glide's own poles. Where those are poles of
// the map up to the glide's source plane, F_{b-1} (#3267), they leave the frame's argmin: the frame is the end key's
// picture (no-fade), mixed with the start key's front by the start share 1 - smoothstep(0, 0.25, max(u, t)), t the
// motion's own time from the step's u = 0 end (u under Play, the ease's argument tau on an arrow leaving the plane,
// 1 - tau on one arriving), 0 from u 0.25 on (the consultant's decision 7886802119, rvC 7886900524 / 7886908501).
// Step 3 of [Joukowski, Cayley, z⁵ − 2z + 1], colour from z, played on the fixed clock (1000/60 ms a frame), every
// frame of #canvasL recorded with its u and its start share (__cmwSteps().glide.start), at s 90 (×1) and 22.5 (×¼):
//  - the share moves by at most SHARE_STEP a frame, under Play, the arrow to plane 3 and the arrow back to plane 2;
//  - flashes (a frame more than 24 levels from both neighbours where they agree within 6, over the pane): at most each
//    case's ratchet (rvC 7886089869, 7888728850, 7899883212), the arrow at ×¼ in two parts: u < 0.25 (the
//    dissolve's, #3267) and u >= 0.25 (the no-fade frames', #3935 / #3936);
//  - from u 0.25 on, Play's frames are byte-identical to the same Play keyed without the fading poles
//    (__cmwSteps({ keyPoles: false })), and none takes a start share;
//  - an arrow glide started from u 0.5 parked: no frame takes a start share, each byte-identical to the same glide
//    without the fading poles;
//  - an arrow glide stopped at its first frame past u HALT_U, where its share is still above 0 (__cmwSteps({ halt })):
//    the frame parked there is the last moving frame, its share kept;
//  - the arrow back from plane 3: its arrival on plane 2 (the last moving frame against the frame at rest, pixels more
//    than 24 levels apart) changes no more of the pane than today's (ARRIVE_MAX); that the pixels it newly changes are
//    anti-aliasing steps (each within the 3x3 colour range of its own neighbourhood at rest) is info, not a row
//    (rest.edge, rest.out: the share and the count of the arrival's pixels outside that range): which pixels are newly
//    changed is known only against base's frame, which no build here draws (#3936, rvC's 8066290792).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const SHARE_STEP = 0.12, SHARE_END = 0.25;
// (flashes, total and worst frame: the readings of #3267's dissolve at 667d5d2f2 on llvmpipe, Vulkan 1.4.318, the same
// in three runs on the fixed clock, the ratchets rvC's 7899883212 sets; the arrow's at ×¼ split as rvC's 7888728850
// rules: 58 below u 0.25, 254 from there, 312 in all, worst 66)
// (play 22.5's 36 flashes, #3936: frame 5's one-frame pop at (419, 316), u 0.1111, share 0.583, is counted. The pop is
// drawn at base 2d2868914 too (35 there), where frame 4 holds a hard edge (164/143/61) and the detector's "neighbours
// agree" condition fails; the blended start front draws 172/145/84 there, so frames 4 and 6 agree within 6 and the pop
// is a flash. The worst frame is 3. Without the pop, #4135, the total is 35.)
const FLASH = { 'play 90': [282, 41], 'play 22.5': [36, 3], 'arrow 90': [2063, 307], 'arrow 22.5': [312, 66] };
const FLASH_X025_IN = 58, FLASH_X025_OUT = 254;
// pixels: the arrival on plane 2 by the arrow back, 22549 on llvmpipe, 6 runs (base 2d2868914: 22470, 79 or 0.4 %
// fewer), from two causes. (1) The start front's switch edges, anti-aliased (#3936): 69 px. The last moving frame
// (share 0.984) differs from base's in 768 pixels, all inside base's 3x3 colour range (mixed edge values; 618 of them
// on a hard edge at base); against the rest frame 101 pixels newly differ and 32 no longer do. (2) The jump guard
// (steps_key_fade_dots): 10 px where the pair's two preimages swap tie order inside a quad, drawn as the front instead
// of taking up to a quarter of the runner-up's colour, the leak that drew the dots. `edge` in the row's info is the share of the arrival's pixels
// (0.0114) within their own 3x3 rest-frame range and `out` the count beyond it: recorded, not a row, because which
// pixels are newly changed is known only against base's frame, and the arrival's other pixels change by whole regions,
// not by an edge step.
const ARRIVE_MAX = 22549;
const PARK_X = 2.5;
const HALT_U = 0.02;               // (the arrow's u at tau 0.17, its share about 0.2: the ease reaches tau 0.25 at u 0.0625)
const WAIT = 120000;               // ms
const CAYLEY = { type: 'mobius', params: { a: '1', b: '-i', c: '1', d: 'i' }, on: true };
const P5 = { type: 'poly', params: { co: '1, 0, 0, 0, -2, 1' }, on: true };
const DOWN = [{ type: 'joukowski', params: {}, on: true }, CAYLEY, P5];
const DRAWN = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
// (the scene at s, at rest on plane w₂ with step 3's pole tracks whole, colour from z; keyPoles false: without the
// fading poles)
const open = async (s, keyPoles) => {
  const ns = 'svkp' + Date.now();
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: [], steps: DOWN, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s }, homAll: false };
  await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await adopted();
  await ev(`__cmwSet('alpha', 1), __cmwSet('paths', false), __cmwSteps({ keyPoles: ${keyPoles} }), 1`);
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true })`); await settled({});
  await ev('__cmwSteps({ T: 0 })'); await settled({});
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ go: 2, now: true }), 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && __cmwSvFixed() && ${DRAWN}` });
  await settled({ max: 60000, until: `(() => { const k = __cmwSvKey(3, 0.5); return !!k.tracks && k.tracks.k >= k.tracks.of; })()` });
};
// the recorder: each frame of step 3's glide whose u changed, its u, start share, pixels and a hash of them; halt: the
// glide stopped at its first frame past u HALT_U
const record = (halt) => `(() => { window.__rec = []; window.__halted = false; window.__recOn = true; const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); let lastU = null;
  const hash = (d) => { let h = 2166136261; for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619); return h >>> 0; };
  const tick = () => { if (!window.__recOn) return; const g = __cmwSteps().glide, u = g && g.b === 3 ? g.u : null; if (u != null && u !== lastU) { g2.drawImage(cv, 0, 0); const d = new Uint8Array(g2.getImageData(0, 0, c2.width, c2.height).data); window.__rec.push({ u, s: g.start, h: hash(d), d }); lastU = u; ${halt ? `if (u > ${HALT_U} && !window.__halted) { __cmwSteps({ halt: true }); window.__halted = true; }` : ''} } requestAnimationFrame(tick); }; requestAnimationFrame(tick); return 1; })()`;
// the recorded frames' u, shares, hashes and flashes (each frame k's pixels more than 24 levels from both k - 1 and
// k + 1, where those two agree within 6); then the pixels are let go
const READ = `(() => { window.__recOn = false; const R = window.__rec, mx = (a, b, i) => Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])), flick = [0];
  for (let k = 1; k + 1 < R.length; k++) { const a = R[k - 1].d, b = R[k].d, c = R[k + 1].d; let n = 0; for (let i = 0; i < a.length; i += 4) if (mx(a, c, i) <= 6 && mx(a, b, i) > 24 && mx(c, b, i) > 24) n++; flick.push(n); }
  flick.push(0);
  const out = { us: R.map((r) => r.u), s: R.map((r) => r.s), h: R.map((r) => r.h), flick };
  window.__recLast = R.length ? R[R.length - 1].d : null; window.__rec = null; return out; })()`;
const settle = () => settled({ max: 300000, until: `!__cmwSteps().moving && !__cmwSteps().play && __cmwSvFixed() && ${DRAWN}` });
// one glide on the fixed clock: 'play' over [2, 3], 'arrow' to plane 3, 'back' from plane 3 to 2, 'park' the arrow to
// plane 3 from x PARK_X, 'halt' the arrow to plane 3 stopped past u HALT_U
const glide = async (s, mode, keyPoles = true) => {
  await open(s, keyPoles);
  if (mode === 'back') { await ev(`__cmwSteps({ go: 3, now: true }), 1`); await settle(); }
  if (mode === 'park') { await ev(`__cmwSteps({ x: ${PARK_X} }), 1`); await settled({ max: WAIT, until: `__cmwSvX() === ${PARK_X} && __cmwSvFixed() && ${DRAWN}` }); }
  await ev(record(mode === 'halt'));
  if (mode === 'play') await ev(`__cmwSteps({ range: [2, 3] }), __cmwSteps({ clock: 1000 / 60 }), __cmwSteps({ play: true }), 1`);
  else await ev(`__cmwSteps({ clock: 1000 / 60 }), __cmwSteps({ go: ${mode === 'back' ? 2 : 3} }), 1`);
  // (a halted arrow stays parked off the plane, moving by __cmwSteps(): it is settled once halted and drawn)
  if (mode === 'halt') await settled({ max: WAIT, until: `window.__halted && !__cmwSteps().anim && __cmwSvFixed() && ${DRAWN}` });
  else await settle();
  const r = await ev(READ);
  // (the frame at rest where the glide ended: its pixels against the last recorded frame's, more than 24 levels apart,
  // and its share)
  r.rest = await ev(`(() => { const cv = document.getElementById('canvasL'), c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g2 = c2.getContext('2d'); g2.drawImage(cv, 0, 0); const d = g2.getImageData(0, 0, c2.width, c2.height).data, L = window.__recLast; let n = 0; let edge = 0; const W = c2.width, H = c2.height;
    if (L) for (let i = 0; i < d.length; i += 4) if (Math.max(Math.abs(d[i] - L[i]), Math.abs(d[i + 1] - L[i + 1]), Math.abs(d[i + 2] - L[i + 2])) > 24) { n++; const x = (i >> 2) % W, y = ((i >> 2) / W) | 0; let within = true; for (let c = 0; c < 3 && within; c++) { let lo = 255, hi = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const v = d[(Y * W + X) * 4 + c]; if (v < lo) lo = v; if (v > hi) hi = v; } if (L[i + c] < lo || L[i + c] > hi) within = false; } if (within) edge++; }
    window.__recLast = null; const g = __cmwSteps().glide; return { apart: n, edge: n ? +(edge / n).toFixed(4) : null, out: n - edge, s: g ? g.start : null, u: g ? g.u : null }; })()`);
  await ev(`__cmwSteps({ clock: 0 }), __cmwSteps({ range: null }), 1`);
  return r;
};
const stepMax = (r) => r.s.reduce((m, s, k) => (k ? Math.max(m, Math.abs((s || 0) - (r.s[k - 1] || 0))) : m), 0);
const sum = (a) => a.reduce((x, y) => x + y, 0);

try {
  await view(1200, 800, false, false);
  const runs = info.runs = {};
  for (const [s, mode] of [[90, 'play'], [22.5, 'play'], [90, 'arrow'], [22.5, 'arrow'], [90, 'back']]) {
    const r = await glide(s, mode);
    const key = `${mode} ${s}`, step = stepMax(r), paying = r.s.filter((x) => x > 0).length;
    runs[key] = { frames: r.us.length, step: +step.toFixed(4), paying, flash: sum(r.flick), worst: Math.max(...r.flick), rest: r.rest };
    ok(`${key}: the start share moves by at most ${SHARE_STEP} a frame`, step <= SHARE_STEP, runs[key]);
    ok(`${key}: no start share from u ${SHARE_END} on`, r.us.every((u, k) => u < SHARE_END || !(r.s[k] > 0)), r.us.map((u, k) => [u, r.s[k]]).filter(([u, x]) => u >= SHARE_END && x > 0));
    if (FLASH[key]) ok(`${key}: flashes at most ${FLASH[key][0]} in all, ${FLASH[key][1]} in a frame (the ratchets)`, sum(r.flick) <= FLASH[key][0] && Math.max(...r.flick) <= FLASH[key][1], runs[key]);
    if (key === 'arrow 22.5') {
      const inside = sum(r.flick.filter((_, k) => r.us[k] < SHARE_END)), past = sum(r.flick.filter((_, k) => r.us[k] >= SHARE_END));
      runs[key].split = [inside, past];
      ok(`${key}: flashes at most ${FLASH_X025_IN} below u ${SHARE_END} (#3267) and ${FLASH_X025_OUT} from there (#3935 / #3936)`, inside <= FLASH_X025_IN && past <= FLASH_X025_OUT, runs[key]);
    }
    if (key === 'back 90') ok(`back 90: the arrival on plane 2 changes at most ${ARRIVE_MAX} pixels`, r.rest.apart <= ARRIVE_MAX, r.rest);
    if (mode === 'play') {
      const n = await glide(s, 'play', false), same = r.us.every((u, k) => u < SHARE_END || (n.us[k] === u && n.h[k] === r.h[k]));
      ok(`${key}: from u ${SHARE_END} on each frame is byte-identical to Play without the fading poles`, same && n.us.length === r.us.length, { frames: [r.us.length, n.us.length], differ: r.us.map((u, k) => [u, r.h[k] === n.h[k]]).filter(([u, eq]) => u >= SHARE_END && !eq) });
    }
  }
  // (an arrow started from u 0.5 parked: the motion starts mid-step, its share u's alone, 0 there)
  const p = await glide(90, 'park'), pn = await glide(90, 'park', false);
  runs.park = { frames: p.us.length, shares: p.s.filter((x) => x > 0).length };
  ok(`the arrow from x ${PARK_X}: no frame takes a start share`, p.s.every((x) => !(x > 0)), runs.park);
  ok(`the arrow from x ${PARK_X}: each frame byte-identical to the same glide without the fading poles`, p.h.length === pn.h.length && p.h.every((h, k) => h === pn.h[k] && p.us[k] === pn.us[k]), { frames: [p.h.length, pn.h.length] });
  // (an arrow stopped past u HALT_U: the frame parked there keeps the last moving frame's share and picture)
  const h = await glide(90, 'halt');
  runs.halt = { u: h.us[h.us.length - 1], s: h.s[h.s.length - 1], rest: h.rest };
  ok(`the arrow stopped past u ${HALT_U}: it stopped there with a start share`, h.rest.u > HALT_U && h.rest.u < SHARE_END && h.s[h.s.length - 1] > 0, runs.halt);
  ok(`the arrow stopped past u ${HALT_U}: the frame at rest is the last moving frame, its share kept`, h.rest.apart === 0 && h.rest.s === h.s[h.s.length - 1], runs.halt);
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
