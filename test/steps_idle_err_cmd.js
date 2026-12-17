// The steps view's idle job ends on an error and keeps it where a test can read it: __cmwSvIdle().err, null or the last
// error's count, message, stack and the pole tracks the job was making. Γ alone, Everywhere, the colour plane at plane 1
// (the glide ratchet's gamma scene, as steps_pre_boxes):
// - a glide's tracks made by the idle job (the control: it made slices) leave no error: a silent error in a normal glide
//   is a red here;
// - a slice planted to throw (__cmwSvPoleSlices({ fail })) ends the job and is read back: count 1, its message, a stack, the
//   job's pole tracks (a planted slice throws before it has any: null); two planted in steps are counted (the tracks' step records its tracks, a later one none);
// - the page keeps working as before: the job is not running after the error, and once the error is cleared and the job
//   started again, it makes the tracks whole and records nothing.
// A command file for a CDP daemon (test/cdp_kit README); in the steps view (ci/suite_views.js). Prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const IDLE_MS = 90000;
const DONE = '(() => { const i = __cmwSvIdle({ watch: true }); return !i.busy && !i.left; })()';
const WHOLE = '(() => { const t = __cmwSvKey(1, 0.5, false).tracks; return !!t && t.k >= t.of; })()';
await view(1200, 800, false, false);
await loadView('steps', `ierr${Date.now()}`, { steps: [{ type: 'gamma', params: {}, on: true }], srcView: { cx: -0.5, cy: 0, s: 90 } });
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && typeof __cmwSvIdle === "function" && typeof __cmwSvKey === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await ev("(__cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), 1)");
await settled({ max: 90000, until: '(() => { const s = __cmwSteps(); return !s.moving && s.ready.ready; })()' });
// the page's own first idle job (at load, before anything here clears an error) ends with no error recorded
const first = await settled({ only: true, max: IDLE_MS, until: DONE });
info.first = { first, idle: await ev('__cmwSvIdle()') };
ok('the idle job that runs as the page opens ends (control)', first.ok, info.first);
ok('and records no error', (await ev('__cmwSvIdle().err')) === null, info.first);
// a normal glide: the idle job makes the tracks from nothing, and no error ends it
await ev('(__cmwSteps({ dropTracks: true }), __cmwSvPoleSlices({ reset: true }), __cmwSvIdle({ clearErr: true }), 1)');
await ev('(__cmwSteps({ x: 0.5 }), 1)');
const made = await settled({ only: true, max: IDLE_MS, until: `${DONE} && ${WHOLE}` });
const slices = await ev('__cmwSvPoleSlices()');
info.normal = { made, slices, idle: await ev('__cmwSvIdle()') };
ok('a normal glide: the idle job made its slices and the tracks (control)', made.ok && slices.calm.n + slices.moving.n > 0, info.normal);
ok('a normal glide records no error', (await ev('__cmwSvIdle().err')) === null, info.normal);
// a planted slice that throws
await ev('(__cmwSteps({ x: 0 }), __cmwSteps({ dropTracks: true }), __cmwSvPoleSlices({ fail: "planted idle error" }), __cmwSvIdle({ watch: true }), 1)');
const ended = await settled({ only: true, max: 60000, until: '!__cmwSvIdle().busy' });
const e = await ev('__cmwSvIdle()');
info.planted = { ended, idle: e };
ok('a planted slice ends the job', ended.ok && !e.busy, info.planted);
ok('and the error is recorded once, with its message', !!e.err && e.err.n === 1 && e.err.message === 'planted idle error', e.err);
ok('with its stack', !!e.err && /planted idle error/.test(e.err.stack) && /\bat\b/.test(e.err.stack), e.err);
ok('and the job it was making (none yet at a planted slice)', !!e.err && 'tracks' in e.err && e.err.tracks === null, e.err);
ok('the work it left is still there (control: the tracks are not whole)', e.left === true, e);
// planted steps: an error in the step that makes pole tracks records those tracks; one in a step after it records none (the
// tracks it made before are not the step that threw)
const plant = async (at, msg) => {
  await ev(`(__cmwSteps({ dropTracks: true }), __cmwSvPoleSlices({ fail: ${JSON.stringify(msg)}, at: ${JSON.stringify(at)} }), __cmwSvIdle({ watch: true }), 1)`);
  await settled({ only: true, max: 60000, until: '!__cmwSvIdle().busy' });
  return ev('__cmwSvIdle().err');
};
const eIn = await plant('in', 'planted step error'), eAfter = await plant('after', 'planted later error');
info.steps = { eIn, eAfter };
ok('an error in the tracks\' step is counted, the last one kept, and records the tracks being made', !!eIn && eIn.n === 2 && eIn.message === 'planted step error' && !!eIn.tracks && typeof eIn.tracks.b === 'number' && typeof eIn.tracks.k === 'number', eIn);
ok('an error in a step after a tracks\' step records no tracks', !!eAfter && eAfter.n === 3 && eAfter.message === 'planted later error' && eAfter.tracks === null, eAfter);
// the page goes on: started again, the job makes the tracks whole
await ev('(__cmwSvIdle({ clearErr: true }), 1)');
ok('clearing drops the error', (await ev('__cmwSvIdle().err')) === null, await ev('__cmwSvIdle()'));
const again = await settled({ only: true, max: IDLE_MS, until: `${DONE} && ${WHOLE}` });
info.again = { again, idle: await ev('__cmwSvIdle()') };
ok('started again, the job ends with the tracks whole', again.ok, info.again);
ok('and records no error', (await ev('__cmwSvIdle().err')) === null, info.again);
return { pass: fails.length === 0, fails, info };
