'use strict';
// tools/lib/open_wait.js (#3594): the wait for a page to open (its hooks defined and a first draw), with what the page was doing while it
// waited. waitOpen polls the page's condition as B.until does, and samples its state once a second; at the limit it throws the error B.until
// throws, with the cause named from the samples and the series printed, so a timeout says what the page was doing instead of only that it
// ran out. classify, format and explain are pure (test/t_open_wait.js).
//   const W = require('./lib/open_wait.js');
//   await B.nav(url);   // with W.INIT given to B.addInit first, so the page records its long tasks from the start
//   await W.waitOpen(B, 'typeof __cmwSteps === "function" && __perf.draws > 0', { timeout: 60000 });

// a sample: t (ms since the wait began), lat (ms the sampling call took: a blocked main thread makes it long), steps (typeof __cmwSteps),
// draws (__perf.draws), rs (document.readyState), glr (whether GLR exists), lost (whether its context is lost, null when unknown), long (the
// longest long task so far, ms), ok (the awaited condition); the context is the first one the perf suite's inject.js saw (__perf.gls)
const BLOCK_MS = 5000, TAIL = 15;

const INIT = `(() => { window.__ow = { long: 0, load: false, obs: null };
  try {
    window.__ow.obs = new PerformanceObserver((l) => {
      for (const e of l.getEntries()) window.__ow.long = Math.max(window.__ow.long, Math.round(e.duration));
    });
    window.__ow.obs.observe({ type: 'longtask' });
  } catch (e) { /* none */ }
  addEventListener('load', () => { window.__ow.load = true; }); })();`;

// the observer off once the open is judged: the timed run that follows has no observer on its page
const STOP = '(() => { try { if (window.__ow && window.__ow.obs) window.__ow.obs.disconnect(); } catch (e) { /* none */ } return 1; })()';

const sampleExpr = (cond) => `(() => { let lost = null;
  try { lost = window.__perf && __perf.gls[0] ? __perf.gls[0].isContextLost() : null; } catch (e) { /* unknown */ }
  return { ok: !!(${cond}), steps: typeof __cmwSteps, draws: window.__perf ? __perf.draws : null, rs: document.readyState, glr: !!window.GLR, lost,
    long: window.__ow ? window.__ow.long : null, load: window.__ow ? window.__ow.load : null }; })()`;

// -> { cause, missing, blockedMs }: what the samples say the page was waiting on at the end
function classify(samples) {
  if (!samples.length) return { cause: 'unknown', missing: [], blockedMs: 0 };
  const last = samples[samples.length - 1], blockedMs = Math.max(...samples.map((s) => s.lat));
  const missing = [];
  if (last.steps !== 'function') missing.push('__cmwSteps');
  if (!last.draws) missing.push('__perf.draws > 0');
  let cause;
  if (last.steps === 'error') cause = 'evaluate-failed';
  else if (last.steps !== 'function') cause = last.rs !== 'complete' ? 'page-loading' : 'hooks-missing';
  else if (last.lost) cause = 'context-lost';
  else if (Math.max(...samples.slice(-TAIL).map((s) => s.lat)) >= BLOCK_MS) cause = 'main-thread-blocked';
  else cause = 'no-first-draw';
  return { cause, missing, blockedMs };
}

// the samples where something changed (the first, each change of hooks, draws, load state, context, a call of 1 s or more, a new long task,
// and the last) -> [{ t, text }]
function format(samples) {
  const out = [];
  samples.forEach((s, i) => {
    const p = samples[i - 1], what = [];
    if (!p || p.steps !== s.steps) what.push(`__cmwSteps ${s.steps}`);
    if (!p || p.draws !== s.draws) what.push(`draws ${s.draws}`);
    if (!p || p.rs !== s.rs) what.push(`readyState ${s.rs}`);
    if (!p || p.glr !== s.glr) what.push(`GLR ${s.glr ? 'there' : 'not there'}`);
    if (!p || p.lost !== s.lost) what.push(`context lost ${s.lost}`);
    if (s.lat >= 1000) what.push(`the sampling call took ${s.lat} ms`);
    if (!p || p.long !== s.long) what.push(`longest long task ${s.long} ms`);
    if (what.length || i === samples.length - 1) out.push({ t: s.t, text: `t ${(s.t / 1000).toFixed(0)} s: ${what.join(', ') || 'unchanged'}` });
  });
  return out;
}

// the error text: the cause, the series and the console
function explain(samples, extra, timeout, cond) {
  const c = classify(samples), lines = format(samples).map((l) => '  ' + l.text);
  const kinds = ['EXC', 'error', 'log-error'];
  const logs = (extra.logs || []).filter((l) => kinds.includes(l.t)).slice(-10);
  const head = extra.error ? `evaluation failed while waiting for: ${cond.slice(0, 200)}` : `timeout (${timeout} ms) waiting for: ${cond.slice(0, 200)}`;
  return [head,
    `cause: ${c.cause}; missing: ${c.missing.join(', ') || 'nothing'}; longest sampling call ${c.blockedMs} ms`,
    ...(extra.error ? [`error: ${extra.error}`] : []),
    `load event: ${extra.loadFired ? 'fired' : 'not fired'}`,
    'samples (one a second, the first, each change and the last):', ...lines,
    ...(logs.length ? ['console and exceptions (last 10):', ...logs.map((l) => `  [${l.t}] ${l.m}`)] : [])].join('\n');
}

// polls cond (an expression) every `every` ms as B.until does, sampling the page once a second; resolves when it holds, throws explain's text at `timeout`
async function waitOpen(B, cond, { timeout = 60000, every = 50, sampleMs = 1000 } = {}) {
  const t0 = Date.now(), samples = [];
  let nextSample = 0, last = null;
  const stop = () => B.ev(STOP).catch(() => {});
  for (;;) {
    const t = Date.now() - t0, c0 = Date.now();
    let r = null, error = null;
    try { r = await B.ev(sampleExpr(cond)); } catch (e) { error = String((e && e.message) || e); }
    const lat = Date.now() - c0;
    if (r && r.ok) { await stop(); return true; }
    if (r) last = r;
    if (t >= nextSample || error) {
      samples.push(Object.assign({ t, lat }, r || { ok: false, steps: 'error', draws: null, rs: 'error', glr: false, lost: null, long: null }));
      nextSample = t + sampleMs;
    }
    // (an evaluation that throws, a missing __perf or a browser that is gone, fails at once as B.until does, with its text)
    if (error || Date.now() - t0 > timeout) {
      await stop();
      throw new Error(explain(samples, { loadFired: !!(last && last.load), logs: B.logs(false), error }, timeout, cond));
    }
    await new Promise((res) => setTimeout(res, every));
  }
}

module.exports = { INIT, STOP, classify, format, explain, waitOpen, BLOCK_MS };
