// The shards of a glide's frames drawn from the carried meshes in motion (#3099): what steps_glide_zeta_shards_cmd.js,
// steps_glide_gamma_shards_cmd.js and steps_glide_fixq_cmd.js read. An expression for eval in a suite:
// `const { fixqKit, fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'))`.
// - fixqKit({ fs, path, DIR, ev, settled, sleep }) -> { still, apart, extra, hold, set }: the held frames of these suites.
//   still(tag): the held frame kept as tag once the idle job is idle (__cmwSvIdle), its parts are done and the fix-ups
//   are as asked (__cmwSvFixed), and two reads of the pane agree (the preimage grids, built by the idle job after the hold,
//   change the frame, so the wait is for the job, not a time); false when it never settles;
//   apart(a, b): the pixels more than APART levels apart (largest channel) between two kept frames, and how many lie in
//   each third of the pane; extra(a, b, c, d): those apart between a and b that are not between c and d;
//   hold(u): the thread held at u, in glide 1; set(options): __cmwSteps(options);
// - fixqShards({ ..., tag, step, centre, s0, scales, us, judged }) -> { fails, info }: the saved page is one step of
//   `step` alone, coloured from w1 (T 1), Everywhere, the Plane, opacity 1, srcView s0 times each scale of `scales`, `size` ([w, h], 1440 x 900 without).
//   Each frame is held at u. The frame as in motion is fix 'motion': a parked frame drawn from the carried meshes with the
//   nearest twentieth's fix-up, as a glide's frame is. The reference is the frame at meshScale MESH_SCALE (the carried
//   meshes' cells that many times finer, no fix-up). The count is of the pixels more than APART levels apart (largest
//   channel). judged[f] lists the u of scale f whose count must be at most BOUND_NOISE times the place's noise
//   and BOUND_PX; the others are kept in info. The noise is what the frames at meshScale 4 and 8 differ by there: the
//   reference's own error is about that (it is 4/3 of it from the picture, the error falling with the square of the cells'
//   size), so a count under twice it is the frame as in motion within the picture, not a reference's wobble. A control
//   holds the noise to NOISE_MAX at each judged place, so no place's bound is loose. Controls: each frame is drawn from the carried meshes (the glide's record's path 'mesh'), reads still, and
//   the frame had the twentieth's fix-up it asked for (__cmwSvFixQ().held). info[at] also has the held frame's count
//   (fix true, the exact fix-up at the thread's place). versus[f] lists the u of scale f at which the frame in motion is
//   no further from the held frame than the frame with no fix-up (fix false) is, by VERSUS of that and VERSUS_PX pixels
//   (the frame in motion is never worse than the frame without); noFine leaves the frame at meshScale MESH_SCALE out of
//   the places that are not judged. edge[f] lists the u of scale f at which, in the pane's right 1 - EDGE (where the far
//   arc of the map ends, and the cells that stretch past it), the frame in motion is no further from the frame drawn
//   MESH_SCALE times finer than the frame with no fix-up is, by EDGE_PX pixels.
// (the idle job's wait: the carried meshes at meshScale 8, at x4, take over two minutes to make on llvmpipe)
const WAIT_MS = 480000;
const APART = 40, MESH_SCALE = 4, NOISE_MAX = 750, BOUND_NOISE = 2, BOUND_PX = 300, EDGE = 0.93, EDGE_PX = 300, VERSUS = 0.25, VERSUS_PX = 300;
const fixqKit = (c) => {
  const { fs, path, DIR, ev, settled, sleep } = c;
  const { grab } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const WAIT = "(() => { const i = __cmwSvIdle(), p = __cmwSteps().ready.parts; return !i.busy && !i.mesh && ['poles', 'ring', 'meshes'].every((k) => !p[k] || p[k].done === p[k].total) && __cmwSvFixed(); })()";
  const same = (a, b) => ev(`(() => { const a = window.__heldPx[${JSON.stringify(a)}], b = window.__heldPx[${JSON.stringify(b)}]; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; })()`);
  const still = async (tag) => {
    for (let i = 0; i < 5; i++) {
      if (!(await settled({ max: WAIT_MS, until: WAIT })).ok) return false;
      await settled({ max: 30000 });
      if (!(await grab(tag))) return false;
      if (!(await settled({ max: WAIT_MS, until: WAIT })).ok) return false;
      await settled({ max: 30000 });
      if (!(await grab(tag + '#'))) return false;
      if (await same(tag, tag + '#')) return true;
    }
    return false;
  };
  const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width, thirds = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${APART}) { n++; thirds[Math.min(2, Math.floor(3 * ((i / 4) % W) / W))]++; }
    return { n, thirds }; })()`, 60000);
  const extra = (a, b, c, d) => ev(`(() => { const g = (t) => window.__heldPx[t], A = g(${JSON.stringify(a)}), B = g(${JSON.stringify(b)}), C = g(${JSON.stringify(c)}), D = g(${JSON.stringify(d)}); let n = 0;
    const m = (X, Y, i) => Math.max(Math.abs(X[i] - Y[i]), Math.abs(X[i + 1] - Y[i + 1]), Math.abs(X[i + 2] - Y[i + 2]));
    for (let i = 0; i < A.length; i += 4) if (m(A, B, i) > ${APART} && m(C, D, i) <= ${APART}) n++; return n; })()`, 60000);
  const set = async (o) => { const r = await ev(`(__cmwSteps(${JSON.stringify(o)}), 1)`); if (r && r.__exc !== undefined) throw new Error('the options failed: ' + r.__exc); return r; };
  const hold = async (u) => {
    await set({ x: u });
    await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === 1 && Math.abs(g.u - ${u}) < 1e-9; })()` });
  };
  return { still, apart, extra, hold, set };
};
const fixqShards = async (c0) => {
  const c = Object.assign({ versus: {}, edge: {} }, c0);
  const { fs, path, DIR, PORT, view, go, ev, settled, sleep } = c;
  const fails = [], info = {};
  const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
  const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
  const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const { still, apart, hold, set } = fixqKit(c);
  await view(c.size ? c.size[0] : 1440, c.size ? c.size[1] : 900, false, false);
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
    srcView: { cx: c.centre, cy: 0, s: c.s0 }, steps: [{ type: c.step, params: {}, on: true }] };
  const ns = `${c.tag}${Date.now()}`;
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function"' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  await wordsOff();
  const quiet = () => settled({ max: 120000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
  need(await ev(`(__cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`), 'the steps view');
  await quiet();
  for (const f of c.scales) {
    need(await ev(`(__cmwSteps({ go: 0, now: true, fix: 'motion' }), __cmwSet('srcView', ${JSON.stringify({ cx: c.centre, cy: 0, s: c.s0 * f })}), 1)`), 'the view');
    await quiet();
    // (the twentieths' fix-ups are made by the idle job after the grids, for the view shown: one wait for all of them)
    const keys = await settled({ max: WAIT_MS, until: '__cmwSvFixQ().keys >= 21' });
    ok(`x${f}: control: the glide's twentieths have their fix-ups for frames in motion`, keys.ok, keys);
    for (const u of c.us) {
      const at = `x${f}, u ${u}`, judged = (c.judged[f] || []).includes(u);
      await hold(u); await set({ fix: 'motion', meshScale: 1 });
      const s1 = await still(at + ' motion'), path1 = await ev('__cmwSteps().glide.path'), held = await ev('__cmwSvFixQ().held');
      await hold(u); await set({ fix: true });
      const s2 = await still(at + ' held');
      const r = info[at] = { path: path1 };
      let s4 = true, path4 = 'mesh';
      if (!c.noFine || judged) {
        await hold(u); await set({ fix: false, meshScale: MESH_SCALE });
        s4 = await still(at + ' fine'); path4 = await ev('__cmwSteps().glide.path');
        Object.assign(r, s1 && s4 ? await apart(at + ' motion', at + ' fine') : { n: null });
        if (s2 && s4) r.held = (await apart(at + ' held', at + ' fine')).n;
      }
      if (judged) {
        await hold(u); await set({ fix: false, meshScale: 2 * MESH_SCALE });
        const s8 = await still(at + ' finer');
        r.noise = s4 && s8 ? (await apart(at + ' fine', at + ' finer')).n : null;
        ok(`${at}: control: the frames at meshScale ${MESH_SCALE} and ${2 * MESH_SCALE} differ by at most ${NOISE_MAX} pixels (the reference's noise)`, r.noise != null && r.noise <= NOISE_MAX, r);
      }
      if ((c.versus[f] || []).includes(u)) {
        await hold(u); await set({ fix: false, meshScale: 1 });
        const sn = await still(at + ' none');
        r.fromRest = s1 && s2 ? (await apart(at + ' motion', at + ' held')).n : null;
        r.noneFromRest = sn && s2 ? (await apart(at + ' none', at + ' held')).n : null;
        ok(`${at}: the frame in motion is no further from the frame at rest than the frame with no fix-up is, by a quarter and ${VERSUS_PX} pixels`, r.fromRest != null && r.noneFromRest != null && r.fromRest <= VERSUS * r.noneFromRest + VERSUS_PX, r);
      }
      if ((c.edge[f] || []).includes(u)) {
        await hold(u); await set({ fix: false, meshScale: MESH_SCALE });
        const sf = await still(at + ' edge fine');
        await hold(u); await set({ fix: false, meshScale: 1 });
        const sn = await still(at + ' edge none');
        const strip = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width, x0 = Math.floor(${EDGE} * W); let n = 0;
          for (let i = 0; i < A.length; i += 4) if ((i / 4) % W >= x0 && Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${APART}) n++; return n; })()`, 60000);
        r.edgeMotion = s1 && sf ? await strip(at + ' motion', at + ' edge fine') : null;
        r.edgeNone = sn && sf ? await strip(at + ' edge none', at + ' edge fine') : null;
        ok(`${at}: the pane's right ${Math.round(100 * (1 - EDGE))} % (the far arc's edge): the frame in motion is no further from the finer frame than the frame with no fix-up is, by ${EDGE_PX} pixels`, r.edgeMotion != null && r.edgeNone != null && r.edgeMotion <= r.edgeNone + EDGE_PX, r);
      }
      await set({ fix: 'motion', meshScale: 1 });
      ok(`${at}: control: the frame is drawn from the carried meshes, at both sizes`, path1 === 'mesh' && path4 === 'mesh', { path1, path4 });
      ok(`${at}: control: the frames read still`, s1 && s2 && s4, { s1, s2, s4 });
      ok(`${at}: control: the frame in motion has the twentieth's fix-up it asked for`, held === true, { held });
      if (judged) ok(`${at}: at most ${BOUND_NOISE} times the noise and ${BOUND_PX} pixels more than ${APART} levels from the frame drawn ${MESH_SCALE} times finer`, r.n != null && r.noise != null && r.n <= BOUND_NOISE * r.noise + BOUND_PX, r);
    }
  }
  return { fails, info };
};
({ fixqKit, fixqShards });
