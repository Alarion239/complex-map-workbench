// An All-at-once Play waits at its gate for the programs the gate counts (svReady: the chain's, and the homotopy maps'
// in map mode 3), and the gate starts them itself (svPrestart): it does not wait for the app's background warm-up
// (WARM, 20-init), which holds while a Play waits at the gate (#3279). z² then z + 0.5 with a disc, All at once,
// Everywhere on the Plane, the paths off; on the fast path and where links are slow (?slowlinks, the links landing
// LINK_MS late, test/lib/late_links.js), two presses:
// - on a fresh page, the Play pressed as soon as the chain's planes exist, during the first compile;
// - at rest after the warm-up, the Play pressed right after a chain edit (a step put first: a new chain, whose mode-3
//   programs no one has started; a parameter's edit keeps the chain's programs);
// each:
// - control: at the press, the mode-3 programs the gate counts are not all linked (the Play waits at the gate for them);
// - the glide leaves plane z within GO_MS of the press (where the gate waits for a program no one starts, it never does);
// the first press also:
// - the gate's 10 s message (Retry, Cancel) never shows. After the edit the gate's normal wait is longer (the chain has a
//   step more): about 9 to 10 s where links are slow, so when the message showed, if it did, is kept as info.
// Before them, the same scene is played once on a page that is then left (warmUp: both presses, no rows): the GL driver
// keeps the pipelines it compiled per machine, not per page (Mesa's shader cache, llvmpipe's included), and a cold one
// spends seconds compiling a program's pipeline in the GPU process, during which no frame is drawn (#3502). The rows
// then time the app's wait at the gate, not the driver's first compile on that machine.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints
// { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const LINK_MS = 1500, GO_MS = 20000;
// (the mode-3 programs not linked yet: those not started and those linking)
const NOT_LINKED = '(s => s.total - s.done)(GLR.progStatus([3]))';
// (from the press: when the thread first left plane z, and when the gate's message first offered Retry, with what the
// gate's own parts had done then, as the gate counts them for its motion and glides, __cmwGateParts, and the part the
// message names)
const WATCH = `(() => { const W = window.__gw3 = { t0: performance.now(), moved: null, retry: null, parts: null, missing: null }; const iv = setInterval(() => {
  const t = Math.round(performance.now() - W.t0);
  if (W.moved === null && __cmwSteps().x > 1e-6) W.moved = t;
  if (W.retry === null && Array.from(document.querySelectorAll('#toastHost .toast button')).some((b) => b.textContent === 'Retry')) {
    W.retry = t; W.missing = __cmwGateMissing();
    W.parts = Object.fromEntries(Object.entries(__cmwGateParts() || {}).map(([k, p]) => [k, p.done + '/' + p.total + (p.pending ? ' (' + p.pending + ' linking)' : '')]));
  }
  if (W.moved !== null || t > ${GO_MS}) clearInterval(iv); }, 50); return 1; })()`;
await view(1200, 800, false, false);
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
const late = await installLateLinks(send, LINK_MS);
// the press: the control read, the Play, its watch, and the Play stopped; quick: the 10 s message is a fail
const press = async (tag, quick) => {
  const notLinked = await ev(NOT_LINKED);
  ok(`${tag}: at the press, some of the mode-3 programs are not linked (control)`, notLinked > 0, notLinked);
  await ev(WATCH);
  await ev('__cmwSteps({ play: true }); 1');
  await settled({ max: GO_MS + 1000, panes: false, until: `window.__gw3.moved !== null || performance.now() - window.__gw3.t0 > ${GO_MS}` });
  const w = info[tag] = Object.assign(await ev('({ moved: __gw3.moved, retry: __gw3.retry, parts: __gw3.parts, missing: __gw3.missing, gating: __cmwSteps().gating })'), { notLinked });
  ok(`${tag}: the glide leaves plane z within ${GO_MS} ms of the press`, w.moved !== null, w);
  if (quick) ok(`${tag}: the gate's 10 s message never shows`, w.retry === null, w);
  await ev('__cmwSteps({ play: false }); 1');
};
// the scene on a fresh page (q: '' or '&slowlinks'), the steps view on its plane z, All at once
const open = async (q) => {
  const ns = `gateall${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, sv: { all: true, paths: false },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'pown', params: { n: 2 } }, { on: true, type: 'add', params: { c: '0.5' } }] };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps${q}`);
  const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwAddStep === "function" && !!window.GLR && !!GLR.progStatus' });
  if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
};
// (the scene played once with both presses, its page then left: the driver's pipelines compiled on this machine; info.warmUp
// keeps each press's Play to first move and its wait to rest, ms (null where the wait ran out), so a warm-up that did not
// run shows, and so does a cold driver's cost)
const warmUp = async () => {
  await open('');
  await ev(`__cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true }), 1`);
  await settled({ max: 60000, panes: false, until: '__cmwSteps().planes.length >= 3' });
  for (const edit of [false, true]) {
    if (edit) {
      await ev(`__cmwAddStep('mul', { c: '1' }, 0); 1`);
      await settled({ max: 60000, panes: false, until: '__cmwSteps().planes.length >= 4' });
    }
    await ev('__cmwSteps({ go: 0, now: true }), __cmwSteps({ play: true }), 1');
    const moved = await settled({ max: 60000, panes: false, until: '__cmwSteps().x > 1e-6' });
    await ev('__cmwSteps({ play: false }), __cmwSteps({ go: 0, now: true }), 1');
    const rest = await settled({ max: 90000, panes: false, until: '__cmwWarm().phase === "done" && !__cmwSteps().moving' });
    (info.warmUp = info.warmUp || []).push({ press: edit ? 'after the edit' : 'first', moved: moved.ok ? moved.ms : null, rest: rest.ok ? rest.ms : null });
  }
};
try {
  await warmUp();
  for (const q of ['', '&slowlinks']) {
    const leg = q ? 'slow links' : 'fast path';
    await open(q);
    ok(`${leg}: the page plays All at once (control)`, await ev('__cmwSteps().homAll === true'));
    await ev(`__cmwSteps({ scope: 'all', surf: 'plane', T: 0, go: 0, now: true }), 1`);
    await settled({ max: 60000, panes: false, until: '__cmwSteps().planes.length >= 3' });
    await press(`${leg}, first compile`, true);
    // ---- at rest, the warm-up done; then a chain edit and the Play at once
    await ev('__cmwSteps({ go: 0, now: true }), 1');
    const rest = await settled({ max: 90000, panes: false, until: '__cmwWarm().phase === "done" && !__cmwSteps().moving' });
    ok(`${leg}: at rest, the warm-up finishes (control)`, rest.ok, await ev('__cmwWarm()'));
    await ev(`__cmwAddStep('mul', { c: '1' }, 0); 1`);
    await settled({ max: 60000, panes: false, until: '__cmwSteps().planes.length >= 4' });
    await ev('__cmwSteps({ go: 0, now: true }), 1');
    await press(`${leg}, after a chain edit`, false);
  }
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier });
}
return { pass: fails.length === 0, fails, info };
