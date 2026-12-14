// The steps view's Inside-regions mask in a moving frame, with a region on a later plane: the chain is the zeta function
// then a Möbius step, the regions are the critical strip (plane 0) and a disc on plane 1, whose pullback the glide draws.
// The thread is held on the rail at u (a scrub not let go: the moving frame), the frame is read, then let go: once the
// SphereMesh of the strip has been built and the pane is still, the parked frame at u is read, and the two frames are
// compared (compare in test/lib/held_frames.js): at most SAME_FRAC of their pixels more than DIFF_TOL (32/255) apart.
// The strip's mask is drawn by the inverse pass like the disc's pullback, not from the strip's forward mesh.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const DEFAULT_PORT = '8793';
const SAME_FRAC = 0.005;      // (steps_glide_look_cmd.js: the parked frame is the held frame's pixels)
const VIEW_W = 1200, VIEW_H = 800;   // (the views shard's pane, as steps_glide_look_cmd.js)
const SETTLE_MAX_MS = 60000;  // the page's start-up, an example, a rest frame and a parked frame each settle within it
const MESH_MAX_MS = 150000;   // a SphereMesh job of the zeta regions on a software renderer
const CONTROL_FRAC = 0.05;    // the frames of two different u differ on more than this share of their pixels: the comparison tells frames apart
const PARK_EPS = 1e-3;        // how near u the thread has parked
const ST = {
  pattern: 'phase', outline: true, lines: true, unit: false, alpha: 1, v3: true, v4: true, v5: true, nextId: 50,
  srcView: { cx: 0.5, cy: 0, s: 110 },
  steps: [{ type: 'zeta', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '0.5', c: '0', d: '1' }, on: true }],
  shapes: [
    { id: 'f0', kind: 'formula', expr: '0<\\Re z<1', ci: 2, visible: true, stage: 0 },
    { id: 'c1', kind: 'disc', c: [0.5, 8], r: 4, ci: 3, visible: true, stage: 1 },
  ],
  targets: [],
};
// (alpha: the sheets' opacity; 0.85 is the page's default, 1 is the opaque look)
const CASES = [
  { tag: 'zeta plus later-plane disc', us: [0.25, 0.5, 0.75], alpha: 1 },
  { tag: 'zeta plus later-plane disc at the default sheet opacity', us: [0.25, 0.5, 0.75], alpha: 0.85 },
];
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, DEFAULT_PORT])[1];
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const ready = () => settled({ max: SETTLE_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && typeof __cmwSvX === "function" && !!window.GLR' });
// (at rest on plane i, its frame drawn)
// (and its glides made ready, the seed check among them: a glide held before its check is known is the carried
// meshes' to its end, #3478)
const rest = async (i) => { await ev(`__cmwSteps({ go: ${i}, now: true }), 1`); await settled({ max: SETTLE_MAX_MS, until: `!__cmwSteps().moving && __cmwSvX() === ${i} && __cmwSteps().ready.ready && __cmwSteps().invWarm` }); };
// (no SphereMesh job left to run and none still to be asked for: no frame is due to ask for the jobs a moving frame
// could not (kick), and every job a frame asked for has been built; settled() reads it on two animation frames, so a
// frame the kick asked for has drawn, and asked, before it holds)
const MESH_IDLE = `(() => { const q = __cmwSphere(); return !q.kick && !q.jobs.length; })()`;
await view(VIEW_W, VIEW_H, false, false);
for (const c of CASES) {
  const r = info[c.tag] = {};
  try {
    await load('mlater' + Date.now(), Object.assign({}, ST, { alpha: c.alpha }));
    await settled({ max: SETTLE_MAX_MS, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR && GLR.pendingLinks === 0' });
    const alpha = await ev('__cmwKeys().alpha');
    r.alpha = alpha;
    ok(`${c.tag}: the page draws at the case's sheet opacity ${c.alpha}`, alpha === c.alpha, alpha);
    await ev(`__cmwSet('paths', false), __cmwSteps(${JSON.stringify({ scope: 'in', surf: 'plane' })}), 1`);
    await rest(0);
    for (const u of c.us) {
      const held = (await hold(u)).ok, still = await grab('H' + u);
      await ev('window.__svScrubUp(), 1');
      const parked = (await settled({ max: SETTLE_MAX_MS, until: `GLR.pendingLinks === 0 && !__cmwSteps().anim && Math.abs(__cmwSvX() - ${u}) < ${PARK_EPS}` })).ok;
      const built = (await settled({ max: MESH_MAX_MS, until: MESH_IDLE })).ok;
      const settledP = await grab('P' + u);
      const diff = held && still && parked && built && settledP ? await compare('H' + u, 'P' + u) : null;
      r[u] = { held, still, parked, built, settledP, diff };
      ok(`${c.tag}: the thread is held at u = ${u}`, held === true, r[u]);
      ok(`${c.tag}: the frame held at u = ${u} has the parked frame's pixels (at most ${SAME_FRAC * 100} % of them more than 32/255 apart)`, !!diff && diff.frac <= SAME_FRAC, r[u]);
      await rest(0);
    }
    // negative control: the held frame of the first u against the parked frame of the last u are different pictures, and the comparison sees it
    const first = c.us[0], last = c.us[c.us.length - 1];
    const apart = r[first] && r[last] && r[first].still && r[last].settledP ? await compare('H' + first, 'P' + last) : null;
    r.control = apart;
    ok(`${c.tag}: negative control: the frame held at u = ${first} is not the parked frame at u = ${last} (more than ${CONTROL_FRAC * 100} % of the pixels apart)`, !!apart && apart.frac > CONTROL_FRAC, apart);
  } catch (e) { ok(`${c.tag}: the case runs to its end`, false, String(e && e.message || e).slice(0, 300)); }
}
return { pass: fails.length === 0, fails, info };
