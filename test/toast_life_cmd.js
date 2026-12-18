// How long a message stays up (#3621): its time on the screen is bounded from below, always, and from above, on a quiet machine.
// The page stamps each message's showing, the start of its exit (toast-out), its removal, and the moments a pointer or the focus
// takes its time and gives it back (a MutationObserver and the message's own pointerenter/leave and focusin/out: performance.now()),
// so the numbers do not carry the daemon's round trips.
//   (a) at least what the page gives it, whatever the load (a timer fires late, never early): 4 s, or 6 s with an action
//       (read from src/app/15-examples-guide.js, as phone_toast_chain does); messages the caller gave a time (o.ms) are left out;
//   (b) the time stops while a pointer is over it or the focus is in it, and goes on at release with what was left, 800 ms at least;
//   (c) at most that time, the exit's 150 ms and an allowance, but only where the page's own timers can be trusted: a probe of 40 timers
//       of 50 ms measures the worst lateness L first. On a quiet host (the 1-minute load average under the cores, as the other host-bound
//       rows judge it) with L <= 40 ms the row is gated; with L > 40 ms the page itself is late and the suite fails on that; on a loaded
//       host the numbers are printed, not gated. L and the load average are in info on every run.
// Controls go through the app's own path (the message's o.ms): a message of 2.5 s must fail (a); one of 16 s must fail (c) where (c) is gated
// (a green control on an ungated run does not fail the suite); and a probe taken while the page is stalled for 200 ms must read L > 40 ms
// and be judged late on a quiet host: a row that cannot fail checks nothing.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const toastSrc = fs.readFileSync(DIR + '/../../src/app/15-examples-guide.js', 'utf8');
const [, ACT_MS, PLAIN_MS] = /\(o && o\.ms\) \|\| \(actionLabel \? (\d+) : (\d+)\)/.exec(toastSrc).map(Number);
const OUT_MS = +/TOAST_OUT_MS = (\d+);/.exec(toastSrc)[1];
const EARLY_MS = 20;   // (a timer's granularity: a stamp may read this much short of what the page asked)
const os = process.mainModule.require('os'), CORES = os.cpus().length;
const QUIET_L_MS = 40;   // (the worst timer lateness the probe accepts as a page that keeps time)
const ALLOW_MS = 2 * QUIET_L_MS + 20;   // (a timer may be late by L at the message's start and again at its end, and a stamp has 20 ms of granularity)
const N = 3, IDLE_MS = 120000;
// the probe's verdict: gated where the host is quiet and the page keeps time; late where the host is quiet and the page does not
const judge = (L, hostQuiet) => ({ gated: hostQuiet && L <= QUIET_L_MS, late: hostQuiet && L > QUIET_L_MS });
// the 16 s control: it must come out red on (c) where (c) is gated
const controlOk = (gated, red) => !gated || red;
ok('the controls: only a gated run fails on a green 16 s control', controlOk(false, false) && controlOk(false, true) && controlOk(true, true) && !controlOk(true, false), null);
ok('the probe: a quiet host with a slow page is late, a loaded host is not judged', judge(41, true).late && !judge(41, true).gated && judge(40, true).gated && !judge(500, false).late && !judge(500, false).gated, null);
ok('the page\'s times are read from its source', ACT_MS > PLAIN_MS && PLAIN_MS >= 3000 && OUT_MS > 0, { ACT_MS, PLAIN_MS, OUT_MS });

