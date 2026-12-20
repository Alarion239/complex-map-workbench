// Play's gauge stays ready on a page at rest once it has read ready (#3937). Under Inside regions the gauge's
// inverse part counts the regions' mask program (19-steps-warm.js's SV_INV_MASK), whose key names the formula bundle
// of the shapes packed last (GLR.packShapes); the warm-up's mask job packs plane 0's visible shapes before it asks for
// the program, as the frame that draws the mask does (packRecs), so the program it links is the one that frame draws
// and the gauge counts. The Mountain King (example 15), Inside regions, the plane surface, the thread on plane 0, no
// press:
// - saved: the page opened again from its saved state. Ready reads true within READY_MS; in the page, every animation
//   frame for HOLD_MS after it first did, the longest time it read false is at most BACK_MS, and at the end it reads
//   true with the inverse part whole;
// - switch: the same with __cmwExample(15) chosen after the page has loaded;
// - press: on such a page reopened from its saved state (?glprof), Play pressed AFTER_MS after ready first read true:
//   the thread moves within MOVE_MS, and no inverse program is linked after the press (GLR.profile()): the mask program
//   the warm-up linked is the one the glide's landing draws, with nothing to link again behind the gate (the time from
//   the press to the first move is in info: the glide's first frames on a software renderer take most of it).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const VIEW_W = 1440, VIEW_H = 900, LOAD_MS = 30000, READY_MS = 60000, SAVE_MS = 4000;
// (the watch after the first ready: HOLD_MS long, and the longest not-ready stretch it allows, BACK_MS: a part that
// reopens and comes back within it, as the ring's pre-image grid may, passes; one that never comes back does not)
const HOLD_MS = 10000, BACK_MS = 3000;
// (how long after ready Play is pressed, and the longest from the press to the thread's first move)
const AFTER_MS = 2000, MOVE_MS = 30000;
await view(VIEW_W, VIEW_H, false);
const base = `http://localhost:${PORT}`;
const up = 'typeof __cmwSteps === "function" && typeof __cmwExample === "function"'
  + ' && typeof GLR === "object" && GLR.ok';
const SETUP = '__cmwExample(15), __cmwSteps({ scope: \'in\', surf: \'plane\', go: 0, now: true })';
// in the page, every animation frame: when ready first read true (at), the longest time it read false after that
// (longest), and the inverse part as last read
const WATCH = `(() => {
  const q = window.__rmq = { at: 0, since: 0, longest: 0, inv: null, frames: 0 };
  const t = () => {
    const now = performance.now(), r = __cmwSteps().ready, p = r.parts && r.parts.inverse;
    q.frames++;
    q.inv = p ? { done: p.done, total: p.total } : null;
    if (r.ready) {
      if (!q.at) q.at = now;
      q.since = 0;
    } else if (q.at) {
      if (!q.since) q.since = now;
      q.longest = Math.max(q.longest, now - q.since);
    }
    if (!q.at || now - q.at < ${HOLD_MS}) requestAnimationFrame(t);
    else q.done = true;
  };
  requestAnimationFrame(t);
  return 1;
})()`;
const END = `(() => {
  const s = __cmwSteps(), r = s.ready;
  return { ready: r.ready, inv: r.parts.inverse, invWarm: s.invWarm, jobs: s.invJobs.length, scope: s.scope };
})()`;
// one page's watch: ready within READY_MS, then HOLD_MS of frames -> the watch's record and the gauge at its end
const watch = async () => {
  await ev(WATCH);
  const first = await settled({ max: READY_MS, only: true, until: 'window.__rmq.at > 0' });
  const held = first.ok
    ? await settled({ max: HOLD_MS + 20000, only: true, until: 'window.__rmq.done === true' })
    : { ok: false };
  const q = await ev('({ ...window.__rmq })');
  const end = await ev(END);
  return { first: first.ok, held: held.ok, q, end };
};
const rows = (tag, w) => {
  const inv = w.end.inv;
  ok(`${tag}: ready reads true within ${READY_MS} ms (the Mountain King, Inside regions)`,
    w.first && w.end.scope === 'in', w);
  ok(`${tag}: for ${HOLD_MS} ms after, it never reads false for more than ${BACK_MS} ms`,
    w.held && w.q.longest <= BACK_MS, w.q);
  ok(`${tag}: at the end it reads true, its inverse part whole`,
    w.end.ready && !!inv && inv.total > 0 && inv.done === inv.total, w.end);
};
// saved: the scene chosen and saved, then the page opened again from that state
const ns1 = 'svrm' + Date.now();
await go(`${base}/test.html?ns=${ns1}&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev(`(${SETUP}, 1)`);
await sleep(SAVE_MS);
await go(`${base}/test.html?ns=${ns1}&view=steps`);
await settled({ max: LOAD_MS, until: up });
info.saved = await watch();
rows('saved', info.saved);
// switch: the scene chosen after the page has loaded
const ns2 = 'svrn' + Date.now();
await go(`${base}/test.html?ns=${ns2}&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev(`(${SETUP}, 1)`);
info.switch = await watch();
rows('switch', info.switch);
// press: when ready first read true (readyAt), Play pressed AFTER_MS later, then the frame the thread first moved in
const PRESS = `(() => {
  const q = window.__rmp = { readyAt: 0, pressAt: 0, movedAt: 0 };
  const t = () => {
    const now = performance.now(), s = __cmwSteps();
    if (!q.readyAt && s.ready.ready) q.readyAt = now;
    if (q.readyAt && !q.pressAt && now - q.readyAt >= ${AFTER_MS}) {
      q.pressAt = now;
      __cmwSteps({ play: true });
    } else if (q.pressAt && __cmwSteps().x > 1e-6) q.movedAt = now;
    if (!q.movedAt && (!q.pressAt || now - q.pressAt < ${MOVE_MS})) requestAnimationFrame(t);
  };
  requestAnimationFrame(t);
  return 1;
})()`;
const ns3 = 'svrp' + Date.now();
await go(`${base}/test.html?ns=${ns3}&view=steps`);
await settled({ max: LOAD_MS, until: up });
await ev(`(${SETUP}, 1)`);
await sleep(SAVE_MS);
await go(`${base}/test.html?ns=${ns3}&view=steps&glprof`);
await settled({ max: LOAD_MS, until: up });
await ev(PRESS);
const pressed = await settled({ max: READY_MS + AFTER_MS + MOVE_MS, only: true, until: 'window.__rmp.movedAt > 0' });
const p = await ev('({ ...window.__rmp })');
const linked = await ev(`GLR.profile().filter((x) => x.inv && x.t0 > ${p.pressAt || 0}).map((x) => x.key)`);
info.press = { ok: pressed.ok, p, ms: p.movedAt ? Math.round(p.movedAt - p.pressAt) : null, linked };
ok(`press: Play pressed ${AFTER_MS} ms after ready moves the thread within ${MOVE_MS} ms`,
  pressed.ok && p.pressAt > 0 && p.movedAt > 0, info.press);
ok('press: no inverse program is linked after the press', p.pressAt > 0 && linked.length === 0, info.press);
const errs = (x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error')
  && !/Failed to load resource/.test(x.m || '');
const exc = (await logs()).filter(errs);
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
