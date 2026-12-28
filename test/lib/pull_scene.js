// The pull scene's page (the perf suite's stages3: shapes on planes 1-3 of z^2 -> +1 -> exp pulled back to z), steps view, at
// rest on plane 0, Everywhere, zoomed out by a factor: what steps_pull_wash_cmd.js and steps_pull_rim_cmd.js start from.
// An expression for eval in a suite (it reads the kit's ev, go, seed, settled and sleep, and the suite's DIR, path and fails):
//   const { pullScene, quiet } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pull_scene.js'), 'utf8'));
//   await pullScene('name', ['s4'], 0.25, (ns) => `http://localhost:${PORT}/test.html?view=steps&ns=${ns}`);
// The page is the one the suite names (its own ?view=steps, which ci/browser_shards.js check reads from the suite), loaded
// with only the shapes named (all of them with no list), its view zoomed by the factor and drawn, nothing running (quiet: the
// page quiet, the steps view's warm-up queue ended, the page quiet again). The queue's end is the wait kit's warmed(), bounded
// by the queue's own progress (LOAD_MAX_MS with nothing moving), and a queue that does not end is a failure in the suite's
// fails that names its state
(() => {
  const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
  const LOAD_MAX_MS = 60000;
  const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
  const quiet = async () => {
    await settled({ max: LOAD_MAX_MS });
    await kit.warmed('true', LOAD_MAX_MS, { what: 'the pull scene\'s warm-up queue' });
    await settled({ max: LOAD_MAX_MS });
  };
  const pullScene = async (name, ids, scale, page) => {
    const st = sceneState('stages3');
    if (ids) st.shapes = st.shapes.filter((x) => ids.includes(x.id));
    const ns = name + Date.now();
    await seed(ns, st);
    await go(page(ns));
    await settled({ max: LOAD_MAX_MS, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
    await ev("__cmwSteps({ surf: 'plane', scope: 'all', go: 0, now: true, ahead: { cost: 1 }, half: false }), 1");
    await settled({ only: true, max: 90000, until: '(() => { const s = __cmwSteps(); return !s.ready || s.ready.ready; })()' });
    await ev(`(() => { const v = __cmwFigureState().srcView; __cmwSet('srcView', { cx: v.cx, cy: v.cy, s: v.s * ${scale} }); return 1; })()`);
    await quiet();
  };
  return { pullScene, quiet };
})()
