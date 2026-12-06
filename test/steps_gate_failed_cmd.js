// A chain whose programs failed to compile has nothing to prepare: a press of › or ▶ shows that the glide cannot run and
// starts nothing, the gate does not wait, and the idle jobs' poll ends, instead of waiting for a warm-up that cannot happen.
// The failure is forced with ?glfail (GLR.failLinks: the chain's forward programs fail to compile, with the build's own error
// path); the presses are the real › and ▶ buttons, at 1440 px and on a phone (390 px, touch).
// A command file for a CDP daemon:  <runner> test/steps_gate_failed_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const ns = 'sgf' + Date.now();
// (the bound on each wait: the gate's hang message comes after 10 s, so a gate that has not ended well before it never will)
const GATE_END_MS = 6000;
async function section(tag, w, h, touch) {
  await view(w, h, false, touch);
  await load(ns + tag, {});
  await ev('(__cmwExample(1), 1)');
  const o = await ev('location.origin');
  await nav(`${o}/test.html?ns=${ns}${tag}&glfail&view=steps`);
  await settled({ max: 30000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  // (a control that the failure is on: a window over a healthy chain would pass the rows below with nothing to show)
  const failed = await settled({ max: 30000, only: true, until: '__cmwSteps().ready.parts.programs.failed > 0' });
  const ready = await ev('(() => { const r = __cmwSteps().ready; return { failed: r.parts.programs.failed, ready: r.ready, total: r.total, err: (GLR.frameStatus() || {}).error || null }; })()');
  info[tag + 'Ready'] = ready;
  ok(`${tag} the forced failure shows in the programs' count (control)`, failed.ok && ready.failed > 0 && !ready.ready, ready);
  ok(`${tag} the pane says why (control)`, !!ready.err, ready);
  // the presses: a click or tap on the real › and ▶ buttons, each counted, so a press that did not arrive is a named failure
  const MSG = "The glide cannot run: this chain's drawing programs could not be compiled. The message on the plane says why.";
  const press = async (sel, name) => {
    await ev(`(window.__clicks = 0, document.querySelector(${JSON.stringify(sel)}).addEventListener("click", () => { window.__clicks++; }, true), 1)`);
    const b = await ev(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (touch) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x, y: b.y }] }); await sleep(60); /* (a control: a tap lasts as long as a finger's) */ await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else await click(b.x, b.y);
    ok(`${tag} the press reached ${name}`, (await settled({ max: 3000, only: true, until: 'window.__clicks > 0' })).ok, await ev('window.__clicks'));
    // (the message is the first sign of the press: a glide that started, or a wait, shows no toast)
    const said = await settled({ max: GATE_END_MS, only: true, until: '!!document.querySelector("#toastHost .toast")' });
    const after = await ev(`(() => { const t = document.querySelector("#toastHost .toast"), s = __cmwSteps(); return { toast: t && t.textContent.trim(), buttons: t ? [...t.querySelectorAll("button")].map((x) => x.className) : [], i: s.i, x: s.x, anim: s.anim, play: s.play, gating: s.gating, busy: !!document.querySelector(".sv-next[aria-busy], .sv-play[aria-busy]") }; })()`);
    info[tag + name] = { said: said.ok, ms: said.ms, after };
    ok(`${tag} ${name}: the gate does not wait (no ring, no wait)`, said.ok && !after.gating && !after.busy, after);
    ok(`${tag} ${name}: the toast says the glide cannot run, with no Retry`, after.toast === MSG, after);
    ok(`${tag} ${name}: the toast has no action but its close`, after.buttons.length === 1 && /toast-x/.test(after.buttons[0]), after.buttons);
    ok(`${tag} ${name}: nothing moves (no glide, no play, the thread stays on its plane)`, after.i === 0 && after.x === 0 && !after.anim && !after.play, after);
    await ev('(document.querySelector("#toastHost .toast-x").click(), 1)');
    await settled({ max: 3000, only: true, until: '!document.querySelector("#toastHost .toast")' });
  };
  await press('.sv-next', '›');
  await press('.sv-play', '▶');
  const gate = await settled({ max: GATE_END_MS, only: true, until: '!__cmwSteps().gating' });
  ok(`${tag} the gate is not waiting on a chain whose programs failed`, gate.ok, gate);
  const warm = await settled({ max: GATE_END_MS, only: true, until: '__cmwSteps().invWarm' });
  ok(`${tag} the idle jobs have ended: nothing is left polling for a warm-up that cannot happen`, warm.ok, warm);
}
await section('desk', 1440, 900, false);
await section('phone', 390, 844, true);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource|shader|forced to fail/.test((x.m || '') + (x.t || '')));
ok('no console errors beyond the forced failure', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
