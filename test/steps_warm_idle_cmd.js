// A first load's warm-up waits for input and edits, not for itself (#3073): on the default page opened in the steps view
// with no input, the jobs that link the glides' inverse programs start once the rest of the Play gauge has read ready
// (svReady().rest), not SV_WARM_IDLE_MS (2 s) after that, and the carried colour's warm draw is not held SV_WARM_IDLE_MS
// after the page's own chain appeared, which no edit made. Then an edit (a step added) still holds the warm draw
// SV_WARM_IDLE_MS after it. Times from the page's own clock (?glprof: GLR.profile()'s link starts), watched every animation frame.
// A command file for a CDP daemon:  <runner> test/steps_warm_idle_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const LOAD_MS = 30000, READY_MS = 120000, IDLE_MS = 2000, JOB_MS = 1000;
await view(1440, 900, false);
const ns = 'swi' + Date.now();
await load(ns, {});
const base = await ev('location.origin');
const up = 'typeof __cmwSteps === "function" && typeof GLR === "object" && GLR.ok && __cmwSteps().on';
// (in the page, every animation frame: when the gauge's rest and each part first read full)
const watch = `(() => { const w = window.__swi = { rest: 0, parts: {} }; const t = () => { const now = performance.now(), r = __cmwSteps().ready;
  if (r.rest && !w.rest) w.rest = now; for (const [k, v] of Object.entries(r.parts || {})) if (v.total > 0 && v.done >= v.total && !w.parts[k]) w.parts[k] = now;
  if (!r.ready || !w.rest) requestAnimationFrame(t); }; requestAnimationFrame(t); return 1; })()`;
await nav(`${base}/test.html?ns=${ns}f&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
await ev(watch);
const ready = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true' });
const first = await ev(`(() => { const w = window.__swi, inv = GLR.profile().filter((x) => x.inv).map((x) => x.t0); return { rest: Math.round(w.rest), parts: Object.fromEntries(Object.entries(w.parts).map(([k, v]) => [k, Math.round(v)])), invFirst: inv.length ? Math.round(Math.min(...inv)) : null }; })()`);
info.first = { ready, first };
ok('a first load: the gauge reads ready', ready.ok, info.first);
ok(`a first load with no input: the glides' inverse programs are asked for within ${JOB_MS} ms of the rest of the gauge reading full, not ${IDLE_MS} ms after it`,
  first.rest > 0 && first.invFirst != null && first.invFirst >= first.rest && first.invFirst - first.rest < JOB_MS, info.first);
// an edit: a step added; its warm draw (the gauge's warm part, unfilled by the edit) fills again SV_WARM_IDLE_MS after it
const t0 = await ev(`(() => { const w = window.__swe = { off: 0, on: 0 }; const t = () => { const p = __cmwSteps().ready.parts.warm, full = !!p && p.total > 0 && p.done >= p.total, now = performance.now();
  if (!full && !w.off) w.off = now; if (full && w.off && !w.on) w.on = now; if (!w.on) requestAnimationFrame(t); };
  const t0 = performance.now(); __cmwAddStep('mobius', {}); requestAnimationFrame(t); return t0; })()`);
const again = await settled({ max: READY_MS, only: true, until: '__cmwSteps().ready.ready === true && window.__swe.on > 0' });
const edited = await ev('(() => { const w = window.__swe; return { off: Math.round(w.off), on: Math.round(w.on) }; })()');
info.edit = { t0: Math.round(t0), again, edited };
ok(`an edit: the warm draw still waits ${IDLE_MS} ms after it`, again.ok && edited.off > 0 && edited.on - t0 >= IDLE_MS, info.edit);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
