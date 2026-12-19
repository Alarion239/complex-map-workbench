// The Landscape's layers mark the stencil with a program that only marks (#3402). Below opacity 1 drawLandscape draws the
// relief once per layer, and in each pass the draws the stencil orders (the box's cells, the pole patches, the far
// patches: stencilPatches) first run for the stencil alone (marked), so that every pixel they cover is marked, kept by
// the layer or not. That draw writes no colour and no depth, so it is drawn with landCarryZ (LAND_CARRY_VS with
// LAND_CARRY_DEPTH_FS: landCarry's discards, the block's clip, the points drawn and the regions, and none of its colour)
// once that has linked, landCarry being bound again for the pass's own draw. The default example (the perf suite's
// scene: opacity 0.85) on the Landscape, Everywhere and Inside regions, the glide held at x in PLACES with the carried
// refinement off (GLR._lw.noCarryRf: a played glide's frame), the pane's words off:
// - the layers' passes marked with landCarryZ (control: __cmwLandCarry().mark), and with landCarry when
//   GLR._lw.markFull is set;
// - the frame is the frame marked with landCarry, pixel for pixel: the same stencil, so the same picture.
// info: per scope and place, the two frames' difference (compare) and the mark's program each way.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, wordsOff, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { sceneState } = process.mainModule.require(path.join(DIR, '..', 'regress', 'perf', 'scenes.js'));
const PLACES = [0.5, 1.5, 2.5];   // the glide's places held: a step's middle on each of the default example's steps
const Z = { noCarryRf: true }, FULL = { noCarryRf: true, markFull: true };
await view(1440, 900, false, false);
for (const scope of ['all', 'in']) {
  await loadView('steps', 'landmark' + scope + Date.now(), sceneState('default'));
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await wordsOff();
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: '${scope}', surf: 'land', go: 0, now: true }); 1`);
  await settled({ max: 120000 });
  for (const x of PLACES) {
    const tag = `${scope === 'all' ? 'Everywhere' : 'Inside regions'}, x ${x}`, mark = {};
    for (const [k, lw] of [['z', Z], ['full', FULL]]) {
      await ev(`GLR._lw = ${JSON.stringify(lw)}; __cmwSteps({ x: ${x} }); 1`);
      await settled({ max: 120000 });
      ok(`${tag}: the frame is still (${k})`, await grab(`${scope}${x}${k}`), null);
      mark[k] = await ev('(__cmwLandCarry() || {}).mark || null');
    }
    const d = await compare(`${scope}${x}z`, `${scope}${x}full`);
    info[tag] = { mark, apart: d && d.apart, max: d && d.max, px: d && d.px };
    ok(`${tag}: the layers mark the stencil with landCarryZ, and with landCarry under markFull (control)`,
      mark.z === 'landCarryZ' && mark.full === 'landCarry', mark);
    ok(`${tag}: the frame is the frame marked with landCarry, pixel for pixel`, !!d && d.apart === 0, info[tag]);
  }
}
await ev('GLR._lw = {}; 1');
return { pass: fails.length === 0, fails, info };
