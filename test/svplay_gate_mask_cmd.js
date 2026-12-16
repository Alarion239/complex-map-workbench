// A press made while the regions' mask program is still linking waits for it (#3012). Inside regions, the plane the glide
// lands on draws the regions of an earlier plane by the mask's program (the chain's plain inverse program at B class 3, which
// GLR.holdInverse holds here); the gate counts it for that landing, so the glide does not move until it has linked, and a
// press made once it has linked waits for nothing. The colour plane is z (the landing on w1 draws the mask, which the
// landing's frame asks for) and w1 (Play's own landing); and a Play, which waits for its first step's landing alone.
// A command file for a CDP daemon:  <runner> test/svplay_gate_mask_cmd.js
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
// (the chain's plain inverse program at class B3: not the carried colour's, whose programs the glides' frames use)
const MASK_ID = '(id) => /^inv\\|/.test(id) && !/\\|carry/.test(id) && /\\|B3(\\||$)/.test(id)';
const MASK_STATE = (st) => `GLR.landProgs().some((x) => (${MASK_ID})(x.split(" ")[0]) && / ${st}$/.test(x))`;
const GATE_MS = 8000, HOLD_MS = 2500;
// (the warm-up's jobs whose programs the gate counts have them linked, the mask's link aside: the glides' of the scope shown,
// done, and the frames at rest of the planes they land on, drawn, which then wait for the mask's program)
const ONLY_MASK = '__cmwSteps().invJobs.every((j) => !!j.mask || !!j.scope || !!j.layer || (j.u == null && (!j.land || !!j.drew)))';
// (no starvation: from the mask's program held linking, each job of the glides of the scope shown has asked for its programs, or is
// done, within ASK_MS: the mask's job, which waits for that link, does not hold the queue)
const ASK_MS = 8000;
const ASKED = '__cmwSteps().invJobs.every((j) => j.u == null || !!j.scope || !!j.layer || !!j.asked)';
async function section(T) {
  const tag = `colour plane ${T ? 'w1' : 'z'}`;
  const ns = `gm${T}${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 },
    shapes: [{ id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true }], steps: [{ on: true, type: 'pown', params: { n: 2 } }] };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = await settled({ max: 60000, only: true, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR && GLR.ok && __cmwSteps().on' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  // (the mask's program held from the start of the scope's warm-up: its job asks for it at rest, and it stays linking)
  await ev(`(GLR.holdInverse(true, ${MASK_ID}), __cmwSet('paths', false), __cmwSteps({ go: 0, now: true, scope: 'in', surf: 'plane', bare: false, T: ${T} }), 1)`);
  const linking = await settled({ max: 60000, only: true, until: MASK_STATE('pending') });
  await ev(`(() => { const w = window.__asked = { at: null }, t0 = performance.now(), iv = setInterval(() => { if (${ASKED}) { w.at = Math.round(performance.now() - t0); clearInterval(iv); } }, 20); return 1; })()`);
  info[tag + ' progs'] = await ev('GLR.landProgs().filter((x) => /^inv/.test(x))');
  // (a control: a window with no mask program linking would pass the rows below with nothing to show)
  ok(`${tag}: the mask's program is linking (held)`, linking.ok, info[tag + ' progs']);
  const b = await ev('(() => { const r = document.querySelector(".sv-next").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
  await ev('(window.__clicks = 0, document.querySelector(".sv-next").addEventListener("click", () => { window.__clicks++; }, true), 1)');
  // (the page's own frames from the press: the gate and the glide at each, for HOLD_MS. The window is the measurement: the mask
  // stays held through it, and the gate, which looks again at what it waits for every 100 ms, must keep waiting through it)
  await ev(`(() => { const w = window.__w = { n: 0, waiting: 0, moved: 0, done: false }, t0 = performance.now();
    const tick = () => { const s = __cmwSteps(); w.n++; if (s.gating) w.waiting++; if (s.anim || s.x !== 0) w.moved++; if (performance.now() - t0 > ${HOLD_MS}) { w.done = true; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return 1; })()`);
  await click(b.x, b.y);
  ok(`${tag}: the press reached ›`, (await settled({ max: 3000, only: true, until: 'window.__clicks > 0' })).ok, await ev('window.__clicks'));
  await settled({ max: HOLD_MS + 5000, only: true, until: 'window.__w.done' });
  const w = await ev('({ w: window.__w, x: __cmwSteps().x, anim: __cmwSteps().anim, gating: __cmwSteps().gating, parts: Object.fromEntries(Object.entries(__cmwSteps().ready.parts).map(([k, p]) => [k, p.done + "/" + p.total])) })');
  info[tag + ' wait'] = w;
  // the press waits behind the gate while the mask links: no glide moves
  ok(`${tag}: a press made while the mask links waits behind the gate, and the glide has not moved`, w.gating && w.x === 0 && !w.anim && w.w.moved === 0, w);
  // (only the mask's link is left, a part with nothing counted inside it: the ring shows the unknown state, not a share nearly done.
  // The warm-up asks for the mask's program first, so the glides' own jobs may still run when the press is made: the ring is read
  // once they are done, the mask still held)
  const only = info[tag + ' only mask'] = await settled({ max: GATE_MS, only: true, until: ONLY_MASK });
  ok(`${tag}: the ring is read once only the mask's link remains (the jobs the gate counts have their programs, the mask held)`, only.ok, await ev('__cmwSteps().invJobs'));
  const ring = await ev('(() => { const b = document.querySelector(".sv-next"); return { wait: b.dataset.wait, desc: b.getAttribute("aria-description"), fill: b.style.getPropertyValue("--wait") }; })()');
  info[tag + ' ring'] = ring;
  ok(`${tag}: while only the mask's link remains, the ring is the unknown state, with no percentage`, ring.wait === 'unknown' && !/%/.test(ring.desc || ''), ring);
  const asked = info[tag + ' asked'] = await ev('window.__asked');
  ok(`${tag}: while the mask's program links, each job of the glides shown has asked for its programs within ${ASK_MS} ms`, asked.at != null && asked.at <= ASK_MS, asked);
  // linked: the glide starts and arrives
  await ev('(GLR.holdInverse(false), 1)');
  const arrived = await settled({ max: 60000, only: true, until: '!__cmwSteps().gating && !__cmwSteps().moving && __cmwSteps().i === 1' });
  ok(`${tag}: once the mask has linked, the glide runs and arrives on w1`, arrived.ok, await ev('({ i: __cmwSteps().i, gating: __cmwSteps().gating, anim: __cmwSteps().anim })'));
  // a press made once it has linked waits for nothing: the glide moves at once
  await ev('(__cmwSteps({ go: 0, now: true }), 1)');
  await settled({ max: 120000, only: true, until: '__cmwSteps().invWarm && __cmwSteps().ready.ready && GLR.pendingLinks === 0 && !__cmwSteps().moving && __cmwSvX() === 0' });
  await ev('(window.__saw = { gating: false, anim: false }, new MutationObserver(() => { const s = __cmwSteps(); if (s.gating) window.__saw.gating = true; if (s.anim) window.__saw.anim = true; }).observe(document.querySelector(".sv-next"), { attributes: true }), 1)');
  await click(b.x, b.y);
  const moved = await settled({ max: GATE_MS, only: true, until: '__cmwSteps().i === 1 && !__cmwSteps().moving' });
  const saw = await ev('window.__saw');
  ok(`${tag}: a press made with the mask linked glides with no wait (control)`, moved.ok && !saw.gating, { moved, saw });
}
// A Play waits for its first step's landing alone (its later steps wait at their own start): the mask counts for a Play when that
// first landing draws it.
async function playCase(tag, steps, shapes) {
  const ns = `gp${Date.now()}`;
  const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, srcView: { cx: 0, cy: 0, s: 90 }, shapes, steps };
  await goOk(`http://localhost:${PORT}/gl-helpers.html`);
  await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`);
  await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
  const up = await settled({ max: 60000, only: true, until: 'typeof __cmwSteps === "function" && typeof __cmwSvX === "function" && !!window.GLR && GLR.ok && __cmwSteps().on' });
  if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
  await ev(`(GLR.holdInverse(true, ${MASK_ID}), __cmwSet('paths', false), __cmwSteps({ go: 0, now: true, scope: 'in', surf: 'plane', bare: false, T: 0 }), 1)`);
  const linking = await settled({ max: 60000, only: true, until: MASK_STATE('pending') });
  ok(`${tag}: the mask's program is linking (held)`, linking.ok, await ev('GLR.landProgs().filter((x) => /^inv/.test(x))'));
  await ev(`(() => { const w = window.__w = { n: 0, waiting: 0, played: 0, done: false }, t0 = performance.now();
    const tick = () => { const s = __cmwSteps(); w.n++; if (s.gating) w.waiting++; if (s.play !== null) w.played++; if (performance.now() - t0 > ${HOLD_MS}) { w.done = true; return; } requestAnimationFrame(tick); };
    requestAnimationFrame(tick); return 1; })()`);
  const b = await ev('(() => { const r = document.querySelector(".sv-play").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()');
  await ev('(window.__clicks = 0, document.querySelector(".sv-play").addEventListener("click", () => { window.__clicks++; }, true), 1)');
  await click(b.x, b.y);
  ok(`${tag}: the press reached ▶`, (await settled({ max: 3000, only: true, until: 'window.__clicks > 0' })).ok, await ev('window.__clicks'));
  await settled({ max: HOLD_MS + 5000, only: true, until: 'window.__w.done' });
  const w = await ev('({ w: window.__w, play: __cmwSteps().play, gating: __cmwSteps().gating, x: __cmwSteps().x })');
  info[tag] = w;
  ok(`${tag}: a Play made while the mask links waits behind the gate for it, its first landing drawing it`, w.gating && w.w.played === 0 && w.play === null, w);
  const only = info[tag + ' only mask'] = await settled({ max: GATE_MS, only: true, until: ONLY_MASK });
  ok(`${tag}: the ring is read once only the mask's link remains (the jobs the gate counts have their programs, the mask held)`, only.ok, await ev('__cmwSteps().invJobs'));
  const ring = await ev('(() => { const b = document.querySelector(".sv-play"); return { wait: b.dataset.wait, desc: b.getAttribute("aria-description"), fill: b.style.getPropertyValue("--wait") }; })()');
  info[tag + ' ring'] = ring;
  ok(`${tag}: while only the mask's link remains, the ring is the unknown state, with no percentage`, ring.wait === 'unknown' && !/%/.test(ring.desc || ''), ring);
  await ev('(GLR.holdInverse(false), 1)');
}
const D1 = { id: 'd1', kind: 'disc', c: [0.4, 0.2], r: 0.8, ci: 0, visible: true };
await view(1200, 800, false, false);
await section(0);
await section(1);
await playCase('Play, the first landing draws the mask', [{ on: true, type: 'pown', params: { n: 2 } }], [D1]);
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, nfails: fails.length, fails: fails.slice(0, 30), info };
