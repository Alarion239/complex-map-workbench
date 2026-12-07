// The shards of a glide's frames drawn from the carried meshes in motion (#3099): what steps_glide_zeta_shards_cmd.js and
// steps_glide_gamma_shards_cmd.js read. An expression for eval in a suite: `const { fixqShards } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'))`.
// fixqShards({ fs, path, DIR, PORT, view, go, ev, settled, sleep, tag, step, centre, s0, scales, us, judged, max }) -> { fails, info }:
// the saved page is one step of `step` alone, coloured from w1 (T 1), Everywhere, the Plane, opacity 1, srcView s0 times each
// scale of `scales`, 1440 x 900. Each frame is held at u (__cmwSteps({ x: u })) and read once the idle jobs' parts are done
// (svReady's poles, ring and meshes), the glide's twentieths have their fix-ups for frames in motion (__cmwSvFixed with
// fix 'motion') and two reads STILL_MS apart are the same picture (the preimage grids, built by the idle job after the hold,
// change the frame). The frame as in motion is fix 'motion': a parked frame drawn from the carried meshes with the nearest
// twentieth's fix-up, as a glide's frame is. The reference is the frame at meshScale MESH_SCALE (the carried meshes' cells
// that many times finer, no fix-up: meshScale 4 and 8 differ by 642 px at zeta x1 u 0.7, so it is the picture to within
// that). The count is of the pixels more than APART levels apart (largest channel). judged[f] lists the u of scale f whose
// count must be at most max; the others are kept in info. Controls: each frame is drawn from the carried meshes (the
// glide's record's path 'mesh'), reads still, and the frame had the twentieth's fix-up it asked for (__cmwSvFixQ().held).
// info[at] also has the held frame's count (fix true, the exact fix-up at the thread's place).
const fixqShards = async (c) => {
  const { fs, path, DIR, PORT, view, go, ev, settled, sleep } = c;
  const fails = [], info = {};
  const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
  const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
  const { grab, wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
  const MESH_SCALE = 4, APART = 40, STILL_MS = 2000;
  await view(1440, 900, false, false);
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
  const JOBS = "(() => { const p = __cmwSteps().ready.parts; return ['poles', 'ring', 'meshes'].every((k) => !p[k] || p[k].done === p[k].total) && __cmwSvFixed(); })()";
  // (the held frame kept as tag once the idle jobs' parts are done and two reads STILL_MS apart agree; false when it never settles)
  const still = async (tag) => {
    for (let i = 0; i < 20; i++) {
      await settled({ max: 120000, until: JOBS });
      await settled({ max: 30000 });
      if (!(await grab(tag))) return false;
      await ev(`new Promise((r) => setTimeout(() => r(1), ${STILL_MS}))`);
      await settled({ max: 120000, until: JOBS });
      await settled({ max: 30000 });
      if (!(await grab(tag + '#'))) return false;
      if (await ev(`(() => { const a = window.__heldPx[${JSON.stringify(tag)}], b = window.__heldPx[${JSON.stringify(tag + '#')}]; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; })()`)) return true;
    }
    return false;
  };
  const apart = (a, b) => ev(`(() => { const A = window.__heldPx[${JSON.stringify(a)}], B = window.__heldPx[${JSON.stringify(b)}], W = document.getElementById('canvasL').width, thirds = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < A.length; i += 4) if (Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])) > ${APART}) { n++; thirds[Math.min(2, Math.floor(3 * ((i / 4) % W) / W))]++; }
    return { n, thirds }; })()`, 60000);
  const set = async (o) => need(await ev(`(__cmwSteps(${JSON.stringify(o)}), 1)`), 'the options');
  const KEYS = '__cmwSvFixQ().keys >= 21';
  for (const f of c.scales) {
    need(await ev(`(__cmwSteps({ go: 0, now: true, fix: 'motion' }), __cmwSet('srcView', ${JSON.stringify({ cx: c.centre, cy: 0, s: c.s0 * f })}), 1)`), 'the view');
    await quiet();
    // (the twentieths' fix-ups are made by the idle job after the grids, for the view shown: one wait for all of them)
    const keys = await settled({ max: 300000, until: KEYS });
    ok(`x${f}: control: the glide's twentieths have their fix-ups for frames in motion`, keys.ok, keys);
    for (const u of c.us) {
      const at = `x${f}, u ${u}`;
      const hold = async () => {
        need(await ev(`(__cmwSteps({ x: ${u} }), 1)`), 'the hold');
        await settled({ max: 120000, until: `(() => { const g = __cmwSteps().glide; return !!g && g.b === 1 && Math.abs(g.u - ${u}) < 1e-9; })()` });
      };
      await hold(); await set({ fix: 'motion', meshScale: 1 });
      const s1 = await still(at + ' motion'), path1 = await ev('__cmwSteps().glide.path'), held = await ev('__cmwSvFixQ().held');
      await hold(); await set({ fix: true });
      const s2 = await still(at + ' held');
      await hold(); await set({ fix: false, meshScale: MESH_SCALE });
      const s4 = await still(at + ' fine'), path4 = await ev('__cmwSteps().glide.path');
      await set({ fix: 'motion', meshScale: 1 });
      const r = info[at] = Object.assign({ path: path1 }, s1 && s4 ? await apart(at + ' motion', at + ' fine') : { n: null });
      if (s2 && s4) r.held = (await apart(at + ' held', at + ' fine')).n;
      ok(`${at}: control: the frame is drawn from the carried meshes, at both sizes`, path1 === 'mesh' && path4 === 'mesh', { path1, path4 });
      ok(`${at}: control: the frames read still`, s1 && s2 && s4, { s1, s2, s4 });
      ok(`${at}: control: the frame in motion has the twentieth's fix-up it asked for`, held === true, { held });
      if ((c.judged[f] || []).includes(u)) ok(`${at}: at most ${c.max} pixels more than ${APART} levels from the frame drawn ${MESH_SCALE} times finer`, r.n != null && r.n <= c.max, r);
    }
  }
  return { fails, info };
};
({ fixqShards });
