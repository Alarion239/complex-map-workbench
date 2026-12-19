// A glide frame's opacity at a plane b at or before the colour plane T (svCarryAlpha, #3493): with the sheets off, a
// whole-plane glide frame goes from plane a's look to plane b's, a plane at or before T opaque and one past T at the
// Opacity slider's. The scene: + 0.2, then z³, then × 1, Everywhere, the sheets off, paths off, srcView s 110; its
// glide 1 -> 2 (b = 2) plays z³, so a pixel of a frame mid-glide has three layers, of colours that differ (their
// values at T). The frames, each with the thread held (__cmwSteps({ x })), the slider set in the page (S.alpha):
// - the rule, mid-glide (x = MID): at b <= T (T 2 and T 3), the frame at the slider 0.85 and 0.5 is the frame at the
//   slider 1, but at most RULE_MAX of the pane more than DIFF_TOL apart in a channel; must-fail: with a glide frame's
//   look taking the slider at or before T too (__cmwSvAlphaTest({ look: true })), the same frames differ by more than
//   RULE_MAX, at both sliders; control: past T (T 1, b = 2 > T) the slider shows, CTRL_MIN of the pane or more;
// - continuity at the glide's ends (T 2, the slider 0.85): x = b - 1 + NEAR against the arrival frame (the last glide
//   frame before rest, x = b - ARRIVE_K × the page's rest band, __cmwSteps().restU), the arrival against rest at b,
//   the departure (x = b + DEPART_DU) against rest, at most NEAR_MAX, END_MAX and END_MAX. No opacity mutant can
//   redden these: at b <= T a layer's colour is its value at T, and F_T = G∘F_b, so the layers of a pixel come to one
//   colour as u -> 1 and the last of them is opaque; the frames at the ends are the rest frame whatever alpha the glide
//   frames take (the mutant's difference falls from 99.7 % of the pane at u 0.5 to 0 at 0.999);
// - the Landscape (its own opacity, landAlpha; svLandOpacity at rest and in its glide frames alike, no T rule):
//   mid-glide, landAlpha 0.5 against 1 differs by LAND_MIN of the pane or more; must-fail: with its glide frames opaque
//   (__cmwSvAlphaTest({ land: true })) the landAlpha 0.5 frame is the landAlpha 1 frame (under LAND_MIN). Its arrival
//   against rest is recorded (info), not judged: the mutant moves it too little to tell.
// The bars are measured (info.measure, the shares deterministic with the thread held): RULE_MAX, END_MAX and NEAR_MAX
// max(L + 2 SD, 2 L) of the head's share, RULE_MAX's ceiling half the mutant's; CTRL_MIN and LAND_MIN min(L - 2 SD,
// L / 2) of their control's share; DIFF_TOL at least twice the largest channel difference where the opacity is right
// (the arrival and the departure against rest), at most half the mutant's median one at the slider 0.85.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints
// { pass, fails, info }.
const fails = [], info = { measure: {} };
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const { DRAWN } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const B = 2, MID = 1.5, NEAR = 0.999, ARRIVE_K = 1.5, DEPART_DU = 0.001, WAIT = 120000;
const DIFF_TOL = 12, RULE_MAX = 0, END_MAX = 0, NEAR_MAX = 0.0033, LAND_MIN = 0.029;
// (by the slider: each control's own L / 2)
const CTRL_MIN = { 0.85: 0.27, 0.5: 0.49 };
const SCENE = { shapes: [], sheets: false, srcView: { cx: 0, cy: 0, s: 110 },
  steps: [{ type: 'add', params: { c: '0.2' }, on: true }, { type: 'pown', params: { n: 3 }, on: true }, { type: 'mul', params: { c: '1' }, on: true }] };
