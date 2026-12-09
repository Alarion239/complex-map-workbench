// A Landscape glide onto a log's plane copies the sheets that plane's window shows (#3243): svGlideSheets' window for
// a log whose plane is the glide's b is, on the Landscape, at least the sheets the carried box shows on that plane
// (svSheetWins: sheet j of a log cut at 180° holds Im w in (−π + 2πj, π + 2πj]), at most SV_SHEET_WIN_MAX (4), never
// below the "sheets ±" choice (S.sheetW). 1440 x 900, the Landscape, Everywhere, Im heights, the colour plane the last
// plane, lines and paths off, the pane's words off (held_frames.js wordsOff), sheets ± 2 (the default):
// - √ then log at s ZOOM (×¼ of 75: the box's Im runs to about ±19, on sheets −3 … 3): the step glide 1 → 2 at u ½ draws
//   2 · 3 sheet copies (sheetCopies' non-seam ones), not the 2 · 2 of sheets ± 2; recorded: its arrival's share of
//   pixels off plane 2 parked, and the same with sheets ± 3 chosen (the copies the window asks for, so the two agree);
// - at s 75 (the box's Im within ±π + 2π: sheets −1 … 1) the window is the choice's: 2 · 2 copies, no more draws than
//   before;
// - at s ZOOM / 2 (×⅛: Im to about ±38, sheets −6 … 6) the window stops at 4 each side, and svGlideSheets' cap
//   (SV_GLIDE_SHEETS_MAX − 1 = 7 copies) keeps the nearest 7: 7 copies;
// - the Plane's glide is not changed: on the Plane, svGlideSheets keeps the choice's window (steps_glide_sheets_cmd.js's
//   log row, −2 … 2 at s 12).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-2 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const NEAR = 1e-4;                    // the arrival: u = 1 − NEAR
const ZOOM = 18.75;                   // px per unit: ×¼ of the scene's 75
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const step = (type, params) => ({ type, params: params || {}, on: true });
const ROOT = step('root', { n: 2, cut: 180 }), LOG = step('log', { cut: 180, k: 0 });
await view(1440, 900, false, false);
// the chain √ then log on the Landscape at scale s, Im heights, sheets ± W, parked on plane 2 and kept as tag
const open = async (s, W, tag) => {
  await loadView('steps', 'landsheetwin' + Date.now(), { shapes: [], steps: [ROOT, LOG], sheets: false, sheetW: W, srcView: { cx: 0, cy: 0, s } });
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
// the step glide 1 → 2 held at u, kept as tag: its sheet copies (non-seam) and seams
const hold = async (u, tag) => {
  await ev(`__cmwSteps({ span: null, x: ${1 + u} }); 1`);
  await settled({ max: 60000 });
  ok(`${tag}: the frame is still`, await grab(tag), null);
  return JSON.parse(await ev('JSON.stringify((({ u, sheetCopies }) => ({ u, sheets: (sheetCopies || []).filter((c) => !c.seam).length, seams: (sheetCopies || []).filter((c) => c.seam).length }))(__cmwLandCarry() || {}))'));
};
// ×¼, sheets ± 2 and ± 3
{
  const r = info.quarter = {};
  await open(ZOOM, 2, 'Q p2');
  r.mid = await hold(0.5, 'Q mid');
  ok(`√ then log at s ${ZOOM}, sheets ± 2: the step glide at u ½ copies sheets −3 … 3 (6 copies)`, r.mid.sheets === 6, r.mid);
  await hold(1 - NEAR, 'Q arrival');
  r.arrivalOff = (await compare('Q arrival', 'Q p2')).frac;
  await open(ZOOM, 3, 'Q3 p2');
  r.mid3 = await hold(0.5, 'Q3 mid');
  await hold(1 - NEAR, 'Q3 arrival');
  r.arrivalOff3 = (await compare('Q3 arrival', 'Q3 p2')).frac;
  ok(`at s ${ZOOM}, sheets ± 2 copies as many sheets as sheets ± 3`, r.mid.sheets === r.mid3.sheets, r);
}
// s 75, sheets ± 2: the choice's window
{
  const r = info.default = {};
  await open(75, 2, 'D p2');
  r.mid = await hold(0.5, 'D mid');
  ok('√ then log at s 75, sheets ± 2: the step glide at u ½ copies sheets −2 … 2 (4 copies)', r.mid.sheets === 4, r.mid);
}
// ×⅛, sheets ± 2: the window's cap and the copies' cap
{
  const r = info.eighth = {};
  await open(ZOOM / 2, 2, 'E p2');
  r.mid = await hold(0.5, 'E mid');
  ok(`√ then log at s ${ZOOM / 2}: the window stops at 4 each side and the copies at 7`, r.mid.sheets === 7, r.mid);
}
return { pass: fails.length === 0, fails, info };
