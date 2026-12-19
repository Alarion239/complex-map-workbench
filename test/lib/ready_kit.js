// A wait on the steps view being ready that names what was missing when it runs out (#3824, #3618). In a suite:
//   const { readyWait } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'ready_kit.js'), 'utf8'))({ ev, settled, sleep });
// A wait on `__cmwSteps().ready.ready` that runs out says only which condition it waited for, not which part of the gauge (programs,
// warm-ups, poles, ring, meshes) was missing, nor whether the page was still progressing. So:
//   readyWait(until, o): settled({ until, max: o.max, 60000 by default }); when it runs out, the answer settled gives with `why` added:
//     what the page still lacked then and READY_WHY_MS later (the plane i, whether the view moves, the gauge's done of total and failed,
//     each part of svReady's gauge not done (programs is GLR.progStatus's count, with its pending and failed) and the links GLR has
//     pending), and whether the gauge was still progressing (a longer budget would help) or stuck (none would). The suite reads the
//     answer's ok (which marks the wait handled for the kit) and fails its own row with why as the detail:
//     `ok('...', r.ok, r.ok ? undefined : r.why)`;
//   readyWhy: the expression for that read; READY_WHY_MS: the time between the two reads.
({ ev, settled, sleep }) => {
  const readyWhy = `(() => { const s = __cmwSteps(), r = s.ready, lack = {}; for (const k in r.parts) if (r.parts[k].done < r.parts[k].total) lack[k] = r.parts[k]; return { i: s.i, moving: s.moving, done: r.done, total: r.total, failed: r.failed, lack, pendingLinks: window.GLR ? GLR.pendingLinks : null }; })()`;
  const READY_WHY_MS = 3000;
  const readyWait = async (until, o = {}) => {
    const r = await settled({ until, max: o.max || 60000 });
    if (r.ok) return r;
    const at = await ev(readyWhy);
    await sleep(READY_WHY_MS);
    const later = await ev(readyWhy);
    return Object.assign({}, r, { why: { progressing: later.done > at.done, at, later } });
  };
  return { readyWait, readyWhy, READY_WHY_MS };
}
