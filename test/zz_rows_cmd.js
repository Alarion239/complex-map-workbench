// Local probe (not committed), #3169: which GL draws write the top two rows of their viewport in one frame of ζ alone
// at ×4 (s 240), Plane, Everywhere, T 0, 1200 x 800 dpr 1, x 0.9: the frame drawn without the fix-up (fix: false) and
// the one with it (fix: true). Each draw's viewport's top two rows are read before and after it, in the framebuffer
// bound; a draw that changes any pixel there is listed with its caller chain, its framebuffer and viewport
const fails = [], info = {};
const PORT = (/localhost:(\d+)/.exec(fs.readFileSync(DIR + '/cdpd.js', 'utf8')) || [0, '8793'])[1];
await view(1200, 800, false, false);
const { openSteps } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'carry_kit.js'), 'utf8'));
const { grab, UNHELD } = eval(fs.readFileSync(path.join(DIR, '..', 'lib', 'held_frames.js'), 'utf8'));
await openSteps(PORT, [{ type: 'zeta', params: {}, on: true }], { shapes: [], srcView: { cx: 0, cy: 0, s: 240 } });
await ev(`__cmwSteps({ go: 0, now: true, surf: 'plane', scope: 'all', T: 0 }); 1`);
const SM_IDLE = '(() => { const q = __cmwSphere(); return !q.running && !q.jobs.length && !q.kick; })()';
const QUIET = `GLR.pendingLinks === 0 && ${UNHELD} && __cmwSteps().ready.ready && __cmwSvFixed() && ${SM_IDLE}`;
await ev(`(() => { if (window.__dtOn) return 1; window.__dtOn = true; const g = GLR.gl, fbs = new Map();
  const id = (fb) => { if (!fb) return 'default'; if (!fbs.has(fb)) fbs.set(fb, 'fb' + fbs.size); return fbs.get(fb); };
  const rows = () => { const v = g.getParameter(g.VIEWPORT), w = v[2], px = new Uint8Array(w * 2 * 4); try { g.readPixels(v[0], v[1] + v[3] - 2, w, 2, g.RGBA, g.UNSIGNED_BYTE, px); } catch (e) { return null; } return { v: Array.from(v), px }; };
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const orig = g[name].bind(g);
    g[name] = (...a) => {
      if (!window.__dt || g.isEnabled(g.RASTERIZER_DISCARD)) return orig(...a);
      const b = rows(); orig(...a); const c = rows();
      let n = 0, col = null;
      if (b && c) for (let i = 0; i < b.px.length; i += 4) if (b.px[i] !== c.px[i] || b.px[i + 1] !== c.px[i + 1] || b.px[i + 2] !== c.px[i + 2] || b.px[i + 3] !== c.px[i + 3]) { n++; if (!col) col = [c.px[i], c.px[i + 1], c.px[i + 2], c.px[i + 3]]; }
      const st = (new Error().stack || '').split('\\n').slice(2, 7).map((x) => x.trim().replace(/^at /, '').replace(/ \\(.*$/, '')).join(' < ');
      window.__dtLog.push({ k: window.__dtLog.length, name, fb: id(g.getParameter(g.FRAMEBUFFER_BINDING)), vp: c && c.v, n, col, st });
      return undefined;
    };
  }
  return 1; })()`);
const trace = async (k, set) => {
  await ev(`window.__dtLog = []; window.__dt = false; requestAnimationFrame(() => { window.__dt = true; requestAnimationFrame(() => { window.__dt = false; window.__dtDone = true; }); }); window.__dtDone = false; __cmwSteps(${set}); 1`);
  await settled({ max: 60000, until: 'window.__dtDone === true' });
  const all = await ev('window.__dtLog');
  info[k] = { draws: all.length, writes: all.filter((d) => d.n > 0) };
  await settled({ max: 180000, until: QUIET });
};
await ev('__cmwSteps({ x: 0.9 }); 1');
await settled({ max: 180000, until: QUIET });
await trace('unfixed', '{ fix: false }');
await trace('fixed', '{ fix: true }');
return { pass: false, fails, info };
