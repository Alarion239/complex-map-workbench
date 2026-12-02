// The carried meshes' tie resolve asks for its target's framebuffer status once (#2739): its first pass (resMin, under
// carryResolve and carryLayers) draws the fragments' source points into T.kpos with a rotation's order above 1, and checks
// that the target is complete the first time it uses a T.kpos. checkFramebufferStatus waits for the GPU process, so it is not asked again in every frame.
// The chain z², then z + 0.2·z̄ (no inverse plan: its glides draw the carried meshes, and z²'s two sheets tie over every w), a
// disc, Everywhere, on the plane, the colour plane at plane 1: a warm glide there and back, then the glide 0 -> 2 and back
// counted. (With the colour plane at plane 2, the glide 1 -> 2 is read on plane 1 (svCarrySrc), where z + 0.2·z̄ is one to
// one and nothing ties; at plane 1 it is read on plane z, through z²'s two sheets.)
// - control: the glides drew layered carried frames (GLR.carryLayerFrames went up), whose ties were resolved with a rotation's
//   order above 1 in at least one of them (GLR.carryResolveOrd, read in each), so the source points' target was drawn into;
// - status: checkFramebufferStatus was called 0 times in those glides;
// - plane a: with the colour plane at plane 2, the glides 0 -> 2 and back drew layered carried frames with no tie resolved
//   (GLR.carryResolveOrd 0 in each), and a frame held halfway through the glide 1 -> 2 was read on plane 1.
// A command file for a CDP daemon (test/cdp_kit README); prints { pass, fails, info }.
const fails = [], info = {};
const ok = (name, cond, got) => { if (!cond) fails.push({ name, got }); return !!cond; };
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
const goOk = async (url) => { if (!(await go(url))) throw new Error('no load event for ' + url); };
const WAIT_MS = 120000;
const STATE = { v3: true, v4: true, v5: true, v6: true, nextId: 50, focus: 0, targets: [], pattern: 'checker', lines: true, unit: true, snap: true, alpha: 0.85, outline: true, sheets: false,
  shapes: [{ id: 's1', kind: 'disc', c: [0.2, 0.1], r: 0.9 }],
  steps: [{ type: 'pown', params: { n: 2 }, on: true }, { type: 'custom', params: { expr: 'z+0.2\\overline{z}', cut: 180 }, on: true }],
  srcView: { cx: 0, cy: 0, s: 110 } };
const ns = `tiestatus${Date.now()}`;
await view(1200, 800, false, false);
await goOk(`http://localhost:${PORT}/gl-helpers.html`);
await ev(`localStorage.setItem('complex-map-workbench-v1:${ns}', ${JSON.stringify(JSON.stringify(STATE))}); 1`);
await goOk(`http://localhost:${PORT}/test.html?ns=${ns}&view=steps`);
const up = await settled({ only: true, max: 60000, until: 'typeof __cmwSteps === "function" && !!window.GLR' });
if (!up.ok) throw new Error('the page hooks are not up after the navigation: ' + JSON.stringify(up));
await ev(`__cmwSet('morphPaths', false), __cmwSteps({ scope: 'all', surf: 'plane', go: 0, now: true }), __cmwSteps({ T: 1 }), 1`);
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
const last = await ev('__cmwSteps().planes.length - 1');
const glide = async (to) => {
  await ev(`__cmwSteps({ go: ${to} }), 1`);
  await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving' });
};
// (warm: the glide's programs linked and the resolve's targets made, so the counted glides are what every later glide does)
await glide(last);
await glide(0);
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
// (the calls counted on the context's prototype, and the resolve's order read every frame)
await ev(`(() => {
  const P = WebGL2RenderingContext.prototype, f = P.checkFramebufferStatus;
  window.__tieN = 0; window.__tieOrd = 0; window.__tieOn = true;
  if (!P.__tieWrapped) { P.checkFramebufferStatus = function () { window.__tieN++; return f.apply(this, arguments); }; P.__tieWrapped = true; }
  window.__tieF0 = GLR.carryLayerFrames();
  // (the order read in each frame carryLayers drew)
  window.__tieTick = (f0) => { let f = f0; const tick = () => { if (!window.__tieOn) return; const g = GLR.carryLayerFrames(); if (g !== f) { f = g; window.__tieOrd = Math.max(window.__tieOrd, GLR.carryResolveOrd()); } requestAnimationFrame(tick); }; requestAnimationFrame(tick); };
  window.__tieTick(window.__tieF0);
  return 1;
})()`);
await glide(last);
await glide(0);
const r = await ev('(window.__tieOn = false, { calls: __tieN, ord: __tieOrd, frames: GLR.carryLayerFrames() - __tieF0, T: __cmwSteps().T })');
info.glides = r;
ok('control: the colour plane at plane 1, the glides drew layered carried frames, their ties resolved with a rotation\'s order above 1', r.T === 1 && r.frames > 0 && r.ord > 1, r);
ok('status: checkFramebufferStatus was not called in the warm glides', r.calls === 0, r);
// ---- plane a: the colour plane at plane 2 ----
await ev('(__cmwSteps({ T: 2 }), 1)');
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
await ev('(window.__tieOrd = 0, window.__tieOn = true, window.__tieF0 = GLR.carryLayerFrames(), window.__tieTick(window.__tieF0), 1)');
await glide(last);
await glide(0);
const a = await ev('(window.__tieOn = false, { ord: __tieOrd, frames: GLR.carryLayerFrames() - __tieF0, T: __cmwSteps().T })');
// (held halfway through the glide 1 -> 2: the plane the frame drawn from the carried meshes was read on)
await ev('(__cmwSteps({ go: 1, now: true }), 1)');
await settled({ only: true, max: WAIT_MS, until: '!__cmwSteps().moving && __cmwSteps().ready.ready' });
await ev('(__cmwSteps({ x: 1.5 }), 1)');
await settled({ only: true, max: WAIT_MS, until: '(() => { const g = __cmwSteps().glide; return !!g && g.b === 2 && Math.abs(g.u - 0.5) < 1e-9; })()' });
await settled({ only: true, max: 30000 });
a.held = await ev('(() => { const g = __cmwSteps().glide; return { path: g.path, read: __cmwSvKey(2, 0.5, false, 1).read }; })()');
info.planeA = a;
ok('plane a: the colour plane at plane 2, the glides drew layered carried frames with no tie resolved, the glide 1 -> 2 read on plane 1', a.T === 2 && a.frames > 0 && a.ord === 0 && a.held.path === 'mesh' && a.held.read === 1, a);
return { pass: fails.length === 0, fails, info };
