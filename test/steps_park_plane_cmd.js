// The test hook's park at a plane: __cmwSteps({ x: n }), n a whole number, puts the view on plane n as the view at rest on it draws
// it, wherever it was before (#3426: the park set the thread's place but not the plane the frame is drawn from, so from plane 0 a
// park at x = 1 drew plane 0). The default example (strip, exp, Möbius), on the Plane Everywhere, on the Plane Inside regions and
// on the Landscape, at rest on plane 0 and then parked at x = 1, against the frame at rest on plane 1:
// - control: the frames at rest on planes 0 and 1 differ at CTRL_MIN of the pane's pixels or more (more than DIFF_TOL apart in a
//   channel), so the park's frame can tell the two planes apart;
// - the frame parked at x = 1 from plane 0 differs from the frame at rest on plane 1 at SAME_MAX of its pixels or fewer.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names. Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const CTRL_MIN = 0.02, SAME_MAX = 0.005;
const READY = 'typeof __cmwSteps === "function" && !!window.GLR';
const DEF = { shapes: [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}' }, { id: 's2', kind: 'line', a: [0, 0.8], b: [1, 0.8] }], steps: [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }], sheets: false, srcView: { cx: 0, cy: 0, s: 110 } };
const SCENES = [['the Plane, Everywhere', 'plane', 'all'], ['the Plane, Inside regions', 'plane', 'in'], ['the Landscape', 'land', 'all']];
await view(1440, 900, false, false);
for (const [name, surf, scope] of SCENES) {
  await loadView('steps', 'svpark' + Date.now(), DEF);
  await settled({ max: 30000, until: READY });
  await ev(`__cmwSet('paths', false); __cmwSteps({ scope: '${scope}', surf: '${surf}', go: 0, now: true }); 1`);
  const rest = async (k) => {
    await ev(`__cmwSteps({ go: ${k}, now: true }); 1`);
    await settled({ max: 90000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready && __cmwSvFixed()' });
    return grab(`${name} plane ${k}`);
  };
  ok(`${name}: the frame at rest on plane 0 is still`, await rest(0), null);
  ok(`${name}: the frame at rest on plane 1 is still`, await rest(1), null);
  await ev('__cmwSteps({ go: 0, now: true }); 1');
  await settled({ max: 90000, until: '!__cmwSteps().moving && __cmwSteps().ready.ready && __cmwSvFixed()' });
  await ev('__cmwSteps({ x: 1 }); 1');
  await settled({ max: 90000, until: '__cmwSteps().ready.ready && __cmwSvFixed()' });
  ok(`${name}: the frame parked at x = 1 is still`, await grab(`${name} parked`), null);
  const ctrl = await compare(`${name} plane 0`, `${name} plane 1`), park = await compare(`${name} parked`, `${name} plane 1`);
  info[name] = { ctrl, park };
  ok(`${name}: control: the frames at rest on planes 0 and 1 differ at ${CTRL_MIN} of the pane's pixels or more`, !!ctrl && ctrl.frac >= CTRL_MIN, ctrl);
  ok(`${name}: the frame parked at x = 1 from plane 0 is the frame at rest on plane 1, at most ${SAME_MAX} of its pixels apart`, !!park && park.frac <= SAME_MAX, park);
}
return { pass: fails.length === 0, fails, info };
