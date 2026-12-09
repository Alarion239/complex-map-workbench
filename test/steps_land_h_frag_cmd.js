// The carried landscape's heights pass as a fragment pass gives the transform-feedback pass's places and heights bit
// for bit on llvmpipe (a GPU may round the two stages' arithmetic apart; #2963): exp then a Möbius map, the view's
// three shapes, Landscape, the thread parked at u 0.1, 0.5, 1.3 and 0.999, the plane at scale 13, 52 and 208. Where
// floats can be drawn into (rtOK) landCarryTF is the fragment pass (LAND_CARRY_TF_FS, carryGridPass); api._lw.hTF draws
// the same frame with the transform-feedback pass (landCarryTFTF, LAND_CARRY_TF_VS). At each park the heights pass's
// output of the box and of each pole patch and far ring (GLR.landCarryBits' h: place x, y, height, finite a point), and
// so the normals pass's made of it (nrm), are the same float32 words in both, and so is the frame. Controls: each frame
// was drawn by the pass it names (api._gridRt); and the box's places and heights at one park differ from the park
// before, so the read-back is that frame's.
// Each park's info also has where the two frames' pixels differ (where: their box, mean and largest difference; the
// frames and their difference saved as PNGs, saved) and each frame's carried refinement (rf, landRf), for a machine
// whose frames differ (#3319).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views-3 shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, wordsOff, UNHELD, pxOff, savePx, landRf } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 120000, SCALES = [52, 208, 13], US = [0.1, 0.5, 1.3, 0.999];
await view(1440, 900, false, false);
const SHAPES = [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }, { id: 's3', kind: 'point', p: [0, 0], label: 'z₀' }];
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
// the frame at u with the test hook lw, drawn by the fragment pass (rt) or not, kept as tag with its passes' output
const rf = {};   // (each kept frame's carried refinement, landRf)
const at = async (u, lw, rt, tag) => {
  const prog = rt ? 'landCarryTF' : 'landCarryTFTF';
  await ev(`GLR._lw = ${JSON.stringify(lw)}; GLR._gridRt = {}; __cmwSteps({ x: ${u} }); 1`);
  const s = await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${u}) < 1e-9 && GLR.pendingLinks === 0 && ${UNHELD} && ${DRAWN} && GLR._gridRt.${prog} === ${rt}` });
  ok(`${tag}: drawn by the ${rt ? 'fragment' : 'transform-feedback'} pass`, await ev(`GLR._gridRt.${prog}`) === rt, s);
  await ev(`(window.__nrm = window.__nrm || {})[${JSON.stringify(tag)}] = GLR.landCarryBits(8, 8); 1`);
  const g = await grab(tag);
  rf[tag] = await landRf();
  return g;
};
// the float32 words of a pass's output (part: h or nrm) that differ between two kept frames, over the grids they have (box:
// the box's alone): [differ, of]
const differ = (a, b, part, box = false) => ev(`(() => { const A = window.__nrm[${JSON.stringify(a)}], B = window.__nrm[${JSON.stringify(b)}];
    if (!A || !B || !A.box || !B.box) return null;
    let n = 0, of = 0;
    for (const k of ${box} ? ['box'] : Object.keys(A)) {
      if (!A[k] || !B[k]) { if (A[k] || B[k]) return 'grid ' + k + ' in one only'; continue; }
      const x = new Uint32Array(A[k].${part}.buffer), y = new Uint32Array(B[k].${part}.buffer);
      if (x.length !== y.length) return 'grid ' + k + ' sizes ' + x.length + ', ' + y.length;
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) n++;
      of += x.length;
    }
    return [n, of]; })()`);
for (const sc of SCALES) {
  await openSteps(PORT, STEPS, { shapes: SHAPES, alpha: 0.85, srcView: { cx: 0, cy: 0, s: sc } });
  await ev(`__cmwSteps({ scope: 'all', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
  await wordsOff();
  let prev = null;
  for (const u of US) {
    const k = `scale ${sc}, u ${u}`, f = `f${sc}_${u}`, t = `t${sc}_${u}`;
    ok(`${k}: the fragment pass's frame is still`, await at(u, {}, true, f), null);
    ok(`${k}: the transform-feedback pass's frame is still`, await at(u, { hTF: true }, false, t), null);
    const p = await pxOff(f, t);
    const d = info[k] = { words: await differ(f, t, 'h'), nrm: await differ(f, t, 'nrm'), px: p && p.n, rf: { f: rf[f], t: rf[t] } };
    if (p && p.n) { d.where = { box: p.box, mean: p.mean, max: p.max }; d.saved = await savePx(f, t, `h_frag-s${sc}-u${u}`); }
    await ev(`delete window.__heldPx[${JSON.stringify(f)}]; delete window.__heldPx[${JSON.stringify(t)}]; 1`);
    ok(`${k}: the places and heights are the same words (differ, of)`, Array.isArray(d.words) && d.words[0] === 0 && d.words[1] > 0, d.words);
    ok(`${k}: so are the normals made of them (differ, of)`, Array.isArray(d.nrm) && d.nrm[0] === 0 && d.nrm[1] > 0, d.nrm);
    ok(`${k}: the frames are the same pixels (differ)`, d.px === 0, d.px);
    if (prev) {
      d.control = await differ(prev, f, 'h', true);
      ok(`${k}, control: the box's places and heights differ from the park before`, Array.isArray(d.control) && d.control[0] > 0, d.control);
    }
    prev = f;
  }
  await ev('window.__nrm = {}; 1');
}
await ev('GLR._lw = {}; 1');
return { pass: !fails.length, fails, info };
