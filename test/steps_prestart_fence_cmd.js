// Where links do not run in the background (no KHR_parallel_shader_compile), the steps view's prestart links its programs
// one at a time, and from the first input on behind link fences (#3753): prestartNames starts each as a warm ask (getProg's
// warm) in an idle slice once no fence is pending, and its status is read once its fence has signalled (linkFence), so no
// read holds the main thread for a link the GPU process is still running while the page answers an input; before any
// input it reads each at once, which reaches ready sooner.
// The Mountain King (example 15), on the plane, on a page of its own each: Inside regions and Everywhere with a pointer
// moved over the page as the example loads (an input: GLR.prestartLatch), and Inside regions with no input; its links
// recorded (?glprof: GLR.profile()); Play's glide to the last plane is started in the first animation frame that reads
// ready and at rest (the press):
// - control: links do not run in the background here (GLR.parallelCompile false); where they do, the rows are not judged;
// - with the input, the prestart's links are fenced: a link fence (window.__cmwLinkFences) of a program the steps view's
//   prestart names (PRESTART_NAMES) settles before ready; with none, no such fence is made before the press;
// - in no animation frame from the example's load to the press does ready read true while a link fence is pending;
// - by the press, GLR.progStatus() reads done: every program prestartNames was asked for has linked (or failed), none
//   pending; and it still does REST_MS after the landing;
// - no link read from the press to REST_MS after the landing waits SYNC_MS or more for its link (GLR.profile()'s
//   records: wait0 and waitMs), so the first glide reads no LINK_STATUS the GPU process has not run yet.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const READY_MS = 120000;     // the longest the Mountain King takes to read ready (lavapipe: about 11 s Inside regions)
const GLIDE_MS = 120000;     // the longest the glide to the last plane takes (lavapipe)
const REST_MS = 1500;        // the frames after the landing that count as the press's
const SYNC_MS = 16.7;        // a frame: a link read in the glide that waits this long waited for the link itself
const DROP_CAP_MS = 3000;    // the held fence's cap in the dropped program's case
// (chain programs the Mountain King's page has not linked by ready, the first of which the dropped program's case warms)
const DROP_NAMES = ['landTF', 'land', 'floor', 'probe'];
// (the programs the steps view's prestart names, svPrestart's prestartNames calls in 19-steps-view.js: a fence of one of
// them is the prestart's)
const PRESTART_NAMES = ['region0', 'regionC', 'regionP', 'line0', 'lineC', 'tfRegion', 'tfLine', 'color', 'pre'];

