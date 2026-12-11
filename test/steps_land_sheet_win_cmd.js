// A Landscape glide onto a log's plane copies the sheets that plane's window shows (#3243): svGlideSheets' window for
// a log whose plane is the glide's b is, on the Landscape, at least the sheets the carried box shows on that plane
// (svSheetWins: sheet j of a log cut at 180° holds Im w in (−π + 2πj, π + 2πj]): the range of sheets the window shows,
// never fewer than the "sheets ±" choice (S.sheetW) each side, trimmed at its farther end (both, where as far) to the 7
// copies svGlideSheets keeps (SV_GLIDE_SHEETS_MAX − 1). 1440 x 900, the Landscape, Everywhere, Im heights, the colour
// plane the last plane, lines and paths off, the pane's words off (held_frames.js wordsOff), sheets ± 2 (the default);
// a copy's sheet is its offset from the principal one (sheetCopies' offs):
// - √ then log at s ZOOM (×¼ of 75: the box's Im runs to about ±19, on sheets −3 … 3): the step glide 1 → 2 at u ½ copies
//   sheets −3 … 3, not −2 … 2; its arrival is within ARRIVE_RATIO of the arrival with sheets ± 3 chosen (off plane 2
//   parked, as a share of the pixels), which copies the same sheets;
// - at s 75 (the box's Im within ±3π: sheets −1 … 1) the copies are the choice's −2 … 2: no more draws than before;
// - at s ZOOM / 2 (×⅛: Im to about ±38, sheets −6 … 6) the range is trimmed at both ends to −3 … 3, symmetric (6 copies,
//   not 7 with +4 and without −4); its arrival off plane 2 recorded;
// - at s ZOOM panned to Im PAN_Y (the box's Im from about −34 to 4, sheets −5 … 1): the copies are −5 … 2 (the choice's
//   2 above), with −4 and −5, the window's own, and no +4;
// - the Plane's glide is not changed: on the Plane, svGlideSheets keeps the choice's window (steps_glide_sheets_cmd.js's
//   log row, −2 … 2 at s 12).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-2 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the arrival: u = 1 − NEAR
const ARRIVE_RATIO = 1.25;            // ×¼ with sheets ± 2: its arrival's share off plane 2, at most this times sheets ± 3's
const PAN_Y = -15;                    // the panned view's centre, Im (the box's Im from about −34 to 4)
const ZOOM = 18.75;                   // px per unit: ×¼ of the scene's 75
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), LOG = step('log', { cut: 180, k: 0 });
await view(1440, 900, false, false);
// the chain √ then log on the Landscape at scale s, Im heights, sheets ± W, parked on plane 2 and kept as tag
const open = async (s, W, tag, cy = 0) => {
  await loadView('steps', 'landsheetwin' + Date.now(), { shapes: [], steps: [ROOT, LOG], sheets: false, sheetW: W, srcView: { cx: 0, cy, s } });
  await settled({ max: 30000, until: READY });
  await wordsOff();
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the Landscape has the Im heights button`, await ev(`(() => { const b = document.querySelector('#heightSeg button[data-v="im"]'); if (b) b.click(); return !!b; })()`), null);
  await settled({ max: 60000 });
  await ev('__cmwSteps({ span: null, go: 2, now: true }); 1');
  await settled({ max: 60000 });
  ok(`${tag}: plane 2 parked is still`, await grab(tag), null);
};
// the step glide 1 → 2 held at u, kept as tag: its sheet copies (non-seam: sheets, and their sheets' offsets ks) and seams
const hold = async (u, tag) => {
  await ev(`__cmwSteps({ span: null, x: ${1 + u} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return JSON.parse(await ev('JSON.stringify((({ u, sheetCopies }) => { const cs = (sheetCopies || []).filter((c) => !c.seam); return { u, sheets: cs.length, ks: cs.map((c) => (c.offs || [])[0]).sort((a, b) => a - b), seams: (sheetCopies || []).filter((c) => c.seam).length }; })(__cmwLandCarry() || {}))'));
};
const KS = (r) => JSON.stringify(r.ks);
// ×¼, sheets ± 2 and ± 3
{
  const r = info.quarter = {};
  await open(ZOOM, 2, 'Q p2');
  r.mid = await hold(0.5, 'Q mid');
  ok(`√ then log at s ${ZOOM}, sheets ± 2: the step glide at u ½ copies sheets −3 … 3`, KS(r.mid) === '[-3,-2,-1,1,2,3]', r.mid);
  await hold(1 - NEAR, 'Q arrival');
  r.arrivalOff = (await compare('Q arrival', 'Q p2')).frac;
  await open(ZOOM, 3, 'Q3 p2');
  r.mid3 = await hold(0.5, 'Q3 mid');
  await hold(1 - NEAR, 'Q3 arrival');
  r.arrivalOff3 = (await compare('Q3 arrival', 'Q3 p2')).frac;
  ok(`at s ${ZOOM}, sheets ± 2 copies the sheets sheets ± 3 copies`, KS(r.mid) === KS(r.mid3), r);
  ok(`at s ${ZOOM}, sheets ± 2: the arrival is off plane 2 at most ${ARRIVE_RATIO} times as much as with sheets ± 3`, r.arrivalOff <= ARRIVE_RATIO * r.arrivalOff3, r);
}
// s 75, sheets ± 2: the choice's window
{
  const r = info.default = {};
  await open(75, 2, 'D p2');
  r.mid = await hold(0.5, 'D mid');
  ok('√ then log at s 75, sheets ± 2: the step glide at u ½ copies sheets −2 … 2', KS(r.mid) === '[-2,-1,1,2]', r.mid);
}
// ×⅛, sheets ± 2: the range trimmed at both ends
{
  const r = info.eighth = {};
  await open(ZOOM / 2, 2, 'E p2');
  r.mid = await hold(0.5, 'E mid');
  ok(`√ then log at s ${ZOOM / 2}: the range is trimmed at both ends to sheets −3 … 3 (symmetric, 6 copies)`, KS(r.mid) === '[-3,-2,-1,1,2,3]', r.mid);
  await hold(1 - NEAR, 'E arrival');
  r.arrivalOff = (await compare('E arrival', 'E p2')).frac;
}
// ×¼ panned to Im PAN_Y: the window's own sheets
{
  const r = info.panned = {};
  await open(ZOOM, 2, 'P p2', PAN_Y);
  r.mid = await hold(0.5, 'P mid');
  ok(`√ then log at s ${ZOOM} panned to Im ${PAN_Y}: the copies are the window's sheets −5 … −1 with −4, and no +4`, r.mid.ks.includes(-4) && r.mid.ks.includes(-5) && !r.mid.ks.includes(4), r.mid);
}
return { pass: fails.length === 0, fails, info };
