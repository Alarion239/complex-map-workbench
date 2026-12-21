// Scratch (#3677): step 1's glide map at x 0.9 near the hard-coded poles: |H| at p + eps (a pole stays at p when it grows as 1/eps)
const info = {};
const { hold } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const F = [['tan(z)/z', [[1.5708, 0], [4.7124, 0]]]];
await view(1200, 800, false, false);
for (const [expr, poles] of F) {
  await go(`http://localhost:${PORT}/test.html?ns=zz3677p${Date.now()}&lang=en&view=steps`);
  await settled({ max: 60000, until: `typeof __cmwSteps === 'function' && !!document.querySelector('#svStrip .sv-plane')` });
  await ev(`__cmwAddStep('custom', { expr: ${JSON.stringify(expr)} }, 0), 1`); await settled({ max: 60000 });
  await adopted();
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'in', surf: 'plane', go: 0, now: true, bare: true }), __cmwSteps({ T: 0 }), 1`);
  await settled({ max: 240000, until: '__cmwSteps().ready && __cmwSteps().ready.ready' });
  for (const x of [1.0, 2.5]) {
    await ev('globalThis.__zzCalls = {}, 1'); await hold(x); await sleep(500);
    info[expr + ' x ' + x] = await ev(`(() => { const g = __cmwSteps().glide, H = g.H, C = (a, b) => ({ re: a, im: b });
      const P = ${JSON.stringify(poles)}, out = { b: g.b, u: g.u, path: g.path, stepT: g.stepT || null, steps: __cmwFigureState().steps.map((s) => s.type + (s.params && s.params.expr ? ':' + s.params.expr : '')) };
      out.near = P.map(([a, b]) => [1e-2, 1e-3, 1e-4].map((e) => { const w = H(C(a + e, b)); return w ? +Math.hypot(w.re, w.im).toExponential(3) : null; }));
      out.calls = Object.assign({}, globalThis.__zzCalls); return out; })()`);
  }
}
return { pass: true, fails: [], info };
