// The carried landscape's normals pass as a fragment pass gives the transform-feedback pass's normals bit for bit on llvmpipe
// (a GPU may round the two stages' arithmetic apart; #2963):
// exp then a Möbius map, the view's three shapes, Landscape, the thread parked at u 0.1, 0.5, 1.3 and 0.999, the plane at
// scale 13, 52 and 208. Where floats can be drawn into (rtOK) landCarryNrm is the fragment pass (LAND_CARRY_NRM_FS,
// carryGridPass); api._lw.nrmTF draws the same frame with the transform-feedback pass (landCarryNrmTF, LAND_CARRY_NRM_VS).
// At each park the normals pass's output of the box and of each pole patch and far ring (GLR.landCarryBits' nrm: four
// floats a point) is the same float32 words in both, and so is the frame. Controls: each frame was drawn by the pass it
// names (api._gridRt); and the box's output at one park differs from the one before, so the read-back is that frame's.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-3 shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, wordsOff, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 120000, SCALES = [52, 208, 13], US = [0.1, 0.5, 1.3, 0.999];
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
// the frame at u with the test hook lw, drawn by the fragment pass (rt) or not, kept as tag with its normals' output
// (when each frame was kept, ms: a failed pixel row names the time between the two)
const snap = {};
// (what the page reports of the still frame's refinement and of the pane's frame, read only for a failed pixel row; a hook that is missing is a note, not a crash)
const pageState = () => ev(`(() => { const out = {}, tryTo = (k, f) => { try { out[k] = f(); } catch (e) { out[k] = 'unavailable: ' + (e && e.message); } };
  tryTo('rf', () => { const r = __cmwLandRf(); return { pending: r.pending, passes: r.passes, cells: Object.fromEntries(Object.entries(r.grids).map(([k, g]) => [k, g.cells])) }; });
  tryTo('frame', () => GLR.frameStatus());
  tryTo('moving', () => !!__cmwSteps().moving);
  return out; })()`);
const at = async (u, lw, rt, tag) => {
  const prog = rt ? 'landCarryNrm' : 'landCarryNrmTF';
  await ev(`GLR._lw = ${JSON.stringify(lw)}; GLR._gridRt = {}; __cmwSteps({ x: ${u} }); 1`);
  const s = await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${u}) < 1e-9 && GLR.pendingLinks === 0 && ${UNHELD} && ${DRAWN} && GLR._gridRt.${prog} === ${rt}` });
  ok(`${tag}: drawn by the ${rt ? 'fragment' : 'transform-feedback'} pass`, await ev(`GLR._gridRt.${prog}`) === rt, s);
  await ev(`(window.__nrm = window.__nrm || {})[${JSON.stringify(tag)}] = GLR.landCarryBits(8, 8); 1`);
  const got = await grab(tag);
  snap[tag] = Date.now();
  return got;
};
// the float32 words of the normals' output that differ between two kept frames, over the grids they have (box: the box's
// alone): [differ, of]
const differ = (a, b, box = false) => ev(`(() => { const A = window.__nrm[${JSON.stringify(a)}], B = window.__nrm[${JSON.stringify(b)}];
    if (!A || !B || !A.box || !B.box) return null;
    let n = 0, of = 0;
    for (const k of ${box} ? ['box'] : Object.keys(A)) {
      if (!A[k] || !B[k]) { if (A[k] || B[k]) return 'grid ' + k + ' in one only'; continue; }
      const x = new Uint32Array(A[k].nrm.buffer), y = new Uint32Array(B[k].nrm.buffer);
      if (x.length !== y.length) return 'grid ' + k + ' sizes ' + x.length + ', ' + y.length;
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++;
      of += x.length;
    }
    return [n, of]; })()`);
// the pixels of two kept frames that differ in some channel
const pxDiffer = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
    if (!A || !B || A.length !== B.length) return null;
    let n = 0; for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) n++;
    return n; })()`);
// the box (device px of canvasL) holding the pixels of two kept frames that differ in some channel, and how many rows and columns of it have one
const pxBox = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width;
    if (!A || !B || A.length !== B.length) return null;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; const cols = new Set(), rows = new Set();
    for (let i = 0; i < A.length; i += 4) if (A[i] !== B[i] || A[i + 1] !== B[i + 1] || A[i + 2] !== B[i + 2]) {
      const x = (i / 4) % W, y = Math.floor(i / 4 / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); cols.add(x); rows.add(y);
    }
    return x1 < 0 ? null : { x0, y0, x1, y1, width: W, cols: cols.size, rows: rows.size }; })()`);
for (const sc of SCALES) {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: sc } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
  let prev = null;
  for (const u of US) {
    const k = `scale ${sc}, u ${u}`, f = `f${sc}_${u}`, t = `t${sc}_${u}`;
    ok(`${k}: the fragment pass's frame is still`, await at(u, {}, true, f), null);
    ok(`${k}: the transform-feedback pass's frame is still`, await at(u, { nrmTF: true }, false, t), null);
    const d = info[k] = { words: await differ(f, t), px: await pxDiffer(f, t) };
    if (d.px !== 0) { d.box = await pxBox(f, t); d.state = await pageState(); }
    await ev(`delete window.__heldPx[${JSON.stringify(f)}]; delete window.__heldPx[${JSON.stringify(t)}]; 1`);
    ok(`${k}: the normals are the same words (differ, of)`, Array.isArray(d.words) && d.words[0] === 0 && d.words[1] > 0, d.words);
    ok(`${k}: the frames are the same pixels (differ)`, d.px === 0, { px: d.px, box: d.box, words: d.words, state: d.state, gapMs: snap[t] && snap[f] ? snap[t] - snap[f] : null });
    if (prev) {
      d.control = await differ(prev, f, true);
      ok(`${k}, control: the box's normals differ from the park before`, Array.isArray(d.control) && d.control[0] > 0, d.control);
    }
    prev = f;
  }
  await ev('window.__nrm = {}; 1');
}
await ev('GLR._lw = {}; 1');
return { pass: !fails.length, fails, info };