const LEVELS = [0, 2, 4, 8, 12, 16, 24, 32];
// (two kept frames: the share of the pane more than DIFF_TOL apart in a channel (frac), the shares at LEVELS, the
// largest channel difference, and the median and lower quartile of the differing pixels' largest one)
const diff = (a, b) => ev(`(() => {
  const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}];
  if (!A || !B || A.length !== B.length) return null;
  const n = A.length / 4, LV = ${JSON.stringify(LEVELS)}, at = LV.map(() => 0), ds = [];
  let max = 0, over = 0;
  for (let i = 0; i < A.length; i += 4) {
    const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
    if (!d) continue;
    max = Math.max(max, d); ds.push(d); if (d > ${DIFF_TOL}) over++;
    LV.forEach((l, k) => { if (d > l) at[k]++; });
  }
  ds.sort((p, q) => p - q);
  const q = (f) => (ds.length ? ds[Math.floor(f * (ds.length - 1))] : 0);
  return { frac: +(over / n).toFixed(5), max, q25: q(0.25), q50: q(0.5), share: Object.fromEntries(LV.map((l, k) => [l, +(at[k] / n).toFixed(5)])) };
})()`);
// (the page at rest on plane b, surface surf, colour plane T)
const open = async (surf, T) => {
  await loadView('steps', 'svarral' + Date.now(), SCENE);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: 'all', surf: '${surf}', T: ${T}, go: ${B}, now: true }); 1`);
  await settled({ max: WAIT, until: `!__cmwSteps().moving && ${DRAWN}` });
};
// (S[k] = v, its frame drawn)
const set = async (k, v) => { await ev(`__cmwSet(${JSON.stringify(k)}, ${v}); 1`); await settled({ max: WAIT, until: DRAWN }); };
// (the thread held at x, its frame drawn and kept as tag)
const at = async (x, tag) => {
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
  return grab(tag);
};
// (the mid-glide frame at opacity v of S[k] against the one at 1, under the switches o)
const against1 = async (k, v, tag, o) => {
  await ev(`__cmwSvAlphaTest(${JSON.stringify(o || null)}), 1`);
  try {
    await set(k, 1); await at(MID, tag + '1');
    await set(k, v); await at(MID, tag + 'v');
  } finally { await ev('__cmwSvAlphaTest(null), 1'); }
  return diff(tag + 'v', tag + '1');
};
await view(1200, 800, false, false);
for (const T of [2, 3]) {
  await open('plane', T);
  for (const s of [0.85, 0.5]) {
    const name = `the plane mid-glide (x ${MID}), T ${T} (b ${T === B ? '=' : '<'} T), the slider ${s} against 1`;
    const h = info.measure[name] = await against1('alpha', s, 'h', null);
    const m = info.measure['must-fail: ' + name] = await against1('alpha', s, 'm', { look: true });
    ok(`${name}: the same frame, at most ${RULE_MAX} of the pane more than ${DIFF_TOL} apart (a plane at or before T is opaque)`, !!h && h.frac <= RULE_MAX, h);
    ok(`must-fail: ${name}, a glide frame's look taking the slider at or before T: more than ${RULE_MAX}`, !!m && m.frac > RULE_MAX, m);
  }
}
{
  await open('plane', 1);
  for (const s of [0.85, 0.5]) {
    const name = `control: the plane mid-glide past T (T 1, b 2), the slider ${s} against 1`;
    const c = info.measure[name] = await against1('alpha', s, 'c', null);
    ok(`${name}: the slider shows, at least ${CTRL_MIN[s]} of the pane more than ${DIFF_TOL} apart`, !!c && c.frac >= CTRL_MIN[s], c);
  }
}
{
  await open('plane', 2);
  await set('alpha', 0.85);
  const arriveDu = ARRIVE_K * await ev('__cmwSteps().restU');
  info.arriveDu = arriveDu;
  await at(B, 'rest'); await at(B - arriveDu, 'arr'); await at(B - 1 + NEAR, 'near'); await at(B + DEPART_DU, 'dep');
  const r = info.measure['the plane, T 2, the slider 0.85: the glide\'s ends'] = { near: await diff('near', 'arr'), arr: await diff('arr', 'rest'), dep: await diff('dep', 'rest') };
  ok(`the plane, T 2, the slider 0.85: x = b - 1 + ${NEAR} against the arrival frame, at most ${NEAR_MAX}`, !!r.near && r.near.frac <= NEAR_MAX, r.near);
  ok(`the plane, T 2, the slider 0.85: the arrival frame against rest at b, at most ${END_MAX}`, !!r.arr && r.arr.frac <= END_MAX, r.arr);
  ok(`the plane, T 2, the slider 0.85: the departure (x = b + ${DEPART_DU}) against rest at b, at most ${END_MAX}`, !!r.dep && r.dep.frac <= END_MAX, r.dep);
}
{
  await open('land', 2);
  const name = `the Landscape mid-glide (x ${MID}), landAlpha 0.5 against 1`;
  const h = info.measure[name] = await against1('landAlpha', 0.5, 'l', null);
  const m = info.measure['must-fail: ' + name] = await against1('landAlpha', 0.5, 'lm', { land: true });
  ok(`${name}: differs, at least ${LAND_MIN} of the pane more than ${DIFF_TOL} apart`, !!h && h.frac >= LAND_MIN, h);
  ok(`must-fail: ${name}, its glide frames opaque: the landAlpha 1 frame (under ${LAND_MIN})`, !!m && m.frac < LAND_MIN, m);
  // (recorded: the arrival against rest at landAlpha 0.5, as is and with the glide frames opaque)
  await set('landAlpha', 0.5);
  for (const [k, o] of [['as is', null], ['glide frames opaque', { land: true }]]) {
    await ev(`__cmwSvAlphaTest(${JSON.stringify(o)}), 1`);
    try { await at(B, 'lr'); await at(B - ARRIVE_K * await ev('__cmwSteps().restU'), 'la'); } finally { await ev('__cmwSvAlphaTest(null), 1'); }
    info.measure[`the Landscape, landAlpha 0.5, ${k}: the arrival against rest (recorded)`] = await diff('la', 'lr');
  }
}
return { pass: fails.length === 0, fails, info };
