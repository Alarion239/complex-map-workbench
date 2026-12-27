// Where links are slow (GLR.slowLinks: ANGLE's Direct3D 11, which runs FXC at link time; forced on by ?slowlinks, off
// by ?slowlinks=0), the page links no program that the scene's frames do not draw (#3926): GL's start-up leaves out the
// grid (PRESTART_2D_SLOW), and the steps view's prestart (svPrestartMaps) asks for the grid only when the chain has a
// plane that is not coloured, and for the region fills' map-cache places in mode 0 (tfRegion) only where the regions'
// mask draws them (Inside regions, with a region shown) or in the Cauchy style. Every page runs with
// test/lib/late_links.js installed (its parallel-compile extension takes the app's background-link paths, as a GPU
// machine does), and opens with ?glprof: the links are read from GLR.profile(), each with the moment it began.
// - the Mountain King (Everywhere, a curve alone), on the slow path: neither the grid nor tfRegion in mode 0 is linked,
//   from the load through the end of the warm-up, a glide to the next plane and back, and ▶ to the last plane; the glide's
//   own tfRegion in mode 1 is linked (control);
// - the default example (Inside regions, a disc), on the slow path: the grid is not linked, from the load through a
//   glide and back; tfRegion in mode 0, which its glide's mask draws, is linked before the glide (none of the two links
//   inside a glide);
// - exp(sin z) with the colour plane at z (plane w past it, not coloured), on the slow path: the grid is linked at rest,
//   before the glide to plane w, which draws it;
// - the fast path (?slowlinks=0): the grid at start-up and tfRegion in mode 0 at the prestart, on the
//   Mountain King too.
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the shard ci/browser_shards.js names.
// Prints {pass, fails, info}.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
// the waits (ms): for a page and its warm-up, and for a glide or a play to its end; each link's late landing
const LOAD_MS = 60000, WARM_MS = 240000, GLIDE_MS = 180000, LINK_MS = 300;
const MK = 15;
const { installLateLinks } = process.mainModule.require(path.join(DIR, '..', 'lib', 'late_links_kit.js'));
// (the links of the current chain and the static ones, as name:mode, each with the moment it began: the chain's own by its
// key's first 40 characters, as GLR.profile() keeps it; and the glides' spans, [start, end] in the page's clock)
const links = () => ev('(() => { const k = String(GLR.chainKey).slice(0, 40); return GLR.profile().filter((p) => !p.inv && (p.key === "static" || p.key === k)).map((p) => ({ id: p.name + ":" + p.mode, t: p.t0 })); })()');
const ids = (l) => l.map((x) => x.id);
const inGlides = (l, spans, id) => l.filter((x) => x.id === id && spans.some(([a, b]) => x.t >= a && x.t <= b));
const warmed = () => settled({ max: WARM_MS, only: true, until: '__cmwWarm().phase === "done" && GLR.pendingLinks === 0 && __cmwSteps().ready.ready' });
const spans = [];
const glideTo = async (k) => {
  const t0 = await ev(`(__cmwSteps({ go: ${k} }), performance.now())`);
  const r = await settled({ max: GLIDE_MS, only: true, until: `!__cmwSteps().moving && __cmwSteps().x === ${k}` });
  spans.push([t0, await ev('performance.now()')]);
  return r.ok;
};
const open = async (st, slow) => {
  const ns = 'slowun' + Date.now();
  if (st) await seed(ns, st);
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps&glprof&slowlinks${slow ? '' : '=0'}`);
  await settled({ max: LOAD_MS, only: true, until: 'typeof __cmwSteps === "function" && typeof __cmwWarm === "function" && !!window.GLR && typeof GLR.profile === "function" && __cmwSteps().on' });
  spans.length = 0;
  return ev('__cmwSlowLinks().on');
};
const mountainKing = async (slow) => {
  const on = await open(null, slow);
  await ev(`__cmwExample(${MK}), 1`);
  await settled({ max: LOAD_MS, only: true, until: '__cmwSteps().on && __cmwSteps().planes.length > 1' });
  return on;
};
const custom = (expr) => ({ type: 'custom', params: { expr, cut: 180 }, on: true });
const DISC = [{ id: 's1', kind: 'disc', c: [0, 0], r: 0.9, ci: 0, visible: true }];
const inj = await installLateLinks(send, LINK_MS);
try {
  await view(1440, 900, false, false);

  // the Mountain King on the slow path
  {
    const on = await mountainKing(true);
    const w = await warmed();
    const atRest = await links();
    const n = await ev('__cmwSteps().planes.length - 1');
    const g1 = await glideTo(1), g2 = await glideTo(0);
    await ev('__cmwSteps({ play: true }), 1');
    const p = await settled({ max: GLIDE_MS * 2, only: true, until: `!__cmwSteps().moving && !__cmwSteps().play && __cmwSteps().x === ${n}` });
    const after = await links();
    info.mountainKing = { on, warm: w.ok, glides: [g1, g2, p.ok], scope: await ev('__cmwSteps().scope'), atRest: ids(atRest), after: ids(after) };
    ok('control: the slow path is on (?slowlinks), and the Mountain King\'s warm-up, glides and ▶ end on their planes', on === true && w.ok && g1 && g2 && p.ok, info.mountainKing);
    ok('the Mountain King, slow path: the glide\'s places in mode 1 (tfRegion:1) are linked at rest (control)', ids(atRest).includes('tfRegion:1'), info.mountainKing.atRest);
    ok('the Mountain King, slow path, from the load to the end of the warm-up: no grid and no tfRegion in mode 0 linked', !ids(atRest).some((s) => s === 'grid:0' || s === 'tfRegion:0'), info.mountainKing.atRest);
    ok('the Mountain King, slow path, after a glide there and back and ▶ to the last plane: no grid and no tfRegion in mode 0 linked (no frame drew them)', !ids(after).some((s) => s === 'grid:0' || s === 'tfRegion:0'), info.mountainKing.after);
  }

  // the default example on the slow path
  {
    await open(null, true);
    const w = await warmed();
    const atRest = await links();
    const g1 = await glideTo(1), g2 = await glideTo(0);
    const after = await links();
    info.defaultExample = { warm: w.ok, glides: [g1, g2], atRest: ids(atRest), after: ids(after), inGlide: inGlides(after, spans, 'tfRegion:0').concat(inGlides(after, spans, 'grid:0')) };
    ok('the default example, slow path: the warm-up and the glides end on their planes (control)', w.ok && g1 && g2, info.defaultExample);
    ok('the default example, slow path: no grid linked, from the load through a glide and back', !ids(after).includes('grid:0'), info.defaultExample.after);
    ok('the default example, slow path: tfRegion in mode 0, which the regions\' mask draws, is linked at rest, and neither it nor the grid inside a glide', ids(atRest).includes('tfRegion:0') && info.defaultExample.inGlide.length === 0, info.defaultExample);
  }

  // a plane past the colour plane on the slow path: its graph paper
  {
    await open({ shapes: DISC, steps: [custom('exp(sin(z))')] }, true);
    await ev('__cmwSteps({ T: 0 }), 1');
    const w = await warmed();
    const atRest = await links();
    const use = await ev('GLR.tapUse(true), 1');
    const g1 = await glideTo(1);
    const drew = await ev('GLR.tapUse()');
    await ev('GLR.tapUse(false), 1');
    const after = await links();
    info.pastColour = { warm: w.ok, glide: g1, use, T: await ev('__cmwSteps().T'), atRest: ids(atRest), drewGrid: drew.includes('grid'), inGlide: inGlides(after, spans, 'grid:0') };
    ok('a plane past the colour plane, slow path: the warm-up and the glide to it end (control), and the glide draws the grid', w.ok && g1 && info.pastColour.T === 0 && info.pastColour.drewGrid, info.pastColour);
    ok('a plane past the colour plane, slow path: the grid is linked at rest, before the glide that draws it, not inside it', ids(atRest).includes('grid:0') && info.pastColour.inGlide.length === 0, info.pastColour);
  }

  // the fast path: the grid at start-up and tfRegion in mode 0 at the prestart
  {
    const on = await mountainKing(false);
    const w = await warmed();
    const mk = ids(await links());
    await open(null, false);
    const w2 = await warmed();
    const def = ids(await links());
    info.fast = { on, warm: [w.ok, w2.ok], mountainKing: mk, defaultExample: def };
    ok('control: the fast path is off (?slowlinks=0), and its warm-ups end', on === false && w.ok && w2.ok, info.fast);
    ok('fast path: the grid and tfRegion in mode 0 are linked, on the Mountain King and on the default example', ['grid:0', 'tfRegion:0'].every((s) => mk.includes(s) && def.includes(s)), info.fast);
  }
  const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
  ok('no console errors', exc.length === 0, exc.slice(0, 4));
} finally {
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: inj.identifier });
}
return { pass: fails.length === 0, fails, info };
