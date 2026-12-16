// Scratch (#3677, not committed): the flip rate of an Everywhere glide's moving frames, per 0.01 of x: the share of the
// pane's pixels more than 32 levels apart (held_frames' compare, DIFF_TOL) between the frame held at x and at x + 0.01.
const info = {};
const { hold, grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const SCENES = JSON.parse(process.env.ZZ_SCENES || '[["tan(z)/z"],["sin(z)/(z+1)"],["exp(z)/z"],["z*cos(z)"],["gamma"],["z*exp(z)"],["z*exp(-z)"],["z+sin(z)"]]');
const XS = JSON.parse(process.env.ZZ_XS || '[0.1,0.3,0.5,0.7,0.8,0.9,0.95,0.97,0.98]');
const S = +(process.env.ZZ_S || 90), BARE = process.env.ZZ_BARE !== '0', SCOPE = process.env.ZZ_SCOPE || 'all', DEF = process.env.ZZ_DEFAULT === '1', FORCE = process.env.ZZ_FORCE === '1', PAIR = process.env.ZZ_PAIR === '1';
await view(1200, 800, false, false);
for (const [expr] of SCENES) {
  const ns = 'zz3677' + Date.now();
  const steps = expr === 'gamma' ? [{ type: 'gamma', params: {}, on: true }] : [];
  const st = { v3: true, v4: true, v5: true, v6: true, alpha: 1, shapes: process.env.ZZ_STRIP ? [{ id: 's1', kind: 'formula', expr: '|\\Im z|<\\frac{\\pi}{2}', ci: 0, visible: true }] : [], steps, nextId: 50, focus: 0, srcView: { cx: expr === 'gamma' ? -0.5 : 0, cy: 0, s: S }, homAll: true };
  if (!DEF) {
    await go(`http://localhost:${PORT}/gl-helpers.html`); await settled({ panes: false });
    await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(st))}); 1`);
  }
  await go(`http://localhost:${PORT}/test.html?ns=${ns}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  if (expr !== 'gamma') { await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(expr)} }, 0), 1`); await settled({ max: 60000 }); }
  else if (DEF) { await ev(`__cmwAddStep('gamma', {}, 0), 1`); await settled({ max: 60000 }); }
  if (FORCE) await ev(`__cmwForceForward(['__svGlide']), 1`);
  if (process.env.ZZ_L) await ev(`window.__zzL = ${+process.env.ZZ_L}, 1`);
  await adopted();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: '${SCOPE}', surf: 'plane', go: 0, now: true, bare: ${BARE} }), __cmwSteps({ T: 0 }), 1`);
  if (process.env.ZZ_ORDER) { await ev(`__cmwSteps({ order: '${process.env.ZZ_ORDER}' }), 1`); }
  await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
  const rows = [];
  for (const x of XS) {
    const r = { x };
    for (const [tag, xx] of [['A', x], ['B', +(x + 0.01).toFixed(4)]]) {
      let h;
      if (process.env.ZZ_PARK) {
        await ev(`__cmwSteps({ x: ${xx} }), 1`);
        h = await settled({ max: 90000, until: `Math.abs(__cmwSteps().x - ${xx}) < 1e-6 && __cmwSvFixed() && !(__cmwSteps().hold != null)` });
        await sleep(500);
        r['park' + tag] = { h, fixed: await ev('__cmwSvFixed()'), x: await ev('__cmwSteps().x'), hold: await ev('String(__cmwSteps().hold)') };
      } else h = await hold(xx);
      const g = await ev('(() => { const g = __cmwSteps().glide; return g ? { u: +g.u.toFixed(4), path: g.path, reason: g.reason || null } : null; })()');
      const ok1 = await grab(tag);
      if (tag === 'A' && process.env.ZZ_PNG && JSON.parse(process.env.ZZ_PNG).includes(x)) {
        const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
        fs.writeFileSync(`${process.env.ZZ_PNGDIR}/${expr.replace(/[^a-z0-9]/gi, '_')}_${x}_${process.env.ZZ_TAG || 'run'}.png`, Buffer.from(url.split(',')[1], 'base64'));
      }
      r[tag] = { held: h && h.ok, g, grabbed: ok1 };
    }
    const c = await compare('A', 'B');
    r.flip = c ? +(100 * c.frac).toFixed(2) : null;
    if (PAIR) {
      // (the frame at x by the inverse pass and by the carried mesh forced: the mesh's pixels more than 32 levels off)
      await hold(x); await grab('I');
      if (process.env.ZZ_PNG && JSON.parse(process.env.ZZ_PNG).includes(x)) { const url = await ev("document.getElementById('canvasL').toDataURL('image/png')"); fs.writeFileSync(`${process.env.ZZ_PNGDIR}/${expr.replace(/[^a-z0-9]/gi, '_')}_${x}_inv.png`, Buffer.from(url.split(',')[1], 'base64')); }
      const t0 = await ev("(() => { const g = __cmwPaneStatus('L'); return g ? g.t : 0; })()");
      await ev(`__cmwForceForward(['__svGlide']), 1`);
      await settled({ max: 60000, until: `(() => { const g = __cmwPaneStatus('L'); return !!g && g.t > ${t0} && !g.pending && !g.compiling; })() && __cmwSteps().glide && __cmwSteps().glide.path === 'mesh'` });
      await grab('M');
      if (process.env.ZZ_PNG && JSON.parse(process.env.ZZ_PNG).includes(x)) for (const [t, k] of [['I', 'inv'], ['M', 'mesh']]) {
        if (t === 'I') continue;
        const url = await ev("document.getElementById('canvasL').toDataURL('image/png')");
        fs.writeFileSync(`${process.env.ZZ_PNGDIR}/${expr.replace(/[^a-z0-9]/gi, '_')}_${x}_${k}.png`, Buffer.from(url.split(',')[1], 'base64'));
      }
      r.gm = await ev('(() => { const g = __cmwSteps().glide; return g ? g.path : null; })()');
      const e = await compare('I', 'M');
      r.err = e ? +(100 * e.frac).toFixed(2) : null;
      await ev(`__cmwForceForward([]), 1`);
    }
    rows.push(r);
  }
  await ev('window.__svScrubUp && window.__svScrubUp(), 1');
  info[expr] = { rows, flipMax: Math.max(...rows.map((r) => r.flip || 0)), errMax: PAIR ? Math.max(...rows.map((r) => r.err || 0)) : null, paths: [...new Set(rows.flatMap((r) => [r.A.g && r.A.g.path + '/' + r.A.g.reason, r.B.g && r.B.g.path + '/' + r.B.g.reason]))] };
}
return { pass: true, fails: [], info };
