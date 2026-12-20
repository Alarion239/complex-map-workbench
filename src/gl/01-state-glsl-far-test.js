  // ---------------- the far leaves' early return: its test hook (the published page has none of this part) ---------
  // TEST-HOOK (dropped from the published page by build.py)
  // (test/steps_far_early_cmd.js, #3836) farLateTest(on): while on, the programs with PRE_FAR (FAR_PROGS) link in their
  // late form (farLateText: a far leaf's fragment computes the key and the colour in full, then writes the depth 1 and
  // the grey over them). At each switch their linked programs are dropped, and the static ones among them linked again
  // in the form switched to (the view's readiness counts those it prestarted, staticWanted) -> the dropped programs'
  // name and info log (getProgramInfoLog: ANGLE's Direct3D 11 back end gives its compiler's warnings there)
  const FAR_PROGS = ['regionPK', 'regionPKid', 'regionPW', 'regionPKZ', 'regionP'], farDefs = new Map();
  const FAR_LATE = '  if (vFar > 0.5) { if (uKRes.x == 1) discard; gl_FragDepth = 1.0; }\n';
  function farLateText(t) {
    const region = t.includes(PRE_FAR(FAR_REGION_O)), o = region ? FAR_REGION_O : FAR_CARRY_O;
    t = t.split(PRE_FAR_EARLY(o)).join('').split(PRE_FAR(o)).join(FAR_LATE + (region ? '  if (vFar > 0.5) col = vFarRGB;\n' : ''));
    if (region) return t;
    const i = t.lastIndexOf('}');
    return t.slice(0, i) + `  if (vFar > 0.5) ${FAR_CARRY_O};\n` + t.slice(i);
  }
  function farLateTest(on) {
    const logs = [], again = new Set();
    for (const n of FAR_PROGS) {
      if (!farDefs.has(n)) farDefs.set(n, DEFS[n]);
      const d = farDefs.get(n);
      DEFS[n] = on ? Object.assign({}, d, { fs: () => farLateText(d.fs()) }) : d;
      for (const [id, e] of [...progs]) {
        if (e.name !== n) continue;
        if (e.p) { logs.push({ name: n, log: gl.getProgramInfoLog(e.p) || '' }); gl.deleteProgram(e.p); }
        if (!e.chain) again.add(n);
        if (e.vs) gl.deleteShader(e.vs);
        if (e.fs) gl.deleteShader(e.fs);
        progs.delete(id);
      }
    }
    for (const n of again) program(n);
    return logs;
  }
  // TEST-HOOK