const STAMPS = `(() => {
  window.__tl = [];
  const h = document.getElementById('toastHost');
  new MutationObserver((ms) => { for (const m of ms) {
    for (const n of m.addedNodes) if (n.classList && n.classList.contains('toast')) {
      const rec = { add: performance.now(), out: null, gone: null, enter: null, leave: null };
      n.__rec = rec; window.__tl.push(rec);
      new MutationObserver(() => { if (rec.out === null && n.classList.contains('toast-out')) rec.out = performance.now(); }).observe(n, { attributes: true, attributeFilter: ['class'] });
      for (const e of ['pointerenter', 'focusin']) n.addEventListener(e, () => { if (rec.enter === null) rec.enter = performance.now(); });
      for (const e of ['pointerleave', 'focusout']) n.addEventListener(e, () => { rec.leave = performance.now(); });
    }
    for (const n of m.removedNodes) if (n.__rec) n.__rec.gone = performance.now();
  } }).observe(h, { childList: true });
  return 1;
})()`;
const settle = async (t) => { await sleep(t); await ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))'); };
const probe = (stall) => ev(`new Promise((res) => { let worst = 0, i = 0, t0 = performance.now(); ${stall ? 'setTimeout(() => { const s = performance.now(); while (performance.now() - s < 200); }, 300);' : ''} const tick = () => { const now = performance.now(); worst = Math.max(worst, now - t0 - 50); t0 = now; if (++i < 40) setTimeout(tick, 50); else res(worst); }; setTimeout(tick, 50); })`);
const quiet = async () => {
  const L = Math.round((await probe(false)) * 10) / 10, load = +os.loadavg()[0].toFixed(2), hostQuiet = load < CORES;
  return Object.assign({ L, load, cores: CORES, hostQuiet, allow: ALLOW_MS }, judge(L, hostQuiet));
};
const show = (label, o) => ev(`(window.__tl.length = 0, __cmwToast('Message', ${label ? JSON.stringify(label) : 'null'}, ${JSON.stringify(o || {})}), 1)`);
const rec = async (max) => {   // (the stamps of the message just shown, or null when it is still up after max ms)
  for (const t0 = Date.now(); Date.now() - t0 < max; await sleep(100)) if (await ev('window.__tl.length > 0 && window.__tl[0].gone !== null')) return ev('window.__tl[0]');
  return null;
};
const ms = (r) => ({ visible: Math.round((r.out === null ? r.gone : r.out) - r.add), life: Math.round(r.gone - r.add) });
// a run's violations of (a) and, when q.gated, (c), against the time the page gives (base)
const check = (r, base, q) => {
  const { visible, life } = ms(r), bad = [];
  if (visible < base - EARLY_MS) bad.push('a');
  if (q.gated && life > base + OUT_MS + q.allow) bad.push('c');
  return bad;
};
const stats = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return { n: a.length, min: Math.min(...a), max: Math.max(...a), mean: Math.round(m), sd: Math.round(Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length)) }; };

