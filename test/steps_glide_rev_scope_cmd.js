// A warm job for the scope not shown plans its glide in its own scope (#3839): glideRevServes takes the scope the glide
// is drawn in (svInvPaths -> invHomPath -> glideRevServes), so Inside regions' glide of Γ (plane z into plane 1) is
// REV's in its own jobs whichever scope is shown, and Everywhere's is Newton's. Γ with a disc, pages opened with
// ?glprof (GLR.profile: each inverse program's link, REV's by its key):
// The scope not shown's jobs wait for the page's first glide to land (#4115, svScopeHeld): the Inside jobs of a page that
// shows Everywhere run once a press has taken the thread to plane 1.
// - S3 (first visit, Everywhere shown): the page reads ready, the first glide, pressed FIRST_REST_MS after it (ArrowRight,
//   through the browser's input), lands on plane 1, and only then is the table for the Inside jobs asked for and does their REV program start to link:
//   that work is the idle queue's, after the first landing (red where any of it comes before the landing);
// - S4' (that page, on plane 1): a press back to plane z (ArrowLeft) as the Inside REV job comes next: no inverse
//   program links from the press to the glide's end (the job waits for the glide, svGliding), its input-to-first-frame
//   time exceeds the same press's later, with nothing to link, by at most the REV link's own time, and that link takes
//   at most the page's longest other link + LINK_SLACK_MS. Where the key's queue time falls inside the link's span the
//   run says so (overlap); else that is listed in noCheck. S4, a link that ends in the background ('parallel'), is
//   judged where the renderer has KHR_parallel_shader_compile, and listed in noCheck where it has not;
// - S2: the queue run out with Everywhere shown, the table has landed and a REV program is linked, the page's first
//   glide landed on plane 1 and the thread taken back to plane z before the switch (the Inside jobs wait for a first
//   landing, svScopeHeld); switched to Inside regions, the page reads ready within S2_MS and the press links no inverse
//   program. S2_MS is a warm driver cache's bar: the switch is judged on a page of its own (S2) opened after S1's page
//   has drawn Inside's programs, so the driver's shader cache holds them. The same switch on S3's page (S2 first),
//   before any page of the run has drawn them, is the first use of their pipelines when the cache is cold for them (the
//   first run after a change to their shaders, as a trial's fresh worktree: 1,058 against 1,055), a different
//   condition: its time is in info.s2first and noCheck, its other parts judged as S2's;
// - S1 (Inside regions shown): the queue run out, the jobs linked one REV program (Inside's glide's, none for
//   Everywhere's jobs); switched to Everywhere, the press links no inverse program.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info, noCheck } (noCheck: the rows
// that made no check in the run, with why; ci/browser_no_check.js).
const fails = [], info = {}, noCheck = [];
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT)
  || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// (S2_MS: the switch to Inside's ready, the largest of 6 runs on llvmpipe, 980 ms, + 75, rounded down to 5; base reads
// 2823-3063 ms. With the first glide landed and the thread back on plane z before the switch, it read 549, 607 and 548
// ms in three runs at 21f2a1130, within those readings. LINK_SLACK_MS: the REV link against the page's longest other
// link. FIRST_REST_MS: the rest before the first glide, 2 x TABLE_ASK_MS, the latest the table is asked for after ready
// with the jobs run at once (3-4 s))
const WAIT_MS = 120000, S2_MS = 1055, LINK_SLACK_MS = 10, TABLE_ASK_MS = 4000, FIRST_REST_MS = 2 * TABLE_ASK_MS;
const ns = `svgrs${Date.now()}`;
const state = (scope) => ({ v3: true, v4: true, nextId: 50, focus: 0, rightMode: 'image',
  srcView: { cx: -0.5, cy: 0, s: 90 }, shapes: [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9 }],
  steps: [{ type: 'gamma', params: {}, on: true }], sv: { at: 0, scope, surf: 'plane' } });
const RAN_OUT = '__cmwSteps().invJobs.length === 0 && __cmwSteps().ready.ready && !__cmwSteps().moving';
const READY0 = '__cmwSteps().ready.ready && !__cmwSteps().moving && Math.abs(__cmwSteps().x) < 1e-6';
const IS_REV = '((p) => p.inv && String(p.key).includes(\'"REV"\'))';
// a press of z -> plane 1 and its frames: their gaps, the frames whose pane frame was a stand-in, and the inverse links
// from the press to its end
const PRESS = `(() => { const P = window.__pg = { on: true, n0: GLR.profile().length, t0: performance.now(), gaps: [],
    last: null, pending: 0, moved: false };
  const tick = (now) => { const s = __cmwSteps(), stt = __cmwPaneStatus('L') || {};
    if (s.anim) {
      if (P.last != null) P.gaps.push(now - P.last);
      P.last = now; P.moved = true; if (stt.pending) P.pending++;
    }
    else if (P.moved) { P.end = performance.now(); P.on = false; return; }
    if (performance.now() - P.t0 > 60000) { P.on = false; return; }
    requestAnimationFrame(tick); };
  __cmwSteps({ go: 1 }); requestAnimationFrame(tick); return 1; })()`;
