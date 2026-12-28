// Spike #4192 (not a suite: run by hand with node ci/browser.js --only spike4192): example 15's last glide on the desk
// (1200 x 800) under each candidate path of its formula part with cuts (?spike4192=zoom|line|damp|harm), Paths off,
// strokes hidden. For each candidate: the glide pane's view and size, the frame's path at each held u, a PNG of the
// pane at u of US (written to SPIKE_OUT), and the share of the pane's pixels that change by more than 40 levels in some
// channel across u = 1/3 - 1e-4 -> 1/3 and across u = 0 -> 0.01.
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const OUT = process.env.SPIKE_OUT || path.join(DIR, 'shots');
const info = {};
const CANDS = ['zoom', 'line', 'damp', 'harm'], US = [0.1, 1 / 3, 0.6, 0.9];
const changed = (a, b, levels) => {
  let n = 0;
  for (let i = 0; i < a.w * a.h; i++) {
    const j = i * a.ch;
    if (Math.abs(a.data[j] - b.data[j]) > levels || Math.abs(a.data[j + 1] - b.data[j + 1]) > levels || Math.abs(a.data[j + 2] - b.data[j + 2]) > levels) n++;
  }
  return n / (a.w * a.h);
};
await view(1200, 800, false, false);
fs.mkdirSync(OUT, { recursive: true });
for (const c of CANDS) {
  const r = info[c] = {};
  await go(`http://localhost:${PORT}/test.html?ns=sp${c}${Date.now()}&lang=en&view=steps&spike4192=${c}`);
  await settled({ max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
  await ev("__cmwSteps({ scope: 'in' }), 1");
  r.loaded = await ev('(() => { try { return __cmwExample(15) === true; } catch (e) { return String(e); } })()');
  await settled({ max: 120000, until: '__cmwSteps().ready.ready' });
  await ev('__cmwSteps({ go: 99, now: true }), 1');
  await settled({ max: 180000, until: '!__cmwSteps().anim && __cmwSteps().ready.ready' });
  const kx = r.kx = await ev('__cmwSteps().x');
  await ev("__cmwSet('paths', false); __cmwHideStrokes(true); 1");
  const box = await ev('(() => { const b = document.getElementById("canvasL").getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; })()');
  r.box = box;
  const at = async (u) => {
    await ev(`__cmwSteps({ x: ${kx - 1 + u} }), 1`);
    const s = await settled({ max: 180000, until: `Math.abs(__cmwSteps().x - ${kx - 1 + u}) < 1e-9 && __cmwSteps().ready.ready` });
    await ev('new Promise((r) => setTimeout(r, 800)), 1');
    const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: g.u, path: g.path, reason: g.reason, view: g.view, w: g.w, h: g.h } : null; })()');
    return { s: s.ok, g };
  };
  r.frames = {};
  for (const u of US) {
    const a = await at(u);
    r.frames[u.toFixed(4)] = a;
    const name = `${c}_u${u.toFixed(3)}`;
    await shot(name, box);
    fs.copyFileSync(path.join(DIR, 'shots', name + '.png'), path.join(OUT, name + '.png'));
  }
  for (const [k, u0, u1] of [['pop at 1/3', 1 / 3 - 1e-4, 1 / 3], ['first step', 0, 0.01]]) {
    const a0 = await at(u0), i0 = await img(box), a1 = await at(u1), i1 = await img(box);
    r[k] = { share: +changed(i0, i1, 40).toFixed(4), paths: [a0.g && a0.g.path, a1.g && a1.g.path] };
  }
  r.errors = logs().filter((l) => /^(EXC|error|log-error)$/.test(l.t)).slice(0, 5).map((l) => String(l.m).slice(0, 300));
}
return { pass: true, fails: [], info };
