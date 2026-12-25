// A copy drawn alone's edge passes end their walk at the draw's member range (#3563): the band, the region's tint, the coarse
// mask and the kept walk's distances of a later plane's region walk the sector's family only over the members that have a
// share of a pixel of the draw (InvPatterns.secRange; GLR.drawInverse's uIxKOp and uIxK, IX_K_END), as the colour pass of
// that copy does (#3514). A member with no share is no candidate of an edge pass (invLeaf's sh, #3565), so the walk that
// ends there draws what the full walk draws.
// The scenes: z^(1/n) (branch k 0), then a step f, a disc on plane 2, paths off, srcView s 240, Inside regions (the
// principal copy drawn alone), the thread held at x on the glide through f (tools/glide_perf.js's cbexpin, cbsinin and
// sqexpin), each draw's range kept with the thread's place (GLR.setKRangeLog):
// - in use: ∛z then exp at x 1.25, 1.5 and 1.75, its regions' band and tint drawn: the frame's edge draws (staged with
//   st.edge) take a range (op 0 or more, lo <= hi, fewer than BUDGET members), its coarse draw among them; with the range
//   off (GLR.setKRangeEdge(false)) none does. Red before #3563: no edge draw takes one;
// - the same frame: each frame with the range and without it (GLR.setKRangeEdge(false), every member walked), to the
//   byte: ∛z then exp at those places, ∛z then sin and √z then exp at x 1.5 (their ranges as secRange gives them: ∛z
//   then sin's copy has none, its member line inside its cone), with the band and tint (bare false); and ∛z then exp at
//   x 1.5 coloured from plane 2, T 2, drawn bare (its regions' colour drawn by the edge pass).
// The page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); return pass; };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const WAIT = 60000, BUDGET = 64;
const S = (type, params = {}) => ({ type, params, on: true });
// [name, n, f, the disc on plane 2, the places held, whether the range is graded in use]
const SCENES = [
  ['∛z then exp', 3, 'exp', { c: [1, 0.5], r: 0.4 }, [1.25, 1.5, 1.75], true],
  ['∛z then sin', 3, 'sin', { c: [0.5, 0.3], r: 0.4 }, [1.5], false],
  ['√z then exp', 2, 'exp', { c: [1, 0.5], r: 0.4 }, [1.5], false],
];
const hold = async (x) => {
  await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`); await settled({ max: WAIT, until: DRAWN });
  await ev(`__cmwSteps({ x: ${x} }); 1`);
  await settled({ max: WAIT, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` });
};
const open = async (sc, T, bare) => {
  const [, n, f, disc] = sc;
  await openSteps(PORT, [S('root', { n, cut: 180, k: 0 }), S(f)], { shapes: [{ id: 's2', kind: 'disc', c: disc.c, r: disc.r, stage: 2 }], srcView: { cx: 0, cy: 0, s: 240 } });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', T: ${T}, bare: ${bare} }); 1`);
};
// (the range switch: on a build without it, the full walk either way)
const kEdge = (on) => ev(`(GLR.setKRangeEdge && GLR.setKRangeEdge(${on})), 1`);
// (the frame held at x, kept as tag, with the draws' ranges at x and the glide's path)
const frameAt = async (x, tag) => {
  await ev('window.__kl = GLR.setKRangeLog(() => __cmwSvX()), 1');
  await hold(x); await grab(tag);
  const log = await ev(`window.__kl.filter((e) => e.tag === ${x})`), rec = await ev('(() => { const r = __cmwSteps().glide; return r && { path: r.path, u: r.u }; })()');
  return { log, path: rec && rec.path };
};
const edges = (log) => log.filter((e) => e.edge);
await view(1200, 800, false, false);
try {
  for (const sc of SCENES) {
    for (const [T, bare] of sc === SCENES[0] ? [[0, false], [2, true]] : [[0, false]]) {
      await open(sc, T, bare);
      for (const x of T === 0 ? sc[4] : [1.5]) {
        const name = `${sc[0]}, Inside, T ${T}${bare ? ', bare' : ''}, x ${x}`;
        await kEdge(true);
        const on = await frameAt(x, 'on');
        await kEdge(false);
        const off = await frameAt(x, 'off');
        await kEdge(true);
        const same = await compare('on', 'off'), eOn = edges(on.log), eOff = edges(off.log);
        info[name] = { path: [on.path, off.path], edgeRanges: [...new Set(eOn.map((e) => `${e.coarse ? 'c' : e.half ? 'h' : 'f'}${e.op}:${e.lo}..${e.hi}`))].sort(), offEdgeDraws: eOff.length, same };
        ok(`${name}: the inverse pass, with the range and without it`, on.path === 'inverse' && off.path === 'inverse', [on.path, off.path]);
        ok(`${name}: the frame with the edge passes' range is the full walk's, to the byte`, !!same && same.max === 0, same);
        ok(`${name}: without the range (setKRangeEdge(false)) no edge draw takes one`, eOff.length === 0, eOff);
        if (sc[5] && T === 0) {
          ok(`${name}: every edge draw takes a range of fewer than ${BUDGET} members, its coarse draw among them`,
            eOn.length > 0 && eOn.every((e) => e.op >= 0 && e.lo <= e.hi && e.hi - e.lo + 1 < BUDGET) && eOn.some((e) => e.coarse), eOn);
        }
      }
    }
  }
} finally { await ev('GLR.setKRangeLog(null), 1'); await kEdge(true); }
return { pass: fails.length === 0, fails, info };
