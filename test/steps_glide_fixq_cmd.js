// The fix-ups of a glide's twentieths for its frames in motion (#3099): Γ alone, coloured from w1 (T 1), Everywhere, the
// Plane, srcView centred on -0.5, s 90, 1440 x 900. The idle job makes them after the grids (svPreNext, svFixQNext); a frame
// in motion draws the nearest twentieth's, none waits for one.
// - ready: the page's readiness (__cmwSteps().ready, what the Play gate waits for) does not wait for them. A sampler in the page
//   (every SAMPLE_MS) reads ready and the twentieths made while they are made: ready is true before they are all made and
//   never false again once it is;
// - a twentieth's change does not pop: a frame held at u 0.325 (the middle of the twentieths 6 and 7) drawn with the fix-up of
//   twentieth 6 (fixKey 6) and with that of 7 differ by at most the larger of the two's differences from the frame at meshScale 4
//   (the glide's own change and the cut's pieces are in both), plus SLACK. And the pixels that change across 0.004 of u with the
//   fix-ups and not without them (fix false) are at a twentieth's change (u 0.325, 0.625, 0.775) at most 1.25 times those at the
//   twentieth's own place (0.35, 0.65, 0.8) plus SLACK;
// - controls: the twentieths are all made (21), a frame as in motion has the one it asked for.
// A command file for a CDP daemon (test/cdp_kit README); prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const need = (r, what) => { if (r && r.__exc !== undefined) throw new Error(what + ' failed: ' + r.__exc); return r; };
const { wordsOff } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const { fixqKit } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'fixq_shards.js'), 'utf8'));
const { still, apart, extra, hold, set } = fixqKit({ fs, path, DIR, ev, settled, sleep });
const EPS = 0.002, SLACK = 300, KEYS = 21, SAMPLE_MS = 100, MESH_SCALE = 4;
const PAIRS = [[0.325, 0.35], [0.625, 0.65], [0.775, 0.8]];
await view(1440, 900, false, false);
const state = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], lines: true, unit: true, snap: true, alpha: 1, outline: true, sheets: false, shapes: [],
  srcView: { cx: -0.5, cy: 0, s: 90 }, steps: [{ type: 'gamma', params: {}, on: true }] };
const ns = `gfixq${Date.now()}`;
await go(`http://localhost:${PORT}/gl-helpers.html`);
need(await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(state))}); 1`), 'the saved state');
await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ max: 30000, until: 'typeof __cmwSteps === "function"' });
if (!up.ok) throw new Error('the page hooks are not up: ' + JSON.stringify(up));
await wordsOff();
// (the sampler first, then the view: the twentieths are made after the page is ready)
need(await ev(`(window.__rs = [], setInterval(() => { const s = __cmwSteps(); window.__rs.push([!!(s.ready && s.ready.ready), __cmwSvFixQ().keys]); }, ${SAMPLE_MS}), __cmwSet('paths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true, T: 1 }), 1)`), 'the steps view');
const made = await settled({ max: 300000, until: `__cmwSvFixQ().keys >= ${KEYS}` });
ok('control: the twentieths are all made', made.ok, made);
const samples = await ev('window.__rs');
const first = samples.findIndex((x) => x[0]);
const after = first < 0 ? [] : samples.slice(first);
info.ready = { samples: samples.length, firstReadyAt: first, keysThen: first < 0 ? null : samples[first][1], falseAfter: after.filter((x) => !x[0]).length };
ok('ready: true before the twentieths are all made', first >= 0 && samples[first][1] < KEYS, info.ready);
ok('ready: never false again once it is true, while they are made', first >= 0 && info.ready.falseAfter === 0 && after.length > 1, info.ready);
// (the same u drawn with the fix-up of twentieth 6 and of 7, against the frame at meshScale 4)
await hold(0.325); await set({ fix: 'motion', fixKey: 6 }); const a6 = await still('k6');
await hold(0.325); await set({ fix: 'motion', fixKey: 7 }); const a7 = await still('k7');
await hold(0.325); await set({ fix: false, fixKey: null, meshScale: MESH_SCALE }); const af = await still('fine');
await set({ meshScale: 1 });
ok('control: the frames of the twentieths 6 and 7 and the finer one read still', a6 && a7 && af, { a6, a7, af });
const e6 = (await apart('k6', 'fine')).n, e7 = (await apart('k7', 'fine')).n, pop = (await apart('k6', 'k7')).n;
info.pop = { e6, e7, pop };
ok(`no pop: the frame at u 0.325 with twentieth 6's and with 7's differ by ${pop} pixels, at most the larger of their ${e6} and ${e7} from the finer frame, plus ${SLACK}`, pop <= Math.max(e6, e7) + SLACK, info.pop);
for (const pair of PAIRS) {
  const got = {};
  for (const u of pair) {
    for (const [side, du] of [['lo', -EPS], ['hi', EPS]]) {
      const x = +(u + du).toFixed(4);
      await hold(x); await set({ fix: 'motion' }); const a = await still(`on ${u}${side}`), asked = await ev('__cmwSvFixQ().held');
      await hold(x); await set({ fix: false }); const b = await still(`off ${u}${side}`);
      ok(`u ${x}: control: the frames read still and the frame in motion has the fix-up it asked for`, a && b && asked === true, { a, b, asked });
    }
    got[u] = await extra(`on ${u}lo`, `on ${u}hi`, `off ${u}lo`, `off ${u}hi`);
  }
  const [change, own] = pair;
  info[`${change} / ${own}`] = { change: got[change], own: got[own] };
  ok(`u ${change}: the extra across a twentieth's change, ${got[change]} pixels, is at most 1.25 times that at u ${own}, ${got[own]}, plus ${SLACK}`, got[change] <= 1.25 * got[own] + SLACK, got);
}
return { pass: fails.length === 0, fails, info };
