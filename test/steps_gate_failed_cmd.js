// A chain whose programs failed to compile has nothing to prepare: a press of › jumps to the next plane and a press of ▶
// plays by jumps, each with one line in the live region, the gate does not wait, and the idle jobs' poll ends, instead of waiting for a warm-up that cannot happen.
// The failure is forced with ?glfail (GLR.failLinks: the chain's forward programs fail to compile, with the build's own error
// path); the presses are the real › and ▶ buttons, at 1440 px and on a phone (390 px, touch).
// A command file for a CDP daemon:  <runner> test/steps_gate_failed_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const kit = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'wait_kit.js'), 'utf8'))({ settled, ev, sleep, fails });
info.warm = [];   // (each wait for the warm-up queue: its ms and the jobs queued when it began)
const ns = 'sgf' + Date.now();
// (the bound on each wait: the gate's hang message comes after 10 s, so a gate that has not ended well before it never will)
const GATE_END_MS = 6000;
// (the LED's own states last about 2 s after an event: the window is well past them)
const LED_HOLD_MS = 4000;
// (ledSay says a state once it has held 500 ms: a window of 1.5 s is the measurement that nothing more is said)
const LED_SAY_WINDOW_MS = 1500;
async function section(tag, w, h, touch) {
  await view(w, h, false, touch);
  await load(ns + tag, {});
  await ev('(__cmwExample(1), 1)');
  const o = await ev('location.origin');
  await nav(`${o}/test.html?ns=${ns}${tag}&glfail&view=steps`);
  await settled({ max: 30000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
  // (every line the LEDs' polite region is given from here on: the GPU error is said once, whatever the compiler's line number)
  await ev('(window.__ledAll = [], new MutationObserver(() => { window.__ledAll.push(document.getElementById("ledLive").textContent); }).observe(document.getElementById("ledLive"), { childList: true, characterData: true, subtree: true }), 1)');
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  // (a control that the failure is on: a window over a healthy chain would pass the rows below with nothing to show)
  const failed = await settled({ max: 30000, only: true, until: '__cmwSteps().ready.parts.programs.failed > 0' });
  const ready = await ev('(() => { const r = __cmwSteps().ready; return { failed: r.parts.programs.failed, ready: r.ready, total: r.total, err: (__cmwPaneStatus("L") || {}).error || null }; })()');
  info[tag + 'Ready'] = ready;
  ok(`${tag} the forced failure shows in the programs' count (control)`, failed.ok && ready.failed > 0 && !ready.ready, ready);
  ok(`${tag} the pane says why (control)`, !!ready.err, ready);
  // the LED holds the error as long as the pane says it, not for the 2 s after an event: read over LED_HOLD_MS after the load,
  // and again after a pan and after a press (each frame's class, and every line the polite region #ledLive is given)
  const watchLed = async (name, act) => {
    await ev(`(() => { const w = window.__led = { n: 0, notErr: 0, busy: 0, said: [], done: false }, t0 = performance.now(), l = document.getElementById("leftLed"), live = document.getElementById("ledLive");
      new MutationObserver(() => { w.said.push(live.textContent); }).observe(live, { childList: true, characterData: true, subtree: true });
      const tick = () => { w.n++; if (!/\\berr\\b/.test(l.className)) w.notErr++; if (/\\bbusy\\b/.test(l.className)) w.busy++; if (performance.now() - t0 > ${LED_HOLD_MS}) { w.done = true; return; } requestAnimationFrame(tick); };
      requestAnimationFrame(tick); return 1; })()`);
    if (act) await act();
    if (name === 'pan') {
      const c = await ev('(() => { const r = document.getElementById("plotL").getBoundingClientRect(); return { x: r.left + r.width / 2 - 60, y: r.top + r.height / 2 + 100 }; })()');
      if (touch) {
        await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
        for (let k = 1; k <= 5; k++) {
          await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: c.x + k * 12, y: c.y }] });
          await ev('new Promise((r) => requestAnimationFrame(() => r(1)))');
        }
        await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      else await drag(c.x, c.y, c.x + 60, c.y, 6, 16);
    }
    await settled({ max: LED_HOLD_MS + 5000, only: true, until: 'window.__led.done' });
    const w = await ev('window.__led');
    info[tag + 'Led ' + name] = w;
    ok(`${tag} the LED shows the error through ${LED_HOLD_MS} ms (${name}), not busy, never back to green`, w.notErr === 0 && w.busy === 0, w);
    ok(`${tag} #ledLive never says "Up to date" through the same time (${name})`, w.said.every((t) => !/Up to date/.test(t)), w.said);
  };
  await watchLed('load');
  await watchLed('pan');
  // the presses: a click or tap on the real ▶ and › buttons, each counted, so a press that did not arrive is a named failure
  const NOGLIDE = /^No glide: the drawing programs of this chain could not be compiled\./;
  const press = async (sel, name) => {
    await ev(`(window.__clicks = 0, document.querySelector(${JSON.stringify(sel)}).addEventListener("click", () => { window.__clicks++; }, true), 1)`);
    const b = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] }); await sleep(60); /* (a control: a tap lasts as long as a finger's) */ await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else await click(b.x, b.y);
    ok(`${tag} the press reached ${name}`, (await settled({ max: 3000, only: true, until: 'window.__clicks > 0' })).ok, await ev('window.__clicks'));
  };
  const look = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}), s = __cmwSteps(); return { said: window.__said.slice(), i: s.i, x: s.x, anim: s.anim, play: s.play, gating: s.gating, busy: !!document.querySelector(".sv-next[aria-busy], .sv-play[aria-busy]"), toast: !!document.querySelector("#toastHost .toast"), focus: document.activeElement === b, off: b.disabled || b.getAttribute("aria-disabled") === "true", w: Math.round(b.getBoundingClientRect().width) }; })()`);
  // (every line the steps view's live region is given, in order: what a screen reader would be told)
  await ev('(window.__said = [], new MutationObserver(() => { window.__said.push(document.querySelector("#stage > .sr-only[aria-live]").textContent); }).observe(document.querySelector("#stage > .sr-only[aria-live]"), { childList: true, characterData: true, subtree: true }), 1)');
  const wPlay = await ev('Math.round(document.querySelector(".sv-play").getBoundingClientRect().width)'), wNext = await ev('Math.round(document.querySelector(".sv-next").getBoundingClientRect().width)');
  // ▶ first: a play of jumps, each held for the plane's usual time, and the line said when it starts
  await press('.sv-play', '▶');
  const p = await settled({ max: GATE_END_MS, only: true, until: '__cmwSteps().play !== null' });
  const play = await look('.sv-play');
  info[tag + 'Play'] = { ok: p.ok, play };
  ok(`${tag} ▶: a play of jumps starts at once (no wait, no ring)`, p.ok && play.play === 'slide' && !play.gating && !play.busy, play);
  ok(`${tag} ▶: the live region says there is no glide, once`, play.said.filter((t) => NOGLIDE.test(t)).length === 1 && play.said.some((t) => /Playing from/.test(t) && NOGLIDE.test(t)), play.said);
  ok(`${tag} ▶: no toast, focus on the pressed control, the button enabled at its usual size`, !play.toast && play.focus && !play.off && play.w === wPlay, { play, wPlay });
  const moved = await settled({ max: 20000, only: true, until: '__cmwSteps().i >= 1' });
  ok(`${tag} ▶: the thread moves on by itself, a plane a step`, moved.ok, moved);
  await press('.sv-play', '▶ (pause)');
  await settled({ max: 3000, only: true, until: '__cmwSteps().play === null' });
  // › next, from the first plane (so › is not the last plane's disabled one): a jump to the next plane, with the line not said again for this chain
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  await settled({ max: 3000, only: true, until: '__cmwSteps().i === 0 && !__cmwSteps().moving' });
  const i0 = (await look('.sv-next')).i;
  await press('.sv-next', '›');
  const j = await settled({ max: GATE_END_MS, only: true, until: `__cmwSteps().i > ${i0}` });
  const next = await look('.sv-next');
  info[tag + 'Next'] = { ok: j.ok, next };
  ok(`${tag} ›: the thread jumps to the next plane, with no glide, wait or ring`, j.ok && !next.anim && next.play === null && !next.gating && !next.busy && next.x === next.i, next);
  ok(`${tag} ›: the line is not said again for the same chain`, next.said.filter((t) => NOGLIDE.test(t)).length === 1 && next.said.length > play.said.length, next.said);
  ok(`${tag} ›: no toast, focus on the pressed control, the button enabled at its usual size`, !next.toast && next.focus && !next.off && next.w === wNext, { next, wNext });
  // the chain changes (a step added; its programs fail as well): the line is said again on the first press after it
  await ev("(__cmwAddStep('exp', {}), 1)");
  await settled({ max: 30000, only: true, until: "__cmwSteps().ready.parts.programs.failed > 0 && !!__cmwPaneStatus('L').error" });
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  await settled({ max: 3000, only: true, until: '__cmwSteps().i === 0 && !__cmwSteps().moving' });
  const n0 = (await look('.sv-next')).said.filter((t) => NOGLIDE.test(t)).length;
  await press('.sv-next', '› (on the changed chain)');
  const again = await settled({ max: GATE_END_MS, only: true, until: `window.__said.filter((t) => /^No glide: /.test(t)).length > ${n0}` });
  ok(`${tag} ›: after the chain changed, the line is said again`, again.ok, await ev('window.__said'));
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  await settled({ max: 3000, only: true, until: '__cmwSteps().i === 0 && !__cmwSteps().moving' });
  await watchLed('press', () => press('.sv-next', '› (LED)'));
  // the GPU error is said once through all of the above, and not with the compiler's own words (its line numbers change with the program that failed)
  const spoken = await ev('window.__ledAll.slice()');
  info[tag + 'LedSpoken'] = spoken;
  ok(`${tag} #ledLive says the GPU error once, however the compiler's line number changes`, spoken.filter((t) => /could not compile/.test(t)).length <= 1, spoken);
  ok(`${tag} #ledLive does not read out the compiler's own words`, spoken.every((t) => !/ERROR:/.test(t)), spoken);
  const lastSaid = await ev('document.getElementById("ledLive").textContent');
  ok(`${tag} #ledLive holds the cause's words (control: it said the error)`, /could not compile this chain\.$/.test(lastSaid), lastSaid);
  const gate = await settled({ max: GATE_END_MS, only: true, until: '!__cmwSteps().gating' });
  ok(`${tag} the gate is not waiting on a chain whose programs failed`, gate.ok, gate);
  const warm = await kit.warmed('true', GATE_END_MS, { only: true, fixed: true, record: false, log: info.warm });
  ok(`${tag} the idle jobs have ended: nothing is left polling for a warm-up that cannot happen`, warm.ok, warm.why || warm);
}
// A wait already under way when the failure lands: the links are held (?glhold) of a chain that fails (?glfail), so the press
// waits, and its "Still preparing" message comes after 10 s; the links finishing is the failure landing: the message goes, and
// the press jumps (the wait ends in the poll's next tick)
async function landing() {
  const tag = 'landing';
  await view(1440, 900, false, false);
  await load(ns + tag, {});
  await ev('(__cmwExample(1), 1)');
  const o = await ev('location.origin');
  await nav(`${o}/test.html?ns=${ns}${tag}&glhold&glfail&view=steps`);
  await settled({ max: 30000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  await settled({ max: 30000, only: true, until: '__cmwSteps().ready.total > 0' });
  await ev('(window.__said = [], new MutationObserver(() => { window.__said.push(document.querySelector("#stage > .sr-only[aria-live]").textContent); }).observe(document.querySelector("#stage > .sr-only[aria-live]"), { childList: true, characterData: true, subtree: true }), 1)');
  const b = await ev('(() => { const r = document.querySelector(".sv-next").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
  await click(b.x, b.y);
  const waiting = await settled({ max: 3000, only: true, until: '__cmwSteps().gating' });
  ok(`${tag} the links held: the press waits (control)`, waiting.ok, waiting);
  const msg = await settled({ max: 20000, only: true, until: '!!__cmwGateToast()' });
  ok(`${tag} the "Still preparing" message is up (control)`, msg.ok, msg);
  await ev('(GLR.holdLinks(false), 1)');
  const ended = await settled({ max: GATE_END_MS, only: true, until: '!__cmwSteps().gating && __cmwSteps().i === 1' });
  // (a closed message fades out before it is removed: the row reads it once it is gone)
  await settled({ max: GATE_END_MS, only: true, until: '!document.querySelector("#toastHost .toast")' });
  const after = await ev('({ toast: !!document.querySelector("#toastHost .toast"), said: window.__said.slice(), i: __cmwSteps().i, anim: __cmwSteps().anim })');
  info[tag] = { ended: ended.ok, after };
  ok(`${tag} the failure ends the wait and the press jumps to the next plane`, ended.ok && !after.anim, after);
  ok(`${tag} the "Still preparing" message is gone`, !after.toast, after);
  ok(`${tag} the live region says there is no glide`, after.said.some((t) => /^No glide: /.test(t)), after.said);
}
// The GPU's compile error as the driver words it differs by back end (ANGLE's "ERROR: 0:598: …", Direct3D's "C:\fakepath(97,8-30): error X…",
// a WARNING line first, "link failed"), and its line numbers change with the program that failed: through ledSay, the real one, the
// error is said once as its cause, whatever the log says and however it changes.
async function ledLogs() {
  await view(1440, 900, false, false);
  await load(ns + 'logs', {});
  await ev('(__cmwExample(1), 1)');
  const o = await ev('location.origin');
  await nav(`${o}/test.html?ns=${ns}logs&view=steps`);
  await settled({ max: 30000, only: true, until: 'typeof __cmwLedSay === "function" && typeof __cmwSteps === "function" && __cmwSteps().on' });
  await settled({ max: 10000, until: '!__cmwViewsBusy()' });
  const TEMPLATE = (log) => `The GPU could not compile this chain (${log}).`;
  const SHAPES = {
    angle: ["ERROR: 0:598: '' :  forced to fail", "ERROR: 0:41: '' :  forced to fail"],
    d3d: ['C:\\fakepath(97,8-30): error X3004: undeclared identifier', 'C:\\fakepath(103,2-14): error X3004: undeclared identifier'],
    warning: ["WARNING: 0:12: 'x' : unused", "WARNING: 0:70: 'x' : unused"],
    link: ['link failed', 'link failed']
  };
  // (the page's own LED updates may say its real state between these calls: the state is sent again every 100 ms, the logs alternating)
  await ev('(window.__ledDrive = (state, tips) => { clearInterval(window.__ledT); let i = 0; const go = () => __cmwLedSay(state, tips[i++ % tips.length]); go(); window.__ledT = setInterval(go, 100); }, 1)');
  const drive = (state, tips) => ev(`(__ledDrive(${JSON.stringify(state)}, ${JSON.stringify(tips)}), 1)`);
  // (a page that has said nothing yet counts as up to date, and is not told so: it says busy first, so that "Up to date" is a change)
  await drive('busy', ['Working']);
  await settled({ max: 4000, only: true, until: 'document.getElementById("ledLive").textContent === "Working"' });
  for (const [name, [a, b]] of Object.entries(SHAPES)) {
    await drive('ok', ['Up to date']);
    await settled({ max: 4000, only: true, until: 'document.getElementById("ledLive").textContent === "Up to date"' });
    await ev('(window.__ledSays = [], window.__ledMo && window.__ledMo.disconnect(), window.__ledMo = new MutationObserver(() => { window.__ledSays.push(document.getElementById("ledLive").textContent); }), window.__ledMo.observe(document.getElementById("ledLive"), { childList: true, characterData: true, subtree: true }), 1)');
    // (the same error with another log each time: the polite region must say it once)
    await drive('err', [TEMPLATE(a), TEMPLATE(b)]);
    await ev(`new Promise((r) => setTimeout(() => r(1), ${LED_SAY_WINDOW_MS}))`);
    const said = await ev('window.__ledSays.slice()');
    info['log ' + name] = said;
    ok(`log ${name}: the error is said once, as its cause, with none of the driver's words`, said.length === 1 && /^The GPU could not compile this chain\.$/.test(said[0]), said);
  }
  await ev('(clearInterval(window.__ledT), 1)');
}
await ledLogs();
await section('desk', 1440, 900, false);
await section('phone', 390, 844, true);
await landing();
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|shader|forced to fail/.test((x.m || '') + (x.t || '')));
ok('no console errors beyond the forced failure', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
