// The steps view's frame at rest on a plane past the colour plane, for a chain with no inverse plan, is the picture
// the glide into that plane arrives at: drawn by the live carried mesh and the polar ring, as the glide's frames are
// (smNeed, svRingFor), not by meshes pre-mapped on the CPU, which have no sheet key to keep their layers by
// (pre-mapped, zeta's frame shows a ring of shards about its pole: the control). Everywhere, the Plane, opacity 1, the
// colour plane z (T 0), the colour layer alone, at rest on plane 1 after the glide 0 -> 1, in scenes SCENES (the chain
// and the source plane's scale):
// - the frame at rest draws no pre-mapped mesh (__cmwSteps().carryPre 0) and builds none (__cmwSphere().stats.built 0);
// - the arrival, against the glide's frame at x ARRIVE: the frame at rest differs from it at no more than the scene's
//   max px by more than 40 levels in a channel; at x4 it is read, not bounded (the glide's frame there can hold a tear
//   of its own, up to about 500 px, that the frame at rest has not);
// - at x4, against the frame at rest pre-mapped (__cmwSteps({ restPre: true })), whose meshes finish there (not
//   partial): the frame at rest is that finished mesh's picture, to at most PRE_MAX px, so the live mesh is no
//   coarser there; its control, which must fail, is the frame at rest with the plain ring in place of the polar one,
//   no pre-mapped meshes and the fix-up's midpoint test alone (__cmwSteps({ restPre: 2, fixPx: 0 })): the plain ring's
//   chords facet the contours (497 px at 19c3dc792).
// Control, which must fail where the scene says so: the frame at rest pre-mapped (__cmwSteps({ restPre: true })),
// against the glide's frame: zeta's ring of shards and Gamma's (at 19c3dc792: zeta 153,369 px at x1 and 79,312 at
// x1/4, Gamma 83,145).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, results}.
const fails = [], R = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ARRIVE = 0.9999, PRE_MAX = 250;
// (k: the scale against 60 px a unit; max: the arrival's bound, null: read only; ctrl: the control's least px, null
// where it need not fail; pre: the rows against the finished pre-mapped frame)
const SCENES = [
  { name: 'zeta x1', steps: [{ type: 'zeta', params: {}, on: true }], k: 1, max: 200, ctrl: 20000 },
  { name: 'zeta x1/4', steps: [{ type: 'zeta', params: {}, on: true }], k: 0.25, max: 200, ctrl: 20000 },
  { name: 'zeta x4', steps: [{ type: 'zeta', params: {}, on: true }], k: 4, max: null, ctrl: null, pre: true },
  { name: 'Gamma x1', steps: [{ type: 'gamma', params: {}, on: true }], k: 1, max: 200, ctrl: 20000 },
];
const SM_IDLE = "(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()";
const QUIET = `window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && GLR.pendingLinks === 0 && __cmwSvFixed() && ${SM_IDLE}`;
const quiet = async () => {
  await settled({ max: 120000, until: QUIET });
  await ev('await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), 1');
};
// (px of frames a and b, as grab() kept them, more than 40 levels apart in a channel)
const apart = (a, b) => ev(`(() => { const A = __heldPx[${JSON.stringify(a)}], B = __heldPx[${JSON.stringify(b)}]; if (!A || !B || A.length !== B.length) return -1; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > 40) n++; return n; })()`);
// (the frame at rest on plane 1, its pre-mapped meshes asked for afresh)
const rest = async (tag) => {
  await ev('__cmwSmReset(); __cmwSteps({ go: 0, now: true }); 1'); await quiet();
  await ev('__cmwSteps({ go: 1, now: true }); 1'); await quiet();
  return grab(tag);
};

await view(1200, 800, false, false);
for (const sc of SCENES) {
  const ns = `sra${Date.now()}`, r = R[sc.name] = {};
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, alpha: 1, nextId: 50, focus: 0, shapes: [], steps: sc.steps, srcView: { cx: 0, cy: 0, s: 60 * sc.k } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  await settled({ max: 60000, until: "typeof __cmwSteps === 'function' && typeof __cmwSphere === 'function'" });
  await ev("__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0, bare: true }); 1");
  await quiet();
  await ev(`__cmwSteps({ x: ${ARRIVE} }); 1`); await quiet();
  ok(`${sc.name}: the glide's frame at x ${ARRIVE} settles`, await grab('G'), null);
  ok(`${sc.name}: the frame at rest settles`, await rest('rest'), null);
  r.rest = await ev('({ carryPre: __cmwSteps().carryPre, built: __cmwSphere().stats.built })');
  ok(`${sc.name}: the frame at rest draws and builds no pre-mapped mesh`, r.rest.carryPre === 0 && r.rest.built === 0, r.rest);
  r.arrive = await apart('rest', 'G');
  if (sc.max != null) ok(`${sc.name}: the frame at rest is the glide's at x ${ARRIVE} (at most ${sc.max} px apart)`, r.arrive >= 0 && r.arrive <= sc.max, r.arrive);
  await ev('__cmwSteps({ restPre: true }); 1');
  ok(`${sc.name}: the pre-mapped frame at rest settles`, await rest('pre'), null);
  r.pre = await ev('({ carryPre: __cmwSteps().carryPre, partial: __cmwSphere().entries.map((e) => e.partial) })');
  await ev('__cmwSteps({ restPre: false }); 1');
  r.control = await apart('pre', 'G');
  if (sc.ctrl != null) ok(`control: ${sc.name}: the pre-mapped frame at rest is not the glide's (over ${sc.ctrl} px)`, r.pre.carryPre > 0 && r.control > sc.ctrl, { pre: r.pre, px: r.control });
  if (sc.pre) {
    try {
      await ev('__cmwSteps({ restPre: 2, fixPx: 0 }); 1');
      ok(`${sc.name}: the frame at rest with the plain ring settles`, await rest('plain'), null);
      r.plain = { carryPre: await ev('__cmwSteps().carryPre'), px: await apart('plain', 'pre') };
    } finally { await ev('__cmwSteps({ restPre: false, fixPx: null }); 1'); }
    ok(`control: ${sc.name}: the plain ring's frame at rest is not the finished pre-mapped frame's (over ${PRE_MAX} px)`, r.plain.carryPre === 0 && r.plain.px > PRE_MAX, r.plain);
    r.vsPre = await apart('rest', 'pre');
    ok(`${sc.name}: the pre-mapped meshes finish`, r.pre.carryPre > 0 && r.pre.partial.length > 0 && r.pre.partial.every((p) => !p), r.pre);
    ok(`${sc.name}: the frame at rest is the finished pre-mapped frame's picture (at most ${PRE_MAX} px apart)`, r.vsPre >= 0 && r.vsPre <= PRE_MAX, r.vsPre);
  }
}
R.logs = (await logs()).filter((l) => /error|exception/i.test(l.t) && !/Failed to load resource/.test(l.m)).slice(0, 5);
ok('no errors in the console', R.logs.length === 0, R.logs);
return { pass: fails.length === 0, fails, results: R };
