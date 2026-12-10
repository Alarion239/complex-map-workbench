// A Landscape glide onto a log's plane copies the sheets that plane's window shows (#3243), in two tiers (#3410, #3413):
// svGlideSheets' window for a log whose plane is the glide's b is, on the Landscape, at least the sheets the carried box
// shows on that plane (svSheetWins: sheet j of a log cut at 180° holds Im w in (−π + 2πj, π + 2πj]): the range of sheets
// the window shows, never fewer than the "sheets ±" choice (S.sheetW) each side, trimmed at its farther end (both, where
// as far) to the 12 copies SV_LATE_SHEETS_MAX keeps. The choice's copies, −W … W, are drawn for the whole glide; those
// past it are late: drawn from u SV_LATE_U (0.75), their alpha smoothstep(0.75, 0.95, u), with their seams. 1440 x 900,
// the Landscape, Everywhere, Im heights, the colour plane the last plane, lines and paths off, the pane's words off
// (held_frames.js wordsOff), sheets ± 2 (the default); a copy's sheet is its offset from the principal one
// (sheetCopies' offs):
// - √ then log at s ZOOM (×¼ of 75: the box's Im runs to about ±19, on sheets −3 … 3): the step glide 1 → 2 at u ½
//   copies the choice's sheets −2 … 2, none late; at u LATE_U (0.9) sheets −3 … 3, the sheets sheets ± 3 copies, with
//   ±3 and their seams late at alpha LATE_ALPHA and the rest whole; its arrival is within ARRIVE_RATIO of the arrival
//   with sheets ± 3 chosen (off plane 2 parked, as a share of the pixels);
// - at s 75 (the box's Im within ±3π: sheets −1 … 1) the copies are the choice's −2 … 2 at u ½ and at u 0.9, none late;
// - at s ZOOM / 2 (×⅛: Im to about ±38, sheets −6 … 6) the copies are −2 … 2 at u ½, and −6 … 6 at u 0.9 with ±3 … ±6
//   and their seams late at LATE_ALPHA; the arrival draws all 12 whole and is off plane 2 at most ARRIVE_RATIO times
//   ARRIVE_ALL, the arrival with every sheet the window shows copied for the whole glide (what is left: the relief's
//   ends in Re, past the float32 reach, svLandReach, at ±41.4 against the box's ±46);
// - no copy appears, or goes, at once, at ×⅛: from plane 1 parked (no copies) through the glide, frames du = 1/54 apart
//   (a glide's frame at 60 fps), each copy's and each seam's alpha (0 where it is not drawn) rises by at most APPEAR_MAX
//   a frame (the late fade's smoothstep over 0.2 of u by at most about 0.14), and none drawn is left out of a later
//   frame (the principal sheet's seam, the principal surface's own, opaque from the glide's start, is not one of them);
// - the late copies fade in, not pop, at ×⅛: over the fade (u 0.75 to about 0.95), frames du = 1/54 apart (a glide's
//   frame at 60 fps) change at most FADE_RATIO times as much as the same frames with every copy whole (glideFade 1),
//   the largest such change, as a share of the pixels and as the mean channel difference (the glide's own motion there
//   is two to three times the mid glide's, so the mid glide is no measure for it); the fade's own steps: each frame's mean
//   channel difference from the same frame with every copy whole (the share of the late copies not yet drawn) changes
//   from one frame to the next by at most FADE_STEP of its largest (a smoothstep over 0.2 of u moves alpha by at most
//   about 0.14 a frame; a pop, the copies drawn whole at once, by all of it); and the frames at u 0.75 ∓ 0.005 differ
//   at most FADE_RATIO times as much as those at u 0.5 ∓ 0.005;
// - at s ZOOM panned to Im PAN_Y (the carried box's Im from about −35 to 4, sheets −6 … 1): at u 0.9 the copies are
//   −6 … 2 (the choice's 2 above), −6 … −3 late, the window's own, and no +4;
// - on the phone (390 x 844) at ×⅛, whose window shows sheets −6 … 6 too, the arrival draws them all whole and is off
//   plane 2 at most ARRIVE_RATIO times ARRIVE_PHONE, the same arrival's on the phone;
// - the Plane's glide is not changed: on the Plane, svGlideSheets keeps the choice's window (steps_glide_sheets_cmd.js's
//   log row, −2 … 2 at s 12).
// In two parts (CMW_ONLY=<part> runs one, as CI does: ci/browser_suites.js; none set, both in turn): tiers, the copies
// and the arrivals; fade, the late fade at ×⅛ and the frame walk. A command file for a CDP daemon (test/cdp_kit
// README); CI runs tiers in the views-2 shard and fade in views-2b (ci/browser_shards.js). Prints {pass, fails, info}.
const fails = [], info = {}, ONLY = process.env.CMW_ONLY || '';
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the arrival: u = 1 − NEAR
const ARRIVE_RATIO = 1.25;            // an arrival's share off plane 2, at most this times its reference's
const ARRIVE_ALL = 0.025;             // ×⅛, sheets ± 2: the arrival with every window sheet copied the whole glide
const FADE_RATIO = 1.25;              // the late fade's largest frame-to-frame change, at most this times its reference's
const FADE_STEP = 0.25;               // the fade's largest step a frame, at most this share of its whole
const LATE_U = 0.9, LATE_ALPHA = 0.84375;   // smoothstep(0.75, 0.95, 0.9)
const ARRIVE_PHONE = 0.002;          // ×⅛ on the phone, sheets ± 2: the arrival with every window sheet copied
const APPEAR_MAX = 0.15;              // a copy's alpha, at most this much higher than a frame before
const DU = 1 / 54, FADE_N = 11;       // a frame's du, and the frame pairs compared over the fade
const PAN_Y = -15;                    // the panned view's centre, Im (the carried box's Im from about −35 to 4)
const ZOOM = 18.75;                   // px per unit: ×¼ of the scene's 75
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), LOG = step('log', { cut: 180, k: 0 });
let PHONE = false;
await view(1440, 900, false, false);
// the chain √ then log on the Landscape at scale s, Im heights, sheets ± W, parked on plane 2 and kept as tag (on the
// phone, whose layout has no heights buttons, Im heights set as the button sets them)
const open = async (s, W, tag, cy = 0) => {
  await loadView('steps', 'landsheetwin' + Date.now(), { shapes: [], steps: [ROOT, LOG], sheets: false, sheetW: W, srcView: { cx: 0, cy, s } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  if (PHONE) await ev(`__cmwSet('height', 'im'); 1`);
  else ok(`${tag}: the Landscape has the Im heights button`, await ev(`(() => { const b = document.querySelector('#heightSeg button[data-v="im"]'); if (b) b.click(); return !!b; })()`), null);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ span: null, go: 2, now: true }); 1');
  await settled({ max: 60000 });
  ok(`${tag}: plane 2 parked is still`, await grab(tag), null);
};
// the step glide 1 → 2 held at u, kept as tag: its sheet copies (non-seam: sheets, their sheets' offsets ks, the late
// ones' lateKs, each's alpha by offset, alpha) and seams (seams, the late ones' lateSeams and their alphas, seamAlpha)
// (each: every copy's and seam's alpha by its sheets' offsets, the principal sheet's seam left out)
const EACH = 'const each = (all) => Object.fromEntries(all.filter((c) => c.offs).map((c) => [(c.seam ? "s" : "c") + c.offs.join(","), +c.alpha]));';
const hold = async (u, tag) => {
  await ev(`__cmwSteps({ span: null, x: ${1 + u} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return JSON.parse(await ev(`JSON.stringify((({ u, sheetCopies }) => {
    ${EACH}
    const all = sheetCopies || [], cs = all.filter((c) => !c.seam), ss = all.filter((c) => c.seam), k = (c) => (c.offs || [])[0], up = (a, b) => a - b;
    return { u, sheets: cs.length, ks: cs.map(k).sort(up), lateKs: cs.filter((c) => c.late).map(k).sort(up), alpha: Object.fromEntries(cs.map((c) => [k(c), +(+c.alpha).toFixed(4)])),
      seams: ss.length, lateSeams: ss.filter((c) => c.late).length, seamAlpha: ss.filter((c) => c.late).map((c) => +(+c.alpha).toFixed(4)), each: each(all) };
  })(__cmwLandCarry() || {}))`));
};
const KS = (ks) => JSON.stringify(ks);
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((k) => k !== 0);
const near = (a, b) => Math.abs(a - b) <= 1e-3;
// the copies at u LATE_U: ks the sheets, late those past the choice, at LATE_ALPHA with their seams, the rest whole
const tiers = (r, ks, late, what) => {
  ok(`${what}: at u ${LATE_U} the copies are sheets ${KS(ks)}`, KS(r.ks) === KS(ks), r);
  ok(`${what}: at u ${LATE_U} the late copies are sheets ${KS(late)}`, KS(r.lateKs) === KS(late), r);
  ok(`${what}: at u ${LATE_U} the late copies' alpha is ${LATE_ALPHA}, the others' 1`, r.ks.every((k) => near(r.alpha[k], late.includes(k) ? LATE_ALPHA : 1)), r);
  ok(`${what}: at u ${LATE_U} the late copies' seams come with them, at their alpha`, r.lateSeams === late.length && r.seamAlpha.every((a) => near(a, LATE_ALPHA)), r);
};
// ×¼, sheets ± 2 and ± 3
const quarter = async () => {
  const r = info.quarter = {};
  await open(ZOOM, 2, 'Q p2');
  r.mid = await hold(0.5, 'Q mid');
  ok(`√ then log at s ${ZOOM}, sheets ± 2: the step glide at u ½ copies the choice's sheets −2 … 2, none late`, KS(r.mid.ks) === KS(range(-2, 2)) && !r.mid.lateKs.length && !r.mid.lateSeams, r.mid);
  r.late = await hold(LATE_U, 'Q late');
  tiers(r.late, range(-3, 3), [-3, 3], `√ then log at s ${ZOOM}, sheets ± 2`);
  await hold(1 - NEAR, 'Q arrival');
  r.arrivalOff = (await compare('Q arrival', 'Q p2')).frac;
  await open(ZOOM, 3, 'Q3 p2');
  r.late3 = await hold(LATE_U, 'Q3 late');
  await hold(1 - NEAR, 'Q3 arrival');
  r.arrivalOff3 = (await compare('Q3 arrival', 'Q3 p2')).frac;
  ok(`at s ${ZOOM}, sheets ± 2 copies at u ${LATE_U} the sheets sheets ± 3 copies`, KS(r.late.ks) === KS(r.late3.ks), r);
  ok(`at s ${ZOOM}, sheets ± 2: the arrival is off plane 2 at most ${ARRIVE_RATIO} times as much as with sheets ± 3`, r.arrivalOff <= ARRIVE_RATIO * r.arrivalOff3, r);
};
// s 75, sheets ± 2: the choice's window
const atDefault = async () => {
  const r = info.default = {};
  await open(75, 2, 'D p2');
  r.mid = await hold(0.5, 'D mid');
  r.late = await hold(LATE_U, 'D late');
  for (const [u, q] of [[0.5, r.mid], [LATE_U, r.late]]) ok(`√ then log at s 75, sheets ± 2: the step glide at u ${u} copies sheets −2 … 2, none late`, KS(q.ks) === KS(range(-2, 2)) && !q.lateKs.length && !q.lateSeams, q);
};
// ×⅛, sheets ± 2: the window's −6 … 6, late past the choice; the arrival
const eighth = async () => {
  const r = info.eighth = {};
  await open(ZOOM / 2, 2, 'E p2');
  r.mid = await hold(0.5, 'E mid');
  ok(`√ then log at s ${ZOOM / 2}, sheets ± 2: the step glide at u ½ copies the choice's sheets −2 … 2, none late`, KS(r.mid.ks) === KS(range(-2, 2)) && !r.mid.lateKs.length && !r.mid.lateSeams, r.mid);
  r.late = await hold(LATE_U, 'E late');
  tiers(r.late, range(-6, 6), [-6, -5, -4, -3, 3, 4, 5, 6], `√ then log at s ${ZOOM / 2}, sheets ± 2`);
  r.arrival = await hold(1 - NEAR, 'E arrival');
  ok(`at s ${ZOOM / 2}: the arrival draws sheets −6 … 6 whole`, KS(r.arrival.ks) === KS(range(-6, 6)) && Object.values(r.arrival.alpha).every((a) => a === 1), r.arrival);
  r.arrivalOff = (await compare('E arrival', 'E p2')).frac;
  ok(`at s ${ZOOM / 2}, sheets ± 2: the arrival is off plane 2 at most ${ARRIVE_RATIO} times ${ARRIVE_ALL}, every window sheet's`, r.arrivalOff <= ARRIVE_RATIO * ARRIVE_ALL, r.arrivalOff);
};
// ×⅛, sheets ± 2: the late fade, the frame walk
const fade = async () => {
  const r = info.fade = {};
  PHONE = false;
  await view(1440, 900, false, false);
  await open(ZOOM / 2, 2, 'E p2');
  // (the largest change between frames DU apart from u0 on, FADE_N pairs: as a share of the pixels and as the mean;
  // held: each frame's copies)
  const steps = async (u0, tag) => {
    let frac = 0, mean = 0;
    const held = [await hold(u0, `${tag}0`)];
    for (let i = 1; i <= FADE_N; i++) {
      held.push(await hold(u0 + i * DU, `${tag}${i}`));
      const d = await compare(`${tag}${i - 1}`, `${tag}${i}`);
      frac = Math.max(frac, d.frac); mean = Math.max(mean, d.mean);
    }
    return { frac, mean, held };
  };
  const late = await steps(0.75, 'E f');
  await ev('__cmwSteps({ glideFade: 1 }); 1');
  const whole = await steps(0.75, 'E w');
  await ev('__cmwSteps({ glideFade: null }); 1');
  r.fadeLate = { frac: late.frac, mean: late.mean }; r.fadeWhole = { frac: whole.frac, mean: whole.mean };
  ok(`at s ${ZOOM / 2}: the late fade's largest frame-to-frame change is at most ${FADE_RATIO} times the same frames' with every copy whole`, r.fadeLate.frac <= FADE_RATIO * r.fadeWhole.frac && r.fadeLate.mean <= FADE_RATIO * r.fadeWhole.mean, r);
  // (each fade frame's mean difference from the same frame whole, and its largest step a frame)
  r.gap = [];
  for (let i = 0; i <= FADE_N; i++) r.gap.push((await compare(`E f${i}`, `E w${i}`)).mean);
  r.gapStep = Math.max(...r.gap.slice(1).map((g, i) => Math.abs(g - r.gap[i])));
  ok(`at s ${ZOOM / 2}: the fade's own step a frame is at most ${FADE_STEP} of its whole`, r.gapStep <= FADE_STEP * Math.max(...r.gap), { gap: r.gap, step: r.gapStep });
  // (the copies frame by frame: plane 1 parked, the glide at u = i DU before the fade's frames, those, and the arrival)
  const walk = [{ u: 0, each: {} }];
  for (let i = 1; i * DU < 0.75; i++) {
    const u = i * DU;
    await ev(`__cmwSteps({ span: null, x: ${1 + u} }); 1`);
    await settled({ max: 60000, until: `Math.abs(((__cmwLandCarry() || {}).u ?? -1) - ${u}) < 1e-9` });
    walk.push(JSON.parse(await ev(`JSON.stringify((() => { ${EACH} const c = __cmwLandCarry() || {}; return { u: c.u, each: each(c.sheetCopies || []) }; })())`)));
  }
  walk.push(...late.held, await hold(1 - NEAR, 'E arrival'));
  let rise = { by: 0 }, gone = null;
  for (let i = 1; i < walk.length; i++) {
    const a = walk[i - 1], b = walk[i];
    for (const [k, v] of Object.entries(b.each)) if (v - (a.each[k] || 0) > rise.by) rise = { by: +(v - (a.each[k] || 0)).toFixed(4), k, u: [a.u, b.u] };
    for (const k of Object.keys(a.each)) if (!(k in b.each) && !gone) gone = { k, u: [a.u, b.u] };
  }
  r.walk = { frames: walk.length, rise, gone };
  ok(`at s ${ZOOM / 2}: no copy or seam appears at once: its alpha rises by at most ${APPEAR_MAX} a frame`, rise.by <= APPEAR_MAX, r.walk);
  ok(`at s ${ZOOM / 2}: no copy or seam drawn is left out of a later frame`, !gone, r.walk);
  const pair = async (u, tag) => { await hold(u - 0.005, `${tag}a`); await hold(u + 0.005, `${tag}b`); return compare(`${tag}a`, `${tag}b`); };
  r.startMid = await pair(0.5, 'E s½');
  r.start = await pair(0.75, 'E s¾');
  ok(`at s ${ZOOM / 2}: the frames at u 0.75 ∓ 0.005 differ at most ${FADE_RATIO} times as much as at u 0.5 ∓ 0.005`, r.start.frac <= FADE_RATIO * r.startMid.frac && r.start.mean <= FADE_RATIO * r.startMid.mean, r);
};
// ×¼ panned to Im PAN_Y: the window's own sheets
const panned = async () => {
  const r = info.panned = {};
  await open(ZOOM, 2, 'P p2', PAN_Y);
  r.late = await hold(LATE_U, 'P late');
  ok(`√ then log at s ${ZOOM} panned to Im ${PAN_Y}: at u ${LATE_U} the copies are the window's sheets −6 … 2 with −6 … −3 late, and no +4`, KS(r.late.ks) === KS(range(-6, 2)) && KS(r.late.lateKs) === KS([-6, -5, -4, -3]), r.late);
};
// the phone at ×⅛, sheets ± 2: the arrival
const phone = async () => {
  const r = info.phone = {};
  PHONE = true;
  await view(390, 844, true, true);
  await open(ZOOM / 2, 2, 'F p2');
  r.arrival = await hold(1 - NEAR, 'F arrival');
  ok(`on the phone at s ${ZOOM / 2}: the arrival draws sheets −6 … 6 whole`, KS(r.arrival.ks) === KS(range(-6, 6)) && Object.values(r.arrival.alpha).every((a) => a === 1), r.arrival);
  r.arrivalOff = (await compare('F arrival', 'F p2')).frac;
  ok(`on the phone at s ${ZOOM / 2}, sheets ± 2: the arrival is off plane 2 at most ${ARRIVE_RATIO} times ${ARRIVE_PHONE}, every window sheet's`, r.arrivalOff <= ARRIVE_RATIO * ARRIVE_PHONE, r.arrivalOff);
};
const PARTS = { tiers: [quarter, atDefault, eighth, panned, phone], fade: [fade] };
if (ONLY && !PARTS[ONLY]) throw new Error(`CMW_ONLY: no part ${ONLY} (${Object.keys(PARTS).join(', ')})`);
for (const [name, runs] of Object.entries(PARTS)) if (!ONLY || ONLY === name) for (const run of runs) await run();
return { pass: fails.length === 0, fails, info };
