// The Play gate's hang guard (#3974, src/app/19-steps-gate.js): the message with Retry and Cancel comes after
// SV_GATE_HANG_MS (10 s) without progress, or at SV_GATE_BACKSTOP_MS (30 s) in all, whichever comes first. Progress is
// Σ done of svReady reaching a new high; the clock without progress adds at most SV_GATE_TICK_CAP_MS (1 s) a tick, so a
// main-thread block is not a wait without progress; the backstop is wall time from the press.
// Every row is a wait on a page whose links are all held (?glhold, as svplay_gate's), so the gate never ends by itself;
// progress is a part held by __cmwSteps({ holdJobs }) let go (poles, ring, meshes: finished jobs held as not done), or
// units added to Σ done by __cmwSteps({ gateDone }) where a row needs more of it than three parts. The times are the
// page's: the press, and the frame the message's toast is added in (a mutation observer, so a main-thread block does
// not delay the reading). SLACK_MS: the gate's poll (SV_GATE_POLL_MS, 100 ms) and a tick's own lateness. Rows:
// - R1, progress past 10 s: the three parts held, let go 4, 8 and 12 s after the press: no message and the button
//   never hung by 16 s (with the total clock alone, the message at 10 s);
// - R2, progress, then a held part: one part let go 4 s after the press: no message 12 s after the press (2 s past the
//   total clock's mark), and the message 10 s after that part (14 s from the press);
// - R3, held from the press: the message 10 s after the press, as svplay_gate's;
// - flicker: the parts held and the redraw unit coming and going every 50 ms, nothing finishing: the message 10 s after
//   the press (a reading of progress as any fall of what is left would take each going of the redraw for progress);
// - R4, the backstop: a unit added every 4 s: no message before 30 s, and the message at 30 s;
// - cap: a 12 s main-thread block 1 s after the press, then a part let go: no message by 15 s (without the cap the
//   block's tick counts 12 s without progress);
// - cap, held (#3503): a 12 s main-thread block 1 s after the press, the parts held on: the message after 10 s of the
//   page's own running time, less the one tick's TICK_CAP_MS the block counts as, and before the 30 s backstop; not as
//   the block ends (without the cap, the tick after the block counts its 12 s, and the message comes on that tick);
// - cap, backstop: 5 s blocks, 200 ms apart, nothing finishing: the message by 30 s plus a block (the backstop is wall
//   time; the clock without progress adds a block's 1 s only, and is at about 7 s then);
// - R5, a dialog: the message taken away by a dialog (the keyboard's shortcuts, e e) is back within SLACK_MS of the
//   dialog's close, with no fresh 10 s.
// The longest time without progress in the waits before ready is steps_ready_mask's (row 7 of #3974).
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, fails, noCheck, info}.
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const HANG_MS = 10000, BACKSTOP_MS = 30000, TICK_CAP_MS = 1000, SLACK_MS = 600, PARTS = ['poles', 'ring', 'meshes'];
const ns = 'svgh' + Date.now();
await view(1440, 900, false, false);
await load(ns, {});
await ev('(__cmwExample(1), 1)');
const o = await ev('location.origin');
await nav(`${o}/test.html?ns=${ns}&glhold&view=steps`);
await settled({ max: 30000, only: true, until: 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on' });
await ev('(__cmwSteps({ go: 0, now: true }), 1)');
await settled({ max: 30000, only: true, until: '__cmwSteps().ready.total > 0' });
info.parts = await ev('(() => { const p = __cmwSteps().ready.parts; const o = {}; for (const k in p) o[k] = [p[k].done, p[k].total]; return o; })()');
// a wait: the holds set, Play pressed, and in the page window.__gh = {t0 (the press), at (the message's toast added),
// hung (the button's look turned hung, ms from the press)}; then plan(t0) runs in the page (its timers)
const press = (holds, plan = '') => ev(`(() => {
  __cmwSteps({ holdJobs: ${JSON.stringify(holds)}, gateDone: 0 });
  const q = window.__gh = { t0: 0, at: null, hung: null, stop: [] };
  const host = document.getElementById('toastHost'), btn = document.querySelector('.sv-play');
  const seen = () => { if (q.at == null && host.querySelector('.toast')) q.at = Math.round(performance.now() - q.t0); };
  q.mo = new MutationObserver(seen); q.mo.observe(host, { childList: true, subtree: true });
  q.mb = new MutationObserver(() => { if (q.hung == null && btn.dataset.wait === 'hung') q.hung = Math.round(performance.now() - q.t0); });
  q.mb.observe(btn, { attributes: true, attributeFilter: ['data-wait'] });
  q.t0 = performance.now();
  __cmwSteps({ play: true });
  const t0 = q.t0, at = (ms, f) => q.stop.push(setTimeout(f, ms));
  ${plan}
  return 1;
})()`);
const since = (ms) => settled({ max: ms + 20000, only: true, until: `performance.now() - window.__gh.t0 > ${ms}` });
const read = () => ev('(() => { const q = window.__gh; return { at: q.at, hung: q.hung, now: Math.round(performance.now() - q.t0) }; })()');
// the wait cancelled, its timers and holds let go
const end = async () => {
  await ev('(() => { const q = window.__gh; q.stop.forEach(clearTimeout); clearInterval(q.flick); q.mo.disconnect(); q.mb.disconnect(); q.halt = true; __cmwSteps({ play: false, holdJobs: false, gateDone: 0 }); document.querySelectorAll("#toastHost .toast").forEach((t) => t.remove()); return 1; })()');
  await settled({ max: 10000, only: true, until: '!__cmwSteps().gating' });
};
const within = (x, lo, hi) => x != null && x >= lo && x <= hi;
const BLOCK = (ms) => `(() => { const e = performance.now() + ${ms}; while (performance.now() < e); })()`;

// R1
await press(PARTS, `at(4000, () => __cmwSteps({ holdJobs: ['ring', 'meshes'] })); at(8000, () => __cmwSteps({ holdJobs: ['meshes'] })); at(12000, () => __cmwSteps({ holdJobs: false }));`);
await since(16000);
info.R1 = Object.assign(await read(), { parts: await ev('(() => { const p = __cmwSteps().ready.parts; return { poles: p.poles.done, ring: p.ring.done, meshes: p.meshes.done }; })()') });
ok('R1, progress past 10 s: parts let go 4, 8 and 12 s after the press, no message and the button never hung by 16 s', info.R1.at === null && info.R1.hung === null, info.R1);
await end();
// R2
await press(PARTS, `at(4000, () => __cmwSteps({ holdJobs: ['ring', 'meshes'] }));`);
await since(12000);
const r2a = await read();
await since(14000 + SLACK_MS + 400);
info.R2 = { at12: r2a, after: await read() };
ok('R2, progress then a held part: no message 12 s after the press (2 s past the total clock\'s mark)', r2a.at === null, info.R2);
ok(`R2: the message 10 s after the last progress (14 s from the press, within ${SLACK_MS} ms)`, within(info.R2.after.at, 14000 - 100, 14000 + SLACK_MS), info.R2);
await end();
// R3
await press(PARTS);
await since(HANG_MS + SLACK_MS + 400);
info.R3 = await read();
ok(`R3, held from the press: the message 10 s after the press (within ${SLACK_MS} ms)`, within(info.R3.at, HANG_MS - 100, HANG_MS + SLACK_MS), info.R3);
await end();
// flicker
await press(PARTS, `window.__gh.flick = setInterval(() => { window.__gh.f = !window.__gh.f; __cmwSteps({ holdJobs: window.__gh.f ? ${JSON.stringify(PARTS.concat('redraw'))} : ${JSON.stringify(PARTS)} }); }, 50);`);
await since(HANG_MS + SLACK_MS + 400);
info.flicker = await read();
ok(`flicker: the redraw coming and going every 50 ms with nothing finishing, the message 10 s after the press (within ${SLACK_MS} ms)`, within(info.flicker.at, HANG_MS - 100, HANG_MS + SLACK_MS), info.flicker);
await end();
// R4
await press(PARTS, `let n = 0; window.__gh.flick = setInterval(() => __cmwSteps({ gateDone: ++n }), 4000);`);
await since(BACKSTOP_MS - 200);
const r4a = await read();
await since(BACKSTOP_MS + SLACK_MS + 400);
info.R4 = { before: r4a, after: await read() };
ok('R4, the backstop: a unit every 4 s, no message before 30 s', r4a.at === null, info.R4);
ok(`R4: the message at 30 s (within ${SLACK_MS} ms)`, within(info.R4.after.at, BACKSTOP_MS - 100, BACKSTOP_MS + SLACK_MS), info.R4);
await end();
// cap
await press(PARTS, `at(1000, () => { ${BLOCK(12000)}; at(300, () => __cmwSteps({ holdJobs: ['ring', 'meshes'] })); });`);
await since(15000);
info.cap = await read();
ok('cap: a 12 s main-thread block, then a part let go, no message by 15 s', info.cap.at === null && info.cap.hung === null, info.cap);
await end();
// cap, held. The block's span is read in the page (bs, be: its start and end, ms from the press), so the running time is
// the message's time less the span, whatever a timer's lateness moves the block by. Its bounds are R3's, less TICK_CAP_MS:
// the tick that spans the block adds the cap for it, of which the page ran at most a poll on either side
await press(PARTS, `at(1000, () => { window.__gh.bs = Math.round(performance.now() - t0); ${BLOCK(12000)}; window.__gh.be = Math.round(performance.now() - t0); });`);
await settled({ max: BACKSTOP_MS + 20000, only: true, until: 'window.__gh.at != null || performance.now() - window.__gh.t0 > ' + (BACKSTOP_MS + SLACK_MS + 400) });
info.capHeld = await ev('(() => { const q = window.__gh; return { at: q.at, bs: q.bs, be: q.be, ran: q.at == null || q.be == null ? null : q.at - (q.be - q.bs), now: Math.round(performance.now() - q.t0) }; })()');
ok('cap, held: the block ran 12 s (control)', info.capHeld.be != null && info.capHeld.be - info.capHeld.bs >= 12000, info.capHeld);
ok(`cap, held: a 12 s block with the parts held on, the message after 10 s of the page's own running time less the block's tick (${HANG_MS - TICK_CAP_MS} ms, within ${SLACK_MS} ms), not as the block ends`, within(info.capHeld.ran, HANG_MS - TICK_CAP_MS - 100, HANG_MS - TICK_CAP_MS + SLACK_MS), info.capHeld);
ok('cap, held: the message before the 30 s backstop', within(info.capHeld.at, 0, BACKSTOP_MS), info.capHeld);
await end();
// cap, backstop
await press(PARTS, `const blk = () => { if (window.__gh.halt) return; ${BLOCK(5000)}; if (performance.now() - t0 < ${BACKSTOP_MS + 6000}) at(200, blk); }; at(200, blk);`);
await since(BACKSTOP_MS + 6000);
info.capBackstop = await read();
ok('cap, backstop: 5 s blocks with nothing finishing, the message by 30 s plus a block (wall time), not before 30 s', within(info.capBackstop.at, BACKSTOP_MS - 100, BACKSTOP_MS + 5200 + SLACK_MS), info.capBackstop);
await end();
// R5
await press(PARTS);
await settled({ max: HANG_MS + 5000, only: true, until: 'window.__gh.at != null' });
await key('e', 2);
const dlg = await settled({ max: 20000, only: true, until: '!!document.querySelector(".modal-bg") && !document.querySelector("#toastHost .toast:not(.toast-out)")' });
const shut = await ev('performance.now()');
await settled({ max: 10000, only: true, until: `performance.now() - ${shut} > 3000` });
await key('Escape');
await settled({ max: 5000, only: true, until: '!document.querySelector(".modal-bg")' });
const closed = await ev('performance.now()');
const back = await settled({ max: HANG_MS + 2000, only: true, until: '!!document.querySelector("#toastHost .toast:not(.toast-out)")' });
const backMs = Math.round((await ev('performance.now()')) - closed);
info.R5 = { dialog: dlg.ok, back: back.ok, backMs };
ok(`R5, a dialog: the message it took away is back within ${SLACK_MS} ms of its close (no fresh 10 s)`, dlg.ok && back.ok && backMs <= SLACK_MS, info.R5);
await end();
return { pass: fails.length === 0, fails, noCheck, info };
