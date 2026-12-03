// A glide's colour Everywhere through a log family whose key repeats along its members walks only the members that can be
// in front (#2987): the default page's glide into its Möbius step, (z - 1) / (z + 1) after exp, pulls each pixel back through
// the Möbius map and then exp's log, whose members z + 2 pi i m run on through the window. The key's singular point (the
// Möbius pole pulled back, -pi i) has the period 2 pi i, the members' own step, so every member of a pixel carries the
// same singular term; the AFF stop's bound counts it, and the distance to the window's centre, as the key does
// (Inverse.prepare's stopPer, InvPatterns.addStopLB). With them the walk stops a side after a member or two, where the
// bound before (the distance to the window's box alone: GLR.setPerStop(false)) walked to the budget wherever the front lay
// near the pole's class. The steps, no shapes, colour from z, the colour alone (bare), on the glide into the Möbius plane
// held at each x of XS, at each window of WINDOWS (×1, ×1/4 and ×4 about 0, ×1 about OFF), at full Opacity and at ALPHA
// (K above 1):
//   - the two are the same picture: at most MAX_APART of the pane's pixels more than DIFF_TOL apart (held_frames'
//     compare);
//   - control: the frame is the inverse pass's, and drawn with the singular terms (GLR.perStops grows) and without them
//     (it does not).
// The colour pass's ms each way go in info (lavapipe, a quiet machine).
// Each page is opened in the steps view (carry_kit's openSteps: test.html?view=steps).
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const PORT = (typeof process !== 'undefined' && process.env.CMW_PORT) || (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const fails = [], info = {};
const ok = (name, pass, detail) => { if (!pass) fails.push({ name, got: detail }); };
const { DRAWN, openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, compare } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
const SCALE = 52, OFF = [1.5, 2.5], XS = [1.3, 1.6, 1.9], ALPHA = 0.85, MAX_APART = 0;
const WINDOWS = [[1, [0, 0]], [0.25, [0, 0]], [4, [0, 0]], [1, OFF]];
await view(1440, 900, false, false);
const STEPS = [{ type: 'exp', params: {}, on: true }, { type: 'mobius', params: { a: '1', b: '-1', c: '1', d: '1' }, on: true }];
// (each drawInverse's ms, the GPU's time included: a 1-px read of its context before and after)
const WATCH = `(() => {
  const P = WebGL2RenderingContext.prototype, d = P.drawArrays, px = new Uint8Array(4);
  P.drawArrays = function () { if (!window.__fsGL) window.__fsGL = this; return d.apply(this, arguments); };
  const sync = () => { const g = window.__fsGL; if (g) { const fb = g.getParameter(g.READ_FRAMEBUFFER_BINDING); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); if (fb) g.bindFramebuffer(g.READ_FRAMEBUFFER, fb); } };
  const f = GLR.drawInverse;
  window.__fs = 0;
  GLR.drawInverse = function () { sync(); const t0 = performance.now(), r = f.apply(this, arguments); sync(); __fs += performance.now() - t0; return r; };
  return 1;
})()`;
for (const [k, c] of WINDOWS) for (const alpha of [1, ALPHA]) {
  await openSteps(PORT, STEPS, { shapes: [], srcView: { cx: c[0], cy: c[1], s: SCALE * k }, alpha });
  await ev(`__cmwSet('paths', false), __cmwSteps({ scope: 'all', T: 0, bare: true }); 1`);
  await ev(WATCH);
  for (const x of XS) {
    const at = `×${k}${c[0] || c[1] ? ` about ${c[0]} + ${c[1]}i` : ''}, Opacity ${alpha * 100} %, x ${x}`, r = info[at] = {};
    for (const [way, on] of [['terms', true], ['box', false]]) {
      await ev(`GLR.setPerStop(${on}); 1`);
      // (drawn again under the watch: a nudge of the thread and back)
      await ev(`__cmwSteps({ x: ${x + 1e-4} }); 1`);
      ok(`${at}, ${way}: held at x ${x + 1e-4} and drawn`, (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x + 1e-4}) < 1e-9 && !!__cmwSteps().glide && ${DRAWN}` })).ok, way);
      const n0 = await ev('GLR.perStops');
      await ev(`__fs = 0; __cmwSteps({ x: ${x} }); 1`);
      ok(`${at}, ${way}: held at x ${x} and drawn`, (await settled({ max: 60000, until: `Math.abs(__cmwSteps().x - ${x}) < 1e-9 && ${DRAWN}` })).ok, way);
      ok(`${at}, ${way}: the frame is still`, await grab(at + way), way);
      r[way] = { path: await ev('(__cmwSteps().glide || {}).path'), stops: (await ev('GLR.perStops')) - n0, ms: +(await ev('__fs')).toFixed(1) };
    }
    r.cmp = await compare(at + 'terms', at + 'box');
    ok(`${at}: the frame is the same picture with the bound's centre and singular terms and without them (at most ${MAX_APART} pixels apart)`, !!r.cmp && Math.round(r.cmp.frac * r.cmp.px) <= MAX_APART, r);
    ok(`${at}: control: the frames are the inverse pass's, the first drawn with the singular terms and the second without them`, r.terms.path === 'inverse' && r.box.path === 'inverse' && r.terms.stops > 0 && r.box.stops === 0, r);
  }
  await ev('GLR.setPerStop(true); 1');
}
const exc = (await logs()).filter((x) => (x.t === 'EXC' || x.t === 'error' || x.t === 'log-error') && !/Failed to load resource/.test(x.m || ''));
ok('no console errors', exc.length === 0, exc.slice(0, 4));
return { pass: fails.length === 0, fails, info };