const PRESSED = '({ frames: __pg.gaps.length + (__pg.moved ? 1 : 0), maxGap: Math.round(Math.max(0, ...__pg.gaps)), '
  + 'pending: __pg.pending, links: GLR.profile().slice(__pg.n0).filter((p) => p.inv && p.t0 >= __pg.t0 '
  + '&& p.t0 <= __pg.end).length })';
async function open(tag, scope) {
  const n = `${ns}${tag}`;
  await go(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${n}', ${JSON.stringify(JSON.stringify(state(scope)))}); 1`);
  await go(`http://localhost:${PORT}/test.html?ns=${n}&view=steps&glprof`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && typeof __cmwGlideRev === "function" '
    + '&& !!window.GLR && typeof GLR.profile === "function"' });
}
async function pressOnce() {
  await ev(PRESS);
  await settled({ max: WAIT_MS, panes: false, until: '!window.__pg.on' });
  return ev(PRESSED);
}

await view(1200, 800, false, false);
// Everywhere shown, a first visit: ready, the first glide to plane 1, then the table's ask and the REV link; a press back
// as the REV job comes next
await open('a', 'all');
// (the page's own context, GLR.gl: whether its links run in the background)
const pc = await ev('!!(GLR.gl && GLR.gl.getExtension("KHR_parallel_shader_compile"))');
await ev(`(() => { window.__keys = []; window.__fr = [];
  window.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') __keys.push(e.timeStamp); }, true);
  const f = (t) => { if (__cmwSteps().anim) __fr.push(t); requestAnimationFrame(f); }; requestAnimationFrame(f);
  const W = window.__fv = { on: true, ready: null, busy: null, landed: null }, t0 = performance.now();
  const tick = () => { const s = __cmwSteps(); if (W.ready == null && s.ready.ready) W.ready = performance.now();
    if (W.landed == null && !s.moving && Math.abs(s.x - 1) < 1e-6) W.landed = performance.now();
    if (W.busy == null && (__cmwGlideRev().busy || __cmwGlideRev().lands.length)) W.busy = performance.now();
    if ((W.ready != null && W.busy != null && W.landed != null) || performance.now() - t0 > ${WAIT_MS}) { W.on = false; return; }
    setTimeout(tick, 0); };
  tick(); return 1; })()`);
// (the Inside REV job next and not started, the table landed, nothing moving)
const NEXT = `(() => { const s = __cmwSteps(), j = s.invJobs[0];
  return __cmwGlideRev().lands.length > 0 && !!j && s.planes.indexOf(j.b) === 1 && j.u != null && j.scope === 'in'
    && !j.asked && !s.moving; })()`;
// a press by the key k, its glide to plane x: the key's time, the first frame's, the frames, the inverse links under it
async function keyPress(k = 'ArrowRight', x = 1) {
  const k0 = await ev('__keys.length'), f0 = await ev('__fr.length'), n0 = await ev('GLR.profile().length');
  await ev('document.activeElement && document.activeElement.blur && document.activeElement.blur(), 1');
  await key(k);
  await settled({ max: WAIT_MS, until: `!__cmwSteps().moving && Math.abs(__cmwSteps().x - ${x}) < 1e-6` });
  return ev(`(() => { const k = __keys[${k0}], fr = __fr.slice(${f0}), end = fr.length ? fr[fr.length - 1] : k;
    return { key: k, latency: k != null && fr.length ? Math.round(fr[0] - k) : null, frames: fr.length,
      links: GLR.profile().slice(${n0}).filter((p) => p.inv && p.t0 >= k && p.t0 <= end).length }; })()`);
}
// (the first glide, pressed FIRST_REST_MS after ready, by when the Inside jobs would have asked for their table had they not
// waited for its landing)
await settled({ max: WAIT_MS, until: READY0 });
await ev(`new Promise((r) => setTimeout(() => r(1), ${FIRST_REST_MS}))`);
const first = info.first = await keyPress();
// (waited for in slices shorter than ev's own limit on a promise, the key sent as soon as one sees it)
let sig = false;
for (let i = 0; i < 6 && !sig; i++) {
  sig = await ev(`new Promise((res) => { const t0 = performance.now();
    const tick = () => { if (${NEXT}) { res(true); return; } if (performance.now() - t0 > 15000) { res(false); return; }
      setTimeout(tick, 0); };
    tick(); })`) === true;
}
const press = sig ? await keyPress('ArrowLeft', 0) : null;
await settled({ max: WAIT_MS, until: `${RAN_OUT} && (${!sig} || GLR.profile().some(${IS_REV}))` });
const fv = info.firstVisit = await ev(`(() => { const r = GLR.profile().find(${IS_REV}) || {};
  const other = Math.max(0, ...GLR.profile().filter((p) => !${IS_REV}(p) && p.ms != null).map((p) => p.ms));
  return { ready: __fv.ready, busy: __fv.busy, landed: __fv.landed, link: r.t0, linkMs: r.ms, by: r.by, maxOther: other }; })()`);
