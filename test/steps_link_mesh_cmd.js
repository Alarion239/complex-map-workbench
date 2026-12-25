// A link carries the mesh quality the Mesh slider set: in the steps view the slider is moved, the figure the view writes is
// made into a link and reopened, and the mesh is the one set (not the default). Controls: a link without meshN opens at
// the default mesh, and a link written by an older build (no v3 flag) opens at the default mesh whatever meshN it holds.
// A link opened in a page with nothing saved opens in that one document (#4028): no reload (a script run at each new document runs
// once, and the navigation is not a reload), no program of the first example's chain (the chain a plain page builds, read there) is
// linked in it (the programs of every document the link's navigation passes through are counted, each noting its own as it unloads), and the figure shown is the link's (In the Hall of the Mountain King, its figure as Copy link writes it).
// A command file for a CDP daemon (test/cdp_kit README); CI runs it in the views shard (ci/browser_shards.js)
// Prints {pass, fails, info}.
const zlib = process.mainModule.require('zlib');
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const BASE = `http://localhost:${PORT}`;
const DEFAULT_MESH = 240;
// the Mesh slider's position (0..1000, a log scale): well above the default's
const MESH_POS = 700;
const b64u = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const linkOf = (s) => '1.' + b64u(zlib.deflateRawSync(Buffer.from(JSON.stringify({ v: 1, s }))));
// A link opens in a new document: the kit's reloaded(old, ...) waits for it, with its toast and the steps view
const READY = `(() => { const t = document.body && document.body.innerText || ''; return t.includes('Opened the figure from the link.') && typeof __cmwSteps === 'function' && __cmwSteps().on && !__cmwSteps().moving; })()`;
const meshAfter = async (state, tag) => {
  const old = await ev('performance.timeOrigin');
  await go(`${BASE}/test.html?ns=lmesh${tag}${Date.now()}&view=steps#cmw=${linkOf(state)}`);
  await reloaded(old, READY, { limitMs: 30000 });
  return ev('__cmwFigureState().meshN');
};
await view(1440, 900, false, false);
await go(`${BASE}/test.html?ns=lmesh${Date.now()}&view=steps`);
await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
// the slider lives in the pane's options pop-up: opened the way a pointer does, then moved as one
await ev(`(() => { if (!document.getElementById('meshRange')) { const b = document.querySelector('#leftFoot .opts-btn:not(.pat-btn)'); if (b) b.click(); } })(), 1`);
await settled({ max: 5000 });
const set = await ev(`(() => { const e = document.getElementById('meshRange'); if (!e) return null; e.value = ${MESH_POS}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return +e.value; })()`);
await settled({ max: 60000 });
ok('the Mesh slider is in the options', Number.isFinite(set), set);
const fig = await ev('__cmwFigureState()');
const M = fig && fig.meshN;
info.written = M;
ok('the slider moved the mesh off the default', Number.isFinite(M) && M > DEFAULT_MESH, M);
const got = await meshAfter(fig, 'a');
info.opened = got;
ok('a link opens with the mesh the slider set', got === M, { want: M, got });
const { meshN, ...noMesh } = fig;
const dflt = await meshAfter(noMesh, 'b');
ok('a link without meshN opens at the default mesh', dflt === DEFAULT_MESH, dflt);
const { v3, ...old } = fig;
const oldGot = await meshAfter({ ...old, v3: undefined }, 'c');
ok('an older link (no v3) opens at the default mesh', oldGot === DEFAULT_MESH, oldGot);
// one document: a fresh link builds no first example and makes no reload
{
  await go(`${BASE}/test.html?ns=lmeshplain${Date.now()}&view=steps`);
  await settled({ max: 30000, until: 'typeof __cmwSteps === "function" && !!window.GLR && GLR.chainStats().keys.length > 0' });
  const first = (await ev('GLR.chainStats().keys')).map((k) => String(k).slice(0, 40));
  const mkI = exampleNames().indexOf('In the Hall of the Mountain King');
  ok('the Mountain King is an example', mkI > 0, mkI);
  await ev(`__cmwExample(${mkI})`);
  await adopted();
  const mk = await ev('__cmwFigureState()');
  const old = await ev("sessionStorage.removeItem('lmeshDocs'), sessionStorage.removeItem('lmeshKeys'), performance.timeOrigin");
  const rec = await send('Page.addScriptToEvaluateOnNewDocument', { source: "sessionStorage.setItem('lmeshDocs', String(+(sessionStorage.getItem('lmeshDocs') || 0) + 1)); addEventListener('pagehide', () => { try { sessionStorage.setItem('lmeshKeys', JSON.stringify([...new Set(JSON.parse(sessionStorage.getItem('lmeshKeys') || '[]').concat(GLR.profile().map((r) => r.key)))])); } catch (e) { /* no profile */ } });" });
  try {
    await go(`${BASE}/test.html?ns=lmeshone${Date.now()}&glprof&view=steps#cmw=${linkOf(mk)}`);
    await reloaded(old, READY, { limitMs: 60000 });
    await settled({ max: 60000 });
    const got = await ev(`(() => { const n = performance.getEntriesByType('navigation')[0], f = __cmwFigureState(); return { docs: sessionStorage.getItem('lmeshDocs'), nav: n ? n.type : '', keys: [...new Set(GLR.profile().map((r) => r.key).concat(JSON.parse(sessionStorage.getItem('lmeshKeys') || '[]')))], steps: JSON.stringify(f.steps), shapes: f.shapes.length }; })()`);
    const built = got.keys.filter((k) => first.includes(k));
    info.oneDocument = { docs: got.docs, nav: got.nav, first, keys: got.keys, built };
    ok('a fresh link opens in one document: no reload (one document started, its navigation not a reload)', got.docs === '1' && got.nav === 'navigate', { docs: got.docs, nav: got.nav });
    ok('a fresh link links no program of the first example\'s chain', got.keys.length > 0 && built.length === 0, { first, built, keys: got.keys.length });
    ok('a fresh link shows the linked figure (its steps and shapes)', got.steps === JSON.stringify(mk.steps) && got.shapes === mk.shapes.length, { want: [mk.steps, mk.shapes.length], got: [got.steps, got.shapes] });
  } finally { await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: rec.identifier }); }
}
return { pass: fails.length === 0, fails, info };
