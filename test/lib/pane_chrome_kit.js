// What the steps view's pixel suites share: the steps view's plane in css px, the chrome over it shown or hidden (the
// toasts, tooltips, LEDs, busy hairlines and the phone's view buttons, which move up while a toast is shown, change
// between two screenshots of the same frame), the expression for a drawn frame and the Paths toggle. An expression for
// eval in a suite:
// `const { CHROME, chrome, PANE, DRAWN, pathsTo } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'pane_chrome_kit.js'), 'utf8'))({ ev, settled });`
({ ev, settled }) => {
  const DRAWN = '__cmwSteps().ready.ready && GLR.pendingLinks === 0 && !GLR.frameStatus().pending';
  const PANE = `(() => { const r = document.getElementById('plotL').getBoundingClientRect();
  return { x: r.x, y: r.y, width: r.width, height: r.height }; })()`;
  const CHROME = '#toastHost, .tip, [role=tooltip], .led, #hairL, #hairR, .viewstack';
  const chrome = (on) => ev(`(() => { let s = document.getElementById('qaNoChrome');
  if (!s) { s = document.createElement('style'); s.id = 'qaNoChrome'; document.head.append(s); }
  s.textContent = ${on} ? '' : '${CHROME} { visibility: hidden !important }'; return 1; })()`);
  // (Paths turned on or off by its toggle, and the frame drawn)
  const pathsTo = async (on) => {
    await ev(`__cmwSteps().paths.on === ${on} || document.querySelector('#svStrip .sv-paths').click(), 1`);
    await settled({ max: 30000, until: `__cmwSteps().paths.on === ${on} && ${DRAWN}` });
  };
  return { CHROME, chrome, PANE, DRAWN, pathsTo };
}