fv.press = first.key;
ok('S3: on a first visit with Everywhere shown, the page reads ready and the first glide lands on plane 1 before the Inside '
  + 'jobs\' table is asked for and before their REV program starts to link', fv.ready != null && fv.landed != null && first.frames > 0
  && fv.ready <= fv.press && fv.busy != null && fv.landed <= fv.busy && fv.link != null && fv.landed <= fv.link, fv);
// the same press again, with nothing to link
await ev('__cmwSteps({ go: 1, now: true }), 1');
await settled({ max: WAIT_MS, until: `${RAN_OUT} && __cmwSteps().ready.ready && !__cmwSteps().moving && Math.abs(__cmwSteps().x - 1) < 1e-6` });
const ctl = await keyPress('ArrowLeft', 0);
const s4 = info.s4 = { sig, press, control: ctl, pc, linkMs: fv.linkMs, maxOther: fv.maxOther, by: fv.by,
  overlap: !!press && press.key != null && press.key >= fv.link && press.key <= fv.link + fv.linkMs };
ok(`S4': a press as the Inside REV job comes next links no inverse program under its glide; its input-to-first-frame `
  + `time exceeds the same press's with nothing to link by at most the REV link's time; that link takes at most the `
  + `page's longest other link + ${LINK_SLACK_MS} ms`, sig && !!press && press.frames > 0 && press.links === 0
  && ctl.frames > 0 && press.latency - ctl.latency <= fv.linkMs && fv.linkMs <= fv.maxOther + LINK_SLACK_MS, s4);
if (!s4.overlap) noCheck.push("S4': overlap: the key did not land inside the REV link's span in this run");
if (pc) ok('S4: with parallel compile, the REV link ends in the background', fv.by === 'parallel', s4);
else noCheck.push('S4: no KHR_parallel_shader_compile on this renderer: every link is a read that waits');
// S2: the queue run out with Everywhere shown and the Inside jobs' REV program linked, switched to Inside regions: the
// time to ready, and the press after it
async function switchIn() {
  await settled({ max: WAIT_MS, until: `${RAN_OUT} && ${READY0} && !!__cmwGlideRev().cur` });
  const before = await ev(`({ rev: GLR.profile().filter(${IS_REV}).length, cur: !!__cmwGlideRev().cur })`);
  const t0 = await ev("window.__s0 = performance.now(); __cmwSteps({ scope: 'in' }); __s0");
  await settled({ max: WAIT_MS, until: READY0 });
  const readyMs = Math.round(await ev('performance.now()') - t0);
  return { before, readyMs, press: await pressOnce() };
}
const S2_ROW = `S2: with Everywhere shown, the Inside jobs' table landed and their REV program linked; switched to Inside `
  + `regions, ready within ${S2_MS} ms and the press links no inverse program`;
const s2parts = (r) => r.before.cur && r.before.rev >= 1 && r.press.frames > 0 && r.press.links === 0 && !r.press.pending;
// S2 first: back on plane z of S3's page, before any page of the run has drawn Inside's programs
{
  await ev('__cmwSteps({ go: 0, now: true }), 1');
  const r = info.s2first = await switchIn();
  ok(`${S2_ROW} (S2 first: the parts other than the time)`, s2parts(r), r);
  noCheck.push(`${S2_ROW} (S2 first): ready in ${r.readyMs} ms, not judged: the driver cache may be cold for Inside's `
    + 'pipelines on this page (the first run after a change to their shaders); S2 judges the time with a warm cache');
}
// S1: Inside regions shown; the queue run out, then switched to Everywhere
{
  await open('b', 'in');
  await settled({ max: WAIT_MS, until: `${RAN_OUT} && __cmwGlideRev().takes.length > 0` });
  const rev = await ev(`GLR.profile().filter(${IS_REV}).length`);
  await ev("__cmwSteps({ scope: 'all' }), 1");
  await settled({ max: WAIT_MS, until: READY0 });
  const p = await pressOnce();
  const r = info.s1 = { rev, press: p };
  ok('S1: with Inside regions shown, the jobs link one REV program (Inside\'s glide\'s, none for Everywhere\'s jobs); '
    + 'switched to Everywhere, the press links no inverse program', rev === 1 && p.frames > 0 && p.links === 0, r);
}
// S2: a page of its own with Everywhere shown, opened after S1's page drew Inside's programs (a warm driver cache)
{
  await open('c', 'all');
  // (the first glide lands on plane 1 and back on plane z: the Inside jobs wait for a first landing, svScopeHeld)
  await settled({ max: WAIT_MS, until: READY0 });
  await pressOnce();
  await ev('__cmwSteps({ go: 0, now: true }), 1');
  const r = info.s2 = await switchIn();
  ok(S2_ROW, s2parts(r) && r.readyMs <= S2_MS, r);
}
return { pass: fails.length === 0, fails, info, noCheck };
