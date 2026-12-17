// How long a message stays up (#3621): its time on the screen is bounded from below, always, and from above, on a quiet machine.
// The page stamps each message's showing, the start of its exit (toast-out), its removal, and the moments a pointer or the focus
// takes its time and gives it back (a MutationObserver and the message's own pointerenter/leave and focusin/out: performance.now()),
// so the numbers do not carry the daemon's round trips.
//   (a) at least what the page gives it, whatever the load (a timer fires late, never early): 4 s, or 6 s with an action
//       (read from src/app/15-examples-guide.js, as phone_toast_chain does); messages the caller gave a time (o.ms) are left out;
//   (b) the time stops while a pointer is over it or the focus is in it, and goes on at release with what was left, 800 ms at least;
//   (c) at most that time, the exit's 150 ms and an allowance, but only on a quiet machine: a probe of 40 timers of 50 ms
//       measures the worst lateness L first, and the row is gated when L <= 40 ms (the allowance is max(300, 5 L) ms); on a busy
//       machine the numbers are printed as a timing, not gated.
// Two controls go through the app's own path (the message's o.ms): a message of 2.5 s must fail (a), and, on a quiet machine, one of
// 16 s must fail (c): a row that cannot fail checks nothing. The suite fails if a control comes out green.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const toastSrc = fs.readFileSync(DIR + '/../../src/app/15-examples-guide.js', 'utf8');
const [, ACT_MS, PLAIN_MS] = /\(o && o\.ms\) \|\| \(actionLabel \? (\d+) : (\d+)\)/.exec(toastSrc).map(Number);
const OUT_MS = +/TOAST_OUT_MS = (\d+);/.exec(toastSrc)[1];
const EARLY_MS = 20;   // (a timer's granularity: a stamp may read this much short of what the page asked)
const QUIET_L_MS = 40, N = 3;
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
const quiet = async () => {
  const L = await ev(`new Promise((res) => { let worst = 0, i = 0, t0 = performance.now(); const tick = () => { const now = performance.now(); worst = Math.max(worst, now - t0 - 50); t0 = now; if (++i < 40) setTimeout(tick, 50); else res(worst); }; setTimeout(tick, 50); })`);
  return { L: Math.round(L * 10) / 10, quiet: L <= QUIET_L_MS, allow: Math.max(300, Math.round(5 * L)) };
};
const show = (label, o) => ev(`(window.__tl.length = 0, __cmwToast('Message', ${label ? JSON.stringify(label) : 'null'}, ${JSON.stringify(o || {})}), 1)`);
const rec = async (max) => {   // (the stamps of the message just shown, or null when it is still up after max ms)
  for (const t0 = Date.now(); Date.now() - t0 < max; await sleep(100)) if (await ev('window.__tl.length > 0 && window.__tl[0].gone !== null')) return ev('window.__tl[0]');
  return null;
};
const ms = (r) => ({ visible: Math.round((r.out === null ? r.gone : r.out) - r.add), life: Math.round(r.gone - r.add) });
// a run's violations of (a) and, when q.quiet, (c), against the time the page gives (base)
const check = (r, base, q) => {
  const { visible, life } = ms(r), bad = [];
  if (visible < base - EARLY_MS) bad.push('a');
  if (q.quiet && life > base + OUT_MS + q.allow) bad.push('c');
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
  await settle(4000);   // (the page has finished its own start-up work: its timers are late while it still builds)
  const q = await quiet();
  info[vp] = { quiet: q };

  // (a) and (c): the time of a message with and without an action
  for (const [kind, label, base] of [['plain', null, PLAIN_MS], ['action', 'Do', ACT_MS]]) {
    const runs = [];
    for (let i = 0; i < N; i++) { await show(label); const r = await rec(base * 4 + 5000); ok(`${vp}: a ${kind} message goes within ${base * 4 + 5000} ms`, !!r, null); if (r) runs.push(r); }
    if (!runs.length) continue;
    const m = runs.map(ms), vis = m.map((x) => x.visible), life = m.map((x) => x.life);
    info[vp][kind] = { visible: stats(vis), life: stats(life), base };
    ok(`${vp}: a ${kind} message stays at least ${base} ms (the smallest of ${N}: ${Math.min(...vis)} ms)`, runs.every((r) => !check(r, base, { quiet: false }).includes('a')), vis);
    if (q.quiet) ok(`${vp}: on a quiet machine (L ${q.L} ms) a ${kind} message is gone within ${base} + ${OUT_MS} + ${q.allow} ms (the largest of ${N}: ${Math.max(...life)} ms)`, runs.every((r) => !check(r, base, q).includes('c')), life);
    else info[vp][kind].timing = 'not gated: the machine is busy (L ' + q.L + ' ms)';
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
    if (short) ok('control: a message of 2.5 s fails the lower bound (the row can fail)', check(short, PLAIN_MS, { quiet: false }).includes('a'), ms(short));
    if (q.quiet) {
      await show(null, { ms: 16000 });
      const long = await rec(30000);
      ok('control: the 16 s message goes', !!long, null);
      if (long) ok('control: a message of 16 s fails the upper bound on a quiet machine (the row can fail)', check(long, PLAIN_MS, q).includes('c'), ms(long));
    } else info.controlUpper = 'not run: the machine is busy';
  }
}
return { pass: fails.length === 0, fails, info };