try {
  await view(1200, 800, false, false);
  for (const [mk, input] of [['in', true], ['all', true], ['in', false]]) {
    const cs = mk + (input ? '' : ', no input');
    await go(`http://localhost:${PORT}/test.html?ns=svpf${mk}${Date.now()}&lang=en&view=steps&glprof`);
    const up = await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && !!window.GLR' });
    if (!up.ok) throw new Error(`${cs}: the page hooks are not up: ${JSON.stringify(up)}`);
    // (the input: a pointer moved over the page, as the example loads)
    if (input) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 600, y: 400 });
    // (from the example's load, each animation frame: whether ready read true with a link fence pending; at the first that
    // reads ready and at rest, the press)
    await ev(`(() => { const P = window.__pf = { t0: performance.now(), frames: 0, both: [], at: null, status: null };
      const tick = () => { const s = __cmwSteps(), ready = !!(s.ready && s.ready.ready);
        P.frames++;
        if (ready && GLR.linkPending()) P.both.push(Math.round(performance.now() - P.t0));
        if (ready && !s.moving) {
          P.at = performance.now();
          P.status = GLR.progStatus();
          P.latch = !!(GLR.prestartLatch && GLR.prestartLatch());
          __cmwSteps({ go: s.planes.length - 1 });
        } else if (performance.now() - P.t0 < ${READY_MS}) requestAnimationFrame(tick); };
      __cmwExample(15);
      __cmwSteps({ scope: '${mk}', surf: 'plane', go: 0, now: true });
      requestAnimationFrame(tick);
      return 1; })()`);
    const pressed = await settled({ max: READY_MS + 5000, panes: false, until: 'window.__pf.at !== null || performance.now() - window.__pf.t0 > ' + READY_MS });
    const landed = (await settled({ max: GLIDE_MS, panes: false, until: '!__cmwSteps().moving && __cmwSvX() === __cmwSteps().planes.length - 1' })).ok;
    await ev('window.__pfT = performance.now(), 1');
    await settled({ max: 20000, panes: false, until: `performance.now() - window.__pfT > ${REST_MS}` });
    const r = info[cs] = await ev(`(() => { const P = window.__pf, t = P.at === null ? Infinity : P.at, names = ${JSON.stringify(PRESTART_NAMES)};
      const fences = (window.__cmwLinkFences || []).filter((f) => f[0] >= P.t0 && names.includes(String(f[2]).split('|')[0]));
      return { parallel: !!GLR.parallelCompile, pressed: P.at !== null, landed: ${landed}, readyAt: P.at === null ? null : Math.round(P.at - P.t0), frames: P.frames,
        both: P.both, status: P.status, statusAfter: GLR.progStatus(), latchAtReady: P.latch,
        prestartFences: fences.map((f) => [String(f[2]).split('|')[0], Math.round(f[0] - P.t0), f[1] === null ? null : Math.round(f[1] - P.t0)]),
        glideWaits: GLR.profile().filter((p) => p.waitMs != null && p.wait0 >= t).map((p) => [p.name, p.mode, Math.round(p.wait0 - t), +p.waitMs.toFixed(1), p.caller]) }; })()`);
    r.pressedOk = pressed.ok;
    if (r.parallel) {
      r.notJudged = 'links run in the background here (KHR_parallel_shader_compile): the prestart fences nothing';
      continue;
    }
    ok(`${cs}: control: Play is pressed at ready and glides to the last plane`, r.pressed && r.landed, r);
    if (input) ok(`${cs}: the prestart's links are fenced (a fence of a program it names settles before ready)`,
      r.readyAt !== null && r.prestartFences.some(([, , s]) => s !== null && s <= r.readyAt), r.prestartFences);
    else ok(`${cs}: the prestart reads its links at once (no fence of a program it names before the press)`,
      r.readyAt !== null && !r.prestartFences.some(([, s0]) => s0 <= r.readyAt), r.prestartFences);
    if (!input) ok(`${cs}: with no input, the prestart's latch (GLR.prestartLatch) still reads false at ready`, r.latchAtReady === false, r.latchAtReady);
    else ok(`${cs}: control: the input set the prestart's latch by ready`, r.latchAtReady === true, r.latchAtReady);
    ok(`${cs}: in no frame from the example's load to the press does ready read true while a link fence is pending`, r.both.length === 0, r.both);
    ok(`${cs}: by the press, every program prestartNames was asked for has linked (GLR.progStatus() done, none pending), and still has ${REST_MS} ms after the landing`,
      !!r.status && r.status.done === r.status.total && r.status.pending === 0 && r.statusAfter.done === r.statusAfter.total && r.statusAfter.pending === 0, [r.status, r.statusAfter]);
    ok(`${cs}: no link read from the press to ${REST_MS} ms after the landing waits ${SYNC_MS} ms or more for its link`,
      r.glideWaits.every((w) => w[3] < SYNC_MS), r.glideWaits);
  }
  // ---- a fenced program dropped before its fence settles ----
  // (a chain program a warm ask starts, fenced (the latch set for the page), its fence held (GLR.warmFenceTest's stuck
  // fence, which settles at its cap); another example loaded, and the first chain's programs dropped (GLR.freeChain)
  // while the fence is pending; once it settles: no GL error, no page error, no failed link reported (GLR.error and the
  // 'shader' warning), and the same program asked for again under that chain links anew)
  await go(`http://localhost:${PORT}/test.html?ns=svpfdrop${Date.now()}&lang=en&view=steps`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && typeof __cmwExample === "function" && !!window.GLR' });
  await ev(`(__cmwExample(15), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true }), 1)`);
  await settled({ max: READY_MS, panes: false, until: '__cmwSteps().ready.ready' });
  const D = info.dropped = await ev(`(() => { const W = window.__pfWarn = []; const cw = console.warn;
    console.warn = function (...a) { W.push(a.map(String).join(' ').slice(0, 200)); return cw.apply(this, a); };
    const g = GLR.gl; while (g.getError() !== g.NO_ERROR) { /* (errors before the case) */ }
    GLR.prestartLatch = () => true;
    GLR.warmFenceTest({ stuck: true, cap: ${DROP_CAP_MS} });
    // (each name asked for in turn until an ask starts a fence: one the page linked already starts none)
    let name = null, f = null;
    for (const x of ${JSON.stringify(DROP_NAMES)}) {
      const n0 = (window.__cmwLinkFences || []).length;
      GLR.warmProg({ name: x });
      f = (window.__cmwLinkFences || []).slice(n0).find((y) => String(y[2]).startsWith(x + '|')) || null;
      if (f) { name = x; break; }
    }
    const id = f ? String(f[2]) : null;
    window.__pfDrop = f || null;
    return { name: name || null, id, key: id ? id.slice(name.length + 1, id.lastIndexOf('|m')) : null }; })()`);
  if (D.key) {
    await ev('(__cmwExample(1), 1)');
    // (freeChain drops nothing of the current chain: asked again until the example's chain is current and the first's is gone)
    await settled({ max: 60000, panes: false, until: `(GLR.freeChain(${JSON.stringify(D.key)}), !GLR.chainStats().keys.includes(${JSON.stringify(D.key)}))` });
    D.pendingAtDrop = await ev('!!window.__pfDrop && window.__pfDrop[1] === null');
    await settled({ max: DROP_CAP_MS + 10000, panes: false, until: 'window.__pfDrop[1] !== null' });
    Object.assign(D, await ev(`(() => { const g = GLR.gl, errs = []; let e; while ((e = g.getError()) !== g.NO_ERROR && errs.length < 8) errs.push(e);
      return { glErrors: errs, error: GLR.error || '', warns: window.__pfWarn.filter((w) => /^shader /.test(w)) }; })()`));
    await ev('(GLR.warmFenceTest({}), __cmwExample(15), 1)');
    await settled({ max: 60000, panes: false, until: `GLR.warmProgState({ name: ${JSON.stringify(D.name)} }) !== 'none' || (GLR.warmProg({ name: ${JSON.stringify(D.name)} }), false)` });
    const re = await settled({ max: 60000, panes: false, until: `GLR.warmProgState({ name: ${JSON.stringify(D.name)} }) === 'ready'` });
    D.relinked = re.ok;
  }
  ok('control: a chain program a warm ask starts is fenced, and its fence is pending when its chain is dropped', !!D.key && D.pendingAtDrop === true, D);
  ok('a program dropped while its fence is pending is not read when the fence settles: no GL error, no failed link reported',
    !!D.key && D.glErrors.length === 0 && !D.error && D.warns.length === 0, D);
  ok('the same program asked for again under its chain links anew', D.relinked === true, D);
} catch (e) {
  fails.push({ name: 'the suite threw', got: String((e && e.stack) || e).slice(0, 600) });
}

return { pass: fails.length === 0, fails, info };