for (const [vp, w, h, phone] of [['desktop', 1280, 800, false], ['phone', 390, 844, true]]) {
  await view(w, h, false, phone);
  const ns = 'tlife' + vp + Date.now();
  await seed(ns, { v3: true, v4: true, v5: true, v6: true, shapes: [], steps: [{ type: 'pown', params: { n: 2 }, on: true }], nextId: 5, focus: 0, srcView: { cx: 0, cy: 0, s: 90 } });
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 30000, until: `__cmwSteps().on && !__cmwSteps().moving && typeof __cmwToast === 'function'` });
  await ev('document.activeElement && document.activeElement.blur(), 1');
  await ev(STAMPS);
  // (the page has finished its own start-up work, whose long tasks would make its timers late: the steps view's readiness gauge is full
  // (its programs, warm draw, meshes and inverse), its idle job is done and no program is still linking)
  const idle = await settled({ only: true, max: IDLE_MS, until: `(() => { const r = __cmwSteps().ready, i = __cmwSvIdle(); return !!r.ready && !!r.rest && !i.busy && !i.left; })() && GLR.pendingLinks === 0` });
  ok(`${vp}: the page's start-up is done within ${IDLE_MS / 1000} s: the readiness gauge is full, the idle job is done, no program is linking (__cmwSteps().ready, __cmwSvIdle, GLR.pendingLinks)`, idle.ok, await ev('({ ready: __cmwSteps().ready, idle: __cmwSvIdle(), links: GLR.pendingLinks })'));
  await settle(0);
  const q = await quiet();
  info[vp] = { quiet: q };
  ok(`${vp}: the page keeps time on a quiet host (the probe's worst lateness ${q.L} ms, at most ${QUIET_L_MS})`, !q.late, q);

  // (a) and (c): the time of a message with and without an action
  for (const [kind, label, base] of [['plain', null, PLAIN_MS], ['action', 'Do', ACT_MS]]) {
    const runs = [];
    for (let i = 0; i < N; i++) { await show(label); const r = await rec(base * 4 + 5000); ok(`${vp}: a ${kind} message goes within ${base * 4 + 5000} ms`, !!r, null); if (r) runs.push(r); }
    if (!runs.length) continue;
    const m = runs.map(ms), vis = m.map((x) => x.visible), life = m.map((x) => x.life);
    info[vp][kind] = { visible: stats(vis), life: stats(life), base };
    ok(`${vp}: a ${kind} message stays at least ${base} ms (the smallest of ${N}: ${Math.min(...vis)} ms)`, runs.every((r) => !check(r, base, { quiet: false }).includes('a')), vis);
    if (q.gated) ok(`${vp}: on a quiet host (L ${q.L} ms) a ${kind} message is gone within ${base} + ${OUT_MS} + ${q.allow} ms (the largest of ${N}: ${Math.max(...life)} ms)`, runs.every((r) => !check(r, base, q).includes('c')), life);
    else info[vp][kind].timing = 'not gated: ' + (q.late ? 'the page is late' : 'the host is loaded') + ' (L ' + q.L + ' ms, load ' + q.load + ' of ' + q.cores + ' cores)';
  }

  // (b) the time stops over the message and while the focus is in it; at release it goes on with what was left, 800 ms at least
  for (const how of ['pointer', 'focus']) {
    for (const [tag, o, holdAt, holdFor] of [['most left', {}, 1000, 2000], ['little left', { ms: 1500 }, 1000, 2500]]) {
      await show('Do', o);
      await sleep(holdAt);
      const c = await ev(`(() => { const t = document.querySelector('#toastHost .toast:not(.toast-out)'); if (!t) return null; const r = t.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      if (!c) { ok(`${vp}: ${how} (${tag}): the message is still up at ${holdAt} ms`, false, null); await settle(500); continue; }
      if (how === 'pointer') {
        await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: c[0], y: c[1] });
      } else await ev(`document.querySelector('#toastHost .toast .toast-act').focus(), 1`);
      await sleep(holdFor);
      const still = await ev(`!!document.querySelector('#toastHost .toast:not(.toast-out)')`);
      if (how === 'pointer') await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 3, y: 3 }); else await ev('document.activeElement.blur(), 1');
      const r = await rec(ACT_MS * 4 + 5000);
      if (!r) { ok(`${vp}: ${how} (${tag}): the message goes after the release`, false, null); continue; }
      const base = o.ms || ACT_MS, left = Math.max(800, base - (r.enter - r.add));
      const after = Math.round((r.out === null ? r.gone : r.out) - r.leave);
      info[vp]['hold ' + how + ' ' + tag] = { base, heldFor: Math.round(r.leave - r.enter), afterRelease: after, expectedAtLeast: Math.round(left) };
      ok(`${vp}: ${how}: the message is still up after ${holdFor} ms held, past its time when ${base} ms`, still || base - holdAt > holdFor, { still });
      ok(`${vp}: ${how} (${tag}): after the release it stays at least ${Math.round(left)} ms (${after} ms)`, after >= left - EARLY_MS, { after, left });
    }
  }

  // the controls, on the desktop run: the app's own path (o.ms), not a stub
  if (!phone) {
    await show(null, { ms: 2500 });
    const short = await rec(10000);
    ok('control: the 2.5 s message goes', !!short, null);
    if (short) ok('control: a message of 2.5 s fails the lower bound (the row can fail)', check(short, PLAIN_MS, { gated: false }).includes('a'), ms(short));
    await show(null, { ms: 16000 });
    const long = await rec(30000);
    ok('control: the 16 s message goes', !!long, null);
    if (long) {
      const red = check(long, PLAIN_MS, { gated: true, allow: ALLOW_MS }).includes('c');
      info.control16 = { life: ms(long).life, red, gated: q.gated };
      ok('control: a message of 16 s fails the upper bound where it is gated (the row can fail)', controlOk(q.gated, red), ms(long));
    }
    const Ls = Math.round((await probe(true)) * 10) / 10;
    info.stalledProbe = Ls;
    ok(`control: a page stalled for 200 ms reads L > ${QUIET_L_MS} ms (${Ls}) and is judged late on a quiet host`, Ls > QUIET_L_MS && judge(Ls, true).late, Ls);
  }
}
return { pass: fails.length === 0, fails, info };
