// A frame of the steps view drawn bare (the test hook's __cmwSteps({ bare }): the colour layer alone) draws no cut, so it
// leaves no cut handle on the overlay (#3205). √ with its cut at 60°, the view about the branch point at ×100 (s 6000),
// 1200 × 800: the page at rest on z (its cut's handle and θ chip on the overlay), then parked at x 0.5. Bare, the parked
// frame's overlay has no handle; drawn again with the hook off, it has the parked frame's own handle, as a page that was
// never bare. Before the fix a bare frame kept the handle of the frame before it, z's, and its θ chip, so a shot showed
// the chip or not as that frame had been drawn.
// In the steps view (ci/suite_views.js). A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const raf = () => ev('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1))))');
const ST = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps: [{ type: 'root', params: { n: 2, cut: 60 }, on: true }], srcView: { cx: 0, cy: 0, s: 6000 } };
const handles = () => ev('__cmwCutHandles().map((h) => [Math.round(h.x), Math.round(h.y), h.deg])');
const at = async (x) => { await settled({ max: 60000, until: `__cmwSteps().ready.ready && Math.abs(__cmwSvX() - ${x}) < 1e-9 && __cmwSvFixed()` }); await raf(); await raf(); };
await view(1200, 800, false, false);
// the parked frame's handle on a page that is never bare
await loadView('steps', 'barecut-ref' + (Date.now() % 1e6), ST, {});
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && !!window.GLR' });
await at(0);
const rest = await handles();
await ev('__cmwSteps({ park: 0.5 }); 1'); await at(0.5);
const parked = await handles();
info.rest = rest; info.parked = parked;
ok('the page at rest on z has the cut\'s handle', rest.length === 1, rest);
ok('parked at 0.5 the frame has its own handle, not z\'s', parked.length === 1 && JSON.stringify(parked) !== JSON.stringify(rest), { rest, parked });
// the same page, the hook on before the park: the bare frame has no handle; off again, the parked frame's own
await loadView('steps', 'barecut' + (Date.now() % 1e6), ST, {});
await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && __cmwSteps().on && !!window.GLR' });
await at(0);
await ev('__cmwSteps({ bare: true, park: 0.5 }); 1'); await at(0.5);
const bare = await handles();
await ev('__cmwSteps({ bare: false }); 1'); await at(0.5);
const after = await handles();
info.bare = bare; info.after = after;
ok('a bare frame parked at 0.5 leaves no cut handle on the overlay (it draws no cut)', bare.length === 0, { bare, rest });
ok('drawn again with the hook off, the parked frame has its own handle', JSON.stringify(after) === JSON.stringify(parked), { after, parked });
await view(1440, 900, false, false);
return { pass: fails.length === 0, fails, info };
