'use strict';
// The perf runner's statistics and the results it writes (the side being measured: ctx.RES).
const ctx = require('./ctx');

// ---------------- statistics ----------------
const sorted = (a) => a.slice().sort((x, y) => x - y);
function quant(a, p) {
  if (!a.length) return NaN;
  const s = sorted(a);
  const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}
const median = (a) => quant(a, 0.5);
const r3 = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : x);

// ---------------- results ----------------
// kind decides the tolerance in compare_perf.py: frame_ms, cpu_ms, latency_ms, jank_ms, settle_ms, oneshot_ms, throughput, mem_bytes,
// quality_err, quality_min, coverage, check, info
function put(name, kind, unit, reps, extra) {
  const vals = reps.filter((v) => v !== null && v !== undefined && !(typeof v === 'number' && Number.isNaN(v)));
  let value;
  if (kind === 'check') value = vals.length ? vals.every(Boolean) : false;
  else value = vals.length ? r3(median(vals)) : null;
  ctx.RES.metrics[name] = Object.assign({ value, unit, kind, reps: reps.map((v) => (typeof v === 'number' ? r3(v) : v)), unit_id: ctx.CURRENT_UNIT }, extra || {});
}
const detail = (k, v) => { ctx.RES.details[k] = v; };
// the frame_p95 metrics of a unit as log lines: the metric's value (pooled over the reps' frames when putPooled set it, else
// the median of the reps), then the value of each rep in the order they ran. A job's artifact is not always readable, and
// the log then says whether the side timed first is the high one
function sampleLines(metrics, unit) {
  return Object.entries(metrics)
    .filter(([name, m]) => m.unit_id === unit && m.kind === 'frame_ms' && /\.frame_p95_ms$/.test(name))
    .map(([name, m]) => `${name}: ${m.pooled ? 'pooled' : 'median'} ${m.value} ms, reps ${m.reps.map(String).join(' ')}`);
}

// per-rep summary of one or more legs
function legSummary(legs, inputType) {
  const frame = legs.flatMap((l) => l.frame), cpu = legs.flatMap((l) => l.cpu), ints = legs.flatMap((l) => l.ints);
  const lat = legs.flatMap((l) => l.lat);
  const nDrawn = legs.reduce((s, l) => s + l.drawn.length, 0), dur = legs.reduce((s, l) => s + l.dur, 0);
  const inp = legs.flatMap((l) => l.events.filter((e) => e.type === inputType).map((e) => e.ms));
  const settles = legs.map((l) => l.settle);
  const pool = { frame, cpu, lat, inp };
  return {
    pool, jank: Math.max(...legs.map((l) => l.jank || 0)),
    frame_p50: quant(frame, 0.5), frame_p95: quant(frame, 0.95), cpu_p50: quant(cpu, 0.5), cpu_p95: quant(cpu, 0.95),
    raf_p50: quant(ints, 0.5), raf_p95: quant(ints, 0.95), fps: nDrawn / (dur / 1000), frames: nDrawn,
    lat_p50: quant(lat, 0.5), lat_p95: quant(lat, 0.95), input_p50: quant(inp, 0.5), input_p95: quant(inp, 0.95), inputs: inp.length,
    settle: settles.some((s) => s === null) ? null : settles.reduce((s, x) => s + x, 0) / settles.length,
    settleTimeout: legs.some((l) => l.settleTimeout),
  };
}
// Percentiles are taken over the frames / events pooled from all reps (more stable than a median of per-rep
// percentiles: 240 frames instead of 3 x 80); the per-rep values are kept in reps.
function pooled(reps, key, p) { return quant(reps.flatMap((r) => r.pool[key]), p); }
function putPooled(name, kind, unit, reps, key, p, perRep, extra) {
  put(name, kind, unit, reps.map((r) => r[perRep]), extra);
  const v = pooled(reps, key, p);
  ctx.RES.metrics[name].value = Number.isFinite(v) ? r3(v) : null;
  ctx.RES.metrics[name].pooled = true;
}
function putInteraction(prefix, reps, { input = 'pointermove' } = {}) {
  const col = (k) => reps.map((r) => r[k]);
  putPooled(`${prefix}.frame_p50_ms`, 'frame_ms', 'ms', reps, 'frame', 0.5, 'frame_p50');
  putPooled(`${prefix}.frame_p95_ms`, 'frame_ms', 'ms', reps, 'frame', 0.95, 'frame_p95');
  putPooled(`${prefix}.cpu_p95_ms`, 'frame_ms', 'ms', reps, 'cpu', 0.95, 'cpu_p95');
  // throughput: frames per second while dragging / zooming (an input event every 16 ms)
  put(`${prefix}.fps`, 'throughput', 'frames/s', col('fps'));
  putPooled(`${prefix}.latency_p95_ms`, 'latency_ms', 'ms', reps, 'lat', 0.95, 'lat_p95');
  put(`${prefix}.raf_p95_ms`, 'info', 'ms', col('raf_p95'));
  putPooled(`${prefix}.input_p95_ms`, 'cpu_ms', 'ms', reps, 'inp', 0.95, 'input_p95', { input });
  // the longest stall between the end of the input and the settled view (remesh / fix-up frames, long tasks)
  put(`${prefix}.settle_jank_ms`, 'jank_ms', 'ms', col('jank'));
  put(`${prefix}.settle_ms`, 'settle_ms', 'ms', col('settle'));
  put(`${prefix}.settled`, 'check', '', reps.map((r) => !r.settleTimeout));
}

module.exports = { sorted, quant, median, r3, put, detail, sampleLines, legSummary, pooled, putPooled, putInteraction };
