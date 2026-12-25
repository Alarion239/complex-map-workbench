// GLSL parity of the inverse renderer (SPEC 12.2), a command file for a CDP daemon (test/cdp_kit, ANGLE Metal):
//   python3 test/make_glsl_inverse_test.py
//   test/<you>_cdp/q.sh test/glsl_inverse_cmd.js
// Prints the summary; exit criteria: walk.failCount 0, clip.failCount 0, key.failCount 0 over more than 1000 points, sector.failCount 0 with more than 100 bases compared, rev.failCount 0 with more than 100 points compared, fs flat and sphere true, flip.ok true, no error and no
// case left pending (a program not linked after the page's wait: on the Mac's GPU a link that slow is a fault).
// globalThis.__GIT = {chains, shapesPerChain, clipShapes, seed} in a preceding command narrows the run.
const evp = new Function('ev', 'sleep', fs.readFileSync(path.join(DIR, '../inv_bench_evp.js'), 'utf8'))(ev, sleep);
await nav('http://localhost:8793/glsl-inverse-test.html');
const r = await evp(`__invTestRun(${JSON.stringify(globalThis.__GIT || {})})`, 1800000);
const pass = r.failCount === 0 && r.clip && r.clip.failCount === 0 && r.key && r.key.failCount === 0 && r.key.n > 1000 && (!r.sector || (r.sector.failCount === 0 && r.sector.compared > 100)) && r.fs && r.fs.flat && r.fs.sphere && (!r.flip || r.flip.ok) && (!r.rev || (r.rev.failCount === 0 && r.rev.compared > 100)) && !r.errors.length && !(r.pending || []).length && (!r.leanParity || (r.leanParity.cases > 0 && r.leanParity.equal === r.leanParity.cases));
return { pass, anchors: r.anchors, multi: r.multi, walk: { leanParity: r.leanParity, cases: r.cases, eligibleCases: r.eligibleCases, programs: r.programs, points: r.points, compared: r.compared, leaves: r.leaves, skipped: r.skipped, failCount: r.failCount, byChain: r.byChain, fails: r.fails.filter((f, i) => i < 12 || !r.fails.slice(0, i).some((g) => g.chain === f.chain)) },
  rational: r.rational, rept: r.rept, rev: r.rev, clip: r.clip, key: r.key, sector: r.sector, fs: r.fs, flip: r.flip, errors: r.errors.slice(0, 10), pending: r.pending, ms: r.ms, logs: logs().filter((l) => l.t !== 'log-error').slice(0, 10) };
