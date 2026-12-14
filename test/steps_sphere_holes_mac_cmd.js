// The Mac row of the Sphere's hole mask (#3501, GLR.globeHoles): whether the mask pays on a GPU, and from how many
// copies. A benchmark with no verdict (ci/browser_suites.js EXCLUDED); run on the Mac, its numbers decide the switch.
// Per scene, by its copies: √ ('Square root and its sheets', 1), the cube root (2) and the logarithm alone (4), on the
// desk (1440 x 900) at dpr 1 and dpr 2, Everywhere, lines, paths and strokes hidden:
// - exact: the frame held at u = 1/2 with the switch on is painter's (the switch off), not a pixel apart;
// - time: the left pane's frame ms (__cmwTime(1): renderLeft and a pixel read back, so the GPU's frame is waited for),
//   held at each of PLACES, ROUNDS rounds with the switch off and on taken in turn: the median and the 95th percentile
//   of each, with the copies' count and the share (a3)'s median is of painter's;
// - the crossover: the fewest copies at which (a3)'s median is at least 5 % under painter's and its p95 not over it,
//   from that scene up every scene so; and any scene whose p95 goes over 16.7 ms with the switch on and not off.
//   A count wins only if every scene with at least as many copies wins too, so √ losing, ∛ winning and log losing
//   leaves copies null.
// A command file for a CDP daemon (test/cdp_kit README). Prints {pass, info}: info.rows, info.crossover, info.drawnBy.
const info = { rows: [] };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PLACES = [0.2, 0.35, 0.5, 0.65, 0.8], ROUNDS = 6, BAR_MS = 16.7, GAIN = 0.95;
const QUIET_UNTIL = "window.__cmwSteps && __cmwSteps().ready.ready && !__cmwSteps().anim && !__cmwSteps().play && !(window.__cmwSphere && __cmwSphere().running)";
const quiet = () => settled({ floor: 400, max: 30000, until: QUIET_UNTIL });
const STATE = (steps) => ({ v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, shapes: [], steps });
const SCENES = [
  { id: '√', ex: 'Square root and its sheets' },
  { id: '∛', state: STATE([{ type: 'root', params: { n: 3, cut: 180, k: 0 }, on: true }]) },
  { id: 'log', state: STATE([{ type: 'log', params: { cut: 180, k: 0 }, on: true }]) },
];
const keep = (k) => ev(`(() => { const c = document.getElementById('canvasL'), s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const g = s.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); (window.__pk = window.__pk || {})['${k}'] = g.getImageData(0, 0, s.width, s.height).data; return 1; })()`);
const differ = (a, b) => ev(`(() => { const A = window.__pk['${a}'], B = window.__pk['${b}']; let n = 0, mx = 0; for (let i = 0; i < A.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(A[i + c] - B[i + c])); if (d > 0) n++; mx = Math.max(mx, d); } return { n, max: mx }; })()`);
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + 0.5))].toFixed(2); };
const open = async (sc) => {
  if (sc.ex) {
    await go(`http://localhost:${PORT}/test.html?ns=mac${Date.now()}&view=steps`);
    await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
    await ev(`__cmwExample(${exampleNames().indexOf(sc.ex)}); 1`); await settled({ max: 20000 });
  } else {
    const ns = `mac${Date.now()}`;
    await seed(ns, sc.state);
    await go(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
    await settled({ max: 60000, until: `typeof __cmwSteps === 'function'` });
  }
  await ev(`__cmwSet('lines', false); __cmwSet('paths', false); __cmwHideStrokes(true); __cmwSteps({ scope: 'all', surf: 'sphere', go: 0, now: true }); __cmwSteps({ park: 0 }); 1`);
  await quiet();
};
const at = async (u, on) => { await ev(`GLR.globeHoles = ${on}; 1`); await hold(u); await ev(`__cmwSteps({ x: ${u} }); 1`); await settled({ max: 30000 }); };
for (const dpr of [1, 2]) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: dpr, mobile: false });
  for (const sc of SCENES) {
    await open(sc);
    await at(0.5, false); await keep('off');
    const g = await ev('(() => { const g = __cmwSvGlobe(0, 0); return { path: g.path, sheets: g.sheets }; })()');
    await at(0.5, true); await keep('on');
    const row = { dpr, scene: sc.id, path: g.path, copies: (g.sheets || 1) - 1, masked: (await ev('GLR.globeHolesWhy')) === null, exact: await differ('off', 'on') };
    const t = { off: [], on: [] };
    for (let r = 0; r < ROUNDS; r++) for (const u of PLACES) for (const on of r % 2 ? [true, false] : [false, true]) {
      await at(u, on);
      await ev('__cmwTime(1)');
      t[on ? 'on' : 'off'].push((await ev('__cmwTime(1)')).left);
    }
    await ev('GLR.globeHoles = false; 1');
    Object.assign(row, { off: { median: q(t.off, 0.5), p95: q(t.off, 0.95) }, on: { median: q(t.on, 0.5), p95: q(t.on, 0.95) }, n: t.off.length });
    row.share = +(row.on.median / row.off.median).toFixed(3);
    row.wins = row.on.median <= GAIN * row.off.median && row.on.p95 <= row.off.p95;
    row.overBar = row.on.p95 > BAR_MS && row.off.p95 <= BAR_MS;
    info.rows.push(row);
  }
}
// (the crossover per dpr: the fewest copies from which every scene wins)
info.crossover = {};
for (const dpr of [1, 2]) {
  const rows = info.rows.filter((r) => r.dpr === dpr).sort((a, b) => a.copies - b.copies);
  let c = null;
  for (let i = rows.length - 1; i >= 0 && rows[i].wins; i--) c = rows[i].copies;
  info.crossover[dpr] = { copies: c, exact: rows.every((r) => r.masked && r.exact.n === 0), overBar: rows.filter((r) => r.overBar).map((r) => r.scene) };
}
info.drawnBy = await ev("(() => { const c = document.createElement('canvas').getContext('webgl2'); const x = c && c.getExtension('WEBGL_debug_renderer_info'); return x ? c.getParameter(x.UNMASKED_RENDERER_WEBGL) : null; })()");
return { pass: true, info };
