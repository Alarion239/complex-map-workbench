// The first frame that reads ready and fixed is the frame the view settles on (#3148, #3155): ζ alone at ×4 (the source
// window at scale 240), Plane, Everywhere, T 0, lines on, 1200 × 800 at dpr 1, the thread placed at each of XS. From
// the placing on, an animation frame reads the first time that __cmwSteps().ready.ready and __cmwSvFixed() are both
// true at the new place with the programs linked, and keeps the left pane's pixels then; the frame once the view is
// still (ready, fixed, the sphere's mesher idle, two equal reads, held_frames.js grab) is the one to compare it with:
// - no pixel of the first frame that read ready and fixed is more than TOL levels from the still frame's. A frame
//   asked for and not yet drawn (the thread placed, a preimage grid built, a fix-up landed) is not ready, and the
//   fix-up it asks for is not done (a view that read fixed and then un-fixed drew the carried colour without its
//   fix-up: ζ's 2 px stripe along the pane's top, #3148);
// - control: the first frame was read (window.__firstAt[tag]), at the new place.
// Each page is opened in the steps view (test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the misc-1 shard (ci/browser_shards.js).
// Prints {pass, fails, info}.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const SCALE = 240, TOL = 6, XS = [0.5, 0.9, 0.95], WAIT = 180000;
await view(1200, 800, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
await openSteps(PORT, [{ type: 'zeta', params: {}, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: SCALE } });
await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const at = (x) => `GLR.pendingLinks === 0 && Math.abs(__cmwSvX() - ${x}) < 1e-9 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed()`;
await settled({ max: WAIT, until: `${at(0)} && ${SM_IDLE}` });
for (const x of XS) {
  const tag = `x ${x}`;
  // (the watch is armed before the thread is placed, so its first animation frame runs before the frame the placing
  // asks for)
  await ev(`(() => { const tag = ${JSON.stringify(tag)}; (window.__firstAt || (window.__firstAt = {}))[tag] = null;
    const tick = () => { if (!(${at(x)})) { requestAnimationFrame(tick); return; }
      const c = document.getElementById('canvasL');
      (window.__heldPx || (window.__heldPx = {}))[tag + ' first'] = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      window.__firstAt[tag] = __cmwSvX(); };
    requestAnimationFrame(tick); })(); __cmwSteps({ x: ${x} }); 1`);
  const s = await settled({ max: WAIT, until: `${at(x)} && ${SM_IDLE} && window.__firstAt[${JSON.stringify(tag)}] != null` });
  ok(`${tag}: the view is still`, s.ok && (await grab(tag + ' still')), s);
  const r = info[tag] = await ev(`(() => { const a = window.__heldPx[${JSON.stringify(tag + ' first')}], b = window.__heldPx[${JSON.stringify(tag + ' still')}];
    if (!a || !b || a.length !== b.length) return null;
    let apart = 0, rows = 0; const W = document.getElementById('canvasL').width;
    for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) { apart++; if (i / 4 < 2 * W) rows++; }
    return { at: window.__firstAt[${JSON.stringify(tag)}], apart, rows }; })()`);
  ok(`${tag}: control: the first frame that read ready and fixed was read, at the new place`, !!r && Math.abs(r.at - x) < 1e-9, r);
  ok(`${tag}: no pixel of the first frame that read ready and fixed is more than ${TOL} levels from the still frame's`, !!r && r.apart === 0, r);
  await ev(`delete window.__heldPx[${JSON.stringify(tag + ' first')}]; delete window.__heldPx[${JSON.stringify(tag + ' still')}]; 1`);
}
return { pass: fails.length === 0, fails, info };
