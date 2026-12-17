// The steps view's wait for a plane at rest (the steps suites' setups): a command file evaluates this file's text,
// `eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'sv_rest.js'), 'utf8'))`, and calls the function it gives with the
// kit's helpers: ({ ev, settled, sleep }) => { PANE_QUIET, AT_REST, SV_STATE, restOn }.
//   PANE_QUIET            the left pane with no program pending or compiling (an expression)
//   AT_REST(i)            the thread on plane i, not moving, the tiling's fix-up in (__cmwSvFixed) (an expression)
//   SV_STATE              what the page reads: the plane, the thread's place, its motion and gate, the fix-up, the left
//                         pane's status, each running finite animation (its name and target) and the ms since the page
//                         loaded (an expression)
//   restOn(i, max, what)  waits at most max ms for AT_REST(i). One that runs out throws, naming what, the state then and
//                         WHY_MS later, and whether the page was still progressing (the plane, the place, the motion or
//                         the fix-up changed between the two reads: a longer wait would help) or stuck (none would)
(({ ev, settled, sleep }) => {
  const WHY_MS = 3000;
  const PANE_QUIET = `(() => { const g = __cmwPaneStatus('L'); return !!g && !g.pending && !g.compiling; })()`;
  const AT_REST = (i) => `__cmwSteps().stage === ${i} && !__cmwSteps().moving && __cmwSvFixed()`;
  const SV_STATE = `(() => {
    const s = __cmwSteps(), g = __cmwPaneStatus('L');
    const of = (t) => !t ? null : t.nodeType === 1 ? t.tagName.toLowerCase() + (t.id ? '#' + t.id : '') + (t.classList.length ? '.' + [...t.classList].join('.') : '') : String(t);
    const anims = document.getAnimations().filter((a) => a.playState === 'running' && a.effect && Number.isFinite(a.effect.getComputedTiming().endTime))
      .map((a) => ({ name: a.animationName || a.transitionProperty || a.id || a.constructor.name, target: of(a.effect.target) }));
    return { stage: s.stage, x: +(+s.x).toFixed(4), moving: s.moving, gating: s.gating, play: s.play, fixed: __cmwSvFixed(),
      pane: g && { pending: !!g.pending, compiling: !!g.compiling, refining: !!g.refining, fading: !!g.fading }, anims, ms: Math.round(performance.now()) };
  })()`;
  const restOn = async (i, max, what) => {
    const r = await settled({ max, until: AT_REST(i) });
    if (r.ok) return r;
    const at = await ev(SV_STATE);
    await sleep(WHY_MS);
    const later = await ev(SV_STATE);
    const progressing = ['stage', 'x', 'moving', 'fixed'].some((k) => at[k] !== later[k]);
    throw new Error(`${what}: plane ${i} at rest (stage ${i}, not moving, fix-up in) did not come within ${max} ms (${JSON.stringify(r.busy)}): ${JSON.stringify({ progressing, at, later })}`);
  };
  return { PANE_QUIET, AT_REST, SV_STATE, restOn };
})
